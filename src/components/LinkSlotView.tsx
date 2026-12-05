import type { ReactNode } from 'react';
import type { LinkSlot } from '../config/site';

// href が未設定のあいだは「場所だけ確保」した見た目で表示する
export function LinkSlotView({
  slot,
  className = '',
  children,
  onClick,
}: {
  slot: LinkSlot;
  className?: string;
  children?: ReactNode;
  onClick?: () => void;
}) {
  const content = children ?? slot.label;
  if (!slot.href) {
    return (
      <span className={`${className} is-placeholder`} aria-disabled="true" title="リンク準備中">
        {content}
      </span>
    );
  }
  return (
    <a
      className={className}
      href={slot.href}
      onClick={onClick}
      {...(slot.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {content}
    </a>
  );
}
