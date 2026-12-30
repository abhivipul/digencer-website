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

  /* day / night switch: dark by default, user choice remembered on this device */
  const root = document.documentElement, themeBtn = $('#theme'), THEME_KEY = 'dg-theme-v2';
  const setTheme = (dark, save) => { root.classList.toggle('dark', dark); themeBtn.setAttribute('aria-pressed', dark); themeBtn.setAttribute('aria-label', dark ? 'Switch to day mode' : 'Switch to night mode'); if (save) { try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) {} } if (window.__setSceneDark) window.__setSceneDark(dark); };
  let saved = null; try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
  setTheme(saved !== 'light', false);

  let activeVT = null, audioCtx = null;
  const playDropSound = nextDark => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const ctx = audioCtx, now = ctx.currentTime;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.65, now);
      master.connect(ctx.destination);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(nextDark ? 2400 : 3400, now);
      lp.frequency.exponentialRampToValueAtTime(nextDark ? 780 : 1250, now + 1.1);
      lp.connect(master);

      /* soft water-pool echo */
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.14;
      const fb = ctx.createGain();
      fb.gain.value = 0.25;
      const echoLp = ctx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 1500;
      lp.connect(delay);
      delay.connect(echoLp);
      echoLp.connect(fb);
      fb.connect(delay);
      echoLp.connect(master);

      /* liquid water-drop plop */
      const dropOsc = ctx.createOscillator(), dropGain = ctx.createGain();
      dropOsc.type = 'sine';
      dropOsc.frequency.setValueAtTime(nextDark ? 460 : 540, now);
      dropOsc.frequency.exponentialRampToValueAtTime(nextDark ? 980 : 1260, now + 0.085);
      dropGain.gain.setValueAtTime(0.0001, now);
      dropGain.gain.linearRampToValueAtTime(0.15, now + 0.012);
      dropGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
      dropOsc.connect(dropGain);
      dropGain.connect(lp);
      dropOsc.start(now);
      dropOsc.stop(now + 0.19);

      /* magical shimmer chime */
      const notes = nextDark ? [659.25, 587.33, 493.88, 739.99] : [523.25, 659.25, 783.99, 1046.5];
      const offsets = nextDark ? [0.03, 0.09, 0.17, 0.26] : [0.03, 0.08, 0.14, 0.21];
      notes.forEach((freq, i) => {
        const t = now + offsets[i];
        const osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = i % 2 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.042, t + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
        osc.connect(g);
        g.connect(lp);
        osc.start(t);
        osc.stop(t + 0.82);
      });
    } catch (e) {}
  };

  const makeDropFx = (nextDark, ox, oy) => {
    const old = $('#drop-fx'); if (old) old.remove();
    const fx = document.createElement('div');
    fx.id = 'drop-fx';
    fx.className = nextDark ? 'to-dark' : 'to-light';
    fx.style.setProperty('--ox', `${ox}px`);
    fx.style.setProperty('--oy', `${oy}px`);
    fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<div class="dw dw-c"></div><div class="dw dw-1"></div><div class="dw dw-2"></div><div class="dw dw-3"></div>';
    document.body.appendChild(fx);
    return fx;
  };
  const animateDropWaves = (targetCore, targetW1, targetW2, targetW3, targetRoot, ox, oy, maxR) => {
    const ease = 'cubic-bezier(0.32, 0, 0.15, 1)', dur = 1050, endScale = maxR / 40;
    const anims = [];
    if (targetRoot) {
      anims.push(document.documentElement.animate(
        { clipPath: [`circle(0px at ${ox}px ${oy}px)`, `circle(${maxR}px at ${ox}px ${oy}px)`] },
        { duration: dur, easing: ease, fill: 'both', pseudoElement: targetRoot }
      ));
    }
    const coreEl = targetCore ? document.documentElement : $('#drop-fx .dw-c');
    const w1El = targetW1 ? document.documentElement : $('#drop-fx .dw-1');
    const w2El = targetW2 ? document.documentElement : $('#drop-fx .dw-2');
    const w3El = targetW3 ? document.documentElement : $('#drop-fx .dw-3');
    if (coreEl) {
      anims.push(coreEl.animate(
        [
          { transform: 'scale(0.15)', opacity: 0.95, offset: 0 },
          { transform: 'scale(1.6)', opacity: 0.7, offset: 0.45 },
          { transform: 'scale(3.4)', opacity: 0, offset: 1 }
        ],
        Object.assign({ duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' }, targetCore ? { pseudoElement: targetCore } : {})
      ));
    }
    if (w1El) {
      anims.push(w1El.animate(
        [
          { transform: 'scale(0)', opacity: 0.9, offset: 0 },
          { transform: `scale(${(endScale * 0.68).toFixed(4)})`, opacity: 0.85, offset: 0.62 },
          { transform: `scale(${endScale.toFixed(4)})`, opacity: 0, offset: 1 }
        ],
        Object.assign({ duration: dur, easing: ease, fill: 'both' }, targetW1 ? { pseudoElement: targetW1 } : {})
      ));
    }
    if (w2El) {
      anims.push(w2El.animate(
        [
          { transform: 'scale(0)', opacity: 0, offset: 0 },
          { transform: `scale(${(endScale * 0.25).toFixed(4)})`, opacity: 0.65, offset: 0.22 },
          { transform: `scale(${(endScale * 0.92).toFixed(4)})`, opacity: 0, offset: 1 }
        ],
        Object.assign({ duration: 1100, delay: 120, easing: ease, fill: 'both' }, targetW2 ? { pseudoElement: targetW2 } : {})
      ));
    }
    if (w3El) {
      anims.push(w3El.animate(
        [
          { transform: 'scale(0)', opacity: 0, offset: 0 },
          { transform: `scale(${(endScale * 0.2).toFixed(4)})`, opacity: 0.45, offset: 0.25 },
          { transform: `scale(${(endScale * 0.82).toFixed(4)})`, opacity: 0, offset: 1 }
        ],
        Object.assign({ duration: 1150, delay: 230, easing: ease, fill: 'both' }, targetW3 ? { pseudoElement: targetW3 } : {})
      ));
    }
    return anims;
  };
  themeBtn.addEventListener('click', () => {
    const nextDark = !root.classList.contains('dark');
    if (still) { setTheme(nextDark, true); return; }
    playDropSound(nextDark);
    const rect = themeBtn.getBoundingClientRect();
    const ox = rect.left + rect.width / 2, oy = rect.top + rect.height / 2;
    const maxR = Math.hypot(Math.max(ox, innerWidth - ox), Math.max(oy, innerHeight - oy)) + 36;
    if (activeVT && activeVT.skipTransition) { try { activeVT.skipTransition(); } catch (e) {} }
    if (!document.startViewTransition) {
      const fx = makeDropFx(nextDark, ox, oy);
      setTheme(nextDark, true);
      const anims = animateDropWaves(null, null, null, null, null, ox, oy, maxR);
      Promise.all(anims.map(a => a.finished.catch(() => {}))).then(() => fx.remove());
      return;
    }
    root.classList.add('theme-vt');
    let fx = null;
    const vt = document.startViewTransition(() => {
      setTheme(nextDark, true);
      if (window.__redrawScene) window.__redrawScene();
      fx = makeDropFx(nextDark, ox, oy);
    });
    activeVT = vt;
    vt.ready.then(() => {
      animateDropWaves(
        '::view-transition-new(drop-core)',
        '::view-transition-new(drop-wave-1)',
        '::view-transition-new(drop-wave-2)',
        '::view-transition-new(drop-wave-3)',
        '::view-transition-new(root)',
        ox, oy, maxR
      );
    }).catch(() => {});
    vt.finished.finally(() => {
      if (activeVT === vt) {
        activeVT = null;
        root.classList.remove('theme-vt');
      }
      if (fx) fx.remove();
    });
  });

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
  /* country code flag picker + 10-digit phone restriction */
  const COUNTRIES = [
    ['IN', 'India', '+91', '<rect width="24" height="5.3" fill="#FF9933"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#138808"/><circle cx="12" cy="8" r="2" fill="none" stroke="#000080" stroke-width=".9"/><circle cx="12" cy="8" r=".5" fill="#000080"/>'],
    ['AE', 'United Arab Emirates', '+971', '<rect width="24" height="5.3" fill="#00732F"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#000"/><rect width="6.5" height="16" fill="#FF0000"/>'],
    ['US', 'United States', '+1', '<rect width="24" height="16" fill="#B22234"/><path d="M0 2.3h24M0 4.8h24M0 7.3h24M0 9.8h24M0 12.3h24M0 14.8h24" stroke="#fff" stroke-width="1.2"/><rect width="10.5" height="8.6" fill="#3C3B6E"/><path d="M2 2h1M5 2h1M8 2h1M3.5 4h1M6.5 4h1M2 6h1M5 6h1M8 6h1" stroke="#fff" stroke-width="1" stroke-linecap="round"/>'],
    ['GB', 'United Kingdom', '+44', '<rect width="24" height="16" fill="#012169"/><path d="M0 0l24 16M24 0L0 16" stroke="#fff" stroke-width="2.8"/><path d="M0 0l24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.3"/><path d="M12 0v16M0 8h24" stroke="#fff" stroke-width="4.6"/><path d="M12 0v16M0 8h24" stroke="#C8102E" stroke-width="2.6"/>'],
    ['CA', 'Canada', '+1', '<rect width="24" height="16" fill="#fff"/><rect width="6" height="16" fill="#FF0000"/><rect x="18" width="6" height="16" fill="#FF0000"/><path d="M12 3.4l1 2.2 2-.5-.8 2 1.6 1-2 .9.3 1.4-2.1-.3v2.5h-.6v-2.5l-2.1.3.3-1.4-2-.9 1.6-1-.8-2 2 .5z" fill="#FF0000"/>'],
    ['AU', 'Australia', '+61', '<rect width="24" height="16" fill="#00008B"/><rect width="11" height="8" fill="#012169"/><path d="M0 0l11 8M11 0L0 8" stroke="#fff" stroke-width="1.3"/><path d="M5.5 0v8M0 4h11" stroke="#fff" stroke-width="2.2"/><path d="M5.5 0v8M0 4h11" stroke="#C8102E" stroke-width="1.2"/><circle cx="17.5" cy="4.2" r=".9" fill="#fff"/><circle cx="20.5" cy="7.5" r=".9" fill="#fff"/><circle cx="17.2" cy="12" r="1.1" fill="#fff"/><circle cx="5.5" cy="12" r="1.4" fill="#fff"/>'],
    ['SG', 'Singapore', '+65', '<rect width="24" height="8" fill="#EF3340"/><rect y="8" width="24" height="8" fill="#fff"/><circle cx="6" cy="4" r="2.4" fill="#fff"/><circle cx="6.9" cy="4" r="2" fill="#EF3340"/>'],
    ['SA', 'Saudi Arabia', '+966', '<rect width="24" height="16" fill="#006C35"/><path d="M6 6.5h12M7.5 8.5h9M6 11h12" stroke="#fff" stroke-width="1.3" stroke-linecap="round"/>'],
    ['QA', 'Qatar', '+974', '<rect width="24" height="16" fill="#8D1B3D"/><path d="M0 0h7.5l2 1.6-2 1.6 2 1.6-2 1.6 2 1.6-2 1.6 2 1.6-2 1.6 2 1.6-2 1.6H0z" fill="#fff"/>'],
    ['KW', 'Kuwait', '+965', '<rect width="24" height="5.3" fill="#007A3D"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#CE1126"/><path d="M0 0l6.5 5.3v5.4L0 16z" fill="#000"/>'],
    ['OM', 'Oman', '+968', '<rect width="24" height="5.3" fill="#fff"/><rect y="5.3" width="24" height="5.4" fill="#DB161B"/><rect y="10.7" width="24" height="5.3" fill="#008000"/><rect width="7" height="16" fill="#DB161B"/>'],
    ['BH', 'Bahrain', '+973', '<rect width="24" height="16" fill="#CE1126"/><path d="M0 0h7l2.4 1.6L7 3.2l2.4 1.6L7 6.4 9.4 8 7 9.6l2.4 1.6L7 12.8l2.4 1.6L7 16H0z" fill="#fff"/>'],
    ['DE', 'Germany', '+49', '<rect width="24" height="5.3" fill="#000"/><rect y="5.3" width="24" height="5.4" fill="#DD0000"/><rect y="10.7" width="24" height="5.3" fill="#FFCE00"/>'],
    ['FR', 'France', '+33', '<rect width="8" height="16" fill="#0055A4"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#EF4135"/>'],
    ['NL', 'Netherlands', '+31', '<rect width="24" height="5.3" fill="#AE1C28"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.7" width="24" height="5.3" fill="#21468B"/>'],
    ['CH', 'Switzerland', '+41', '<rect width="24" height="16" fill="#FF0000"/><path d="M12 3.5v9M7.5 8h9" stroke="#fff" stroke-width="3"/>'],
    ['MY', 'Malaysia', '+60', '<rect width="24" height="16" fill="#CC0001"/><path d="M0 2.3h24M0 4.8h24M0 7.3h24M0 9.8h24M0 12.3h24M0 14.8h24" stroke="#fff" stroke-width="1.2"/><rect width="12" height="8.6" fill="#010066"/><circle cx="5" cy="4.3" r="2.2" fill="#FFCC00"/><circle cx="5.8" cy="4.3" r="1.9" fill="#010066"/>'],
    ['ID', 'Indonesia', '+62', '<rect width="24" height="8" fill="#FF0000"/><rect y="8" width="24" height="8" fill="#fff"/>'],
    ['NP', 'Nepal', '+977', '<rect width="24" height="16" fill="#F4F1FA"/><path d="M4 1l12 6.5H8.5L16 15H4z" fill="#DC143C" stroke="#003893" stroke-width="1.2" stroke-linejoin="round"/>'],
    ['BD', 'Bangladesh', '+880', '<rect width="24" height="16" fill="#006A4E"/><circle cx="10.5" cy="8" r="4.5" fill="#F42A41"/>'],
    ['LK', 'Sri Lanka', '+94', '<rect width="24" height="16" fill="#FFBE29"/><rect x="1.5" y="1.5" width="3.2" height="13" fill="#00534E"/><rect x="4.7" y="1.5" width="3.2" height="13" fill="#EB7400"/><rect x="9" y="1.5" width="13.5" height="13" fill="#8D153A"/>'],
    ['JP', 'Japan', '+81', '<rect width="24" height="16" fill="#fff"/><circle cx="12" cy="8" r="4.2" fill="#BC002D"/>'],
    ['KR', 'South Korea', '+82', '<rect width="24" height="16" fill="#fff"/><circle cx="12" cy="8" r="4" fill="#CD2E3A"/><path d="M8 8a4 4 0 0 0 8 0 2 2 0 0 1-4 0 2 2 0 0 0-4 0z" fill="#0047A0"/>'],
    ['ZA', 'South Africa', '+27', '<rect width="24" height="8" fill="#E03C31"/><rect y="8" width="24" height="8" fill="#001489"/><path d="M0 0l10 8-10 8" fill="none" stroke="#fff" stroke-width="3.6"/><path d="M0 0l10 8-10 8M10 8h14" fill="none" stroke="#007749" stroke-width="2.4"/><path d="M0 2l7.5 6L0 14z" fill="#000" stroke="#FFB81C" stroke-width="1"/>']
  ];
  const flagSvg = markup => `<svg viewBox="0 0 24 16" aria-hidden="true">${markup}</svg>`;

  /* contact form: posts to /api/send (Vercel/Node) or send.php (PHP hosting); both mail info@digencer.com through Brevo */
  const form = $('#form'), status = $('#status'), sendBtn = form.querySelector('button[type=submit]');
  const phoneIn = $('#phone-in'), phCnt = $('#phCnt'), ccWrap = $('#ccWrap'), ccBtn = $('#ccBtn'), ccFlag = $('#ccFlag'), ccDial = $('#ccDial'), ccMenu = $('#ccMenu'), ccSearch = $('#ccSearch'), ccList = $('#ccList');
  let selectedCountry = COUNTRIES[0];

  const renderCountryBtn = () => {
    ccFlag.innerHTML = flagSvg(selectedCountry[3]);
    ccDial.textContent = selectedCountry[2];
    ccBtn.setAttribute('aria-label', `Country dial code, ${selectedCountry[1]} ${selectedCountry[2]}`);
  };
  const renderCountryList = (q = '') => {
    const term = q.trim().toLowerCase();
    const matches = COUNTRIES.filter(c => !term || c[1].toLowerCase().includes(term) || c[2].includes(term) || c[0].toLowerCase().includes(term));
    ccList.innerHTML = matches.length
      ? matches.map(c => `<li role="presentation"><button type="button" class="cc-opt" role="option" data-iso="${c[0]}" aria-selected="${c[0] === selectedCountry[0]}"><span class="cc-flag">${flagSvg(c[3])}</span><span class="cc-name">${c[1]}</span><span class="cc-dial">${c[2]}</span></button></li>`).join('')
      : '<li class="cc-empty">No matching country</li>';
  };
  const setMenuOpen = open => {
    ccMenu.hidden = !open;
    ccBtn.setAttribute('aria-expanded', open);
    if (open) { ccSearch.value = ''; renderCountryList(); setTimeout(() => ccSearch.focus(), 10); }
  };
  const syncPhoneCount = () => {
    const len = phoneIn.value.length;
    phCnt.textContent = `${len}/10`;
    phCnt.classList.toggle('ok', len === 10);
  };

  renderCountryBtn();
  renderCountryList();
  syncPhoneCount();

  ccBtn.addEventListener('click', () => setMenuOpen(ccMenu.hidden));
  ccSearch.addEventListener('input', () => renderCountryList(ccSearch.value));
  ccList.addEventListener('click', e => {
    const opt = e.target.closest('.cc-opt');
    if (!opt) return;
    selectedCountry = COUNTRIES.find(c => c[0] === opt.dataset.iso) || COUNTRIES[0];
    renderCountryBtn();
    setMenuOpen(false);
    phoneIn.focus();
  });
  document.addEventListener('click', e => { if (!ccMenu.hidden && !ccWrap.contains(e.target)) setMenuOpen(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !ccMenu.hidden) { setMenuOpen(false); ccBtn.focus(); } });

  phoneIn.addEventListener('input', () => {
    const digits = phoneIn.value.replace(/\D/g, '').slice(0, 10);
    if (phoneIn.value !== digits) phoneIn.value = digits;
    phoneIn.setCustomValidity('');
    syncPhoneCount();
  });

  const preview = /claude\.ai$|claudeusercontent\.com$|claude\.site$/i.test(location.hostname) || location.protocol === 'file:';
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const phoneDigits = phoneIn.value.replace(/\D/g, '');
    if (phoneDigits && phoneDigits.length !== 10) {
      status.textContent = 'Please enter a valid 10-digit contact number.';
      phoneIn.focus();
      return;
    }
    if (preview) { status.textContent = 'This preview is not connected to an inbox, so your message was not sent. On the live website it goes to info@digencer.com.'; return; }
    const data = Object.fromEntries(new FormData(form));
    data.phone = phoneDigits ? `${selectedCountry[2]} ${phoneDigits}` : '';
    sendBtn.disabled = true; const label = sendBtn.textContent; sendBtn.textContent = 'Sending…'; status.textContent = '';
    try {
      const opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
      let r = await fetch('/api/send', opts).catch(() => null);           // Vercel / Node server
      if (!r || r.status === 404 || r.status === 405) r = await fetch('send.php', opts); // PHP server (cPanel, Hostinger, VPS with PHP)
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { form.reset(); selectedCountry = COUNTRIES[0]; renderCountryBtn(); syncPhoneCount(); status.textContent = 'Thank you! Your message has been sent. Our team will get back to you shortly.'; }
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
  window.__redrawScene = () => { if (scene && t0 !== null && !document.hidden) draw3d((performance.now() - t0) / 1000, document.documentElement.clientWidth, innerHeight); };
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
