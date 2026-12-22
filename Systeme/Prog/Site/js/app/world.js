/* Révisions Prog Système : la machine simulée derrière les terminaux.
   Un « monde » = un noyau (processus, fichiers, tubes) partagé par un ou plusieurs terminaux, qui avance en temps réel. */
(function (G) {
'use strict';
const UI = G.UI, CC = G.CC;
const TP = CC.HOME + '/tp';

const exeSize = (x) => { try { return CC.elfSizes(x.prog, { debug: x.debug }).file; } catch (e) { console.error(e); return 16000; } };
/* dossier de travail vu comme un dictionnaire nom → {text} | {exe, prog} | {obj, unit} */
class Dir {
  constructor(k, path) { this.k = k; this.path = path; }
  p(n) { return CC.normPath(this.path, n); }
  view(n) {
    if (!n || n.type !== 'file') return null;
    if (n.obj) return { obj: true, unit: n.unit, model: n.model };
    if (n.exe) return { exe: true, prog: n.exe.prog };
    if (n.txt === undefined || n.txtOf !== n.data || n.txtN !== n.data.length) { n.txt = CC.decodeUtf8(n.data || []); n.txtOf = n.data; n.txtN = n.data.length; }
    return { text: n.txt };
  }
  get(name) { return this.view(this.k.vfs.get(this.p(name))) || undefined; }
  has(name) { return !!this.k.vfs.get(this.p(name)); }
  set(name, x) { return this.put(name, x); }
  put(name, x) {
    const v = this.k.vfs, path = this.p(name), old = v.get(path);
    if (x.exe) v.put(path, { exe: { prog: x.prog }, mode: 0o755, size: exeSize(x) });
    else if (x.obj) v.put(path, { obj: true, unit: x.unit, model: x.model, data: '\u007fELF' });
    else if (old && old.type === 'file' && !old.exe && !old.obj) { old.data = CC.strBytes(x.text); old.mtime = this.k.time(); } else v.put(path, { data: x.text });
  }
  delete(name) { return this.k.vfs.nodes.delete(this.p(name)); }
  keys() { return this.k.vfs.list(this.path)[Symbol.iterator](); }
  *[Symbol.iterator]() { for (const n of this.k.vfs.list(this.path)) { const x = this.get(n); if (x) yield [n, x]; } }
}
UI.Dir = Dir;

/* gcc : options, compilation, édition de liens */
function gcc(W, fs, args) {
  const io = { out: '', err: '' };
  const err = (t) => { io.err += t + '\n'; };
  const ret = (code) => Object.assign(io, { code });
  const opts = { Wall: false, Wextra: false, lm: false, model: 'LP64', defines: [] };
  let out = null, mode = 'link', O2 = false;
  const inputs = [], libs = [];
  // l'éditeur de liens lit la ligne dans l'ordre : -lm ne sert qu'aux fichiers placés AVANT lui
  const lmPos = [], inPos = new Map();
  const lmFor = (f) => lmPos.some((k) => k > inPos.get(f));
  const fatal = (msg) => { err(msg); return ret(1); };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '-o') { out = args[++i]; if (!out) return fatal('gcc: error: missing filename after ‘-o’'); }
    else if (/^-o./.test(a)) out = a.slice(2);
    else if (a === '-c') { if (mode !== 'E') mode = 'c'; }
    else if (a === '-E') mode = 'E';
    else if (a === '-S') { if (mode !== 'E') mode = 'S'; }
    else if (a === '-D') { const d = args[++i]; if (!d) return fatal('gcc: error: macro name missing after ‘-D’\ngcc: fatal error: no input files\ncompilation terminated.'); opts.defines.push(d); }
    else if (/^-D./.test(a)) opts.defines.push(a.slice(2));
    else if (a === '-I' || a === '-L') i++;
    else if (/^-[IL]./.test(a)) { /* dossiers d'en-têtes / de bibliothèques : tout est dans le dossier courant ici */ }
    else if (a === '-l') { libs.push(args[++i] || ''); if (args[i] === 'm') lmPos.push(i); }
    else if (/^-l./.test(a)) { libs.push(a.slice(2)); if (a === '-lm') lmPos.push(i); }
    else if (a === '-Wall') opts.Wall = true;
    else if (a === '-Wextra') { opts.Wextra = true; }
    else if (a === '-Werror') opts.Werror = true;
    else if (a === '-Wvla') opts.Wvla = true;
    else if (a === '-m32') opts.model = 'ILP32';
    else if (/^-O([123s]?|fast)$/.test(a)) O2 = true;
    else if (/^-(std=|g$|g\d$|O\d?$|pedantic|W|fPIC$|v$|pthread$)/.test(a)) { /* accepté, sans effet ici */ }
    else if (a.startsWith('-')) return fatal(`gcc: error: unrecognized command-line option ‘${a}’`);
    else { inputs.push(a); inPos.set(a, i); }
  }
  opts.lm = libs.includes('m');
  if (!inputs.length) return fatal('gcc: fatal error: no input files\ncompilation terminated.');
  // fichiers .h du dossier (pour #include "monfichier.h"), tels qu'ils sont maintenant
  const headers = {};
  for (const [n, x] of fs) if (/\.h$/.test(n) && !x.exe && !x.obj) headers[n] = x.text;
  const hdrFiles = () => Object.entries(headers).map(([name, src]) => ({ name, src }));
  const srcOf = (f) => {
    const x = fs.get(f);
    if (!x) { err(`cc1: fatal error: ${f}: No such file or directory\ncompilation terminated.`); return null; }
    if (x.exe || x.obj) { err(`gcc: error: ${f}: le fichier n'est pas un fichier source C (binaire)`); return null; }
    return x.text;
  };
  if (mode === 'E') {
    // préprocesseur seul : le résultat s'affiche (ou va dans le fichier -o)
    let st = 0;
    const all = [];
    for (const f of inputs.filter((x) => !/\.o$/.test(x))) {
      const src = srcOf(f);
      if (src == null) return ret(1);
      const r = CC.preprocess([{ name: f, src }].concat(hdrFiles().filter((h) => h.name !== f)), f, opts);
      if (!r.ok) { err(r.text); st = 1; break; }
      all.push(...r.lines);
      W.emit({ type: 'gcc', ok: true, mode: 'E', build: { ok: true, diags: r.diags }, args, out, text: r.text });
    }
    if (st) { W.emit({ type: 'gcc', ok: false, mode: 'E', build: { ok: false, diags: [] }, args, out }); return ret(st); }
    if (out) { fs.put(out, { text: all.map((x) => x.s).join('\n') + '\n' }); return ret(0); }
    io.out += all.map((x) => x.s).join('\n') + '\n';
    return ret(0);
  }
  if (mode === 'c' || mode === 'S') {
    // compilation seule : un .o (ou, avec -S, un fichier .s en assembleur) par fichier .c, sans édition de liens
    const cs = inputs.filter((f) => /\.c$/.test(f));
    if (out && inputs.length > 1) return fatal('gcc: fatal error: cannot specify ‘-o’ with ‘-c’, ‘-S’ or ‘-E’ with multiple files\ncompilation terminated.');
    for (const f of inputs) if (/\.o$/.test(f)) { err(`gcc: warning: ${f}: linker input file unused because linking not done`); }
    let st = 0;
    for (const f of cs) {
      const src = srcOf(f);
      if (src == null) { st = 1; continue; }
      let r;
      try { r = CC.compileOnly([{ name: f, src }].concat(hdrFiles().filter((h) => h.name !== f)), f, opts); } catch (e) {
        err('Le simulateur n\'a pas réussi à compiler ce programme (' + (e.message || e) + '). Ce n\'est pas ta faute : signale-le si possible.');
        console.error(e);
        return ret(1);
      }
      if (r.text) err(r.text);
      const o = out || f.replace(/^.*\//, '').replace(/\.c$/, mode === 'S' ? '.s' : '.o');
      W.emit({ type: 'gcc', ok: r.ok, mode, build: r, args, out: o, file: f });
      if (!r.ok) { st = 1; continue; }
      if (mode === 'S') { fs.put(o, { text: CC.asmFile(src, f, CC.build([{ name: f, src }].concat(hdrFiles().filter((h) => h.name !== f)), Object.assign({}, opts, { noLink: true })).prog, O2) }); continue; }
      // le .o garde une copie du code tel qu'il était au moment de la compilation
      fs.put(o, { obj: true, unit: { name: f, src, headers: Object.assign({}, headers) }, model: opts.model });
    }
    return ret(st);
  }
  // compilation + édition de liens
  const units = [];
  for (const f of inputs) {
    if (/\.h$/.test(f)) { if (!fs.has(f)) return fatal(`gcc: error: ${f}: No such file or directory`); continue; }
    if (/\.o$/.test(f)) {
      const x = fs.get(f);
      if (!x || !x.obj) {
        const lines = x ? `/usr/bin/ld: ${f}: file not recognized: file format not recognized` : `/usr/bin/ld: cannot find ${f}: No such file or directory`;
        err(lines + '\ncollect2: error: ld returned 1 exit status');
        W.emit({ type: 'gcc', ok: false, mode: 'link', build: { ok: false, diags: [] }, args, out: out || 'a.out' });
        return ret(1);
      }
      units.push({ name: x.unit.name, src: x.unit.src, headers: x.unit.headers, quiet: true, objName: f, lm: lmFor(f) });
      continue;
    }
    const x = fs.get(f);
    if (x && x.exe) return fatal(`/usr/bin/ld: ${f}: file format not recognized\ncollect2: error: ld returned 1 exit status`);
    if (x && !/\.c$/.test(f)) return fatal(`/usr/bin/ld:${f}: file format not recognized; treating as linker script\n/usr/bin/ld:${f}:1: syntax error\ncollect2: error: ld returned 1 exit status`);
    const src = srcOf(f);
    if (src == null) return ret(1);
    units.push({ name: f, src, lm: lmFor(f) });
  }
  if (!units.length) return fatal('gcc: fatal error: no input files\ncompilation terminated.');
  const files = units.concat(hdrFiles().filter((h) => !units.some((u) => u.name === h.name)));
  let b;
  try { b = CC.build(files, opts); } catch (e) {
    err('Le simulateur n\'a pas réussi à compiler ce programme (' + (e.message || e) + '). Ce n\'est pas ta faute : signale-le si possible.');
    console.error(e);
    return ret(1);
  }
  const badLib = libs.filter((l) => !['m', 'c', 'pthread', 'rt'].includes(l));
  if (b.ok && badLib.length) {
    if (b.text) err(b.text);
    err(badLib.map((l) => `/usr/bin/ld: cannot find -l${l}: No such file or directory`).join('\n') + '\ncollect2: error: ld returned 1 exit status');
    W.emit({ type: 'gcc', ok: false, mode: 'link', build: Object.assign({}, b, { ok: false }), args, out: out || 'a.out' });
    return ret(1);
  }
  if (b.text) err(b.text);
  out = out || 'a.out';
  W.emit({ type: 'gcc', ok: b.ok, mode: 'link', build: b, args, out });
  if (!b.ok) return ret(1);
  fs.put(out, { exe: true, prog: b.prog, built: Date.now(), src: inputs.join(' '), debug: args.some((a) => /^-g/.test(a)) });
  return ret(0);
}

/* petites pages de manuel : prototype exact + une phrase en français */
const DOC = {
  fork: 'crée un fils, copie du processus appelant. Renvoie 0 dans le fils, le PID du fils dans le père, -1 en cas d\'échec.',
  wait: 'attend la fin d\'un fils (n\'importe lequel) et le fait disparaître de la table des processus. Renvoie son PID, ou -1 (ECHILD) s\'il n\'y a pas de fils.',
  waitpid: 'attend le fils indiqué (-1 : n\'importe lequel). Options : WNOHANG (ne pas bloquer), WUNTRACED (fils arrêté), WCONTINUED (fils relancé).',
  getpid: 'renvoie le PID du processus.', getppid: 'renvoie le PID du père.',
  execlp: 'remplace le programme du processus par un autre, cherché dans le PATH. Arguments un par un, terminés par NULL. Ne revient qu\'en cas d\'échec (-1).',
  execvp: 'remplace le programme du processus par un autre, cherché dans le PATH. Arguments dans un tableau terminé par NULL. Ne revient qu\'en cas d\'échec (-1).',
  execl: 'comme execlp, mais il faut donner le chemin du programme.', execv: 'comme execvp, mais il faut donner le chemin du programme.',
  _exit: 'termine le processus tout de suite, sans vider les tampons de printf.', sleep: 'endort le processus. Renvoie le nombre de secondes restantes si un signal l\'a réveillé.',
  kill: 'envoie un signal à un processus (ou à un groupe si le PID est négatif). Renvoie 0, ou -1 en cas d\'erreur.', raise: 'envoie un signal à soi-même.',
  signal: 'installe une routine pour un signal (ancienne interface ; préférer sigaction).', sigaction: 'installe la routine à exécuter à la réception d\'un signal, avec un masque et des options (SA_RESTART…).',
  sigprocmask: 'bloque ou débloque des signaux (SIG_BLOCK, SIG_UNBLOCK, SIG_SETMASK).', sigpending: 'donne les signaux bloqués en attente.', sigsuspend: 'remplace le masque et attend un signal, de façon atomique.',
  sigemptyset: 'vide un ensemble de signaux.', sigfillset: 'met tous les signaux dans l\'ensemble.', sigaddset: 'ajoute un signal à l\'ensemble.', sigdelset: 'retire un signal de l\'ensemble.', sigismember: 'teste si un signal est dans l\'ensemble.', sigwait: 'attend un des signaux (bloqués) de l\'ensemble.',
  alarm: 'demande un SIGALRM dans n secondes (0 : annule).', pause: 'attend un signal.',
  pipe: 'crée un tube : fd[0] pour lire, fd[1] pour écrire. Renvoie 0, ou -1 en cas d\'erreur.', read: 'lit au plus count octets. Renvoie le nombre d\'octets lus, 0 à la fin (plus d\'écrivain), -1 en cas d\'erreur.',
  write: 'écrit count octets. Renvoie le nombre d\'octets écrits, ou -1.', close: 'ferme un descripteur.', open: 'ouvre un fichier (O_RDONLY, O_WRONLY, O_RDWR, O_CREAT, O_NONBLOCK…). Renvoie un descripteur, ou -1.',
  dup2: 'fait de newfd une copie de oldfd (redirection).', dup: 'duplique un descripteur.', fcntl: 'lit ou change les options d\'un descripteur (F_GETFL, F_SETFL avec O_NONBLOCK).', mkfifo: 'crée un tube nommé (fichier spécial).', unlink: 'supprime un nom de fichier.',
  mmap: 'projette de la mémoire (ou un fichier). MAP_SHARED | MAP_ANONYMOUS : zone partagée avec les fils. Renvoie MAP_FAILED en cas d\'échec.', munmap: 'supprime une projection.', shm_open: 'ouvre (ou crée) une zone de mémoire partagée nommée.', shm_unlink: 'supprime une zone nommée.', ftruncate: 'fixe la taille d\'un fichier ou d\'une zone partagée.', fstat: 'donne les informations d\'un fichier ouvert (st_size…).', stat: 'donne les informations d\'un fichier.',
  sem_init: 'initialise un sémaphore. pshared : 0 entre threads, 1 entre processus (en mémoire partagée).', sem_open: 'ouvre (ou crée) un sémaphore nommé.', sem_wait: 'P : décrémente le sémaphore, bloque s\'il vaut 0.', sem_post: 'V : incrémente le sémaphore, réveille un processus en attente.', sem_trywait: 'comme sem_wait, mais renvoie -1 (EAGAIN) au lieu de bloquer.', sem_timedwait: 'comme sem_wait, avec une date limite.', sem_getvalue: 'lit la valeur du sémaphore.', sem_close: 'ferme un sémaphore nommé.', sem_unlink: 'supprime un sémaphore nommé.', sem_destroy: 'détruit un sémaphore non nommé.',
  mq_open: 'ouvre (ou crée) une file de messages ; le nom commence par /.', mq_send: 'envoie un message avec une priorité. Bloque si la file est pleine.', mq_receive: 'reçoit le message le plus prioritaire. Le tampon doit faire au moins mq_msgsize octets.', mq_close: 'ferme la file.', mq_unlink: 'supprime la file.', mq_getattr: 'lit les attributs de la file.',
  pthread_create: 'crée un thread qui exécute start_routine(arg). Renvoie 0, ou un code d\'erreur (pas errno).', pthread_join: 'attend la fin d\'un thread et récupère sa valeur de retour.', pthread_exit: 'termine le thread appelant.', pthread_detach: 'détache un thread : ses ressources sont libérées toutes seules.', pthread_self: 'renvoie l\'identifiant du thread appelant.',
  pthread_mutex_init: 'initialise un mutex.', pthread_mutex_lock: 'prend le mutex, bloque s\'il est déjà pris.', pthread_mutex_unlock: 'libère le mutex.', pthread_mutex_trylock: 'essaie de prendre le mutex : EBUSY s\'il est pris.', pthread_mutex_destroy: 'détruit le mutex.',
  pthread_cond_wait: 'libère le mutex et attend la condition, puis reprend le mutex.', pthread_cond_signal: 'réveille un thread en attente de la condition.', pthread_cond_broadcast: 'réveille tous les threads en attente.', pthread_barrier_init: 'initialise une barrière pour count threads.', pthread_barrier_wait: 'attend que count threads soient arrivés.', pthread_cancel: 'demande l\'annulation d\'un thread.', pthread_kill: 'envoie un signal à un thread.',
  perror: 'affiche le message, puis la raison de la dernière erreur (errno).', strerror: 'renvoie le texte d\'un code d\'erreur.', system: 'lance une commande dans un shell (sh -c) et attend sa fin.', exit: 'termine le processus après avoir vidé les tampons ; le code va de 0 à 255.'
};
// commandes du terminal : quelques lignes, avec les options utiles ici
const DOCCMD = {
  size: ['size [fichier…]', 'affiche la taille des sections d\'un exécutable (a.out par défaut), en octets.\n       text : le code et les constantes (.text, .rodata…)\n       data : les variables initialisées (.data)\n       bss  : les variables non initialisées ou initialisées à 0 (.bss)\n       dec, hex : le total, en décimal puis en hexadécimal\n       (Dans ce terminal simulé, data et bss sont ceux du vrai gcc 13 ; text peut différer de quelques octets.)'],
  ls: ['ls [options] [fichier…]', 'liste les fichiers.\n       -l : détails (droits, propriétaire, taille en octets, date)\n       -h : avec -l, tailles lisibles (16K, 3.9M)\n       -a : montre aussi les fichiers cachés'],
  gcc: ['gcc [options] fichier.c…', 'compile un programme C.\n       -o nom : nom du fichier produit\n       -c : s\'arrête au fichier objet (.o), sans édition de liens\n       -S : s\'arrête à l\'assembleur (fichier .s)\n       -E : préprocesseur seul\n       -O2 : optimise le code\n       -Wall : affiche les avertissements utiles']
};
UI.manPage = function (name) {
  if (DOCCMD[name]) return `${name.toUpperCase()}\n\nSYNOPSIS\n       ${DOCCMD[name][0]}\n\nDESCRIPTION\n       ${DOCCMD[name][1]}\n`;
  let proto = null, hdr = null;
  for (const [hd, src] of Object.entries(CC.HEADER_DECLS)) {
    for (const l of src.split('\n')) if (new RegExp('[ *]' + name + '\\(').test(l) && !new RegExp('\\w' + name + '\\(').test(l)) { proto = l; hdr = hd; break; }
    if (proto) break;
  }
  if (!proto) return null;
  const inc = { wait: ['sys/types.h', 'sys/wait.h'], waitpid: ['sys/types.h', 'sys/wait.h'], fork: ['sys/types.h', 'unistd.h'], kill: ['sys/types.h', 'signal.h'], mkfifo: ['sys/types.h', 'sys/stat.h'], open: ['sys/types.h', 'sys/stat.h', 'fcntl.h'] }[name] || [hdr];
  proto = proto.replace('_Noreturn ', '').replace('__sighandler_t', 'sighandler_t').replace('__sighandler_t', 'sighandler_t');
  return `${name.toUpperCase()}\n\nSYNOPSIS\n${inc.map((x) => `       #include <${x}>`).join('\n')}\n\n       ${proto}\n${DOC[name] ? '\nDESCRIPTION\n       ' + DOC[name] + '\n' : ''}`;
};
const HELP = `Terminal Linux simulé. Ce que tu peux taper :
  gcc prog.c -o prog      ./prog      ./prog &      man fork
  gcc -S prog.c (assembleur)      size prog (sections)
  ps   ps aux   ps -ef   ps -eo pid,ppid,stat,cmd   pstree -p   top
  kill PID   kill -SIGUSR1 PID   kill -9 PID   killall prog   jobs   fg   bg
  ls -l   cat   echo $?   echo $!   mkfifo   mkdir   rm   sleep   grep   wc   …
  tubes et redirections :  a | b   > f   >> f   < f   2> f   ;   &&   ||
Tab : complète    ↑ ↓ : commandes précédentes    Ctrl+L : efface l'écran
Ctrl+C : SIGINT   Ctrl+Z : SIGTSTP   Ctrl+D : fin de saisie   Ctrl+\\ : SIGQUIT`;

class World {
  constructor(o) {
    o = o || {};
    UI.lastWorld = this; // machine de la page affichée (pour les tests)
    this.terms = [];
    this.listeners = [];
    this.timer = null;
    this.speed = 1;
    this.pending = 0;
    this.k = new CC.Kernel({ sched: o.sched || 'pere', onEvent: (e) => this.kevent(e), maxProcs: o.maxProcs || 250 });
    this.k.vfs.nodes.delete(CC.HOME + '/notes.txt');
    this.dir = new Dir(this.k, TP);
    this.k.host = { gcc: (args, p) => { const r = gcc(this, new Dir(this.k, p.cwd), args); if (r.err && p.fds.get(2) && p.fds.get(2).of.type === 'tty') r.err = colorDiag(r.err); return r; } };
  }
  on(fn) { this.listeners.push(fn); }
  emit(ev) { for (const f of this.listeners) { try { f(ev); } catch (e) { console.error(e); } } }
  kevent(e) { this.emit({ type: 'kernel', e }); }
  // processus lancés par l'étudiant et encore vivants
  user() { return this.k.userProcs(); }
  terminal(o) {
    const host = new Map();
    host.set('help', () => ({ out: HELP + '\n' })); host.set('aide', host.get('help'));
    host.set('clear', () => { o.clear(); return {}; });
    host.set('history', () => ({ out: o.history().map((c, i) => String(i + 1).padStart(5) + '  ' + c).join('\n') + '\n' }));
    host.set('man', (v) => { const n = v.filter((x) => !/^\d$/.test(x))[0]; if (!n) return { err: 'What manual page do you want?\n', code: 1 }; const t = UI.manPage(n); return t ? { out: t } : { err: `No manual entry for ${n}\n(ce terminal simulé ne connaît que les fonctions C du cours : man fork, man pipe…)\n`, code: 16 }; });
    const T = CC.terminal(this.k, { name: 'pts/' + this.terms.length, out: (b, p, fd) => { this.pending += b.length; o.out(b, p, fd); }, ready: () => o.ready(), exit: () => o.exit(), host });
    this.terms.push(T);
    this.k.run({ maxOps: 1000, until: this.k.clock + 1000 });
    return T;
  }
  // fait avancer la machine jusqu'à la date donnée (µs simulées)
  advance(us, maxMs) {
    const k = this.k, until = k.clock + us;
    this.pending = 0;
    const why = k.run({ until, maxOps: 6e5, maxMs: maxMs || 14, stop: () => this.pending > 30000 });
    if (why === 'internal') { const m = k.internal; k.internal = null; console.error(m.message, m.stack); this.emit({ type: 'interne', message: m.message }); }
    if ((why === 'idle' || why === 'input') && k.clock < until) k.clock = until;
    this.emit({ type: 'tick', why });
    return why;
  }
  start() { if (this.timer) return; this.last = Date.now(); this.timer = setTimeout(() => this.tick(), 0); }
  tick() {
    this.timer = null;
    const now = Date.now(), dt = Math.min(300, now - this.last);
    this.last = now;
    const why = this.advance(Math.max(1, dt) * 1000 * this.speed);
    if (this.o_detached && this.o_detached()) return;
    if (why === 'idle' || why === 'input') return; // plus rien ne bouge : on se rendort
    this.timer = setTimeout(() => this.tick(), 30);
  }
  // avance d'un coup (bouton « avancer le temps »)
  skip(s) { let left = s * 1e6; const t0 = Date.now(); while (left > 0 && Date.now() - t0 < 1500) { const c = this.k.clock; const w = this.advance(left, 300); left -= this.k.clock - c; if (w === 'internal') break; } this.start(); }
  killAll() { for (const p of this.user()) this.k.kill(this.k.init, p.pid, 9); this.start(); }
}
UI.World = World;

function colorDiag(t) {
  return t.split('\n').map((l) => {
    if (/: error:|^collect2|undefined reference|multiple definition|^\/usr\/bin\/ld|fatal error/.test(l)) return '\u001b[31m' + l + '\u001b[0m';
    if (/: warning:/.test(l)) return '\u001b[33m' + l + '\u001b[0m';
    if (/: note:/.test(l)) return '\u001b[36m' + l + '\u001b[0m';
    return l;
  }).join('\n');
}

})(typeof globalThis !== 'undefined' ? globalThis : this);
