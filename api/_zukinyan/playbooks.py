"""悩みごとの見立て（playbook）を shared/playbooks.json から読み、プロンプトに差し込む。

同じ JSON をフロントエンドも読み、最初の画面の「悩みのカード」と会話の頭の結論サマリに使う。
追加・編集のしかたは README の「悩みごとの見立てを追加する」を参照。
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

PLAYBOOKS_PATH = Path(__file__).resolve().parents[2] / "shared" / "playbooks.json"
PLACEHOLDER = "{{PLAYBOOKS}}"

# JSON のキー → プロンプトに書く見出し（この順で出す。値が無い項目は省く）
PROMPT_FIELDS: list[tuple[str, str]] = [
    ("diagnosis", "見立て"),
    ("askFirst", "まず聞くこと"),
    ("rational", "合理の一手"),
    ("irrational", "非合理の視点"),
    ("avoid", "避けること"),
]
REQUIRED_PROMPT_FIELDS = ("diagnosis", "rational", "irrational")
# 会話の頭に出す結論サマリ（画面用の短い4行）。
# **…** で囲んだ語句は、回答と同じマーカーで強調して表示する
SUMMARY_FIELDS = ("diagnosis", "rational", "irrational", "firstStep")


def load_playbooks(path: Path = PLAYBOOKS_PATH) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    playbooks = data["playbooks"]
    validate(playbooks)
    return playbooks


def validate(playbooks: list[dict[str, Any]]) -> None:
    """書き間違いは起動時に気づけるよう、足りない項目があれば止める。"""
    seen: set[str] = set()
    for i, pb in enumerate(playbooks):
        where = f"playbooks[{i}] ({pb.get('id', '?')})"
        for key in ("id", "topic"):
            if not pb.get(key):
                raise ValueError(f"{where}: {key} がありません")
        if pb["id"] in seen:
            raise ValueError(f"{where}: id が重複しています")
        seen.add(pb["id"])
        prompt = pb.get("prompt") or {}
        for key in REQUIRED_PROMPT_FIELDS:
            if not prompt.get(key):
                raise ValueError(f"{where}: prompt.{key} がありません")
        unknown = set(prompt) - {k for k, _ in PROMPT_FIELDS}
        if unknown:
            raise ValueError(f"{where}: prompt に知らない項目があります: {sorted(unknown)}")
        summary = pb.get("summary") or {}
        for key in SUMMARY_FIELDS:
            if not summary.get(key):
                raise ValueError(f"{where}: summary.{key} がありません")
            if summary[key].count("**") % 2:
                raise ValueError(f"{where}: summary.{key} の ** が閉じていません")
        unknown = set(summary) - set(SUMMARY_FIELDS)
        if unknown:
            raise ValueError(f"{where}: summary に知らない項目があります: {sorted(unknown)}")


def render_playbooks(playbooks: list[dict[str, Any]]) -> str:
    blocks = []
    for pb in playbooks:
        lines = [f'<playbook topic="{pb["topic"]}">']
        for key, label in PROMPT_FIELDS:
            value = pb["prompt"].get(key)
            if value:
                lines.append(f"{label}: {value}")
        lines.append("</playbook>")
        blocks.append("\n".join(lines))
    return "<playbooks>\n" + "\n\n".join(blocks) + "\n</playbooks>"


def inject_playbooks(prompt: str, playbooks: list[dict[str, Any]] | None = None) -> str:
    """プロンプト中の {{PLAYBOOKS}} を見立ての一覧に置き換える。無ければそのまま返す。"""
    if PLACEHOLDER not in prompt:
        return prompt
    return prompt.replace(PLACEHOLDER, render_playbooks(playbooks if playbooks is not None else load_playbooks()))
