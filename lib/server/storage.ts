import fs from 'fs/promises';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Project, Company, StudioProfile } from '@/types';
import { externalizeDataUrls } from '@/lib/server/uploads';
import {
  INITIAL_DEMO_PROJECT,
  INITIAL_TATTOO_PROJECT,
  INITIAL_COMPANIES,
} from '@/lib/demo/sample-data';

export interface ServerUserAccount {
  id: string;
  email: string;
  name: string;
  studioName?: string;
  role: 'designer' | 'client' | 'admin';
  status?: 'active' | 'suspended';
  createdAt: string;
  passwordHash?: string;
}

export interface SystemErrorLog {
  id: string;
  timestamp: string;
  type: 'auth' | 'storage' | 'link' | 'system';
  severity: 'info' | 'warning' | 'error';
  message: string;
  details?: string;
  source?: string;
}

const DEFAULT_USERS: ServerUserAccount[] = [
  {
    id: 'master-admin',
    email: 'admin@sianpick.com',
    name: '플랫폼 총괄 관리자',
    studioName: '시안픽 플랫폼 본사',
    role: 'admin',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    passwordHash:
      'scrypt$0a70e114cf875cc41b01d7b48bddeb85$9709d8611611ba686cb13bfc909f9d4dd37ab4a594f2ad3f28d22ca28363195b',
  },
  {
    id: 'knitfilm-designer',
    email: 'knitfilm@studio.com',
    name: 'knitfilm 대표',
    studioName: 'knitfilm 스튜디오',
    role: 'designer',
    status: 'active',
    createdAt: '2026-10-25T00:00:00.000Z',
    passwordHash:
      'scrypt$71f011e697ad93aadde44bf2beeeb85c$e6f59b645c6ffa04a04c5459692a14db2deb61d5ac91a58115224ddf74a71f43',
  },
  {
    id: 'demo-designer',
    email: 'designer@sianpick.com',
    name: '대표 디자이너',
    studioName: '스튜디오 아틀리에',
    role: 'designer',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
    passwordHash:
      'scrypt$8a0cdad46fec87feb2adbd15153c5ded$c77a71062497ac2fc69a7041391aa61cf86ded09bbcfd26f75fa9bfa4b19aa0b',
  },
];

// Vercel Serverless environment detection (root filesystem /var/task is read-only)
const IS_SERVERLESS =
  process.env.VERCEL === '1' ||
  Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME) ||
  process.cwd().startsWith('/var/task');

// Static bundled data directory (read-only on Vercel)
const STATIC_DATA_DIR = path.join(process.cwd(), 'data');
const STATIC_PROJECTS_DIR = path.join(STATIC_DATA_DIR, 'projects');

// Writable data directory (/tmp/sianpick_data on Vercel, ./data in local development)
const WRITABLE_DATA_DIR = IS_SERVERLESS
  ? path.join('/tmp', 'sianpick_data')
  : path.join(process.cwd(), 'data');
const WRITABLE_PROJECTS_DIR = path.join(WRITABLE_DATA_DIR, 'projects');

// ---------------------------------------------------------------------------
// 영속 저장소: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY 가 있으면
// Supabase(kv_documents 테이블)에 저장한다. 없으면 파일(/tmp 또는 ./data)로 동작한다.
// service_role 키는 서버 코드에서만 사용한다 (NEXT_PUBLIC 접두어 금지).
// ---------------------------------------------------------------------------
const DOC_TABLE = 'kv_documents';
let dbClient: SupabaseClient | null | undefined;

function getDb(): SupabaseClient | null {
  if (dbClient !== undefined) return dbClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  dbClient =
    url && key && !url.includes('placeholder') && url !== 'https://your-project.supabase.co'
      ? createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          // Next.js 가 fetch 응답을 데이터 캐시에 저장해 오래된 값이 반환되는 것을 방지
          global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
        })
      : null;
  return dbClient;
}

