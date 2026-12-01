// Runs the Mapii Figma plugin outside Figma against a minimal stand-in for the
// plugin API, then writes the resulting layer tree to JSON. Used to test the
// plugin without Figma: it catches runtime errors and lets tools/render_tree.py
// draw a preview of the layout.
//   node tools/figma_mock.js examples/haven-pine/mapii-bundle.json /tmp/tree.json
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const [bundlePath, outPath] = process.argv.slice(2);
const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8'));
const code = fs.readFileSync(path.join(__dirname, '..', 'figma-plugin', 'code.js'), 'utf8');

let nextId = 1;
const images = {};
const calls = { fonts: new Set(), warnings: [] };

function charWidth(style) { return style === 'Bold' || style === 'Semi Bold' ? 0.58 : 0.53; }
function wrapLines(text, size, style, width) {
  const cw = size * charWidth(style);
  let lines = 0;
  for (const para of String(text).split('\n')) {
    let line = 0; lines++;
    for (const word of para.split(' ')) {
      const w = (word.length + 1) * cw;
      if (line + w > width && line > 0) { lines++; line = w; } else line += w;
    }
  }
  return lines;
}

class Node {
  constructor(type) {
    this.id = String(nextId++); this.type = type; this.name = type; this.x = 0; this.y = 0;
    this._w = 100; this._h = 100; this.children = []; this.parent = null;
    this.fills = []; this.strokes = []; this.effects = []; this.visible = true;
  }
  get width() { return this._w; }
  get height() { return this._h; }
  resize(w, h) {
    if (!(w > 0 && h > 0)) throw new Error(`resize(${w}, ${h}) on ${this.name}: sizes must be positive`);
    this._w = w; this._h = h;
  }
  appendChild(c) {
    if (c.parent) c.parent.children = c.parent.children.filter((x) => x !== c);
    c.parent = this; this.children.push(c);
  }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
}
class TextNode extends Node {
  constructor() { super('TEXT'); this._chars = ''; this.fontSize = 12; this.textAutoResize = 'NONE'; this.lineHeight = { unit: 'AUTO' }; }
  set fontName(f) { this._font = f; }
  get fontName() { return this._font; }
  set characters(s) {
    if (!this._font || !calls.fonts.has(this._font.family + '/' + this._font.style)) throw new Error('Font not loaded: ' + JSON.stringify(this._font));
    this._chars = s;
  }
  get characters() { return this._chars; }
  lh() { return this.lineHeight.unit === 'PIXELS' ? this.lineHeight.value : this.fontSize * 1.25; }
  get width() {
    if (this.textAutoResize === 'WIDTH_AND_HEIGHT') return Math.max(...this._chars.split('\n').map((l) => l.length)) * this.fontSize * charWidth(this._font.style);
    return this._w;
  }
  get height() {
    if (this.textAutoResize === 'WIDTH_AND_HEIGHT') return this._chars.split('\n').length * this.lh();
    if (this.textAutoResize === 'HEIGHT') return wrapLines(this._chars, this.fontSize, this._font.style, this._w) * this.lh();
    return this._h;
  }
  resize(w, h) { super.resize(w, h); if (this.textAutoResize === 'HEIGHT' || this.textAutoResize === 'WIDTH_AND_HEIGHT') this.textAutoResize = 'NONE'; }
}
class VectorNode extends Node {
  constructor() { super('VECTOR'); }
  async setVectorNetworkAsync(n) { this.network = n; }
}
const pages = [];
const root = { children: pages };
let currentPage = new Node('PAGE');
currentPage.name = 'Page 1';
pages.push(currentPage);

const figma = {
  root,
  get currentPage() { return currentPage; },
  set currentPage(p) { throw new Error('With dynamic-page access, use setCurrentPageAsync'); },
  async setCurrentPageAsync(p) { currentPage = p; },
  showUI() {},
  ui: { postMessage(m) { if (m.type !== 'progress') console.log('ui <-', JSON.stringify(m)); }, onmessage: null },
  notify(t) { console.log('notify:', t); },
  async loadFontAsync(f) { calls.fonts.add(f.family + '/' + f.style); },
  createPage() { const p = new Node('PAGE'); pages.push(p); return p; },
  createFrame() { const n = new Node('FRAME'); currentPage.appendChild(n); return n; },
  createRectangle() { const n = new Node('RECTANGLE'); currentPage.appendChild(n); return n; },
  createEllipse() { const n = new Node('ELLIPSE'); currentPage.appendChild(n); return n; },
  createText() { const n = new TextNode(); currentPage.appendChild(n); return n; },
  createVector() { const n = new VectorNode(); currentPage.appendChild(n); return n; },
  createImage(bytes) {
    const hash = 'img' + Object.keys(images).length;
    if (!(bytes instanceof Uint8Array)) throw new Error('createImage needs a Uint8Array');
    images[hash] = bytes.length; return { hash };
  },
  base64Decode(s) { return new Uint8Array(Buffer.from(s, 'base64')); },
  viewport: { scrollAndZoomIntoView() {} },
};

function dump(n, files) {
  const o = { type: n.type, name: n.name, x: n.x, y: n.y, w: n.width, h: n.height };
  if (n.fills && n.fills.length) o.fills = n.fills.map((f) => (f.type === 'IMAGE' ? { type: 'IMAGE', file: files[f.imageHash] } : f));
  if (n.strokes && n.strokes.length) o.strokes = n.strokes;
  if (n.type === 'TEXT') Object.assign(o, { text: n.characters, size: n.fontSize, style: n.fontName.style, lh: n.lh(), align: n.textAlignHorizontal || 'LEFT', upper: n.textCase === 'UPPER', hug: n.textAutoResize === 'WIDTH_AND_HEIGHT' });
  if (n.cornerRadius) o.r = n.cornerRadius;
  if (n.network) o.network = n.network;
  if (n.dashPattern && n.dashPattern.length) o.dash = true;
  if (n.clipsContent) o.clip = true;
  if (n.children.length) o.children = n.children.map((c) => dump(c, files));
  return o;
}

const sandbox = { figma, __html__: '<html></html>', console, setTimeout, Promise };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

(async () => {
  // Map image hashes back to files for the renderer
  const fileForHash = {};
  const origCreate = figma.createImage;
  const b64ToFile = {};
  for (const [file, b64] of Object.entries(bundle.images)) b64ToFile[b64.slice(0, 200) + b64.length] = file;
  figma.createImage = (bytes) => {
    const r = origCreate(bytes);
    const b64 = Buffer.from(bytes).toString('base64');
    fileForHash[r.hash] = b64ToFile[b64.slice(0, 200) + b64.length];
    return r;
  };
  const opts = JSON.parse(process.argv[4] || '{"viewports":["desktop","mobile"],"states":true}');
  await sandbox.figma.ui.onmessage({ type: 'build', bundle, options: opts });
  const page = pages[pages.length - 1];
  fs.writeFileSync(outPath, JSON.stringify({ page: page.name, children: page.children.map((c) => dump(c, fileForHash)) }));
  const count = (n) => 1 + n.children.reduce((a, c) => a + count(c), 0);
  console.log('page:', page.name, '| top-level:', page.children.length, '| layers:', page.children.reduce((a, c) => a + count(c), 0), '| images:', Object.keys(images).length);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
