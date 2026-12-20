/* Bamali ateliê: movimento, rolagem suave e galeria.
   Tudo em JavaScript puro, sem bibliotecas. Respeita prefers-reduced-motion. */
(function () {
  'use strict';
  window.__bamali = true;

  var doc = document;
  var root = doc.documentElement;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function reduced() { return reduceQuery.matches; }
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function once(fn) { var done = false; return function () { if (!done) { done = true; fn(); } }; }
  function frame(fn) {
    var queued = false;
    return function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; fn(); });
    };
  }

  /* ---------- revelar ao rolar ---------- */
  function initReveal() {
    var items = $$('[data-reveal]');
    $$('[data-stagger]').forEach(function (group) {
      $$('[data-reveal]', group).forEach(function (el, i) {
        el.style.setProperty('--d', (i * 90) + 'ms');
      });
    });
    if (!('IntersectionObserver' in window) || reduced()) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- menu no celular ---------- */
  var menuBtn = $('.menu-btn');
  var nav = $('#menu');
  function setMenu(open) {
    if (!menuBtn || !nav) return;
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  }
  function initMenu() {
    if (!menuBtn || !nav) return;
    menuBtn.addEventListener('click', function () {
      setMenu(!nav.classList.contains('is-open'));
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setMenu(false);
    });
    doc.addEventListener('click', function (e) {
      if (nav.classList.contains('is-open') && !e.target.closest('.top')) setMenu(false);
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 900) setMenu(false);
    });
  }

  /* ---------- rolagem suave para âncoras ---------- */
  var scrollJob = 0;
  function maxScroll() { return Math.max(0, root.scrollHeight - window.innerHeight); }
  function smoothTo(targetY) {
    var startY = window.pageYOffset;
    targetY = Math.max(0, Math.min(maxScroll(), targetY));
    var dist = targetY - startY;
    if (reduced() || Math.abs(dist) < 2) { window.scrollTo(0, targetY); return; }
    var duration = Math.min(1200, Math.max(520, Math.abs(dist) * 0.55));
    var job = ++scrollJob;
    var t0 = null;
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
    function step(ts) {
      if (job !== scrollJob) return;
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / duration);
      window.scrollTo(0, startY + dist * ease(p));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function initAnchors() {
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
      window.addEventListener(ev, function () { scrollJob++; }, { passive: true });
    });
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute('href').slice(1);
      if (!id) return;
      var y = 0;
      if (id !== 'inicio') {
        var target = doc.getElementById(id);
        if (!target) return;
        y = target.getBoundingClientRect().top + window.pageYOffset;
      }
      e.preventDefault();
      setMenu(false);
      smoothTo(y);
      try { history.replaceState(null, '', '#' + id); } catch (err) { /* sem histórico */ }
    });
  }

  /* ---------- seção ativa no menu ---------- */
  function initScrollSpy() {
    if (!('IntersectionObserver' in window)) return;
    var links = $$('.nav a[href^="#"]');
    var map = {};
    links.forEach(function (l) { map[l.getAttribute('href').slice(1)] = l; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (l) { l.removeAttribute('aria-current'); });
        var link = map[en.target.id];
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    Object.keys(map).forEach(function (id) {
      var sec = doc.getElementById(id);
      if (sec) io.observe(sec);
    });
  }

  /* ---------- ondas que respondem à rolagem ---------- */
  var waves = [];
  function drawWave(w, y) {
    var W = w.svg.getBoundingClientRect().width;
    if (!W) return;
    var H = 56;
    var phase = w.phase + (reduced() ? 0 : y * 0.004);
    var step = Math.max(6, Math.round(W / 160));
    var pts = [];
    for (var x = 0; x <= W + step; x += step) {
      var u = x / W;
      var yy = H / 2 + 13 * Math.sin(u * Math.PI * 2 * 1.4 + phase) + 6 * Math.sin(u * Math.PI * 2 * 3.2 + phase * 1.6 + 1.2);
      pts.push((x === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + yy.toFixed(1));
    }
    w.svg.setAttribute('viewBox', '0 0 ' + W.toFixed(1) + ' ' + H);
    w.path.setAttribute('d', pts.join(' '));
    w.svg.classList.add('is-live');
  }
  function drawIn(w) {
    if (reduced() || !w.path.getTotalLength) return;
    var len = w.path.getTotalLength();
    w.path.style.strokeDasharray = len;
    w.path.style.strokeDashoffset = len;
    w.path.getBoundingClientRect();
    w.path.style.transition = 'stroke-dashoffset 1.8s cubic-bezier(.2,.7,.2,1)';
    w.path.style.strokeDashoffset = 0;
    setTimeout(function () {
      w.path.style.strokeDasharray = '';
      w.path.style.strokeDashoffset = '';
      w.path.style.transition = '';
    }, 1900);
  }
  function initWaves() {
    waves = $$('.wave').map(function (svg) {
      return { svg: svg, path: $('path', svg), phase: parseFloat(svg.getAttribute('data-phase')) || 0, visible: false, drawn: false };
    });
    var y = window.pageYOffset;
    waves.forEach(function (w) { drawWave(w, y); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var w = waves.filter(function (x) { return x.svg === en.target; })[0];
          if (!w) return;
          w.visible = en.isIntersecting;
          if (w.visible && !w.drawn) { w.drawn = true; drawIn(w); }
        });
      }, { rootMargin: '80px 0px' });
      waves.forEach(function (w) { io.observe(w.svg); });
    } else {
      waves.forEach(function (w) { w.visible = true; });
    }
    window.addEventListener('resize', frame(function () {
      var yy = window.pageYOffset;
      waves.forEach(function (w) { drawWave(w, yy); });
    }));
  }
  function updateWaves(y) {
    if (reduced()) return;
    waves.forEach(function (w) { if (w.visible) drawWave(w, y); });
  }

  /* ---------- parallax ---------- */
  var layers = [];
  function initParallax() {
    layers = $$('[data-parallax]').map(function (el) {
      return { el: el, speed: parseFloat(el.getAttribute('data-parallax')) || 0, box: el.parentNode };
    });
  }
  function updateParallax() {
    if (reduced()) return;
    var vh = window.innerHeight;
    layers.forEach(function (l) {
      var r = l.box.getBoundingClientRect();
      if (r.bottom < -120 || r.top > vh + 120) return;
      var offset = (r.top + r.height / 2) - vh / 2;
      l.el.style.transform = 'translate3d(0,' + (offset * l.speed).toFixed(1) + 'px,0)';
    });
  }

  /* ---------- cabeçalho, progresso e rolagem ---------- */
  var header = $('.top');
  var progress = $('.progress');
  var lastY = window.pageYOffset;
  var onScroll = frame(function () {
    var y = window.pageYOffset;
    var max = maxScroll();
    if (progress) progress.style.setProperty('--p', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
    if (header) {
      var dy = y - lastY;
      var menuOpen = nav && nav.classList.contains('is-open');
      header.classList.toggle('is-stuck', y > 8);
      if (y < 120 || menuOpen || dy < -4) header.classList.remove('is-hidden');
      else if (dy > 6 && y > 240) header.classList.add('is-hidden');
    }
    if (y < 300) {
      $$('.nav a[aria-current]').forEach(function (l) { l.removeAttribute('aria-current'); });
    }
    lastY = y;
    updateParallax();
    updateWaves(y);
  });

  /* ---------- carrosséis de fotos ---------- */
  var lightbox = {
    el: null, img: null, cap: null, list: [], index: 0, opener: null, startX: null,
    show: function (i) {
      var n = this.list.length;
      this.index = (i + n) % n;
      var im = this.list[this.index];
      this.img.src = im.currentSrc || im.src;
      this.img.alt = im.alt;
      this.cap.textContent = im.alt + ' (' + (this.index + 1) + ' de ' + n + ')';
    },
    open: function (list, i) {
      this.list = list;
      this.opener = doc.activeElement;
      this.show(i);
      this.el.showModal();
    },
    init: function () {
      var self = this;
      this.el = $('#lightbox');
      if (!this.el || typeof this.el.showModal !== 'function') { this.el = null; return; }
      this.img = $('img', this.el);
      this.cap = $('.lb-cap', this.el);
      $('.lb-prev', this.el).addEventListener('click', function () { self.show(self.index - 1); });
      $('.lb-next', this.el).addEventListener('click', function () { self.show(self.index + 1); });
      $('.lb-close', this.el).addEventListener('click', function () { self.el.close(); });
      this.el.addEventListener('click', function (e) { if (e.target === self.el) self.el.close(); });
      this.el.addEventListener('close', function () {
        if (self.opener && self.opener.focus) self.opener.focus();
      });
      this.el.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') self.show(self.index + 1);
        else if (e.key === 'ArrowLeft') self.show(self.index - 1);
      });
      this.el.addEventListener('pointerdown', function (e) {
        self.startX = e.target.closest('button') ? null : e.clientX;
      });
      this.el.addEventListener('pointerup', function (e) {
        if (self.startX === null) return;
        var dx = e.clientX - self.startX;
        self.startX = null;
        if (Math.abs(dx) > 50) self.show(self.index + (dx < 0 ? 1 : -1));
      });
    }
  };

  function initStrips() {
    $$('.coll').forEach(function (coll) {
      var strip = $('.strip', coll);
      if (!strip) return;
      var figs = $$('figure', strip);
      if (!figs.length) return;
      var prev = $('[data-dir="-1"]', coll);
      var next = $('[data-dir="1"]', coll);
      var count = $('.count', coll);

      function base() { return figs[0].offsetLeft; }
      function nearest() {
        var best = 0, bestD = Infinity;
        figs.forEach(function (f, i) {
          var d = Math.abs(f.offsetLeft - base() - strip.scrollLeft);
          if (d < bestD) { bestD = d; best = i; }
        });
        return best;
      }
      var update = frame(function () {
        if (count) count.textContent = (nearest() + 1) + ' / ' + figs.length;
        if (prev) prev.disabled = strip.scrollLeft <= 2;
        if (next) next.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 2;
      });
      function go(dir) {
        var j = Math.max(0, Math.min(figs.length - 1, nearest() + dir));
        strip.scrollTo({ left: figs[j].offsetLeft - base(), behavior: reduced() ? 'auto' : 'smooth' });
      }
      if (prev) prev.addEventListener('click', function () { go(-1); });
      if (next) next.addEventListener('click', function () { go(1); });
      strip.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      strip.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      });

      /* arrastar com o mouse */
      var down = false, moved = false, startX = 0, startLeft = 0;
      strip.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        down = true; moved = false; startX = e.clientX; startLeft = strip.scrollLeft;
      });
      window.addEventListener('pointermove', function (e) {
        if (!down) return;
        var dx = e.clientX - startX;
        if (!moved && Math.abs(dx) > 5) { moved = true; strip.classList.add('is-dragging'); }
        if (moved) strip.scrollLeft = startLeft - dx;
      });
      window.addEventListener('pointerup', function () {
        if (!down) return;
        down = false;
        strip.classList.remove('is-dragging');
        setTimeout(function () { moved = false; }, 0);
      });
      strip.addEventListener('click', function (e) {
        if (moved) { e.preventDefault(); e.stopPropagation(); return; }
        var im = e.target.closest('img');
        if (im && lightbox.el) {
          var list = $$('img', strip);
          lightbox.open(list, list.indexOf(im));
        }
      }, true);

      update();
      window.addEventListener('load', update);
    });
  }

  /* ---------- início ---------- */
  initReveal();
  initMenu();
  initAnchors();
  initScrollSpy();
  initWaves();
  initParallax();
  lightbox.init();
  initStrips();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
})();
