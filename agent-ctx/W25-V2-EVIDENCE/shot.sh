#!/bin/bash
# usage: shot.sh name.png  — capture Xvfb :99 full screen
ffmpeg -hide_banner -loglevel error -y -f x11grab -video_size 1280x800 -i :99 -frames:v 1 "/tmp/w25/v2/$1" 2>>/tmp/w25/v2/ffmpeg.err
