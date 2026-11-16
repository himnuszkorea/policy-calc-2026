#!/usr/bin/env python3
"""계산 로직 검증 실행기 — assets/core.js + tools/test.js 를 quickjs 로 돌린다.

    python3 tools/test.py

quickjs 가 없으면 안내를 출력하고 종료한다:  pip3 install quickjs
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CORE = ROOT / "assets" / "core.js"
TEST = ROOT / "tools" / "test.js"

try:
    import quickjs
except ImportError:
    sys.exit("quickjs 가 필요합니다:  pip3 install quickjs")

ctx = quickjs.Context()
ctx.add_callable("__log", lambda s: print(s, flush=True))
ctx.eval(CORE.read_text(encoding="utf-8"))
try:
    ctx.eval(TEST.read_text(encoding="utf-8"))
except quickjs.JSException as exc:
    print(str(exc).strip(), flush=True)
    sys.exit(1)