export function isDurableStorage(): boolean {
  return getDb() !== null;
}

async function dbGet<T>(key: string): Promise<T | undefined> {
  const db = getDb();
  if (!db) return undefined;
  const { data, error } = await db.from(DOC_TABLE).select('value').eq('key', key).limit(1);
  if (error) throw new Error(`[Storage] DB read failed (${key}): ${error.message}`);
  return data && data.length > 0 ? (data[0].value as T) : undefined;
}

async function dbSet(key: string, value: unknown): Promise<void> {
  const db = getDb();
  if (!db) return;
  const { error } = await db
    .from(DOC_TABLE)
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw new Error(`[Storage] DB write failed (${key}): ${error.message}`);
}

async function dbListByPrefix<T>(prefix: string): Promise<T[]> {
  const db = getDb();
  if (!db) return [];
  const { data, error } = await db.from(DOC_TABLE).select('value').like('key', `${prefix}%`);
  if (error) throw new Error(`[Storage] DB list failed (${prefix}): ${error.message}`);
  return (data || []).map((r: any) => r.value as T);
}

// In-memory caches for fast responses and zero-crash fallback
let isInitialized = false;
let usersMemoryCache: ServerUserAccount[] | null = null;
let companiesMemoryCache: Company[] | null = null;
let logsMemoryCache: SystemErrorLog[] | null = null;
const projectsMemoryCache = new Map<string, Project>();

// 소유자 개념이 없던 시절의 데이터 보정:
//  - ownerId 가 없는 프로젝트 = 실사용 계정(knitfilm)의 프로젝트
//  - 'demo-designer-id' (샘플 데이터 상수) = 데모 계정(demo-designer)
export const LEGACY_DEFAULT_OWNER = 'knitfilm-designer';
const LEGACY_SAMPLE_OWNER_ALIAS: Record<string, string> = { 'demo-designer-id': 'demo-designer' };

function normalizeProject<T extends Project>(p: T): T {
  const raw = p.ownerId as string | undefined;
  if (!raw) return { ...p, ownerId: LEGACY_DEFAULT_OWNER };
  const alias = LEGACY_SAMPLE_OWNER_ALIAS[raw];
  return alias ? { ...p, ownerId: alias } : p;
}

function isNewer(candidate: Project, current?: Project): boolean {
  if (!current) return true;
  const t = (p: Project) => new Date(p.updatedAt || p.createdAt || 0).getTime();
  return t(candidate) >= t(current);
}

async function ensureDir(dirPath: string): Promise<void> {
  try {
    await fs.mkdir(dirPath, { recursive: true });
  } catch {}
}

async function atomicWriteJson(relativePath: string, data: any): Promise<void> {
  if (getDb()) {
    await dbSet(relativePath.split(path.sep).join('/'), data);
    return;
  }
  try {
    const filePath = path.join(WRITABLE_DATA_DIR, relativePath);
    await ensureDir(path.dirname(filePath));
    const tempPath = `${filePath}.tmp.${Date.now()}.${Math.random().toString(36).substring(2, 6)}`;
    const content = JSON.stringify(data, null, 2);
    await fs.writeFile(tempPath, content, 'utf-8');
    await fs.rename(tempPath, filePath);
  } catch (err) {
    console.warn(`[Storage] atomicWriteJson failed for ${relativePath}:`, err);
  }
}

async function readJsonFile<T>(relativePath: string, fallback: T): Promise<T> {
  if (getDb()) {
    const stored = await dbGet<T>(relativePath);
    if (stored !== undefined && stored !== null) return stored;
    // DB 가 비어 있으면 아래 번들 seed 데이터를 사용 (이후 저장 시 DB 에 기록됨)
  }
  // 1. Try writable dir (/tmp/sianpick_data)
  try {
    const writablePath = path.join(WRITABLE_DATA_DIR, relativePath);
    const raw = await fs.readFile(writablePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed !== undefined && parsed !== null) return parsed as T;
  } catch {}

  // 2. Try static dir (/var/task/data or ./data)
  try {
    const staticPath = path.join(STATIC_DATA_DIR, relativePath);
    const raw = await fs.readFile(staticPath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed !== undefined && parsed !== null) return parsed as T;
  } catch {}

  return fallback;
}

