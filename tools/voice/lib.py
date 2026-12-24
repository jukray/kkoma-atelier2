import glob, os, re, unicodedata
import numpy as np
import sherpa_onnx
ROOT=os.environ.get('VOICE_MODELS','/tmp/tts')
find=lambda d: glob.glob(f'{ROOT}/{d}/sherpa*')[0]+'/'
def tts():
    D=find('st')
    m=sherpa_onnx.OfflineTtsSupertonicModelConfig(D+'duration_predictor.int8.onnx',D+'text_encoder.int8.onnx',D+'vector_estimator.int8.onnx',D+'vocoder.int8.onnx',D+'tts.json',D+'unicode_indexer.bin',D+'voice.bin')
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=m,num_threads=1)))
def gen(t,text,sid,speed=1.0,steps=12):
    g=sherpa_onnx.GenerationConfig(); g.sid=sid; g.speed=speed; g.num_steps=steps; g.extra={'lang':'ko'}
    a=t.generate(text,g); return np.array(a.samples,dtype=np.float32),a.sample_rate
def asr():
    V=find('sv')
    return sherpa_onnx.OfflineRecognizer.from_sense_voice(model=V+'model.int8.onnx',tokens=V+'tokens.txt',num_threads=1,language='ko',use_itn=False)
def hear(r,x,sr):
    s=r.create_stream(); pad=np.zeros(int(sr*.3),dtype=np.float32); s.accept_waveform(sr,np.concatenate([pad,x,pad])); r.decode_stream(s); return s.result.text
jamo=lambda s: unicodedata.normalize('NFD',re.sub(r'[^가-힣0-9a-zA-Z]','',s))
def cer(a,b):
    a,b=jamo(a),jamo(b); p=list(range(len(b)+1))
    for i,c in enumerate(a,1):
        q=[i]
        for j,d in enumerate(b,1): q.append(min(p[j]+1,q[-1]+1,p[j-1]+(c!=d)))
        p=q
    return p[-1]/max(1,len(a))
def pitch(x,sr):
    f=[]; n=int(sr*.04)
    for i in range(0,len(x)-n,n):
        w=x[i:i+n]
        if np.abs(w).max()<.08: continue
        w=w-w.mean(); c=np.correlate(w,w,'full')[n-1:]; lo,hi=int(sr/450),int(sr/70); k=lo+int(np.argmax(c[lo:hi]))
        if c[k]>.5*c[0]: f.append(sr/k)
    return (np.median(f),np.std(12*np.log2(np.array(f)/np.median(f)))) if f else (0,0)
