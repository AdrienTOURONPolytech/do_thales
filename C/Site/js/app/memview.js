/* Révisions C : visualiseur de mémoire pas à pas (pile, tas, globales) avec retour en arrière. */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const h = UI.h;

const hex = (a) => '0x' + a.toString(16);
const shortAddr = (a) => { const s = a.toString(16); return '…' + s.slice(-4); };

/* lecture d'une valeur dans les octets d'un instantané */
function readVal(bytes, init, off, t, ps) {
  const n = t.size;
  for (let i = 0; i < n; i++) if (!init[off + i]) return { uninit: true, raw: rawNum(bytes, off, t, ps) };
  return { v: rawNum(bytes, off, t, ps) };
}
function rawNum(bytes, off, t, ps) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (off + t.size > bytes.length) return null;
  if (t.k === 'ptr') return ps === 8 ? dv.getUint32(off + 4, true) * 4294967296 + dv.getUint32(off, true) : dv.getUint32(off, true);
  if (t.k === 'float') return t.size === 4 ? dv.getFloat32(off, true) : dv.getFloat64(off, true);
  if (t.k === 'int') {
    switch (t.size) {
      case 1: return t.signed ? dv.getInt8(off) : dv.getUint8(off);
      case 2: return t.signed ? dv.getInt16(off, true) : dv.getUint16(off, true);
      case 4: return t.signed ? dv.getInt32(off, true) : dv.getUint32(off, true);
      case 8: return t.signed ? dv.getBigInt64(off, true) : dv.getBigUint64(off, true);
    }
  }
  return null;
}
function charRepr(c) {
  const m = { 0: "'\\0'", 10: "'\\n'", 9: "'\\t'", 13: "'\\r'", 39: "'\\''", 92: "'\\\\'" };
  if (m[c] !== undefined) return m[c];
  if (c >= 32 && c < 127) return `'${String.fromCharCode(c)}'`;
  return null;
}
function fmtFloat(x, t) {
  if (Number.isNaN(x)) return 'nan';
  if (!isFinite(x)) return x > 0 ? 'inf' : '-inf';
  if (t.size === 4) return String(Number(x.toPrecision(7)));
  return String(Number(x.toPrecision(15)));
}

