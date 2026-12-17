#!/bin/sh
set -eu
mkdir -p share .work/film
ffmpeg -hide_banner -loglevel error -y -i .work/film/master-silent.mp4 -i .work/film/mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 224k -ar 48000 -af volume=-0.6dB \
  -movflags +faststart -metadata title='The Last Panel' \
  -metadata artist='Hugo Alves with Astra' \
  -metadata comment='An unofficial noncommercial adaptation of Internet Friends by Randall Munroe, https://xkcd.com/3338/ (CC BY-NC 2.5). Lettering by ipython/xkcd-font contributors (CC BY-NC 3.0).' \
  'share/The Last Panel.mp4'
ffprobe -v error -show_entries stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,duration,nb_frames,color_space,sample_rate,channels:format=duration,size -of json 'share/The Last Panel.mp4'
ffmpeg -hide_banner -loglevel info -i 'share/The Last Panel.mp4' -af ebur128=peak=true -f null - 2>&1 | tail -16
