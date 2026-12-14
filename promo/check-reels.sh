set -eo pipefail
cd "$(dirname "$0")"
for n in "$@";do
 f="${n}_Reels.mp4"
 ffprobe -v error -show_entries stream=codec_name,width,height,channels,nb_frames,duration,r_frame_rate -of compact "$f"
 ffmpeg -v error -xerror -i "$f" -vf "select='eq(n,552)+eq(n,719)+eq(n,994)+eq(n,1170)',scale=324:576,tile=4x1" -frames:v 1 -y "$n-final.jpg" -map 0:a -map 0:v -f null -
 ffmpeg -v error -ss 8.67 -i "$f" -frames:v 1 -q:v 1 -y "${n}_cover.jpg"
done
