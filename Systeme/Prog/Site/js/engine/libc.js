/* Révisions Prog Système : moteur « C simulé ».
   libc.js : la bibliothèque standard (glibc 2.39, Ubuntu 24.04) réécrite en JavaScript.
   Chaque fonction reçoit (rt, vals, ctx) : le runtime, les valeurs des arguments, le contexte d'appel. */
(function (G) {
'use strict';
const CC = G.CC;
const P = CC.P, NULLP = CC.NULLP, Trap = CC.Trap;
const { LIVE } = CC.OBJ;
const K = CC.LDK;

const L = {};          // nom → fonction JS
const ERRTAB = `EPERM 1 Operation not permitted|ENOENT 2 No such file or directory|ESRCH 3 No such process|EINTR 4 Interrupted system call
EIO 5 Input/output error|ENXIO 6 No such device or address|E2BIG 7 Argument list too long|ENOEXEC 8 Exec format error|EBADF 9 Bad file descriptor
ECHILD 10 No child processes|EAGAIN 11 Resource temporarily unavailable|ENOMEM 12 Cannot allocate memory|EACCES 13 Permission denied|EFAULT 14 Bad address
EBUSY 16 Device or resource busy|EEXIST 17 File exists|ENODEV 19 No such device|ENOTDIR 20 Not a directory|EISDIR 21 Is a directory|EINVAL 22 Invalid argument
ENFILE 23 Too many open files in system|EMFILE 24 Too many open files|ENOTTY 25 Inappropriate ioctl for device|EFBIG 27 File too large|ENOSPC 28 No space left on device
ESPIPE 29 Illegal seek|EROFS 30 Read-only file system|EPIPE 32 Broken pipe|EDOM 33 Numerical argument out of domain|ERANGE 34 Numerical result out of range
EDEADLK 35 Resource deadlock avoided|ENAMETOOLONG 36 File name too long|ENOSYS 38 Function not implemented|ENOTEMPTY 39 Directory not empty|EOVERFLOW 75 Value too large for defined data type
EMSGSIZE 90 Message too long|ENOTSUP 95 Operation not supported|ETIMEDOUT 110 Connection timed out`;
const ERRNO = {}, STRERR = { 0: 'Success' };
for (const l of ERRTAB.split(/[|\n]/)) { const m = /^(\w+) (\d+) (.*)$/.exec(l); ERRNO[m[1]] = +m[2]; STRERR[+m[2]] = m[3]; }
ERRNO.EWOULDBLOCK = 11;
CC.ERRNAME = {}; for (const k of Object.keys(ERRNO)) if (!CC.ERRNAME[ERRNO[k]]) CC.ERRNAME[ERRNO[k]] = k;
CC.ERRNO = ERRNO;
const bytes = (s) => CC.strBytes(s);
const str = (b) => CC.bytesStr ? CC.bytesStr(b) : String.fromCharCode(...b);
const num = (v) => (typeof v === 'number' ? v : typeof v === 'bigint' ? Number(v) : v && typeof v === 'object' ? v.a : 0);
const i32 = (v) => (typeof v === 'number' ? v | 0 : typeof v === 'bigint' ? Number(BigInt.asIntN(32, v)) : 0);
const u64n = (v) => (typeof v === 'bigint' ? Number(BigInt.asUintN(64, v)) : (typeof v === 'number' && v < 0 ? v + 18446744073709551616 : num(v)));
const isSpace = (c) => c === 32 || (c >= 9 && c <= 13);
const isDigit = (c) => c >= 48 && c <= 57;

/* site « dans la fonction de bibliothèque » (pour dire « dans strcpy, appelée ligne 12 ») */
function S(rt, ctx) {
  if (ctx.libSite) return ctx.libSite;
  const s = ctx.site || { loc: null };
  ctx.libSite = { id: ++rt.prog.siteCount, loc: s.loc, fn: s.fn, lib: ctx.name || ctx.libName || '?' };
  return ctx.libSite;
}
function ptr(v, rt) { if (v && typeof v === 'object' && !v.snap) return v; const a = num(v); return a === 0 ? NULLP : P(a, null); }
function setErrno(rt, e) { rt.errno = e; const o = rt.errnoObj; if (o) { const seg = o.seg, i = o.base - seg.base; seg.dv.setInt32(i, e, true); seg.init.fill(1, i, i + 4); } }

/* ---------- arguments variables (va_list) : imite la lecture de printf dans les registres puis la pile ---------- */
class VaList {
  constructor(rt, vals, ctx, first) {
    this.rt = rt; this.M = rt.M; this.lastNegNaN = true;
    const types = ctx.types || [];
    const LP64 = rt.ps === 8;
    this.LP64 = LP64;
    this.stack = [];   // [{v, t}] arguments passés sur la pile, dans l'ordre
    if (LP64) {
      let g = 0, x = 0;
      for (let i = 0; i < vals.length; i++) {
        const t = types[i];
        const isF = t && t.k === 'float' && t.name !== 'long double';
        const isG = !t || t.k === 'int' || t.k === 'ptr';
        if (i < first) { if (isF) x++; else if (isG) g++; continue; }
        if (isF && x < 8) x++;
        else if (isG && g < 6) g++;
        else this.stack.push({ v: vals[i], t });
      }
      // position de lecture : après les arguments fixes
      let g0 = 0, x0 = 0;
      for (let i = 0; i < first && i < vals.length; i++) { const t = types[i]; if (t && t.k === 'float') x0++; else g0++; }
      this.gi = g0; this.xi = x0;
    } else {
      for (let i = first; i < vals.length; i++) this.stack.push({ v: vals[i], t: types[i] });
    }
    this.si = 0;
    this.sub = 0; // ILP32 : demi-lecture d'un argument de 8 octets
  }
  garbage() { return this.rt.peekRaw(this.rt.sp + 64 + 8 * this.si++, 4) || 0; }
  fromStackInt(size, signed) {
    if (this.si >= this.stack.length) return this.fix(this.garbage(), size, signed);
    const { v, t } = this.stack[this.si++];
    if (t && t.k === 'float') { const dv = new DataView(new ArrayBuffer(8)); dv.setFloat64(0, Number(v), true); return this.fix(dv.getBigUint64(0, true), size, signed); }
    if (v && typeof v === 'object') return this.fix(v.a, size, signed);
    return this.fix(v, size, signed);
  }
  fix(v, size, signed) {
    const b = typeof v === 'bigint' ? v : BigInt(Math.trunc(Number(v)) || 0);
    const bits = size * 8;
    return CC.canon(signed ? BigInt.asIntN(bits, b) : BigInt.asUintN(bits, b));
  }
  nextInt(size, signed) {
    if (this.LP64) {
      if (this.gi < 6) return this.fix(this.rt.gprRaw(this.gi++), size, signed);
      return this.fromStackInt(size, signed);
    }
    return this.fromStackInt(size, signed);
  }
  nextPtr() {
    if (this.LP64 && this.gi < 6) {
      const i = this.gi++;
      const v = this.rt.gprV[i];
      if (v && typeof v === 'object' && !v.snap) return v;
      const a = Number(this.rt.gprRaw(i));
      return a === 0 ? NULLP : P(a, null);
    }
    if (this.si < this.stack.length) {
      const { v } = this.stack[this.si];
      if (v && typeof v === 'object' && !v.snap) { this.si++; return v; }
    }
    const a = Number(this.fromStackInt(this.rt.ps, false));
    return a === 0 ? NULLP : P(a, null);
  }
  nextDouble() {
    if (this.LP64) {
      if (this.xi < 8) { const v = this.rt.xmm[this.xi++]; return typeof v === 'number' ? v : 0; }
    }
    if (this.si >= this.stack.length) return 0;
    const { v, t } = this.stack[this.si++];
    if (t && t.k === 'float') return Number(v);
    // un entier lu comme un double : on réinterprète ses bits
    const dv = new DataView(new ArrayBuffer(8));
    dv.setBigUint64(0, BigInt.asUintN(64, typeof v === 'bigint' ? v : BigInt(Math.trunc(num(v)) || 0)), true);
    return dv.getFloat64(0, true);
  }
}
CC.VaList = VaList;

/* ---------- flux (FILE) ---------- */
class Stream {
  constructor(rt, o) {
    Object.assign(this, { rt, fd: -1, name: '', rd: false, wr: false, append: false, tty: false, buf: 'full', bufSize: 4096,
      wbuf: [], rbuf: [], rpos: 0, log: [], eof: false, err: false, ungot: [], obj: null, allocated: false, closed: false, isStdin: false }, o);
  }
}
function streamOf(rt, p, ctx) {
  const a = p.a;
  if (a === 0) throw new Trap('segv', { why: 'null', addr: 0, site: ctx.site, stack: rt.callStack(ctx.site), lib: ctx.name, note: 'FILE * NULL' });
  const st = rt.streams.get(a);
  if (!st) {
    // pointeur qui ne désigne pas un FILE ouvert
    const o = p.o || rt.findObj(a);
    if (o && o.kind === 'heap' && o.st !== LIVE) throw new Trap('abort', { why: 'file-freed', site: ctx.site, stack: rt.callStack(ctx.site), lib: ctx.name });
    rt.access(p, 8, S(rt, ctx), false);
    throw new Trap('segv', { why: 'badfile', addr: a, site: ctx.site, stack: rt.callStack(ctx.site), lib: ctx.name });
  }
  if (st.closed) throw new Trap('abort', { why: 'file-closed', site: ctx.site, stack: rt.callStack(ctx.site), lib: ctx.name, name: st.name });
  return st;
}
function ensureBuf(rt, st, ctx) {
  if (st.allocated || st.buf === 'none') return;
  st.allocated = true;
  st.bufBlock = rt.malloc(st.bufSize, ctx ? ctx.site : null, 'buffer', { reachable: true, what: 'tampon de ' + st.name });
}
/* Tous les flux passent par un descripteur de fichier du noyau simulé (kernel.js). Le tampon, lui,
   appartient au processus : fork() le duplique, exec*() et _exit() le perdent. */
function flushStream(rt, st) {
  if (!st.wbuf.length) return 0;
  const b = st.wbuf; st.wbuf = [];
  const r = rt.k.writeAll(rt, st.fd, b);
  if (r < 0) { st.err = true; setErrno(rt, -r); return -1; }
  return 0;
}
// sortie standard : tampon « ligne » vers un terminal, tampon « plein » vers un tube ou un fichier
function decideBuf(rt, st) {
  if (st.buf !== null) return;
  const tty = rt.k.isatty(rt, st.fd);
  st.tty = tty;
  st.buf = tty ? 'line' : 'full';
  if (!st.bufSize) st.bufSize = tty ? 1024 : 4096;
}
function writeStream(rt, st, b, ctx) {
  if (!st.wr) { st.err = true; setErrno(rt, ERRNO.EBADF); return -1; }
  decideBuf(rt, st);
  if (st.rbuf.length > st.rpos) { rt.k.seek(rt, st.fd, st.rpos - st.rbuf.length, 1); st.rbuf = []; st.rpos = 0; }
  if (st.buf === 'none') { if (!b.length) return 0; const r = rt.k.writeAll(rt, st.fd, b); if (r < 0) { st.err = true; setErrno(rt, -r); return -1; } return b.length; }
  ensureBuf(rt, st, ctx);
  let r = 0;
  for (let i = 0; i < b.length; i++) {
    st.wbuf.push(b[i]);
    if (st.wbuf.length >= st.bufSize) r = flushStream(rt, st) || r;
  }
  if (st.buf === 'line' && b.includes(10)) r = flushStream(rt, st) || r;
  return r < 0 ? -1 : b.length;
}
CC.flushAll = function (rt) { for (const st of rt.streams.values()) if (!st.closed) flushStream(rt, st); };

/* lecture d'un octet ; -1 = fin de fichier ou erreur. S'il n'y a rien à lire pour l'instant, on lève
   WAIT : la fonction entière sera rejouée au réveil (voir input()). */
const WAIT = { wait: null };
function getByte(rt, st, ctx) {
  if (st.ungot.length) { const c = st.ungot.pop(); st.log.push(c); return c; }
  if (!st.rd) { st.err = true; setErrno(rt, ERRNO.EBADF); return -1; }
  if (st.rpos >= st.rbuf.length) {
    if (st.eof && st.eofSticky) return -1;
    if (!st.allocated) { decideBuf(rt, st); ensureBuf(rt, st, ctx); }
    // lire au clavier vide d'abord stdout (glibc vide les flux « ligne » avant de lire un terminal)
    if (rt.stdoutS && rt.stdoutS.buf === 'line' && rt.k.isatty(rt, st.fd)) flushStream(rt, rt.stdoutS);
    if (st.wbuf.length) flushStream(rt, st);
    const r = rt.k.tryRead(rt, st.fd, st.bufSize || 4096);
    if (r.wait) {
      if (WAIT.s && WAIT.s.intr) { WAIT.s.intr = false; st.err = true; setErrno(rt, ERRNO.EINTR); return -1; }
      WAIT.wait = r.wait; throw WAIT;
    }
    if (r.err) { st.err = true; setErrno(rt, r.err); return -1; }
    if (!r.data.length) { st.eof = true; st.eofSticky = true; return -1; }
    st.rbuf = r.data; st.rpos = 0;
  }
  const c = st.rbuf[st.rpos++];
  st.log.push(c);
  return c;
}
// enveloppe d'une fonction de lecture : si elle doit attendre, on remet les octets déjà lus et on suspend le fil
function input(fn, which) {
  return (rt, v, ctx, s) => {
    const st = which < 0 ? rt.stdinS : streamOf(rt, ptr(v[which]), ctx);
    st.log = [];
    WAIT.s = s;
    try {
      return fn(rt, v, ctx, s);
    } catch (e) {
      if (e !== WAIT) throw e;
      // ce qui a été consommé avant le blocage retourne dans le tampon
      st.rbuf = st.log.concat(st.rbuf.slice(st.rpos)); st.rpos = 0; st.ungot = [];
      return rt.k.wait(rt, s, e.wait);
    }
  };
}
function ungetByte(st, c) { if (c >= 0) { st.log.pop(); st.ungot.push(c); st.eof = false; } }

/* ---------- mémoire : chaînes ---------- */
function cstr(rt, v, ctx, max) { return rt.readCString(ptr(v), max == null ? -1 : max, S(rt, ctx)); }
function nullCheck(rt, p, ctx, n) { if (p.a === 0 || p.a < rt.minAddr) rt.access(p, n || 1, S(rt, ctx), false); }
function putStr(rt, dst, b, ctx) { rt.writeBytes(dst, b, S(rt, ctx)); }

/* ---------- printf ---------- */
function fmtOut(rt, fmtP, vals, ctx, first) {
  const site = S(rt, ctx);
  const fb = rt.readCString(ptr(fmtP), -1, site);
  const va = new VaList(rt, vals, ctx, first);
  const adapter = {
    readCString: (p, max) => rt.readCString(p, max, site),
    storeInt: (p, v, size) => rt.storeInt(p, v, size, site)
  };
  return CC.formatPrintf(fb, va, adapter);
}
L.printf = (rt, v, ctx) => { const b = fmtOut(rt, v[0], v, ctx, 1); return writeStream(rt, rt.stdoutS, b, ctx) < 0 ? -1 : b.length; };
L.fprintf = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[0]), ctx); const b = fmtOut(rt, v[1], v, ctx, 2); return writeStream(rt, st, b, ctx) < 0 ? -1 : b.length; };
L.sprintf = (rt, v, ctx) => { const b = fmtOut(rt, v[1], v, ctx, 2); b.push(0); putStr(rt, ptr(v[0]), b, ctx); return b.length - 1; };
L.snprintf = (rt, v, ctx) => {
  const b = fmtOut(rt, v[2], v, ctx, 3);
  const n = u64n(v[1]);
  if (n > 0) { const w = b.slice(0, Math.min(b.length, n - 1)); w.push(0); putStr(rt, ptr(v[0]), w, ctx); }
  return b.length;
};
L.puts = (rt, v, ctx) => { const b = cstr(rt, v[0], ctx); b.push(10); return writeStream(rt, rt.stdoutS, b, ctx) < 0 ? -1 : b.length; };
L.putchar = (rt, v, ctx) => { const c = i32(v[0]) & 255; return writeStream(rt, rt.stdoutS, [c], ctx) < 0 ? -1 : c; };
L.fputs = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[1]), ctx); const b = cstr(rt, v[0], ctx); return writeStream(rt, st, b, ctx) < 0 ? -1 : 1; };
L.fputc = L.putc = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[1]), ctx); const c = i32(v[0]) & 255; return writeStream(rt, st, [c], ctx) < 0 ? -1 : c; };
L.fflush = (rt, v, ctx) => {
  const p = ptr(v[0]);
  if (p.a === 0) { CC.flushAll(rt); return 0; }
  const st = streamOf(rt, p, ctx);
  if (st.isStdin) { st.rbuf = []; st.rpos = 0; return 0; } // glibc : vide le tampon d'entrée
  return flushStream(rt, st);
};
L.perror = (rt, v, ctx) => {
  const p = ptr(v[0]);
  const en = rt.errnoObj.seg.dv.getInt32(rt.errnoObj.base - rt.errnoObj.seg.base, true);
  const msg = STRERR[en] || ('Unknown error ' + en);
  let out = [];
  if (p.a !== 0) { const s = cstr(rt, p, ctx); if (s.length) out = s.concat(bytes(': ')); }
  out = out.concat(bytes(msg + '\n'));
  writeStream(rt, rt.stderrS, out, ctx);
};

