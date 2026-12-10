import { useEffect, useState } from 'react';
import { site } from '../config/site';
import { concerns, type Concern } from '../data/concerns';
import { track } from '../lib/analytics';
import { Arrow, ReloadIcon, ZukiMark } from './Marks';

function pickThree(current: Concern[] = []): Concern[] {
  const others = concerns.filter((c) => !current.some((x) => x.id === c.id));
  const pool = others.length >= 3 ? [...others] : [...concerns];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

type Props = {
  onPick: (concern: Concern) => void;
  /** 右側の見本に出すカード（マウスを乗せた / フォーカスしたもの。入れ替え直後は先頭） */
  active: Concern | null;
  onActive: (concern: Concern) => void;
};

export function Intro({ onPick, active, onActive }: Props) {
  const [picked, setPicked] = useState<Concern[]>(() => pickThree());
  const [swap, setSwap] = useState(0);

  useEffect(() => {
    onActive(picked[0]);
  }, [picked, onActive]);

  return (
    <div className="intro">
      <div className="intro-welcome">
        <ZukiMark size={40} className="intro-mark" />
        <h1 className="intro-title">{site.introTitle}</h1>
      </div>
      <ul className="intro-options" aria-label="悩みの例" key={swap}>
        {picked.map((c, i) => (
          <li key={c.id} style={{ animationDelay: `${i * 60}ms` }}>
            <button
              type="button"
              className={`intro-option${active?.id === c.id ? ' is-active' : ''}`}
              onClick={() => onPick(c)}
              onMouseEnter={() => onActive(c)}
              onFocus={() => onActive(c)}
            >
              <span>{c.text}</span>
              <Arrow className="tick" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="intro-reshuffle"
        onClick={() => {
          setPicked((cur) => pickThree(cur));
          setSwap((n) => n + 1);
          track('concern_reshuffle');
        }}
      >
        <ReloadIcon />
        <span>{site.reshuffleLabel}</span>
      </button>
    </div>
  );
}
