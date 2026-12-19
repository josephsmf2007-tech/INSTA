(function () {
  if (window.__VISTABOX_INITIALIZED__) return;
  window.__VISTABOX_INITIALIZED__ = true;

  var cursorMode = false;
  var cursorX = Math.round(window.innerWidth / 2);
  var cursorY = Math.round(window.innerHeight / 2);
  var cursorEl = null;

  function ensureCursor() {
    if (cursorEl) return cursorEl;
    cursorEl = document.createElement('div');
    cursorEl.id = 'vistabox-virtual-cursor';
    cursorEl.style.left = cursorX + 'px';
    cursorEl.style.top = cursorY + 'px';
    document.body.appendChild(cursorEl);
    return cursorEl;
  }

  function updateCursor(dx, dy) {
    cursorX = Math.max(0, Math.min(window.innerWidth - 4, cursorX + dx));
    cursorY = Math.max(0, Math.min(window.innerHeight - 4, cursorY + dy));
    var el = ensureCursor();
    el.style.left = cursorX + 'px';
    el.style.top = cursorY + 'px';
  }

  function getActiveVideo() {
    var videos = Array.prototype.slice.call(document.querySelectorAll('video'));
    if (!videos.length) return null;
    var best = null;
    var bestScore = -1;
    var midY = window.innerHeight / 2;
    videos.forEach(function (v) {
      var rect = v.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      var center = rect.top + rect.height / 2;
      var score = 10000 - Math.abs(center - midY);
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    });
    return best;
  }

  function notifyInputFocus() {
    var active = document.activeElement;
    var tag = active ? (active.tagName || '').toUpperCase() : '';
    var isEditable = tag === 'INPUT' || tag === 'TEXTAREA' || (active && active.isContentEditable);
    if (window.VistaBoxBridge && typeof window.VistaBoxBridge.setInputFocused === 'function') {
      window.VistaBoxBridge.setInputFocused(!!isEditable);
    }
  }

  document.addEventListener('focusin', notifyInputFocus, true);
  document.addEventListener('focusout', function () {
    setTimeout(notifyInputFocus, 50);
  }, true);

  function findScrollableContainer(el) {
    var curr = el;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      var style = window.getComputedStyle(curr);
      var canScrollY = (style.overflowY === 'auto' || style.overflowY === 'scroll') && curr.scrollHeight > curr.clientHeight + 40;
      if (canScrollY) return curr;
      curr = curr.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  function scrollStep(direction) {
    var video = getActiveVideo();
    var target = findScrollableContainer(video || document.body);
    var delta = Math.round((target.clientHeight || window.innerHeight) * 0.92);
    target.scrollBy({
      top: direction * delta,
      behavior: 'auto'
    });
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', {
        key: direction > 0 ? 'ArrowDown' : 'ArrowUp',
        bubbles: true
      }));
    } catch (e) {}
  }

  window.__VISTABOX_KEY__ = function (cmd) {
    if (cmd === 'CURSOR_TOGGLE') {
      cursorMode = !cursorMode;
      var el = ensureCursor();
      el.style.display = cursorMode ? 'block' : 'none';
      return;
    }

    if (cursorMode) {
      var step = 28;
      if (cmd === 'UP') return updateCursor(0, -step);
      if (cmd === 'DOWN') return updateCursor(0, step);
      if (cmd === 'LEFT') return updateCursor(-step, 0);
      if (cmd === 'RIGHT') return updateCursor(step, 0);
      if (cmd === 'OK') {
        var target = document.elementFromPoint(cursorX, cursorY);
        if (target) target.click();
        return;
      }
    }

    var video = getActiveVideo();
    if (cmd === 'UP') {
      scrollStep(-1);
    } else if (cmd === 'DOWN') {
      scrollStep(1);
    } else if (cmd === 'LEFT') {
      window.scrollBy({ left: -240, behavior: 'auto' });
    } else if (cmd === 'RIGHT') {
      window.scrollBy({ left: 240, behavior: 'auto' });
    } else if (cmd === 'OK') {
      if (video) {
        if (video.paused) video.play().catch(function(){});
        else video.pause();
      } else if (document.activeElement) {
        document.activeElement.click();
      }
    } else if (cmd === 'PLAY_PAUSE' && video) {
      if (video.paused) video.play().catch(function(){});
      else video.pause();
    } else if (cmd === 'MUTE' && video) {
      video.muted = !video.muted;
    }
  };

  // Oculta Mensajes / Direct tanto en la barra lateral como en la burbuja flotante inferior derecha
  function hideMessagesUI() {
    var msgKeywords = ['mensajes', 'messages', 'direct', 'messenger', 'enviar mensaje', 'chats'];

    function matchesMsg(text) {
      if (!text) return false;
      var t = String(text).toLowerCase();
      for (var i = 0; i < msgKeywords.length; i++) {
        if (t.indexOf(msgKeywords[i]) !== -1) return true;
      }
      return false;
    }

    // 1. Enlaces directos a /direct/
    document.querySelectorAll('a[href*="/direct"]').forEach(function (a) {
      var row = a.closest('div[role="listitem"], div[role="none"]') || a;
      row.style.setProperty('display', 'none', 'important');
    });

    // 2. Botones e iconos por aria-label (español e inglés)
    document.querySelectorAll('a, button, div[role="button"]').forEach(function (el) {
      var aria = el.getAttribute('aria-label') || '';
      var svg = el.querySelector('svg[aria-label]');
      var svgAria = svg ? (svg.getAttribute('aria-label') || '') : '';
      if (matchesMsg(aria) || matchesMsg(svgAria)) {
        var rect = el.getBoundingClientRect();
        if (rect.width < 260 && rect.height < 120) {
          el.style.setProperty('display', 'none', 'important');
        }
      }
    });

    // 3. Burbuja flotante inferior derecha de Mensajes (no toca flechas de Reels)
    document.querySelectorAll('div[role="button"], button, a').forEach(function (el) {
      var style = window.getComputedStyle(el);
      var parent = el.parentElement;
      var parentStyle = parent ? window.getComputedStyle(parent) : null;
      var isFixed = style.position === 'fixed' || (parentStyle && parentStyle.position === 'fixed');
      if (!isFixed) return;
      var rect = el.getBoundingClientRect();
      var nearBottomRight = (window.innerHeight - rect.bottom) < 110 && (window.innerWidth - rect.right) < 110;
      var isBubbleSize = rect.width >= 36 && rect.width <= 96 && rect.height >= 36 && rect.height <= 96;
      var hasText = (el.innerText || '').trim().length > 0;
      if (nearBottomRight && isBubbleSize && !hasText && el.querySelector('svg')) {
        (parentStyle && parentStyle.position === 'fixed' ? parent : el).style.setProperty('display', 'none', 'important');
      }
    });
  }
  hideMessagesUI();

  // Limpieza periódica ligera cuando Instagram cambia de ruta (SPA)
  var cleanupTimer = null;
  var observer = new MutationObserver(function () {
    document.querySelectorAll('div[role="dialog"] button').forEach(function (btn) {
      var label = (btn.innerText || '').toLowerCase();
      if (label.indexOf('ahora no') !== -1 || label.indexOf('not now') !== -1) {
        btn.click();
      }
    });
    if (cleanupTimer) return;
    cleanupTimer = setTimeout(function () {
      cleanupTimer = null;
      hideMessagesUI();
    }, 250);
  });

  observer.observe(document.body, { childList: true, subtree: true });
})();
