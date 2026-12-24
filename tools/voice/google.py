"""구글 Cloud Text-to-Speech(Chirp 3 HD)로 모든 문장을 녹음합니다. GitHub Actions에서 실행합니다.

python google.py samples <출력폴더>                    목소리별로 같은 문장을 녹음
python google.py all <작업폴더> <목소리> [이름들] [제목들]   모두 녹음해 public/voice와 dist/voice에 넣음
환경 변수 GOOGLE_TTS_KEY: API 키. 화면에 찍거나 파일에 쓰지 않습니다.
"""
import base64, hashlib, io, json, os, re, shutil, sys, threading, time, urllib.error, urllib.request, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from make import fid, pack, save, script

ROOT = Path(__file__).resolve().parents[2]
URL = os.environ.get('GOOGLE_TTS_URL', 'https://texttospeech.googleapis.com') + '/v1/text:synthesize'
VOICES = ['Sulafat', 'Leda', 'Achernar', 'Vindemiatrix', 'Aoede', 'Zephyr', 'Kore']
MINE = ROOT / 'tools/voice/my-names.json'
TRIES = 3
spent = 0
lock = threading.Lock()


class Stop(Exception):
    """다시 해도 소용없는 문제. 사람이 읽을 설명을 담습니다."""


def explain(code, body):
    try: msg = json.loads(body)['error']['message']
    except Exception: msg = body[:300]
    msg = re.sub(r'AIza[\w-]+', '(키)', msg)
    if 'API key not valid' in msg: tip = 'API 키가 올바르지 않아요. GitHub 비밀 값 GOOGLE_TTS_KEY를 다시 넣어 주세요.'
    elif 'billing' in msg.lower(): tip = 'Google Cloud 프로젝트에 결제 계정이 연결되어 있지 않아요.'
    elif 'has not been used' in msg or 'disabled' in msg: tip = 'Google Cloud에서 Cloud Text-to-Speech API를 "사용"으로 켜 주세요. 켠 뒤 몇 분 걸릴 수 있어요.'
    elif 'blocked' in msg or 'restrict' in msg.lower(): tip = 'API 키의 제한 설정에서 Cloud Text-to-Speech API를 허용해 주세요. 웹사이트 제한은 "없음"이어야 해요.'
    else: tip = '구글이 요청을 거절했어요.'
    return f'{tip}\n(구글 응답 {code}: {msg})'


def synth(text, voice):
    global spent
    body = json.dumps({
        'input': {'text': text},
        'voice': {'languageCode': 'ko-KR', 'name': f'ko-KR-Chirp3-HD-{voice}'},
        'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': 24000},
    }).encode()
    wait = 2
    for attempt in range(9):
        req = urllib.request.Request(URL, body, {'Content-Type': 'application/json', 'X-Goog-Api-Key': os.environ['GOOGLE_TTS_KEY'].strip()})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = base64.b64decode(json.load(r)['audioContent'])
            with lock: spent += len(text)
            with wave.open(io.BytesIO(raw)) as w:
                return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32768, w.getframerate()
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500: raise Stop(explain(e.code, e.read().decode('utf8', 'replace')))
            last = explain(e.code, e.read().decode('utf8', 'replace'))
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last = str(e)
        time.sleep(wait)
        wait = min(40, wait * 1.8)
    raise Stop(f'여러 번 다시 해도 연결되지 않았어요. {last}')


def checker():
    """음성 인식 모델이 있으면 발음을 확인하는 함수, 없으면 None"""
    try:
        from lib import asr, cer, hear
        r = asr()
    except Exception as e:
        print('발음 검사 없이 녹음합니다:', type(e).__name__)
        return None
    def check(key, x, sr):
        with lock: h = hear(r, x, sr)
        return cer(key, h), h
    return check


def record(key, work, voice, check):
    out = f'{work}/{fid(key)}.mp3'
    if os.path.exists(out): return None
    best = None
    for _ in range(TRIES):
        x, sr = synth(script(key), voice)
        if len(x) < sr * .1 or np.abs(x).max() < .01: continue  # 소리가 비어 있으면 다시
        e, h = check(key, x, sr) if check else (0, '')
        if best is None or e < best[0]: best = (e, h, x, sr)
        if e <= .12: break
    if not best: raise Stop(f'"{key}"의 소리가 비어 있어요.')
    e, h, x, sr = best
    save(x, sr, out + '.part.mp3')
    os.replace(out + '.part.mp3', out)
    return (e, key, h)


batchim = lambda w: '가' <= w[-1] <= '힣' and (ord(w[-1]) - 0xac00) % 28 != 0
ENDINGS = [('이는', '는'), ('이가', '가'), ('이야', '야'), ('랑', '랑'), ('과', '와'), ('의', '의'), ('이', '가'), ('', '')]  # speechplan.ts와 같음


