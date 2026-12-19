(function () {
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const still = false; /* animations always play, even if the phone has Reduce Motion on */
  const clamp = v => Math.max(0, Math.min(1, v));

  /* headline words */
  const h1 = $('#h1'); let i = 0;
  h1.setAttribute('aria-label', h1.textContent);
  [...h1.childNodes].forEach(n => {
    const words = n.textContent.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return;
    const f = document.createDocumentFragment();
    words.forEach(t => {
      const w = document.createElement('span'), inner = document.createElement(n.nodeName === 'EM' ? 'em' : 'span');
      w.className = 'w'; w.setAttribute('aria-hidden', 'true'); inner.textContent = t; inner.style.setProperty('--i', i++);
      if (n.nodeName === 'EM') { inner.style.display = 'inline-block'; inner.style.animation = `up 1.1s cubic-bezier(.16,1,.3,1) ${i * 90 + 150}ms both`; }
      w.append(inner); f.append(w, ' ');
    });
    n.replaceWith(f);
  });

  /* map: a live Google Map loads on the real website; inside the Claude preview the drawn map stays */
  (() => {
    if (/claude\.ai$|claudeusercontent\.com$|claude\.site$/i.test(location.hostname)) return; /* preview blocks map frames; any real website loads the live map */
    $$('.map').forEach(m => {
    const f = document.createElement('iframe'); f.title = 'Digencer Consulting office on Google Maps'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.google.com/maps?q=D13+Tagore+Nagar+Near+Pachpedi+Naka+Raipur+Chhattisgarh&output=embed';
    m.prepend(f); m.classList.add('live');
    });
  })();

  /* day / night switch: remembered on this device */
  const root = document.documentElement, themeBtn = $('#theme');
  const setTheme = dark => { root.classList.toggle('dark', dark); themeBtn.setAttribute('aria-pressed', dark); themeBtn.setAttribute('aria-label', dark ? 'Switch to day mode' : 'Switch to night mode'); try { localStorage.setItem('dg-theme', dark ? 'dark' : 'light'); } catch (e) {} if (window.__setSceneDark) window.__setSceneDark(dark); };
  let saved = null; try { saved = localStorage.getItem('dg-theme'); } catch (e) {}
  setTheme(saved === 'dark');
  themeBtn.addEventListener('click', () => setTheme(!root.classList.contains('dark')));

  /* reveal on scroll */
  if ('IntersectionObserver' in window && !still) {
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    $$('.r').forEach(el => io.observe(el));
  }

  /* menu and form */
  const menu = $('#menu'), nav = $('#nav');
  const setMenu = o => { nav.classList.toggle('open', o); menu.setAttribute('aria-expanded', o); };
  menu.onclick = () => setMenu(!nav.classList.contains('open'));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  /* contact form: posts to /api/send (Vercel/Node) or send.php (PHP hosting); both mail info@digencer.com through Brevo */
  const form = $('#form'), status = $('#status'), sendBtn = form.querySelector('button[type=submit]');
  const preview = /claude\.ai$|claudeusercontent\.com$|claude\.site$/i.test(location.hostname) || location.protocol === 'file:';
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (preview) { status.textContent = 'This preview is not connected to an inbox, so your message was not sent. On the live website it goes to info@digencer.com.'; return; }
    const data = Object.fromEntries(new FormData(form));
    sendBtn.disabled = true; const label = sendBtn.textContent; sendBtn.textContent = 'Sending…'; status.textContent = '';
    try {
      const opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
      let r = await fetch('/api/send', opts).catch(() => null);           // Vercel / Node server
      if (!r || r.status === 404 || r.status === 405) r = await fetch('send.php', opts); // PHP server (cPanel, Hostinger, VPS with PHP)
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { form.reset(); status.textContent = 'Thank you! Your message has been sent. Our team will get back to you shortly.'; }
      else { status.textContent = (j.error || 'Sorry, the message could not be sent. Please call +91 72238 28180 or email info@digencer.com.') + (j.detail ? ' [' + j.detail + ']' : ''); if (j.detail) console.warn('Form error:', j.detail); }
    } catch (err) { status.textContent = 'Sorry, the message could not be sent. Please call +91 72238 28180 or email info@digencer.com.'; }
    sendBtn.disabled = false; sendBtn.textContent = label;
  });

  /* pointer: tilt cards, magnetic buttons */
  let mx0 = -1e4, my0 = -1e4;
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { mx0 = e.clientX; my0 = e.clientY; } }, { passive: true });
  document.addEventListener('pointerleave', () => { mx0 = my0 = -1e4; });
  if (!still && matchMedia('(pointer:fine)').matches) {
    $$('.btn').forEach(b => {
      b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px,${(e.clientY - r.top - r.height / 2) * .28}px)`; });
      b.addEventListener('pointerleave', () => b.style.transform = '');
    });
  }


  /* services: hover previews, click keeps it open; arrow keys move between them */
  const tabs = $$('.sl [role=tab]'), panels = $$('.sp'), sl = $('.sl');
  let pinned = 0, shown = 0;
  const showSv = (k, scroll) => {
    if (k === shown) return;
    shown = k;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === k); t.tabIndex = j === k ? 0 : -1; });
    panels.forEach((p, j) => { p.hidden = j !== k; });
    if (scroll && sl.scrollWidth > sl.clientWidth) sl.scrollTo({ left: tabs[k].offsetLeft - (sl.clientWidth - tabs[k].offsetWidth) / 2, behavior: 'smooth' });
  };
  /* phones: one-by-one accordion, each panel opens right under its own button */
  const mqS = matchMedia('(max-width:1000px)'), spsEl = $('.sps'); let openK = 0;
  const applyAcc = () => { tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === openK); t.setAttribute('aria-expanded', j === openK); t.tabIndex = 0; }); panels.forEach((p, j) => { p.hidden = j !== openK; }); };
  const accLayout = () => {
    if (mqS.matches) { tabs.forEach((t, k) => t.after(panels[k])); openK = pinned; applyAcc(); }
    else { panels.forEach(p => spsEl.append(p)); shown = -1; showSv(pinned); }
  };
  tabs.forEach((t, k) => {
    t.addEventListener('click', () => {
      if (mqS.matches) { const was = openK === k; openK = was ? -1 : k; if (!was) pinned = k; applyAcc(); if (!was) setTimeout(() => scrollTo({ top: t.getBoundingClientRect().top + scrollY - $('header').offsetHeight - 12, behavior: 'smooth' }), 60); return; }
      pinned = k; showSv(k, true);
    });
    t.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && matchMedia('(min-width:1001px)').matches) showSv(k); });
    t.addEventListener('keydown', e => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); const n = (k + d + tabs.length) % tabs.length; pinned = n; showSv(n, true); tabs[n].focus(); }
    });
  });
  mqS.addEventListener('change', accLayout); accLayout();
  sl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') showSv(pinned); });
  $$('.cta .btn').forEach(b => b.addEventListener('click', () => {
    const m = $('[name=message]'); if (m && !m.value) m.value = 'I would like to know more about ' + b.dataset.svc + '.';
  }));

  /* why digencer: click a card to open it */
  const wcs = $$('.wc');
  const wg = $('.wg');
  const wStep = d => wg.scrollBy({ left: d * (wcs[0].offsetWidth + 18), behavior: 'smooth' });
  $('#wprev').onclick = () => wStep(-1); $('#wnext').onclick = () => wStep(1);
  wcs.forEach(c => c.addEventListener('click', () => {
    wcs.forEach(o => o.setAttribute('aria-expanded', o === c));
    wg.scrollTo({ left: Math.max(0, c.offsetLeft - wg.clientWidth / 2 + c.offsetWidth / 2), behavior: 'smooth' });
  }));

  /* 3D: one full-screen canvas; the shape travels from one chapter's space to the next */
  const canvas = $('#gl'); let scene = null;
  try { scene = window.Scene(canvas); } catch (err) { console.warn('3D unavailable', err); }
  window.__setSceneDark = d => { if (scene && scene.setDark) scene.setDark(d); };
  window.__setSceneDark(document.documentElement.classList.contains('dark'));
  const chapters = $$('.ch'), anchors = [$('.hero'), ...chapters, $('#contact')];
  let tapped = false, hover = 0, spin = 0;
  addEventListener('click', e => {
    const hit = $$('.slot').some(s => { const r = s.getBoundingClientRect(); return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; });
    tapped = hit && matchMedia('(hover:none)').matches ? !tapped : false;
  });

  const dots = $('#dots'), links = $$('a', dots), story = $('#story'), marquee = $$('[data-speed]'), ring = $('#ring'), pills = $$('span', ring), orbit = $('#orbit'), title = $('h2', orbit);
  const near = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  const lerp = (a, b, m) => a + (b - a) * m;
  let t0 = null;

  function draw3d(t, W, H) {
    const rects = anchors.map(a => a.getBoundingClientRect()), mid = H / 2, centre = r => r.top + r.height / 2;
    let from = 0;
    rects.forEach((r, k) => { if (centre(r) <= mid) from = k; });
    let to = Math.min(from + 1, anchors.length - 1), mix = 0;
    const gap = centre(rects[to]) - centre(rects[from]);
    if (to !== from && gap < H * 1.8) { const p = clamp((mid - centre(rects[from])) / gap * 1.8 - .4); mix = p * p * (3 - 2 * p); }
    else if (rects[from].bottom < 0 && rects[to].top < H) from = to;
    if (mix <= 0) to = from; else if (mix >= 1) { from = to; mix = 0; }
    const a = $('.slot', anchors[from]).getBoundingClientRect(), b = $('.slot', anchors[to]).getBoundingClientRect();
    let cx = lerp(a.left + a.width / 2, b.left + b.width / 2, mix), cy = lerp(a.top + a.height / 2, b.top + b.height / 2, mix);
    let size = lerp(Math.min(a.width, a.height), Math.min(b.width, b.height), mix) * .32;
    /* phones: one column, so on its way to the next chapter the shape swings out to the side and shrinks, then lands above the next words */
    if (W < 560 && mix > 0) { const arc = Math.sin(mix * Math.PI); cx += arc * W * .3 * (from % 2 ? -1 : 1); size *= 1 - arc * .35; }
    const over = Math.hypot(mx0 - cx, my0 - cy) < size * 1.5;
    hover += ((over || tapped ? 1 : 0) - hover) * (still ? 1 : .09);
    spin += still ? 0 : hover * .018;
    const shape = +anchors[from].dataset.shape, next = +anchors[to].dataset.shape;
    const dm = mix < .5 ? shape : next, calm = dm === 1, flat = [1, 2, 4].includes(dm), mouse = mx0 < 0 ? 0 : mx0 / W - .5;
    const ry = still ? (calm ? 0 : -.2) : (calm ? Math.sin(t * .6) * .06 + mouse * .1 : flat ? Math.sin(t * .6) * .2 + mouse * .25 : Math.sin(t * .5) * .35 - .15 + mouse * .5 + spin) + mix * (1 - mix) * 2.4;
    /* fade while passing behind text so the words stay readable */
    canvas.style.opacity = 1 - Math.sin(mix * Math.PI) * .72;
    if (cy + size * 2 < 0 || cy - size * 2 > H) { scene.clear(); return; }
    scene.draw({ from: shape, to: next, mix, time: still ? 0 : t, cx, cy, size, rx: (calm ? .02 : .1) + (still || my0 < 0 ? 0 : (my0 / H - .5) * (calm ? .1 : .3)), ry, hover });
  }

  /* labels travel around the outside of the headline, so they can never cross the words */
  function orbitFrame(t, W) {
    const range = document.createRange(); range.selectNodeContents(title);
    const lines = [...range.getClientRects()], half = Math.max(...lines.map(l => l.right)) - Math.min(...lines.map(l => l.left));
    const small = W <= 900, s = small ? (W < 560 ? .62 : .72) : W < 1200 ? .82 : 1, pw = 210 * s, ph = 56 * s;
    const X = small ? W / 2 - pw / 2 - 6 : Math.min(W / 2 - pw / 2 - 10, 680), Y = (orbit.clientHeight - $('header').offsetHeight) / 2 - ph / 2 - 12;
    const around = small || X - pw / 2 > half / 2 + 12, move = t * .018 + scrollY * .00012;
    pills.forEach((p, k) => {
      let x, y;
      if (around) {
        const w = 2 * X, h = 2 * Y; let d = ((k / pills.length + move) % 1) * 2 * (w + h);
        if (d < w) { x = d - X; y = -Y; } else if ((d -= w) < h) { x = X; y = d - Y; }
        else if ((d -= h) < w) { x = X - d; y = Y; } else { x = -X; y = Y - (d - w); }
      } else {
        /* phones: two lines, above and below the headline */
        const top = k % 2 === 0, per = Math.ceil(pills.length / 2), span = per * (pw + 14), d = ((Math.floor(k / 2) * (pw + 14) + move * 2200) % span);
        x = (top ? d : span - d) - span / 2; y = (top ? -1 : 1) * Math.min(Y, title.offsetHeight / 2 + ph);
      }
      if (small) { /* dodge the headline: slide out toward the screen edge while passing it */
        const hh = title.offsetHeight / 2 + ph * .9, near = Math.max(0, 1 - Math.max(0, Math.abs(y) - hh * .55) / (hh * .7));
        const need = half / 2 + 12 + pw / 2;
        if (Math.abs(x) < need) x = Math.sign(x || 1) * lerp(Math.abs(x), need, near * near * (3 - 2 * near));
      }
      p.style.transform = `translate(${x}px,${y}px) scale(${s})`;
    });
  }

  /* header is see-through; its text and logo switch to light colours when they sit over a dark section */
  const header = $('header');
  const darkAt = (x, y) => { const el = document.elementsFromPoint(x, y).find(e => !header.contains(e) && e !== canvas && e.id !== 'bar' && e !== document.body && e !== document.documentElement); return !!(el && el.closest('[data-dark]')); };
  const navItems = $$('nav a', header), menuBtn = $('#menu'), logoImg = $('header > a');
  function tone() {
    const at = el => { const r = el.getBoundingClientRect(); return darkAt(r.left + r.width / 2, r.top + r.height / 2); };
    header.classList.toggle('dl', at(logoImg));
    if (menuBtn.offsetParent) header.classList.toggle('dn', at(menuBtn));
    if (nav.classList.contains('open')) return;
    navItems.forEach(a => { if (a.offsetParent) a.classList.toggle('dk', at(a)); });
  }


  /* footer wordmark: letters jump on touch too, and do a wave when it scrolls into view */
  const big = $('.big'), letters = $$('span', big);
  const pop = el => { el.classList.add('hv'); setTimeout(() => el.classList.remove('hv'), 650); };
  const touchLetter = e => { const el = document.elementFromPoint(e.clientX, e.clientY); if (el && el.parentNode === big && !el.classList.contains('hv')) pop(el); };
  big.addEventListener('pointerdown', touchLetter); big.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') touchLetter(e); });
  const touchAll = e => [...e.touches].forEach(touchLetter);
  big.addEventListener('touchstart', touchAll, { passive: true }); big.addEventListener('touchmove', touchAll, { passive: true });
  letters.forEach(l => l.addEventListener('click', () => pop(l)));
  /* touch screens have no hover, so the letters wave on their own every few seconds while the footer is on screen */
  const touchScreen = matchMedia('(hover:none)').matches;
  setInterval(() => { if (touchScreen && near(big) && !document.hidden) letters.forEach((l, k) => setTimeout(() => pop(l), k * 110)); }, 4200);
  if ('IntersectionObserver' in window) {
    const wio = new IntersectionObserver(es => { if (es[0].isIntersecting) { letters.forEach((l, k) => setTimeout(() => pop(l), k * 110)); wio.disconnect(); } }, { threshold: .5 });
    wio.observe(big);
  }

  function frame(now) {
    if (t0 === null) t0 = now;
    const t = still ? 2 : (now - t0) / 1000, H = innerHeight, W = document.documentElement.clientWidth;
    $('#bar').style.transform = `scaleX(${scrollY / Math.max(1, document.body.scrollHeight - H)})`;

    const sr = story.getBoundingClientRect(), inStory = sr.top < H * .5 && sr.bottom > H * .5;
    dots.classList.toggle('on', inStory && W > 1100);
    links.forEach((a, k) => { const r = chapters[k].getBoundingClientRect(); a.classList.toggle('a', r.top <= H / 2 && r.bottom > H / 2); });

    if (scene && !document.hidden) draw3d(t, W, H);

    if (!still) marquee.forEach(m => { if (near(m)) { const d = m.closest('section').getBoundingClientRect().top; m.style.transform = `translateX(${Math.min(0, -500 - d * m.dataset.speed)}px)`; } });

    if (near(orbit)) orbitFrame(t, W);
    if (!still) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (still) { ['scroll', 'resize'].forEach(e => addEventListener(e, () => requestAnimationFrame(frame), { passive: true })); setTimeout(() => requestAnimationFrame(frame), 200); }
})();
