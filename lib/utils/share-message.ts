import type { Project } from '@/types';

/**
 * 고객에게 링크를 보낼 때 함께 붙는 안내 문구.
 * 나중에 유료 회원별로 문구를 바꿀 수 있도록 한곳에서 만든다.
 */
export function buildShareMessage(project: Pick<Project, 'title' | 'companyName' | 'clientName'>, url: string): string {
  const who = (project.companyName || project.clientName || '').trim();
  const lines = [
    who ? `안녕하세요, ${who}님.` : '안녕하세요.',
    `[${project.title}] 시안을 보내드립니다.`,
    '아래 링크에서 확인하시고 마음에 드는 시안을 골라 주세요.',
    '',
    url,
  ];
  return lines.join('\n');
}
