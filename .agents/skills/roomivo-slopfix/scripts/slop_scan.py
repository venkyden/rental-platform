#!/usr/bin/env python3
"""Slopfix-style baseline scan of a repository. Stdlib only, read-only.

Reports:
  1. Code lines (non-blank, non-comment) per language and in total.
  2. Duplicated blocks: windows of N normalised lines that appear in more than one place.
  3. Oversized files (default > 250 code lines).
  4. Hand-rolled helpers defined more than once (same function name in several files).

Usage: python3 slop_scan.py <repo> [--window 8] [--max-lines 250] [--json out.json]
"""
import argparse
import hashlib
import json
import os
import re
import sys
from collections import defaultdict

LANGS = {
    ".py": "Python", ".ts": "TypeScript", ".tsx": "TSX", ".js": "JavaScript",
    ".jsx": "JSX", ".css": "CSS", ".scss": "CSS", ".sql": "SQL", ".sh": "Shell",
}
LINE_COMMENT = {"Python": "#", "Shell": "#", "SQL": "--"}
SKIP_DIRS = {
    ".git", "node_modules", ".next", "dist", "build", "__pycache__", ".venv", "venv",
    "coverage", ".pytest_cache", "graphify-out", "archive", "migrations", "versions", ".turbo",
}
SKIP_FILE = re.compile(r"(\.min\.|\.d\.ts$|lock|generated|\.map$)")
FUNC_DEF = re.compile(
    r"^\s*(?:export\s+)?(?:async\s+)?(?:def|function)\s+([A-Za-z_]\w*)"
    r"|^\s*(?:export\s+)?const\s+([A-Za-z_]\w*)\s*=\s*(?:async\s*)?\(",
)
TRIVIAL = re.compile(
    r"^[\s{}()\[\];,]*$|^(return|pass|else:?|try:|finally:|\}\s*else\s*\{)$"
    r"|^['\"]?[\w.-]+['\"]?\s*:\s*S,?$"  # key: "string" lines in dictionaries / i18n tables
    r"|^S\s*:\s*S,?$|^S,?$|^import .* from S;?$|^from \S+ import"
)
# Component-local handler names are expected to repeat across React files.
LOCAL_NAME = re.compile(r"^(handle[A-Z]|on[A-Z]|fetcher$|main$|_set$)")


def code_lines(text, lang):
    """Yield (line_no, stripped) for non-blank, non-comment lines."""
    in_block = False
    in_doc = None
    lc = LINE_COMMENT.get(lang, "//")
    for i, raw in enumerate(text.splitlines(), 1):
        s = raw.strip()
        if not s:
            continue
        if lang == "Python":
            if in_doc:
                if in_doc in s:
                    in_doc = None
                continue
            for q in ('"""', "'''"):
                if s.startswith(q):
                    if s.count(q) == 1 or s == q:
                        in_doc = q
                    break
            else:
                q = None
            if q:
                continue
        elif lang not in LINE_COMMENT:
            if in_block:
                if "*/" in s:
                    in_block = False
                continue
            if s.startswith("/*"):
                in_block = "*/" not in s
                continue
            if s.startswith("{/*") and s.endswith("*/}"):
                continue
        if s.startswith(lc):
            continue
        yield i, s


def normalise(s):
    s = re.sub(r"(['\"`]).*?\1", "S", s)  # string literals
    s = re.sub(r"\b\d+(\.\d+)?\b", "N", s)  # numbers
    return re.sub(r"\s+", " ", s)


