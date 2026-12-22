/* Révisions Prog Système : un petit noyau Linux simulé.
   kernel.js : processus et fils d'exécution, fork (copie complète), ordonnanceur à horloge virtuelle,
   signaux, tubes anonymes et nommés, fichiers, terminal, mémoire partagée, verrous et sémaphores.
   Tout est déterministe : même graine (seed), même déroulement. */
(function (G) {
'use strict';
const CC = G.CC;
const P = CC.P, Trap = CC.Trap, Seg = CC.Seg;
const { OP_BLOCK, OP_SYS } = CC.OPS;
const E = CC.ERRNO;
const LIVE = CC.OBJ.LIVE;

/* ---------- signaux ---------- */
const SIGNUM = { SIGHUP: 1, SIGINT: 2, SIGQUIT: 3, SIGILL: 4, SIGTRAP: 5, SIGABRT: 6, SIGBUS: 7, SIGFPE: 8, SIGKILL: 9, SIGUSR1: 10, SIGSEGV: 11, SIGUSR2: 12, SIGPIPE: 13,
  SIGALRM: 14, SIGTERM: 15, SIGSTKFLT: 16, SIGCHLD: 17, SIGCONT: 18, SIGSTOP: 19, SIGTSTP: 20, SIGTTIN: 21, SIGTTOU: 22, SIGURG: 23, SIGXCPU: 24, SIGXFSZ: 25, SIGVTALRM: 26,
  SIGPROF: 27, SIGWINCH: 28, SIGIO: 29, SIGPWR: 30, SIGSYS: 31 };
const SIGNAME = {}; for (const k of Object.keys(SIGNUM)) SIGNAME[SIGNUM[k]] = k;
const SIGTEXT = { 1: 'Hangup', 2: 'Interrupt', 3: 'Quit', 4: 'Illegal instruction', 5: 'Trace/breakpoint trap', 6: 'Aborted', 7: 'Bus error', 8: 'Floating point exception',
  9: 'Killed', 10: 'User defined signal 1', 11: 'Segmentation fault', 12: 'User defined signal 2', 13: 'Broken pipe', 14: 'Alarm clock', 15: 'Terminated', 16: 'Stack fault',
  17: 'Child exited', 18: 'Continued', 19: 'Stopped (signal)', 20: 'Stopped', 21: 'Stopped (tty input)', 22: 'Stopped (tty output)', 23: 'Urgent I/O condition',
  24: 'CPU time limit exceeded', 25: 'File size limit exceeded', 26: 'Virtual timer expired', 27: 'Profiling timer expired', 28: 'Window changed', 29: 'I/O possible', 30: 'Power failure', 31: 'Bad system call' };
const CORE = new Set([3, 4, 5, 6, 7, 8, 11, 24, 25, 31]), IGN = new Set([17, 23, 28]), STOP = new Set([19, 20, 21, 22]);
CC.SIGNUM = SIGNUM; CC.SIGNAME = SIGNAME; CC.SIGTEXT = SIGTEXT;
const SA = { NOCLDSTOP: 1, NOCLDWAIT: 2, SIGINFO: 4, RESTART: 0x10000000, NODEFER: 0x40000000, RESETHAND: 0x80000000 };
CC.SA = SA;
const O = { WRONLY: 1, RDWR: 2, ACC: 3, CREAT: 0x40, EXCL: 0x80, TRUNC: 0x200, APPEND: 0x400, NONBLOCK: 0x800, CLOEXEC: 0x80000 };
CC.OFLAGS = O;
const HOME = '/home/etudiant';

/* ---------- copie d'un processus (fork) ----------
   Le fils est rechargé à l'identique (mêmes adresses, même graine), puis on y recopie toute la mémoire
   et tout l'état du père ; seuls les segments partagés (mmap MAP_SHARED) restent communs. */
function forkRuntime(src) {
  if (src.sync) throw new Error('Simulateur : fork() dans une fonction appelée par qsort/atexit n\'est pas pris en charge.');
  const dst = CC.loadProcess(src.boot.prog, src.boot.opts);
  const segMap = new Map(), objMap = new Map();
  const copySeg = (a, b) => { b.name = a.name; b.base = a.base; b.size = a.size; b.end = a.end; b.max = a.max; b.u8 = a.u8.slice(); b.init = a.init.slice(); b.dv = new DataView(b.u8.buffer); };
  const main = dst.stack;
  dst.segs = [];
  for (const g of src.segs) {
    let n;
    if (g.shared) n = g;
    else if (g.kind === 'stack' && g !== src.stack) continue; // pile d'un autre fil : seul le fil appelant existe dans le fils
    else { n = g === src.stack ? main : ['heap', 'data', 'rodata', 'text', 'lib'].includes(g.name) && dst[g.name] ? dst[g.name] : new Seg(g.name, 0, 0); copySeg(g, n); n.kind = g.kind; n.ro = g.ro; n.exec = g.exec; }
    segMap.set(g, n); dst.segs.push(n);
  }
  const nb = dst.statics.length;
  for (let i = 0; i < nb; i++) objMap.set(src.statics[i], dst.statics[i]);
  for (const [a, o] of src.funcByAddr) { const q = dst.funcByAddr.get(a); if (q) objMap.set(o, q); }
  src.argvObjs.forEach((o, i) => objMap.set(o, dst.argvObjs[i]));
  const frMap = new Map();
  const mo = (o) => {
    if (!o) return null;
    let n = objMap.get(o);
    if (n) return n;
    n = Object.assign({}, o);
    objMap.set(o, n);
    n.seg = segMap.get(o.seg) || o.seg;
    if (o.frame) n.frame = frMap.get(o.frame) || null;
    return n;
  };
  const mp = (p) => (p && p.a !== undefined && p.o !== undefined ? (p.o ? P(p.a, mo(p.o)) : p) : p);
  const codes = new Map(); for (const [rec, C] of src.codes) codes.set(C, dst.codes.get(rec));
  const val = (v) => {
    if (v === null || typeof v !== 'object') return v;
    if (v.snap) { const c = Object.assign({}, v); if (v.prov) { c.prov = new Map(); for (const [j, q] of v.prov) c.prov.set(j, mp(q)); } return c; }
    if (Array.isArray(v)) return v.map(val);
    return mp(v);
  };
  dst.frames = src.frames.map((f) => {
    const n = Object.assign({}, f);
    frMap.set(f, n);
    n.fn = codes.get(f.fn); n.code = n.fn.code;
    return n;
  });
  src.frames.forEach((f, i) => {
    const n = dst.frames[i];
    n.objs = f.objs.map(mo); n.ptrs = f.ptrs.map((p, j) => (p && p.o === f.objs[j] ? P(p.a, n.objs[j]) : mp(p)));
    n.vlas = f.vlas ? f.vlas.map(mo) : null; n.t = f.t.map(val); n.ret = val(f.ret); n.vlaN = f.vlaN ? Object.assign({}, f.vlaN) : null;
  });
  for (const [g, n] of segMap) if (g !== n) { n.prov = new Map(); for (const [a, q] of g.prov) n.prov.set(a, mp(q)); }
  for (let i = nb; i < src.statics.length; i++) dst.statics.push(mo(src.statics[i]));
  dst.staticSorted = null;
  dst.heapBlocks = new Map(); for (const [a, b] of src.heapBlocks) dst.heapBlocks.set(a, mo(b));
  dst.freedBlocks = src.freedBlocks.map(mo); dst.heapSorted = null;
  dst.deadFrames = (src.deadFrames || []).map(mo);
  dst.tcache = new Map(); for (const [k, l] of src.tcache) dst.tcache.set(k, l.slice());
  dst.bins = src.bins.map((b) => Object.assign({}, b));
  for (const k of ['heapTop', 'heapEnd', 'libTop', 'sp', 'errno', 'objId', 'rngState', 'rax', 'allocCount', 'steps', 'mmapTop']) dst[k] = src[k];
  dst.stats = Object.assign({}, src.stats);
  dst.gprV = src.gprV.map(val); dst.gprT = src.gprT.slice(); dst.xmm = src.xmm.slice(); dst.rax = val(src.rax);
  if (src.randState) dst.randState = { s: src.randState.s.slice(), f: src.randState.f, r: src.randState.r };
  dst.strtokSave = val(src.strtokSave);
  dst.atexitFns = src.atexitFns.map(mp);
  dst.libStrings = new Map(); for (const [k, p] of src.libStrings) dst.libStrings.set(k, mp(p));
  dst.semNames = src.semNames ? new Map([...src.semNames].map(([k, p]) => [k, mp(p)])) : null;
  const stMap = new Map();
  dst.streams = new Map();
  for (const [a, s] of src.streams) {
    const n = Object.assign(Object.create(Object.getPrototypeOf(s)), s, { rt: dst, obj: mo(s.obj), wbuf: s.wbuf.slice(), rbuf: s.rbuf.slice(), ungot: s.ungot.slice(), log: [], bufBlock: mp(s.bufBlock) });
    dst.streams.set(a, n); stMap.set(s, n);
  }
  dst.stdinS = stMap.get(src.stdinS) || src.stdinS; dst.stdoutS = stMap.get(src.stdoutS) || src.stdoutS; dst.stderrS = stMap.get(src.stderrS) || src.stderrS;
  dst.errnoObj = mo(src.errnoObj); dst.errnoP = mp(src.errnoP);
  return { rt: dst, mp };
}

/* ---------- objets du noyau ---------- */
class Pipe {
  constructor(name) { this.name = name || null; this.q = []; this.h = 0; this.cap = 65536; this.r = 0; this.w = 0; this.rgen = 0; this.wgen = 0; this.id = 0; this.total = 0; }
  get len() { return this.q.length - this.h; }
  push(b) { for (let i = 0; i < b.length; i++) this.q.push(b[i]); this.total += b.length; }
  take(n) { const e = Math.min(this.q.length, this.h + n); const r = this.q.slice(this.h, e); this.h = e; if (this.h > 8192 && this.h * 2 > this.q.length) { this.q = this.q.slice(this.h); this.h = 0; } return r; }
}
// description de fichier ouvert, partagée par dup() et fork()
class Ofd {
  constructor(type, flags, o) { this.type = type; this.flags = flags; this.refs = 0; this.pos = 0; Object.assign(this, o); }
  get canR() { return (this.flags & O.ACC) !== O.WRONLY; }
  get canW() { return (this.flags & O.ACC) !== 0; }
}
class Tty {
  constructor(k, o) { this.k = k; this.name = o.name || 'pts/0'; this.out = o.out || null; this.q = []; this.eof = 0; this.hup = false; this.fg = 0; this.echo = !!o.echo; this.job = !!o.job; this.want = false; }
  // ligne tapée au clavier (octets, avec son '\n')
  feed(b) { this.q.push(b); }
  write(b, proc, fd) { if (this.out) this.out(b, proc, fd); }
}
CC.Pipe = Pipe; CC.Ofd = Ofd; CC.Tty = Tty;

/* ---------- système de fichiers ---------- */
function norm(cwd, path) {
  const parts = (path[0] === '/' ? path : cwd + '/' + path).split('/');
  const out = [];
  for (const x of parts) { if (!x || x === '.') continue; if (x === '..') out.pop(); else out.push(x); }
  return '/' + out.join('/');
}
const dirname = (p) => { const i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); };
const basename = (p) => p.slice(p.lastIndexOf('/') + 1);
class Vfs {
  constructor(k) {
    this.k = k; this.nodes = new Map(); this.ino = 100000;
    for (const d of ['/', '/bin', '/usr', '/usr/bin', '/usr/local', '/usr/local/bin', '/etc', '/proc', '/dev', '/home', '/root', '/var', '/sys']) this.put(d, { type: 'dir', mode: d === '/root' ? 0o700 : 0o755, uid: 0 });
    this.put('/tmp', { type: 'dir', mode: 0o1777, uid: 0 }); this.put('/dev/shm', { type: 'dir', mode: 0o1777, uid: 0 });
    for (const d of [HOME, HOME + '/tp', HOME + '/Documents', HOME + '/Images']) this.put(d, { type: 'dir', mode: 0o755 });
    this.put(HOME + '/notes.txt', { data: 'Examen de Prog Systeme en janvier\n' });
    this.put('/dev/null', { type: 'null', mode: 0o666, uid: 0 }); this.put('/dev/tty', { type: 'tty', mode: 0o666, uid: 0 });
    this.put('/proc/version', { data: 'Linux version 6.8.0-45-generic (buildd@lcy02-amd64-115) (x86_64-linux-gnu-gcc-13 (Ubuntu 13.2.0-23ubuntu4) 13.2.0) #45-Ubuntu SMP\n', uid: 0, mode: 0o444 });
    this.put('/etc/passwd', { data: 'root:x:0:0:root:/root:/bin/bash\netudiant:x:1000:1000:Etudiant:/home/etudiant:/bin/bash\n', uid: 0 });
    this.put('/etc/shadow', { data: '', uid: 0, mode: 0o640 });
  }
  put(path, o) {
    const n = Object.assign({ type: 'file', mode: 0o644, uid: 1000, ino: ++this.ino, mtime: this.k.time(), data: null }, o);
    if (typeof n.data === 'string') n.data = CC.strBytes(n.data);
    if (n.type === 'file' && !n.data && !n.exe) n.data = [];
    this.nodes.set(path, n); return n;
  }
  get(path) { return this.nodes.get(path) || null; }
  list(path) { const pre = path === '/' ? '/' : path + '/'; const r = []; for (const p of this.nodes.keys()) if (p !== '/' && p.startsWith(pre) && !p.slice(pre.length).includes('/')) r.push(p.slice(pre.length)); return r.sort((a, b) => (a.replace(/^\./, '').toLowerCase() < b.replace(/^\./, '').toLowerCase() ? -1 : 1)); }
  may(n, bit) { return !!(n.mode & (n.uid === 1000 ? bit << 6 : bit)); }
  // vérifie le chemin : chaque dossier traversé doit exister ; renvoie {err} ou {path, node, dir}
  look(cwd, path) {
    if (!path) return { err: E.ENOENT };
    const full = norm(cwd, path), d = dirname(full), dir = this.get(d);
    if (path.split('/').some((x) => x.length > 255)) return { err: E.ENAMETOOLONG };
    let c = '';
    for (const x of d.split('/').filter(Boolean)) { c += '/' + x; const n = this.get(c); if (!n) return { err: E.ENOENT }; if (n.type !== 'dir') return { err: E.ENOTDIR }; if (!this.may(n, 1)) return { err: E.EACCES }; }
    const node = this.get(full);
    if (node && /\/$/.test(path) && node.type !== 'dir') return { err: E.ENOTDIR };
    return { path: full, node, dir };
  }
  create(cwd, path, o) {
    const l = this.look(cwd, path);
    if (l.err) return l;
    if (l.node) return { err: E.EEXIST };
    if (!this.may(l.dir, 2)) return { err: E.EACCES };
    return { path: l.path, node: this.put(l.path, o) };
  }
  unlink(cwd, path) {
    const l = this.look(cwd, path);
    if (l.err) return l.err;
    if (!l.node) return E.ENOENT;
    if (!this.may(l.dir, 2) || ((l.dir.mode & 0o1000) && l.node.uid !== 1000)) return E.EACCES;
    if (l.node.type === 'dir') return E.EISDIR;
    this.nodes.delete(l.path);
    return 0;
  }
}
CC.normPath = norm; CC.HOME = HOME;

/* ---------- processus ---------- */
class Proc {
  constructor(o) {
    Object.assign(this, { pid: 0, ppid: 0, pgid: 0, sid: 0, comm: '', args: [], cwd: HOME + '/tp', fds: new Map(), sig: new Map(), pend: new Map(), threads: [], state: 'R', stopped: 0, exit: null,
      rt: null, uid: 1000, umask: 0o022, tty: null, start: 0, end: 0, nproc: 1e9, sys: false, alarm: null, nextTid: 0, warn: [], opts: {}, out: 0 }, o);
  }
  get alive() { return this.state !== 'Z' && this.state !== 'X'; }
}

class Kernel {
  constructor(o) {
    o = o || {};
    this.o = o;
    this.clock = 0; this.epoch = o.now || Math.floor(Date.now() / 1000);
    this.seed = o.seed != null ? o.seed >>> 0 : (Math.random() * 4294967296) >>> 0;
    this.rnd = CC.mulberry32(this.seed ^ 0x5bd1e995);
    this.sched = o.sched || 'pere'; // 'pere' : le père continue après fork ; 'fils' : le fils d'abord ; 'hasard'
    this.procs = new Map(); this.dead = [];
    this.nextPid = o.firstPid || 4000 + Math.floor(this.rnd() * 9000);
    this.queue = []; this.waiting = [];
    this.events = []; this.pipes = 0;
    this.maxProcs = o.maxProcs || 400; this.ulimit = o.ulimit || 1e9;
    this.vfs = new Vfs(this);
    this.steps = 0; this.syscalls = 0;
    this.onEvent = o.onEvent || null; this.onTick = o.onTick || null;
    this.mqs = new Map(); this.conds = new Map(); this.bars = new Map();
    const boot = (pid, ppid, comm, args) => this.procs.set(pid, new Proc({ pid, ppid, pgid: pid, sid: pid, comm, args, uid: ppid === 0 ? 0 : 1000, state: 'S', sys: true, cwd: '/' }));
    boot(1, 0, 'systemd', ['/sbin/init', 'splash']);
    this.init = this.procs.get(1);
    if (o.desktop !== false) { boot(1873, 1, 'gnome-terminal-', ['/usr/libexec/gnome-terminal-server']); this.term = this.procs.get(1873); } else this.term = this.init;
    for (const c of Object.keys(CC.CMDS || {})) this.vfs.put('/usr/bin/' + c, { exe: { cmd: c }, mode: 0o755, uid: 0, size: 35000 + c.length * 4096 });
    // fichiers fournis (les dossiers intermédiaires sont créés)
    for (const f of o.files || []) { const full = norm(HOME + '/tp', f.name), l = []; for (let d = dirname(full); !this.vfs.get(d); d = dirname(d)) l.unshift(d); for (const d of l) this.vfs.put(d, { type: 'dir', mode: 0o755 }); if (f.dir) { this.vfs.put(full, { type: 'dir', mode: 0o755 }); continue; } this.vfs.put(full, { data: Array.from(f.data instanceof Uint8Array ? f.data : CC.strBytes(f.data || '')), mode: f.ro ? 0o444 : f.mode || 0o644 }); }
  }
  time() { return this.epoch + Math.floor((this.clock || 0) / 1e6); }
  event(type, d) { const e = Object.assign({ type, t: this.clock }, d); if (this.events.length < 5000) this.events.push(e); if (this.onEvent) this.onEvent(e); return e; }
  userProcs() { return [...this.procs.values()].filter((p) => !p.sys); }

  /* ---------- création ---------- */
  newPid() { do { this.nextPid++; if (this.nextPid > 4194304) this.nextPid = 300; } while (this.procs.has(this.nextPid)); return this.nextPid; }
  proc(parent, o) {
    const pid = this.newPid();
    const p = new Proc(Object.assign({ pid, ppid: parent.pid, pgid: parent.pgid, sid: parent.sid, comm: parent.comm, args: parent.args.slice(), cwd: parent.cwd, tty: parent.tty, start: this.clock, umask: parent.umask, nproc: parent.nproc, opts: parent.opts }, o));
    this.procs.set(pid, p);
    return p;
  }
  thread(p, o) {
    const th = Object.assign({ tid: p.nextTid ? this.newPid() : p.pid, n: p.nextTid++, proc: p, state: 'run', wait: null, call: null, mask: new Set(), frames: null, stack: null, sp: 0, errno: 0, gen: null, readyAt: this.clock, last: 0, pend: new Map(), busy: 0, sync: 0 }, o);
    p.threads.push(th);
    this.wake(th, 0);
    return th;
  }
  // lance un programme dans un nouveau processus fils de parent (posix_spawn : utilisé par le shell simulé)
  spawn(parent, path, args, o) {
    o = o || {};
    const p = this.proc(parent, { pgid: o.pgid != null ? o.pgid : parent.pgid, args, comm: basename(path).slice(0, 15) });
    if (o.pgid === 0) p.pgid = p.pid;
    if (o.tty) p.tty = o.tty;
    if (o.sid) p.sid = o.sid;
    if (o.opts) p.opts = o.opts;
    for (const [n, f] of o.fds || parent.fds) { p.fds.set(n, { of: f.of, ce: f.ce }); f.of.refs++; this.openEnd(f.of, 1); }
    for (const [s, h] of parent.sig) if (h.h === 'IGN') p.sig.set(s, h);
    this.event('spawn', { pid: p.pid, ppid: parent.pid, comm: p.comm });
    this.image(p, o.exe, args);
    if (o.cloexec !== false) for (const [n, f] of [...p.fds]) if (f.ce) this.closeFd(p, n);
    return p;
  }
  image(p, exe, args) {
    p.args = args;
    if (exe.prog) {
      const rt = CC.loadProcess(exe.prog, { seed: (this.seed + p.pid * 7919) >>> 0, args, aslr: p.opts.aslr, failAlloc: p.opts.failAlloc, env: p.env });
      this.attach(p, rt);
      const th = this.thread(p, { frames: rt.frames, stack: rt.stack, sp: rt.sp });
      rt.stack.kind = 'stack';
      rt.threads = p.threads; rt.th = th;
      const F = rt.enter(rt.boot.mainRec, rt.boot.mainArgs, rt.boot.mainSite);
      F.onRet = { k: 'main' };
      th.sp = rt.sp;
    } else {
      p.rt = null;
      const api = new CC.Api(this, p, args);
      this.thread(p, { gen: (exe.gen || CC.CMDS[exe.cmd])(api, args) });
    }
  }
  attach(p, rt) {
    p.rt = rt; rt.proc = p; rt.k = this;
    rt.frameRet = (d, r) => this.frameRet(rt, d, r);
    rt.onTick = (r, site, F, kind) => { this.steps++; if (this.onTick) this.onTick(p, r.th, site, F, kind); };
    rt.onSync = () => { if (rt.steps - (rt.syncFrom || 0) > 5e6) throw new Trap('steps', {}); };
  }
  fork(rt) {
    const p = rt.proc;
    if (this.userProcs().length >= Math.min(this.maxProcs, p.nproc, this.ulimit)) { this.event('eagain', { pid: p.pid }); return -E.EAGAIN; }
    const f = forkRuntime(rt), c = this.proc(p, { env: p.env, sig: new Map() });
    for (const [n, x] of p.fds) { c.fds.set(n, { of: x.of, ce: x.ce }); x.of.refs++; this.openEnd(x.of, 1); }
    for (const [s, h] of p.sig) c.sig.set(s, typeof h.h === 'string' ? h : Object.assign({}, h, { h: f.mp(h.h) }));
    this.attach(c, f.rt);
    const th = this.thread(c, { frames: f.rt.frames, stack: f.rt.stack, sp: f.rt.sp, mask: new Set(rt.th.mask), errno: rt.th.errno });
    f.rt.threads = c.threads; f.rt.th = th;
    // dans le fils, fork() vient de renvoyer 0
    const F = f.rt.frames[f.rt.frames.length - 1], call = rt.th.call;
    F.t[call.k] = 0; F.pc++;
    this.event('fork', { pid: p.pid, child: c.pid, line: call.site.loc.line });
    if (this.sched === 'fils') { this.unqueue(th); this.queue.unshift(th); th.readyAt = this.clock; rt.th.yieldFor = 900; }
    else th.readyAt = this.clock + (this.sched === 'hasard' ? this.rnd() * 900 : 180 + this.rnd() * 120);
    return c.pid;
  }
  // exec* : remplace le programme du processus ; renvoie -errno en cas d'échec, ne revient pas sinon
  resolve(p, file, usePath) {
    if (!file) return { err: E.ENOENT };
    let l;
    if (file.includes('/') || !usePath) l = this.vfs.look(p.cwd, file);
    else { for (const d of ['/usr/local/bin', '/usr/bin', '/bin']) { l = this.vfs.look('/', d + '/' + file); if (l.node) break; } }
    if (l.err) return l;
    if (!l.node) return { err: E.ENOENT };
    if (l.node.type === 'dir' || !this.vfs.may(l.node, 1)) return { err: E.EACCES };
    if (!l.node.exe) return { err: E.ENOEXEC };
    return l;
  }
  exec(rt, file, args, usePath, env) {
    const p = rt.proc, l = this.resolve(p, file, usePath);
    if (l.err) return -l.err;
    // les tampons de printf non vidés appartiennent à l'ancien programme : ils sont perdus
    const lost = rt.stdoutS.wbuf.length;
    if (lost) this.event('perdu', { pid: p.pid, n: lost, how: 'exec' });
    for (const t of p.threads) { t.state = 'end'; this.unqueue(t); }
    const keep = p.threads[0];
    p.threads = []; p.nextTid = 0;
    for (const [s, h] of [...p.sig]) if (typeof h.h !== 'string') p.sig.delete(s);
    for (const [n, f] of [...p.fds]) if (f.ce) this.closeFd(p, n);
    p.comm = basename(l.path).slice(0, 15);
    if (env) p.env = env;
    this.event('exec', { pid: p.pid, comm: p.comm, args });
    this.image(p, l.node.exe, args);
    p.threads[0].mask = new Set(keep.mask);
    throw new Trap('exec', {});
  }
  frameRet(rt, d, r) {
    if (d.k === 'main') throw new Trap('exit', { code: (typeof r === 'number' ? r : Number(r || 0)) & 255, main: true });
    if (d.k === 'thread') { this.endThread(rt, r); return; }
    if (d.k === 'handler') {
      const th = rt.th;
      th.mask = d.mask; th.call = d.call; th.sync = 0;
      if (d.call) { if (!d.restart || d.call.s.norestart) d.call.s.intr = true; if (d.call.s.oldmask) { th.mask = d.call.s.oldmask; } }
    }
  }

  /* ---------- fin d'un processus ---------- */
  endThread(rt, val) {
    const th = rt.th, p = rt.proc;
    th.val = val; th.state = 'end'; this.unqueue(th);
    if (th.stack) rt.segs = rt.segs.filter((g) => g !== th.stack || th.n === 0);
    if (th.cleanup) th.cleanup = null;
    if (!p.threads.some((t) => t.state !== 'end')) throw new Trap('exit', { code: 0, main: true });
    throw new Trap('fin-fil', {});
  }
  terminate(p, ex) {
    if (!p.alive) return;
    p.exit = ex; p.end = this.clock;
    p.lost = p.rt && ex.quick ? p.rt.stdoutS.wbuf.length : 0;
    for (const t of p.threads) { if (t.call && t.call.s.ofd) this.release(t.call.s.ofd); t.state = 'end'; this.unqueue(t); if (t.gen && t.gen.return) try { t.gen.return(); } catch (e) { /* déjà fini */ } }
    for (const n of [...p.fds.keys()]) this.closeFd(p, n);
    p.state = 'Z'; p.stopped = 0; p.alarm = null;
    if (p.rt) { p.final = p.rt.stats; if (this.o.keep) p.kept = p.rt; }
    p.rt = null;
    this.event('exit', { pid: p.pid, ppid: p.ppid, code: ex.code, sig: ex.sig, comm: p.comm });
    // les fils encore en vie deviennent orphelins : init les adopte
    for (const c of this.procs.values()) if (c.ppid === p.pid) {
      if (c.alive) { c.orphan = c.orphan || { t: this.clock, parent: p.pid }; this.event('orphelin', { pid: c.pid, ppid: p.pid }); c.ppid = 1; } else { p.unreaped = (p.unreaped || 0) + 1; c.neverWaited = true; this.reap(c, true); }
    }
    const par = this.procs.get(p.ppid);
    if (!par || par.sys) { this.reap(p, true); return; }
    const h = par.sig.get(17);
    if (h && (h.h === 'IGN' || (h.flags & SA.NOCLDWAIT))) { this.reap(p, true); return; }
    this.post(par, 17, { pid: p.pid, status: ex.sig || ex.code, code: ex.sig ? 2 : 1 });
  }
  reap(p, auto) {
    p.state = 'X';
    if (!auto) p.reaped = this.clock;
    this.procs.delete(p.pid); this.dead.push(p);
    if (this.dead.length > 3000) this.dead.shift();
    if (!auto) this.event('reap', { pid: p.pid, ppid: p.ppid });
  }

  /* ---------- signaux ---------- */
  handler(p, sig) { const h = p.sig.get(sig); return h ? h.h : 'DFL'; }
  post(p, sig, info, th) {
    if (!p.alive || p.sys) return;
    const h = this.handler(p, sig);
    const act = h === 'DFL' ? (sig === 18 ? 'cont' : IGN.has(sig) ? 'ign' : STOP.has(sig) ? 'stop' : 'term') : h === 'IGN' ? 'ign' : 'fn';
    if (p.gen && sig !== 9 && sig !== 19) { /* géré par la commande */ }
    if (sig === 18 && p.stopped) { p.stopped = 0; p.contd = true; this.event('reprise', { pid: p.pid }); for (const s of STOP) p.pend.delete(s); this.notifyStop(p, true); for (const t of p.threads) if (t.state === 'run') this.wake(t, 0); }
    if (STOP.has(sig)) p.pend.delete(18);
    if (sig === 9 || sig === 19) { this.event('signal', { pid: p.pid, sig, act: sig === 9 ? 'term' : 'stop', from: info && info.pid }); if (sig === 9) this.terminate(p, { sig: 9, quick: true }); else this.stop(p, 19); return; }
    const ths = th ? [th] : p.threads.filter((t) => t.state !== 'end');
    const masked = ths.length && ths.every((t) => t.mask.has(sig));
    this.event('signal', { pid: p.pid, sig, act: masked ? 'bloque' : act, from: info && info.pid });
    if (masked || act === 'fn') {
      const set = th ? th.pend : p.pend;
      if (set.has(sig)) this.event('fusion', { pid: p.pid, sig });
      set.set(sig, info || {});
      return;
    }
    if (act === 'term') this.terminate(p, { sig, core: CORE.has(sig), quick: true });
    else if (act === 'stop') this.stop(p, sig);
  }
  stop(p, sig) { if (p.stopped) return; p.stopped = sig; p.stopSeen = false; this.event('arret', { pid: p.pid, sig }); this.notifyStop(p, false); }
  notifyStop(p) { const par = this.procs.get(p.ppid); if (par && !par.sys) { const h = par.sig.get(17); if (!(h && h.flags & SA.NOCLDSTOP)) this.post(par, 17, { pid: p.pid, status: p.stopped || 18, code: p.stopped ? 5 : 6 }); } }
  // y a-t-il un signal à traiter pour ce fil ?
  deliverable(th) {
    const p = th.proc;
    for (const set of [th.pend, p.pend]) for (const s of set.keys()) if (!th.mask.has(s) || (th.call && th.call.s.tmpmask && !th.call.s.tmpmask.has(s))) return s;
    return 0;
  }
  // livre un signal : empile un appel de la routine au-dessus de ce que faisait le fil
  deliver(rt, th) {
    const p = th.proc;
    const s = this.deliverable(th);
    if (!s) return false;
    const set = th.pend.has(s) ? th.pend : p.pend, info = set.get(s);
    set.delete(s);
    const h = p.sig.get(s) || { h: 'DFL', flags: 0, mask: new Set() };
    if (h.h === 'IGN') return true;
    if (h.h === 'DFL') { if (s === 18 || IGN.has(s)) return true; if (STOP.has(s)) this.stop(p, s); else this.terminate(p, { sig: s, core: CORE.has(s), quick: true }); return true; }
    const fo = rt.funcAt(h.h);
    if (!fo) { this.terminate(p, { sig: 11, core: true, quick: true }); return true; }
    const d = { k: 'handler', sig: s, mask: th.mask, call: th.call, restart: !!(h.flags & SA.RESTART) };
    th.mask = new Set([...th.mask, ...h.mask]); if (!(h.flags & SA.NODEFER)) th.mask.add(s);
    if (h.flags & SA.RESETHAND) p.sig.delete(s);
    th.call = null;
    this.event('routine', { pid: p.pid, sig: s });
    const site = d.call ? d.call.site : { id: 0, loc: { file: '', line: rt.frames.length ? rt.frames[rt.frames.length - 1].line : 0 }, fn: '(signal)' };
    const vals = [s];
    if (h.flags & SA.SIGINFO) {
      const o = rt.siginfo || (rt.siginfo = rt.libAlloc(128, { name: 'siginfo_t', kind: 'lib' })), dv = rt.lib.dv, i = o.base - rt.lib.base;
      rt.lib.u8.fill(0, i, i + 128); rt.lib.init.fill(1, i, i + 128);
      dv.setInt32(i, s, true); dv.setInt32(i + 8, info.code || 0, true); dv.setInt32(i + 16, info.pid || 0, true); dv.setInt32(i + 20, 1000, true); dv.setInt32(i + 24, info.status || 0, true);
      vals.push(P(o.base, o), CC.NULLP);
    }
    if (fo.lib) { rt.libcall(fo.lib, vals, { site, types: [rt.T.int], nfixed: 1, name: fo.lib.name, ret: rt.T.void }, {}); th.mask = d.mask; th.call = d.call; return true; }
    const F = rt.enter(fo.rec, vals, site);
    F.onRet = d;
    return true;
  }
  kill(from, pid, sig) {
    const ok = (p) => p.uid === 1000;
    let l;
    if (pid > 0) l = this.procs.has(pid) ? [this.procs.get(pid)] : [];
    else if (pid === 0) l = [...this.procs.values()].filter((p) => p.pgid === from.pgid);
    else if (pid === -1) l = [...this.procs.values()].filter((p) => !p.sys && p !== from && ok(p));
    else l = [...this.procs.values()].filter((p) => p.pgid === -pid);
    if (sig < 0 || sig > 64) return -E.EINVAL;
    if (!l.length) return -E.ESRCH;
    l = l.filter(ok);
    if (!l.length) return -E.EPERM;
    if (sig) for (const p of l) this.post(p, sig, { pid: from.pid, code: 0 });
    return 0;
  }

  /* ---------- descripteurs de fichiers ---------- */
  isatty(rt, fd) { const f = rt.proc.fds.get(fd); return !!f && f.of.type === 'tty'; }
  newFd(p, of, ce, min) { let n = min || 0; while (p.fds.has(n)) n++; if (n >= 1024) return -E.EMFILE; p.fds.set(n, { of, ce: !!ce }); of.refs++; return n; }
  openEnd(of, d) { if (of.pipe) { if (of.canR) { of.pipe.r += d; if (d > 0) of.pipe.rgen++; } if (of.canW) { of.pipe.w += d; if (d > 0) of.pipe.wgen++; } } }
  release(of) { of.refs--; this.openEnd(of, -1); if (of.pipe && of.node && !of.pipe.r && !of.pipe.w) { of.pipe.q = []; of.pipe.h = 0; } }
  closeFd(p, n) { const f = p.fds.get(n); if (!f) return -E.EBADF; p.fds.delete(n); this.release(f.of); return 0; }
  close(rt, fd) { return this.closeFd(rt.proc, fd); }
  pipe(p) {
    const pi = new Pipe(); pi.id = ++this.pipes;
    const r = new Ofd('pipe', 0, { pipe: pi }), w = new Ofd('pipe', 1, { pipe: pi });
    this.openEnd(r, 1); this.openEnd(w, 1);
    return [r, w];
  }
  // ouverture ; renvoie un descripteur, -errno, ou {wait} (tube nommé sans personne à l'autre bout)
  open(rt, path, flags, mode, s) { return this.openP(rt.proc, path, flags, mode, s); }
  openP(p, path, flags, mode, s) {
    s = s || {};
    if (!s.ofd) {
      const l = this.vfs.look(p.cwd, path);
      if (l.err) return -l.err;
      let n = l.node;
      if (n && (flags & O.CREAT) && (flags & O.EXCL)) return -E.EEXIST;
      if (!n) {
        if (!(flags & O.CREAT)) return -E.ENOENT;
        const c = this.vfs.create(p.cwd, path, { mode: mode & ~p.umask & 0o7777, made: true });
        if (c.err) return -c.err;
        n = c.node;
        n.fresh = true;
      }
      const acc = flags & O.ACC;
      if (n.type === 'dir' && acc) return -E.EISDIR;
      if (!n.fresh) { if (acc !== 1 && !this.vfs.may(n, 4)) return -E.EACCES; if (acc !== 0 && !this.vfs.may(n, 2)) return -E.EACCES; }
      n.fresh = false;
      if (n.type === 'null') return this.newFd(p, new Ofd('null', flags, { node: n }), flags & O.CLOEXEC);
      if (n.type === 'tty') { if (!p.tty) return -E.ENXIO; return this.newFd(p, new Ofd('tty', flags, { tty: p.tty }), flags & O.CLOEXEC); }
      if (n.type === 'fifo') {
        const pi = n.pipe || (n.pipe = Object.assign(new Pipe(l.path), { id: ++this.pipes }));
        if (acc === 1 && (flags & O.NONBLOCK) && !pi.r) return -E.ENXIO;
        const of = new Ofd('pipe', flags, { pipe: pi, node: n, path: l.path });
        s.gen = acc === 0 ? pi.wgen : pi.rgen;
        this.openEnd(of, 1); of.refs = 1;
        s.ofd = of; s.path = path;
        if (acc === 2 || (flags & O.NONBLOCK)) { s.ofd = null; of.refs = 0; return this.newFd(p, of, flags & O.CLOEXEC); }
      } else {
        if ((flags & O.TRUNC) && acc && n.data) { if (n.buf) CC.setSize(n, 0); n.data = []; n.mtime = this.time(); }
        const of = new Ofd('file', flags, { node: n, path: l.path });
        return this.newFd(p, of, flags & O.CLOEXEC);
      }
    }
    const of = s.ofd, pi = of.pipe, rd = of.canR;
    if (rd ? pi.w > 0 || pi.wgen !== s.gen : pi.r > 0 || pi.rgen !== s.gen) { s.ofd = null; of.refs = 0; return this.newFd(p, of, flags & O.CLOEXEC); }
    if (s.intr) { this.release(of); s.ofd = null; return -E.EINTR; }
    return { wait: { ready: () => (rd ? pi.w > 0 || pi.wgen !== s.gen : pi.r > 0 || pi.rgen !== s.gen), desc: `open("${path}") attend que quelqu'un ouvre le tube en ${rd ? 'écriture' : 'lecture'}`, kind: 'fifo-open' } };
  }
  tryRead(rt, fd, n) { return this.readP(rt.proc, fd, n); }
  readP(p, fd, n) {
    const f = p.fds.get(fd);
    if (!f || !f.of.canR) return { err: E.EBADF };
    const of = f.of;
    const nb = of.flags & O.NONBLOCK;
    switch (of.type) {
      case 'null': return { data: [] };
      case 'file': {
        if (of.node.type === 'dir') return { err: E.EISDIR };
        const src = of.node.buf ? Array.from(of.node.buf) : of.node.data || CC.strBytes('\x7fELF...');
        const d = src.slice(of.pos, of.pos + n); of.pos += d.length; return { data: d };
      }
      case 'tty': {
        const t = of.tty;
        if (t.job && t.fg && p.pgid !== t.fg) { this.post(p, 21); return { wait: { ready: () => t.fg === p.pgid, desc: 'attend de revenir au premier plan pour lire le clavier', kind: 'tty-bg' } }; }
        if (t.q.length) {
          const l = t.q[0], d = l.slice(0, n);
          if (d.length === l.length) t.q.shift(); else t.q[0] = l.slice(n);
          if (t.echo && d.length) t.write(d, p, 0);
          return { data: d };
        }
        if (t.eof) { if (t.eof > 0) t.eof--; return { data: [] }; }
        if (nb) return { err: E.EAGAIN };
        return { wait: { ready: () => t.q.length > 0 || t.eof !== 0, desc: 'read() attend une ligne au clavier', kind: 'tty', tty: t } };
      }
      case 'pipe': {
        const pi = of.pipe;
        if (pi.len) return { data: pi.take(n) };
        if (!pi.w) return { data: [] };
        if (nb) return { err: E.EAGAIN };
        return { wait: { ready: () => pi.len > 0 || !pi.w, desc: 'read() attend des données dans le tube' + (pi.name ? ' ' + pi.name : ''), kind: 'pipe-r', pipe: pi, fd } };
      }
    }
    return { err: E.EINVAL };
  }
  // écrit tout de suite tout ce qui est possible ; renvoie le nombre d'octets, -errno, ou {wait}
  writeP(p, fd, b, force) {
    const f = p.fds.get(fd);
    if (!f || !f.of.canW) return -E.EBADF;
    const of = f.of;
    switch (of.type) {
      case 'null': return b.length;
      case 'tty': case 'sortie': of.tty.write(b, p, fd); p.out += b.length; return b.length;
      case 'file': {
        const nd = of.node;
        if (nd.buf) { if (of.flags & O.APPEND) of.pos = nd.buf.length; if (of.pos + b.length > nd.buf.length) CC.setSize(nd, of.pos + b.length); nd.buf.set(b, of.pos); of.pos += b.length; return b.length; }
        if (of.flags & O.APPEND) of.pos = nd.data.length;
        while (nd.data.length < of.pos) nd.data.push(0);
        for (let i = 0; i < b.length; i++) nd.data[of.pos++] = b[i];
        nd.mtime = this.time(); nd.changed = true;
        return b.length;
      }
      case 'pipe': {
        const pi = of.pipe;
        if (!pi.r) { this.event('sigpipe', { pid: p.pid }); this.post(p, 13, { pid: p.pid }); return -E.EPIPE; }
        const room = pi.cap - pi.len;
        if (force || b.length <= room) { pi.push(b); if (force && pi.len > pi.cap) p.drain = pi; return b.length; }
        if (b.length > 4096 && room > 0) { pi.push(b.slice(0, room)); return room; }
        if (of.flags & O.NONBLOCK) return -E.EAGAIN;
        const need = Math.min(b.length, 4096);
        return { wait: { ready: () => pi.cap - pi.len >= need || !pi.r, desc: 'write() attend de la place : le tube est plein (64 Kio)', kind: 'pipe-w', pipe: pi, fd } };
      }
    }
    return -E.EINVAL;
  }
  writeAll(rt, fd, b) { this.syscalls++; return this.writeP(rt.proc, fd, b, true); }
  seek(rt, fd, off, wh) {
    const f = rt.proc.fds.get(fd);
    if (!f) return -E.EBADF;
    if (f.of.type !== 'file') return -E.ESPIPE;
    const len = f.of.node.buf ? f.of.node.buf.length : (f.of.node.data || []).length;
    const n = (wh === 0 ? 0 : wh === 1 ? f.of.pos : len) + off;
    if (n < 0 || wh > 2) return -E.EINVAL;
    f.of.pos = n; return n;
  }

  /* ---------- attente ---------- */
  // un appel système de rt doit attendre ; -1/EINTR s'il vient d'être interrompu par un signal
  wait(rt, s, w) {
    if (s.intr) { s.intr = false; CC.libc.setErrno(rt, E.EINTR); return -1; }
    if (w.norestart) s.norestart = true;
    rt.th.wait = w;
    return CC.BLOCK;
  }
  unqueue(th) { let i = this.queue.indexOf(th); if (i >= 0) this.queue.splice(i, 1); i = this.waiting.indexOf(th); if (i >= 0) this.waiting.splice(i, 1); }
  wake(th, lat) { if (th.state === 'end') return; const i = this.waiting.indexOf(th); if (i >= 0) this.waiting.splice(i, 1); th.state = 'run'; th.wait = null; th.readyAt = this.clock + (lat || 0); if (!this.queue.includes(th)) this.queue.push(th); }
  block(th) { const i = this.queue.indexOf(th); if (i >= 0) this.queue.splice(i, 1); th.state = 'block'; if (!this.waiting.includes(th)) this.waiting.push(th); }

  /* ---------- ordonnanceur ---------- */
  slice() { const r = this.rnd(); return this.sched === 'hasard' ? 2 + Math.floor(r * r * 220) : this.sched === 'fils' ? 400 : 30 + Math.floor(r * 50); }
  // o : {maxOps, until (µs), stop()} → 'stop' | 'ops' | 'time' | 'input' | 'idle' | 'internal'
  run(o) {
    o = o || {};
    const lim = this.steps + (o.maxOps || 3e6), t0 = Date.now(), maxMs = o.maxMs || 4000;
    let turns = 0, sliceN = 0;
    for (;;) {
      if (o.stop && o.stop()) return 'stop';
      if (this.internal) return 'internal';
      if (this.steps >= lim) return 'ops';
      if ((++turns & 255) === 0 && Date.now() - t0 > maxMs) return 'ops';
      if (++sliceN > 4e6) return 'ops';
      if (o.until != null && this.clock >= o.until) return 'time';
      for (const p of this.procs.values()) if (p.alarm !== null && p.alarm <= this.clock) { p.alarm = null; this.post(p, 14, {}); }
      // réveils
      for (let i = 0; i < this.waiting.length; i++) {
        const th = this.waiting[i], w = th.wait;
        if (th.proc.stopped) continue;
        // si l'appel système peut aboutir, il se termine avant que la routine d'un signal soit appelée (comme sous Linux)
        const done = !!(w && w.ready && w.ready());
        if ((w && w.deadline != null && w.deadline <= this.clock) || done || (!th.gen && !(w && w.nosig) && this.deliverable(th)) || (th.gen && th.proc.pend.size)) { th.finish = done && !th.gen; this.wake(th, this.sched === 'hasard' ? this.rnd() * 60 : 20); i--; }
      }
      // premier fil prêt
      let th = null, next = Infinity;
      for (const t of this.queue) { if (t.proc.stopped) continue; if (t.readyAt <= this.clock) { th = t; break; } if (t.readyAt < next) next = t.readyAt; }
      if (!th) {
        for (const t of this.waiting) if (!t.proc.stopped && t.wait && t.wait.deadline != null && t.wait.deadline < next) next = t.wait.deadline;
        for (const p of this.procs.values()) if (p.alarm !== null && !p.stopped && p.alarm < next) next = p.alarm;
        if (next === Infinity) return this.waiting.some((t) => !t.proc.stopped && t.wait && t.wait.tty) ? 'input' : 'idle';
        if (o.until != null && next > o.until) { this.clock = o.until; return 'time'; }
        this.clock = Math.max(this.clock, next);
        continue;
      }
      const i = this.queue.indexOf(th); this.queue.splice(i, 1); this.queue.push(th);
      if (this.last !== th) { this.switches = (this.switches || 0) + 1; this.last = th; }
      this.runThread(th, Math.min(this.slice(), lim - this.steps + 1));
      if (th.yieldFor) { th.readyAt = this.clock + th.yieldFor; th.yieldFor = 0; }
    }
  }
  cost(th, n) {
    // un calcul sans fin fait avancer l'horloge de plus en plus vite : attendre 10 s de boucle vide n'a pas d'intérêt
    th.busy += n;
    const f = th.busy < 6000 ? 1 : Math.min(3000, Math.pow(th.busy / 6000, 2));
    this.clock += 1 + n * 2 * f;
  }
  runThread(th, n) {
    const p = th.proc;
    p.cpu = (p.cpu || 0) + n;
    if (th.gen) return this.runGen(th);
    const rt = p.rt;
    this.switchTo(rt, th);
    try {
      while (n > 0) {
        if (!th.finish && this.deliverable(th)) { this.deliver(rt, th); if (!p.alive || p.stopped) return; continue; }
        const s0 = rt.steps;
        const r = rt.exec(th.finish ? 1 : n, 0);
        th.finish = false;
        const d = rt.steps - s0;
        n -= Math.max(1, d);
        this.cost(th, d);
        if (r === OP_SYS) { this.syscalls++; th.busy = th.busy > 3000 && !p.sleepy ? th.busy : 0; this.clock += 3; if (p.drain) { const pi = p.drain; p.drain = null; th.wait = { ready: () => pi.len < pi.cap || !pi.r, desc: 'le tube est plein', kind: 'pipe-w', pipe: pi }; this.save(rt, th); this.block(th); return; } if (th.yieldFor || p.stopped || !p.alive) break; } else if (r === OP_BLOCK) { th.busy = 0; this.clock += 2; this.save(rt, th); this.block(th); return; }
        if (r === 0 && d === 0) n -= 20;
      }
      this.save(rt, th);
    } catch (e) { this.trap(e, rt, th); }
  }
  switchTo(rt, th) {
    if (rt.th === th && rt.frames === th.frames) return;
    rt.th = th; rt.frames = th.frames; rt.stack = th.stack; rt.sp = th.sp;
    CC.libc.setErrno(rt, th.errno);
  }
  save(rt, th) { th.sp = rt.sp; th.stack = rt.stack; const o = rt.errnoObj; th.errno = o.seg.dv.getInt32(o.base - o.seg.base, true); }
  trap(e, rt, th) {
    const p = th.proc;
    if (!(e instanceof Trap)) {
      if (e instanceof RangeError && /call stack/i.test(e.message)) { p.trap = { kind: 'stack', info: { why: 'js-stack', stack: [] } }; this.terminate(p, { sig: 11, core: true, quick: true }); return; }
      this.internal = { message: (e && e.message) || String(e), stack: e && e.stack }; return;
    }
    switch (e.kind) {
      case 'exec': case 'fin-fil': return;
      case 'exit': {
        p.trap = e.info.main ? null : { kind: 'exit', info: e.info };
        if (!e.info.quick) {
          try {
            while (rt.atexitFns.length) rt.callPtr(rt.atexitFns.pop(), [], rt.boot.mainSite, { site: rt.boot.mainSite, types: [], nfixed: 0, variadic: false, name: '(atexit)', ret: rt.T.void });
            CC.flushAll(rt);
          } catch (e2) { return this.trap(e2, rt, th); }
        } else if (rt.stdoutS.wbuf.length) this.event('perdu', { pid: p.pid, n: rt.stdoutS.wbuf.length, how: '_exit' });
        p.events = rt.events;
        if (p.alive) this.terminate(p, { code: e.info.code, quick: !!e.info.quick });
        return;
      }
    }
    p.trap = { kind: e.kind, info: e.info }; p.events = rt.events;
    if (e.kind === 'steps') { this.internal = { message: 'boucle sans fin', steps: true }; return; }
    if (e.kind === 'abort') { const m = CC.ABORT_MSG[e.info.why]; if (m) this.writeAll(rt, 2, CC.strBytes(m)); }
    this.terminate(p, { sig: e.kind === 'fpe' ? 8 : e.kind === 'abort' ? 6 : e.kind === 'bus' ? 7 : 11, core: true, quick: true });
  }

  /* ---------- commandes simulées (générateurs JavaScript) ---------- */
  runGen(th) {
    const p = th.proc;
    this.clock += 25;
    let r;
    try { r = th.gen.next(th.sent); } catch (e) {
      if (e && e.exit !== undefined) { this.terminate(p, { code: e.exit & 255 }); return; }
      this.internal = { message: 'commande simulée : ' + ((e && e.message) || e), stack: e && e.stack }; return;
    }
    if (!p.alive) return;
    if (r.done) { this.terminate(p, { code: (r.value || 0) & 255 }); return; }
    if (r.value) { th.wait = r.value; this.block(th); }
  }
}
CC.Kernel = Kernel;
CC.Proc = Proc;

/* attente d'un fils (waitpid) : renvoie {pid, status, p}, -errno, 0 (WNOHANG) ou {wait} */
Kernel.prototype.waitpid = function (p, pid, opt) {
  const kids = [];
  for (const c of this.procs.values()) if (c.ppid === p.pid && (pid === -1 || (pid > 0 && c.pid === pid) || (pid === 0 && c.pgid === p.pgid) || (pid < -1 && c.pgid === -pid))) kids.push(c);
  if (!kids.length) return -E.ECHILD;
  const pick = () => {
    let z = null;
    for (const c of kids) if (c.state === 'Z' && (!z || c.end < z.end)) z = c;
    if (z) return { p: z, st: z.exit.sig ? z.exit.sig | (z.exit.core ? 0x80 : 0) : (z.exit.code & 255) << 8 };
    if (opt & 2) for (const c of kids) if (c.stopped && !c.stopSeen) return { p: c, st: 0x7f | (c.stopped << 8), stop: true };
    if (opt & 8) for (const c of kids) if (c.contd) return { p: c, st: 0xffff, cont: true };
    return null;
  };
  const r = pick();
  if (r) { if (r.stop) r.p.stopSeen = true; else if (r.cont) r.p.contd = false; else this.reap(r.p); return { pid: r.p.pid, status: r.st, p: r.p }; }
  if (opt & 1) return 0;
  return { wait: { ready: () => !!pick() || !kids.some((c) => this.procs.get(c.pid) === c && c.ppid === p.pid), desc: pid > 0 ? `attend la fin du processus ${pid}` : 'attend la fin d\'un de ses fils', kind: 'wait', kids } };
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
