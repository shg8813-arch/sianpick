import type { Project } from '@/types';

/**
 * 고객(공유 링크)에게 보내기 전에 디자이너만 볼 내용을 뺀다.
 * 발주 링크는 '고객에게 공개'를 켠 항목만 남긴다.
 */
export function stripPrivateForClient<T extends Project>(project: T): T {
  if (!project.designItems) return project;
  return {
    ...project,
    designItems: project.designItems.map((item) => {
      if (item.orderLinksPublic) return item;
      const { orderLinks, ...rest } = item;
      return rest;
    }),
  };
}

/**
 * 고객 화면을 거쳐 온 사본에는 비공개 발주 링크가 빠져 있다.
 * 디자이너 쪽 저장에서 orderLinks 키 자체가 없으면 서버에 있던 값을 지킨다 (빈 배열은 '모두 지움'으로 본다).
 */
export function keepPrivateFields(existing: Project | undefined | null, incoming: Project): Project {
  if (!existing?.designItems || !incoming.designItems) return incoming;
  const prev = new Map(existing.designItems.map((i) => [i.id, i]));
  return {
    ...incoming,
    designItems: incoming.designItems.map((item) => {
      const old = prev.get(item.id);
      if (item.orderLinks === undefined && old?.orderLinks) return { ...item, orderLinks: old.orderLinks };
      return item;
    }),
  };
}