/* ---------- lecture ---------- */
L.getchar = (rt, v, ctx) => getByte(rt, rt.stdinS, ctx);
L.getc = L.fgetc = (rt, v, ctx) => getByte(rt, streamOf(rt, ptr(v[0]), ctx), ctx);
L.ungetc = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[1]), ctx); const c = i32(v[0]); if (c === -1) return -1; ungetByte(st, c & 255); return c & 255; };
L.fgets = (rt, v, ctx) => {
  const dst = ptr(v[0]), n = i32(v[1]), st = streamOf(rt, ptr(v[2]), ctx);
  if (n <= 0) return NULLP;
  const out = [];
  while (out.length < n - 1) {
    const c = getByte(rt, st, ctx);
    if (c < 0) break;
    out.push(c);
    if (c === 10) break;
  }
  if (!out.length) return NULLP;
  out.push(0);
  putStr(rt, dst, out, ctx);
  return dst;
};
L.getline = (rt, v, ctx) => {
  const lp = ptr(v[0]), np = ptr(v[1]), st = streamOf(rt, ptr(v[2]), ctx);
  const site = S(rt, ctx);
  const out = [];
  for (;;) { const c = getByte(rt, st, ctx); if (c < 0) break; out.push(c); if (c === 10) break; }
  if (!out.length) return -1;
  let buf = rt.ld(lp, K.ptr, rt.ps, site);
  let cap = Number(rt.ld(np, rt.ps === 8 ? K.u64 : K.u32, rt.ps, site));
  if (buf.a === 0 || cap < out.length + 1) {
    const ncap = buf.a === 0 ? Math.max(120, out.length + 1) : Math.max(out.length + 1, cap * 2);
    buf = buf.a === 0 ? rt.malloc(ncap, ctx.site, 'getline') : rt.realloc(buf, ncap, ctx.site);
    rt.st(lp, K.ptr, rt.ps, buf, site);
    rt.st(np, rt.ps === 8 ? K.u64 : K.u32, rt.ps, ncap, site);
  }
  out.push(0);
  putStr(rt, buf, out, ctx);
  return out.length - 1;
};
L.feof = (rt, v, ctx) => (streamOf(rt, ptr(v[0]), ctx).eof ? 1 : 0);
L.ferror = (rt, v, ctx) => (streamOf(rt, ptr(v[0]), ctx).err ? 1 : 0);
L.clearerr = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[0]), ctx); st.eof = false; st.err = false; st.eofSticky = false; };

