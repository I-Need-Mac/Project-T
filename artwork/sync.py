"""Copy editable artwork to the paths used by the app, web and story builder."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
from PIL import Image


ARTWORK = Path(__file__).resolve().parent
ROOT = ARTWORK.parent


def copy_images(source, target):
    for image in sorted(source.iterdir()):
        if image.suffix in {".jpg", ".png"}:
            shutil.copyfile(image, target / image.name)


if __name__ == "__main__":
    formats = {".jpg": "JPEG", ".png": "PNG"}
    for source in ARTWORK.rglob("*"):
        if source.is_symlink():
            raise ValueError(f"Artwork cannot be a symlink: {source}")
        if source.is_file() and source.suffix in formats:
            with Image.open(source) as image:
                if image.format != formats[source.suffix]:
                    raise ValueError(f"Image and filename formats differ: {source}")
                image.verify()
    last_signal = ROOT / "LastSignal-v4/LastSignal"
    story = json.loads((last_signal / "story.json").read_text())
    for asset in story["assets"].values():
        if asset.get("ratio"):
            filename = asset["file"]
            shutil.copyfile(ARTWORK / "LastSignal" / filename, last_signal / filename)
    copy_images(ARTWORK / "website", ROOT / "website/public/assets")
    copy_images(ARTWORK / "app", ROOT / "mobile/assets")
    subprocess.run([sys.executable, "-B", str(ROOT / "mobile/scripts/import_stories.py")], check=True)
