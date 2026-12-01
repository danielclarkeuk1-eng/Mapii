// Mapii Figma plugin.
// Reads a Mapii map bundle (map.json plus screenshots) and builds a
// current-state map: cover, flow overview, page inventory and one annotated
// board per screen. Screenshots are flat images; annotations sit on their own
// layer so they can be hidden, moved or edited.

figma.showUI(__html__, { width: 340, height: 500, themeColors: false });

var COLOURS = {
  ink: '#16213A', muted: '#5C6478', faint: '#8A91A3', line: '#E2E5EC', paper: '#F4F5F9', white: '#FFFFFF',
  accent: '#3D4EE0', accentSoft: '#E8EAFD', message: '#0E7490', messageSoft: '#E0F2F6',
  flag: '#B45309', flagSoft: '#FEF3C7', state: '#7C3AED', stateSoft: '#EFE7FD'
};
var FONT = 'Inter';
var STYLES = { regular: 'Regular', medium: 'Medium', semibold: 'Semi Bold', bold: 'Bold' };
var VIEWPORT_LABEL = { desktop: 'Desktop', mobile: 'Mobile' };

function rgb(hex) {
  var h = hex.replace('#', '');
  return { r: parseInt(h.slice(0, 2), 16) / 255, g: parseInt(h.slice(2, 4), 16) / 255, b: parseInt(h.slice(4, 6), 16) / 255 };
}
function solid(hex, opacity) {
  return [{ type: 'SOLID', color: rgb(hex), opacity: opacity === undefined ? 1 : opacity }];
}
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
function progress(text) { figma.ui.postMessage({ type: 'progress', text: text }); }

function makeFrame(parent, name, x, y, w, h, fill) {
  var f = figma.createFrame();
  f.name = name;
  f.x = x; f.y = y;
  f.resize(Math.max(1, w), Math.max(1, h));
  f.fills = fill ? solid(fill) : [];
  f.clipsContent = false;
  if (parent) parent.appendChild(f);
  return f;
}
function makeRect(parent, name, x, y, w, h, fill, radius) {
  var r = figma.createRectangle();
  r.name = name;
  r.x = x; r.y = y;
  r.resize(Math.max(1, w), Math.max(1, h));
  r.fills = fill ? solid(fill) : [];
  if (radius) r.cornerRadius = radius;
  parent.appendChild(r);
  return r;
}
// Text with a fixed width wraps and grows in height; without a width it hugs.
function makeText(parent, str, opts) {
  var t = figma.createText();
  t.fontName = { family: FONT, style: STYLES[opts.weight || 'regular'] };
  t.fontSize = opts.size || 14;
  t.characters = String(str === undefined || str === null ? '' : str);
  t.fills = solid(opts.color || COLOURS.ink);
  if (opts.lineHeight) t.lineHeight = { value: opts.lineHeight, unit: 'PIXELS' };
  if (opts.upper) { t.textCase = 'UPPER'; t.letterSpacing = { value: 6, unit: 'PERCENT' }; }
  if (opts.align) t.textAlignHorizontal = opts.align;
  if (opts.width) { t.resize(opts.width, t.height); t.textAutoResize = 'HEIGHT'; } else { t.textAutoResize = 'WIDTH_AND_HEIGHT'; }
  t.x = opts.x || 0; t.y = opts.y || 0;
  t.name = opts.name || String(str).slice(0, 40);
  parent.appendChild(t);
  return t;
}
function badge(parent, n, x, y, colour, size) {
  size = size || 26;
  var g = makeFrame(parent, 'Marker ' + n, x, y, size, size, null);
  var e = figma.createEllipse();
  e.name = 'Badge';
  e.resize(size, size);
  e.fills = solid(colour);
  e.strokes = solid(COLOURS.white);
  e.strokeWeight = 2;
  g.appendChild(e);
  var t = makeText(g, String(n), { size: n > 99 ? 10 : 12, weight: 'bold', color: COLOURS.white, width: size, align: 'CENTER', name: 'Number' });
  t.y = Math.round((size - t.height) / 2);
  return g;
}
async function arrow(parent, x1, y1, x2, y2, colour) {
  var v = figma.createVector();
  v.name = 'Connector';
  v.strokes = solid(colour || COLOURS.faint);
  v.strokeWeight = 2;
  parent.appendChild(v);
  var network = {
    vertices: [{ x: 0, y: 0 }, { x: x2 - x1, y: y2 - y1, strokeCap: 'ARROW_LINES' }],
    segments: [{ start: 0, end: 1 }],
    regions: []
  };
  if (v.setVectorNetworkAsync) await v.setVectorNetworkAsync(network); else v.vectorNetwork = network;
  v.x = x1; v.y = y1;
  return v;
}

