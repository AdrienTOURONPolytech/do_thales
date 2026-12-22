/* Révisions Systèmes : petit simulateur RISC-V 32 bits (entiers : RV32I et multiplications), pour la partie Introduction.
   Il assemble un programme écrit comme dans le cours (sections, labels, pseudo-instructions) et l'exécute une ligne à la fois.
   Appels système : ceux du simulateur Jupiter, utilisé en TD (numéro du service dans a0, argument dans a1). */
(function (G) {
'use strict';
const RV = G.RV = {};

/* ---------- registres ---------- */
const ABI = ['zero', 'ra', 'sp', 'gp', 'tp', 't0', 't1', 't2', 's0', 's1', 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 't3', 't4', 't5', 't6'];
const REG = new Map([['fp', 8]]);
ABI.forEach((n, i) => { REG.set(n, i); REG.set('x' + i, i); });
RV.ABI = ABI;
RV.REG = REG;
RV.ROLE = { zero: 'vaut toujours 0', ra: 'adresse de retour (remplie par call)', sp: 'sommet de la pile', gp: 'pointeur global', tp: 'pointeur de thread', a: 'argument ou résultat', t: 'temporaire', s: 'sauvegardé d\'un appel à l\'autre' };

/* ---------- jeu d'instructions ----------
   forme des opérandes : d = registre de destination, s = registre source, i = nombre sur 12 bits, h = décalage (0 à 31),
   L = nombre quelconque (li), A = label (adresse), B = label (saut), m = mémoire « décalage(registre) » ou label, u = 20 bits */
const SH = {};
const def = (names, form) => { for (const n of names.split(' ')) SH[n] = form; };
def('add sub mul mulh mulhu mulhsu div divu rem remu and or xor sll srl sra slt sltu', 'dss');
def('addi andi ori xori slti sltiu', 'dsi');
def('slli srli srai', 'dsh');
def('lb lbu lh lhu lw', 'dm');
def('sb sh sw', 'sm');
def('beq bne blt bge bltu bgeu bgt ble bgtu bleu', 'ssB');
def('beqz bnez blez bgez bltz bgtz', 'sB');
def('mv not neg seqz snez sltz sgtz', 'ds');
def('li', 'dL'); def('la lla', 'dA'); def('lui auipc', 'du');
def('j call tail', 'B'); def('jr', 's'); def('jal', 'jal'); def('jalr', 'jalr');
def('ret nop ecall ebreak fence', '');
RV.OPS = SH;
const HELP = {
  subi: '`subi` n\'existe pas : pour soustraire un nombre, écris `addi` avec un nombre négatif (`addi a0, a0, -1`).',
  noti: '`noti` n\'existe pas en RISC-V (il est cité sur une diapo du cours) : utilise `not`, avec deux registres.',
  muli: '`muli` n\'existe pas : mets d\'abord le nombre dans un registre avec `li`, puis utilise `mul`.',
  divi: '`divi` n\'existe pas : mets d\'abord le nombre dans un registre avec `li`, puis utilise `div`.',
  move: 'En RISC-V, la copie d\'un registre s\'écrit `mv` (et non `move`).',
  mov: 'En RISC-V, la copie d\'un registre s\'écrit `mv` (et non `mov`, qui est du x86).',
  jmp: 'En RISC-V, le saut s\'écrit `j` (`jmp` est du x86).',
  b: 'En RISC-V, le saut sans condition s\'écrit `j`.',
  syscall: 'En RISC-V, l\'appel système s\'écrit `ecall` (`syscall` est du MIPS ou du x86).',
  inc: '`inc` n\'existe pas : écris `addi a0, a0, 1`.', dec: '`dec` n\'existe pas : écris `addi a0, a0, -1`.',
  lq: 'Pas d\'instruction `lq` ici : `lw` lit 4 octets, `lh` 2, `lb` 1.', ld: '`ld` n\'existe qu\'en RISC-V 64 bits : ici, `lw` lit 4 octets.', sd: '`sd` n\'existe qu\'en RISC-V 64 bits : ici, `sw` écrit 4 octets.'
};
const DATA_DIR = { '.byte': 1, '.half': 2, '.short': 2, '.2byte': 2, '.word': 4, '.int': 4, '.long': 4, '.4byte': 4 };
const SECS = ['text', 'rodata', 'data', 'bss'];

const hex = (x) => '0x' + (x >>> 0).toString(16).padStart(8, '0');
RV.hex = hex;
// une faute de frappe : l'instruction connue la plus proche
function near(w) {
  let best = null, bd = 2;
  for (const n of Object.keys(SH)) {
    if (Math.abs(n.length - w.length) > 1) continue;
    const d = Array.from({ length: w.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n.length; j++) d[0][j] = j;
    for (let i = 1; i <= w.length; i++) for (let j = 1; j <= n.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (w[i - 1] === n[j - 1] ? 0 : 1));
    if (d[w.length][n.length] < bd) { bd = d[w.length][n.length]; best = n; }
  }
  return best;
}

/* ---------- lecture d'une ligne ---------- */
// enlève le commentaire (# ou ;), sans toucher aux chaînes
function strip(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || (c === "'" && /^'(\\.|[^\\])'/.test(s.slice(i)))) q = c;
    else if (c === '#' || c === ';') return s.slice(0, i);
  }
  return s;
}
RV.strip = strip;
const ESC = { n: 10, t: 9, r: 13, 0: 0, '\\': 92, '"': 34, "'": 39, a: 7, b: 8 };
function strBytes(s) { // contenu entre guillemets → octets (UTF-8)
  const out = [], enc = new TextEncoder();
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { i++; if (ESC[s[i]] === undefined) throw new Error(`séquence \\${s[i] || ''} inconnue dans la chaîne`); out.push(ESC[s[i]]); continue; }
    const c = String.fromCodePoint(s.codePointAt(i)); if (c.length > 1) i++;
    out.push(...enc.encode(c));
  }
  return out;
}
function num(s) { // nombre écrit en décimal, hexadécimal, binaire, ou caractère entre apostrophes
  s = s.trim();
  let m = /^'(\\?.)'$/su.exec(s);
  if (m) return strBytes(m[1])[0];
  m = /^([-+]?)(0x[0-9a-f]+|0b[01]+|\d+)$/i.exec(s);
  if (!m) return null;
  const v = Number(m[2]);
  return m[1] === '-' ? -v : v;
}
function splitArgs(s) {
  const out = []; let cur = '', q = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') cur += s[++i] || ''; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === ',') { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim() || out.length) out.push(cur.trim());
  return out;
}

