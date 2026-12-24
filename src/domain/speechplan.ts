// 글을 미리 녹음해 둔 목소리 조각으로 나눕니다. 앱(재생)과 도구(녹음)가 같은 규칙을 씁니다.
// 펫 이름은 아이가 짓기 때문에 "이름+조사"만 따로 녹음해 이어 붙입니다.

export const FALLBACK_NAME = '우리 친구';

export const batchim = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
};

/** 이름 뒤에 붙는 말 [받침 있을 때, 없을 때]. 긴 것부터 찾습니다. */
const ENDINGS: [string, string][] = [['이는', '는'], ['이가', '가'], ['이야', '야'], ['랑', '랑'], ['과', '와'], ['의', '의'], ['이', '가'], ['', '']];

export const nameForms = (name: string) => [...new Set(ENDINGS.map(([a, b]) => name + (batchim(name) ? a : b)))];

export interface Clip {
  /** 녹음 목록에서 찾는 이름. 문장이 이어지는 조각은 '…'으로 끝납니다. */
  key: string;
  /** 다음 조각까지 쉬는 시간(초) */
  gap: number;
}

export const clean = (s: string) => s.replace(/["“”'’]/g, '').replace(/\s+/g, ' ').trim().replace(/\.+$/, '');

export const sentences = (text: string) => (text.match(/[^.!?]+[.!?]*["”’']?/g) ?? [text]).map(clean).filter((s) => /[가-힣0-9a-zA-Z]/.test(s));

/** 이름이 들어간 문장을 [앞, 이름+조사, 뒤]로 나눌 수 있는 모든 방법 */
export function splitName(sentence: string, name: string): { before: string; form: string; ending: number; after: string }[] {
  const out: ReturnType<typeof splitName> = [];
  if (!name) return out;
  for (let at = sentence.indexOf(name); at >= 0; at = sentence.indexOf(name, at + 1)) {
    if (at > 0 && sentence[at - 1] !== ' ') continue;
    const rest = sentence.slice(at + name.length);
    const ending = ENDINGS.findIndex(([a, b]) => {
      const e = batchim(name) ? a : b;
      return rest.startsWith(e) && /^($|[\s.,!?])/.test(rest.slice(e.length));
    });
    if (ending < 0) continue;
    const e = ENDINGS[ending]![batchim(name) ? 0 : 1];
    out.push({ before: sentence.slice(0, at).trim(), form: name + e, ending, after: rest.slice(e.length).trim() });
  }
  return out;
}

const speakable = (s: string) => /[가-힣0-9a-zA-Z]/.test(s);

/** 글 전체를 녹음된 조각으로 바꿉니다. 하나라도 없으면 null. */
export function plan(text: string, names: string[], has: (key: string) => boolean): Clip[] | null {
  const clips: Clip[] = [];
  for (const s of sentences(text)) {
    const pause = 0.26;
    if (has(s)) {
      clips.push({ key: s, gap: pause });
      continue;
    }
    let found: Clip[] | null = null;
    search: for (const name of names) {
      for (const { before, form, ending, after } of splitName(s, name)) {
        // 녹음해 둔 이름이 아니면 "우리 친구"라고 부릅니다.
        const alt = FALLBACK_NAME + ENDINGS[ending]![1];
        const spoken = has(form) ? form : alt;
        const parts: Clip[] = [];
        if (speakable(before)) parts.push({ key: `${before}…`, gap: 0.05 });
        parts.push({ key: spoken, gap: speakable(after) ? 0.04 : pause });
        if (speakable(after)) parts.push({ key: after, gap: pause });
        if (parts.length > 1 || has(form)) {
          if (parts.every((p) => has(p.key))) {
            found = parts;
            break search;
          }
        }
      }
    }
    if (!found) return null;
    clips.push(...found);
  }
  return clips.length ? clips : null;
}
