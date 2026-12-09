"""環境変数から設定を読む。Vercel では Project Settings > Environment Variables に設定する。"""
from __future__ import annotations

import os
from dataclasses import dataclass


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    # LLM
    llm_provider: str  # "auto" | "openrouter" | "mock"
    openrouter_api_key: str
    openrouter_model: str
    openrouter_base_url: str
    app_url: str
    app_title: str
    temperature: float
    max_tokens: int

    # AIへの指示: "generic"（汎用アシスタント） / "coach"（問いかけ型の相談）
    prompt_profile: str

    # 入力制限
    max_user_text: int
    max_history: int

    # レート制限
    rate_limit_provider: str  # "memory" | "none"
    rate_limit_per_minute: int

    @property
    def resolved_llm_provider(self) -> str:
        if self.llm_provider in ("openrouter", "mock"):
            return self.llm_provider
        # auto: キーがあれば OpenRouter、無ければモック
        return "openrouter" if self.openrouter_api_key else "mock"


def load_settings() -> Settings:
    try:
        temperature = float(os.environ.get("LLM_TEMPERATURE", "0.6"))
    except ValueError:
        temperature = 0.6
    return Settings(
        llm_provider=os.environ.get("LLM_PROVIDER", "auto").strip().lower(),
        openrouter_api_key=os.environ.get("OPENROUTER_API_KEY", "").strip(),
        openrouter_model=os.environ.get("OPENROUTER_MODEL", "anthropic/claude-opus-5.5").strip(),
        openrouter_base_url=os.environ.get("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1").rstrip("/"),
        app_url=os.environ.get("APP_URL", "http://localhost:5173"),
        app_title=os.environ.get("APP_TITLE", "HR AI Partner by Ashitamohare"),
        temperature=temperature,
        max_tokens=_int("LLM_MAX_TOKENS", 4096),
        prompt_profile=os.environ.get("PROMPT_PROFILE", "generic").strip().lower(),
        max_user_text=_int("MAX_USER_TEXT", 4000),
        max_history=_int("MAX_HISTORY", 40),
        rate_limit_provider=os.environ.get("RATE_LIMIT_PROVIDER", "memory").strip().lower(),
        rate_limit_per_minute=_int("RATE_LIMIT_PER_MINUTE", 20),
    )
