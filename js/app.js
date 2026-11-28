/*!
 * app.js — 무료 사주 맛보기 UI
 * 계산은 전부 브라우저 안에서(node 없이) 이뤄지며, 입력값을 어디로도 보내지 않는다.
 */
(function () {
  'use strict';

  var M = window.Manseryeok;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    calendar: 'solar',   // solar | lunar
    timeMode: 'unknown', // unknown | band | exact
    gender: 'male'
  };

  var CTA_URL = 'https://litt.ly/6park9_';
  var YEAR_MIN = 1920;
  var YEAR_MAX = 2026;

  /* ───────────── 화면 전환 (1 인트로 → 2 입력 → 3 결과) ───────────── */

  var SCREENS = ['story', 'form', 'result'];

  function screenEl(name) {
    return $(name === 'story' ? 'storyScreen' : name === 'form' ? 'formScreen' : 'resultScreen');
  }

  function showScreen(name) {
    SCREENS.forEach(function (k) { screenEl(k).hidden = k !== name; });
    $('legend').hidden = name !== 'story';
    document.body.setAttribute('data-screen', name);
    try { window.scrollTo(0, 0); } catch (e) { /* noop */ }
  }

  function goStory() {
    showScreen('story');
  }

  function goForm() {
    showScreen('form');
    var y = $('year');
    if (y) y.focus({ preventScroll: true });
  }

  /* ───────────── 셀렉트 채우기 ───────────── */

  function fillSelect(el, from, to, placeholder, suffix, pad) {
    var html = placeholder ? '<option value="" disabled selected>' + placeholder + '</option>' : '';
    for (var i = from; i <= to; i++) {
      var label = pad && i < 10 ? '0' + i : i;
      html += '<option value="' + i + '">' + label + (suffix || '') + '</option>';
    }
    el.innerHTML = html;
  }

  function fillDays() {
    var y = Number($('year').value);
    var m = Number($('month').value);
    var max = 31;
    if (y && m) {
      max = state.calendar === 'solar' ? M.solarMonthDays(y, m) : 30;
    }
    var dayEl = $('day');
    var prev = dayEl.value;
    var html = '<option value="" disabled ' + (prev ? '' : 'selected') + '>일</option>';
    for (var i = 1; i <= max; i++) html += '<option value="' + i + '">' + i + '일</option>';
    dayEl.innerHTML = html;
    if (prev && Number(prev) <= max) dayEl.value = prev;
  }

  function initSelects() {
    fillSelect($('year'), YEAR_MIN, YEAR_MAX, '연도', '년');
    fillSelect($('month'), 1, 12, '월', '월');
    fillDays();

    var bands = M.HOUR_BANDS.map(function (b) {
      return '<option value="' + b.branch + '">' + b.label + ' · ' + b.range + '</option>';
    }).join('');
    $('hourBand').innerHTML = bands;

    var h = '';
    for (var i = 0; i < 24; i++) h += '<option value="' + i + '">' + (i < 10 ? '0' + i : i) + '시</option>';
    $('hour').innerHTML = h;
    $('hour').value = '12';
    var mm = '';
    for (var j = 0; j < 60; j++) mm += '<option value="' + j + '">' + (j < 10 ? '0' + j : j) + '분</option>';
    $('minute').innerHTML = mm;
    $('minute').value = '0';
  }

  /* ───────────── 세그먼트 버튼 ───────────── */

  function bindSegments(attr, handler) {
    var buttons = document.querySelectorAll('[data-' + attr + ']');
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.addEventListener('click', function () {
        Array.prototype.forEach.call(buttons, function (b) {
          b.classList.remove('is-active');
          b.setAttribute('aria-pressed', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
        handler(btn.getAttribute('data-' + attr));
      });
    });
  }

  /* ───────────── 결과 렌더 ───────────── */

  function elementClass(el) {
    return { '목': 'el-mok', '화': 'el-hwa', '토': 'el-to', '금': 'el-geum', '수': 'el-su' }[el];
  }

  function fmtTime(r) {
    if (r.time.unknown) return '시간 모름';
    var h = r.time.hour < 10 ? '0' + r.time.hour : r.time.hour;
    var m = r.time.minute < 10 ? '0' + r.time.minute : r.time.minute;
    return h + ':' + m;
  }

  function pillarHtml(label, p, isDay) {
    if (!p) {
      return '<div class="pillar is-empty">' +
        '<span class="pos">' + label + '</span>' +
        '<span class="char">?</span><span class="char">?</span>' +
        '<span class="ko">시간 모름</span></div>';
    }
    return '<div class="pillar' + (isDay ? ' is-day' : '') + '">' +
      '<span class="pos">' + label + '</span>' +
      '<span class="char ' + elementClass(p.stemElement) + '">' + p.stemHanja + '</span>' +
      '<span class="char ' + elementClass(p.branchElement) + '">' + p.branchHanja + '</span>' +
      '<span class="ko">' + p.stemKo + p.branchKo + '</span>' +
      '</div>';
  }

  function elementBarHtml(counts, total) {
    var bar = '';
    M.ELEMENTS.forEach(function (e) {
      var pct = (counts[e] / total) * 100;
      if (pct > 0) {
        bar += '<span class="el-fill-' + { '목': 'mok', '화': 'hwa', '토': 'to', '금': 'geum', '수': 'su' }[e] +
          '" style="width:' + pct.toFixed(3) + '%"></span>';
      }
    });
    var legend = M.ELEMENTS.map(function (e) {
      return '<div><span class="name ' + elementClass(e) + '">' + e + '(' + M.ELEMENTS_HANJA[e] + ')</span>' +
        '<span class="num">' + counts[e] + '</span></div>';
    }).join('');
    return '<div class="element-bar">' + bar + '</div><div class="element-legend">' + legend + '</div>';
  }

  function render(r) {
    var lunar = r.lunar;
    var inputDate = r.inputDate;
    var dateText;

    if (inputDate.isLunar) {
      dateText = '음력 ' + inputDate.year + '.' + inputDate.month + '.' + inputDate.day +
        (inputDate.isLeapMonth ? '(윤달)' : '') + ' → 양력 ' + r.solar.year + '.' + r.solar.month + '.' + r.solar.day;
    } else {
      dateText = '양력 ' + r.solar.year + '.' + r.solar.month + '.' + r.solar.day +
        (lunar ? ' (음력 ' + lunar.year + '.' + lunar.month + '.' + lunar.day + (lunar.isLeap ? ' 윤달' : '') + ')' : '');
    }

    var dm = r.dayMaster;
    var total = r.charCount;

    var html = '' +
      '<div class="result-head">' +
      '<h2>신령님이 펼쳐 든 사주 원국</h2>' +
      '<button type="button" class="again" id="againBtn">다시 올리기</button>' +
      '</div>' +

      '<div class="card">' +
      '<p class="summary"><b>' + dateText + '</b> · ' + fmtTime(r) + ' · ' +
      (r.gender === 'male' ? '남성' : '여성') + '<br>' +
      '<span class="muted">' + r.sajuYear + '년 ' + r.animal + '띠 · ' + r.jeol.name + ' 이후 ' + r.term.name + ' 전</span></p>' +
      '<div class="pillars">' +
      pillarHtml('연주', r.pillars.year, false) +
      pillarHtml('월주', r.pillars.month, false) +
      pillarHtml('일주', r.pillars.day, true) +
      pillarHtml('시주', r.pillars.hour, false) +
      '</div>' +
      '<div class="el-legend">' +
      M.ELEMENTS.map(function (e) {
        return '<span class="' + elementClass(e) + '">' + e + '</span>';
      }).join('') +
      '</div>' +
      '<p class="hint" style="margin-top:2px">왼쪽부터 연·월·일·시. 금빛으로 강조된 <b style="color:var(--gold)">일간(日干)</b>이 ‘나’를 뜻하는 글자다.' +
      (r.time.unknown ? ' 시간을 몰라 시주는 비워 두었다.' : '') +
      (!r.time.unknown && r.time.hour === 23 ? ' 23시대 출생은 유파에 따라 일주를 다음 날로 보기도 한다(여기서는 자정에 바뀌는 기준).' : '') + '</p>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">오행의 분포</h2>' +
      elementBarHtml(r.elementCounts, total) +
      '<p class="element-note">' + dm.balance + '</p>' +
      '</div>' +

      '<div class="card talent">' +
      '<p class="oracle-tag">🕯️ 신령님의 말씀</p>' +
      '<span class="talent-tag">' + dm.yinYang + ' ' + dm.elementHanja + '(' + dm.element + ') · ' + dm.keyword + '</span>' +
      '<h3><span class="hanja">' + dm.stemHanja + '</span>(' + dm.stem + ') — ' + dm.title.split('· ')[1] + '</h3>' +
      '<ul>' + dm.lines.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
      '<div class="fit">👍 신령님이 짚어 준 자리: ' + dm.fit + '</div>' +
      '</div>' +

      /* ── 공유 1장 점괘 카드 (저장 + 친구 공유) ── */
      '<div class="card share-keep" id="shareCardBlock">' +
      '<p class="oracle-tag">🕯️ 이 점괘, 간직하거나 자랑해 보거라</p>' +
      '<h3 class="share-title">내 2027년 한 줄 점괘, 1장에 담았다</h3>' +
      '<p class="share-desc">신당의 카드 한 장에 <b>일간·오행·한 줄 신탁</b>만 담았다. 이름도 생년월일시도 없으니 어디에 올려도 좋다.</p>' +
      '<div class="share-cards">' +
      '<div class="share-card-mini" aria-hidden="true">' +
      '<span class="scm-top">2027 정미년 점괘</span>' +
      '<span class="scm-day">' + dm.stem + dm.element + '(' + dm.stemHanja + dm.elementHanja + ')</span>' +
      '<span class="scm-line">“' + (window.ShareCard ? ShareCard.describe(r).money : dm.keyword) + '”</span>' +
      '<span class="scm-foot">6forever9-cmd.github.io/saju-2027</span>' +
      '</div>' +
      '</div>' +
      '<button type="button" class="share-btn share-btn-save" id="saveCardBtn">📸 내 한 줄 점괘 카드 저장하기</button>' +
      '<button type="button" class="share-btn share-btn-link" id="shareLinkBtn">🔗 친구한테 내 점괘 자랑·공유하기</button>' +
      '<p class="share-note">PNG 1080×1350 · 브라우저 안에서만 그려집니다</p>' +
      '</div>' +

      '<div class="card">' +
      '<h2 class="card-title">신령님이 아직 말하지 않은 것</h2>' +
      '<div class="locked">' +
      '<div><span>대운(10년 주기) 흐름 · ' + (r.daewoonForward ? '순행' : '역행') + '</span><span class="lock">🔒</span></div>' +
      '<div><span>2027 정미년 총운 · 재물운 · 사업·직장운</span><span class="lock">🔒</span></div>' +
      '<div><span>연애 · 인연운 &amp; 귀인 특징</span><span class="lock">🔒</span></div>' +
      '<div><span>건강 · 컨디션 &amp; 월별 12개월 흐름</span><span class="lock">🔒</span></div>' +
      '</div>' +

      '<a class="cta" href="' + CTA_URL + '" target="_blank" rel="noopener">' +
      '<span class="cta-line1">무료 점사는 여기까지</span>' +
      '<span class="cta-line2">🕯️ 할머니신이 짚어주는<br>2027년(정미년) 풀버전 점사 받기</span>' +
      '<span class="cta-line3">총운 · 재물운 · 사업·직장운 · 연애·인연운 · 건강운 · 12개월 흐름</span>' +
      '</a>' +
      '<p class="cta-email-note">📩 결제 후 1시간 이내 요청하신 이메일로 PDF 점사문이 발송됩니다.<br>(별도 알림은 가지 않으니 메일함과 스팸함을 확인해 주세요!)</p>' +
      '<p class="cta-note">버튼을 누르면 풀버전 안내 페이지(리틀리)로 이동합니다.</p>' +
      '</div>';

    $('result').innerHTML = html;
    showScreen('result');
    $('againBtn').addEventListener('click', backToForm);
    if (window.ShareCard) window.ShareCard.mount(r);
  }

  function backToForm() {
    $('result').innerHTML = '';
    showScreen('form');
  }

  /* ───────────── 입력 → 계산 ───────────── */

  function showError(msg) {
    var box = $('formError');
    box.textContent = msg;
    box.hidden = false;
  }

  function clearError() {
    $('formError').hidden = true;
    $('formError').textContent = '';
  }

  function readInput() {
    var year = Number($('year').value);
    var month = Number($('month').value);
    var day = Number($('day').value);

    if (!year || !month || !day) {
      throw new Error(state.calendar === 'lunar'
        ? '음력 생년월일(연·월·일)을 모두 선택해 주세요.'
        : '생년월일(연·월·일)을 모두 선택해 주세요.');
    }

    var input = {
      year: year,
      month: month,
      day: day,
      isLunar: state.calendar === 'lunar',
      isLeapMonth: state.calendar === 'lunar' && $('isLeap').checked,
      gender: state.gender,
      hourUnknown: state.timeMode === 'unknown'
    };

    if (state.timeMode === 'band') {
      var branch = Number($('hourBand').value);
      // 12시진 → 대표 시각. 자시는 00:30(자정 이후)으로 본다.
      input.hour = branch === 0 ? 0 : branch * 2;
      input.minute = branch === 0 ? 30 : 0;
    } else if (state.timeMode === 'exact') {
      input.hour = Number($('hour').value);
      input.minute = Number($('minute').value);
    }

    return input;
  }

  function onSubmit(e) {
    e.preventDefault();
    clearError();
    try {
      var input = readInput();

      // 음력 윤달이 실제로 있는 달인지 먼저 확인
      if (input.isLunar && input.isLeapMonth) {
        var leap = M.leapMonthOf(input.year);
        if (leap !== input.month) {
          throw new Error(input.year + '년 음력 ' + input.month + '월에는 윤달이 없습니다. 윤달 체크를 해제하거나 달을 다시 확인해 주세요.');
        }
      }

      var r = M.calculate(input);
      render(r);
    } catch (err) {
      showError(err && err.message ? err.message : '계산하지 못했습니다. 입력값을 확인해 주세요.');
    }
  }

  /* ───────────── 초기화 ───────────── */

  function init() {
    initSelects();

    $('year').addEventListener('change', fillDays);
    $('month').addEventListener('change', fillDays);

    bindSegments('calendar', function (v) {
      state.calendar = v;
      $('leapRow').hidden = v !== 'lunar';
      fillDays();
    });

    bindSegments('time', function (v) {
      state.timeMode = v;
      $('bandPanel').hidden = v !== 'band';
      $('exactPanel').hidden = v !== 'exact';
    });

    bindSegments('gender', function (v) { state.gender = v; });

    $('sajuForm').addEventListener('submit', onSubmit);

    // 3단계 흐름 버튼
    $('enterBtn').addEventListener('click', goForm);
    $('enterBtn2').addEventListener('click', goForm);
    $('backToStory').addEventListener('click', goStory);
    $('backToStoryFromResult').addEventListener('click', goStory);
    $('legendMoreBtn').addEventListener('click', function () {
      var legend = $('legend');
      if (legend) legend.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // 진입 화면: 기본은 인트로, #form 이면 입력 화면 바로
    if (/#form\b/.test(window.location.hash)) showScreen('form');
    else showScreen('story');

    // 미리보기/시연용: #demo, #demo=band, #demo=lunar 로 열면 예시 입력이 자동으로 채워진다.
    var demoMatch = (window.location.hash + window.location.search).match(/demo(?:=([a-z]+))?/);
    if (demoMatch) {
      var variant = demoMatch[1] || 'exact';
      $('year').value = '1990';
      $('month').value = '5';
      fillDays();
      $('day').value = '12';

      if (variant === 'lunar') {
        document.querySelector('[data-calendar="lunar"]').click();
        $('isLeap').checked = false;
        $('year').value = '1990';
        $('month').value = '4';
        fillDays();
        $('day').value = '18';
      }

      if (variant === 'band') {
        document.querySelector('[data-time="band"]').click();
        $('hourBand').value = '7';
      } else {
        document.querySelector('[data-time="exact"]').click();
        $('hour').value = '14';
        $('minute').value = '30';
      }
      onSubmit(new Event('submit'));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
