"""OpenRouter（OpenAI 互換 API）でストリーミング応答を受ける。"""
from __future__ import annotations

import json
import time
from typing import Any, AsyncIterator

import httpx

from .. import debug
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
        url = f"{s.openrouter_base_url}/chat/completions"
        if debug.ENABLED:
            debug.log(f"OpenRouter -> POST {url}", {
                "headers": {**headers, "Authorization": f"Bearer {debug.mask(s.openrouter_api_key)}"},
                "payload": payload,
            })
        started = time.monotonic()
        # デバッグ用の集計（ローカルのみ出力）
        stat: dict[str, Any] = {"chunks": 0, "first_token_ms": None, "id": None, "model": None,
                                "provider": None, "finish_reason": None, "usage": None}
        full_text: list[str] = []

        timeout = httpx.Timeout(connect=10.0, read=120.0, write=10.0, pool=10.0)
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream("POST", url, headers=headers, json=payload) as resp:
                debug.log(f"OpenRouter <- HTTP {resp.status_code} ({_ms(started)} ms)", {
                    k: v for k, v in resp.headers.items()
                    if k.lower() in ("content-type", "x-request-id", "x-generation-id", "cf-ray", "retry-after")
                    or k.lower().startswith("x-ratelimit")
                } or None)
                if resp.status_code != 200:
                    body = (await resp.aread()).decode("utf-8", "ignore")[:500]
                    debug.log("OpenRouter <- error body", body)
                    if resp.status_code == 401:
                        raise LLMError("APIキーが無効です。", code="NOT_CONFIGURED")
                    if resp.status_code == 429:
                        raise LLMError("混み合っています。少し時間をおいてお試しください。", code="RATE_LIMITED")
                    if resp.status_code == 402:
                        raise LLMError("AIの利用枠が不足しています。", code="NO_CREDIT")
                    raise LLMError(f"AIとの通信に失敗しました（{resp.status_code}）。", code=f"UPSTREAM_{resp.status_code}") from Exception(body)

                async for line in resp.aiter_lines():
                    debug.raw(line)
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
                        debug.log("OpenRouter <- error chunk", chunk)
                        msg = chunk["error"].get("message") if isinstance(chunk["error"], dict) else str(chunk["error"])
                        raise LLMError(f"AIがエラーを返しました: {msg}", code="UPSTREAM_ERROR")
                    if debug.ENABLED:
                        stat["chunks"] += 1
                        for key in ("id", "model", "provider", "usage"):
                            if chunk.get(key):
                                stat[key] = chunk[key]
                    for choice in chunk.get("choices", []):
                        if choice.get("finish_reason"):
                            stat["finish_reason"] = choice["finish_reason"]
                        delta = choice.get("delta") or {}
                        text = delta.get("content")
                        if text:
                            if debug.ENABLED:
                                if stat["first_token_ms"] is None:
                                    stat["first_token_ms"] = _ms(started)
                                    debug.log(f"OpenRouter <- first token ({stat['first_token_ms']} ms)")
                                full_text.append(text)
                            yield text

        if debug.ENABLED:
            text = "".join(full_text)
            debug.log("OpenRouter <- response text", text if text else "(empty)")
            debug.log("OpenRouter <- summary", {**stat, "total_ms": _ms(started), "chars": len(text)})
            if stat["finish_reason"] == "length":
                debug.log("⚠ finish_reason=length: LLM_MAX_TOKENS に達して途中で切れています")


def _ms(started: float) -> int:
    return int((time.monotonic() - started) * 1000)
