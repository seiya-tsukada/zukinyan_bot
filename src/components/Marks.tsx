// づきにゃんのシンボル: ネコの顔。目はアシタモハレのマーク（そろわない1本）にならって、片方だけ少しずらしている
export function ZukiMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={`zuki-mark ${className}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M12 44 L12 8 L36 26 Q50 22 64 26 L88 8 L88 44 Q92 90 50 92 Q8 90 12 44 Z"
        fill="currentColor"
      />
      <rect x="31" y="50" width="9" height="20" rx="2" className="zuki-mark-eye" />
      <rect x="60" y="44" width="9" height="20" rx="2" className="zuki-mark-eye zuki-mark-eye--tick" />
    </svg>
  );
}

// 選択肢やボタンに添える小さな三角（参考サイトの ▷ に相当）
export function Arrow({ className = '' }: { className?: string }) {
  return (
    <svg className={`arrow-mark ${className}`} width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.5 1.8 L10 6 L2.5 10.2 Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function SendIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 19V5m-6 6 6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MicIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function StopIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
    </svg>
  );
}

export function ReloadIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20 4v5h-5m4.5 0a8 8 0 1 0 .2 5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
