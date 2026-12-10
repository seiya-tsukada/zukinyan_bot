import copy
import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))

from _zukinyan.playbooks import (  # noqa: E402
    PLACEHOLDER,
    PLAYBOOKS_PATH,
    inject_playbooks,
    load_playbooks,
    render_playbooks,
    validate,
)


def test_shared_json_is_valid():
    playbooks = load_playbooks()
    assert len(playbooks) > 0


def test_every_card_text_is_unique():
    data = json.loads(PLAYBOOKS_PATH.read_text(encoding="utf-8"))
    cards = [c for pb in data["playbooks"] for c in pb.get("cards", [])]
    assert len(cards) == len(set(cards))


def test_only_playbooks_at_top_level():
    # カードは必ず見立てに属する（見立てのないカードを置く場所は作らない）
    data = json.loads(PLAYBOOKS_PATH.read_text(encoding="utf-8"))
    assert set(data) == {"playbooks"}


def test_generic_prompt_gets_all_playbooks():
    raw = (ROOT / "api/_zukinyan/prompts/generic.md").read_text(encoding="utf-8")
    assert PLACEHOLDER in raw
    prompt = inject_playbooks(raw)
    assert PLACEHOLDER not in prompt
    for pb in load_playbooks():
        assert f'<playbook topic="{pb["topic"]}">' in prompt
        assert f'非合理の視点: {pb["prompt"]["irrational"]}' in prompt


def test_render_skips_missing_optional_fields():
    pb = {"id": "x", "topic": "T",
          "preview": {"diagnosis": "d", "rational": "r", "irrational": "i", "firstStep": "f"},
          "prompt": {"diagnosis": "d", "rational": "r", "irrational": "i"}}
    assert render_playbooks([pb]) == (
        '<playbooks>\n<playbook topic="T">\n見立て: d\n合理の一手: r\n非合理の視点: i\n</playbook>\n</playbooks>'
    )


def test_prompt_without_placeholder_is_unchanged():
    assert inject_playbooks("no placeholder") == "no placeholder"


@pytest.mark.parametrize("breaker", [
    lambda pb: pb["prompt"].pop("irrational"),
    lambda pb: pb["preview"].pop("rational"),
    lambda pb: pb["preview"].pop("diagnosis"),
    lambda pb: pb["preview"].pop("firstStep"),
    lambda pb: pb["preview"].__setitem__("firstStep", "**閉じ忘れ"),
    lambda pb: pb["preview"].__setitem__("typo", "x"),
    lambda pb: pb["prompt"].__setitem__("typo", "x"),
    lambda pb: pb.pop("id"),
])
def test_validate_rejects_broken_entries(breaker):
    pb = copy.deepcopy(load_playbooks()[0])
    breaker(pb)
    with pytest.raises(ValueError):
        validate([pb])


def test_validate_rejects_duplicate_ids():
    pb = load_playbooks()[0]
    with pytest.raises(ValueError):
        validate([pb, pb])
