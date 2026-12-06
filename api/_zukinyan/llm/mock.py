"""APIキー無しで画面の動きを確かめるためのモック。

- generic: 汎用チャット。Markdown（見出し・箇条書き・表・コード）の表示確認用の返事を返す
- coach:   問いかけ型の相談。問い → ヒント → 答え の台本を返す
"""
from __future__ import annotations

import asyncio
from typing import AsyncIterator

from .base import ChatMessage

HINT_REQUEST = "ヒントをください"
MOCK_NOTE = "\n\n> ※これはモック応答です。`OPENROUTER_API_KEY` を設定すると本物のAIが答えます。"


class MockProvider:
    name = "mock"
    model = "mock-zukinyan"

    def __init__(self, profile: str = "generic", delay: float = 0.015, first_delay: float = 1.0) -> None:
        self.profile = profile
        self.delay = delay
        self.first_delay = first_delay

    # ---- 共通 ----
    def _hint(self) -> str:
        return (
            "近いものを選んでみてほしいにゃ。\n"
            "<<OPT>> もう少し具体的な例を教えてほしい\n"
            "<<OPT>> 自分の状況に当てはめるとどうなるか知りたい\n"
            "<<OPT>> 最初の一歩として何をすればいいか知りたい"
        )

    # ---- generic ----
    def _generic(self, users: list[str]) -> str:
        last = users[-1]
        n = len([u for u in users if u.strip() != HINT_REQUEST])
        topic = last.strip().replace("\n", " ")[:40]
        if n == 1:
            return (
                f"「{topic}」についてだにゃ。整理してみます。\n\n"
                "## まず押さえたいこと\n\n"
                "1. **何が起きているか**を事実ベースで書き出す\n"
                "2. **誰が困っているか**を分けて考える\n"
                "3. **いつまでに**どうなっていたいかを決める\n\n"
                "## よくある原因\n\n"
                "| 観点 | よくある状態 | 最初の一手 |\n"
                "|---|---|---|\n"
                "| 役割 | 担当があいまい | 担当と期限を言葉にする |\n"
                "| 情報 | 共有が口頭だけ | 決まったことを1か所に書く |\n"
                "| 基準 | 良し悪しの物差しがない | 期待を3つに絞って伝える |\n\n"
                "どのあたりがいちばん近そうですか？" + MOCK_NOTE
            )
        return (
            f"続きだにゃ。「{topic}」を踏まえると、次のように進めるのがおすすめです。\n\n"
            "- 今週中に、関係者と**15分だけ**話す場を作る\n"
            "- その場で決まったことを、下のような形で残す\n\n"
            "```\n決まったこと:\n担当:\n期限:\n```\n\n"
            "ほかにも気になることがあれば、続けて聞いてくださいにゃ。" + MOCK_NOTE
        )

    # ---- coach ----
    def _coach(self, users: list[str]) -> str:
        last = users[-1]
        turns = len([u for u in users if u.strip() != HINT_REQUEST])
        if turns <= 1:
            return f"「{last[:40]}」ということだにゃ。\n\nそのことで、いまいちばん困っているのは何ですか。"
        if turns == 2:
            return "なるほどにゃ。\n\nそれが起きているのは、なぜだと見ていますか。"
        return (
            "<<ANSWER>>\n"
            "話してくれてありがとうにゃ。ここまでをまとめると、**「決めたことを、誰がいつまでにやるか」が言葉になっていない**状態に見えます。\n\n"
            "まずは次の会議の最後の5分で、**決まったこと・担当・期限**の3つを一緒に読み上げてみてください。" + MOCK_NOTE
        )

    def _script(self, messages: list[ChatMessage]) -> str:
        users = [m["content"] for m in messages if m["role"] == "user"] or [""]
        if users[-1].strip() == HINT_REQUEST:
            return self._hint()
        return self._coach(users) if self.profile == "coach" else self._generic(users)

    async def stream_chat(self, messages: list[ChatMessage]) -> AsyncIterator[str]:
        await asyncio.sleep(self.first_delay)  # 「考えています」を見せるため
        text = self._script(messages)
        step = 4
        for i in range(0, len(text), step):
            yield text[i : i + step]
            await asyncio.sleep(self.delay)