export async function initServerStorage(): Promise<void> {
  if (isInitialized) return;

  await ensureDir(WRITABLE_DATA_DIR);
  await ensureDir(WRITABLE_PROJECTS_DIR);

  // Warm up projects cache from static projects directory
  try {
    const staticFiles = await fs.readdir(STATIC_PROJECTS_DIR);
    for (const file of staticFiles) {
      if (file.endsWith('.json') && !file.includes('.tmp.')) {
        try {
          const raw = await fs.readFile(path.join(STATIC_PROJECTS_DIR, file), 'utf-8');
          const p = JSON.parse(raw) as Project;
          if (p && p.id && isNewer(p, projectsMemoryCache.get(p.id))) {
            projectsMemoryCache.set(p.id, normalizeProject(p));
          }
        } catch {}
      }
    }
  } catch {}

  // Warm up projects cache from writable projects directory (overrides static)
  if (WRITABLE_PROJECTS_DIR !== STATIC_PROJECTS_DIR) {
    try {
      const writableFiles = await fs.readdir(WRITABLE_PROJECTS_DIR);
      for (const file of writableFiles) {
        if (file.endsWith('.json') && !file.includes('.tmp.')) {
          try {
            const raw = await fs.readFile(path.join(WRITABLE_PROJECTS_DIR, file), 'utf-8');
            const p = JSON.parse(raw) as Project;
            if (p && p.id && isNewer(p, projectsMemoryCache.get(p.id))) {
              projectsMemoryCache.set(p.id, normalizeProject(p));
            }
          } catch {}
        }
      }
    } catch {}
  }

  isInitialized = true;
}

// 계정이 아닌 객체(업체 등)가 섞여 들어간 경우를 걸러낸다.
const VALID_ROLES = new Set(['designer', 'client', 'admin']);
function sanitizeUsers(list: any[]): ServerUserAccount[] {
  const seen = new Set<string>();
  const result: ServerUserAccount[] = [];
  for (const u of list) {
    if (!u || typeof u.email !== 'string' || typeof u.id !== 'string' || !VALID_ROLES.has(u.role)) continue;
    const key = u.email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(u as ServerUserAccount);
  }
  return result;
}

type StoredProject = Project & { __deleted?: boolean };

/** 번들 seed + DB 를 합쳐 최신본 기준으로 반환 (DB 모드는 인스턴스 간 캐시 불일치를 피하려고 항상 새로 읽음) */
async function loadProjectsDbMode(): Promise<Map<string, Project>> {
  const map = new Map<string, Project>();
  for (const p of Array.from(projectsMemoryCache.values())) map.set(p.id, p);
  const rows = await dbListByPrefix<StoredProject>('projects/');
  for (const row of rows) {
    if (!row || !row.id) continue;
    if (row.__deleted) {
      map.delete(row.id);
      continue;
    }
    if (isNewer(row, map.get(row.id))) map.set(row.id, normalizeProject(row));
  }
  return map;
}

// User Accounts
export async function getServerUsers(): Promise<ServerUserAccount[]> {
  if (!getDb() && usersMemoryCache && usersMemoryCache.length > 0) {
    return usersMemoryCache;
  }
  await initServerStorage();

  const raw = await readJsonFile<any[]>('users.json', DEFAULT_USERS);
  const users = Array.isArray(raw) ? sanitizeUsers(raw) : [];
  if (users.length > 0) {
    usersMemoryCache = users;
    return users;
  }

  usersMemoryCache = DEFAULT_USERS;
  return DEFAULT_USERS;
}

