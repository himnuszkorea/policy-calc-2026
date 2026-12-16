#!/usr/bin/env python3
"""화면(HTML) + 스크립트(app.js) 통합 검증 — 브라우저 없이 DOM 을 흉내 내 실행한다.

    python3 tools/domtest.py

각 계산기 페이지의 실제 입력 요소(id·value·selected)를 읽어 가짜 DOM 을 만들고,
core.js + app.js 를 quickjs 로 실행해 결과 영역에 기대한 금액이 그려지는지 확인한다.
"""
import html
import json
import pathlib
import re
import sys

import quickjs

ROOT = pathlib.Path(__file__).resolve().parent.parent
CORE = (ROOT / "assets" / "core.js").read_text(encoding="utf-8")
APP = (ROOT / "assets" / "app.js").read_text(encoding="utf-8")

CASES = [
    ("calc/youth-savings/index.html", ["21,105,750", "1,080,000", "일반형"], {}),
    ("calc/youth-savings/index.html", ["2,700,000", "15%", "2027년 개편 확정 기준"], {"ysType": "sme"}),
    ("calc/youth-savings/index.html", ["2,160,000", "12%", "2026년 기준(1·2차 모집)"], {"ysType": "sme", "ysRegime": "2026"}),
    ("calc/child-allowance/index.html", ["100,000원", "지급 대상", "1,200,000"], {}),
    ("calc/child-allowance/index.html", ["지급 대상 아님", "만 11세"], {"caBirth": "2016"}),
    ("calc/child-allowance/index.html", ["2026년 기준", "지급 대상"], {"caYear": "2026", "caBirth": "2017"}),
    ("calc/child-birth/index.html", ["10,000,000", "2,500,000", "첫째", "200,000", "31,200,000"], {}),
    ("calc/child-birth/index.html", ["20,000,000", "5,000,000", "셋째 이상", "600,000", "54,000,000"],
     {"cbOrder": "third", "cbArea": "pref", "cbHomeCare": True}),
    ("calc/child-birth/index.html", ["차액 정산", "2027년 7월 시행 후 정산"], {"cbTiming": "h1"}),
    ("calc/minimum-wage/index.html", ["2,012,788", "2,236,300", "85,600", "223,512", "주휴수당 적용"], {}),
    ("calc/minimum-wage/index.html", ["1,112,800", "42,800", "주 20시간"], {"mwHours": "4"}),
    ("calc/minimum-wage/index.html", ["주 15시간 미만 · 주휴수당 없음", "460,100"], {"mwHours": "2"}),
    ("calc/child-fund/index.html", ["42,198,577", "1:2 매칭", "1,000,000", "52.5%"], {}),
    ("calc/child-fund/index.html", ["정액 지원(연 120만원)", "33,758,862"], {"cfIncome": "130", "cfDeposit": "0"}),
    ("calc/child-fund/index.html", ["재정지원 없음(비과세만)"], {"cfBirthMonth": "8"}),
    ("calc/parental-leave/index.html", ["23,100,000", "625,000", "프리랜서"], {}),
    ("calc/youth-rent/index.html", ["4,800,000", "요건 충족", "1,641,625"], {}),
    ("calc/youth-rent/index.html", ["요건 미달", "군 복무"], {"yrBirth": "1988"}),
    ("calc/youth-rent/index.html", ["요건 충족", "군 복무 3년 반영", "만 34세"], {"yrBirth": "1990", "yrMilitary": "3"}),
    ("calc/insurance/index.html", ["299,841", "291,521", "282,122", "9,399"], {}),
    ("calc/insurance/index.html", ["2026년 월 근로자 부담 4대보험료", "+9,399"], {"insMode": "prev"}),
]

TAG_RE = re.compile(r"<([a-z0-9]+)\b([^>]*?)>", re.I)


def spec_for(path):
    text = path.read_text(encoding="utf-8")
    spec = {}
    for m in TAG_RE.finditer(text):
        tag, attrs = m.group(1).lower(), m.group(2)
        idm = re.search(r'id="([^"]+)"', attrs)
        if not idm:
            continue
        eid = idm.group(1)
        item = {"tag": tag}
        vm = re.search(r'value="([^"]*)"', attrs)
        if vm:
            item["value"] = html.unescape(vm.group(1))
        if re.search(r"\bchecked\b", attrs):
            item["checked"] = True
        if re.search(r"\bdisabled\b", attrs):
            item["disabled"] = True
        if re.search(r"\bhidden\b", attrs):
            item["hidden"] = True
        if tag == "select":
            block = text[m.end(): text.find("</select>", m.end())]
            opts, sel_idx, idx = [], 0, 0
            for om in re.finditer(r"<option\b([^>]*)>(.*?)</option>", block, re.S | re.I):
                oattrs, label = om.group(1), re.sub(r"<[^>]+>", "", om.group(2)).strip()
                v = re.search(r'value="([^"]*)"', oattrs)
                value = html.unescape(v.group(1)) if v else label
                opts.append({"value": value, "text": label})
                if re.search(r"\bselected\b", oattrs):
                    sel_idx = idx
                idx += 1
            item["options"] = opts
            item["selectedIndex"] = sel_idx
            item["value"] = opts[sel_idx]["value"] if opts else ""
        spec[eid] = item
    return spec


