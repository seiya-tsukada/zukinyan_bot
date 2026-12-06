"""づきにゃんAI のバックエンド（FastAPI）。

- Vercel: vercel.json の rewrites で /api/* をこの関数に送る
- ローカル: `npm run dev` が uvicorn で起動する（http://127.0.0.1:8000）
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import AsyncIterator, Literal

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

# ローカル実行時のみ .env.local / .env を読む（Vercel では環境変数が直接入る）
try:  # pragma: no cover
    from dotenv import load_dotenv

    root = HERE.parent
    load_dotenv(root / ".env.local")
    load_dotenv(root / ".env")
except ImportError:
    pass

import httpx  # noqa: E402
from fastapi import FastAPI, Request  # noqa: E402
from fastapi.responses import JSONResponse, StreamingResponse  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

from _zukinyan.config import load_settings  # noqa: E402
from _zukinyan.llm import ChatMessage, LLMError, create_llm  # noqa: E402
from _zukinyan.parser import MarkerStreamParser  # noqa: E402
from _zukinyan.ratelimit import create_rate_limiter  # noqa: E402

settings = load_settings()
rate_limiter = create_rate_limiter(settings)
PROMPTS_DIR = HERE / "_zukinyan" / "prompts"


def _load_prompt(profile: str) -> str:
    path = PROMPTS_DIR / f"{profile}.md"
    if not path.is_file():
        path = PROMPTS_DIR / "generic.md"
    return path.read_text(encoding="utf-8")


SYSTEM_PROMPT = _load_prompt(settings.prompt_profile)

app = FastAPI(title="zukinyan AI", docs_url="/api/docs", openapi_url="/api/openapi.json")


class InMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    messages: list[InMessage] = Field(min_length=1, max_length=200)


def _client_key(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def _trim(messages: list[InMessage]) -> list[InMessage]:
    """長い会話は「最初の1往復＋直近N件」だけ送る（費用と応答速度のため）。"""
    n = settings.max_history
    if len(messages) <= n + 2:
        return messages
    return messages[:2] + messages[-n:]


def _error(status: int, message: str, code: str) -> JSONResponse:
    return JSONResponse({"error": message, "code": code}, status_code=status)


@app.get("/api/health")
def health() -> dict:
    return {
        "ok": True,
        "llm": settings.resolved_llm_provider,
        "model": settings.openrouter_model if settings.resolved_llm_provider == "openrouter" else "mock",
        "prompt": settings.prompt_profile,
        "python": sys.version.split()[0],
        "vercel": bool(os.environ.get("VERCEL")),
    }


@app.post("/api/chat")
async def chat(body: ChatRequest, request: Request):
    if not rate_limiter.hit(_client_key(request)):
        return _error(429, "短い時間に送信が続いています。少し待ってからお試しください。", "RATE_LIMITED")

    last = body.messages[-1]
    if last.role != "user":
        return _error(400, "最後のメッセージは利用者の発言である必要があります。", "BAD_REQUEST")
    if len(last.content) > settings.max_user_text:
        return _error(400, f"{settings.max_user_text}文字以内で入力してください。", "TOO_LONG")

    try:
        llm = create_llm(settings)
    except LLMError as e:
        return _error(503, str(e), e.code)

    messages: list[ChatMessage] = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages += [{"role": m.role, "content": m.content} for m in _trim(body.messages)]

    async def events() -> AsyncIterator[bytes]:
        parser = MarkerStreamParser()

        def line(event: dict) -> bytes:
            return (json.dumps(event, ensure_ascii=False) + "\n").encode("utf-8")

        try:
            async for chunk in llm.stream_chat(messages):
                for event in parser.feed(chunk):
                    yield line(event)
            for event in parser.flush():
                yield line(event)
            yield line({"t": "done", "answer": parser.answer})
        except LLMError as e:
            yield line({"t": "error", "v": str(e), "code": e.code})
        except httpx.TimeoutException:
            yield line({"t": "error", "v": "AIの応答が遅れています。もう一度お試しください。", "code": "TIMEOUT"})
        except httpx.HTTPError:
            yield line({"t": "error", "v": "AIに接続できませんでした。もう一度お試しください。", "code": "UPSTREAM_UNREACHABLE"})
        except Exception:  # noqa: BLE001
            yield line({"t": "error", "v": "うまく答えられませんでした。もう一度お試しください。", "code": "INTERNAL"})

    return StreamingResponse(
        events(),
        media_type="application/x-ndjson; charset=utf-8",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
