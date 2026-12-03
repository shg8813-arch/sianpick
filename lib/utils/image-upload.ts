import { compressImage } from '@/lib/utils/image-compression';

/**
 * 이미지를 압축한 뒤 서버 저장소(Supabase Storage)에 올리고 공개 URL 을 반환한다.
 * 저장소 미설정·오프라인 등으로 업로드가 안 되면 압축된 data URL 을 그대로 반환한다.
 * (서버가 프로젝트를 저장할 때 다시 한 번 저장소로 옮긴다)
 * 이미지를 읽지 못했거나 로그인이 만료된 경우에는 사용자에게 보여 줄 문구를 담아 throw 한다.
 */
export async function compressAndUpload(
  file: File | string,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 0.82
): Promise<string> {
  let dataUrl: string;
  try {
    dataUrl = await compressImage(file, maxWidth, maxHeight, quality);
  } catch {
    throw new Error('이미지를 읽지 못했습니다. JPG·PNG 파일인지 확인하고 다시 올려 주세요.');
  }
  if (typeof window === 'undefined' || !dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg')) {
    return dataUrl;
  }
  let expired = false;
  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && typeof json.url === 'string') return json.url;
    }
    expired = res.status === 401;
  } catch {}
  if (expired) throw new Error('로그인 시간이 지나 올리지 못했습니다. 다시 로그인한 뒤 올려 주세요.');
  return dataUrl;
}
