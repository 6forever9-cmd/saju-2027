/*!
 * share-card.js — '2027 정미년 할머니신 점괘 1장 카드' 생성·저장·공유
 *
 * · 카드에는 일간·오행 요약과 한 줄 신탁만 담는다. 이름·생년월일시는 넣지 않는다.
 * · 그림은 브라우저 안장 Canvas(HTMLCanvasElement)로만 그리고, 이미지는 어디로도 전송되지 않는다.
 * · 공유는 Web Share API → 클립보드 복사 순으로 떨어진다.
 */
(function () {
  'use strict';

  var M = window.Manseryeok;

  var SITE_URL = 'https://6forever9-cmd.github.io/saju-2027/';
  var SITE_LABEL = '6forever9-cmd.github.io/saju-2027';
  var FILE_NAME = 'saju-2027-card.png';
  var CARD_W = 1080;
  var CARD_H = 1350;

  var SANS = '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", "Noto Sans CJK KR", "Malgun Gothic", sans-serif';
  var SERIF = '"Nanum Myeongjo", "Noto Serif KR", "Noto Serif CJK KR", "AppleMyungjo", "Batang", serif';

  /* ───────────── 일간별 2027 정미년 재물운 키워드 + 한 줄 신탁 ───────────── */

  var FORTUNE = {
    '갑': {
      money: '새 땅에 뿌리내리기',
      oracle: '2027년의 돈은 네가 이미 아는 길에서 오지 않는다. 겁내지 말고 첫 삽을 떠라. 뿌리만 내리면 그 땅이 네 것이 된다.'
    },
    '을': {
      money: '사람 따라 들어오는 돈',
      oracle: '곧게만 가려 하면 꺾인다. 한 번 휘어 주면 네가 서 있던 그 자리가 길이 된다. 사람이 곧 네 재물이다.'
    },
    '병': {
      money: '드러낸 만큼 커지는 돈',
      oracle: '네가 밝히는 만큼 어둠이 물러난다. 2027년엔 자리를 비켜 서지 마라. 숨은 해에는 숨은 만큼만 온다.'
    },
    '정': {
      money: '작게 시작해 깊게 파는 돈',
      oracle: '큰불은 남이 피워라. 너는 네 촛불 하나만 끝까지 지켜라. 그 불 하나가 방 하나를 다 밝힌다.'
    },
    '무': {
      money: '버틴 자리에 쌓이는 돈',
      oracle: '서두르는 놈이 먼저 지친다. 네가 묵직하게 버틴 그 자리에 2027년의 돈이 하나씩 쌓인다.'
    },
    '기': {
      money: '심어야 거두는 돈',
      oracle: '올해 뿌린 씨앗은 내년에 너를 먹여 살린다. 조급해 말고 오늘 한 줄만 더 심어라.'
    },
    '경': {
      money: '벼릴 때 빛나는 돈',
      oracle: '칼은 갈아야 빛나고, 기회는 벼어야 내 것이 된다. 망설이는 사이 문이 닫힌다. 뽑을 때는 뽑아라.'
    },
    '신': {
      money: '완성도가 값이 되는 돈',
      oracle: '대충 만든 하나가 네 이름을 깎는다. 2027년엔 개수보다 하나의 완성이다. 그 하나가 값을 매긴다.'
    },
    '임': {
      money: '막힌 곳을 뚫어 만드는 돈',
      oracle: '좁은 길에 머물지 마라. 막힌 곳을 뚫으면 새 강이 생기고, 그 강에 돈이 흐른다.'
    },
    '계': {
      money: '소리 없이 스며드는 돈',
      oracle: '요란한 곳에 돈은 없다. 시끄러운 판을 한 걸음 나와, 조용히 스며드는 자리를 보아라.'
    }
  };

  var FALLBACK = {
    money: '기운을 세우는 해',
    oracle: '네 여덟 글자에 새겨진 기운은 네가 이미 알고 있다. 2027년엔 그 기운을 숨기지 마라.'
  };

  /* ───────────── 카드 문안 만들기 ───────────── */

  function elementName(el) {
    return el + '(' + M.ELEMENTS_HANJA[el] + ')';
  }

  function describe(r) {
    var dm = r.dayMaster;
    var f = FORTUNE[dm.stem] || FALLBACK;

    var elementLine = elementName(dm.dominantElement) + ' 기운이 가장 강한 사주';
    if (dm.missingElements && dm.missingElements.length) {
      elementLine += ' · ' + dm.missingElements.map(elementName).join('·') + ' 기운은 비어 있음';
    }

    var dayLine = dm.stem + dm.element + '(' + dm.stemHanja + dm.elementHanja + ')';

    return {
      dayLine: dayLine,
      dayHanja: dm.yinYang + ' ' + dm.element + '(' + dm.elementHanja + ')',
      money: f.money,
      oracle: f.oracle,
      elementLine: elementLine,
      shareText: '내 2027년 정미년 점괘: ' + dayLine + ' · 재물운 키워드 "' + f.money + '"\n\n' +
        '“' + f.oracle + '”\n\n너도 할머니신께 여덟 글자 올려 보라 👉 ' + SITE_URL
    };
  }

  /* ───────────── Canvas 그리기 ───────────── */

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* 단어 단위로 먼저 끊고, 한 단어가 폭을 넘을 때만 글자 단위로 쪼갠다(단어 중간이 잘리지 않게). */
  function wrapText(ctx, text, maxWidth) {
    var words = text.split(' ');
    var lines = [];
    var line = '';
    words.forEach(function (word) {
      if (!word) return;
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= maxWidth) { line = test; return; }
      if (line) { lines.push(line); line = ''; }
      var chunk = '';
      for (var c = 0; c < word.length; c++) {
        var ch = word.charAt(c);
        if (chunk && ctx.measureText(chunk + ch).width > maxWidth) { lines.push(chunk); chunk = ch; }
        else chunk += ch;
      }
      line = chunk;
    });
    if (line) lines.push(line);
    return lines;
  }

  /* 주어진 폭·줄수에 들어가도록 글자 크기를 줄여 가며 줄을 만든다. */
  function fitLines(ctx, text, maxWidth, maxLines, maxSize, minSize, weight, family) {
    for (var size = maxSize; size >= minSize; size -= 2) {
      ctx.font = weight + ' ' + size + 'px ' + family;
      var lines = wrapText(ctx, text, maxWidth);
      if (lines.length <= maxLines) return { size: size, lines: lines };
    }
    ctx.font = weight + ' ' + minSize + 'px ' + family;
    return { size: minSize, lines: wrapText(ctx, text, maxWidth) };
  }

  function drawCard(r) {
    var d = describe(r);
    var canvas = document.createElement('canvas');
    canvas.width = CARD_W;
    canvas.height = CARD_H;
    var ctx = canvas.getContext('2d');
    var cx = CARD_W / 2;

    /* 배경 — 어두운 신당 */
    ctx.fillStyle = '#08060f';
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    var bg = ctx.createLinearGradient(0, 0, 0, CARD_H);
    bg.addColorStop(0, '#1b1230');
    bg.addColorStop(0.42, '#120c22');
    bg.addColorStop(1, '#08060f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    /* 위쪽 촛불 불빛 */
    var ember = ctx.createRadialGradient(cx, 60, 0, cx, 60, 620);
    ember.addColorStop(0, 'rgba(224, 86, 58, 0.34)');
    ember.addColorStop(0.45, 'rgba(224, 86, 58, 0.10)');
    ember.addColorStop(1, 'rgba(224, 86, 58, 0)');
    ctx.fillStyle = ember;
    ctx.fillRect(0, 0, CARD_W, 700);

    /* 아래쪽 금빛 잔광 */
    var glow = ctx.createRadialGradient(cx, CARD_H - 40, 0, cx, CARD_H - 40, 520);
    glow.addColorStop(0, 'rgba(242, 201, 140, 0.14)');
    glow.addColorStop(1, 'rgba(242, 201, 140, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, CARD_H - 560, CARD_W, 560);

    /* 丁未 워터마크 */
    ctx.save();
    ctx.globalAlpha = 0.038;
    ctx.fillStyle = '#f2c98c';
    ctx.font = '400 430px ' + SERIF;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('丁未', cx, 760);
    ctx.restore();

    /* 금빛 테두리 */
    ctx.strokeStyle = 'rgba(242, 201, 140, 0.34)';
    ctx.lineWidth = 2;
    roundRect(ctx, 40, 40, CARD_W - 80, CARD_H - 80, 18);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(242, 201, 140, 0.12)';
    ctx.lineWidth = 1;
    roundRect(ctx, 58, 58, CARD_W - 116, CARD_H - 116, 12);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    /* 상단 제목 */
    ctx.fillStyle = '#f2c98c';
    ctx.font = '700 32px ' + SANS;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px'; // 미지원 브라우저는 무시
    ctx.fillText('🕯️  2027 정미년 할머니신 점괘', cx, 150);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    /* 구분선 ✦ */
    ctx.strokeStyle = 'rgba(242, 201, 140, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 230, 206); ctx.lineTo(cx - 36, 206);
    ctx.moveTo(cx + 36, 206); ctx.lineTo(cx + 230, 206);
    ctx.stroke();
    ctx.fillStyle = 'rgba(242, 201, 140, 0.75)';
    ctx.font = '400 22px ' + SANS;
    ctx.fillText('✦', cx, 207);

    /* 일간 */
    ctx.fillStyle = '#ffe3b6';
    ctx.font = '700 78px ' + SERIF;
    ctx.fillText(d.dayLine, cx, 300);

    ctx.fillStyle = 'rgba(242, 201, 140, 0.82)';
    ctx.font = '700 20px ' + SANS;
    ctx.fillText(d.dayHanja, cx, 366);

    /* 2027 재물운 키워드 */
    var moneyFit = fitLines(ctx, '2027 재물운 · ' + d.money, 830, 2, 40, 26, '700', SANS);
    ctx.fillStyle = '#f2c98c';
    ctx.font = '700 ' + moneyFit.size + 'px ' + SANS;
    moneyFit.lines.forEach(function (line, i) {
      ctx.fillText(line, cx, 432 + i * (moneyFit.size * 1.34));
    });

    /* 오행 요약 */
    var elFit = fitLines(ctx, d.elementLine, 800, 2, 27, 20, '400', SANS);
    ctx.fillStyle = 'rgba(201, 192, 230, 0.86)';
    ctx.font = '400 ' + elFit.size + 'px ' + SANS;
    var elStart = 432 + moneyFit.lines.length * (moneyFit.size * 1.34) + 22;
    elFit.lines.forEach(function (line, i) {
      ctx.fillText(line, cx, elStart + i * (elFit.size * 1.4));
    });

    /* 한 줄 신탁 */
    var oracleTop = Math.max(552, elStart + elFit.lines.length * (elFit.size * 1.4) + 44);
    var oracleBottom = 1104;
    var oracleFit = fitLines(ctx, d.oracle, 800, 4, 64, 34, '400', SERIF);

    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#e0563a';
    ctx.font = '400 96px ' + SERIF;
    ctx.textAlign = 'center';
    ctx.fillText('“', cx - 400, oracleTop + 6);
    ctx.restore();

    ctx.fillStyle = '#f7f2ff';
    ctx.font = '400 ' + oracleFit.size + 'px ' + SERIF;
    var lh = oracleFit.size * 1.62;
    var blockH = oracleFit.lines.length * lh;
    var startY = oracleTop + Math.max(0, (oracleBottom - oracleTop - blockH) / 2) + lh / 2;
    oracleFit.lines.forEach(function (line, i) {
      ctx.fillText(line, cx, startY + i * lh);
    });

    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#e0563a';
    ctx.font = '400 96px ' + SERIF;
    var lastLine = oracleFit.lines[oracleFit.lines.length - 1] || '';
    var lastW = ctx.measureText(lastLine).width;
    var lastY = startY + (oracleFit.lines.length - 1) * lh + 20;
    ctx.fillText('”', Math.min(cx + lastW / 2 + 26, cx + 468), lastY);
    ctx.restore();

    /* 하단 — 무료 점사 링크 */
    ctx.strokeStyle = 'rgba(242, 201, 140, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 150, 1150); ctx.lineTo(cx + 150, 1150);
    ctx.stroke();

    ctx.fillStyle = 'rgba(201, 192, 230, 0.78)';
    ctx.font = '400 24px ' + SANS;
    ctx.fillText('무료 점사 보기', cx - 14, 1190);
    ctx.fillStyle = 'rgba(242, 201, 140, 0.9)';
    ctx.font = '400 26px ' + SANS;
    ctx.fillText('→', cx + 96, 1189);

    ctx.fillStyle = '#f2c98c';
    ctx.font = '700 34px ' + SANS;
    ctx.fillText(SITE_LABEL, cx, 1240);

    ctx.fillStyle = 'rgba(160, 152, 190, 0.62)';
    ctx.font = '400 19px ' + SANS;
    ctx.fillText('전통 명리학 기반 참고용 콘텐츠 · 생년월일시는 담기지 않습니다', cx, 1292);

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          if (blob) resolve(blob); else reject(new Error('이미지를 만들지 못했습니다.'));
        }, 'image/png');
      } else {
        reject(new Error('이 브라우저는 이미지 저장을 지원하지 않습니다.'));
      }
    });
  }

  function sanitizeName(stem) {
    return 'saju-2027-card-' + (stem || '') + '.png';
  }

  /* ───────────── 토스트 ───────────── */

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  /* ───────────── 미리보기 모달 ───────────── */

  var modal = null;
  var lastObjectUrl = null;
  var lastCanvas = null;

  function buildModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'share-modal';
    modal.id = 'shareModal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', '내 점괘 카드 미리보기');
    modal.innerHTML =
      '<div class="share-modal-panel">' +
      '  <button type="button" class="share-modal-close" id="shareModalClose" aria-label="닫기">✕</button>' +
      '  <p class="share-modal-title">🕯️ 네 점괘 카드가 나왔다</p>' +
      '  <div class="share-modal-shot"><img id="shareModalImg" alt="2027 정미년 할머니신 점괘 카드 미리보기" decoding="async"></div>' +
      '  <p class="share-modal-hint">이미지를 <b>길게 눌러</b> 사진에 저장하거나, 아래 버튼을 누르세요.</p>' +
      '  <a class="share-modal-save" id="shareModalSave" download="' + FILE_NAME + '">📥 이미지로 저장(PNG)</a>' +
      '  <p class="share-modal-note">카드에는 일간·오행·한 줄 신탁만 담깁니다 · 생년월일시·이름 없음</p>' +
      '</div>';
    document.body.appendChild(modal);

    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
    modal.querySelector('#shareModalClose').addEventListener('click', closeModal);
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.classList.remove('share-modal-open');
    if (lastObjectUrl) {
      // 미리보기 이미지는 그대로 두고 URL만 정리하지 않는다(저장 링크가 같은 URL을 쓴다).
    }
  }

  function openPreview(canvas, blob, stem) {
    buildModal();
    if (lastObjectUrl) { try { URL.revokeObjectURL(lastObjectUrl); } catch (e) {} }
    lastObjectUrl = URL.createObjectURL(blob);
    var img = modal.querySelector('#shareModalImg');
    img.src = lastObjectUrl;
    var save = modal.querySelector('#shareModalSave');
    save.href = lastObjectUrl;
    save.setAttribute('download', sanitizeName(stem));
    modal.hidden = false;
    document.body.classList.add('share-modal-open');
    var close = modal.querySelector('#shareModalClose');
    if (close && close.focus) close.focus({ preventScroll: true });
  }

  /* ───────────── 저장 / 공유 동작 ───────────── */

  function saveCard(r) {
    try {
      var canvas = drawCard(r);
      lastCanvas = canvas;
      canvasToBlob(canvas).then(function (blob) {
        // 다운로드가 막히는 모바일(인앱 브라우저·iOS Safari)을 위해 미리보기 모달을 함께 띄운다.
        openPreview(canvas, blob, r.dayMaster.stem);
        toast('카드가 완성됐어요! 길게 눌러 저장하세요');
      }).catch(function (err) {
        toast(err && err.message ? err.message : '카드를 만들지 못했어요.');
      });
    } catch (err) {
      toast('카드를 만들지 못했어요.');
    }
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy-failed'));
      } catch (e) { reject(e); }
    });
  }

  function copyFallback(text) {
    var el = document.getElementById('copyFallback');
    var area = document.getElementById('copyFallbackText');
    if (!el || !area) { toast('링크를 복사하지 못했어요. 주소창의 주소를 복사해 주세요.'); return; }
    area.value = text;
    el.hidden = false;
    area.focus({ preventScroll: true });
    area.select();
  }

  function shareLink(r) {
    var d = describe(r);
    var payload = { title: '내 2027년 정미년 점괘 — 할머니신의 한 줄 신탁', text: d.shareText, url: SITE_URL };

    function fallbackCopy() {
      copyText(SITE_URL + '\n\n' + d.shareText).then(function () {
        toast('링크가 복사됐어요!');
      }).catch(function () {
        toast('링크가 복사되지 않아 직접 골라 주세요');
        copyFallback(SITE_URL + '\n\n' + d.shareText);
      });
    }

    if (!(navigator.share)) { fallbackCopy(); return; }

    // 카드 이미지까지 함께 보낼 수 있으면 이미지+문구, 아니면 링크 공유.
    try {
      var canvas = drawCard(r);
      canvasToBlob(canvas).then(function (blob) {
        var file = null;
        try { file = new File([blob], sanitizeName(r.dayMaster.stem), { type: 'image/png' }); } catch (e) { file = null; }
        var data = payload;
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
          data = { files: [file], title: payload.title, text: d.shareText };
        }
        navigator.share(data).catch(function (err) {
          if (err && err.name === 'AbortError') return; // 사용자가 공유 시트를 닫음
          copyText(SITE_URL + '\n\n' + d.shareText).then(function () { toast('링크가 복사됐어요!'); })
            .catch(function () { copyFallback(SITE_URL + '\n\n' + d.shareText); });
        });
      }).catch(function () {
        navigator.share(payload).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy();
        });
      });
    } catch (e) {
      navigator.share(payload).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        fallbackCopy();
      });
    }
  }

  /* ───────────── 결과 화면에 붙이기 ───────────── */

  var current = null;
  var keyBound = false;

  function mount(result) {
    current = result;

    var saveBtn = document.getElementById('saveCardBtn');
    var shareBtn = document.getElementById('shareLinkBtn');
    if (saveBtn) saveBtn.addEventListener('click', function () { saveCard(current); });
    if (shareBtn) shareBtn.addEventListener('click', function () { shareLink(current); });

    var copyClose = document.getElementById('copyFallbackClose');
    if (copyClose && !copyClose.dataset.bound) {
      copyClose.dataset.bound = '1';
      copyClose.addEventListener('click', function () {
        var el = document.getElementById('copyFallback');
        if (el) el.hidden = true;
      });
    }

    buildModal();
    if (!keyBound) {
      keyBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal && !modal.hidden) closeModal();
      });
    }
  }

  window.ShareCard = {
    drawCard: drawCard,
    describe: describe,
    saveCard: saveCard,
    shareLink: shareLink,
    mount: mount,
    toast: toast,
    getLastCanvas: function () { return lastCanvas; },
    SITE_URL: SITE_URL
  };
})();
