/* J.M Innenraumreinigung – Entwurf v3.
   Grundfunktionen (Regler, Lampe, Grundriss, Stationen, Formular) laufen ohne GSAP und bei reduzierter Bewegung.
   GSAP/Lenis liefern nur die Inszenierung obendrauf. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { gsap, ScrollTrigger } = window;
  const hasGsap = !!(gsap && ScrollTrigger);
  const motion = hasGsap && !reduce;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ---------- Vergleichsregler ---------- */
  $$('.cmp').forEach((cmp) => {
    const range = $('.cmp__range', cmp);
    const set = (v) => cmp.style.setProperty('--pos', v + '%');
    range.addEventListener('input', () => set(range.value));
    set(range.value);
  });

  /* ---------- Prüflampe ---------- */
  const lamp = $('.lamp__stage');
  if (lamp) {
    const cur = { x: 70, y: 50 }, tgt = { x: 70, y: 50 };
    let active = false, visible = false, raf = 0, t0 = performance.now();
    const apply = () => { lamp.style.setProperty('--x', cur.x.toFixed(2) + '%'); lamp.style.setProperty('--y', cur.y.toFixed(2) + '%'); };
    const loop = (now) => {
      raf = 0;
      if (!active && !reduce) { // Leerlauf: Lampe sucht langsam die rechte Bildhälfte ab
        const t = (now - t0) / 1000;
        const narrow = lamp.clientWidth < 700;
        tgt.x = (narrow ? 50 : 64) + Math.sin(t * 0.5) * (narrow ? 26 : 20);
        tgt.y = (narrow ? 30 : 52) + Math.sin(t * 0.85 + 1) * (narrow ? 16 : 24);
      }
      const k = reduce ? 1 : 0.14;
      cur.x += (tgt.x - cur.x) * k; cur.y += (tgt.y - cur.y) * k;
      apply();
      if (visible && (!reduce || Math.abs(tgt.x - cur.x) > 0.05)) raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };
    const move = (e) => {
      const r = lamp.getBoundingClientRect();
      tgt.x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
      tgt.y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
      active = true; kick();
    };
    lamp.addEventListener('pointermove', move);
    lamp.addEventListener('pointerdown', move);
    lamp.addEventListener('pointerleave', () => { active = false; t0 = performance.now() - 1500; kick(); });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }).observe(lamp);
    apply();
  }

  /* ---------- Grundriss: aktive Zone folgt der Liste ---------- */
  const car = $('.car');
  const zoneItems = $$('.zone');
  const planNo = $('.plan__no'), planName = $('.plan__name');
  const setZone = (li) => {
    const id = li.dataset.zone;
    zoneItems.forEach((z) => z.classList.toggle('is-active', z === li));
    $$('.z', car).forEach((g) => g.classList.toggle('is-active', g.dataset.zone === id));
    car.classList.toggle('is-all', id === 'alles');
    planNo.textContent = pad2(zoneItems.indexOf(li) + 1);
    planName.textContent = $('h3', li).textContent;
  };
  if (car && zoneItems.length) {
    $('.plan').classList.add('is-live');
    setZone(zoneItems[0]);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setZone(en.target); });
    }, { rootMargin: '-48% 0px -48% 0px' });
    zoneItems.forEach((li) => { io.observe(li); li.addEventListener('pointerenter', () => setZone(li)); });
  }

  /* ---------- Ablauf: Station + große Ziffer ---------- */
  const route = $('.route');
  const stations = $$('.route__list li');
  const digits = $('.route__digits');
  let curStation = -1;
  const setStation = (i) => {
    if (i === curStation) return;
    const dir = i > curStation ? 1 : -1;
    curStation = i;
    stations.forEach((li, k) => { li.classList.toggle('is-on', k === i); li.classList.toggle('is-done', k < i); });
    route.style.setProperty('--p', (i / (stations.length - 1)).toFixed(3));
    const txt = pad2(i + 1);
    if (motion) {
      gsap.timeline()
        .to(digits, { yPercent: -100 * dir, duration: 0.25, ease: 'power2.in' })
        .add(() => { digits.textContent = txt; })
        .fromTo(digits, { yPercent: 100 * dir }, { yPercent: 0, duration: 0.45, ease: 'power3.out' });
    } else digits.textContent = txt;
  };
  if (route && stations.length) {
    route.classList.add('is-live');
    setStation(0);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setStation(stations.indexOf(en.target)); });
    }, { rootMargin: '-48% 0px -48% 0px' });
    stations.forEach((li) => io.observe(li));
  }

  /* ---------- Auftragsbuch: Reiter (nur Handy sichtbar) ---------- */
  const book = $('.book');
  const tabs = $$('.book__tab');
  const caseEls = $$('.case');
  const showCase = (i) => {
    tabs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
    caseEls.forEach((c, k) => c.classList.toggle('is-on', k === i));
    const count = $('.book__count b'); if (count) count.textContent = pad2(i + 1);
    tabs[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    book.dispatchEvent(new CustomEvent('case', { detail: i }));
  };
  if (tabs.length) {
    book.classList.add('has-tabs');
    caseEls[0].classList.add('is-on');
    tabs.forEach((t, i) => t.addEventListener('click', () => showCase(i)));
  }

  /* ---------- Menü ---------- */
  const menuBtn = $('.bar__menu');
  const sheet = $('#sheet');
  const setMenu = (open) => {
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.querySelector('.bar__menu-label').textContent = open ? 'Schließen' : 'Menü';
    document.documentElement.classList.toggle('sheet-open', open);
    if (open) {
      sheet.hidden = false;
      void sheet.offsetWidth; // Startzustand festschreiben, dann einblenden
      sheet.classList.add('is-open');
      if (window.lenis) window.lenis.stop();
      document.body.style.overflow = 'hidden';
      setTimeout(() => $('a', sheet).focus({ preventScroll: true }), 80);
    } else {
      sheet.classList.remove('is-open');
      if (window.lenis) window.lenis.start();
      document.body.style.overflow = '';
      setTimeout(() => { if (!sheet.classList.contains('is-open')) sheet.hidden = true; }, reduce ? 0 : 560);
    }
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  $$('a', sheet).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); } });
  matchMedia('(min-width: 901px)').addEventListener('change', (e) => { if (e.matches && !sheet.hidden) setMenu(false); });

  /* ---------- Dock: nicht über Hero und Formular ---------- */
  const dock = $('.dock');
  if (dock) {
    const seen = new Map();
    const upd = () => dock.classList.toggle('is-hidden', [...seen.values()].some(Boolean));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => seen.set(en.target, en.isIntersecting)); upd();
    }, { rootMargin: '0px 0px -20% 0px' });
    io.observe($('.hero__copy'));
    io.observe($('.ticket'));
    dock.classList.add('is-hidden');
  }

  /* ---------- Kopfleiste ---------- */
  const head = $('.bar');
  const onScroll = () => head.classList.toggle('is-solid', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- Anfrage -> mailto ---------- */
  const form = $('#form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = $('.form__err', form);
    const req = $$('[required]', form);
    req.forEach((el) => el.setAttribute('aria-invalid', String(!el.value.trim())));
    const bad = req.find((el) => !el.value.trim());
    if (bad) { err.textContent = 'Bitte Fahrzeug und Namen angeben.'; bad.focus(); return; }
    err.textContent = '';
    const d = new FormData(form);
    const body = [
      `Fahrzeug: ${d.get('fahrzeug')}`,
      `Bereiche: ${d.getAll('leistung').join(', ') || '–'}`,
      `Wunschtermin: ${d.get('termin') || '–'}`,
      `Name: ${d.get('name')}`,
      `Rückruf: ${d.get('tel') || '–'}`,
      '', d.get('nachricht') || '',
    ].join('\n');
    // Platzhalter-Adresse – im fertigen Auftritt die echte E-Mail von J.M
    location.href = `mailto:anfrage@beispiel.de?subject=${encodeURIComponent('Anfrage Innenraumreinigung: ' + d.get('fahrzeug'))}&body=${encodeURIComponent(body)}`;
  });

  if (!motion) {
    document.documentElement.classList.remove('js');
    return;
  }

  /* ================= Inszenierung ================= */
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Lenis ---------- */
  if (window.Lenis) {
    const lenis = new Lenis({ lerp: 0.11 });
    window.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const el = id.length > 1 && $(id);
      if (!el) return;
      e.preventDefault();
      lenis.scrollTo(el, { offset: id === '#top' ? 0 : -(head.offsetHeight + 16) });
    }));
  }

  /* ---------- Überschriften in Wörter zerlegen ---------- */
  const split = (el) => {
    [...el.childNodes].forEach((n) => {
      if (n.nodeType !== 3) return;
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const w = document.createElement('span'); w.className = 'w';
        const i = document.createElement('span'); i.textContent = part;
        w.appendChild(i); frag.appendChild(w);
      });
      n.replaceWith(frag);
    });
    return $$('.w > span', el);
  };
  const heroWords = split($('.hero__title'));
  gsap.set(heroWords, { yPercent: 110 });
  $$('main h2').forEach((h) => {
    const ws = split(h);
    gsap.set(ws, { yPercent: 110 });
    ScrollTrigger.create({ trigger: h, start: 'top 90%', once: true,
      onEnter: () => gsap.to(ws, { yPercent: 0, duration: 1, stagger: 0.04, ease: 'power4.out' }) });
  });

  /* ---------- Vorlader + Hero-Auftritt ---------- */
  const heroIn = () => gsap.timeline()
    .from('.hero__img img', { scale: 1.1, duration: 1.8, ease: 'power3.out' }, 0)
    .from('.tape--hero', { scaleY: 0, transformOrigin: '50% 0%', duration: 1.1, ease: 'power4.inOut' }, 0.1)
    .from('.crop', { opacity: 0, scale: 0.4, duration: 0.6, stagger: 0.05, ease: 'power2.out' }, 0.5)
    // Labels per Clip einblenden: die Deckkraft gehört allein dem Scroll-Tween
    .fromTo('.hero__side', { clipPath: 'inset(0 0 100% 0)', y: 16 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 0.8, stagger: 0.12, ease: 'power3.out' }, 0.7)
    .to(heroWords, { yPercent: 0, duration: 1.1, stagger: 0.06, ease: 'power4.out' }, 0.35)
    .from('.hero__kicker, .hero__lead, .hero__cta', { opacity: 0, y: 24, duration: 0.9, stagger: 0.08, ease: 'power3.out' }, 0.6)
    .from('.bar', { opacity: 0, y: -12, duration: 0.6 }, 0.8);

  if (!sessionStorage.getItem('jm-pre')) {
    sessionStorage.setItem('jm-pre', '1');
    const pre = document.createElement('div');
    pre.className = 'pre';
    pre.setAttribute('aria-hidden', 'true');
    pre.innerHTML = `<div class="pre__box"><div class="pre__row"><span class="mono">J.M · Innenraum</span><span class="mono">%</span></div>
      <span class="pre__num">00</span><div class="pre__bar"><span></span></div>
      <div class="pre__row"><span class="mono">Vorher</span><span class="mono">Nachher</span></div></div>`;
    document.body.appendChild(pre);
    const num = $('.pre__num', pre);
    const o = { v: 0 };
    pre.style.clipPath = 'inset(0 0 0 0%)';
    gsap.timeline({ onComplete: () => pre.remove() })
      .to(o, { v: 100, duration: 1.4, ease: 'power2.inOut', onUpdate: () => { num.textContent = pad2(Math.round(o.v)); } }, 0)
      .to($('.pre__bar span', pre), { scaleX: 1, duration: 1.4, ease: 'power2.inOut' }, 0)
      .to(pre, { clipPath: 'inset(0 0 0 100%)', duration: 0.9, ease: 'power4.inOut' }, 1.6)
      .add(heroIn, 1.65);
  } else heroIn();

  const mm = gsap.matchMedia();

  /* ---------- Hero: Scrollen reinigt den Rest ---------- */
  const stage = $('.hero__stage');
  const st = { pos: 50 };
  gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=110%', scrub: 0.6, pin: true, anticipatePin: 1 } })
    .to(st, { pos: 0, ease: 'none', duration: 1, onUpdate: () => stage.style.setProperty('--pos', st.pos + '%') }, 0)
    .fromTo('.hero__side--l', { opacity: 1 }, { opacity: 0, duration: 0.25, immediateRender: false }, 0.25)
    .to('.tape--hero', { opacity: 0, duration: 0.15 }, 0.88)
    .to('.hero__scroll', { opacity: 0, duration: 0.2 }, 0);

  /* ---------- Auftragsbuch ---------- */
  const countEl = $('.book__count b');
  const cmps = $$('.cmp');
  const intro = (cmp) => {
    const r = $('.cmp__range', cmp); const o = { v: 88 };
    gsap.to(o, { v: 50, duration: 1.2, ease: 'power3.inOut', onUpdate: () => { r.value = o.v; cmp.style.setProperty('--pos', o.v + '%'); } });
  };
  mm.add('(min-width: 901px)', () => {
    const track = $('.book__track');
    const dist = () => track.scrollWidth - innerWidth;
    const seen = new Set([0]);
    gsap.to(track, {
      x: () => -dist(), ease: 'none',
      scrollTrigger: {
        trigger: '.book', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.7, invalidateOnRefresh: true,
        onUpdate: (s) => {
          const i = Math.min(cmps.length - 1, Math.round(s.progress * (cmps.length - 1)));
          countEl.textContent = pad2(i + 1);
          if (!seen.has(i)) { seen.add(i); intro(cmps[i]); }
        },
      },
    });
  });
  mm.add('(max-width: 900px)', () => {
    ScrollTrigger.create({ trigger: '.book__track', start: 'top 70%', once: true, onEnter: () => intro(cmps[0]) });
    const onCase = (e) => intro(cmps[e.detail]);
    book.addEventListener('case', onCase);
    return () => book.removeEventListener('case', onCase);
  });

  /* ---------- Grundriss: Zonen zeichnen sich beim Eintritt ---------- */
  gsap.from('.car .z', { opacity: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out',
    scrollTrigger: { trigger: '.plan__stage', start: 'top 75%', once: true } });

  /* ---------- Laufband ---------- */
  gsap.fromTo('.marquee__row--a .marquee__inner', { xPercent: 0 }, { xPercent: -30, ease: 'none',
    scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  gsap.fromTo('.marquee__row--b .marquee__inner', { xPercent: -30 }, { xPercent: 0, ease: 'none',
    scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: 0.4 } });

  /* ---------- Fuß: Wortmarke ---------- */
  gsap.from('.foot__mark', { yPercent: 35, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 } });

  /* ---------- Scroll-Fortschritt ---------- */
  const prog = $('.progress');
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (s) => prog.style.setProperty('--sp', s.progress.toFixed(4)) });

  /* ---------- Reveals ---------- */
  const rv = '.book__meta, .lamp__copy > :not(h2), .plan__lead, .ask__info > :not(h2), .ticket, .eyebrow';
  $$(rv).forEach((el) => { if (!el.closest('.rv')) el.classList.add('rv'); });
  ScrollTrigger.batch('.rv', {
    start: 'top 90%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.9, stagger: 0.06, ease: 'power3.out' }),
  });

  /* ---------- Magnetische Buttons (nur Maus) ---------- */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('.btn, .bar__cta').forEach((b) => {
      const qx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3.out' });
      const qy = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3.out' });
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.22); qy((e.clientY - r.top - r.height / 2) * 0.32);
      });
      b.addEventListener('pointerleave', () => { qx(0); qy(0); });
    });
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
