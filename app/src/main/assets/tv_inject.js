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
    // Respaldo para vistas de Reels que escuchan eventos de flecha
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

  // Limpieza periódica ligera cuando Instagram cambia de ruta (SPA)
  var observer = new MutationObserver(function () {
    document.querySelectorAll('div[role="dialog"] button').forEach(function (btn) {
      var label = (btn.innerText || '').toLowerCase();
      if (label.indexOf('ahora no') !== -1 || label.indexOf('not now') !== -1) {
        btn.click();
      }
    });
  });

  observer.observe(document.body, { childList: true, subtree: true });
})();
