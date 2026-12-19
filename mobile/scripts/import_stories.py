"""Rebuild the bundled story packs and resized artwork from the source CSVs."""
import csv
from filecmp import cmp
import json
import re
import runpy
import shutil
from pathlib import Path

from PIL import Image, ImageOps

MOBILE = Path(__file__).resolve().parents[1]
RESOURCES = MOBILE.parent / "Project-T/Assets/Resources"
SOURCES = MOBILE.parent / "artwork"
ART = MOBILE / "assets/art"
DATA = MOBILE / "src/data"


def sync_unity_art(source, target):
    if not target.is_file() or not cmp(source, target, shallow=False):
        shutil.copyfile(source, target)
    return source


def table(folder, name):
    with (folder / f"{name}.csv").open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        next(reader)
        next(reader)
        return {row[reader.fieldnames[0]]: row for row in reader}


def prose(value):
    return value.replace(r"\c", ",").replace(r"\q", '"').replace(r"\n", "\n").strip()


def rule(row, keys):
    item, op, value = (row[k] for k in keys)
    return None if item == "Null" else [item, op, value]


def outcomes(value):
    if not value:
        return []
    pairs = re.fullmatch(r"(?:[RE]\d+_P\d+)(?:_[RE]\d+_P\d+)*", value)
    if not pairs:
        raise ValueError(value)
    return [[("Story_" if kind == "R" else "Ending_") + n, int(weight)]
            for kind, n, weight in re.findall(r"([RE])(\d+)_P(\d+)", value)]


def export_book(book):
    folder = RESOURCES / "Table" / book
    story = table(folder, "Story")
    resources = table(folder, "Resource")
    choices = table(folder, "Choice")
    anchors = json.loads(Path(__file__).with_name("sfx-anchors.json").read_text())[book]
    placements = {}
    with (MOBILE.parent / "manuscript/삽화순서.csv").open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            if row["작품"] != book:
                continue
            node = row["장면"]
            if node in placements:
                raise ValueError(f"{book}/{node}: duplicate illustration order")
            placements[node] = row
    sounds = {}
    music = {}
    scenes = {}
    images = {}
    for key, load in table(folder, "Story_load").items():
        actions = []
        for i in range(1, 5):
            cid = load["choice_group_ID"] + str(i)
            if cid not in choices:
                continue
            row = choices[cid]
            actions.append(dict(id=cid, text=prose(row["choice_text_ID"]), kind=row["Choice_type"],
                gate=rule(row, ("hidden_Choice_condition_type", "hidden_Choice_condition_Standard", "hidden_Choice_condition_value")),
                first=rule(row, ("condition1_type", "condition1_standard", "condition1_value")),
                second=rule(row, ("condition2_type", "condition2_standard", "condition2_value")),
                results=[outcomes(row[col]) for col in ("fail_result", "Condition1_result", "Condition2_result", "And_result")]))
        changes = [[load["Target"+n+"_type"], int(load["Target"+n+"_change_value"])]
                   for n in ("1","2") if load["Target"+n+"_type"] != "Null"]
        image = resources[key]["Illustration"]
        if image:
            images[image] = sync_unity_art(SOURCES / book / image, RESOURCES / "Art" / image)
        scenes[key] = dict(text=prose(story[key]["story"]), image=image or None, changes=changes,
                           toast=prose(resources[key]["Toast"]), choices=actions)
        if image:
            row = placements.pop(key, {})
            order = {"이미지-텍스트": "image-text", "텍스트-이미지": "text-image",
                     "텍스트-이미지-텍스트": "text-image-text"}.get(row.get("순서"))
            if not order:
                raise ValueError(f"{book}/{key}: missing or invalid illustration order")
            scenes[key]["imageOrder"] = order
            phrase = row["삽화 직전 문구"]
            if order == "text-image-text":
                text = scenes[key]["text"]
                if not phrase or text.count(phrase) != 1 or text.endswith(phrase):
                    raise ValueError(f"{book}/{key}: invalid illustration placement: {phrase}")
                scenes[key]["imageAfter"] = phrase
            elif phrase:
                raise ValueError(f"{book}/{key}: unexpected illustration anchor")
        track = resources[key]["BGM"]
        if track:
            if not re.fullmatch(r"bgm_[a-z0-9_]+", track):
                raise ValueError(f"{book}/{key}: invalid music name {track}")
            scenes[key]["bgm"] = track
            music[track] = RESOURCES / "Sound" / book / (track + ".mp3")
        sound = resources[key]["SFX"]
        if sound:
            if not re.fullmatch(r"[a-z0-9_]+", sound):
                raise ValueError(f"{book}/{key}: invalid SFX name {sound}")
            audio_folder = "Shared" if sound.startswith("fx_") else book
            sounds[sound] = RESOURCES / "Sound" / audio_folder / (sound + ".mp3")
            scenes[key]["sfx"] = sound
            if key in anchors:
                anchor = anchors.pop(key)
                if anchor not in scenes[key]["text"]:
                    raise ValueError(f"{book}/{key}: missing SFX anchor {anchor}")
                scenes[key]["sfxAt"] = anchor
    if placements:
        raise ValueError(f"{book}: orphaned illustration placements {placements}")
    if anchors:
        raise ValueError(f"{book}: orphaned SFX anchors {anchors}")
    lines = ["// Generated by scripts/import_stories.py."]
    for group, files in [("effects", sounds), ("music", music)]:
        lines.append(f"export const {group}: Record<string, number> = {{")
        for name, source in sorted(files.items()):
            audio_folder = source.parent.name
            dest = MOBILE / "assets/audio" / audio_folder
            dest.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest / source.name)
            lines.append(f'  "{name}": require("../../assets/audio/{audio_folder}/{source.name}"),')
        lines.append("};")
    (DATA / f"{book}.sfx.ts").write_text("\n".join(lines + [""]))
    endings = {k:dict(title=prose(v["ending_text"]), text=prose(v["ending_description"]),
                      good=v["ending_type"] != "0") for k,v in table(folder,"Ending").items()}
    items = {}
    icons = ["// Generated by scripts/import_stories.py.", "export const itemImages: Record<string, number> = {"]
    for key, row in table(folder, "Item_Definition").items():
        item = items[key] = dict(name=row["Item_name"].strip(), description=prose(row["Item_description"]),
                                 kind=int(row["Item_type"]), visible=row["Is_Show"] == "True")
        image = row["Image_Path"].strip()
        if image and (item["visible"] or item["kind"] == 2):
            if not re.fullmatch(r"Items/[A-Za-z0-9_-]+[.]png", image):
                raise ValueError(f"{book}/{key}: invalid item image {image}")
            dest = MOBILE / "assets" / image
            dest.parent.mkdir(parents=True, exist_ok=True)
            source = sync_unity_art(SOURCES / image, RESOURCES / "Art" / image)
            shutil.copyfile(source, dest)
            item["image"] = image
            icons.append(f'  "{image}": require("../../assets/{image}"),')
    (DATA / f"{book}.items.ts").write_text("\n".join(icons + ["};", ""]))
    config = json.loads((MOBILE / "stories" / f"{book}.json").read_text())
    for key, details in config.get("itemDetails", {}).items():
        items[key]["details"] = details
    for node in config.get("importantScenes", []):
        for choice in scenes[node]["choices"]:
            choice["important"] = True
    secrets = set(config.get("secretChoices", []))
    for scene in scenes.values():
        for choice in scene["choices"]:
            if choice["id"] in secrets:
                choice["secret"] = True
                secrets.discard(choice["id"])
    if secrets:
        raise ValueError(f"{book}: unknown secretChoices {sorted(secrets)}")
    payload = dict(scenes=scenes, endings=endings, items=items)
    if config.get("inheritMusic"):
        payload["inheritMusic"] = config["inheritMusic"]
    if book == "theLAB":
        layout = MOBILE.parent / "manuscript/theLAB/mobile.py"
        runpy.run_path(str(layout))["place"](payload)
    inserts = dict(config.get("illustrationAfter", {}))
    for key, image in config.get("illustrations", {}).items():
        entry = endings[key] if key in endings else scenes[key]
        if entry.get("image") or not re.fullmatch(r"[a-z0-9_]+[.]jpg", image):
            raise ValueError(f"{book}/{key}: invalid or duplicate art")
        entry["image"] = image
        if key in scenes:
            entry["imageOrder"] = "text-image"
            if key in inserts:
                phrase = inserts.pop(key)
                if not phrase or entry["text"].count(phrase) != 1 or entry["text"].endswith(phrase):
                    raise ValueError(f"{book}/{key}: invalid illustration placement: {phrase}")
                entry.update(imageOrder="text-image-text", imageAfter=phrase)
        images[image] = SOURCES / book / image
    if inserts:
        raise ValueError(f"{book}: orphaned illustration placements {inserts}")
    (DATA / f"{book}.json").write_text(json.dumps(payload,
                                          ensure_ascii=False,separators=(",",":"))+"\n")
    return images


