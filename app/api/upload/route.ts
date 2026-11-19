import { NextRequest, NextResponse } from 'next/server';
import { requireSession } from '@/lib/server/security';
import { parseImageDataUrl, storeImage, uploadsAvailable, MAX_IMAGE_BYTES } from '@/lib/server/uploads';

export const dynamic = 'force-dynamic';

/** 로그인한 디자이너가 압축된 이미지(data URL)를 올리면 공개 URL 을 돌려준다. */
export async function POST(req: NextRequest) {
  const guard = requireSession(req);
  if (guard instanceof NextResponse) return guard;

  if (!uploadsAvailable()) {
    // 클라이언트는 이 경우 data URL 을 그대로 사용한다.
    return NextResponse.json(
      { success: false, code: 'no_storage', error: '이미지 저장소가 설정되지 않았습니다.' },
      { status: 501 }
    );
  }
  try {
    const { dataUrl } = await req.json();
    if (typeof dataUrl !== 'string' || dataUrl.length > Math.ceil(MAX_IMAGE_BYTES * 1.4)) {
      return NextResponse.json({ success: false, error: '이미지가 없거나 너무 큽니다.' }, { status: 413 });
    }
    const parsed = parseImageDataUrl(dataUrl);
    if (!parsed) {
      return NextResponse.json(
        { success: false, error: 'PNG, JPEG, WebP, GIF 이미지만 업로드할 수 있습니다.' },
        { status: 415 }
      );
    }
    const url = await storeImage(parsed);
    if (!url) {
      return NextResponse.json({ success: false, error: '이미지 저장에 실패했습니다.' }, { status: 502 });
    }
    return NextResponse.json({ success: true, url });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
