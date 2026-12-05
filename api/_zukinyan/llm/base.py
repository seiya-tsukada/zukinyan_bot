"""LLM プロバイダの共通インターフェース。差し替えるときはこの形を満たすクラスを作り factory に登録する。"""
from __future__ import annotations

from typing import AsyncIterator, Literal, Protocol, TypedDict


class ChatMessage(TypedDict):
    role: Literal["system", "user", "assistant"]
    content: str


class LLMError(Exception):
    """利用者に見せてよい文言を持つエラー。"""

    def __init__(self, message: str, code: str = "LLM_ERROR") -> None:
        super().__init__(message)
        self.code = code


class LLMProvider(Protocol):
    name: str
    model: str

    def stream_chat(self, messages: list[ChatMessage]) -> AsyncIterator[str]:
        """返事の文章を少しずつ返す（生テキスト。マーカーの解釈は呼び出し側で行う）。"""
        ...
