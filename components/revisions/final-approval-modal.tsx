'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/shared/modal';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import confetti from 'canvas-confetti';
import { formatDateTimeKR } from '@/lib/utils/format';
import { toast } from 'sonner';

export interface ApprovalItem {
  itemName: string;
  label: string;
  imageUrl: string;
}

interface FinalApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** 항목별로 고객이 고른 시안 (전부 보여 준다) */
  items: ApprovalItem[];
  /** 아직 시안을 고르지 않은 항목 수 */
  unselectedCount?: number;
  onConfirmApprove: () => Promise<void>;
}

function SelectedList({ items }: { items: ApprovalItem[] }) {
  return (
    <ul className="space-y-2 max-h-[40vh] overflow-y-auto">
      {items.map((it, i) => (
        <li key={i} className="flex items-center gap-3 p-3 bg-zinc-50 border border-zinc-200">
          <img
            src={it.imageUrl}
            alt={it.label}
            className="w-16 h-16 object-contain bg-white border border-zinc-200 shrink-0"
          />
          <div className="min-w-0">
            <span className="text-[11px] font-semibold text-zinc-500 block">{it.itemName}</span>
            <span className="text-sm font-bold text-zinc-900 block truncate">{it.label}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function FinalApprovalModal({
  isOpen,
  onClose,
  items,
  unselectedCount = 0,
  onConfirmApprove,
}: FinalApprovalModalProps) {
  const [isChecked, setIsChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [approvedAt, setApprovedAt] = useState<string | null>(null);

  const finish = () => {
    setApprovedAt(null);
    setIsChecked(false);
    onClose();
  };

  if (items.length === 0) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} title="먼저 시안을 골라 주세요" maxWidth="sm">
        <div className="py-6 text-center text-zinc-600 text-sm">
          항목마다 마음에 드는 시안을 고른 뒤에 최종 승인할 수 있습니다.
        </div>
      </Modal>
    );
  }

  const handleApprove = async () => {
    if (!isChecked) {
      toast.error('확인란에 체크해 주세요.');
      return;
    }
    try {
      setIsSubmitting(true);
      await onConfirmApprove();
      setApprovedAt(new Date().toISOString());
      confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } });
    } catch {
      toast.error('승인을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={approvedAt ? finish : onClose} maxWidth="md">
      {approvedAt ? (
        <div className="space-y-5 py-2">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-xl font-bold text-zinc-900">승인 완료</h3>
            <p className="text-xs sm:text-sm text-zinc-500">승인 날짜: {formatDateTimeKR(approvedAt)}</p>
          </div>
          <SelectedList items={items} />
          <p className="text-xs text-zinc-500 leading-relaxed text-center">
            디자이너에게 승인 내용이 전달되었습니다. 최종 파일은 디자이너가 따로 보내 드립니다.
          </p>
          <button
            type="button"
            onClick={finish}
            className="w-full py-3 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold text-sm transition-all"
          >
            확인
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="text-xl font-bold text-zinc-900 tracking-tight">최종 승인</h3>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1">
              아래 시안으로 최종 확정합니다. 한 번 더 확인해 주세요.
            </p>
          </div>

          <SelectedList items={items} />

          {unselectedCount > 0 && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
              아직 시안을 고르지 않은 항목이 {unselectedCount}개 있습니다. 그대로 승인하면 고른 항목만 확정됩니다.
            </div>
          )}

          <div className="p-3 bg-amber-50/80 border border-amber-200 text-xs text-amber-900 leading-relaxed flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>승인한 뒤에는 수정 요청을 보낼 수 없습니다. 고칠 점이 남아 있다면 먼저 수정 요청을 보내 주세요.</span>
          </div>

          <label className="flex items-start gap-3 p-3 bg-zinc-50 border border-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(e) => setIsChecked(e.target.checked)}
              className="w-5 h-5 mt-0.5 border-zinc-300 cursor-pointer shrink-0"
            />
            <span className="text-sm font-semibold text-zinc-800 select-none">
              시안을 모두 확인했고, 이대로 최종 승인합니다.
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-3 border border-zinc-200 text-sm font-medium text-zinc-600 hover:bg-zinc-50"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleApprove}
              disabled={!isChecked || isSubmitting}
              className="flex-1 sm:flex-none px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-40"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  저장하는 중…
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  최종 승인
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
