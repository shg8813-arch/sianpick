import { Project, Company } from '@/types';
import { Session } from '@/lib/server/security';

/** 관리자는 전체, 디자이너는 본인 소유만 */
export function canAccess(session: Session, ownerId?: string): boolean {
  return session.role === 'admin' || (!!ownerId && ownerId === session.uid);
}

export const canAccessProject = (s: Session, p: Pick<Project, 'ownerId'>) => canAccess(s, p.ownerId);
export const canAccessCompany = (s: Session, c: Pick<Company, 'ownerId'>) => canAccess(s, c.ownerId);
