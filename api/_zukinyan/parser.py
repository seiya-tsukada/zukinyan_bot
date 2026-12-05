"""AI の生テキストを、画面用のイベント（text / option / answer）に分ける。

AI には次の書式で返すよう指示している（prompts/system.md）:
  - 選択肢は 1 行ずつ  `<<OPT>> 選択肢の文`
  - 最終的な答えを返すときは、先頭に 1 行 `<<ANSWER>>`
文章はできるだけ早く画面に出したいので、行頭が "<" で始まるときだけ、マーカーか判断できるまで待つ。
"""
from __future__ import annotations

from typing import Any

OPT = "<<OPT>>"
ANSWER = "<<ANSWER>>"
MARKERS = (OPT, ANSWER)

Event = dict[str, Any]


class MarkerStreamParser:
    def __init__(self) -> None:
        self._line = ""          # いまの行でまだ出していない部分
        self._mode: str | None = None  # None=行頭で未判定, "text"=文章として流し中, "hold"=マーカー候補
        self.options: list[str] = []
        self.answer = False

    def _could_be_marker(self, s: str) -> bool:
        s = s.lstrip()
        return any(m.startswith(s) or s.startswith(m) for m in MARKERS)

    def _finish_line(self, line: str) -> list[Event]:
        stripped = line.strip()
        if stripped.startswith(OPT):
            value = stripped[len(OPT):].strip()
            if value:
                self.options.append(value)
                return [{"t": "option", "v": value}]
            return []
        if stripped.startswith(ANSWER):
            self.answer = True
            rest = stripped[len(ANSWER):].strip()
            events: list[Event] = [{"t": "answer"}]
            if rest:
                events.append({"t": "text", "v": rest + "\n"})
            return events
        return [{"t": "text", "v": line + "\n"}]

    def feed(self, chunk: str) -> list[Event]:
        events: list[Event] = []
        for ch in chunk:
            if ch == "\n":
                if self._mode == "text":
                    events.append({"t": "text", "v": self._line + "\n"})
                else:
                    events.extend(self._finish_line(self._line))
                self._line, self._mode = "", None
                continue
            self._line += ch
            if self._mode is None:
                if self._line.strip() == "":
                    continue  # 行頭の空白は判定を待つ
                self._mode = "hold" if self._could_be_marker(self._line) else "text"
            elif self._mode == "hold" and not self._could_be_marker(self._line):
                self._mode = "text"
        # 文章として確定した部分はすぐ流す
        if self._mode == "text" and self._line:
            events.append({"t": "text", "v": self._line})
            self._line = ""
        return _merge(events)

    def flush(self) -> list[Event]:
        if not self._line:
            return []
        line, mode = self._line, self._mode
        self._line, self._mode = "", None
        if mode == "text":
            return [{"t": "text", "v": line}]
        events = self._finish_line(line)
        # 最終行の末尾に改行は付けない
        if events and events[-1]["t"] == "text":
            events[-1]["v"] = events[-1]["v"].rstrip("\n")
        return events


def _merge(events: list[Event]) -> list[Event]:
    out: list[Event] = []
    for e in events:
        if out and e["t"] == "text" and out[-1]["t"] == "text":
            out[-1] = {"t": "text", "v": out[-1]["v"] + e["v"]}
        else:
            out.append(e)
    return out
