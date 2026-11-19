import crypto from 'crypto';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * 이미지 외부 저장 (Supabase Storage, 공개 버킷).
 * - 서버(service_role)만 업로드 가능, 읽기는 공개 URL.
 * - 내용 해시를 파일명으로 쓰므로 같은 이미지는 중복 저장되지 않는다.
 * - SVG 는 저장하지 않는다 (직접 열람 시 스크립트 실행 위험) → data URL 그대로 유지.
 */

export const UPLOAD_BUCKET = 'sianpick-uploads';
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MIN_EXTERNALIZE_CHARS = 1024; // 아주 작은 data URL 은 그대로 둔다

const ALLOWED: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

let client: SupabaseClient | null | undefined;
function getClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client =
    url && key && !url.includes('placeholder') && url !== 'https://your-project.supabase.co'
      ? createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
        })
      : null;
  return client;
}

export function uploadsAvailable(): boolean {
  return getClient() !== null;
}

export interface ParsedImage {
  mime: string;
  ext: string;
  buffer: Buffer;
}

export function parseImageDataUrl(value: string): ParsedImage | null {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/i.exec(value);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const ext = ALLOWED[mime];
  if (!ext) return null;
  const buffer = Buffer.from(m[2], 'base64');
  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) return null;
  return { mime, ext, buffer };
}

const urlCache = new Map<string, string>();

/** 업로드 후 공개 URL 반환. 저장소가 없거나 실패하면 null */
export async function storeImage(img: ParsedImage): Promise<string | null> {
  const db = getClient();
  if (!db) return null;
  const hash = crypto.createHash('sha256').update(img.buffer).digest('hex').slice(0, 32);
  const objectPath = `${hash}.${img.ext}`;
  const cached = urlCache.get(objectPath);
  if (cached) return cached;

  const { error } = await db.storage
    .from(UPLOAD_BUCKET)
    .upload(objectPath, img.buffer, { contentType: img.mime, upsert: true, cacheControl: '31536000' });
  if (error) {
    console.warn('[Uploads] upload failed:', error.message);
    return null;
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, '');
  const url = `${base}/storage/v1/object/public/${UPLOAD_BUCKET}/${objectPath}`;
  urlCache.set(objectPath, url);
  if (urlCache.size > 2000) urlCache.clear();
  return url;
}

export interface ExternalizeResult<T> {
  value: T;
  replaced: number;
}

/** 객체 안의 base64 이미지 문자열을 모두 공개 URL로 치환 (실패한 항목은 원본 유지) */
export async function externalizeDataUrls<T>(input: T): Promise<ExternalizeResult<T>> {
  if (!uploadsAvailable()) return { value: input, replaced: 0 };
  let replaced = 0;

  async function walk(node: any): Promise<any> {
    if (typeof node === 'string') {
      if (node.length >= MIN_EXTERNALIZE_CHARS && node.startsWith('data:image/')) {
        const parsed = parseImageDataUrl(node);
        if (parsed) {
          const url = await storeImage(parsed);
          if (url) {
            replaced++;
            return url;
          }
        }
      }
      return node;
    }
    if (Array.isArray(node)) {
      const out = [];
      for (const item of node) out.push(await walk(item));
      return out;
    }
    if (node && typeof node === 'object') {
      const out: any = {};
      for (const k of Object.keys(node)) out[k] = await walk(node[k]);
      return out;
    }
    return node;
  }

  const value = await walk(input);
  return { value, replaced };
}