/* ---------- scanf (sémantique glibc) ---------- */
function scanCore(rt, src, fmtB, va, ctx) {
  const site = S(rt, ctx);
  let assigned = 0, count = 0, conversions = 0;
  let c = null; // caractère courant non consommé
  const peek = () => { if (c === null) c = src.get(); return c; };
  const take = () => { const x = peek(); c = null; if (x >= 0) count++; return x; };
  const putBack = () => { if (c !== null && c >= 0) src.unget(c); c = null; };
  const skipWs = () => { while (peek() >= 0 && isSpace(peek())) take(); };
  const items = CC.parseFormat(fmtB, 'scanf');
  let failed = false, inputFail = false;
  const store = (d, kind, value) => {
    if (d.suppress) return;
    const p = va.nextPtr();
    switch (kind) {
      case 'int': {
        const size = { hh: 1, h: 2, '': 4, l: rt.M.long, ll: 8, L: 8, j: 8, z: rt.ps, t: rt.ps }[d.len] || 4;
        const k = size === 1 ? K.i8 : size === 2 ? K.i16 : size === 4 ? K.i32 : K.i64;
        const t = rt.T.int;
        const big = BigInt.asIntN(size * 8, typeof value === 'bigint' ? value : BigInt(value));
        rt.st(p, k, size, size === 8 ? CC.canon(big) : Number(big), site); void t;
        break;
      }
      case 'flt':
        if (d.len === 'l' || d.len === 'L') rt.st(p, K.f64, 8, value, site);
        else rt.st(p, K.f32, 4, Math.fround(value), site);
        break;
      case 'bytes': rt.writeBytes(p, value, site); break;
    }
    assigned++;
  };
  outer:
  for (const it of items) {
    if (it.lit) {
      for (const b of it.lit) {
        if (isSpace(b)) { skipWs(); continue; }
        const x = peek();
        if (x < 0) { inputFail = true; break outer; }
        if (x !== b) { failed = true; break outer; }
        take();
      }
      continue;
    }
    const d = it.dir;
    if (d.trailing) break;
    const conv = d.conv;
    const width = d.width == null ? Infinity : d.width;
    if (conv === 'n') { if (!d.suppress) { const p = va.nextPtr(); rt.storeInt(p, count, { hh: 1, h: 2, '': 4, l: rt.M.long, ll: 8 }[d.len] || 4, site); } continue; }
    if (conv !== 'c' && conv !== '[') skipWs();
    if (conv === '%') { const x = peek(); if (x < 0) { inputFail = true; break; } if (x !== 37) { failed = true; break; } take(); continue; }
    if (peek() < 0) { inputFail = true; break; }
    switch (conv) {
      case 'd': case 'i': case 'u': case 'x': case 'X': case 'o': {
        let base = conv === 'x' || conv === 'X' ? 16 : conv === 'o' ? 8 : conv === 'i' ? 0 : 10;
        let s = '', w = width;
        const x0 = peek();
        if ((x0 === 43 || x0 === 45) && w > 0) { s += String.fromCharCode(take()); w--; }
        if (base === 0 || base === 16) {
          if (peek() === 48 && w > 0) {
            take(); w--; s += '0';
            const y = peek();
            if ((y === 120 || y === 88) && w > 0) { take(); w--; s += 'x'; base = 16; }
            else if (base === 0) base = 8;
          } else if (base === 0) base = 10;
        }
        const ok = (ch) => (base === 16 ? /[0-9a-fA-F]/.test(ch) : base === 8 ? /[0-7]/.test(ch) : /[0-9]/.test(ch));
        let digits = '';
        while (w > 0 && peek() >= 0 && ok(String.fromCharCode(peek()))) { digits += String.fromCharCode(take()); w--; }
        if (!digits && !/0$/.test(s)) { failed = true; break outer; }
        if (!digits) digits = '0';
        const neg = s[0] === '-';
        let val = BigInt(base === 16 ? '0x' + digits : base === 8 ? '0o' + digits : digits);
        // comme strtol / strtoul : saturation à LONG_MAX / LONG_MIN / ULONG_MAX
        const LMAX = rt.M.long === 8 ? (1n << 63n) - 1n : (1n << 31n) - 1n, UMAX = rt.M.long === 8 ? (1n << 64n) - 1n : (1n << 32n) - 1n;
        const big = d.len === 'll' || d.len === 'L' || d.len === 'j';
        const max = big ? (1n << 63n) - 1n : LMAX, umax = big ? (1n << 64n) - 1n : UMAX;
        if (conv === 'd' || conv === 'i') { if (neg) { val = -val; if (val < -max - 1n) val = -max - 1n; } else if (val > max) val = max; }
        else { if (val > umax) val = umax; else if (neg) val = -val; }
        conversions++;
        store(d, 'int', val);
        break;
      }
      case 'f': case 'e': case 'g': case 'E': case 'G': case 'a': case 'F': {
        let s = '', w = width;
        const cs = () => String.fromCharCode(peek());
        if ((peek() === 43 || peek() === 45) && w > 0) { s += cs(); take(); w--; }
        const rest = [];
        // inf / nan
        const lw = peek() >= 0 ? cs().toLowerCase() : '';
        if (lw === 'i' || lw === 'n') {
          const word = lw === 'i' ? 'inf' : 'nan';
          let k = 0;
          while (k < 3 && w > 0 && peek() >= 0 && cs().toLowerCase() === word[k]) { rest.push(take()); k++; w--; }
          if (k < 3) { failed = true; break outer; }
          conversions++;
          store(d, 'flt', word === 'inf' ? (s === '-' ? -Infinity : Infinity) : NaN);
          break;
        }
        let digits = 0, dot = false, exp = false;
        while (w > 0 && peek() >= 0) {
          const ch = cs();
          if (/[0-9]/.test(ch)) { digits++; s += ch; take(); w--; continue; }
          if (ch === '.' && !dot && !exp) { dot = true; s += ch; take(); w--; continue; }
          if ((ch === 'e' || ch === 'E') && digits && !exp) {
            exp = true; s += ch; take(); w--;
            if (w > 0 && (peek() === 43 || peek() === 45)) { s += cs(); take(); w--; }
            continue;
          }
          break;
        }
        if (!digits) { failed = true; break outer; }
        if (/[eE][+-]?$/.test(s)) s += '0';
        conversions++;
        store(d, 'flt', parseFloat(s));
        break;
      }
      case 's': {
        const out = [];
        let w = width;
        while (w > 0 && peek() >= 0 && !isSpace(peek())) { out.push(take()); w--; }
        out.push(0);
        conversions++;
        store(d, 'bytes', out);
        break;
      }
      case 'c': {
        const out = [];
        let w = width === Infinity ? 1 : width;
        while (w > 0 && peek() >= 0) { out.push(take()); w--; }
        if (!out.length) { inputFail = true; break outer; }
        conversions++;
        store(d, 'bytes', out);
        break;
      }
      case '[': {
        const set = d.set, inv = d.invert;
        const inSet = (b) => (set.has(b) ? !inv : inv);
        const out = [];
        let w = width;
        while (w > 0 && peek() >= 0 && inSet(peek())) { out.push(take()); w--; }
        if (!out.length) { failed = true; break outer; }
        out.push(0);
        conversions++;
        store(d, 'bytes', out);
        break;
      }
      case 'p': {
        let s = '';
        if (peek() === 48) { take(); if (peek() === 120 || peek() === 88) take(); }
        while (peek() >= 0 && /[0-9a-fA-F]/.test(String.fromCharCode(peek()))) s += String.fromCharCode(take());
        conversions++;
        if (!d.suppress) { const p = va.nextPtr(); rt.st(p, K.ptr, rt.ps, rt.ptrTo(parseInt(s || '0', 16)), site); assigned++; }
        break;
      }
      default: failed = true; break outer;
    }
  }
  putBack();
  if (inputFail && assigned === 0 && conversions === 0) return -1;
  void failed;
  return assigned;
}
function scanFrom(rt, src, fmtP, vals, ctx, first) {
  const fb = cstr(rt, fmtP, ctx);
  const va = new VaList(rt, vals, ctx, first);
  return scanCore(rt, src, fb, va, ctx);
}
function streamSrc(rt, st, ctx) { return { get: () => getByte(rt, st, ctx), unget: (c) => ungetByte(st, c) }; }
L.scanf = (rt, v, ctx) => scanFrom(rt, streamSrc(rt, rt.stdinS, ctx), v[0], v, ctx, 1);
L.fscanf = (rt, v, ctx) => scanFrom(rt, streamSrc(rt, streamOf(rt, ptr(v[0]), ctx), ctx), v[1], v, ctx, 2);
L.sscanf = (rt, v, ctx) => {
  const s = cstr(rt, v[0], ctx);
  let i = 0;
  const src = { get: () => (i < s.length ? s[i++] : -1), unget: () => { i--; } };
  return scanFrom(rt, src, v[1], v, ctx, 2);
};

