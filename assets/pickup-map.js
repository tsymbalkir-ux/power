// Карта пунктів самовивозу: свої плашки, адреса вручну (GPS глушать РЕБ), точка пальцем, маршрут у навігаторі.
(function () {
  'use strict';
  var el = document.getElementById('pkMap');
  if (!el || !window.L) return;
  var CFG = window.SITE_CONFIG || {};
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var noop = function () {};
  var SA = window.SiteAnalytics || { track: noop };

  var POINTS = [
    { id: 'sklad', short: 'Склад', title: 'Склад на Некрасова', addr: 'вул. Віктора Некрасова, 1-3', route: 'вулиця Віктора Некрасова 1-3, Київ', ll: [50.4889, 30.4190], note: 'Поділ / Мостицька' },
    { id: 'respublika', short: 'Respublika Park', title: 'ТРЦ Respublika Park', addr: 'Кільцева дорога, 1', route: 'ТРЦ Respublika Park, Кільцева дорога 1, Київ', ll: [50.37345, 30.44603], note: 'Теремки' }
  ];
  var sel = POINTS[0], me = null, meLabel = '', meText = '';

  var map = L.map(el, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, className: 'pm-tiles',
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  map.attributionControl.setPrefix(false);

  function pinIcon(p) {
    return L.divIcon({
      className: 'pm-icon',
      html: '<div class="pm-pin' + (p === sel ? ' on' : '') + '"><i>⚡</i><span><b>' + esc(p.short) + '</b><small>−5% самовивіз</small></span></div>',
      iconSize: null, iconAnchor: [22, 54]
    });
  }
  var meIcon = L.divIcon({ className: 'pm-icon', html: '<div class="pm-me"><i></i><span>Ви тут</span></div>', iconSize: null, iconAnchor: [9, 9] });

  POINTS.forEach(function (p) {
    p.m = L.marker(p.ll, { icon: pinIcon(p), riseOnHover: true }).addTo(map).on('click', function () { pick(p, true); });
  });
  var meMarker = null, line = null;

  function fit() {
    // без точки старту — обидва пункти; з точкою — лише маршрут «ви → обраний пункт»
    var pts = me ? [me, sel.ll] : POINTS.map(function (p) { return p.ll; });
    map.fitBounds(pts, { paddingTopLeft: [50, 80], paddingBottomRight: [50, 30], maxZoom: 15 });
  }
  fit();
  // карта могла ініціалізуватися до того, як блок отримав розмір
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { map.invalidateSize(); }); ro.observe(el); }
  window.addEventListener('load', function () { map.invalidateSize(); fit(); });

  function km(a, b) { return map.distance(a, b) / 1000; }
  function kmText(v) { return v < 1 ? Math.round(v * 1000) + ' м' : String(Math.round(v * 10) / 10).replace('.', ',') + ' км'; }

  function renderTabs() {
    $('#pmPoints').innerHTML = POINTS.map(function (p) {
      var d = me ? '<em>≈ ' + kmText(km(me, p.ll)) + ' по прямій</em>' : '';
      return '<button type="button" data-pt="' + p.id + '" aria-pressed="' + (p === sel) + '"><b>' + esc(p.title) + '</b><span>' + esc(p.addr) + ' · ' + esc(p.note) + '</span>' + d + '</button>';
    }).join('');
  }

  function renderRoute() {
    var origin = me ? me[0].toFixed(6) + ',' + me[1].toFixed(6) : meText;
    var g = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(sel.route) + '&travelmode=driving' + (origin ? '&origin=' + encodeURIComponent(origin) : '');
    var a = 'https://maps.apple.com/?daddr=' + encodeURIComponent(sel.route) + '&dirflg=d' + (origin ? '&saddr=' + encodeURIComponent(origin) : '');
    $('#pmGo').href = g;
    $('#pmApple').href = a;
    $('#pmTo').textContent = sel.title;
    $('#pmFrom').innerHTML = me ? 'Звідки: <b>' + esc(meLabel) + '</b> <button type="button" class="pm-x" data-clear>змінити</button>'
      : (meText ? 'Звідки: <b>' + esc(meText) + '</b>' : 'Вкажіть, звідки їдете, — або просто відкрийте маршрут у навігаторі.');
  }

  function drawLine() {
    if (line) { map.removeLayer(line); line = null; }
    if (me) line = L.polyline([me, sel.ll], { color: '#0f1a2b', weight: 3, opacity: .55, dashArray: '6 8' }).addTo(map);
  }

  function pick(p, user) {
    sel = p;
    POINTS.forEach(function (x) { x.m.setIcon(pinIcon(x)); });
    renderTabs(); drawLine(); renderRoute();
    if (me) fit(); else map.flyTo(p.ll, 15, { duration: .6 });
    if (user) SA.track('pickup_point', { point: p.id });
  }

  function setMe(ll, label, how) {
    me = [ll[0], ll[1]]; meLabel = label; meText = label;
    if (!meMarker) meMarker = L.marker(me, { icon: meIcon, zIndexOffset: 1000 }).addTo(map);
    else meMarker.setLatLng(me);
    // найближчий пункт — одразу обраний
    var near = POINTS.slice().sort(function (a, b) { return km(me, a.ll) - km(me, b.ll); })[0];
    sel = near;
    POINTS.forEach(function (x) { x.m.setIcon(pinIcon(x)); });
    renderTabs(); drawLine(); renderRoute(); fit();
    $('#pmHint').hidden = how !== 'gps';
    SA.track('pickup_origin', { how: how });
  }

  function clearMe() {
    me = null; meLabel = ''; meText = '';
    if (meMarker) { map.removeLayer(meMarker); meMarker = null; }
    $('#pmQ').value = ''; $('#pmHint').hidden = true;
    renderTabs(); drawLine(); renderRoute(); fit();
    $('#pmQ').focus();
  }

  /* ---------- пошук адреси (Photon / OpenStreetMap) ---------- */
  var q = $('#pmQ'), list = $('#pmList'), timer = null, ctrl = null, items = [], act = -1;
  function label(f) {
    var p = f.properties || {};
    var street = [p.street || (p.name && p.type !== 'city' ? p.name : ''), p.housenumber].filter(Boolean).join(', ');
    var main = p.name && p.street ? p.name : (street || p.name || '');
    var sub = [p.name && p.street ? street : '', p.district || p.locality, p.city && p.city !== main ? p.city : (p.county || ''), p.state && p.state !== p.city ? p.state : ''].filter(Boolean);
    return { main: main || sub.shift() || '', sub: sub.filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ') };
  }
  function close() { list.hidden = true; list.innerHTML = ''; items = []; act = -1; q.setAttribute('aria-expanded', 'false'); }
  function show() {
    if (!items.length) { list.innerHTML = '<li class="pm-empty">Не знайшли. Спробуйте «вулиця, номер, місто» — або торкніться карти там, звідки їдете.</li>'; list.hidden = false; return; }
    list.innerHTML = items.map(function (f, i) {
      var l = label(f);
      return '<li role="option" id="pmo' + i + '" data-i="' + i + '" aria-selected="' + (i === act) + '"><b>' + esc(l.main) + '</b><small>' + esc(l.sub) + '</small></li>';
    }).join('');
    list.hidden = false; q.setAttribute('aria-expanded', 'true');
  }
  function search(text) {
    if (ctrl) try { ctrl.abort(); } catch (e) {}
    ctrl = window.AbortController ? new AbortController() : null;
    var url = 'https://photon.komoot.io/api/?limit=8&lang=default&lat=50.45&lon=30.52&location_bias_scale=0.4&bbox=22.1,44.3,40.3,52.4&q=' + encodeURIComponent(text);
    fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) { return r.json(); }).then(function (d) {
      var seen = {};
      items = (d.features || []).filter(function (f) {
        if ((f.properties || {}).countrycode !== 'UA') return false;
        var l = label(f), k = l.main + '|' + l.sub;
        if (seen[k]) return false; seen[k] = 1; return true;
      }).slice(0, 6);
      act = -1; show();
    }).catch(function (e) { if (e && e.name === 'AbortError') return; list.innerHTML = '<li class="pm-empty">Пошук адрес зараз недоступний — натисніть «Маршрут», навігатор знайде адресу сам.</li>'; list.hidden = false; });
  }
  function choose(i) {
    var f = items[i]; if (!f) return;
    var c = f.geometry.coordinates, l = label(f);
    q.value = l.main + (l.sub ? ', ' + l.sub : '');
    close();
    setMe([c[1], c[0]], l.main, 'address');
  }
  q.addEventListener('input', function () {
    meText = q.value.trim(); if (!me) renderRoute();
    clearTimeout(timer);
    if (meText.length < 3) { close(); return; }
    timer = setTimeout(function () { search(meText); }, 350);
  });
  q.addEventListener('keydown', function (e) {
    if (list.hidden) { if (e.key === 'Enter') { e.preventDefault(); if (q.value.trim().length >= 3) search(q.value.trim()); } return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (!items.length) return;
      act = (act + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; show();
      q.setAttribute('aria-activedescendant', 'pmo' + act);
    } else if (e.key === 'Enter') { e.preventDefault(); choose(act < 0 ? 0 : act); }
    else if (e.key === 'Escape') close();
  });
  list.addEventListener('mousedown', function (e) { if (e.target.closest('li[data-i]')) e.preventDefault(); });
  list.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) choose(+li.dataset.i); });
  q.addEventListener('blur', function () { setTimeout(close, 250); });

  /* ---------- точка пальцем ---------- */
  map.on('click', function (e) {
    q.value = '';
    setMe([e.latlng.lat, e.latlng.lng], 'точка на карті', 'tap');
  });

  /* ---------- геопозиція (необов'язково) ---------- */
  $('#pmGps').addEventListener('click', function () {
    var b = this;
    if (!navigator.geolocation) { $('#pmFrom').textContent = 'Браузер не дає геопозицію — введіть адресу вручну.'; return; }
    b.disabled = true; b.textContent = 'Визначаємо…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      b.disabled = false; b.textContent = '📍 Визначити автоматично';
      q.value = '';
      setMe([pos.coords.latitude, pos.coords.longitude], 'ваша геопозиція', 'gps');
    }, function () {
      b.disabled = false; b.textContent = '📍 Визначити автоматично';
      $('#pmFrom').textContent = 'Не вдалося визначити — введіть адресу вручну або торкніться карти.';
      q.focus();
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-pt]'); if (t) { pick(POINTS.filter(function (p) { return p.id === t.dataset.pt; })[0], true); return; }
    if (e.target.closest('[data-clear]')) clearMe();
  });
  $('#pmGo').addEventListener('click', function () { SA.track('pickup_route', { point: sel.id, app: 'google', origin: me ? 'point' : (meText ? 'text' : 'none') }); });
  $('#pmApple').addEventListener('click', function () { SA.track('pickup_route', { point: sel.id, app: 'apple', origin: me ? 'point' : (meText ? 'text' : 'none') }); });
  // Apple Maps показуємо лише на iPhone/iPad/Mac
  if (!/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) $('#pmApple').hidden = true;
  $('#pmHours').textContent = CFG.hours || '';

  renderTabs(); renderRoute();
})();
