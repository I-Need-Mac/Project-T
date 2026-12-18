"""Mobile layout applied automatically by import_stories.py before export.

Keep mobile-only cuts here so other books and the shared Unity placement sheet
stay untouched. Every reused image is already registered in artwork.ts.
"""
import json
from pathlib import Path

BOOK = Path(__file__).resolve().parents[2] / "mobile/src/data/theLAB.json"

# The shared sheet uses entire legacy phrases as keys. Update text and key together.
COPY = {
    "0000": "소파에는 아이 하나가 앉아 큐브를 맞추고 있습니다.",
    "0149": "든 연구원은 아이의 걸음에 맞춰 천천히 걷습니다.",
    "0001": "두리번거리다 다시 큐브를 돌립니다.",
    "0006": "허공에 뜬 큐브를 매섭게 노려봅니다.",
    "0055": "아이가 뿌듯한 얼굴로 그 곁에 앉습니다.",
    "0056": "한참 망설이다 제 머플러를 풀어 덮어 줍니다.",
    "0133": "연구원이 고개를 빼꼼 내밀고 방 안을 살핍니다.",
    "0214": "드라이버가 박힌 자리엔 짙은 얼룩이 번져 있습니다.",
}

# The first day's objects return on mutually exclusive paths.
CUTS = {
    "0654": ("22", "'아이'는 하얀 방에서 큐브를 맞춥니다."),
    "0674": ("40", "스노우는 흐트러진 큐브를 한참 내려다봅니다."),
    "0781": ("01", "방은 밤에도 하얗게 밝혀져 있습니다."),
    "0783": ("17", "'아이'는 다시 하얀 방에서 큐브를 맞춥니다."),
}


def place(book):
    scenes = book["scenes"]
    for node, replacement in COPY.items():
        scene = scenes["Story_" + node]
        anchor = scene["imageAfter"]
        if scene["text"].count(anchor) != 1:
            raise ValueError(node)
        scene["text"] = scene["text"].replace(anchor, replacement)
        scene["imageAfter"] = replacement
    for node, (number, anchor) in CUTS.items():
        scene = scenes["Story_" + node]
        image = f"story_Image_LAB_{number}.png"
        if scene["image"] not in (None, image) or scene["text"].count(anchor) != 1:
            raise ValueError(node)
        scene.update(image=image, imageOrder="text-image-text", imageAfter=anchor)


if __name__ == "__main__":
    data = json.loads(BOOK.read_text(encoding="utf-8"))
    place(data)
    BOOK.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
