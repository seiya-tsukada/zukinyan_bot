// 画面の文言・リンク・フリースペースの中身はここにまとめる。差し込みが決まったらここだけ書き換える。

export type LinkSlot = {
  label: string;
  /** null のあいだは「場所だけ確保」した状態（クリック不可・点線で表示） */
  href: string | null;
  external?: boolean;
};

export type FreeSpaceContent = {
  /** null のあいだは画像のプレースホルダーを表示 */
  image: { src: string; alt: string } | null;
  title: string[]; // 句ごとに区切ると、意味のまとまりの途中で折り返さない
  lines: string[][];
  caption: string[];
  primary: LinkSlot;
  secondary: LinkSlot;
};

export const site = {
  title: 'アシタモハレ 人事AI',
  /** タイトルの後ろに小さく添える文字。空文字なら出さない */
  by: '',
  documentTitle: 'アシタモハレ 人事AI',

  /** ヘッダー右のリンク。空のあいだは出さない。足すと表示される */
  headerLinks: [] as LinkSlot[],

  introTitle: 'いま、何に悩んでいますか',
  reshuffleLabel: 'ほかの悩みを見る',

  /** PC の右カラム: 悩みのカードに合わせて「合理 × 非合理」の見本を出す（中身は shared/playbooks.json） */
  preview: {
    mission: '非合理に、居場所を。',
    /** 句ごとに区切ると、収まらないときだけその位置で折り返す */
    lead: ['正しい答えと、人の気持ち。', '両方から考えます。'],
    exampleLabel: (topic: string) => `たとえば「${topic}」なら`,
    diagnosisLabel: '見立て',
    rationalLabel: '合理の一手',
    irrationalLabel: '非合理の視点',
    firstStepLabel: '明日の一歩',
    /** 相談を始める前、見本を押すと相談できることを示す一言 */
    ctaLabel: '人事AIに相談する',
    /** 悩みのカードから始めた相談で、最初の返事の前に出す結論サマリの見出し */
    summaryLabel: 'まずは結論から',
  },
  placeholderFirst: '自分で悩みを書く',
  placeholderReply: '自分で返信を書く',
  hintLabel: 'ヒントをもらう',
  hintMessage: 'ヒントをください', // バックエンドの system prompt / mock と揃える
  thinkingLabel: '考えています',
  /** 1要素 = 1行。行頭をそろえて改行して表示する */
  note: ['AIが回答します。入力内容は保存しませんので、安心安全にご利用いただけます。', '※個人名・社名は書かないでください。'],
  // 音声入力中に note の代わりに出す。認識はブラウザの音声認識サービス（Chrome は Google、Safari は Apple）で行われる
  voiceNote: '聞き取り中です。もう一度マイクを押すと止まります。音声はブラウザの音声認識サービスで文字にします。',
  maxText: 4000,
  /** 右カラムが出ない幅（1080px未満）で、会話の中にフリースペースを出すか。中身が決まるまでは出さない */
  showInlineFreeSpace: false,
  /** 出す場合、何回目の返事のあとに会話内へフリースペースを出すか（「答え」の印があればそちらを優先） */
  inlineFreeSpaceAfterReplies: 2,

  /** フリースペース（添付1の位置）。PC では会話の右に常時、スマホでは答えのあとに会話内に出す */
  freeSpace: {
    image: null,
    title: ['ここに見出しが', '入ります'],
    lines: [
      ['フリースペースです。', '紹介文や案内文を', 'ここに入れてください。'],
      ['句ごとに区切って書くと、', '読みやすい位置で', '折り返されます。'],
    ],
    caption: ['ボタン上の補足テキストが', '入ります'],
    primary: { label: 'メインボタン（準備中）', href: null },
    secondary: { label: 'サブリンク（準備中）', href: null },
  } as FreeSpaceContent,
};
