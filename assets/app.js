/* 2026 제도 계산기 — 화면 조작 (계산은 core.js) */
(function () {
  'use strict';
  var C = window.PolicyCalc2026;
  if (!C) return;

  var $ = function (id) { return document.getElementById(id); };
  var comma = C.comma;

  function num(id, fallback) {
    var el = $(id);
    if (!el) return fallback;
    var v = parseFloat(String(el.value).replace(/,/g, ''));
    return isNaN(v) ? fallback : v;
  }
  function man(id, fallback) { /* 만원 단위 입력 → 원 */
    var v = num(id, fallback);
    return v * 10000;
  }
  function won(n) { return comma(n) + '원'; }
  function pct(p) { return (p * 100).toFixed(1) + '%'; }
  function checkList(checks) {
    return '<ul class="checks">' + checks.map(function (c) {
      var cls = c.ok === true ? '' : c.ok === false ? 'no' : 'unknown';
      return '<li class="' + cls + '">' + c.label + ' · ' + c.detail + '</li>';
    }).join('') + '</ul>';
  }
  function bars(rows) {
    var max = rows.reduce(function (m, r) { return Math.max(m, r.value); }, 0) || 1;
    return '<div class="bars">' + rows.map(function (r) {
      var w = Math.max(2, Math.round(r.value / max * 100));
      return '<div class="bar-row">' +
        '<span class="name">' + r.name + '</span>' +
        '<span class="track"><span class="fill ' + (r.cls || '') + '" style="width:' + w + '%"></span></span>' +
        '<span class="val">' + comma(r.value) + '원</span>' +
        '</div>';
    }).join('') + '</div>';
  }
  function kv(rows) {
    return '<dl class="kv">' + rows.map(function (r) {
      return '<div><dt>' + r[0] + '</dt><dd class="' + (r[2] || '') + '">' + r[1] + '</dd></div>';
    }).join('') + '</dl>';
  }
  function noteBox(notes, title) {
    if (!notes || !notes.length) return '';
    return '<div class="note-box"><strong>' + (title || '확인하세요') + '</strong><ul>' +
      notes.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>';
  }
  function show(el) { if (el) el.hidden = false; }
  function hide(el) { if (el) el.hidden = true; }

  function bind(form, handler) {
    if (!form) return;
    form.addEventListener('submit', function (e) { e.preventDefault(); handler(); });
    form.addEventListener('input', function () { handler(); });
    form.addEventListener('change', function () { handler(); });
    handler();
  }

  /* ══════════════ 1. 청년미래적금 (2026 기준 ↔ 2027 개편) ══════════════ */
  function initYouthSavings() {
    var form = $('ysForm');
    if (!form) return;
    var typeSel = $('ysType');
    var regimeSel = $('ysRegime');
    function toggleType() {
      if (typeSel.value === 'smallBiz') { show($('ysRevenueWrap')); hide($('ysSalaryWrap')); }
      else { hide($('ysRevenueWrap')); show($('ysSalaryWrap')); }
    }
    typeSel.addEventListener('change', toggleType);
    toggleType();

    function readInputs(regime) {
      return {
        regime: regime,
        age: num('ysAge', 28),
        militaryYears: num('ysMilitary', 0),
        type: typeSel.value,
        annualSalary: man('ysSalary', 3000),
        revenue: man('ysRevenue', 0),
        householdSize: num('ysHouseSize', 1),
        householdMonthlyIncome: man('ysHouseIncome', 0),
        dualIncome: $('ysDual').checked,
        monthlyDeposit: man('ysMonthly', 50),
        annualRate: num('ysRate', 7)
      };
    }

    bind(form, function () {
      toggleType();
      var regime = regimeSel && regimeSel.value === '2026' ? '2026' : '2027';
      var r = C.youthSavings(readInputs(regime));
      var prev = C.youthSavings(readInputs(regime === '2027' ? '2026' : '2027'));
      var rate = r.contributionRate;
      var badgeCls = rate === 25 || rate === 15 || rate === 12 ? 'ok' : rate === 6 ? '' : 'warn';

      function row(y, res, isCur) {
        return '<tr' + (isCur ? ' class="is-current"' : '') + '><td>' + y + (isCur ? ' <strong>(선택)</strong>' : '') + '</td>' +
          '<td class="num">' + (res.contributionRate === null ? '-' : res.contributionRate + '%') + '</td>' +
          '<td class="num">' + comma(res.govTotal) + '원</td>' +
          '<td class="num">' + comma(res.total) + '원</td></tr>';
      }
      var diff = r.total - prev.total;

      var html = '<div class="verdict"><span class="badge ' + badgeCls + '">' + r.typeName + '</span>' +
        '<span class="note">' + r.regimeName + (r.contributionRate ? ' · 기여금 ' + r.contributionRate + '%' : '') + '</span></div>' +
        '<p class="small" style="margin:-4px 0 12px">' + (r.reason || '') + '</p>' +
        '<div class="big-label">3년 만기 예상 수령액</div>' +
        '<div class="big-number">' + comma(r.total) + '<small>원</small></div>' +
        bars([
          { name: '내가 낸 원금', value: r.principal },
          { name: '정부기여금', value: r.govTotal, cls: 'gov' },
          { name: '이자(비과세)', value: r.interestTotal, cls: 'int' }
        ]) +
        kv([
          ['월 납입액', won(r.monthly)],
          ['납입 기간', r.months + '개월'],
          ['납입 원금 합계', won(r.principal)],
          ['정부기여금 ' + (r.contributionRate || 0) + '%', won(r.govTotal), 'plus'],
          ['기여금 월 최대액(월 50만원 납입 시)', r.govMonthlyMax ? won(r.govMonthlyMax) : '-'],
          ['원금 이자', won(r.interestDeposit)],
          ['기여금 이자', won(r.interestGov)],
          ['비과세로 아낀 세금 (15.4%)', won(r.taxFreeSaving)],
          ['만기 수령액', won(r.total)],
          ['납입 원금 대비 3년 수익률', pct(r.effectiveRate)]
        ]) +
        '<h3 style="font-size:.95rem;margin:18px 0 8px">2026년 기준 · 2027년 개편 확정 비교</h3>' +
        '<div class="table-scroll"><table class="rows"><thead><tr><th>기준</th><th style="text-align:right">기여금</th>' +
        '<th style="text-align:right">기여금 합계</th><th style="text-align:right">만기 수령액</th></tr></thead><tbody>' +
        (regime === '2027'
          ? row('2026년(1·2차 모집)', prev, false) + row('2027년 개편', r, true)
          : row('2026년(1·2차 모집)', r, true) + row('2027년 개편', prev, false)) +
        '</tbody></table></div>' +
        '<p class="small" style="margin:8px 0 0">' + (diff === 0
          ? '같은 조건에서는 두 기준의 만기 수령액이 같습니다. 2026년에 가입한 경우에도 상향된 기여금은 2027년 1분기에 소급 지급됩니다.'
          : '같은 조건에서 2027년 기준이 ' + (diff > 0 ? '+' : '−') + comma(Math.abs(diff)) + '원 ' + (diff > 0 ? '더' : '덜') +
            ' 받습니다. 2026년에 가입한 경우에도 상향된 기여금은 2027년 1분기에 소급 지급됩니다.') + '</p>' +
        checkList(r.checks) +
        noteBox(r.warnings, '가입 전 확인');

      var box = $('ysResult');
      box.innerHTML = html;
      show(box);
    });
  }

  /* ══════════════ 2. 아동수당 ══════════════ */
  function initChildAllowance() {
    var form = $('caForm');
    if (!form) return;
    var area = $('caArea');

    /* 지역 선택 목록: 카테고리별 묶음 */
    var groups = [
      { cat: 'nonmetro', label: '비수도권 — 월 10만 5,000원' },
      { cat: 'pref', label: '인구감소지역(우대) — 월 11만원' },
      { cat: 'special', label: '인구감소지역(특별) — 월 12만원' }
    ];
    var html = '<option value="metro">수도권·해당 없음 (서울·경기·인천 기본 10만원)</option>';
    groups.forEach(function (g) {
      html += '<optgroup label="' + g.label + '">';
      C.regions.forEach(function (r) {
        if (r[2] !== g.cat) return;
        html += '<option value="' + g.cat + '|' + r[0] + ' ' + r[1] + '">' + r[0] + ' ' + r[1] + '</option>';
      });
      html += '</optgroup>';
    });
    area.innerHTML = html;

    function refreshVoucher() {
      var cat = (area.value || 'metro').split('|')[0];
      var voucher = $('caVoucher');
      var allowed = cat === 'pref' || cat === 'special';
      voucher.disabled = !allowed;
      if (!allowed) voucher.checked = false;
      var areaText = $('caAreaName');
      if (areaText) {
        areaText.textContent = area.value === 'metro' ? '수도권(기본)' :
          area.options[area.selectedIndex].text + ' — ' +
          (cat === 'nonmetro' ? '비수도권 추가 5,000원' : cat === 'pref' ? '인구감소지역 우대 추가 1만원' : '인구감소지역 특별 추가 2만원');
      }
    }
    area.addEventListener('change', refreshVoucher);
    refreshVoucher();

    bind(form, function () {
      refreshVoucher();
      var cat = (area.value || 'metro').split('|')[0];
      var r = C.childAllowance({
        birthYear: num('caBirth', 2019),
        region: cat,
        count: num('caCount', 1),
        voucher: $('caVoucher').checked
      });

      var badge = r.eligible
        ? '<span class="badge ok">지급 대상</span>'
        : '<span class="badge no">지급 대상 아님</span>';
      var html = '<div class="verdict">' + badge +
        '<span class="note">2026년 기준 · ' + r.regionName + (r.voucher ? ' · 지역사랑상품권 지급' : '') + '</span></div>' +
        '<div class="big-label">한 달에 받는 아동수당</div>' +
        '<div class="big-number">' + comma(r.monthly) + '<small>원</small></div>' +
        kv([
          ['자녀 수', r.count + '명'],
          ['자녀 1명당', won(r.perChild)],
          ['기본 수당', won(r.base)],
          ['지역 추가', won(r.regionAdd), r.regionAdd ? 'plus' : ''],
          ['지역사랑상품권 추가', won(r.voucherAdd), r.voucherAdd ? 'plus' : ''],
          ['한 달 합계', won(r.monthly)],
          ['1년 합계(12개월)', won(r.annual)],
          ['지급 연령', r.birthYear === 2017 ? '2017년생 특례(2026~2029년 계속 지급)' : '2026년 만 9세 미만 (만 ' + r.age + '세)']
        ]) +
        noteBox(r.notes, '확인하세요') +
        '<p class="small" style="margin:12px 0 0">지급일은 매월 25일(토요일·공휴일이면 그 전날)이며, 신청은 복지로 또는 읍면동 행정복지센터에서 합니다. 출생일 포함 60일 이내 신청하면 출생한 달부터 소급됩니다.</p>';

      var box = $('caResult');
      box.innerHTML = html;
      show(box);
    });
  }

  /* ══════════════ 3. 육아휴직급여 ══════════════ */
  function initParentalLeave() {
    var form = $('plForm');
    if (!form) return;
    var mode = $('plMode');
    mode.addEventListener('change', function () {
      if (mode.value === 'both') show($('plCommonWrap')); else hide($('plCommonWrap'));
    });

    bind(form, function () {
      var r = C.parentalLeavePay({
        monthlyWage: man('plWage', 300),
        months: num('plMonths', 12),
        mode: mode.value,
        commonMonths: num('plCommon', 6)
      });
      var rows = r.rows.map(function (row) {
        return '<tr><td>' + row.month + '개월</td><td class="num">' + comma(row.amount) + '원</td><td>' + row.rule + '</td></tr>';
      }).join('');
      var modeName = r.mode === 'both' ? '부모 함께 육아휴직(6+6)' : r.mode === 'single' ? '한부모' : '일반';
      var html = '<div class="verdict"><span class="badge">' + modeName + '</span>' +
        '<span class="note">통상임금 월 ' + won(r.wage) + ' · ' + r.months + '개월</span></div>' +
        '<div class="big-label">휴직 기간 동안 받는 급여 합계</div>' +
        '<div class="big-number">' + comma(r.total) + '<small>원</small></div>' +
        kv([
          ['월 평균 수령액', won(r.average)],
          ['첫 달', won(r.rows[0].amount)],
          ['7개월째(해당 시)', won(r.rows[Math.min(6, r.rows.length - 1)].amount)],
          ['합계', won(r.total)]
        ]) +
        '<div class="table-scroll"><table class="rows"><thead><tr><th>구간</th><th style="text-align:right">월 급여</th><th>적용 기준</th></tr></thead><tbody>' +
        rows + '</tbody></table></div>' +
        noteBox(r.notes, '확인하세요');
      var box = $('plResult');
      box.innerHTML = html;
      show(box);
    });

    /* 육아기 근로시간 단축 급여 */
    var sform = $('shForm');
    bind(sform, function () {
      var r = C.shortenPay({
        monthlyWage: man('shWage', 300),
        beforeHours: num('shBefore', 40),
        afterHours: num('shAfter', 30)
      });
      var html = '<div class="verdict"><span class="badge">주 ' + r.before + '시간 → ' + r.after + '시간</span>' +
        '<span class="note">' + (r.cut - 10 > 0 ? '최초 10시간 100% + 나머지 ' + (r.cut - 10) + '시간 80%' : '최초 10시간 이내 단축 100%') + '</span></div>' +
        '<div class="big-label">한 달에 받는 단축 급여</div>' +
        '<div class="big-number">' + comma(r.amount) + '<small>원</small></div>' +
        kv([
          ['최초 10시간 단축분(100%)', won(r.part1)],
          ['나머지 단축분(80%)', won(r.part2)],
          ['정부 지원금 합계', won(r.amount), 'plus'],
          ['줄어드는 월급(통상임금 기준)', won(r.wageLoss), 'minus']
        ]) +
        noteBox([r.note, '월 상한 1,225,000원·하한 62,500원이 적용됩니다(2026.1.1. 이후 개시분).'], '확인하세요');
      var box = $('shResult');
      box.innerHTML = html;
      show(box);
    });
  }

  /* ══════════════ 4. 청년월세 ══════════════ */
  function initYouthRent() {
    var form = $('yrForm');
    if (!form) return;
    var exempt = $('yrExempt');
    function toggleParent() {
      var off = exempt.checked;
      ['yrPSize', 'yrPIncome', 'yrPAssets'].forEach(function (id) {
        var el = $(id);
        if (el) { el.disabled = off; }
      });
      var wrap = $('yrParentWrap');
      if (wrap) wrap.style.opacity = off ? '.5' : '1';
    }
    exempt.addEventListener('change', toggleParent);
    toggleParent();

    bind(form, function () {
      toggleParent();
      var r = C.youthRent({
        birthYear: num('yrBirth', 1999),
        livingApart: $('yrApart').checked,
        noHouse: $('yrNoHouse').checked,
        youthSize: num('yrYSize', 1),
        youthIncome: man('yrYIncome', 200),
        youthAssets: man('yrYAssets', 1000),
        parentExempt: exempt.checked,
        parentSize: num('yrPSize', 3),
        parentIncome: man('yrPIncome', 500),
        parentAssets: man('yrPAssets', 30000),
        monthlyRent: man('yrRent', 35)
      });
      var badge = r.passed ? '<span class="badge ok">요건 충족</span>' : '<span class="badge no">요건 미달</span>';
      var html = '<div class="verdict">' + badge +
        '<span class="note">2026년 모집 기준' + (r.exempt ? ' · 원가구 심사 면제' : '') + '</span></div>' +
        '<div class="big-label">' + (r.passed ? '24개월 동안 받는 지원금' : '현재 조건으로는 지원 대상이 아닙니다') + '</div>' +
        '<div class="big-number">' + comma(r.total) + '<small>원</small></div>' +
        kv([
          ['월 지원액', won(r.monthly)],
          ['지원 개월', r.months ? r.months + '개월' : '-'],
          ['청년가구 소득평가액', won(r.youthEval)],
          ['청년가구 기준(중위 60%)', won(r.youthLimit)],
          ['원가구 소득평가액', r.exempt ? '심사 면제' : won(r.parentEval)],
          ['원가구 기준(중위 100%)', r.exempt ? '-' : won(r.parentLimit)]
        ]) +
        checkList(r.checks) +
        noteBox(r.notes, '확인하세요');
      var box = $('yrResult');
      box.innerHTML = html;
      show(box);
    });
  }

  /* ══════════════ 5. 4대보험료 (2025 · 2026 · 2027년 1월) ══════════════ */
  function initInsurance() {
    var form = $('insForm');
    if (!form) return;
    var modeSel = $('insMode');
    bind(form, function () {
      var mode = modeSel && modeSel.value === 'prev' ? 'prev' : 'next';
      var r = C.insurance({ monthlyPay: man('insPay', 300) });
      var y25 = r.y2025, y26 = r.y2026, y27 = r.y2027;
      var cur = mode === 'next' ? y27 : y26;
      var prev = mode === 'next' ? y26 : y25;
      var diff = cur.total - prev.total;
      var diffRate = prev.total ? (diff / prev.total) * 100 : 0;
      var curLabel = mode === 'next' ? '2027년 1월(예상)' : '2026년';

      function money(a, b) {
        var d = a - b;
        return '<td class="num">' + (d >= 0 ? '+' : '−') + comma(Math.abs(d)) + '</td>';
      }
      var rows = [
        ['국민연금', y25.pension, y26.pension, y27.pension],
        ['건강보험', y25.health, y26.health, y27.health],
        ['장기요양', y25.ltc, y26.ltc, y27.ltc],
        ['고용보험(실업급여)', y25.employ, y26.employ, y27.employ]
      ];
      var table = '<div class="table-scroll"><table class="rows"><thead><tr><th>항목</th>' +
        '<th style="text-align:right">2025년</th><th style="text-align:right">2026년</th>' +
        '<th style="text-align:right">2027년 1월</th><th style="text-align:right">25→26</th>' +
        '<th style="text-align:right">26→27</th></tr></thead><tbody>' +
        rows.map(function (row) {
          return '<tr><td>' + row[0] + '</td><td class="num">' + comma(row[1]) + '</td><td class="num">' +
            comma(row[2]) + '</td><td class="num">' + comma(row[3]) + '</td>' + money(row[2], row[1]) + money(row[3], row[2]) + '</tr>';
        }).join('') +
        '<tr class="is-current"><td><strong>합계</strong></td><td class="num"><strong>' + comma(y25.total) + '</strong></td>' +
        '<td class="num"><strong>' + comma(y26.total) + '</strong></td><td class="num"><strong>' + comma(y27.total) + '</strong></td>' +
        money(y26.total, y25.total) + money(y27.total, y26.total) + '</tr>' +
        '</tbody></table></div>';

      var html = '<div class="verdict"><span class="badge ' + (diff > 0 ? 'warn' : 'ok') + '">' +
        curLabel + (diff >= 0 ? ' 월 ' + comma(diff) + '원 증가' : ' 월 ' + comma(-diff) + '원 감소') + '</span>' +
        '<span class="note">' + curLabel + ' 요율 기준 · 소득세 제외</span></div>' +
        '<div class="big-label">' + curLabel + ' 월 근로자 부담 4대보험료</div>' +
        '<div class="big-number">' + comma(cur.total) + '<small>원</small></div>' +
        '<p class="small" style="margin:-4px 0 12px">' + (mode === 'next'
          ? '2026년보다 2027년 1월에 월 ' + comma(diff) + '원(' + diffRate.toFixed(2) + '%) 늘어납니다. 국민연금 0.5%p 인상분이 가장 큽니다.'
          : '2026년은 2025년보다 월 ' + comma(diff) + '원(' + diffRate.toFixed(2) + '%) 늘었습니다. 2027년 1월에는 월 ' + comma(r.diffNext) + '원 더 늘어납니다.') + '</p>' +
        bars([
          { name: '국민연금', value: cur.pension },
          { name: '건강보험', value: cur.health, cls: 'gov' },
          { name: '장기요양', value: cur.ltc, cls: 'int' },
          { name: '고용보험', value: cur.employ, cls: 'gov' }
        ]) +
        table +
        '<p class="small" style="margin:8px 0 0">근로자 부담 요율 — 2026년 연금 4.75%·건보 3.595%·장기요양 건보료의 13.14%·고용 0.9% / ' +
        '2027년 연금 5.0%·건보 3.595%·장기요양 건보료의 13.90%·고용 0.9%</p>' +
        noteBox([
          '사업주 부담분과 소득세·지방소득세는 넣지 않았습니다. 실제 급여명세서 공제액은 소득세만큼 더 큽니다.',
          '2027년 국민연금 10.0%(근로자 5.0%)는 법률로 확정됐고, 2033년 13%까지 매년 0.5%p씩 오릅니다.',
          '2027년 장기요양 13.90%(소득 대비 0.9994%)는 2026년 10월 30일 장기요양위원회 의결·발표 값이며, 대통령령 개정 절차가 진행 중입니다.',
          '2027년 건강보험료율 7.19%는 동결 확정(2026년 9월 8일 건정심)입니다. 고용보험 1.8%는 유지되며 인상안은 입법예고 단계입니다.',
          '국민연금은 기준소득월액 상·하한(2026.7~2027.6: 하한 41만·상한 659만원)이 적용됩니다. 2027년 7월 이후 상·하한은 아직 고시 전입니다.'
        ], '계산 범위·근거');
      var box = $('insResult');
      box.innerHTML = html;
      show(box);
    });
  }

  var calc = document.body.getAttribute('data-calc');
  if (calc === 'youth-savings') initYouthSavings();
  else if (calc === 'child-allowance') initChildAllowance();
  else if (calc === 'parental-leave') initParentalLeave();
  else if (calc === 'youth-rent') initYouthRent();
  else if (calc === 'insurance') initInsurance();
})();
