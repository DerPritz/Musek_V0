/* ==========================================================================
   MUSEK & MUSEK Friseure · Designentwurf · main.js
   Menü, Live-Öffnungsstatus, Einblend-Animationen und Terminanfrage.
   Zum Testen einer Uhrzeit: Seite mit ?zeit=2026-12-03T10:15 aufrufen.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;

  /* ---------- Öffnungszeiten ---------- */

  var DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

  function t(h, m) { return h * 60 + (m || 0); }

  var VORMITTAG = [t(8), t(12)];
  var LOCATIONS = {
    tabor: {
      name: 'Taborstraße 23',
      hours: { 2: [t(9), t(18)], 3: [t(9), t(18)], 4: [t(13), t(18)], 5: [t(9), t(18)], 6: [t(9), t(13)] }
    },
    augarten: { name: 'Haus Augarten', hours: { 2: VORMITTAG, 3: VORMITTAG, 4: VORMITTAG, 5: VORMITTAG } },
    prater: { name: 'Haus Prater', hours: { 2: VORMITTAG, 3: VORMITTAG, 4: VORMITTAG, 5: VORMITTAG } }
  };

  function clock(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return h + ':' + (m < 10 ? '0' : '') + m;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* Aktueller Wochentag und Minute in Wiener Zeit */
  function viennaNow() {
    var test = /[?&]zeit=(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(location.search);
    if (test) {
      var d = new Date(+test[1], +test[2] - 1, +test[3]);
      return { day: d.getDay(), min: t(+test[4], +test[5]) };
    }
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Europe/Vienna', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
      }).formatToParts(new Date());
      var p = {};
      parts.forEach(function (x) { p[x.type] = x.value; });
      var idx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
      if (idx > -1) return { day: idx, min: t(+p.hour % 24, +p.minute) };
    } catch (e) { /* ältere Browser: lokale Zeit */ }
    var n = new Date();
    return { day: n.getDay(), min: t(n.getHours(), n.getMinutes()) };
  }

  function statusFor(key, now) {
    var loc = LOCATIONS[key];
    if (!loc) return null;
    var today = loc.hours[now.day];
    if (today && now.min >= today[0] && now.min < today[1]) {
      var soon = today[1] - now.min <= 30;
      return {
        open: true,
        html: soon
          ? '<strong>Schließt bald</strong> · um ' + clock(today[1]) + ' Uhr'
          : '<strong>Jetzt geöffnet</strong> bis ' + clock(today[1]) + ' Uhr'
      };
    }
    for (var i = 0; i <= 7; i++) {
      var day = (now.day + i) % 7, h = loc.hours[day];
      if (!h || (i === 0 && now.min >= h[0])) continue;
      var when = i === 0 ? 'heute' : i === 1 ? 'morgen' : 'am ' + DAYS[day];
      return { open: false, html: '<strong>Geschlossen</strong> · öffnet ' + when + ' um ' + clock(h[0]) + ' Uhr' };
    }
    return { open: false, html: '<strong>Geschlossen</strong>' };
  }

  function renderStatus() {
    var now = viennaNow();
    document.querySelectorAll('[data-status]').forEach(function (el) {
      var s = statusFor(el.getAttribute('data-status'), now);
      if (!s) return;
      el.setAttribute('data-open', String(s.open));
      var txt = el.querySelector('.status-text');
      if (txt) txt.innerHTML = s.html;
    });
    document.querySelectorAll('[data-hours] [data-day]').forEach(function (row) {
      row.classList.toggle('is-today', Number(row.getAttribute('data-day')) === now.day);
    });
  }

  renderStatus();
  setInterval(renderStatus, 60 * 1000);

  /* ---------- Header & mobiles Menü ---------- */

  var header = document.querySelector('.site-header');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('mobile-menu');

  function setMenu(open) {
    if (!toggle || !menu) return;
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    menu.hidden = !open;
    root.classList.toggle('menu-open', open);
  }

  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      setMenu(toggle.getAttribute('aria-expanded') !== 'true');
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a[href]')) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); }
    });
    var wide = window.matchMedia('(min-width: 1200px)');
    var onWide = function () { if (wide.matches) setMenu(false); };
    if (wide.addEventListener) wide.addEventListener('change', onWide);
  }

  /* ---------- Einblenden beim Scrollen ---------- */

  var reveals = document.querySelectorAll('.reveal');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('IntersectionObserver' in window) || reduceMotion) {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Jahr im Footer ---------- */

  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- Terminanfrage (öffnet das E-Mail-Programm) ---------- */

  var form = document.getElementById('booking-form');
  if (form) {
    var dateField = form.elements.datum;
    var placeField = form.elements.standort;
    var hint = document.getElementById('booking-hint');
    var done = document.getElementById('booking-done');

    var today = new Date();
    if (dateField) dateField.min = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());

    var selectedDate = function () {
      if (!dateField || !dateField.value) return null;
      var p = dateField.value.split('-');
      return new Date(+p[0], +p[1] - 1, +p[2]);
    };

    var updateHint = function () {
      if (!hint) return;
      var d = selectedDate();
      var loc = LOCATIONS[placeField.value];
      if (!d || !loc) { hint.hidden = true; return; }
      var h = loc.hours[d.getDay()];
      hint.hidden = false;
      if (h) {
        hint.setAttribute('data-tone', 'ok');
        hint.textContent = loc.name + ' hat am ' + DAYS[d.getDay()] + ' von ' + clock(h[0]) + ' bis ' + clock(h[1]) + ' Uhr geöffnet.';
      } else {
        hint.setAttribute('data-tone', 'warn');
        hint.textContent = loc.name + ' hat am ' + DAYS[d.getDay()] + ' geschlossen. Bitte wählen Sie einen anderen Tag.';
      }
    };

    form.addEventListener('change', updateHint);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;
      var get = function (name) {
        var f = form.elements[name];
        return f && f.value ? String(f.value).trim() : '';
      };
      var place = placeField.options[placeField.selectedIndex].text;
      var d = selectedDate();
      var dateText = d ? DAYS[d.getDay()] + ', ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear() : 'flexibel';
      var lines = [
        'Guten Tag,',
        '',
        'ich möchte gerne einen Termin vereinbaren.',
        '',
        'Name: ' + get('name'),
        'Telefon: ' + (get('telefon') || '-'),
        'Standort: ' + place,
        'Leistung: ' + get('leistung'),
        'Wunschtermin: ' + dateText + ', ' + get('zeit')
      ];
      if (get('nachricht')) lines.push('', get('nachricht'));
      lines.push('', 'Vielen Dank und liebe Grüße', get('name'));

      var href = 'mailto:friseur@musek.at'
        + '?subject=' + encodeURIComponent('Terminanfrage: ' + get('leistung') + ' · ' + place)
        + '&body=' + encodeURIComponent(lines.join('\r\n'));

      if (done) done.hidden = false;
      window.location.href = href;
    });

    form.addEventListener('reset', function () {
      if (hint) hint.hidden = true;
      if (done) done.hidden = true;
    });
  }
})();
