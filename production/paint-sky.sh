#!/bin/sh
set -eu
mkdir -p .work
clang++ -O3 -std=c++17 production/sky.cpp -o .work/sky
.work/sky > .work/sky.ppm
cwebp -quiet -q 96 .work/sky.ppm -o public/art/sky.webp
ffmpeg -loglevel error -y -i public/art/sky.webp -vf scale=1280:-1 -frames:v 1 .work/sky.jpg
