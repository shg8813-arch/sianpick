import React from 'react';

/** 설문을 안내하는 이름표 캐릭터. 말 대신 표정으로만 거든다 */
export function NameTagBuddy({ mood = 'hello', className = '' }: { mood?: 'hello' | 'ask' | 'happy'; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className}>
      <path d="M60 30C60 15 73 9 82 15" fill="none" stroke="#2F6BFF" strokeWidth="5" strokeLinecap="round" />
      <g transform="rotate(-6 60 68)">
        <path d="M46 24h28c5 0 9 2 12 6l11 13c3 4 5 8 5 13v36c0 10-8 18-18 18H36c-10 0-18-8-18-18V56c0-5 2-9 5-13l11-13c3-4 7-6 12-6Z" fill="#FFCB3D" />
        <circle cx="60" cy="39" r="6" fill="#fff" />
        {mood === 'happy' ? (
          <path d="M37 69c2-6 10-6 12 0M71 69c2-6 10-6 12 0" fill="none" stroke="#27272A" strokeWidth="4.5" strokeLinecap="round" />
        ) : (
          <g className="buddy-eyes" fill="#27272A">
            <ellipse cx={mood === 'ask' ? 46 : 43} cy="67" rx="4.5" ry="6" />
            <ellipse cx={mood === 'ask' ? 80 : 77} cy="67" rx="4.5" ry="6" />
          </g>
        )}
        <circle cx="33" cy="80" r="5.5" fill="#FF9F5A" opacity=".7" />
        <circle cx="87" cy="80" r="5.5" fill="#FF9F5A" opacity=".7" />
        {mood === 'ask' ? (
          <path d="M56 80c3 5 11 5 14 0" fill="none" stroke="#27272A" strokeWidth="4.5" strokeLinecap="round" />
        ) : (
          <path d="M50 79c2 10 18 10 20 0Z" fill="#27272A" stroke="#27272A" strokeWidth="4" strokeLinejoin="round" />
        )}
      </g>
    </svg>
  );
}