/* ---------- assembleur : texte → programme ---------- */
RV.assemble = function (src) {
  const errors = [], lines = String(src).replace(/\r/g, '').split('\n');
  const err = (line, msg) => { if (errors.length < 30) errors.push({ line, msg }); };
  const labels = new Map(), globals = new Set(), text = [], data = { rodata: [], data: [], bss: [] }, vars = [];
  let sec = 'text', pc = 0, fix = [], pending = [];
  // les labels déclarés avant une donnée ou une instruction
  const place = () => { for (const l of pending) { l.off = sec === 'text' ? pc : data[sec].length; l.sec = sec; if (sec !== 'text') { l.v = { name: l.name, sec, off: l.off, items: [] }; vars.push(l.v); } } if (pending.length) cur = pending[pending.length - 1].v || null; pending = []; };
  let cur = null;
  const align = (n) => { while (data[sec].length % n) data[sec].push(0); };
  lines.forEach((raw, i) => {
    const ln = i + 1;
    let s = strip(raw).trim();
    for (;;) {
      const m = /^([A-Za-z_.$][\w.$]*)\s*:/.exec(s);
      if (!m) break;
      if (REG.has(m[1])) err(ln, `« ${m[1]} » est un nom de registre : il ne peut pas servir de label.`);
      if (labels.has(m[1])) err(ln, `Le label « ${m[1]} » est déjà défini à la ligne ${labels.get(m[1]).line}.`);
      else { const l = { name: m[1], line: ln, sec, off: 0 }; labels.set(m[1], l); pending.push(l); }
      s = s.slice(m[0].length).trim();
    }
    if (!s) return;
    const m = /^(\S+)\s*([\s\S]*)$/.exec(s), op = m[1], rest = m[2].trim();
    if (op[0] === '.') { directive(ln, op, rest); return; }
    if (sec !== 'text') { err(ln, `L'instruction « ${op} » est dans la section .${sec} : il manque sans doute un \`.text\` avant le code.`); return; }
    place();
    instr(ln, op.toLowerCase(), splitArgs(rest), raw);
  });
  function directive(ln, d, rest) {
    if (d === '.section') { const n = rest.replace(/,.*$/, '').trim(); d = n[0] === '.' ? n : '.' + n; if (!SECS.includes(d.slice(1))) { err(ln, `Section « ${rest} » inconnue : utilise .text, .rodata, .data ou .bss.`); return; } }
    if (SECS.includes(d.slice(1))) { place(); sec = d.slice(1); cur = null; return; }
    if (d === '.globl' || d === '.global') { for (const n of splitArgs(rest)) globals.add(n); return; }
    if (['.file', '.type', '.size', '.option', '.attribute', '.p2align'].includes(d)) return;
    if (sec === 'text') { if (d === '.align' || d === '.balign') return; err(ln, `« ${d} » décrit une donnée : place-la dans .rodata ou .data, pas dans .text.`); return; }
    const out = data[sec];
    if (d === '.align' || d === '.balign') { const n = num(rest); if (n === null) { err(ln, 'Nombre attendu après ' + d); return; } align(d === '.align' ? 2 ** n : n); return; }
    if (DATA_DIR[d]) {
      const w = DATA_DIR[d];
      if (sec === 'bss') { err(ln, 'La section .bss ne contient que des données à zéro : réserve la place avec `.zero` suivi du nombre d\'octets.'); return; }
      align(w); place();
      const it = { kind: 'int', w, n: 0, off: out.length };
      for (const a of splitArgs(rest)) {
        let v = num(a);
        if (v === null) { if (w === 4 && /^[A-Za-z_.$][\w.$]*$/.test(a)) { fix.push({ ln, sec, off: out.length, sym: a }); v = 0; } else { err(ln, `« ${a} » n'est pas un nombre.`); return; } }
        for (let k = 0; k < w; k++) out.push((v >> (8 * k)) & 255);
        it.n++;
      }
      if (!it.n) err(ln, `Il manque la valeur après ${d}.`);
      if (cur) cur.items.push(it);
      return;
    }
    if (['.string', '.asciiz', '.asciz', '.ascii'].includes(d)) {
      const args = splitArgs(rest);
      if (!args.length || args.some((a) => !/^"(?:[^"\\]|\\.)*"$/s.test(a))) { err(ln, `Après ${d}, il faut une chaîne entre guillemets : ${d} "Bonjour".`); return; }
      place();
      for (const a of args) {
        let b; try { b = strBytes(a.slice(1, -1)); } catch (e) { err(ln, e.message); return; }
        const it = { kind: 'str', off: out.length };
        out.push(...b); if (d !== '.ascii') out.push(0);
        it.n = out.length - it.off;
        if (cur) cur.items.push(it);
      }
      return;
    }
    if (d === '.zero' || d === '.space') {
      const n = num(rest);
      if (n === null || n < 0 || n > 65536) { err(ln, `Après ${d}, il faut un nombre d'octets à réserver : ${d} 32.`); return; }
      place();
      if (cur) cur.items.push({ kind: 'zone', n, off: out.length });
      for (let k = 0; k < n; k++) out.push(0);
      return;
    }
    if (d === '.float' || d === '.double') { err(ln, 'Les nombres à virgule ne sont pas simulés ici : seulement les entiers et les chaînes.'); return; }
    err(ln, `Directive « ${d} » inconnue. Les directives courantes : .globl, .text, .rodata, .data, .bss, .string, .int, .zero.`);
  }
  function instr(ln, op, a, raw) {
    const form = SH[op];
    if (form === undefined) {
      if (/^f(l|s|add|sub|mul|div|cvt|mv|eq|lt|le|sqrt)/.test(op) && op !== 'fence') { err(ln, `« ${op} » est une instruction flottante : elle n'est pas simulée ici.`); return; }
      const n = near(op);
      err(ln, HELP[op] || `Instruction « ${op} » inconnue.${n ? ` Voulais-tu écrire « ${n} » ?` : ''}`);
      return;
    }
    const x = { op, line: ln, addr: pc, size: 4, raw: raw.trim() };
    const reg = (s, what) => { if (REG.has(s)) return REG.get(s); throw new Error(num(s) !== null ? `${what} de « ${op} » doit être un registre, pas le nombre ${s}.${SH[op + 'i'] ? ` Avec un nombre, l'instruction est « ${op}i ».` : ' Mets d\'abord ce nombre dans un registre avec `li`.'}` : `« ${s} » n'est pas un registre.`); };
    const im = (s, lo, hi) => { const v = num(s); if (v === null) throw new Error(REG.has(s) ? `Le dernier opérande de « ${op} » est un nombre : avec un registre, écris « ${op.replace(/i$/, '')} ».` : `« ${s} » n'est pas un nombre.`); if (v < lo || v > hi) throw new Error(`${s} ne tient pas dans « ${op} » (de ${lo} à ${hi}).${/^(addi|andi|ori|xori|slti)$/.test(op) ? ' Mets-le dans un registre avec `li`.' : ''}`); return v; };
    const sym = (s) => { if (!/^[A-Za-z_.$][\w.$]*([+-]\d+)?$/.test(s)) throw new Error(num(s) !== null ? `« ${op} » attend un label, pas un nombre.${op === 'la' ? ' Pour mettre un nombre dans un registre : `li`.' : ''}` : `« ${s} » n'est pas un label.`); fix.push({ ln, x, sym: s }); return s; };
    const need = (n, ex) => { if (a.length !== n) throw new Error(`« ${op} » attend ${n} opérande${n > 1 ? 's' : ''}${a.length ? ` (${a.length} ici)` : ''} : ${ex}.`); };
    const mem = (s) => {
      const m = /^(.*)\(\s*(\w+)\s*\)$/.exec(s);
      if (m) { x.rs = reg(m[2], 'La base'); x.imm = m[1].trim() ? im(m[1].trim(), -2048, 2047) : 0; return; }
      if (REG.has(s)) throw new Error(`Pour accéder à la mémoire, mets le registre entre parenthèses : « 0(${s}) ».`);
      x.sym = sym(s); x.size = 8;
    };
    try {
      switch (form) {
        case 'dss': need(3, `${op} a0, a1, a2`); x.rd = reg(a[0], 'Le premier opérande'); x.rs = reg(a[1], 'Le deuxième opérande'); x.rt = reg(a[2], 'Le troisième opérande'); break;
        case 'dsi': need(3, `${op} a0, a0, 1`); x.rd = reg(a[0], 'Le premier opérande'); x.rs = reg(a[1], 'Le deuxième opérande'); x.imm = im(a[2], -2048, 2047); break;
        case 'dsh': need(3, `${op} a0, a0, 2`); x.rd = reg(a[0], 'Le premier opérande'); x.rs = reg(a[1], 'Le deuxième opérande'); x.imm = im(a[2], 0, 31); break;
        case 'ds': need(2, `${op} a0, a1`); x.rd = reg(a[0], 'Le premier opérande'); x.rs = reg(a[1], 'Le deuxième opérande'); break;
        case 'dm': need(2, `${op} a0, 0(a1)`); x.rd = reg(a[0], 'Le premier opérande'); mem(a[1]); break;
        case 'sm':
          if (a.length === 3) { x.rt = reg(a[0], 'Le premier opérande'); x.sym = sym(a[1]); x.tmp = reg(a[2], 'Le dernier opérande'); x.size = 8; break; }
          need(2, `${op} a0, 0(a1)`); x.rt = reg(a[0], 'Le premier opérande'); mem(a[1]);
          if (x.sym) throw new Error(`Pour écrire à une adresse nommée, charge-la d'abord dans un registre : \`la t0, ${a[1]}\`, puis \`${op} ${a[0]}, 0(t0)\`.`);
          break;
        case 'ssB': need(3, `${op} a0, a1, label`); x.rs = reg(a[0], 'Le premier opérande'); x.rt = reg(a[1], 'Le deuxième opérande'); x.sym = sym(a[2]); break;
        case 'sB': need(2, `${op} a0, label`); x.rs = reg(a[0], 'Le premier opérande'); x.sym = sym(a[1]); break;
        case 'dL': need(2, 'li a0, 7'); x.rd = reg(a[0], 'Le premier opérande'); { const v = num(a[1]); if (v === null) throw new Error(REG.has(a[1]) ? 'Pour copier un registre, utilise `mv` (`li` charge un nombre).' : labels.has(a[1]) || /^[A-Za-z_]/.test(a[1]) ? `« ${a[1]} » n'est pas un nombre : pour charger l'adresse d'un label, utilise \`la\`.` : `« ${a[1]} » n'est pas un nombre.`); if (v < -(2 ** 31) || v >= 2 ** 32) throw new Error(`${a[1]} ne tient pas sur 32 bits.`); x.imm = v | 0; x.size = (v >= -2048 && v <= 2047) || !(x.imm & 0xfff) ? 4 : 8; } break;
        case 'dA': need(2, `${op} a0, msg`); x.rd = reg(a[0], 'Le premier opérande'); x.sym = sym(a[1]); x.size = 8; break;
        case 'du': need(2, `${op} a0, 1`); x.rd = reg(a[0], 'Le premier opérande'); x.imm = im(a[1], 0, 0xfffff); break;
        case 'B': need(1, `${op} label`); if (REG.has(a[0])) throw new Error(`« ${op} » attend un label ; pour sauter à l'adresse contenue dans un registre : \`jr ${a[0]}\`.`); x.sym = sym(a[0]); if (op !== 'j') x.size = 8; break;
        case 's': need(1, 'jr ra'); x.rs = reg(a[0], 'L\'opérande'); break;
        case 'jal': if (a.length === 2) { x.rd = reg(a[0], 'Le premier opérande'); x.sym = sym(a[1]); } else { need(1, 'jal label'); x.rd = 1; x.sym = sym(a[0]); } break;
        case 'jalr': {
          x.imm = 0;
          if (a.length === 1) { x.rd = 1; x.rs = reg(a[0], 'L\'opérande'); } else if (a.length === 3) { x.rd = reg(a[0], 'Le premier opérande'); x.rs = reg(a[1], 'Le deuxième opérande'); x.imm = im(a[2], -2048, 2047); } else { need(2, 'jalr x0, 0(ra)'); x.rd = reg(a[0], 'Le premier opérande'); if (/\(/.test(a[1])) mem(a[1]); else x.rs = reg(a[1], 'Le deuxième opérande'); }
          break;
        }
        default: if (a.length && op !== 'fence') throw new Error(`« ${op} » s'écrit tout seul, sans opérande.`);
      }
    } catch (e) { err(ln, e.message); return; }
    text.push(x); pc += x.size;
  }
  place();
  // adresses : le code, puis les données en lecture seule, les données, et les données à zéro
  const base = { text: 0x10000 };
  const up = (x) => (x + 15) & ~15;
  base.rodata = up(base.text + pc); base.data = up(base.rodata + data.rodata.length); base.bss = up(base.data + data.data.length);
  const heap = up(base.bss + data.bss.length);
  for (const l of labels.values()) l.addr = base[l.sec] + l.off;
  for (const v of vars) v.addr = base[v.sec] + v.off;
  const at = (s, ln) => { const m = /^([\w.$]+?)([+-]\d+)?$/.exec(s), l = labels.get(m[1]); if (!l) { err(ln, `Le label « ${m[1]} » n'existe pas${[...labels.keys()].some((k) => k.toLowerCase() === m[1].toLowerCase()) ? ' (attention aux majuscules)' : ''}.`); return 0; } return l.addr + (m[2] ? +m[2] : 0); };
  for (const f of fix) { const v = at(f.sym, f.ln); if (f.x) f.x.target = v; else for (let k = 0; k < 4; k++) data[f.sec][f.off + k] = (v >> (8 * k)) & 255; }
  for (const x of text) x.addr += base.text;
  if (!errors.length) {
    const st = labels.get('__start');
    if (!text.length) err(1, 'Le programme est vide : il faut une section .text avec le label __start.');
    else if (!st) err(text[0].line, labels.has('_start') || labels.has('main') ? 'Dans Jupiter, le programme commence au label `__start` (deux tirets bas).' : 'Il manque le label `__start:` : c\'est lui qui indique où commence le programme.');
    else if (st.sec !== 'text') err(st.line, 'Le label `__start` doit être dans la section .text.');
    else if (!globals.has('__start')) err(st.line, 'Il manque `.globl __start` au début : le label de départ doit être déclaré global.');
  }
  errors.sort((a, b) => a.line - b.line);
  const prog = { src: String(src), lines, text, labels, vars, data, base, heap, byAddr: new Map(text.map((x, i) => [x.addr, i])) };
  return { ok: !errors.length, errors, prog, text: errors.map((e) => `ligne ${e.line} : ${e.msg.replace(/`/g, '')}`).join('\n') };
};

/* ---------- la machine ---------- */
const STACK_TOP = 0xbffffff0, STACK = 65536;
RV.STACK_TOP = STACK_TOP;
class Machine {
  // o : {input: [lignes tapées], closed: plus rien ne sera tapé (tests)}
  constructor(prog, o) {
    this.p = prog; this.o = o || {};
    this.x = new Int32Array(32);
    this.x[2] = STACK_TOP | 0;
    this.pc = prog.labels.get('__start').addr;
    this.segs = [
      { n: 'rodata', a: prog.base.rodata, b: Uint8Array.from(prog.data.rodata), ro: true },
      { n: 'data', a: prog.base.data, b: Uint8Array.from(prog.data.data) },
      { n: 'bss', a: prog.base.bss, b: new Uint8Array(prog.data.bss.length) },
      { n: 'tas', a: prog.heap, b: new Uint8Array(0) },
      { n: 'pile', a: STACK_TOP + 16 - STACK, b: new Uint8Array(STACK) }
    ];
    this.bytes = []; this.input = (this.o.input || []).slice();
    this.steps = 0; this.state = 'run'; this.exit = null; this.err = null; this.wait = null;
    this.chg = null; this.wr = null; this.say = ''; this.calls = [];
  }
  get out() { return new TextDecoder().decode(Uint8Array.from(this.bytes)); }
  get line() { const i = this.p.byAddr.get(this.pc); return i === undefined ? null : this.p.text[i].line; }
  fail(msg, line) { this.state = 'error'; this.err = { msg, line }; }
  seg(a, n) { for (const s of this.segs) if (a >= s.a && a + n <= s.a + s.b.length) return s; return null; }
  load(a, n) {
    const s = this.seg(a, n);
    if (!s) throw new Error(this.bad(a, 'lire'));
    let v = 0; for (let k = n - 1; k >= 0; k--) v = v * 256 + s.b[a - s.a + k];
    return v;
  }
  store(a, n, v) {
    const s = this.seg(a, n);
    if (!s) throw new Error(this.bad(a, 'écrire'));
    if (s.ro) throw new Error(`Écriture interdite à l'adresse ${hex(a)} : elle est dans .rodata, qui est en lecture seule. Mets la variable dans .data.`);
    for (let k = 0; k < n; k++) s.b[a - s.a + k] = (v >>> (8 * k)) & 255;
    this.wr = { a, n };
  }
  bad(a, verb) {
    if (a >= this.p.base.text && a < this.p.base.rodata) return `Impossible de ${verb} à l'adresse ${hex(a)} : c'est le code du programme.`;
    return `Impossible de ${verb} à l'adresse ${a < 65536 ? a : hex(a)} : elle n'appartient pas au programme.${a < 65536 ? ' Ce registre contient un nombre, pas une adresse : charge l\'adresse avec `la`.' : ''}`;
  }
  cstr(a) { const b = []; for (let k = 0; k < 4096; k++) { const c = this.load(a + k, 1); if (!c) return b; b.push(c); } throw new Error('La chaîne à afficher n\'a pas de caractère nul à la fin (avec .ascii, il n\'est pas ajouté : utilise .string).'); }
  name(a) { for (const v of this.p.vars) if (v.addr === a) return v.name; for (const l of this.p.labels.values()) if (l.addr === a) return l.name; return null; }
  set(r, v) { v |= 0; if (r) { this.chg = { r, old: this.x[r], v }; this.x[r] = v; } }
  // exécute une ligne du programme ; renvoie faux si la machine s'arrête ou attend une saisie
  step() {
    if (this.state !== 'run') return false;
    const i = this.p.byAddr.get(this.pc);
    this.chg = null; this.wr = null; this.say = '';
    if (i === undefined) {
      const last = this.p.text[this.p.text.length - 1];
      if (this.pc === last.addr + last.size) this.fail('Le programme continue après sa dernière ligne : il faut l\'arrêter avec l\'appel système 10 (`li a0, 10` puis `ecall`).', last.line);
      else this.fail(`Saut à l'adresse ${hex(this.pc)}, où il n'y a pas de code. Un \`ret\` sans \`call\`, ou un registre ra écrasé par un autre \`call\` ?`, this.prev);
      return false;
    }
    const t = this.p.text[i], x = this.x;
    this.prev = t.line; this.cur = t.line;
    let next = t.addr + t.size;
    try { next = this.exec(t, next); } catch (e) { if (!(e instanceof Error) || e instanceof TypeError || e instanceof ReferenceError) throw e; this.fail(e.message, t.line); return false; }
    if (this.state === 'input') return false;
    x[0] = 0; this.pc = next >>> 0; this.steps++;
    return this.state === 'run';
  }
  exec(t, next) {
    const x = this.x, A = ABI[t.rd], S = ABI[t.rs], T = ABI[t.rt], a = x[t.rs], b = x[t.rt], op = t.op;
    const res = (v, txt) => { this.set(t.rd, v); this.say = `${A} ← ${txt}` + (/=/.test(txt) || txt === String(v | 0) ? '' : ` = ${v | 0}`) + (t.rd ? '' : ' (zero reste à 0)'); return next; };
    const cmp = (ok, txt) => { this.set(t.rd, +ok); this.say = `${A} ← ${+ok} (${txt} : ${ok ? 'vrai' : 'faux'})`; return next; };
    const go = (ok, txt) => { this.say = `${txt} : ${ok ? `vrai, on saute à ${t.sym}` : 'faux, on continue à la ligne suivante'}`; return ok ? t.target : next; };
    switch (op) {
      case 'add': return res(a + b, `${S} + ${T} : ${a} + ${b} = ${(a + b) | 0}`);
      case 'sub': return res(a - b, `${S} − ${T} : ${a} − ${b < 0 ? `(${b})` : b} = ${(a - b) | 0}`);
      case 'mul': return res(Math.imul(a, b), `${a} × ${b} = ${Math.imul(a, b)}`);
      case 'mulh': return res(Number((BigInt(a) * BigInt(b)) >> 32n), `les 32 bits de poids fort de ${a} × ${b}`);
      case 'mulhu': return res(Number(BigInt.asIntN(32, (BigInt(a >>> 0) * BigInt(b >>> 0)) >> 32n)), `les 32 bits de poids fort de ${a >>> 0} × ${b >>> 0} (non signés)`);
      case 'mulhsu': return res(Number(BigInt.asIntN(32, (BigInt(a) * BigInt(b >>> 0)) >> 32n)), 'les 32 bits de poids fort du produit');
      case 'div': return res(b ? (a / b) | 0 : -1, b ? `${a} ÷ ${b}, quotient ${(a / b) | 0}` : 'division par zéro : −1');
      case 'divu': return res(b ? Math.floor((a >>> 0) / (b >>> 0)) : -1, b ? `${a >>> 0} ÷ ${b >>> 0} (non signés), quotient` : 'division par zéro');
      case 'rem': return res(b ? a % b : a, b ? `reste de ${a} ÷ ${b}` : 'reste d\'une division par zéro');
      case 'remu': return res(b ? (a >>> 0) % (b >>> 0) : a, 'reste de la division non signée');
      case 'and': return res(a & b, `${S} ET ${T} : ${a} & ${b} = ${a & b}`);
      case 'or': return res(a | b, `${S} OU ${T} : ${a} | ${b} = ${a | b}`);
      case 'xor': return res(a ^ b, `${S} OU EXCLUSIF ${T} : ${a} ^ ${b} = ${a ^ b}`);
      case 'sll': return res(a << (b & 31), `${a} décalé de ${b & 31} vers la gauche`);
      case 'srl': return res(a >>> (b & 31), `${a} décalé de ${b & 31} vers la droite (des 0 entrent à gauche)`);
      case 'sra': return res(a >> (b & 31), `${a} décalé de ${b & 31} vers la droite (le signe est recopié)`);
      case 'slt': return cmp(a < b, `${a} < ${b}`);
      case 'sltu': return cmp((a >>> 0) < (b >>> 0), `${a >>> 0} < ${b >>> 0}, non signés`);
      case 'addi': return res(a + t.imm, t.rs ? `${S} ${t.imm < 0 ? '−' : '+'} ${Math.abs(t.imm)} : ${a} ${t.imm < 0 ? '−' : '+'} ${Math.abs(t.imm)} = ${(a + t.imm) | 0}` : String(t.imm));
      case 'andi': return res(a & t.imm, `${a} & ${t.imm} = ${a & t.imm}`);
      case 'ori': return res(a | t.imm, `${a} | ${t.imm} = ${a | t.imm}`);
      case 'xori': return res(a ^ t.imm, `${a} ^ ${t.imm} = ${a ^ t.imm}`);
      case 'slti': return cmp(a < t.imm, `${a} < ${t.imm}`);
      case 'sltiu': return cmp((a >>> 0) < (t.imm >>> 0), `${a >>> 0} < ${t.imm >>> 0}, non signés`);
      case 'slli': return res(a << t.imm, `${a} décalé de ${t.imm} vers la gauche (× ${2 ** t.imm})`);
      case 'srli': return res(a >>> t.imm, `${a} décalé de ${t.imm} vers la droite (des 0 entrent à gauche)`);
      case 'srai': return res(a >> t.imm, `${a} décalé de ${t.imm} vers la droite (le signe est recopié)`);
      case 'mv': return res(a, `copie de ${S}`);
      case 'not': return res(~a, `tous les bits de ${S} inversés`);
      case 'neg': return res(-a, `l'opposé de ${a}`);
      case 'seqz': return cmp(a === 0, `${a} = 0`);
      case 'snez': return cmp(a !== 0, `${a} ≠ 0`);
      case 'sltz': return cmp(a < 0, `${a} < 0`);
      case 'sgtz': return cmp(a > 0, `${a} > 0`);
      case 'li': return res(t.imm, String(t.imm));
      case 'la': case 'lla': this.set(t.rd, t.target); this.say = `${A} ← adresse de ${t.sym} (${hex(t.target)})`; return next;
      case 'lui': return res(t.imm << 12, `${t.imm} × 4096`);
      case 'auipc': return res(t.addr + (t.imm << 12), `adresse de cette instruction + ${t.imm} × 4096`);
      case 'nop': case 'fence': this.say = 'ne fait rien'; return next;
      case 'lw': case 'lh': case 'lhu': case 'lb': case 'lbu': {
        const w = { lw: 4, lh: 2, lhu: 2, lb: 1, lbu: 1 }[op], ad = t.sym ? t.target : (a + t.imm) >>> 0;
        let v = this.load(ad, w); if (op === 'lh') v = (v << 16) >> 16; else if (op === 'lb') v = (v << 24) >> 24;
        const n = this.name(ad);
        this.set(t.rd, v); this.say = `${A} ← ${w} octet${w > 1 ? 's' : ''} lu${w > 1 ? 's' : ''} en mémoire à l'adresse ${hex(ad)}${n ? ` (${n})` : ''} = ${v | 0}`; return next;
      }
      case 'sw': case 'sh': case 'sb': {
        const w = { sw: 4, sh: 2, sb: 1 }[op], ad = t.sym ? t.target : (a + t.imm) >>> 0;
        if (t.sym) this.set(t.tmp, t.target);
        this.store(ad, w, b); const n = this.name(ad);
        this.say = `mémoire à l'adresse ${hex(ad)}${n ? ` (${n})` : ''} ← ${T} (${w === 4 ? b : b & (w === 2 ? 65535 : 255)}), sur ${w} octet${w > 1 ? 's' : ''}`; return next;
      }
      case 'beq': return go(a === b, `${S} = ${T} (${a} = ${b})`);
      case 'bne': return go(a !== b, `${S} ≠ ${T} (${a} ≠ ${b})`);
      case 'blt': return go(a < b, `${S} < ${T} (${a} < ${b})`);
      case 'bge': return go(a >= b, `${S} ≥ ${T} (${a} ≥ ${b})`);
      case 'bgt': return go(a > b, `${S} > ${T} (${a} > ${b})`);
      case 'ble': return go(a <= b, `${S} ≤ ${T} (${a} ≤ ${b})`);
      case 'bltu': return go((a >>> 0) < (b >>> 0), `${S} < ${T} non signés (${a >>> 0} < ${b >>> 0})`);
      case 'bgeu': return go((a >>> 0) >= (b >>> 0), `${S} ≥ ${T} non signés (${a >>> 0} ≥ ${b >>> 0})`);
      case 'bgtu': return go((a >>> 0) > (b >>> 0), `${S} > ${T} non signés (${a >>> 0} > ${b >>> 0})`);
      case 'bleu': return go((a >>> 0) <= (b >>> 0), `${S} ≤ ${T} non signés (${a >>> 0} ≤ ${b >>> 0})`);
      case 'beqz': return go(a === 0, `${S} = 0 (${a} = 0)`);
      case 'bnez': return go(a !== 0, `${S} ≠ 0 (${a} ≠ 0)`);
      case 'blez': return go(a <= 0, `${S} ≤ 0 (${a} ≤ 0)`);
      case 'bgez': return go(a >= 0, `${S} ≥ 0 (${a} ≥ 0)`);
      case 'bltz': return go(a < 0, `${S} < 0 (${a} < 0)`);
      case 'bgtz': return go(a > 0, `${S} > 0 (${a} > 0)`);
      case 'j': this.say = `saut à ${t.sym}, sans rien mémoriser`; return t.target;
      case 'tail': this.say = `saut à ${t.sym}`; return t.target;
      case 'call': case 'jal': {
        const rd = op === 'call' ? 1 : t.rd, li = this.p.byAddr.get(next), back = li === undefined ? null : this.p.text[li].line;
        this.set(rd, next); this.say = rd ? `${ABI[rd]} ← adresse de retour${back ? ` (ligne ${back})` : ''}, puis saut à ${t.sym}` : `saut à ${t.sym}`;
        return t.target;
      }
      case 'jalr': case 'jr': case 'ret': {
        const rs = op === 'ret' ? 1 : t.rs, to = (x[rs] + (t.imm || 0)) & ~1, li = this.p.byAddr.get(to >>> 0);
        if (op === 'jalr') this.set(t.rd, next);
        this.say = `retour à l'adresse contenue dans ${ABI[rs]}${li === undefined ? '' : ` (ligne ${this.p.text[li].line})`}`;
        return to >>> 0;
      }
      case 'ebreak': this.say = 'point d\'arrêt'; return next;
      case 'ecall': return this.ecall(next, t);
    }
    throw new Error(`Instruction « ${op} » non simulée.`);
  }
  // une ligne tapée au clavier, ou null s'il faut l'attendre
  read(kind, next) {
    if (this.input.length) return this.input.shift();
    if (this.o.closed) throw new Error('Le programme attend une saisie au clavier alors qu\'il n\'y a plus rien à lire.');
    this.state = 'input'; this.wait = { kind, next }; return null;
  }
  type(s) { this.input.push(s); if (this.state === 'input') { this.state = 'run'; this.wait = null; } }
  ecall(next) {
    const x = this.x, n = x[10], a1 = x[11], put = (b) => { this.bytes.push(...b); };
    const enc = (s) => new TextEncoder().encode(s);
    switch (n) {
      case 1: put(enc(String(a1))); this.say = `service 1 : affiche l'entier contenu dans a1 (${a1})`; return next;
      case 4: { const b = this.cstr(a1 >>> 0); put(b); this.say = `service 4 : affiche la chaîne dont l'adresse est dans a1 (« ${new TextDecoder().decode(Uint8Array.from(b)).replace(/\n/g, '\\n')} »)`; return next; }
      case 5: {
        const s = this.read('int', next); if (s === null) return next;
        const v = parseInt(s.trim(), 10);
        if (!/^\s*[-+]?\d+\s*$/.test(s)) throw new Error(`Le service 5 attend un nombre entier, et « ${s} » n'en est pas un.`);
        this.set(10, v); this.say = `service 5 : lit un entier au clavier, résultat dans a0 (${v | 0})`; return next;
      }
      case 8: {
        const len = x[12];
        if (len < 1) throw new Error('Le service 8 (lire une chaîne) a besoin de la taille du tampon dans a2.');
        const s = this.read('string', next); if (s === null) return next;
        const b = [...enc(s)].slice(0, len - 1), a = a1 >>> 0;
        b.forEach((c, k) => this.store(a + k, 1, c)); this.store(a + b.length, 1, 0);
        this.wr = { a, n: b.length + 1 };
        const nm = this.name(a);
        this.say = `service 8 : lit une chaîne (au plus a2 − 1 = ${len - 1} caractères) et la range à l'adresse contenue dans a1${nm ? ` (${nm})` : ''}, avec un octet nul à la fin`; return next;
      }
      case 9: { const h = this.segs[3], old = h.a + h.b.length, nb = new Uint8Array(Math.max(0, h.b.length + a1)); nb.set(h.b.subarray(0, nb.length)); h.b = nb; this.set(10, old); this.say = `service 9 : réserve ${a1} octets dans le tas, adresse dans a0`; return next; }
      case 10: this.state = 'exit'; this.exit = 0; this.say = 'service 10 : fin du programme'; return next;
      case 11: put([a1 & 255]); this.say = `service 11 : affiche le caractère de code a1 (${a1})`; return next;
      case 12: { const s = this.read('char', next); if (s === null) return next; const c = enc(s + '\n')[0]; this.set(10, c); this.say = `service 12 : lit un caractère, code dans a0 (${c})`; return next; }
      case 17: this.state = 'exit'; this.exit = a1; this.say = `service 17 : fin du programme avec le code ${a1}`; return next;
      case 2: case 3: case 6: case 7: throw new Error(`Le service ${n} concerne les nombres à virgule : il n'est pas simulé ici.`);
    }
    throw new Error(`Aucun service ne porte le numéro ${n}. Avec Jupiter, le numéro du service va dans a0 et son argument dans a1${x[17] >= 1 && x[17] <= 17 ? ' (et non dans a7 et a0, comme dans d\'autres simulateurs)' : ''}.`);
  }
  run(max) {
    const n = max || 200000;
    while (this.state === 'run' && this.steps < n) this.step();
    if (this.state === 'run') this.loop = true;
    return this;
  }
}
RV.Machine = Machine;

/* exécution complète, pour les tests : {ok, out, exit, err, loop} */
RV.exec = function (src, o) {
  const b = typeof src === 'string' ? RV.assemble(src) : src;
  if (!b.ok) return { ok: false, build: b, out: '', err: null };
  const m = new Machine(b.prog, { input: (o && o.input) || [], closed: true });
  m.run((o && o.max) || 200000);
  return { ok: true, build: b, m, out: m.out, exit: m.exit, err: m.err, loop: !!m.loop, left: m.input.length };
};

/* contenu lisible d'une variable (chaîne, entiers, zone réservée) */
RV.show = function (m, v) {
  const out = [];
  for (const it of v.items) {
    const a = v.addr - v.off + it.off;
    if (it.kind === 'int') for (let k = 0; k < it.n; k++) { const x = m.load(a + k * it.w, it.w); out.push(String(it.w === 4 ? x | 0 : it.w === 2 ? (x << 16) >> 16 : (x << 24) >> 24)); } else {
      const b = []; for (let k = 0; k < it.n; k++) b.push(m.load(a + k, 1));
      const z = b.indexOf(0);
      out.push(it.kind === 'zone' && !b.some((c) => c) ? `${it.n} octets à 0` : '"' + new TextDecoder().decode(Uint8Array.from(z < 0 ? b : b.slice(0, z))).replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"');
    }
  }
  return out.join(', ');
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
if (typeof module !== 'undefined') module.exports = globalThis.RV;
