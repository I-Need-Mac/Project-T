"""Merge the theLAB chapter manuscripts (ch*.txt) into the canonical Unity CSVs.

Re-runnable: rows whose IDs a manuscript defines are replaced in place or appended.

    == Story_0300 | img=story_Image_LAB_12.png | set=Item_a:1, Item_b:-1 | toast=...
    본문 (여러 줄, 빈 줄은 그대로)
    -> 선택지 @ R0301
    -> 선택지 @ R0301 | H Item_light>0            숨김 조건 (D = 비활성 표시)
    -> 선택지 @ R0301 | if Item_map>0 @ R0302 | if2 Item_x>0 @ R0303 | both @ R0304
    == Ending_0004 | good          (첫 줄 제목, 나머지 설명)
    == Item_x | kind=0 | show      (첫 줄 이름, 나머지 설명)
    !set Choice Choice_Story_01491 fail_result=R0310
    !del Choice Choice_Story_02173
"""
import csv
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
TABLE = HERE.parents[1] / "Project-T/Assets/Resources/Table/theLAB"
OPS = {">": "More", "<": "Less", "=": "Equal"}


def esc(text):
    return text.strip("\n").replace(",", r"\c").replace('"', r"\q").replace("\n", r"\n")


def load(name):
    raw = (TABLE / f"{name}.csv").read_bytes()
    text = raw.decode("utf-8-sig")
    rows = list(csv.reader(text.splitlines()))
    return dict(bom=raw.startswith(b"\xef\xbb\xbf"), eol="\r\n" if "\r\n" in text else "\n",
                head=rows[:3], rows={r[0]: r for r in rows[3:]})


def save(name, t):
    lines = []
    for row in t["head"] + list(t["rows"].values()):
        lines.append(",".join(f'"{c}"' if any(x in c for x in ',"\n') else c for c in row))
    data = t["eol"].join(lines) + t["eol"]
    (TABLE / f"{name}.csv").write_bytes(("﻿" if t["bom"] else "").encode() + data.encode())


def cond(expr):
    m = re.fullmatch(r"(Item_\w+)\s*([<>=])\s*(-?\d+)", expr.strip())
    if not m:
        raise ValueError(expr)
    return [m[1], OPS[m[2]], m[3]]


def result(target):
    target = target.strip()
    if not re.fullmatch(r"[RE]\d{4}(_P\d+)?(_[RE]\d{4}_P\d+)*", target):
        raise ValueError(target)
    return target if "_P" in target else target + "_P100"


def parse_choice(line):
    parts = [p.strip() for p in line[2:].split(" | ")]
    text, target = parts[0].rsplit(" @ ", 1)
    c = dict(type="Normal", gate=["Null", "Null", ""], text=text.strip(), fail=result(target),
             c1=["Null", "Null", ""], c2=["Null", "Null", ""], r1="", r2="", both="")
    for p in parts[1:]:
        if p[:2] in ("H ", "D "):
            c["type"] = "Hidden" if p[0] == "H" else "Dimmed"
            c["gate"] = cond(p[2:])
        elif p.startswith("if2 "):
            e, t = p[4:].split(" @ ")
            c["c2"], c["r2"] = cond(e), result(t)
        elif p.startswith("if "):
            e, t = p[3:].split(" @ ")
            c["c1"], c["r1"] = cond(e), result(t)
        elif p.startswith("both @ "):
            c["both"] = result(p[7:])
        else:
            raise ValueError(line)
    return c


def main():
    names = ("Story", "Story_load", "Choice", "Resource", "Ending", "Item_Definition")
    t = {n: load(n) for n in names}
    blocks, commands = [], []
    for path in sorted(HERE.glob("ch*.txt")):
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.startswith("== "):
                head = [p.strip() for p in line[3:].split(" | ")]
                blocks.append(dict(head=head, body=[], choices=[], src=path.name))
            elif line.startswith("!"):
                commands.append(line[1:].split(None, 3))
            elif line.startswith("#"):
                continue
            elif line.startswith("-> "):
                blocks[-1]["choices"].append(parse_choice(line))
            elif blocks:
                blocks[-1]["body"].append(line)
    seen = set()
    for b in blocks:
        key, opts = b["head"][0], dict(p.split("=", 1) if "=" in p else (p, "") for p in b["head"][1:])
        if key in seen:
            raise ValueError(f"{b['src']}: {key} 중복")
        seen.add(key)
        body = "\n".join(b["body"]).strip("\n")
        if key.startswith("Story_"):
            # keep: 기존 원문은 그대로 두고 선택지만 다시 쓴다.
            if "keep" not in opts and not body or not b["choices"] or len(b["choices"]) > 4:
                raise ValueError(f"{b['src']}: {key} 본문/선택지 확인")
            changes = [s.split(":") for s in opts.get("set", "").split(",") if s.strip()]
            if len(changes) > 2:
                raise ValueError(key + " set은 두 개까지")
            slots = [[k.strip(), v.strip()] for k, v in changes] + [["Null", ""]] * (2 - len(changes))
            group = "Choice_" + key
            if "keep" not in opts:
                t["Story"]["rows"][key] = [key, esc(body)]
                t["Story_load"]["rows"][key] = [key, group, *slots[0], *slots[1]]
                previous = t["Resource"]["rows"].get(key)
                audio = previous[1:4] if previous else ["", "", ""]
                t["Resource"]["rows"][key] = [key, *audio, opts.get("img", ""), esc(opts.get("toast", ""))]
            for old in [k for k, r in t["Choice"]["rows"].items() if r[1] == group]:
                del t["Choice"]["rows"][old]
            for i, c in enumerate(b["choices"], 1):
                cid = group + str(i)
                t["Choice"]["rows"][cid] = [cid, group, str(i), c["type"], *c["gate"], esc(c["text"]),
                                            *c["c1"], *c["c2"], c["both"], c["r1"], c["r2"], c["fail"]]
        elif key.startswith("Ending_"):
            title, _, desc = body.partition("\n")
            t["Ending"]["rows"][key] = [key, esc(title), esc(desc), "1" if "good" in opts else "0", ""]
        elif key.startswith("Item_"):
            title, _, desc = body.partition("\n")
            previous = t["Item_Definition"]["rows"].get(key)
            t["Item_Definition"]["rows"][key] = [key, esc(title), esc(desc), opts.get("kind", "0"),
                                                 "True" if "show" in opts else "False", previous[5] if previous else ""]
        else:
            raise ValueError(key)
    for cmd in commands:
        table = t["Item_Definition" if cmd[1] == "Item" else cmd[1]]
        header = table["head"][0]
        if cmd[0] == "del":
            table["rows"].pop(cmd[2], None)
        elif cmd[0] == "set":
            col, value = cmd[3].split("=", 1)
            table["rows"][cmd[2]][header.index(col)] = value
        else:
            raise ValueError(cmd)
    for n in names:
        save(n, t[n])
    print(f"{len(blocks)} blocks, {len(commands)} patches -> {TABLE}", file=sys.stderr)


if __name__ == "__main__":
    main()
