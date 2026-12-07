# づきにゃんAI by Ashitamohare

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
| ヘッダー右のリンク（添付2の位置） | `src/config/site.ts` の `headerLinks`（`href: null` の間は点線で場所だけ表示） |
| フリースペース（添付1の位置） | `src/config/site.ts` の `freeSpace`（画像・見出し・本文・補足・ボタン2つ）。PCでは右カラムに常時、スマホでは答えのあとに会話内に表示 |
| 最初の悩みの例 | `src/data/concerns.ts` |
| AIへの指示 | `api/_zukinyan/prompts/generic.md`（汎用・既定）／`coach.md`（問いかけ型の相談）。`PROMPT_PROFILE` で切り替え |
| 使うモデル | 環境変数 `OPENROUTER_MODEL`（例: `anthropic/claude-opus-5.5`, `anthropic/claude-sonnet-5.5`） |
| 色・フォント | `src/styles.css` 冒頭の CSS 変数（ashitamo80.com と同じ値、ダークモード対応） |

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

スマホでは、`<<ANSWER>>` の付いた返事、無ければ2回目の返事のあとに、会話の中へフリースペースを1回出します（`src/config/site.ts` の `inlineFreeSpaceAfterReplies`）。

```
POST /api/chat  {"messages":[{"role":"user","content":"..."}]}
→ {"t":"text","v":"..."} / {"t":"option","v":"..."} / {"t":"answer"} / {"t":"done","answer":false} / {"t":"error","v":"...","code":"..."}
```

## テスト

```bash
npm run test:api   # パーサーのテスト（pytest）
npm run build      # 型チェック + ビルド
```
