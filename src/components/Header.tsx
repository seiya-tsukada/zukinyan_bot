import { site } from '../config/site';
import { track } from '../lib/analytics';
import { LinkSlotView } from './LinkSlotView';
import { ZukiMark } from './Marks';

export function Header({ onHome }: { onHome: () => void }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onHome();
          }}
          aria-label={`${site.title} トップ`}
        >
          <ZukiMark size={30} className="brand-mark" />
          <span className="brand-title">{site.title}</span>
          {site.by && <span className="brand-by">{site.by}</span>}
        </a>
        {site.headerLinks.length > 0 && (
          <nav className="header-links" aria-label="サイト内リンク">
            {site.headerLinks.map((slot, i) => (
              <LinkSlotView
                key={i}
                slot={slot}
                className="header-link"
                onClick={() => track('header_link_click', { index: i })}
              />
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
