// Ненавʼязливе питання при першому вході на головну: «У вас зараз є світло?»
// Показується один раз (localStorage), через 4 с, маленькою карткою знизу. Закривається ×, Esc, кліком поза нею.
(function () {
  'use strict';
  var KEY = 'powerAsk1';
  try { if (localStorage.getItem(KEY)) return; } catch (e) { return; }
  if (location.hash) return; // прийшли за посиланням на конкретний розділ — не заважаємо

  var tr = function (n, p) { try { window.SiteAnalytics && SiteAnalytics.track(n, p || {}); } catch (e) {} };
  var save = function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} };

  setTimeout(function () {
    var el = document.createElement('div');
    el.className = 'pask';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'У вас зараз є світло?');
    el.innerHTML =
      '<button type="button" class="pask-x" aria-label="Закрити">×</button>' +
      '<div class="pask-q">У вас зараз є світло?</div>' +
      '<div class="pask-b"><button type="button" class="pask-yes" data-a="yes">Так</button><button type="button" class="pask-no" data-a="no">Ні</button></div>' +
      '<div class="pask-r" hidden></div>';
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('in'); });
    tr('power_ask_show');

    function close(why) {
      if (!el.parentNode) return;
      el.classList.remove('in');
      setTimeout(function () { el.remove(); }, 250);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onOut, true);
      if (why) { save(why); tr('power_ask_close', { how: why }); }
    }
    function onKey(e) { if (e.key === 'Escape') close('esc'); }
    function onOut(e) { if (!el.contains(e.target)) close('outside'); }
    document.addEventListener('keydown', onKey);
    setTimeout(function () { document.addEventListener('click', onOut, true); }, 0);

    el.querySelector('.pask-x').addEventListener('click', function () { close('x'); });
    el.querySelector('.pask-b').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var yes = b.dataset.a === 'yes';
      save(b.dataset.a); tr('power_ask_answer', { answer: b.dataset.a });
      var r = el.querySelector('.pask-r');
      el.querySelector('.pask-q').textContent = yes ? 'Чудово! Поки світло є — саме час підготуватися' : 'Тримайтеся. Наступне відключення може бути зі світлом';
      el.querySelector('.pask-b').hidden = true;
      r.hidden = false;
      r.innerHTML = yes
        ? '<p>Порахуйте за хвилину, яка система потрібна саме вам.</p><a class="btn btn-amber btn-sm" href="#pidbir" data-go>Підібрати систему</a>'
        : '<p>Система резервного живлення частинами — від 8 500 ₴/міс.</p><a class="btn btn-amber btn-sm" href="rishennya.html" data-go>Дізнатися, скільки для мене</a>';
      r.querySelector('[data-go]').addEventListener('click', function () { tr('power_ask_go', { answer: b.dataset.a }); close(); });
    });
  }, 4000);
})();
