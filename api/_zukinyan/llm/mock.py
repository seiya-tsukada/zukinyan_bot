"""APIキー無しで画面の動きを確かめるためのモック。会話の流れ（問い → ヒント → 答え）を台本で返す。"""
from __future__ import annotations

import asyncio
from typing import AsyncIterator

from .base import ChatMessage

HINT_REQUEST = "ヒントをください"


class MockProvider:
    name = "mock"
    model = "mock-zukinyan"

    def __init__(self, delay: float = 0.02, first_delay: float = 1.2) -> None:
        self.delay = delay
        self.first_delay = first_delay

    def _script(self, messages: list[ChatMessage]) -> str:
        users = [m["content"] for m in messages if m["role"] == "user"]
        last = users[-1] if users else ""
        turns = len([u for u in users if u.strip() != HINT_REQUEST])

        if last.strip() == HINT_REQUEST:
            return (
                "近いものを選んでみてほしいにゃ。\n"
                "<<OPT>> 誰に何を任せるか、自分の中で決めきれていない\n"
                "<<OPT>> 任せたあと、どこまで口を出すべきか迷っている\n"
                "<<OPT>> メンバーの力量が分からず、任せるのが不安"
            )
        if turns <= 1:
            return f"「{last[:40]}」ということだにゃ。\n\nそのことで、いまいちばん困っているのは何ですか。"
        if turns == 2:
            return "なるほどにゃ。\n\nそれが起きているのは、なぜだと見ていますか。"
        return (
            "<<ANSWER>>\n"
            "話してくれてありがとうにゃ。ここまでをまとめると、**「決めたことを、誰がいつまでにやるか」が言葉になっていない**状態に見えます。\n\n"
            "まずは次の会議の最後の5分で、**決まったこと・担当・期限**の3つを一緒に読み上げてみてください。"
            "それだけで「自分ごと」にする人が増えるはずにゃ。\n\n"
            "※これはモック応答です。OPENROUTER_API_KEY を設定すると本物のAIが答えます。"
        )

    async def stream_chat(self, messages: list[ChatMessage]) -> AsyncIterator[str]:
        await asyncio.sleep(self.first_delay)  # 「考えています」を見せるため
        text = self._script(messages)
        step = 3
        for i in range(0, len(text), step):
            yield text[i : i + step]
            await asyncio.sleep(self.delay)
