/* ENTRACTE ESTATE · e1: прогресс прокрутки в --p для графики, без библиотек */
(() => {
  const root = document.documentElement;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = document.querySelector('.hero');
  const els = [...document.querySelectorAll('.philo-art,.term,.d2-art,.d3-art,.vars,.why-art,.who-c,.partner-art,.reel,.final')];
  if (rm) return;
  const live = new Set();
  const last = new WeakMap();
  els.forEach(el => { el.setAttribute('data-p', ''); el.style.setProperty('--p', '0'); });
  const io = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? live.add(e.target) : live.delete(e.target));
    tick();
  }, { rootMargin: '10% 0px 10% 0px' });
  els.forEach(el => io.observe(el));
  let raf = 0;
  function tick() { if (!raf) raf = requestAnimationFrame(update); }
  function set(el, k, v) {
    const r = Math.round(v * 1000) / 1000;
    const m = last.get(el) || {};
    if (m[k] !== r) { m[k] = r; last.set(el, m); el.style.setProperty(k, r); }
  }
  function update() {
    raf = 0;
    const vh = innerHeight;
    live.forEach(el => {
      const b = el.getBoundingClientRect();
      const span = el.classList.contains('final') ? vh * .9 : vh * .55 + Math.min(b.height, vh) * .35;
      set(el, '--p', Math.min(1, Math.max(0, (vh - b.top) / span)));
    });
    if (hero) set(hero, '--out', Math.min(1, Math.max(0, scrollY / vh)));
  }
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', tick, { passive: true });
  update();
})();

/* стена медиа: играет выбранный отрезок по кругу, только пока видно (не больше трёх сразу) */
(() => {
  const vs = [...document.querySelectorAll('.m video')];
  if (!vs.length) return;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const on = [];
  const seek = v => { v.currentTime = +v.dataset.s; };
  const stop = v => { v.pause(); const i = on.indexOf(v); if (i > -1) on.splice(i, 1); };
  const tick = () => {
    on.forEach(v => { if (v.currentTime >= +v.dataset.e) seek(v); });
    if (on.length) requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && !rm) {
      if (on.includes(v)) return;
      on.push(v);
      while (on.length > 3) stop(on[0]);
      if (v.readyState < 1) v.addEventListener('loadedmetadata', () => seek(v), { once: true });
      else if (v.currentTime < +v.dataset.s || v.currentTime >= +v.dataset.e) seek(v);
      v.play().catch(() => stop(v));
      if (on.length === 1) requestAnimationFrame(tick);
    } else stop(v);
  }), { threshold: .2 });
  vs.forEach(v => io.observe(v));
})();
