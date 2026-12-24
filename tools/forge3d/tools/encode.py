"""Kareleri birlestirip filmi kodlar. kullanim: encode.py <kare klasoru> intro|end cikti.mp4 [crf]"""
import os, shutil, subprocess, sys
src, film, out = sys.argv[1:4]
crf = sys.argv[4] if len(sys.argv) > 4 else '25'
# (parca, ilk kare, son kare): 'crown' iki kesme tasir, araya safak girer
ORDER = {'intro': [('city', 0, 156), ('rise', 0, 144), ('throne', 0, 132), ('ula', 0, 165), ('gate', 0, 201)],
         'end': [('crown', 0, 99), ('dawn', 0, 216), ('crown', 99, 207)]}
CUTS = {'intro': [0, 5.2, 10, 12.7, 14.4, 18.4, 19.9, 23.3, 24.45], 'end': [0, 3.3, 7.5, 10.5]}
seq = src.rstrip('/') + '_seq'
shutil.rmtree(seq, ignore_errors=True)
os.makedirs(seq)
n = 0
for part, a, b in ORDER[film]:
    for i in range(a, b):
        os.symlink(os.path.abspath(f'{src}/{part}/{i:04d}.jpg'), f'{seq}/{n:04d}.jpg')
        n += 1
# Dokununca kesmeye atlanabilsin: her kesme basinda anahtar kare
keys = ','.join(str(t) for t in CUTS[film])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '30', '-i', f'{seq}/%04d.jpg', '-c:v', 'libx264', '-preset', 'slower', '-crf', crf,
                '-tune', 'animation', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-force_key_frames', keys, '-g', '150', '-an', '-movflags', '+faststart', out], check=True)
print(n, 'kare', os.path.getsize(out) // 1024, 'KB')
