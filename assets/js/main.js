/* Portfolio renderer: every section is built from data/profile.json,
   so updating that file (via `npm run sync`, see README) updates the site. */
(() => {
  'use strict';

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => [...scope.querySelectorAll(sel)];
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const NS = 'http://www.w3.org/2000/svg';
  const THEME_COLORS = { dark: '#0c0c10', light: '#f5f4fa' };
  const DOT_COLORS = ['#8b5cff', '#ff4f9a', '#2fd3a0', '#ffb347', '#4db3ff'];

  // Stroke icons (24x24 grid, Feather-style)
  const ICONS = {
    arrow: ['M7 17L17 7', 'M8 7h9v9'],
    chevron: ['M6 9l6 6 6-6'],
    github: ['M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22'],
    linkedin: ['M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z', 'M2 9h4v12H2z', 'M4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'],
    mail: ['M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z', 'M22 6l-10 7L2 6'],
    instagram: ['M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z', 'M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z', 'M17.5 6.5h.01'],
    youtube: ['M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z', 'M9.75 15.02l5.75-3.27-5.75-3.27z'],
  };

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

  function icon(name, size = 16) {
    const svg = document.createElementNS(NS, 'svg');
    const attrs = { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    for (const [k, v] of Object.entries(attrs)) svg.setAttribute(k, v);
    for (const d of ICONS[name]) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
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
      if (meta) meta.content = THEME_COLORS[theme];
    };
    apply(root.dataset.theme || 'dark');
    $('#theme').addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(next);
      try { localStorage.setItem('theme', next); } catch (e) { /* storage unavailable */ }
    });
  }

  /* ---------- renderers ---------- */
  function socialItems(b) {
    const l = b.links || {};
    return [
      ['LinkedIn', 'linkedin', l.linkedin],
      ['GitHub', 'github', l.github],
      ['Email', 'mail', b.email && `mailto:${b.email}`],
      ['Instagram', 'instagram', l.instagram],
      ['YouTube', 'youtube', l.youtube],
    ].filter((item) => item[2]);
  }

  let orbitItems = [];
  let orbitCount = -1;
  function renderOrbit() {
    const wrap = $('#orbitChips');
    const limit = innerWidth < 720 ? 8 : orbitItems.length;
    if (limit === orbitCount) return;
    orbitCount = limit;
    const list = orbitItems.slice(0, limit);
    // Chips sit on the orbit ring; the arc facing the experience badge (bottom-left) is left free.
    const start = 170;
    const arc = 300;
    wrap.replaceChildren(...list.map((tech, i) => {
      const angle = ((start + ((i + 0.5) * arc) / list.length) * Math.PI) / 180;
      const r = 47 + (i % 2 ? 2.2 : -1.2);
      const x = 50 + r * Math.cos(angle);
      const y = 50 + r * Math.sin(angle);
      return el('span', { class: 'chip-pos', style: `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%` },
        el('span', { class: 'orb', style: `--fd:${(-i * 0.7).toFixed(1)}s;--dot:${DOT_COLORS[i % DOT_COLORS.length]}` }, tech));
    }));
  }

  function renderHero(p) {
    const b = p.basics;
    const [first, ...rest] = b.name.split(' ');
    const parts = (b.location || '').split(',').map((s) => s.trim()).filter(Boolean);
    const values = {
      firstName: first,
      lastName: rest.join(' '),
      label: b.label,
      role: b.role,
      tagline: b.tagline,
      locationShort: parts.length > 1 ? `${parts[0]}, ${parts[parts.length - 1]}` : (parts[0] || ''),
    };
    $$('[data-bind]').forEach((n) => { const v = values[n.dataset.bind]; if (v) n.textContent = v; });

    const img = $('.photo img');
    if (b.avatar) img.src = b.avatar;
    img.alt = `Portrait of ${b.name}`;

    // Experience badge: the one headline number, shown on the portrait.
    const work = p.experience.filter((e) => e.type !== 'activity');
    const firstStart = work.map((e) => e.start).filter(Boolean).sort()[0];
    const years = Math.floor(yearsSince(firstStart));
    const num = $('#xpYears');
    num.textContent = `${years}+`;
    onceVisible($('.xp'), () => countUp(num, years, '+'));

    orbitItems = b.focus || [];
    renderOrbit();

    $('#heroSocial').replaceChildren(...socialItems(b).map(([label, name, href]) =>
      el('li', {}, el('a', { class: 'ico', href, 'aria-label': label, title: label, ...(href.startsWith('http') ? external : {}) }, icon(name, 20)))));
  }

  function renderAbout(p) {
    const b = p.basics;
    $('#aboutText').replaceChildren(...(b.summary || []).map((t) => el('p', {}, t)));

    const current = p.experience.find((e) => !e.end && e.type !== 'activity');
    const edu = (p.education || [])[0];
    const rows = [
      ['Based in', b.location],
      current && ['Currently', `${current.title}, ${current.company}`],
      (b.focus || []).length && ['Focus', b.focus.join(', ')],
      edu && ['Education', `${edu.degree}, ${edu.school}`],
      (b.interests || []).length && ['Beyond code', b.interests.join(', ')],
    ].filter(Boolean);
    $('#facts').replaceChildren(el('dl', {}, rows.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))));
  }

  const bulletList = (items) => el('ul', { class: 'bul' }, items.map((t) => el('li', {}, t)));

  // Consecutive roles at the same company collapse into one card (a career path, not three separate jobs).
  function groupRoles(jobs) {
    const groups = [];
    jobs.forEach((j) => {
      const last = groups[groups.length - 1];
      if (last && last.company === j.company && last.type === (j.type || 'work')) last.roles.push(j);
      else groups.push({ company: j.company, type: j.type || 'work', location: j.location, roles: [j] });
    });
    return groups;
  }

  let uid = 0;
  const roleBody = (j, { open }) => {
    const hl = j.highlights || [];
    // an open role previews two bullets; a role inside the accordion already is the "show more", so it lists everything
    const head = open ? hl.slice(0, 2) : hl;
    const tail = open ? hl.slice(2) : [];
    let more = null;
    let toggle = null;
    if (tail.length) {
      const id = `more-${uid++}`;
      const label = el('span', {}, `Show ${tail.length} more`);
      more = el('div', { class: 'more', id }, el('div', {}, bulletList(tail)));
      toggle = el('button', {
        class: 'toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': id,
        onclick: () => {
          const isOpen = more.classList.toggle('open');
          toggle.setAttribute('aria-expanded', String(isOpen));
          label.textContent = isOpen ? 'Show less' : `Show ${tail.length} more`;
        },
      }, label, icon('chevron', 14));
    }
    return [head.length ? bulletList(head) : null, more, toggle,
      (j.tags || []).length ? el('ul', { class: 'tags' }, j.tags.map((t) => el('li', {}, t))) : null];
  };

  // The newest role is shown open; earlier roles at the same company fold into an accordion.
  const openRole = (j, current, activity) => el('div', { class: 'role' },
    el('div', { class: 'role-head' },
      el('h3', {}, j.title),
      current && el('span', { class: 'badge' }, 'Current'),
      activity && el('span', { class: 'badge alt' }, 'Beyond code'),
      el('span', { class: 'role-when' }, period(j.start, j.end))),
    ...roleBody(j, { open: true }));

  function foldedRole(j) {
    const id = `fold-${uid++}`;
    const panel = el('div', { class: 'more', id }, el('div', {}, ...roleBody(j, { open: false })));
    const head = el('button', {
      class: 'role-head', type: 'button', 'aria-expanded': 'false', 'aria-controls': id,
      onclick: () => {
        const isOpen = panel.classList.toggle('open');
        head.setAttribute('aria-expanded', String(isOpen));
      },
    }, el('span', { class: 'role-title' }, j.title), el('span', { class: 'role-when' }, period(j.start, j.end)), icon('chevron', 16));
    return el('div', { class: 'role' }, head, panel);
  }

  function renderExperience(p) {
    const groups = groupRoles(p.experience || []);
    $('#timeline').replaceChildren(...groups.map((g, i) => {
      const activity = g.type === 'activity';
      const current = !g.roles[0].end && !activity;
      const newest = g.roles[0];
      const oldest = g.roles[g.roles.length - 1];
      const span = period(oldest.start, newest.end);
      return el('article', { class: `job reveal${current ? ' current' : ''}`, style: `--d:${Math.min(i, 3) * 0.06}s` },
        el('div', { class: 'when' },
          el('b', {}, g.company), span,
          g.roles.length > 1 && el('span', { class: 'loc' }, `${g.roles.length} roles`),
          g.location && el('span', { class: 'loc' }, g.location)),
        el('div', { class: 'rail', 'aria-hidden': 'true' }, el('i')),
        el('div', { class: 'card spot' },
          openRole(newest, current, activity),
          ...g.roles.slice(1).map(foldedRole)));
    }));
  }

  function renderSkills(p) {
    $('#skillsGrid').replaceChildren(...(p.skills || []).map((g, i) =>
      el('article', { class: 'card spot tilt reveal', style: `--d:${(i % 3) * 0.07}s` },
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
      const buttons = el('div', { class: 'btns' },
        pr.demo && el('a', { class: 'btn btn-primary btn-sm', href: pr.demo, ...external }, 'Live site', icon('arrow', 14)),
        pr.repo && el('a', { class: 'btn btn-ghost btn-sm', href: pr.repo, ...external }, 'Source code', icon('arrow', 14)));
      const meta = (pr.language || pr.stars != null) && el('div', { class: 'meta' },
        pr.language && el('span', { class: 'lang' }, el('i'), pr.language),
        pr.stars != null && el('span', {}, `★ ${pr.stars}`));
      return el('article', { class: 'card spot tilt project reveal', style: `--d:${(i % 3) * 0.07}s;--a:${135 + i * 55}deg` },
        el('div', { class: 'thumb', 'aria-hidden': 'true' }, el('span', { class: 'kind' }, pr.kind || pr.language || 'Repository'), el('b', {}, monogram(pr.name))),
        el('div', { class: 'body' },
          el('h3', { class: 'h3' }, pr.name),
          el('p', {}, pr.description || 'No description yet.'),
          (pr.tags || []).length ? el('ul', { class: 'tags' }, pr.tags.map((t) => el('li', {}, t))) : null,
          meta, buttons));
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
        period(e.start, e.end) && el('span', { class: 'edu-when' }, period(e.start, e.end)),
        (e.highlights || []).length ? bulletList(e.highlights) : null));

    const certs = p.certifications || [];
    const certCard = certs.length && el('article', { class: 'card spot reveal', style: '--d:.07s' },
      el('span', { class: 'label' }, 'Certifications'),
      el('div', { class: 'certs' }, certs.map((c) => {
        const inner = [
          el('span', { class: 'mono', 'aria-hidden': 'true' }, c.issuer.charAt(0)),
          el('span', {}, el('b', {}, c.title), el('small', {}, c.issuer)),
          c.url ? icon('arrow', 16) : null,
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
      $('.cta-card .cta').append(el('a', { class: 'btn btn-ghost', href: b.resume, ...external }, 'Résumé', icon('arrow', 14)));
    }
    $('#social').replaceChildren(...socialItems(b).map(([label, name, href]) =>
      el('li', {}, el('a', { href, ...(href.startsWith('http') ? external : {}) }, icon(name, 18), label))));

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
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const node = e.target;
      node.classList.add('in');
      revealIO.unobserve(node);
      // once the entrance has finished, hand the transform over to hover/tilt effects
      setTimeout(() => node.classList.add('done'), 1300);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  const observeReveals = () => $$('.reveal:not(.in)').forEach((n) => revealIO.observe(n));

  function initScrollEffects() {
    let ticking = false;
    const bar = $('.progress');
    const update = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
      // back in the hero: no section is active
      if (scrollY < innerHeight * 0.3) $$('.links a[aria-current]').forEach((a) => a.removeAttribute('aria-current'));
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

  // The hero's float / orbit / ring animations only run while the hero is on screen.
  function initStagePause() {
    const stage = $('#stage');
    if (!stage) return;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) stage.removeAttribute('data-paused');
      else stage.setAttribute('data-paused', '');
    }).observe(stage);
  }

  function initPointer() {
    let raf = 0;
    let tiltEl = null;
    // custom properties live on the elements that use them, so a pointer move restyles one node, not the whole page
    const glow = $('.spotlight');
    const resetTilt = (node) => { node.style.setProperty('--rx', '0deg'); node.style.setProperty('--ry', '0deg'); };
    document.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        glow.style.setProperty('--cx', `${e.clientX}px`);
        glow.style.setProperty('--cy', `${e.clientY}px`);

        const card = e.target.closest?.('.spot');
        if (card) {
          const r = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - r.left}px`);
          card.style.setProperty('--my', `${e.clientY - r.top}px`);
        }

        const tilt = canHover && !reduceMotion ? e.target.closest?.('.tilt') : null;
        if (tiltEl && tiltEl !== tilt) resetTilt(tiltEl);
        tiltEl = tilt;
        if (tilt) {
          const r = tilt.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          tilt.style.setProperty('--rx', `${(-py * 6).toFixed(2)}deg`);
          tilt.style.setProperty('--ry', `${(px * 6).toFixed(2)}deg`);
        }
      });
    }, { passive: true });
    document.addEventListener('pointerleave', () => { if (tiltEl) resetTilt(tiltEl); tiltEl = null; });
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
    initStagePause();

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

    let resizeTimer;
    addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(renderOrbit, 150); });
  }

  boot();
})();
