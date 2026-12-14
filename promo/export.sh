#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")"
node game.mjs | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgba -s 1920x1080 -r 30 -i - -i game.wav -c:v libx264 -threads 8 -preset veryfast -crf 16 -pix_fmt yuv420p -colorspace bt709 -color_trc bt709 -color_primaries bt709 -vf scale=out_color_matrix=bt709 -c:a aac -b:a 256k -movflags +faststart '문장사이_theLAB_RYTA_ingame.mp4'