export async function saveServerUsers(users: ServerUserAccount[]): Promise<void> {
  users = sanitizeUsers(users);
  usersMemoryCache = users;
  await initServerStorage();
  await atomicWriteJson('users.json', users);
}

// Companies
export async function getServerCompanies(): Promise<Company[]> {
  if (!getDb() && companiesMemoryCache !== null) {
    return companiesMemoryCache;
  }
  await initServerStorage();

  const companies = await readJsonFile<Company[]>('companies.json', INITIAL_COMPANIES);
  const list = await withCompanyOwners(Array.isArray(companies) ? companies : INITIAL_COMPANIES);
  companiesMemoryCache = list;
  return list;
}

/** ownerId 가 없는 기존 업체는 해당 업체를 참조하는 프로젝트의 소유자를 따른다 (없으면 데모 계정) */
async function withCompanyOwners(list: Company[]): Promise<Company[]> {
  if (list.every((c) => c.ownerId)) return list;
  const projects = await getServerProjects();
  const ownerByCompany = new Map<string, string>();
  for (const p of projects) if (p.companyId && !ownerByCompany.has(p.companyId)) ownerByCompany.set(p.companyId, p.ownerId);
  return list.map((c) => (c.ownerId ? c : { ...c, ownerId: ownerByCompany.get(c.id) || 'demo-designer' }));
}

export async function saveServerCompanies(companies: Company[]): Promise<void> {
  companiesMemoryCache = companies;
  await initServerStorage();
  await atomicWriteJson('companies.json', companies);
}

