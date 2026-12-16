"""Every public row carries only the keys CONTRIBUTING.md documents.

The allowlist is the row schema in CONTRIBUTING §3: the curated fields a PR may
edit, the three auto fields monitor.py owns, and the three reviewer-only fields
the review tool writes once. A key outside it is a typo or an undocumented
field, and neither belongs in a public data file. Values are checked against
the vocabularies documented in the same section (and, for the appendix, in
CLAUDE.md). These tests read data/ and never write it.
"""

import json
import sys
from pathlib import Path

import pytest

DATA = Path(__file__).resolve().parents[1] / "data"

CURATED = {"name", "aliases", "type", "region", "aum", "stage", "confidence",
           "rationale", "footnote", "use_cases", "events"}
AUTO = {"latest_signal", "latest_date", "source_url"}
REVIEWER_ONLY = {"as_of_reviewed", "label_provenance", "agent_proposed_stage"}
INSTITUTION_KEYS = CURATED | AUTO | REVIEWER_ONLY
# footnote is documented OPTIONAL; the reviewer-only fields exist only once a
# human has reviewed the row (every published row, in practice).
REQUIRED = (CURATED - {"footnote"}) | AUTO
EVENT_KEYS = {"date", "event", "source_url"}  # exactly one source_url, nothing else
NOT_CLASSIFIED_KEYS = {"name", "type", "region", "outcome", "reason", "as_of"}

TYPES = {"asset-manager", "pension", "sovereign-wealth", "hedge-fund", "proprietary-trading",
         "endowment"}
REGIONS = {"US", "Canada", "Europe", "Middle East", "Asia", "Other"}
STAGES = {"exploring", "piloting", "scaling", "embedded"}
CONFIDENCES = {"high", "med", "low"}
OUTCOMES = {"no-qualifying-evidence", "withdrawn-on-review"}
PROVENANCE = {"agent_proposed_accepted", "human_revised", "human_originated",
              "unknown_pre_capture"}


def _load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


INSTITUTIONS = _load("institutions.json")
NOT_CLASSIFIED = _load("not_classified.json")


@pytest.mark.parametrize("row", INSTITUTIONS, ids=lambda r: r["name"])
def test_institution_row_keys_match_contributing(row):
    extra, missing = set(row) - INSTITUTION_KEYS, REQUIRED - set(row)
    assert not extra and not missing, {"extra": extra, "missing": missing}


@pytest.mark.parametrize("row", INSTITUTIONS, ids=lambda r: r["name"])
def test_institution_row_values_match_contributing(row):
    assert row["type"] in TYPES
    assert row["region"] in REGIONS
    assert row["stage"] in STAGES
    assert row["confidence"] in CONFIDENCES
    for key in ("aliases", "use_cases", "events"):
        assert isinstance(row[key], list), key
    for event in row["events"]:
        assert set(event) == EVENT_KEYS, event
    if "label_provenance" in row:
        assert row["label_provenance"] in PROVENANCE
    if "agent_proposed_stage" in row:
        assert row["agent_proposed_stage"] in STAGES | {None}


@pytest.mark.parametrize("entry", NOT_CLASSIFIED, ids=lambda e: e["name"])
def test_not_classified_entry_matches_schema(entry):
    assert set(entry) == NOT_CLASSIFIED_KEYS, set(entry) ^ NOT_CLASSIFIED_KEYS
    assert entry["type"] in TYPES
    assert entry["region"] in REGIONS
    assert entry["outcome"] in OUTCOMES
    assert entry["reason"].strip()  # public text — must stand alone


def test_names_are_unique_and_the_two_files_are_disjoint():
    names = [r["name"] for r in INSTITUTIONS]
    appendix = [e["name"] for e in NOT_CLASSIFIED]
    assert len(set(names)) == len(names) and len(set(appendix)) == len(appendix)
    assert not set(names) & set(appendix)  # classified or not — never both


# ---------------------------------------------------------------------------
# Schema validation (schemas/*.schema.json, checked by tools/validate_data.py).
#
# The tests above encode the row rules as Python sets; the schemas encode them
# as JSON Schema. Two encodings of one rule drift unless something compares
# them, so these tests run the published schemas over the real files and assert
# that the two vocabularies still agree.
# ---------------------------------------------------------------------------

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import validate_data  # noqa: E402

