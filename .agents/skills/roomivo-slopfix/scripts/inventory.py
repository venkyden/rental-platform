#!/usr/bin/env python3
"""Write the behaviour inventory (regression checklist) for a FastAPI + Next.js repo.

Lists every API endpoint (FastAPI router decorators, with router prefix when declared)
and every Next.js app-router page, as a Markdown checklist to fill in and tick.
Stdlib only, read-only on the repo.

Usage: python3 inventory.py <repo> [--out INVENTORY.md]
"""
import argparse
import os
import re
import sys

ROUTE = re.compile(r"@(\w+)\.(get|post|put|patch|delete)\(\s*['\"]([^'\"]*)['\"]")
PREFIX = re.compile(r"(\w+)\s*=\s*APIRouter\([^)]*prefix\s*=\s*['\"]([^'\"]+)['\"]")
FUNC = re.compile(r"^\s*(?:async\s+)?def\s+(\w+)")
SKIP = {"node_modules", ".next", ".git", "__pycache__", "tests", "tests_integration", "e2e"}


def endpoints(root):
    out = []
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in SKIP and not d.startswith(".")]
        for fn in fns:
            if not fn.endswith(".py"):
                continue
            path = os.path.join(dp, fn)
            lines = open(path, encoding="utf-8", errors="ignore").read().splitlines()
            prefixes = {m.group(1): m.group(2) for m in PREFIX.finditer("\n".join(lines))}
            for i, line in enumerate(lines):
                m = ROUTE.search(line)
                if not m:
                    continue
                handler = next((FUNC.match(l).group(1) for l in lines[i + 1:i + 8] if FUNC.match(l)), "?")
                full = prefixes.get(m.group(1), "") + m.group(3)
                out.append((m.group(2).upper(), full or "/", os.path.relpath(path, root), handler))
    return sorted(out, key=lambda x: (x[2], x[1], x[0]))


def pages(root):
    out = []
    for dp, dns, fns in os.walk(root):
        dns[:] = [d for d in dns if d not in SKIP and not d.startswith(".")]
        if os.sep + "app" not in dp and not dp.endswith("app"):
            continue
        for fn in fns:
            if fn in ("page.tsx", "page.jsx", "page.ts", "page.js"):
                rel = os.path.relpath(dp, root)
                route = rel.split("app", 1)[1] if "app" in rel else rel
                route = re.sub(r"/\([^)]*\)", "", route) or "/"  # drop route groups
                out.append((route, os.path.join(rel, fn)))
    return sorted(out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("repo")
    ap.add_argument("--out", default="INVENTORY.md")
    a = ap.parse_args()
    eps, pgs = endpoints(a.repo), pages(a.repo)
    with open(a.out, "w", encoding="utf-8") as f:
        f.write("# Behaviour inventory (regression checklist)\n\n")
        f.write("Fill in 'Expected behaviour' once, before any cleanup. Tick after each cleanup batch.\n\n")
        f.write(f"## Screens ({len(pgs)})\n\n| ✓ | Route | File | Expected behaviour |\n|---|---|---|---|\n")
        for route, path in pgs:
            f.write(f"| [ ] | `{route}` | `{path}` | |\n")
        f.write(f"\n## API endpoints ({len(eps)})\n\n| ✓ | Method | Path | File | Handler | Expected behaviour |\n|---|---|---|---|---|---|\n")
        for meth, path, rel, h in eps:
            f.write(f"| [ ] | {meth} | `{path}` | `{rel}` | `{h}` | |\n")
    print(f"{len(pgs)} screens, {len(eps)} endpoints -> {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
