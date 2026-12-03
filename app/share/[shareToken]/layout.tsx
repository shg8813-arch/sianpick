import type { Metadata } from 'next';
import { headers } from 'next/headers';
import type { Project, StudioProfile } from '@/types';
import { SAMPLE_SHARE_TOKEN, buildSampleProject } from '@/lib/sample/sample-project';
import { ShareShell } from './share-shell';

export const dynamic = 'force-dynamic';

/** 카카오톡·문자 등에 링크를 붙였을 때 보이는 미리보기(제목·설명·이미지) */
export async function generateMetadata({ params }: { params: { shareToken: string } }): Promise<Metadata> {
  const fallback: Metadata = { title: '시안 확인 — 시안픽', robots: { index: false, follow: false } };
  try {
    const h = headers();
    const host = h.get('x-forwarded-host') || h.get('host') || 'sianpick.vercel.app';
    const proto = h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https');
    const base = `${proto}://${host}`;
    const token = encodeURIComponent(params.shareToken);

    // 고객 화면이 쓰는 것과 같은 공개 API 로 읽는다 (저장소 접근 방식이 항상 화면과 같도록)
    let project: Project | null = null;
    let studio: StudioProfile | null = null;
    if (params.shareToken === SAMPLE_SHARE_TOKEN) {
      project = buildSampleProject();
    } else {
      const [pRes, sRes] = await Promise.all([
        fetch(`${base}/api/projects/share/${token}`, { cache: 'no-store' }),
        fetch(`${base}/api/studio?token=${token}`, { cache: 'no-store' }).catch(() => null),
      ]);
      if (pRes.ok) project = (await pRes.json()).project || null;
      if (sRes && sRes.ok) studio = (await sRes.json().catch(() => ({}))).profile || null;
    }
    if (!project) return fallback;

    const studioName = studio?.studioName?.trim();
    const title = `${project.title} 시안 확인`;
    const description = `${project.companyName || project.clientName}님, ${
      studioName ? `${studioName}에서 ` : ''
    }보낸 시안입니다. 눌러서 확인하고 마음에 드는 시안을 골라 주세요.`;

    // 미리보기에는 일반 이미지 주소만 쓸 수 있다 (data: 주소·SVG 제외)
    const firstImage = [...(project.concepts || [])]
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
      .map((c) => c.thumbnailUrl)
      .find((u) => typeof u === 'string' && /^(https?:\/\/|\/)/.test(u) && !/\.svg(\?|$)/i.test(u));
    const image = firstImage ? (firstImage.startsWith('/') ? `${base}${firstImage}` : firstImage) : undefined;

    return {
      title,
      description,
      robots: { index: false, follow: false },
      openGraph: {
        title,
        description,
        type: 'website',
        siteName: studioName || '시안픽',
        url: `${base}/share/${params.shareToken}`,
        images: image ? [{ url: image }] : undefined,
      },
      twitter: { card: image ? 'summary_large_image' : 'summary', title, description, images: image ? [image] : undefined },
    };
  } catch {
    return fallback;
  }
}

export default function ShareLayout({ children }: { children: React.ReactNode }) {
  return <ShareShell>{children}</ShareShell>;
}
