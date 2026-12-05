import { site } from '../config/site';
import { track } from '../lib/analytics';
import { LinkSlotView } from './LinkSlotView';
import { Arrow } from './Marks';

const phrases = (list: readonly string[]) => list.map((p, i) => <span key={i}>{p}</span>);

// 添付1の位置。中身は後で差し込むフリースペース（構成: 画像 / 見出し / 本文 / 区切り / 補足 / メインボタン / サブリンク）
export function FreeSpace({ place }: { place: 'aside' | 'inline' }) {
  const fs = site.freeSpace;
  return (
    <section className={`free-space free-space--${place}`} aria-label="ご案内">
      {fs.image ? (
        <img className="free-space-image" src={fs.image.src} alt={fs.image.alt} loading="lazy" />
      ) : (
        <div className="free-space-image is-placeholder" role="img" aria-label="画像エリア（後で差し替え）">
          <span>IMAGE</span>
          <small>画像エリア（後で差し替え）</small>
        </div>
      )}
      <h3 className="free-space-title">{phrases(fs.title)}</h3>
      <div className="free-space-text">
        {fs.lines.map((line, i) => (
          <p key={i}>{phrases(line)}</p>
        ))}
      </div>
      <hr className="free-space-rule" />
      <p className="free-space-caption">{phrases(fs.caption)}</p>
      <LinkSlotView
        slot={fs.primary}
        className="free-space-primary"
        onClick={() => track('freespace_click', { place, target: 'primary' })}
      >
        <Arrow className="tick" />
        <span>{fs.primary.label}</span>
      </LinkSlotView>
      <LinkSlotView
        slot={fs.secondary}
        className="free-space-secondary"
        onClick={() => track('freespace_click', { place, target: 'secondary' })}
      >
        <Arrow className="tick" />
        <span>{fs.secondary.label}</span>
      </LinkSlotView>
    </section>
  );
}
