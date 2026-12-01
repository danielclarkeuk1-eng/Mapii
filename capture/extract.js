// Mapii page extractor. Runs inside the page and returns a plain description
// of what is on screen: interactive elements, headings, alerts, images and
// landmarks, each with its position on the full-page screenshot.
() => {
  const sx = window.scrollX, sy = window.scrollY;
  const INTERACTIVE = [
    'a[href]', 'button', 'input:not([type=hidden])', 'select', 'textarea', 'summary',
    '[role=button]', '[role=link]', '[role=checkbox]', '[role=radio]', '[role=switch]',
    '[role=tab]', '[role=menuitem]', '[role=option]', '[role=slider]', '[role=combobox]',
    'iframe', '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false;
    // Inside a closed <details>, only the summary is shown
    const det = el.closest('details:not([open])');
    if (det && !el.closest('summary')) return false;
    // Hidden by a collapsed or clipped ancestor (eg an accordion with max-height: 0)
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (/(hidden|clip|auto|scroll)/.test(ps.overflow + ps.overflowX + ps.overflowY)) {
        const pr = p.getBoundingClientRect();
        if (r.bottom <= pr.top + 1 || r.top >= pr.bottom - 1 || r.right <= pr.left + 1 || r.left >= pr.right - 1) return false;
      }
    }
    return true;
  };
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.left + sx), y: Math.round(r.top + sy), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  // Label text without the text of any control inside the label (eg a select's options)
  // Label text without the text of controls inside it (eg a select's options).
  // Uses the live element so line breaks between blocks are kept, then takes the
  // first line, which is the label itself rather than any description under it.
  const textOf = (node) => {
    // Card-style choices (a tick box or option wrapped round a title and description) use the title
    const choice = node.querySelector('input[type=checkbox],input[type=radio]');
    const strong = choice && node.querySelector('strong,b,h2,h3,h4');
    if (strong && clean(strong.innerText)) return clean(strong.innerText);
    let t = node.innerText || '';
    node.querySelectorAll('select,textarea').forEach(c => { t = t.replace(c.innerText || '', ' '); });
    const first = t.split('\n').map(clean).filter(Boolean)[0] || '';
    return first;
  };
  const labelText = (el) => {
    if (el.getAttribute('aria-label')) return clean(el.getAttribute('aria-label'));
    const by = el.getAttribute('aria-labelledby');
    if (by) return clean(by.split(/\s+/).map(id => document.getElementById(id)?.innerText || '').join(' '));
    if (el.labels && el.labels.length) return clean([...el.labels].map(textOf).join(' '));
    const wrap = el.closest('label');
    if (wrap) return textOf(wrap);
    return '';
  };
  const roleOf = (el) => {
    const explicit = el.getAttribute('role');
    if (explicit) return explicit;
    const tag = el.tagName.toLowerCase();
    if (tag === 'a') return 'link';
    if (tag === 'button' || tag === 'summary') return 'button';
    if (tag === 'select') return el.multiple ? 'listbox' : 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (tag === 'iframe') return 'iframe';
    if (tag === 'input') {
      const t = (el.type || 'text').toLowerCase();
      if (t === 'checkbox') return 'checkbox';
      if (t === 'radio') return 'radio';
      if (t === 'range') return 'slider';
      if (t === 'submit' || t === 'button' || t === 'reset') return 'button';
      if (t === 'file') return 'file upload';
      return 'textbox';
    }
    return 'generic';
  };
  const nameOf = (el, role) => {
    const l = labelText(el);
    if (l) return l;
    if (role === 'iframe') return clean(el.getAttribute('title'));
    if (['button', 'link', 'tab', 'menuitem', 'option'].includes(role)) {
      const t = clean(el.innerText || el.value);
      if (t) return t;
      const img = el.querySelector('img[alt]');
      if (img) return clean(img.alt);
    }
    return clean(el.getAttribute('title') || el.getAttribute('placeholder') || '');
  };
  // Short names that look like dates or numbers are grouped (calendar days,
  // pagination) so a screen is not covered in sixty markers.
  const groupable = (name) => /^\d{1,2}$|^\d{4}-\d{2}-\d{2}$|^(mon|tue|wed|thu|fri|sat|sun)/i.test(name);

  const seen = new Set();
  const elements = [];
  for (const el of document.querySelectorAll(INTERACTIVE)) {
    if (seen.has(el) || !visible(el)) continue;
    // Skip elements nested inside another interactive element (eg a span in a button)
    if (el.parentElement && el.parentElement.closest(INTERACTIVE) && !['input', 'select', 'textarea'].includes(el.tagName.toLowerCase())) continue;
    seen.add(el);
    const role = roleOf(el);
    const name = nameOf(el, role);
    const item = {
      role, name, tag: el.tagName.toLowerCase(),
      type: el.type || null,
      testId: el.getAttribute('data-test-id') || el.getAttribute('data-testid') || null,
      box: box(el),
      disabled: !!(el.disabled || el.getAttribute('aria-disabled') === 'true'),
      required: !!(el.required || el.getAttribute('aria-required') === 'true'),
    };
    if (role === 'checkbox' || role === 'radio' || role === 'switch') item.checked = !!(el.checked || el.getAttribute('aria-checked') === 'true');
    if (role === 'combobox' && el.tagName === 'SELECT') {
      item.options = [...el.options].map(o => clean(o.text)).filter(Boolean);
      item.value = clean(el.options[el.selectedIndex]?.text || '');
    } else if (role === 'slider') {
      item.min = el.min; item.max = el.max; item.step = el.step; item.value = el.value;
    } else if (role === 'textbox') {
      item.value = el.value ? '(filled)' : '';
      item.placeholder = el.placeholder || '';
      item.inputType = el.type || 'text';
      item.autocomplete = el.getAttribute('autocomplete') || '';
    } else if (role === 'link') {
      try { const u = new URL(el.getAttribute('href'), location.href); item.href = u.origin === location.origin ? u.pathname + u.hash : u.href; } catch (e) { item.href = el.getAttribute('href'); }
    }
    // Card context, so repeated names like "Select room" can be told apart
    const card = el.closest('article,li,[class*="card"]');
    const ch = card && card.querySelector('h2,h3,h4,strong');
    if (ch && clean(ch.innerText) && !name.includes(clean(ch.innerText))) item.context = clean(ch.innerText);
    if (el.getAttribute('aria-expanded') !== null) item.expanded = el.getAttribute('aria-expanded') === 'true';
    if (groupable(name)) {
      let g = el.parentElement;
      for (let i = 0; i < 4 && g; i++, g = g.parentElement) {
        if (g.querySelectorAll(el.tagName).length >= 8) break;
      }
      if (g) {
        g.dataset.mapiiGroup = g.dataset.mapiiGroup || String(Math.random()).slice(2, 8);
        item.group = g.dataset.mapiiGroup;
        item.groupBox = box(g);
        item.groupLabel = clean(g.getAttribute('aria-label') || g.closest('[aria-label]')?.getAttribute('aria-label') || '');
      }
    }
    elements.push(item);
  }

  const headings = [...document.querySelectorAll('h1,h2,h3,[role=heading]')].filter(visible)
    .map(h => ({ level: Number(h.tagName[1]) || Number(h.getAttribute('aria-level')) || 2, text: clean(h.innerText), box: box(h) }))
    .filter(h => h.text);
  // Messages. A live region that wraps a whole list (eg "4 rooms match") is
  // reduced to its first line and the top of its box.
  const alerts = [...document.querySelectorAll('[role=alert],[role=status],[aria-live],.error')].filter(visible)
    .map(a => {
      const b = box(a);
      const big = b.h > 120 || a.querySelector(INTERACTIVE);
      const text = big ? clean((a.innerText || '').split('\n').map(clean).filter(Boolean)[0]) : clean(a.innerText);
      if (big) b.h = Math.min(b.h, 36);
      return { text, box: b, role: a.getAttribute('role') || 'error' };
    })
    .filter(a => a.text);
  const images = [...document.querySelectorAll('img')].filter(visible)
    .map(i => ({ alt: i.getAttribute('alt'), box: box(i), decorative: i.getAttribute('alt') === '' }));
  const landmarks = [...document.querySelectorAll('header,nav,main,footer,aside,form,[role=banner],[role=navigation],[role=main],[role=contentinfo],[role=search]')]
    .filter(visible).map(l => ({ tag: l.tagName.toLowerCase(), role: l.getAttribute('role') || '', label: l.getAttribute('aria-label') || '', box: box(l) }));
  const main = document.querySelector('main') || document.body;
  const copy = clean(main.innerText).slice(0, 4000);

  return {
    title: document.title,
    lang: document.documentElement.lang || '',
    page: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight },
    elements, headings, alerts, images, landmarks, copy,
  };
}
