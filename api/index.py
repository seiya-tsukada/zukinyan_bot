"""アシタモハレ 人事AI のバックエンド（FastAPI）。

- Vercel: vercel.json の rewrites で /api/* をこの関数に送る
- ローカル: `npm run dev` が uvicorn で起動する（http://127.0.0.1:8000）
"""
from __future__ import annotations

import json
import os
import sys
import time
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

from _zukinyan import debug  # noqa: E402
from _zukinyan.config import load_settings  # noqa: E402
from _zukinyan.llm import ChatMessage, LLMError, create_llm  # noqa: E402
from _zukinyan.parser import MarkerStreamParser  # noqa: E402
from _zukinyan.playbooks import inject_playbooks  # noqa: E402
from _zukinyan.ratelimit import create_rate_limiter  # noqa: E402

settings = load_settings()
rate_limiter = create_rate_limiter(settings)
PROMPTS_DIR = HERE / "_zukinyan" / "prompts"


def _load_prompt(profile: str) -> str:
    path = PROMPTS_DIR / f"{profile}.md"
    if not path.is_file():
        path = PROMPTS_DIR / "generic.md"
    # {{PLAYBOOKS}} は shared/playbooks.json の見立てに置き換える
    return inject_playbooks(path.read_text(encoding="utf-8"))


SYSTEM_PROMPT = _load_prompt(settings.prompt_profile)

if debug.ENABLED:
    debug.log("debug log enabled (local only). DEBUG_LOG=0 で無効 / DEBUG_LOG=raw で SSE の生データも表示", {
        "llm_provider": f"{settings.llm_provider} -> {settings.resolved_llm_provider}",
        "openrouter_api_key": debug.mask(settings.openrouter_api_key),
        "openrouter_model": settings.openrouter_model,
        "openrouter_base_url": settings.openrouter_base_url,
        "temperature": settings.temperature,
        "max_tokens": settings.max_tokens,
        "prompt_profile": settings.prompt_profile,
        "system_prompt_chars": len(SYSTEM_PROMPT),
        "max_user_text": settings.max_user_text,
        "max_history": settings.max_history,
        "rate_limit": f"{settings.rate_limit_provider} / {settings.rate_limit_per_minute} per min",
    })

app = FastAPI(title="Ashitamohare HR AI", docs_url="/api/docs", openapi_url="/api/openapi.json")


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
    debug.new_request_id()
    started = time.monotonic()
    debug.log("POST /api/chat", {
        "client": _client_key(request),
        "messages": len(body.messages),
        "last_user_text": body.messages[-1].content,
    })
    if not rate_limiter.hit(_client_key(request)):
        debug.log("rejected: RATE_LIMITED")
        return _error(429, "短い時間に送信が続いています。少し待ってからお試しください。", "RATE_LIMITED")

    last = body.messages[-1]
    if last.role != "user":
        return _error(400, "最後のメッセージは利用者の発言である必要があります。", "BAD_REQUEST")
    if len(last.content) > settings.max_user_text:
        return _error(400, f"{settings.max_user_text}文字以内で入力してください。", "TOO_LONG")

    try:
        llm = create_llm(settings)
    except LLMError as e:
        debug.log(f"rejected: {e.code}", str(e))
        return _error(503, str(e), e.code)

    messages: list[ChatMessage] = [{"role": "system", "content": SYSTEM_PROMPT}]
    trimmed = _trim(body.messages)
    messages += [{"role": m.role, "content": m.content} for m in trimmed]
    debug.log(f"LLM provider={llm.name} model={llm.model}", {
        "history_sent": f"{len(trimmed)} / {len(body.messages)}（MAX_HISTORY={settings.max_history}）",
    })
    if debug.ENABLED and llm.name != "openrouter":
        debug.log("messages (mock には送信されません)", messages)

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
            debug.log("done", {
                "answer_marker": parser.answer,
                "options": parser.options,
                "elapsed_ms": int((time.monotonic() - started) * 1000),
            })
            yield line({"t": "done", "answer": parser.answer})
        except LLMError as e:
            debug.log(f"error: {e.code}", f"{e}\n{e.__cause__ or ''}".strip())
            yield line({"t": "error", "v": str(e), "code": e.code})
        except httpx.TimeoutException:
            debug.exception("error: TIMEOUT")
            yield line({"t": "error", "v": "AIの応答が遅れています。もう一度お試しください。", "code": "TIMEOUT"})
        except httpx.HTTPError:
            debug.exception("error: UPSTREAM_UNREACHABLE")
            yield line({"t": "error", "v": "AIに接続できませんでした。もう一度お試しください。", "code": "UPSTREAM_UNREACHABLE"})
        except Exception:  # noqa: BLE001
            debug.exception("error: INTERNAL")
            yield line({"t": "error", "v": "うまく答えられませんでした。もう一度お試しください。", "code": "INTERNAL"})
        finally:
            if debug.ENABLED and sys.exc_info()[0] is not None:
                debug.log("stream closed early (ブラウザ側で中断された可能性)")

    return StreamingResponse(
        events(),
        media_type="application/x-ndjson; charset=utf-8",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