STUB = r"""
var window = this;
var SPEC = __SPEC__;
function El(id) {
  var s = SPEC[id] || {};
  this.id = id;
  this.tagName = (s.tag || 'div').toUpperCase();
  this.value = s.value !== undefined ? s.value : '';
  this.checked = !!s.checked;
  this.disabled = !!s.disabled;
  this.hidden = !!s.hidden;
  this.textContent = '';
  this.innerHTML = '';
  this.style = {};
  this.handlers = {};
  this.selectedIndex = s.selectedIndex || 0;
  var self = this;
  this.options = (s.options || []).map(function (o) { return { value: o.value, text: o.text }; });
  Object.defineProperty(this, 'innerHTML', {
    get: function () { return self._html || ''; },
    set: function (v) {
      self._html = v;
      if (self.tagName === 'SELECT') {
        var re = /<option[^>]*value="([^"]*)"[^>]*>([\s\S]*?)<\/option>/gi, m, opts = [];
        while ((m = re.exec(v))) { opts.push({ value: m[1], text: m[2].replace(/<[^>]+>/g, '').trim() }); }
        if (!opts.length) {
          re = /<option[^>]*>([\s\S]*?)<\/option>/gi;
          while ((m = re.exec(v))) { opts.push({ value: m[1].replace(/<[^>]+>/g, '').trim(), text: m[1].trim() }); }
        }
        self.options = opts;
        self.selectedIndex = 0;
        self.value = opts.length ? opts[0].value : '';
      }
    }
  });
}
El.prototype.addEventListener = function (t, fn) { this.handlers[t] = fn; };
El.prototype.getAttribute = function (n) { return this[n]; };
var __els = {};
var document = {
  body: { getAttribute: function (n) { return n === 'data-calc' ? __CALC__ : null; } },
  getElementById: function (id) {
    if (!__els[id]) __els[id] = new El(id);
    return __els[id];
  }
};
"""


def run_case(rel, expects, overrides=None):
    path = ROOT / rel
    spec = spec_for(path)
    for eid, value in (overrides or {}).items():
        if eid not in spec:
            raise AssertionError(f"{rel}: 화면에 없는 요소 #{eid} 를 바꾸려고 했습니다")
        if isinstance(value, bool):
            spec[eid]["checked"] = value
        else:
            spec[eid]["value"] = value
    calc = re.search(r'<body data-calc="([^"]+)"', path.read_text(encoding="utf-8")).group(1)
    ctx = quickjs.Context()
    ctx.add_callable("__log", lambda s: None)
    stub = STUB.replace("__SPEC__", json.dumps(spec, ensure_ascii=False)).replace("__CALC__", json.dumps(calc))
    ctx.eval(stub)
    ctx.eval("var module = undefined;")
    ctx.eval(CORE)
    ctx.eval(APP)

    # 결과 영역의 HTML 을 모은다
    htmls = []
    for eid in ["ysResult", "caResult", "plResult", "shResult", "yrResult", "insResult", "cbResult", "mwResult", "cfResult"]:
        try:
            htmls.append(ctx.eval("document.getElementById('%s').innerHTML" % eid) or "")
        except quickjs.JSException:
            pass
    body = "\n".join(htmls)
    problems = [e for e in expects if e not in body]
    return body, problems


def main():
    failed = 0
    for rel, expects, overrides in CASES:
        try:
            body, problems = run_case(rel, expects, overrides)
        except quickjs.JSException as exc:
            print(f"✗ {rel}: JS 오류 — {str(exc)[:400]}")
            failed += 1
            continue
        if len(body) < 300:
            print(f"✗ {rel}: 결과 영역이 비었습니다 ({len(body)}자)")
            failed += 1
            continue
        if problems:
            print(f"✗ {rel}: 기대값 없음 → {problems}")
            failed += 1
            continue
        label = ' [' + ', '.join(f'{k}={v}' for k, v in overrides.items()) + ']' if overrides else ''
        print(f"✓ {rel}{label}: 결과 {len(body):,}자 · 기대값 {len(expects)}개 확인")
    if failed:
        sys.exit(1)
    print("화면 통합 검증 통과")


if __name__ == "__main__":
    main()
