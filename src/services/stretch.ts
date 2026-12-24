/** 목소리 높이는 그대로 두고 빠르기만 바꿉니다 (WSOLA). tempo가 1보다 크면 빨라집니다. */
export function stretchSamples(x: Float32Array, rate: number, tempo: number): Float32Array {
  const size = Math.round(rate * 0.04);
  const hop = size >> 1;
  const seek = Math.round(rate * 0.01);
  const out = new Float32Array(Math.ceil(x.length / tempo) + size);
  const win = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  let from = 0;
  for (let k = 0; k * hop + size < out.length; k++) {
    if (k > 0) {
      // 앞 조각에서 자연스럽게 이어질 자리와 가장 닮은 곳을 찾습니다.
      const target = from + hop;
      const guess = Math.round(k * hop * tempo);
      let best = -Infinity;
      let pick = guess;
      for (let d = -seek; d <= seek; d += 2) {
        const p = guess + d;
        if (p < 0) continue;
        let sum = 0;
        for (let i = 0; i < hop; i += 4) sum += (x[p + i] ?? 0) * (x[target + i] ?? 0);
        if (sum > best) {
          best = sum;
          pick = p;
        }
      }
      from = pick;
    }
    if (from >= x.length) break;
    for (let i = 0; i < size; i++) out[k * hop + i]! += (x[from + i] ?? 0) * (k === 0 && i < hop ? 1 : win[i]!);
  }
  return out.subarray(0, Math.ceil(x.length / tempo));
}

export function stretch(ctx: AudioContext, buffer: AudioBuffer, tempo: number): AudioBuffer {
  const y = stretchSamples(buffer.getChannelData(0), buffer.sampleRate, tempo);
  const out = ctx.createBuffer(1, y.length, buffer.sampleRate);
  out.getChannelData(0).set(y);
  return out;
}
