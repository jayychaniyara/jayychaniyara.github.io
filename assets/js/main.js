/* Portfolio renderer: every section is built from data/profile.json,
   so updating that file (via `npm run sync`, see README) updates the site. */
(() => {
  'use strict';

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const NS = 'http://www.w3.org/2000/svg';
  const ARROW = 'M7 17L17 7M8 7h9v9';
  const CHEVRON = 'M6 9l6 6 6-6';

  /* ---------- helpers ---------- */
  function el(tag, props = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [key, val] of Object.entries(props)) {
      if (val == null || val === false) continue;
      if (key === 'class') node.className = val;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), val);
      else node.setAttribute(key, val === true ? '' : val);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      node.append(kid.nodeType ? kid : document.createTextNode(kid));
    }
    return node;
  }

  function icon(path, size = 16) {
    const svg = document.createElementNS(NS, 'svg');
    const attrs = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, v);
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', path);
    svg.append(p);
    return svg;
  }

  const external = { target: '_blank', rel: 'noopener noreferrer' };

  const parseISO = (iso) => {
    if (!iso) return null;
    const [y, m] = String(iso).split('-').map(Number);
    return { y, m: m || 1, hasMonth: Boolean(m) };
  };
  const fmt = (iso) => {
    const d = parseISO(iso);
    if (!d) return 'Present';
    return d.hasMonth ? `${MONTHS[d.m - 1]} ${d.y}` : String(d.y);
  };
  const period = (start, end) => (start ? `${fmt(start)} – ${end ? fmt(end) : 'Present'}` : (end ? `Graduated ${fmt(end)}` : ''));
  const yearsSince = (iso) => {
    const d = parseISO(iso);
    if (!d) return 0;
    const now = new Date();
    return now.getFullYear() - d.y + (now.getMonth() + 1 - d.m) / 12;
  };

  /* ---------- theme ---------- */
  function initTheme() {
    const meta = $('meta[name="theme-color"]');
    const apply = (theme) => {
      root.dataset.theme = theme;
      if (meta) meta.content = theme === 'dark' ? '#0a0b0f' : '#f5f2ec';
    };
    apply(root.dataset.theme || 'dark');
    $('#theme').addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
    });
  }

  /* ---------- renderers ---------- */
  function renderHero(p) {
    const b = p.basics;
    const [first, ...rest] = b.name.split(' ');
    const parts = (b.location || '').split(',').map((s) => s.trim()).filter(Boolean);
    const values = {
      firstName: first,
      lastName: rest.join(' '),
      label: b.label,
      tagline: b.tagline,
      locationShort: parts.length > 1 ? `${parts[0]}, ${parts[parts.length - 1]}` : (parts[0] || ''),
    };
    $$('[data-bind]').forEach((n) => { const v = values[n.dataset.bind]; if (v) n.textContent = v; });

    const img = $('.portrait img');
    if (b.avatar) img.src = b.avatar;
    img.alt = `Portrait of ${b.name}`;
    $$('.portrait .tag').forEach((tag, i) => { tag.textContent = (b.focus || [])[i] || ''; });

    const work = p.experience.filter((e) => e.type !== 'activity');
    const firstStart = work.map((e) => e.start).filter(Boolean).sort()[0];
    const stats = [
      [Math.floor(yearsSince(firstStart)), '+', 'Years building'],
      [new Set(work.map((e) => e.company)).size, '', 'Companies'],
      [(p.certifications || []).length, '', 'Certifications'],
    ];
    const dl = $('#stats');
    dl.replaceChildren(...stats.map(([n, suffix, label]) => {
      const dd = el('dd', { 'data-to': n, 'data-suffix': suffix }, `${n}${suffix}`);
      return el('div', {}, el('dt', {}, label), dd);
    }));
    onceVisible(dl, () => $$('dd', dl).forEach((dd) => countUp(dd, Number(dd.dataset.to), dd.dataset.suffix)));

    const skills = [...new Set((p.skills || []).flatMap((g) => g.items))];
    const set = () => el('div', { class: 'set' }, skills.flatMap((s) => [el('span', {}, s), el('i')]));
    $('#marquee').replaceChildren(set(), set());
  }

  function renderAbout(p) {
    const b = p.basics;
    $('#aboutText').replaceChildren(...(b.summary || []).map((t) => el('p', {}, t)));

    const current = p.experience.find((e) => !e.end && e.type !== 'activity');
    const edu = (p.education || [])[0];
    const rows = [
      ['Based in', b.location],
      current && ['Currently', `${current.title}, ${current.company}`],
      (b.focus || []).length && ['Focus', b.focus.join(' · ')],
      edu && ['Education', `${edu.degree}, ${edu.school}`],
      (b.interests || []).length && ['Beyond code', b.interests.join(', ')],
    ].filter(Boolean);
    $('#facts').replaceChildren(el('dl', {}, rows.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))));
  }

  function renderExperience(p) {
    const jobs = p.experience || [];
    $('#timeline').replaceChildren(...jobs.map((j, i) => {
      const current = !j.end && j.type !== 'activity';
      const hl = j.highlights || [];
      const head = hl.slice(0, 2);
      const tail = hl.slice(2);

      let more = null;
      let toggle = null;
      if (tail.length) {
        const id = `job-more-${i}`;
        const label = el('span', {}, `Show ${tail.length} more`);
        more = el('div', { class: 'more', id }, el('div', {}, bulletList(tail)));
        toggle = el('button', {
          class: 'toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': id,
          onclick: () => {
            const open = more.classList.toggle('open');
            toggle.setAttribute('aria-expanded', String(open));
            label.textContent = open ? 'Show less' : `Show ${tail.length} more`;
          },
        }, label, icon(CHEVRON, 14));
      }

      return el('article', { class: `job reveal${current ? ' current' : ''}`, style: `--d:${Math.min(i, 3) * 0.06}s` },
        el('div', { class: 'when' }, el('b', {}, j.company), period(j.start, j.end), j.location && el('span', { class: 'loc' }, j.location)),
        el('div', { class: 'rail', 'aria-hidden': 'true' }, el('i')),
        el('div', { class: 'card spot' },
          el('div', { class: 'job-head' },
            el('h3', {}, j.title),
            current && el('span', { class: 'badge' }, 'Current'),
            j.type === 'activity' && el('span', { class: 'badge alt' }, 'Beyond code')),
          bulletList(head), more, toggle,
          (j.tags || []).length ? el('ul', { class: 'tags' }, j.tags.map((t) => el('li', {}, t))) : null));
    }));
  }

  const bulletList = (items) => el('ul', { class: 'bul' }, items.map((t) => el('li', {}, t)));

  function renderSkills(p) {
    $('#skillsGrid').replaceChildren(...(p.skills || []).map((g, i) =>
      el('article', { class: 'card spot reveal', style: `--d:${(i % 3) * 0.07}s` },
        el('div', { class: 'card-top' }, el('span', { class: 'idx' }, String(i + 1).padStart(2, '0')), el('span', { class: 'count' }, `${g.items.length} items`)),
        el('h3', { class: 'h3' }, g.group),
        el('ul', { class: 'chips' }, g.items.map((s) => el('li', {}, s))))));
  }

  const repoName = (url) => (url || '').split('/').filter(Boolean).pop();
  // "BlockStore" -> "BS", "my-cool-app" -> "MC"
  const monogram = (name) => {
    const caps = name.match(/[A-Z0-9]/g) || [];
    if (caps.length >= 2) return caps.slice(0, 2).join('');
    const words = name.split(/[\s_-]+/).filter(Boolean);
    return (words.length > 1 ? words.slice(0, 2).map((w) => w[0]).join('') : name.slice(0, 2)).toUpperCase();
  };

  function renderProjects(items) {
    const grid = $('#projectsGrid');
    if (!items.length) { grid.replaceChildren(el('p', { class: 'notice' }, 'Projects are on the way. Meanwhile, see my GitHub.')); return; }
    grid.replaceChildren(...items.map((pr, i) => {
      const featured = i === 0;
      const buttons = el('div', { class: 'btns' },
        pr.demo && el('a', { class: 'btn btn-primary btn-sm', href: pr.demo, ...external }, 'Live demo', icon(ARROW, 14)),
        pr.repo && el('a', { class: 'btn btn-ghost btn-sm', href: pr.repo, ...external }, 'Source', icon(ARROW, 14)));
      const meta = (pr.language || pr.stars != null) && el('div', { class: 'meta' },
        pr.language && el('span', { class: 'lang' }, el('i'), pr.language),
        pr.stars != null && el('span', {}, `★ ${pr.stars}`));
      const body = [
        el('span', { class: 'kind' }, pr.kind || pr.language || 'Repository'),
        el('h3', { class: 'h3' }, pr.name),
        el('p', {}, pr.description || 'No description yet.'),
        (pr.tags || []).length ? el('ul', { class: 'tags' }, pr.tags.map((t) => el('li', {}, t))) : null,
        meta, buttons,
      ];
      if (featured) {
        return el('article', { class: 'card spot project featured reveal' },
          el('div', { class: 'body' }, body),
          el('div', { class: 'art', 'aria-hidden': 'true' }, el('span', {}, monogram(pr.name))));
      }
      return el('article', { class: 'card spot project reveal', style: `--d:${(i % 3) * 0.07}s` }, body);
    }));
    observeReveals();
  }

  async function liveRepos(user) {
    const key = `gh:${user}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (cached && Date.now() - cached.t < 3.6e6) return cached.d;
    } catch (e) { /* ignore */ }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=updated`, { signal: ctl.signal, headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()).filter((r) => !r.fork).map((r) => ({
        name: r.name, description: r.description, language: r.language, stars: r.stargazers_count,
        repo: r.html_url, demo: r.homepage || null, tags: r.topics || [],
      }));
      try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: data })); } catch (e) { /* ignore */ }
      return data;
    } catch (e) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  async function projects(p) {
    const curated = p.projects || [];
    renderProjects(curated);
    const gh = p.github || {};
    if (!gh.username) return;
    const live = await liveRepos(gh.username);
    if (!live.length) return;
    const skip = new Set((gh.exclude || []).map((n) => n.toLowerCase()));
    const known = new Set(curated.map((c) => repoName(c.repo)?.toLowerCase()));
    const merged = curated.map((c) => {
      const match = live.find((r) => r.name.toLowerCase() === repoName(c.repo)?.toLowerCase());
      return match ? { ...c, stars: match.stars, language: match.language } : c;
    });
    live.filter((r) => !skip.has(r.name.toLowerCase()) && !known.has(r.name.toLowerCase())).forEach((r) => merged.push(r));
    renderProjects(merged);
  }

  function renderEducation(p) {
    const grid = $('#eduGrid');
    const edu = (p.education || []).map((e) =>
      el('article', { class: 'card spot reveal' },
        el('span', { class: 'label' }, 'Education'),
        el('h3', {}, e.degree),
        el('p', { class: 'edu-school' }, e.school),
        period(e.start, e.end) && el('p', { class: 'edu-when' }, period(e.start, e.end)),
        (e.highlights || []).length ? bulletList(e.highlights) : null));

    const certs = p.certifications || [];
    const certCard = certs.length && el('article', { class: 'card spot reveal', style: '--d:.07s' },
      el('span', { class: 'label' }, 'Certifications'),
      el('div', { class: 'certs' }, certs.map((c) => {
        const inner = [
          el('span', { class: 'mono', 'aria-hidden': 'true' }, c.issuer.charAt(0)),
          el('span', {}, el('b', {}, c.title), el('small', {}, c.issuer)),
          c.url ? icon(ARROW, 16) : null,
        ];
        return c.url ? el('a', { class: 'cert', href: c.url, ...external }, inner) : el('div', { class: 'cert' }, inner);
      })));
    grid.replaceChildren(...edu, certCard || '');
  }

  function renderContact(p) {
    const b = p.basics;
    const mail = $('#mailBtn');
    const copy = $('#copyMail');
    if (b.email) {
      mail.href = `mailto:${b.email}`;
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(b.email); toast('Email copied to clipboard'); }
        catch (e) { toast(b.email); }
      });
    } else {
      mail.remove();
      copy.remove();
    }
    if (b.resume) {
      $('.cta-card .cta').append(el('a', { class: 'btn btn-ghost', href: b.resume, ...external }, 'Résumé', icon(ARROW, 14)));
    }
    const links = b.links || {};
    const items = [
      links.linkedin && ['LinkedIn', links.linkedin],
      links.github && ['GitHub', links.github],
      b.email && ['Email', `mailto:${b.email}`],
    ].filter(Boolean);
    $('#social').replaceChildren(...items.map(([label, href]) =>
      el('li', {}, el('a', { href, ...(href.startsWith('http') ? external : {}) }, label, icon(ARROW, 14)))));

    $('#footName').textContent = b.name;
    $('#year').textContent = new Date().getFullYear();
  }

  /* ---------- behaviour ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  function countUp(node, to, suffix = '') {
    if (reduceMotion || to === 0) { node.textContent = `${to}${suffix}`; return; }
    const start = performance.now();
    const dur = 1200;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      node.textContent = `${Math.round(to * (1 - Math.pow(1 - k, 3)))}${suffix}`;
      if (k < 1) requestAnimationFrame(step);
    };
    node.textContent = `0${suffix}`;
    requestAnimationFrame(step);
  }

  function onceVisible(node, fn) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
    }, { threshold: 0.4 });
    io.observe(node);
  }

  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  const observeReveals = () => $$('.reveal:not(.in)').forEach((n) => revealIO.observe(n));

  function initScrollEffects() {
    const bar = root;
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
      ticking = false;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();

    const links = new Map($$('.links a').map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.removeAttribute('aria-current'));
        links.get(e.target.id)?.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  function initPointer() {
    let raf = 0;
    document.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        root.style.setProperty('--cx', `${e.clientX}px`);
        root.style.setProperty('--cy', `${e.clientY}px`);
        const card = e.target.closest?.('.spot');
        if (card) {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - r.left}px`);
          card.style.setProperty('--my', `${e.clientY - r.top}px`);
        }
      });
    }, { passive: true });
  }

  function initMenu() {
    const btn = $('#menuBtn');
    const menu = $('#menu');
    const set = (open) => {
      menu.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    btn.addEventListener('click', () => set(!menu.classList.contains('open')));
    menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  }

  /* ---------- boot ---------- */
  async function boot() {
    initTheme();
    initMenu();
    initPointer();

    let profile;
    try {
      const res = await fetch('data/profile.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      profile = await res.json();
    } catch (err) {
      $('#main').prepend(el('div', { class: 'notice' },
        'Could not load ', el('code', {}, 'data/profile.json'), '. If you opened index.html directly from disk, run ', el('code', {}, 'npm run dev'), ' and visit http://localhost:5173 instead.'));
      observeReveals();
      return;
    }

    renderHero(profile);
    renderAbout(profile);
    renderExperience(profile);
    renderSkills(profile);
    renderEducation(profile);
    renderContact(profile);
    observeReveals();
    initScrollEffects();
    projects(profile);
  }

  boot();
})();
