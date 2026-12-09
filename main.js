(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* ---------- theme ---------- */
  try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch (e) {}
  document.getElementById('theme').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
  });

  /* ---------- nav shadow ---------- */
  const nav = document.querySelector('.nav');
  const hero = document.getElementById('hero');
  new IntersectionObserver(([e]) => nav.classList.toggle('solid', !e.isIntersecting), { rootMargin: '-80px 0px 0px 0px' }).observe(hero);

  /* ---------- hero marker wipe ---------- */
  requestAnimationFrame(() => document.querySelectorAll('.mk').forEach(el => el.classList.add('in')));

  /* ---------- reveal ---------- */
  const io = new IntersectionObserver((es) => {
    es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
  document.querySelectorAll('.rv').forEach(el => io.observe(el));

  /* ---------- count up ---------- */
  const fmt = (n, ko) => ko ? n.toLocaleString('ko-KR') : String(n);
  const cio = new IntersectionObserver((es) => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      const el = e.target, target = +el.dataset.count, ko = el.dataset.fmt === 'ko' || target >= 1000;
      if (reduce) { el.textContent = fmt(target, ko); return; }
      const t0 = performance.now(), dur = 1300;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur), k = 1 - Math.pow(1 - p, 4);
        el.textContent = fmt(Math.round(target * k), ko);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('[data-count]').forEach(el => cio.observe(el));

  /* ---------- case studies: sticky stack on wide screens, swipe carousel on phones ---------- */
  const stack = document.querySelector('.stack');
  const wraps = [...stack.querySelectorAll('.case-wrap')];
  const cards = wraps.map(w => w.querySelector('.case'));
  const BAR = 122, TAB = 36, GAP = 16;               // must match .fold-bar padding + .fold-title / .fold-tab heights
  const isPhone = () => innerWidth <= 640;
  const barBottom = n => BAR + n * TAB;              // bottom of the pinned bar while n cards are folded
  let tops = [];

  // pinned bar: section title, then one grey tab per folded card
  const bar = document.createElement('div');
  bar.className = 'fold-bar';
  bar.innerHTML = '<div class="fold-in"><div class="fold-title"></div></div>';
  bar.querySelector('.fold-title').textContent = document.querySelector('#work .sec-head h2').textContent;
  const tabs = wraps.slice(0, -1).map((w, i) => {
    const t = document.createElement('button');
    t.className = 'fold-tab';
    t.textContent = w.querySelector('h3').textContent;
    t.addEventListener('click', () => {
      w.style.position = 'static';                    // where the card sits in the page flow
      const y = w.getBoundingClientRect().top + scrollY;
      w.style.position = '';
      scrollTo({ top: y - barBottom(i), behavior: reduce ? 'auto' : 'smooth' });
    });
    bar.firstChild.appendChild(t);
    return t;
  });
  document.body.appendChild(bar);

  const guard = () => {
    cards.forEach(c => c.style.minHeight = '');
    wraps.forEach(w => w.style.top = '');
    if (isPhone()) { bar.classList.remove('on'); wraps.forEach(w => w.classList.remove('gone', 'landed')); return; }
    // a card lands just under the bar; one taller than the space left sticks only once its bottom is in view
    tops = wraps.map((w, i) => Math.min(barBottom(i), innerHeight - cards[i].offsetHeight - GAP));
    wraps.forEach((w, i) => {
      w.style.top = tops[i] + 'px';
      w.style.setProperty('--cl', cards[i].offsetLeft + 'px');   // lets the corner fill line up with the card's own borders
      w.style.setProperty('--cw', cards[i].offsetWidth + 'px');
    });
    fold();
  };

  // card i is folded once card i+1 has slid up to where it lands; its title then shows as a grey tab
  const fold = () => {
    if (isPhone()) return;
    const r = wraps.map(w => w.getBoundingClientRect());
    let n = 0;
    tabs.forEach((t, i) => {
      const on = r[i + 1].top <= barBottom(i + 1) + 1;
      t.classList.toggle('on', on);
      wraps[i].classList.toggle('gone', on);          // the tab stands in for it, so nothing peeks out under a shorter card
      if (on) n = i + 1;
    });
    // the card sitting right under the last tab shows that tab's white behind its rounded corners
    wraps.forEach((w, i) => w.classList.toggle('landed', i > 0 && i === n));
    // once the last card is let go at the end of the stack, the bar rides up with it as one screen
    const shift = Math.min(0, r[r.length - 1].top - tops[tops.length - 1]);
    bar.style.transform = shift ? `translateY(${shift}px)` : '';
    bar.classList.toggle('on', r[0].top <= tops[0] + 1 && barBottom(n) + shift > 0);
  };
  let foldRaf = 0;
  addEventListener('scroll', () => { if (!foldRaf) foldRaf = requestAnimationFrame(() => { foldRaf = 0; fold(); }); }, { passive: true });

  // phone carousel: one card per swipe, however hard the flick
  const cardLeft = i => wraps[i].offsetLeft - (stack.clientWidth - wraps[i].offsetWidth) / 2;   // .stack is the offsetParent
  const nearest = () => wraps.reduce((b, w, i) => Math.abs(cardLeft(i) - stack.scrollLeft) < Math.abs(cardLeft(b) - stack.scrollLeft) ? i : b, 0);
  let snapTimer = 0;
  const goCard = i => {
    i = Math.max(0, Math.min(wraps.length - 1, i));
    stack.style.scrollSnapType = 'none';             // let the smooth scroll land where we say, then snap again
    stack.scrollTo({ left: cardLeft(i), behavior: reduce ? 'auto' : 'smooth' });
    clearTimeout(snapTimer); snapTimer = setTimeout(() => stack.style.scrollSnapType = '', 450);
  };
  let sx = 0, sy = 0, sl = 0, from = 0, dx = 0, mode = '';
  stack.addEventListener('touchstart', e => {
    if (!isPhone()) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; sl = stack.scrollLeft; from = nearest(); dx = 0; mode = '';
  }, { passive: true });
  stack.addEventListener('touchmove', e => {
    if (!isPhone() || mode === 'y') return;
    dx = e.touches[0].clientX - sx;
    const dy = e.touches[0].clientY - sy;
    if (!mode) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { mode = 'x'; stack.style.scrollSnapType = 'none'; } else if (Math.abs(dy) > 8) { mode = 'y'; return; } else return; }
    stack.scrollLeft = sl - dx;                      // the card follows the finger
  }, { passive: true });
  stack.addEventListener('touchend', () => {
    if (mode !== 'x') return;
    mode = '';
    goCard(from + (dx < -40 ? 1 : dx > 40 ? -1 : 0));
  });

  // phone carousel dots
  const caseDots = document.createElement('div');
  caseDots.className = 'dots case-dots';
  wraps.forEach((w, i) => {
    const d = document.createElement('i');
    if (i === 0) d.classList.add('on');
    d.addEventListener('click', () => goCard(i));
    caseDots.appendChild(d);
  });
  stack.after(caseDots);
  const caseDotEls = [...caseDots.children];
  const caseIO = new IntersectionObserver(es => {
    es.forEach(e => { if (e.isIntersecting && e.intersectionRatio > 0.6) { const k = wraps.indexOf(e.target); caseDotEls.forEach((d, i) => d.classList.toggle('on', i === k)); } });
  }, { root: stack, threshold: [0.6] });
  wraps.forEach(w => caseIO.observe(w));

  guard(); addEventListener('resize', guard, { passive: true }); addEventListener('load', guard);

  /* ---------- team carousel ---------- */
  const rail = document.getElementById('rail');
  const slides = [...rail.querySelectorAll('.slide')];
  const dots = document.getElementById('dots');
  slides.forEach((s, i) => { const d = document.createElement('i'); if (i === 0) d.classList.add('on'); d.addEventListener('click', () => go(i)); dots.appendChild(d); });
  const dotEls = [...dots.children];
  let idx = 0;
  const go = (i) => {
    idx = Math.max(0, Math.min(slides.length - 1, i));
    if (rail.classList.contains('open')) { slides[idx].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); return; }
    rail.scrollTo({ left: slides[idx].offsetLeft - rail.offsetLeft, behavior: reduce ? 'auto' : 'smooth' });
  };
  document.getElementById('prev').addEventListener('click', () => go(idx - 1));
  document.getElementById('next').addEventListener('click', () => go(idx + 1));
  const sio = new IntersectionObserver((es) => {
    es.forEach(e => { if (e.isIntersecting && e.intersectionRatio > 0.55) { idx = slides.indexOf(e.target); dotEls.forEach((d, i) => d.classList.toggle('on', i === idx)); } });
  }, { root: rail, threshold: [0.55] });
  slides.forEach(s => sio.observe(s));
  const expand = document.getElementById('expand');
  expand.addEventListener('click', () => {
    const open = rail.classList.toggle('open');
    expand.textContent = open ? '넘겨보기' : '펼쳐보기';
    document.getElementById('prev').style.visibility = open ? 'hidden' : '';
    document.getElementById('next').style.visibility = open ? 'hidden' : '';
    dots.style.visibility = open ? 'hidden' : '';
    if (!open) go(idx);
  });
  // deep link to a slide (#adams etc.)
  if (location.hash && slides.some(s => '#' + s.id === location.hash)) {
    const i = slides.findIndex(s => '#' + s.id === location.hash);
    setTimeout(() => { go(i); }, 300);
  }
  // keyboard
  rail.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') go(idx + 1); if (e.key === 'ArrowLeft') go(idx - 1); });
  rail.tabIndex = 0;

  /* ---------- press links: preview the article inside the Stockr frame ---------- */
  document.querySelectorAll('[data-press]').forEach(a => {
    const view = document.getElementById(a.dataset.press);
    const img = view && view.querySelector('img');
    if (!img) return;
    img.loading = 'eager';
    let anim = null;
    const show = () => {
      if (anim) anim.cancel();
      img.style.transform = '';
      view.classList.add('on');
      if (reduce) return;
      const scale = img.offsetHeight / (img.naturalHeight || 1);
      const end = Math.max(0, img.offsetTop + img.offsetHeight - view.clientHeight);
      const mid = Math.min(end, Math.max(0, (+view.dataset.fast || 0) * scale - 18));
      const hold = 1000, fast = mid ? 900 : 0, read = mid ? 2000 : 0, slow = (end - mid) / 115 * 1000;
      const total = hold + fast + read + slow;
      anim = img.animate([
        { transform: 'translateY(0)', offset: 0 },
        { transform: 'translateY(0)', offset: hold / total, easing: 'cubic-bezier(.65,0,.35,1)' },
        { transform: `translateY(${-mid}px)`, offset: (hold + fast) / total },
        { transform: `translateY(${-mid}px)`, offset: (hold + fast + read) / total, easing: 'linear' },
        { transform: `translateY(${-end}px)`, offset: 1 }
      ], { duration: total, fill: 'forwards' });
    };
    const hide = () => {
      view.classList.remove('on');
      if (!anim) return;
      img.style.transform = getComputedStyle(img).transform;
      anim.cancel(); anim = null;
    };
    a.addEventListener('mouseenter', show); a.addEventListener('focus', show);
    a.addEventListener('mouseleave', hide); a.addEventListener('blur', hide);
  });

  /* ---------- copy email ---------- */
  const copy = document.getElementById('copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.v); copy.textContent = '복사됨'; copy.classList.add('done'); }
    catch (e) { copy.textContent = copy.dataset.v; }
    setTimeout(() => { copy.textContent = '이메일 복사'; copy.classList.remove('done'); }, 1600);
  });
})();