/* ---------- fichiers ---------- */
function openStream(rt, ctx, fd, name, kind, plus) {
  // glibc alloue la structure FILE (472 octets) sur le tas
  const fp = rt.malloc(rt.ps === 8 ? 472 : 296, ctx.site, 'fopen', { reachable: true, what: 'FILE de « ' + name + ' »' });
  if (fp.a === 0) { setErrno(rt, ERRNO.ENOMEM); return NULLP; }
  const st = new Stream(rt, { fd, name, rd: kind === 'r' || plus, wr: kind !== 'r' || plus, buf: null, bufSize: 0, obj: fp.o, heap: true });
  rt.streams.set(fp.a, st);
  rt.fill(fp, 0, Math.min(fp.o.size, 16), S(rt, ctx));
  return fp;
}
L.fopen = (rt, v, ctx, s) => {
  const name = str(cstr(rt, v[0], ctx)), mode = str(cstr(rt, v[1], ctx));
  const m = /^([rwa])(b?)(\+?)(b?)$/.exec(mode);
  if (!m) { setErrno(rt, ERRNO.EINVAL); return NULLP; }
  const kind = m[1], plus = !!m[3];
  const fl = (plus ? 2 : kind === 'r' ? 0 : 1) | (kind === 'w' ? 0x240 : kind === 'a' ? 0x440 : 0);
  const fd = rt.k.open(rt, name, fl, 0o666, s);
  if (fd.wait) return rt.k.wait(rt, s, fd.wait);
  if (fd < 0) { setErrno(rt, -fd); return NULLP; }
  return openStream(rt, ctx, fd, name, kind, plus);
};
L.fdopen = (rt, v, ctx) => {
  const fd = i32(v[0]), m = /^([rwa])(b?)(\+?)(b?)$/.exec(str(cstr(rt, v[1], ctx)));
  if (!m) { setErrno(rt, ERRNO.EINVAL); return NULLP; }
  if (!rt.proc.fds.has(fd)) { setErrno(rt, ERRNO.EBADF); return NULLP; }
  return openStream(rt, ctx, fd, 'fd ' + fd, m[1], !!m[3]);
};
L.fileno = (rt, v, ctx) => streamOf(rt, ptr(v[0]), ctx).fd;
L.fclose = (rt, v, ctx) => {
  const p = ptr(v[0]);
  const st = streamOf(rt, p, ctx);
  const r = flushStream(rt, st);
  st.closed = true;
  rt.streams.delete(p.a);
  rt.k.close(rt, st.fd);
  if (st.bufBlock && st.bufBlock.a) rt.free(st.bufBlock, ctx.site, 'fclose');
  if (st.heap) rt.free(p, ctx.site, 'fclose');
  return r;
};
function reseek(rt, st, off, wh) {
  flushStream(rt, st);
  if (wh === 1) off -= st.rbuf.length - st.rpos + st.ungot.length;
  const r = rt.k.seek(rt, st.fd, off, wh);
  if (r < 0) { setErrno(rt, -r); return -1; }
  st.rbuf = []; st.rpos = 0; st.ungot = []; st.eof = false; st.eofSticky = false;
  return r;
}
L.rewind = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[0]), ctx); reseek(rt, st, 0, 0); st.err = false; };
L.fseek = (rt, v, ctx) => (reseek(rt, streamOf(rt, ptr(v[0]), ctx), num(v[1]), i32(v[2])) < 0 ? -1 : 0);
L.ftell = (rt, v, ctx) => {
  const st = streamOf(rt, ptr(v[0]), ctx), r = rt.k.seek(rt, st.fd, 0, 1);
  if (r < 0) { setErrno(rt, -r); return -1; }
  return r + st.wbuf.length - (st.rbuf.length - st.rpos) - st.ungot.length;
};
L.fread = (rt, v, ctx) => {
  const dst = ptr(v[0]), size = u64n(v[1]), n = u64n(v[2]), st = streamOf(rt, ptr(v[3]), ctx);
  if (!size || !n) return 0;
  const out = [];
  const total = size * n;
  while (out.length < total) { const c = getByte(rt, st, ctx); if (c < 0) break; out.push(c); }
  if (out.length) putStr(rt, dst, out, ctx);
  return Math.floor(out.length / size);
};
L.fwrite = (rt, v, ctx) => {
  const src = ptr(v[0]), size = u64n(v[1]), n = u64n(v[2]), st = streamOf(rt, ptr(v[3]), ctx);
  if (!size || !n) return 0;
  const b = rt.readBytes(src, size * n, S(rt, ctx));
  return writeStream(rt, st, b, ctx) < 0 ? 0 : n;
};
L.setvbuf = (rt, v, ctx) => {
  const st = streamOf(rt, ptr(v[0]), ctx), mode = i32(v[2]);
  if (mode < 0 || mode > 2) return -1;
  st.buf = ['full', 'line', 'none'][mode]; if (!st.bufSize) st.bufSize = u64n(v[3]) || 1024;
  return 0;
};
L.setbuf = (rt, v, ctx) => { const st = streamOf(rt, ptr(v[0]), ctx); if (ptr(v[1]).a === 0) st.buf = 'none'; };
L.dprintf = (rt, v, ctx) => { const b = fmtOut(rt, v[1], v, ctx, 2); const r = rt.k.writeAll(rt, i32(v[0]), b); if (r < 0) { setErrno(rt, -r); return -1; } return b.length; };

