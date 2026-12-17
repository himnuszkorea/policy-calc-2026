#!/usr/bin/env python3
"""프로덕션 빌드 — 검증 → sitemap.xml 생성 → dist/ 조립.

    python3 tools/build.py
    SITE_URL=https://himnuszkorea.github.io/policy-calc-2027 python3 tools/build.py

검증 항목
  1) 모든 HTML 의 필수 메타(제목·설명·canonical·og:url·h1·viewport·lang)
  2) 내부 링크·스크립트·스타일 경로가 실제 파일로 이어지는지
  3) HTML 태그 짝이 맞는지
  4) JSON-LD 가 올바른 JSON 인지
  5) app.js 가 찾는 id 가 페이지에 실제로 있는지
  6) 사이트맵에 페이지가 빠짐없이 들어갔는지
실패가 있으면 종료코드 1 로 끝나고 dist 를 만들지 않는다.
"""
import html.parser
import json
import os
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_SITE_URL = "https://himnuszkorea.github.io/policy-calc-2027"
SITE_URL = (os.environ.get("SITE_URL") or DEFAULT_SITE_URL).rstrip("/")
# 사이트맵 lastmod — 페이지 내용(머리 메타 포함)을 실제로 고친 날. 바꿀 때 사이트맵만 올리지 말고 이 값을 함께 올린다.
TODAY = "2026-12-18"

PAGES = [
    ("/", "index.html", "1.0"),
    ("/calc/youth-savings/", "calc/youth-savings/index.html", "0.9"),
    ("/calc/child-allowance/", "calc/child-allowance/index.html", "0.9"),
    ("/calc/child-birth/", "calc/child-birth/index.html", "1.0"),
    ("/calc/parental-leave/", "calc/parental-leave/index.html", "0.8"),
    ("/calc/youth-rent/", "calc/youth-rent/index.html", "0.9"),
    ("/calc/insurance/", "calc/insurance/index.html", "0.8"),
    ("/calc/minimum-wage/", "calc/minimum-wage/index.html", "1.0"),
    ("/calc/child-fund/", "calc/child-fund/index.html", "0.9"),
    ("/privacy/", "privacy/index.html", "0.3"),
]

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
SKIP_DIRS = {"dist", "tools", ".git"}

errors = []
warnings = []
outside = []  # 저장소 밖 상대 링크(포털 루트) — 배포 후 같은 호스트 안에서 유효


def err(msg):
    errors.append(msg)


