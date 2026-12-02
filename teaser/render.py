import json, subprocess, os, re
T = os.path.expanduser('~/workspace/game-mmorpg-turnbase/teaser')
A, W = T + '/assets', T + '/work'
sc = json.load(open(W + '/scenes.json'))
FPS = 30
os.chdir(T)

def run(cmd):
    print('+', ' '.join(cmd[:6]), '...', flush=True)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stderr[-2500:]); raise SystemExit(1)

IMG = {'stars': 'stars.png', 'eclipse': 'field.png', 'monster': 'monster.png',
       'hero': 'hero.png', 'battle': 'battle.png', 'town': 'town.png', 'endcard': 'endcard.png'}
seg_files = []
for name, t0, t1 in sc['cuts']:
    if os.path.exists(f'{W}/seg-{name}.mp4'):
        seg_files.append(f'{W}/seg-{name}.mp4'); continue
    dur = t1 - t0
    frames = max(1, round(dur * FPS))
    grade = ''
    if name == 'eclipse':
        grade = 'eq=brightness=0.52:saturation=0.62,colorbalance=bs=0.28:bm=0.14:bh=0.06,'
    zoom_end = 0.045 if name in ('battle', 'monster') else (0.10 if name in ('stars', 'hero', 'endcard') else 0.13)
    vf = (f"scale=2160:3840:flags=lanczos,{grade}"
          f"zoompan=z='1+{zoom_end}*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
          f":d={frames}:s=1080x1920:fps={FPS},"
          f"fade=t=in:st=0:d={0.9 if name == 'stars' else 0.5}")
    if name != 'endcard':
        vf += f",fade=t=out:st={dur - 0.5:.2f}:d=0.5"
    out = f'{W}/seg-{name}.mp4'
    run(['ffmpeg', '-y', '-v', 'error', '-i', f'{A}/{IMG[name]}', '-vf', vf,
         '-t', f'{dur:.3f}', '-c:v', 'libx264', '-preset', 'fast', '-crf', '17', '-pix_fmt', 'yuv420p', out])
    seg_files.append(out)
    print('segmen', name, f'{dur:.2f}s', flush=True)

with open(W + '/concat.txt', 'w') as f:
    for sf in seg_files: f.write(f"file '{sf}'\n")
run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', W + '/concat.txt', '-c', 'copy', W + '/video-raw.mp4'])

# ---------- Audio ----------
def volumedetect(path):
    r = subprocess.run(['ffmpeg', '-i', path, '-af', 'volumedetect', '-f', 'null', '-'],
                       capture_output=True, text=True)
    m = re.search(r'mean_volume:\s*(-?[\d.]+) dB', r.stderr)
    return float(m.group(1))
mean_vo = volumedetect(W + '/vo.mp3')
gain = -20.0 - mean_vo
print('VO mean', mean_vo, '-> gain', round(gain, 2), 'dB', flush=True)

CHORDS = [(146.83, 220.00, 293.66, 349.23), (116.54, 174.61, 233.08, 293.66),
          (174.61, 220.00, 261.63, 349.23), (130.81, 196.00, 261.63, 329.63)]
bed_parts = []
for i, fr in enumerate(CHORDS):
    expr = '+'.join(f'{a}*sin(2*PI*{f}*t)' for a, f in zip([0.22, 0.16, 0.13, 0.10], fr))
    out = f'{W}/bed{i}.wav'
    run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', f'aevalsrc={expr}:s=48000:d=12',
         '-af', 'lowpass=f=900', out])
    bed_parts.append(out)
fc = '[0:a][1:a]acrossfade=d=2.5:c1=tri:c2=tri[x1];[x1][2:a]acrossfade=d=2.5:c1=tri:c2=tri[x2];[x2][3:a]acrossfade=d=2.5:c1=tri:c2=tri[bed]'
run(['ffmpeg', '-y', '-v', 'error', '-i', bed_parts[0], '-i', bed_parts[1], '-i', bed_parts[2], '-i', bed_parts[3],
     '-filter_complex', fc, '-map', '[bed]', W + '/bed.wav'])

def boom(path):
    run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i',
         'aevalsrc=0.9*sin(2*PI*(105-65*min(t/1.15\\,1))*t)*exp(-2.2*t):s=48000:d=1.4',
         '-af', 'lowpass=f=300', path])
boom(W + '/boom.wav')
run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anoisesrc=d=0.5:c=pink:r=48000',
     '-af', 'bandpass=f=750:width_type=o:w=1.2,afade=t=in:st=0:d=0.18,afade=t=out:st=0.3:d=0.2,volume=0.5', W + '/whoosh.wav'])

cuts = {c[0]: (c[1], c[2]) for c in sc['cuts']}
inputs = ['-i', W + '/vo.mp3', '-i', W + '/bed.wav', '-i', W + '/boom.wav', '-i', W + '/boom.wav']
delays = [900, 0, int(cuts['eclipse'][0] * 1000), int(cuts['endcard'][0] * 1000)]
labels = [f'[0:a]volume={gain:.2f}dB,adelay=900:all=1[vo]',
          '[1:a]volume=0.30,atrim=0:39.2[bed]',
          '[2:a]volume=0.8,adelay=' + str(delays[2]) + ':all=1[b1]',
          '[3:a]volume=0.9,adelay=' + str(delays[3]) + ':all=1[b2]']
mix_ins = '[vo][bed][b1][b2]'
nxt = 4
for nm in ('monster', 'hero', 'battle', 'town'):
    inputs += ['-i', W + '/whoosh.wav']
    d = int(cuts[nm][0] * 1000)
    labels.append(f'[{nxt}:a]volume=0.35,adelay={d}:all=1[w{nxt}]')
    mix_ins += f'[w{nxt}]'
    nxt += 1
fc = ';'.join(labels) + f';{mix_ins}amix=inputs={nxt}:normalize=0,alimiter=limit=0.95,afade=t=out:st=37.9:d=1.3,atrim=0:39.2[mix]'
run(['ffmpeg', '-y', '-v', 'error', *inputs, '-filter_complex', fc, '-map', '[mix]', W + '/mix.wav'])

run(['ffmpeg', '-y', '-v', 'error', '-i', W + '/video-raw.mp4', '-i', W + '/mix.wav',
     '-vf', 'subtitles=' + W + '/karaoke.ass', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
     '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', T + '/navagraha-teaser-v3.mp4'])
print('RENDER SELESAI ->', T + '/navagraha-teaser-v3.mp4')
