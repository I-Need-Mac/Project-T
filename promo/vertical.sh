#!/bin/bash
set -eo pipefail
cd "$(dirname "$0")"
for i in "$@";do
node reels.mjs "$i" | ffmpeg -v error -y -f rawvideo -pix_fmt rgba -s 1080x1920 -r 30 -i - -i "$i.m4a" -c:v libx264 -threads 6 -preset veryfast -crf 16 -pix_fmt yuv420p -colorspace bt709 -color_trc bt709 -color_primaries bt709 -vf scale=out_color_matrix=bt709 -c:a copy -movflags +faststart "${i}_Reels.mp4"
done
