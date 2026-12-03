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
      toast.error('고치고 싶은 점을 적어 주세요.');
      return;
    }

    if (!canWriteFeedback) {
      toast.error('수정 요청 횟수를 모두 사용했습니다. 추가 수정은 디자이너와 상의해 주세요.');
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
      toast.success(`수정 요청을 보냈습니다. (남은 횟수: ${Math.max(0, tokensRemaining - 1)}회)`);
    } catch {
      toast.error('수정 요청을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white p-5 sm:p-7 shadow-[0_12px_45px_rgba(0,0,0,0.035)] border border-zinc-100 transition-all space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
        <h3 className="text-sm font-bold text-zinc-900 tracking-tight">
          수정 요청
        </h3>
        {itemComments.length > 0 && (
          <span className="text-xs text-zinc-400 font-mono">
            보낸 요청 {itemComments.length}건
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
            <span>수정 요청 횟수를 모두 사용했습니다</span>
          </div>
          <p className="text-xs text-zinc-600 leading-relaxed">
            추가 수정은 디자이너와 상의해 주세요. (총 {tokensTotal}회 사용)
          </p>
        </div>
      ) : (
        /* 피드백 작성 폼 */
        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="고치고 싶은 점을 편하게 적어 주세요. 예) 글씨를 조금 더 굵게, 색을 더 밝게"
            rows={3}
            className="w-full px-4 py-3 text-sm bg-zinc-50/80 focus:bg-white focus:outline-none transition-colors resize-none leading-relaxed border border-zinc-200"
          />

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-zinc-500 font-medium">
              남은 수정 요청: {tokensRemaining}회 / 총 {tokensTotal}회
            </span>

            <button
              type="submit"
              disabled={isSubmitting || !content.trim()}
              className="px-6 py-3 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white font-semibold text-sm tracking-wide shadow-sm transition-all flex items-center justify-center gap-2 shrink-0"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              <span>수정 요청 보내기</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
