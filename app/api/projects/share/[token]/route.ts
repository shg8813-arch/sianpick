import { NextRequest, NextResponse } from 'next/server';
import { getServerProjectByShareToken } from '@/lib/server/storage';
import { stripPrivateForClient } from '@/lib/server/private-fields';
import { SAMPLE_SHARE_TOKEN, buildSampleProject } from '@/lib/sample/sample-project';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  { params }: { params: { token: string } }
) {
  try {
    // 체험용 샘플: 저장소를 건드리지 않고 코드에 든 내용을 그대로 돌려준다
    if (params.token === SAMPLE_SHARE_TOKEN) {
      return NextResponse.json({ success: true, project: buildSampleProject() });
    }
    const project = await getServerProjectByShareToken(params.token);
    if (!project) {
      return NextResponse.json({ success: false, error: '유효하지 않거나 만료된 공유 링크입니다.' }, { status: 404 });
    }
    const { sharePasswordHash, ...publicProject } = project;
    return NextResponse.json({ success: true, project: stripPrivateForClient(publicProject as typeof project) });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