class TagChecker(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.problems = []

    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            self.stack.append((tag, self.getpos()[0]))

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack:
            self.problems.append(f"</{tag}> 가 여는 태그 없이 나옴 ({self.getpos()[0]}행)")
            return
        open_tag, line = self.stack.pop()
        if open_tag != tag:
            self.problems.append(f"<{open_tag}>({line}행) 안에서 </{tag}> 로 닫힘 ({self.getpos()[0]}행)")


def check_html(path):
    text = path.read_text(encoding="utf-8")
    rel = path.relative_to(ROOT).as_posix()
    first = text.lstrip()[:20].lower()
    if not first.startswith("<!doctype html>"):
        err(f"{rel}: <!doctype html> 로 시작하지 않음")
    for needle, label in [
        ('<html lang="ko"', "lang=ko"),
        ('name="viewport"', "viewport"),
        ('<title>', "title"),
        ('name="description"', "description"),
        ('rel="canonical"', "canonical"),
        ('property="og:url"', "og:url"),
        ("<h1", "h1"),
    ]:
        if needle not in text:
            err(f"{rel}: {label} 없음")

    if text.count("<h1") != 1:
        err(f"{rel}: h1 이 {text.count('<h1')}개 (1개여야 함)")

    title = re.search(r"<title>(.*?)</title>", text, re.S)
    if title and not (20 <= len(title.group(1).strip()) <= 70):
        warnings.append(f"{rel}: title 길이 {len(title.group(1).strip())}자 (권장 20~70)")

    desc = re.search(r'<meta name="description" content="(.*?)">', text, re.S)
    if desc and not (60 <= len(desc.group(1)) <= 160):
        warnings.append(f"{rel}: description 길이 {len(desc.group(1))}자 (권장 60~160)")

    # JSON-LD
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
        try:
            json.loads(block)
        except json.JSONDecodeError as exc:
            err(f"{rel}: JSON-LD 오류 — {exc}")

    # 태그 짝
    checker = TagChecker()
    checker.feed(text)
    for p in checker.problems:
        err(f"{rel}: {p}")
    for tag, line in checker.stack:
        if tag not in ("p", "li"):
            err(f"{rel}: <{tag}>({line}행) 가 닫히지 않음")

    # 내부 링크
    attrs = re.findall(r'(?:href|src)="([^"]+)"', text)
    for url in attrs:
        if url.startswith(("http://", "https://", "//", "mailto:", "#", "data:")) or "__SITE_URL__" in url:
            continue
        target = url.split("#")[0].split("?")[0]
        if not target:
            continue
        if target.startswith("/"):
            resolved = ROOT / target.lstrip("/")
        else:
            resolved = (path.parent / target).resolve()
        if target.endswith("/"):
            resolved = resolved / "index.html"
        if ROOT not in resolved.parents:
            # 저장소 밖(같은 호스트의 포털 루트)을 가리키는 상대 링크 — 배포 트리 밖이라 파일로 검사하지 않는다.
            # 2026-12-16: 바닥글 「산재맵·다른 도구」가 이 경우다(홈 ../ · privacy ../../ · calc/*/ ../../../).
            outside.append(f"{rel}: {url}")
            continue
        if not resolved.exists():
            err(f"{rel}: 링크 대상 없음 → {url}")
    return text


def collect_files():
    files = []
    for p in sorted(ROOT.rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(ROOT)
        if rel.parts and rel.parts[0] in SKIP_DIRS:
            continue
        if p.name.startswith("."):
            continue
        files.append(p)
    return files


def build_sitemap(base):
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for url, _, prio in PAGES:
        lines.append(f"  <url><loc>{base}{url}</loc><lastmod>{TODAY}</lastmod>"
                     f"<changefreq>monthly</changefreq><priority>{prio}</priority></url>")
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


def main():
    html_files = [p for p in collect_files() if p.suffix == ".html"]
    pages_found = {p.relative_to(ROOT).as_posix() for p in html_files}

    for _, rel, _ in PAGES:
        if rel not in pages_found:
            err(f"사이트맵에 등록된 페이지 파일이 없음: {rel}")
    for p in pages_found:
        if p not in [rel for _, rel, _ in PAGES]:
            warnings.append(f"사이트맵에 없는 HTML: {p}")

    texts = {}
    for p in html_files:
        texts[p.relative_to(ROOT).as_posix()] = check_html(p)

    # 계산기 8종 BreadcrumbList JSON-LD: 홈 → 2027 제도 계산기 → 계산기 (3단계, 각 item 은 canonical 주소)
    portal_root = DEFAULT_SITE_URL.rsplit("/policy-calc-2027", 1)[0] + "/"
    for url, rel, _ in PAGES:
        if not rel.startswith("calc/"):
            continue
        text = texts.get(rel, "")
        blocks = []
        for raw in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S):
            try:
                blocks.append(json.loads(raw))
            except json.JSONDecodeError:
                pass
        crumbs = [b for b in blocks if isinstance(b, dict) and b.get("@type") == "BreadcrumbList"]
        if len(crumbs) != 1:
            err(f"{rel}: BreadcrumbList JSON-LD 가 {len(crumbs)}개 (1개여야 함)")
            continue
        items = crumbs[0].get("itemListElement") or []
        expect = [(1, portal_root), (2, DEFAULT_SITE_URL + "/"), (3, DEFAULT_SITE_URL + url)]
        if len(items) != 3:
            err(f"{rel}: BreadcrumbList 항목이 {len(items)}개 (3개여야 함)")
            continue
        for it, (pos, item_url) in zip(items, expect):
            if it.get("position") != pos or it.get("item") != item_url or not str(it.get("name", "")).strip():
                err(f"{rel}: BreadcrumbList {pos}번 항목이 어긋남 — {it}")

    # app.js 가 찾는 id 존재 여부
    app_js = (ROOT / "assets" / "app.js").read_text(encoding="utf-8")
    ids = set(re.findall(r"\$\('([A-Za-z0-9_-]+)'\)", app_js))
    all_ids = set()
    for text in texts.values():
        all_ids.update(re.findall(r'id="([^"]+)"', text))
    for i in sorted(ids - all_ids):
        err(f"app.js 가 찾는 id 가 어느 페이지에도 없음: #{i}")

    # core.js 가 로드되는지
    for rel, text in texts.items():
        if 'data-calc=' in text and "assets/core.js" not in text:
            err(f"{rel}: core.js 스크립트가 없음")

    # 저장소 루트는 기본 주소 기준으로 두고(그대로 배포 가능), dist 는 SITE_URL 기준으로 만든다.
    root_sitemap = build_sitemap(DEFAULT_SITE_URL)
    sitemap = build_sitemap(SITE_URL)
    (ROOT / "sitemap.xml").write_text(root_sitemap, encoding="utf-8")
    robots = "User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % DEFAULT_SITE_URL
    (ROOT / "robots.txt").write_text(robots, encoding="utf-8")

    print(f"페이지 {len(html_files)}개 · 사이트맵 URL {len(PAGES)}개")
    for w in warnings:
        print("  경고: " + w)
    if outside:
        print(f"  (참고) 저장소 밖 포털 루트 링크 {len(outside)}건 — 같은 호스트 내부 링크(배포 후 유효)")
    if errors:
        print("\n빌드 실패:")
        for e in errors:
            print("  ✗ " + e)
        sys.exit(1)
    print("  ✓ HTML 메타·링크·태그·JSON-LD 검증 통과")

    # dist 조립
    dist = ROOT / "dist"
    if dist.exists():
        shutil.rmtree(dist)
    copied = 0
    for p in collect_files():
        rel = p.relative_to(ROOT)
        if rel.parts and rel.parts[0] == "dist":
            continue
        if p.suffix == ".md":  # 문서는 배포물에 넣지 않는다
            continue
        dest = dist / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        if p.suffix in (".html", ".txt", ".xml", ".json", ".js", ".css"):
            body = (p.read_text(encoding="utf-8")
                    .replace("__SITE_URL__", SITE_URL)
                    .replace(DEFAULT_SITE_URL, SITE_URL))
            dest.write_text(body, encoding="utf-8")
        else:
            shutil.copy2(p, dest)
        copied += 1
    (dist / "sitemap.xml").write_text(sitemap, encoding="utf-8")
    (dist / "robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n" % SITE_URL, encoding="utf-8")

    leftover = [p.relative_to(dist).as_posix() for p in dist.rglob("*")
                if p.is_file() and p.suffix in (".html", ".xml", ".txt")
                and ("__SITE_URL__" in p.read_text(encoding="utf-8")
                     or (SITE_URL != DEFAULT_SITE_URL and DEFAULT_SITE_URL in p.read_text(encoding="utf-8")))]
    if leftover:
        err("dist 에 치환되지 않은 __SITE_URL__ 가 남음: " + ", ".join(leftover))
        sys.exit(1)

    size = sum(p.stat().st_size for p in dist.rglob("*") if p.is_file())
    print(f"  ✓ dist/ 생성 — 파일 {copied}개, {size / 1024:.1f} KB, SITE_URL={SITE_URL}")
    print("빌드 성공")


if __name__ == "__main__":
    main()