/* ---------- tas ---------- */
L.malloc = (rt, v, ctx) => { const n = u64n(v[0]); const p = rt.malloc(n, ctx.site, 'malloc'); if (p.a === 0) setErrno(rt, ERRNO.ENOMEM); return p; };
L.calloc = (rt, v, ctx) => {
  const a = u64n(v[0]), b = u64n(v[1]);
  const n = a * b;
  if (n > 0x7fffffffffff || !Number.isSafeInteger(n)) { setErrno(rt, ERRNO.ENOMEM); rt.lastAllocFail = 'huge'; return NULLP; }
  const p = rt.malloc(n, ctx.site, 'calloc');
  if (p.a === 0) { setErrno(rt, ERRNO.ENOMEM); return p; }
  rt.fill(p, 0, n, S(rt, ctx));
  return p;
};
L.realloc = (rt, v, ctx) => { const p = rt.realloc(ptr(v[0]), u64n(v[1]), ctx.site); if (p.a === 0 && u64n(v[1])) setErrno(rt, ERRNO.ENOMEM); return p; };
L.free = (rt, v, ctx) => { rt.free(ptr(v[0]), ctx.site, 'free'); };

/* ---------- fin du programme ---------- */
L.exit = (rt, v, ctx) => { throw new Trap('exit', { code: i32(v[0]) & 255, site: ctx.site }); };
L.abort = (rt, v, ctx) => { throw new Trap('abort', { why: 'abort', site: ctx.site, stack: rt.callStack(ctx.site) }); };
L.atexit = (rt, v) => { rt.atexitFns.push(ptr(v[0])); return 0; };
L.__builtin_assert_fail = (rt, v, ctx) => {
  const e = str(cstr(rt, v[0], ctx)), f = str(cstr(rt, v[1], ctx)), line = i32(v[2]), fn = str(cstr(rt, v[3], ctx));
  const msg = `${rt.progName || './a.out'}: ${f}:${line}: ${fn}: Assertion \`${e}' failed.\n`;
  writeStream(rt, rt.stderrS, bytes(msg), ctx);
  throw new Trap('abort', { why: 'assert', expr: e, line, fn, site: ctx.site, stack: rt.callStack(ctx.site) });
};
L.__builtin_errno = (rt) => rt.errnoP;
L.getenv = (rt, v, ctx) => {
  const name = str(cstr(rt, v[0], ctx));
  const val = (rt.o.env || { HOME: '/home/etudiant', USER: 'etudiant', PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'fr_FR.UTF-8' })[name];
  if (val == null) return NULLP;
  const key = 'env:' + name;
  if (!rt.libStrings.has(key)) { const b = bytes(val).concat([0]); const o = rt.libAlloc(b.length, { name: 'getenv("' + name + '")', kind: 'lib' }); rt.lib.u8.set(b, o.base - rt.lib.base); rt.libStrings.set(key, P(o.base, o)); }
  return rt.libStrings.get(key);
};

