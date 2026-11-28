/*!
 * manseryeok.js — 한국 사주(四柱) 만세력 계산 엔진 (브라우저/Node 공용)
 *
 * - 연주: 입춘(태양황경 315°) 절입 시각 기준
 * - 월주: 12절(소한·입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설) 절입 기준
 * - 일주: 자정(00:00)에 바뀌는 연속 60간지 (조자시 기준)
 * - 시주: 2시간 단위 12시진, 천간은 그날 일간에서 오서둔(五鼠遁)으로 산출
 *
 * 절기 표: js/solar-terms-data.js (Skyfield + JPL DE440s, KST)
 * 음양력 표: js/lunar-data.js (KARI 기준, 1000~2050)
 * 순수 함수만 두고, 저장·전송은 하지 않는다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Manseryeok = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ────────────────────────── 기본 글자/오행 ────────────────────────── */

  var STEMS = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var STEMS_HANJA = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var BRANCHES_HANJA = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  var ELEMENTS = ['목', '화', '토', '금', '수'];
  var ELEMENTS_HANJA = { '목': '木', '화': '火', '토': '土', '금': '金', '수': '水' };
  var ELEMENT_OF_STEM = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var ELEMENT_OF_BRANCH = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];

  var TERM_NAMES = ['소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우',
    '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서',
    '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'];

  // 24절기 중 '절(節)'의 인덱스 → 그 절이 시작하는 월지(月支) 인덱스
  var JEOL_TO_MONTH_BRANCH = {
    0: 1,   // 소한 → 축월
    2: 2,   // 입춘 → 인월
    4: 3,   // 경칩 → 묘월
    6: 4,   // 청명 → 진월
    8: 5,   // 입하 → 사월
    10: 6,  // 망종 → 오월
    12: 7,  // 소서 → 미월
    14: 8,  // 입추 → 신월
    16: 9,  // 백로 → 유월
    18: 10, // 한로 → 술월
    20: 11, // 입동 → 해월
    22: 0   // 대설 → 자월
  };

  var MS_MIN = 60 * 1000;
  var KST_OFFSET_MS = 9 * 60 * MS_MIN;

  /* ────────────────────────── 절기 표 ────────────────────────── */

  function getSolarRaw() {
    if (typeof window !== 'undefined' && window.SOLAR_TERMS_RAW) return window.SOLAR_TERMS_RAW;
    if (typeof globalThis !== 'undefined' && globalThis.SOLAR_TERMS_RAW) return globalThis.SOLAR_TERMS_RAW;
    /* Node 테스트용 */
    return require('./solar-terms-data.js');
  }

  var _termCache = {};

  /** 해당 연도의 24절기 시각(epoch ms) 배열. 순서는 소한~동지. */
  function termsOfYear(year) {
    if (_termCache[year]) return _termCache[year];
    var raw = getSolarRaw();
    if (year < raw.startYear || year > raw.endYear) {
      throw new RangeError('절기 데이터 범위를 벗어났습니다 (' + raw.startYear + '~' + raw.endYear + '년)');
    }
    var chunk = raw.data.split('|')[year - raw.startYear];
    var out = new Array(24);
    var base = Date.UTC(year, 0, 1) - KST_OFFSET_MS; // 그 해 1월 1일 0시 KST
    for (var i = 0; i < 24; i++) {
      var code = chunk.substr(i * 4, 4);
      out[i] = base + parseInt(code, 36) * MS_MIN;
    }
    _termCache[year] = out;
    return out;
  }

  /** 주어진 순간(epoch ms) 직전에 지난 절기 정보를 돌려준다. */
  function lastTerm(ms) {
    var kstYear = new Date(ms + KST_OFFSET_MS).getUTCFullYear();
    var best = null;
    [kstYear - 1, kstYear].forEach(function (y) {
      var terms = termsOfYear(y);
      for (var i = 0; i < 24; i++) {
        if (terms[i] <= ms && (!best || terms[i] > best.time)) {
          best = { year: y, index: i, name: TERM_NAMES[i], time: terms[i] };
        }
      }
    });
    return best;
  }

  /** 주어진 순간 직전에 지난 '절(節)' — 월주가 바뀌는 12개 절기. */
  function lastJeol(ms) {
    var kstYear = new Date(ms + KST_OFFSET_MS).getUTCFullYear();
    var best = null;
    [kstYear - 1, kstYear].forEach(function (y) {
      var terms = termsOfYear(y);
      for (var i = 0; i < 24; i += 2) {
        if (terms[i] <= ms && (!best || terms[i] > best.time)) {
          best = { year: y, index: i, name: TERM_NAMES[i], time: terms[i] };
        }
      }
    });
    return best;
  }

  /* ────────────────────────── 음양력 변환 ────────────────────────── */

  function getLunarRaw() {
    if (typeof window !== 'undefined' && window.KOREAN_LUNAR_DATA) return window.KOREAN_LUNAR_DATA;
    if (typeof globalThis !== 'undefined' && globalThis.KOREAN_LUNAR_DATA) return globalThis.KOREAN_LUNAR_DATA;
    return require('./lunar-data.js');
  }

  var LUNAR = null;
  var _cumLunar = {};
  var _cumSolar = {};

  function lunarRaw() {
    if (!LUNAR) LUNAR = getLunarRaw();
    return LUNAR;
  }

  function lunarData(year) {
    return lunarRaw().data[year - lunarRaw().baseYear] >>> 0;
  }

  function leapMonthOf(year) {
    return (lunarData(year) >>> 12) & 0x0f;
  }

  function lunarYearDays(year) {
    return (lunarData(year) >>> 17) & 0x1ff;
  }

  function lunarMonthDays(year, month, isLeap) {
    var data = lunarData(year);
    if (isLeap && leapMonthOf(year) === month) {
      return ((data >>> 16) & 0x01) ? 30 : 29;
    }
    return ((data >>> (12 - month)) & 0x01) ? 30 : 29;
  }

  function solarYearDays(year) {
    return ((lunarData(year) >>> 30) & 0x01) ? 366 : 365;
  }

  var SOLAR_MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  function solarMonthDays(year, month) {
    if (month === 2 && ((lunarData(year) >>> 30) & 0x01)) return 29;
    return SOLAR_MONTH_DAYS[month - 1];
  }

  /** base년 1월 1일부터 year년 12월 31일까지의 누적 일수 (음력/양력 각각) */
  function daysBeforeLunarYear(year) {
    if (_cumLunar[year] !== undefined) return _cumLunar[year];
    var base = lunarRaw().baseYear;
    var total = 0;
    for (var y = base; y <= year; y++) total += lunarYearDays(y);
    _cumLunar[year] = total;
    return total;
  }

  function daysBeforeSolarYear(year) {
    if (_cumSolar[year] !== undefined) return _cumSolar[year];
    var base = lunarRaw().baseYear;
    var total = 0;
    for (var y = base; y <= year; y++) total += solarYearDays(y);
    _cumSolar[year] = total;
    return total;
  }

  function daysBeforeLunarMonth(year, month, includeLeap) {
    var days = 0;
    for (var m = 1; m <= month; m++) days += lunarMonthDays(year, m, false);
    if (includeLeap) {
      var lm = leapMonthOf(year);
      if (lm > 0 && lm < month + 1) days += lunarMonthDays(year, lm, true);
    }
    return days;
  }

  function lunarAbsDays(year, month, day, isLeap) {
    var days = daysBeforeLunarYear(year - 1) + daysBeforeLunarMonth(year, month - 1, true) + day;
    if (isLeap && leapMonthOf(year) === month) {
      days += lunarMonthDays(year, month, false);
    }
    return days;
  }

  function solarAbsDays(year, month, day) {
    var days = daysBeforeSolarYear(year - 1);
    for (var m = 1; m < month; m++) days += solarMonthDays(year, m);
    days += day;
    return days - lunarRaw().dayDiff;
  }

  /** 음력 → 양력. 존재하지 않는 날짜면 null */
  function lunarToSolar(ly, lm, ld, isLeap) {
    if (ly < lunarRaw().baseYear || ly > lunarRaw().lastYear) return null;
    if (lm < 1 || lm > 12 || ld < 1) return null;
    if (isLeap && leapMonthOf(ly) !== lm) return null;
    if (ld > lunarMonthDays(ly, lm, !!isLeap)) return null;

    var abs = lunarAbsDays(ly, lm, ld, !!isLeap);
    var sy = abs < solarAbsDays(ly + 1, 1, 1) ? ly : ly + 1;
    for (var m = 12; m >= 1; m--) {
      var first = solarAbsDays(sy, m, 1);
      if (abs >= first) {
        return { year: sy, month: m, day: abs - first + 1 };
      }
    }
    return null;
  }

  /** 양력 → 음력. {year, month, day, isLeap} */
  function solarToLunar(sy, sm, sd) {
    var abs = solarAbsDays(sy, sm, sd);
    var ly = abs >= lunarAbsDays(sy, 1, 1, false) ? sy : sy - 1;
    for (var m = 12; m >= 1; m--) {
      if (abs >= lunarAbsDays(ly, m, 1, false)) {
        var isLeap = false;
        if (leapMonthOf(ly) === m) {
          isLeap = abs >= lunarAbsDays(ly, m, 1, true);
        }
        var day = abs - lunarAbsDays(ly, m, 1, isLeap) + 1;
        return { year: ly, month: m, day: day, isLeap: isLeap };
      }
    }
    return null;
  }

  /* ────────────────────────── 사주 계산 ────────────────────────── */

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  var _epochDayCache = {};

  /** 양력 날짜의 연속 일수(1970-01-01 = 0). 60갑자 일진은 여기에 고정 오프셋을 더해 구한다. */
  function epochDay(y, m, d) {
    var key = y + '-' + m + '-' + d;
    if (_epochDayCache[key] !== undefined) return _epochDayCache[key];
    var v = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
    _epochDayCache[key] = v;
    return v;
  }

  function dayGanji(y, m, d) {
    var n = epochDay(y, m, d);
    return { stem: mod(n + 7, 10), branch: mod(n + 5, 12) };
  }

  function hourBranchOf(hour) {
    return Math.floor(mod(hour + 1, 24) / 2);
  }

  function hourStemOf(dayStem, hourBranch) {
    return mod((dayStem % 5) * 2 + hourBranch, 10);
  }

  function pillar(stemIdx, branchIdx) {
    return {
      stem: stemIdx,
      branch: branchIdx,
      stemKo: STEMS[stemIdx],
      branchKo: BRANCHES[branchIdx],
      stemHanja: STEMS_HANJA[stemIdx],
      branchHanja: BRANCHES_HANJA[branchIdx],
      stemElement: ELEMENT_OF_STEM[stemIdx],
      branchElement: ELEMENT_OF_BRANCH[branchIdx]
    };
  }

  /**
   * 사주 계산.
   * @param {Object} input
   *   year, month, day   {number} 입력한 날짜 (isLunar면 음력 날짜)
   *   isLunar            {boolean}
   *   isLeapMonth        {boolean} 음력 윤달 여부
   *   hour, minute       {number} 0~23 / 0~59 (모르면 hourUnknown: true)
   *   hourUnknown        {boolean}
   *   gender             {'male'|'female'}
   */
  function calculate(input) {
    var y = input.year, m = input.month, d = input.day;
    var isLunar = !!input.isLunar;
    var isLeap = !!input.isLeapMonth;
    var hourUnknown = !!input.hourUnknown;
    var gender = input.gender === 'female' ? 'female' : 'male';

    // 1) 양력 날짜 확정
    var solar;
    if (isLunar) {
      solar = lunarToSolar(y, m, d, isLeap);
      if (!solar) throw new RangeError('해당 음력 날짜는 존재하지 않습니다.');
    } else {
      if (m < 1 || m > 12 || d < 1 || d > solarMonthDays(y, m)) {
        throw new RangeError('해당 양력 날짜는 존재하지 않습니다.');
      }
      solar = { year: y, month: m, day: d };
    }

    // 2) 출생 시각 (KST)
    var hour = hourUnknown ? 0 : Math.max(0, Math.min(23, input.hour || 0));
    var minute = hourUnknown ? 0 : Math.max(0, Math.min(59, input.minute || 0));
    var instant = Date.UTC(solar.year, solar.month - 1, solar.day, hour, minute) - KST_OFFSET_MS;

    // 3) 절기
    var term = lastTerm(instant);
    var jeol = lastJeol(instant);
    var ipchunThisYear = termsOfYear(solar.year)[2];
    var sajuYear = instant >= ipchunThisYear ? solar.year : solar.year - 1;

    // 4) 연주: (연도 - 4) % 10 / 12
    var yearStem = mod(sajuYear - 4, 10);
    var yearBranch = mod(sajuYear - 4, 12);

    // 5) 월주: 절입으로 시작하는 12개월, 월간은 연간에서 오호둔으로 산출
    var monthBranch = JEOL_TO_MONTH_BRANCH[jeol.index];
    var monthOrder = mod(monthBranch - 2, 12); // 인월 = 0
    var monthStem = mod((yearStem % 5) * 2 + 2 + monthOrder, 10);

    // 6) 일주: 자정 기준 연속 60간지
    var day = dayGanji(solar.year, solar.month, solar.day);

    // 7) 시주
    var hourPillar = null;
    if (!hourUnknown) {
      var hb = hourBranchOf(hour);
      hourPillar = pillar(hourStemOf(day.stem, hb), hb);
    }

    var pillars = {
      year: pillar(yearStem, yearBranch),
      month: pillar(monthStem, monthBranch),
      day: pillar(day.stem, day.branch),
      hour: hourPillar
    };

    // 8) 오행 분포
    var counts = { '목': 0, '화': 0, '토': 0, '금': 0, '수': 0 };
    ['year', 'month', 'day', 'hour'].forEach(function (key) {
      var p = pillars[key];
      if (!p) return;
      counts[p.stemElement] += 1;
      counts[p.branchElement] += 1;
    });

    var charCount = hourPillar ? 8 : 6;

    // 9) 대운 방향 (양년 남자·음년 여자 = 순행)
    var isYangYear = yearStem % 2 === 0;
    var forward = (isYangYear && gender === 'male') || (!isYangYear && gender === 'female');

    return {
      solar: solar,
      lunar: solarToLunar(solar.year, solar.month, solar.day),
      inputDate: { year: y, month: m, day: d, isLunar: isLunar, isLeapMonth: isLeap },
      time: { hour: hour, minute: minute, unknown: hourUnknown },
      gender: gender,
      pillars: pillars,
      sajuYear: sajuYear,
      animal: ANIMALS[yearBranch],
      term: { name: term.name, time: term.time, year: term.year, index: term.index },
      jeol: { name: jeol.name, time: jeol.time, year: jeol.year },
      monthOrder: monthOrder,
      elementCounts: counts,
      charCount: charCount,
      daewoonForward: forward,
      dayMaster: describeDayMaster(day.stem, counts, charCount)
    };
  }

  /* ────────────────────────── 일간 기질 콘텐츠 ────────────────────────── */

  var DAY_MASTER = {
    0: {
      title: '갑목(甲木) · 곧게 자라는 큰 나무',
      keyword: '개척 · 정면돌파',
      lines: [
        '한번 세운 목표는 위로 곧게 뻗어 끝까지 밀고 나가는 추진력이 있다.',
        '윗사람 앞에서도 당당하고, 새 일을 처음 여는 자리에서 힘을 낸다.',
        '다만 휘어지기 싫어하는 고집이 있어, 때로는 꺾일 줄 아는 유연함이 필요하다.'
      ],
      fit: '새로운 시장·새 프로젝트를 여는 자리, 사람을 이끄는 자리'
    },
    1: {
      title: '을목(乙木) · 유연한 덩굴과 화초',
      keyword: '적응 · 인간관계',
      lines: [
        '부드럽게 휘어지면서도 제 자리를 끝내 찾아내는 사람이다.',
        '분위기를 빨리 읽고 사람과 사람 사이를 잇는 재주가 있다.',
        '겉은 온순해 보여도 속으로는 셈이 빠르고 야무지다.'
      ],
      fit: '영업·상담·제휴처럼 사람과 관계를 쌓는 일'
    },
    2: {
      title: '병화(丙火) · 세상을 밝히는 태양',
      keyword: '열정 · 존재감',
      lines: [
        '감정이 밝고 시원해 어디에 서든 분위기를 환하게 만든다.',
        '표현이 솔직하고 뒤끝이 적어 곁에 있는 사람이 편안해진다.',
        '다만 감정의 기복과 즉흥적인 지출은 스스로 다스려야 한다.'
      ],
      fit: '사람 앞에 서는 일, 홍보·방송·강의처럼 드러나는 자리'
    },
    3: {
      title: '정화(丁火) · 어둠을 밝히는 촛불',
      keyword: '섬세 · 통찰',
      lines: [
        '조용하지만 한 사람을 깊게 비추는 따뜻함이 있다.',
        '직감과 눈치가 빠르고, 분위기의 미세한 변화를 먼저 알아차린다.',
        '생각이 많아 혼자 삭이는 시간이 필요한 사람이다.'
      ],
      fit: '전문직·연구·기획처럼 깊게 파고드는 일'
    },
    4: {
      title: '무토(戊土) · 묵직한 큰 산',
      keyword: '신뢰 · 안정',
      lines: [
        '쉽게 흔들리지 않는 중심이 있어 주변 사람들이 기댄다.',
        '말보다 행동으로 신뢰를 쌓고, 맡은 일은 끝까지 책임진다.',
        '변화가 급할 때 몸이 먼저 굳으니, 작게 자주 움직이는 것이 좋다.'
      ],
      fit: '사업·관리·현장처럼 책임과 지속성이 필요한 자리'
    },
    5: {
      title: '기토(己土) · 만물을 키우는 논밭',
      keyword: '수용 · 실무',
      lines: [
        '사람을 받아들이고 돌보는 힘이 좋아 곁에 있으면 편안해진다.',
        '실무 감각이 밝고 디테일을 놓치지 않는다.',
        '속마음을 잘 드러내지 않아 서운함이 쌓이기 쉬우니, 자주 말하는 것이 좋다.'
      ],
      fit: '기획·총무·돌봄처럼 세심함이 필요한 일'
    },
    6: {
      title: '경금(庚金) · 벼려진 칼',
      keyword: '결단 · 추진',
      lines: [
        '옳고 그름이 분명하고 결정이 빠르다.',
        '한번 마음먹으면 거침없이 밀고 나가 주변이 놀란다.',
        '말이 직선적이라 상대가 세게 느낄 수 있으니, 한 박자 쉬고 말하는 것이 좋다.'
      ],
      fit: '계약·영업·기술처럼 승부와 판단이 중요한 일'
    },
    7: {
      title: '신금(辛金) · 정교한 보석',
      keyword: '정확 · 완성도',
      lines: [
        '감각이 예리하고 완성도에 대한 기준이 높다.',
        '티나는 것을 싫어하고 매사에 깔끔하다.',
        '예민함이 강점이자 약점이니, 컨디션 관리가 곧 실력이다.'
      ],
      fit: '디자인·품질·검수처럼 정교함이 무기인 일'
    },
    8: {
      title: '임수(壬水) · 흐르는 큰 강',
      keyword: '유연 · 확장',
      lines: [
        '생각이 넓고 유연해 어떤 상황에도 잘 적응한다.',
        '아이디어가 많고 사람을 크게 담아낸다.',
        '일을 벌이는 힘에 비해 마무리가 약할 수 있으니, 마감을 정해 두는 것이 좋다.'
      ],
      fit: '해외·유통·영업처럼 판을 넓히는 일'
    },
    9: {
      title: '계수(癸水) · 촉촉한 이슬비',
      keyword: '감수성 · 지혜',
      lines: [
        '조용히 스며들어 사람 마음을 움직이는 힘이 있다.',
        '관찰력과 기억력이 좋아 흐름을 읽는 데 능하다.',
        '생각이 많아 시작이 늦어질 수 있으니, 작게라도 먼저 시도하는 것이 좋다.'
      ],
      fit: '교육·상담·글쓰기처럼 사람을 이해하는 일'
    }
  };

  function describeDayMaster(stem, counts, charCount) {
    var base = DAY_MASTER[stem];
    var element = ELEMENT_OF_STEM[stem];
    var yinYang = stem % 2 === 0 ? '양(陽)' : '음(陰)';

    // 가장 많은 오행 / 비어 있는 오행
    var maxEl = ELEMENTS[0];
    ELEMENTS.forEach(function (e) { if (counts[e] > counts[maxEl]) maxEl = e; });
    var missing = ELEMENTS.filter(function (e) { return counts[e] === 0; });

    var balance;
    if (missing.length > 0) {
      balance = missing.map(function (e) { return ELEMENTS_HANJA[e] + '(' + e + ')'; }).join('·') + ' 기운이 비어 있다. 그 기운을 채워 주는 자리와 습관을 곁에 두는 것이 좋다.';
    } else if (counts[maxEl] >= Math.ceil(charCount / 2) + 1) {
      balance = maxEl + ' 기운이 유난히 강하다. 강한 기운은 안으로 삭이면 몸이 무거워지니, 밖으로 쏟아내는 활동을 택하는 것이 좋다.';
    } else {
      balance = '다섯 기운이 고르게 섞여 있다. 때에 따라 태도를 바꾸는 것이 이 사람의 재주요, 어느 한 곳에 매이지 않는 것이 힘이다.';
    }

    return {
      stem: STEMS[stem],
      stemHanja: STEMS_HANJA[stem],
      element: element,
      elementHanja: ELEMENTS_HANJA[element],
      yinYang: yinYang,
      title: base.title,
      keyword: base.keyword,
      lines: base.lines.slice(),
      fit: base.fit,
      balance: balance,
      dominantElement: maxEl,
      missingElements: missing
    };
  }

  /* ────────────────────────── 시진 안내 ────────────────────────── */

  var HOUR_BANDS = [
    { branch: 0, label: '자시', range: '23:00~01:00' },
    { branch: 1, label: '축시', range: '01:00~03:00' },
    { branch: 2, label: '인시', range: '03:00~05:00' },
    { branch: 3, label: '묘시', range: '05:00~07:00' },
    { branch: 4, label: '진시', range: '07:00~09:00' },
    { branch: 5, label: '사시', range: '09:00~11:00' },
    { branch: 6, label: '오시', range: '11:00~13:00' },
    { branch: 7, label: '미시', range: '13:00~15:00' },
    { branch: 8, label: '신시', range: '15:00~17:00' },
    { branch: 9, label: '유시', range: '17:00~19:00' },
    { branch: 10, label: '술시', range: '19:00~21:00' },
    { branch: 11, label: '해시', range: '21:00~23:00' }
  ];

  return {
    STEMS: STEMS,
    STEMS_HANJA: STEMS_HANJA,
    BRANCHES: BRANCHES,
    BRANCHES_HANJA: BRANCHES_HANJA,
    ELEMENTS: ELEMENTS,
    ELEMENTS_HANJA: ELEMENTS_HANJA,
    TERM_NAMES: TERM_NAMES,
    HOUR_BANDS: HOUR_BANDS,
    termsOfYear: termsOfYear,
    lastTerm: lastTerm,
    lastJeol: lastJeol,
    lunarToSolar: lunarToSolar,
    solarToLunar: solarToLunar,
    leapMonthOf: leapMonthOf,
    lunarMonthDays: lunarMonthDays,
    solarMonthDays: solarMonthDays,
    dayGanji: dayGanji,
    calculate: calculate,
    version: '1.0.0'
  };
});
