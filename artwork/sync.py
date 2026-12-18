"""Copy editable artwork to the paths used by the app, web and story builder."""
import json
from pathlib import Path
import shutil
import subprocess
import sys


ARTWORK = Path(__file__).resolve().parent
ROOT = ARTWORK.parent


def copy_images(source, target):
    for image in sorted(source.iterdir()):
        if image.suffix in {".jpg", ".png"}:
            shutil.copyfile(image, target / image.name)


if __name__ == "__main__":
    last_signal = ROOT / "LastSignal-v4/LastSignal"
    story = json.loads((last_signal / "story.json").read_text())
    for asset in story["assets"].values():
        if asset.get("ratio"):
            filename = asset["file"]
            shutil.copyfile(ARTWORK / "LastSignal" / filename, last_signal / filename)
    copy_images(ARTWORK / "website", ROOT / "website/public/assets")
    copy_images(ARTWORK / "app", ROOT / "mobile/assets")
    subprocess.run([sys.executable, "-B", str(ROOT / "mobile/scripts/import_stories.py")], check=True)