if __name__ == "__main__":
    ART.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    images = export_book("RYTA") | export_book("theLAB")
    images["lab-cover"] = sync_unity_art(SOURCES / "theLAB/cover.png", RESOURCES / "Art/The LAB_title.png")
    images["ryta-cover"] = sync_unity_art(SOURCES / "RYTA/cover.png", RESOURCES / "Art/Assets.xcassets/AppIcon.appiconset/1024.png")
    lines = ["// Generated by scripts/import_stories.py.", "export const artwork: Record<string, number> = {"]
    ratios = ["export const artworkRatio: Record<string, number> = {"]
    for key, path in images.items():
        if path.suffix == ".jpg":
            with Image.open(path) as art:
                if art.format != "JPEG":
                    raise ValueError(f"Expected a JPEG: {path}")
                ratios.append(f'  "{key}": {art.width} / {art.height},')
            shutil.copyfile(path, ART / path.name)
            lines.append(f'  "{key}": require("../../assets/art/{path.name}"),')
            continue
        filename = re.sub(r"[^a-z0-9]+", "_", Path(key).stem.lower()).strip("_") + ".jpg"
        with Image.open(path) as original:
            im = ImageOps.exif_transpose(original).convert("RGBA")
            im.thumbnail((1024, 1280))
            paper = Image.new("RGB", im.size, "#faf7f1")
            paper.paste(im, mask=im.getchannel("A"))
            paper.save(ART / filename, quality=84, optimize=True)
        ratios.append(f'  "{key}": {im.width} / {im.height},')
        lines.append(f'  "{key}": require("../../assets/art/{filename}"),')
    (DATA / "artwork.ts").write_text("\n".join(lines + ["};"] + ratios + ["};", ""]))