function markerColour(m) {
  if (m.flags && m.flags.length) return COLOURS.flag;
  if (m.kind === 'message') return COLOURS.message;
  return COLOURS.accent;
}
function screenTitle(map, s) {
  return map.journey.name + ' › ' + s.stage + ' › ' + s.name + ' · ' + VIEWPORT_LABEL[s.viewport];
}
function byId(map) {
  var o = {};
  map.screens.forEach(function (s) { o[s.id] = s; });
  return o;
}
function shortDate(iso) {
  var d = new Date(iso);
  var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return d.getUTCDate() + ' ' + months[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
}

// ---------------------------------------------------------------- images
var imageCache = {};
function imageFill(bundle, file) {
  if (!imageCache[file]) {
    var b64 = bundle.images && bundle.images[file];
    if (!b64) return solid(COLOURS.line);
    imageCache[file] = figma.createImage(figma.base64Decode(b64)).hash;
  }
  return [{ type: 'IMAGE', imageHash: imageCache[file], scaleMode: 'FILL' }];
}

// ---------------------------------------------------------------- cover
function buildCover(map, screens, x, y) {
  var W = 1440, P = 96;
  var f = makeFrame(figma.currentPage, 'Cover', x, y, W, 900, COLOURS.ink);
  f.clipsContent = true;
  makeText(f, 'Mapii · Current-state map', { size: 16, weight: 'semibold', color: '#A9B1FF', x: P, y: P, upper: true });
  var title = makeText(f, map.product.name, { size: 88, weight: 'bold', color: COLOURS.white, x: P, y: P + 48, width: W - 2 * P });
  var sub = makeText(f, map.journey.name + ': ' + map.journey.goal, { size: 28, color: '#D5D9E6', x: P, y: title.y + title.height + 16, width: 1000, lineHeight: 38 });

  var pages = screens.filter(function (s) { return s.kind === 'page'; });
  var states = screens.filter(function (s) { return s.kind === 'state'; });
  var notes = 0, flags = 0, tests = 0;
  screens.forEach(function (s) {
    notes += s.markers.length; tests += s.tests.length; flags += s.flags.length;
    s.markers.forEach(function (m) { flags += m.flags.length; });
  });
  var stats = [[pages.length, 'pages'], [states.length, 'states'], [notes, 'notes'], [tests, 'edge cases tested'], [flags, 'flags']];
  var sx = P, sy = sub.y + sub.height + 72;
  stats.forEach(function (st) {
    var n = makeText(f, String(st[0]), { size: 56, weight: 'bold', color: COLOURS.white, x: sx, y: sy });
    makeText(f, st[1], { size: 16, color: '#A3AABD', x: sx, y: sy + n.height + 4 });
    sx += 230;
  });

  var my = sy + 180;
  var meta = [
    ['Captured', shortDate(map.capturedAt)],
    ['Product', map.product.url],
    ['Sector', map.product.sector || ''],
    ['Viewports', Object.keys(map.viewports).map(function (v) { return VIEWPORT_LABEL[v] + ' ' + map.viewports[v].width + ' px'; }).join(' · ')],
    ['Method', map.method.capture + ' ' + map.method.structure],
    ['Flags', map.method.flags]
  ];
  meta.forEach(function (row) {
    makeText(f, row[0], { size: 14, weight: 'semibold', color: '#A3AABD', x: P, y: my, upper: true });
    var v = makeText(f, row[1], { size: 16, color: COLOURS.white, x: P + 180, y: my, width: 960, lineHeight: 24 });
    my += Math.max(28, v.height) + 14;
  });

  // Legend
  var lx = W - P - 300, ly = P;
  makeText(f, 'Legend', { size: 14, weight: 'semibold', color: '#A3AABD', x: lx, y: ly, upper: true });
  [[COLOURS.accent, 'Element note'], [COLOURS.message, 'Message shown'], [COLOURS.flag, 'Flag to review'], [COLOURS.state, 'State or edge case']].forEach(function (l, i) {
    badge(f, i + 1, lx, ly + 36 + i * 40, l[0]);
    makeText(f, l[1], { size: 16, color: COLOURS.white, x: lx + 40, y: ly + 39 + i * 40 });
  });
  f.resize(W, Math.max(900, my + P));
  return f;
}

// ---------------------------------------------------------------- overview
async function buildOverview(map, screens, viewports, x, y) {
  var P = 80;
  var f = makeFrame(figma.currentPage, 'Flow overview', x, y, 400, 400, COLOURS.paper);
  makeText(f, 'Flow overview', { size: 40, weight: 'bold', x: P, y: P });
  makeText(f, map.journey.name + ' · ' + map.stages.length + ' stages · pages in order, with the action that moves the user on', { size: 18, color: COLOURS.muted, x: P, y: P + 56 });
  var ids = byId(map);
  var cy = P + 140, maxX = 1200;
  for (var vi = 0; vi < viewports.length; vi++) {
    var vp = viewports[vi];
    var pages = screens.filter(function (s) { return s.viewport === vp && s.kind === 'page'; });
    if (!pages.length) continue;
    makeText(f, VIEWPORT_LABEL[vp] + ' · ' + map.viewports[vp].width + ' px', { size: 14, weight: 'semibold', color: COLOURS.muted, x: P, y: cy, upper: true });
    cy += 36;
    var tw = vp === 'desktop' ? 360 : 180, th = vp === 'desktop' ? 260 : 360, gap = 160;
    var cx = P, rowH = 0;
    for (var i = 0; i < pages.length; i++) {
      var s = pages[i];
      var card = makeFrame(f, (i + 1) + '. ' + s.stage + ' › ' + s.name, cx, cy, tw, th, COLOURS.white);
      card.clipsContent = true;
      card.cornerRadius = 8;
      card.strokes = solid(COLOURS.line);
      var scale = tw / s.image.cssWidth;
      var img = makeRect(card, 'Screenshot', 0, 0, tw, s.image.cssHeight * scale, null);
      img.fills = imageFill(map, s.image.file);
      var label = makeText(f, (i + 1) + '  ' + s.stage, { size: 18, weight: 'semibold', x: cx, y: cy + th + 16 });
      var nm = makeText(f, s.name, { size: 15, color: COLOURS.muted, x: cx, y: label.y + label.height + 2, width: tw });
      var st = screens.filter(function (o) { return o.parent === s.id; });
      var bottom = nm.y + nm.height;
      if (st.length) {
        var stText = makeText(f, '+ ' + st.length + (st.length === 1 ? ' state: ' : ' states: ') + st.map(function (o) { return o.name; }).join('; '),
          { size: 13, color: COLOURS.state, x: cx, y: bottom + 8, width: tw, lineHeight: 18 });
        bottom = stText.y + stText.height;
      }
      rowH = Math.max(rowH, bottom - cy);
      var t = map.transitions.filter(function (tr) { return tr.from === s.id; })[0];
      if (t && i < pages.length - 1) {
        var ax = cx + tw + 16, ay = cy + th / 2;
        await arrow(f, ax, ay, ax + gap - 32, ay, COLOURS.ink);
        makeText(f, t.trigger, { size: 13, weight: 'medium', color: COLOURS.ink, x: ax, y: ay - 52, width: gap - 32, lineHeight: 17, align: 'CENTER' });
      }
      cx += tw + gap;
    }
    maxX = Math.max(maxX, cx - gap + P);
    cy += rowH + 80;
  }
  f.resize(maxX, cy + P - 40);
  return f;
}

// ---------------------------------------------------------------- inventory
function buildInventory(map, screens, x, y) {
  var P = 80;
  var cols = [['#', 48], ['Viewport', 110], ['Stage', 120], ['Screen', 280], ['Type', 90], ['Path', 190], ['Elements', 100], ['Inputs', 80], ['Actions', 80], ['Tests', 70], ['Flags', 70]];
  var W = P * 2 + cols.reduce(function (a, c) { return a + c[1]; }, 0);
  var f = makeFrame(figma.currentPage, 'Page inventory', x, y, W, 400, COLOURS.white);
  makeText(f, 'Page inventory', { size: 40, weight: 'bold', x: P, y: P });
  makeText(f, screens.length + ' screens captured. Counts come from the page structure at capture time.', { size: 18, color: COLOURS.muted, x: P, y: P + 56 });
  var ty = P + 130;
  var cx = P;
  makeRect(f, 'Header row', P - 12, ty - 10, W - 2 * P + 24, 40, COLOURS.paper, 6);
  cols.forEach(function (c) { makeText(f, c[0], { size: 13, weight: 'semibold', color: COLOURS.muted, x: cx, y: ty, upper: true }); cx += c[1]; });
  ty += 44;
  screens.forEach(function (s, i) {
    var flags = s.flags.length + s.markers.reduce(function (a, m) { return a + m.flags.length; }, 0);
    var row = [String(i + 1), VIEWPORT_LABEL[s.viewport], s.stage, s.name, s.kind === 'page' ? 'Page' : 'State', s.path,
      String(s.counts.interactive), String(s.counts.inputs), String(s.counts.actions), String(s.tests.length), String(flags)];
    cx = P;
    var h = 0;
    row.forEach(function (val, ci) {
      var t = makeText(f, val, { size: 14, weight: ci === 3 ? 'medium' : 'regular', color: ci === 4 && s.kind === 'state' ? COLOURS.state : (ci === 10 && flags ? COLOURS.flag : COLOURS.ink), x: cx, y: ty, width: cols[ci][1] - 12 });
      h = Math.max(h, t.height);
      cx += cols[ci][1];
    });
    ty += h + 12;
    makeRect(f, 'Row line', P - 12, ty - 6, W - 2 * P + 24, 1, COLOURS.line);
    ty += 6;
  });
  f.resize(W, ty + P);
  return f;
}

// ---------------------------------------------------------------- screen board
function section(panel, title, y, width) {
  var t = makeText(panel, title, { size: 13, weight: 'semibold', color: COLOURS.muted, x: 32, y: y, upper: true, width: width });
  return t.y + t.height + 12;
}

function buildBoard(map, s, x, y) {
  var P = 48, HEADER = 150;
  var NOTES_W = s.viewport === 'mobile' ? 400 : 560; // narrower panel beside the 390 px phone screens
  var ids = byId(map);
  var shotW = s.image.cssWidth, shotH = s.image.cssHeight;
  var board = makeFrame(figma.currentPage, screenTitle(map, s), x, y, P * 3 + shotW + NOTES_W, HEADER + shotH + P, COLOURS.paper);
  board.cornerRadius = 12;

  // Header
  var isState = s.kind === 'state';
  makeText(board, s.stage + (isState ? ' · State' : ' · Page'), { size: 14, weight: 'semibold', color: isState ? COLOURS.state : COLOURS.accent, x: P, y: P - 8, upper: true, name: 'Stage' });
  makeText(board, s.name, { size: 36, weight: 'bold', x: P, y: P + 16, name: 'Screen name' });
  makeText(board, s.path + '  ·  ' + VIEWPORT_LABEL[s.viewport] + ' ' + map.viewports[s.viewport].width + ' px  ·  ' + s.title, { size: 15, color: COLOURS.muted, x: P, y: P + 68, name: 'Meta' });

  // Screenshot
  var shot = makeRect(board, 'Screenshot', P, HEADER, shotW, shotH, null);
  shot.fills = imageFill(map, s.image.file);
  shot.strokes = solid(COLOURS.line);
  shot.strokeWeight = 1;
  shot.effects = [{ type: 'DROP_SHADOW', color: { r: 0.09, g: 0.13, b: 0.23, a: 0.08 }, offset: { x: 0, y: 4 }, radius: 16, spread: 0, visible: true, blendMode: 'NORMAL' }];

  // Annotations layer: outlines and numbered badges over the screenshot
  var layer = makeFrame(board, 'Annotations', P, HEADER, shotW, shotH, null);
  var shown = s.markers.filter(function (m) { return !isState || m.changed !== false; });
  shown.forEach(function (m) {
    var col = isState && m.kind !== 'message' && !(m.flags && m.flags.length) ? COLOURS.state : markerColour(m);
    var b = m.box;
    var g = makeFrame(layer, 'Note ' + m.n + ' · ' + (m.name || m.role).slice(0, 40), b.x, b.y, Math.max(b.w, 4), Math.max(b.h, 4), null);
    var outline = makeRect(g, 'Outline', 0, 0, Math.max(b.w, 4), Math.max(b.h, 4), null, 4);
    outline.strokes = solid(col);
    outline.strokeWeight = 2;
    outline.dashPattern = m.kind === 'group' ? [6, 4] : [];
    badge(g, m.n, -13, -13, col);
  });

  // Notes panel
  var nx = P * 2 + shotW, panel = makeFrame(board, 'Notes', nx, HEADER, NOTES_W, 200, COLOURS.white);
  panel.cornerRadius = 10;
  var inner = NOTES_W - 64, cy = 28;

  cy = section(panel, 'About this screen', cy, inner);
  var d = makeText(panel, s.description || s.title, { size: 15, lineHeight: 22, x: 32, y: cy, width: inner });
  cy = d.y + d.height + 10;
  var arrive = map.transitions.filter(function (t) { return t.to === s.id; })[0];
  var how = isState ? 'A state of ' + (ids[s.parent] ? ids[s.parent].name : 'the previous page') + '. ' + stateCause(s, ids) :
    (arrive ? 'Reached from ' + (ids[arrive.from] ? ids[arrive.from].stage + ' › ' + ids[arrive.from].name : arrive.from) + ' by "' + arrive.trigger + '".' : 'Entry point of the journey.');
  var hw = makeText(panel, how, { size: 14, color: COLOURS.muted, lineHeight: 20, x: 32, y: cy, width: inner });
  cy = hw.y + hw.height + 28;

  cy = section(panel, isState ? 'What changed (' + shown.length + ')' : 'Elements and behaviour (' + shown.length + ')', cy, inner);
  if (!shown.length) {
    var none = makeText(panel, 'No new elements compared with the page.', { size: 14, color: COLOURS.muted, x: 32, y: cy, width: inner });
    cy = none.y + none.height + 12;
  }
  shown.forEach(function (m) {
    var col = isState && m.kind !== 'message' && !(m.flags && m.flags.length) ? COLOURS.state : markerColour(m);
    badge(panel, m.n, 32, cy - 2, col, 24);
    var t = makeText(panel, m.note, { size: 14, lineHeight: 20, x: 68, y: cy, width: inner - 36, name: 'Note ' + m.n });
    cy = t.y + t.height + 6;
    (m.flags || []).forEach(function (fl) {
      var ft = makeText(panel, 'Flag · ' + fl.text + ' (' + fl.rule + ')', { size: 13, lineHeight: 18, color: COLOURS.flag, x: 68, y: cy, width: inner - 36 });
      cy = ft.y + ft.height + 6;
    });
    cy += 8;
  });

  if (s.tests.length) {
    cy += 16;
    cy = section(panel, 'Edge cases tested', cy, inner);
    s.tests.forEach(function (te) {
      var box = makeFrame(panel, 'Test · ' + te.what, 32, cy, inner, 40, COLOURS.stateSoft);
      box.cornerRadius = 8;
      var a = makeText(box, te.what, { size: 14, weight: 'semibold', x: 16, y: 12, width: inner - 32 });
      var by = a.y + a.height + 6;
      if (te.expected) { var e = makeText(box, 'Expected: ' + te.expected, { size: 13, lineHeight: 18, color: COLOURS.muted, x: 16, y: by, width: inner - 32 }); by = e.y + e.height + 4; }
      var o = makeText(box, 'Observed: ' + te.observed.join('; '), { size: 13, lineHeight: 18, x: 16, y: by, width: inner - 32 });
      box.resize(inner, o.y + o.height + 12);
      cy += box.height + 10;
    });
  }

  if (s.flags.length) {
    cy += 16;
    cy = section(panel, 'Screen flags', cy, inner);
    s.flags.forEach(function (fl) {
      var ft = makeText(panel, fl.text + ' (' + fl.rule + ')', { size: 14, lineHeight: 20, color: COLOURS.flag, x: 32, y: cy, width: inner });
      cy = ft.y + ft.height + 8;
    });
  }

  var out = map.transitions.filter(function (t) { return t.from === s.id; });
  if (out.length && !isState) {
    cy += 16;
    cy = section(panel, 'Leads to', cy, inner);
    out.forEach(function (t) {
      var to = ids[t.to];
      var lt = makeText(panel, '"' + t.trigger + '" opens ' + (to ? to.stage + ' › ' + to.name : t.to) + '.', { size: 14, lineHeight: 20, x: 32, y: cy, width: inner });
      cy = lt.y + lt.height + 8;
    });
  }
  panel.resize(NOTES_W, cy + 20);
  board.resize(P * 3 + shotW + NOTES_W, HEADER + Math.max(shotH, panel.height) + P);
  return board;
}

function stateCause(s, ids) {
  var parent = ids[s.parent];
  if (!parent) return '';
  var acts = (parent.actions || []);
  var names = acts.map(function (a) { return a.verb + ' "' + a.target + '"' + (a.value ? ' (' + a.value + ')' : ''); });
  return s.description ? '' : (names.length ? 'After: ' + names.join(', ') + '.' : '');
}

// ---------------------------------------------------------------- main
async function build(bundle, options) {
  progress('Loading fonts…');
  await Promise.all(Object.keys(STYLES).map(function (k) { return figma.loadFontAsync({ family: FONT, style: STYLES[k] }); }));

  var viewports = options.viewports && options.viewports.length ? options.viewports : Object.keys(bundle.viewports);
  var screens = bundle.screens.filter(function (s) {
    return viewports.indexOf(s.viewport) !== -1 && (options.states || s.kind === 'page');
  });
  if (!screens.length) throw new Error('Nothing to build: no screens match the options chosen.');

  var page = figma.createPage();
  page.name = 'Mapii · ' + bundle.product.name + ' · ' + bundle.journey.name + ' · ' + shortDate(bundle.capturedAt);
  await figma.setCurrentPageAsync(page);

  progress('Building the cover and overview…');
  var cover = buildCover(bundle, screens, 0, 0);
  var overview = await buildOverview(bundle, screens, viewports, cover.width + 200, 0);
  var inventory = buildInventory(bundle, screens, overview.x + overview.width + 200, 0);
  var top = [cover, overview, inventory];
  var rowY = Math.max(cover.height, overview.height, inventory.height) + 400;
  var built = 0;

  for (var vi = 0; vi < viewports.length; vi++) {
    var vp = viewports[vi];
    var vScreens = screens.filter(function (s) { return s.viewport === vp; });
    if (!vScreens.length) continue;
    var heading = makeText(figma.currentPage, VIEWPORT_LABEL[vp] + ' · ' + bundle.viewports[vp].width + ' px', { size: 72, weight: 'bold', x: 0, y: rowY, name: VIEWPORT_LABEL[vp] + ' heading' });
    rowY += heading.height + 80;
    var colX = 0, rowH = 0;
    var pages = vScreens.filter(function (s) { return s.kind === 'page'; });
    for (var i = 0; i < pages.length; i++) {
      var p = pages[i];
      progress('Building ' + VIEWPORT_LABEL[vp].toLowerCase() + ' screens: ' + p.stage + '…');
      var colY = rowY;
      var board = buildBoard(bundle, p, colX, colY);
      var colW = board.width;
      colY += board.height + 120;
      built++;
      await tick();
      var states = vScreens.filter(function (s) { return s.parent === p.id; });
      for (var j = 0; j < states.length; j++) {
        var sb = buildBoard(bundle, states[j], colX, colY);
        colW = Math.max(colW, sb.width);
        colY += sb.height + 120;
        built++;
        await tick();
      }
      rowH = Math.max(rowH, colY - rowY);
      colX += colW + 200;
    }
    rowY += rowH + 400;
  }

  figma.viewport.scrollAndZoomIntoView(top);
  return built;
}

figma.ui.onmessage = async function (msg) {
  if (msg.type !== 'build') return;
  try {
    var n = await build(msg.bundle, msg.options || {});
    var text = 'Built ' + n + ' screen boards on a new page.';
    figma.ui.postMessage({ type: 'done', text: text });
    figma.notify('Mapii: ' + text);
  } catch (err) {
    figma.ui.postMessage({ type: 'error', text: 'Mapii could not finish: ' + (err && err.message ? err.message : String(err)) });
  }
};