def scan(root, window, max_lines):
    totals = defaultdict(int)
    files = {}
    blocks = defaultdict(list)
    defs = defaultdict(set)
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in SKIP_DIRS and not d.startswith(".")]
        for fn in fns:
            ext = os.path.splitext(fn)[1]
            lang = LANGS.get(ext)
            if not lang or SKIP_FILE.search(fn):
                continue
            path = os.path.join(dp, fn)
            rel = os.path.relpath(path, root)
            try:
                text = open(path, encoding="utf-8", errors="ignore").read()
            except OSError:
                continue
            lines = list(code_lines(text, lang))
            files[rel] = (lang, len(lines))
            totals[lang] += len(lines)
            norm = [(n, normalise(s)) for n, s in lines]
            for k in range(len(norm) - window + 1):
                chunk = [x[1] for x in norm[k:k + window]]
                if sum(1 for c in chunk if not TRIVIAL.match(c)) < window * 0.75:
                    continue
                h = hashlib.sha1("\n".join(chunk).encode()).hexdigest()
                blocks[h].append((rel, norm[k][0]))
            for _, s in lines:
                m = FUNC_DEF.match(s)
                if m:
                    name = m.group(1) or m.group(2)
                    if len(name) > 3 and not name.startswith(("test", "Test", "__")) and not LOCAL_NAME.match(name):
                        defs[name].add(rel)

    # Duplicate blocks: keep blocks seen in 2+ distinct places, merge overlapping windows.
    dup_lines = defaultdict(set)
    groups = []
    for h, locs in blocks.items():
        uniq = sorted(set(locs))
        if len(uniq) < 2:
            continue
        groups.append(uniq)
        for rel, start in uniq[1:]:  # first occurrence is the keeper
            dup_lines[rel].update(range(start, start + window))
    dup_total = sum(len(v) for v in dup_lines.values())

    # Collapse groups by file pair for reporting.
    pairs = defaultdict(int)
    for g in groups:
        key = tuple(sorted({rel for rel, _ in g}))
        pairs[key] += 1

    total = sum(totals.values())
    return {
        "total_code_lines": total,
        "by_language": dict(sorted(totals.items(), key=lambda x: -x[1])),
        "files_scanned": len(files),
        "duplicate_lines_estimate": dup_total,
        "duplicate_share": round(dup_total / total, 3) if total else 0,
        "top_duplicate_file_sets": [
            {"files": list(k), "shared_windows": v}
            for k, v in sorted(pairs.items(), key=lambda x: -x[1])[:15]
        ],
        "oversized_files": sorted(
            ({"file": f, "lang": l, "code_lines": n} for f, (l, n) in files.items() if n > max_lines),
            key=lambda x: -x["code_lines"],
        ),
        "functions_defined_in_multiple_files": {
            k: sorted(v) for k, v in sorted(defs.items(), key=lambda x: -len(x[1])) if len(v) > 1
        },
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("repo")
    ap.add_argument("--window", type=int, default=8)
    ap.add_argument("--max-lines", type=int, default=250)
    ap.add_argument("--json")
    ap.add_argument("--check", metavar="BASELINE_JSON",
                    help="CI guard: exit 1 if duplication rose >0.5 pt or a new file crossed --max-lines")
    a = ap.parse_args()
    r = scan(a.repo, a.window, a.max_lines)
    if a.check:
        base = json.load(open(a.check))
        old_big = {f["file"] for f in base["oversized_files"]}
        new_big = [f for f in r["oversized_files"] if f["file"] not in old_big]
        dup_rise = r["duplicate_share"] - base["duplicate_share"]
        ok = dup_rise <= 0.005 and not new_big
        print(f"duplication {base['duplicate_share']:.1%} -> {r['duplicate_share']:.1%}; "
              f"new oversized files: {[f['file'] for f in new_big] or 'none'}")
        print("slop guard: PASS" if ok else "slop guard: FAIL")
        return 0 if ok else 1
    if a.json:
        with open(a.json, "w") as f:
            json.dump(r, f, indent=2)
    print(f"Code lines (non-blank, non-comment): {r['total_code_lines']:,} in {r['files_scanned']} files")
    for lang, n in r["by_language"].items():
        print(f"  {lang:<11} {n:>8,}")
    print(f"Duplicated lines (estimate): {r['duplicate_lines_estimate']:,} ({r['duplicate_share']:.1%})")
    print("Top duplicate file sets:")
    for g in r["top_duplicate_file_sets"][:10]:
        print(f"  {g['shared_windows']:>4} windows  {' | '.join(g['files'][:4])}")
    print(f"Oversized files (> {a.max_lines} code lines): {len(r['oversized_files'])}")
    for f in r["oversized_files"][:15]:
        print(f"  {f['code_lines']:>6}  {f['file']}")
    multi = r["functions_defined_in_multiple_files"]
    print(f"Functions defined in 2+ files: {len(multi)}")
    for k, v in list(multi.items())[:15]:
        print(f"  {k} ×{len(v)}: {', '.join(v[:3])}{' …' if len(v) > 3 else ''}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
