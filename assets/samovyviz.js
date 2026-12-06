// Сторінка «Самовивіз −5%»: комплекти з каталогу з ціною зі знижкою і бронювання.
(function () {
  'use strict';
  var CFG = window.SITE_CONFIG || {};
  var DISC = 0.05;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cur = CFG.currency || '₴';
  var grp = function (n) { return Math.round(n).toLocaleString('uk-UA').replace(/[\s,]/g, ' '); };
  var fmt = function (n) { return grp(n) + ' ' + cur; };
  var num = function (n) { return String(n).replace('.', ','); };
  var off = function (p) { return Math.round(p * (1 - DISC) / 100) * 100; };
  var noop = function () {};
  var SA = window.SiteAnalytics || { track: noop, beginCheckout: noop, lead: noop, attribution: function () { return ''; } };
  var telHref = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var strip = function (h) { var d = document.createElement('div'); d.innerHTML = h || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };

  var KITS = (window.PRODUCTS || []).filter(function (p) { return p.cat === 'kit' && p.avail && p.kwh && p.price; }).map(function (p) {
    var m = p.name.match(/([\d,]+)\s*кВт(?!·)/), lead = strip(p.lead || p.desc);
    if (lead.length > 140) lead = lead.slice(0, 140).replace(/[\s,.;:—-]+\S*$/, '') + '…';
    return { p: p, kw: m ? parseFloat(m[1].replace(',', '.')) : 0, kwh: p.kwh, lead: lead,
      title: p.name.replace(/^(Комплект|Система)\s+резервного\s+живлення\s*/i, ''),
      slug: p.id.toLowerCase().replace(/[^a-z0-9]+/g, '-') };
  }).sort(function (a, b) { return a.p.price - b.p.price; });
  var BY = {}; KITS.forEach(function (k) { BY[k.p.id] = k; });

  var F = [['all', 'Усі'], ['s', 'до 5 кВт·год'], ['m', '5–10 кВт·год'], ['l', 'понад 10 кВт·год']];
  var flt = 'all', more = false;
  function okF(k) { return flt === 'all' || (flt === 's' ? k.kwh < 5 : flt === 'm' ? k.kwh >= 5 && k.kwh <= 10 : k.kwh > 10); }

  function render() {
    $('#pkFilter').innerHTML = F.map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (flt === f[0]) + '">' + f[1] + '</button>'; }).join('');
    var list = KITS.filter(okF), shown = more ? list : list.slice(0, 6);
    $('#pkKits').innerHTML = shown.map(function (k) {
      return '<article class="l-kitc">' +
        '<div class="l-kitc-img"><span class="badge">−5%</span><img src="' + esc(k.p.img[0]) + '" alt="' + esc(k.title) + '" loading="lazy"></div>' +
        '<div class="l-kitc-body"><h4>' + esc(k.title) + '</h4><p>' + esc(k.lead) + '</p>' +
        '<ul>' + (k.kw ? '<li>' + num(k.kw) + ' кВт</li>' : '') + '<li>' + num(k.kwh) + ' кВт·год</li></ul>' +
        '<div class="pk-old">' + fmt(k.p.price) + '</div>' +
        '<div class="month">' + grp(off(k.p.price)) + ' <span>' + cur + '</span></div><div class="total">при самовивозі · економія ' + fmt(k.p.price - off(k.p.price)) + '</div>' +
        '<div class="l-kitc-act"><button class="btn btn-amber btn-sm" type="button" data-lead="kit:' + esc(k.p.id) + '">Забронювати</button><a class="btn btn-ghost btn-sm" href="katalog.html#p-' + k.slug + '">Детальніше</a></div>' +
        '</div></article>';
    }).join('') + (list.length > shown.length ? '<button type="button" class="btn btn-ghost pk-more" data-more>Показати ще ' + (list.length - shown.length) + '</button>' : '');
  }
  $('#pkFilter').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (b) { flt = b.dataset.f; more = false; render(); } });
  $('#pkKits').addEventListener('click', function (e) { if (e.target.closest('[data-more]')) { more = true; render(); } });
  render();

  (function () {
    var out = [];
    if (CFG.phone) out.push('<a href="' + telHref + '">📞<span>' + esc(CFG.phone) + '<small>Подзвонити</small></span></a>');
    if (CFG.telegram) out.push('<a href="https://t.me/' + esc(CFG.telegram) + '" target="_blank" rel="noopener">✈️<span>@' + esc(CFG.telegram) + '<small>Telegram</small></span></a>');
    if (CFG.viber) out.push('<a href="viber://chat?number=' + encodeURIComponent(CFG.viber.replace(/[^\d+]/g, '')) + '">💬<span>' + esc(CFG.viber) + '<small>Viber</small></span></a>');
    $('#cLinks').innerHTML = out.join('');
  })();

  /* ---------- бронювання ---------- */
  function items(k) { return k ? [[{ id: k.p.id, name: k.p.name, brand: k.p.brand || '', cat: 'kit', price: off(k.p.price) }, 1]] : []; }
  function openLead(key) {
    var k = key.indexOf('kit:') === 0 ? BY[key.slice(4)] : null, draft = store.get('order-contact') || {};
    $('#oSheet').innerHTML = '<button class="x" aria-label="Закрити" data-close>×</button><form class="form" id="oForm" novalidate>' +
      '<h2>Забронювати для самовивозу</h2>' +
      '<div class="muted" style="font-size:14px">Залиште номер — перевіримо наявність і домовимося про час.</div>' +
      (k ? '<div class="l-pick"><b>Самовивіз −5%</b>' + esc(k.p.name) + '<div style="margin-top:6px"><b style="display:inline">' + fmt(off(k.p.price)) + '</b> замість ' + fmt(k.p.price) + '</div></div>' : '') +
      '<label for="oName">Ім\'я</label><input id="oName" autocomplete="name" value="' + esc(draft.name || '') + '">' +
      '<label for="oPhone">Телефон *</label><input id="oPhone" type="tel" autocomplete="tel" placeholder="+380" value="' + esc(draft.phone || '') + '">' +
      '<label for="oNote">Коментар</label><textarea id="oNote" rows="2" placeholder="Коли зручно забрати…"></textarea>' +
      '<div class="send"><button class="btn btn-amber btn-block btn-lg" type="submit">Забронювати</button></div><div id="oOut"></div></form>';
    $('#oModal').classList.add('open'); document.body.style.overflow = 'hidden';
    setTimeout(function () { var i = $('#oPhone'); if (i && !i.value) i.focus(); }, 50);
    SA.beginCheckout(items(k), k ? off(k.p.price) : 0, 'pickup-' + key);
    $('#oForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#oName').value.trim(), phone = $('#oPhone').value.trim(), note = $('#oNote').value.trim();
      if (phone.replace(/\D/g, '').length < 9) { $('#oPhone').focus(); $('#oPhone').style.borderColor = 'var(--red)'; return; }
      store.set('order-contact', { name: name, phone: phone });
      var text = 'Заявка з сайту ' + (CFG.brand || '') + ' — САМОВИВІЗ −5%\n' +
        (k ? '\n• ' + k.p.name + ' [' + k.p.id + ']\n  ' + fmt(off(k.p.price)) + ' (замість ' + fmt(k.p.price) + ')' : '\nКонсультація') +
        '\n\nІм\'я: ' + (name || '—') + '\nТелефон: ' + phone + (note ? '\nКоментар: ' + note : '') +
        (SA.attribution() ? '\nДжерело: ' + SA.attribution() : '');
      SA.lead(items(k), k ? off(k.p.price) : 0, 'pickup-' + key, { phone: phone });
      var links = [];
      if (CFG.telegram) links.push('<a class="btn btn-amber btn-block" href="https://t.me/' + esc(CFG.telegram) + '" target="_blank" rel="noopener" data-copy>Надіслати в Telegram</a>');
      if (CFG.viber) links.push('<a class="btn btn-ghost btn-block" href="viber://forward?text=' + encodeURIComponent(text) + '">Надіслати у Viber</a>');
      if (CFG.phone) links.push('<a class="btn btn-ghost btn-block" href="' + telHref + '">Або подзвонити ' + esc(CFG.phone) + '</a>');
      $('#oOut').innerHTML = '<label>Текст заявки</label><textarea rows="7" readonly id="oText">' + esc(text) + '</textarea>' +
        '<div class="send"><button class="btn btn-dark btn-block" type="button" id="oCopy">Скопіювати текст</button>' + links.join('') + '</div>';
      $('.send', $('#oForm')).style.display = 'none';
      function copy() { try { navigator.clipboard.writeText(text).then(function () { toast('Текст скопійовано'); }, function () { $('#oText').select(); }); } catch (err) { $('#oText').select(); } }
      $('#oCopy').addEventListener('click', copy);
      var tg = $('[data-copy]', $('#oOut')); if (tg) tg.addEventListener('click', copy);
    });
  }
  function closeModal() { $('#oModal').classList.remove('open'); document.body.style.overflow = ''; }
  // перехід з головної: samovyviz.html#book=ID — одразу відкриваємо бронювання цього комплекту
  (function () {
    var m = /^#book=([\w-]+)$/.exec(location.hash || '');
    if (m && BY[m[1]]) setTimeout(function () { openLead('kit:' + m[1]); }, 300);
  })();
  var tt;
  function toast(s) { var t = $('#toast'); t.textContent = s; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove('show'); }, 1800); }
  document.addEventListener('click', function (e) {
    var l = e.target.closest('[data-lead]');
    if (l) { openLead(l.dataset.lead); return; }
    if (e.target.closest('[data-close]') || e.target.id === 'oModal') closeModal();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
})();
