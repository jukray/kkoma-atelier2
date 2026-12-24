"""발음이 의심스러운 조각만 여러 번 다시 녹음해 가장 정확한 것을 남깁니다: python retry.py lines.json <작업폴더> <목소리> [기준]"""
import json, subprocess, sys, os
from make import fid, script, trim, level, RATE
from lib import tts, asr, gen, hear, cer
lines, work, sid = json.load(open(sys.argv[1]))['clips'], sys.argv[2], int(sys.argv[3])
limit = float(sys.argv[4]) if len(sys.argv) > 4 else .12
t, r = tts(), asr()
for l in lines:
    out = f"{work}/{fid(l['key'])}"; m = json.load(open(out + '.json'))
    if l['name'] or m['cer'] < limit: continue
    best = None
    for n in range(12):
        x, sr = gen(t, script(l['key']), sid, (.85, .9, .97)[n % 3], 16); h = hear(r, x, sr); e = cer(l['key'], h)
        if e < (best[0] if best else m['cer']): best = (e, x, h)
        if best and best[0] <= .04: break
    if not best: print('그대로', l['key'], m['heard']); continue
    e, x, h = best; x = level(trim(x, sr))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', str(RATE), '-c:a', 'libmp3lame', '-b:a', '40k', out + '.mp3'], input=x.astype('<f4').tobytes(), check=True)
    json.dump({'key': l['key'], 'cer': round(e, 3), 'heard': h, 'sec': round(len(x) / sr, 2)}, open(out + '.json', 'w'), ensure_ascii=False)
    print(m['cer'], '→', round(e, 3), l['key'], '|', h)
