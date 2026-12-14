set -e
v=문장사이_theLAB_RYTA_ingame.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,channels,nb_frames,duration -of compact "$v"
ffmpeg -v error -xerror -i "$v" -vf "select='eq(n,402)+eq(n,516)+eq(n,588)+eq(n,1182)+eq(n,1290)+eq(n,1374)',scale=480:270,tile=2x3" -frames:v 1 -y review.jpg -map 0:a -f null -
ffmpeg -v error -ss 13.36 -i "$v" -frames:v 1 -q:v 2 -y gameplay-preview.jpg
ls -lh "$v"
