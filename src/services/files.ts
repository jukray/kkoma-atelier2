// 파일 내보내기 (부모 메뉴 전용).
export type SaveOutcome = 'saved' | 'cancelled' | 'failed';

export async function saveFile(filename: string, data: Blob): Promise<SaveOutcome> {
  // claude.ai 아티팩트 안에서는 플랫폼의 저장 기능을 씁니다.
  const host = (window as any).claude;
  if (host?.use) {
    try {
      const downloads = await host.use('downloads');
      if (downloads) {
        await downloads.save({ filename, data });
        return 'saved';
      }
    } catch (e: any) {
      return e?.code === 'declined' ? 'cancelled' : 'failed';
    }
    return 'failed';
  }
  // 아이폰: 공유 시트를 통해 사진 앱이나 파일 앱에 저장
  const file = new File([data], filename, { type: data.type });
  if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad/.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file] });
      return 'saved';
    } catch (e: any) {
      // 공유가 막히면 아래의 내려받기로 넘어갑니다.
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const type = /data:(.*?);/.exec(head!)?.[1] ?? 'application/octet-stream';
  const bin = atob(body!);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export const safeName = (s: string) => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'kkoma';
