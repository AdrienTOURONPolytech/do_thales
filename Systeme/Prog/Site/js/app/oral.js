/* Révisions Systèmes : mode Oral. Un examinateur pose 10 questions à voix haute (tts) ; on répond en parlant (dictation)
   ou en tapant ; Claude corrige (sample) et relance si la réponse est incomplète ; un bilan termine la séance.
   Sans ces capacités (hors de Claude, téléphone, navigateur sans micro) : texte à l'écran, réponse tapée, auto-évaluation. */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;
const S = UI.Store;
const N_QUESTIONS = 10;
const N_NEW = 5;

/* =====================================================================
   Lecture à voix haute du C, de l'assembleur et du binaire : chaque symbole est dit en toutes lettres
   ===================================================================== */
const WORDS = {
  printf: 'print f', scanf: 'scan f', fprintf: 'f print f', sprintf: 's print f', sscanf: 's scan f', fscanf: 'f scan f',
  sizeof: 'size of', strlen: 'str len', strcpy: 'str copy', strncpy: 'str n copy', strcmp: 'str compare', strncmp: 'str n compare',
  strcat: 'str cat', strcspn: 'str c s p n', strchr: 'str char', strdup: 'str dup', strtol: 'str to l', atoi: 'a to i', atof: 'a to f',
  malloc: 'malloc', calloc: 'calloc', realloc: 'réalloc', free: 'free', exit: 'exit',
  fopen: 'f open', fclose: 'f close', fgets: 'f gets', fgetc: 'f get c', fputs: 'f puts', fputc: 'f put c', feof: 'f e o f',
  getchar: 'get char', putchar: 'put char', puts: 'puts', gets: 'gets',
  stdio: 'std i o', stdlib: 'std lib', stdbool: 'std bool', ctype: 'c type', stderr: 'std err', stdout: 'std out', stdin: 'std in',
  NULL: 'nulle', EOF: 'E O F', argc: 'arg c', argv: 'arg v', typedef: 'type def', ifndef: 'if n def', ifdef: 'if def', endif: 'end if',
  size_t: 'size t', FILE: 'file', EXIT_SUCCESS: 'exit success', EXIT_FAILURE: 'exit failure', tmp: 'temp', suiv: 'suiv', val: 'val',
  CARRE: 'carré', nx: 'n x', ny: 'n y', dx: 'd x', dy: 'd y', imin: 'i min', gcc: 'g c c', libm: 'lib m', Wall: 'wall', make: 'make', valgrind: 'valgrind',
  Wextra: 'w extra', CC: 'c c', CFLAGS: 'c flags', isdigit: 'is digit', isalpha: 'is alpha', isupper: 'is upper', islower: 'is lower',
  toupper: 'to upper', tolower: 'to lower',
  fork: 'forque', wait: 'wait', waitpid: 'wait pid', pid: 'pid', getpid: 'get pid', getppid: 'get p pid', ppid: 'p pid', pid_t: 'pid t', _exit: 'tiret bas exit',
  exec: 'exec', execlp: 'exec l p', execvp: 'exec v p', execl: 'exec l', execv: 'exec v', execve: 'exec v e', perror: 'p error', errno: 'err no', strerror: 'str error',
  WIFEXITED: 'w if exited', WEXITSTATUS: 'w exit status', WIFSIGNALED: 'w if signaled', WTERMSIG: 'w term sig', WNOHANG: 'w no hang', WIFSTOPPED: 'w if stopped',
  SIGINT: 'sig int', SIGKILL: 'sig kill', SIGTERM: 'sig term', SIGCHLD: 'sig child', SIGSTOP: 'sig stop', SIGCONT: 'sig cont', SIGTSTP: 'sig t stop', SIGUSR1: 'sig user 1', SIGUSR2: 'sig user 2', SIGPIPE: 'sig pipe', SIGALRM: 'sig alarme', SIGSEGV: 'sig segv',
  sigaction: 'sig action', sigprocmask: 'sig proc mask', sigsuspend: 'sig suspend', sigpending: 'sig pending', sa_handler: 's a handler', sa_flags: 's a flags', sa_mask: 's a mask', SA_RESTART: 's a restart',
  fd: 'f d', mkfifo: 'm k fifo', fcntl: 'f contrôle', dup2: 'dup 2', mmap: 'm map', munmap: 'm un map', shm_open: 's h m open', ftruncate: 'f truncate', O_RDONLY: 'o read only', O_WRONLY: 'o write only', O_RDWR: 'o read write', O_NONBLOCK: 'o non block', O_CREAT: 'o create', EAGAIN: 'e again', ECHILD: 'e child', EINTR: 'e inter',
  sem_wait: 'sem wait', sem_post: 'sem post', sem_init: 'sem init', sem_open: 'sem open', mq_open: 'm q open', mq_send: 'm q send', mq_receive: 'm q receive', pthread_create: 'p thread create', pthread_join: 'p thread join', pthread_exit: 'p thread exit', pthread_mutex_lock: 'p thread mutex lock', pthread_mutex_unlock: 'p thread mutex unlock', pthread: 'p thread',
  FCFS: 'f c f s', SJF: 's j f', SRT: 's r t', RR: 'round robin', MLQ: 'm l q', MLFQ: 'm l f q', PCB: 'p c b', unistd: 'uni std', ps: 'p s', ls: 'l s', wc: 'w c', systemd: 'system d', ulimit: 'u limit',
  STDIN_FILENO: 'std in file no', STDOUT_FILENO: 'std out file no', STDERR_FILENO: 'std err file no', F_GETFL: 'f get f l', F_SETFL: 'f set f l', fflush: 'f flush', unlink: 'un link',
  WUNTRACED: 'w untraced', SIGQUIT: 'sig quit', SIGBUS: 'sig bus', SIG_IGN: 'sig ignore', SIG_DFL: 'sig default', MAP_SHARED: 'map shared', MAP_PRIVATE: 'map private', MAP_ANONYMOUS: 'map anonymous',
  sem_t: 'sem t', pthread_t: 'p thread t', pthread_mutex_t: 'p thread mutex t', pthread_cond_wait: 'p thread cond wait', pthread_cond_signal: 'p thread cond signal', pthread_barrier_init: 'p thread barrier init', pthread_barrier_wait: 'p thread barrier wait',
  memcpy: 'mem copy', rodata: 'r o data', bss: 'b s s', godbolt: 'god bolt', printIntBinary: 'print int binary', printFloatBinary: 'print float binary', printCharBinary: 'print char binary', printStringBinary: 'print string binary',
  pthread_detach: 'p thread detach', shm_unlink: 's h m un link', sem_unlink: 'sem un link', sem_close: 'sem close', mq_close: 'm q close', mq_unlink: 'm q un link'
};
const CTYPES = new Set('int char double float void long short unsigned signed const size_t FILE bool _Bool'.split(' '));
const PUNCT = {
  '[': 'crochet ouvrant', ']': 'crochet fermant', '(': 'parenthèse ouvrante', ')': 'parenthèse fermante', '{': 'accolade ouvrante', '}': 'accolade fermante',
  ';': 'point-virgule', ',': 'virgule', '.': 'point', ':': 'deux-points', '!': 'point d\'exclamation', '?': 'point d\'interrogation', '-': 'tiret',
  '*': 'étoile', '/': 'slash', '\\': 'antislash', '|': 'barre', '=': 'égal', '<': 'chevron gauche', '>': 'chevron droit', '#': 'dièse', '$': 'dollar',
  '&': 'et commercial', '%': 'pourcent', '+': 'plus', '_': 'tiret bas', '"': 'guillemets', '\'': 'apostrophe', '~': 'tilde', '^': 'chapeau', '@': 'arobase'
};
const OPS = [
  ['...', ''], ['->', 'flèche'], ['++', 'plus plus'], ['--', 'moins moins'], ['+=', 'plus égal'], ['-=', 'moins égal'], ['*=', 'fois égal'], ['/=', 'divisé égal'],
  ['%=', 'modulo égal'], ['==', 'égal égal'], ['!=', 'différent de'], ['<=', 'inférieur ou égal à'], ['>=', 'supérieur ou égal à'], ['&&', 'et logique'],
  ['||', 'ou logique'], ['<<', 'décalé à gauche de'], ['>>', 'décalé à droite de'], ['=', 'égal'], ['<', 'inférieur à'], ['>', 'supérieur à'], ['+', 'plus'],
  ['-', 'moins'], ['*', '*'], ['/', 'divisé par'], ['%', 'modulo'], ['!', 'non'], ['&', '&'], ['|', 'barre'], ['^', 'chapeau'], ['~', 'tilde'],
  ['?', 'point d\'interrogation'], [':', 'deux-points'], ['(', 'ouvre la parenthèse'], [')', 'ferme la parenthèse'], ['{', 'accolade ouvrante'],
  ['}', 'accolade fermante'], ['[', 'crochet ouvrant'], [']', 'crochet fermant'], [';', 'point-virgule'], [',', 'virgule'], ['.', 'point']
];
const ESC = { n: 'antislash n', t: 'antislash t', 0: 'antislash zéro', '\\': 'antislash antislash', '"': 'antislash guillemets', '\'': 'antislash apostrophe', r: 'antislash r' };

