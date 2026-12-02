// Viraj Road Carriers. No dependencies.
const root = document.documentElement;
root.classList.add('js');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

$('#year').textContent = new Date().getFullYear();

/* ---------- Hero: headlight beam ----------
   The night photo sits over the day photo, masked to a cone of light.
   Mouse: the lamp is the cursor; the cone springs to it and swings to face the way it travels.
   Touch: the lamp is a button on the truck's headlight. Tap floods the scene to night, drag aims the beam.
   Left alone it rests on the headlight and sweeps slowly. */
{
  const hero = $('#hero'), night = $('.night', hero), dayImg = $('.day img', hero);
  const copy = $('.hero-copy', hero).cloneNode(true);
  copy.inert = true; // the clone is for looks only
  night.append(copy);
  const bulb = document.createElement('button');
  bulb.type = 'button'; bulb.className = 'lamp'; bulb.innerHTML = '<span>Tap or drag</span>';
  bulb.setAttribute('aria-label', 'Headlights: switch the photo between day and night');
  bulb.setAttribute('aria-pressed', 'false');
  hero.append(bulb);

  // where the lamp sits in each photograph (fraction of the image) and which way the beam rests
  const WIDE = { at: [0.74, 0.672], a: 252 }, TALL = { at: [0.655, 0.572], a: 262 };
  const shot = () => (dayImg.naturalHeight > dayImg.naturalWidth ? TALL : WIDE);
  const s = { x: 0, y: 0, vx: 0, vy: 0, a: 250, va: 0, tx: 0, ty: 0, ta: 250, f: 0, vf: 0, tf: 0 };
  let pointer = false, drag = null, thrown = false, visible = true, last = 0, raf = 0, base = 0, reach = 0;

  // Map a point in the image to hero pixels, following object-fit: cover and object-position.
  function lamp() {
    const r = dayImg.getBoundingClientRect(), hr = hero.getBoundingClientRect();
    const [px, py] = getComputedStyle(dayImg).objectPosition.split(' ').map(parseFloat);
    const scale = Math.max(r.width / dayImg.naturalWidth, r.height / dayImg.naturalHeight) || 1;
    const iw = dayImg.naturalWidth * scale, ih = dayImg.naturalHeight * scale, [fx, fy] = shot().at;
    base = Math.min(hr.width, hr.height) * 0.12;   // the lamp's own pool of light
    reach = Math.hypot(hr.width, hr.height) * 3;   // far enough that the whole photo is night
    return [r.left - hr.left + (r.width - iw) * (px / 100) + iw * fx, r.top - hr.top + (r.height - ih) * (py / 100) + ih * fy];
  }
  function paint() {
    night.style.setProperty('--x', s.x.toFixed(1) + 'px');
    night.style.setProperty('--y', s.y.toFixed(1) + 'px');
    night.style.setProperty('--a', s.a.toFixed(2) + 'deg');
    night.style.setProperty('--r', (base + s.f * s.f * reach).toFixed(1) + 'px');
    bulb.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`;
    bulb.classList.toggle('on', pointer); // at rest the truck's own headlight is the bulb
  }
  function rest() { [s.tx, s.ty] = lamp(); }
  function frame(t) {
    const dt = Math.min((t - last) / 1000 || 0.016, 0.05);
    last = t;
    if (!pointer) { rest(); s.ta = shot().a + Math.sin(t / 1900) * 13; }
    if (!drag) {
      // critically damped, so velocity carries through every retarget; a thrown lamp gets a little bounce home
      const k = pointer ? 170 : 60, c = 2 * Math.sqrt(k) * (thrown ? 0.8 : 1);
      s.vx += ((s.tx - s.x) * k - s.vx * c) * dt; s.x += s.vx * dt;
      s.vy += ((s.ty - s.y) * k - s.vy * c) * dt; s.y += s.vy * dt;
    }
    if (pointer && Math.hypot(s.vx, s.vy) > 90) s.ta = Math.atan2(s.vx, -s.vy) * 180 / Math.PI;
    const da = ((s.ta - s.a + 540) % 360) - 180; // shortest way round
    s.va += (da * 46 - s.va * 13.5) * dt; s.a += s.va * dt;
    s.vf += ((s.tf - s.f) * 30 - s.vf * 11) * dt; s.f = Math.max(0, s.f + s.vf * dt); // night floods out, and back
    paint();
    raf = visible ? requestAnimationFrame(frame) : 0;
  }
  function start() { if (!raf && visible && !reduced) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function place() { rest(); s.x = s.tx; s.y = s.ty; paint(); }

  dayImg.addEventListener('load', () => { place(); root.classList.add('lit'); start(); }); // fires again when the photo swaps on rotate
  if (dayImg.complete && dayImg.naturalWidth) dayImg.dispatchEvent(new Event('load'));
  addEventListener('resize', () => { if (!pointer) place(); });

  // Mouse and pen: the lamp follows the pointer anywhere over the hero.
  const fine = (e) => e.pointerType !== 'touch';
  hero.addEventListener('pointermove', (e) => {
    if (!fine(e)) return;
    const r = hero.getBoundingClientRect();
    pointer = true; thrown = false; s.tx = e.clientX - r.left; s.ty = e.clientY - r.top;
    hero.classList.add('used'); // the hint has done its job
    if (reduced) { s.x = s.tx; s.y = s.ty; paint(); }
  });
  const leave = (e) => { if (fine(e)) { pointer = false; if (reduced) place(); } };
  hero.addEventListener('pointerleave', leave);
  hero.addEventListener('pointercancel', leave);

  // Touch: only the lamp itself takes the finger, so the page still scrolls from anywhere else.
  function flood() {
    s.tf = s.tf ? 0 : 1;
    bulb.setAttribute('aria-pressed', !!s.tf);
    hero.classList.add('used');
    navigator.vibrate?.(8);
    if (reduced) { s.f = s.tf; paint(); }
  }
  bulb.addEventListener('pointerdown', (e) => {
    if (fine(e) || drag) return; // one finger at a time
    bulb.setPointerCapture(e.pointerId);
    const r = hero.getBoundingClientRect();
    // keep the offset from where it was grabbed, so the lamp never jumps under the finger
    drag = { ox: e.clientX - r.left - s.x, oy: e.clientY - r.top - s.y, x0: e.clientX, y0: e.clientY, t: e.timeStamp, moved: false };
    bulb.classList.add('held');
  });
  bulb.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) return; // still a tap
    drag.moved = true; pointer = true; hero.classList.add('used');
    const r = hero.getBoundingClientRect(), nx = e.clientX - r.left - drag.ox, ny = e.clientY - r.top - drag.oy;
    const dt = Math.max((e.timeStamp - drag.t) / 1000, 0.004);
    s.vx = 0.6 * (nx - s.x) / dt + 0.4 * s.vx; s.vy = 0.6 * (ny - s.y) / dt + 0.4 * s.vy; // kept for the release
    s.x = s.tx = nx; s.y = s.ty = ny; drag.t = e.timeStamp; // 1:1 under the finger
    if (reduced) paint();
  });
  const drop = (e) => {
    if (!drag) return;
    const tap = !drag.moved && e.type === 'pointerup';
    thrown = drag.moved; drag = null; pointer = false; bulb.classList.remove('held');
    if (tap) flood(); else if (reduced) place();
  };
  bulb.addEventListener('pointerup', drop);
  bulb.addEventListener('pointercancel', drop);
  bulb.addEventListener('click', (e) => { if (e.detail === 0) flood(); }); // keyboard

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(hero);
}

/* ---------- Top bar: phone menu, and which section you are in ---------- */
{
  const btn = $('.bar-menu'), nav = $('#nav');
  const set = (open) => { nav.classList.toggle('open', open); btn.setAttribute('aria-expanded', open); };
  btn.addEventListener('click', () => set(!nav.classList.contains('open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); } });
  addEventListener('pointerdown', (e) => { if (!e.target.closest('.bar')) set(false); });

  // a thin band across the middle of the screen decides which section is current
  const links = $$('a', nav);
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) links.forEach((a) => a.hash === '#' + e.target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main > section').forEach((sec) => io.observe(sec));
}

/* ---------- One-time reveals: photos wipe in, route lines draw ---------- */
{
  $$('#sheet li').forEach((li, i) => li.style.setProperty('--i', i));
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
  $$('[data-reveal], #sheet').forEach((el) => io.observe(el));
}

/* ---------- Truck: scroll position picks the frame ---------- */
{
  const sec = $('#truck'), canvas = $('#exploded'), ctx = canvas.getContext('2d'), rail = $('#rail');
  const N = 71, frames = new Array(N);
  let loaded = false, shown = -1, ticking = false;
  const dir = innerWidth * devicePixelRatio <= 1200 ? 'frames-sm' : 'frames'; // phones get the 800px set, a third of the weight
  const src = (i) => `assets/${dir}/f-${String(i).padStart(2, '0')}.webp`;

  function draw(i) {
    // nearest frame that has arrived, so a slow connection never shows a blank
    let j = i; while (j > 0 && !(frames[j] && frames[j].complete && frames[j].naturalWidth)) j--;
    const img = frames[j];
    if (!img || !img.naturalWidth || j === shown) return;
    if (canvas.width !== img.naturalWidth) { canvas.width = img.naturalWidth; canvas.height = img.naturalHeight; }
    ctx.drawImage(img, 0, 0); shown = j;
  }
  function update() {
    ticking = false;
    const r = sec.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
    // hold the whole truck for a beat, come apart, hold the parts
    const q = Math.min(1, Math.max(0, (p - 0.08) / 0.8));
    rail.style.transform = `scaleX(${p})`;
    draw(Math.round(q * (N - 1)));
  }
  function load() {
    if (loaded) return; loaded = true;
    for (let i = 0; i < N; i++) { const im = new Image(); im.decoding = 'async'; im.onload = update; im.src = src(i); frames[i] = im; }
  }
  // first frame straight away so the section is never empty; the rest when it gets close
  frames[0] = new Image(); frames[0].onload = update; frames[0].src = src(0);
  new IntersectionObserver(([e]) => { if (e.isIntersecting) load(); }, { rootMargin: '150% 0px' }).observe(sec);
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
}

/* ---------- Quote form ---------- */
{
  const form = $('#quote-form'), status = $('#form-status');
  // a service card carries its choice into the form
  $$('[data-service]').forEach((a) => a.addEventListener('click', () => {
    form.service.value = a.dataset.service;
    form.service.classList.remove('flash'); void form.service.offsetWidth; form.service.classList.add('flash');
  }));

  const NAMES = { pickup: 'pickup city', delivery: 'delivery city', name: 'your name' };
  const say = (msg, err) => {
    status.textContent = msg; status.classList.toggle('err', !!err);
    status.classList.remove('say'); void status.offsetWidth; status.classList.add('say'); // replay on every new message
  };
  form.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.website.value) return; // honeypot
    const f = form.elements;
    const missing = ['pickup', 'delivery', 'name'].filter((n) => !f[n].value.trim());
    const emailOk = /^\S+@\S+\.\S+$/.test(f.email.value.trim());
    const noContact = !f.phone.value.trim() && !emailOk;
    if (noContact) missing.push(f.email.value.trim() ? 'email' : 'email', 'phone');
    $$('[aria-invalid]', form).forEach((el) => el.removeAttribute('aria-invalid'));
    if (missing.length) {
      missing.forEach((n) => f[n].setAttribute('aria-invalid', 'true'));
      f[missing[0]].focus();
      const need = missing.filter((n) => NAMES[n]).map((n) => NAMES[n]);
      if (noContact) need.push('an email or a phone number');
      return say(`Still needed: ${need.join(', ')}.`, true);
    }
    const data = Object.fromEntries(new FormData(form)); delete data.website;
    const btn = $('button', form);
    if (form.dataset.endpoint) {
      btn.disabled = true; say('Sending…');
      try {
        const res = await fetch(form.dataset.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        if (!res.ok) throw new Error(res.status);
        form.reset(); say('Sent. Dispatch will get back to you shortly.');
      } catch { say('That did not send. Please call dispatch instead.', true); }
      btn.disabled = false;
    } else {
      // shortcut: no form endpoint is set yet, so hand the request to the visitor's mail app. Set data-endpoint before launch.
      const body = Object.entries(data).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
      location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(`Quote request: ${data.pickup} to ${data.delivery}`)}&body=${encodeURIComponent(body)}`;
      say('Your mail app should open with the request ready to send.');
    }
  });
}
