// Сторінка «Для бізнесу»: підбір реального комплекту з каталогу під прилади закладу, повна ціна, заявка з оплатою за рахунком.
(function () {
  'use strict';
  var CFG = window.SITE_CONFIG || {};

  /* ================= ДАНІ ================= */
  // avg — середнє споживання за годину (Вт), run — робоча потужність, peak — пуск. heavy — потужний прилад ⚡
  var APPS = [
    { id: 'pos',      t: 'Каса / термінал',      avg: 30,  run: 60,   peak: 60 },
    { id: 'wifi',     t: 'Інтернет',             avg: 20,  run: 30,   peak: 30 },
    { id: 'light',    t: 'Освітлення',           avg: 200, run: 300,  peak: 300 },
    { id: 'sign',     t: 'Вивіска',              avg: 100, run: 150,  peak: 150 },
    { id: 'cam',      t: 'Камери / охорона',     avg: 40,  run: 60,   peak: 60 },
    { id: 'pc',       t: 'Комп\'ютери 3–5 шт',   avg: 500, run: 1000, peak: 1000 },
    { id: 'server',   t: 'Сервер / NAS',         avg: 200, run: 300,  peak: 300 },
    { id: 'showcase', t: 'Холодильна вітрина',   avg: 250, run: 500,  peak: 1500 },
    { id: 'freezer',  t: 'Морозильна скриня',    avg: 120, run: 200,  peak: 800 },
    { id: 'coffee',   t: 'Кавомашина',           avg: 400, run: 1800, peak: 1800, heavy: true },
    { id: 'micro',    t: 'Мікрохвильовка',       avg: 60,  run: 1300, peak: 1300, heavy: true },
    { id: 'kettle',   t: 'Чайник',               avg: 100, run: 2200, peak: 2200, heavy: true },
    { id: 'hair',     t: 'Фен / проф. техніка',  avg: 300, run: 2000, peak: 2000, heavy: true },
    { id: 'ac',       t: 'Кондиціонер',          avg: 600, run: 1200, peak: 3000, heavy: true },
    { id: 'pump',     t: 'Водяний насос',        avg: 150, run: 1000, peak: 2000 }
  ];
  var TYPES = [
    { id: 'cafe',   t: 'Кафе / кав\'ярня', apps: ['pos', 'wifi', 'light', 'showcase', 'coffee', 'cam'] },
    { id: 'shop',   t: 'Магазин',          apps: ['pos', 'wifi', 'light', 'sign', 'showcase', 'freezer', 'cam'] },
    { id: 'office', t: 'Офіс',             apps: ['wifi', 'pc', 'light', 'server', 'cam', 'kettle'] },
    { id: 'beauty', t: 'Салон краси',      apps: ['pos', 'wifi', 'light', 'hair', 'cam'] },
    { id: 'pharm',  t: 'Аптека',           apps: ['pos', 'wifi', 'pc', 'light', 'showcase', 'cam'] }
  ];
  var HRS = [3, 4, 6, 12];
  var USABLE = 0.8; // корисна частка ємності: глибина розряду + втрати інвертора

  /* ================= ЛОГІКА ================= */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cur = CFG.currency || '₴';
  var grp = function (n) { return Math.round(n).toLocaleString('uk-UA').replace(/[\s,]/g, ' '); };
  var fmt = function (n) { return grp(n) + ' ' + cur; };
  var num = function (n) { return String(n).replace('.', ','); };
  var noop = function () {};
  var SA = window.SiteAnalytics || { track: noop, beginCheckout: noop, lead: noop, attribution: function () { return ''; } };
  var telHref = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var strip = function (h) { var d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
  var KITS = (window.PRODUCTS || []).filter(function (p) { return p.cat === 'kit' && p.avail && p.kwh && p.price; }).map(function (p) {
    var m = p.name.match(/([\d,]+)\s*кВт(?!·)/);
    var lead = strip(p.lead || p.desc).replace(/для (квартири|будинку|дому)/gi, 'для об\'єкта');
    if (lead.length > 150) lead = lead.slice(0, 150).replace(/[\s,.;:—-]+\S*$/, '') + '…';
    return { p: p, kw: m ? parseFloat(m[1].replace(',', '.')) : 0, kwh: p.kwh, ph: /трифаз/i.test(p.name) ? 3 : 1, lead: lead,
      title: p.name.replace(/^(Комплект|Система)\s+резервного\s+живлення\s*/i, '').replace(/^трифазний\s*/i, '').replace(/\s*для (квартири|будинку|дому)\s*$/i, ''),
      slug: p.id.toLowerCase().replace(/[^a-z0-9]+/g, '-') };
  }).filter(function (k) { return k.kw > 0; }).sort(function (a, b) { return a.p.price - b.p.price; });
  function bizName(k) { return k.p.name.replace(/\s*для (квартири|будинку|дому)\s*$/i, '') + ' [' + k.p.id + ']'; }
  var KITBY = {}; KITS.forEach(function (k) { KITBY[k.p.id] = k; });

  var C = { type: null, on: {}, h: 6, seq: false, ph: 1 };
  var CALC = null, PICK = null;

  function hours(kwh, w) { return kwh * USABLE * 1000 / w; }
  function kitCharge(k) { return k.kwh * 0.8 / (Math.min(k.kw * 0.7, k.kwh * 0.5) * 0.9); }
  function chargeText(h) { return '≈ ' + num(Math.max(0.5, Math.round(h * 2) / 2)) + ' год'; }
  function hrsText(h) { return h >= 30 ? 'понад добу' : '≈ ' + Math.round(h) + ' год'; }

  function calcNeed(seq) {
    var sel = APPS.filter(function (a) { return C.on[a.id]; });
    var avg = sel.reduce(function (s, a) { return s + a.avg; }, 0);
    var heavy = sel.filter(function (a) { return a.heavy; }), rest = sel.filter(function (a) { return !a.heavy; });
    var cont = rest.reduce(function (s, a) { return s + a.run; }, 0) +
      (seq ? Math.max.apply(null, [0].concat(heavy.map(function (a) { return a.run; }))) : heavy.reduce(function (s, a) { return s + a.run; }, 0));
    var surge = Math.max.apply(null, [0].concat(sel.map(function (a) { return a.peak - a.run; })));
    return { sel: sel, heavy: heavy, avg: avg, kw: cont / 1000, surge: (cont + surge) / 1000, kwh: avg * C.h / USABLE / 1000 };
  }
  function fits(n) {
    return KITS.filter(function (k) { return k.ph === C.ph && k.kwh >= n.kwh && k.kw >= n.kw && k.kw * 2 >= n.surge; });
  }

  // мінімальна ціна в першому екрані
  if (KITS.length) Array.prototype.forEach.call(document.querySelectorAll('[data-min-total]'), function (el) { el.textContent = grp(KITS[0].p.price); });

  function renderTypes() {
    $('#bizType').innerHTML = TYPES.map(function (t) {
      return '<button type="button" data-type="' + t.id + '" aria-pressed="' + (C.type === t.id) + '">' + esc(t.t) + '</button>';
    }).join('');
  }

  function render() {
    renderTypes();
    var n = calcNeed(C.seq);
    $('#calcApps').innerHTML = APPS.map(function (a) {
      return '<button type="button" data-app="' + a.id + '" aria-pressed="' + !!C.on[a.id] + '">' + esc(a.t) + (a.heavy ? ' <i title="потужний прилад, ' + num(a.run / 1000) + ' кВт">⚡</i>' : '') + '</button>';
    }).join('') + '<div class="l-kwh" aria-live="polite"><b>' + num(n.kwh ? (n.kwh < 10 ? Math.round(n.kwh * 10) / 10 : Math.round(n.kwh)) : 0) + ' кВт·год</b></div>';
    $('#calcSeq').checked = C.seq;
    $('#calcHours').innerHTML = HRS.map(function (h) { return '<button type="button" data-h="' + h + '" aria-pressed="' + (C.h === h) + '">до ' + h + ' год</button>'; }).join('');
    $('#calcPh').innerHTML = [[1, '1 фаза (220 В)'], [3, '3 фази (380 В)']].map(function (x) {
      return '<button type="button" data-ph="' + x[0] + '" aria-pressed="' + (C.ph === x[0]) + '">' + x[1] + '</button>';
    }).join('');

    CALC = n; PICK = null;
    var res = $('#budRes'), kits = $('#kits');
    if (!n.sel.length) {
      res.innerHTML = '<div class="eyebrow">Ваша система</div><h3>Оберіть тип бізнесу або прилади</h3><p class="spec">Каса, вітрина, інтернет — і ми одразу покажемо комплект і ціну.</p>';
      kits.innerHTML = '';
      return;
    }
    var fit = fits(n);
    if (!fit.length) {
      res.innerHTML = '<div class="eyebrow">Ваша система</div><h3>' + (C.ph === 3 ? 'Трифазну систему' : 'Таку потужну систему') + ' підберемо індивідуально</h3>' +
        '<p class="spec">Одночасно до ≈ ' + num(Math.ceil(n.kw * 10) / 10) + ' кВт, ємність від ≈ ' + num(Math.ceil(n.kwh)) + ' кВт·год. Залиште заявку — менеджер запропонує варіанти й підготує рахунок.</p>' +
        '<button class="btn btn-amber btn-block btn-lg" type="button" data-lead="calc">Отримати пропозицію</button>';
      kits.innerHTML = '';
      return;
    }
    var k = fit[0]; PICK = k;
    var tip = '';
    if (!C.seq && n.heavy.length > 1) {
      var alt = fits(calcNeed(true))[0];
      if (alt && alt.p.price < k.p.price) tip = '<div class="l-tip">' + n.heavy.map(function (a) { return esc(a.t); }).join(' + ') + ' разом — це ' + num(Math.round(n.heavy.reduce(function (s, a) { return s + a.run; }, 0) / 100) / 10) + ' кВт одночасно. Якщо вмикати по черзі — система за <b>' + fmt(alt.p.price) + '</b> <button type="button" class="l-link" data-seq>Вмикаємо по черзі</button></div>';
    }
    var real = Math.min(hours(k.kwh, Math.max(n.avg, 50)), 99);
    res.innerHTML =
      '<div class="eyebrow">Ваша система</div>' +
      '<div class="month big">' + grp(k.p.price) + ' <span>' + cur + '</span></div>' +
      '<div class="total">без ПДВ · оплата за рахунком для ФОП / ТОВ</div>' +
      '<ul>' + n.sel.map(function (a) { return '<li>' + esc(a.t) + '</li>'; }).join('') + '</ul>' +
      '<div class="l-facts"><div><small>Без світла працюватиме</small><b>' + hrsText(real) + '</b></div>' +
        '<div><small>Повністю заряджається за</small><b>' + chargeText(kitCharge(k)) + '</b><small>коли світло є</small></div></div>' +
      '<div class="spec">Одночасно до ≈ ' + num(Math.ceil(n.kw * 10) / 10) + ' кВт · ' + esc(k.title) + '</div>' +
      tip +
      '<button class="btn btn-amber btn-block btn-lg" type="button" data-lead="calc">Отримати рахунок</button>';

    // три різні варіанти: найвигідніший, Deye, з більшим запасом
    var pick = [[fit[0], 'Найвигідніший']];
    var used = function (x) { return pick.some(function (y) { return y[0] === x; }); };
    var deye = fit.filter(function (x) { return /deye/i.test(x.p.brand + ' ' + x.p.name) && !used(x); })[0];
    if (deye) pick.push([deye, 'Перевірений бренд Deye']);
    var big = fit.filter(function (x) { return x.kwh >= fit[0].kwh * 1.3 && !used(x); })[0];
    if (big) pick.push([big, 'Більший запас']);
    fit.forEach(function (x) { if (pick.length < 3 && !used(x)) pick.push([x, 'Ще варіант']); });
    kits.innerHTML = '<div class="l-kits-head"><h3>Готові комплекти під ваш заклад</h3><p>Реальні моделі з нашого каталогу, які витягнуть усе, що ви відмітили.</p></div>' +
      '<div class="l-kits-grid">' + pick.map(function (x) {
        var kk = x[0], hrs = Math.min(hours(kk.kwh, Math.max(n.avg, 50)), 99);
        return '<article class="l-kitc">' +
          '<div class="l-kitc-img"><span class="badge">' + esc(x[1]) + '</span><img src="' + esc(kk.p.img[0]) + '" alt="' + esc(kk.title) + '" loading="lazy"></div>' +
          '<div class="l-kitc-body"><h4>' + esc(kk.title) + '</h4><p>' + esc(kk.lead) + '</p>' +
          '<ul><li>' + num(kk.kw) + ' кВт</li><li>' + num(kk.kwh) + ' кВт·год</li><li>' + hrsText(hrs) + ' без світла</li><li>заряд ' + chargeText(kitCharge(kk)) + '</li></ul>' +
          '<div class="month">' + grp(kk.p.price) + ' <span>' + cur + '</span></div><div class="total">без ПДВ · за рахунком</div>' +
          '<div class="l-kitc-act"><button class="btn btn-amber btn-sm" type="button" data-lead="kit:' + esc(kk.p.id) + '">Хочу цей</button><a class="btn btn-ghost btn-sm" href="./#p-' + kk.slug + '">Детальніше</a></div>' +
          '</div></article>';
      }).join('') + '</div>';
  }

  $('#bizType').addEventListener('click', function (e) {
    var b = e.target.closest('[data-type]'); if (!b) return;
    var t = TYPES.filter(function (x) { return x.id === b.dataset.type; })[0];
    if (C.type === t.id) { C.type = null; C.on = {}; } else { C.type = t.id; C.on = {}; t.apps.forEach(function (a) { C.on[a] = true; }); }
    render(); SA.track('biz_type', { type: C.type || 'none' });
  });
  $('#calcApps').addEventListener('click', function (e) {
    var b = e.target.closest('[data-app]'); if (!b) return;
    C.on[b.dataset.app] = !C.on[b.dataset.app]; render();
    SA.track('calc_app', { app: b.dataset.app, on: !!C.on[b.dataset.app], page: 'biznes' });
  });
  $('#calcSeq').addEventListener('change', function (e) { C.seq = e.target.checked; render(); });
  $('#budRes').addEventListener('click', function (e) { if (e.target.closest('[data-seq]')) { C.seq = true; render(); } });
  $('#calcPh').addEventListener('click', function (e) { var b = e.target.closest('[data-ph]'); if (b) { C.ph = +b.dataset.ph; render(); } });
  $('#calcHours').addEventListener('click', function (e) { var b = e.target.closest('[data-h]'); if (b) { C.h = +b.dataset.h; render(); } });
  render();

  /* ---------- контакти ---------- */
  (function () {
    var out = [];
    if (CFG.phone) out.push('<a href="' + telHref + '">📞<span>' + esc(CFG.phone) + '<small>Подзвонити</small></span></a>');
    if (CFG.telegram) out.push('<a href="https://t.me/' + esc(CFG.telegram) + '" target="_blank" rel="noopener">✈️<span>@' + esc(CFG.telegram) + '<small>Telegram</small></span></a>');
    if (CFG.viber) out.push('<a href="viber://chat?number=' + encodeURIComponent(CFG.viber.replace(/[^\d+]/g, '')) + '">💬<span>' + esc(CFG.viber) + '<small>Viber</small></span></a>');
    $('#cLinks').innerHTML = out.join('');
  })();

  /* ---------- заявка ---------- */
  function context(key) {
    var typeT = C.type ? TYPES.filter(function (x) { return x.id === C.type; })[0].t + '; ' : '';
    if (key.indexOf('kit:') === 0) {
      var kk = KITBY[key.slice(4)];
      return { title: 'Бізнес · комплект з каталогу (' + kk.p.id + ')', k: kk };
    }
    if (key === 'calc' && CALC) return { title: 'Бізнес · підбір: ' + typeT + CALC.sel.map(function (a) { return a.t; }).join(', ') + '; без світла до ' + C.h + ' год; ' + (C.ph === 3 ? '3 фази' : '1 фаза') + (C.seq ? '; потужні прилади по черзі' : '; все одночасно'), k: PICK };
    return { title: 'Бізнес · консультація', k: null };
  }
  function items(k) { return k ? [[{ id: k.p.id, name: k.p.name, brand: k.p.brand || '', cat: 'kit', price: k.p.price }, 1]] : []; }
  function openLead(key) {
    var c = context(key), k = c.k, draft = store.get('order-contact') || {};
    $('#oSheet').innerHTML = '<button class="x" aria-label="Закрити" data-close>×</button><form class="form" id="oForm" novalidate>' +
      '<h2>Отримати пропозицію</h2>' +
      '<div class="muted" style="font-size:14px">Залиште номер — передзвонимо, уточнимо деталі й підготуємо рахунок.</div>' +
      (k ? '<div class="l-pick"><b>' + esc(c.title) + '</b>' + esc(bizName(k)) + '<div style="margin-top:6px"><b style="display:inline">' + fmt(k.p.price) + '</b> без ПДВ</div></div>' : '') +
      '<label for="oCo">Компанія / ФОП</label><input id="oCo" autocomplete="organization" value="' + esc(draft.co || '') + '">' +
      '<label for="oName">Ім\'я</label><input id="oName" autocomplete="name" value="' + esc(draft.name || '') + '">' +
      '<label for="oPhone">Телефон *</label><input id="oPhone" type="tel" autocomplete="tel" placeholder="+380" value="' + esc(draft.phone || '') + '">' +
      '<label for="oPayer">Оплата</label><select id="oPayer"><option>Рахунок ФОП</option><option>Рахунок ТОВ без ПДВ</option><option>Рахунок ТОВ з ПДВ</option><option>Ще не знаю</option></select>' +
      '<label for="oNote">Коментар</label><textarea id="oNote" rows="2" placeholder="Місто, адреса об\'єкта, 1 чи 3 фази…"></textarea>' +
      '<div class="send"><button class="btn btn-amber btn-block btn-lg" type="submit">Чекаю дзвінка</button></div><div id="oOut"></div></form>';
    openModal();
    SA.beginCheckout(items(k), k ? k.p.price : 0, 'biz-' + key);
    $('#oForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var co = $('#oCo').value.trim(), name = $('#oName').value.trim(), phone = $('#oPhone').value.trim(), note = $('#oNote').value.trim(), payer = $('#oPayer').value;
      if (phone.replace(/\D/g, '').length < 9) { $('#oPhone').focus(); $('#oPhone').style.borderColor = 'var(--red)'; return; }
      store.set('order-contact', { name: name, phone: phone, co: co });
      var text = 'Заявка з сайту ' + (CFG.brand || '') + ' — БІЗНЕС\n\n' + c.title +
        (k ? '\n• ' + bizName(k) + ' — ' + fmt(k.p.price) + ' (без ПДВ)' : '') +
        '\n\nКомпанія: ' + (co || '—') + '\nІм\'я: ' + (name || '—') + '\nТелефон: ' + phone + '\nОплата: ' + payer + (note ? '\nКоментар: ' + note : '') +
        (SA.attribution() ? '\nДжерело: ' + SA.attribution() : '');
      SA.lead(items(k), k ? k.p.price : 0, 'biz-' + key, { phone: phone });
      var links = [];
      if (CFG.telegram) links.push('<a class="btn btn-amber btn-block" href="https://t.me/' + esc(CFG.telegram) + '" target="_blank" rel="noopener" data-copy>Надіслати в Telegram</a>');
      if (CFG.viber) links.push('<a class="btn btn-ghost btn-block" href="viber://forward?text=' + encodeURIComponent(text) + '">Надіслати у Viber</a>');
      if (CFG.phone) links.push('<a class="btn btn-ghost btn-block" href="' + telHref + '">Або подзвонити ' + esc(CFG.phone) + '</a>');
      $('#oOut').innerHTML = '<label>Текст заявки</label><textarea rows="7" readonly id="oText">' + esc(text) + '</textarea>' +
        '<div class="send"><button class="btn btn-dark btn-block" type="button" id="oCopy">Скопіювати текст</button>' + links.join('') + '</div>';
      $('.send', $('#oForm')).style.display = 'none';
      function copy() {
        try { navigator.clipboard.writeText(text).then(function () { toast('Текст скопійовано'); }, function () { $('#oText').select(); }); } catch (err) { $('#oText').select(); }
      }
      $('#oCopy').addEventListener('click', copy);
      var tg = $('[data-copy]', $('#oOut')); if (tg) tg.addEventListener('click', copy);
    });
  }
  function openModal() { $('#oModal').classList.add('open'); document.body.style.overflow = 'hidden'; setTimeout(function () { var i = $('#oPhone'); if (i && !i.value) i.focus(); }, 50); }
  function closeModal() { $('#oModal').classList.remove('open'); document.body.style.overflow = ''; }
  var tt;
  function toast(s) { var t = $('#toast'); t.textContent = s; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 1800); }

  document.addEventListener('click', function (e) {
    var l = e.target.closest('[data-lead]');
    if (l) { openLead(l.dataset.lead); return; }
    if (e.target.closest('[data-close]') || e.target.id === 'oModal') closeModal();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
})();
