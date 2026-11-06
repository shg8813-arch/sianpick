'use client';

import React, { useState } from 'react';
import { DesignItem, Concept, PinComment } from '@/types';
import { Send, Clock, Loader2, AlertCircle, Check } from 'lucide-react';
import { toast } from 'sonner';

interface InlineItemFeedbackProps {
  item: DesignItem;
  selectedConcept: Concept | null;
  comments: PinComment[];
  tokensRemaining?: number;
  tokensTotal?: number;
  onAddComment: (data: {
    conceptId: string;
    content: string;
    authorName: string;
    authorType: 'designer' | 'client';
  }) => Promise<void>;
}

function formatExactDateTime(dateString: string): string {
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');
    return `${year}.${month}.${day} ${hours}:${minutes}:${seconds}`;
  } catch {
    return dateString;
  }
}

export function InlineItemFeedback({
  item,
  selectedConcept,
  comments,
  tokensRemaining = 5,
  tokensTotal = 5,
  onAddComment,
}: InlineItemFeedbackProps) {
  const [content, setContent] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // If no concept is selected, do not render feedback box
  if (!selectedConcept) {
    return null;
  }

  // Filter comments for this item and sort chronologically (earliest to latest)
  const itemComments = comments
    .filter((c) => c.itemId === item.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const canWriteFeedback = tokensRemaining > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      toast.error('피드백 내용을 입력해주세요.');
      return;
    }

    if (!canWriteFeedback) {
      toast.error(`작성 가능한 피드백 횟수(${tokensTotal}개)를 모두 사용하셨습니다.`);
      return;
    }

    try {
      setIsSubmitting(true);
      await onAddComment({
        conceptId: selectedConcept.id,
        content: content.trim(),
        authorName: '고객',
        authorType: 'client',
      });
      setContent('');
      toast.success(`피드백이 등록되었습니다. (남은 피드백: ${Math.max(0, tokensRemaining - 1)}개)`);
    } catch {
      toast.error('피드백 등록 중 오류가 발생했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white p-5 sm:p-7 shadow-[0_12px_45px_rgba(0,0,0,0.035)] border border-zinc-100 transition-all space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
        <h3 className="text-sm font-bold text-zinc-900 tracking-tight">
          [0{selectedConcept.displayOrder || 1}] 시안 피드백
        </h3>
        {itemComments.length > 0 && (
          <span className="text-xs text-zinc-400 font-mono">
            등록된 피드백 {itemComments.length}건
          </span>
        )}
      </div>

      {/* Existing Comments List (Only rendered when comments exist) */}
      {itemComments.length > 0 && (
        <div className="space-y-2.5 font-sans">
          {itemComments.map((comment, idx) => (
            <div
              key={comment.id}
              className="p-4 sm:p-5 bg-zinc-50/70 shadow-[0_2px_10px_rgba(0,0,0,0.02)] space-y-2 transition-all hover:bg-zinc-50"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-zinc-400">
                    #{String(idx + 1).padStart(2, '0')}
                  </span>
                  {comment.status === 'resolved' && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-700 shadow-sm inline-flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" />
                      디자이너 확인 완료
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 text-[11px] font-mono text-zinc-400">
                  <Clock className="w-3 h-3 text-zinc-400" />
                  <span>{formatExactDateTime(comment.createdAt)}</span>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-zinc-800 leading-relaxed whitespace-pre-wrap pl-6 sm:pl-7 border-l-2 border-zinc-200">
                {comment.content}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Input Form or Limit Reached Notice */}
      {!canWriteFeedback ? (
        /* 피드백 작성불가안내 */
        <div className="p-4 bg-zinc-50 border border-zinc-200 space-y-1.5">
          <div className="flex items-center gap-2 font-bold text-xs text-zinc-900">
            <AlertCircle className="w-4 h-4 text-zinc-700" />
            <span>피드백 작성 불가 안내</span>
          </div>
          <p className="text-xs text-zinc-600 leading-relaxed">
            작성 가능한 피드백 횟수(최대 {tokensTotal}개)를 모두 사용하셨습니다.
            추가 피드백 작성이 필요하신 경우 담당 디자이너에게 문의해주세요.
          </p>
        </div>
      ) : (
        /* 피드백 작성 폼 */
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`선택하신 [0${selectedConcept.displayOrder || 1}] 시안에 대한 피드백 내용을 자유롭게 작성해주세요.`}
            rows={3}
            className="w-full px-4 py-3 text-xs sm:text-sm bg-zinc-50/80 focus:bg-white focus:outline-none transition-colors resize-none leading-relaxed border border-zinc-200"
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-zinc-500 font-medium">
              남은 피드백: {tokensRemaining}개
            </span>

            <button
              type="submit"
              disabled={isSubmitting || !content.trim()}
              className="px-6 py-2.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-medium text-xs tracking-wide shadow-sm transition-all flex items-center justify-center gap-2 shrink-0"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>피드백 등록</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
