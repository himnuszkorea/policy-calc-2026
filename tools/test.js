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

  /* ── 1. 2026 기준 중위소득 (보건복지부 고시 제2025-135호) ── */
  section('2026 기준 중위소득');
  eq('1인가구', core.medianIncome(1), 2564238);
  eq('2인가구', core.medianIncome(2), 4199292);
  eq('3인가구', core.medianIncome(3), 5359036);
  eq('4인가구', core.medianIncome(4), 6494738);
  eq('5인가구', core.medianIncome(5), 7556719);
  eq('6인가구', core.medianIncome(6), 8555952);
  eq('7인가구', core.medianIncome(7), 9515150);
  eq('8인가구(+959,198)', core.medianIncome(8), 10474348);

  /* ── 2. 청년미래적금 — 금융위원회 공식 예시 재현 ── */
  section('청년미래적금 (금융위 보도자료 예시 대조)');
  var ysBase = { age: 30, militaryYears: 0, annualSalary: 30000000, householdSize: 1, householdMonthlyIncome: 2000000, monthlyDeposit: 500000, annualRate: 7 };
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

  /* ── 3. 아동수당 (2026 개정) ── */
  section('아동수당 2026');
  eq('수도권 1자녀 월액', core.childAllowance({ birthYear: 2019, region: 'metro', count: 1 }).monthly, 100000);
  eq('비수도권 월액', core.childAllowance({ birthYear: 2019, region: 'nonmetro', count: 1 }).monthly, 105000);
  eq('인구감소 우대 월액', core.childAllowance({ birthYear: 2019, region: 'pref', count: 1 }).monthly, 110000);
  eq('인구감소 특별 월액', core.childAllowance({ birthYear: 2019, region: 'special', count: 1 }).monthly, 120000);
  eq('특별 + 지역사랑상품권 월액', core.childAllowance({ birthYear: 2019, region: 'special', count: 1, voucher: true }).monthly, 130000);
  eq('수도권 3자녀 월액', core.childAllowance({ birthYear: 2019, region: 'metro', count: 3 }).monthly, 300000);
  eq('수도권 3자녀 연액', core.childAllowance({ birthYear: 2019, region: 'metro', count: 3 }).annual, 3600000);
  ok('2017년생 특례 대상', core.childAllowance({ birthYear: 2017, region: 'metro' }).eligible === true);
  ok('2016년생은 2026년 대상 아님', core.childAllowance({ birthYear: 2016, region: 'metro' }).eligible === false);
  ok('2026년 이후 출생연도 방어', core.childAllowance({ birthYear: 2027, region: 'metro' }).eligible === false);

  /* ── 4. 아동수당 지역 목록 ── */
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

  /* ── 5. 육아휴직급여 ── */
  section('육아휴직급여 2026');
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

  /* ── 6. 육아기 근로시간 단축급여 ── */
  section('육아기 근로시간 단축급여');
  eq('주40→30, 통상 220만 (고용노동부 예시)', core.shortenPay({ monthlyWage: 2200000, beforeHours: 40, afterHours: 30 }).amount, 550000);
  eq('주40→20, 통상 400만', core.shortenPay({ monthlyWage: 4000000, beforeHours: 40, afterHours: 20 }).amount, 1025000);
  eq('주40→15, 통상 400만 (월 상한)', core.shortenPay({ monthlyWage: 4000000, beforeHours: 40, afterHours: 15 }).amount, 1225000);

  /* ── 7. 청년월세 지원 ── */
  section('청년월세 지원 2026');
  var yrPass = core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentSize: 4, parentIncome: 5000000, parentAssets: 300000000, monthlyRent: 350000 });
  ok('요건 충족', yrPass.passed === true);
  eq('월 지원액(월세 35만 → 20만 상한)', yrPass.monthly, 200000);
  eq('총 지원액 480만원', yrPass.total, 4800000);
  eq('청년가구 소득평가액(30% 공제)', yrPass.youthEval, 1400000);
  eq('월세 12만 → 실제 월세만 지원', core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentSize: 4, parentIncome: 5000000, parentAssets: 300000000, monthlyRent: 120000 }).monthly, 120000);
  ok('청년가구 소득 초과 → 탈락', core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2800000, youthAssets: 10000000, parentSize: 4, parentIncome: 5000000, parentAssets: 300000000, monthlyRent: 350000 }).passed === false);
  ok('만 36세 → 나이 요건 탈락', core.youthRent({ birthYear: 1990, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).passed === false);
  ok('만 30세 + 원가구 면제 → 통과', core.youthRent({ birthYear: 1996, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 }).passed === true);
  ok('재산 초과 → 탈락', core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 150000000, parentExempt: true, monthlyRent: 350000 }).passed === false);

  /* ── 8. 2026 4대보험료 ── */
  section('2026 4대보험료 (근로자 부담)');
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

  /* ── 9. 청년미래적금 2027년 개편 확정 (2026-12-02 국회 의결 · 금융위 2026-12-03 보도자료) ── */
  section('청년미래적금 2027년 개편 확정');
  function ys27(extra) { var o = { regime: '2027' }; for (var k in ysBase) o[k] = ysBase[k]; for (var j in extra) o[j] = extra[j]; return core.youthSavings(o); }

  ok('2027 체제 표기', ys27({}).regime === '2027', 'regime=' + ys27({}).regime);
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

  /* ── 10. 2027년 1월 4대보험료 ── */
  section('2027년 1월 4대보험료 (근로자 부담)');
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

  /* ── 11. 청년월세 2027년 군 복무 연령 상한 연장 ── */
  section('청년월세 2027년 군 복무 연령 연장');
  var yrInfo = core.youthRent({ birthYear: 1999, youthSize: 1, youthIncome: 2000000, youthAssets: 10000000, parentExempt: true, monthlyRent: 350000 });
  eq('2027 군 복무 최대 연장 3세', yrInfo.age2027.militaryMax, 3);
  eq('2027 연령 하한 18세', yrInfo.age2027.from, 18);
  ok('2027 군 복무 연장 안내 문구', yrInfo.notes.join(' ').indexOf('군 복무') >= 0);

  /* ── 결과 ── */
  log('\n──────────────────────────────');
  log('통과 ' + pass + ' · 실패 ' + fail);
  if (fail) {
    log('\n실패 목록:\n - ' + failures.join('\n - '));
    throw new Error('검증 실패 ' + fail + '건');
  }
  log('모든 검증 통과');
})();
