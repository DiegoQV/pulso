"""Encode the transparent Cycles render, keeping the still and movie registered."""
from pathlib import Path
from subprocess import run
from shutil import which

ffmpeg = which("ffmpeg")
if not ffmpeg:
    import imageio_ffmpeg
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()

root = Path(__file__).resolve().parents[1]
src = root / ".shots" / "frames-v2"
out = root / "public" / "product"
out.mkdir(parents=True, exist_ok=True)

def encode(*args):
    run([ffmpeg,"-hide_banner","-loglevel","error","-y",*args], check=True)

encode("-i",src / "master.png","-vf","scale=1000:400:flags=lanczos",
       "-c:v","libwebp","-quality","94",out / "pulso.webp")
# Render each distinct pose once. Frame 31 is closed, frame 88 fully open.
from shutil import copyfile
for f in range(32,43):
    copyfile(src / "031.png",src / ("%03d.png"%f))
encode("-framerate","24","-start_number","1","-i",src / "%03d.png",
       "-vf","format=yuva420p,tpad=stop=14:stop_mode=clone",
       "-frames:v","102","-an","-c:v","libvpx-vp9","-pix_fmt","yuva420p",
       "-auto-alt-ref","0","-b:v","0","-crf","17","-row-mt","1","-speed","2",
       out / "pulso.webm")
