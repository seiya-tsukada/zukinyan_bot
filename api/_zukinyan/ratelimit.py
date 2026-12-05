"""レート制限。いまはモック（プロセス内メモリ）。

Vercel のサーバーレス関数はインスタンスごとにメモリが分かれるため、本番で確実に制限したい場合は
Upstash Redis / Vercel KV などを使う実装をここに追加し、RATE_LIMIT_PROVIDER で切り替える。
"""
from __future__ import annotations

import time
from collections import defaultdict, deque
from typing import Protocol

from .config import Settings


class RateLimiter(Protocol):
    def hit(self, key: str) -> bool:
        """許可するなら True。"""
        ...


class NoopRateLimiter:
    def hit(self, key: str) -> bool:
        return True


class MemoryRateLimiter:
    def __init__(self, per_minute: int) -> None:
        self.per_minute = max(1, per_minute)
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def hit(self, key: str) -> bool:
        now = time.monotonic()
        q = self._hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= self.per_minute:
            return False
        q.append(now)
        return True


def create_rate_limiter(settings: Settings) -> RateLimiter:
    if settings.rate_limit_provider == "none":
        return NoopRateLimiter()
    return MemoryRateLimiter(settings.rate_limit_per_minute)
