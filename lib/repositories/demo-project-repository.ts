import { groupOf } from '@/lib/utils/choice-groups';
import { IProjectRepository } from './project-repository';
import {
  Project,
  Company,
  DesignItem,
  Concept,
  ConceptVersion,
  PinComment,
  RevisionRequest,
  Selection,
  SelectionType,
  ActivityType,
  ActivityLog,
  RevisionStatus,
  ProjectEstimate,
  StudioProfile,
} from '@/types';
import { idbGet, idbSet, idbGetAll } from '@/lib/utils/idb-storage';
import { toast } from 'sonner';
import { SAMPLE_PROJECT_ID, SAMPLE_SHARE_TOKEN } from '@/lib/sample/sample-project';

const STORAGE_KEY = 'sianpick_projects_store_v8';
const STORAGE_KEY_V7 = 'sianpick_projects_store_v7';
const STORAGE_KEY_V6 = 'sianpick_projects_store_v6';
const STORAGE_KEY_V5 = 'sianpick_projects_store_v5';
const STORAGE_KEY_V4 = 'sianpick_projects_store_v4';
const STORAGE_KEY_V3 = 'sianpick_projects_store_v3';
const STORAGE_KEY_V2 = 'sianpick_projects_store_v2';
const STORAGE_KEY_V1 = 'sianpick_projects_store_v1';
const COMPANIES_KEY = 'sianpick_companies_store_v4';
const COMPANIES_KEY_V3 = 'sianpick_companies_store_v3';
const COMPANIES_KEY_V2 = 'sianpick_companies_store_v2';
const COMPANIES_KEY_V1 = 'sianpick_companies_store_v1';
const STUDIO_PROFILE_KEY = 'sianpick_studio_profile_v1';

/** 시안이나 수정안이 올라오면 그 항목의 '시안 준비 중' 표시를 끈다 */
function clearPreparing(project: Project, itemIds: (string | undefined)[]): void {
  const ids = new Set(itemIds.filter(Boolean));
  if (ids.size === 0 || !project.designItems) return;
  project.designItems = project.designItems.map((it) => (ids.has(it.id) && it.preparing ? { ...it, preparing: false } : it));
}

export class DemoProjectRepository implements IProjectRepository {
  private memoryCache: Map<string, Project[]> = new Map();