// Studio Profile (소유 디자이너별)
function studioKey(ownerId: string): string {
  return `studio/${ownerId.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
}

export async function getServerStudioProfileFor(ownerId: string): Promise<StudioProfile | null> {
  await initServerStorage();
  let profile = await readJsonFile<StudioProfile | null>(studioKey(ownerId), null);
  // 소유자 개념 도입 전의 단일 프로필은 실사용 계정의 것으로 간주
  if (!profile && ownerId === LEGACY_DEFAULT_OWNER) {
    profile = await readJsonFile<StudioProfile | null>('studio.json', null);
  }
  return profile && profile.studioName ? profile : null;
}

export async function saveServerStudioProfileFor(ownerId: string, profile: StudioProfile): Promise<StudioProfile> {
  await initServerStorage();
  const { value } = await externalizeDataUrls(profile);
  await atomicWriteJson(studioKey(ownerId), value);
  return value;
}

// Projects
export async function getServerProjects(): Promise<Project[]> {
  await initServerStorage();

  if (getDb()) {
    const map = await loadProjectsDbMode();
    if (map.size > 0) {
      return Array.from(map.values()).sort(
        (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
      );
    }
  }

  if (projectsMemoryCache.size > 0) {
    return Array.from(projectsMemoryCache.values()).sort(
      (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
    );
  }

  return [normalizeProject(INITIAL_DEMO_PROJECT), normalizeProject(INITIAL_TATTOO_PROJECT)];
}

export async function getServerProjectById(id: string): Promise<Project | null> {
  await initServerStorage();

  if (getDb()) {
    const row = await dbGet<StoredProject>(`projects/${id}.json`);
    if (row?.__deleted) return null;
    const seeded = projectsMemoryCache.get(id);
    if (row && row.id) return normalizeProject(isNewer(row, seeded) ? row : seeded!);
    if (seeded) return seeded;
    return null;
  }

  if (projectsMemoryCache.has(id)) {
    return projectsMemoryCache.get(id)!;
  }

  // Check writable projects dir
  try {
    const raw = await fs.readFile(path.join(WRITABLE_PROJECTS_DIR, `${id}.json`), 'utf-8');
    const p = JSON.parse(raw) as Project;
    if (p && p.id) {
      projectsMemoryCache.set(p.id, normalizeProject(p));
      return p;
    }
  } catch {}

  // Check static projects dir
  try {
    const raw = await fs.readFile(path.join(STATIC_PROJECTS_DIR, `${id}.json`), 'utf-8');
    const p = JSON.parse(raw) as Project;
    if (p && p.id) {
      projectsMemoryCache.set(p.id, normalizeProject(p));
      return p;
    }
  } catch {}

  const all = await getServerProjects();
  return all.find((p) => p.id === id) || null;
}

export async function getServerProjectByShareToken(token: string): Promise<Project | null> {
  await initServerStorage();

  if (getDb()) {
    const map = await loadProjectsDbMode();
    for (const p of Array.from(map.values())) {
      if (p.shareToken === token) return p;
    }
    // 샘플 토큰 별칭: DB 에 남아 있는(삭제되지 않은) 프로젝트로만 연결한다.
    const aliasId =
      token === 'tattoo-noir-sample'
        ? INITIAL_TATTOO_PROJECT.id
        : ['urbanforest-sample-2026', 'runofthemill-sample-2026', 'share-urban-sample-01'].includes(token)
          ? INITIAL_DEMO_PROJECT.id
          : null;
    return aliasId ? map.get(aliasId) || null : null;
  }

  for (const p of Array.from(projectsMemoryCache.values())) {
    if (p.shareToken === token) {
      return p;
    }
  }

  const all = await getServerProjects();
  const found = all.find((p) => p.shareToken === token);
  if (found) return found;

  // Fallbacks for sample tokens
  if (token === 'tattoo-noir-sample') {
    return all.find((p) => p.id === INITIAL_TATTOO_PROJECT.id || p.shareToken === 'tattoo-noir-sample') || INITIAL_TATTOO_PROJECT;
  }
  if (token === 'urbanforest-sample-2026' || token === 'runofthemill-sample-2026' || token === 'share-urban-sample-01') {
    return all.find((p) => p.id === INITIAL_DEMO_PROJECT.id || p.title.includes('어반 포레스트')) || INITIAL_DEMO_PROJECT;
  }

  return null;
}

export async function saveServerProject(project: Project): Promise<Project> {
  await initServerStorage();

  // base64 이미지는 가능하면 Storage 로 옮겨 JSON 크기를 줄인다 (저장소 미설정 시 그대로 유지)
  const { value: externalized } = await externalizeDataUrls(project);
  const updatedProject = {
    ...externalized,
    updatedAt: new Date().toISOString(),
  };

  projectsMemoryCache.set(project.id, updatedProject);
  await atomicWriteJson(path.join('projects', `${project.id}.json`), updatedProject);

  return updatedProject;
}

export async function deleteServerProject(id: string): Promise<void> {
  await initServerStorage();
  projectsMemoryCache.delete(id);
  if (getDb()) {
    await dbSet(`projects/${id}.json`, { id, __deleted: true, updatedAt: new Date().toISOString() });
    return;
  }
  try {
    await fs.unlink(path.join(WRITABLE_PROJECTS_DIR, `${id}.json`));
  } catch {}
}

// System Error & Activity Logs for Platform Admin
export async function getServerErrorLogs(): Promise<SystemErrorLog[]> {
  if (!getDb() && logsMemoryCache) {
    return logsMemoryCache;
  }
  await initServerStorage();

  const logs = await readJsonFile<SystemErrorLog[]>('error-logs.json', []);
  logsMemoryCache = Array.isArray(logs) ? logs : [];
  return logsMemoryCache;
}

export async function logServerError(log: Omit<SystemErrorLog, 'id' | 'timestamp'>): Promise<void> {
  try {
    const current = await getServerErrorLogs();
    const newEntry: SystemErrorLog = {
      ...log,
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
    };
    current.unshift(newEntry);
    if (current.length > 200) current.length = 200;
    logsMemoryCache = current;
    await atomicWriteJson('error-logs.json', current);
  } catch {}
}
