import { site } from '../config/site';
import type { Concern } from '../data/concerns';

// PC の右カラム。真ん中の悩みのカードに合わせて「合理の一手」と「非合理の視点」の見本を出す
export function PlaybookPreview({ concern, started }: { concern: Concern | null; started: boolean }) {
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
          <div className="preview-block">
            <p className="preview-label">{p.rationalLabel}</p>
            <p className="preview-text">{concern.playbook.preview.rational}</p>
          </div>
          <div className="preview-block preview-block--irrational">
            <p className="preview-label">{p.irrationalLabel}</p>
            <p className="preview-text">{concern.playbook.preview.irrational}</p>
          </div>
          {!started && <p className="preview-hint">{p.hint}</p>}
        </div>
      )}
    </section>
  );
}

// 「任せた仕事が戻ってくる／任せられない」→「任せた仕事が戻ってくる」のように、見出し用に短くする
function shortTopic(topic: string) {
  return topic.split('／')[0];
}
