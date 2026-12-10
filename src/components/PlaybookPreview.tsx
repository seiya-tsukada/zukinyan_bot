import { site } from '../config/site';
import type { Concern, Preview } from '../data/concerns';
import { Arrow } from './Marks';

// **…** で囲んだ語句を、回答の太字と同じマーカーで強調する
export function Marked({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="marked">{part}</strong> : part))}
    </>
  );
}

// PC の右カラムの「合理の一手」と「非合理の視点」の2枚。
// ボタンの中にも置けるよう、要素は span（表示はブロック）でつくる
export function PlaybookBlocks({ preview }: { preview: Preview }) {
  const p = site.preview;
  return (
    <>
      <span className="preview-block">
        <span className="preview-label">{p.rationalLabel}</span>
        <span className="preview-text">
          <Marked text={preview.rational} />
        </span>
      </span>
      <span className="preview-block preview-block--irrational">
        <span className="preview-label">{p.irrationalLabel}</span>
        <span className="preview-text">
          <Marked text={preview.irrational} />
        </span>
      </span>
    </>
  );
}

type Props = {
  concern: Concern | null;
  started: boolean;
  /** 相談を始める前だけ、見本そのものを押して相談できる（左の悩みのカードと同じ動き） */
  onPick: (concern: Concern) => void;
};

// PC の右カラム。真ん中の悩みのカードに合わせて「合理の一手」と「非合理の視点」の見本を出す
export function PlaybookPreview({ concern, started, onPick }: Props) {
  const p = site.preview;
  return (
    <section className="preview" aria-label="づきにゃんの考え方">
      <h3 className="preview-mission">{p.mission}</h3>
      <p className="preview-lead">
        {p.lead.map((s, i) => (
          <span key={i}>{s}</span>
        ))}
      </p>
      {concern && (
        <div className="preview-example" key={concern.id} aria-live="polite">
          <p className="preview-tag">{p.exampleLabel(shortTopic(concern.playbook.topic))}</p>
          {started ? (
            <div className="preview-card">
              <PlaybookBlocks preview={concern.playbook.preview} />
            </div>
          ) : (
            <button
              type="button"
              className="preview-card is-pickable"
              onClick={() => onPick(concern)}
              aria-label={`「${concern.text}」を相談する`}
            >
              <PlaybookBlocks preview={concern.playbook.preview} />
              <span className="preview-cta">
                <span>{p.ctaLabel}</span>
                <Arrow className="tick" />
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// 会話の中、悩みのカードから始めた相談の最初の返事の前に出す結論サマリ。
// 回答と同じ順番（見立て → 合理の一手 → 非合理の視点 → 一歩）で、回答と同じ枠・マーカーで出す
export function PlaybookSummary({ concern }: { concern: Concern }) {
  const p = site.preview;
  const pv = concern.playbook.preview;
  const rows: [string, string, string][] = [
    ['diagnosis', p.diagnosisLabel, pv.diagnosis],
    ['rational', p.rationalLabel, pv.rational],
    ['irrational', p.irrationalLabel, pv.irrational],
    ['first-step', p.firstStepLabel, pv.firstStep],
  ];
  return (
    <section className="summary" aria-label={p.summaryLabel}>
      <p className="preview-tag">{p.summaryLabel}</p>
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

// 「任せた仕事が戻ってくる／任せられない」→「任せた仕事が戻ってくる」のように、見出し用に短くする
function shortTopic(topic: string) {
  return topic.split('／')[0];
}