class MemView {
  constructor(opts) {
    this.o = opts || {};
    this.el = h('div.memview');
    this.idx = 0;
    this.trace = null;
    this.names = new Map();
  }
  // r : résultat de CC.run avec trace ; src : texte du programme
  show(r, src) {
    this.r = r; this.src = src;
    this.trace = r && r.trace ? r.trace : null;
    this.ps = r && r.rt ? r.rt.ps : 8;
    this.idx = this.trace ? Math.max(0, this.trace.length - 1) : 0;
    this.render();
  }
  render() {
    UI.clear(this.el);
    if (!this.trace || !this.trace.length) {
      this.el.appendChild(h('p.mv-empty', 'Lance le programme (bouton « Exécuter ») pour voir sa mémoire ici, instruction par instruction.'));
      return;
    }
    const n = this.trace.length;
    const s = this.trace[this.idx];
    const bar = h('div.mv-bar',
      h('button.btn.btn-icon', { title: 'Début', onclick: () => this.go(0) }, UI.icon('back')),
      h('button.btn.btn-icon', { title: 'Instruction précédente (←)', onclick: () => this.go(this.idx - 1) }, UI.icon('prev')),
      h('button.btn.btn-icon', { title: 'Instruction suivante (→)', onclick: () => this.go(this.idx + 1) }, UI.icon('next')),
      h('button.btn.btn-icon', { title: 'Fin', onclick: () => this.go(n - 1) }, UI.icon('step')),
      h('input.mv-range', { type: 'range', min: 0, max: n - 1, value: this.idx, 'aria-label': 'Étape', oninput: (e) => this.go(Number(e.target.value)) }),
      h('span.mv-step', `étape ${this.idx + 1}/${n}${this.r.traceTruncated ? '+' : ''}`)
    );
    this.el.appendChild(bar);
    const what = { call: 'entrée dans la fonction', ret: 'sortie de la fonction', cond: 'test de la condition', stmt: 'instruction' }[s.kind] || '';
    this.el.appendChild(h('div.mv-where', `Ligne ${s.line} — ${what}`, s.kind === 'ret' && s.ret !== undefined ? ` (renvoie ${this.retStr(s)})` : ''));
    const grid = h('div.mv-grid');
    // code avec la ligne courante
    if (this.src) {
      const cv = UI.codeView(this.src, { hl: s.line });
      grid.appendChild(h('div.mv-code', cv));
      setTimeout(() => { const l = cv.querySelector('.cv-hl'); if (l && l.scrollIntoView) l.scrollIntoView({ block: 'nearest' }); }, 0);
    }
    const mem = h('div.mv-mem');
    // index des objets pour nommer la cible des pointeurs
    this.names = new Map();
    const all = [];
    for (const f of s.frames) for (const v of f.vars) all.push(Object.assign({ where: f.name }, v));
    for (const v of s.heap) all.push(v);
    for (const v of s.globals) all.push(v);
    this.all = all;
    // pile
    const stack = h('div.mv-col', h('div.mv-title', 'Pile (variables locales)'));
    for (let i = s.frames.length - 1; i >= 0; i--) {
      const f = s.frames[i];
      const box = h('div.mv-frame' + (i === s.frames.length - 1 ? '.mv-top' : ''), h('div.mv-fname', f.name + '()', h('span.mv-dim', ` ligne ${f.line}`)));
      if (!f.vars.length) box.appendChild(h('div.mv-dim.mv-pad', '(aucune variable)'));
      const vars = f.vars.slice().sort((a, b) => b.addr - a.addr);
      for (const v of vars) box.appendChild(this.varRow(v));
      stack.appendChild(box);
    }
    mem.appendChild(stack);
    // tas
    const heap = h('div.mv-col', h('div.mv-title', 'Tas (malloc)'));
    if (!s.heap.length) heap.appendChild(h('div.mv-dim.mv-pad', '(vide)'));
    for (const b of s.heap.slice().sort((x, y) => x.addr - y.addr)) {
      const box = h('div.mv-block' + (b.freed ? '.mv-freed' : ''), h('div.mv-fname', `${b.size} octets`, h('span.mv-dim', ` ${b.how || 'malloc'} ligne ${b.allocLine || '?'}${b.freed ? ' — libéré' : ''}`)));
      box.appendChild(this.bytesRow(b));
      heap.appendChild(box);
    }
    mem.appendChild(heap);
    if (s.globals.length) {
      const gl = h('div.mv-col', h('div.mv-title', 'Variables globales et static'));
      const box = h('div.mv-frame');
      for (const v of s.globals) box.appendChild(this.varRow(v));
      gl.appendChild(box);
      mem.appendChild(gl);
    }
    grid.appendChild(mem);
    this.el.appendChild(grid);
    // sortie jusqu'ici
    let out = '';
    for (let i = 0; i < s.out && i < this.r.out.length; i++) out += CC.decodeUtf8(this.r.out[i].bytes);
    this.el.appendChild(h('div.mv-title', 'Sortie à cet instant', s.pending ? h('span.mv-dim', ` (+ ${s.pending} octet${s.pending > 1 ? 's' : ''} encore dans le tampon de printf, pas encore affichés)`) : ''));
    this.el.appendChild(h('pre.mv-out', out || ' '));
  }
  retStr(s) {
    const t = s.retType;
    const v = s.ret;
    if (v && typeof v === 'object' && 'a' in v) return v.a ? hex(v.a) : 'NULL';
    if (t && t.k === 'float') return fmtFloat(Number(v), t);
    return String(v);
  }
  go(i) {
    if (!this.trace) return;
    this.idx = Math.max(0, Math.min(this.trace.length - 1, i));
    this.render();
  }
  key(e) { if (e.key === 'ArrowLeft') this.go(this.idx - 1); else if (e.key === 'ArrowRight') this.go(this.idx + 1); }
  // nom lisible d'une adresse : « &t[2] », « &p->x », « bloc du tas + 8 »
  target(a) {
    if (!a) return 'NULL';
    for (const o of this.all) {
      if (a >= o.addr && a < o.addr + Math.max(o.size, 1)) {
        const off = a - o.addr;
        const base = o.name || (o.kind === 'heap' ? `bloc de ${o.size} octets` : '?');
        // pointeur vers un bloc déjà libéré : on le signale (pointeur « pendant »)
        if (o.kind === 'heap' && o.freed) return `${off ? base + ' + ' + off : base} DÉJÀ LIBÉRÉ (pointeur pendant : ne plus l'utiliser)`;
        if (!off) return o.kind === 'heap' ? `début du ${base}` : '&' + base;
        if (o.type && o.type.k === 'array' && o.type.of.size && off % o.type.of.size === 0) return `&${base}[${off / o.type.of.size}]`;
        return o.kind === 'heap' ? `${base} + ${off}` : `&${base} + ${off} octets`;
      }
    }
    if (a === this.all.find(() => false)) return '';
    return 'adresse inconnue';
  }
  valStr(o, off, t) {
    if (!t) return '?';
    if (t.k === 'array') {
      const n = t.n || 0;
      if (t.of.isChar) {
        // chaîne : on montre les caractères
        let s = '', ok = true;
        for (let i = 0; i < n && i < 64; i++) {
          if (!o.init[off + i]) { s += '?'; ok = false; continue; }
          const c = o.bytes[off + i];
          if (c === 0) { s += '\\0'; continue; }
          s += c >= 32 && c < 127 ? String.fromCharCode(c) : '·';
        }
        return (ok ? '' : '') + `"${s}"`;
      }
      const parts = [];
      for (let i = 0; i < Math.min(n, 16); i++) parts.push(this.valStr(o, off + i * t.of.size, t.of));
      return '{' + parts.join(', ') + (n > 16 ? ', …' : '') + '}';
    }
    if (t.k === 'struct' || t.k === 'union') {
      return '{' + (t.fields || []).map((f) => `.${f.name} = ${this.valStr(o, off + f.offset, f.type)}`).join(', ') + '}';
    }
    const r = readVal(o.bytes, o.init, off, t, this.ps);
    if (r.uninit) return '?';
    const v = r.v;
    if (v === null || v === undefined) return '?';
    if (t.k === 'ptr') return v === 0 ? 'NULL' : `${hex(v)} → ${this.target(v)}`;
    if (t.k === 'float') return fmtFloat(v, t);
    if (t.isChar) { const c = charRepr(v & 255); return c ? `${v} ${c}` : String(v); }
    return String(v);
  }
  varRow(v) {
    const t = v.type;
    const val = this.valStr(v, 0, t);
    const unk = /^\?$|\?\}|\{\?/.test(val);
    const row = h('div.mv-var' + (val === '?' ? '.mv-uninit' : ''),
      h('span.mv-name', v.name || '?', v.param ? h('span.mv-tag', 'param') : ''),
      h('span.mv-type', t ? CC.typeStr(t) : ''),
      h('span.mv-val', val === '?' ? '? (pas initialisée)' : val),
      h('span.mv-addr', { title: hex(v.addr) + ` — ${v.size} octet${v.size > 1 ? 's' : ''}` }, shortAddr(v.addr)));
    void unk;
    return row;
  }
  bytesRow(b) {
    const n = Math.min(b.size, 64);
    const cells = h('div.mv-bytes');
    // si on connaît le type pointé (pas ici), on affiche les octets ; entiers de 4 octets lisibles
    if (b.size % 4 === 0 && b.size <= 256) {
      for (let i = 0; i < Math.min(b.size / 4, 16); i++) {
        const ok = b.init[i * 4] && b.init[i * 4 + 1] && b.init[i * 4 + 2] && b.init[i * 4 + 3];
        const dv = new DataView(b.bytes.buffer, b.bytes.byteOffset);
        const val = ok ? String(dv.getInt32(i * 4, true)) : '?';
        cells.appendChild(h('span.mv-cell' + (ok ? '' : '.mv-uninit'), { title: `octets ${i * 4} à ${i * 4 + 3} (lus comme un int)` }, val));
      }
      if (b.size / 4 > 16) cells.appendChild(h('span.mv-dim', '…'));
    } else {
      for (let i = 0; i < n; i++) {
        const c = b.bytes[i];
        cells.appendChild(h('span.mv-cell' + (b.init[i] ? '' : '.mv-uninit'), b.init[i] ? (charRepr(c) || String(c)) : '?'));
      }
    }
    return cells;
  }
}
UI.MemView = MemView;

})(typeof globalThis !== 'undefined' ? globalThis : this);
