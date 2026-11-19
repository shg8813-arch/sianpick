import { compressImage } from '@/lib/utils/image-compression';

/**
 * 이미지를 압축한 뒤 서버 저장소(Supabase Storage)에 올리고 공개 URL 을 반환한다.
 * 저장소 미설정·오프라인·로그인 만료 등으로 업로드가 불가능하면 압축된 data URL 을 그대로 반환해
 * 기존과 동일하게 동작한다. (서버도 저장 시 data URL 을 자동으로 외부화한다)
 */
export async function compressAndUpload(
  file: File | string,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 0.82
): Promise<string> {
  const dataUrl = await compressImage(file, maxWidth, maxHeight, quality);
  if (typeof window === 'undefined' || !dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg')) {
    return dataUrl;
  }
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
  } catch {}
  return dataUrl;
}
