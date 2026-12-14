/*
 * 2027 제도 계산기 — 계산 핵심 (순수 함수, DOM 의존 없음)
 * 브라우저에서는 window.PolicyCalc2026, Node에서는 module.exports 로 쓴다.
 * (전역 이름은 기존 페이지·테스트와의 호환을 위해 PolicyCalc2026 을 그대로 쓴다.)
 * 모든 기준값에는 근거(공식 출처)를 주석으로 붙였다. 기준일: 2026-12-14
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.PolicyCalc2026 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var YEAR = 2027;
  var PREV_YEAR = 2026;
  var WON = function (n) { return Math.round(n); };

  /* ── 2027년 기준 중위소득 (보건복지부고시 제2026-157호, 2027.1.1. 시행, 2026년 대비 +6.70%) ── */
  var MEDIAN_2027 = { 1: 2736042, 2: 4480645, 3: 5718091, 4: 6929885, 5: 8063019, 6: 9129201, 7: 10152665 };
  var MEDIAN_STEP_2027 = 1023464; /* 8인 이상 1인 증가분 */

  /* ── 2026년 기준 중위소득 (보건복지부 고시 제2025-135호, 2026.1.1. 시행) — 연도를 지정하면 계속 쓴다 ── */
  var MEDIAN_2026 = { 1: 2564238, 2: 4199292, 3: 5359036, 4: 6494738, 5: 7556719, 6: 8555952, 7: 9515150 };
  var MEDIAN_STEP_2026 = 959198; /* 8인 이상 1인 증가분 */

  /* 기본은 2027년 기준. medianIncome(크기, 2026) 처럼 연도를 지정하면 2026년 기준을 돌려준다. */
  function medianIncome(size, year) {
    var n = Math.max(1, Math.min(20, Math.floor(size || 1)));
    var y = Number(year || YEAR);
    if (y <= 2026) {
      if (n <= 7) return MEDIAN_2026[n];
      return MEDIAN_2026[7] + (n - 7) * MEDIAN_STEP_2026;
    }
    if (n <= 7) return MEDIAN_2027[n];
    return MEDIAN_2027[7] + (n - 7) * MEDIAN_STEP_2027;
  }

  /* ══════════════════════════════════════════════════════════
   * 1. 청년미래적금 (2026 신설 → 2027 개편 확정)
   * 근거: 금융위원회 보도자료 2026-04-23 / 2026-06-22 / 2026-09-16·30,
   *       「2027회계연도 금융위원회 소관 예산 9.6조원 수준 확정」(2026-12-03, fsc.go.kr/no010101/88308)
   *  - 만 19~34세(병역 최대 6년 미산입), 월 최대 50만원, 3년 만기 자유적립식
   *  - 2026년(1·2차 모집): 일반형 6%·우대형 12%, 이자소득 비과세
   *  - 가입: 총급여 7,500만원(종합소득 6,300만원) 이하 또는 연매출 3억원 이하 소상공인
   *          + 가구 중위소득 200% 이하(맞벌이 2인가구 250%)
   *  - 우대형: 중소기업 재직(총급여 3,600만/종합 2,600만 이하, 가구 150% 이하),
   *            연매출 1억원 이하 소상공인(가구 150% 이하), 중소기업 신규 취업자(일반형 소득기준)
   *  - 총급여 6,000만원 초과~7,500만원 이하: 기여금 없이 비과세만
   *  - 2027년 개편(2026-12-02 국회 본회의 의결·확정, 2026년 기존 가입자 소급은 2027년 1분기):
   *      · 일반형(6%) 개인·가구소득 요건 전면 폐지 — 희망하는 만 19~34세 청년 누구나
   *      · 우대형 12% → 15%(월 최대 7.5만원), 소득요건은 2026년 기준 유지
   *      · 지방 중소기업 우대트랙 신설 — 본인 납입액의 25%(월 최대 12.5만원)
   *  - 이자 관례(금융위 예시 재현): 납입금은 월 단위 단리, 기여금은 기본금리 5% 단리
   * ══════════════════════════════════════════════════════════ */
  var YS = {
    months: 36,
    maxMonthly: 500000,
    minMonthly: 1000,
    baseRate: 0.05,
    incomeCap: 75000000,
    contributionIncomeCap: 60000000,
    householdCap: 2.0,
    smeIncomeCap: 36000000,
    smeHouseholdCap: 1.5,
    smallBizRevenueCap: 300000000,
    smallBizPreferredRevenueCap: 100000000,
    /* 2027년 개편 확정 기준(2026-12-03 금융위 보도자료) */
    r2027: { general: 6, preferred: 15, localSme: 25, baseRate: 0.05 }
  };

  function youthSavings(o) {
    o = o || {};
    var regime = o.regime === '2026' ? '2026' : '2027';      /* 2027 = 개편 확정 기준(기본), 2026 = 1·2차 모집 기준 */
    var isNext = regime === '2027';
    var baseYear = isNext ? 2027 : 2026;                      /* 가구 소득 기준 중위소득 연도 */
    var age = Number(o.age || 0);
    var military = Math.min(6, Math.max(0, Number(o.militaryYears || 0)));
    var effAge = age - military;
    var type = o.type || 'general'; /* general | sme | smeNew | smallBiz | localSme(2027 신설) */
    if (!isNext && type === 'localSme') type = 'sme'; /* 2026년에는 지방 트랙이 없어 중소기업 재직자 기준으로 본다 */
    var salary = Number(o.annualSalary || 0);
    var revenue = Number(o.revenue || 0);
    var houseSize = Number(o.householdSize || 1);
    var houseIncome = Number(o.householdMonthlyIncome || 0);
    var dual = !!o.dualIncome && houseSize === 2;
    var rate = Number(o.monthlyDeposit || 0);
    var annualRate = Number(o.annualRate || 0) / 100;

    var householdPct = houseIncome > 0 ? houseIncome / medianIncome(houseSize, baseYear) : null;
    var checks = [];

    var eligibleAge = effAge >= 19 && effAge <= 34;
    checks.push({
      ok: eligibleAge,
      label: '나이',
      detail: eligibleAge
        ? '만 ' + effAge + '세' + (military ? ' (병역 ' + military + '년 차감)' : '') + ' — 만 19~34세'
        : '만 ' + effAge + '세 — 만 19~34세여야 가입할 수 있습니다' + (military ? ' (병역 ' + military + '년 차감)' : '')
    });

    var incomeOk;
    var incomeText;
    var generalNoReq = isNext && type === 'general';   /* 2027: 일반형 소득요건 전면 폐지 */
    var localSme = isNext && type === 'localSme';      /* 2027: 지방 중소기업 우대트랙 */
    if (generalNoReq) {
      incomeOk = true;
      incomeText = '2027년부터 일반형은 개인 소득요건이 없습니다 — 만 19~34세면 가입';
    } else if (localSme) {
      incomeOk = true;
      incomeText = '지방 중소기업 트랙 — 소득·재직 확인 방법은 2027년 모집공고에서 확정됩니다';
    } else if (type === 'smallBiz') {
      incomeOk = revenue > 0 && revenue <= YS.smallBizRevenueCap;
      incomeText = '연매출 ' + wonShort(revenue) + ' — 소상공인 3억원 이하';
    } else {
      incomeOk = salary > 0 && salary <= YS.incomeCap;
      incomeText = '총급여 ' + wonShort(salary) + ' — 7,500만원 이하';
    }
    checks.push({ ok: incomeOk, label: '개인 소득', detail: incomeText });

    var houseCap = dual ? YS.householdCap * 1.25 : YS.householdCap;
    var houseOk = householdPct === null ? null : householdPct <= houseCap + 1e-9;
    if (generalNoReq || localSme) houseOk = true;
    checks.push({
      ok: houseOk,
      label: '가구 소득',
      detail: generalNoReq
        ? '2027년부터 가구 소득요건 없음' + (householdPct === null ? '' : ' (입력값 중위 ' + (householdPct * 100).toFixed(1) + '%)')
        : localSme
        ? '지방 중소기업 트랙 — 가구 소득요건은 2027년 모집공고에서 확정됩니다'
        : householdPct === null
        ? '가구 월소득을 입력하면 중위소득 ' + pctText(houseCap) + ' 기준을 확인합니다'
        : '중위소득 ' + (householdPct * 100).toFixed(1) + '% — 기준 ' + pctText(houseCap) +
          ' (월 ' + comma(Math.round(medianIncome(houseSize, baseYear) * houseCap)) + '원 이하)' + (dual ? ' · 맞벌이 2인가구' : '')
    });

    /* 기여금 비율 판정 */
    var contributionRate = 0;
    var typeName = '기여금 없음(비과세만)';
    var reason = '';
    var smeCap = dual ? YS.smeHouseholdCap * 1.25 : YS.smeHouseholdCap;
    var prefRate = isNext ? YS.r2027.preferred : 12;
    var generalRate = isNext ? YS.r2027.general : 6;

    if (!eligibleAge) {
      contributionRate = 0;
      typeName = '가입 대상 아님';
      reason = '나이 요건을 충족하지 않습니다.';
    } else if (isNext) {
      /* ── 2027년 개편 확정 기준 (2026-12-02 국회 본회의 의결) ── */
      if (type === 'localSme') {
        contributionRate = YS.r2027.localSme; typeName = '지방 중소기업 우대';
        reason = '지방(비수도권) 중소기업 재직 청년 트랙 — 납입액의 25%(월 최대 12.5만원). 소재지·재직 확인 방법은 2027년 모집공고에서 확정됩니다.';
      } else if (type === 'sme' && salary <= YS.smeIncomeCap && householdPct !== null && householdPct <= smeCap + 1e-9) {
        contributionRate = prefRate; typeName = '우대형';
        reason = '중소기업 재직자 우대형(총급여 3,600만원 이하·가구 중위 ' + pctText(smeCap) + ' 이하) — 2027년 기여금 15%';
      } else if (type === 'smallBiz' && revenue <= YS.smallBizPreferredRevenueCap && householdPct !== null && householdPct <= smeCap + 1e-9) {
        contributionRate = prefRate; typeName = '우대형';
        reason = '소상공인 우대형(연매출 1억원 이하·가구 중위 ' + pctText(smeCap) + ' 이하) — 2027년 기여금 15%';
      } else if (type === 'smeNew' && salary <= YS.contributionIncomeCap && householdPct !== null && householdPct <= houseCap + 1e-9) {
        contributionRate = prefRate; typeName = '우대형';
        reason = '중소기업 신규 취업자 우대형(일반형 소득기준 충족) — 2027년 기여금 15%';
      } else {
        contributionRate = generalRate; typeName = '일반형';
        reason = '2027년부터 일반형의 개인·가구 소득요건이 폐지되어 누구나 6% 기여금으로 가입할 수 있습니다. 우대형(15%)은 중소기업 재직·신규 취업·소상공인 요건을 함께 충족해야 합니다.';
      }
    } else if (!incomeOk || houseOk === false) {
      contributionRate = 0;
      typeName = '가입 대상 아님';
      reason = !incomeOk ? '개인 소득·매출 요건을 충족하지 않습니다.'
        : '가구 소득이 기준 중위소득 ' + pctText(houseCap) + '을 넘습니다.';
    } else if (type === 'sme' && salary <= YS.smeIncomeCap && householdPct !== null && householdPct <= smeCap + 1e-9) {
      contributionRate = 12; typeName = '우대형';
      reason = '중소기업 재직자 우대형(총급여 3,600만원 이하·가구 중위 ' + pctText(smeCap) + ' 이하)';
    } else if (type === 'smallBiz' && revenue <= YS.smallBizPreferredRevenueCap && householdPct !== null && householdPct <= smeCap + 1e-9) {
      contributionRate = 12; typeName = '우대형';
      reason = '소상공인 우대형(연매출 1억원 이하·가구 중위 ' + pctText(smeCap) + ' 이하)';
    } else if (type === 'smeNew' && salary <= YS.contributionIncomeCap && householdPct !== null && householdPct <= houseCap + 1e-9) {
      contributionRate = 12; typeName = '우대형';
      reason = '중소기업 신규 취업자 우대형(일반형 소득기준 충족)';
    } else if (householdPct === null) {
      contributionRate = null;
      typeName = '가구 소득 확인 필요';
      reason = '가구 월소득을 입력해야 기여금 비율을 정할 수 있습니다.';
    } else if (salary > YS.contributionIncomeCap && type !== 'smallBiz') {
      contributionRate = 0; typeName = '기여금 없음(비과세만)';
      reason = '총급여 6,000만원 초과~7,500만원 이하 구간은 이자소득 비과세만 적용됩니다.';
    } else if (type === 'smallBiz' && revenue > YS.smallBizRevenueCap) {
      contributionRate = salary > 0 && salary <= YS.contributionIncomeCap ? 6 : 0;
      typeName = contributionRate ? '일반형' : '가입 대상 아님';
      reason = contributionRate
        ? '연매출 3억원을 넘지만 종합소득 기준으로 일반형(6%)에 해당합니다.'
        : '연매출 3억원 초과·소득 확인 불가로 가입 요건을 확인해야 합니다.';
    } else if (salary <= YS.contributionIncomeCap || (type === 'smallBiz' && revenue <= YS.smallBizRevenueCap)) {
      contributionRate = 6; typeName = '일반형';
      reason = '일반형(총급여 6,000만원 이하 또는 연매출 3억원 이하·가구 중위 ' + pctText(houseCap) + ' 이하)';
    } else {
      contributionRate = 0; typeName = '기여금 없음(비과세만)';
      reason = '기여금 대상 소득 기준을 넘어 이자소득 비과세만 적용됩니다.';
    }

    /* 만기 계산 */
    var monthly = Math.min(YS.maxMonthly, Math.max(0, rate || 0));
    var n = YS.months;
    var factor = (n * (n + 1)) / 2; /* 666 */
    var principal = monthly * n;
    var govMonthly = contributionRate ? monthly * contributionRate / 100 : 0;
    var govTotal = govMonthly * n;
    var interestDeposit = monthly * (annualRate / 12) * factor;
    var interestGov = govMonthly * (YS.baseRate / 12) * factor;
    var interestTotal = interestDeposit + interestGov;
    var total = principal + govTotal + interestTotal;
    var taxFreeSaving = interestTotal * 0.154; /* 이자소득세 14% + 지방소득세 1.4% */
    var effectiveRate = principal > 0 ? (total - principal) / principal : 0;

    return {
      year: YEAR,
      regime: regime,
      regimeName: isNext ? '2027년 개편 확정 기준' : '2026년 기준(1·2차 모집)',
      eligible: contributionRate !== null && eligibleAge && incomeOk && houseOk !== false,
      contributionRate: contributionRate,
      typeName: typeName,
      reason: reason,
      checks: checks,
      householdPct: householdPct,
      householdCapPct: houseCap * 100,
      monthly: monthly,
      months: n,
      principal: WON(principal),
      govMonthly: WON(govMonthly),
      govMonthlyMax: contributionRate ? WON(YS.maxMonthly * contributionRate / 100) : 0,
      govTotal: WON(govTotal),
      interestDeposit: WON(interestDeposit),
      interestGov: WON(interestGov),
      interestTotal: WON(interestTotal),
      taxFreeSaving: WON(taxFreeSaving),
      total: WON(total),
      effectiveRate: effectiveRate,
      warnings: [
        '우대형은 가입 후 만기 한 달 전까지 중소기업 29개월 이상 재직(이직 2회 이내)해야 유지됩니다.',
        '금리는 3년 고정 기본 5%에 은행별 우대 2~3%p가 붙습니다. 우대조건은 취급기관마다 다릅니다.',
        isNext
          ? '2027년 개편은 2026년 12월 2일 국회 본회의에서 확정되었습니다. 2026년 기존 가입자의 상향 기여금은 2027년 1분기에 소급 지급되며, 3차 모집 일정과 우대형 15%·지방 중소기업 25%의 세부 요건은 아직 공고 전입니다.'
          : '2027년 개편(일반형 소득요건 폐지·우대형 15%·지방 중소기업 25%)은 12월 2일 국회에서 확정되어 2027년 1분기부터 소급 적용됩니다. 위 계산은 2026년 기준입니다.'
      ]
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 2. 아동수당 (2027 기준 · 만 10세 미만)
   * 근거: 아동수당법(법률 제21489호, 2026.3.20. 공포) · 시행령(2026.3.27. 시행)
   *       보건복지부 보도자료 2026-03-01 / 2026-04-23 / 정책브리핑 2026-03-30
   *  - 2027년 지급 대상: 만 10세 미만(2018년생 이후, 2017년생은 2026~2029년 계속 지급 특례)
   *  - 2026년 지급 대상은 만 9세 미만 — o.year = 2026 으로 계산
   *  - 기본 월 10만원 + 지역 추가: 비수도권 5천원, 인구감소지역 우대 1만원, 특별 2만원
   *  - 인구감소지역에서 지역사랑상품권으로 받으면 월 1만원 추가
   *  - 2030년 만 13세 미만까지 매년 한 살씩 확대
   * ══════════════════════════════════════════════════════════ */
  var CA = {
    base: 100000,
    region: {
      metro: { add: 0, name: '수도권', monthly: 100000 },
      nonmetro: { add: 5000, name: '비수도권', monthly: 105000 },
      pref: { add: 10000, name: '인구감소지역(우대)', monthly: 110000 },
      special: { add: 20000, name: '인구감소지역(특별)', monthly: 120000 }
    },
    voucherAdd: 10000,
    ageLimit: { 2026: 9, 2027: 10 },          /* 연도별 지급 연령 상한(만 나이 미만) */
    specialYears: [2017]                       /* 2017년생 특례: 2026~2029년 계속 지급 */
  };

  function childAllowance(o) {
    o = o || {};
    var year = Number(o.year || 0) === 2026 ? 2026 : 2027;
    var ageLimit = CA.ageLimit[year];
    var minBirthYear = year - (ageLimit - 1);   /* 2027년: 2018년생부터, 2026년: 2017년생부터 */
    var birthYear = Number(o.birthYear || 0);
    var region = CA.region[o.region] ? o.region : 'metro';
    var count = Math.max(1, Math.min(10, Number(o.count || 1)));
    var voucher = !!o.voucher && (region === 'pref' || region === 'special');

    var special = CA.specialYears.indexOf(birthYear) >= 0;
    var eligible = (birthYear >= minBirthYear && birthYear <= year) || special;
    var age = year - birthYear;
    var perChild = CA.base + CA.region[region].add + (voucher ? CA.voucherAdd : 0);
    var monthly = eligible ? perChild * count : 0;

    var notes = [];
    if (!eligible) {
      if (birthYear > year) notes.push('출생연도를 다시 확인해 주세요.');
      else notes.push('만 ' + age + '세 — ' + year + '년에는 만 ' + ageLimit + '세 미만 아동이 지급 대상입니다(2017년생 특례 제외).');
    } else if (special && birthYear < minBirthYear) {
      notes.push('2017년생은 나이와 관계없이 2026~2029년 1~12월분을 계속 받는 특례 대상입니다.');
    }
    if (voucher) notes.push('지역사랑상품권 추가 1만원은 지자체 조례·의견수렴을 거쳐 시행 중입니다(지역별 확인 필요, 2027년 시행 여부도 조례에 따름).');
    if (year === 2027) {
      notes.push('2027년 7월부터 2027년 출생아에게는 아동기본수당(13세 미만, 월 20만원~)이 새로 지급됩니다. 기존 아동수당과의 중복·전환 방식은 시행령에서 확정됩니다.');
    }

    return {
      year: year,
      ageLimit: ageLimit,
      minBirthYear: minBirthYear,
      eligible: eligible,
      special: special,
      age: age,
      birthYear: birthYear,
      region: region,
      regionName: CA.region[region].name,
      voucher: voucher,
      count: count,
      base: CA.base,
      regionAdd: CA.region[region].add,
      voucherAdd: voucher ? CA.voucherAdd : 0,
      perChild: perChild,
      monthly: monthly,
      annual: monthly * 12,
      schedule: { 2026: '9세 미만', 2027: '10세 미만', 2028: '11세 미만', 2029: '12세 미만', 2030: '13세 미만' },
      notes: notes
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 3. 육아휴직급여 · 육아기 근로시간 단축급여 (2027 기준)
   * 근거: 고용보험법 시행령 제95조·제95조의3(시행 2026.9.18.)
   *  - 1~3개월 통상임금 100% 상한 250만원, 4~6개월 100% 상한 200만원,
   *    7개월~ 80% 상한 160만원, 하한 70만원 — 2027년도 같은 기준 유지(2025년 개편분)
   *  - 부모 함께 육아휴직제(6+6): 250·250·300·350·400·450만원(부모 공통 사용 개월까지)
   *  - 한부모: 첫 3개월 상한 300만원
   *  - 육아기 근로시간 단축: 최초 10시간분 100%(상한 250만), 나머지 80%(상한 160만),
   *    월 상한 1,225,000원 (고용노동부 1350 안내, 2026.1.1. 시행)
   *  - 2027년 예산안: 특수형태근로종사자·프리랜서·1인 자영업자 육아수당 월 150만원 추진(별도 제도)
   * ══════════════════════════════════════════════════════════ */
  var PL = {
    cap1: 2500000, cap2: 2000000, cap3: 1600000, floor: 700000,
    singleCap1: 3000000,
    bothCaps: [2500000, 2500000, 3000000, 3500000, 4000000, 4500000],
    shortenCap: 1225000, shortenFloor: 62500,
    shortenCap1: 2500000, shortenCap2: 1600000, shortenFloorBase: 500000
  };

  function parentalLeavePay(o) {
    o = o || {};
    var wage = Math.max(0, Number(o.monthlyWage || 0));
    var months = Math.max(1, Math.min(18, Math.floor(Number(o.months || 12))));
    var mode = o.mode || 'general'; /* general | both | single */
    var common = Math.max(0, Math.min(6, Math.floor(Number(o.commonMonths != null ? o.commonMonths : 6))));
    var rows = [];
    var total = 0;

    for (var m = 1; m <= months; m++) {
      var cap, pay, rule;
      var fullPay = wage;
      var eighty = wage * 0.8;

      if (mode === 'both' && m <= 6 && m <= common) {
        cap = PL.bothCaps[m - 1];
        pay = Math.min(fullPay, cap);
        rule = '부모 함께 6+6 — 통상임금 100%, 상한 ' + wonShort(cap);
      } else if (mode === 'both' && m <= 6) {
        cap = m <= 3 ? PL.cap1 : PL.cap2;
        pay = Math.min(fullPay, cap);
        rule = '6+6 공통 사용 개월을 넘어 일반 기준 — 상한 ' + wonShort(cap);
      } else if (mode === 'single' && m <= 3) {
        cap = PL.singleCap1;
        pay = Math.min(fullPay, cap);
        rule = '한부모 — 통상임금 100%, 상한 300만원';
      } else if (m <= 3) {
        cap = PL.cap1;
        pay = Math.min(fullPay, cap);
        rule = '1~3개월 — 통상임금 100%, 상한 250만원';
      } else if (m <= 6) {
        cap = PL.cap2;
        pay = Math.min(fullPay, cap);
        rule = '4~6개월 — 통상임금 100%, 상한 200만원';
      } else {
        cap = PL.cap3;
        pay = Math.min(eighty, cap);
        rule = '7개월부터 — 통상임금 80%, 상한 160만원';
      }
      if (pay < PL.floor) { pay = PL.floor; rule += ' (하한 70만원 적용)'; }
      pay = WON(pay);
      total += pay;
      rows.push({ month: m, amount: pay, rule: rule });
    }

    return {
      year: YEAR,
      mode: mode,
      wage: wage,
      months: months,
      commonMonths: common,
      rows: rows,
      total: total,
      average: WON(total / months),
      notes: [
        '통상임금은 휴직 시작일 기준 월 통상임금(기본급+고정수당)입니다. 성과급·연장수당은 대체로 빠집니다.',
        '급여는 소득세가 비과세이며, 매월 신청하면 전액 지급됩니다(2025년부터 사후지급금 폐지).',
        '2027년 예산안에는 특수형태근로종사자·프리랜서·1인 자영업자에게 육아수당 월 150만원을 지급하는 방안이 담겨 있습니다. 국회 확정·시행 시기·신청 방법은 공고 전이고, 위 금액(고용보험 육아휴직급여)과는 별개 제도입니다.'
      ]
    };
  }

  function shortenPay(o) {
    o = o || {};
    var wage = Math.max(0, Number(o.monthlyWage || 0));
    var before = Math.max(1, Number(o.beforeHours || 40));
    var after = Math.max(1, Math.min(before - 1, Number(o.afterHours || 30)));
    var cut = before - after;
    var first = Math.min(10, cut);
    var rest = Math.max(0, cut - first);
    var base1 = Math.min(wage, PL.shortenCap1);
    var base2 = Math.min(wage * 0.8, PL.shortenCap2);
    if (base1 < PL.shortenFloorBase) base1 = PL.shortenFloorBase;
    if (base2 < PL.shortenFloorBase) base2 = PL.shortenFloorBase;
    var part1 = base1 * first / before;
    var part2 = base2 * rest / before;
    var pay = part1 + part2;
    var capped = pay > PL.shortenCap;
    if (capped) pay = PL.shortenCap;
    if (pay < PL.shortenFloor) pay = PL.shortenFloor;
    return {
      before: before, after: after, cut: cut,
      part1: WON(part1), part2: WON(part2),
      amount: WON(pay), capped: capped,
      wageLoss: WON(wage * cut / before),
      note: '단축 후 급여와 정부 지원금을 합쳐 단축 전 통상임금을 넘을 수 없습니다.'
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 4. 청년월세 지원 (2027 모집 기준, o.year=2026 이면 2026 기준)
   * 근거: 국토교통부 보도자료 2026-03-18 · 복지로 안내 2026-03-24
   *       2027년 예산 국회 확정(2026-12-02) — 군 복무 기간만큼 연령 상한 연장
   *  - 2027년 모집: 만 18~34세 + 군 복무 최대 3년 → 최대 만 37세(사업안 기준)
   *    2026년 모집: 만 19~34세(1991~2007년생)
   *  - 청년가구 중위 60% 이하·재산 1억 2,200만원 이하 (2027년 기준 중위소득 적용)
   *  - 원가구 중위 100% 이하·재산 4억 7,000만원 이하 (30세 이상·혼인·미혼부모는 면제)
   *  - 월 최대 20만원 × 24개월 = 최대 480만원, 생애 1회
   *  - 소득은 소득평가액(근로·사업소득 30% 공제) 기준
   * ══════════════════════════════════════════════════════════ */
  var YR = {
    youthPct: 0.6, parentPct: 1.0,
    youthAssets: 122000000, parentAssets: 470000000,
    monthly: 200000, months: 24, total: 4800000,
    age2026: { from: 19, to: 34, militaryMax: 0 },
    /* 2027년 모집: 사업안 18~34세 + 군 복무 최대 3년 → 최대 만 37세(모집공고에서 확정) */
    age2027: { from: 18, to: 34, militaryMax: 3 }
  };

  function youthRent(o) {
    o = o || {};
    var year = Number(o.year || 0) === 2026 ? 2026 : 2027;
    var rule = year === 2026 ? YR.age2026 : YR.age2027;
    var birthYear = Number(o.birthYear || 0);
    var age = year - birthYear;
    var military = Math.min(rule.militaryMax, Math.max(0, Math.floor(Number(o.militaryYears || 0))));
    var effAge = age - military;
    var ageOk = effAge >= rule.from && effAge <= rule.to;
    var youthSize = Math.max(1, Number(o.youthSize || 1));
    var youthIncome = Math.max(0, Number(o.youthIncome || 0));
    var youthAssets = Math.max(0, Number(o.youthAssets || 0));
    var parentSize = Math.max(1, Number(o.parentSize || 3));
    var parentIncome = Math.max(0, Number(o.parentIncome || 0));
    var parentAssets = Math.max(0, Number(o.parentAssets || 0));
    var exempt = !!o.parentExempt;
    var apart = o.livingApart !== false;
    var noHouse = o.noHouse !== false;
    var rent = Math.max(0, Number(o.monthlyRent || 0));

    var youthEval = youthIncome * 0.7; /* 근로·사업소득 30% 공제 */
    var parentEval = parentIncome * 0.7;
    var youthLimit = medianIncome(youthSize, year) * YR.youthPct;
    var parentLimit = medianIncome(parentSize, year) * YR.parentPct;

    var ageDetail = year === 2027
      ? '만 ' + age + '세' + (military ? ' (군 복무 ' + military + '년 반영 → 만 ' + effAge + '세)' : '') +
        (ageOk ? ' — 2027년 모집은 만 18~34세, 군 복무 최대 3년 반영 시 최대 만 37세'
               : ' — 만 18~34세(군 복무 최대 3년 반영 시 최대 만 37세)여야 신청할 수 있습니다')
      : '만 ' + age + '세 — 2026년 신청은 1991~2007년생(19~34세)';

    var checks = [
      { ok: ageOk, label: '나이', detail: ageDetail },
      { ok: apart, label: '거주', detail: apart ? '부모와 별도 거주(주민등록 분리) 확인' : '부모와 별도 거주해야 신청할 수 있습니다' },
      { ok: noHouse, label: '무주택', detail: noHouse ? '무주택 요건 충족' : '무주택이어야 신청할 수 있습니다' },
      { ok: youthEval <= youthLimit + 1e-9, label: '청년가구 소득', detail: '소득평가액 ' + comma(Math.round(youthEval)) + '원(30% 공제 반영) — 기준 ' + comma(Math.round(youthLimit)) + '원(중위 60%)' },
      { ok: youthAssets <= YR.youthAssets, label: '청년가구 재산', detail: comma(youthAssets) + '원 — 기준 1억 2,200만원 이하' }
    ];
    if (!exempt) {
      checks.push({ ok: parentEval <= parentLimit + 1e-9, label: '원가구 소득', detail: '소득평가액 ' + comma(Math.round(parentEval)) + '원 — 기준 ' + comma(Math.round(parentLimit)) + '원(중위 100%)' });
      checks.push({ ok: parentAssets <= YR.parentAssets, label: '원가구 재산', detail: comma(parentAssets) + '원 — 기준 4억 7,000만원 이하' });
    }

    var passed = checks.every(function (c) { return c.ok; });
    var monthly = passed ? Math.min(YR.monthly, rent) : 0;
    var total = monthly * YR.months;

    return {
      year: year,
      passed: passed,
      checks: checks,
      exempt: exempt,
      age: age,
      militaryYears: military,
      effectiveAge: effAge,
      youthEval: WON(youthEval),
      youthLimit: WON(youthLimit),
      parentEval: WON(parentEval),
      parentLimit: WON(parentLimit),
      monthly: monthly,
      months: monthly ? YR.months : 0,
      total: total,
      maxTotal: YR.total,
      age2027: YR.age2027,
      notes: [
        '소득은 건강보험료 기준 소득평가액으로 심사하므로 위 계산은 근로·사업소득 30% 공제만 반영한 근사치입니다.',
        '요건을 충족해도 모집 인원이 차면 소득·재산이 낮은 순으로 선정됩니다.',
        year === 2027
          ? '2027년 모집부터는 2026년 12월 2일 국회 확정 예산에 따라 군 복무 기간만큼 지원 연령 상한이 늘어납니다(사업안 기준 18~34세 + 군 복무 최대 3년 → 최대 만 37세). 나이에서 군 복무 연수를 빼서 판정했습니다.'
          : '2027년 모집부터는 2026년 12월 2일 국회 확정 예산에 따라 군 복무 기간만큼 지원 연령 상한이 늘어납니다(사업안 기준 18~34세 + 군 복무 최대 3년 → 최대 만 37세).',
        year === 2027
          ? '2027년 소득기준은 2027년 기준 중위소득을 적용했습니다(1인 가구 중위 60% = 1,641,625원, 100% = 2,736,042원). 2027년 사업안의 소득공제 폐지·원가구 140%는 확정되지 않아 2026년 방식을 유지했습니다.'
          : '2027년 소득기준은 1인 가구 월 274만원(중위 100%) 이하로 올리는 방향이 확정 예산에 반영됐고, 소득공제 폐지·원가구 140% 같은 세부 기준은 모집공고에서 확정됩니다.',
        year === 2027
          ? '2027년 청년가구 재산 기준(1억 2,200만원)·원가구 재산 기준(4억 7,000만원)은 모집공고 전이라 2026년 값을 그대로 적용했습니다.'
          : '2027년 청년가구 재산 기준은 모집공고에서 확정됩니다.'
      ]
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 5. 4대보험료 (근로자 부담) — 2025년·2026년·2027년 1월 비교
   * 근거: 보건복지부 2025-08-28 건정심(건보 7.19%), 2025-12-29 국민연금 9.5%,
   *       국민연금 기준소득월액 고시(2026.7.~2027.6.: 하한 41만·상한 659만)
   *       2027년 1월: 국민연금 10.0%(법률 확정) · 건강보험 7.19% 동결(2026-09-08 건정심,
   *       2026-12 복지부 재확인) · 장기요양 건보료의 13.90%(2026-10-30 장기요양위원회 의결,
   *       소득대비 0.9994%, 대통령령 개정 절차 진행 중) · 고용보험 1.8% 현행 유지
   *       (2026-09-01 고용보험위원회 보고: 2027년 2.0%·근로자 1.0% 인상 추진 — 미확정이라 반영 안 함)
   * 2026: 연금 4.75%, 건보 3.595%, 장기요양 건보료의 13.14%, 고용(실업급여) 0.9%
   * 2025: 연금 4.5%, 건보 3.545%, 장기요양 12.95%, 고용 0.9%
   * ══════════════════════════════════════════════════════════ */
  var INS = {
    2027: { pension: 0.05, health: 0.03595, ltc: 0.1390, employ: 0.009, pensionCap: 6590000, pensionFloor: 410000 },
    2026: { pension: 0.0475, health: 0.03595, ltc: 0.1314, employ: 0.009, pensionCap: 6590000, pensionFloor: 410000 },
    2025: { pension: 0.045, health: 0.03545, ltc: 0.1295, employ: 0.009, pensionCap: 6370000, pensionFloor: 400000 }
  };

  function insurance(o) {
    o = o || {};
    var pay = Math.max(0, Number(o.monthlyPay || 0));
    function calc(year) {
      var r = INS[year];
      var base = Math.min(Math.max(pay, r.pensionFloor), r.pensionCap);
      var pension = WON(base * r.pension);
      var health = WON(pay * r.health);
      var ltc = WON(health * r.ltc);
      var employ = WON(pay * r.employ);
      return {
        year: year, base: base,
        pension: pension, health: health, ltc: ltc, employ: employ,
        total: pension + health + ltc + employ,
        rateSum: (r.pension + r.health + r.health * r.ltc + r.employ) * 100,
        rates: {
          pension: r.pension * 100, health: r.health * 100,
          ltc: r.ltc * 100, employ: r.employ * 100
        }
      };
    }
    var a = calc(2026), b = calc(2025), c = calc(2027);
    return {
      pay: pay,
      y2025: b, y2026: a, y2027: c,
      /* 기본 비교(2026 vs 2025) — 기존 화면 호환 */
      diff: a.total - b.total, diffRate: b.total ? (a.total - b.total) / b.total : 0,
      /* 2026 vs 2027년 1월 */
      diffPrev: a.total - b.total,
      diffNext: c.total - a.total,
      diffNextRate: a.total ? (c.total - a.total) / a.total : 0
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 6. 아이맞이지원금 · 아동기본수당 (2027.7 시행 신설)
   * 근거: 보건복지부 보도자료 2026-12-03 — 12.2. 국회 예산 확정,
   *       2027.7. 시행 · 2027.1.1. 이후 출생아부터 소급 적용
   *  - 아이맞이지원금(출생 1회): 첫째 1,000만 · 둘째 1,200만 · 셋째 이상 1,500만원
   *    + 지방우대지역 500만원 추가(1,500만·1,700만·2,000만원), 분기별 4회 분할
   *  - 아동기본수당(13세 미만): 기본 월 20만원(현금 10만 + 지역사랑상품권 등 10만),
   *    지방우대지역 월 30만원(기본 20만 + 우대 추가 10만 — 추가분의 현금·상품권 비율은 미발표,
   *    계산 화면에서는 반씩 나눈 15만+15만으로 가정)
   *  - 0~1세 가정보육 시 월 30만원 현금 추가(24개월)
   *  - 2027년 1~6월 출생아는 기존 제도(첫만남이용권·부모급여·아동수당)를 먼저 받고
   *    7월 시행 후 차액을 정산받는 구조
   * ══════════════════════════════════════════════════════════ */
  var CB = {
    fundBase: { first: 10000000, second: 12000000, third: 15000000 },
    fundPrefAdd: 5000000,
    installments: 4,
    allowance: {
      standard: { name: '일반지역', cash: 100000, voucher: 100000 },
      pref: { name: '지방우대지역', cash: 150000, voucher: 150000 }
    },
    homeCareAdd: 300000,
    homeCareMonths: 24,
    childMonths: 156 /* 13세 미만 = 156개월 */
  };

  function childBirth(o) {
    o = o || {};
    var order = CB.fundBase[o.order] ? o.order : 'first';
    var area = CB.allowance[o.area] ? o.area : 'standard';
    var timing = o.timing === 'h1' ? 'h1' : 'h2';   /* h1 = 2027년 1~6월 출생, h2 = 2027년 7월 이후 출생 */
    var homeCare = !!o.homeCare;

    var orderName = order === 'first' ? '첫째' : order === 'second' ? '둘째' : '셋째 이상';
    var al = CB.allowance[area];

    var fundBase = CB.fundBase[order];
    var prefAdd = area === 'pref' ? CB.fundPrefAdd : 0;
    var fundTotal = fundBase + prefAdd;
    var perInstallment = WON(fundTotal / CB.installments);

    var homeCareAdd = homeCare ? CB.homeCareAdd : 0;
    var monthlyCash = al.cash + homeCareAdd;
    var monthly = al.cash + al.voucher + homeCareAdd;
    var total13 = (al.cash + al.voucher) * CB.childMonths + homeCareAdd * CB.homeCareMonths;

    var schedule = [];
    for (var i = 1; i <= CB.installments; i++) {
      schedule.push({
        round: i,
        amount: perInstallment,
        when: timing === 'h2'
          ? '출생 후 ' + (i * 3) + '개월 이내'
          : '2027년 7월 시행 후 정산 ' + i + '차(분기)'
      });
    }

    var settle = {
      needed: timing === 'h1',
      title: timing === 'h1'
        ? '2027년 1~6월 출생아 — 7월 이후 차액 정산'
        : '2027년 7월 이후 출생아 — 신설 제도 직접 적용',
      lines: timing === 'h1'
        ? [
          '2027년 1~6월 출생아는 시행 전이므로 첫만남이용권·부모급여·아동수당을 먼저 받습니다.',
          '7월 시행 뒤 아이맞이지원금·아동기본수당으로 계산한 금액과 이미 받은 금액의 차액을 정산받습니다.',
          '정산 신청 방법·지급 시점·차액 산정 방식은 2027년 상반기 시행령과 복지로 안내에서 확정됩니다.'
        ]
        : [
          '2027년 7월 이후 출생아는 태어날 때부터 아이맞이지원금·아동기본수당이 적용됩니다.',
          '아이맞이지원금은 분기별 4회로 나누어 지급되고, 아동기본수당은 매월 지급됩니다.',
          '첫 신청은 출생신고 뒤 복지로 또는 읍면동 행정복지센터에서 합니다(세부 절차는 시행령에서 확정).'
        ]
    };

    return {
      year: YEAR,
      order: order,
      orderName: orderName,
      area: area,
      areaName: al.name,
      timing: timing,
      homeCare: homeCare,
      fund: {
        base: fundBase,
        prefAdd: prefAdd,
        total: fundTotal,
        perInstallment: perInstallment,
        installments: CB.installments,
        schedule: schedule
      },
      allowance: {
        cash: al.cash,
        voucher: al.voucher,
        homeCareAdd: homeCareAdd,
        monthly: monthly,
        annual: monthly * 12,
        total13: total13,
        months: CB.childMonths,
        homeCareMonths: homeCare ? CB.homeCareMonths : 0
      },
      settle: settle,
      notes: [
        '지방우대지역의 범위와 세부 고시(아이맞이지원금 500만원 추가·아동기본수당 월 10만원 추가)는 아직 공고 전입니다.',
        '시행 법령(아동기본수당법) 개정과 2026년 이전 출생아의 전환 시기는 확정되지 않았습니다. 이 계산기는 2027년 출생아 기준입니다.',
        '아동기본수당과 기존 아동수당의 관계(중복 지급·전환)는 시행령에서 정해집니다. 13세 미만 아동에게 지급됩니다.',
        '지역사랑상품권 등 10만원은 지자체 지급 수단에 따라 달라질 수 있습니다(현금 지급 비중은 고시로 확정).',
        '지방우대지역 추가 10만원의 현금·상품권 비율은 발표되지 않아, 현금 15만원 + 상품권 등 15만원으로 반씩 나눈 가정입니다. 월 합계 30만원은 발표 금액입니다.',
        '아이맞이지원금은 소득·재산 심사 없이 출생 순위와 거주 지역으로만 정해집니다(계산에 소득 항목이 없는 이유입니다).',
        '13세까지 총액은 물가상승·제도 변경을 반영하지 않은 단순 합계입니다.'
      ]
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 7. 2027 최저임금 · 주휴수당 · 예상 실수령액
   * 근거: 고용노동부 고시 2027년 최저임금 시급 10,700원
   *       (2026년 10,320원 대비 +380원, +3.7%)
   *  - 주휴수당: 주 15시간 이상 근로 시 (주근로시간/40)×8시간, 최대 8시간
   *  - 월 환산: (주근로시간 + 주휴시간) × 4.345주, 주 40시간이면 209시간
   *  - 4대보험 근로자 부담: 국민연금 5.0% · 건보 3.595% · 장기요양 건보료의 13.90% · 고용 0.9%
   *    (소득세·지방소득세는 계산하지 않음)
   * ══════════════════════════════════════════════════════════ */
  var MW = {
    hourly: { 2027: 10700, 2026: 10320 },
    minWeeklyHours: 15,
    weeksPerMonth: 4.345,
    mealTaxFree: 200000
  };

  function minimumWage(o) {
    o = o || {};
    var hourly = Math.max(0, Number(o.hourly === '' || o.hourly == null ? MW.hourly[YEAR] : o.hourly));
    var dailyHours = Math.min(12, Math.max(1, Number(o.dailyHours || 8)));
    var weeklyDays = Math.min(7, Math.max(1, Number(o.weeklyDays || 5)));
    var weeklyHours = dailyHours * weeklyDays;
    var holidayEligible = weeklyHours >= MW.minWeeklyHours;
    var includeHoliday = holidayEligible && o.holidayPay !== false;
    var holidayHours = includeHoliday ? Math.min(8, weeklyHours / 40 * 8) : 0;
    var monthlyHours = Math.round((weeklyHours + holidayHours) * MW.weeksPerMonth);
    var meal = Math.max(0, Number(o.monthlyMeal || 0));

    var dailyPay = WON(hourly * dailyHours);
    var weeklyPay = WON(hourly * weeklyHours);
    var weeklyHolidayPay = WON(hourly * holidayHours);
    var monthlyBase = WON(hourly * monthlyHours);
    var gross = monthlyBase + meal;
    /* 비과세 식대(월 20만원 이하)는 4대보험 보수에서 제외된다 — 국민건강보험법 시행령 제33조①3호,
       고용보험료징수법 제2조3호(소득세법상 근로소득 기준). 20만원 초과분만 보수에 넣는다. */
    var mealTaxable = Math.max(0, meal - MW.mealTaxFree);
    var insPay = monthlyBase + mealTaxable;

    var r = INS[YEAR];
    var insBase = Math.min(Math.max(insPay, r.pensionFloor), r.pensionCap);
    var pension = WON(insBase * r.pension);
    var health = WON(insPay * r.health);
    var ltc = WON(health * r.ltc);
    var employ = WON(insPay * r.employ);
    var insuranceTotal = pension + health + ltc + employ;
    var net = gross - insuranceTotal;

    var prevMonthly = WON(MW.hourly[PREV_YEAR] * monthlyHours);

    return {
      year: YEAR,
      hourly: hourly,
      dailyHours: dailyHours,
      weeklyDays: weeklyDays,
      weeklyHours: weeklyHours,
      holidayEligible: holidayEligible,
      includeHoliday: includeHoliday,
      holidayHours: holidayHours,
      monthlyHours: monthlyHours,
      dailyPay: dailyPay,
      weeklyPay: weeklyPay,
      weeklyHolidayPay: weeklyHolidayPay,
      monthlyBase: monthlyBase,
      meal: meal,
      gross: gross,
      insPay: insPay,
      insurance: { pension: pension, health: health, ltc: ltc, employ: employ, total: insuranceTotal },
      net: net,
      prevYear: PREV_YEAR,
      prevHourly: MW.hourly[PREV_YEAR],
      prevMonthly: prevMonthly,
      diff: monthlyBase - prevMonthly,
      diffRate: prevMonthly ? (monthlyBase - prevMonthly) / prevMonthly : 0,
      notes: [
        '주 15시간 미만 근로자는 주휴수당이 발생하지 않습니다. 주휴시간은 주 근로시간에 비례해 최대 8시간입니다.',
        '월 환산은 (주 근로시간 + 주휴시간) × 4.345주로 계산합니다. 주 40시간이면 209시간이 적용됩니다.',
        '4대보험료는 2027년 근로자 부담 요율로 계산했고, 소득세·지방소득세는 넣지 않았습니다(부양가족·공제에 따라 달라짐).',
        '비과세 식대(월 20만원까지)는 근로소득세뿐 아니라 4대보험료 산정 보수에서도 빠집니다. 20만원을 넘는 부분만 보험료가 붙습니다.',
        '고용보험 근로자 부담 0.9%는 현행 요율입니다. 정부가 2027년 1.0%(실업급여 1.8%→2.0%) 인상을 추진 중이어서, 확정되면 월 보수의 0.1%만큼 공제가 늘어납니다.',
        '최저임금은 사업장 규모·업종과 관계없이 모든 근로자에게 같은 금액이 적용되며, 수습 3개월 이내(1년 이상 계약)는 10% 감액할 수 있습니다.'
      ]
    };
  }

  /* ══════════════════════════════════════════════════════════
   * 8. 우리아이자립펀드 (2027년 하반기 출시 예정)
   * 근거: 금융위원회 2026-12-08·12-09 카드뉴스·보도자료, 예산 1,465억원 편성
   *  - 2026년 9월 이후 출생 & 중위 50% 이하: 정부 정액 연 120만원(부모 납입 0원이어도 지급)
   *  - 2026년 9월 이후 출생 & 중위 50% 초과~100% 이하: 1:2 매칭(부모 연 50만 → 정부 최대 100만)
   *  - 2026년 9월 이후 출생 & 중위 100% 초과~150% 이하: 1:1 매칭(부모 연 100만 → 정부 최대 100만)
   *  - 중위 150% 초과 또는 2026년 8월 이전 출생: 재정지원 없음, 이자·배당 비과세만
   *  - 만 18세까지 적립, 비과세(일반과세 15.4% 대비)
   * ══════════════════════════════════════════════════════════ */
  var CF = {
    startYear: 2027,
    flatAnnual: 1200000,
    matchCap: 1000000,
    annualLimit: 2000000, /* 부모 납입 + 정부지원 합계 연 200만원 (정액 구간은 부모 최대 80만원) */
    maxYears: 19,         /* 0세 가입 시 최대 19년 납입(만 18세가 되는 해까지) */
    limits: { low: 0.5, mid: 1.0, high: 1.5 },
    gainTax: 0.154
  };

  function childFund(o) {
    o = o || {};
    var birthYear = Number(o.birthYear || 2026);
    var birthMonth = Math.min(12, Math.max(1, Number(o.birthMonth || 9)));
    var size = Math.max(1, Math.min(20, Number(o.householdSize || 3)));
    var income = Math.max(0, Number(o.householdIncome || 0));
    var deposit = Math.max(0, Number(o.annualDeposit || 0));
    var rate = Math.max(0, Number(o.annualRate == null ? 5 : o.annualRate)) / 100;

    var pct = income > 0 ? income / medianIncome(size, YEAR) : null;
    var bornAfter = birthYear > 2026 || (birthYear === 2026 && birthMonth >= 9);

    var tier = 'none';
    if (bornAfter && pct !== null) {
      if (pct <= CF.limits.low + 1e-9) tier = 'flat';
      else if (pct <= CF.limits.mid + 1e-9) tier = 'match2';
      else if (pct <= CF.limits.high + 1e-9) tier = 'match1';
    } else if (bornAfter && pct === null) {
      tier = 'unknown';
    }

    var depositInput = deposit;
    var govAnnual = 0;
    if (tier === 'flat') govAnnual = CF.flatAnnual;
    else if (tier === 'match2') govAnnual = Math.min(deposit * 2, CF.matchCap);
    else if (tier === 'match1') govAnnual = Math.min(deposit, CF.matchCap);
    /* 연 한도: 부모 납입 + 정부지원 ≤ 200만원 — 넘는 부모 납입은 받지 않는다고 본다 */
    deposit = Math.min(deposit, Math.max(0, CF.annualLimit - govAnnual));
    var depositCapped = deposit < depositInput;

    var tierName = tier === 'flat' ? '정액 지원(연 120만원)'
      : tier === 'match2' ? '1:2 매칭(최대 연 100만원)'
      : tier === 'match1' ? '1:1 매칭(최대 연 100만원)'
      : tier === 'unknown' ? '가구 소득 확인 필요'
      : '재정지원 없음(비과세만)';

    var ageNow = Math.max(0, YEAR - birthYear);
    var years = Math.min(CF.maxYears, Math.max(0, CF.maxYears - ageNow));
    var yearly = deposit + govAnnual;

    function annuity(c, n, r) {
      if (n <= 0) return 0;
      if (r <= 0) return c * n;
      return c * (Math.pow(1 + r, n) - 1) / r;
    }
    var parentTotal = deposit * years;
    var govTotal = govAnnual * years;
    var principalTotal = parentTotal + govTotal;
    var balance = annuity(yearly, years, rate);
    var gains = balance - principalTotal;
    var taxSaving = gains * CF.gainTax;

    var byYear = [];
    var marks = [1, 5, 10, 15, years];
    for (var y = 1; y <= years; y++) {
      if (marks.indexOf(y) < 0 && y !== years) continue;
      byYear.push({
        year: y,
        paid: parentTotal ? Math.round(deposit * y) : 0,
        gov: Math.round(govAnnual * y),
        balance: WON(annuity(yearly, y, rate))
      });
    }

    return {
      year: YEAR,
      birthYear: birthYear,
      birthMonth: birthMonth,
      bornAfter: bornAfter,
      householdSize: size,
      income: income,
      incomePct: pct,
      median: medianIncome(size, YEAR),
      tier: tier,
      tierName: tierName,
      deposit: deposit,
      depositInput: depositInput,
      depositCapped: depositCapped,
      annualLimit: CF.annualLimit,
      govAnnual: WON(govAnnual),
      yearlyTotal: WON(yearly),
      years: years,
      rate: rate,
      parentTotal: WON(parentTotal),
      govTotal: WON(govTotal),
      principalTotal: WON(principalTotal),
      balance: WON(balance),
      gains: WON(gains),
      taxSaving: WON(taxSaving),
      byYear: byYear,
      notes: [
        '2027년 하반기 출시 예정이며, 세부 상품 기준(운용 방식·수수료·중도 인출)은 출시 공고 전입니다.',
        '가구 소득은 2027년 기준 중위소득으로 판정했습니다. 실제 판정은 건강보험료 등 공적자료로 이뤄집니다.',
        '정부지원금은 매년 납입액을 기준으로 계산했고, 중위 50% 이하 정액 지원은 부모 납입이 없어도 지급됩니다.',
        '연 납입 한도는 부모 납입과 정부지원을 합쳐 200만원입니다(정액 지원 구간은 부모 최대 80만원). 한도를 넘는 입력은 한도까지만 계산합니다.',
        '납입 기간은 0세 가입 시 최대 19년(만 18세가 되는 해까지)으로 계산했습니다. 2027년은 하반기 출시라 첫해 실제 납입 기간은 더 짧을 수 있습니다.',
        '운용수익은 입력한 연 수익률이 만기까지 같다고 가정한 값입니다. 실제 수익률은 시장 상황에 따라 달라지고 원금 손실이 날 수 있습니다.',
        '비과세 절세액은 이자·배당 소득에 붙는 15.4%(소득세 14% + 지방소득세 1.4%)를 기준으로 계산했습니다.',
        '2026년 8월 이전 출생아는 재정지원 대상이 아니지만, 만 18세 미만이면 이자·배당 비과세 혜택은 받을 수 있습니다.'
      ]
    };
  }

  /* ── 공통 유틸 ── */
  function comma(n) {
    if (n === null || n === undefined || isNaN(n)) return '-';
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function wonShort(n) {
    if (!n) return '0원';
    if (n >= 100000000) return (n / 100000000).toFixed(n % 100000000 === 0 ? 0 : 1) + '억원';
    if (n >= 10000) return comma(n / 10000) + '만원';
    return comma(n) + '원';
  }
  function pctText(p) { return (p * 100).toFixed(0) + '%'; }

  /* ── 아동수당 지역 목록 (2026년 아동수당 추가지급 대상지역 고시) ──
   * 비수도권 78 · 인구감소지역 우대 49 · 특별 40 = 167개 시·군·구
   * (지방자치단체 행정구역 명칭은 2026년 3월 기준 보도자료 표기)
   */
  var REGION_LIST = [
    ['부산', '중구', 'nonmetro'], ['부산', '부산진구', 'nonmetro'], ['부산', '동래구', 'nonmetro'], ['부산', '남구', 'nonmetro'], ['부산', '북구', 'nonmetro'], ['부산', '해운대구', 'nonmetro'], ['부산', '사하구', 'nonmetro'], ['부산', '금정구', 'nonmetro'], ['부산', '강서구', 'nonmetro'], ['부산', '연제구', 'nonmetro'], ['부산', '수영구', 'nonmetro'], ['부산', '사상구', 'nonmetro'], ['부산', '기장군', 'nonmetro'],
    ['대구', '중구', 'nonmetro'], ['대구', '동구', 'nonmetro'], ['대구', '북구', 'nonmetro'], ['대구', '수성구', 'nonmetro'], ['대구', '달서구', 'nonmetro'], ['대구', '달성군', 'nonmetro'],
    ['광주', '동구', 'nonmetro'], ['광주', '서구', 'nonmetro'], ['광주', '남구', 'nonmetro'], ['광주', '북구', 'nonmetro'], ['광주', '광산구', 'nonmetro'],
    ['대전', '동구', 'nonmetro'], ['대전', '중구', 'nonmetro'], ['대전', '서구', 'nonmetro'], ['대전', '유성구', 'nonmetro'], ['대전', '대덕구', 'nonmetro'],
    ['울산', '중구', 'nonmetro'], ['울산', '남구', 'nonmetro'], ['울산', '동구', 'nonmetro'], ['울산', '북구', 'nonmetro'], ['울산', '울주군', 'nonmetro'],
    ['강원', '춘천시', 'nonmetro'], ['강원', '원주시', 'nonmetro'], ['강원', '강릉시', 'nonmetro'], ['강원', '동해시', 'nonmetro'], ['강원', '속초시', 'nonmetro'], ['강원', '인제군', 'nonmetro'],
    ['충북', '청주시', 'nonmetro'], ['충북', '충주시', 'nonmetro'], ['충북', '증평군', 'nonmetro'], ['충북', '진천군', 'nonmetro'], ['충북', '음성군', 'nonmetro'],
    ['충남', '천안시', 'nonmetro'], ['충남', '아산시', 'nonmetro'], ['충남', '서산시', 'nonmetro'], ['충남', '계룡시', 'nonmetro'], ['충남', '당진시', 'nonmetro'], ['충남', '홍성군', 'nonmetro'],
    ['전북', '전주시', 'nonmetro'], ['전북', '군산시', 'nonmetro'], ['전북', '익산시', 'nonmetro'], ['전북', '완주군', 'nonmetro'],
    ['전남', '목포시', 'nonmetro'], ['전남', '여수시', 'nonmetro'], ['전남', '순천시', 'nonmetro'], ['전남', '나주시', 'nonmetro'], ['전남', '광양시', 'nonmetro'], ['전남', '무안군', 'nonmetro'],
    ['경북', '포항시', 'nonmetro'], ['경북', '경주시', 'nonmetro'], ['경북', '김천시', 'nonmetro'], ['경북', '구미시', 'nonmetro'], ['경북', '경산시', 'nonmetro'], ['경북', '칠곡군', 'nonmetro'], ['경북', '예천군', 'nonmetro'],
    ['경남', '창원시', 'nonmetro'], ['경남', '진주시', 'nonmetro'], ['경남', '통영시', 'nonmetro'], ['경남', '사천시', 'nonmetro'], ['경남', '김해시', 'nonmetro'], ['경남', '거제시', 'nonmetro'], ['경남', '양산시', 'nonmetro'],
    ['제주', '제주시', 'nonmetro'], ['제주', '서귀포시', 'nonmetro'],
    ['세종', '세종시', 'nonmetro'],

    ['부산', '동구', 'pref'], ['부산', '서구', 'pref'], ['부산', '영도구', 'pref'],
    ['대구', '군위군', 'pref'], ['대구', '남구', 'pref'], ['대구', '서구', 'pref'],
    ['인천', '강화군', 'pref'], ['인천', '옹진군', 'pref'],
    ['경기', '가평군', 'pref'], ['경기', '연천군', 'pref'],
    ['강원', '고성군', 'pref'], ['강원', '삼척시', 'pref'], ['강원', '양양군', 'pref'], ['강원', '영월군', 'pref'], ['강원', '정선군', 'pref'], ['강원', '철원군', 'pref'], ['강원', '태백시', 'pref'], ['강원', '평창군', 'pref'], ['강원', '홍천군', 'pref'], ['강원', '횡성군', 'pref'],
    ['충북', '옥천군', 'pref'], ['충북', '제천시', 'pref'],
    ['충남', '공주시', 'pref'], ['충남', '금산군', 'pref'], ['충남', '논산시', 'pref'], ['충남', '보령시', 'pref'], ['충남', '예산군', 'pref'], ['충남', '태안군', 'pref'],
    ['전북', '김제시', 'pref'], ['전북', '남원시', 'pref'], ['전북', '정읍시', 'pref'],
    ['전남', '담양군', 'pref'], ['전남', '영광군', 'pref'], ['전남', '영암군', 'pref'], ['전남', '진도군', 'pref'], ['전남', '화순군', 'pref'],
    ['경북', '고령군', 'pref'], ['경북', '문경시', 'pref'], ['경북', '성주군', 'pref'], ['경북', '안동시', 'pref'], ['경북', '영주시', 'pref'], ['경북', '영천시', 'pref'], ['경북', '울릉군', 'pref'], ['경북', '울진군', 'pref'],
    ['경남', '거창군', 'pref'], ['경남', '밀양시', 'pref'], ['경남', '산청군', 'pref'], ['경남', '창녕군', 'pref'], ['경남', '함안군', 'pref'],

    ['강원', '양구군', 'special'], ['강원', '화천군', 'special'],
    ['충북', '보은군', 'special'], ['충북', '영동군', 'special'], ['충북', '괴산군', 'special'], ['충북', '단양군', 'special'],
    ['충남', '부여군', 'special'], ['충남', '서천군', 'special'], ['충남', '청양군', 'special'],
    ['전북', '고창군', 'special'], ['전북', '무주군', 'special'], ['전북', '부안군', 'special'], ['전북', '순창군', 'special'], ['전북', '임실군', 'special'], ['전북', '장수군', 'special'], ['전북', '진안군', 'special'],
    ['전남', '강진군', 'special'], ['전남', '고흥군', 'special'], ['전남', '곡성군', 'special'], ['전남', '구례군', 'special'], ['전남', '보성군', 'special'], ['전남', '신안군', 'special'], ['전남', '완도군', 'special'], ['전남', '장성군', 'special'], ['전남', '장흥군', 'special'], ['전남', '함평군', 'special'], ['전남', '해남군', 'special'],
    ['경북', '봉화군', 'special'], ['경북', '상주시', 'special'], ['경북', '영덕군', 'special'], ['경북', '영양군', 'special'], ['경북', '의성군', 'special'], ['경북', '청도군', 'special'], ['경북', '청송군', 'special'],
    ['경남', '고성군', 'special'], ['경남', '남해군', 'special'], ['경남', '의령군', 'special'], ['경남', '하동군', 'special'], ['경남', '함양군', 'special'], ['경남', '합천군', 'special']
  ];

  function findRegion(sido, name) {
    for (var i = 0; i < REGION_LIST.length; i++) {
      if (REGION_LIST[i][0] === sido && REGION_LIST[i][1] === name) {
        return { sido: sido, name: name, cat: REGION_LIST[i][2] };
      }
    }
    return null;
  }

  return {
    YEAR: YEAR,
    PREV_YEAR: PREV_YEAR,
    medianIncome: medianIncome,
    MEDIAN_2027: MEDIAN_2027,
    MEDIAN_2026: MEDIAN_2026,
    MEDIAN_STEP: MEDIAN_STEP_2027,
    MEDIAN_STEP_2026: MEDIAN_STEP_2026,
    MEDIAN_STEP_2027: MEDIAN_STEP_2027,
    youthSavings: youthSavings,
    childAllowance: childAllowance,
    parentalLeavePay: parentalLeavePay,
    shortenPay: shortenPay,
    youthRent: youthRent,
    insurance: insurance,
    childBirth: childBirth,
    minimumWage: minimumWage,
    childFund: childFund,
    regions: REGION_LIST,
    findRegion: findRegion,
    comma: comma,
    wonShort: wonShort,
    constants: { YS: YS, CA: CA, PL: PL, YR: YR, INS: INS, CB: CB, MW: MW, CF: CF }
  };
});
