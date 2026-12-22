/* Révisions Systèmes : taille d'un exécutable (commandes size et ls -l) et fichier .s de gcc -S.
   Modèle relevé sur gcc 13 sous Linux x86-64 : les colonnes data et bss et la place des variables sont exactes ;
   la taille du code machine (dans la colonne text) est calculée instruction par instruction, donc parfois approchée. */
(function (G) {
'use strict';
const CC = G.CC;
const up = CC.alignUp;
const isF = (t) => !!t && /^(float|double)$/.test(t.name || '');
const small = (v) => Number(v) >= -128 && Number(v) <= 127;

/* ---------- instructions jamais atteintes (après une boucle infinie, un return, un exit) : gcc les enlève, même sans optimisation ---------- */
const always = (c) => !c || (c.op === 'num' && Number(c.v) !== 0);
const hasBreak = (s) => !!s && (s.op === 'break' || (!/^(for|while|do|switch)$/.test(s.op) && [s.body, s.then, s.els].concat(s.items || []).some(hasBreak)));
// range ces instructions dans dead ; renvoie vrai si on peut arriver juste après s
const flow = (s, dead) => {
  if (!s) return true;
  switch (s.op) {
    case 'block': { let ok = true; for (const x of s.items) { if (!ok && !/^(case|default|label)$/.test(x.op)) { dead.add(x); continue; } ok = flow(x, dead); } return ok; }
    case 'return': dead.returns = true; return false;
    case 'break': case 'continue': case 'goto': return false;
    case 'expr': return !(s.e && s.e.op === 'call' && s.e.sym && /^(_?exit|_Exit|abort|pthread_exit)$/.test(s.e.sym.name));
    case 'if': { const a = flow(s.then, dead), b = flow(s.els, dead); return a || b; }
    case 'for': case 'while': case 'do': flow(s.body, dead); return !always(s.c) || hasBreak(s.body);
    default: flow(s.body, dead); return true;
  }
};
const deadCode = (f) => { const dead = new Set(); dead.end = flow(f.body, dead); return dead; };

/* ---------- code machine (sans optimisation) ---------- */
function codeSize(f, lay, prog, dead) {
  const chk = lay.canary, ps = 8;
  const isLocal = (s) => s.kind !== 'global' && !s.staticLocal && !s.lib;
  const mem = (e) => (e.op === 'var' ? (isLocal(e.sym) ? 0 : 3) : 0);
  const load = (e) => { const t = e.type || {}; return (isF(t) ? 5 : t.size === 8 ? 4 : t.size < 4 ? 4 : 3) + mem(e); };
  const leaf = (e) => e.op === 'var' || e.op === 'num';
  // place d'une case (adresse dans %rax) : coût du calcul de l'adresse
  const addr = (e) => {
    if (e.op === 'var') return e.type && e.type.k === 'func' ? 7 : isLocal(e.sym) ? 4 : 7;
    if (e.op === 'deref') return val(e.e);
    if (e.op === 'member') return addr(e.e) + 4;
    return e.e ? val(e.e) : 7;
  };
  const val = (e) => {
    if (!e) return 0;
    switch (e.op) {
      case 'num': return isF(e.type) ? 8 : e.type && e.type.size === 8 && Number(e.v) < 0 ? 7 : 5;
      case 'var': return load(e);
      case 'str': return 7;
      case 'decay': return e.e.op === 'str' ? 7 : addr(e.e);
      case 'addr': return addr(e.e);
      case 'padd': return val(e.p) + (e.i.op === 'num' ? 4 : val(e.i) + 11);
      case 'pdiff': return val(e.l) + val(e.r) + 6;
      case 'land': case 'lor': return cond(e.l) + cond(e.r) + 12;
      case 'not': return val(e.e) + 8;
      case 'neg': case 'bnot': return val(e.e) + 2;
      case 'comma': return val(e.l) + val(e.r);
      case 'conv': { const a = e.e.type || {}, b = e.type || {}; return val(e.e) + (isF(a) !== isF(b) ? (isF(b) ? 8 : 4) : isF(a) && a.size !== b.size ? 4 : !isF(a) && b.size > a.size && b.size === 8 ? 2 : 0); }
      case 'bin': {
        const w = e.l.type && e.l.type.size === 8 ? 1 : 0;
        if (/^(<|>|<=|>=|==|!=)$/.test(e.bop)) return cmp(e) + 6;
        if (/^(<<|>>)$/.test(e.bop)) return e.r.op === 'num' ? val(e.l) + 3 + w : val(e.r) + val(e.l) + 4 + w;
        if (/^[/%]$/.test(e.bop)) return val(e.l) + (e.r.op === 'num' ? 20 : val(e.r) + 4 + w);
        if (isF(e.l.type)) return val(e.l) + val(e.r) + 4;
        if (e.r.op === 'num') return val(e.l) + (small(e.r.v) ? 3 : 5) + w;
        return val(e.l) + val(e.r) + (leaf(e.r) ? 0 : 2) + 2 + w;
      }
      case 'incdec': return 4 + mem(e.e) + (leaf(e.e) ? 0 : addr(e.e) + 4) + 3;
      case 'assign': case 'opassign': return store(e);
      case 'call': return call(e);
      case 'cond': return cond(e.c) + val(e.a) + 2 + val(e.b);
      default: { let n = 2; for (const k of ['e', 'l', 'r', 'c', 'a', 'b']) if (e[k] && e[k].op) n += val(e[k]); if (e.type && e.type.size) n += 2; return n; }
    }
  };
  const store = (e) => {
    const { l, r } = e, w = l.type && l.type.size === 8 ? 1 : 0, g = mem(l);
    if (e.op === 'opassign') return (r.op === 'num' ? 4 + g : val(r) + 3 + w + g) + (leaf(l) ? 0 : addr(l) + 4);
    if (r.op === 'num' && !isF(r.type)) return (leaf(l) ? 7 + w + g : addr(l) + 6 + w);
    return val(r) + (isF(l.type) ? 5 : 3 + w) + (leaf(l) ? g : addr(l) + 3);
  };
  const cmp = (e) => { const w = e.l.type && e.l.type.size === 8 ? 1 : 0; return e.r.op === 'num' ? (e.l.op === 'var' ? (small(e.r.v) ? 4 : 7) + w + mem(e.l) : val(e.l) + (small(e.r.v) ? 3 : 5) + w) : val(e.l) + (leaf(e.r) ? 3 + w + mem(e.r) : val(e.r) + 4 + w); };
  const cond = (e) => (e.op === 'num' ? 0 : e.op === 'pcmp' || (e.op === 'bin' && /^(<|>|<=|>=|==|!=)$/.test(e.bop)) ? cmp(e) + 2 : e.op === 'land' || e.op === 'lor' ? cond(e.l) + cond(e.r) : e.op === 'not' ? cond(e.e) : val(e) + 4);
  const call = (e) => {
    const name = CC.elfCall(e);
    if (!name) return 5;
    const lib = e.sym && prog.usedLib.has(e.sym.name) && !(e.sym.defined && !e.sym.lib);
    if (lib && name === 'memcpy') return (e.args || []).slice(0, 2).reduce((n, a) => n + (a.op === 'conv' && a.e.op === 'addr' ? load(a.e.e) : val(a)), 0);
    const args = name === 'puts' || name === 'putchar' ? [e.args[0]] : e.args || [];
    let n = 5;
    for (const a of args) n += name === 'putchar' ? 5 : a.op === 'num' && !isF(a.type) ? 5 : val(a) + (isF(a.type) ? 0 : a.type && a.type.size === 8 ? 3 : 2);
    return n + (e.ft && e.ft.variadic && name !== 'puts' && name !== 'putchar' ? 5 : 0);
  };
  let calls = false;
  const stmt = (s) => {
    if (!s || dead.has(s)) return 0;
    switch (s.op) {
      case 'block': return s.items.reduce((n, x) => n + stmt(x), 0);
      case 'decl': return (s.init || []).reduce((n, it) => n + (it.bytes ? up(it.bytes.length, 4) * 2 : it.expr ? store({ l: { op: 'var', sym: s.sym, type: it.type }, r: it.expr }) : 0), 0);
      case 'expr': return s.e.op === 'incdec' && leaf(s.e.e) ? 4 + mem(s.e.e) + (s.e.type && s.e.type.size === 8 ? 1 : 0) : val(s.e);
      case 'return': return s.e ? val(s.e) : 0;
      case 'if': return cond(s.c) + stmt(s.then) + (s.els ? 2 + stmt(s.els) : 0);
      case 'for': return stmt(s.init) + 2 + stmt(s.body) + (s.step ? stmt({ op: 'expr', e: s.step }) : 0) + (s.c ? cond(s.c) : 0);
      case 'while': return 2 + stmt(s.body) + cond(s.c);
      case 'do': return stmt(s.body) + cond(s.c);
      case 'empty': return 0;
      default: return 2 + (s.e ? val(s.e) + 5 : 0) + (s.body ? stmt(s.body) : 0);
    }
  };
  CC.walkCalls(f, () => { calls = true; }, dead);
  let n = 10 + stmt(f.body);
  for (const s of lay.slots) if (s.param) n += s.size === 8 && !isF(s.type) ? 4 : isF(s.type) ? 5 : 3;
  if (f.name === 'main' && dead.end) n += 5;
  if (chk) n += 35;
  if (!dead.end && !dead.returns) n -= chk ? 22 : 2; // on ne sort jamais de la fonction : pas de ret
  if ((calls || chk) && lay.frameSize) n += lay.frameSize < 128 ? 4 : 7;
  return Math.max(n, 11);
}

/* ---------- appels de la bibliothèque : gcc remplace printf("…\n") par puts et printf("\n") par putchar ---------- */
CC.elfCall = (e) => {
  const name = e.name || (e.sym && e.sym.name), a = e.args || [];
  const str = (x) => { while (x && (x.op === 'decay' || x.op === 'conv')) x = x.e; return x && x.op === 'str' ? x.bytes : null; };
  if (name === 'printf') {
    const s = str(a[0]);
    if (s && a.length === 1 && !s.includes(37)) { if (s.length === 2) return 'putchar'; if (s[s.length - 2] === 10) return 'puts'; }
    if (s && a.length === 2) { const t = CC.bytesStr ? CC.bytesStr(Array.from(s).slice(0, -1)) : ''; if (t === '%s\n') return 'puts'; if (t === '%c') return 'putchar'; }
  }
  if (name === 'strlen' && str(a[0])) return null; // longueur d'un texte connu : gcc met directement le nombre
  return name;
};
// appels de fonctions dans le corps de f. Chaque nœud n'est vu qu'une fois : certains renvoient vers l'expression ou la boucle qui les contient
CC.walkCalls = (f, fn, dead) => {
  const seen = new Set();
  const go = (x) => {
    if (!x || typeof x !== 'object' || seen.has(x) || dead.has(x)) return;
    seen.add(x);
    if (Array.isArray(x)) { for (const y of x) go(y); return; }
    if (!x.op) { if (x.expr) go(x.expr); return; }
    if (x.op === 'call') fn(x);
    for (const k in x) if (!/^(type|sym|rawArgs|loc|tok|fullLoc|folded|fromConv|scope)$/.test(k)) go(x[k]);
  };
  go(f.body);
};

/* ---------- tailles ---------- */
const layoutOf = (prog) => { const g = Object.create(CC.Gen.prototype); g.ps = prog.M.ptr; g.T = prog.T; g.prog = prog; return (r) => g.layout(r.f); };
CC.elfSizes = function (prog, o) {
  const libs = new Set(), strs = [];
  let code = 0, nf = 0;
  const cg = layoutOf(prog);
  for (const r of prog.funcs) {
    nf++;
    const lay = cg(r), dead = deadCode(r.f);
    code += codeSize(r.f, lay, prog, dead);
    if (lay.canary && (dead.end || dead.returns)) libs.add('__stack_chk_fail');
    CC.walkCalls(r.f, (e) => {
      const s = e.sym; if (!s || !(prog.usedLib.has(s.name) && !(s.defined && !s.lib))) return;
      const n = CC.elfCall(e), c = e.args && e.args[2];
      if (!n || (n === 'memcpy' && c && c.op === 'num' && Number(c.v) <= 32)) return; // calculé ou copié sur place
      libs.add(n === 'scanf' ? '__isoc99_scanf' : n);
    }, dead);
  }
  // chaînes et constantes
  let ro = 4;
  for (const tu of prog.tus) for (const b of tu.strings || []) { const t = Array.from(b); if (t.length === 2 && t[0] === 10) continue; const puts = t[t.length - 2] === 10 && !t.includes(37); if (t.length >= 32) ro = up(ro, 8); ro += t.length - (puts ? 1 : 0); }
  const seg = (x) => prog.placed.filter((v) => v.seg === x), align = (x) => Math.max(1, ...seg(x).map((v) => v.al));
  const put = (x, off) => { for (const v of seg(x)) off = up(off, v.al) + v.size; return off; };
  ro = put('rodata', ro);
  const data = put('data', up(16, align('data')));
  const n = libs.size, chk = libs.has('__stack_chk_fail');
  const text = 1173 + code + 40 * nf + (ro - 4) + (n ? 32 : 0) + [...libs].reduce((s, x) => s + 83 + x.length, 0) + (chk ? 26 : 0);
  const relro = 528 + (n ? 48 + 8 * n : 0);
  const A = align('bss'), bss0 = up(data, A), end = up(put('bss', up(bss0 + 1, A)), 8);
  const bss = end - bss0;
  // fichier : sections alignées par pages de 4096 octets, puis table des symboles
  const names = (l) => l.reduce((s, x) => s + x.length + 1, 0);
  const vars = prog.vars.map((v) => v.name + (v.staticLocal ? '.0' : ''));
  const ver = (x) => x + (x === '__stack_chk_fail' ? '@GLIBC_2.4' : x === '__isoc99_scanf' ? '@GLIBC_2.7' : '@GLIBC_2.2.5');
  const sym = 24 * (34 + nf + n + vars.length + (prog.tus.length - 1));
  const str = 443 + names(prog.funcs.map((r) => r.name)) + names(prog.tus.map((t) => t.file.replace(/^.*\//, ''))) + names(vars) + names([...libs].map(ver));
  const roStart = 4096 * (1 + Math.ceil((up(248 + code + 16 * (n * 2), 4) + 29) / 4096)), roEnd = roStart + ro + 44 + 8 * nf + 148 + 32 * nf + (n ? 32 : 0);
  const at = Math.ceil((roEnd + relro) / 4096) * 4096;
  let file = up(up(at + data + 45, 8) + sym + str + (n ? 282 : 268), 8) + 64 * (n ? 31 : 29);
  if (o && o.debug) file += 1200 + 8 * Math.round(code / 8) + 160 * nf + 60 * vars.length;
  return { text, data: relro + data, bss, dec: text + relro + data + bss, file, code, libs: [...libs] };
};

/* ---------- gcc -S ----------
   Pour les deux programmes du TD : le vrai fichier produit par gcc 13 (sans option, puis avec -O2).
   Pour un autre programme : les vraies directives de données ; le corps des fonctions n'est pas traduit, et le fichier le dit. */
const TAIL = `	.ident	"GCC: (Ubuntu 13.3.0-6ubuntu2~24.04.2) 13.3.0"
	.section	.note.GNU-stack,"",@progbits
	.section	.note.gnu.property,"a"
	.align 8
	.long	1f - 0f
	.long	4f - 1f
	.long	5
0:
	.string	"GNU"
1:
	.align 8
	.long	0xc0000002
	.long	3f - 2f
2:
	.long	0x3
3:
	.align 8
4:
`;
const REAL = [
  { src: 'int w;const int x=1;int main(){static int y=4;static int z=1;int a=10;int b=a+7;return 0;}',
    O0: `	.text
	.globl	w
	.bss
	.align 4
	.type	w, @object
	.size	w, 4
w:
	.zero	4
	.globl	x
	.section	.rodata
	.align 4
	.type	x, @object
	.size	x, 4
x:
	.long	1
	.text
	.globl	main
	.type	main, @function
main:
.LFB0:
	.cfi_startproc
	endbr64
	pushq	%rbp
	.cfi_def_cfa_offset 16
	.cfi_offset 6, -16
	movq	%rsp, %rbp
	.cfi_def_cfa_register 6
	movl	$10, -8(%rbp)
	movl	-8(%rbp), %eax
	addl	$7, %eax
	movl	%eax, -4(%rbp)
	movl	$0, %eax
	popq	%rbp
	.cfi_def_cfa 7, 8
	ret
	.cfi_endproc
.LFE0:
	.size	main, .-main
	.data
	.align 4
	.type	z.1, @object
	.size	z.1, 4
z.1:
	.long	1
	.align 4
	.type	y.0, @object
	.size	y.0, 4
y.0:
	.long	4
`,
    O2: `	.text
	.section	.text.startup,"ax",@progbits
	.p2align 4
	.globl	main
	.type	main, @function
main:
.LFB0:
	.cfi_startproc
	endbr64
	xorl	%eax, %eax
	ret
	.cfi_endproc
.LFE0:
	.size	main, .-main
	.globl	x
	.section	.rodata
	.align 4
	.type	x, @object
	.size	x, 4
x:
	.long	1
	.globl	w
	.bss
	.align 4
	.type	w, @object
	.size	w, 4
w:
	.zero	4
` },
  { src: 'int add(){int a=0;for(int i=0;i<100;i++){a+=i;}return a;}int main(){int a=add();return 0;}',
    O0: `	.text
	.globl	add
	.type	add, @function
add:
.LFB0:
	.cfi_startproc
	endbr64
	pushq	%rbp
	.cfi_def_cfa_offset 16
	.cfi_offset 6, -16
	movq	%rsp, %rbp
	.cfi_def_cfa_register 6
	movl	$0, -8(%rbp)
	movl	$0, -4(%rbp)
	jmp	.L2
.L3:
	movl	-4(%rbp), %eax
	addl	%eax, -8(%rbp)
	addl	$1, -4(%rbp)
.L2:
	cmpl	$99, -4(%rbp)
	jle	.L3
	movl	-8(%rbp), %eax
	popq	%rbp
	.cfi_def_cfa 7, 8
	ret
	.cfi_endproc
.LFE0:
	.size	add, .-add
	.globl	main
	.type	main, @function
main:
.LFB1:
	.cfi_startproc
	endbr64
	pushq	%rbp
	.cfi_def_cfa_offset 16
	.cfi_offset 6, -16
	movq	%rsp, %rbp
	.cfi_def_cfa_register 6
	subq	$16, %rsp
	movl	$0, %eax
	call	add
	movl	%eax, -4(%rbp)
	movl	$0, %eax
	leave
	.cfi_def_cfa 7, 8
	ret
	.cfi_endproc
.LFE1:
	.size	main, .-main
`,
    O2: `	.text
	.p2align 4
	.globl	add
	.type	add, @function
add:
.LFB0:
	.cfi_startproc
	endbr64
	movl	$4950, %eax
	ret
	.cfi_endproc
.LFE0:
	.size	add, .-add
	.section	.text.startup,"ax",@progbits
	.p2align 4
	.globl	main
	.type	main, @function
main:
.LFB1:
	.cfi_startproc
	endbr64
	xorl	%eax, %eax
	ret
	.cfi_endproc
.LFE1:
	.size	main, .-main
` }
];
const squeeze = (src) => src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, ' ').replace(/\s+/g, ' ').replace(/ ?([^\w ]) ?/g, '$1').trim();
CC.asmFile = function (src, file, prog, O2) {
  const head = `\t.file\t"${file}"\n`, known = REAL.find((r) => r.src === squeeze(src));
  if (known) return head + (O2 ? known.O2 : known.O0) + TAIL;
  const out = []; let cur = '';
  const sec = (x) => { if (x === cur) return; cur = x; out.push(x === 'rodata' ? '\t.section\t.rodata' : '\t.' + x); };
  const cell = (it) => {
    if (it.bytes) { const b = Array.from(it.bytes); while (b.length > 1 && !b[b.length - 1] && !b[b.length - 2]) b.pop(); return `\t.string\t${JSON.stringify(CC.decodeUtf8 ? CC.decodeUtf8(b.slice(0, -1)) : '')}`; }
    const n = it.type.size, c = it.cval; if (c.k === 'addr') return '\t.quad\t' + (c.target.kind === 'str' ? '.LC' + (c.target.sid || 0) : c.target.sym ? c.target.sym.name : '0');
    if (c.k === 'flt') { const d = new DataView(new ArrayBuffer(8)); if (n === 4) { d.setFloat32(0, c.v, true); return '\t.long\t' + d.getInt32(0, true); } d.setFloat64(0, c.v, true); return `\t.long\t${d.getInt32(0, true)}\n\t.long\t${d.getInt32(4, true)}`; }
    return `\t.${{ 1: 'byte', 2: 'value', 4: 'long', 8: 'quad' }[n] || 'long'}\t${c.v}`;
  };
  let k = prog.placed.filter((v) => v.staticLocal).length;
  const put = (v) => {
    const name = v.staticLocal ? `${v.name}.${--k}` : v.name, stat = v.staticLocal || v.sym.static;
    if (!stat) out.push('\t.globl\t' + name);
    if (v.seg === 'bss' && stat) { out.push(`\t.local\t${name}`, `\t.comm\t${name},${v.size},${v.al}`); return; }
    sec(v.seg);
    if (v.al > 1) out.push('\t.align ' + v.al);
    out.push(`\t.type\t${name}, @object`, `\t.size\t${name}, ${v.size}`, name + ':');
    if (v.seg === 'bss') { out.push('\t.zero\t' + v.size); return; }
    let at = 0;
    for (const it of v.init.slice().sort((x, y) => x.off - y.off)) { if (it.off > at) out.push('\t.zero\t' + (it.off - at)); out.push(cell(it)); at = it.off + (it.bytes ? Math.max(1, it.bytes.length) : it.type.size); }
    if (at < v.size) out.push('\t.zero\t' + (v.size - at));
  };
  sec('text');
  for (const v of prog.placed) if (!v.staticLocal) put(v);
  for (const r of prog.funcs) {
    sec('text');
    if (!r.static) out.push('\t.globl\t' + r.name);
    out.push(`\t.type\t${r.name}, @function`, r.name + ':', '\tendbr64', '\tpushq\t%rbp', '\tmovq\t%rsp, %rbp', `\t# ... les instructions de ${r.name} : ce terminal simulé ne les traduit pas (vrai gcc, ou godbolt.org) ...`, '\tpopq\t%rbp', '\tret', `\t.size\t${r.name}, .-${r.name}`);
  }
  for (const v of prog.placed) if (v.staticLocal) put(v);
  return head + out.join('\n') + '\n' + TAIL;
};

/* ---------- la commande size ---------- */
CC.CMDS.size = function* (a) {
  const o = a.opts(''), files = o._, rows = [];
  if (yield* a.bad(o)) return 1;
  let code = 0;
  for (const f of files.length ? files : ['a.out']) {
    const l = a.k.vfs.look(a.p.cwd, f), n = l.node;
    if (l.err || !n) { yield* a.err(`size: '${f}': No such file\n`); code = 1; continue; }
    if (!n.exe || !n.exe.prog) { yield* a.err(`size: ${f}: file format not recognized\n`); code = 1; continue; }
    const z = CC.elfSizes(n.exe.prog), p = (x) => String(x).padStart(7);
    rows.push(`${p(z.text)}\t${p(z.data)}\t${p(z.bss)}\t${p(z.dec)}\t${p(z.dec.toString(16))}\t${f}\n`);
  }
  if (rows.length) yield* a.out('   text\t   data\t    bss\t    dec\t    hex\tfilename\n' + rows.join(''));
  return code;
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