/* ---------- conversions ---------- */
function strtoX(rt, v, ctx, mode, baseArg) {
  const p = ptr(v[0]);
  const s = cstr(rt, p, ctx);
  let i = 0;
  while (i < s.length && isSpace(s[i])) i++;
  let neg = false;
  if (s[i] === 43 || s[i] === 45) { neg = s[i] === 45; i++; }
  let base = baseArg;
  if ((base === 0 || base === 16) && s[i] === 48 && (s[i + 1] === 120 || s[i + 1] === 88) && /[0-9a-fA-F]/.test(String.fromCharCode(s[i + 2] || 0))) { i += 2; base = 16; }
  else if (base === 0) base = s[i] === 48 ? 8 : 10;
  if (base < 2 || base > 36) { setErrno(rt, ERRNO.EINVAL); return { val: 0n, end: 0 }; }
  const start = i;
  let val = 0n;
  const B = BigInt(base);
  for (; i < s.length; i++) {
    const ch = s[i];
    const d = ch >= 48 && ch <= 57 ? ch - 48 : ch >= 97 && ch <= 122 ? ch - 87 : ch >= 65 && ch <= 90 ? ch - 55 : 99;
    if (d >= base) break;
    val = val * B + BigInt(d);
  }
  if (i === start) return { val: 0n, end: 0, none: true };
  const LONGBITS = mode === 'll' ? 64 : rt.M.long * 8;
  const max = (1n << BigInt(LONGBITS - 1)) - 1n, umax = (1n << BigInt(LONGBITS)) - 1n;
  if (mode === 'ul') {
    if (val > umax) { setErrno(rt, ERRNO.ERANGE); val = umax; } else if (neg) val = BigInt.asUintN(LONGBITS, -val);
  } else {
    if (neg) { val = -val; if (val < -max - 1n) { setErrno(rt, ERRNO.ERANGE); val = -max - 1n; } } else if (val > max) { setErrno(rt, ERRNO.ERANGE); val = max; }
  }
  return { val, end: i };
}
function setEnd(rt, v, ctx, p, end) {
  const ep = ptr(v[1]);
  if (ep.a !== 0) rt.st(ep, K.ptr, rt.ps, P(p.a + end, p.o), S(rt, ctx));
}
L.strtol = (rt, v, ctx) => { const p = ptr(v[0]); const r = strtoX(rt, v, ctx, 'l', i32(v[2])); setEnd(rt, v, ctx, p, r.end); return CC.canon(r.val); };
L.strtoll = (rt, v, ctx) => { const p = ptr(v[0]); const r = strtoX(rt, v, ctx, 'll', i32(v[2])); setEnd(rt, v, ctx, p, r.end); return CC.canon(r.val); };
L.strtoul = (rt, v, ctx) => { const p = ptr(v[0]); const r = strtoX(rt, v, ctx, 'ul', i32(v[2])); setEnd(rt, v, ctx, p, r.end); return CC.canon(r.val); };
L.atoi = (rt, v, ctx) => Number(BigInt.asIntN(32, strtoX(rt, v, ctx, 'l', 10).val));
L.atol = (rt, v, ctx) => CC.canon(strtoX(rt, v, ctx, 'l', 10).val);
L.atoll = (rt, v, ctx) => CC.canon(strtoX(rt, v, ctx, 'll', 10).val);
function strtodCore(s) {
  let i = 0;
  while (i < s.length && isSpace(s[i])) i++;
  const rest = str(s.slice(i));
  let m = /^[+-]?(inf(inity)?|nan(\([0-9a-z_]*\))?)/i.exec(rest);
  if (m) { const neg = rest[0] === '-'; const t = m[1].toLowerCase(); return { val: t.startsWith('inf') ? (neg ? -Infinity : Infinity) : NaN, end: i + m[0].length }; }
  m = /^[+-]?0[xX]([0-9a-fA-F]+\.?[0-9a-fA-F]*|\.[0-9a-fA-F]+)([pP][+-]?[0-9]+)?/.exec(rest);
  if (m) {
    const neg = rest[0] === '-';
    const [ip, fp = ''] = m[1].split('.');
    let val = parseInt(ip || '0', 16);
    for (let k = 0; k < fp.length; k++) val += parseInt(fp[k], 16) / Math.pow(16, k + 1);
    if (m[2]) val *= Math.pow(2, parseInt(m[2].slice(1), 10));
    return { val: neg ? -val : val, end: i + m[0].length };
  }
  m = /^[+-]?([0-9]+\.?[0-9]*|\.[0-9]+)([eE][+-]?[0-9]+)?/.exec(rest);
  if (!m) return { val: 0, end: 0 };
  return { val: parseFloat(m[0]), end: i + m[0].length };
}
L.strtod = (rt, v, ctx) => { const p = ptr(v[0]); const r = strtodCore(cstr(rt, p, ctx)); setEnd(rt, v, ctx, p, r.end); if (!isFinite(r.val) && r.end && !/inf/i.test(str(cstr(rt, p, ctx)))) setErrno(rt, ERRNO.ERANGE); return r.val; };
L.strtof = (rt, v, ctx) => Math.fround(L.strtod(rt, v, ctx));
L.atof = (rt, v, ctx) => strtodCore(cstr(rt, v[0], ctx)).val;
L.abs = (rt, v) => { const x = i32(v[0]); return x === -2147483648 ? x : Math.abs(x); };
L.labs = L.llabs = (rt, v) => { const x = v[0]; if (typeof x === 'bigint') return CC.canon(BigInt.asIntN(64, x < 0n ? -x : x)); return Math.abs(x); };

/* ---------- rand (générateur TYPE_3 de la glibc : mêmes nombres qu'en vrai) ---------- */
function srandom(rt, seed) {
  const r = new Int32Array(34);
  let w = seed | 0;
  if (w === 0) w = 1;
  r[0] = w;
  for (let i = 1; i < 31; i++) {
    const hi = Math.trunc(w / 127773), lo = w % 127773;
    w = 16807 * lo - 2836 * hi;
    if (w < 0) w += 2147483647;
    r[i] = w;
  }
  const st = { s: Array.from(r.slice(0, 31)), f: 3, r: 0 };
  rt.randState = st;
  for (let i = 0; i < 310; i++) randomR(st);
}
function randomR(st) {
  const s = st.s;
  s[st.f] = (s[st.f] + s[st.r]) | 0;
  const result = (s[st.f] >>> 1) & 0x7fffffff;
  st.f++; st.r++;
  if (st.f >= 31) st.f = 0;
  else if (st.r >= 31) st.r = 0;
  return result;
}
L.srand = (rt, v) => { srandom(rt, Number(BigInt.asUintN(32, BigInt(Math.trunc(num(v[0])) || 0)))); };
L.rand = (rt) => { if (!rt.randState) srandom(rt, 1); return randomR(rt.randState); };

/* ---------- tri et recherche (mêmes appels au comparateur que la glibc : tri fusion stable) ---------- */
function cmpCall(rt, fp, a, b, ctx) {
  const c = rt.callPtr(fp, [a, b], ctx.site, { site: ctx.site, types: [rt.T.voidp, rt.T.voidp], nfixed: 2, variadic: false, name: '(comparateur)', ret: rt.T.int });
  return i32(c);
}
L.qsort = (rt, v, ctx) => {
  const base = ptr(v[0]), n = u64n(v[1]), size = u64n(v[2]), fp = ptr(v[3]);
  if (n <= 1 || size === 0) return;
  const site = S(rt, ctx);
  const at = (i) => P(base.a + i * size, base.o);
  const msort = (lo, cnt) => {
    if (cnt <= 1) return;
    const n1 = cnt >> 1, n2 = cnt - n1;
    msort(lo, n1); msort(lo + n1, n2);
    let i = lo, j = lo + n1;
    const ei = lo + n1, ej = lo + cnt;
    const tmp = [];
    while (i < ei && j < ej) {
      if (cmpCall(rt, fp, at(i), at(j), ctx) <= 0) tmp.push(rt.readSnap(at(i++), size, site));
      else tmp.push(rt.readSnap(at(j++), size, site));
    }
    while (i < ei) tmp.push(rt.readSnap(at(i++), size, site));
    // les éléments restants de la seconde moitié sont déjà en place
    for (let k = 0; k < tmp.length; k++) rt.writeSnap(at(lo + k), tmp[k], site);
  };
  msort(0, n);
};
L.bsearch = (rt, v, ctx) => {
  const key = ptr(v[0]), base = ptr(v[1]), n = u64n(v[2]), size = u64n(v[3]), fp = ptr(v[4]);
  let l = 0, u = n;
  while (l < u) {
    const idx = Math.floor((l + u) / 2);
    const p = P(base.a + idx * size, base.o);
    const c = cmpCall(rt, fp, key, p, ctx);
    if (c < 0) u = idx; else if (c > 0) l = idx + 1; else return p;
  }
  return NULLP;
};

