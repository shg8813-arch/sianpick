'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';

interface InlineEditTextProps {
  value: string;
  /** 저장. 실패하면 throw 하면 원래 글자로 돌아간다 */
  onSave: (next: string) => Promise<void>;
  placeholder?: string;
  /** 빈 값 허용 여부 (제목은 false, 설명은 true) */
  allowEmpty?: boolean;
  className?: string;
  inputClassName?: string;
  onEditingChange?: (editing: boolean) => void;
}

/** 한글 등 넓은 글자는 2칸으로 센다 */
function textWidth(s: string): number {
  let w = 0;
  for (const ch of s) w += /[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af]/.test(ch) ? 2 : 1;
  return w;
}

/** 글자를 누르면 그 자리에서 바로 고칠 수 있는 칸. Enter 저장, Esc 취소, 바깥 클릭 시 저장 */
export function InlineEditText({
  value,
  onSave,
  placeholder = '',
  allowEmpty = false,
  className = '',
  inputClassName = '',
  onEditingChange,
}: InlineEditTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    onEditingChange?.(editing);
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const start = () => {
    cancelledRef.current = false;
    setDraft(value);
    setEditing(true);
  };

  const commit = async () => {
    if (cancelledRef.current) return;
    const next = draft.trim();
    if (next === value.trim() || (!next && !allowEmpty)) {
      setEditing(false);
      setDraft(value);
      return;
    }
    try {
      setSaving(true);
      await onSave(next);
    } catch {
      setDraft(value);
    } finally {
      setSaving(false);
      setEditing(false);
    }
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        disabled={saving}
        placeholder={placeholder}
        draggable={false}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            inputRef.current?.blur();
          } else if (e.key === 'Escape') {
            cancelledRef.current = true;
            setDraft(value);
            setEditing(false);
          }
        }}
        className={`rounded-lg border border-blue-400 bg-white px-2 py-0.5 outline-none ring-2 ring-blue-500/20 ${inputClassName}`}
        style={{ width: `${Math.max(textWidth(draft), textWidth(placeholder), 6) + 3}ch` }}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={start}
      title="눌러서 바로 수정"
      className={`group/inline inline-flex items-center gap-1.5 rounded-lg px-1 -mx-1 text-left hover:bg-zinc-100 transition-colors ${className}`}
    >
      <span className={value ? '' : 'text-zinc-400 font-normal'}>{value || placeholder}</span>
      <Pencil className="w-3.5 h-3.5 shrink-0 text-zinc-300 opacity-0 group-hover/inline:opacity-100 transition-opacity" />
    </button>
  );
}
