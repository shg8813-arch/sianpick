'use client';

import React, { useState } from 'react';
import { ExternalLink, Plus, X, ShoppingCart } from 'lucide-react';
import type { OrderLink } from '@/types';

/** 링크에 이름이 없으면 주소의 사이트 이름을 보여 준다 */
export function orderLinkName(link: OrderLink): string {
  if (link.label?.trim()) return link.label.trim();
  try {
    return new URL(link.url).hostname.replace(/^www\./, '');
  } catch {
    return link.url;
  }
}

function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes('.') ? u.toString() : null;
  } catch {
    return null;
  }
}

/** 디자이너용: 항목마다 발주 사이트 링크를 넣고 빼고, 고객 공개 여부를 정한다 */
export function OrderLinksEditor({
  links,
  isPublic,
  onChange,
}: {
  links: OrderLink[];
  isPublic: boolean;
  onChange: (next: { orderLinks?: OrderLink[]; orderLinksPublic?: boolean }) => Promise<void>;
}) {
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');

  const add = async () => {
    const u = normalizeUrl(url);
    if (!u) {
      setError('주소를 확인해 주세요');
      return;
    }
    await onChange({
      orderLinks: [...links, { id: `ol-${Date.now()}`, url: u, label: label.trim() || undefined }],
    });
    setUrl('');
    setLabel('');
    setError('');
    setAdding(false);
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap text-[13.8px]">
      <span className="inline-flex items-center gap-1 text-zinc-500 font-semibold mr-0.5">
        <ShoppingCart className="w-4 h-4" />
        발주 링크
      </span>
      {links.map((l) => (
        <span key={l.id} className="group inline-flex items-center gap-1 pl-2.5 pr-1 py-[3px] rounded-full bg-zinc-100 text-zinc-700">
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-blue-700" title={l.url}>
            <ExternalLink className="w-[14px] h-[14px]" />
            {orderLinkName(l)}
          </a>
          <button
            type="button"
            onClick={() => onChange({ orderLinks: links.filter((x) => x.id !== l.id) })}
            className="p-0.5 text-zinc-400 hover:text-rose-600"
            aria-label="링크 빼기"
          >
            <X className="w-[14px] h-[14px]" />
          </button>
        </span>
      ))}

      {adding ? (
        <span className="inline-flex items-center gap-1 flex-wrap">
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
              if (e.key === 'Escape') setAdding(false);
            }}
            placeholder="발주 사이트 주소"
            className="w-56 px-2 py-1 border border-zinc-300 rounded-md outline-none focus:border-zinc-900"
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add();
              if (e.key === 'Escape') setAdding(false);
            }}
            placeholder="이름 (선택)"
            className="w-28 px-2 py-1 border border-zinc-300 rounded-md outline-none focus:border-zinc-900"
          />
          <button type="button" onClick={add} className="px-2.5 py-1 rounded-md bg-zinc-900 text-white font-semibold">
            넣기
          </button>
          <button type="button" onClick={() => setAdding(false)} className="px-1.5 py-0.5 text-zinc-400 hover:text-zinc-800">
            취소
          </button>
          {error && <span className="text-rose-600">{error}</span>}
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-0.5 px-2.5 py-[3px] rounded-full border border-dashed border-zinc-300 text-zinc-500 hover:text-zinc-900 hover:border-zinc-900"
        >
          <Plus className="w-[14px] h-[14px]" />
          추가
        </button>
      )}

      {links.length > 0 && (
        <label className="inline-flex items-center gap-1 ml-1 text-zinc-500 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => onChange({ orderLinksPublic: e.target.checked })}
            className="accent-zinc-900 w-4 h-4"
          />
          고객에게 공개
        </label>
      )}
    </div>
  );
}

/** 고객용: 공개된 발주 링크만 작게 보여 준다 */
export function OrderLinksView({ links }: { links: OrderLink[] }) {
  if (links.length === 0) return null;
  return (
    <div className="flex items-center gap-1.5 flex-wrap text-xs">
      <span className="inline-flex items-center gap-1 text-zinc-400 font-semibold">
        <ShoppingCart className="w-3.5 h-3.5" />
        발주처
      </span>
      {links.map((l) => (
        <a
          key={l.id}
          href={l.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2 py-0.5 bg-white border border-zinc-200 text-zinc-700 hover:border-zinc-900"
        >
          <ExternalLink className="w-3 h-3 text-blue-600" />
          {orderLinkName(l)}
        </a>
      ))}
    </div>
  );
}
