/* Digencer - Careers section script (standalone). Load after the section HTML, e.g. <script src="careers-section.js" defer></script> */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* careers illustration: 3D tilt toward the pointer, with layers at different depths; idles with a slow sway */
  (() => {
    const side = $('.cside'), sc = $('.hire'); if (!side || !sc) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, inside = false, run = false;
    side.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = side.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * 2; ty = ((e.clientY - r.top) / r.height - .5) * 2; inside = true; });
    side.addEventListener('pointerleave', () => { inside = false; });
    const loop = t => {
      if (!run) return;
      const ix = inside ? tx : Math.sin(t / 2600) * .55, iy = inside ? ty : Math.cos(t / 3400) * .35;
      cx += (ix - cx) * .07; cy += (iy - cy) * .07;
      sc.style.setProperty('--ry', (cx * 14).toFixed(2) + 'deg'); sc.style.setProperty('--rx', (-cy * 10).toFixed(2) + 'deg');
      requestAnimationFrame(loop);
    };
    new IntersectionObserver(es => { const v = es[0].isIntersecting; if (v && !run) { run = true; requestAnimationFrame(loop); } else if (!v) run = false; }).observe(side);
  })();

  /* careers illustration: bubbles pop in when the section first comes into view */
  const hire = $('.hire');
  if (hire && 'IntersectionObserver' in window) { const hio = new IntersectionObserver(es => { if (es[0].isIntersecting) { hire.classList.add('go'); hio.disconnect(); } }, { threshold: .3 }); hio.observe(hire); }

  /* careers: desktop opens Gmail compose in a new tab; phones use mailto, which opens the Gmail / mail app */
  const touch = matchMedia('(hover:none)').matches;
  if (touch) $$('[data-mailto]').forEach(a => { a.href = a.dataset.mailto; a.removeAttribute('target'); });
  $('#jda') && touch && $('#jda').removeAttribute('target');

  /* careers: job cards open a popup with the role details */
  const dlg = $('#jobdlg'), jobs = JSON.parse(($('#jobdata') || {}).textContent || '[]');
  if (dlg) {
    let last = null;
    const txt = (id, v) => { $(id).textContent = v; };
    const dec = v => { const t = document.createElement('textarea'); t.innerHTML = v; return t.value; };
    $$('.jc').forEach(b => b.addEventListener('click', () => {
      const j = jobs[+b.dataset.job]; if (!j) return; last = b;
      txt('#jdt', dec(j.t)); txt('#jdm', dec(j.m)); txt('#jdd', j.d);
      $('#jdb').replaceChildren(...j.b.map(x => Object.assign(document.createElement('li'), { textContent: x })));
      $('#jds').replaceChildren(...j.s.map(x => Object.assign(document.createElement('span'), { textContent: x })));
      $('#jda').href = touch ? j.mailto : j.href;
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    }));
    const close = () => { dlg.close ? dlg.close() : dlg.removeAttribute('open'); };
    $('.jx', dlg).addEventListener('click', close);
    dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
    dlg.addEventListener('close', () => { if (last) last.focus(); });
  }

})();