  private getStorageKey(): string {
    if (typeof window === 'undefined') return STORAGE_KEY;
    try {
      const userStr = window.localStorage.getItem('sianpick_current_user_session');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user && user.id && user.id !== 'demo-designer') {
          return `sianpick_projects_${user.id}_v8`;
        }
      }
    } catch {}
    return STORAGE_KEY;
  }

  private getCompaniesKey(): string {
    if (typeof window === 'undefined') return COMPANIES_KEY;
    try {
      const userStr = window.localStorage.getItem('sianpick_current_user_session');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user && user.id && user.id !== 'demo-designer') {
          return `sianpick_companies_${user.id}_v4`;
        }
      }
    } catch {}
    return COMPANIES_KEY;
  }

  /** 로그인한 계정 id (서버가 최종적으로 소유자를 로그인 계정으로 고정한다) */
  private currentUserId(): string {
    if (typeof window === 'undefined') return 'guest';
    try {
      const u = JSON.parse(window.localStorage.getItem('sianpick_current_user_session') || 'null');
      return u?.id || 'guest';
    } catch {
      return 'guest';
    }
  }

  private getStudioProfileKey(): string {
    if (typeof window === 'undefined') return STUDIO_PROFILE_KEY;
    try {
      const userStr = window.localStorage.getItem('sianpick_current_user_session');
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user && user.id && user.id !== 'demo-designer') {
          return `sianpick_studio_profile_${user.id}_v1`;
        }
      }
    } catch {}
    return STUDIO_PROFILE_KEY;
  }

  private async ensureIdbSynced(): Promise<void> {
    if (typeof window === 'undefined') return;
    const currentKey = this.getStorageKey();
    if (this.memoryCache.has(currentKey)) return;
    try {
      const idbData = await idbGet<Project[]>(currentKey);
      if (idbData && Array.isArray(idbData) && idbData.length > 0) {
        this.memoryCache.set(currentKey, idbData);
      }
    } catch {}
  }

  private getStorage(): Project[] {
    if (typeof window === 'undefined') return [];
    const currentKey = this.getStorageKey();
    if (this.memoryCache.has(currentKey)) {
      return this.memoryCache.get(currentKey)!;
    }
    try {
      const raw = window.localStorage.getItem(currentKey);
      const parsed: Project[] = raw ? JSON.parse(raw) : [];
      let modified = false;

      // 누락된 기본값만 채운다 (사용자 데이터를 덮어쓰거나 교체하지 않음)
      const projects = (Array.isArray(parsed) ? parsed : []).map((p) => {
        const updated = { ...p };
        const itemCount = updated.designItems?.length || 1;
        if (updated.feedbackTokensTotal === undefined) {
          updated.feedbackTokensTotal = 5;
          modified = true;
        }
        if (updated.maxRevisionCount === undefined) {
          updated.maxRevisionCount = itemCount * 3;
          modified = true;
        }
        if (updated.feedbackTokensUsed === undefined) {
          updated.feedbackTokensUsed = updated.comments?.filter((c) => c.authorType === 'client').length || 0;
          modified = true;
        }
        return updated;
      });

      if (modified) this.saveStorage(projects);
      this.memoryCache.set(currentKey, projects);
      return projects;
    } catch (e) {
      console.warn('Failed to read projects from localStorage', e);
      return [];
    }
  }

  private cleanupLegacyStorage(): void {
    if (typeof window === 'undefined') return;
    try {
      const keysToRemove = [
        STORAGE_KEY_V7,
        STORAGE_KEY_V6,
        STORAGE_KEY_V5,
        STORAGE_KEY_V4,
        STORAGE_KEY_V3,
        STORAGE_KEY_V2,
        STORAGE_KEY_V1,
        COMPANIES_KEY_V3,
        COMPANIES_KEY_V2,
        COMPANIES_KEY_V1,
      ];
      for (const k of keysToRemove) {
        window.localStorage.removeItem(k);
      }
    } catch {}
  }

  private updateProjectInMemoryAndLocal(project: Project): void {
    const projects = this.getStorage();
    const idx = projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      projects[idx] = project;
    } else {
      projects.unshift(project);
    }
    const currentKey = this.getStorageKey();
    this.memoryCache.set(currentKey, projects);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(currentKey, JSON.stringify(projects));
      } catch {}
      idbSet(currentKey, projects).catch(() => {});
    }
  }

  private saveStorage(projects: Project[]): void {
    if (typeof window === 'undefined') return;
    this.cleanupLegacyStorage();
    const currentKey = this.getStorageKey();

    // 1. Immediately update in-memory cache for fast synchronous reads
    this.memoryCache.set(currentKey, projects);

    // 2. Persist to IndexedDB (asynchronously, with virtually unlimited quota)
    idbSet(currentKey, projects).catch((e) => {
      console.warn('IndexedDB persistence warning:', e);
    });

    // 3. Attempt to sync to localStorage
    try {
      window.localStorage.setItem(currentKey, JSON.stringify(projects));
    } catch (e) {
      console.warn('localStorage quota warning (IndexedDB used as primary store):', e);
      try {
        this.cleanupLegacyStorage();
        window.localStorage.setItem(currentKey, JSON.stringify(projects));
      } catch (err) {
        // If localStorage is full, IndexedDB has already persisted it, so we do not crash
        console.info('Projects persisted in IndexedDB and in-memory cache successfully.');
      }
    }

    // 4. 서버 동기화 (디바운스 + 변경된 프로젝트만 전송 → 무료 플랜 호출량 절감)
    this.scheduleServerSync(projects);
  }

  private syncedHashes = new Map<string, string>();
  private syncTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSync: Project[] | null = null;
  private pagehideBound = false;

  private hashOf(p: Project): string {
    const str = JSON.stringify(p);
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return `${str.length}:${h}`;
  }

  private scheduleServerSync(projects: Project[]): void {
    if (typeof window === 'undefined') return;
    this.pendingSync = projects;
    if (!this.pagehideBound) {
      this.pagehideBound = true;
      window.addEventListener('pagehide', () => void this.flushServerSync());
    }
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(() => void this.flushServerSync(), 1000);
  }

  private syncInFlight: Promise<void> = Promise.resolve();
  /** 서버에 아직 반영되지 못한 프로젝트 (이 프로젝트는 서버 사본으로 덮어쓰지 않는다) */
  private unsyncedIds = new Set<string>();

  /**
   * 대기 중인 변경을 즉시 서버로 보내고, 전송이 끝날 때까지 기다릴 수 있는 Promise 를 돌려준다.
   * 서버에서 프로젝트를 다시 읽기 전에 반드시 await 해야 방금 저장한 내용이 옛 사본으로 덮이지 않는다.
   */
  private flushServerSync(): Promise<void> {
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
    const projects = this.pendingSync;
    this.pendingSync = null;
    if (!projects) return this.syncInFlight;

    // 체험용 샘플은 서버로 보내지 않는다 (방문자 브라우저에만 남는다)
    const changed = projects.filter(
      (p) => p.id !== SAMPLE_PROJECT_ID && this.syncedHashes.get(p.id) !== this.hashOf(p)
    );
    if (changed.length === 0) return this.syncInFlight;
    const hashes = changed.map((p) => [p.id, this.hashOf(p)] as const);
    for (const [id] of hashes) this.unsyncedIds.add(id);
    const body = JSON.stringify({ action: 'sync', projects: changed });
    const fail = () => {
      toast.error('저장하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', { id: 'sync-failed' });
    };
    const run = this.syncInFlight
      .then(() =>
        fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: body.length < 60000, // 페이지를 떠나는 중에도 전송 (keepalive 용량 제한 이내일 때)
        })
      )
      .then((res) => {
        if (res.ok) {
          for (const [id, h] of hashes) {
            this.syncedHashes.set(id, h);
            this.unsyncedIds.delete(id);
          }
        } else {
          fail();
        }
      })
      .catch(fail);
    this.syncInFlight = run;
    return run;
  }

  private getCompaniesStorage(): Company[] {
    if (typeof window === 'undefined') return [];
    const currentKey = this.getCompaniesKey();
    try {
      const item = window.localStorage.getItem(currentKey);
      const parsed = item ? JSON.parse(item) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /** 진행 중인 업체 저장. 목록을 다시 읽기 전에 끝나기를 기다린다. */
  private companiesSaveInFlight: Promise<void> = Promise.resolve();
  /** 마지막 업체 저장이 서버에 반영되지 못했는지 */
  private companiesUnsynced = false;

  private saveCompaniesStorage(companies: Company[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(this.getCompaniesKey(), JSON.stringify(companies));
    } catch (e) {
      console.error('Failed to save companies to localStorage', e);
    }
    this.companiesSaveInFlight = this.companiesSaveInFlight
      .catch(() => {})
      .then(async () => {
        try {
          const res = await fetch('/api/companies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'save_all', companies }),
          });
          this.companiesUnsynced = !res.ok;
        } catch {
          this.companiesUnsynced = true;
        }
      });
  }

  async resetDemoData(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(this.getStorageKey());
      window.localStorage.removeItem(this.getCompaniesKey());
      this.memoryCache.delete(this.getStorageKey());
    }
  }

  // Company management
  async getCompanies(): Promise<Company[]> {
    if (typeof window !== 'undefined') {
      // 방금 등록·수정한 업체가 서버에 저장되기 전에 옛 목록을 읽어 와 덮어쓰지 않도록 기다린다
      await this.companiesSaveInFlight.catch(() => {});
      if (this.companiesUnsynced) {
        // 서버 저장에 실패한 상태: 이 기기의 목록을 그대로 보여 주고 다시 저장을 시도한다
        const local = this.getCompaniesStorage();
        this.saveCompaniesStorage(local);
        return local;
      }
      try {
        const res = await fetch('/api/companies');
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.companies)) {
            const currentKey = this.getCompaniesKey();
            window.localStorage.setItem(currentKey, JSON.stringify(data.companies));
            return data.companies;
          }
        }
      } catch {}
    }
    return this.getCompaniesStorage();
  }

  async getCompanyById(id: string): Promise<Company | null> {
    const list = await this.getCompanies();
    return list.find((c) => c.id === id) || null;
  }

  async createCompany(data: {
    name: string;
    contactPerson: string;
    email?: string;
    phone?: string;
    memo?: string;
  }): Promise<Company> {
    const companies = await this.getCompanies();
    const newCompany: Company = {
      id: `company-${Date.now()}`,
      name: data.name,
      contactPerson: data.contactPerson,
      email: data.email,
      phone: data.phone,
      memo: data.memo,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    companies.unshift(newCompany);
    this.saveCompaniesStorage(companies);
    return newCompany;
  }

  async updateCompany(id: string, updates: Partial<Company>): Promise<Company> {
    const companies = await this.getCompanies();
    const idx = companies.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('업체를 찾을 수 없습니다.');
    companies[idx] = {
      ...companies[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.saveCompaniesStorage(companies);
    return companies[idx];
  }

  async deleteCompany(id: string): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        await fetch(`/api/companies?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {}
    }
    const currentKey = this.getCompaniesKey();
    const companies = this.getCompaniesStorage().filter((c) => c.id !== id);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(currentKey, JSON.stringify(companies));
    }
    this.saveCompaniesStorage(companies);

    // Unlink any project referencing this deleted company
    const projects = this.getStorage();
    let projModified = false;
    for (const p of projects) {
      if (p.companyId === id) {
        p.companyId = undefined;
        projModified = true;
      }
    }
    if (projModified) {
      this.saveStorage(projects);
    }
  }

  /** 현재 계정의 로컬(브라우저) 데이터를 서버로 다시 동기화한다. */
  async recoverLocalData(): Promise<{
    recoveredProjectsCount: number;
    recoveredCompaniesCount: number;
    recoveredStudioName?: string;
  }> {
    if (typeof window === 'undefined') {
      return { recoveredProjectsCount: 0, recoveredCompaniesCount: 0 };
    }
    await this.ensureIdbSynced();
    const projects = this.getStorage();
    const companies = this.getCompaniesStorage();
    try {
      if (projects.length > 0) {
        await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'sync', projects }),
        });
      }
      if (companies.length > 0) {
        await fetch('/api/companies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'sync', companies }),
        });
      }
    } catch {}
    return { recoveredProjectsCount: projects.length, recoveredCompaniesCount: companies.length };
  }

  // Projects
  private lastProjectsFetch = 0;

  async getProjects(): Promise<Project[]> {
    await this.ensureIdbSynced();

    // 짧은 시간 안의 반복 호출(페이지 이동 등)은 서버를 다시 부르지 않는다
    if (this.lastProjectsFetch && Date.now() - this.lastProjectsFetch < 10_000) {
      return this.getStorage();
    }

    if (typeof window !== 'undefined') {
      await this.flushServerSync();
      try {
        const res = await fetch('/api/projects');
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.projects)) {
            const serverProjects: Project[] = data.projects;
            this.lastProjectsFetch = Date.now();
            for (const sp of serverProjects) this.syncedHashes.set(sp.id, this.hashOf(sp));
            // 다른 기기에서 지운 프로젝트: 이 브라우저의 옛 사본도 지운다 (서버로 되살리지 않음)
            const deletedIds = new Set<string>(Array.isArray(data.deletedIds) ? data.deletedIds : []);
            const localProjects = this.getStorage().filter((p) => !deletedIds.has(p.id));
            const mergedMap = new Map<string, Project>();
            for (const sp of serverProjects) {
              mergedMap.set(sp.id, sp);
            }
            for (const lp of localProjects) {
              if (!mergedMap.has(lp.id)) {
                mergedMap.set(lp.id, lp);
                // Sync local-only project to server
                fetch('/api/projects', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(lp),
                }).catch(() => {});
              } else {
                const sp = mergedMap.get(lp.id)!;
                if (this.unsyncedIds.has(lp.id) || (lp.concepts?.length || 0) > (sp.concepts?.length || 0)) {
                  mergedMap.set(lp.id, lp);
                }
              }
            }
            const mergedProjects = Array.from(mergedMap.values());
            this.saveStorage(mergedProjects);
            return mergedProjects;
          }
        }
      } catch (e) {
        console.warn('Server fetch projects failed, using local storage fallback', e);
      }
    }

    return this.getStorage();
  }

  async getProjectsByCompany(companyId: string): Promise<Project[]> {
    const projects = await this.getProjects();
    return projects.filter((p) => p.companyId === companyId);
  }

  async getProjectById(id: string): Promise<Project | null> {
    if (typeof window !== 'undefined') {
      await this.flushServerSync();
      try {
        const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.project && !this.unsyncedIds.has(data.project.id)) {
            this.updateProjectInMemoryAndLocal(data.project);
            return data.project;
          }
        }
      } catch {}
    }

    await this.ensureIdbSynced();
    const projects = this.getStorage();
    let proj = projects.find((p) => p.id === id);
    if (!proj && typeof window !== 'undefined') {
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && k.startsWith('sianpick_projects_') && k !== this.getStorageKey()) {
            const raw = window.localStorage.getItem(k);
            if (raw) {
              const list: Project[] = JSON.parse(raw);
              const found = list.find((p) => p.id === id);
              if (found) {
                proj = found;
                break;
              }
            }
          }
        }
      } catch {}
    }
    return proj || null;
  }

  async getProjectByShareToken(token: string): Promise<Project | null> {
    // 1. Try server first (essential for other PCs, mobile devices, and client links!)
    if (typeof window !== 'undefined') {
      // 체험용 샘플: 이 브라우저에서 고른 내용이 있으면 그대로 보여 준다
      if (token === SAMPLE_SHARE_TOKEN) {
        await this.ensureIdbSynced();
        const localSample = this.getStorage().find((p) => p.id === SAMPLE_PROJECT_ID);
        if (localSample) return localSample;
      }
      await this.flushServerSync();
      try {
        const res = await fetch(`/api/projects/share/${encodeURIComponent(token)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.project && !this.unsyncedIds.has(data.project.id)) {
            this.updateProjectInMemoryAndLocal(data.project);
            return data.project;
          }
        }
      } catch (e) {
        console.warn('Failed to fetch project by shareToken from server, using local fallback', e);
      }
    }

    // 2. Local fallback - search current memory & local storage
    await this.ensureIdbSynced();
    const projects = this.getStorage();
    let proj = projects.find((p) => p.shareToken === token);

    // Search all other localStorage keys
    if (!proj && typeof window !== 'undefined') {
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && (k.startsWith('sianpick_projects_') || k.includes('project')) && k !== this.getStorageKey()) {
            const raw = window.localStorage.getItem(k);
            if (raw) {
              const list = JSON.parse(raw);
              const arr: Project[] = Array.isArray(list) ? list : [list];
              const found = arr.find((p) => p && p.shareToken === token);
              if (found) {
                proj = found;
                break;
              }
            }
          }
        }
      } catch {}
    }

    // Search entire IndexedDB
    if (!proj && typeof window !== 'undefined') {
      try {
        const allIdb = await idbGetAll<any>();
        for (const item of allIdb) {
          if (!item) continue;
          const arr: Project[] = Array.isArray(item) ? item : [item];
          for (const p of arr) {
            if (p && p.shareToken === token) {
              proj = p;
              break;
            }
          }
          if (proj) break;
        }
      } catch {}
    }

    if (proj && typeof window !== 'undefined') {
      this.updateProjectInMemoryAndLocal(proj);
      // Synchronize back to server so other devices (mobile, client) can access it immediately
      fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proj),
      }).catch(() => {});
      return proj;
    }

    return proj || null;
  }

  async createProject(data: {
    companyId?: string;
    title: string;
    clientName: string;
    clientEmail?: string;
    description?: string;
    dueDate?: string;
    maxRevisionCount: number;
    maxSelectionCount: number;
    feedbackTokensTotal?: number;
    feedbackPerItem?: number;
    watermarkEnabled?: boolean;
    downloadEnabled?: boolean;
    worldcupEnabled?: boolean;
    shareExpiresAt?: string;
    sharePasswordHash?: string;
  }): Promise<Project> {
    const projects = this.getStorage();
    const newId = `proj-${Date.now()}`;
    const token = `share-${Math.random().toString(36).substring(2, 10)}`;

    let companyName = data.clientName;
    if (data.companyId) {
      const comp = await this.getCompanyById(data.companyId);
      if (comp) companyName = comp.name;
    }

    const newProject: Project = {
      id: newId,
      companyId: data.companyId,
      companyName,
      ownerId: this.currentUserId(),
      title: data.title,
      clientName: data.clientName,
      clientEmail: data.clientEmail,
      description: data.description,
      status: 'in_review',
      dueDate: data.dueDate,
      maxRevisionCount: data.maxRevisionCount || 3,
      usedRevisionCount: 0,
      maxSelectionCount: data.maxSelectionCount || 1,
      shareToken: token,
      shareExpiresAt: data.shareExpiresAt,
      sharePasswordHash: data.sharePasswordHash,
      watermarkEnabled: !!data.watermarkEnabled,
      downloadEnabled: data.downloadEnabled !== false,
      worldcupEnabled: data.worldcupEnabled ?? true,
      feedbackTokensTotal: data.feedbackTokensTotal || 5,
      feedbackPerItem: data.feedbackPerItem,
      feedbackTokensUsed: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      designItems: [],
      concepts: [],
      comments: [],
      revisionRequests: [],
      selections: [],
      activityLogs: [
        {
          id: `log-${Date.now()}`,
          projectId: newId,
          activityType: 'page_view',
          description: '프로젝트가 생성되었습니다.',
          createdAt: new Date().toISOString(),
        },
      ],
    };

    projects.unshift(newProject);
    this.saveStorage(projects);
    return newProject;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project> {
    const projects = this.getStorage();
    const idx = projects.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('프로젝트를 찾을 수 없습니다.');

    projects[idx] = {
      ...projects[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.saveStorage(projects);
    return projects[idx];
  }

  async deleteProject(id: string): Promise<void> {
    if (typeof window !== 'undefined') {
      try {
        await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      } catch {}
    }
    const projects = this.getStorage().filter((p) => p.id !== id);
    this.saveStorage(projects);
  }

  // Design Items
  async addDesignItem(
    projectId: string,
    data: { name: string; description?: string; worldcupEnabled?: boolean }
  ): Promise<DesignItem> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const newItem: DesignItem = {
      id: `item-${Date.now()}`,
      projectId,
      name: data.name.trim(),
      description: data.description?.trim(),
      displayOrder: (project.designItems?.length || 0) + 1,
      worldcupEnabled: data.worldcupEnabled ?? true,
      createdAt: new Date().toISOString(),
    };

    project.designItems = [...(project.designItems || []), newItem];
    // 기본 피드백 작성 허용 한도 (기본 5개) 유지
    if (!project.feedbackTokensTotal) {
      project.feedbackTokensTotal = 5;
    }
    project.maxRevisionCount = (project.maxRevisionCount || 0) + 3;
    this.saveStorage(projects);
    return newItem;
  }

  async updateDesignItem(
    projectId: string,
    itemId: string,
    updates: Partial<DesignItem>
  ): Promise<DesignItem> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.designItems) throw new Error('디자인 항목을 찾을 수 없습니다.');

    const idx = project.designItems.findIndex((item) => item.id === itemId);
    if (idx === -1) throw new Error('디자인 항목을 찾을 수 없습니다.');

    project.designItems[idx] = {
      ...project.designItems[idx],
      ...updates,
    };
    this.saveStorage(projects);
    return project.designItems[idx];
  }

  async deleteDesignItem(projectId: string, itemId: string): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.designItems) return;

    project.designItems = project.designItems.filter((item) => item.id !== itemId);
    if (project.concepts) {
      project.concepts = project.concepts.filter((c) => c.itemId !== itemId);
    }
    project.feedbackTokensTotal = Math.max(5, project.feedbackTokensTotal || 5);
    project.maxRevisionCount = Math.max(3, (project.maxRevisionCount || 3) - 3);
    this.saveStorage(projects);
  }

  async reorderDesignItems(projectId: string, itemIds: string[]): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.designItems) return;

    const itemMap = new Map(project.designItems.map((item) => [item.id, item]));
    project.designItems = itemIds
      .map((id, index) => {
        const item = itemMap.get(id);
        if (item) item.displayOrder = index + 1;
        return item;
      })
      .filter((item): item is DesignItem => !!item);

    this.saveStorage(projects);
  }

  // Concepts
  async addConcept(
    projectId: string,
    data: {
      itemId?: string;
      title: string;
      description?: string;
      designConcept?: string;
      colorFontDescription?: string;
      usageRecommendation?: string;
      thumbnailUrl: string;
      isPublic?: boolean;
      displayOrder?: number;
      linkEnabled?: boolean;
      linkTitle?: string;
      linkUrl?: string;
    }
  ): Promise<Concept> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    // Ensure valid target itemId
    let targetItemId = data.itemId;
    if (!targetItemId && project.designItems && project.designItems.length > 0) {
      targetItemId = project.designItems[0].id;
    }

    const newConceptId = `concept-${Date.now()}`;
    const nextOrder = data.displayOrder ?? ((project.concepts?.length || 0) + 1);
    const cleanTitle = data.title?.trim() || '';

    const newConcept: Concept = {
      id: newConceptId,
      projectId,
      itemId: targetItemId,
      title: cleanTitle,
      description: data.description?.trim(),
      designConcept: data.designConcept?.trim(),
      colorFontDescription: data.colorFontDescription?.trim(),
      usageRecommendation: data.usageRecommendation?.trim(),
      thumbnailUrl: data.thumbnailUrl,
      displayOrder: nextOrder,
      isPublic: data.isPublic ?? true,
      linkEnabled: data.linkEnabled ?? false,
      linkTitle: data.linkTitle?.trim(),
      linkUrl: data.linkUrl?.trim(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      versions: [
        {
          id: `ver-${Date.now()}`,
          conceptId: newConceptId,
          versionNumber: 1,
          imageUrl: data.thumbnailUrl,
          changeSummary: '최초 등록 시안',
          isFinal: false,
          createdAt: new Date().toISOString(),
        },
      ],
    };

    project.concepts = [...(project.concepts || []), newConcept];
    clearPreparing(project, [newConcept.itemId]);
    this.saveStorage(projects);
    return newConcept;
  }

  async addConceptsBatch(
    projectId: string,
    conceptsData: Array<{
      itemId?: string;
      title?: string;
      description?: string;
      thumbnailUrl: string;
      isPublic?: boolean;
    }>
  ): Promise<Concept[]> {
    await this.ensureIdbSynced();
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    let targetItemId = conceptsData[0]?.itemId;
    if (!targetItemId && project.designItems && project.designItems.length > 0) {
      targetItemId = project.designItems[0].id;
    }

    const currentLength = project.concepts?.length || 0;
    const now = Date.now();
    const newConcepts: Concept[] = conceptsData.map((data, idx) => {
      const newConceptId = `concept-${now}-${idx}-${Math.random().toString(36).substring(2, 6)}`;
      const nextOrder = currentLength + idx + 1;
      return {
        id: newConceptId,
        projectId,
        itemId: data.itemId || targetItemId,
        title: data.title?.trim() || '',
        description: data.description?.trim(),
        thumbnailUrl: data.thumbnailUrl,
        displayOrder: nextOrder,
        isPublic: data.isPublic ?? true,
        linkEnabled: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        versions: [
          {
            id: `ver-${now}-${idx}`,
            conceptId: newConceptId,
            versionNumber: 1,
            imageUrl: data.thumbnailUrl,
            changeSummary: '최초 등록 시안',
            isFinal: false,
            createdAt: new Date().toISOString(),
          },
        ],
      };
    });

    project.concepts = [...(project.concepts || []), ...newConcepts];
    clearPreparing(project, newConcepts.map((c) => c.itemId));
    this.saveStorage(projects);
    return newConcepts;
  }

  async updateConcept(
    projectId: string,
    conceptId: string,
    updates: Partial<Concept>
  ): Promise<Concept> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.concepts) throw new Error('시안을 찾을 수 없습니다.');

    const cIdx = project.concepts.findIndex((c) => c.id === conceptId);
    if (cIdx === -1) throw new Error('시안을 찾을 수 없습니다.');

    const next: Concept = {
      ...project.concepts[cIdx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    // 화면은 1차 버전의 이미지를 보여 주므로(originalImage), 시안 이미지를 바꾸면 1차 버전도 함께 바꾼다.
    // 2차 이후 수정안의 이미지는 건드리지 않는다.
    if (updates.thumbnailUrl && next.versions) {
      const imageUrl = updates.thumbnailUrl;
      next.versions = next.versions.map((v) => ((v.versionNumber || 1) <= 1 ? { ...v, imageUrl } : v));
    }
    project.concepts[cIdx] = next;
    this.saveStorage(projects);
    return next;
  }

  async deleteConcept(projectId: string, conceptId: string): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.concepts) return;

    project.concepts = project.concepts.filter((c) => c.id !== conceptId);
    this.saveStorage(projects);
  }

  async reorderConcepts(projectId: string, conceptIds: string[]): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.concepts) return;

    const conceptMap = new Map(project.concepts.map((c) => [c.id, c]));
    conceptIds.forEach((id, index) => {
      const c = conceptMap.get(id);
      if (c) c.displayOrder = index + 1;
    });

    const reorderedSet = new Set(conceptIds);
    const reorderedList = conceptIds.map((id) => conceptMap.get(id)).filter((c): c is Concept => !!c);

    let reorderedIdx = 0;
    const finalConcepts: Concept[] = [];
    for (const c of project.concepts) {
      if (reorderedSet.has(c.id)) {
        if (reorderedIdx < reorderedList.length) {
          finalConcepts.push(reorderedList[reorderedIdx++]);
        }
      } else {
        finalConcepts.push(c);
      }
    }
    while (reorderedIdx < reorderedList.length) {
      finalConcepts.push(reorderedList[reorderedIdx++]);
    }

    project.concepts = finalConcepts;
    this.saveStorage(projects);
  }

  async addConceptVersion(
    projectId: string,
    conceptId: string,
    data: {
      imageUrl: string;
      changeSummary?: string;
      revisionRequestId?: string;
      isFinal?: boolean;
      /** 올릴 차수 (2 이상). 같은 차수에 올리면 고객이 그 차수의 안들 중에서 고른다. 없으면 다음 차수 */
      round?: number;
    }
  ): Promise<ConceptVersion> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.concepts) throw new Error('프로젝트를 찾을 수 없습니다.');

    const concept = project.concepts.find((c) => c.id === conceptId);
    if (!concept) throw new Error('시안을 찾을 수 없습니다.');

    const currentVersions =
      concept.versions && concept.versions.length > 0
        ? [...concept.versions]
        : [
            {
              id: `ver-${conceptId}-1`,
              conceptId,
              versionNumber: 1,
              imageUrl: concept.thumbnailUrl,
              changeSummary: '1차 제안 시안',
              isFinal: false,
              createdAt: concept.createdAt || new Date().toISOString(),
            },
          ];

    const maxRound = currentVersions.reduce((m, v) => Math.max(m, v.versionNumber || 1), 1);
    const nextVerNumber =
      data.round && data.round >= 2 && data.round <= maxRound + 1 ? data.round : maxRound + 1;
    const isFinalVersion = Boolean(data.isFinal);

    const newVersion: ConceptVersion = {
      id: `ver-${Date.now()}`,
      conceptId,
      versionNumber: nextVerNumber,
      imageUrl: data.imageUrl,
      changeSummary: data.changeSummary || (isFinalVersion ? '최종 확정 시안' : `v${nextVerNumber} 수정본`),
      revisionRequestId: data.revisionRequestId,
      isFinal: isFinalVersion,
      createdAt: new Date().toISOString(),
    };

    concept.versions = [...currentVersions, newVersion];
    clearPreparing(project, [concept.itemId]);
    // 1차 시안 이미지(thumbnailUrl)는 그대로 둔다. 수정안은 versions 에만 쌓인다.
    concept.updatedAt = new Date().toISOString();

    const activityMessage = isFinalVersion
      ? `"${concept.title}"의 최종 확정 시안(FINAL)이 등록되었습니다.`
      : `"${concept.title}"의 ${nextVerNumber}차 수정안이 등록되었습니다.`;

    await this.logActivity(projectId, 'version_add', activityMessage);

    this.saveStorage(projects);
    return newVersion;
  }

  async addComment(
    commentData: Omit<PinComment, 'id' | 'createdAt'>
  ): Promise<PinComment> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === commentData.projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const newComment: PinComment = {
      ...commentData,
      id: `comment-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };

    project.comments = [...(project.comments || []), newComment];
    if (commentData.authorType === 'client') {
      project.feedbackTokensUsed = (project.feedbackTokensUsed || 0) + 1;
    }
    this.saveStorage(projects);

    const concept = project.concepts?.find((c) => c.id === commentData.conceptId);
    await this.logActivity(
      project.id,
      'comment_create',
      `${commentData.authorName}(${commentData.authorType === 'client' ? '고객' : '디자이너'})님이 "${concept?.title || '시안'}"에 코멘트를 남겼습니다.`
    );

    return newComment;
  }

  async updateComment(
    projectId: string,
    commentId: string,
    updates: { content?: string; deleted?: boolean }
  ): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    const comment = project?.comments?.find((c) => c.id === commentId);
    if (!project || !comment) throw new Error('수정 요청을 찾을 수 없습니다.');
    if (comment.status === 'resolved') throw new Error('디자이너가 이미 확인한 요청은 바꿀 수 없어요.');
    if (typeof updates.content === 'string') comment.content = updates.content;
    if (updates.deleted) comment.deleted = true;
    comment.updatedAt = new Date().toISOString();
    this.saveStorage(projects);
  }

  async updateCommentStatus(
    projectId: string,
    commentId: string,
    status: 'open' | 'resolved'
  ): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.comments) return;

    const comment = project.comments.find((c) => c.id === commentId);
    if (comment) {
      comment.status = status;
      this.saveStorage(projects);
    }
  }

  async submitRevisionRequest(
    projectId: string,
    content: string
  ): Promise<{ revision: RevisionRequest; remainingRevisions: number }> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const remaining = project.maxRevisionCount - project.usedRevisionCount;
    if (remaining <= 0) {
      throw new Error('기본 수정 횟수를 모두 사용했습니다.');
    }

    const nextRevNumber = project.usedRevisionCount + 1;
    const newRevision: RevisionRequest = {
      id: `rev-${Date.now()}`,
      projectId,
      revisionNumber: nextRevNumber,
      content,
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    project.usedRevisionCount += 1;
    project.status = 'revising';
    project.revisionRequests = [...(project.revisionRequests || []), newRevision];

    await this.logActivity(
      projectId,
      'revision_submit',
      `고객이 제${nextRevNumber}차 수정 요청서를 제출했습니다. (잔여: ${project.maxRevisionCount - project.usedRevisionCount}회)`
    );

    this.saveStorage(projects);
    return {
      revision: newRevision,
      remainingRevisions: project.maxRevisionCount - project.usedRevisionCount,
    };
  }

  async updateRevisionStatus(
    projectId: string,
    revisionId: string,
    status: RevisionStatus
  ): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project || !project.revisionRequests) return;

    const rev = project.revisionRequests.find((r) => r.id === revisionId);
    if (rev) {
      rev.status = status;
      if (status === 'client_confirmed') {
        rev.completedAt = new Date().toISOString();
      }
      await this.logActivity(
        projectId,
        'revision_status_change',
        `제${rev.revisionNumber}차 수정 요청 상태가 [${status}]로 변경되었습니다.`
      );
      this.saveStorage(projects);
    }
  }

  async updateSelection(
    projectId: string,
    conceptId: string,
    selectionType: SelectionType,
    reason?: string,
    itemId?: string
  ): Promise<Selection> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const selections = project.selections || [];
    const concept = project.concepts?.find((c) => c.id === conceptId);
    const targetItemId = itemId || concept?.itemId;
    const item = project.designItems?.find((d) => d.id === targetItemId);
    const maxPicks = Math.max(1, item?.maxPicks || 1);
    const itemSelections = selections.filter((s) => targetItemId && s.itemId === targetItemId);

    // 이미 고른 시안이면 그 선택을 갱신, 한 개만 고르는 항목이면 기존 선택을 바꾼다.
    // 여러 개 고르는 항목은 자리가 남아 있을 때만 새로 더한다.
    let existingIdx = selections.findIndex((s) => s.conceptId === conceptId);
    const group = concept ? groupOf(concept, item) : null;
    if (group !== null) {
      // 나눠 고르기: 같은 묶음에서 고른 것이 있으면 그걸 바꾼다 (묶음마다 하나)
      if (existingIdx < 0) {
        existingIdx = selections.findIndex((s) => {
          if (s.itemId !== targetItemId) return false;
          const c = project.concepts?.find((x) => x.id === s.conceptId);
          return Boolean(c && groupOf(c, item) === group);
        });
      }
    } else if (existingIdx < 0 && maxPicks === 1 && itemSelections.length > 0) {
      existingIdx = selections.indexOf(itemSelections[0]);
    } else if (existingIdx < 0 && itemSelections.length >= maxPicks) {
      throw new Error(`이 항목은 ${maxPicks}개까지 고를 수 있어요. 고른 시안 하나를 먼저 빼 주세요.`);
    }

    if (existingIdx >= 0) {
      const sameConcept = selections[existingIdx].conceptId === conceptId;
      selections[existingIdx] = {
        ...selections[existingIdx],
        conceptId,
        // 다른 시안으로 바꾸면 그 전 시안의 수정안 선택은 의미가 없다
        versionId: sameConcept ? selections[existingIdx].versionId : undefined,
        itemId: targetItemId,
        selectionType,
        reason: reason || selections[existingIdx].reason,
        selectedAt: new Date().toISOString(),
      };
      this.saveStorage(projects);
      return selections[existingIdx];
    } else {
      const newSelection: Selection = {
        id: `sel-${Date.now()}`,
        projectId,
        itemId: targetItemId,
        conceptId,
        selectionType,
        reason,
        isFinal: false,
        selectedAt: new Date().toISOString(),
      };
      project.selections = [...selections, newSelection];

      await this.logActivity(
        projectId,
        'concept_select',
        `고객이 "${concept?.title || '시안'}"을(를) 선호 시안 후보로 선택했습니다.`
      );

      this.saveStorage(projects);
      return newSelection;
    }
  }

  async unselectConcept(projectId: string, conceptId: string): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');
    project.selections = (project.selections || []).filter((s) => s.conceptId !== conceptId);
    project.comments = (project.comments || []).filter((c) => c.conceptId !== conceptId);
    const concept = project.concepts?.find((c) => c.id === conceptId);
    await this.logActivity(projectId, 'concept_unselect', `고객이 "${concept?.title || '시안'}" 선택을 뺐습니다.`);
    this.saveStorage(projects);
  }

  async selectVersion(projectId: string, itemId: string, versionId: string): Promise<Selection> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    // 수정안이 속한 시안의 선택을 찾는다 (한 항목에서 여러 시안을 골랐을 수 있음)
    const owner = project.concepts?.find((c) => c.versions?.some((v) => v.id === versionId));
    const sel = (project.selections || []).find((s) => s.itemId === itemId && s.conceptId === owner?.id);
    if (!sel) throw new Error('먼저 1차 시안을 골라 주세요.');
    const concept = project.concepts?.find((c) => c.id === sel.conceptId);
    const version = concept?.versions?.find((v) => v.id === versionId);
    if (!concept || !version) throw new Error('수정안을 찾을 수 없습니다.');

    sel.versionId = versionId;
    sel.selectedAt = new Date().toISOString();

    const round = concept.versions!.filter((v) => v.versionNumber === version.versionNumber);
    const letter = String.fromCharCode(65 + Math.max(0, round.findIndex((v) => v.id === versionId)));
    await this.logActivity(
      projectId,
      'concept_select',
      `고객이 "${concept.title || '시안'}"의 ${version.isFinal ? '최종 시안' : `${version.versionNumber}차 수정안`} 중 ${letter}안을 골랐습니다.`
    );

    this.saveStorage(projects);
    return sel;
  }

  async cancelItemSelection(
    projectId: string,
    itemId: string
  ): Promise<{ refundedTokens: number; hasAdminChecked: boolean }> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    // 1. Remove selection for this item
    const prevSelections = project.selections || [];
    project.selections = prevSelections.filter((s) => s.itemId !== itemId);

    // 2. Clear all feedbacks written for this item (피드백 초기화)
    const itemConceptIds = new Set(
      (project.concepts || []).filter((c) => c.itemId === itemId).map((c) => c.id)
    );
    project.comments = (project.comments || []).filter(
      (c) => c.itemId !== itemId && (!c.conceptId || !itemConceptIds.has(c.conceptId))
    );

    await this.logActivity(
      projectId,
      'concept_select',
      '고객이 디자인 항목의 시안 선택을 취소했습니다. (작성된 피드백 초기화 및 시안 목록 원상복구)'
    );

    this.saveStorage(projects);
    return { refundedTokens: 0, hasAdminChecked: false };
  }

  async approveFinalProject(projectId: string, conceptId?: string): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    project.status = 'approved';
    project.approvedAt = new Date().toISOString();

    if (conceptId) {
      const concept = project.concepts?.find((c) => c.id === conceptId);
      project.selections = [
        {
          id: `sel-final-${Date.now()}`,
          projectId,
          itemId: concept?.itemId,
          conceptId,
          selectionType: 'final',
          isFinal: true,
          selectedAt: new Date().toISOString(),
        },
      ];
    } else {
      project.selections = (project.selections || []).map((s) => ({
        ...s,
        selectionType: 'final',
        isFinal: true,
      }));
    }

    await this.logActivity(
      projectId,
      'final_approve',
      `고객이 프로젝트의 최종 시안들을 확정 승인했습니다.`
    );

    this.saveStorage(projects);
  }

  async logActivity(
    projectId: string,
    activityType: ActivityType,
    description: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    const newLog: ActivityLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      projectId,
      activityType,
      description,
      metadata,
      createdAt: new Date().toISOString(),
    };

    project.activityLogs = [newLog, ...(project.activityLogs || [])];
    this.saveStorage(projects);
  }

  async saveWorldcupResult(
    projectId: string,
    conceptId: string,
    participantName: string = '고객',
    itemId?: string
  ): Promise<void> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    const concept = project.concepts?.find((c) => c.id === conceptId);
    const targetItemId = itemId || concept?.itemId;

    const selections = (project.selections || []).filter(
      (s) => !(s.selectionType === 'worldcup_winner' && s.itemId === targetItemId)
    );

    selections.push({
      id: `sel-wc-${Date.now()}`,
      projectId,
      itemId: targetItemId,
      conceptId,
      selectionType: 'worldcup_winner',
      reason: '시안 월드컵 최종 우승',
      isFinal: false,
      selectedAt: new Date().toISOString(),
    });
    project.selections = selections;

    await this.logActivity(
      projectId,
      'worldcup_complete',
      `${participantName}님이 시안 월드컵을 완료했습니다. 우승: "${concept?.title || '시안'}"`,
      { winnerId: conceptId, winnerTitle: concept?.title, itemId: targetItemId }
    );

    this.saveStorage(projects);
  }

  async updateProjectEstimate(projectId: string, estimate: ProjectEstimate): Promise<ProjectEstimate> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    project.estimate = {
      ...estimate,
      updatedAt: new Date().toISOString(),
    };
    this.saveStorage(projects);
    return project.estimate;
  }

  async useFeedbackToken(projectId: string): Promise<{ remainingTokens: number; usedTokens: number }> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const total = project.feedbackTokensTotal ?? 5;
    const currentUsed = project.feedbackTokensUsed ?? 0;
    const nextUsed = currentUsed + 1;

    project.feedbackTokensUsed = nextUsed;
    this.saveStorage(projects);

    return {
      remainingTokens: Math.max(0, total - nextUsed),
      usedTokens: nextUsed,
    };
  }

  async addFeedbackTokens(projectId: string, amount: number): Promise<number> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const newTotal = (project.feedbackTokensTotal || 0) + amount;
    project.feedbackTokensTotal = newTotal;
    this.saveStorage(projects);
    return newTotal;
  }

  async addRevisionCount(projectId: string, amount: number): Promise<number> {
    const projects = this.getStorage();
    const project = projects.find((p) => p.id === projectId);
    if (!project) throw new Error('프로젝트를 찾을 수 없습니다.');

    const newMax = (project.maxRevisionCount || 0) + amount;
    project.maxRevisionCount = newMax;
    this.saveStorage(projects);
    return newMax;
  }

  // Studio Profile Management (대시보드 메인에서 관리되는 로고 & 견적 공급자 정보)
  async getStudioProfile(shareToken?: string): Promise<StudioProfile> {
    const blank: StudioProfile = { studioName: '디자인 스튜디오', representative: '', logoHeight: 36 };
    if (typeof window === 'undefined') return blank;

    // 1. 서버(소유 스튜디오별 프로필)가 기준
    try {
      const res = await fetch(shareToken ? `/api/studio?token=${encodeURIComponent(shareToken)}` : '/api/studio');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.profile) {
          if (!shareToken) {
            try {
              localStorage.setItem(this.getStudioProfileKey(), JSON.stringify(data.profile));
            } catch {}
          }
          return data.profile as StudioProfile;
        }
      }
    } catch {}

    // 고객 화면은 로컬 캐시를 쓰지 않는다 (다른 스튜디오 정보가 섞이지 않도록)
    if (shareToken) return blank;

    // 2. 로컬 캐시
    const key = this.getStudioProfileKey();
    try {
      const stored = localStorage.getItem(key);
      if (stored) return JSON.parse(stored) as StudioProfile;
    } catch {}

    // 3. 로그인 계정 정보로 기본 프로필 생성
    let studioName = blank.studioName;
    let representative = '';
    let email: string | undefined;
    try {
      const u = JSON.parse(localStorage.getItem('sianpick_current_user_session') || 'null');
      if (u?.studioName) studioName = u.studioName;
      if (u?.name) representative = u.name;
      if (u?.email) email = u.email;
    } catch {}
    const initialProfile: StudioProfile = { ...blank, studioName, representative, email };
    try {
      localStorage.setItem(key, JSON.stringify(initialProfile));
    } catch {}
    fetch('/api/studio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(initialProfile),
    }).catch(() => {});
    return initialProfile;
  }

  async updateStudioProfile(updates: Partial<StudioProfile>): Promise<StudioProfile> {
    const current = await this.getStudioProfile();
    const key = this.getStudioProfileKey();
    const updated: StudioProfile = {
      ...current,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(key, JSON.stringify(updated));
        fetch('/api/studio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updated),
        }).catch(() => {});
      } catch (err) {
        console.error('Failed to save studio profile', err);
      }
    }

    // If logo or logoHeight was updated, synchronize to all projects in this storage
    if (updates.logoUrl !== undefined || updates.logoHeight !== undefined) {
      const projects = this.getStorage();
      projects.forEach((p) => {
        if (updates.logoUrl !== undefined) p.companyLogoUrl = updates.logoUrl;
        if (updates.logoHeight !== undefined) p.companyLogoHeight = updates.logoHeight;
      });
      this.saveStorage(projects);
    }

    return updated;
  }
}
