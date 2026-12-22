/* Révisions Systèmes : éditeur de code (coloration + numéros de ligne, rien d'automatique : comme sur papier).
   Une zone de texte transparente posée sur un bloc coloré. Tab insère 4 espaces. */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;

const LABEL = { c: 'Code C', asm: 'Code assembleur RISC-V', make: 'Makefile', text: 'Texte' };
class Editor {
  // opts : {value, onChange, readOnly, paper (pas de coloration), minLines, onRun, mode: 'c' | 'asm' | 'make' | 'text'}
  constructor(opts) {
    this.o = opts || {};
    this.marks = new Map(); // ligne → 'error' | 'warning' | 'current'
    this.ta = h('textarea.ed-ta', { spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': LABEL[this.o.mode] || LABEL.c });
    this.ta.value = this.o.value || '';
    if (this.o.readOnly) this.ta.readOnly = true;
    this.pre = h('pre.ed-hl', { 'aria-hidden': 'true' });
    this.gutter = h('div.ed-gutter', { 'aria-hidden': 'true' });
    this.inner = h('div.ed-inner', this.pre, this.ta);
    this.el = h('div.editor' + (this.o.paper ? '.paper' : ''), this.gutter, this.inner);
    this.ta.addEventListener('input', () => { this.render(); if (this.o.onChange) this.o.onChange(this.ta.value); });
    this.ta.addEventListener('scroll', () => this.sync());
    this.ta.addEventListener('keydown', (e) => this.key(e));
    this.render();
  }
  get value() { return this.ta.value; }
  set value(v) { this.ta.value = v; this.render(); }
  key(e) {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const ta = this.ta, s = ta.selectionStart, en = ta.selectionEnd, v = ta.value;
      if (s !== en && v.slice(s, en).includes('\n')) {
        // indentation d'un bloc de lignes
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        const block = v.slice(ls, en);
        const nb = e.shiftKey ? block.replace(/^ {1,4}/gm, '') : block.replace(/^/gm, '    ');
        ta.value = v.slice(0, ls) + nb + v.slice(en);
        ta.selectionStart = ls; ta.selectionEnd = ls + nb.length;
      } else if (!e.shiftKey) {
        // dans un Makefile, Tab insère une vraie tabulation (obligatoire devant les commandes)
        const ins = this.o.mode === 'make' ? '\t' : '    ';
        ta.value = v.slice(0, s) + ins + v.slice(en);
        ta.selectionStart = ta.selectionEnd = s + ins.length;
      }
      this.render();
      if (this.o.onChange) this.o.onChange(ta.value);
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && this.o.onRun) { e.preventDefault(); this.o.onRun(); }
  }
  render() {
    const v = this.ta.value;
    const mode = this.o.mode || 'c';
    this.pre.innerHTML = UI.highlight(v, this.o.paper ? 'text' : mode) + '\n';
    const n = Math.max(v.split('\n').length, this.o.minLines || 1);
    let g = '';
    for (let i = 1; i <= n; i++) {
      const m = this.marks.get(i);
      g += `<div class="ln${m ? ' ln-' + m : ''}">${i}</div>`;
    }
    this.gutter.innerHTML = g;
    // hauteur : le bloc grandit avec le code
    this.inner.style.minHeight = (n * 1.5 + 1.2) + 'em';
    this.sync();
  }
  sync() { this.pre.scrollTop = this.ta.scrollTop; this.pre.scrollLeft = this.ta.scrollLeft; this.gutter.scrollTop = this.ta.scrollTop; }
  mark(lines) { this.marks = new Map(lines || []); this.render(); }
  focusLine(line) {
    const lines = this.ta.value.split('\n');
    let pos = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    this.ta.focus();
    this.ta.selectionStart = this.ta.selectionEnd = pos + (lines[line - 1] || '').length;
  }
  focus() { this.ta.focus(); }
  setMode(m) { this.o.mode = m; this.ta.setAttribute('aria-label', LABEL[m] || LABEL.c); this.render(); }
}
// mode d'édition d'après le nom du fichier
UI.editorMode = (name) => (/^(GNU)?[Mm]akefile$|\.mk$/.test(name) ? 'make' : /\.[ch]$/.test(name) ? 'c' : /\.[sS]$/.test(name) ? 'asm' : 'text');
UI.Editor = Editor;

/* code en lecture seule, coloré, avec numéros de ligne et ligne surlignée. opts : {hl: ligne, lang: 'asm'…} */
UI.codeView = function (src, opts) {
  opts = opts || {};
  const lines = UI.highlight(src, opts.lang).split('\n');
  const box = h('div.codeview');
  lines.forEach((l, i) => {
    const row = h('div.cv-line' + (opts.hl === i + 1 ? '.cv-hl' : ''), h('span.cv-n', String(i + 1)), h('span.cv-c', { html: l || ' ' }));
    row.dataset.line = i + 1;
    box.appendChild(row);
  });
  return box;
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
