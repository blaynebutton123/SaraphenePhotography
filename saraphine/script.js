/* Saraphine Photography — site behavior
   No dependencies. Every feature is guarded so a missing element
   can never throw or break the rest of the page. */
(function () {
  'use strict';

  // Flag that JS is available (enables scroll-reveal styles).
  document.documentElement.classList.add('js');

  var prefersReducedMotion = false;
  try {
    prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) { /* matchMedia unavailable — assume motion is fine */ }

  /* Frame-throttled scheduler with a timeout backstop: if the browser
     ever drops a requestAnimationFrame (throttled/background tab), the update
     still runs and the throttle flag can never wedge shut. */
  function makeScheduler(update) {
    var pending = false;
    function run() {
      if (!pending) return;
      pending = false;
      update();
    }
    return function schedule() {
      if (pending) return;
      pending = true;
      if (window.requestAnimationFrame) window.requestAnimationFrame(run);
      setTimeout(run, 90);
    };
  }

  /* ------------------------------------------------------------------
     Header: elevation on scroll, hide on scroll down / show on scroll
     up, and the back-to-top button. One rAF-throttled scroll handler.
  ------------------------------------------------------------------ */
  (function initHeader() {
    var header = document.querySelector('.site-header');
    var toTop = document.getElementById('back-to-top');
    if (!header && !toTop) return;

    var lastY = window.pageYOffset || 0;
    var HIDE_AFTER = 420;   // don't hide until the page is well past the hero
    var DELTA = 6;          // ignore micro scroll jitter

    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;

      if (header) {
        header.classList.toggle('is-scrolled', y > 24);

        var menuOpen = document.documentElement.classList.contains('menu-open');
        if (menuOpen || prefersReducedMotion) {
          header.classList.remove('is-hidden');
        } else if (y > HIDE_AFTER && y > lastY + DELTA) {
          header.classList.add('is-hidden');
        } else if (y < lastY - DELTA || y <= HIDE_AFTER) {
          header.classList.remove('is-hidden');
        }
      }

      if (toTop) toTop.classList.toggle('is-visible', y > 700);

      lastY = y;
    }

    window.addEventListener('scroll', makeScheduler(update), { passive: true });

    if (toTop) {
      toTop.addEventListener('click', function () {
        try {
          window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        } catch (e) {
          window.scrollTo(0, 0); // older engines: options object unsupported
        }
      });
    }

    update();
  })();

  /* ------------------------------------------------------------------
     Mobile navigation (full-screen overlay)
  ------------------------------------------------------------------ */
  (function initNav() {
    var toggle = document.getElementById('nav-toggle');
    var nav = document.getElementById('main-nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      document.documentElement.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      // Header must stay visible while the overlay is up.
      var header = document.querySelector('.site-header');
      if (header && open) header.classList.remove('is-hidden');
    }

    toggle.addEventListener('click', function () {
      setOpen(!nav.classList.contains('is-open'));
    });

    // Close the menu after tapping any link.
    nav.addEventListener('click', function (e) {
      if (e.target && e.target.closest('a')) setOpen(false);
    });

    // Close on Escape.
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') setOpen(false);
    });

    // Reset state if the viewport grows past the mobile breakpoint.
    window.addEventListener('resize', function () {
      if (window.innerWidth > 860) setOpen(false);
    });
  })();

  /* ------------------------------------------------------------------
     Scroll spy — highlight the section currently in view in the nav
  ------------------------------------------------------------------ */
  (function initScrollSpy() {
    if (typeof IntersectionObserver === 'undefined') return;

    var links = document.querySelectorAll('.main-nav a[href^="#"]');
    if (!links.length) return;

    var map = {};
    var sections = [];
    for (var i = 0; i < links.length; i++) {
      var id = links[i].getAttribute('href').slice(1);
      var sec = id && document.getElementById(id);
      if (sec) {
        map[id] = links[i];
        sections.push(sec);
      }
    }
    if (!sections.length) return;

    function clear() {
      for (var k in map) {
        if (Object.prototype.hasOwnProperty.call(map, k)) {
          map[k].classList.remove('is-active');
        }
      }
    }

    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting && map[entry.target.id]) {
          clear();
          map[entry.target.id].classList.add('is-active');
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px', threshold: 0 });

    sections.forEach(function (sec) { spy.observe(sec); });
  })();

  /* ------------------------------------------------------------------
     Hero carousel
  ------------------------------------------------------------------ */
  (function initCarousel() {
    var hero = document.getElementById('hero');
    if (!hero) return;

    var slides = hero.querySelectorAll('.slide');
    if (slides.length < 2) return; // one slide (or none): nothing to rotate

    var prevBtn = document.getElementById('car-prev');
    var nextBtn = document.getElementById('car-next');
    var dotsWrap = document.getElementById('car-dots');

    var current = 0;
    var timer = null;
    var INTERVAL = 6500;
    var dots = [];

    // Build one dot per slide.
    if (dotsWrap) {
      for (var i = 0; i < slides.length; i++) {
        (function (idx) {
          var dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'car-dot';
          dot.setAttribute('aria-label', 'Go to slide ' + (idx + 1));
          dot.addEventListener('click', function () {
            goTo(idx);
            restart();
          });
          dotsWrap.appendChild(dot);
          dots.push(dot);
        })(i);
      }
    }

    function goTo(index) {
      // Normalize any index (including negatives) into range.
      index = ((index % slides.length) + slides.length) % slides.length;
      slides[current].classList.remove('is-active');
      if (dots[current]) dots[current].classList.remove('is-active');
      current = index;
      slides[current].classList.add('is-active');
      if (dots[current]) dots[current].classList.add('is-active');
    }

    function next() { goTo(current + 1); }
    function prev() { goTo(current - 1); }

    function stop() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    function start() {
      stop();
      if (prefersReducedMotion) return; // respect reduced-motion: no auto-play
      timer = setInterval(next, INTERVAL);
    }

    function restart() { start(); }

    if (prevBtn) prevBtn.addEventListener('click', function () { prev(); restart(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { next(); restart(); });

    // Pause while hovering or while the page is hidden (battery + sanity).
    hero.addEventListener('mouseenter', stop);
    hero.addEventListener('mouseleave', start);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stop(); } else { start(); }
    });

    // Touch swipe.
    var touchX = null;
    hero.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) touchX = e.touches[0].clientX;
    }, { passive: true });
    hero.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var endX = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0].clientX : touchX;
      var dx = endX - touchX;
      touchX = null;
      if (Math.abs(dx) < 40) return; // ignore taps / tiny drags
      if (dx < 0) { next(); } else { prev(); }
      restart();
    }, { passive: true });

    // Keyboard arrows when focus is within the hero.
    hero.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { prev(); restart(); }
      if (e.key === 'ArrowRight') { next(); restart(); }
    });

    goTo(0);
    start();
  })();

  /* ------------------------------------------------------------------
     Gentle parallax: hero content drifts up + fades as you scroll away;
     the big quote word slides slowly against the scroll.
     Driven by CSS custom properties, rAF-throttled, passive.
  ------------------------------------------------------------------ */
  (function initParallax() {
    if (prefersReducedMotion) return;

    var hero = document.getElementById('hero');
    var quote = document.querySelector('.quote-section');
    var quoteWord = document.querySelector('.quote-word');
    if (!hero && !quoteWord) return;

    function update() {
      var y = window.pageYOffset || 0;

      if (hero) {
        var heroH = hero.offsetHeight || 1;
        if (y <= heroH) {
          var drift = Math.round(y * 0.22);
          var fade = Math.max(0, 1 - (y / heroH) * 1.15);
          hero.style.setProperty('--hero-drift', String(drift));
          hero.style.setProperty('--hero-fade', fade.toFixed(3));
        }
      }

      if (quote && quoteWord) {
        var rect = quote.getBoundingClientRect();
        var vh = window.innerHeight || 1;
        if (rect.top < vh && rect.bottom > 0) {
          // -1 (section entering) .. 1 (section leaving)
          var progress = 1 - (2 * (rect.top + rect.height / 2)) / (vh + rect.height);
          quote.style.setProperty('--quote-drift', String(Math.round(progress * 36)));
        }
      }
    }

    var schedule = makeScheduler(update);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    update();
  })();

  /* ------------------------------------------------------------------
     Scroll reveal (sections + staggered groups)
  ------------------------------------------------------------------ */
  (function initReveal() {
    var items = document.querySelectorAll('.reveal, .reveal-group');
    if (!items.length) return;

    // No observer support or reduced motion: show everything immediately.
    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      for (var i = 0; i < items.length; i++) items[i].classList.add('is-visible');
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    for (var j = 0; j < items.length; j++) observer.observe(items[j]);

    // Safety net: if anything is still hidden after 4s (observer edge
    // cases, zoom quirks), reveal it rather than leave blank space.
    setTimeout(function () {
      for (var k = 0; k < items.length; k++) items[k].classList.add('is-visible');
    }, 4000);
  })();

})();
