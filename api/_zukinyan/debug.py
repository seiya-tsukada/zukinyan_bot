"""ローカル実行時だけ使うデバッグ出力（標準出力）。

有効になる条件（すべて満たすとき）:
  - `npm run dev` / `npm run dev:api` から起動している（scripts/dev-api.mjs が ZUKINYAN_LOCAL=1 を入れる）
  - Vercel 上ではない（環境変数 VERCEL が無い）
  - DEBUG_LOG が 0 / off / false ではない（ローカルでは既定で有効）

DEBUG_LOG=raw にすると、OpenRouter から届いた SSE の行もすべて出す。
APIキーなどの秘密情報は伏せて出力する。
"""
from __future__ import annotations

import contextvars
import json
import os
import sys
import time
import traceback
import uuid
from typing import Any

_OFF = {"0", "off", "false", "no"}

_request_id: contextvars.ContextVar[str] = contextvars.ContextVar("zukinyan_request_id", default="-")


def _resolve_level() -> str:
    """"off" / "on" / "raw" を返す。"""
    if os.environ.get("VERCEL"):
        return "off"  # 本番・プレビューでは常に無効
    if os.environ.get("ZUKINYAN_LOCAL") != "1":
        return "off"
    value = os.environ.get("DEBUG_LOG", "1").strip().lower()
    if value in _OFF:
        return "off"
    return "raw" if value == "raw" else "on"


LEVEL = _resolve_level()
ENABLED = LEVEL != "off"
RAW = LEVEL == "raw"

# ターミナルで見分けやすいように色をつける（NO_COLOR があれば付けない）
_COLOR = sys.stdout.isatty() and not os.environ.get("NO_COLOR")
_MAGENTA, _DIM, _RESET = ("\033[35m", "\033[2m", "\033[0m") if _COLOR else ("", "", "")


def new_request_id() -> str:
    rid = uuid.uuid4().hex[:8]
    _request_id.set(rid)
    return rid


def mask(secret: str) -> str:
    if not secret:
        return "(empty)"
    if len(secret) <= 12:
        return "****"
    return f"{secret[:8]}…{secret[-4:]}"


def _fmt(value: Any) -> str:
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False, indent=2, default=str)


def log(title: str, value: Any = None) -> None:
    """[debug 時刻 req=xxxx] タイトル と、続けて値（dict/list は JSON 整形）を出す。"""
    if not ENABLED:
        return
    stamp = time.strftime("%H:%M:%S")
    head = f"{_MAGENTA}[debug {stamp} req={_request_id.get()}]{_RESET} {title}"
    if value is None:
        print(head, flush=True)
        return
    body = _fmt(value)
    print(f"{head}\n{_DIM}{body}{_RESET}" if "\n" in body or len(body) > 80 else f"{head} {body}", flush=True)


def raw(line: str) -> None:
    if RAW:
        log("SSE <-", line)


def exception(title: str) -> None:
    """except 節の中で呼ぶ。スタックトレースを出す。"""
    if ENABLED:
        log(title, traceback.format_exc().rstrip())