INSTITUTION_SCHEMA = validate_data._load_schema("institution.schema.json")


@pytest.mark.parametrize("row", INSTITUTIONS, ids=lambda r: r["name"])
def test_institution_row_validates_against_its_schema(row):
    assert validate_data.validate(row, INSTITUTION_SCHEMA["items"]) == []


@pytest.mark.parametrize("data_name,schema_name,kind", [
    (f, s, k) for f, s, k in validate_data.FILES if f != "institutions.json"
])
def test_public_data_file_validates_against_its_schema(data_name, schema_name, kind):
    assert validate_data.validate_file(data_name, schema_name, kind) == []


def test_the_validator_refuses_a_schema_it_cannot_enforce():
    """A validator that silently ignores an unimplemented keyword reads like a
    guarantee and is not one. Unknown keywords are an error, not a pass."""
    with pytest.raises(validate_data.SchemaUnsupported):
        validate_data.validate({"a": 1}, {"type": "object", "patternProperties": {}})


# ---------------------------------------------------------------------------
# data/tools.json (presentation layer, optional). The schema checks the shape;
# check_tools() checks that every tag still resolves to exactly one event and
# uses only declared tools, groups, statuses and voices — the same function
# local/check_translations.py --check runs before a build.
# ---------------------------------------------------------------------------

TOOLS_FIXTURE_PATH = Path(__file__).resolve().parent / "fixtures" / "tools_fixture.json"
TOOLS_FIXTURE = json.loads(TOOLS_FIXTURE_PATH.read_text(encoding="utf-8"))
TOOLS_SCHEMA = validate_data._load_schema("tools.schema.json")


def _tools_doc():
    return json.loads(json.dumps(TOOLS_FIXTURE["tools"]))  # a fresh copy per test


def test_tools_fixture_is_valid():
    doc = _tools_doc()
    assert validate_data.validate(doc, TOOLS_SCHEMA) == []
    assert validate_data.check_tools(TOOLS_FIXTURE["institutions"], doc) == []


def test_tools_orphaned_tag_fails():
    """An edited event leaves its tag keyed on the old text: that tag must fail."""
    doc = _tools_doc()
    doc["tags"][0]["source_note"] += " (edited)"
    errors = validate_data.check_tools(TOOLS_FIXTURE["institutions"], doc)
    assert len(errors) == 1 and "orphan" in errors[0]


def test_tools_undeclared_tool_fails():
    doc = _tools_doc()
    doc["tags"][2]["tool"] = "gemini"
    errors = validate_data.check_tools(TOOLS_FIXTURE["institutions"], doc)
    assert len(errors) == 1 and "not declared in tools" in errors[0]


def test_tools_undeclared_group_status_and_voice_fail():
    doc = _tools_doc()
    doc["tools"]["claude"]["group"] = "anthropic"
    doc["status_values"].remove("piloting")
    doc["voice_values"].remove("own")
    errors = validate_data.check_tools(TOOLS_FIXTURE["institutions"], doc)
    assert any("not declared in groups" in e for e in errors)
    assert any("not in status_values" in e for e in errors)
    assert sum("not in voice_values" in e for e in errors) == 2


def test_tools_schema_checks_map_values_and_vocabulary():
    """additionalProperties as a schema: a tool entry missing its group, or a tag
    with a stage word for a status, is a schema error, not a silent pass."""
    doc = _tools_doc()
    del doc["tools"]["claude"]["group"]
    doc["tags"][0]["status"] = "scaling"
    errors = validate_data.validate(doc, TOOLS_SCHEMA)
    assert any("missing required 'group'" in e for e in errors)
    assert any("'scaling' not in" in e for e in errors)


def test_tools_file_is_optional(tmp_path, monkeypatch):
    monkeypatch.setattr(validate_data, "DATA", tmp_path)
    assert validate_data.validate_file("tools.json", "tools.schema.json", "json") == []
    assert validate_data.validate_tools_references() == []
    assert validate_data.validate_file("excluded.json", "excluded.schema.json", "json") != []
