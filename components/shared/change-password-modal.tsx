'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** 'admin' 이면 관리자 계정의 비밀번호를 바꾼다 (관리자 화면 전용) */
  scope?: 'admin';
}

const MIN_LEN = 8;

export function ChangePasswordModal({ isOpen, onClose, scope }: Props) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!isOpen) return null;

  const close = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
    setError('');
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < MIN_LEN) return setError(`새 비밀번호는 ${MIN_LEN}자 이상이어야 합니다.`);
    if (next !== confirm) return setError('새 비밀번호 확인이 일치하지 않습니다.');
    if (next === current) return setError('현재 비밀번호와 다른 비밀번호를 입력해주세요.');

    setBusy(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'change_password', currentPassword: current, newPassword: next, scope }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setError(data.error || '비밀번호를 변경하지 못했습니다.');
        return;
      }
      toast.success('비밀번호가 변경되었습니다.');
      close();
    } catch {
      setError('네트워크 오류가 발생했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setBusy(false);
    }
  };

  const input =
    'w-full border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-zinc-900';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-label="비밀번호 변경"
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white p-6 space-y-4 shadow-xl"
      >
        <h2 className="text-base font-bold text-zinc-900">
          {scope === 'admin' ? '관리자 비밀번호 변경' : '비밀번호 변경'}
        </h2>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-zinc-600">현재 비밀번호</label>
          <input
            type="password"
            autoComplete="current-password"
            className={input}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-zinc-600">새 비밀번호 ({MIN_LEN}자 이상)</label>
          <input
            type="password"
            autoComplete="new-password"
            className={input}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-zinc-600">새 비밀번호 확인</label>
          <input
            type="password"
            autoComplete="new-password"
            className={input}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
        {error && <p className="text-xs text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={close}
            className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50"
          >
            취소
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {busy ? '변경 중...' : '변경'}
          </button>
        </div>
      </form>
    </div>
  );
}