/* ---------- <string.h> ---------- */
L.strlen = (rt, v, ctx) => cstr(rt, v[0], ctx).length;
L.strnlen = (rt, v, ctx) => cstr(rt, v[0], ctx, u64n(v[1])).length;
L.strcpy = (rt, v, ctx) => { const d = ptr(v[0]); const s = cstr(rt, v[1], ctx); s.push(0); putStr(rt, d, s, ctx); return d; };
L.strncpy = (rt, v, ctx) => {
  const d = ptr(v[0]), n = u64n(v[2]);
  const s = cstr(rt, v[1], ctx, n);
  const out = s.slice(0, n);
  while (out.length < n) out.push(0);
  putStr(rt, d, out, ctx);
  return d;
};
L.strcat = (rt, v, ctx) => { const d = ptr(v[0]); const a = cstr(rt, d, ctx); const s = cstr(rt, v[1], ctx); s.push(0); putStr(rt, P(d.a + a.length, d.o), s, ctx); return d; };
L.strncat = (rt, v, ctx) => { const d = ptr(v[0]); const a = cstr(rt, d, ctx); const s = cstr(rt, v[1], ctx, u64n(v[2])); s.push(0); putStr(rt, P(d.a + a.length, d.o), s, ctx); return d; };
function cmpBytes(a, b, n, fold) {
  for (let i = 0; i < n; i++) {
    let x = i < a.length ? a[i] : 0, y = i < b.length ? b[i] : 0;
    if (fold) { if (x >= 65 && x <= 90) x += 32; if (y >= 65 && y <= 90) y += 32; }
    if (x !== y) return x - y;
    if (x === 0) return 0;
  }
  return 0;
}
L.strcmp = (rt, v, ctx) => { const a = cstr(rt, v[0], ctx), b = cstr(rt, v[1], ctx); return cmpBytes(a, b, Math.max(a.length, b.length) + 1, false); };
L.strncmp = (rt, v, ctx) => { const n = u64n(v[2]); const a = cstr(rt, v[0], ctx, n), b = cstr(rt, v[1], ctx, n); return cmpBytes(a, b, Math.min(n, Math.max(a.length, b.length) + 1), false); };
L.strcasecmp = (rt, v, ctx) => { const a = cstr(rt, v[0], ctx), b = cstr(rt, v[1], ctx); return cmpBytes(a, b, Math.max(a.length, b.length) + 1, true); };
L.strncasecmp = (rt, v, ctx) => { const n = u64n(v[2]); const a = cstr(rt, v[0], ctx, n), b = cstr(rt, v[1], ctx, n); return cmpBytes(a, b, Math.min(n, Math.max(a.length, b.length) + 1), true); };
L.strchr = (rt, v, ctx) => {
  const p = ptr(v[0]), c = i32(v[1]) & 255, s = cstr(rt, p, ctx);
  if (c === 0) return P(p.a + s.length, p.o);
  const i = s.indexOf(c);
  return i < 0 ? NULLP : P(p.a + i, p.o);
};
L.strrchr = (rt, v, ctx) => {
  const p = ptr(v[0]), c = i32(v[1]) & 255, s = cstr(rt, p, ctx);
  if (c === 0) return P(p.a + s.length, p.o);
  const i = s.lastIndexOf(c);
  return i < 0 ? NULLP : P(p.a + i, p.o);
};
L.strstr = (rt, v, ctx) => {
  const p = ptr(v[0]), h = cstr(rt, p, ctx), nd = cstr(rt, v[1], ctx);
  if (!nd.length) return p;
  outer: for (let i = 0; i + nd.length <= h.length; i++) { for (let j = 0; j < nd.length; j++) if (h[i + j] !== nd[j]) continue outer; return P(p.a + i, p.o); }
  return NULLP;
};
L.strdup = (rt, v, ctx) => { const s = cstr(rt, v[0], ctx); s.push(0); const p = rt.malloc(s.length, ctx.site, 'strdup'); if (p.a) putStr(rt, p, s, ctx); return p; };
L.strndup = (rt, v, ctx) => { const s = cstr(rt, v[0], ctx, u64n(v[1])); s.push(0); const p = rt.malloc(s.length, ctx.site, 'strndup'); if (p.a) putStr(rt, p, s, ctx); return p; };
L.strspn = (rt, v, ctx) => { const s = cstr(rt, v[0], ctx), a = new Set(cstr(rt, v[1], ctx)); let i = 0; while (i < s.length && a.has(s[i])) i++; return i; };
L.strcspn = (rt, v, ctx) => { const s = cstr(rt, v[0], ctx), a = new Set(cstr(rt, v[1], ctx)); let i = 0; while (i < s.length && !a.has(s[i])) i++; return i; };
L.strpbrk = (rt, v, ctx) => { const p = ptr(v[0]); const s = cstr(rt, p, ctx), a = new Set(cstr(rt, v[1], ctx)); for (let i = 0; i < s.length; i++) if (a.has(s[i])) return P(p.a + i, p.o); return NULLP; };
L.strtok = (rt, v, ctx) => {
  let p = ptr(v[0]);
  const site = S(rt, ctx);
  if (p.a === 0) { p = rt.strtokSave || NULLP; if (p.a === 0) return NULLP; }
  const delim = new Set(cstr(rt, v[1], ctx));
  const s = cstr(rt, p, ctx);
  let i = 0;
  while (i < s.length && delim.has(s[i])) i++;
  if (i >= s.length) { rt.strtokSave = P(p.a + s.length, p.o); return NULLP; }
  let j = i;
  while (j < s.length && !delim.has(s[j])) j++;
  if (j < s.length) { rt.st(P(p.a + j, p.o), K.i8, 1, 0, site); rt.strtokSave = P(p.a + j + 1, p.o); }
  else rt.strtokSave = P(p.a + j, p.o);
  return P(p.a + i, p.o);
};
L.memcpy = L.memmove = (rt, v, ctx) => { const d = ptr(v[0]), s = ptr(v[1]), n = u64n(v[2]); if (n) { nullCheck(rt, d, ctx); nullCheck(rt, s, ctx); rt.copy(d, s, n, S(rt, ctx)); } return d; };
L.memset = (rt, v, ctx) => { const d = ptr(v[0]), n = u64n(v[2]); if (n) { nullCheck(rt, d, ctx); rt.fill(d, i32(v[1]) & 255, n, S(rt, ctx)); } return d; };
L.memcmp = (rt, v, ctx) => {
  const n = u64n(v[2]);
  if (!n) return 0;
  const a = rt.readBytes(ptr(v[0]), n, S(rt, ctx)), b = rt.readBytes(ptr(v[1]), n, S(rt, ctx));
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};
L.memchr = (rt, v, ctx) => {
  const p = ptr(v[0]), c = i32(v[1]) & 255, n = u64n(v[2]);
  const b = rt.readBytes(p, n, S(rt, ctx));
  const i = b.indexOf(c);
  return i < 0 ? NULLP : P(p.a + i, p.o);
};
L.strerror = (rt, v) => {
  const e = i32(v[0]);
  const key = 'err:' + e;
  if (!rt.libStrings.has(key)) {
    const b = bytes(STRERR[e] || ('Unknown error ' + e)).concat([0]);
    const o = rt.libAlloc(b.length, { name: 'strerror(' + e + ')', kind: 'lib' });
    rt.lib.u8.set(b, o.base - rt.lib.base);
    rt.libStrings.set(key, P(o.base, o));
  }
  return rt.libStrings.get(key);
};

/* ---------- <ctype.h> ---------- */
const ctype = (f) => (rt, v) => { const c = i32(v[0]); if (c < -128 || c > 255) return 0; const b = c < 0 ? c & 255 : c; if (c === -1) return 0; return f(b) ? 1 : 0; };
// glibc renvoie des valeurs non nulles particulières (masques) : on renvoie celles d'Ubuntu
const MASK = { isupper: 256, islower: 512, isalpha: 1024, isdigit: 2048, isxdigit: 4096, isspace: 8192, isprint: 16384, isgraph: 32768, iscntrl: 2, ispunct: 4, isalnum: 8, isblank: 1 };
const CT = {
  isalpha: (c) => (c >= 65 && c <= 90) || (c >= 97 && c <= 122),
  isdigit: isDigit,
  isalnum: (c) => isDigit(c) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122),
  isspace: isSpace,
  isupper: (c) => c >= 65 && c <= 90,
  islower: (c) => c >= 97 && c <= 122,
  isxdigit: (c) => isDigit(c) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102),
  isprint: (c) => c >= 32 && c < 127,
  isgraph: (c) => c > 32 && c < 127,
  iscntrl: (c) => c < 32 || c === 127,
  ispunct: (c) => c > 32 && c < 127 && !(isDigit(c) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)),
  isblank: (c) => c === 32 || c === 9
};
for (const [k, f] of Object.entries(CT)) { const t = ctype(f); L[k] = (rt, v) => (t(rt, v) ? MASK[k] : 0); }
L.toupper = (rt, v) => { const c = i32(v[0]); return c >= 97 && c <= 122 ? c - 32 : c; };
L.tolower = (rt, v) => { const c = i32(v[0]); return c >= 65 && c <= 90 ? c + 32 : c; };

