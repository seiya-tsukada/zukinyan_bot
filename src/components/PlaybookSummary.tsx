import { site } from '../config/site';
import type { Concern } from '../data/concerns';

// **…** で囲んだ語句を、回答の太字と同じマーカーで強調する
function Marked({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="marked">{part}</strong> : part))}
    </>
  );
}

// 悩みのカードから始めた相談で、最初の返事の前に出す結論サマリ。
// 回答と同じ順番（見立て → 合理の一手 → 非合理の視点 → 一歩）で、回答と同じ枠・マーカーで出す
export function PlaybookSummary({ concern }: { concern: Concern }) {
  const s = site.summary;
  const pv = concern.playbook.summary;
  const rows: [string, string, string][] = [
    ['diagnosis', s.diagnosisLabel, pv.diagnosis],
    ['rational', s.rationalLabel, pv.rational],
    ['irrational', s.irrationalLabel, pv.irrational],
    ['first-step', s.firstStepLabel, pv.firstStep],
  ];
  return (
    <section className="summary" aria-label={s.label}>
      <p className="summary-tag">{s.label}</p>
      <dl className="summary-box">
        {rows.map(([key, label, text]) => (
          <div key={key} className={`summary-row summary-row--${key}`}>
            <dt>{label}</dt>
            <dd>
              <Marked text={text} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
