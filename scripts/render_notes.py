"""Render the public notes into the existing HTML shell."""
import argparse
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
START = '<!-- notes:start -->\n'
END = '<!-- notes:end -->'


def render(data):
    notes = {}
    for note in data["entries"]:
        note_id = note["id"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", note_id) or note_id in notes:
            raise ValueError(f"Invalid or duplicate note ID: {note_id!r}")
        if not all(isinstance(note[k], str) and note[k].strip() for k in ("title", "body")):
            raise ValueError(f"Empty or invalid title/body: {note_id!r}")
        notes[note_id] = note

    featured = data["featured"]
    if len(featured) != min(3, len(notes)) or len(set(featured)) != len(featured) or not set(featured) <= notes.keys():
        raise ValueError("Select up to three distinct existing note IDs as featured")

    def section(ids, heading_id, heading, modifier=""):
        articles = []
        for note_id in ids:
            note = notes[note_id]
            title = escape(note["title"], quote=False)
            body = escape(note["body"], quote=False)
            if modifier:
                articles.append(f'<article class="card" data-note-id="{note_id}"><h3>{title}</h3><p>{body}</p></article>')
            else:
                articles.append(f'<details data-note-id="{note_id}"><summary>{title}</summary><p>{body}</p></details>')
        if not articles:
            return ""
        section_heading = f'<h2 id="{heading_id}">{heading}</h2>'
        other_count = len(notes) - len(featured)
        if modifier and other_count:
            section_heading = f'<div class="notes-heading">{section_heading}<a href="#more-notes">ほかの{other_count}本 <span aria-hidden="true">↓</span></a></div>'
        return "\n".join([
            f'<section class="notes-group{modifier}" aria-labelledby="{heading_id}">',
            section_heading, f'<div class="{"notes" if modifier else "notes-index"}">',
            *articles, '</div>', '</section>', '',
        ])

    return section(featured, "featured-notes", "いま気になるメモ", " notes-featured") + section(
        [note_id for note_id in notes if note_id not in featured], "more-notes", "ほかの書き置き",
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if the generated HTML is stale")
    args = parser.parse_args()
    page = ROOT / "notes/index.html"
    current = page.read_text(encoding="utf-8")
    if current.count(START) != 1 or current.count(END) != 1:
        raise ValueError("Expected exactly one generated notes region")
    shell, rest = current.split(START)
    _, tail = rest.split(END)
    data = json.loads((ROOT / "notes/index.json").read_text(encoding="utf-8"))
    generated = shell + START + render(data) + END + tail
    if args.check:
        if generated != current:
            parser.exit(1, "notes/index.html is stale; run python3 scripts/render_notes.py\n")
    elif generated != current:
        page.write_text(generated, encoding="utf-8")


if __name__ == "__main__":
    main()
