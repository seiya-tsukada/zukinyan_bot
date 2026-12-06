from __future__ import annotations

from ..config import Settings
from .base import LLMProvider
from .mock import MockProvider
from .openrouter import OpenRouterProvider


def create_llm(settings: Settings) -> LLMProvider:
    provider = settings.resolved_llm_provider
    if provider == "openrouter":
        return OpenRouterProvider(settings)
    return MockProvider(profile=settings.prompt_profile)