function sayId(w) {
  if (WORDS[w]) return WORDS[w];
  if (/^[A-Z0-9_]+$/.test(w) && /[A-Z]{2}/.test(w)) w = w.toLowerCase(); // constante en majuscules : ROWS se dit « rows »
  return w.split('_').filter(Boolean).map((p) => WORDS[p] || p).join(' tiret bas ');
}
function sayNum(s) {
  // 0x1F : « zéro x 1 F » (le F est un chiffre hexadécimal, pas un suffixe)
  if (/^0[xX]/.test(s)) return 'zéro x ' + s.slice(2).replace(/[uUlL]+$/, '').toUpperCase().split('').join(' ');
  const m = /^(\d+)\.(\d+)$/.exec(s);
  if (m) return m[1] + ' point ' + (m[2].length > 2 ? m[2].split('').join(' ') : m[2]);
  return s.replace(/[uUlLfF]+$/, '');
}
// %-5d, %.2f, %zu… : « pourcent moins 5 d », « pourcent point 2 f »
function saySpec(s) {
  if (s === '%%') return 'pourcent pourcent';
  const out = ['pourcent'];
  for (const c of s.slice(1)) out.push(c === '-' ? 'moins' : c === '.' ? 'point' : c === '+' ? 'plus' : c === '#' ? 'dièse' : c === ' ' ? 'espace' : c);
  // chiffres consécutifs lus comme un nombre (« 5 », « 10 »)
  return out.join(' ').replace(/(\d) (?=\d)/g, '$1');
}
// noms courts lus lettre par lettre quand ils sont dans une chaîne : "ls", "/tmp/tube"
const SHELL_WORDS = { ls: 'l s', ps: 'p s', wc: 'w c', tmp: 'temp', cd: 'c d', mkdir: 'm k dir' };
const SPEC_RE = /^%[-+ 0#]*\d*(?:\.\d+)?(?:hh|h|ll|l|L|z|j|t)?[diouxXfFeEgGcspn%]/;
function sayString(body) {
  // contenu d'une chaîne : formats et séquences d'échappement en toutes lettres, texte tel quel
  const parts = [];
  let i = 0, text = '';
  const flush = () => { if (text.trim()) parts.push({ t: 'txt', v: text.trim().replace(/[a-z]+/g, (w) => SHELL_WORDS[w] || w) }); else if (text) parts.push({ t: 'sp' }); text = ''; };
  while (i < body.length) {
    const c = body[i];
    if (c === '%') { const m = SPEC_RE.exec(body.slice(i)); if (m) { flush(); parts.push({ t: 'spec', v: saySpec(m[0]) }); i += m[0].length; continue; } }
    if (c === '\\' && i + 1 < body.length) { flush(); parts.push({ t: 'esc', v: ESC[body[i + 1]] || 'antislash ' + body[i + 1] }); i += 2; continue; }
    if (c === ' ') {
      // un espace collé à un format ou à une séquence d'échappement compte : on le dit
      if (!text.trim()) { text += ' '; i++; continue; }
      text += ' '; i++; continue;
    }
    if (/[\wÀ-ÿ']/.test(c)) { text += c; i++; continue; }
    flush(); parts.push({ t: 'p', v: PUNCT[c] || c }); i++;
  }
  flush();
  const out = [];
  parts.forEach((p, k) => {
    if (p.t === 'sp') {
      const a = parts[k - 1], b = parts[k + 1];
      if (!a || !b || a.t === 'spec' || a.t === 'esc' || b.t === 'spec' || b.t === 'esc' || a.t === 'p' && b.t === 'p') out.push('espace');
    } else out.push(p.v);
  });
  return out.length ? 'guillemets, ' + out.join(', ') + ', guillemets' : 'guillemets, guillemets';
}
function sayChar(body) {
  if (body === ' ') return 'le caractère espace';
  if (body[0] === '\\') return 'le caractère ' + (ESC[body[1]] || 'antislash ' + body[1]);
  return 'le caractère ' + (PUNCT[body] || body);
}
function sayComment(t) {
  t = t.replace(/^\/[/*]|\*\/$/g, '').trim();
  return /[A-Za-zÀ-ÿ]/.test(t) ? 'commentaire : ' + t : 'commentaire';
}

/* découpe du code en jetons, avec leur numéro de ligne */
function tokens(src) {
  const out = [];
  let i = 0, line = 0, bol = true;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; bol = true; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (bol && c === '#') {
      const m = /^#\s*(\w+)/.exec(src.slice(i));
      const d = m ? m[1] : '';
      out.push({ k: 'pp', v: 'dièse ' + (WORDS[d] || d), line });
      i += m ? m[0].length : 1;
      bol = false;
      if (d === 'include') {
        const inc = /^\s*[<"]([^>"\n]+)[>"]/.exec(src.slice(i));
        if (inc) { out.push({ k: 'raw', v: inc[1].split(/([./])/).map((x) => (x === '.' ? 'point' : x === '/' ? 'slash' : sayId(x))).filter(Boolean).join(' '), line }); i += inc[0].length; }
      }
      continue;
    }
    bol = false;
    if (c === '/' && src[i + 1] === '/') { let j = src.indexOf('\n', i); if (j < 0) j = n; out.push({ k: 'com', v: sayComment(src.slice(i, j)), line }); i = j; continue; }
    if (c === '/' && src[i + 1] === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; const body = src.slice(i, j); out.push({ k: 'com', v: sayComment(body), line }); line += (body.match(/\n/g) || []).length; i = j; continue; }
    if (c === '"') { let j = i + 1; while (j < n && src[j] !== '"' && src[j] !== '\n') { if (src[j] === '\\') j++; j++; } out.push({ k: 'str', v: sayString(src.slice(i + 1, j)), line }); i = j + 1; continue; }
    if (c === '\'') { let j = i + 1; while (j < n && src[j] !== '\'' && src[j] !== '\n') { if (src[j] === '\\') j++; j++; } out.push({ k: 'chr', v: sayChar(src.slice(i + 1, j)), line }); i = j + 1; continue; }
    if (/[0-9]/.test(c)) { const m = /^(0[xX][0-9a-fA-F]+|\d+(\.\d+)?([eE][+-]?\d+)?)[uUlLfF]*/.exec(src.slice(i)); out.push({ k: 'num', v: sayNum(m[0]), line }); i += m[0].length; continue; }
    if (/[A-Za-z_]/.test(c)) { const m = /^\w+/.exec(src.slice(i)); out.push({ k: 'id', v: m[0], line }); i += m[0].length; continue; }
    const op = OPS.find(([o]) => src.startsWith(o, i));
    if (op) { out.push({ k: 'op', v: op[0], say: op[1], line }); i += op[0].length; continue; }
    out.push({ k: 'raw', v: PUNCT[c] || c, line }); i++;
  }
  return out;
}
const isValue = (t) => t && (t.k === 'num' || t.k === 'str' || t.k === 'chr' || (t.k === 'op' && (t.v === ')' || t.v === ']' || t.v === '++' || t.v === '--')));
function typeLike(toks, k) {
  const t = toks[k];
  if (!t || t.k !== 'id') return false;
  if (CTYPES.has(t.v) || /^[A-Z][a-z]/.test(t.v)) return true;
  const p = toks[k - 1];
  return !!(p && p.k === 'id' && (p.v === 'struct' || p.v === 'enum' || p.v === 'union'));
}
function sayTok(toks, k) {
  const t = toks[k];
  if (t.k === 'id') return sayId(t.v);
  if (t.k !== 'op') return t.v;
  if (t.v === '*' || t.v === '&') {
    const p = toks[k - 1];
    // après un cast comme (void *) ou (double), l'opérateur est unaire
    let cast = false;
    if (p && p.v === ')' && toks[k - 2] && (toks[k - 2].v === '*' || typeLike(toks, k - 2))) {
      let j = k - 2;
      while (j >= 0 && toks[j].v !== '(') j--;
      const before = toks[j - 1];
      cast = j >= 0 && !(before && (before.k === 'id' || isValue(before))); // pas sizeof(int), ni un appel f(x)
    }
    const binary = !cast && p && p.line === t.line && (isValue(p) || (p.k === 'id' && !typeLike(toks, k - 1) && !['return', 'sizeof'].includes(p.v)));
    if (t.v === '*') return binary ? 'fois' : 'étoile';
    return binary ? 'et bit à bit' : 'et commercial';
  }
  return t.say;
}
/* code C (ou Makefile) en lignes à dire */
function sayCode(code, lang) {
  if (lang === 'make') {
    return code.split('\n').filter((l) => l.trim()).map((l) => (/^\t/.test(l) ? 'tabulation, ' : '') + sayShell(l.trim()) + '.');
  }
  if (lang === 'asm') return sayAsm(code);
  const toks = tokens(code);
  const lines = [];
  toks.forEach((t, k) => { const w = sayTok(toks, k); if (w) (lines[t.line] = lines[t.line] || []).push(w); });
  return lines.filter(Boolean).map((l) => l.join(' ') + '.');
}
/* assembleur : les mnémoniques courts et les registres sont épelés (« l i, a zéro, 7 ») */
const ASM = { li: 'l i', la: 'l a', mv: 'm v', lw: 'l w', lh: 'l h', lb: 'l b', lbu: 'l b u', lhu: 'l h u', sw: 's w', sh: 's h', sb: 's b', add: 'add', addi: 'add i', sub: 'sub', mul: 'mul', div: 'div', rem: 'rem', j: 'j', jal: 'j a l', jalr: 'j a l r', call: 'call', ret: 'ret', ecall: 'e call', nop: 'nop', and: 'and', andi: 'and i', or: 'or', ori: 'or i', xor: 'xor', xori: 'xor i', slli: 's l l i', srli: 's r l i', srai: 's r a i' };
const REG = /^(zero|ra|sp|gp|tp|fp|[ast]\d{1,2}|x\d{1,2})$/;
const sayReg = (r) => (r === 'zero' ? 'zéro' : r.replace(/^(ra|sp|gp|tp|fp)$/, (m) => m.split('').join(' ')).replace(/^([astx])(\d+)$/, (m, l, n) => `${l} ${n === '0' ? 'zéro' : n}`));
function sayAsm(code) {
  const word = (w) => (REG.test(w) ? sayReg(w) : ASM[w] || (/^b(eq|ne|lt|gt|le|ge)(u|z|zu)?$/.test(w) ? w.split('').join(' ') : /^\d/.test(w) ? sayNum(w) : sayId(w)));
  return code.split('\n').map((l) => {
    const out = [];
    l = l.replace(/#(?=(?:[^"]*"[^"]*")*[^"]*$).*$/, '').trim();
    const lab = /^([\w.$]+)\s*:/.exec(l);
    if (lab) { out.push('label ' + sayId(lab[1])); l = l.slice(lab[0].length).trim(); }
    for (const m of l.matchAll(/"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\]))'|(-?\d\w*)\((\w+)\)|([.\w-]+)|([(),])/g)) {
      if (m[1] !== undefined) out.push(sayString(m[1])); else if (m[2] !== undefined) out.push(sayChar(m[2]));
      else if (m[3] !== undefined) out.push(`${m[3]} de ${sayReg(m[4])}`); // 4(sp)
      else if (m[5]) out.push(m[5][0] === '.' ? 'point ' + word(m[5].slice(1)) : m[5][0] === '-' ? 'moins ' + word(m[5].slice(1)) : word(m[5]));
      else if (m[6] === ',') out.push(',');
    }
    return out.join(' ').replace(/ ,/g, ',');
  }).filter(Boolean).map((l) => l + '.');
}
// des bits : dits par paquets de quatre (« un zéro un un, zéro zéro un »)
const sayBits = (b) => b.trim().split(/\s+/).map((g) => g.replace(/(?!^)(?=(?:[01]{4})+$)/g, ' ').split(' ').map((q) => q.replace(/0/g, 'zéro ').replace(/1/g, 'un ').trim()).join(', ')).join(' ; ');

/* commande du terminal ou ligne de Makefile */
function sayShell(s) {
  return s.split(/\s+/).filter(Boolean).map((w) => {
    if (w === '<') return 'chevron gauche';
    if (w === '>') return 'chevron droit';
    if (w === '2>') return '2 chevron droit';
    if (w === '$?') return 'dollar point d\'interrogation';
    const AUTO = { '$@': 'dollar arobase', '$^': 'dollar chapeau', '$<': 'dollar chevron gauche' };
    if (AUTO[w]) return AUTO[w];
    let pre = '';
    if (/^-D\w/.test(w)) { pre = 'tiret D '; w = w.slice(2); } // -DDEBUG : « tiret D debug »
    else if (/^-[A-Za-z]/.test(w)) { pre = 'tiret '; w = w.slice(1); }
    if (w.startsWith('./')) { pre += 'point slash '; w = w.slice(2); }
    const out = [];
    for (const part of w.split(/([.:/$()=])/)) {
      if (!part) continue;
      if (part === '.') out.push('point'); else if (part === ':') out.push('deux-points'); else if (part === '/') out.push('slash');
      else if (part === '$') out.push('dollar'); else if (part === '(' || part === ')') continue; else if (part === '=') out.push('égal');
      else out.push(/^\w+$/.test(part) ? (part.length === 1 || WORDS[part] ? sayId(part) : (part === 'lm' && pre ? 'l m' : sayId(part))) : (PUNCT[part] || part));
    }
    return pre + out.join(' ');
  }).join(', ');
}
/* message d'un outil (gcc, valgrind, make), en anglais : lu comme du texte */
const MSG_RE = /\b(error|warning|undefined reference|Invalid (?:read|write)|Conditional jump|missing separator|No such file|definitely lost|multiple definition|expected '|bytes after a block)/;
function sayMsg(s) {
  const NAMES = { ';': 'point-virgule', '}': 'accolade fermante', '{': 'accolade ouvrante', ')': 'parenthèse fermante', '(': 'parenthèse ouvrante', ',': 'virgule' };
  return s
    .replace(/^([\w.-]+\.[ch]):(\d+):(\d+):/, (m, f, l, col) => f.replace('.', ' point ') + ', ligne ' + l + ', colonne ' + col + ' :')
    .replace(/^([\w.-]+):(\d+):/, (m, f, l) => f + ', ligne ' + l + ' :')
    .replace(/'([^'\w\s]{1,2})'/g, (m, b) => NAMES[b] || PUNCT[b] || b)
    .replace(/'(\w+)'/g, '$1')
    .replace(/\b(\w+)\.([cho])\b/g, '$1 point $2')
    .replace(/\*{3}|\.{3}/g, '').replace(/\(s\)/g, 's')
    .replace(/\s+/g, ' ').trim();
}
/* code en ligne dans un texte (entre accents graves) */
function sayInline(c) {
  const s = c.trim();
  if (/^[01][01 ]{2,}$/.test(s) && s !== '100' && s !== '110') return sayBits(s);
  if (/^[0-9A-F]{2,8}$/.test(s) && /[A-F]/.test(s)) return s.split('').join(' '); // hexadécimal
  if (REG.test(s)) return sayReg(s);
  if (/^(li|la|mv|lw|sw|lb|sb|beq|bne|blt|bgt|ble|bge|jalr?|addi?|sub|call|ecall|ret)( .*)?$/.test(s) && !/[;(]\w*[;)]*$/.test(s.replace(/\d*\(\w+\)/, ''))) return sayAsm(s).join(' ').replace(/\.$/, '');
  if (SPEC_RE.test(s) && SPEC_RE.exec(s)[0] === s) return saySpec(s);
  if (/^\\.$/.test(s)) return ESC[s[1]] || 'antislash ' + s[1];
  const SYM = { '/': 'slash', '*': 'étoile', '&': 'et commercial', '-': 'tiret' };
  if (SYM[s]) return SYM[s];
  if (MSG_RE.test(s) && (s.match(/[A-Za-z]{2,}/g) || []).length >= 2) return sayMsg(s);
  const hdr = /^<([\w./]+)>$/.exec(s); // <ctype.h> : « c type point h »
  if (hdr) return sayShell(hdr[1]);
  if (/^\$/.test(s) || /^[A-Z]+\s*=\s/.test(s)) return sayShell(s); // $@, $(CC), CFLAGS = -Wall
  if (/^[A-ZÀ-Ý][\wÀ-ÿ' ]* [!?]$/.test(s)) return s; // un message affiché : « Non ! »
  if (/^\/[\w./]+$/.test(s)) return sayShell(s).replace(/,/g, ''); // un chemin : /tmp/tube
  if (/^(\.\/|(gcc|kill|ps|pstree|echo|ls|cat|mkfifo|rm|ulimit|yes|wc|chmod|head|sleep|date|fg|bg|size)(\s|$))/.test(s) && !/\(/.test(s) || /^-[A-Za-z]/.test(s) || /^[\w-]*\.(c|h|o|txt|out)$/.test(s) && !/^\w+\.\w+\(/.test(s)) return sayShell(s);
  return sayCode(s).join(' ').replace(/\.$/, '');
}
/* texte (Markdown du site ou réponse de Claude) en paragraphes à dire */
function sayText(md) {
  const out = [];
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  let buf = [];
  const flush = () => { const t = buf.join(' ').replace(/\s+/g, ' ').trim(); if (t) out.push(t); buf = []; };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^```/.test(l)) {
      flush();
      const lang = l.slice(3).trim();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      if (lang === 'term') continue; // une sortie de terminal ne se lit pas
      for (const s of sayCode(code.join('\n'), lang === 'make' || lang === 'asm' ? lang : 'c')) out.push(s);
      continue;
    }
    if (!l.trim()) { flush(); continue; }
    let t = l.replace(/^\s*(?:[-•]|\d+\.)\s+/, '').replace(/^>\s*(\[!\w+\])?\s*/, '');
    if (/^\s*(?:[-•]|\d+\.)\s+/.test(l)) flush();
    t = t.replace(/``\s?(.+?)\s?``|`([^`]+)`/g, (m, a, b) => sayInline(a || b))
      .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1$2').replace(/^#+\s*/, '')
      .replace(/\[\[([^\]|]+)\|[^\]]+\]\]/g, '$1')
      .replace(/caractère le caractère/g, 'caractère')
      .replace(/→/g, ' donne ').replace(/×/g, ' fois ').replace(/n²/g, 'n au carré').replace(/…/g, '...');
    buf.push(t);
    if (/^\s*(?:[-•]|\d+\.)\s+/.test(l)) flush();
  }
  flush();
  // une ligne lue fait au plus 2 000 caractères : on coupe aux fins de phrase
  const res = [];
  for (const p of out) {
    if (p.length <= 1800) { res.push(p); continue; }
    let rest = p;
    while (rest.length > 1800) { let k = rest.lastIndexOf('. ', 1800); if (k < 200) k = 1800; res.push(rest.slice(0, k + 1)); rest = rest.slice(k + 1).trim(); }
    if (rest) res.push(rest);
  }
  return res;
}
UI.sayCode = sayCode;
UI.sayText = sayText;

/* =====================================================================
   Capacités de Claude : voix, micro, correction
   ===================================================================== */
const cap = { tts: undefined, dict: undefined, sample: undefined }; // undefined : pas encore connu ; null : indisponible
let capWait = null;
const off = { tts: false, dict: false, sample: false };
let micLangFallback = false;
let ttsState = 'idle', dictState = 'idle';
let ui = {};      // éléments de l'écran affiché (zone de réponse, micro, contrôle de lecture)
let root = null;  // conteneur de la page Oral quand elle est affichée

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function loadCaps() {
  if (capWait) return capWait;
  capWait = (async () => {
    for (let k = 0; k < 25 && !(G.claude && typeof G.claude.use === 'function'); k++) await sleep(200);
    if (!G.claude || typeof G.claude.use !== 'function') { cap.tts = cap.dict = cap.sample = null; refresh(); return cap; }
    const get = (name) => Promise.resolve().then(() => G.claude.use(name)).then((x) => x || null, () => null);
    await Promise.all([
      get('tts').then((t) => {
        cap.tts = t;
        if (t) {
          try { t.onState(({ state }) => { ttsState = state; refreshSpeak(); }); } catch (e) { /* ignoré */ }
          try { if (t.setRate) t.setRate(O().rate || 1).catch(() => {}); } catch (e) { /* ignoré */ }
        }
        refresh();
      }),
      get('dictation').then((d) => {
        cap.dict = d;
        if (d) {
          d.onPartial(({ text }) => { if (ui.partial) ui.partial.textContent = text || ''; });
          d.onFinal(({ text }) => appendDictated(text));
          d.onState(({ state, reason }) => { dictState = state; if (state === 'idle') dictEnded(reason); refreshMic(); });
        }
        refresh();
      }),
      get('sample').then((s) => { cap.sample = s; refresh(); })
    ]);
    return cap;
  })();
  return capWait;
}
const canSpeak = () => !!cap.tts && !off.tts;
const canDictate = () => !!cap.dict && !off.dict;
const canGrade = () => !!cap.sample && !off.sample;

function O() {
  const s = S.state;
  if (!s.oral) s.oral = { sessions: [], seen: {}, rate: 1, readCode: true };
  return s.oral;
}

/* ---------- lecture à voix haute ---------- */
function speak(paragraphs) {
  if (!canSpeak()) return;
  const lines = paragraphs.filter((p) => p && p.trim()).slice(0, 100).map((text) => ({ text }));
  if (!lines.length) return;
  cap.tts.speak(lines, { language: 'fr', rate: O().rate || 1 }).catch((e) => {
    const code = e && e.code;
    if (code === 'not_granted' || code === 'unavailable') { off.tts = true; refresh(); }
    else if (code === 'no_gesture') note('Clique sur « Réécouter » pour entendre la question.');
    else if (code === 'rate_limited') note('La lecture à voix haute est momentanément limitée : lis la question à l\'écran.');
  });
}
function stopSpeaking() { if (cap.tts && ttsState !== 'idle') cap.tts.stop().catch(() => {}); }
function questionLines(q, intro) {
  const lines = [];
  if (intro) lines.push(intro);
  lines.push(...sayText(q.q));
  if (q.code && O().readCode !== false) { lines.push(q.lang === 'make' ? 'Voici le Makefile.' : 'Voici le code.'); lines.push(...sayCode(q.code, q.lang)); }
  return lines;
}
function note(msg) { if (ui.note) { ui.note.textContent = msg; ui.note.hidden = !msg; } }

/* ---------- dictée ---------- */
function appendDictated(text) {
  if (!text || !ui.ta) return;
  const ta = ui.ta;
  let t = text;
  if (!ta.value || /\s$/.test(ta.value)) t = t.replace(/^\s+/, '');
  ta.value += t;
  if (ui.target) ui.target.answer = ta.value;
  if (ui.partial) ui.partial.textContent = '';
}
function dictEnded(reason) {
  if (ui.partial) ui.partial.textContent = '';
  if (reason === 'not_granted') { off.dict = true; note('Le micro n\'est pas autorisé pour ce site : tape ta réponse (tu peux le réactiver dans le menu Autorisations de l\'artifact).'); refresh(); }
  else if (reason === 'unavailable') {
    if (!micLangFallback) { micLangFallback = true; note('La dictée en français n\'est pas disponible ici : clique encore sur le micro pour essayer avec la langue de ton navigateur.'); }
    else { off.dict = true; note('La dictée n\'est pas disponible ici : tape ta réponse.'); refresh(); }
  } else if (reason === 'rate_limited') note('Le micro est occupé pour l\'instant : réessaie dans un moment, ou tape ta réponse.');
  else if (reason === 'upstream_error') note('Le micro ou la reconnaissance vocale a eu un problème : réessaie, ou tape ta réponse.');
}
// appelé directement par le clic (ou la touche Espace) : rien n'est attendu avant start()
function toggleMic() {
  const d = cap.dict;
  if (!d || off.dict || !ui.ta) return;
  if (dictState !== 'idle') { d.stop().catch(() => {}); return; }
  stopSpeaking();
  note('');
  d.start(micLangFallback ? undefined : { language: 'fr' }).catch((e) => {
    const code = e && e.code;
    if (code === 'not_granted') dictEnded('not_granted');
    else if (code === 'dismissed') note('Tu as fermé la demande d\'accès au micro : clique à nouveau sur le micro pour la revoir.');
    else if (code === 'unavailable') dictEnded('unavailable');
    else if (code === 'no_gesture') note('Clique sur le bouton du micro pour parler.');
    else if (code === 'rate_limited' || code === 'upstream_error') dictEnded(code);
  });
}
function refreshMic() {
  const b = ui.mic;
  if (!b) return;
  const labels = { idle: 'Répondre à voix haute', starting: 'Ouverture du micro…', listening: 'J\'écoute… (clique pour arrêter)', finishing: 'Je termine la transcription…' };
  b.classList.toggle('on', dictState !== 'idle');
  b.setAttribute('aria-pressed', dictState !== 'idle' ? 'true' : 'false');
  b.lastChild.textContent = labels[dictState] || labels.idle;
}
function refreshSpeak() {
  const box = ui.speak;
  if (!box) return;
  UI.clear(box);
  if (ttsState !== 'idle') {
    box.appendChild(h('span.oral-speaking', UI.icon('speaker'), ttsState === 'paused' ? 'En pause' : 'Lecture…'));
    box.appendChild(h('button.btn.btn-small', { type: 'button', onclick: () => stopSpeaking() }, UI.icon('stop'), 'Arrêter la lecture'));
  }
}
// met à jour ce qui dépend des capacités (appelé quand elles arrivent)
function refresh() {
  if (!root) return;
  if (ui.refresh) ui.refresh();
  refreshMic();
  refreshSpeak();
}

/* =====================================================================
   Choix des questions
   ===================================================================== */
const allQ = () => G.CONTENT_ORAL || [];
function chapterOf(q) { return UI.Content.ch(q.ch); }
// les questions de la matière choisie (les deux par défaut)
const bank = () => allQ().filter((q) => !O().part || chapterOf(q).part === O().part);
// une question est « déjà vue » si toutes ses notions ont été travaillées sur le site (ou son chapitre passé par le test de saut)
function isSeen(q) {
  const c = S.state.chapters[q.ch];
  if (c && c.skipped) return true;
  return q.skills.every((id) => { const k = S.state.skills[id]; return k && k.hist && k.hist.length > 0; });
}
function weightedPick(pool, n, weight, perCh) {
  const out = [];
  const count = {};
  let items = pool.map((q) => ({ q, w: Math.max(0.001, weight(q)) }));
  while (out.length < n && items.length) {
    items = items.filter((x) => (count[x.q.ch] || 0) < perCh);
    if (!items.length) break;
    const tot = items.reduce((a, x) => a + x.w, 0);
    let r = Math.random() * tot, k = 0;
    while (k < items.length - 1 && r >= items[k].w) { r -= items[k].w; k++; }
    const x = items.splice(k, 1)[0];
    out.push(x.q);
    count[x.q.ch] = (count[x.q.ch] || 0) + 1;
  }
  return out;
}
function recencyFactor(q) {
  const t = O().seen[q.id];
  if (!t) return 1.5;
  const days = (Date.now() - t) / 86400000;
  return days < 1 ? 0.05 : days < 3 ? 0.25 : days < 7 ? 0.6 : 1;
}
function chooseQuestions() {
  const all = bank();
  const seen = all.filter(isSeen), fresh = all.filter((q) => !isSeen(q));
  // chapitres pas encore vus, dans l'ordre des deux parcours : les plus proches d'abord
  const num = (id) => UI.Content.ch(id).num;
  const freshCh = [...new Set(fresh.map((q) => q.ch))].sort((a, b) => num(a) - num(b));
  const wSeen = (q) => {
    const m = q.skills.reduce((a, id) => a + S.skill(id).mastery, 0) / q.skills.length;
    return (1.2 - m) * recencyFactor(q) * (q.level === 3 ? 0.8 : 1);
  };
  const wFresh = (q) => (1 / (1 + freshCh.indexOf(q.ch) * 0.6)) * (q.level === 1 ? 2 : q.level === 2 ? 1 : 0.3) * recencyFactor(q);
  let nNew = Math.min(N_NEW, fresh.length);
  let nSeen = Math.min(N_QUESTIONS - nNew, seen.length);
  nNew = Math.min(N_QUESTIONS - nSeen, fresh.length);
  const a = weightedPick(seen, nSeen, wSeen, 2);
  const b = weightedPick(fresh, nNew, wFresh, 2);
  // compléter si la limite de 2 par chapitre a empêché d'en avoir assez
  const fill = (got, pool, want, wf) => { if (got.length < want) got.push(...weightedPick(pool.filter((q) => !got.includes(q)), want - got.length, wf, 99)); };
  fill(a, seen, nSeen, wSeen); fill(b, fresh, nNew, wFresh);
  // alternance : on commence par une notion déjà vue (pour se mettre en route)
  const list = [];
  while (a.length || b.length) { if (a.length) list.push(a.shift()); if (b.length) list.push(b.shift()); }
  return list.map((q) => ({ q, seen: isSeen(q), answer: '', phase: 'ask' }));
}

/* =====================================================================
   Séance
   ===================================================================== */
let sess = null;
let ctl = null;
let keyHandler = null;

function page(main) {
  root = h('div.page.oral-page');
  main.appendChild(root);
  keyHandler = (e) => {
    // Espace (hors d'un champ de texte ou d'un bouton) : ouvrir ou fermer le micro
    if (e.key !== ' ' || e.ctrlKey || e.altKey || e.metaKey) return;
    const tg = e.target;
    if (tg && (/^(TEXTAREA|INPUT|SELECT|BUTTON|A)$/.test(tg.tagName) || tg.isContentEditable)) return;
    if (!ui.ta || !canDictate()) return;
    e.preventDefault();
    toggleMic();
  };
  document.addEventListener('keydown', keyHandler);
  loadCaps();
  if (sess && !sess.done) renderItem(); else if (sess && sess.done && sess.showBilan) renderBilan(); else renderStart();
}

function leave() {
  if (!root) return;
  stopSpeaking();
  if (cap.dict && dictState !== 'idle') cap.dict.stop().catch(() => {});
  if (ctl) { ctl.abort(); ctl = null; }
  if (sess && !sess.done) {
    const it = sess.items[sess.i];
    if (it && it.phase === 'grading') it.phase = 'ask';
    if (it && it.rel && it.rel.phase === 'grading') it.rel.phase = 'ask';
  }
  if (sess && sess.done) sess.showBilan = false;
  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = null;
  root = null;
  ui = {};
}

/* ---------- écran d'accueil ---------- */
function capLine(state, okText, offText) {
  if (state === undefined) return h('li', h('span.oral-st.wait'), 'Vérification…');
  return state ? h('li', h('span.oral-st.ok'), okText) : h('li', h('span.oral-st.ko'), offText);
}
function renderStart() {
  UI.clear(root);
  ui = { note: h('p.oral-note', { hidden: true }) };
  const o = O();
  const all = bank();
  const nSeen = all.filter(isSeen).length;
  const nFresh = all.length - nSeen;
  // même répartition que chooseQuestions
  let kNew = Math.min(N_NEW, nFresh);
  const kSeen = Math.min(N_QUESTIONS - kNew, nSeen);
  kNew = Math.min(N_QUESTIONS - kSeen, nFresh);
  root.appendChild(h('h1', 'Oral'));
  root.appendChild(h('p.lead', 'Un examinateur te pose 10 questions à voix haute. Tu réponds en parlant, comme à un oral (ou en tapant). Claude corrige ta réponse, te relance si elle est incomplète, puis te fait un bilan.'));
  const parts = h('div.row', [['', 'Les deux matières']].concat(UI.Content.parts.map((p) => [p.id, p.title])).map(([id, t]) => h('button.btn.btn-small' + ((o.part || '') === id ? '.on' : ''), { type: 'button', 'aria-pressed': (o.part || '') === id, onclick: () => { o.part = id; S.changed(); renderStart(); } }, t)));
  const start = h('button.btn.btn-primary.oral-start', { type: 'button', onclick: () => startSession() }, UI.icon('mic'), sess && !sess.done ? 'Nouvelle séance' : 'Commencer la séance');
  root.appendChild(h('div.card.card-main',
    h('div.card-t', 'Ta séance'),
    parts,
    h('ul.plain',
      kSeen ? h('li', `${kSeen} question${kSeen > 1 ? 's' : ''} sur des notions que tu as déjà travaillées : une bonne réponse renforce un peu ta maîtrise (moins qu'un exercice), une erreur la baisse un peu.`)
        : h('li', 'Tu n\'as pas encore travaillé de notion sur le site : toutes les questions seront des découvertes. Elles n\'auront pas d\'effet sur ta maîtrise.'),
      kNew && kSeen ? h('li', `${kNew} question${kNew > 1 ? 's' : ''} sur des chapitres que tu n'as pas encore faits : pour découvrir, sans effet sur ta maîtrise.`) : null,
      h('li', 'Réponse incomplète ? Une question de relance, comme à un vrai oral. Le code des questions est lu en entier, puis affiché avec la correction.')),
    h('p.muted', `${all.length} questions en tout, dont ${nSeen} sur des notions déjà vues.`),
    h('div.row', start, sess && !sess.done ? h('button.btn', { type: 'button', onclick: () => renderItem() }, 'Reprendre la séance en cours') : null)));

  // voix, micro, correction
  const capsBox = h('ul.oral-caps');
  const rateVal = h('span.oral-rate-v', fmtRate(o.rate || 1));
  const rate = h('input.oral-rate', { type: 'range', min: '0.7', max: '1.5', step: '0.1', value: String(o.rate || 1), 'aria-label': 'Vitesse de lecture',
    oninput: (e) => { o.rate = +e.target.value; rateVal.textContent = fmtRate(o.rate); if (cap.tts && cap.tts.setRate) cap.tts.setRate(o.rate).catch(() => {}); },
    onchange: () => S.changed() });
  const readCode = h('input', { type: 'checkbox', checked: o.readCode !== false, onchange: (e) => { o.readCode = e.target.checked; S.changed(); } });
  const test = h('button.btn', { type: 'button', onclick: () => speak(['Bonjour ! Je suis ton examinateur de systèmes. Par exemple : que fait l\'instruction suivante ?', ...sayCode('pid_t pid = fork();')]) }, UI.icon('speaker'), 'Tester la voix');
  ui.speak = h('div.row.oral-speak');
  const voiceRow = h('div.oral-voice', h('label.row', 'Vitesse de lecture', rate, rateVal), h('label.row', readCode, 'Lire le code des questions à voix haute (comme à l\'oral)'), h('div.row', test), ui.speak);
  root.appendChild(h('div.card', h('div.card-t', 'Voix, micro et correction'), capsBox, voiceRow, ui.note));
  ui.refresh = () => {
    UI.clear(capsBox);
    capsBox.appendChild(capLine(cap.tts === undefined ? undefined : canSpeak(), 'Voix : les questions et les corrections sont lues à voix haute.', 'Voix indisponible ici : tout s\'affiche à l\'écran. (La lecture marche dans claude.ai sur ordinateur, avec Chrome ou Edge.)'));
    capsBox.appendChild(capLine(cap.dict === undefined ? undefined : canDictate(), 'Micro : tu peux répondre à voix haute (bouton du micro ou touche Espace).', 'Micro indisponible ici : tu tapes tes réponses. La dictée marche sur ordinateur dans Chrome ou Edge, ou dans l\'application Claude pour ordinateur — pas sur téléphone.'));
    capsBox.appendChild(capLine(cap.sample === undefined ? undefined : canGrade(), 'Correction par Claude, avec relance si ta réponse est incomplète.', 'Correction par Claude indisponible ici : tu compareras toi-même avec la réponse attendue.'));
    voiceRow.hidden = cap.tts === null || off.tts;
  };
  ui.refresh();
  refreshSpeak();

  // séances précédentes
  const hist = (o.sessions || []).slice(-8).reverse();
  if (hist.length) {
    const list = h('div.oral-hist');
    for (const s of hist) {
      const sc = s.items.reduce((a, x) => a + (x.s || 0), 0);
      list.appendChild(h('div.oral-hrow', h('span', UI.fmtDate(s.t)), h('span.muted', `${s.items.length} question${s.items.length > 1 ? 's' : ''}`), h('strong', `${fmtScore(sc)} / ${s.items.length}`)));
    }
    root.appendChild(h('div.card', h('div.card-t', 'Séances précédentes'), list));
  }
}
const fmtRate = (r) => '× ' + String(Math.round(r * 10) / 10).replace('.', ',');
const fmtScore = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

function startSession() {
  stopSpeaking();
  if (ctl) { ctl.abort(); ctl = null; }
  const items = chooseQuestions();
  if (!items.length) { note('Aucune question disponible.'); return; }
  sess = { t: Date.now(), i: 0, items, done: false, rec: null };
  renderItem();
  // le clic sur « Commencer » autorise la lecture : on lit tout de suite la première question
  speakQuestion(true);
}
function speakQuestion(first) {
  const it = sess.items[sess.i];
  const intro = (first ? 'C\'est parti. ' : '') + `Question ${sess.i + 1}.`;
  speak(questionLines(it.q, intro));
}

/* ---------- une question ---------- */
const LEVEL = { 1: 'notion de base', 2: 'compréhension', 3: 'piège classique' };
function codeEl(q) {
  return h('pre.code.oral-code', { html: UI.highlight(q.code, q.lang) });
}
const capSig = () => [canSpeak(), canDictate(), canGrade()].join();
let lastShown = null;
function renderItem() {
  if (!root || !sess) return;
  const it = sess.items[sess.i];
  const q = it.q;
  const ch = chapterOf(q);
  UI.clear(root);
  ui = { note: h('p.oral-note', { hidden: true }), speak: h('div.oral-speak'), sig: capSig() };

  const endBtnBox = h('div.oral-endbox');
  root.appendChild(h('div.oral-bar',
    h('strong', `Question ${sess.i + 1} sur ${sess.items.length}`),
    h('span.badge' + (it.seen ? '.b-ok' : '.b-new'), it.seen ? 'Déjà vu' : 'Nouveau'),
    h('span.muted.oral-ch', ch ? `${UI.chName(ch)} — ${ch.title}` : ''),
    h('span.exam-sp'),
    ui.speak,
    h('button.btn.btn-small', { type: 'button', onclick: () => { if (!endBtnBox.firstChild) UI.confirmBox(endBtnBox, 'Arrêter la séance et voir le bilan des questions déjà corrigées ?', () => endSession(true)); } }, 'Arrêter la séance'),
    endBtnBox));

  const card = h('div.card.oral-q');
  card.appendChild(h('div.oral-qmeta', h('span.muted', LEVEL[q.level] || '')));
  card.appendChild(h('div.md.oral-qtext', { html: UI.md(q.q) }));
  if (q.code) {
    const showNow = it.phase !== 'ask' || it.showCode || !canSpeak() || O().readCode === false;
    if (showNow) card.appendChild(codeEl(q));
    else {
      const btn = h('button.btn.btn-small', { type: 'button', onclick: () => { it.showCode = true; btn.replaceWith(codeEl(q)); } }, UI.icon('code'), 'Afficher le code');
      card.appendChild(h('div.oral-hidden-code', h('p.muted', 'Le code est lu à voix haute, comme à un oral. Il s\'affichera avec la correction.'), btn));
    }
  }
  if (canSpeak()) card.appendChild(h('div.row', h('button.btn.btn-small', { type: 'button', onclick: () => speak(questionLines(q, `Question ${sess.i + 1}.`)) }, UI.icon('speaker'), 'Réécouter la question')));
  root.appendChild(card);

  if (it.phase === 'ask' || it.phase === 'grading') root.appendChild(answerBox(it, () => gradeMain(it), () => dontKnow(it)));
  else if (it.phase === 'self') root.appendChild(selfBox(it));
  else root.appendChild(correctionBox(it));
  root.appendChild(ui.note);
  // une capacité vient d'arriver (voix, micro, correction) : on redessine seulement si cela change quelque chose
  ui.refresh = () => { if (!root || capSig() === ui.sig) return; if (ui.ta && ui.target) ui.target.answer = ui.ta.value; renderItem(); };
  refreshMic();
  refreshSpeak();
  // nouvelle question : on remonte en haut de la page (pas quand on redessine la même)
  const key = sess.t + ':' + sess.i;
  if (lastShown !== key) { lastShown = key; const main = root.parentNode; if (main) main.scrollTop = 0; }
}

function answerBox(t, submit, idk, isRel) {
  const box = h('div.oral-answer' + (isRel ? '' : '.card'));
  if (t.phase === 'grading') {
    box.appendChild(h('div.oral-mytext', h('div.oral-l', 'Ta réponse'), t.answer));
    box.appendChild(h('p.oral-wait', UI.icon('spark'), 'Claude corrige ta réponse…'));
    return box;
  }
  const ta = h('textarea.oral-text', { rows: 4, spellcheck: 'false', placeholder: canDictate() ? 'Ta réponse s\'écrit ici pendant que tu parles. Tu peux la corriger au clavier.' : 'Écris ta réponse ici, comme tu la dirais à l\'oral.', 'aria-label': 'Ta réponse' });
  ta.value = t.answer || '';
  ta.addEventListener('input', () => { t.answer = ta.value; });
  const partial = h('div.oral-partial', { 'aria-live': 'polite' });
  const send = async () => {
    if (cap.dict && dictState !== 'idle') { try { await cap.dict.stop(); } catch (e) { /* ignoré */ } }
    t.answer = ta.value.trim();
    if (!t.answer) { note('Réponds d\'abord (à voix haute ou au clavier), ou choisis « Je ne sais pas ».'); ta.focus(); return; }
    note('');
    submit();
  };
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } });
  ui.ta = ta; ui.partial = partial; ui.target = t;
  if (canDictate()) {
    ui.mic = h('button.btn.oral-mic', { type: 'button', 'aria-pressed': 'false', onclick: () => toggleMic() }, UI.icon('mic'), h('span', 'Répondre à voix haute'));
    box.appendChild(h('div.oral-microw', ui.mic, h('span.muted.oral-key', 'ou touche Espace')));
  }
  box.appendChild(ta);
  box.appendChild(partial);
  box.appendChild(h('div.row',
    h('button.btn.btn-primary', { type: 'button', onclick: send }, UI.icon('check'), 'Valider ma réponse'),
    idk ? h('button.btn', { type: 'button', onclick: () => { if (cap.dict && dictState !== 'idle') cap.dict.stop().catch(() => {}); idk(); } }, isRel ? 'Passer la relance' : 'Je ne sais pas') : null,
    h('span.muted.oral-key', 'Ctrl + Entrée pour valider')));
  return box;
}

const VERDICT = { juste: ['Juste', 'b-ok'], partiel: ['En partie', 'b-mid'], faux: ['Faux', 'b-ko'] };
function verdictEl(v, s, idk) {
  if (idk) return h('span.badge.b-ko', 'Pas de réponse');
  const [label, cls] = VERDICT[v] || VERDICT.faux;
  return h('span.badge.' + cls, label + (s != null ? ` · ${String(Math.round(s * 100))} %` : ''));
}
// withCode : dans le bilan, où la question n'est pas affichée au-dessus
function refBox(q, open, withCode) {
  const d = h('details.oral-ref', { open: open ? '' : null }, h('summary', 'Réponse attendue'), h('div.md', { html: UI.md(q.answer) }));
  if (q.code && withCode) d.appendChild(codeEl(q));
  return d;
}

function correctionBox(it) {
  const q = it.q;
  const box = h('div.card.oral-corr');
  box.appendChild(h('div.oral-vrow', verdictEl(it.v, it.mode === 'claude' ? it.s : null, it.mode === 'idk'), it.mode === 'self' ? h('span.muted', 'auto-évaluation') : null));
  if (it.answer) box.appendChild(h('div.oral-mytext', h('div.oral-l', 'Ta réponse'), it.answer));
  if (it.fb) box.appendChild(h('div.md.oral-fb', { html: UI.md(it.fb) }));
  if (it.err) box.appendChild(h('p.muted', it.err));
  const relPending = it.rel && it.rel.phase !== 'corr' && !it.rel.skipped;
  if (it.rel) {
    const r = it.rel;
    const rb = h('div.oral-rel', h('div.oral-l', 'Relance de l\'examinateur'), h('div.md.oral-relq', { html: UI.md(r.q) }));
    if (r.phase === 'ask' || r.phase === 'grading') {
      if (!r.skipped) rb.appendChild(answerBox(r, () => gradeRel(it), () => { r.skipped = true; r.phase = 'corr'; finalize(it); renderItem(); }, true));
    } else if (!r.skipped) {
      rb.appendChild(h('div.oral-vrow', verdictEl(r.v, r.s, false)));
      if (r.answer) rb.appendChild(h('div.oral-mytext', h('div.oral-l', 'Ta réponse'), r.answer));
      if (r.fb) rb.appendChild(h('div.md.oral-fb', { html: UI.md(r.fb) }));
    } else rb.appendChild(h('p.muted', 'Relance passée.'));
    box.appendChild(rb);
  }
  // la réponse attendue n'apparaît qu'une fois la relance terminée (sinon elle la donnerait)
  if (!relPending) box.appendChild(refBox(q, it.mode !== 'claude' || it.v !== 'juste'));
  const last = sess.i >= sess.items.length - 1;
  const again = canSpeak() ? h('button.btn', { type: 'button', onclick: () => speakCorrection(it) }, UI.icon('speaker'), 'Réécouter la correction') : null;
  box.appendChild(h('div.row.oral-next',
    h('button.btn.btn-primary', { type: 'button', onclick: () => next() }, last ? 'Voir le bilan' : 'Question suivante', UI.icon('next')),
    again));
  return box;
}
function speakCorrection(it) {
  const lines = [];
  if (it.mode === 'idk') lines.push('Pas de souci. Voici la réponse.', ...sayText(it.q.answer));
  else if (it.mode === 'self') lines.push('Voici la réponse attendue.', ...sayText(it.q.answer));
  else {
    lines.push(...sayText(it.fb));
    if (it.rel && it.rel.phase === 'corr' && !it.rel.skipped && it.rel.fb) lines.push(...sayText(it.rel.fb));
    else if (it.rel && !it.rel.skipped) lines.push('Question de relance.', ...sayText(it.rel.q));
  }
  speak(lines);
}

/* ---------- auto-évaluation (sans Claude) ---------- */
function selfBox(it) {
  const q = it.q;
  const box = h('div.card.oral-corr');
  if (it.answer) box.appendChild(h('div.oral-mytext', h('div.oral-l', 'Ta réponse'), it.answer));
  if (it.err) box.appendChild(h('p.muted', it.err));
  box.appendChild(refBox(q, true));
  const pts = h('ul.oral-points');
  for (const p of q.points) pts.appendChild(h('li', h('label', h('input', { type: 'checkbox' }), ' ', p)));
  box.appendChild(h('div.oral-l', 'Coche les points que tu as donnés :'));
  box.appendChild(pts);
  const choose = (v, s) => { it.v = v; it.s = s; it.mode = 'self'; it.phase = 'corr'; finalize(it); renderItem(); };
  box.appendChild(h('div.row',
    h('button.btn.btn-primary', { type: 'button', onclick: () => choose('juste', 1) }, 'J\'avais juste'),
    h('button.btn', { type: 'button', onclick: () => choose('partiel', 0.5) }, 'En partie'),
    h('button.btn', { type: 'button', onclick: () => choose('faux', 0) }, 'C\'était faux')));
  return box;
}

function dontKnow(it) {
  stopSpeaking();
  it.answer = '';
  it.v = 'faux'; it.s = 0; it.mode = 'idk'; it.phase = 'corr';
  finalize(it);
  renderItem();
  speakCorrection(it);
}

/* ---------- correction par Claude ---------- */
const CONTEXT = (part) => `${part === 'intro' ? `Tu es examinateur à un oral d'introduction aux systèmes (3e année d'école d'ingénieurs ; l'examen final est sur papier ; programme : binaire, complément à deux, flottants IEEE 754, ASCII et UTF-8, hexadécimal, sections mémoire d'un programme C, compilation, assembleur RISC-V dans le simulateur Jupiter, où ecall prend le numéro du service dans a0 et l'argument dans a1, architecture d'un ordinateur, rôle du système d'exploitation).` : `Tu es examinateur à un oral de programmation système en C sous Linux (3e année d'école d'ingénieurs ; l'examen final est sur papier ; programme : processus, ordonnancement, fork, wait, exec, signaux, tubes, mémoire partagée, sémaphores, threads).`} Tu interroges quelqu'un qui prépare cet examen, en français, en tutoyant. Tu ne connais pas son genre : évite les accords au masculin ou au féminin quand tu lui parles.
Sa réponse a été dite à voix haute puis transcrite automatiquement : les symboles sont souvent écrits en toutes lettres ou mal reconnus (« et commercial » pour &, « étoile » pour *, « pourcent d » pour %d, « antislash n » pour \\n, « print f » pour printf, « égal égal » pour ==, « forque » ou « fourche » pour fork, « wait pid » pour waitpid, « sig kill » pour SIGKILL, « f d » pour fd, « p error » pour perror, « point-virgule », homophones, ponctuation absente). Juge le fond, pas la forme ni l'orthographe. Une réponse correcte formulée autrement que la référence est juste.`;
function questionBlock(it) {
  const q = it.q;
  return `${it.seen ? 'Cette notion a déjà été travaillée : sois exigeant sur l\'essentiel.' : 'Ce chapitre n\'a pas encore été étudié : c\'est une découverte. Sois encourageant, valorise une intuition juste, et explique simplement dans ton retour.'}

Question posée :
${q.q}
${q.code ? '\nCode donné avec la question :\n```' + (q.lang || 'c') + '\n' + q.code + '\n```\n' : ''}
Réponse de référence :
${q.answer}

Points attendus :
${q.points.map((p) => '- ' + p).join('\n')}`;
}
function promptMain(it) {
  return `${CONTEXT((chapterOf(it.q) || {}).part)}

${questionBlock(it)}

Réponse donnée (transcription) :
« ${it.answer.slice(0, 4000)} »

Évalue cette réponse. Réponds uniquement avec un objet JSON de cette forme :
{"verdict": "partiel", "score": 0.5, "feedback": "…", "relance": "…"}
- verdict : "juste" (l'essentiel des points attendus, sans erreur), "partiel" (une partie seulement, ou une imprécision), ou "faux" (erreur importante, hors sujet ou vide).
- score : nombre entre 0 et 1, la part des points attendus correctement donnés.
- relance : si le verdict n'est pas "juste", UNE question de relance courte, comme le ferait un examinateur, qui amène vers le point manquant ou erroné sans donner la réponse ; null si le verdict est "juste".
- feedback : 2 à 4 phrases en français, qui s'adressent directement à la personne et seront aussi lues à voix haute : ce qui est juste, puis ce qui manque ou ce qui est faux. S'il y a une relance, ne donne pas encore la réponse au point sur lequel elle porte. S'il n'y en a pas, termine par la bonne réponse en bref. Pas de titre ni de liste ; un mot de code peut être mis entre accents graves.`;
}
function promptRel(it) {
  return `${CONTEXT((chapterOf(it.q) || {}).part)}

${questionBlock(it)}

Première réponse (transcription) :
« ${it.answer.slice(0, 4000)} »

Ton retour : ${it.fb}
Ta question de relance : ${it.rel.q}

Réponse à la relance (transcription) :
« ${it.rel.answer.slice(0, 4000)} »

Évalue la réponse à la relance. Réponds uniquement avec un objet JSON de cette forme :
{"verdict": "juste", "score": 1, "feedback": "…"}
- verdict : "juste", "partiel" ou "faux", pour la réponse à la relance.
- score : nombre entre 0 et 1.
- feedback : 2 à 4 phrases en français, qui s'adressent directement à la personne, lues aussi à voix haute : dis si la relance est réussie, puis donne maintenant la bonne réponse complète à la question de départ, en bref. Pas de titre ni de liste.`;
}
function normGrade(r, withRel) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  let s = Number(r.score);
  if (!isFinite(s)) s = r.verdict === 'juste' ? 1 : r.verdict === 'partiel' ? 0.5 : 0;
  s = Math.max(0, Math.min(1, s));
  let v = String(r.verdict || '').toLowerCase();
  if (!VERDICT[v]) v = s >= 0.8 ? 'juste' : s >= 0.35 ? 'partiel' : 'faux';
  const fb = typeof r.feedback === 'string' ? r.feedback.trim().slice(0, 1500) : '';
  if (!fb) return null;
  let rel = null;
  if (withRel && v !== 'juste') {
    const x = typeof r.relance === 'string' ? r.relance : r.relance && typeof r.relance.q === 'string' ? r.relance.q : null;
    if (x && x.trim()) rel = x.trim().slice(0, 600);
  }
  return { v, s, fb, rel };
}
function sampleError(e) {
  const code = e && e.code;
  if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(code)) {
    off.sample = true;
    return 'La correction par Claude n\'est pas disponible ici : compare toi-même avec la réponse attendue.';
  }
  if (code === 'rate_limited') return 'Claude a reçu trop de demandes pour l\'instant : compare toi-même cette fois-ci, la correction reviendra ensuite.';
  return 'Claude n\'a pas pu corriger cette réponse : compare toi-même avec la réponse attendue.';
}
async function gradeMain(it) {
  stopSpeaking();
  if (!canGrade()) { it.phase = 'self'; it.err = cap.sample === undefined ? 'La correction par Claude n\'est pas encore prête : compare toi-même avec la réponse attendue.' : ''; renderItem(); speakCorrection(Object.assign({}, it, { mode: 'self' })); return; }
  it.phase = 'grading';
  renderItem();
  const c = ctl = new AbortController();
  try {
    const r = await cap.sample.json(promptMain(it), { modelTier: 'quick', cache: false, signal: c.signal });
    if (c.signal.aborted) return;
    const g = normGrade(r, true);
    if (!g) throw { code: 'invalid_json' };
    it.v = g.v; it.s = g.s; it.fb = g.fb; it.mode = 'claude'; it.phase = 'corr';
    if (g.rel) it.rel = { q: g.rel, answer: '', phase: 'ask' };
    else finalize(it);
  } catch (e) {
    if (c.signal.aborted || (e && e.code === 'cancelled')) return;
    it.err = sampleError(e);
    it.phase = 'self';
  } finally { if (ctl === c) ctl = null; }
  if (!isCurrent(it)) return;
  renderItem();
  if (it.phase === 'corr') speakCorrection(it); else speakCorrection(Object.assign({}, it, { mode: 'self' }));
}
async function gradeRel(it) {
  const r = it.rel;
  stopSpeaking();
  if (!canGrade()) { r.phase = 'corr'; r.skipped = true; finalize(it); renderItem(); return; }
  r.phase = 'grading';
  renderItem();
  const c = ctl = new AbortController();
  try {
    const res = await cap.sample.json(promptRel(it), { modelTier: 'quick', cache: false, signal: c.signal });
    if (c.signal.aborted) return;
    const g = normGrade(res, false);
    if (!g) throw { code: 'invalid_json' };
    r.v = g.v; r.s = g.s; r.fb = g.fb; r.phase = 'corr';
    // la relance rattrape la moitié de ce qui manquait
    it.sFinal = it.s + (1 - it.s) * 0.5 * r.s;
  } catch (e) {
    if (c.signal.aborted || (e && e.code === 'cancelled')) return;
    r.phase = 'corr'; r.fb = sampleError(e); r.v = null;
  } finally { if (ctl === c) ctl = null; }
  finalize(it);
  if (!isCurrent(it)) return;
  renderItem();
  if (r.fb) speak(sayText(r.fb));
}
const isCurrent = (it) => !!(root && sess && sess.items[sess.i] === it);

/* ---------- résultat d'une question : maîtrise et historique ---------- */
function finalize(it) {
  if (it.final) return;
  it.final = true;
  const score = it.sFinal != null ? it.sFinal : it.s || 0;
  const o = O();
  o.seen[it.q.id] = Date.now();
  o.sessions = o.sessions || [];
  if (!sess.rec) sess.rec = { t: sess.t, items: [] };
  // (la progression a pu être rechargée depuis la sauvegarde en ligne : la séance est alors rajoutée)
  if (!o.sessions.includes(sess.rec)) { o.sessions.push(sess.rec); if (o.sessions.length > 30) o.sessions.splice(0, o.sessions.length - 30); }
  sess.rec.items.push({ id: it.q.id, v: it.v || 'faux', s: Math.round(score * 100) / 100, seen: it.seen });
  // seules les notions déjà travaillées comptent, et moins qu'un exercice
  if (it.seen) S.recordOral(it.q.id, score, it.q.skills); else S.changed();
}
function next() {
  const it = sess.items[sess.i];
  stopSpeaking();
  if (it.rel && it.rel.phase !== 'corr') it.rel.skipped = true;
  finalize(it);
  if (sess.i >= sess.items.length - 1) { endSession(false); return; }
  sess.i++;
  renderItem();
  speakQuestion(false);
}
function endSession(early) {
  stopSpeaking();
  if (ctl) { ctl.abort(); ctl = null; }
  if (cap.dict && dictState !== 'idle') cap.dict.stop().catch(() => {});
  const it = sess.items[sess.i];
  if (it && it.phase === 'corr') { if (it.rel && it.rel.phase !== 'corr') it.rel.skipped = true; finalize(it); }
  sess.done = true;
  sess.early = early;
  sess.showBilan = true;
  renderBilan();
  speak(bilanLines());
}

/* ---------- bilan ---------- */
function doneItems() { return sess.items.filter((x) => x.final); }
function bilanLines() {
  const items = doneItems();
  if (!items.length) return ['Séance arrêtée avant la première correction.'];
  const tot = items.reduce((a, x) => a + score(x), 0);
  const seen = items.filter((x) => x.seen), fresh = items.filter((x) => !x.seen);
  const lines = [`Séance terminée : ${fmtScore(tot)} sur ${items.length}.`];
  if (seen.length && fresh.length) lines.push(`Sur les notions déjà travaillées : ${fmtScore(seen.reduce((a, x) => a + score(x), 0))} sur ${seen.length}. Sur les nouveautés : ${fmtScore(fresh.reduce((a, x) => a + score(x), 0))} sur ${fresh.length}.`);
  const weak = [...new Set(seen.filter((x) => score(x) < 0.6).map((x) => chapterOf(x.q)).filter(Boolean).map((c) => c.title))];
  if (weak.length) lines.push('À revoir en priorité : ' + weak.join(', ') + '.');
  else if (seen.length) lines.push('Tes notions déjà vues tiennent bien. Bravo !');
  return lines;
}
const score = (x) => (x.sFinal != null ? x.sFinal : x.s || 0);
function renderBilan() {
  if (!root) return;
  UI.clear(root);
  ui = { speak: h('div.oral-speak'), note: h('p.oral-note', { hidden: true }) };
  const items = doneItems();
  root.appendChild(h('div.oral-bar', h('strong', 'Bilan de la séance'), h('span.exam-sp'), ui.speak));
  if (!items.length) {
    root.appendChild(h('p.lead', 'Séance arrêtée avant la première correction : rien n\'a été compté.'));
  } else {
    const tot = items.reduce((a, x) => a + score(x), 0);
    const seen = items.filter((x) => x.seen), fresh = items.filter((x) => !x.seen);
    const sumOf = (l) => fmtScore(l.reduce((a, x) => a + score(x), 0));
    root.appendChild(h('div.card.exam-score',
      h('div.card-t', sess.early ? 'Séance arrêtée en cours de route' : 'Séance terminée'),
      h('div.big', `${fmtScore(tot)} / ${items.length}`),
      h('p.muted', [seen.length ? `Notions déjà travaillées : ${sumOf(seen)} / ${seen.length} (comptées dans ta maîtrise, avec un poids réduit).` : '', fresh.length ? ` Nouveautés : ${sumOf(fresh)} / ${fresh.length} (pour découvrir, sans effet sur ta maîtrise).` : ''].join(''))));
    const list = h('div.oral-blist');
    items.forEach((x) => {
      const ch = chapterOf(x.q);
      const det = h('details.exam-qc',
        h('summary', h('span.oral-bq', verdictEl(x.v, null, x.mode === 'idk'), h('span.badge' + (x.seen ? '.b-ok' : '.b-new'), x.seen ? 'Déjà vu' : 'Nouveau'), h('span.oral-bt', { html: UI.md(x.q.q).replace(/^<p>|<\/p>$/g, '') }), h('span.exam-pts', fmtScore(score(x))))),
        x.answer ? h('div.oral-mytext', h('div.oral-l', 'Ta réponse'), x.answer) : null,
        x.fb ? h('div.md.oral-fb', { html: UI.md(x.fb) }) : null,
        x.rel && !x.rel.skipped && x.rel.fb ? h('div.oral-rel', h('div.oral-l', 'Relance : ' + x.rel.q), h('div.md.oral-fb', { html: UI.md(x.rel.fb) })) : null,
        refBox(x.q, false, true),
        ch ? h('p', h('a', { href: '#c-' + ch.id }, `${UI.chName(ch)} — ${ch.title}`), UI.Content.fiches[ch.id] ? h('span', ' · ', h('a', { href: '#fiche-' + ch.id }, 'fiche de révision')) : null) : null);
      list.appendChild(det);
    });
    root.appendChild(list);
    const weak = [...new Set(seen.filter((x) => score(x) < 0.6).map((x) => chapterOf(x.q)).filter(Boolean))];
    if (weak.length) {
      root.appendChild(h('div.card', h('div.card-t', 'À revoir en priorité'),
        h('ul.plain', weak.map((c) => h('li', h('a', { href: UI.Content.fiches[c.id] ? '#fiche-' + c.id : '#c-' + c.id }, `${UI.chName(c)} — ${c.title}`))))));
    }
    const ahead = [...new Set(fresh.map((x) => chapterOf(x.q)).filter(Boolean))].sort((a, b) => a.num - b.num);
    if (ahead.length) root.appendChild(h('p.muted', 'Les nouveautés de cette séance seront travaillées en détail dans : ' + ahead.map((c) => `${UI.chName(c)} (${c.title})`).join(', ') + '.'));
  }
  root.appendChild(h('div.row',
    h('button.btn.btn-primary', { type: 'button', onclick: () => startSession() }, UI.icon('mic'), 'Nouvelle séance'),
    h('a.btn', { href: '#progression' }, UI.icon('chart'), 'Voir ma progression'),
    canSpeak() ? h('button.btn', { type: 'button', onclick: () => speak(bilanLines()) }, UI.icon('speaker'), 'Réécouter le bilan') : null));
  root.appendChild(ui.note);
  ui.refresh = () => refreshSpeak();
  refreshSpeak();
}

UI.Oral = { page, leave, _test: { chooseQuestions, isSeen, sayInline, normGrade, promptMain, promptRel, state: () => ({ sess, cap, off, ttsState, dictState }) } };

})(typeof globalThis !== 'undefined' ? globalThis : this);
