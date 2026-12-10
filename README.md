# アシタモハレ 人事AI

OpenRouter 経由の汎用LLM（既定: Claude Opus）と、連続して会話できるAIチャット。
参考: [マネ型AI by EVeM](https://evem.co.jp/emo/chat/) の構成を踏襲し、トンマナは [アシタモハレ](https://www.ashitamo80.com/) に合わせています。

| | |
|---|---|
| フロントエンド | TypeScript + React + Vite |
| バックエンド | Python（FastAPI）— Vercel Python Functions |
| LLM | OpenRouter（APIキーが無ければモックで動く） |
| デプロイ | Vercel |

## ローカルで動かす

必要なもの: Node.js 18+ / Python 3.10+

```bash
npm install
npm run setup          # .venv を作って Python の依存を入れる（初回のみ）
cp .env.example .env.local   # OpenRouter を使うときだけ。キーを入れる
npm run dev            # http://localhost:5173
```

- `npm run dev` は Vite（:5173）と FastAPI（:8000）を同時に起動し、`/api/*` を FastAPI へ転送します。
- `OPENROUTER_API_KEY` が空ならモック応答（問い → ヒント → 答え の台本）で全画面を確認できます。
- 状態確認: http://localhost:5173/api/health ／ API ドキュメント: http://localhost:5173/api/docs

### デバッグ出力（ローカル限定）

`npm run dev` で起動したときだけ、`[api]` のターミナルに `[debug ... req=xxxx]` 付きで次を出します（Vercel 上では常に無効）。

- 起動時の設定（プロバイダ・モデル・temperature・max_tokens・プロンプト。APIキーは伏せ字）
- 受けたリクエスト（件数・最後の発言）と、履歴の切り詰め結果
- OpenRouter へ送る URL・ヘッダー（伏せ字）・payload（システムプロンプトと会話履歴をそのまま）
- OpenRouter からの HTTP ステータス・主要ヘッダー・エラー本文
- 返ってきた本文全体、生成ID・実際のモデル/プロバイダ・finish_reason・usage・最初の1文字までの時間・合計時間
- 画面に出す選択肢 / `<<ANSWER>>` の判定、エラー時のスタックトレース

`.env.local` の `DEBUG_LOG` で切り替え: `1`（既定）/ `raw`（SSE の生データも出す）/ `0`（出さない）。

## Vercel にデプロイ

1. GitHub に push し、Vercel で Import（Framework は自動で Vite）
2. Project Settings > Environment Variables に設定
   - `OPENROUTER_API_KEY`（必須）
   - `OPENROUTER_MODEL`（任意。既定 `anthropic/claude-opus-5.5`）
   - そのほか `.env.example` のキーは任意
3. Deploy。`vercel.json` で `/api/*` を `api/index.py` に送ります（Opus の長い返事に備えて関数の上限時間は300秒）

## 差し替えポイント

| 何を | どこで |
|---|---|
| ヘッダー右のリンク | `src/config/site.ts` の `headerLinks`（いまは空で非表示。足すと表示され、`href: null` の間は点線で場所だけ表示） |
| PCの右カラム（合理 × 非合理の見本） | 見出し・ラベル・ボタン文言（`ctaLabel`）は `src/config/site.ts` の `preview`、見本の中身は `shared/playbooks.json`（下の「悩みごとの見立てを追加する」）。相談前は見本を押すと、そのカードの悩みで相談が始まる |
| 会話の頭の結論サマリ | 悩みのカード（または右カラムの見本）から始めた相談で、最初の返事の前に出す4行。見出し（`summaryLabel`）と各行のラベルは `src/config/site.ts` の `preview`、中身は `shared/playbooks.json` の `preview` |
| フリースペース | `src/config/site.ts` の `freeSpace`（画像・見出し・本文・補足・ボタン2つ）。`showInlineFreeSpace: true` にすると、右カラムが出ない幅（1080px未満）で答えのあとに会話内に表示（いまは `false` で非表示） |
| 最初の悩みのカード | `shared/playbooks.json` の各見立ての `cards` |
| AIへの指示 | `api/_zukinyan/prompts/generic.md`（汎用・既定）／`coach.md`（問いかけ型の相談）。`PROMPT_PROFILE` で切り替え。`{{PLAYBOOKS}}` の位置に `shared/playbooks.json` の見立てが入る |
| 使うモデル | 環境変数 `OPENROUTER_MODEL`（例: `anthropic/claude-opus-5.5`, `anthropic/claude-sonnet-5.5`） |
| 色・フォント | `src/styles.css` 冒頭の CSS 変数（ashitamo80.com と同じ値、ダークモード対応） |

## 悩みごとの見立てを追加する

悩みのカード・PCの右カラムの見本・会話の頭の結論サマリ・AIへの指示（悩みごとの見立て）は、すべて **`shared/playbooks.json` の1か所** から作っています。1件足すと、4つに同時に反映されます。

```
shared/playbooks.json
 ├─ フロント（src/data/concerns.ts）: 最初の画面のカード ＋ 右カラムの見本 ＋ 会話の頭の結論サマリ
 └─ API（api/_zukinyan/playbooks.py）: generic.md の {{PLAYBOOKS}} を <playbooks> に置き換えて AI に渡す
```

### 1. `playbooks` に1件足す

```jsonc
{
  "id": "evaluation-interview",          // 英小文字とハイフン。重複不可。計測（preview_view）にも使う
  "topic": "評価面談で何を伝えればいいか分からない",  // AI 向けの見出し。右カラムでは「／」より前を「たとえば『…』なら」に使う
  "cards": [                             // 最初の画面に出すカードの文言（0個以上。言い方違いを複数置ける）
    "評価面談で、何を伝えればいいか分からない"
  ],
  "preview": {                           // 画面用の短い見本（4つとも必須）。**…** で囲んだ語句はマーカーで強調
    "diagnosis": "評価の根拠が整理されておらず、**期末の一発勝負**になっている。",            // 見立て（25〜40字）
    "rational": "**「成果」「進め方」「次の期待」の3つ**に分け、具体的な場面を1つずつ添えて話す。", // 合理の一手（40〜60字）
    "irrational": "相手が最初に知りたいのは点数より**「ちゃんと見てもらえていたか」**。…",     // 非合理の視点（40〜60字）
    "firstStep": "面談の前に、その人の**印象に残った場面を1つ**メモしておく。"              // 明日の一歩（25〜40字）
  },
  "prompt": {                            // AI に渡す詳しい見立て。上から順に「見立て: …」の形でプロンプトに入る
    "diagnosis": "…",                    // 見立て（必須）
    "askFirst": "…",                     // まず聞くこと（任意）
    "rational": "…",                     // 合理の一手（必須）
    "irrational": "…",                   // 非合理の視点（必須）
    "avoid": "…"                         // 避けること（任意）
  }
}
```

- `preview` は画面用、`prompt` は AI 用です。`prompt` の文章は画面には長すぎるので、`preview` に短く書き直したものを置きます。
- `preview` の4つの使われ方:

  | 項目 | 結論サマリ（会話の頭） | 右カラム（PC） |
  |---|---|---|
  | `diagnosis` 見立て | 1行目 | — |
  | `rational` 合理の一手 | 2行目 | 上のカード |
  | `irrational` 非合理の視点 | 3行目 | 下のカード |
  | `firstStep` 明日の一歩 | 4行目 | — |

- 結論サマリは、AI の回答（見立て → 合理の一手 → 非合理の視点 → 明日から試せる一歩）の目次になるように書きます。`prompt` の同じ項目を、結論だけ残して短くするのが目安です。
- `firstStep` は「明日、5分でできること」にします。「〜を見直す」「〜を意識する」ではなく、誰が見ても同じ行動になる書き方（「〜を1つ書き出す」「〜で1つだけ聞く」など）にします。
- `**…**` は各項目1〜2か所まで。いちばん伝えたい語句だけを強調します（全部を強調すると、どこも目立ちません）。
- `cards` を空にすると、カードには出さず AI の見立てにだけ入ります。
- 並び順は、プロンプトに入る順番です（カードは毎回ランダムに3つ選びます）。

### 2. カードだけ足したいとき

カードは必ずどれかの見立ての `cards` に入れます（見立てのないカードは置けません）。どのカードを選んでも、右カラムに「合理の一手」と「非合理の視点」がそろって出るようにするためです。

- 既にある見立てと同じ悩みの言い換えなら、その見立ての `cards` に足す
- 新しい悩みなら、`preview` と `prompt` まで書いた見立てを1件足す

### 3. 確認する

```bash
npm run test:api   # JSON の書き漏れ（必須項目・id の重複・カードの重複・知らない項目名・閉じていない ** ・playbooks 以外のキー）とプロンプトへの反映を確認
npm run build      # フロントの型チェック
```

API は起動時に JSON を読み、必須項目が欠けていると起動を止めます。JSON を直したら `npm run dev` を再起動してください。

### メモ

- `shared/` は `vercel.json` の `includeFiles` で API の関数にも含めています。

## 3rd party（モック実装・差し替え可能）

| 対象 | いまの実装 | 切り替え |
|---|---|---|
| LLM | `api/_zukinyan/llm/`（`openrouter.py` / `mock.py`） | `LLM_PROVIDER=auto/openrouter/mock`。別の LLM は `LLMProvider` を実装して `factory.py` に追加 |
| レート制限 | `api/_zukinyan/ratelimit.py`（メモリ） | `RATE_LIMIT_PROVIDER=memory/none`。本番で厳密に制限するなら Upstash Redis 等の実装を追加 |
| アクセス解析 | `src/lib/analytics.ts`（console 出力のみ） | `Tracker` を実装して `setTracker()`（GA4 / Vercel Analytics など） |

## AI の返答の書式

AI には次の書式で返すよう指示し、バックエンド（`api/_zukinyan/parser.py`）が画面用のイベントに変換して NDJSON でストリーミングします。

- ヒントの選択肢: 1行ずつ `<<OPT>> 選択肢`
- 最終的な答え（`coach` のみ）: 1行目に `<<ANSWER>>`
- それ以外の本文は Markdown として表示（見出し・箇条書き・表・コード・引用）

`showInlineFreeSpace` が `true` のとき、右カラムが出ない幅では、`<<ANSWER>>` の付いた返事、無ければ2回目の返事のあとに、会話の中へフリースペースを1回出します（`src/config/site.ts` の `inlineFreeSpaceAfterReplies`）。

```
POST /api/chat  {"messages":[{"role":"user","content":"..."}]}
→ {"t":"text","v":"..."} / {"t":"option","v":"..."} / {"t":"answer"} / {"t":"done","answer":false} / {"t":"error","v":"...","code":"..."}
```

## テスト

```bash
npm run test:api   # パーサー・見立てデータのテスト（pytest）
npm run build      # 型チェック + ビルド
```
