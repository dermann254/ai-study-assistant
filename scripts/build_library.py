#!/usr/bin/env python3
"""Build the library data from study materials directory.

Scans the study materials folder for PDFs and companion audio,
generates data/library.json with source metadata.
"""

import json
import os
import sys
from pathlib import Path

MATERIALS_DIR = Path(__file__).resolve().parent.parent / "study materials"
OUTPUT = Path(__file__).resolve().parent.parent / "data" / "library.json"


def build_library():
    sources = []
    if not MATERIALS_DIR.exists():
        print(f"Materials directory not found: {MATERIALS_DIR}", file=sys.stderr)
        # Write an empty library so the app doesn't crash.
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        OUTPUT.write_text(json.dumps({"sources": [], "generatedAt": ""}, indent=2))
        return

    order = 0
    for pdf_path in sorted(MATERIALS_DIR.rglob("*.pdf")):
        order += 1
        stat = pdf_path.stat()
        source_id = pdf_path.stem.lower().replace(" ", "-")
        source = {
            "id": source_id,
            "title": pdf_path.stem,
            "level": "ALL",
            "kind": "coursebook",
            "status": "ready",
            "pageCount": 1,
            "topicCount": 1,
            "file": pdf_path.name,
            "fileSize": stat.st_size,
            "order": order,
            "badges": [],
            "topics": [
                {
                    "id": f"{source_id}-ch-1",
                    "title": pdf_path.stem,
                    "preview": "",
                    "text": "",
                    "pageStart": 1,
                    "pageEnd": 1,
                }
            ],
            "audio": None,
            "cover": None,
        }
        # Look for companion audio folder alongside the PDF.
        audio_dir = pdf_path.parent / f"{pdf_path.stem} audio"
        if not audio_dir.exists():
            audio_dir = pdf_path.parent / f"{pdf_path.stem}_audio"
        if audio_dir.exists() and audio_dir.is_dir():
            audio_files = sorted(
                f for f in audio_dir.iterdir()
                if f.suffix.lower() in {".mp3", ".wav", ".ogg", ".m4a", ".aac"}
            )
            if audio_files:
                source["audio"] = {
                    "folder": audio_dir.name,
                    "trackCount": len(audio_files),
                    "playableCount": len(audio_files),
                }
        sources.append(source)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    library = {
        "sources": sources,
        "generatedAt": "",
    }
    OUTPUT.write_text(json.dumps(library, indent=2))
    print(f"Built library with {len(sources)} sources -> {OUTPUT}")


if __name__ == "__main__":
    build_library()
