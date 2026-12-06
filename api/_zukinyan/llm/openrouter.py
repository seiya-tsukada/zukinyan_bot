"""OpenRouter（OpenAI 互換 API）でストリーミング応答を受ける。"""
from __future__ import annotations

import json
from typing import AsyncIterator

import httpx

from ..config import Settings
from .base import ChatMessage, LLMError


class OpenRouterProvider:
    name = "openrouter"

    def __init__(self, settings: Settings) -> None:
        if not settings.openrouter_api_key:
            raise LLMError("OPENROUTER_API_KEY が設定されていません。", code="NOT_CONFIGURED")
        self.settings = settings
        self.model = settings.openrouter_model

    async def stream_chat(self, messages: list[ChatMessage]) -> AsyncIterator[str]:
        s = self.settings
        headers = {
            "Authorization": f"Bearer {s.openrouter_api_key}",
            "Content-Type": "application/json",
            # OpenRouter のランキング表示用（任意）
            "HTTP-Referer": s.app_url,
            "X-Title": s.app_title,
        }
        payload = {
            "model": self.model,
            "messages": messages,
            "stream": True,
            "temperature": s.temperature,
            "max_tokens": s.max_tokens,
        }
        timeout = httpx.Timeout(connect=10.0, read=120.0, write=10.0, pool=10.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream(
                "POST", f"{s.openrouter_base_url}/chat/completions", headers=headers, json=payload
            ) as resp:
                if resp.status_code != 200:
                    body = (await resp.aread()).decode("utf-8", "ignore")[:500]
                    if resp.status_code == 401:
                        raise LLMError("APIキーが無効です。", code="NOT_CONFIGURED")
                    if resp.status_code == 429:
                        raise LLMError("混み合っています。少し時間をおいてお試しください。", code="RATE_LIMITED")
                    if resp.status_code == 402:
                        raise LLMError("AIの利用枠が不足しています。", code="NO_CREDIT")
                    raise LLMError(f"AIとの通信に失敗しました（{resp.status_code}）。", code=f"UPSTREAM_{resp.status_code}") from Exception(body)

                async for line in resp.aiter_lines():
                    # SSE: "data: {...}"。": OPENROUTER PROCESSING" のようなコメント行は無視する
                    if not line or line.startswith(":") or not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        chunk = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    if "error" in chunk:
                        msg = chunk["error"].get("message") if isinstance(chunk["error"], dict) else str(chunk["error"])
                        raise LLMError(f"AIがエラーを返しました: {msg}", code="UPSTREAM_ERROR")
                    for choice in chunk.get("choices", []):
                        delta = choice.get("delta") or {}
                        text = delta.get("content")
                        if text:
                            yield text
