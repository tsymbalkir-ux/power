// Головна-вітрина: три рішення, схематичний конструктор і заявка.
// ЦІНИ ТА НАБОРИ РЕДАГУЮТЬСЯ ТУТ — розділ «ДАНІ» нижче. price: null = «уточнюється».
(function () {
  'use strict';
  var CFG = window.SITE_CONFIG || {};

  /* ================= ДАНІ ================= */

  // Оплата частинами: скільки платежів даєте ви і що показувати як «на місяць»
  var PAY = {
    show: 10,      // кількість платежів: на це число ділимо ціну в «₴/міс» і «₴ на день»
    from: 8500     // «Від … ₴/міс» на першому екрані й у нижній панелі на телефоні
  };

  // Інвертори (схематично, без брендів). model — що стоїть «під капотом» зараз, бачить лише менеджер у заявці.
  var INV = [
    { id: 'i4',   ph: 1, kw: 4,  label: '4 кВт',  hint: 'квартира, базові прилади', chg: 2.5, price: 20000, model: 'Powmr 4,2 кВт' },
    { id: 'i6',   ph: 1, kw: 6,  label: '6 кВт',  hint: 'квартира або будинок з котлом', chg: 4, price: 25000, model: 'Anern 6,2 кВт' },
    { id: 'i12',  ph: 1, kw: 12, label: '12 кВт', hint: 'великий будинок, бойлер, кухня', chg: 6, price: 34000, model: 'Anern 13,2 кВт' },
    { id: 't12',  ph: 3, kw: 12, label: '12 кВт', hint: 'трифазний будинок або бізнес', chg: 10, price: 79000, model: 'Deye SUN-12K-SG05LP3' },
    { id: 't20',  ph: 3, kw: 20, label: '20 кВт', hint: 'бізнес, великі навантаження', chg: 10, price: null, model: 'уточнити модель' }
  ];

  // chg — найбільша потужність зарядки від мережі, кВт (у інвертора — що він може дати, у батареї — що вона може прийняти)
  // Батареї. heat — доплата за версію з підігрівом (null = уточнюється)
  var BAT = [
    { id: 'b5',  kwh: 5,  label: '5 кВт·год',  chg: 2.5, price: 40000,  heat: null,  model: 'Deye SE-F5 Pro-C' },
    { id: 'b8',  kwh: 8,  label: '8 кВт·год',  chg: 4, price: null,   heat: null,  model: 'уточнити модель' },
    { id: 'b16', kwh: 16, label: '16 кВт·год', chg: 8, price: 85000,  heat: 6000,  model: '16 кВт·год 48 В' },
    { id: 'b32', kwh: 32, label: '32 кВт·год', chg: 16, price: 170000, heat: 12000, model: '2 × 16 кВт·год 48 В' }
  ];

  // Які батареї можна обрати до якого інвертора
  var FIT = { i4: ['b5', 'b8'], i6: ['b5', 'b8', 'b16'], i12: ['b16', 'b32'], t12: ['b16', 'b32'], t20: ['b16', 'b32'] };

  // Щиток (опція)
  var PANEL = {
    1: { label: 'Щиток: з 3 фаз на 1 + вхід генератора', hint: 'сам вибирає живу фазу, генератор підключається без перекидання дротів', price: null },
    3: { label: 'Щиток: вхід генератора + байпас', hint: 'генератор підключається без перекидання дротів, будинок можна живити напряму', price: null }
  };

  // Три готові рішення на головній
  var SOLS = [
    { id: 'flat',  title: 'Квартира',  emo: '🏢', inv: 'i6',  bat: 'b5',
      promise: 'Пів доби звичного життя без світла',
      works: ['Холодильник', 'Світло', 'Wi‑Fi', 'ТВ', 'Ноутбуки', 'Зарядки'], load: 400 },
    { id: 'house', title: 'Будинок',   emo: '🏡', inv: 'i6',  bat: 'b16', badge: 'Тепло і вода',
      promise: 'Тепло і вода, коли в усіх темно',
      works: ['Котел', 'Насос / свердловина', 'Холодильник', 'Світло', 'Wi‑Fi'], load: 600 },
    { id: 'big',   title: 'Великий будинок / бізнес', emo: '🏪', inv: 'i12', bat: 'b16',
      promise: 'Потужні прилади й робота без простою',
      works: ['Бойлер', 'Кухня', 'Каса й термінал', 'Кавомашина', 'Освітлення'], load: 900 }
  ];

  var USABLE = 0.8; // корисна частка ємності: глибина розряду + втрати інвертора

  /* ================= ЛОГІКА ================= */

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cur = CFG.currency || '₴';
  var grp = function (n) { return Math.round(n).toLocaleString('uk-UA').replace(/[\s,]/g, ' '); };
  var fmt = function (n) { return grp(n) + ' ' + cur; };
  // ціна при самовивозі: −5%, округлено до 100 ₴ (як на сторінці «Самовивіз»)
  var pickup = function (p) { return Math.round(p * (1 - ((window.SITE_CONFIG || {}).pickupDiscount || 0.05)) / 100) * 100; };
  var month = function (n) { return Math.ceil(n / PAY.show / 10) * 10; };
  var day = function (n) { return Math.ceil(n / PAY.show / 30); };
  var byId = {}; INV.concat(BAT).forEach(function (x) { byId[x.id] = x; });
  var noop = function () {};
  var SA = window.SiteAnalytics || { track: noop, beginCheckout: noop, lead: noop, attribution: function () { return ''; } };
  var telHref = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  function hours(kwh, w) { return kwh * USABLE * 1000 / w; }
  // скільки годин зі світлом потрібно, щоб зарядитись з 20% до 100%
  function chargeH(inv, bat) { return bat.kwh * 0.8 / (Math.min(inv.chg, bat.chg) * 0.9); }
  function chargeText(h) { var r = Math.max(0.5, Math.round(h * 2) / 2); return '≈ ' + String(r).replace('.', ',') + ' год'; }
  function hoursText(h) { return h >= 30 ? 'понад доба' : h >= 22 ? 'майже доба' : '≈ ' + Math.round(h) + ' год'; }

  // склад набору → рядки, сума, чи є невідомі ціни
  function build(c) {
    var inv = byId[c.inv], bat = byId[c.bat], lines = [], total = 0, tbd = false;
    function add(name, price, model) { lines.push({ name: name, price: price, model: model }); if (price == null) tbd = true; else total += price; }
    add('Інвертор ' + inv.label + (inv.ph === 3 ? ', 3 фази' : ''), inv.price, inv.model);
    add('Батарея ' + bat.label + (c.heat ? ' з підігрівом' : ''), bat.price == null ? null : bat.price + (c.heat ? (bat.heat == null ? 0 : bat.heat) : 0), bat.model);
    if (c.heat && bat.heat == null) tbd = true;
    if (c.panel) add(PANEL[inv.ph].label, PANEL[inv.ph].price, '');
    return { lines: lines, total: total, tbd: tbd, inv: inv, bat: bat };
  }

  /* ---------- оплата частинами: тексти ---------- */
  var minMonth = Math.min.apply(null, SOLS.map(function (s) { return month(build(s).total); }));
  var minTotal = Math.min.apply(null, SOLS.map(function (s) { return build(s).total; }).concat(INV.filter(function (i) { return i.ph === 1 && i.price != null; }).map(function (i) { return i.price + Math.min.apply(null, FIT[i.id].map(function (b) { return byId[b].price == null ? 1e9 : byId[b].price; })); })));
  minMonth = month(minTotal);
  var MINP = Math.min.apply(null, (window.PRODUCTS || []).filter(function (p) { return p.cat === 'kit' && p.avail && p.price; }).map(function (p) { return p.price; }));
  if (isFinite(MINP)) PAY.from = Math.ceil(MINP / PAY.show / 100) * 100;
  $$('[data-from-month]').forEach(function (el) { el.textContent = grp(PAY.from); });
  $$('[data-pay-count]').forEach(function (el) { el.textContent = PAY.show; });
  $$('[data-min-month]').forEach(function (el) { el.textContent = grp(minMonth); });
  $$('[data-min-day]').forEach(function (el) { el.textContent = grp(day(minTotal)); });
  $$('[data-pay-note]').forEach(function (el) { el.textContent = 'при ' + PAY.show + ' платежах, без переплат*'; });
  $$('[data-pay-foot]').forEach(function (el) { el.textContent = '* Платіж на місяць — при ' + PAY.show + ' платежах без переплат.'; });
  $$('[data-pay-text]').forEach(function (el) {
    el.textContent = 'Оформлюєте систему частинами через банк і платите рівними сумами — ' + PAY.show + ' платежів. Ціна така сама, як при оплаті одразу.';
  });

  /* ---------- три рішення ---------- */
  if ($('#sols')) $('#sols').innerHTML = SOLS.map(function (s) {
    var b = build(s);
    return '<article class="l-sol" id="sol-' + s.id + '">' +
      '<div class="l-sol-img">' + (s.badge ? '<span class="badge">' + esc(s.badge) + '</span>' : '') + '<span class="emo">' + s.emo + '</span><span class="ph-note">тут буде фото</span></div>' +
      '<div class="l-sol-body">' +
        '<h3>' + esc(s.title) + '</h3>' +
        '<div class="promise">' + esc(s.promise) + ' — ' + hoursText(hours(b.bat.kwh, s.load)) + '</div>' +
        '<ul>' + s.works.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' +
        '<div class="month">' + grp(month(b.total)) + ' <span>' + cur + '/міс*</span></div>' +
        '<div class="actions">' +
          '<button class="btn btn-amber btn-block" type="button" data-lead="sol:' + s.id + '">Хочу так</button>' +
          '<details><summary>Що всередині</summary><div>' + b.lines.map(function (l) { return esc(l.name); }).join('<br>') + '<br>Батарею можна наростити пізніше</div></details>' +
        '</div>' +
      '</div></article>';
  }).join('');

  /* ---------- «що має працювати» → платіж на місяць ---------- */
  // avg — середнє споживання за годину (для ємності); run — потужність, поки працює; peak — пусковий кидок (Вт)
  // heavy — потужні прилади, які зазвичай вмикають ненадовго й по черзі
  var APPS = [
    { id: 'fridge',  t: 'Холодильник',        avg: 60,   run: 150,  peak: 600 },
    { id: 'freezer', t: 'Морозильна камера',  avg: 60,   run: 150,  peak: 600 },
    { id: 'boiler',  t: 'Газовий котел',      avg: 100,  run: 150,  peak: 300 },
    { id: 'wifi',    t: 'Wi‑Fi',              avg: 15,   run: 15,   peak: 15 },
    { id: 'light',   t: 'Світло',             avg: 50,   run: 100,  peak: 100 },
    { id: 'tv',      t: 'ТВ',                 avg: 80,   run: 120,  peak: 120 },
    { id: 'pc',      t: 'Ноутбук / ПК',       avg: 80,   run: 200,  peak: 200 },
    { id: 'cams',    t: 'Камери, охорона',    avg: 40,   run: 40,   peak: 40 },
    { id: 'server',  t: 'Сервер, каса',       avg: 250,  run: 300,  peak: 300 },
    { id: 'micro',   t: 'Мікрохвильовка',     avg: 60,   run: 1300, peak: 1300, heavy: true },
    { id: 'kettle',  t: 'Чайник',             avg: 100,  run: 2200, peak: 2200, heavy: true },
    { id: 'wash',    t: 'Пралка',             avg: 150,  run: 2000, peak: 2000, heavy: true },
    { id: 'dish',    t: 'Посудомийка',        avg: 200,  run: 1800, peak: 1800, heavy: true },
    { id: 'heater',  t: 'Бойлер',             avg: 500,  run: 2000, peak: 2000, heavy: true },
    { id: 'stove',   t: 'Електроплита',       avg: 400,  run: 2000, peak: 2000, heavy: true },
    { id: 'coffee',  t: 'Кавомашина',         avg: 150,  run: 1500, peak: 1500, heavy: true },
    { id: 'ac',      t: 'Кондиціонер',        avg: 600,  run: 1200, peak: 3600, heavy: true },
    { id: 'eboiler', t: 'Електрокотел',       avg: 2500, run: 6000, peak: 12000, heavy: true },
    { id: 'pump',    t: 'Водяний насос',      avg: 150,  run: 1000, peak: 2000 }
  ];
  var HRS = [3, 4, 6, 12];
  var C = { on: {}, h: 6, onH: 4, own: 0, seq: false, ph: 1, all3: false };
  APPS.forEach(function (a) { if (a.on) C.on[a.id] = true; });
  // усі однофазні набори з відомою ціною
  // набори з відомою ціною: однофазні й трифазні окремо
  function combos(ph) {
    var out = [];
    INV.filter(function (i) { return i.ph === ph && i.price != null; }).forEach(function (i) {
      FIT[i.id].forEach(function (bid) { var bt = byId[bid]; if (bt.price != null) out.push({ inv: i.id, bat: bid, total: i.price + bt.price }); });
    });
    return out.sort(function (a, b) { return a.total - b.total; });
  }
  var COMBOS = combos(1), COMBOS3 = combos(3);
  // 3 фази: або вся система трифазна (all3), або однофазна + щиток «з 3 фаз на 1»
  function list() { return C.ph === 3 && C.all3 ? COMBOS3 : COMBOS; }
  var BUD = null, CALC = null;
  // seq = потужні прилади (⚡) вмикаються по черзі: рахуємо лише найпотужніший з них
  function calcNeed(seq) {
    var sel = APPS.filter(function (a) { return C.on[a.id]; });
    var avg = sel.reduce(function (s, a) { return s + a.avg; }, 0);
    var heavy = sel.filter(function (a) { return a.heavy; }), rest = sel.filter(function (a) { return !a.heavy; });
    var cont = rest.reduce(function (s, a) { return s + a.run; }, 0) +
      (seq ? Math.max.apply(null, [0].concat(heavy.map(function (a) { return a.run; }))) : heavy.reduce(function (s, a) { return s + a.run; }, 0));
    var surge = Math.max.apply(null, [0].concat(sel.map(function (a) { return a.peak - a.run; })));
    if (C.own > 0) { // своє споживання замість приладів
      avg = C.own;
      if (!sel.length) { cont = Math.max(C.own * 3, 2000); surge = 0; sel = [{ id: 'own', t: 'Своє споживання ≈ ' + C.own + ' Вт/год' }]; }
    }
    return { sel: sel, heavy: heavy, avg: avg, kw: cont / 1000, surge: (cont + surge) / 1000, kwh: avg * C.h / USABLE / 1000 };
  }
  // найдешевший набір: тягне все разом (інвертор короткочасно витримує 2× номіналу на пуск) і має потрібну ємність
  // калькулятор підбирає реальний комплект з каталогу (у наявності): найдешевший, що витягне вибране
  function pickCombo(n) {
    var ph = C.ph === 3 && C.all3 ? 3 : 1;
    var L = (typeof KITS !== 'undefined' ? KITS : []).filter(function (k) { return k.ph === ph; })
      .sort(function (a, b) { return a.p.price - b.p.price; });
    if (!L.length) return { k: null, over: true };
    var fit = L.filter(function (k) { return k.kwh >= n.kwh && k.kw >= n.kw && k.kw * 2 >= n.surge; });
    return fit.length ? { k: fit[0], over: false } : { k: L.slice().sort(function (a, b) { return b.kwh - a.kwh || b.kw - a.kw; })[0], over: true };
  }
  function buildKit(k, panel) {
    var lines = [{ name: k.p.name, price: k.p.price }], tbd = false, total = k.p.price;
    if (panel) { lines.push({ name: PANEL[1].label, price: PANEL[1].price }); if (PANEL[1].price == null) tbd = true; else total += PANEL[1].price; }
    return { lines: lines, total: total, tbd: tbd };
  }
  function renderCalc() {
    $('#calcApps').innerHTML = APPS.map(function (a) {
      return '<button type="button" data-app="' + a.id + '" aria-pressed="' + !!C.on[a.id] + '">' + esc(a.t) + (a.heavy ? ' <i title="потужний прилад, ' + String(a.run / 1000).replace('.', ',') + ' кВт">⚡</i>' : '') + '</button>';
    }).join('') + (function () {
      var e = calcNeed(C.seq).kwh, v = e ? (e < 10 ? Math.round(e * 10) / 10 : Math.round(e)) : 0;
      return '<div class="l-kwh" aria-live="polite"><b>' + String(v).replace('.', ',') + ' кВт</b></div>';
    })();
    $('#calcSeq').checked = C.seq;
    $('#calcHours').innerHTML = HRS.map(function (h) {
      return '<button type="button" data-h="' + h + '" aria-pressed="' + (C.h === h) + '">' + 'до ' + h + ' год' + '</button>';
    }).join('');
    $('#calcPh').innerHTML = [[1, '1 фаза (220 В)'], [3, '3 фази (380 В)']].map(function (x) {
      return '<button type="button" data-ph="' + x[0] + '" aria-pressed="' + (C.ph === x[0]) + '">' + x[1] + '</button>';
    }).join('');
    $('#calcAll3Wrap').hidden = C.ph !== 3;
    $('#calcAll3').checked = C.all3;
    var n = calcNeed(C.seq);
    // поки нічого не відмічено — картки з сумою немає, прилади на всю ширину
    var empty = !n.sel.length;
    $('#budRes').hidden = empty;
    var bud = $('#budRes').parentNode; if (bud) bud.classList.toggle('is-empty', empty);
    if (empty) { $('#budRes').innerHTML = ''; return; }
    var pk = pickCombo(n), over = pk.over, k = pk.k;
    CALC = n;
    if (!k) {
      BUD = null;
      $('#budRes').innerHTML = '<h3>Трифазну систему підберемо індивідуально</h3><p class="spec">Залиште заявку — менеджер запропонує варіанти під ваш будинок.</p>' +
        '<button class="btn btn-amber btn-block btn-lg" type="button" data-lead="calc">Хочу так</button>';
      return;
    }
    // підказка: скільки заощадить, якщо потужні прилади вмикати по черзі
    var tip = '';
    if (!C.seq && n.heavy.length > 1) {
      var alt = pickCombo(calcNeed(true));
      if (alt.k && !alt.over && alt.k.p.price < k.p.price) tip = '<div class="l-tip">' + n.heavy.map(function (a) { return esc(a.t); }).join(' + ') + ' разом — це ' + String(Math.round(n.heavy.reduce(function (s, a) { return s + a.run; }, 0) / 100) / 10).replace('.', ',') + ' кВт одночасно. Вмикаєте по черзі? Тоді платіж <b>' + grp(month(alt.k.p.price)) + ' ' + cur + '/міс</b> <button type="button" class="l-link" data-seq>Вмикаю по черзі</button></div>';
    }
    var panel = C.ph === 3 && !C.all3;
    BUD = { kit: k.p.id, panel: panel };
    var b = buildKit(k, panel), from = over || b.tbd ? 'від ' : '';
    var real = Math.min(hours(k.kwh, Math.max(n.avg, 50)), 99);
    $('#budRes').innerHTML =
      (over ? '<div class="eyebrow">Потрібна потужніша система — порахуємо індивідуально</div>' : '') +
      '<div class="month big">' + from + grp(month(b.total)) + ' <span>' + cur + '/міс*</span></div>' +
      '<div class="l-facts"><div class="f-light"><svg class="f-ico" viewBox="0 0 48 48" aria-hidden="true"><g class="f-rays" stroke="#f5a400" stroke-width="2.6" stroke-linecap="round"><path d="M24 3v5M7.5 10l3.5 3.5M40.5 10L37 13.5M3 25h5M40 25h5"/></g><path class="f-glass" d="M24 12a11 11 0 0 0-6.6 19.8c1.3 1 2.1 2.4 2.1 4V37h9v-1.2c0-1.6.8-3 2.1-4A11 11 0 0 0 24 12z" fill="#ffbf1f"/><path d="M19.5 40h9M20.5 44h7" stroke="#0f1a2b" stroke-width="2.6" stroke-linecap="round"/></svg><small>Без світла працюватиме</small><b>' + (real >= 30 ? 'понад добу' : '≈ ' + Math.round(real) + ' год') + '</b></div>' +
        '<div class="f-charge"><svg class="f-ico" viewBox="0 0 48 48" aria-hidden="true"><rect x="4" y="14" width="36" height="20" rx="5" fill="none" stroke="#5ee39f" stroke-width="2.6"/><rect x="41.5" y="20" width="3.5" height="8" rx="1.5" fill="#5ee39f"/><rect class="f-fill" x="7.5" y="17.5" width="29" height="13" rx="2.5" fill="#22c55e"/><path d="M24.5 16.5l-6 9h5l-1.5 6.5 6-9h-5z" fill="#fff" stroke="#0f2a1e" stroke-width="1.2" stroke-linejoin="round"/></svg><small>Повністю заряджається за</small><b>' + chargeText(kitCharge(k)) + '</b><small>' + (kitCharge(k) > C.onH ? 'за ' + C.onH + ' год світла — ≈ ' + Math.round(Math.min(100, 20 + 80 * C.onH / kitCharge(k))) + '%' : 'встигає за ' + C.onH + ' год світла') + '</small></div></div>' +
      tip;
  }
  /* ---------- сцена: сім'я при свічці світлішає й веселішає ---------- */
  var CAPS = [
    [0, 'Знову вечеря при свічці…'],
    [1, 'Ну хоч щось…'],
    [3, 'Вже схоже на звичайний вечір'],
    [5, 'Тепло, світло, інтернет — і настрій інший'],
    [7, 'Ніби відключень і немає']
  ];
  // фото-сцена: світлішає з кожним приладом; посмішки по черзі — донька, мама, тато
  var SMILE = { kid: 2, mom: 4, dad: 6 };
  function renderScene() {
    var sc = $('#scene'); if (!sc) return;
    var cnt = APPS.filter(function (a) { return C.on[a.id]; }).length;
    var amb = Math.min(1, (C.on.light ? 0.45 : 0) + cnt * 0.07);
    sc.style.setProperty('--amb', amb.toFixed(2));
    $$('.ps-app', sc).forEach(function (el) { el.classList.toggle('on', !!C.on[el.dataset.a]); });
    $$('.ps-reg', sc).forEach(function (el) {
      var r = el.dataset.r;
      el.classList.toggle('on', r === 'centre' ? !!C.on.pc : cnt >= SMILE[r]);
    });
    var cap = CAPS[0][1]; CAPS.forEach(function (c) { if (cnt >= c[0]) cap = c[1]; });
    $('#sceneCap').textContent = cap;
  }
  /* ---------- реальні комплекти з каталогу під вибір у калькуляторі ---------- */
  var strip = function (h) { var d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
  var KITS = (window.PRODUCTS || []).filter(function (p) { return p.cat === 'kit' && p.avail && p.kwh; }).map(function (p) {
    var m = p.name.match(/([\d,]+)\s*кВт(?!·)/);
    var kw = m ? parseFloat(m[1].replace(',', '.')) : 0;
    var lead = strip(p.lead || p.desc);
    if (lead.length > 150) lead = lead.slice(0, 150).replace(/[\s,.;:—-]+\S*$/, '') + '…';
    return { p: p, kw: kw, kwh: p.kwh, ph: /трифаз/i.test(p.name) ? 3 : 1, lead: lead,
      title: p.name.replace(/^(Комплект|Система)\s+резервного\s+живлення\s*/i, '').replace(/^трифазний\s*/i, ''),
      slug: p.id.toLowerCase().replace(/[^a-z0-9]+/g, '-') };
  }).filter(function (k) { return k.kw > 0; });
  var KITBY = {}; KITS.forEach(function (k) { KITBY[k.p.id] = k; });
  function kitCharge(k) { return k.kwh * 0.8 / (Math.min(k.kw * 0.7, k.kwh * 0.5) * 0.9); }
  function renderKits() {
    var box = $('#kits'); if (!box) return;
    var n = CALC && C ? calcNeed(C.seq) : null;
    if (!n || !n.sel.length || !KITS.length) { box.innerHTML = ''; return; }
    var ph = C.ph === 3 && C.all3 ? 3 : 1;
    var fit = KITS.filter(function (k) { return k.ph === ph && k.kwh >= n.kwh && k.kw >= n.kw && k.kw * 2 >= n.surge; })
      .sort(function (a, b) { return a.p.price - b.p.price; });
    if (!fit.length) {
      box.innerHTML = '<div class="l-kits-head"><h3>Готові комплекти</h3><p>Під такий вибір підберемо систему індивідуально — залиште заявку, менеджер запропонує варіанти.</p></div>';
      return;
    }
    // плашки: «Ваш варіант» (той, що в картці вище) і поруч — дешевше, потужніше, більший заряд
    var ph1 = KITS.filter(function (k) { return k.ph === ph; });
    var mine = pickCombo(n).k; if (fit.indexOf(mine) < 0) mine = fit[0];
    var pick = [[mine, 'Ваш варіант', 'you']];
    var used = function (k) { return pick.some(function (x) { return x[0] === k; }); };
    var byPrice = function (a, b) { return a.p.price - b.p.price; };
    // дешевше: тягне ту саму потужність, але менша батарея (менше годин без світла)
    var cheap = ph1.filter(function (k) { return !used(k) && k.p.price < mine.p.price && k.kw >= n.kw && k.kw * 2 >= n.surge && k.kwh >= n.kwh * 0.5; }).sort(byPrice).pop();
    if (cheap) pick.push([cheap, 'Дешевше', 'cheap']);
    var strong = fit.filter(function (k) { return !used(k) && k.kw > mine.kw; }).sort(byPrice)[0];
    if (strong) pick.push([strong, 'Потужніше', 'power']);
    var cap = fit.filter(function (k) { return !used(k) && k.kwh >= mine.kwh * 1.3; }).sort(byPrice)[0];
    if (cap) pick.push([cap, 'Більший заряд', 'cap']);
    var fast = fit.filter(function (k) { return !used(k) && kitCharge(k) < kitCharge(mine) * 0.8; }).sort(byPrice)[0];
    if (pick.length < 4 && fast) pick.push([fast, 'Швидше заряджається', 'fast']);
    fit.forEach(function (k) { if (pick.length < 3 && !used(k)) pick.push([k, 'Ще варіант', 'more']); });
    box.innerHTML = '<div class="l-kits-head"><h3>Готові комплекти під ваш вибір</h3></div>' +
      '<div class="l-kits-grid">' + pick.map(function (x) {
        var k = x[0], hrs = Math.min(hours(k.kwh, Math.max(n.avg, 50)), 99);
        return '<article class="l-kitc' + (x[2] === 'you' ? ' is-you' : '') + '">' +
          '<div class="l-kitc-img"><span class="badge b-' + x[2] + '">' + esc(x[1]) + '</span><img src="' + esc(k.p.img[0]) + '" alt="' + esc(k.title) + '" loading="lazy"></div>' +
          '<div class="l-kitc-body"><h4>' + esc(k.title) + '</h4><p>' + esc(k.lead) + '</p>' +
          '<ul><li>' + String(k.kw).replace('.', ',') + ' кВт</li><li>' + String(k.kwh).replace('.', ',') + ' кВт·год</li><li>' + (hrs >= 30 ? 'понад добу' : '≈ ' + Math.round(hrs) + ' год') + ' без світла</li><li>заряд ' + chargeText(kitCharge(k)) + '</li></ul>' +
          '<div class="month">' + grp(month(k.p.price)) + ' <span>' + cur + '/міс*</span></div>' +
          '<div class="l-kitc-act"><button class="btn btn-amber btn-sm" type="button" data-lead="kit:' + esc(k.p.id) + '">Замовити</button><a class="btn btn-ghost btn-sm" href="katalog.html#p-' + k.slug + '">Детальніше</a></div>' +
          '<div class="l-kitc-prices"><span>Повна ціна <b>' + fmt(k.p.price) + '</b></span>' +
          '<a class="btn btn-sm l-kitc-pick" href="samovyviz.html#book=' + encodeURIComponent(k.p.id) + '">Самовивіз −5% · <b>' + fmt(pickup(k.p.price)) + '</b></a></div>' +
          '</div></article>';
      }).join('') + '</div>';
  }
  var _rc = renderCalc;
  renderCalc = function () { _rc(); renderScene(); renderKits(); };
  renderScene(); renderKits(); renderCalc();

  $('#calcApps').addEventListener('click', function (e) {
    var b = e.target.closest('[data-app]'); if (!b) return;
    C.on[b.dataset.app] = !C.on[b.dataset.app]; renderCalc();
    SA.track('calc_app', { app: b.dataset.app, on: !!C.on[b.dataset.app] });
  });
  $('#calcSeq').addEventListener('change', function (e) { C.seq = e.target.checked; renderCalc(); });
  $('#budRes').addEventListener('click', function (e) { if (e.target.closest('[data-seq]')) { C.seq = true; renderCalc(); } });
  $('#calcPh').addEventListener('click', function (e) {
    var b = e.target.closest('[data-ph]'); if (!b) return;
    C.ph = +b.dataset.ph; renderCalc();
  });
  $('#calcAll3').addEventListener('change', function (e) { C.all3 = e.target.checked; renderCalc(); });
  $('#calcHours').addEventListener('click', function (e) {
    var b = e.target.closest('[data-h]'); if (!b) return;
    C.h = +b.dataset.h; $('#hoursNum').value = C.h; renderCalc();
  });
  function numIn(id, key, min, max) {
    var el = $(id); if (!el) return;
    if (key !== 'own') el.value = C[key];
    el.addEventListener('input', function () {
      var v = Math.round(+el.value);
      if (key === 'own') { C.own = el.value && v > 0 ? Math.min(v, max) : 0; $('#budget').classList.toggle('own-on', C.own > 0); renderCalc(); return; }
      if (!el.value || isNaN(v)) return;
      C[key] = Math.max(min, Math.min(max, v)); renderCalc();
    });
    if (key !== 'own') el.addEventListener('blur', function () { el.value = C[key]; });
  }
  var rst = $('#calcReset');
  if (rst) rst.addEventListener('click', function () {
    C.on = {}; C.h = 6; C.onH = 4; C.own = 0; C.seq = false; C.ph = 1; C.all3 = false;
    $('#hoursNum').value = 6; $('#onNum').value = 4; $('#ownAvg').value = ''; $('#budget').classList.remove('own-on');
    renderCalc(); $('#budget').scrollIntoView({ behavior: 'smooth' });
  });
  numIn('#hoursNum', 'h', 1, 24); numIn('#onNum', 'onH', 1, 12); numIn('#ownAvg', 'own', 0, 50000);
  renderCalc();

  /* ---------- конструктор ---------- */
  var K = { ph: 1, inv: 'i6', bat: 'b16', heat: false, panel: false };
  function segBtns(items, cur, attr) {
    return '<div class="seg">' + items.map(function (x) {
      return '<button type="button" data-k="' + attr + '" data-v="' + x.v + '" aria-pressed="' + (String(x.v) === String(cur)) + '"' + (x.off ? ' disabled' : '') + '>' + esc(x.t) + '</button>';
    }).join('') + '</div>';
  }
  function renderKit() {
    if (!$('#kitForm')) return;
    var invs = INV.filter(function (i) { return i.ph === K.ph; });
    if (!invs.some(function (i) { return i.id === K.inv; })) K.inv = invs[0].id;
    var fit = FIT[K.inv];
    if (fit.indexOf(K.bat) < 0) K.bat = fit[fit.length > 2 ? 2 : fit.length - 1];
    var inv = byId[K.inv], bat = byId[K.bat];
    $('#kitForm').innerHTML =
      '<div class="row"><div class="lbl">Мережа в будинку<small>видно на лічильнику</small></div>' +
        segBtns([{ v: 1, t: '1 фаза (220 В)' }, { v: 3, t: '3 фази (380 В)' }], K.ph, 'ph') + '</div>' +
      '<div class="row"><div class="lbl">Потужність<small>' + esc(inv.hint) + '</small></div>' +
        segBtns(invs.map(function (i) { return { v: i.id, t: i.label }; }), K.inv, 'inv') + '</div>' +
      '<div class="row"><div class="lbl">Батарея<small>скільки годин протримається</small></div>' +
        segBtns(BAT.map(function (b) { return { v: b.id, t: b.label, off: fit.indexOf(b.id) < 0 }; }), K.bat, 'bat') + '</div>' +
      '<div class="row">' +
        '<label class="l-opt"><input type="checkbox" data-k="heat"' + (K.heat ? ' checked' : '') + '><span><b>Батарея з підігрівом</b><small>для неопалюваного приміщення, гаража чи вулиці</small></span></label>' +
        '<label class="l-opt"><input type="checkbox" data-k="panel"' + (K.panel ? ' checked' : '') + '><span><b>' + esc(PANEL[inv.ph].label) + '</b><small>' + esc(PANEL[inv.ph].hint) + '</small></span></label>' +
      '</div>';
    var b = build(K);
    var hb = hours(bat.kwh, 400), hh = hours(bat.kwh, 600);
    $('#kitSum').innerHTML =
      '<div class="hrs">Протримається: <b>' + hoursText(hb) + '</b> з холодильником, світлом і інтернетом · <b>' + hoursText(hh) + '</b> з котлом і насосом<br>Заряджається: <b>' + chargeText(chargeH(inv, bat)) + '</b>, коли світло є</div>' +
      '<div class="lines">' + b.lines.map(function (l) { return '<div><span>' + esc(l.name) + '</span><b>' + (l.price == null ? 'уточнюється' : fmt(l.price)) + '</b></div>'; }).join('') +
        (K.heat && bat.heat == null && bat.price != null ? '<div><span>Доплата за підігрів</span><b>уточнюється</b></div>' : '') + '</div>' +
      '<div class="month">' + (b.tbd ? 'від ' : '') + grp(month(b.total)) + ' <span>' + cur + '/міс*</span></div>' +
      '<div class="total">' + (b.tbd ? 'від ' : '') + fmt(b.total) + ' одразу · монтаж окремо</div>' +
      (b.tbd ? '<div class="tbd">Частина цін уточнюється — точну суму назве менеджер.</div>' : '') +
      '<button class="btn btn-amber btn-block" type="button" data-lead="kit">Хочу таку систему</button>';
  }
  if ($('#kitForm')) $('#kitForm').addEventListener('click', function (e) {
    var bt = e.target.closest('button[data-k]');
    if (!bt || bt.disabled) return;
    K[bt.dataset.k] = bt.dataset.k === 'ph' ? +bt.dataset.v : bt.dataset.v;
    renderKit();
    SA.track('kit_change', { field: bt.dataset.k, value: bt.dataset.v });
  });
  if ($('#kitForm')) $('#kitForm').addEventListener('change', function (e) {
    var k = e.target.dataset.k; if (!k) return;
    K[k] = e.target.checked; renderKit();
  });
  renderKit();

  /* ---------- контакти ---------- */
  (function () {
    var out = [];
    if (CFG.phone) out.push('<a href="' + telHref + '">📞<span>' + esc(CFG.phone) + '<small>Подзвонити</small></span></a>');
    if (CFG.telegram) out.push('<a href="https://t.me/' + esc(CFG.telegram) + '" target="_blank" rel="noopener">✈️<span>@' + esc(CFG.telegram) + '<small>Telegram</small></span></a>');
    if (CFG.viber) out.push('<a href="viber://chat?number=' + encodeURIComponent(CFG.viber.replace(/[^\d+]/g, '')) + '">💬<span>' + esc(CFG.viber) + '<small>Viber</small></span></a>');
    if ($('#cLinks')) $('#cLinks').innerHTML = out.join('');
  })();

  /* ---------- заявка ---------- */
  function context(key) {
    if (key.indexOf('sol:') === 0) {
      var s = SOLS.filter(function (x) { return x.id === key.slice(4); })[0], b = build(s);
      return { title: 'Рішення «' + s.title + '»', b: b };
    }
    if (key === 'kit') return { title: 'Конструктор', b: build(K) };
    if (key.indexOf('kit:') === 0) {
      var kk = KITBY[key.slice(4)];
      return { title: 'Комплект з каталогу (' + kk.p.id + ')', b: { lines: [{ name: kk.p.name, price: kk.p.price }], total: kk.p.price, tbd: false } };
    }
    if (key === 'calc') return { title: 'Калькулятор: ' + CALC.sel.map(function (a) { return a.t; }).join(', ') + '; без світла до ' + C.h + ' год; ' + (C.ph === 3 ? (C.all3 ? '3 фази, резерв усіх фаз' : '3 фази, однофазна система + щиток') : '1 фаза') + (C.seq ? '; потужні прилади по черзі' : '; все одночасно'), b: BUD ? buildKit(KITBY[BUD.kit], BUD.panel) : null };
    return { title: key === 'check' || key === 'limit' ? 'Перевірити, чи можна оформити частинами' : 'Консультація', b: null };
  }
  function items(b) {
    return b ? b.lines.map(function (l) { return [{ id: l.name, name: l.name, brand: '', cat: 'solution', price: l.price || 0 }, 1]; }) : [];
  }
  function openLead(key) {
    var c = context(key), b = c.b, draft = store.get('order-contact') || {};
    $('#oSheet').innerHTML = '<button class="x" aria-label="Закрити" data-close>×</button><form class="form" id="oForm" novalidate>' +
      '<h2>' + (b ? 'Хочу так' : 'Перевірити, чи мені можна') + '</h2>' +
      '<div class="muted" style="font-size:14px">' + (b ? 'Залиште номер — передзвонимо, уточнимо деталі й підкажемо, як оформити частинами.' : 'Безкоштовно і ні до чого не зобов\'язує. Залиште номер — підберемо систему під ваш платіж.') + '</div>' +
      (b ? '<div class="l-pick"><b>' + esc(c.title) + '</b>' + b.lines.map(function (l) { return esc(l.name); }).join(' · ') +
        '<div style="margin-top:6px"><b style="display:inline">' + (b.tbd ? 'від ' : '') + grp(month(b.total)) + ' ' + cur + '/міс*</b> · ' + (b.tbd ? 'від ' : '') + fmt(b.total) + '</div></div>' : '') +
      '<label for="oName">Ім\'я</label><input id="oName" autocomplete="name" value="' + esc(draft.name || '') + '">' +
      '<label for="oPhone">Телефон *</label><input id="oPhone" type="tel" autocomplete="tel" placeholder="+380" value="' + esc(draft.phone || '') + '">' +
      '<label for="oLimit">Ліміт «Оплати частинами» <span class="muted" style="font-weight:600">— видно в застосунку банку</span></label>' +
      '<select id="oLimit"><option>Не знаю / не перевіряв</option><option>До 50 000 ₴</option><option>50 000 – 100 000 ₴</option><option>Понад 100 000 ₴</option><option>Плачу одразу, без частин</option></select>' +
      '<label for="oNote">Коментар</label><textarea id="oNote" rows="2" placeholder="Місто, 1 чи 3 фази, що має працювати…"></textarea>' +
      '<div class="send"><button class="btn btn-amber btn-block btn-lg" type="submit">Чекаю дзвінка</button></div><div id="oOut"></div></form>';
    openModal();
    SA.beginCheckout(items(b), b ? b.total : 0, key);
    $('#oForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#oName').value.trim(), phone = $('#oPhone').value.trim(), note = $('#oNote').value.trim(), limit = $('#oLimit').value;
      if (phone.replace(/\D/g, '').length < 9) { $('#oPhone').focus(); $('#oPhone').style.borderColor = 'var(--red)'; return; }
      store.set('order-contact', { name: name, phone: phone });
      var text = 'Заявка з сайту ' + (CFG.brand || '') + '\n\n' + c.title +
        (b ? '\n' + b.lines.map(function (l) { return '• ' + l.name + ' — ' + (l.price == null ? 'уточнюється' : fmt(l.price)); }).join('\n') +
          '\nРазом: ' + (b.tbd ? 'від ' : '') + fmt(b.total) + ' (≈ ' + grp(month(b.total)) + ' ' + cur + '/міс при ' + PAY.show + ' платежах)' : '') +
        '\n\nІм\'я: ' + (name || '—') + '\nТелефон: ' + phone + '\nЛіміт частинами: ' + limit + (note ? '\nКоментар: ' + note : '') +
        (SA.attribution() ? '\nДжерело: ' + SA.attribution() : '');
      SA.lead(items(b), b ? b.total : 0, key, { phone: phone });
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

  // мобільна панель: з'являється після першого екрана
  if ('IntersectionObserver' in window) {
    var mb = $('#mbar'); if (mb) new IntersectionObserver(function (es) { mb.classList.toggle('show', !es[0].isIntersecting); }, { threshold: 0 }).observe($('.l-hero'));
  }
})();
