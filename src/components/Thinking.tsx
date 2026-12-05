import { site } from '../config/site';
import { ZukiMark } from './Marks';

// 送信後〜最初の文字が届くまで。シンボルが脈を打ち、文字の上を1文字ずつ光が流れる
export function Thinking() {
  const chars = Array.from(site.thinkingLabel);
  return (
    <p className="thinking" role="status" aria-live="polite">
      <ZukiMark size={22} className="thinking-mark" />
      <span className="thinking-text" aria-label={site.thinkingLabel}>
        {chars.map((c, i) => (
          <span key={i} aria-hidden="true" style={{ animationDelay: `${i * 0.12}s` }}>
            {c}
          </span>
        ))}
      </span>
    </p>
  );
}
