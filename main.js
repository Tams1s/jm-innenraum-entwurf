/* J.M Innenraumreinigung – Entwurf v4.
   Ohne Bibliotheken. Alles funktioniert auch bei reduzierter Bewegung und per Tastatur. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const head = $('.head');

  /* ---------- Vorher/Nachher-Regler ---------- */
  const setPos = (ba, v) => ba.style.setProperty('--pos', v + '%');
  $$('.ba').forEach((ba) => {
    const r = $('.ba__range', ba);
    r.addEventListener('input', () => setPos(ba, r.value));
  });
  // Einmaliger Hinweis-Schwenk, damit klar ist, dass man ziehen kann
  const sweep = (ba) => {
    if (reduce || ba.dataset.swept) return;
    ba.dataset.swept = '1';
    const r = $('.ba__range', ba);
    const keys = [[0, 50], [700, 74], [1500, 30], [2200, 50]];
    const t0 = performance.now();
    const ease = (x) => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
    let stop = false;
    const cancel = () => { stop = true; };
    r.addEventListener('pointerdown', cancel, { once: true });
    r.addEventListener('keydown', cancel, { once: true });
    const step = (now) => {
      if (stop) return;
      const t = now - t0;
      let i = 0;
      while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
      const [ta, va] = keys[i], [tb, vb] = keys[i + 1];
      const v = va + (vb - va) * ease(Math.min(1, Math.max(0, (t - ta) / (tb - ta))));
      setPos(ba, v.toFixed(2)); r.value = v;
      if (t < keys[keys.length - 1][0]) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const sweepIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { setTimeout(() => sweep(e.target), 350); sweepIO.unobserve(e.target); }
  }), { threshold: .6 });
  $$('.ba--hero, .case.is-on .ba').forEach((ba) => sweepIO.observe(ba));

  /* ---------- Reiter: Ergebnisse ---------- */
  const tabs = $$('.tabs__btn');
  const showTab = (btn, focus) => {
    tabs.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-selected', on);
      b.tabIndex = on ? 0 : -1;
      const p = document.getElementById(b.getAttribute('aria-controls'));
      p.hidden = !on; p.classList.toggle('is-on', on);
      if (on) sweep($('.ba', p));
    });
    if (focus) btn.focus();
    btn.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => showTab(b));
    b.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      showTab(tabs[(i + d + tabs.length) % tabs.length], true);
    });
  });

  /* ---------- Paketvergleich: Spalte auf dem Handy ---------- */
  const ptable = $('.ptable');
  $$('.pswitch__btn').forEach((b, _, all) => b.addEventListener('click', () => {
    all.forEach((x) => x.setAttribute('aria-pressed', x === b));
    ptable.dataset.col = b.dataset.col;
  }));
  // „Anfragen“ im Paket setzt das Paket im Formular
  $$('[data-pack]').forEach((a) => a.addEventListener('click', () => {
    const sel = $('select[name=paket]');
    if (sel) sel.value = a.dataset.pack;
  }));

  /* ---------- Kopf: Schatten, aktiver Menüpunkt ---------- */
  const onScroll = () => head.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const links = $$('.nav a');
  const spy = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    links.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach((s) => spy.observe(s));

  /* ---------- Menü (Handy, Tablet) ---------- */
  const burger = $('.burger'), sheet = $('#sheet');
  const setMenu = (open) => {
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    if (open) {
      sheet.hidden = false;
      void sheet.offsetWidth; // Reflow, damit die Einblendung startet
      sheet.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      $('a', sheet).focus({ preventScroll: true });
    } else {
      sheet.classList.remove('is-open');
      document.body.style.overflow = '';
      setTimeout(() => { if (!sheet.classList.contains('is-open')) sheet.hidden = true; }, 300);
    }
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  $$('a', sheet).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); }
  });
  matchMedia('(min-width: 1081px)').addEventListener('change', (m) => { if (m.matches) setMenu(false); });

  /* ---------- Dock: weg, solange Hero-Knöpfe oder Formular sichtbar sind ---------- */
  const dock = $('.dock');
  const seen = new Set();
  const dockIO = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    dock.classList.toggle('is-hidden', seen.size > 0);
  });
  [$('.hero__cta'), $('#form')].forEach((el) => el && dockIO.observe(el));

  /* ---------- Einblenden beim Scrollen ---------- */
  const rv = $$('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) rv.forEach((el) => el.classList.add('is-in'));
  else {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    rv.forEach((el) => io.observe(el));
  }

  /* ---------- Ablauf: Verbindungslinie füllt sich Schritt für Schritt ---------- */
  const steps = $$('.step');
  const stepIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const i = steps.indexOf(e.target);
    if (i > 0) steps[i - 1].classList.add('is-done');
    stepIO.unobserve(e.target);
  }), { rootMargin: '0px 0px -25% 0px' });
  steps.forEach((s) => stepIO.observe(s));

  /* ---------- Formular → fertige E-Mail ---------- */
  const form = $('#form');
  const err = $('.form__err', form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements;
    const missing = ['fahrzeug', 'name'].filter((n) => !f[n].value.trim());
    ['fahrzeug', 'name'].forEach((n) => f[n].setAttribute('aria-invalid', missing.includes(n)));
    if (missing.length) {
      err.textContent = 'Bitte Fahrzeug und Namen angeben.';
      f[missing[0]].focus();
      return;
    }
    err.textContent = '';
    const extras = $$('input[name=extra]:checked', form).map((x) => x.value);
    const lines = [
      'Guten Tag,', '', 'ich möchte einen Festpreis für eine Innenraumreinigung anfragen.', '',
      `Fahrzeug: ${f.fahrzeug.value.trim()} (${form.querySelector('input[name=klasse]:checked').value})`,
      `Paket: ${f.paket.value}`,
      extras.length ? `Zusätzlich: ${extras.join(', ')}` : '',
      f.nachricht.value.trim() ? `\n${f.nachricht.value.trim()}` : '',
      '', `Rückruf: ${f.tel.value.trim() || 'bitte per E-Mail'}`,
      '', 'Fotos vom Innenraum hänge ich an.', '', `Viele Grüße`, f.name.value.trim(),
    ].filter((l, i, a) => l !== '' || a[i - 1] !== '');
    location.href = `mailto:anfrage@beispiel.de?subject=${encodeURIComponent('Festpreis-Anfrage: ' + f.fahrzeug.value.trim())}&body=${encodeURIComponent(lines.join('\n'))}`;
  });
  ['fahrzeug', 'name'].forEach((n) => form.elements[n].addEventListener('input', (e) => {
    if (e.target.value.trim()) e.target.removeAttribute('aria-invalid');
  }));
})();
