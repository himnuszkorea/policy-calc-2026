/*
 * 계산 로직 검증 — 공식 예시·법령 수치와 대조한다.
 * 실행: python3 tools/test.py   (assets/core.js 를 먼저 읽은 뒤 이 파일을 실행)
 * 실패가 하나라도 있으면 0이 아닌 코드로 끝난다.
 */
(function () {
  'use strict';
  var core = (typeof globalThis !== 'undefined' ? globalThis : this).PolicyCalc2026;
  var log = (typeof __log === 'function') ? __log : function (s) { console.log(s); };
  var pass = 0, fail = 0, failures = [];

  function ok(name, cond, detail) {
    if (cond) { pass++; log('  ✓ ' + name); }
    else { fail++; failures.push(name + (detail ? ' — ' + detail : '')); log('  ✗ ' + name + (detail ? ' — ' + detail : '')); }
  }
  function eq(name, actual, expected, tol) {
    var t = tol == null ? 0 : tol;
    var diff = Math.abs(actual - expected);
    ok(name, diff <= t, 'actual=' + actual + ' expected=' + expected + ' diff=' + diff);
  }
  function section(t) { log('\n[' + t + ']'); }

  if (!core) throw new Error('PolicyCalc2026 을 찾을 수 없습니다 — core.js 를 먼저 실행해야 합니다.');

  /* ── 1. 기준 중위소득 — 기본 2027년, 연도 지정 시 2026년 ── */
  section('2027 기준 중위소득 (보건복지부고시 제2026-157호, +6.70%)');
  eq('1인가구', core.medianIncome(1), 2736042);
  eq('2인가구', core.medianIncome(2), 4480645);
  eq('3인가구', core.medianIncome(3), 5718091);
  eq('4인가구', core.medianIncome(4), 6929885);
  eq('5인가구', core.medianIncome(5), 8063019);
  eq('6인가구', core.medianIncome(6), 9129201);
  eq('7인가구', core.medianIncome(7), 10152665);
  eq('8인가구(+1,023,464)', core.medianIncome(8), 11176129);
  eq('1인가구 중위 60%', Math.round(core.medianIncome(1) * 0.6), 1641625);
  eq('연도 지정 2026 · 1인가구', core.medianIncome(1, 2026), 2564238);
  eq('연도 지정 2026 · 4인가구', core.medianIncome(4, 2026), 6494738);
  eq('연도 지정 2026 · 8인가구', core.medianIncome(8, 2026), 10474348);
  eq('2027/2026 상승률 6.70%', Math.round((core.medianIncome(4) / core.medianIncome(4, 2026) - 1) * 10000) / 100, 6.7, 0.01);

  /* ── 2. 청년미래적금 2026년 기준 — 금융위원회 공식 예시 재현 ── */
  section('청년미래적금 2026년 기준 (금융위 보도자료 예시 대조)');
  var ysBase = { regime: '2026', age: 30, militaryYears: 0, annualSalary: 30000000, householdSize: 1, householdMonthlyIncome: 2000000, monthlyDeposit: 500000, annualRate: 7 };
  function ys(extra) { var o = {}; for (var k in ysBase) o[k] = ysBase[k]; for (var j in extra) o[j] = extra[j]; return core.youthSavings(o); }

  var ysGeneral = ys({ type: 'general' });
  eq('일반형 기여금 총액 = 108만원', ysGeneral.govTotal, 1080000);
  eq('일반형 이자 ≈ 202만원(공식 예시)', ysGeneral.interestTotal, 2020000, 30000);
  eq('일반형 만기 ≈ 2,110만원(공식 예시)', ysGeneral.total, 21100000, 110000);
  ok('일반형 기여금 6%', ysGeneral.contributionRate === 6, 'rate=' + ysGeneral.contributionRate);

  var ysPref = ys({ type: 'sme', monthlyDeposit: 500000, annualRate: 8 });
  eq('우대형 기여금 총액 = 216만원', ysPref.govTotal, 2160000);
  eq('우대형 이자 ≈ 239만원(공식 예시, 8%)', ysPref.interestTotal, 2390000, 30000);
  eq('우대형 만기 ≈ 2,255만원(공식 예시)', ysPref.total, 22550000, 110000);

  var ysHigh = ys({ annualSalary: 70000000, annualRate: 5 });
  eq('총급여 7,000만원 → 기여금 0(비과세만)', ysHigh.govTotal, 0);
  ok('총급여 7,000만원 → 가입 가능(비과세만)', ysHigh.eligible === true);

  ok('총급여 8,000만원 → 가입 불가', ys({ annualSalary: 80000000 }).eligible === false);
  ok('만 35세·병역 2년 → 만 33세로 인정', ys({ age: 35, militaryYears: 2 }).eligible === true);
  ok('가구소득 200% 초과 → 가입 불가', ys({ householdSize: 2, householdMonthlyIncome: 10000000 }).eligible === false);
  eq('중소기업 재직·총급여 4,000만원 → 일반형 6%', ys({ type: 'sme', annualSalary: 40000000 }).contributionRate, 6);
  eq('중소기업 신규 취업·총급여 5,000만원 → 우대형 12%', ys({ type: 'smeNew', annualSalary: 50000000 }).contributionRate, 12);
  eq('소상공인 매출 2억 → 일반형 6%', ys({ type: 'smallBiz', revenue: 200000000 }).contributionRate, 6);
  eq('소상공인 매출 8,000만·가구 150% 이내 → 우대형 12%', ys({ type: 'smallBiz', revenue: 80000000 }).contributionRate, 12);
  eq('단리 적금 이자 50만·7%×36개월', ysGeneral.interestDeposit, 1942500);
  eq('기여금 이자(기본 5% 단리, 일반형 3만원)', ysGeneral.interestGov, 83250);
  ok('2026년 기준 표기', ys({}).regime === '2026', 'regime=' + ys({}).regime);

  /* ── 3. 청년미래적금 2027년 개편 확정 (2026-12-02 국회 의결 · 금융위 2026-12-03 보도자료) ── */
  section('청년미래적금 2027년 개편 확정 (기본값)');
  function ys27(extra) {
    var o = {};
    for (var k in ysBase) o[k] = ysBase[k];
    for (var j in extra) o[j] = extra[j];
    o.regime = '2027';
    return core.youthSavings(o);
  }

  ok('기본 계산이 2027 체제', core.youthSavings({ age: 30, annualSalary: 30000000, householdSize: 1, householdMonthlyIncome: 2000000, monthlyDeposit: 500000, annualRate: 7 }).regime === '2027');
  eq('2027 일반형 기여금 6% 유지', ys27({ type: 'general' }).contributionRate, 6);
  eq('2027 일반형 기여금 총액 108만원', ys27({ type: 'general' }).govTotal, 1080000);
  ok('2027 총급여 8,000만원도 가입 가능(소득요건 폐지)', ys27({ annualSalary: 80000000 }).eligible === true);
  eq('2027 총급여 8,000만원 → 기여금 6%', ys27({ annualSalary: 80000000 }).contributionRate, 6);
  ok('2027 가구소득 200% 초과도 가입 가능', ys27({ householdSize: 2, householdMonthlyIncome: 10000000 }).eligible === true);
  ok('2027 나이 요건은 그대로', ys27({ age: 40 }).eligible === false);

  var ys27Pref = ys27({ type: 'sme' });
  eq('2027 우대형 15%', ys27Pref.contributionRate, 15);
  eq('2027 우대형 기여금 월 최대 7.5만원', ys27Pref.govMonthly, 75000);
  eq('2027 우대형 기여금 총액 = 270만원', ys27Pref.govTotal, 2700000);
  eq('2027 우대형 기여금 이자(기본 5% 단리)', ys27Pref.interestGov, 208125);
  eq('2027 우대형 만기 수령액', ys27Pref.total, 22850625);
  eq('2027 우대형은 소득요건 유지(총급여 4,000만 → 6%)', ys27({ type: 'sme', annualSalary: 40000000 }).contributionRate, 6);
  eq('2027 소상공인 매출 8,000만 → 15%', ys27({ type: 'smallBiz', revenue: 80000000 }).contributionRate, 15);
  eq('2027 중소기업 신규 취업·총급여 5,000만 → 15%', ys27({ type: 'smeNew', annualSalary: 50000000 }).contributionRate, 15);

  var ys27Local = ys27({ type: 'localSme' });
  eq('2027 지방 중소기업 트랙 25%', ys27Local.contributionRate, 25);
  eq('2027 지방 중소기업 기여금 월 12.5만원', ys27Local.govMonthly, 125000);
  eq('2027 지방 중소기업 기여금 총액 = 450만원', ys27Local.govTotal, 4500000);
  eq('2027 지방 중소기업 만기 수령액', ys27Local.total, 24789375);

  eq('2026년 12% → 2027년 15% 기여금 차이 54만원', ys27({ type: 'sme' }).govTotal - ys({ type: 'sme' }).govTotal, 540000);
  eq('2026년 기준 우대형은 12% 그대로', ys({ type: 'sme' }).contributionRate, 12);
  eq('2026년 선택 시 지방 중소기업은 중소기업 재직자 기준 12%', ys({ type: 'localSme' }).contributionRate, 12);

  /* ── 4. 아동수당 2027 (만 10세 미만) ── */
  section('아동수당 2027 (만 10세 미만)');
  eq('수도권 1자녀 월액', core.childAllowance({ birthYear: 2019, region: 'metro', count: 1 }).monthly, 100000);
  eq('비수도권 월액', core.childAllowance({ birthYear: 2019, region: 'nonmetro', count: 1 }).monthly, 105000);
  eq('인구감소 우대 월액', core.childAllowance({ birthYear: 2019, region: 'pref', count: 1 }).monthly, 110000);
  eq('인구감소 특별 월액', core.childAllowance({ birthYear: 2019, region: 'special', count: 1 }).monthly, 120000);
  eq('특별 + 지역사랑상품권 월액', core.childAllowance({ birthYear: 2019, region: 'special', count: 1, voucher: true }).monthly, 130000);
  eq('수도권 3자녀 월액', core.childAllowance({ birthYear: 2019, region: 'metro', count: 3 }).monthly, 300000);
  eq('수도권 3자녀 연액', core.childAllowance({ birthYear: 2019, region: 'metro', count: 3 }).annual, 3600000);
  ok('2018년생(만 9세) 지급 대상', core.childAllowance({ birthYear: 2018 }).eligible === true);
  ok('2017년생 특례 대상', core.childAllowance({ birthYear: 2017 }).eligible === true);
  ok('2017년생은 나이(만 10세)와 별개로 특례', core.childAllowance({ birthYear: 2017 }).special === true);
  ok('2016년생은 2027년 대상 아님', core.childAllowance({ birthYear: 2016 }).eligible === false);
  ok('2028년생 방어', core.childAllowance({ birthYear: 2028 }).eligible === false);
  eq('2027년 지급 연령 상한 10세', core.childAllowance({ birthYear: 2019 }).ageLimit, 10);
  eq('2026년 지정 시 상한 9세', core.childAllowance({ year: 2026, birthYear: 2019 }).ageLimit, 9);
  ok('2026년 기준 2016년생은 대상 아님', core.childAllowance({ year: 2026, birthYear: 2016 }).eligible === false);

  /* ── 5. 아동수당 지역 목록 ── */
  section('아동수당 추가지급 지역 목록');
  var cnt = { nonmetro: 0, pref: 0, special: 0 };
  for (var i = 0; i < core.regions.length; i++) cnt[core.regions[i][2]] += 1;
  eq('비수도권 78개', cnt.nonmetro, 78);
  eq('인구감소 우대 49개', cnt.pref, 49);
  eq('인구감소 특별 40개', cnt.special, 40);
  eq('전체 167개', core.regions.length, 167);
  ok('구례군 = 특별', (core.findRegion('전남', '구례군') || {}).cat === 'special');
  ok('전주시 = 비수도권', (core.findRegion('전북', '전주시') || {}).cat === 'nonmetro');
  ok('강화군 = 우대(수도권 인구감소)', (core.findRegion('인천', '강화군') || {}).cat === 'pref');

  /* ── 6. 육아휴직급여 2027 ── */
  section('육아휴직급여 2027');
  var plGeneral = core.parentalLeavePay({ monthlyWage: 3000000, months: 12, mode: 'general' });
  eq('통상 300만·12개월 총액 = 2,310만원', plGeneral.total, 23100000);
  eq('1개월차 상한 250만원', plGeneral.rows[0].amount, 2500000);
  eq('4개월차 상한 200만원', plGeneral.rows[3].amount, 2000000);
  eq('7개월차 80% 상한 160만원', plGeneral.rows[6].amount, 1600000);
  eq('한부모 · 첫 3개월 상한 300만원 총액 = 2,460만원', core.parentalLeavePay({ monthlyWage: 3000000, months: 12, mode: 'single' }).total, 24600000);
  var plBoth = core.parentalLeavePay({ monthlyWage: 4000000, months: 12, mode: 'both', commonMonths: 6 });
  eq('6+6 통상 400만 · 첫 6개월 상한 합계 1,950만원', plBoth.rows.slice(0, 6).reduce(function (s, r) { return s + r.amount; }, 0), 19500000);
  eq('6+6 3개월차 상한 300만원', plBoth.rows[2].amount, 3000000);
  eq('6+6 6개월차 상한 450만원(통상 500만)', core.parentalLeavePay({ monthlyWage: 5000000, months: 6, mode: 'both', commonMonths: 6 }).rows[5].amount, 4500000);
  eq('6+6 7개월차부터 160만원', plBoth.rows[6].amount, 1600000);
  eq('공통 3개월만 인정 시 4개월차 200만원', core.parentalLeavePay({ monthlyWage: 4000000, months: 6, mode: 'both', commonMonths: 3 }).rows[3].amount, 2000000);
  eq('통상임금 50만원 → 하한 70만원', core.parentalLeavePay({ monthlyWage: 500000, months: 1, mode: 'general' }).rows[0].amount, 700000);
  ok('특고·프리랜서 육아수당 150만원 추진 안내', plGeneral.notes.join(' ').indexOf('월 150만원') >= 0);

  /* ── 7. 육아기 근로시간 단축급여 ── */
  section('육아기 근로시간 단축급여');
  eq('주40→30, 통상 220만 (고용노동부 예시)', core.shortenPay({ monthlyWage: 2200000, beforeHours: 40, afterHours: 30 }).amount, 550000);
  eq('주40→20, 통상 400만', core.shortenPay({ monthlyWage: 4000000, beforeHours: 40, afterHours: 20 }).amount, 1025000);
  eq('주40→15, 통상 400만 (월 상한)', core.shortenPay({ monthlyWage: 4000000, beforeHours: 40, afterHours: 15 }).amount, 1225000);

  /* ── 8. 청년월세 지원 2027 (2027년 기준 중위소득) ── */
  section('청년월세 지원 2027');
  var yrPass = core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentSize: 4, parentIncome: 5000000, parentAssets: 300000000, monthlyRent: 350000 });
  ok('요건 충족', yrPass.passed === true);
  eq('2027년 기준 적용', yrPass.year, 2027);
  eq('월 지원액(월세 35만 → 20만 상한)', yrPass.monthly, 200000);
  eq('총 지원액 480만원', yrPass.total, 4800000);
  eq('청년가구 소득평가액(30% 공제)', yrPass.youthEval, 1400000);
  eq('1인 가구 중위 60% = 1,641,625원', yrPass.youthLimit, 1641625);
  eq('월세 12만 → 실제 월세만 지원', core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentSize: 4, parentIncome: 5000000, parentAssets: 300000000, monthlyRent: 120000 }).monthly, 120000);
  ok('청년가구 소득 초과 → 탈락', core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2800000, youthAssets: 10000000, parentSize: 4, parentIncome: 5000000, parentAssets: 300000000, monthlyRent: 350000 }).passed === false);
  ok('만 36세(군 복무 없음) → 나이 요건 탈락', core.youthRent({ birthYear: 1991, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).passed === false);
  ok('만 37세 + 군 복무 3년 → 만 34세로 인정되어 통과', core.youthRent({ birthYear: 1990, militaryYears: 3, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).passed === true);
  ok('만 30세 + 원가구 면제 → 통과', core.youthRent({ birthYear: 1997, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).passed === true);
  ok('재산 초과 → 탈락', core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 150000000, parentExempt: true, monthlyRent: 350000 }).passed === false);
  ok('18세(2027년 신규)도 신청 가능', core.youthRent({ birthYear: 2009, youthSize: 1, youthIncome: 1000000, youthAssets: 5000000, parentExempt: true, monthlyRent: 350000 }).passed === true);
  eq('2026년 기준 1인 중위 60% = 1,538,543원', core.youthRent({ year: 2026, birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).youthLimit, 1538543);
  ok('2026년 기준 만 36세 → 탈락', core.youthRent({ year: 2026, birthYear: 1990, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).passed === false);

  /* ── 9. 4대보험료 (2025 · 2026 · 2027년 1월) ── */
  section('4대보험료 (근로자 부담)');
  var ins300 = core.insurance({ monthlyPay: 3000000 });
  eq('연금 300만×4.75%', ins300.y2026.pension, 142500);
  eq('건강보험 300만×3.595%', ins300.y2026.health, 107850);
  eq('장기요양 = 건보료×13.14%', ins300.y2026.ltc, 14171);
  eq('고용보험 300만×0.9%', ins300.y2026.employ, 27000);
  eq('2026 근로자 부담 합계', ins300.y2026.total, 291521);
  eq('2025 근로자 부담 합계', ins300.y2025.total, 282122);
  eq('2025→2026 증가액', ins300.diff, 9399);
  eq('평균급여 369만 인상분 ≈ 1.1만원', core.insurance({ monthlyPay: 3690000 }).diff, 11570, 200);
  eq('국민연금 상한 659만 적용', core.insurance({ monthlyPay: 10000000 }).y2026.pension, 313025);

  var ins27 = core.insurance({ monthlyPay: 3000000 });
  eq('연금 300만×5.0%', ins27.y2027.pension, 150000);
  eq('건강보험 300만×3.595%(동결)', ins27.y2027.health, 107850);
  eq('장기요양 = 건보료×13.90%', ins27.y2027.ltc, 14991);
  eq('고용보험 300만×0.9%(유지)', ins27.y2027.employ, 27000);
  eq('2027년 1월 근로자 부담 합계', ins27.y2027.total, 299841);
  eq('2026→2027 증가액', ins27.diffNext, 8320);
  eq('2025→2026 증가액(기존 계산 유지)', ins27.diff, 9399);
  eq('2027 국민연금 상한 659만 적용', core.insurance({ monthlyPay: 10000000 }).y2027.pension, 329500);
  eq('2027 요율 합계(근로자)', ins27.y2027.rateSum, 9.9948, 0.0001);
  eq('2026 요율 합계(근로자)', ins27.y2026.rateSum, 9.7174, 0.0001);

  /* ── 10. 아이맞이지원금 · 아동기본수당 (2027.7 신설) ── */
  section('아이맞이지원금 · 아동기본수당');
  var cbFirst = core.childBirth({ order: 'first', area: 'standard', timing: 'h2' });
  eq('첫째 일반지역 아이맞이지원금 1,000만원', cbFirst.fund.total, 10000000);
  eq('분기별 4회 1회당 250만원', cbFirst.fund.perInstallment, 2500000);
  eq('4회 합계 = 지원금 총액', cbFirst.fund.schedule.reduce(function (s, r) { return s + r.amount; }, 0), 10000000);
  eq('첫째 일반지역 아동기본수당 월 20만원', cbFirst.allowance.monthly, 200000);
  eq('현금 10만 + 상품권 등 10만', cbFirst.allowance.cash + cbFirst.allowance.voucher, 200000);
  eq('13세까지 156개월 합계 3,120만원', cbFirst.allowance.total13, 31200000);

  eq('둘째 일반지역 1,200만원', core.childBirth({ order: 'second' }).fund.total, 12000000);
  eq('둘째 지방우대 1,700만원', core.childBirth({ order: 'second', area: 'pref' }).fund.total, 17000000);
  var cbThird = core.childBirth({ order: 'third', area: 'pref' });
  eq('셋째 이상 지방우대 2,000만원', cbThird.fund.total, 20000000);
  eq('셋째 이상 기본 1,500만원', cbThird.fund.base, 15000000);
  eq('지방우대 추가 500만원', cbThird.fund.prefAdd, 5000000);
  eq('지방우대 아동기본수당 월 30만원', cbThird.allowance.monthly, 300000);
  eq('분기별 1회당 500만원', cbThird.fund.perInstallment, 5000000);

  var cbCare = core.childBirth({ order: 'first', homeCare: true });
  eq('0~1세 가정보육 시 월 50만원', cbCare.allowance.monthly, 500000);
  eq('가정보육 추가 30만원', cbCare.allowance.homeCareAdd, 300000);
  eq('13세까지 합계 3,840만원(추가 24개월)', cbCare.allowance.total13, 38400000);

  var cbH1 = core.childBirth({ order: 'first', timing: 'h1' });
  ok('2027년 1~6월생은 정산 대상', cbH1.settle.needed === true);
  ok('정산 안내에 차액 문구', cbH1.settle.lines.join(' ').indexOf('차액') >= 0);
  ok('정산 일정은 7월 이후 시작', cbH1.fund.schedule[0].when.indexOf('7월') >= 0);
  ok('7월 이후 출생은 정산 불필요', core.childBirth({ timing: 'h2' }).settle.needed === false);
  ok('미확정 고지(지방우대 고시)', cbThird.notes.join(' ').indexOf('공고 전') >= 0);
  ok('미확정 고지(시행 법령)', cbThird.notes.join(' ').indexOf('시행 법령') >= 0);

  /* ── 11. 2027 최저임금 · 주휴수당 · 실수령액 ── */
  section('2027 최저임금 · 주휴수당 · 실수령액');
  var mw = core.minimumWage({});
  eq('시급 10,700원', mw.hourly, 10700);
  eq('1일 8시간 일급 85,600원', mw.dailyPay, 85600);
  eq('주 40시간 주휴 8시간', mw.holidayHours, 8);
  eq('주휴수당 주 85,600원', mw.weeklyHolidayPay, 85600);
  eq('월 209시간 환산', mw.monthlyHours, 209);
  eq('월 세전 2,236,300원', mw.monthlyBase, 2236300);
  eq('국민연금 5.0%', mw.insurance.pension, 111815);
  eq('건강보험 3.595%', mw.insurance.health, 80395);
  eq('장기요양 건보료의 13.90%', mw.insurance.ltc, 11175);
  eq('고용보험 0.9%', mw.insurance.employ, 20127);
  eq('4대보험 합계 223,512원', mw.insurance.total, 223512);
  eq('예상 월 실수령액 2,012,788원', mw.net, 2012788);
  eq('2026년 월 환산 2,156,880원', mw.prevMonthly, 2156880);
  eq('2026년 대비 증가액 79,420원', mw.diff, 79420);
  eq('2026년 대비 상승률 3.68%', Math.round(mw.diffRate * 10000) / 100, 3.68, 0.01);

  var mwPart = core.minimumWage({ dailyHours: 4, weeklyDays: 5 });
  eq('주 20시간 주휴 4시간', mwPart.holidayHours, 4);
  eq('주 20시간 월 104시간', mwPart.monthlyHours, 104);
  eq('주 20시간 월 세전 1,112,800원', mwPart.monthlyBase, 1112800);
  var mwShort = core.minimumWage({ dailyHours: 2, weeklyDays: 5 });
  ok('주 10시간은 주휴수당 없음', mwShort.holidayEligible === false);
  eq('주 10시간 주휴수당 0원', mwShort.weeklyHolidayPay, 0);
  eq('주 10시간 월 43시간', mwShort.monthlyHours, 43);
  var mwMeal = core.minimumWage({ monthlyMeal: 200000 });
  eq('식대 20만원 반영 시 세전 +20만원', mwMeal.gross, 2436300);
  eq('비과세 식대 20만원은 4대보험 보수 제외 — 보험료 그대로', mwMeal.insurance.total, 223512);
  eq('식대 20만원 실수령액 2,212,788원', mwMeal.net, 2212788);
  var mwMeal30 = core.minimumWage({ monthlyMeal: 300000 });
  eq('식대 30만원 → 초과 10만원만 보수 산입(2,336,300원)', mwMeal30.insPay, 2336300);
  eq('식대 30만원 4대보험 합계 233,507원', mwMeal30.insurance.total, 233507);
  ok('고용보험 인상 추진 안내', mw.notes.join(' ').indexOf('1.0%') >= 0);
  ok('주휴수당 제외 선택', core.minimumWage({ holidayPay: false }).includeHoliday === false);
  ok('소득세 제외 명시', mw.notes.join(' ').indexOf('소득세') >= 0);

  /* ── 12. 우리아이자립펀드 ── */
  section('우리아이자립펀드 (2027년 하반기 출시 예정)');
  var cf = core.childFund({ birthYear: 2026, birthMonth: 9, householdSize: 3, householdIncome: 3000000, annualDeposit: 500000, annualRate: 5 });
  ok('2026년 9월생은 대상', cf.bornAfter === true);
  eq('3인 가구 월 300만 → 중위 52.5%', Math.round(cf.incomePct * 1000) / 10, 52.5, 0.1);
  ok('50% 초과~100% 이하 → 1:2 매칭', cf.tier === 'match2', 'tier=' + cf.tier);
  eq('부모 50만 → 정부 100만', cf.govAnnual, 1000000);
  eq('2026년생 적립 18년(2027~2044)', cf.years, 18);
  eq('부모 납입 누적 900만원', cf.parentTotal, 9000000);
  eq('정부지원 누적 1,800만원', cf.govTotal, 18000000);
  eq('만 18세 예상 적립액(연 5%)', cf.balance, 42198577);
  eq('비과세 절세액(15.4%)', cf.taxSaving, 2340581);

  var cfFlat = core.childFund({ birthYear: 2026, birthMonth: 10, householdSize: 1, householdIncome: 1300000, annualDeposit: 0 });
  ok('중위 50% 이하 → 정액', cfFlat.tier === 'flat');
  eq('납입 0원이어도 정부 120만원', cfFlat.govAnnual, 1200000);
  eq('정액 누적 2,160만원', cfFlat.govTotal, 21600000);

  var cfOne = core.childFund({ birthYear: 2026, birthMonth: 10, householdSize: 1, householdIncome: 3000000, annualDeposit: 1000000 });
  ok('중위 100% 초과~150% 이하 → 1:1', cfOne.tier === 'match1');
  eq('부모 100만 → 정부 100만', cfOne.govAnnual, 1000000);

  var cfNone = core.childFund({ birthYear: 2026, birthMonth: 8, householdSize: 1, householdIncome: 1000000, annualDeposit: 1000000 });
  ok('2026년 8월 이전 출생은 재정지원 제외', cfNone.tier === 'none');
  eq('지원금 0원(비과세만)', cfNone.govAnnual, 0);
  ok('초과 150% 이상도 제외', core.childFund({ birthYear: 2026, birthMonth: 10, householdSize: 1, householdIncome: 5000000, annualDeposit: 1000000 }).tier === 'none');
  var cfBig = core.childFund({ birthYear: 2026, birthMonth: 10, householdSize: 1, householdIncome: 2000000, annualDeposit: 5000000 });
  ok('1:2 매칭 상한 100만원', cfBig.govAnnual === 1000000);
  eq('연 한도 200만원 — 부모 500만 입력 → 100만으로', cfBig.deposit, 1000000);
  ok('한도 초과 표시', cfBig.depositCapped === true);
  eq('연간 합계 200만원', cfBig.yearlyTotal, 2000000);
  var cfFlatMax = core.childFund({ birthYear: 2027, birthMonth: 1, householdSize: 1, householdIncome: 1300000, annualDeposit: 3000000 });
  eq('정액 구간 부모 최대 80만원', cfFlatMax.deposit, 800000);
  eq('2027년생 0세 가입 최대 19년', cfFlatMax.years, 19);
  eq('재정지원 없어도 연 200만원 한도', core.childFund({ birthYear: 2026, birthMonth: 8, householdSize: 1, householdIncome: 1000000, annualDeposit: 5000000 }).deposit, 2000000);
  ok('한도 미만 입력은 그대로', cf.depositCapped === false && cf.deposit === 500000);
  ok('출시 전 고지', cf.notes.join(' ').indexOf('출시 예정') >= 0);

  /* ── 결과 ── */
  log('\n──────────────────────────────');
  log('통과 ' + pass + ' · 실패 ' + fail);
  if (fail) {
    log('\n실패 목록:\n - ' + failures.join('\n - '));
    throw new Error('검증 실패 ' + fail + '건');
  }
  log('모든 검증 통과');
})();
