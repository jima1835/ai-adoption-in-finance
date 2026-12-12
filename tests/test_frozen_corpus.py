"""The corpus freeze for the blind re-code.

METHODOLOGY §6 commits this project to establishing reliability with a blind
re-code: the same evidence, stripped of the proposed stage and its reasoning,
coded cold. Until the freeze is declared these checks are dormant, so the human
reviewer can add and revise rows through review.py.

The freeze is DECLARED, not inferred from the row count. `python3
tools/review.py --freeze` writes data/recode_freeze.json and prints the digests
below, captured from the corpus as it stands at that moment; the maintainer
pastes them in. Any later change then fails the suite until the blind re-code is
deliberately completed.

Why declared rather than automatic: a row count that flips the gate flips it
mid-session, under the reviewer's hands. The hundredth row would have to be
perfect before it could be approved, and a typo noticed in row 3 a minute later
would need an unfreeze record to fix. The milestone is still tracked — review.py
shows `freeze_due` once the corpus reaches FREEZE_TARGET_ROWS — but reaching it
is a prompt to a person, not an event that closes the corpus on its own.

What is frozen, and what deliberately is NOT:

- `not_classified.json` and `transitions.jsonl` are pinned by SHA-256. Both are
  human-gated, neither is written by an automated pass, so a byte-for-byte pin
  costs nothing.
- `agreement.json` is pinned on its FIGURES only: every key except the two prose
  strings, `_readme` and `limitation`. The file is derived — rebuilt from
  `institutions.json` and `not_classified.json` — and the re-code reads the
  counts, never the caveat wording. A whole-file digest went red the first time
  that caveat was reworded without a single figure moving. Rewording the caveat
  therefore re-freezes nothing.
- `institutions.json` is pinned only on the fields the re-code actually reads —
  `name`, `stage`, `rationale`, `events` — plus its row count. A whole-file
  digest would have gone red the first time monitor.py refreshed a
  `latest_signal`, which is an auto field the re-code never sees. Freezing the
  parts that matter keeps the daily engine runnable.

UNFREEZING is a deliberate act, not a chore: when the re-code is done, delete
this file in the same commit that publishes the result. Re-pinning a digest to
make a red suite green again defeats the entire point of it. Before the target,
the skip below is the expected expansion state.
"""

import hashlib
import json
from pathlib import Path

import pytest

DATA = Path(__file__).resolve().parents[1] / "data"


def _freeze_declared():
    """Mirrors review.freeze_declared(): absent = expansion phase; unparseable
    reads as declared, because an unreadable declaration is not a licence to
    skip the gate."""
    try:
        doc = json.loads((DATA / "recode_freeze.json").read_text(encoding="utf-8"))
    except OSError:
        return False
    except (ValueError, TypeError):
        return True
    return doc.get("blind_recode_freeze") is True


pytestmark = pytest.mark.skipif(
    not _freeze_declared(),
    reason="the blind-review freeze has not been declared "
           "(python3 tools/review.py --freeze); the corpus is in its expansion phase",
)

# These are the values recorded at the declaration on 11 December 2026 (release
# v1.5.0, 119 rows), as `review.py --freeze` computed them. They stay fixed for
# the blind re-code.
FROZEN_FILES = {
    "not_classified.json": "238f5c8cf41bdb2403799dc141e1ba750b08bb01ca16c8f211740bbdb7896ebb",
    # 17 records at the declaration. Any new record will fail this test, which
    # is the correct moment to stop and think about whether the freeze still
    # applies.
    "transitions.jsonl": "a97138cd557d1a8b347d809dd49523dd5ca65ef379a09ce0b066b59584dd80c2",
}

# sha256 over agreement.json with the two prose keys dropped, sorted-keys JSON —
# the published figures, and nothing else, as recorded at the declaration.
AGREEMENT_PROSE_KEYS = ("_readme", "limitation")
AGREEMENT_FIGURES_SHA = "02fee9ce578d1257c8b12a2992e718c6ae733f2f16324005805cd07b39937651"

# sha256 over [{name, stage, rationale, events}] sorted-keys JSON. The row count
# is the one captured at the declaration.
INSTITUTIONS_CORE_SHA = "de6e799c3e8720785e106525d9867cb3878f83a93ccba57c57165456f2c839fe"
INSTITUTIONS_ROWS = 119

UNFREEZE = (
    "The corpus is frozen for the blind re-code (METHODOLOGY §6). If this "
    "change is intentional, say so in the PR and remove tests/test_frozen_corpus.py "
    "in the same commit — do not re-pin the digest."
)


@pytest.mark.parametrize("name,expected", sorted(FROZEN_FILES.items()))
def test_frozen_file_is_unchanged(name, expected):
    actual = hashlib.sha256((DATA / name).read_bytes()).hexdigest()
    assert actual == expected, f"{name} changed. {UNFREEZE}"


def test_agreement_figures_are_unchanged():
    """Prose may be corrected; a figure may not."""
    data = json.loads((DATA / "agreement.json").read_text(encoding="utf-8"))
    for key in AGREEMENT_PROSE_KEYS:
        data.pop(key, None)
    blob = json.dumps(data, ensure_ascii=False, sort_keys=True).encode("utf-8")
    assert hashlib.sha256(blob).hexdigest() == AGREEMENT_FIGURES_SHA, (
        f"an agreement figure changed. {UNFREEZE}"
    )


def test_institutions_recode_inputs_are_unchanged():
    rows = json.loads((DATA / "institutions.json").read_text(encoding="utf-8"))
    assert len(rows) == INSTITUTIONS_ROWS, f"row count changed. {UNFREEZE}"
    core = [
        {"name": r["name"], "stage": r["stage"], "rationale": r["rationale"],
         "events": r["events"]}
        for r in rows
    ]
    blob = json.dumps(core, ensure_ascii=False, sort_keys=True).encode("utf-8")
    assert hashlib.sha256(blob).hexdigest() == INSTITUTIONS_CORE_SHA, (
        f"a stage, rationale or event timeline changed. {UNFREEZE}"
    )
