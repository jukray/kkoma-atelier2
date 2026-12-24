"""모든 문장을 녹음합니다.

준비: pip install sherpa-onnx soundfile numpy, ffmpeg
      sherpa-onnx 릴리스의 supertonic-3 (음성)와 sense-voice (검사용 음성 인식) 모델
사용: python make.py synth lines.json <작업폴더> <목소리 0-9> [<조각 i/n>]
      python make.py pack  lines.json <작업폴더> <출력폴더>
"""
import collections, hashlib, json, os, re, subprocess, sys
import numpy as np

SPEED, RATE = 0.93, 24000

def script(key):
    """조각이 문장 중간이면 이어지는 억양으로, 끝이면 끝맺는 억양으로 읽게 합니다."""
    if key.endswith('…'):
        t = key[:-1]
        return t if t.endswith(',') else t + ','
    return key if re.search(r'[.!?,]$', key) else key + '.'

def fid(key): return hashlib.sha1(key.encode()).hexdigest()[:16]

def trim(x, sr):
    n = int(sr * .01)
    e = np.array([np.sqrt(np.mean(x[i:i + n] ** 2)) for i in range(0, len(x) - n, n)])
    on = np.where(e > max(.006, e.max() * .025))[0]
    if not len(on): return x
    a, b = max(0, on[0] - 2) * n, min(len(x), (on[-1] + 7) * n)
    y = x[a:b].copy()
    f = int(sr * .008); y[:f] *= np.linspace(0, 1, f); f = int(sr * .04); y[-f:] *= np.linspace(1, 0, f)
    return y

def level(x):
    """큰 부분의 크기를 기준으로 모든 조각의 소리 크기를 맞춥니다."""
    n = 1024
    e = np.array([np.mean(x[i:i + n] ** 2) for i in range(0, max(1, len(x) - n), n)])
    loud = np.sqrt(np.mean(e[e >= e.max() * .1])) if len(e) else .1
    y = x * (.13 / max(loud, 1e-4))
    p = np.abs(y).max()
    return y * min(1, .92 / p)

def synth(lines, work, sid, part):
    from lib import tts, asr, gen, hear, cer
    i, n = map(int, part.split('/'))
    os.makedirs(work, exist_ok=True)
    t, r = tts(), asr()
    todo = [l for k, l in enumerate(lines) if k % n == i]
    for k, l in enumerate(todo):
        key = l['key']; out = f'{work}/{fid(key)}'
        if os.path.exists(out + '.mp3'): continue
        text = script(key); best = None
        for attempt in range(5):
            x, sr = gen(t, text, sid, SPEED)
            heard = hear(r, x, sr); e = cer(key, heard)
            if best is None or e < best[0]: best = (e, x, heard)
            if e <= .1: break
        e, x, heard = best
        sec = save(x, sr, out + '.mp3')
        json.dump({'key': key, 'cer': round(e, 3), 'heard': heard, 'sec': round(sec, 2)}, open(out + '.json', 'w'), ensure_ascii=False)

def save(x, sr, out):
    x = level(trim(x, sr))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', str(RATE), '-c:a', 'libmp3lame', '-b:a', '40k', out], input=x.astype('<f4').tobytes(), check=True)
    return len(x) / sr

def pack(lines, work, out, voice):
    os.makedirs(out, exist_ok=True)
    for f in os.listdir(out):
        if f.endswith('.bin'): os.remove(f'{out}/{f}')
    groups = collections.defaultdict(list)
    for l in lines: groups[l['pack']].append(l['key'])
    files, clips = [], {}
    for name, keys in groups.items():
        blob = b''
        for key in keys:
            d = open(f'{work}/{fid(key)}.mp3', 'rb').read()
            clips[key] = [len(files), len(blob), len(d)]; blob += d
        kind = 'name' if name.startswith('name:') else name
        fn = f'{kind}-{hashlib.sha1(blob).hexdigest()[:10]}.bin'
        open(f'{out}/{fn}', 'wb').write(blob); files.append(fn)
    json.dump({'voice': voice, 'files': files, 'clips': clips}, open(f'{out}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(clips), 'clips', len(files), 'files', sum(os.path.getsize(f'{out}/{f}') for f in files) // 1024, 'KB')

if __name__ == '__main__':
    lines = json.load(open(sys.argv[2]))['clips']
    if sys.argv[1] == 'synth': synth(lines, sys.argv[3], int(sys.argv[4]), sys.argv[5] if len(sys.argv) > 5 else '0/1')
    else: pack(lines, sys.argv[3], sys.argv[4], 'Supertonic 3')
