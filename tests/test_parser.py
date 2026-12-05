import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))

from _zukinyan.parser import MarkerStreamParser  # noqa: E402


def run(text: str, step: int):
    p = MarkerStreamParser()
    events = []
    for i in range(0, len(text), step):
        events += p.feed(text[i : i + step])
    events += p.flush()
    body = "".join(e["v"] for e in events if e["t"] == "text")
    opts = [e["v"] for e in events if e["t"] == "option"]
    return body, opts, p.answer


def test_options_any_chunking():
    text = "近いものを選んでください。\n<<OPT>> Aです\n<<OPT>> Bです\n<<OPT>> Cです"
    for step in (1, 2, 3, 7, 100):
        body, opts, ans = run(text, step)
        assert body == "近いものを選んでください。\n"
        assert opts == ["Aです", "Bです", "Cです"]
        assert not ans


def test_answer_marker():
    text = "<<ANSWER>>\nまとめです。\n\n**一歩**を。"
    for step in (1, 4, 50):
        body, opts, ans = run(text, step)
        assert ans
        assert body == "まとめです。\n\n**一歩**を。"


def test_plain_text_with_angle_bracket():
    text = "<b>ではない文章\n2行目"
    body, _, ans = run(text, 1)
    assert body == text and not ans
