/* ==========================================================================
   MUSEK & MUSEK Friseure · Gamezone
   Spiel 1: "Auf der Flucht" (Neuauflage von Escapa, mit Touch-Steuerung)
   Spiel 2: Intelligenztest mit Auswertung
   ========================================================================== */
(function () {
  'use strict';

  /* ======================= Auf der Flucht ======================= */

  var canvas = document.getElementById('escapa');
  if (canvas && canvas.getContext) {
    var ctx = canvas.getContext('2d');
    var stage = canvas.parentElement;
    var timeEl = document.getElementById('escapa-time');
    var bestEl = document.getElementById('escapa-best');
    var overlay = document.getElementById('escapa-overlay');
    var titleEl = document.getElementById('escapa-title');
    var msgEl = document.getElementById('escapa-msg');
    var resetBtn = document.getElementById('escapa-reset');

    var SIZE = 450;   // internes Koordinatensystem
    var EDGE = 36;    // Randzone, die nicht berührt werden darf
    var BOX = 40;     // Größe des roten Quadrats
    var COLORS = { band: '#e7dccd', hatch: 'rgba(29,26,23,.10)', field: '#fffdf9', block: '#1d1a17', box: '#7b2d26' };

    var scale = 1, ratio = 1, state = 'idle', player, blocks, elapsed = 0, last = 0, drag = null, keys = {}, overAt = 0;
    var best = 0;
    try { best = parseFloat(localStorage.getItem('musek-escapa-best')) || 0; } catch (e) { best = 0; }

    var fmtTime = function (s) { return s.toFixed(2).replace('.', ',') + ' s'; };

    var showOverlay = function (title, msg) {
      titleEl.textContent = title;
      msgEl.textContent = msg;
      overlay.hidden = false;
    };

    var roundRect = function (x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fill();
    };

    var draw = function () {
      ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0);
      ctx.fillStyle = COLORS.band;
      ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.strokeStyle = COLORS.hatch;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var k = -SIZE; k < SIZE; k += 14) { ctx.moveTo(k, 0); ctx.lineTo(k + SIZE, SIZE); }
      ctx.stroke();
      ctx.fillStyle = COLORS.field;
      ctx.fillRect(EDGE, EDGE, SIZE - 2 * EDGE, SIZE - 2 * EDGE);
      ctx.fillStyle = COLORS.block;
      for (var i = 0; i < blocks.length; i++) roundRect(blocks[i].x, blocks[i].y, blocks[i].w, blocks[i].h, 4);
      ctx.fillStyle = COLORS.box;
      roundRect(player.x, player.y, player.w, player.h, 6);
    };

    var reset = function () {
      player = { x: (SIZE - BOX) / 2, y: (SIZE - BOX) / 2, w: BOX, h: BOX };
      // Startrichtungen zeigen vom Quadrat weg: erster möglicher Treffer frühestens nach ca. 2,5 s
      blocks = [
        { x: 270, y: 60, w: 60, h: 50, vx: 120, vy: -160 },
        { x: 300, y: 330, w: 100, h: 20, vx: 180, vy: 120 },
        { x: 70, y: 320, w: 30, h: 60, vx: -140, vy: 180 },
        { x: 70, y: 70, w: 60, h: 60, vx: -120, vy: -180 }
      ];
      elapsed = 0;
      drag = null;
      keys = {};
      state = 'idle';
      timeEl.textContent = fmtTime(0);
      showOverlay('Bereit?', 'Aufs Spielfeld tippen und ziehen, schon geht es los.');
      draw();
    };

    var resize = function () {
      var w = stage.clientWidth || SIZE;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      scale = w / SIZE;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(w * ratio);
      draw();
    };

    var collides = function () {
      var p = player;
      if (p.x < EDGE || p.y < EDGE || p.x + p.w > SIZE - EDGE || p.y + p.h > SIZE - EDGE) return true;
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (p.x < b.x + b.w && p.x + p.w > b.x && p.y < b.y + b.h && p.y + p.h > b.y) return true;
      }
      return false;
    };

    var gameOver = function () {
      state = 'over';
      overAt = performance.now();
      drag = null;
      var record = elapsed > best;
      if (record) {
        best = elapsed;
        bestEl.textContent = fmtTime(best);
        try { localStorage.setItem('musek-escapa-best', String(best)); } catch (e) { /* ohne Speicher */ }
      }
      var phenomenal = elapsed >= 18;
      showOverlay(
        phenomenal ? 'Phänomenal!' : 'Erwischt!',
        fmtTime(elapsed) + ' durchgehalten. '
          + (phenomenal ? 'Sie sind ein echtes Phänomen.' : 'Ab 18 Sekunden sind Sie ein Phänomen.')
          + (record ? ' Neue Bestzeit!' : '') + ' Zum Neustart antippen.'
      );
      draw();
    };

    var loop = function (now) {
      if (state !== 'running') return;
      if (last === null) last = now;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      elapsed += dt;
      var speed = Math.min(2.6, 1 + elapsed * 0.055);

      var kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
      var ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
      if (kx || ky) { player.x += kx * 240 * dt; player.y += ky * 240 * dt; }

      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        b.x += b.vx * speed * dt;
        b.y += b.vy * speed * dt;
        if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
        if (b.x + b.w > SIZE) { b.x = SIZE - b.w; b.vx = -Math.abs(b.vx); }
        if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
        if (b.y + b.h > SIZE) { b.y = SIZE - b.h; b.vy = -Math.abs(b.vy); }
      }

      timeEl.textContent = fmtTime(elapsed);
      draw();
      if (collides()) { gameOver(); return; }
      requestAnimationFrame(loop);
    };

    var start = function () {
      state = 'running';
      overlay.hidden = true;
      last = null; // Zeitbasis kommt ausschließlich aus requestAnimationFrame
      requestAnimationFrame(loop);
    };

    var readyForRestart = function () {
      if (state !== 'over') return true;
      if (performance.now() - overAt < 700) return false;
      reset();
      return true;
    };

    canvas.addEventListener('pointerdown', function (e) {
      if (!readyForRestart()) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ältere Browser */ }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (canvas.focus) canvas.focus({ preventScroll: true });
      if (state === 'idle') start();
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id || state !== 'running') return;
      player.x += (e.clientX - drag.x) / scale;
      player.y += (e.clientY - drag.y) / scale;
      drag.x = e.clientX;
      drag.y = e.clientY;
    });

    var release = function (e) { if (drag && e.pointerId === drag.id) drag = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    canvas.addEventListener('keydown', function (e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) === -1) return;
      e.preventDefault();
      if (!readyForRestart()) return;
      keys[e.key] = true;
      if (state === 'idle') start();
    });
    canvas.addEventListener('keyup', function (e) { keys[e.key] = false; });
    canvas.addEventListener('blur', function () { keys = {}; });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && state === 'running') gameOver();
    });

    resetBtn.addEventListener('click', reset);
    window.addEventListener('resize', resize);

    if (best) bestEl.textContent = fmtTime(best);
    reset();
    resize();
  }

  /* ======================= Intelligenztest ======================= */

  var quiz = document.getElementById('quiz');
  if (quiz) {
    var result = document.getElementById('quiz-result');

    var VERDICTS = [
      [11, 'Volle Punktzahl! Du hast den Gottmodus erreicht. Bitte begib dich zum nächsten Spiegel und bewundere dein Superhirn.'],
      [9, 'Respekt! Dich legt so schnell niemand herein.'],
      [7, 'Stark! Ein, zwei Fallen haben dich erwischt, aber dein Kopf ist hellwach.'],
      [5, 'Solide! Ein paar Fangfragen waren gemeiner, als sie aussahen.'],
      [3, 'Die Fragen haben dich ganz schön an der Nase herumgeführt. Lies die Auflösung und versuch es gleich noch einmal.'],
      [0, 'Keine Sorge, diese Fragen sind wirklich gemein. Beim zweiten Versuch klappt es bestimmt besser!']
    ];

    var COOKIES = [
      'Heute ist ein perfekter Tag für einen neuen Look.',
      'Ein guter Haarschnitt beginnt mit einem guten Gespräch.',
      'Glanz kommt von innen. Und ein kleines bisschen vom Laser.',
      'Wer lacht, hat mehr vom Tag.',
      'Laub fällt. Kirschen fallen. Vorsicht, Baum fällt!',
      'Sport ist die Wonne der körperlichen Betätigung.',
      'Schlaf lieber eine Runde länger, als eine Runde im Stau zu stehen.',
      'Unangekündigter Besuch kündigt sich an.'
    ];

    quiz.addEventListener('submit', function (e) {
      e.preventDefault();
      var questions = quiz.querySelectorAll('.q');
      var score = 0;
      questions.forEach(function (q) {
        var checked = q.querySelector('input:checked');
        var ok = !!checked && checked.value === q.getAttribute('data-answer');
        if (ok) score++;
        q.classList.toggle('is-correct', ok);
        q.classList.toggle('is-wrong', !ok);
        var ex = q.querySelector('.q__explain');
        if (ex) ex.hidden = false;
      });
      var verdict = VERDICTS.filter(function (v) { return score >= v[0]; })[0][1];
      var cookie = COOKIES[Math.floor(Math.random() * COOKIES.length)];
      result.innerHTML =
        '<p class="quiz-result__score">' + score + ' <em>von ' + questions.length + ' Punkten</em></p>' +
        '<p class="quiz-result__verdict">' + verdict + '</p>' +
        '<p class="quiz-result__cookie"><strong>Dein Keksspruch für heute:</strong> ' + cookie + '</p>';
      result.hidden = false;
      if (result.focus) result.focus({ preventScroll: true });
      result.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    quiz.addEventListener('reset', function () {
      quiz.querySelectorAll('.q').forEach(function (q) {
        q.classList.remove('is-correct', 'is-wrong');
        var ex = q.querySelector('.q__explain');
        if (ex) ex.hidden = true;
      });
      result.hidden = true;
    });
  }
})();
