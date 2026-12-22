/* Révisions Prog Système : commandes Linux simulées et petit bash.
   cmds.js : chaque commande est un générateur JavaScript qui tourne comme un vrai processus du noyau simulé
   (elle a un pid, on la voit dans ps, on peut la tuer, la mettre dans un tube…). */
(function (G) {
'use strict';
const CC = G.CC;
const E = CC.ERRNO, ERR = CC.STRERR, O = CC.OFLAGS, HOME = CC.HOME;
const bytes = (s) => CC.strBytes(String(s));
const txt = (b) => CC.decodeUtf8(b);
class Exit { constructor(c) { this.exit = c; } }

class Api {
  constructor(k, p, args) { this.k = k; this.p = p; this.args = args; this.name = args[0]; this.tty1 = null; }
  *write(fd, b) {
    b = typeof b === 'string' ? bytes(b) : b;
    while (b.length) {
      const r = this.k.writeP(this.p, fd, b);
      if (r.wait) { yield r.wait; continue; }
      if (r < 0) throw new Exit(1);
      b = b.slice(r);
    }
  }
  *out(s) { yield* this.write(1, s); }
  *err(s) { yield* this.write(2, s); }
  *read(fd, n) { for (;;) { const r = this.k.readP(this.p, fd, n || 4096); if (r.wait) { yield r.wait; continue; } if (r.err) { yield* this.err(`${this.name}: read error: ${ERR[r.err]}\n`); throw new Exit(1); } return r.data; } }
  *readAll(fd) { let b = []; for (;;) { const d = yield* this.read(fd); if (!d.length) return b; b = b.concat(d); } }
  // ouvre un fichier en lecture (null et message d'erreur en cas d'échec)
  *open(path, fl, mode) { const s = {}; for (;;) { const r = this.k.openP(this.p, path, fl || 0, mode == null ? 0o666 : mode, s); if (r.wait) { yield r.wait; continue; } return r; } }
  *inputs(files, each) {
    let code = 0;
    if (!files.length) { yield* each(0, null); return 0; }
    for (const f of files) {
      if (f === '-') { yield* each(0, '-'); continue; }
      const l = this.k.vfs.look(this.p.cwd, f);
      if (l.node && l.node.type === 'dir') { yield* this.err(`${this.name}: ${f}: Is a directory\n`); code = 1; continue; }
      const fd = yield* this.open(f);
      if (fd < 0) { yield* this.err(`${this.name}: ${f}: ${ERR[-fd]}\n`); code = 1; continue; }
      yield* each(fd, f);
      this.k.closeFd(this.p, fd);
    }
    return code;
  }
  *sleep(us) { const end = this.k.clock + us; while (this.k.clock < end) yield { deadline: end, desc: 'dort', kind: 'sleep' }; }
  isatty(fd) { const f = this.p.fds.get(fd); return !!f && f.of.type === 'tty'; }
  opts(spec) {
    // options courtes regroupées ; spec : lettres, suivies de « : » si elles prennent une valeur
    const o = {}, rest = [];
    const a = this.args.slice(1);
    for (let i = 0; i < a.length; i++) {
      const x = a[i];
      if (x === '--') { rest.push(...a.slice(i + 1)); break; }
      if (/^--/.test(x)) { const [k, v] = x.slice(2).split('='); o['--' + k] = v === undefined ? true : v; continue; }
      if (!/^-./.test(x)) { rest.push(x); continue; }
      for (let j = 1; j < x.length; j++) {
        const c = x[j], q = spec.indexOf(c);
        if (q < 0) { o.bad = c; continue; }
        if (spec[q + 1] === ':') { o[c] = x.slice(j + 1) || a[++i]; break; }
        o[c] = true;
      }
    }
    o._ = rest;
    return o;
  }
  *bad(o) { if (!o.bad) return false; yield* this.err(`${this.name}: invalid option -- '${o.bad}'\nTry '${this.name || '/bin/' + this.p.comm} --help' for more information.\n`); return true; }
}
CC.Api = Api;

const C = CC.CMDS = {};
const pad = (s, n) => { s = String(s); return s.length >= n ? s : ' '.repeat(n - s.length) + s; };
const padr = (s, n) => { s = String(s); return s.length >= n ? s : s + ' '.repeat(n - s.length); };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n) => String(n).padStart(2, '0');
const user = (n) => (n === 0 ? 'root' : 'etudiant');

/* ---------- fichiers ---------- */
const sizeOf = (n) => (n.buf ? n.buf.length : n.data ? n.data.length : n.size || (n.type === 'dir' ? 4096 : 0));
// taille lisible (ls -h) : arrondie vers le haut, une décimale sous 10
const human = (n) => { let i = 0; while (n >= 1024 && i < 4) { n /= 1024; i++; } return i ? (Math.ceil(n * 10) / 10 < 10 ? (Math.ceil(n * 10) / 10).toFixed(1) : Math.ceil(n)) + 'KMGT'[i - 1] : String(n); };
const modeStr = (n) => ({ dir: 'd', fifo: 'p', null: 'c', tty: 'c' }[n.type] || '-') + [256, 128, 64, 32, 16, 8, 4, 2, 1].map((b, i) => (n.mode & b ? 'rwx'[i % 3] : '-')).join('').replace(/.$/, (c) => (n.mode & 0o1000 ? 't' : c));
C.ls = function* (a) {
  const o = a.opts('alAh1idFrtR');
  if (yield* a.bad(o)) return 2;
  const v = a.k.vfs, tty = a.isatty(1);
  let code = 0;
  const files = [], dirs = [];
  for (const f of o._.length ? o._ : ['.']) {
    const l = v.look(a.p.cwd, f);
    if (l.err || !l.node) { yield* a.err(`${a.name}: cannot access '${f}': ${ERR[l.err || E.ENOENT]}\n`); code = 2; continue; }
    if (l.node.type === 'dir' && !o.d) dirs.push([f, l]); else files.push([f, l.node]);
  }
  files.sort((x, y) => x[0].localeCompare(y[0]));
  const show = function* (list, total) {
    if (o.t) list.sort((x, y) => y[1].mtime - x[1].mtime);
    if (o.r) list.reverse();
    if (!o.l) {
      if (!list.length) return;
      const names = list.map((x) => (/[ ']/.test(x[0]) && tty ? `'${x[0]}'` : x[0]));
      yield* a.out(tty && !o['1'] ? names.join('  ') + '\n' : names.join('\n') + '\n');
      return;
    }
    const kb = list.reduce((s, x) => s + (x[1].type === 'file' ? Math.ceil(sizeOf(x[1]) / 4096) * 4 : x[1].type === 'dir' ? 4 : 0), 0), sz = (n) => (o.h ? human(sizeOf(n)) : String(sizeOf(n)));
    if (total) yield* a.out(`total ${o.h ? human(kb * 1024) : kb}\n`);
    const w = Math.max(...list.map((x) => sz(x[1]).length), 1);
    for (const [n, nd] of list) { const d = new Date(nd.mtime * 1000); yield* a.out(`${modeStr(nd)} ${nd.type === 'dir' ? 2 : 1} ${padr(user(nd.uid), 8)} ${padr(user(nd.uid), 8)} ${pad(sz(nd), w)} ${MON[d.getMonth()]} ${pad(d.getDate(), 2)} ${p2(d.getHours())}:${p2(d.getMinutes())} ${n}\n`); }
  };
  if (files.length) yield* show(files, false);
  let first = !files.length;
  for (const [f, l] of dirs) {
    if (!v.may(l.node, 4)) { yield* a.err(`${a.name}: cannot open directory '${f}': Permission denied\n`); code = 2; continue; }
    if (dirs.length + files.length > 1) { yield* a.out(`${first ? '' : '\n'}${f}:\n`); }
    first = false;
    let list = v.list(l.path).map((n) => [n, v.get((l.path === '/' ? '' : l.path) + '/' + n)]);
    if (!o.a && !o.A) list = list.filter((x) => x[0][0] !== '.');
    if (o.a) list = [['.', l.node], ['..', l.dir || l.node]].concat(list);
    yield* show(list, true);
  }
  return code;
};
C.cat = function* (a) { return yield* a.inputs(a.opts('n')._, function* (fd) { for (;;) { const d = yield* a.read(fd); if (!d.length) return; yield* a.out(d); } }); };
C.tee = function* (a) { const o = a.opts('a'), fds = []; for (const f of o._) { const fd = yield* a.open(f, O.WRONLY | O.CREAT | (o.a ? O.APPEND : O.TRUNC)); if (fd >= 0) fds.push(fd); } for (;;) { const d = yield* a.read(0); if (!d.length) return 0; yield* a.out(d); for (const f of fds) yield* a.write(f, d); } };
const lines = (b) => { const s = txt(b), l = s.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
C.wc = function* (a) {
  const o = a.opts('lwc'), all = !o.l && !o.w && !o.c, tot = [0, 0, 0];
  let n = 0;
  const fmt = (r, f) => { const c = [r[0], r[1], r[2]].filter((x, i) => all || o['lwc'[i]]); return (c.length === 1 ? String(c[0]) : c.map((x) => pad(x, 7)).join(' ')) + (f ? ' ' + f : '') + '\n'; };
  const code = yield* a.inputs(o._, function* (fd, f) { const b = yield* a.readAll(fd), s = txt(b), r = [b.filter((x) => x === 10).length, (s.match(/\S+/g) || []).length, b.length]; r.forEach((x, i) => { tot[i] += x; }); n++; yield* a.out(fmt(r, f)); });
  if (n > 1) yield* a.out(fmt(tot, 'total'));
  return code;
};
C.head = function* (a) {
  if (/^-\d+$/.test(a.args[1] || '')) a.args.splice(1, 1, '-n', a.args[1].slice(1));
  const o = a.opts('n:c:'), n = o.n === undefined ? 10 : +o.n;
  return yield* a.inputs(o._, function* (fd) { let k = 0; if (n <= 0) return; for (;;) { const d = yield* a.read(fd); if (!d.length) return; let i = 0; for (; i < d.length && k < n; i++) if (d[i] === 10) k++; yield* a.out(d.slice(0, i)); if (k >= n) return; } });
};
C.tail = function* (a) { if (/^-\d+$/.test(a.args[1] || '')) a.args.splice(1, 1, '-n', a.args[1].slice(1)); const o = a.opts('n:f'), n = o.n === undefined ? 10 : +o.n; return yield* a.inputs(o._, function* (fd) { const l = lines(yield* a.readAll(fd)).slice(-n || 1e9); if (l.length) yield* a.out(l.join('\n') + '\n'); }); };
C.sort = function* (a) { const o = a.opts('nru'); let l = []; const c = yield* a.inputs(o._, function* (fd) { l = l.concat(lines(yield* a.readAll(fd))); }); l.sort(o.n ? (x, y) => parseFloat(x) - parseFloat(y) : (x, y) => (x < y ? -1 : x > y ? 1 : 0)); if (o.r) l.reverse(); if (o.u) l = l.filter((x, i) => x !== l[i - 1]); if (l.length) yield* a.out(l.join('\n') + '\n'); return c; };
C.grep = function* (a) {
  const o = a.opts('vicnEw'); const pat = o._.shift();
  if (pat === undefined) { yield* a.err('Usage: grep [OPTION]... PATTERNS [FILE]...\n'); return 2; }
  let re; try { re = new RegExp(o.w ? `\\b(?:${pat})\\b` : pat, o.i ? 'i' : ''); } catch (e) { re = { test: (s) => s.includes(pat) }; }
  let hit = 0; const many = o._.length > 1;
  yield* a.inputs(o._, function* (fd, f) { let n = 0, i = 0; for (const l of lines(yield* a.readAll(fd))) { i++; if (re.test(l) !== !!o.v) { n++; if (!o.c) yield* a.out((many ? f + ':' : '') + (o.n ? i + ':' : '') + l + '\n'); } } if (o.c) yield* a.out((many ? f + ':' : '') + n + '\n'); hit += n; });
  return hit ? 0 : 1;
};
C.mkdir = function* (a) {
  const o = a.opts('pm:');
  if (yield* a.bad(o)) return 1;
  if (!o._.length) { yield* a.err(`${a.name}: missing operand\nTry '${a.name} --help' for more information.\n`); return 1; }
  let code = 0;
  for (const f of o._) {
    if (o.p) { let c = f[0] === '/' ? '' : '.'; let e = 0; for (const x of f.split('/').filter(Boolean)) { c += '/' + x; const r = a.k.vfs.create(a.p.cwd, c, { type: 'dir', mode: 0o755 }); if (r.err && r.err !== E.EEXIST) { e = r.err; break; } } if (e) { yield* a.err(`${a.name}: cannot create directory '${f}': ${ERR[e]}\n`); code = 1; } continue; }
    const r = a.k.vfs.create(a.p.cwd, f, { type: 'dir', mode: 0o777 & ~a.p.umask });
    if (r.err) { yield* a.err(`${a.name}: cannot create directory '${f}': ${ERR[r.err]}\n`); code = 1; }
  }
  return code;
};
C.mkfifo = function* (a) { const o = a.opts('m:'); let c = 0; if (!o._.length) { yield* a.err('mkfifo: missing operand\n'); return 1; } for (const f of o._) { const r = a.k.vfs.create(a.p.cwd, f, { type: 'fifo', mode: o.m ? parseInt(o.m, 8) : 0o666 & ~a.p.umask }); if (r.err) { yield* a.err(`${a.name}: cannot create fifo '${f}': ${ERR[r.err]}\n`); c = 1; } } return c; };
C.rmdir = function* (a) { let c = 0; for (const f of a.opts('p')._) { const e = CC.rmdir(a.k.vfs, a.p.cwd, f); if (e) { yield* a.err(`rmdir: failed to remove '${f}': ${ERR[e]}\n`); c = 1; } } return c; };
C.rm = function* (a) {
  const o = a.opts('rfRiv'), v = a.k.vfs; let c = 0;
  if (!o._.length && !o.f) { yield* a.err('rm: missing operand\n'); return 1; }
  for (const f of o._) {
    const l = v.look(a.p.cwd, f);
    if (l.node && l.node.type === 'dir') { if (!o.r && !o.R) { yield* a.err(`rm: cannot remove '${f}': Is a directory\n`); c = 1; continue; } if (!v.may(l.dir || l.node, 2) || l.node.uid === 0) { yield* a.err(`rm: cannot remove '${f}': Permission denied\n`); c = 1; continue; } for (const q of [...v.nodes.keys()]) if (q === l.path || q.startsWith(l.path + '/')) v.nodes.delete(q); continue; }
    const e = v.unlink(a.p.cwd, f);
    if (e && !(o.f && e === E.ENOENT)) { yield* a.err(`rm: cannot remove '${f}': ${ERR[e]}\n`); c = 1; }
  }
  return c;
};
C.unlink = C.rm;
C.touch = function* (a) { let c = 0; for (const f of a.opts('c')._) { const l = a.k.vfs.look(a.p.cwd, f); if (l.node) { l.node.mtime = a.k.time(); continue; } const r = l.err ? l : a.k.vfs.create(a.p.cwd, f, {}); if (r.err) { yield* a.err(`touch: cannot touch '${f}': ${ERR[r.err]}\n`); c = 1; } } return c; };
C.chmod = function* (a) { const [m, ...fs] = a.args.slice(1); for (const f of fs) { const l = a.k.vfs.look(a.p.cwd, f); if (!l.node) { yield* a.err(`chmod: cannot access '${f}': No such file or directory\n`); return 1; } if (l.node.uid !== 1000) { yield* a.err(`chmod: changing permissions of '${f}': Operation not permitted\n`); return 1; } if (/^[0-7]+$/.test(m)) l.node.mode = parseInt(m, 8); else { const q = /^([ugoa]*)([+-=])([rwx]+)$/.exec(m); if (!q) { yield* a.err(`chmod: invalid mode: '${m}'\n`); return 1; } let b = 0; for (const x of q[3]) b |= { r: 4, w: 2, x: 1 }[x]; let mk = 0; for (const w of q[1] || 'a') mk |= { u: b << 6, g: b << 3, o: b, a: b << 6 | b << 3 | b }[w]; l.node.mode = q[2] === '-' ? l.node.mode & ~mk : l.node.mode | mk; } } return 0; };
C.cp = function* (a) { const v = a.k.vfs, f = a.opts('rR')._; if (f.length < 2) { yield* a.err('cp: missing file operand\n'); return 1; } const l = v.look(a.p.cwd, f[0]); if (!l.node) { yield* a.err(`cp: cannot stat '${f[0]}': No such file or directory\n`); return 1; } let d = v.look(a.p.cwd, f[1]); if (d.node && d.node.type === 'dir') d = v.look(a.p.cwd, f[1] + '/' + f[0].split('/').pop()); if (d.err) { yield* a.err(`cp: cannot create regular file '${f[1]}': ${ERR[d.err]}\n`); return 1; } v.put(d.path, Object.assign({}, l.node, { data: l.node.data ? l.node.data.slice() : null, uid: 1000, mode: l.node.mode & 0o755 })); return 0; };
C.mv = function* (a) { const v = a.k.vfs, f = a.opts('f')._; if (f.length < 2) { yield* a.err('mv: missing file operand\n'); return 1; } const l = v.look(a.p.cwd, f[0]); if (!l.node) { yield* a.err(`mv: cannot stat '${f[0]}': No such file or directory\n`); return 1; } let d = v.look(a.p.cwd, f[1]); if (d.node && d.node.type === 'dir') d = v.look(a.p.cwd, f[1] + '/' + f[0].split('/').pop()); v.nodes.delete(l.path); v.nodes.set(d.path, l.node); return 0; };

/* ---------- divers ---------- */
C.echo = function* (a) { let l = a.args.slice(1), nl = true, esc = false; while (/^-[neE]+$/.test(l[0] || '')) { if (l[0].includes('n')) nl = false; if (l[0].includes('e')) esc = true; l.shift(); } let s = l.join(' '); if (esc) s = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'); yield* a.out(s + (nl ? '\n' : '')); return 0; };
C.printf = function* (a) { const f = (a.args[1] || '').replace(/\\n/g, '\n').replace(/\\t/g, '\t'); let i = 2; do { yield* a.out(f.replace(/%[sd]/g, () => a.args[i++] || '')); } while (i < a.args.length && /%[sd]/.test(f)); return 0; };
C.true = function* () { return 0; }; C.false = function* () { return 1; };
C.sleep = function* (a) { const n = a.args.slice(1); if (!n.length) { yield* a.err('sleep: missing operand\nTry \'sleep --help\' for more information.\n'); return 1; } let t = 0; for (const x of n) { const m = /^(\d*\.?\d+)([smhd]?)$/.exec(x); if (!m) { yield* a.err(`sleep: invalid time interval '${x}'\nTry 'sleep --help' for more information.\n`); return 1; } t += +m[1] * { '': 1, s: 1, m: 60, h: 3600, d: 86400 }[m[2]]; } yield* a.sleep(t * 1e6); return 0; };
C.yes = function* (a) { const s = (a.args.slice(1).join(' ') || 'y') + '\n'; const b = bytes(s.repeat(Math.max(1, Math.floor(1024 / s.length)))); for (;;) { yield* a.out(b); yield { deadline: a.k.clock + 200 }; } };
C.seq = function* (a) { const n = a.args.slice(1).map(Number); const [f, s, l] = n.length === 1 ? [1, 1, n[0]] : n.length === 2 ? [n[0], 1, n[1]] : n; let o = ''; for (let i = f; s > 0 ? i <= l : i >= l; i += s) o += i + '\n'; yield* a.out(o); return 0; };
C.pwd = function* (a) { yield* a.out(a.p.cwd + '\n'); return 0; };
C.whoami = function* (a) { yield* a.out('etudiant\n'); return 0; };
C.id = function* (a) { yield* a.out('uid=1000(etudiant) gid=1000(etudiant) groups=1000(etudiant),27(sudo)\n'); return 0; };
C.uname = function* (a) { yield* a.out(a.args.includes('-a') ? 'Linux polytech 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux\n' : a.args.includes('-r') ? '6.8.0-45-generic\n' : 'Linux\n'); return 0; };
C.nproc = function* (a) { yield* a.out('4\n'); return 0; };
C.date = function* (a) { const d = new Date(a.k.time() * 1000); yield* a.out(`${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${MON[d.getMonth()]} ${pad(d.getDate(), 2)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} CET ${d.getFullYear()}\n`); return 0; };
C.env = function* (a) { const e = a.p.env || { SHELL: '/bin/bash', PWD: a.p.cwd, HOME, USER: 'etudiant', PATH: '/usr/local/bin:/usr/bin:/bin' }; for (const k of Object.keys(e)) yield* a.out(`${k}=${e[k]}\n`); return 0; };

/* ---------- processus ---------- */
const hms = (us) => { const s = Math.floor(us / 1e6); return `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`; };
const stat = (k, p) => {
  let s = p.state === 'Z' ? 'Z' : p.stopped ? 'T' : p.sys ? 'S' : p.threads.some((t) => t.state === 'run') ? 'R' : 'S';
  if (p.pid === p.sid && !p.fake) s += 's';
  if (p.alive && p.threads.filter((t) => t.state !== 'end').length > 1) s += 'l';
  if (p.tty && p.tty.fg === p.pgid) s += '+';
  return s;
};
const cmdline = (p) => (p.state === 'Z' ? `[${p.comm}] <defunct>` : p.args.join(' '));
CC.procStat = stat;
C.ps = function* (a) {
  const k = a.k, me = a.p, raw = a.args.slice(1);
  let all = false, full = false, aux = false, forest = false, cols = null, pids = null, cname = null;
  for (let i = 0; i < raw.length; i++) {
    let x = raw[i];
    if (x === '--forest') { forest = true; continue; }
    if (x === '-o' || x === 'o' || x === '-eo' || x === '-ao') { cols = (raw[++i] || '').split(','); if (x !== '-o' && x !== 'o') all = true; continue; }
    if (x === '-p' || x === '--pid') { pids = (raw[++i] || '').split(',').map(Number); continue; }
    if (x === '--ppid') { const q = +raw[++i]; pids = [...k.procs.values()].filter((p) => p.ppid === q).map((p) => p.pid); continue; }
    if (x === '-C') { cname = raw[++i]; all = true; continue; }
    if (/^\d+$/.test(x)) { pids = [+x]; continue; }
    const bsd = x[0] !== '-'; if (!bsd) x = x.slice(1);
    for (const c of x) { if (c === 'e' || c === 'A' || (c === 'a' && !bsd)) all = true; else if (c === 'f' && !bsd) full = true; else if (c === 'f') forest = true; else if (c === 'u' && bsd) aux = true; else if (c === 'x' || c === 'a') { all = true; aux = aux || false; } else if (c === 'l') { cols = ['stat', 'pid', 'ppid', 'cmd']; } else if (c === 'H') forest = true; else if (c === 'u' || c === 'w' || c === 'j' || c === 'L' || c === 'T') { /* ignoré */ } else { yield* a.err(`error: unsupported option\n\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n`); return 1; } }
  }
  let l = [...k.procs.values()].sort((x, y) => x.pid - y.pid);
  if (pids) l = l.filter((p) => pids.includes(p.pid)); else if (cname) l = l.filter((p) => p.comm === cname); else if (!all) l = l.filter((p) => p.tty && p.tty === me.tty);
  const depth = new Map();
  if (forest) { const out = [], set = new Set(l), add = (p, d) => { out.push(p); depth.set(p, d); for (const q of l) if (q.ppid === p.pid && q !== p) add(q, d + 1); }; for (const p of l) if (![...set].some((q) => q.pid === p.ppid)) add(p, 0); l = out; }
  const tt = (p) => (p.tty ? p.tty.name : '?'), st0 = (p) => { const d = new Date((k.epoch + p.start / 1e6) * 1000); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  const ind = (p) => (depth.get(p) ? '    '.repeat(depth.get(p) - 1) + ' \\_ ' : '');
  const cpu = (p) => (p.cpu || 0) * 2;
  let r = '';
  if (cols) {
    const F = { pid: ['PID', 7, (p) => p.pid], ppid: ['PPID', 7, (p) => p.ppid], stat: ['STAT', -4, (p) => stat(k, p)], state: ['S', 1, (p) => stat(k, p)[0]], s: ['S', 1, (p) => stat(k, p)[0]], cmd: ['CMD', 0, (p) => ind(p) + cmdline(p)], args: ['COMMAND', 0, (p) => ind(p) + cmdline(p)], command: ['COMMAND', 0, (p) => ind(p) + cmdline(p)], comm: ['COMMAND', 0, (p) => p.comm + (p.state === 'Z' ? ' <defunct>' : '')], tty: ['TT', -8, tt], pgid: ['PGID', 7, (p) => p.pgid], pgrp: ['PGRP', 7, (p) => p.pgid], sid: ['SID', 7, (p) => p.sid], user: ['USER', -8, (p) => user(p.uid)], time: ['TIME', 8, (p) => hms(cpu(p))], nlwp: ['NLWP', 4, (p) => Math.max(1, p.threads.filter((t) => t.state !== 'end').length)] };
    for (const c of cols) if (!F[c]) { yield* a.err(`error: unknown user-defined format specifier "${c}"\n`); return 1; }
    const line = (g) => cols.map((c, i) => { const [h, w, f] = F[c], v = g ? f(g) : h; return i === cols.length - 1 && w <= 0 ? v : w < 0 ? padr(v, -w) : w ? pad(v, w) : padr(v, 15); }).join(' ') + '\n';
    r = line(null) + l.map(line).join('');
  } else if (aux) {
    r = 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n' + l.map((p) => `${padr(user(p.uid), 8)} ${pad(p.pid, 7)}  0.0  0.0 ${pad(p.state === 'Z' ? 0 : p.pid === 1 ? 168140 : 2776 + p.comm.length * 512, 6)} ${pad(p.state === 'Z' ? 0 : p.pid === 1 ? 11520 : 1408, 5)} ${padr(tt(p), 8)} ${padr(stat(k, p), 4)} ${st0(p)}   ${hms(cpu(p)).slice(4)} ${ind(p)}${cmdline(p)}\n`).join('');
  } else if (full) {
    r = 'UID          PID    PPID  C STIME TTY          TIME CMD\n' + l.map((p) => `${padr(user(p.uid), 8)} ${pad(p.pid, 7)} ${pad(p.ppid, 7)}  0 ${st0(p)} ${padr(tt(p), 8)} ${hms(cpu(p))} ${ind(p)}${cmdline(p)}\n`).join('');
  } else {
    r = '    PID TTY          TIME CMD\n' + l.map((p) => `${pad(p.pid, 7)} ${padr(tt(p), 8)} ${hms(cpu(p))} ${ind(p)}${p.comm}${p.state === 'Z' ? ' <defunct>' : ''}\n`).join('');
  }
  yield* a.out(r);
  return l.length ? 0 : 1;
};
// pstree : regroupe les branches identiques (« 3*[a.out] ») comme le vrai
CC.pstree = function (k, root, o) {
  o = o || {};
  const kids = (p) => [...k.procs.values()].filter((q) => q.ppid === p.pid && q !== p).sort((x, y) => (o.n ? x.pid - y.pid : x.comm < y.comm ? -1 : x.comm > y.comm ? 1 : x.pid - y.pid));
  const lab = (p) => p.comm + (o.p ? `(${p.pid})` : '');
  const build = (p) => {
    let ch = kids(p).map(build);
    const nt = p.alive ? p.threads.filter((t) => t.state !== 'end').length - 1 : 0;
    if (nt > 0) { if (o.p) for (const t of p.threads.filter((x) => x.state !== 'end' && x.n > 0)) ch.push({ s: `{${p.comm}}(${t.tid})`, ch: [], n: 1 }); else ch.push({ s: `{${p.comm}}`, ch: [], n: nt }); }
    if (!o.p && !o.c) { const g = []; for (const c of ch) { const key = JSON.stringify([c.s, c.ch]), q = g.find((x) => x.key === key); if (q) q.n += c.n; else { c.key = key; g.push(c); } } ch = g; for (const c of ch) delete c.key; }
    return { s: lab(p), ch, n: 1 };
  };
  const draw = (t) => {
    let name = t.n > 1 ? (t.ch.length ? `${t.n}*[${t.s}` : `${t.n}*[${t.s}]`) : t.s;
    if (!t.ch.length) return [name];
    const out = [], w = ' '.repeat(name.length);
    t.ch.forEach((c, i) => {
      const last = i === t.ch.length - 1, sub = draw(c);
      sub.forEach((l, j) => {
        const pre = i === 0 && j === 0 ? name + (t.ch.length === 1 ? '───' : '─┬─') : j === 0 ? w + (last ? ' └─' : ' ├─') : w + (last || t.ch.length === 1 ? '   ' : ' │ ');
        out.push(pre + l);
      });
    });
    if (t.n > 1) out[out.length - 1] += ']';
    return out;
  };
  return draw(build(root)).join('\n') + '\n';
};
C.pstree = function* (a) { const o = a.opts('pcnaulgT'); let r = a.k.init; if (o._.length) { const x = o._[0]; r = /^\d+$/.test(x) ? a.k.procs.get(+x) : a.k.term; if (!r) return 1; } yield* a.out(CC.pstree(a.k, r, o)); return 0; };
C.top = function* (a) {
  const l = [...a.k.procs.values()].sort((x, y) => (stat(a.k, y)[0] === 'R') - (stat(a.k, x)[0] === 'R') || x.pid - y.pid);
  const n = (c) => l.filter((p) => stat(a.k, p)[0] === c).length;
  yield* a.out(`Tasks: ${l.length} total, ${n('R')} running, ${n('S')} sleeping, ${n('T')} stopped, ${n('Z')} zombie\n\n    PID USER      PR  NI S  %CPU     TIME+ COMMAND\n` + l.map((p) => `${pad(p.pid, 7)} ${padr(user(p.uid), 8)}  20   0 ${stat(a.k, p)[0]} ${pad(stat(a.k, p)[0] === 'R' && p !== a.p ? '99.0' : '0.0', 5)}   ${hms((p.cpu || 0) * 2).slice(1)}.00 ${p.comm}\n`).join(''));
  return 0;
};
CC.sigOf = (s) => { if (/^\d+$/.test(s)) return +s <= 64 ? +s : -1; const n = String(s).toUpperCase().replace(/^SIG/, ''); if (n === 'EXIT') return 0; return CC.SIGNUM['SIG' + n] || -1; };
function* killCmd(a, resolve) {
  let sig = 15; const l = [], x = a.args.slice(1);
  if (!x.length) { yield* a.err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n'); return 2; }
  if (x[0] === '-l' || x[0] === '-L') { if (x[1]) { const n = CC.sigOf(x[1]); yield* a.out((/^\d+$/.test(x[1]) ? CC.SIGNAME[n].slice(3) : n) + '\n'); return 0; } let r = ''; for (let i = 1; i <= 31; i++) r += pad(i, 2) + ') ' + padr(CC.SIGNAME[i], 12) + (i % 5 === 0 || i === 31 ? '\n' : ''); yield* a.out(r); return 0; }
  for (let i = 0; i < x.length; i++) {
    if ((x[i] === '-s' || x[i] === '-n') && i === 0) { sig = CC.sigOf(x[++i] || ''); if (sig < 0) { yield* a.err(`bash: kill: ${x[i]}: invalid signal specification\n`); return 1; } } else if (/^-/.test(x[i]) && i === 0) { sig = CC.sigOf(x[i].slice(1)); if (sig < 0) { yield* a.err(`bash: kill: ${x[i].slice(1)}: invalid signal specification\n`); return 1; } } else l.push(x[i]);
  }
  let code = 0;
  for (const y of l) {
    const q = resolve && y[0] === '%' ? resolve(y) : /^-?\d+$/.test(y) ? +y : null;
    if (q === null || q === undefined) { yield* a.err(y[0] === '%' ? `bash: kill: ${y}: no such job\n` : `bash: kill: ${y}: arguments must be process or job IDs\n`); code = 1; continue; }
    const r = a.k.kill(a.p, q, sig);
    if (r < 0) { yield* a.err(`bash: kill: (${q}) - ${ERR[-r]}\n`); code = 1; }
  }
  return code;
}
C.kill = function* (a) { return yield* killCmd(a, null); };
function* byName(a, exact, act) {
  let sig = 15; const x = a.args.slice(1), names = [];
  for (let i = 0; i < x.length; i++) { if (x[i] === '-s') sig = CC.sigOf(x[++i] || ''); else if (/^-/.test(x[i]) && !/^-[flx]$/.test(x[i])) sig = CC.sigOf(x[i].slice(1)); else if (!/^-/.test(x[i])) names.push(x[i]); }
  if (sig < 0) { yield* a.err(`${a.name}: unknown signal\n`); return 1; }
  let code = 0;
  for (const n of names) {
    const l = [...a.k.procs.values()].filter((p) => p !== a.p && !p.sys && p.alive && (exact ? p.comm === n.split('/').pop() : new RegExp(n).test(p.comm)));
    if (!l.length) { if (exact) yield* a.err(`${n}: no process found\n`); code = 1; continue; }
    if (act) for (const p of l) a.k.kill(a.p, p.pid, sig); else yield* a.out(l.map((p) => p.pid).join('\n') + '\n');
  }
  return code;
}
C.killall = function* (a) { return yield* byName(a, true, true); };
C.pkill = function* (a) { return yield* byName(a, false, true); };
C.pgrep = function* (a) { return yield* byName(a, false, false); };
C.pidof = function* (a) { const l = [...a.k.procs.values()].filter((p) => p.comm === a.args[1] && p.alive).map((p) => p.pid); if (!l.length) return 1; yield* a.out(l.reverse().join(' ') + '\n'); return 0; };
C.gcc = C.cc = function* (a) { const h = a.k.host && a.k.host.gcc; if (!h) { yield* a.err('gcc: indisponible ici\n'); return 1; } yield* a.sleep(3e4); const r = h(a.args.slice(1), a.p); if (r.err) yield* a.err(r.err); if (r.out) yield* a.out(r.out); return r.code; };

/* ---------- petit bash ---------- */
class ShErr extends Error {}
function lexSh(line) {
  // renvoie des jetons : {op} ou {w:[{s, q}]} (morceaux de mot, q : entre apostrophes, " : entre guillemets)
  const t = []; let i = 0, w = null;
  const push = (s, q) => { if (!w) w = []; w.push({ s, q }); };
  const end = () => { if (w) { t.push({ w }); w = null; } };
  while (i < line.length) {
    const c = line[i];
    if (c === ' ' || c === '\t') { end(); i++; continue; }
    if (c === '#' && !w) break;
    if (c === "'") { const j = line.indexOf("'", i + 1); if (j < 0) throw new ShErr("unexpected EOF while looking for matching `''"); push(line.slice(i + 1, j), "'"); i = j + 1; continue; }
    if (c === '"') { let s = '', j = i + 1; while (j < line.length && line[j] !== '"') { if (line[j] === '\\' && '"\\$`'.includes(line[j + 1])) { s += line[j + 1] === '$' ? '\u0001' : line[j + 1]; j += 2; } else s += line[j++]; } if (j >= line.length) throw new ShErr('unexpected EOF while looking for matching `"\''); push(s, '"'); i = j + 1; continue; }
    if (c === '\\') { push(line[i + 1] || '', "'"); i += 2; continue; }
    const m = /^(?:&&|\|\||;;|2>&1|1>&2|>&2|&>|2>>|2>|>>|[|;&<>()])/.exec(line.slice(i));
    if (m && !(m[0][0] === '2' && w) && !(m[0][0] === '1' && w)) { end(); t.push({ op: m[0] }); i += m[0].length; continue; }
    let j = i; while (j < line.length && !/[\s'"\\|;&<>()]/.test(line[j])) j++;
    if (j === i) j++;
    push(line.slice(i, j), ''); i = j;
  }
  end();
  return t;
}
function parseSh(line) {
  const t = lexSh(line); let i = 0;
  const bad = () => { const x = t[i]; throw new ShErr(`syntax error near unexpected token \`${x ? x.op || x.w.map((y) => y.s).join('') : 'newline'}'`); };
  const cmd = () => {
    if (t[i] && t[i].op === '(') { i++; const l = list(')'); if (!t[i] || t[i].op !== ')') bad(); i++; const c = { sub: l, words: [], redir: [] }; redirs(c); return c; }
    const c = { words: [], redir: [] };
    while (i < t.length) { if (t[i].w) c.words.push(t[i++].w); else if (/[<>]/.test(t[i].op)) redirs(c); else break; }
    if (!c.words.length && !c.redir.length) bad();
    return c;
  };
  const redirs = (c) => { while (t[i] && t[i].op && /[<>]/.test(t[i].op)) { const op = t[i++].op; if (op === '2>&1' || op === '1>&2' || op === '>&2') { c.redir.push({ op }); continue; } if (!t[i] || !t[i].w) bad(); c.redir.push({ op, w: t[i++].w }); } };
  const pipe = () => { const from = i, p = [cmd()]; while (t[i] && t[i].op === '|') { i++; p.push(cmd()); } return { p, from, to: i }; };
  const list = (stop) => {
    const l = [];
    while (i < t.length && !(stop && t[i].op === stop)) {
      const a = [{ c: '', ...pipe() }];
      while (t[i] && (t[i].op === '&&' || t[i].op === '||')) { const c = t[i++].op; a.push({ c, ...pipe() }); }
      const bg = !!(t[i] && t[i].op === '&');
      const text = t.slice(a[0].from, a[a.length - 1].to).map((x) => x.op || x.w.map((y) => (y.q ? y.q + y.s + y.q : y.s)).join('')).join(' ');
      l.push({ a, bg, text });
      if (t[i] && (t[i].op === ';' || t[i].op === '&')) i++; else if (i < t.length && !(stop && t[i].op === stop)) bad();
    }
    return l;
  };
  return list(null);
}
const BUILTINS = new Set(['cd', 'exit', 'jobs', 'fg', 'bg', 'kill', 'wait', 'ulimit', 'export', 'pwd', 'echo', 'true', 'false', 'umask', 'set', 'unset', 'source', 'exec', 'type', 'which', 'history', 'disown', 'help', 'clear', 'man', 'trap']);
CC.SH_BUILTINS = BUILTINS;
class Bash {
  constructor(a, inter) { this.a = a; this.k = a.k; this.p = a.p; this.inter = inter; this.jobs = []; this.last = 0; this.bang = ''; this.vars = {}; this.nj = 1; this.name = 'bash'; }
  expand(parts, one) {
    // développe variables, ~ et * ; renvoie une liste de mots
    let s = '', glob = false, quoted = false;
    parts.forEach((x, i) => {
      if (x.q === "'") { s += x.s; quoted = true; return; }
      if (x.q) quoted = true;
      let y = x.s;
      if (!x.q && i === 0 && /^~(?=\/|$)/.test(y)) y = HOME + y.slice(1);
      y = y.replace(/\$(\{(\w+|\?|!|\$)\}|\w+|\?|!|\$)/g, (m, v, b) => { const n = b || v; return n === '?' ? this.last : n === '$' ? this.p.pid : n === '!' ? this.bang : n in this.vars ? this.vars[n] : { HOME, USER: 'etudiant', PWD: this.p.cwd, PATH: '/usr/local/bin:/usr/bin:/bin', SHELL: '/bin/bash' }[n] || ''; }).replace(/\u0001/g, '$');
      if (!x.q && /[*?]/.test(y)) glob = true;
      s += y;
    });
    if (glob && !one) {
      const i = s.lastIndexOf('/'), dir = i >= 0 ? s.slice(0, i + 1) : '', pat = s.slice(i + 1);
      const l = this.k.vfs.look(this.p.cwd, dir || '.');
      if (l.node) { const re = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); const r = this.k.vfs.list(l.path).filter((n) => re.test(n) && (pat[0] === '.' || n[0] !== '.')); if (r.length) return r.map((n) => dir + n); }
    }
    return !s && !quoted ? [] : [s];
  }
  *run(line) {
    let l;
    try { l = parseSh(line); } catch (e) { if (!(e instanceof ShErr)) throw e; yield* this.a.err(`${this.name}: ${e.message}\n`); this.last = 2; return this.last; }
    for (const it of l) {
      if (it.bg) { yield* this.background(it); continue; }
      yield* this.andor(it.a, it.text);
      if (this.over) return this.last;
    }
    return this.last;
  }
  *andor(a, text) { for (const x of a) { if (x.c === '&&' && this.last !== 0) continue; if (x.c === '||' && this.last === 0) continue; if (this.brk) break; yield* this.pipeline(x.p, text, false); if (this.over) return; } }
  *background(it) {
    if (it.a.length === 1) { yield* this.pipeline(it.a[0].p, it.text, true); return; }
    const sub = { sub: [{ a: it.a, bg: false, text: it.text }], words: [], redir: [] };
    yield* this.pipeline([sub], it.text, true);
  }
  *redirect(fds, redir, opened) {
    const p = this.p;
    for (const r of redir) {
      if (r.op === '2>&1') { fds.set(2, fds.get(1)); continue; }
      if (r.op === '1>&2' || r.op === '>&2') { fds.set(1, fds.get(2)); continue; }
      const f = this.expand(r.w, true)[0] || '';
      const fl = r.op === '<' ? 0 : r.op.endsWith('>>') ? O.WRONLY | O.CREAT | O.APPEND : O.WRONLY | O.CREAT | O.TRUNC;
      const fd = yield* this.a.open(f, fl);
      if (fd < 0) { yield* this.a.err(`${this.name}: ${f}: ${ERR[-fd]}\n`); return false; }
      opened.push(fd);
      const e = { of: p.fds.get(fd).of };
      if (r.op === '<') fds.set(0, e); else if (r.op[0] === '2') fds.set(2, e); else { fds.set(1, e); if (r.op === '&>') fds.set(2, e); }
    }
    return true;
  }
  *pipeline(list, text, bg) {
    const k = this.k, p = this.p, a = this.a;
    const cmds = list.map((c) => ({ sub: c.sub, redir: c.redir, args: [].concat(...c.words.map((w) => this.expand(w))) }));
    const c0 = cmds[0];
    if (cmds.length === 1 && !c0.sub) {
      while (c0.args.length && /^[A-Za-z_]\w*=/.test(c0.args[0])) { const x = c0.args.shift(), i = x.indexOf('='); this.vars[x.slice(0, i)] = x.slice(i + 1); }
      if (!c0.args.length && !c0.redir.length) { this.last = 0; return; }
      if (!bg && (BUILTINS.has(c0.args[0]) || (this.host && this.host.has(c0.args[0]))) && !(c0.args[0] === 'echo' && false)) { yield* this.builtin(c0); return; }
    }
    const procs = []; let prev = null, pg = this.inter ? 0 : p.pgid;
    for (let i = 0; i < cmds.length; i++) {
      const c = cmds[i], fds = new Map([0, 1, 2].filter((n) => p.fds.has(n)).map((n) => [n, { of: p.fds.get(n).of }]));
      let next = null; const tmp = [], opened = [];
      if (prev) fds.set(0, { of: prev });
      if (i < cmds.length - 1) { const [r, w] = k.pipe(p); r.refs++; w.refs++; next = r; fds.set(1, { of: w }); tmp.push(w); }
      // redirection vers un tube nommé : c'est le fils qui attend l'ouverture, pas le shell
      const fifo = c.redir.some((r) => { if (!r.w) return false; const l = k.vfs.look(p.cwd, this.expand(r.w, true)[0] || ''); return l.node && l.node.type === 'fifo'; });
      const ok = fifo ? true : yield* this.redirect(fds, c.redir, opened);
      if (!ok) this.last = 1; else {
        const o = { pgid: pg, fds: [...fds], tty: p.tty };
        let q = null;
        if (c.sub || fifo) {
          const self = this, sub = c.sub, args = c.args;
          o.exe = { gen: function* (api) { const b = new Bash(api, false); b.vars = Object.assign({}, self.vars); if (fifo) { const f2 = new Map([...api.p.fds]), op = []; if (!(yield* b.redirect(f2, c.redir, op))) return 1; const l2 = b.launchable(args); if (l2.err) { yield* api.err(l2.err); return l2.code; } for (const [n, e] of f2) if (e.of !== (api.p.fds.get(n) || {}).of) { k.openEnd(e.of, 1); e.of.refs++; if (api.p.fds.has(n)) k.closeFd(api.p, n); api.p.fds.set(n, { of: e.of }); } for (const n of op) k.closeFd(api.p, n); const pr = k.spawn(api.p, l2.path, args, { exe: l2.exe }); api.p.comm = pr.comm; yield* b.waitAll([pr]); return b.last; } for (const it of sub) { if (it.bg) yield* b.background(it); else yield* b.andor(it.a, it.text); } return b.last; } };
          q = k.spawn(p, '/usr/bin/bash', ['bash'], o);
        } else if (!c.args.length) { this.last = 0; } else {
          const l = this.launchable(c.args);
          if (l.err) { const f2 = fds.get(2); if (f2 && f2.of.type === 'file') k.writeP({ fds: new Map([[2, f2]]) }, 2, bytes(l.err), true); else yield* a.err(l.err); this.last = l.code; } else { if (p.nproc < 1e8) o.nproc = p.nproc; q = k.spawn(p, l.path, c.args, Object.assign(o, { exe: l.exe })); q.nproc = p.nproc; }
        }
        if (q) { procs.push(q); if (this.inter && pg === 0) { pg = q.pid; if (!bg && p.tty) p.tty.fg = pg; } }
      }
      for (const n of opened) k.closeFd(p, n);
      if (prev) k.release(prev);
      for (const w of tmp) k.release(w);
      prev = next;
    }
    if (prev) k.release(prev);
    if (!procs.length) return;
    if (bg) {
      this.bang = procs[procs.length - 1].pid; this.last = 0;
      if (this.inter) { const j = { n: this.jobs.length ? Math.max(...this.jobs.map((x) => x.n)) + 1 : 1, procs, text, pgid: pg }; this.jobs.push(j); yield* a.err(`[${j.n}] ${this.bang}\n`); } else (this.kids || (this.kids = [])).push(...procs);
      return;
    }
    yield* this.waitAll(procs, text, pg);
  }
  launchable(args) {
    const n = args[0], r = this.k.resolve(this.p, n, true);
    if (!r.err) return { path: r.path, exe: r.node.exe };
    if (r.err === E.ENOENT) return { err: n.includes('/') ? `${this.name}: ${n}: No such file or directory\n` : this.inter && this.a.isatty(2) ? `${n}: command not found\n` : `${this.name}: ${n}: not found\n`, code: 127 };
    const l = this.k.vfs.look(this.p.cwd, n);
    if (l.node && l.node.type === 'dir') return { err: `${this.name}: ${n}: Is a directory\n`, code: 126 };
    return { err: `${this.name}: ${n}: ${ERR[r.err]}\n`, code: 126 };
  }
  *waitAll(procs, text, pg) {
    const k = this.k, p = this.p;
    yield { ready: () => procs.every((q) => !q.alive) || (this.inter && procs.every((q) => !q.alive || q.stopped)), desc: 'attend la fin de la commande', kind: 'wait' };
    if (this.inter && p.tty) p.tty.fg = p.pgid;
    const z = procs[procs.length - 1];
    if (procs.some((q) => q.alive)) {
      let j = this.jobs.find((x) => x.procs === procs);
      if (!j) { j = { n: this.jobs.length ? Math.max(...this.jobs.map((x) => x.n)) + 1 : 1, procs, text, pgid: pg }; this.jobs.push(j); }
      j.stopped = true;
      this.last = 128 + (procs.find((q) => q.stopped) || {}).stopped;
      yield* this.a.err(`\n[${j.n}]+  Stopped                 ${j.text}\n`);
      this.brk = false;
      return;
    }
    this.jobs = this.jobs.filter((x) => x.procs !== procs);
    for (const q of procs) if (q.state === 'Z') k.reap(q);
    this.last = z.exit.sig ? 128 + z.exit.sig : z.exit.code;
    if (this.inter && z.exit.sig) { const s = z.exit.sig; if (s === 2) { yield* this.a.err('\n'); this.brk = true; } else if (s !== 13) yield* this.a.err(CC.SIGTEXT[s] + (z.exit.core ? ' (core dumped)' : '') + '\n'); }
  }
  *notify() {
    // travaux en arrière-plan terminés
    for (const j of [...this.jobs]) {
      if (j.procs.some((q) => q.alive)) { if (j.procs.some((q) => q.stopped) && !j.stopped) { j.stopped = true; yield* this.a.err(`\n[${j.n}]+  Stopped                 ${j.text}\n`); } if (!j.procs.some((q) => q.stopped)) j.stopped = false; continue; }
      const z = j.procs[j.procs.length - 1].exit;
      this.jobs.splice(this.jobs.indexOf(j), 1);
      yield* this.a.err(`[${j.n}]${this.jobs.length && this.jobs[this.jobs.length - 1].n > j.n ? ' ' : '+'}  ${padr(z.sig ? CC.SIGTEXT[z.sig] + (z.core ? ' (core dumped)' : '') : z.code ? 'Exit ' + z.code : 'Done', 23)} ${j.text}\n`);
    }
  }
  job(s) { if (!s) return this.jobs[this.jobs.length - 1]; const m = /^%?(\d+|%|\+)$/.exec(s); if (!m) return null; return /\d/.test(m[1]) ? this.jobs.find((j) => j.n === +m[1]) : this.jobs[this.jobs.length - 1]; }
  *builtin(c) {
    const a = this.a, k = this.k, p = this.p, [n, ...v] = c.args;
    const save = new Map(p.fds), opened = [], fds = new Map(p.fds);
    if (c.redir.length) { if (!(yield* this.redirect(fds, c.redir, opened))) { this.last = 1; return; } for (const x of [0, 1, 2]) p.fds.set(x, fds.get(x)); }
    try {
      this.last = 0;
      const api = Object.create(a); api.args = c.args; api.name = n;
      if (this.host && this.host.has(n)) { const r = this.host.get(n)(v, this); if (r && r.out) yield* a.out(r.out); if (r && r.err) yield* a.err(r.err); this.last = (r && r.code) || 0; return; }
      switch (n) {
        case 'cd': { const d = v[0] === '-' ? this.old || p.cwd : v[0] || HOME, l = k.vfs.look(p.cwd, d); if (l.err || !l.node || l.node.type !== 'dir' || !k.vfs.may(l.node, 1)) { yield* a.err(`${this.name}: cd: ${d}: ${ERR[l.err || (!l.node ? E.ENOENT : l.node.type !== 'dir' ? E.ENOTDIR : E.EACCES)]}\n`); this.last = 1; } else { this.old = p.cwd; p.cwd = l.path; } break; }
        case 'exit': this.over = true; this.last = v[0] ? +v[0] & 255 : 0; break;
        case 'pwd': case 'echo': case 'true': case 'false': this.last = yield* C[n](api); break;
        case 'kill': this.last = yield* killCmd(api, (s) => { const j = this.job(s); return j ? -j.pgid : null; }); break;
        case 'jobs': for (const j of this.jobs) yield* a.out(`[${j.n}]${j === this.jobs[this.jobs.length - 1] ? '+' : j === this.jobs[this.jobs.length - 2] ? '-' : ' '} ${v.includes('-l') ? pad(j.pgid, 6) + ' ' : ' '}${padr(j.procs.some((q) => q.stopped) ? 'Stopped' : 'Running', 23)} ${j.text}${j.procs.some((q) => q.stopped) ? '' : ' &'}\n`); break;
        case 'fg': case 'bg': {
          const j = this.job(v[0]);
          if (!j) { yield* a.err(`${this.name}: ${n}: ${v[0] || 'current'}: no such job\n`); this.last = 1; break; }
          if (n === 'bg') { yield* a.out(`[${j.n}]+ ${j.text} &\n`); j.stopped = false; k.kill(p, -j.pgid, 18); break; }
          yield* a.out(j.text + '\n');
          if (p.tty) p.tty.fg = j.pgid; j.stopped = false; k.kill(p, -j.pgid, 18);
          yield* this.waitAll(j.procs, j.text, j.pgid);
          break;
        }
        case 'wait': { const l = v[0] ? this.jobs.filter((j) => j.procs.some((q) => q.pid === +v[0]) || (v[0][0] === '%' && j === this.job(v[0]))) : this.jobs.slice(); const ps = [].concat(...l.map((j) => j.procs), this.kids || []); yield { ready: () => ps.every((q) => !q.alive), desc: 'wait' }; break; }
        case 'ulimit': {
          const u = v.findIndex((x) => /^-[SH]*u$/.test(x));
          if (v.includes('-a')) { yield* a.out(`core file size              (blocks, -c) 0\nopen files                          (-n) 1024\npipe size                (512 bytes, -p) 8\nstack size                  (kbytes, -s) 8192\nmax user processes                  (-u) ${p.nproc < 1e8 ? p.nproc : 62690}\n`); break; }
          if (u < 0) { yield* a.out(v[0] === '-n' ? '1024\n' : v[0] === '-s' ? '8192\n' : 'unlimited\n'); break; }
          if (v[u + 1] === undefined) yield* a.out((p.nproc < 1e8 ? p.nproc : 62690) + '\n'); else p.nproc = +v[u + 1] || 1e9;
          break;
        }
        case 'export': for (const x of v) { const i = x.indexOf('='); if (i > 0) this.vars[x.slice(0, i)] = x.slice(i + 1); } break;
        case 'unset': for (const x of v) delete this.vars[x]; break;
        case 'umask': if (v[0]) p.umask = parseInt(v[0], 8); else yield* a.out(String(p.umask.toString(8)).padStart(4, '0') + '\n'); break;
        case 'type': case 'which': for (const x of v) { if (n === 'type' && BUILTINS.has(x)) { yield* a.out(`${x} is a shell builtin\n`); continue; } const r = k.resolve(p, x, true); if (r.err) { if (n === 'type') yield* a.err(`${this.name}: type: ${x}: not found\n`); this.last = 1; } else yield* a.out(n === 'type' ? `${x} is ${r.path}\n` : r.path + '\n'); } break;
      }
    } finally { if (c.redir.length) { for (const x of [0, 1, 2]) { const e = save.get(x); if (e) p.fds.set(x, e); else p.fds.delete(x); } for (const f of opened) if (!save.has(f)) k.closeFd(p, f); } }
  }
}
CC.Bash = Bash;
C.sh = C.bash = function* (a) {
  const b = new Bash(a, false); b.name = a.name || 'sh';
  const i = a.args.indexOf('-c');
  if (i > 0) { yield* b.run(a.args[i + 1] || ''); return b.last; }
  for (const l of lines(yield* a.readAll(0))) { yield* b.run(l); if (b.over) break; }
  return b.last;
};

/* bash interactif d'un terminal : l'interface lui envoie des lignes (feed) et attend qu'il soit de nouveau prêt */
CC.terminal = function (k, o) {
  const tty = new CC.Tty(k, { name: o.name || 'pts/' + (k.ttyN = (k.ttyN || 0) + 1), out: o.out, job: true });
  const p = k.proc(k.term, { comm: 'bash', args: ['bash'], sys: true, tty, cwd: HOME + '/tp' });
  p.pgid = p.sid = p.pid; tty.fg = p.pid;
  for (let i = 0; i < 3; i++) { const of = new CC.Ofd('tty', 2, { tty }); of.refs = 1; p.fds.set(i, { of }); }
  const api = new Api(k, p, ['bash']), sh = new Bash(api, true);
  sh.host = o.host || new Map();
  const T = { tty, proc: p, sh, busy: false, q: [], feed(l) { T.q.push(l); T.busy = true; } };
  k.thread(p, { gen: (function* () {
    for (;;) {
      yield* sh.notify();
      if (!T.q.length) { T.busy = false; if (o.ready) o.ready(T); yield { ready: () => T.q.length > 0, desc: 'invite de commande', kind: 'prompt' }; }
      const l = T.q.shift();
      const t0 = k.clock + 2e5; yield { deadline: t0, desc: 'invite de commande', kind: 'prompt' }; // le temps de taper la commande
      sh.brk = false; p.tty.fg = p.pgid;
      if (l === undefined) continue;
      yield* sh.run(l);
      if (sh.over) { T.closed = true; T.busy = false; if (o.exit) o.exit(T); return 0; }
    }
  })() });
  T.interrupt = () => { if (tty.fg !== p.pgid) k.kill(p, -tty.fg, 2); };
  T.stop = () => { if (tty.fg !== p.pgid) k.kill(p, -tty.fg, 20); };
  T.quit = () => { if (tty.fg !== p.pgid) k.kill(p, -tty.fg, 3); };
  return T;
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
