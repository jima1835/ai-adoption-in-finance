#!/usr/bin/env python3
"""Validate every public data file against its schema in schemas/.

Run:  python3 tools/validate_data.py        → exit 0 if everything validates

Why a hand-rolled validator instead of `jsonschema`: this repo ships with two
runtime dependencies on purpose, and the schemas here use a small, deliberate
subset of JSON Schema 2020-12. The subset is enumerated in SUPPORTED below and
anything outside it is a hard ERROR rather than a silent pass — a schema that
quietly validates nothing is worse than no schema at all, because it reads like
a guarantee.

Optional files (OPTIONAL below) may be absent: data/tools.json is a
presentation-layer file the site simply does not render without. When it is
present it is also checked against data/institutions.json (check_tools): every
tag must resolve to exactly one event by its exact key, and every tool, group,
status and voice it uses must be declared in the file itself.

Known: data/institutions.json currently reports one error (an undocumented key
on the GIC row). That is real, is tracked as a strict xfail in
tests/test_schemas.py, and leaves with the next data release. The validator has
no allowlist: exceptions live in the test suite, where they are visible.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMAS = ROOT / "schemas"
DATA = ROOT / "data"

# The JSON Schema keywords this validator implements. A schema using anything
# else raises rather than passing unchecked.
SUPPORTED = {
    "$schema", "$id", "title", "description",
    "type", "properties", "required", "additionalProperties",
    "items", "enum", "pattern", "minLength", "minItems",
}
# additionalProperties may be false (no undocumented keys) or a schema that
# every key not listed in properties must match (a map such as tools.json's
# "tools"); any other value is refused like an unknown keyword.

TYPES = {
    "object": dict,
    "array": list,
    "string": str,
    "boolean": bool,
    "integer": int,
    "number": (int, float),
    "null": type(None),
}

# path -> (schema file, "json" | "jsonl"). A .jsonl file's schema describes ONE
# record; every line is validated against it.
FILES = [
    ("institutions.json", "institution.schema.json", "json"),
    ("not_classified.json", "not_classified.schema.json", "json"),
    ("excluded.json", "excluded.schema.json", "json"),
    ("rereads.jsonl", "rereads.schema.json", "jsonl"),
    ("first_review.jsonl", "first_review.schema.json", "jsonl"),
    ("prompt_versions.jsonl", "prompt_versions.schema.json", "jsonl"),
    ("tools.json", "tools.schema.json", "json"),
]
# Files that may be absent: the feature they feed does not render without them.
OPTIONAL = {"tools.json"}


class SchemaUnsupported(Exception):
    """A schema used a keyword this validator does not implement."""


def validate(value, schema, where="$"):
    """Return a list of human-readable error strings. Empty means valid."""
    unknown = set(schema) - SUPPORTED
    if unknown:
        raise SchemaUnsupported(f"{where}: schema uses unimplemented {sorted(unknown)}")

    errors = []
    expected = schema.get("type")
    if expected is not None:
        names = [expected] if isinstance(expected, str) else list(expected)
        # bool is a subclass of int in Python; JSON Schema treats them apart.
        ok = any(
            isinstance(value, TYPES[n]) and not (n != "boolean" and isinstance(value, bool))
            for n in names
        )
        if not ok:
            return [f"{where}: expected {'/'.join(names)}, got {type(value).__name__}"]

    if "enum" in schema and value not in schema["enum"]:
        errors.append(f"{where}: {value!r} not in {schema['enum']}")

    if isinstance(value, str):
        if "pattern" in schema and not re.search(schema["pattern"], value):
            errors.append(f"{where}: {value!r} does not match {schema['pattern']}")
        if "minLength" in schema and len(value) < schema["minLength"]:
            errors.append(f"{where}: shorter than minLength {schema['minLength']}")

    if isinstance(value, list):
        if "minItems" in schema and len(value) < schema["minItems"]:
            errors.append(f"{where}: fewer than minItems {schema['minItems']}")
        if "items" in schema:
            for i, item in enumerate(value):
                errors += validate(item, schema["items"], f"{where}[{i}]")

    if isinstance(value, dict):
        props = schema.get("properties", {})
        for key in schema.get("required", []):
            if key not in value:
                errors.append(f"{where}: missing required {key!r}")
        extra = schema.get("additionalProperties", True)
        if extra is False:
            for key in set(value) - set(props):
                errors.append(f"{where}: undocumented key {key!r}")
        elif isinstance(extra, dict):
            for key in sorted(set(value) - set(props)):
                errors += validate(value[key], extra, f"{where}.{key}")
        elif extra is not True:
            raise SchemaUnsupported(f"{where}: additionalProperties must be a bool or a schema")
        for key, sub in props.items():
            if key in value:
                errors += validate(value[key], sub, f"{where}.{key}")

    return errors


def _load_schema(name):
    return json.loads((SCHEMAS / name).read_text(encoding="utf-8"))


def validate_file(data_name, schema_name, kind):
    """Errors for one data file, each prefixed with the file name."""
    path = DATA / data_name
    if not path.exists():
        return [] if data_name in OPTIONAL else [f"{data_name}: missing"]
    schema = _load_schema(schema_name)
    text = path.read_text(encoding="utf-8")

    if kind == "jsonl":
        errors = []
        for lineno, line in enumerate(text.splitlines(), 1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as e:
                errors.append(f"{data_name}:{lineno}: unparseable ({e})")
                continue
            errors += [f"{data_name}:{lineno} {e}" for e in validate(record, schema)]
        return errors

    try:
        value = json.loads(text)
    except json.JSONDecodeError as e:
        return [f"{data_name}: unparseable ({e})"]
    return [f"{data_name} {e}" for e in validate(value, schema)]


def check_tools(rows, doc):
    """Cross-file errors for a tools.json document against institutions rows.

    A tag must resolve to exactly one event by the exact tuple (institution,
    date, source_url, event text == source_note) — the front end matches the
    same way and silently drops a tag that does not — and may use only tools,
    groups, statuses and voices the document declares. Returns error strings;
    empty means every tag renders."""
    events = {}
    for r in rows:
        for e in r.get("events") or []:
            key = (r.get("name"), e.get("date"), e.get("source_url"), e.get("event"))
            events[key] = events.get(key, 0) + 1
    tools, groups = doc.get("tools") or {}, doc.get("groups") or {}
    statuses, voices = set(doc.get("status_values") or []), set(doc.get("voice_values") or [])
    errors = [f"tools.{tid}: group {t.get('group')!r} not declared in groups"
              for tid, t in tools.items() if t.get("group") not in groups]
    seen = set()
    for i, tag in enumerate(doc.get("tags") or []):
        where = f"tags[{i}] {tag.get('institution')} | {tag.get('date')} | {tag.get('tool')}"
        key = (tag.get("institution"), tag.get("date"),
               tag.get("source_url"), tag.get("source_note"))
        hits = events.get(key, 0)
        if hits == 0:
            errors.append(f"{where}: orphan, no event matches "
                          "(institution, date, source_url, source_note)")
        elif hits > 1:
            errors.append(f"{where}: {hits} events share this key")
        if tag.get("tool") not in tools:
            errors.append(f"{where}: tool {tag.get('tool')!r} not declared in tools")
        if tag.get("status") not in statuses:
            errors.append(f"{where}: status {tag.get('status')!r} not in status_values")
        if tag.get("voice") not in voices:
            errors.append(f"{where}: voice {tag.get('voice')!r} not in voice_values")
        if (key, tag.get("tool")) in seen:
            errors.append(f"{where}: duplicate tag for this event and tool")
        seen.add((key, tag.get("tool")))
    return errors


def validate_tools_references():
    """check_tools over the real files; [] when data/tools.json is absent."""
    path = DATA / "tools.json"
    if not path.exists():
        return []
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
        rows = json.loads((DATA / "institutions.json").read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []  # reported as unparseable by validate_file
    return [f"tools.json {e}" for e in check_tools(rows, doc)]


def main():
    failures = 0
    for data_name, schema_name, kind in FILES:
        errors = validate_file(data_name, schema_name, kind)
        if data_name == "tools.json" and not errors:
            errors = validate_tools_references()
        if data_name in OPTIONAL and not (DATA / data_name).exists():
            print(f"{data_name:<24} absent (optional)")
            continue
        status = "ok" if not errors else f"{len(errors)} error(s)"
        print(f"{data_name:<24} {status}")
        for e in errors:
            print(f"  - {e}")
        failures += len(errors)
    print("—" * 40)
    print("all files valid" if not failures else f"{failures} error(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
