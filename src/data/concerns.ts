// 最初の画面に出す「悩みのカード」と、会話の頭に出す結論サマリ。中身は shared/playbooks.json にまとめている
// （同じ JSON をバックエンドも読み、AI への指示の「悩みごとの見立て」に使う）。追加のしかたは README を参照。
// カードは必ずどれかの見立てに属するので、どのカードから始めても結論サマリが出る。
import data from '../../shared/playbooks.json';

/** 結論サマリの4行。**…** で囲んだ語句は回答と同じマーカーで強調する */
export type Summary = { diagnosis: string; rational: string; irrational: string; firstStep: string };
export type Playbook = { id: string; topic: string; cards?: string[]; summary: Summary };

/** カード1枚と、その見立て */
export type Concern = { id: string; text: string; playbook: Playbook };

const playbooks = data.playbooks as Playbook[];

export const concerns: Concern[] = playbooks.flatMap((pb) =>
  (pb.cards ?? []).map((text, i) => ({ id: `${pb.id}#${i}`, text, playbook: pb })),
);
