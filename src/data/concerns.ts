// 最初の画面に出す「悩みのカード」と、右側に出す見本。中身は shared/playbooks.json にまとめている
// （同じ JSON をバックエンドも読み、AI への指示の「悩みごとの見立て」に使う）。追加のしかたは README を参照。
// カードは必ずどれかの見立てに属するので、どのカードでも右側に「合理 × 非合理」の見本が出る。
import data from '../../shared/playbooks.json';

/** 画面用の短い見本。**…** で囲んだ語句は回答と同じマーカーで強調する */
export type Preview = { diagnosis: string; rational: string; irrational: string; firstStep: string };
export type Playbook = { id: string; topic: string; cards?: string[]; preview: Preview };

/** カード1枚と、右側に出す見立て */
export type Concern = { id: string; text: string; playbook: Playbook };

const playbooks = data.playbooks as Playbook[];

export const concerns: Concern[] = playbooks.flatMap((pb) =>
  (pb.cards ?? []).map((text, i) => ({ id: `${pb.id}#${i}`, text, playbook: pb })),
);
