/* Révisions Systèmes : petits outils pour l'interface (création d'éléments, texte enrichi, coloration du C et de l'assembleur). */
(function (G) {
'use strict';
const UI = G.UI = G.UI || {};

/* h('div.classe#id', {attributs}, enfants…) : fabrique un élément. Les chaînes deviennent du texte (jamais du HTML). */
// typographie française : espaces insécables devant : ; ? ! », après «, et entre un nombre et son unité
UI.fr = (s) => s.replace(/« /g, '«\u00a0').replace(/ (»|[:;?!](?=\s|$|[)»*<]))/g, '\u00a0$1').replace(/(\d) (?=(?:h|s|ms|min|%|octets?|secondes?|minutes?)(?![\wÀ-ÿ]))/g, '$1\u00a0').replace(/(\u00a0h) (?=\d\d(?!\d))/g, '$1\u00a0');
const FR_TAGS = new Set(['p', 'li', 'h1', 'h2', 'h3', 'summary', 'label', 'button']);
UI.h = function (sel, attrs, ...kids) {
  const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(sel) || [];
  const el = document.createElement(m[1] || 'div');
  const fr = FR_TAGS.has(m[1]);
  for (const part of (m[2] || '').match(/[.#][\w-]+/g) || []) {
    if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v; // uniquement pour du contenu écrit dans le site
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  const add = (k) => {
    if (k == null || k === false) return;
    if (Array.isArray(k)) { k.forEach(add); return; }
    el.appendChild(k instanceof Node ? k : document.createTextNode(fr ? UI.fr(String(k)) : String(k)));
  };
  kids.forEach(add);
  return el;
};
UI.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
UI.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/* ---------- coloration syntaxique du C ---------- */
const KW = new Set(('auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while _Bool _Noreturn bool true false NULL').split(' '));
const TYPES = new Set('char double float int long short signed unsigned void _Bool bool size_t ssize_t FILE uint8_t uint16_t uint32_t uint64_t int8_t int16_t int32_t int64_t time_t ptrdiff_t pid_t mode_t off_t sigset_t siginfo_t sem_t mqd_t pthread_t pthread_attr_t pthread_mutex_t pthread_mutexattr_t pthread_cond_t pthread_barrier_t uid_t'.split(' '));
const CONST = new Set('NULL EOF EXIT_SUCCESS EXIT_FAILURE true false stdin stdout stderr RAND_MAX INT_MAX INT_MIN UINT_MAX CHAR_MAX LONG_MAX M_PI SEEK_SET SEEK_END SEEK_CUR errno STDIN_FILENO STDOUT_FILENO STDERR_FILENO WNOHANG WUNTRACED WCONTINUED MAP_SHARED MAP_PRIVATE MAP_ANONYMOUS MAP_FAILED PROT_READ PROT_WRITE PROT_EXEC'.split(' '));
const isConst = (w) => CONST.has(w) || /^(SIG[A-Z0-9_]{2,}|O_[A-Z]+|F_[A-Z]+|E[A-Z]{3,}|SA_[A-Z]+|S_I[A-Z]+|PTHREAD_[A-Z_]+|SEM_FAILED)$/.test(w);
/* coloration d'un Makefile : cibles, variables, commentaires ; les tabulations sont rendues visibles */
UI.highlightMake = function (src) {
  const esc = UI.esc;
  const vars = (s) => esc(s).replace(/(\$\([^)]*\)|\$\{[^}]*\}|\$[@<^?*])/g, '<span class="tk-num">$1</span>');
  return src.split('\n').map((line) => {
    if (/^\t/.test(line)) return '<span class="tk-tab">\t</span>' + vars(line.slice(1));
    const ci = line.search(/(^|[^\\])#/);
    let code = line, com = '';
    if (ci >= 0) { const k = line[ci] === '#' ? ci : ci + 1; code = line.slice(0, k); com = line.slice(k); }
    let html;
    const asg = /^(\s*)([^\s:#=+?]+)(\s*(?::=|\?=|\+=|=))(.*)$/.exec(code);
    const rule = /^([^:=]*?)(\s*::?)(?!=)(.*)$/.exec(code);
    if (asg) html = esc(asg[1]) + `<span class="tk-kw">${esc(asg[2])}</span>` + esc(asg[3]) + vars(asg[4]);
    else if (rule && rule[1].trim()) html = `<span class="tk-fn">${vars(rule[1])}</span>` + esc(rule[2]) + vars(rule[3]);
    else html = vars(code);
    return html + (com ? `<span class="tk-com">${esc(com)}</span>` : '');
  }).join('\n');
};
UI.highlightC = function (src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let lineStart = true;
  const span = (cls, s) => `<span class="tk-${cls}">${UI.esc(s)}</span>`;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { out += '\n'; i++; lineStart = true; continue; }
    if (c === ' ' || c === '\t') { let j = i; while (j < n && (src[j] === ' ' || src[j] === '\t')) j++; out += src.slice(i, j); i = j; continue; }
    if (lineStart && c === '#') {
      let j = i; while (j < n && src[j] !== '\n' && !(src[j] === '/' && (src[j + 1] === '/' || src[j + 1] === '*'))) j++;
      const line = src.slice(i, j);
      const m = /^(#\s*\w+)(\s*)(.*)$/.exec(line);
      if (m) {
        out += span('pp', m[1]) + m[2];
        if (/^#\s*include/.test(m[1])) out += span('str', m[3]);
        else out += UI.highlightC(m[3]).replace(/\n$/, '');
      } else out += span('pp', line);
      i = j; lineStart = false; continue;
    }
    lineStart = false;
    if (c === '/' && src[i + 1] === '/') { let j = i; while (j < n && src[j] !== '\n') j++; out += span('com', src.slice(i, j)); i = j; continue; }
    if (c === '/' && src[i + 1] === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out += span('com', src.slice(i, j)); i = j; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      j = Math.min(n, j + 1);
      const s = src.slice(i, j);
      // séquences d'échappement et formats de printf mis en valeur
      let inner = UI.esc(s).replace(/(\\[nt0\\'"rab]|\\x[0-9a-fA-F]+|%[-+ #0]*(\*|\d+)?(\.(\*|\d+))?(hh|h|ll|l|L|z)?[diouxXfFeEgGcspn%])/g, '<span class="tk-esc">$1</span>');
      out += `<span class="tk-${c === '"' ? 'str' : 'chr'}">${inner}</span>`;
      i = j; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(0[xX][0-9a-fA-F]+|0[bB][01]+|[0-9]*\.?[0-9]+([eE][+-]?[0-9]+)?)[uUlLfF]*/.exec(src.slice(i));
      out += span('num', m[0]); i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i; while (j < n && /\w/.test(src[j])) j++;
      const w = src.slice(i, j);
      let k = j; while (k < n && (src[k] === ' ' || src[k] === '\t')) k++;
      if (TYPES.has(w)) out += span('type', w);
      else if (KW.has(w)) out += span('kw', w);
      else if (isConst(w)) out += span('const', w);
      else if (src[k] === '(') out += span('fn', w);
      else out += span('id', w);
      i = j; continue;
    }
    out += UI.esc(c); i++;
  }
  return out;
};

/* coloration de l'assembleur RISC-V : directives, labels, instructions, registres, nombres, chaînes, commentaires */
const REGS = /^(zero|ra|sp|gp|tp|fp|a[0-7]|s1[01]|s[0-9]|t[0-6]|x([12]?\d|3[01]))$/;
UI.highlightAsm = function (src) {
  const span = (cls, s) => `<span class="tk-${cls}">${UI.esc(s)}</span>`;
  return src.split('\n').map((line) => {
    let first = true; // le premier mot après les labels est l'instruction
    return (line.match(/"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|[#;].*|\.?[A-Za-z_][\w.$]*:?|-?0[xX][0-9a-fA-F]+|-?0[bB][01]+|-?\d+|\s+|./g) || []).map((t) => {
      if (/^\s/.test(t)) return t;
      if (/^[#;]/.test(t)) return span('com', t);
      if (t[0] === '"') return span('str', t).replace(/(\\[nt0\\"])/g, '<span class="tk-esc">$1</span>');
      if (t[0] === '\'') return span('chr', t);
      if (/^-?\d/.test(t)) return span('num', t);
      if (/:$/.test(t)) return span('fn', t);
      if (/^\./.test(t)) { first = false; return span('pp', t); }
      if (/^[A-Za-z_]/.test(t)) { if (first) { first = false; return span('kw', t); } return REGS.test(t) ? span('id', t) : span('fn', t); }
      return UI.esc(t);
    }).join('');
  }).join('\n');
};
// coloration selon le langage : 'c' (par défaut), 'asm', 'make', 'text'
UI.highlight = (src, lang) => (lang === 'asm' ? UI.highlightAsm(src) : lang === 'make' ? UI.highlightMake(src) : lang === 'text' ? UI.esc(src) : UI.highlightC(src));

/* ---------- texte enrichi (pour le contenu des leçons, écrit dans le site) ----------
   **gras**, *italique*, `code`, exposant 2^{7}, indice x_{2}, ```c bloc``` (c, asm, make, term), listes « - », titres « ### »,
   encadrés « > [!astuce] », figure du site « @fig nom » */
UI.md = function (text) {
  const lines = String(text).replace(/\r/g, '').split('\n');
  let html = '', i = 0;
  const inline = (s) => {
    // le contenu des `code` est mis de côté : ni gras ni italique dedans (« *** missing separator »)
    const codes = [];
    const keep = (c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; };
    return UI.fr(UI.esc(s)
      // ``code contenant un ` `` (messages de l'éditeur de liens : `sqrt')
      .replace(/``\s?(.+?)\s?``/g, (m, c) => keep(c.replace(/`/g, '&#96;')))
      .replace(/`([^`]+)`/g, (m, c) => keep(c))
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
      .replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>').replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>')
      .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '<a href="#$2">$1</a>'))
      .replace(/\u0000(\d+)\u0000/g, (m, k) => `<code>${codes[+k]}</code>`);
  };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      const lang = l.slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const code = buf.join('\n');
      html += /^(c|make|asm)$/.test(lang) ? `<pre class="code">${UI.highlight(code, lang)}</pre>` : `<pre class="code plain${lang === 'term' ? ' term' : ''}">${UI.esc(code)}</pre>`;
      continue;
    }
    const fig = /^@fig\s+([\w-]+)\s*$/.exec(l);
    if (fig) { html += (G.CONTENT_FIGS || {})[fig[1]] || ''; i++; continue; }
    if (/^>\s*\[!(\w+)\]/.test(l)) {
      const kind = /^>\s*\[!(\w+)\]/.exec(l)[1];
      const buf = [l.replace(/^>\s*\[!\w+\]\s*/, '')];
      i++;
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      // « > [!attention] Titre » suivi d'autres lignes : la première est le titre de l'encadré
      const title = buf.length > 1 ? buf.shift().trim() : '';
      const label = { astuce: 'Astuce', attention: 'Attention', examen: 'À l’examen', retenir: 'À retenir', pourquoi: title ? 'Pour comprendre' : 'Pourquoi ?' }[kind] || kind;
      html += `<div class="callout callout-${kind}"><div class="callout-t">${label}${title ? `<span class="callout-s">${inline(title)}</span>` : ''}</div>${UI.md(buf.join('\n'))}</div>`;
      continue;
    }
    if (/^\s*\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')));
      const body = rows.filter((r, k) => !(k === 1 && r.every((c) => /^:?-+:?$/.test(c))));
      html += '<div class="md-table"><table>' + body.map((r, k) => '<tr>' + r.map((c) => (k === 0 && rows.length > 1 && /^:?-+/.test((rows[1] || [])[0] || '') ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('') + '</tr>').join('') + '</table></div>';
      continue;
    }
    if (/^#{2,4}\s/.test(l)) { const lv = /^(#+)/.exec(l)[1].length; html += `<h${lv + 1}>${inline(l.replace(/^#+\s/, ''))}</h${lv + 1}>`; i++; continue; }
    if (/^\s*[-•]\s/.test(l)) {
      html += '<ul>';
      while (i < lines.length && /^\s*[-•]\s/.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\s*[-•]\s/, ''))}</li>`;
      html += '</ul>';
      continue;
    }
    if (/^\s*\d+\.\s/.test(l)) {
      const n0 = +/\d+/.exec(l)[0]; // une liste coupée par un tableau ou un calcul reprend à son numéro
      html += n0 > 1 ? `<ol start="${n0}">` : '<ol>';
      while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) html += `<li>${inline(lines[i++].replace(/^\s*\d+\.\s/, ''))}</li>`;
      html += '</ol>';
      continue;
    }
    if (!l.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{2,4}\s|\s*[-•]\s|>\s*\[!|\s*\d+\.\s|@fig\s+[\w-]+\s*$|\s*\|)/.test(lines[i])) buf.push(lines[i++]);
    html += `<p>${inline(buf.join(' '))}</p>`;
  }
  return html;
};

/* texte venant de l'extérieur (réponse de Claude…) : même mise en forme, tout est échappé */
UI.mdSafe = UI.md;

UI.icon = function (name) {
  const P = {
    map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zm0 0v14m6-12v14',
    book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zm0 14a2 2 0 0 1 2-2h13',
    review: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    exam: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
    chart: 'M4 20V10m6 10V4m6 16v-7m6 7H2',
    calc: 'M5 3h14v18H5zM8 7h8M8 12h.01M12 12h.01M16 12h.01M8 17h.01M12 17h.01M16 17h.01',
    chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2-1.2L14.5 2h-4l-.4 2.6a7.5 7.5 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.5 7.5 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
    play: 'M7 4v16l13-8z',
    step: 'M5 4v16M9 4l11 8-11 8z',
    back: 'M19 4v16M15 4 4 12l11 8z',
    stop: 'M6 6h12v12H6z',
    lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
    unlock: 'M7 11V8a5 5 0 0 1 9.6-2M5 11h14v10H5z',
    check: 'M4 12l5 5L20 6',
    dot: 'M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
    spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
    terminal: 'M4 17l6-6-6-6M12 19h8',
    list: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
    tree: 'M12 4v5M6 20v-5h12v5M12 9v6M12 3m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 20m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0M18 20m-1 0a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
    memory: 'M4 6h16v12H4zM8 6v12M12 6v12M16 6v12',
    reset: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v5h5',
    next: 'M5 12h14M13 6l6 6-6 6',
    prev: 'M19 12H5M11 6l-6 6 6 6',
    menu: 'M4 6h16M4 12h16M4 18h16',
    mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
    speaker: 'M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
    x: 'M6 6l12 12M18 6 6 18'
  };
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'ic'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', P[name] || P.dot);
  svg.appendChild(p);
  return svg;
};

/* comparaison tolérante d'une sortie (espaces en fin de ligne, dernière ligne vide) */
// sortie attendue d'un test calculée en exécutant la solution
UI.solutionOutput = (ex, t) => {
  if (!ex._solProg) { const b = G.CC.build([{ name: ex.file || 'main.c', src: ex.solution }], { lm: true }); ex._solProg = b.ok ? b.prog : null; }
  return ex._solProg ? UI.runTest(ex, ex._solProg, t, (t.scheds || ex.scheds || ['pere'])[0]).stdout : '';
};
UI.normOut = (s) => String(s).replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');

UI.fmtDate = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
UI.pct = (x) => Math.round(x * 100) + ' %';

})(typeof globalThis !== 'undefined' ? globalThis : this);
