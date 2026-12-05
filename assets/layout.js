// Спільні шапка й підвал для всіх сторінок + підстановка значень з config.js
(function () {
  'use strict';
  var CFG = window.SITE_CONFIG || {};
  var isHome = document.body.dataset.page === 'home';
  var home = isHome ? '' : 'katalog.html'; // сторінка каталогу й підбору
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tel = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';

  var PAGES = [
    ['oplata-dostavka.html', 'Оплата і доставка'],
    ['povernennya.html', 'Повернення та обмін'],
    ['garantiya.html', 'Гарантія'],
    ['kontakty.html', 'Контакти та реквізити'],
    ['oferta.html', 'Публічна оферта'],
    ['privacy.html', 'Конфіденційність']
  ];

  var h = document.getElementById('siteHeader');
  if (h) {
    h.className = 'top';
    var PHONE_SVG = '<svg viewBox="0 0 24 24" fill="#ffbf1f"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1L6.6 10.8z"/></svg>';
    h.innerHTML = '<div class="wrap">' +
      '<a class="call" href="' + (tel || 'kontakty.html') + '" aria-label="Подзвонити' + (CFG.phone ? ' ' + esc(CFG.phone) : '') + '"><span class="logo-mark">' + PHONE_SVG + '</span>' + (CFG.phone ? '<span class="call-num">' + esc(CFG.phone) + '</span>' : '') + '</a>' +
      '<nav class="nav-main">' +
      '<a href="./">Головна</a>' +
      '<a href="samovyviz.html">Самовивіз <b class="nav-tag">−5%</b></a>' +
      '<a href="./#dovira">Відео</a>' +
      '<a href="' + home + '#catalog">ДБЖ</a>' +
      '</nav>' +
      '<div class="more">' +
      '<button class="burger" aria-label="Меню" aria-expanded="false" id="burger"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>' +
      '<nav class="nav-drop" id="nav">' +
      '<a href="oplata-dostavka.html">Оплата і доставка</a>' +
      '<a href="garantiya.html">Гарантія</a>' +
      '<a href="povernennya.html">Повернення та обмін</a>' +
      '<a href="kontakty.html">Контакти</a>' +
      '</nav></div>' +
      '</div>';
    var nav = document.getElementById('nav'), burger = document.getElementById('burger');
    burger.addEventListener('click', function (e) { e.stopPropagation(); burger.setAttribute('aria-expanded', nav.classList.toggle('open')); });
    document.addEventListener('click', function (e) { if (!nav.contains(e.target)) { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
    Array.prototype.forEach.call(h.querySelectorAll('nav a'), function (a) {
      a.addEventListener('click', function () { nav.classList.remove('open'); });
      var here = location.pathname.split('/').pop() || 'index.html', href = a.getAttribute('href');
      if (href === here || (href === './' && here === 'index.html')) a.setAttribute('aria-current', 'page');
    });
  }

  var f = document.getElementById('siteFooter');
  if (f) {
    var contacts = [];
    if (CFG.phone) contacts.push('<a href="' + tel + '">' + esc(CFG.phone) + '</a>');
    if (CFG.email) contacts.push('<a href="mailto:' + esc(CFG.email) + '">' + esc(CFG.email) + '</a>');
    if (CFG.telegram) contacts.push('<a href="https://t.me/' + esc(CFG.telegram) + '" target="_blank" rel="noopener">Telegram @' + esc(CFG.telegram) + '</a>');
    if (CFG.hours) contacts.push('<span>' + esc(CFG.hours) + '</span>');
    var L = CFG.legal || {};
    f.className = 'foot-site';
    f.innerHTML = '<div class="wrap foot-grid">' +
      '<div><a class="logo" href="./"><span class="logo-mark"><svg viewBox="0 0 24 24" fill="#ffbf1f"><path d="M13.5 2 4 14h6.5L9.5 22 20 9.5h-6.6L13.5 2z"/></svg></span><span>' + esc(CFG.brand) + '</span></a>' +
      '<p>Інвертори, акумулятори LiFePO4 і готові системи резервного живлення.</p></div>' +
      '<div><h4>Магазин</h4><a href="./">Рішення частинами</a><a href="samovyviz.html">Самовивіз −5%</a><a href="' + home + '#pidbir">Онлайн-підбір</a><a href="' + home + '#catalog">Каталог</a><a href="' + home + '#faq">Питання</a></div>' +
      '<div><h4>Покупцям</h4>' + PAGES.map(function (p) { return '<a href="' + p[0] + '">' + p[1] + '</a>'; }).join('') + '</div>' +
      '<div><h4>Контакти</h4>' + contacts.join('') + '</div>' +
      '</div><div class="wrap foot-bottom"><span>© ' + new Date().getFullYear() + ' ' + esc(CFG.brand) + (L.name ? ' · ' + esc(L.name) : '') + '</span><span>Ціни вказано в гривнях без ПДВ.</span></div>';
  }

  // підстановка значень з конфігу: <span data-v="legal.iban"></span>
  Array.prototype.forEach.call(document.querySelectorAll('[data-cfgv]'), function (el) {
    var v = el.dataset.cfgv.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, CFG);
    if (v) el.textContent = v;
    else if (el.hasAttribute('data-hide-empty')) { var row = el.closest('[data-row]'); (row || el).remove(); }
    else { el.textContent = 'не вказано'; el.classList.add('todo'); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-list]'), function (el) {
    var list = CFG[el.dataset.list] || [];
    el.innerHTML = list.map(function (x) { return '<div class="info-card"><h3>' + esc(x[0]) + '</h3><p>' + esc(x[1]) + '</p></div>'; }).join('');
  });
})();

// горизонтальні слайдери приладів (.hs-wrap): стрілки й стан «початок/кінець»
(function () {
  function st(w) {
    var h = w.querySelector('.hs'); if (!h) return;
    w.classList.toggle('at-start', h.scrollLeft < 4);
    w.classList.toggle('at-end', h.scrollLeft + h.clientWidth >= h.scrollWidth - 4);
  }
  function all() { Array.prototype.forEach.call(document.querySelectorAll('.hs-wrap'), st); }
  document.addEventListener('scroll', function (e) { var w = e.target.closest && e.target.closest('.hs-wrap'); if (w) st(w); }, true);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.hs-btn'); if (!b) return;
    var h = b.parentNode.querySelector('.hs');
    h.scrollBy({ left: (b.classList.contains('hs-prev') ? -1 : 1) * h.clientWidth * 0.7, behavior: 'smooth' });
  });
  window.addEventListener('resize', all); window.addEventListener('load', all);
  document.addEventListener('DOMContentLoaded', function () {
    all();
    if ('MutationObserver' in window) Array.prototype.forEach.call(document.querySelectorAll('.hs-wrap .hs'), function (h) { new MutationObserver(function () { st(h.parentNode); }).observe(h, { childList: true }); });
  });
})();