/* ---------- <math.h> ---------- */
const roundHalfAway = (x) => { if (!isFinite(x)) return x; const r = Math.trunc(x); return Math.abs(x - r) >= 0.5 ? r + Math.sign(x) : (r || (x < 0 ? -0 : 0)); };
const rintEven = (x) => { if (!isFinite(x)) return x; const f = Math.floor(x), d = x - f; let r = d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); if (r === 0 && x < 0) r = -0; return r; };
const M1 = {
  sqrt: (x) => { if (x < 0) return NaN; return Math.sqrt(x); }, fabs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: roundHalfAway, trunc: Math.trunc,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, exp: Math.exp, exp2: (x) => Math.pow(2, x),
  log: Math.log, log10: Math.log10, log2: Math.log2, cbrt: Math.cbrt, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, rint: rintEven, nearbyint: rintEven
};
for (const [k, f] of Object.entries(M1)) {
  L[k] = (rt, v) => {
    const x = Number(v[0]);
    if ((k === 'sqrt' || k === 'log' || k === 'log10' || k === 'log2' || k === 'asin' || k === 'acos') && (x < 0 || ((k === 'asin' || k === 'acos') && Math.abs(x) > 1))) setErrno(rt, ERRNO.EDOM);
    if ((k === 'log' || k === 'log10' || k === 'log2') && x === 0) setErrno(rt, ERRNO.ERANGE);
    return f(x);
  };
}
for (const k of ['sqrt', 'fabs', 'floor', 'ceil', 'round', 'trunc', 'sin', 'cos', 'exp', 'log']) L[k + 'f'] = (rt, v) => Math.fround(L[k](rt, v));
L.pow = (rt, v) => Math.pow(Number(v[0]), Number(v[1]));
L.powf = (rt, v) => Math.fround(Math.pow(Number(v[0]), Number(v[1])));
L.fmod = (rt, v) => { const x = Number(v[0]), y = Number(v[1]); if (y === 0) { setErrno(rt, ERRNO.EDOM); return NaN; } return x % y; };
L.atan2 = (rt, v) => Math.atan2(Number(v[0]), Number(v[1]));
L.hypot = (rt, v) => Math.hypot(Number(v[0]), Number(v[1]));
L.fmin = (rt, v) => { const a = Number(v[0]), b = Number(v[1]); return isNaN(a) ? b : isNaN(b) ? a : Math.min(a, b); };
L.fmax = (rt, v) => { const a = Number(v[0]), b = Number(v[1]); return isNaN(a) ? b : isNaN(b) ? a : Math.max(a, b); };
L.fdim = (rt, v) => { const a = Number(v[0]), b = Number(v[1]); return a > b ? a - b : 0; };
L.lround = (rt, v) => { const r = roundHalfAway(Number(v[0])); return Number.isSafeInteger(r) ? r : CC.canon(BigInt.asIntN(64, BigInt(isFinite(r) ? r : 0) || -(1n << 63n))); };
L.lrint = (rt, v) => { const r = rintEven(Number(v[0])); return Number.isSafeInteger(r) ? r : CC.canon(-(1n << 63n)); };
L.ldexp = (rt, v) => Number(v[0]) * Math.pow(2, i32(v[1]));
L.frexp = (rt, v, ctx) => {
  let x = Number(v[0]); let e = 0;
  if (x !== 0 && isFinite(x)) { e = Math.floor(Math.log2(Math.abs(x))) + 1; x = x / Math.pow(2, e); if (Math.abs(x) >= 1) { x /= 2; e++; } if (Math.abs(x) < 0.5) { x *= 2; e--; } }
  rt.st(ptr(v[1]), K.i32, 4, e, S(rt, ctx));
  return x;
};
L.modf = (rt, v, ctx) => { const x = Number(v[0]); const ip = Math.trunc(x); rt.st(ptr(v[1]), K.f64, 8, ip, S(rt, ctx)); return isFinite(x) ? x - ip : (isNaN(x) ? x : 0); };
L.isnan = (rt, v) => (Number.isNaN(Number(v[0])) ? 1 : 0);
L.isinf = (rt, v) => { const x = Number(v[0]); return x === Infinity ? 1 : x === -Infinity ? -1 : 0; };
L.isfinite = (rt, v) => (isFinite(Number(v[0])) ? 1 : 0);

/* ---------- <time.h>, <unistd.h> ---------- */
L.time = (rt, v, ctx) => {
  const t = rt.k.time();
  const p = ptr(v[0]);
  if (p.a !== 0) rt.st(p, rt.ps === 8 ? K.i64 : K.i32, rt.ps, t, S(rt, ctx));
  return t;
};
L.clock = (rt) => Math.floor(rt.steps * 0.02);
L.difftime = (rt, v) => Number(v[0]) - Number(v[1]);

CC.LIBC = L;
CC.STRERR = STRERR;

/* fonctions qui passent par le noyau : une opération à part entière (elles peuvent suspendre le processus) */
for (const n of ['printf', 'fprintf', 'puts', 'putchar', 'fputs', 'fputc', 'putc', 'fflush', 'perror', 'fopen', 'fdopen', 'fclose', 'rewind', 'fseek', 'ftell', 'fwrite', 'dprintf', 'exit', 'abort', '__builtin_assert_fail']) L[n].sys = true;
for (const [n, i] of [['getchar', -1], ['scanf', -1], ['getc', 0], ['fgetc', 0], ['fscanf', 0], ['fgets', 2], ['getline', 2], ['fread', 3]]) { L[n] = input(L[n], i); L[n].sys = true; }
CC.libc = { S, ptr, num, i32, u64n, cstr, putStr, setErrno, nullCheck, str, bytes, Stream, streamOf };

/* ---------- mise en place des flux et de errno pour une exécution ---------- */
CC.setupLibc = function (rt, opts) {
  opts = opts || {};
  rt.streams = new Map();
  rt.libStrings = new Map();
  rt.progName = opts.progName || './a.out';
  rt.errno = 0;
  const mk = (fd, name, o) => {
    const fo = rt.libAlloc(rt.ps === 8 ? 216 : 148, { name, kind: 'lib', what: 'FILE' });
    const st = new Stream(rt, Object.assign({ fd, name, obj: fo, buf: null, bufSize: 0 }, o));
    rt.streams.set(fo.base, st);
    return { st, p: P(fo.base, fo) };
  };
  const i = mk(0, 'stdin', { rd: true, isStdin: true });
  const o = mk(1, 'stdout', { wr: true });
  const e = mk(2, 'stderr', { wr: true, buf: 'none' });
  rt.stdinS = i.st; rt.stdoutS = o.st; rt.stderrS = e.st;
  rt.stdP = { stdin: i.p, stdout: o.p, stderr: e.p };
  // errno
  const eo = rt.libAlloc(4, { name: 'errno', kind: 'lib' });
  rt.errnoObj = eo;
  rt.errnoP = P(eo.base, eo);
  rt.lib.init.fill(1, eo.base - rt.lib.base, eo.base + 4 - rt.lib.base);
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