def split(text, limit, longest):
    items = [re.sub(r'\s+', ' ', re.sub(r'["“”\'’.!?<>{}…]', '', s)).strip() for s in re.split(r'[,\n/]', text)]
    return [s for s in items if re.search(r'[가-힣0-9a-zA-Z]', s) and len(s) <= longest][:limit]


def lines(names, titles):
    data = json.loads((ROOT / 'tools/voice/lines.json').read_text('utf8'))
    out = list(data['clips'])
    seen = {l['key'] for l in out}
    def add(key, group, name):
        if key not in seen: seen.add(key); out.append({'key': key, 'pack': group, 'name': name})
    for n in names:
        old = next((l['pack'] for l in data['clips'] if l['key'] == n and l['name']), f'name:{n}')
        for a, b in ENDINGS: add(n + (a if batchim(n) else b), old, True)
        # 우리 펫 이름은 이어 붙이지 않고 문장 전체를 한 번에 녹음합니다.
        for t in data['templates']: add((t['closed'].replace('ㅁ각', n) if batchim(n) else t['open'].replace('ㅁ가', n)), old, True)
    for t in titles: add(t, 'core', False)
    return out


def summary(text):
    print(text)
    if os.environ.get('GITHUB_STEP_SUMMARY'): open(os.environ['GITHUB_STEP_SUMMARY'], 'a').write(text + '\n')


def samples(out):
    os.makedirs(out, exist_ok=True)
    for i, v in enumerate(VOICES, 1):
        parts = []
        for t in ['햇살 좋은 아침, 용용이는 기지개를 쭉 켰어요.', '우와! 내가 제일 좋아하는 딸기!', '이불을 꼭 덮고 새근새근 잠이 들었어요. 잘 자.']:
            x, sr = synth(t, v)
            parts += [x, np.zeros(sr // 2, np.float32)]
        save(np.concatenate(parts), sr, f'{out}/{i}-{v}.mp3')
    summary(f'목소리 {len(VOICES)}가지 샘플을 만들었어요. 이 화면 맨 아래 Artifacts에서 받아 들어 보세요.')


def everything(work, voice, names, titles):
    if voice not in VOICES: raise Stop(f'모르는 목소리예요: {voice}')
    mine = json.loads(MINE.read_text('utf8')) if MINE.exists() else {'names': [], 'titles': []}
    names = list(dict.fromkeys(split(names, 12, 14) + mine['names']))[:12]
    titles = list(dict.fromkeys(split(titles, 60, 40) + mine['titles']))[:60]
    os.makedirs(work, exist_ok=True)
    todo = lines(names, titles)
    synth('안녕!', voice)  # 키와 설정에 문제가 있으면 여기서 바로 알려 줍니다.
    check, odd, n = checker(), [], 0
    with ThreadPoolExecutor(4) as pool:
        jobs = [pool.submit(record, l['key'], work, voice, check) for l in todo]
        try:
            for j in jobs:
                r = j.result()
                n += 1
                if n % 200 == 0: print(f'{n}/{len(todo)}', flush=True)
                if r and r[0] > .3: odd.append(r)
        except BaseException:
            pool.shutdown(cancel_futures=True)
            raise
    for d in ('public/voice', 'dist/voice'): pack(todo, work, str(ROOT / d), f'Google Chirp 3 HD {voice}')
    MINE.write_text(json.dumps({'names': names, 'titles': titles}, ensure_ascii=False, indent=1) + '\n', 'utf8')
    # 서비스 워커 버전을 바꿔 설치된 앱도 새 목소리를 받게 합니다.
    sw = ROOT / 'dist/sw.js'
    v = hashlib.sha1((sw.read_text('utf8') + (ROOT / 'dist/voice/index.json').read_text('utf8')).encode()).hexdigest()[:10]
    text, count = re.subn(r"const CACHE = 'kkoma-[^']+'", f"const CACHE = 'kkoma-{v}'", sw.read_text('utf8'))
    if count != 1: raise Stop('dist/sw.js의 버전을 찾지 못했어요.')
    sw.write_text(text, 'utf8')
    summary(f'**{voice}** 목소리로 {len(todo)}조각을 준비했어요. 이번에 구글에 보낸 글자 수: {spent:,}\n\n펫 이름: {", ".join(names) or "없음"}\n')
    if odd: summary('발음이 의심스러운 조각: ' + ', '.join(f'{k}→{h}' for _, k, h in sorted(odd, reverse=True)[:30]))


if __name__ == '__main__':
    try:
        if not os.environ.get('GOOGLE_TTS_KEY', '').strip(): raise Stop('비밀 값 GOOGLE_TTS_KEY가 없어요. 저장소 Settings → Secrets and variables → Actions에서 넣어 주세요.')
        if sys.argv[1] == 'samples': samples(sys.argv[2])
        else: everything(sys.argv[2], sys.argv[3], os.environ.get('PET_NAMES', ''), os.environ.get('TITLES', ''))
    except Stop as e:
        summary(f'### 멈췄어요\n{e}')
        sys.exit(1)
