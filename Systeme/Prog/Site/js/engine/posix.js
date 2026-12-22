/* Révisions Prog Système : moteur « C simulé ».
   posix.js : les appels système et fonctions POSIX du cours (processus, signaux, tubes, mémoire partagée,
   sémaphores, files de messages, threads) : déclarations des en-têtes et mise en œuvre au-dessus de kernel.js. */
(function (G) {
'use strict';
const CC = G.CC;
const P = CC.P, NULLP = CC.NULLP, Trap = CC.Trap, Seg = CC.Seg, K = CC.LDK;
const L = CC.LIBC, E = CC.ERRNO, BLOCK = CC.BLOCK, O = CC.OFLAGS, SA = CC.SA;
const { S, ptr, num, i32, u64n, cstr, setErrno, str, bytes } = CC.libc;
const { LIVE, DEAD } = CC.OBJ;

/* ---------- en-têtes ---------- */
const NULLM = '((void*)0)';
const sigs = {}; for (const [k, v] of Object.entries(CC.SIGNUM)) if (k !== 'SIGSTKFLT') sigs[k] = String(v);
sigs.SIGPOLL = '29'; sigs.SIGRTMIN = '34'; sigs.SIGRTMAX = '64'; sigs.NSIG = '65';
Object.assign(sigs, { SIG_DFL: '((__sighandler_t)0)', SIG_IGN: '((__sighandler_t)1)', SIG_ERR: '((__sighandler_t)-1)', SIG_BLOCK: '0', SIG_UNBLOCK: '1', SIG_SETMASK: '2',
  SA_NOCLDSTOP: '1', SA_NOCLDWAIT: '2', SA_SIGINFO: '4', SA_RESTART: '0x10000000', SA_NODEFER: '0x40000000', SA_RESETHAND: '0x80000000', SA_ONSTACK: '0x08000000',
  sa_handler: '__sigaction_handler.sa_handler', sa_sigaction: '__sigaction_handler.sa_sigaction', CLD_EXITED: '1', CLD_KILLED: '2', CLD_DUMPED: '3', CLD_STOPPED: '5', CLD_CONTINUED: '6', SI_USER: '0' });
const waits = { WNOHANG: '1', WUNTRACED: '2', WCONTINUED: '8',
  WEXITSTATUS: ['s', '(((s) & 0xff00) >> 8)'], WTERMSIG: ['s', '((s) & 0x7f)'], WSTOPSIG: ['s', '(((s) & 0xff00) >> 8)'], WIFEXITED: ['s', '(((s) & 0x7f) == 0)'],
  WIFSIGNALED: ['s', '(((signed char) (((s) & 0x7f) + 1) >> 1) > 0)'], WIFSTOPPED: ['s', '(((s) & 0xff) == 0x7f)'], WIFCONTINUED: ['s', '((s) == 0xffff)'], WCOREDUMP: ['s', '((s) & 0x80)'] };
const modes = { S_IFMT: '0170000', S_IFDIR: '0040000', S_IFCHR: '0020000', S_IFREG: '0100000', S_IFIFO: '0010000', S_IRUSR: '0400', S_IWUSR: '0200', S_IXUSR: '0100', S_IRWXU: '0700',
  S_IRGRP: '040', S_IWGRP: '020', S_IXGRP: '010', S_IRWXG: '070', S_IROTH: '04', S_IWOTH: '02', S_IXOTH: '01', S_IRWXO: '07',
  S_ISDIR: ['m', '(((m) & 0170000) == 0040000)'], S_ISREG: ['m', '(((m) & 0170000) == 0100000)'], S_ISFIFO: ['m', '(((m) & 0170000) == 0010000)'], S_ISCHR: ['m', '(((m) & 0170000) == 0020000)'] };
const stmodes = {}; for (const k of Object.keys(modes)) if (!k.startsWith('S_IS')) stmodes[k] = modes[k];
const ofl = { O_RDONLY: '00', O_WRONLY: '01', O_RDWR: '02', O_ACCMODE: '0003', O_CREAT: '0100', O_EXCL: '0200', O_TRUNC: '01000', O_APPEND: '02000', O_NONBLOCK: '04000', O_CLOEXEC: '02000000',
  F_DUPFD: '0', F_GETFD: '1', F_SETFD: '2', F_GETFL: '3', F_SETFL: '4', FD_CLOEXEC: '1' };
const sysT = ['size_t', 'ssize_t', 'time_t', 'pid_t', 'uid_t', 'gid_t', 'mode_t', 'off_t', 'ino_t', 'dev_t', 'nlink_t', 'clock_t', 'id_t', 'key_t', 'uint', 'ushort', 'ulong'];
const pthT = ['pthread_t', 'pthread_attr_t', 'pthread_mutex_t', 'pthread_mutexattr_t', 'pthread_cond_t', 'pthread_condattr_t', 'pthread_barrier_t', 'pthread_barrierattr_t', 'pthread_once_t', 'pthread_key_t'];
const H = CC.STD_HEADERS;
Object.assign(H['unistd.h'].macros, { STDIN_FILENO: '0', STDOUT_FILENO: '1', STDERR_FILENO: '2', R_OK: '4', W_OK: '2', X_OK: '1', F_OK: '0', SEEK_SET: '0', SEEK_CUR: '1', SEEK_END: '2' });
H['unistd.h'].types = ['size_t', 'ssize_t', 'pid_t', 'uid_t', 'gid_t', 'off_t', 'useconds_t', 'intptr_t'];
H['sys/types.h'].types = sysT;
Object.assign(H['stdio.h'].macros, { _IOFBF: '0', _IOLBF: '1', _IONBF: '2', stdin: 'stdin', stdout: 'stdout', stderr: 'stderr' });
delete H['stdio.h'].macros.stdin; delete H['stdio.h'].macros.stdout; delete H['stdio.h'].macros.stderr;
H['stdio.h'].types = ['size_t', 'FILE', 'ssize_t', 'off_t'];
Object.assign(H['stdlib.h'].macros, waits); H['stdlib.h'].types = ['size_t'].concat(sysT.filter((t) => t !== 'size_t'));
delete H['stdlib.h'].macros.WCONTINUED;
H['time.h'].types = ['size_t', 'time_t', 'clock_t', 'pid_t', 'clockid_t'];
Object.assign(H['time.h'].macros, { CLOCK_REALTIME: '0', CLOCK_MONOTONIC: '1' });
for (const [k, v] of Object.entries(E)) H['errno.h'].macros[k] = String(v);
H['signal.h'] = { macros: Object.assign({}, sigs), types: ['pid_t', 'uid_t', 'sigset_t', 'siginfo_t', 'sig_atomic_t', '__sighandler_t', 'sighandler_t', 'size_t'] };
H['sys/wait.h'] = { macros: Object.assign({}, waits, sigs), types: ['pid_t', 'uid_t', 'id_t', 'sigset_t', 'siginfo_t', '__sighandler_t', 'sighandler_t'] };
// <sys/wait.h> déclare les signaux (SIGCHLD…) mais pas les autres fonctions : la glibc y inclut <signal.h>
H['sys/wait.h'].includes = ['signal.h'];
H['fcntl.h'] = { macros: Object.assign({}, ofl, stmodes, { SEEK_SET: '0', SEEK_CUR: '1', SEEK_END: '2', R_OK: '4', W_OK: '2', X_OK: '1', F_OK: '0' }), types: ['mode_t', 'off_t', 'pid_t'] };
H['sys/stat.h'] = { macros: Object.assign({}, modes), types: ['dev_t', 'gid_t', 'ino_t', 'mode_t', 'nlink_t', 'off_t', 'uid_t', 'time_t'] };
H['sys/mman.h'] = { macros: { PROT_READ: '0x1', PROT_WRITE: '0x2', PROT_EXEC: '0x4', PROT_NONE: '0x0', MAP_SHARED: '0x01', MAP_PRIVATE: '0x02', MAP_FIXED: '0x10', MAP_ANONYMOUS: '0x20', MAP_ANON: '0x20', MAP_FAILED: '((void *) -1)', MS_SYNC: '4', MS_ASYNC: '1' }, types: ['size_t', 'off_t', 'mode_t'] };
H['semaphore.h'] = { macros: { SEM_FAILED: '((sem_t *) 0)', SEM_VALUE_MAX: '(2147483647)' }, types: ['sem_t', 'size_t', 'time_t'], includes: ['sys/types.h'] };
H['pthread.h'] = { macros: { PTHREAD_MUTEX_INITIALIZER: '{ { 0, 0, 0, 0, 0 } }', PTHREAD_COND_INITIALIZER: '{ { 0, 0 } }', PTHREAD_CREATE_JOINABLE: '0', PTHREAD_CREATE_DETACHED: '1', PTHREAD_PROCESS_PRIVATE: '0', PTHREAD_PROCESS_SHARED: '1',
  PTHREAD_MUTEX_NORMAL: '0', PTHREAD_MUTEX_RECURSIVE: '1', PTHREAD_MUTEX_ERRORCHECK: '2', PTHREAD_MUTEX_DEFAULT: '0', PTHREAD_CANCELED: '((void *) -1)', PTHREAD_BARRIER_SERIAL_THREAD: '-1', PTHREAD_ONCE_INIT: '0', NULL: NULLM },
  types: pthT.concat(['size_t', 'pid_t']), includes: ['time.h'] };
H['mqueue.h'] = { macros: {}, types: ['mqd_t', 'size_t', 'ssize_t'], includes: ['sys/types.h', 'fcntl.h'] };
H['sys/time.h'] = { macros: {}, types: ['time_t'] };
// en-tête où trouver chaque nom du système : c'est l'explication à donner quand il manque un #include
const WHERE = CC.SYS_HEADER = { names: {}, types: { sem_t: 'semaphore.h', mqd_t: 'mqueue.h', sigset_t: 'signal.h', siginfo_t: 'signal.h', sig_atomic_t: 'signal.h', sighandler_t: 'signal.h', clockid_t: 'time.h', useconds_t: 'unistd.h' },
  tags: { sigaction: 'signal.h', mq_attr: 'mqueue.h', stat: 'sys/stat.h', timespec: 'time.h', timeval: 'sys/time.h' } };
for (const t of sysT) if (!['size_t', 'time_t', 'clock_t', 'uint', 'ushort', 'ulong'].includes(t)) WHERE.types[t] = 'sys/types.h';
for (const t of pthT) WHERE.types[t] = 'pthread.h';
for (const h of ['signal.h', 'fcntl.h', 'sys/mman.h', 'semaphore.h', 'pthread.h', 'sys/stat.h', 'unistd.h', 'errno.h', 'time.h']) for (const m of Object.keys(H[h].macros)) if (!WHERE.names[m] && m !== 'NULL') WHERE.names[m] = h;
for (const m of Object.keys(waits)) WHERE.names[m] = 'sys/wait.h';

// types définis par ces en-têtes (tailles réelles sur x86-64)
const INTS = CC.HEADER_INTS = { pid_t: 'int', uid_t: 'uint', gid_t: 'uint', mode_t: 'uint', off_t: 'long', ino_t: 'ulong', dev_t: 'ulong', nlink_t: 'ulong', useconds_t: 'uint', id_t: 'uint', key_t: 'int',
  uint: 'uint', ushort: 'ushort', ulong: 'ulong', clockid_t: 'int', sig_atomic_t: 'int', pthread_t: 'ulong', pthread_once_t: 'int', pthread_key_t: 'uint', mqd_t: 'int' };
void INTS;
const TS = 'struct timespec { long tv_sec; long tv_nsec; };';
const SIGT = 'typedef void (*__sighandler_t)(int);\ntypedef void (*sighandler_t)(int);\ntypedef struct { unsigned long __val[16]; } sigset_t;\ntypedef struct { int si_signo; int si_errno; int si_code; int __pad0; int si_pid; unsigned int si_uid; int si_status; int __pad[25]; } siginfo_t;\n' +
  'struct sigaction { union { __sighandler_t sa_handler; void (*sa_sigaction)(int, siginfo_t *, void *); } __sigaction_handler; sigset_t sa_mask; int sa_flags; void (*sa_restorer)(void); };';
const PTH = 'typedef struct { long __opaque[7]; } pthread_attr_t;\ntypedef union { struct { int __lock; unsigned int __count; int __owner; unsigned int __nusers; int __kind; } __data; char __size[40]; long __align; } pthread_mutex_t;\n' +
  'typedef union { char __size[4]; int __align; } pthread_mutexattr_t;\ntypedef union { struct { int __seq; int __w; } __data; char __size[48]; long __align; } pthread_cond_t;\ntypedef union { char __size[4]; int __align; } pthread_condattr_t;\n' +
  'typedef union { char __size[32]; long __align; } pthread_barrier_t;\ntypedef union { char __size[4]; int __align; } pthread_barrierattr_t;';
// déclarations de types, par morceaux : chacun n'est lu qu'une fois même si plusieurs en-têtes en ont besoin
CC.HEADER_TYPES = {
  'signal.h': ['SIGT', 'TS'], 'sys/wait.h': ['SIGT'], 'time.h': ['TS'], 'semaphore.h': ['SEM', 'TS'], 'pthread.h': ['TS', 'PTH'], 'mqueue.h': ['MQ', 'TS'], 'sys/stat.h': ['TS', 'STAT'], 'sys/time.h': ['TV']
};
CC.TYPE_PARTS = { SIGT, TS, PTH,
  SEM: 'typedef union { char __size[32]; long __align; } sem_t;',
  MQ: 'struct mq_attr { long mq_flags; long mq_maxmsg; long mq_msgsize; long mq_curmsgs; long __pad[4]; };',
  STAT: 'struct stat { unsigned long st_dev; unsigned long st_ino; unsigned long st_nlink; unsigned int st_mode; unsigned int st_uid; unsigned int st_gid; int __pad0; unsigned long st_rdev; long st_size; long st_blksize; long st_blocks; long st_atime; long __an; long st_mtime; long __mn; long st_ctime; long __cn; long __res[3]; };',
  TV: 'struct timeval { long tv_sec; long tv_usec; };' };

const D = {
  'stdio.h': ['FILE *fdopen(int fd, const char *mode);', 'int fileno(FILE *stream);', 'int setvbuf(FILE *stream, char *buf, int mode, size_t size);', 'void setbuf(FILE *stream, char *buf);', 'int dprintf(int fd, const char *format, ...);'],
  'string.h': ['char *strsignal(int sig);'],
  'time.h': ['int nanosleep(const struct timespec *req, struct timespec *rem);', 'int clock_gettime(clockid_t clockid, struct timespec *tp);'],
  'unistd.h': ['pid_t fork(void);', 'pid_t getpid(void);', 'pid_t getppid(void);', 'pid_t getpgrp(void);', 'pid_t getpgid(pid_t pid);', 'int setpgid(pid_t pid, pid_t pgid);', 'pid_t setsid(void);', 'uid_t getuid(void);', 'uid_t geteuid(void);', 'gid_t getgid(void);',
    '_Noreturn void _exit(int status);', 'unsigned int sleep(unsigned int seconds);', 'int usleep(useconds_t usec);', 'unsigned int alarm(unsigned int seconds);', 'int pause(void);',
    'int execv(const char *pathname, char *const argv[]);', 'int execvp(const char *file, char *const argv[]);', 'int execve(const char *pathname, char *const argv[], char *const envp[]);',
    'int execl(const char *pathname, const char *arg, ...);', 'int execlp(const char *file, const char *arg, ...);', 'int execle(const char *pathname, const char *arg, ...);',
    'int pipe(int pipefd[2]);', 'ssize_t read(int fd, void *buf, size_t count);', 'ssize_t write(int fd, const void *buf, size_t count);', 'int close(int fd);', 'int dup(int oldfd);', 'int dup2(int oldfd, int newfd);',
    'off_t lseek(int fd, off_t offset, int whence);', 'int ftruncate(int fd, off_t length);', 'int unlink(const char *pathname);', 'int rmdir(const char *pathname);', 'int access(const char *pathname, int mode);',
    'int chdir(const char *path);', 'char *getcwd(char *buf, size_t size);', 'int isatty(int fd);'],
  'sys/wait.h': ['pid_t wait(int *wstatus);', 'pid_t waitpid(pid_t pid, int *wstatus, int options);'],
  'signal.h': ['int kill(pid_t pid, int sig);', 'int raise(int sig);', '__sighandler_t signal(int signum, __sighandler_t handler);', 'int sigaction(int signum, const struct sigaction *act, struct sigaction *oldact);',
    'int sigemptyset(sigset_t *set);', 'int sigfillset(sigset_t *set);', 'int sigaddset(sigset_t *set, int signum);', 'int sigdelset(sigset_t *set, int signum);', 'int sigismember(const sigset_t *set, int signum);',
    'int sigprocmask(int how, const sigset_t *set, sigset_t *oldset);', 'int sigpending(sigset_t *set);', 'int sigsuspend(const sigset_t *mask);', 'int sigwait(const sigset_t *set, int *sig);', 'void psignal(int sig, const char *s);'],
  'fcntl.h': ['int open(const char *pathname, int flags, ...);', 'int creat(const char *pathname, mode_t mode);', 'int fcntl(int fd, int cmd, ...);'],
  'sys/stat.h': ['int mkfifo(const char *pathname, mode_t mode);', 'int mkdir(const char *pathname, mode_t mode);', 'int stat(const char *pathname, struct stat *statbuf);', 'int fstat(int fd, struct stat *statbuf);', 'int chmod(const char *pathname, mode_t mode);', 'mode_t umask(mode_t mask);'],
  'sys/mman.h': ['void *mmap(void *addr, size_t length, int prot, int flags, int fd, off_t offset);', 'int munmap(void *addr, size_t length);', 'int msync(void *addr, size_t length, int flags);', 'int shm_open(const char *name, int oflag, mode_t mode);', 'int shm_unlink(const char *name);'],
  'semaphore.h': ['int sem_init(sem_t *sem, int pshared, unsigned int value);', 'int sem_destroy(sem_t *sem);', 'sem_t *sem_open(const char *name, int oflag, ...);', 'int sem_close(sem_t *sem);', 'int sem_unlink(const char *name);',
    'int sem_wait(sem_t *sem);', 'int sem_trywait(sem_t *sem);', 'int sem_timedwait(sem_t *sem, const struct timespec *abs_timeout);', 'int sem_post(sem_t *sem);', 'int sem_getvalue(sem_t *sem, int *sval);'],
  'mqueue.h': ['mqd_t mq_open(const char *name, int oflag, ...);', 'int mq_close(mqd_t mqdes);', 'int mq_unlink(const char *name);', 'int mq_send(mqd_t mqdes, const char *msg_ptr, size_t msg_len, unsigned int msg_prio);',
    'ssize_t mq_receive(mqd_t mqdes, char *msg_ptr, size_t msg_len, unsigned int *msg_prio);', 'int mq_getattr(mqd_t mqdes, struct mq_attr *attr);', 'int mq_setattr(mqd_t mqdes, const struct mq_attr *newattr, struct mq_attr *oldattr);'],
  'pthread.h': ['int pthread_create(pthread_t *thread, const pthread_attr_t *attr, void *(*start_routine)(void *), void *arg);', 'int pthread_join(pthread_t thread, void **retval);', '_Noreturn void pthread_exit(void *retval);', 'int pthread_detach(pthread_t thread);',
    'pthread_t pthread_self(void);', 'int pthread_equal(pthread_t t1, pthread_t t2);', 'int pthread_cancel(pthread_t thread);', 'int pthread_kill(pthread_t thread, int sig);',
    'int pthread_attr_init(pthread_attr_t *attr);', 'int pthread_attr_destroy(pthread_attr_t *attr);', 'int pthread_attr_setdetachstate(pthread_attr_t *attr, int detachstate);',
    'int pthread_mutex_init(pthread_mutex_t *mutex, const pthread_mutexattr_t *attr);', 'int pthread_mutex_destroy(pthread_mutex_t *mutex);', 'int pthread_mutex_lock(pthread_mutex_t *mutex);', 'int pthread_mutex_trylock(pthread_mutex_t *mutex);', 'int pthread_mutex_unlock(pthread_mutex_t *mutex);',
    'int pthread_mutexattr_init(pthread_mutexattr_t *attr);', 'int pthread_mutexattr_destroy(pthread_mutexattr_t *attr);', 'int pthread_mutexattr_settype(pthread_mutexattr_t *attr, int type);', 'int pthread_mutexattr_setpshared(pthread_mutexattr_t *attr, int pshared);',
    'int pthread_cond_init(pthread_cond_t *cond, const pthread_condattr_t *attr);', 'int pthread_cond_destroy(pthread_cond_t *cond);', 'int pthread_cond_wait(pthread_cond_t *cond, pthread_mutex_t *mutex);', 'int pthread_cond_signal(pthread_cond_t *cond);', 'int pthread_cond_broadcast(pthread_cond_t *cond);',
    'int pthread_barrier_init(pthread_barrier_t *barrier, const pthread_barrierattr_t *attr, unsigned int count);', 'int pthread_barrier_destroy(pthread_barrier_t *barrier);', 'int pthread_barrier_wait(pthread_barrier_t *barrier);'],
  'sys/time.h': ['int gettimeofday(struct timeval *tv, void *tz);']
};
const HD = CC.HEADER_DECLS;
HD['unistd.h'] = '';
const BUILTIN_EXEC = new Set(['execv', 'execvp', 'execve', 'execl', 'execlp', 'execle', '_exit', 'fork']);
for (const [h, l] of Object.entries(D)) {
  HD[h] = (HD[h] ? HD[h] + '\n' : '') + l.join('\n');
  for (const d of l) { const m = /([A-Za-z_][A-Za-z0-9_]*)\s*\(/.exec(d.replace(/\(\*\w+\)/g, '')); CC.LIB_INDEX[m[1]] = { header: h, builtin: BUILTIN_EXEC.has(m[1]), posix: true }; }
}
CC.LIB_INDEX.signal.header = 'signal.h'; CC.LIB_INDEX.pthread_exit.header = 'pthread.h';

/* ---------- outils ---------- */
const sys = (name, fn) => { fn.sys = true; L[name] = fn; };
const fail = (rt, e) => { setErrno(rt, e); return -1; };
const res = (rt, r) => (r < 0 ? fail(rt, -r) : r);
const wr32 = (rt, p, v, ctx) => rt.st(p, K.i32, 4, v, S(rt, ctx));
const path = (rt, v, ctx) => str(cstr(rt, v, ctx));
const isBad = (rt, p) => p.a !== 0 && !rt.segAt(p.a, 1);
void isBad;

/* ---------- processus ---------- */
sys('fork', (rt) => res(rt, rt.k.fork(rt)));
sys('getpid', (rt) => rt.proc.pid);
sys('getppid', (rt) => rt.proc.ppid);
sys('getpgrp', (rt) => rt.proc.pgid);
sys('getpgid', (rt, v) => { const n = i32(v[0]); if (!n) return rt.proc.pgid; const p = rt.k.procs.get(n); return p ? p.pgid : fail(rt, E.ESRCH); });
sys('setpgid', (rt, v) => { const n = i32(v[0]) || rt.proc.pid, p = rt.k.procs.get(n); if (!p) return fail(rt, E.ESRCH); p.pgid = i32(v[1]) || p.pid; return 0; });
sys('setsid', (rt) => { const p = rt.proc; if (p.pgid === p.pid) return fail(rt, E.EPERM); p.sid = p.pgid = p.pid; p.tty = null; return p.pid; });
for (const n of ['getuid', 'geteuid', 'getgid']) sys(n, () => 1000);
sys('_exit', (rt, v, ctx) => { throw new Trap('exit', { code: i32(v[0]) & 255, quick: true, site: ctx.site }); });
function doWait(rt, v0, stP, opt, s, ctx) {
  const r = rt.k.waitpid(rt.proc, v0, opt);
  if (r.wait) return rt.k.wait(rt, s, r.wait);
  if (typeof r === 'number') return res(rt, r);
  if (stP.a !== 0) wr32(rt, stP, r.status, ctx);
  return r.pid;
}
sys('wait', (rt, v, ctx, s) => doWait(rt, -1, ptr(v[0]), 0, s, ctx));
sys('waitpid', (rt, v, ctx, s) => doWait(rt, i32(v[0]), ptr(v[1]), i32(v[2]), s, ctx));
const strArr = (rt, p, ctx) => { const out = []; for (let i = 0; i < 10000; i++) { const q = rt.ld(P(p.a + i * rt.ps, p.o), K.ptr, rt.ps, S(rt, ctx)); if (q.a === 0) return out; out.push(path(rt, q, ctx)); } return out; };
function varArgs(rt, v, ctx, from) {
  // liste d'arguments terminée par NULL : sans NULL, exec* lit des valeurs au hasard sur la pile
  const out = [];
  for (let i = from; i < v.length; i++) { const p = ptr(v[i]); if (p.a === 0) return { args: out, next: i + 1 }; out.push(path(rt, p, ctx)); }
  rt.k.event('execnull', { pid: rt.proc.pid, line: ctx.site.loc.line });
  return { args: null };
}
function doExec(rt, file, args, usePath, env) {
  if (args === null) return fail(rt, E.EFAULT);
  if (!args.length) args = [''];
  return res(rt, rt.k.exec(rt, file, args, usePath, env));
}
sys('execv', (rt, v, ctx) => doExec(rt, path(rt, v[0], ctx), strArr(rt, ptr(v[1]), ctx), false));
sys('execvp', (rt, v, ctx) => doExec(rt, path(rt, v[0], ctx), strArr(rt, ptr(v[1]), ctx), true));
const envOf = (l) => { const e = {}; for (const x of l) { const i = x.indexOf('='); if (i > 0) e[x.slice(0, i)] = x.slice(i + 1); } return e; };
sys('execve', (rt, v, ctx) => doExec(rt, path(rt, v[0], ctx), strArr(rt, ptr(v[1]), ctx), false, ptr(v[2]).a ? envOf(strArr(rt, ptr(v[2]), ctx)) : {}));
sys('execl', (rt, v, ctx) => doExec(rt, path(rt, v[0], ctx), varArgs(rt, v, ctx, 1).args, false));
sys('execlp', (rt, v, ctx) => doExec(rt, path(rt, v[0], ctx), varArgs(rt, v, ctx, 1).args, true));
sys('execle', (rt, v, ctx) => { const a = varArgs(rt, v, ctx, 1), e = a.args && v[a.next] !== undefined ? ptr(v[a.next]) : NULLP; return doExec(rt, path(rt, v[0], ctx), a.args, false, e.a ? envOf(strArr(rt, e, ctx)) : {}); });
sys('system', (rt, v, ctx, s) => {
  const k = rt.k;
  if (!s.p) {
    if (ptr(v[0]).a === 0) return 1;
    s.p = k.spawn(rt.proc, '/usr/bin/sh', ['sh', '-c', path(rt, v[0], ctx)], { exe: { cmd: 'sh' } });
    s.old = new Set(rt.th.mask); rt.th.mask.add(17);
  }
  const r = k.waitpid(rt.proc, s.p.pid, 0);
  if (r.wait) { r.wait.nosig = true; r.wait.desc = 'system() attend la fin de la commande'; return k.wait(rt, s, r.wait); }
  rt.th.mask = s.old; rt.proc.pend.delete(17);
  return typeof r === 'number' ? fail(rt, -r) : r.status;
});
/* ---------- temps ---------- */
function doSleep(rt, s, us, name) {
  const k = rt.k;
  if (s.end === undefined) { s.end = k.clock + us; if (us <= 0) return 0; }
  const left = s.end - k.clock;
  if (left <= 0) return 0;
  if (s.intr) { s.intr = false; return left; }
  s.norestart = true;
  rt.th.wait = { deadline: s.end, desc: name, kind: 'sleep' };
  return BLOCK;
}
sys('sleep', (rt, v, ctx, s) => { const n = num(v[0]) >>> 0, r = doSleep(rt, s, n * 1e6, `sleep(${n}) : dort`); return r === BLOCK ? r : Math.max(0, Math.floor((r - 120) / 1e6)); });
sys('usleep', (rt, v, ctx, s) => { const n = num(v[0]) >>> 0, r = doSleep(rt, s, n, `usleep(${n}) : dort`); return r === BLOCK ? r : r > 0 ? fail(rt, E.EINTR) : 0; });
const tsOf = (rt, p, ctx) => Number(rt.ld(p, K.i64, 8, S(rt, ctx))) * 1e6 + Number(rt.ld(P(p.a + 8, p.o), K.i64, 8, S(rt, ctx))) / 1000;
const putTs = (rt, p, us, ctx) => { rt.st(p, K.i64, 8, Math.floor(us / 1e6), S(rt, ctx)); rt.st(P(p.a + 8, p.o), K.i64, 8, Math.floor((us % 1e6) * 1000), S(rt, ctx)); };
sys('nanosleep', (rt, v, ctx, s) => { const r = doSleep(rt, s, tsOf(rt, ptr(v[0]), ctx), 'nanosleep() : dort'); if (r === BLOCK) return r; if (r > 0) { if (ptr(v[1]).a) putTs(rt, ptr(v[1]), r, ctx); return fail(rt, E.EINTR); } return 0; });
sys('clock_gettime', (rt, v, ctx) => { putTs(rt, ptr(v[1]), (i32(v[0]) === 0 ? rt.k.epoch * 1e6 : 9.2e10) + rt.k.clock, ctx); return 0; });
sys('gettimeofday', (rt, v, ctx) => { const p = ptr(v[0]), us = rt.k.epoch * 1e6 + rt.k.clock; rt.st(p, K.i64, 8, Math.floor(us / 1e6), S(rt, ctx)); rt.st(P(p.a + 8, p.o), K.i64, 8, Math.floor(us % 1e6), S(rt, ctx)); return 0; });
sys('alarm', (rt, v) => { const p = rt.proc, k = rt.k, n = num(v[0]) >>> 0, old = p.alarm === null ? 0 : Math.max(1, Math.round((p.alarm - k.clock) / 1e6)); p.alarm = n ? k.clock + n * 1e6 : null; return old; });
sys('pause', (rt, v, ctx, s) => { s.norestart = true; return rt.k.wait(rt, s, { desc: 'pause() attend un signal', kind: 'pause' }); });

/* ---------- signaux ---------- */
sys('kill', (rt, v) => res(rt, rt.k.kill(rt.proc, i32(v[0]), i32(v[1]))));
sys('raise', (rt, v) => { const s = i32(v[0]); if (s < 0 || s > 64) return fail(rt, E.EINVAL); if (s) rt.k.post(rt.proc, s, { pid: rt.proc.pid, code: -6 }, rt.th); return 0; });
const hOf = (p) => (p.a === 0 ? 'DFL' : p.a === 1 ? 'IGN' : p);
const hPtr = (h) => (h === 'DFL' || !h ? NULLP : h === 'IGN' ? P(1, null) : h);
sys('signal', (rt, v) => {
  const s = i32(v[0]), p = rt.proc, h = hOf(ptr(v[1])), old = p.sig.get(s);
  if (s < 1 || s > 64 || s === 9 || s === 19) { setErrno(rt, E.EINVAL); return P(-1, null); }
  p.sig.set(s, { h, flags: SA.RESTART, mask: new Set() });
  if (h === 'IGN') p.pend.delete(s);
  return hPtr(old && old.h);
});
const readSet = (rt, p, ctx) => { const b = rt.readBytes(p, 8, S(rt, ctx)), r = new Set(); for (let i = 1; i <= 64; i++) if (b[(i - 1) >> 3] >> ((i - 1) & 7) & 1) r.add(i); return r; };
const writeSet = (rt, p, set, ctx) => { const b = new Array(128).fill(0); for (const i of set) b[(i - 1) >> 3] |= 1 << ((i - 1) & 7); rt.writeBytes(p, b, S(rt, ctx)); };
sys('sigaction', (rt, v, ctx) => {
  const s = i32(v[0]), a = ptr(v[1]), old = ptr(v[2]), p = rt.proc, site = S(rt, ctx);
  if (s < 1 || s > 64 || ((s === 9 || s === 19) && a.a !== 0)) return fail(rt, E.EINVAL);
  const cur = p.sig.get(s) || { h: 'DFL', flags: 0, mask: new Set() };
  let nw = null;
  if (a.a !== 0) {
    const h = rt.ld(a, K.ptr, 8, site);
    // sa_mask et sa_flags non initialisés : valeurs quelconques en vrai. On le signale, et on prend 0.
    const seg = rt.segAt(a.a, 152), i = a.a - seg.base;
    let bad = false;
    for (let j = 8; j < 16; j++) if (!seg.init[i + j]) bad = true;
    const badF = !seg.init[i + 136];
    if (bad || badF) rt.memEvent('sigaction', ctx.site, { p: a, n: 152, o: a.o });
    nw = { h: hOf(h), flags: badF ? 0 : seg.dv.getInt32(i + 136, true) >>> 0, mask: bad ? new Set() : readSet(rt, P(a.a + 8, a.o), ctx) };
  }
  if (old.a !== 0) { rt.st(old, K.ptr, 8, hPtr(cur.h), site); writeSet(rt, P(old.a + 8, old.o), cur.mask, ctx); rt.st(P(old.a + 136, old.o), K.i32, 4, cur.flags | 0, site); rt.fill(P(old.a + 140, old.o), 0, 12, site); }
  if (nw) { p.sig.set(s, nw); if (nw.h === 'IGN') p.pend.delete(s); }
  return 0;
});
L.sigemptyset = (rt, v, ctx) => { writeSet(rt, ptr(v[0]), [], ctx); return 0; };
L.sigfillset = (rt, v, ctx) => { writeSet(rt, ptr(v[0]), Array.from({ length: 64 }, (x, i) => i + 1), ctx); return 0; };
const setOp = (f) => (rt, v, ctx) => { const s = i32(v[1]); if (s < 1 || s > 64) return fail(rt, E.EINVAL); const p = ptr(v[0]), set = readSet(rt, p, ctx); const r = f(set, s); if (r !== undefined) return r; writeSet(rt, p, set, ctx); return 0; };
L.sigaddset = setOp((x, s) => { x.add(s); }); L.sigdelset = setOp((x, s) => { x.delete(s); }); L.sigismember = setOp((x, s) => (x.has(s) ? 1 : 0));
sys('sigprocmask', (rt, v, ctx) => {
  const how = i32(v[0]), a = ptr(v[1]), old = ptr(v[2]), th = rt.th;
  if (old.a !== 0) writeSet(rt, old, th.mask, ctx);
  if (a.a === 0) return 0;
  const set = readSet(rt, a, ctx); set.delete(9); set.delete(19);
  if (how === 0) for (const s of set) th.mask.add(s); else if (how === 1) for (const s of set) th.mask.delete(s); else if (how === 2) th.mask = set; else return fail(rt, E.EINVAL);
  return 0;
});
L.pthread_sigmask = L.sigprocmask;
sys('sigpending', (rt, v, ctx) => { writeSet(rt, ptr(v[0]), [...rt.proc.pend.keys(), ...rt.th.pend.keys()].filter((s) => rt.th.mask.has(s)), ctx); return 0; });
sys('sigsuspend', (rt, v, ctx, s) => {
  if (s.intr) { s.intr = false; if (s.oldmask) rt.th.mask = s.oldmask; return fail(rt, E.EINTR); }
  if (!s.oldmask) { s.oldmask = new Set(rt.th.mask); s.norestart = true; rt.th.mask = readSet(rt, ptr(v[0]), ctx); }
  rt.th.wait = { desc: 'sigsuspend() attend un signal', kind: 'pause' };
  return BLOCK;
});
sys('sigwait', (rt, v, ctx, s) => {
  const set = readSet(rt, ptr(v[0]), ctx), p = rt.proc, th = rt.th;
  for (const q of [th.pend, p.pend]) for (const x of q.keys()) if (set.has(x)) { q.delete(x); if (ptr(v[1]).a) wr32(rt, ptr(v[1]), x, ctx); return 0; }
  return rt.k.wait(rt, s, { ready: () => [th.pend, p.pend].some((q) => [...q.keys()].some((x) => set.has(x))), desc: 'sigwait() attend un signal', kind: 'pause' });
});
const libStr = (rt, key, txt) => { if (!rt.libStrings.has(key)) { const b = bytes(txt).concat([0]), o = rt.libAlloc(b.length, { name: key, kind: 'lib' }); rt.lib.u8.set(b, o.base - rt.lib.base); rt.libStrings.set(key, P(o.base, o)); } return rt.libStrings.get(key); };
L.strsignal = (rt, v) => { const s = i32(v[0]); return libStr(rt, 'sig:' + s, CC.SIGTEXT[s] || 'Unknown signal ' + s); };
sys('psignal', (rt, v, ctx) => { const p = ptr(v[1]), m = p.a ? path(rt, p, ctx) + ': ' : ''; rt.k.writeAll(rt, 2, bytes(m + (CC.SIGTEXT[i32(v[0])] || 'Unknown signal ' + i32(v[0])) + '\n')); });

/* ---------- fichiers et tubes ---------- */
sys('pipe', (rt, v, ctx) => { const p = ptr(v[0]), [r, w] = rt.k.pipe(rt.proc), a = rt.k.newFd(rt.proc, r), b = rt.k.newFd(rt.proc, w); if (a < 0 || b < 0) return fail(rt, E.EMFILE); wr32(rt, p, a, ctx); wr32(rt, P(p.a + 4, p.o), b, ctx); rt.k.event('pipe', { pid: rt.proc.pid, id: r.pipe.id, fd: [a, b] }); return 0; });
sys('read', (rt, v, ctx, s) => {
  const fd = i32(v[0]), n = u64n(v[2]), p = ptr(v[1]);
  if (n === 0) return 0;
  const r = rt.k.tryRead(rt, fd, Math.min(n, 0x7ffff000));
  if (r.wait) return rt.k.wait(rt, s, r.wait);
  if (r.err) return fail(rt, r.err);
  if (r.data.length) { if (p.a === 0 || !rt.segAt(p.a, 1)) return fail(rt, E.EFAULT); rt.writeBytes(p, r.data, S(rt, ctx)); }
  return r.data.length;
});
sys('write', (rt, v, ctx, s) => {
  const fd = i32(v[0]), n = u64n(v[2]), p = ptr(v[1]);
  if (s.b === undefined) { if (n && (p.a === 0 || !rt.segAt(p.a, 1))) return fail(rt, E.EFAULT); s.b = n ? rt.readBytes(p, n, S(rt, ctx)) : []; s.done = 0; }
  if (!n) return rt.proc.fds.has(fd) ? 0 : fail(rt, E.EBADF);
  for (;;) {
    const r = rt.k.writeP(rt.proc, fd, s.done ? s.b.slice(s.done) : s.b);
    if (r.wait) { if (s.intr && s.done) { s.intr = false; return s.done; } return rt.k.wait(rt, s, r.wait); }
    if (r < 0) { if (s.done && r === -E.EAGAIN) return s.done; return fail(rt, -r); }
    s.done += r;
    if (s.done >= n) return n;
  }
});
sys('close', (rt, v) => res(rt, rt.k.close(rt, i32(v[0]))));
sys('dup', (rt, v) => { const f = rt.proc.fds.get(i32(v[0])); if (!f) return fail(rt, E.EBADF); rt.k.openEnd(f.of, 1); return res(rt, rt.k.newFd(rt.proc, f.of)); });
sys('dup2', (rt, v) => {
  const a = i32(v[0]), b = i32(v[1]), p = rt.proc, f = p.fds.get(a);
  if (!f || b < 0 || b > 1023) return fail(rt, E.EBADF);
  if (a === b) return b;
  rt.k.openEnd(f.of, 1); f.of.refs++;
  if (p.fds.has(b)) rt.k.closeFd(p, b);
  p.fds.set(b, { of: f.of, ce: false });
  return b;
});
sys('open', (rt, v, ctx, s) => { const fl = i32(v[1]), r = rt.k.open(rt, path(rt, v[0], ctx), fl, v.length > 2 ? num(v[2]) : 0o7000, s); if (r.wait) return rt.k.wait(rt, s, r.wait); return res(rt, r); });
sys('creat', (rt, v, ctx) => res(rt, rt.k.open(rt, path(rt, v[0], ctx), 0x241, num(v[1]), {})));
sys('fcntl', (rt, v) => {
  const f = rt.proc.fds.get(i32(v[0])), a = v.length > 2 ? num(v[2]) : 0;
  if (!f) return fail(rt, E.EBADF);
  switch (i32(v[1])) {
    case 0: rt.k.openEnd(f.of, 1); return res(rt, rt.k.newFd(rt.proc, f.of, false, a));
    case 1: return f.ce ? 1 : 0;
    case 2: f.ce = !!(a & 1); return 0;
    case 3: return f.of.flags & ~0x802c0 & 0xffffff;
    case 4: f.of.flags = (f.of.flags & ~0xc00) | (a & 0xc00); return 0;
  }
  return fail(rt, E.EINVAL);
});
sys('lseek', (rt, v) => res(rt, rt.k.seek(rt, i32(v[0]), num(v[1]), i32(v[2]))));
sys('isatty', (rt, v) => { if (!rt.proc.fds.has(i32(v[0]))) { setErrno(rt, E.EBADF); return 0; } if (rt.k.isatty(rt, i32(v[0]))) return 1; setErrno(rt, E.ENOTTY); return 0; });
sys('mkfifo', (rt, v, ctx) => { const r = rt.k.vfs.create(rt.proc.cwd, path(rt, v[0], ctx), { type: 'fifo', mode: num(v[1]) & ~rt.proc.umask & 0o777 }); return r.err ? fail(rt, r.err) : 0; });
sys('mkdir', (rt, v, ctx) => { const r = rt.k.vfs.create(rt.proc.cwd, path(rt, v[0], ctx), { type: 'dir', mode: num(v[1]) & ~rt.proc.umask & 0o777 }); return r.err ? fail(rt, r.err) : 0; });
sys('unlink', (rt, v, ctx) => { const e = rt.k.vfs.unlink(rt.proc.cwd, path(rt, v[0], ctx)); return e ? fail(rt, e) : 0; });
const rmdir = CC.rmdir = (vfs, cwd, pth) => { const l = vfs.look(cwd, pth); if (l.err) return l.err; if (!l.node) return E.ENOENT; if (l.node.type !== 'dir') return E.ENOTDIR; if (vfs.list(l.path).length) return E.ENOTEMPTY; if (!vfs.may(l.dir, 2)) return E.EACCES; vfs.nodes.delete(l.path); return 0; };
sys('rmdir', (rt, v, ctx) => { const e = rmdir(rt.k.vfs, rt.proc.cwd, path(rt, v[0], ctx)); return e ? fail(rt, e) : 0; });
sys('remove', (rt, v, ctx) => { const pth = path(rt, v[0], ctx); let e = rt.k.vfs.unlink(rt.proc.cwd, pth); if (e === E.EISDIR) e = rmdir(rt.k.vfs, rt.proc.cwd, pth); return e ? fail(rt, e) : 0; });
sys('rename', (rt, v, ctx) => { const f = rt.k.vfs, a = f.look(rt.proc.cwd, path(rt, v[0], ctx)), b = f.look(rt.proc.cwd, path(rt, v[1], ctx)); if (a.err || b.err) return fail(rt, a.err || b.err); if (!a.node) return fail(rt, E.ENOENT); if (!f.may(b.dir, 2)) return fail(rt, E.EACCES); f.nodes.delete(a.path); f.nodes.set(b.path, a.node); return 0; });
sys('access', (rt, v, ctx) => { const l = rt.k.vfs.look(rt.proc.cwd, path(rt, v[0], ctx)), m = i32(v[1]); if (l.err) return fail(rt, l.err); if (!l.node) return fail(rt, E.ENOENT); for (const b of [4, 2, 1]) if ((m & b) && !rt.k.vfs.may(l.node, b)) return fail(rt, E.EACCES); return 0; });
sys('chdir', (rt, v, ctx) => { const l = rt.k.vfs.look(rt.proc.cwd, path(rt, v[0], ctx)); if (l.err || !l.node) return fail(rt, l.err || E.ENOENT); if (l.node.type !== 'dir') return fail(rt, E.ENOTDIR); if (!rt.k.vfs.may(l.node, 1)) return fail(rt, E.EACCES); rt.proc.cwd = l.path; return 0; });
sys('getcwd', (rt, v, ctx) => { let p = ptr(v[0]); const b = bytes(rt.proc.cwd).concat([0]); if (p.a === 0) p = rt.malloc(b.length, ctx.site, 'getcwd'); else if (u64n(v[1]) < b.length) { setErrno(rt, E.ERANGE); return NULLP; } rt.writeBytes(p, b, S(rt, ctx)); return p; });
sys('umask', (rt, v) => { const o = rt.proc.umask; rt.proc.umask = num(v[0]) & 0o777; return o; });
sys('chmod', (rt, v, ctx) => { const l = rt.k.vfs.look(rt.proc.cwd, path(rt, v[0], ctx)); if (l.err || !l.node) return fail(rt, l.err || E.ENOENT); if (l.node.uid !== 1000) return fail(rt, E.EPERM); l.node.mode = num(v[1]) & 0o7777; return 0; });
sys('ftruncate', (rt, v) => {
  const f = rt.proc.fds.get(i32(v[0])), n = num(v[1]);
  if (!f) return fail(rt, E.EBADF);
  if (f.of.type !== 'file' || !f.of.canW || n < 0) return fail(rt, E.EINVAL);
  const nd = f.of.node;
  if (nd.shm || nd.buf) CC.setSize(nd, n);
  else { nd.data.length = Math.min(nd.data.length, n); while (nd.data.length < n) nd.data.push(0); }
  return 0;
});
const size = (n) => (n.buf ? n.buf.length : n.data ? n.data.length : n.size || (n.type === 'dir' ? 4096 : 0));
const TYPE = { dir: 0o040000, fifo: 0o010000, file: 0o100000, null: 0o020000, tty: 0o020000 };
function putStat(rt, p, n, ctx) {
  const b = new Uint8Array(144), d = new DataView(b.buffer), u = (o, x) => d.setBigInt64(o, BigInt(x), true);
  u(0, 66306); u(8, n.ino); u(16, n.type === 'dir' ? 2 : 1); d.setUint32(24, TYPE[n.type] | n.mode, true); d.setUint32(28, n.uid, true); d.setUint32(32, n.uid, true);
  u(48, size(n)); u(56, 4096); u(64, Math.ceil(size(n) / 4096) * 8); u(72, n.mtime); u(88, n.mtime); u(104, n.mtime);
  rt.writeBytes(p, Array.from(b), S(rt, ctx));
}
sys('stat', (rt, v, ctx) => { const l = rt.k.vfs.look(rt.proc.cwd, path(rt, v[0], ctx)); if (l.err || !l.node) return fail(rt, l.err || E.ENOENT); putStat(rt, ptr(v[1]), l.node, ctx); return 0; });
sys('fstat', (rt, v, ctx) => { const f = rt.proc.fds.get(i32(v[0])); if (!f) return fail(rt, E.EBADF); putStat(rt, ptr(v[1]), f.of.node || { ino: 5, type: f.of.type === 'pipe' ? 'fifo' : 'tty', mode: 0o600, uid: 1000, mtime: 0, data: [] }, ctx); return 0; });

/* ---------- mémoire partagée ---------- */
const NOPROV = { size: 0, get() { return undefined; }, set() {}, delete() {}, has() { return false; }, keys() { return []; }, [Symbol.iterator]: function* () { /* rien */ } };
function mapSeg(rt, len, seg, name) {
  if (!rt.mmapTop) rt.mmapTop = rt.libBase - 0x2000000;
  const pg = Math.ceil(len / 4096) * 4096;
  rt.mmapTop -= pg + 0x1000;
  seg.base = rt.mmapTop; seg.end = seg.base + seg.size;
  rt.segs.push(seg);
  const end = seg.node ? Math.min(seg.end, seg.base + pages(seg.node.buf.length)) : seg.end;
  const o = rt.addStatic({ id: ++rt.objId, kind: 'mmap', base: seg.base, size: seg.size, end, seg, st: LIVE, name, len, hidden: true, shared: seg.shared });
  if (seg.node) seg.obj = o;
  return P(seg.base, o);
}
// contenu d'un fichier projeté : un seul tampon pour toute sa vie, même si ftruncate change sa taille
const pages = (n) => Math.ceil(n / 4096) * 4096;
function bufOf(nd, need) {
  const src = nd.buf || nd.data || [];
  if (!nd.master || nd.master.size < need) {
    const g = new Seg('mmap', 0, Math.max(65536, pages(need), pages(src.length))); g.init.fill(1); g.u8.set(src);
    nd.master = g; nd.buf = g.u8.subarray(0, src.length);
  }
  return nd.master;
}
CC.setSize = (nd, n) => { const m = bufOf(nd, n), old = nd.buf.length; if (n < old) m.u8.fill(0, n, old); nd.buf = m.u8.subarray(0, n); };
// plusieurs processus qui projettent le même objet voient la même mémoire
function nodeSeg(nd, len) {
  const m = bufOf(nd, pages(len)), g = new Seg('mmap', 0, 0);
  g.size = Math.max(4096, pages(len)); g.u8 = m.u8; g.init = m.init; g.dv = m.dv; g.prov = NOPROV; g.shared = true; g.key = m; g.node = nd;
  return g;
}
sys('mmap', (rt, v, ctx) => {
  const len = u64n(v[1]), prot = i32(v[2]), fl = i32(v[3]), fd = i32(v[4]), off = num(v[5]);
  const bad = (e) => { setErrno(rt, e); return P(-1, null); };
  if (!len || !(fl & 3) || off % 4096) return bad(E.EINVAL);
  const shared = !!(fl & 1);
  let seg;
  if (fl & 0x20) { seg = new Seg('mmap', 0, Math.ceil(len / 4096) * 4096); seg.init.fill(1); if (shared) { seg.shared = true; seg.prov = NOPROV; seg.key = seg; } } else {
    const f = rt.proc.fds.get(fd);
    if (!f) return bad(E.EBADF);
    if (f.of.type !== 'file') return bad(E.ENODEV);
    if (!f.of.canR || (shared && (prot & 2) && !f.of.canW)) return bad(E.EACCES);
    const nd = f.of.node;
    if (shared) seg = nodeSeg(nd, len);
    else { seg = new Seg('mmap', 0, Math.ceil(len / 4096) * 4096); seg.init.fill(1); const src = nd.buf || nd.data; for (let i = 0; i < Math.min(src.length, seg.size); i++) seg.u8[i] = src[i]; }
    if (shared && !nd.buf.length) rt.k.event('mmapvide', { pid: rt.proc.pid, line: ctx.site.loc.line });
    seg.file = f.of.path;
  }
  seg.ro = !(prot & 2);
  seg.noacc = !prot;
  const p = mapSeg(rt, len, seg, seg.file ? 'projection de ' + seg.file : shared ? 'mémoire partagée' : 'mmap privé');
  rt.k.event('mmap', { pid: rt.proc.pid, shared, len });
  return p;
});
function unmap(rt, a) {
  const g = rt.segs.find((x) => x.name === 'mmap' && x.base === a);
  if (!g) return false;
  rt.segs = rt.segs.filter((x) => x !== g);
  for (const o of rt.statics) if (o.seg === g) o.st = DEAD;
  return true;
}
sys('munmap', (rt, v) => { const a = ptr(v[0]).a; if (a % 4096 || !u64n(v[1])) return fail(rt, E.EINVAL); unmap(rt, a); return 0; });
sys('msync', () => 0);
const shmName = (n) => (/^\/[^/]+$/.test(n) ? '/dev/shm' + n : /^[^/]+$/.test(n) ? '/dev/shm/' + n : null);
sys('shm_open', (rt, v, ctx) => {
  const pth = shmName(path(rt, v[0], ctx)), fl = i32(v[1]);
  if (!pth) return fail(rt, E.EINVAL);
  const had = rt.k.vfs.get(pth), fd = rt.k.open(rt, pth, fl | O.CLOEXEC, num(v[2]), {});
  if (fd < 0) return fail(rt, -fd);
  if (!had) { const n = rt.k.vfs.get(pth); n.shm = true; n.buf = new Uint8Array(0); }
  return fd;
});
const shmUnlink = (rt, pth) => { if (!pth) return E.EINVAL; const e = rt.k.vfs.unlink('/', pth); return e; };
sys('shm_unlink', (rt, v, ctx) => { const e = shmUnlink(rt, shmName(path(rt, v[0], ctx))); return e ? fail(rt, e) : 0; });

/* ---------- objets de synchronisation : leur état est dans la mémoire du programme ---------- */
// « clé » d'une case mémoire, la même pour tous les processus qui la partagent
let keyId = 0;
const keyOf = (rt, p) => { const g = rt.segAt(p.a, 4); if (!g) return null; const m = g.key || g; if (!m.kid) m.kid = ++keyId; return (g.shared ? 's' : 'p' + rt.proc.pid + ':') + m.kid + ':' + (p.a - g.base); };
const cell = (rt, p, ctx, n) => { const g = rt.access(p, n || 4, S(rt, ctx), true); return { g, i: p.a - g.base, get v() { return g.dv.getInt32(p.a - g.base, true); }, set v(x) { g.dv.setInt32(p.a - g.base, x, true); g.init.fill(1, p.a - g.base, p.a - g.base + 4); }, at(o) { return g.dv.getInt32(p.a - g.base + o, true); }, put(o, x) { g.dv.setInt32(p.a - g.base + o, x, true); g.init.fill(1, p.a - g.base + o, p.a - g.base + o + 4); } }; };
const semMark = 0x5e3a;
function semCell(rt, v, ctx) {
  const p = ptr(v), c = cell(rt, p, ctx, 32);
  if (c.at(8) !== semMark) rt.memEvent('seminit', ctx.site, { p, n: 32, o: p.o });
  return c;
}
const semLabel = (rt, p) => { const o = p.o || rt.findObj(p.a); return o && o.name && o.name !== 'mémoire partagée' ? ' ' + o.name : ''; };
sys('sem_init', (rt, v, ctx) => {
  const p = ptr(v[0]), n = num(v[2]) >>> 0;
  if (n > 2147483647) return fail(rt, E.EINVAL);
  rt.fill(p, 0, 32, S(rt, ctx));
  const c = cell(rt, p, ctx, 32); c.v = n; c.put(8, semMark); c.put(12, i32(v[1]));
  if (i32(v[1]) && !c.g.shared) rt.memEvent('semshared', ctx.site, { p, n: 32, o: p.o || rt.findObj(p.a) });
  return 0;
});
sys('sem_destroy', (rt, v, ctx) => { cell(rt, ptr(v[0]), ctx, 32).put(8, 0); return 0; });
sys('sem_wait', (rt, v, ctx, s) => { const p = ptr(v[0]), c = semCell(rt, p, ctx); if (c.v > 0) { c.v = c.v - 1; return 0; } return rt.k.wait(rt, s, { ready: () => c.v > 0, desc: `sem_wait() : le sémaphore${semLabel(rt, p)} est à 0`, kind: 'sem', key: keyOf(rt, p) }); });
sys('sem_trywait', (rt, v, ctx) => { const c = semCell(rt, v[0], ctx); if (c.v > 0) { c.v = c.v - 1; return 0; } return fail(rt, E.EAGAIN); });
sys('sem_timedwait', (rt, v, ctx, s) => {
  const p = ptr(v[0]), c = semCell(rt, p, ctx), k = rt.k;
  if (c.v > 0) { c.v = c.v - 1; return 0; }
  if (s.end === undefined) s.end = tsOf(rt, ptr(v[1]), ctx) - k.epoch * 1e6;
  if (k.clock >= s.end) return fail(rt, E.ETIMEDOUT);
  return k.wait(rt, s, { ready: () => c.v > 0, deadline: s.end, desc: 'sem_timedwait() attend', kind: 'sem', norestart: true });
});
sys('sem_post', (rt, v, ctx) => { const c = semCell(rt, v[0], ctx); if (c.v === 2147483647) return fail(rt, E.EOVERFLOW); c.v = c.v + 1; return 0; });
sys('sem_getvalue', (rt, v, ctx) => { wr32(rt, ptr(v[1]), semCell(rt, v[0], ctx).v, ctx); return 0; });
const semName = (n) => { const m = /^\/?([^/]+)$/.exec(n); return m ? '/dev/shm/sem.' + m[1] : null; };
sys('sem_open', (rt, v, ctx) => {
  const pth = semName(path(rt, v[0], ctx)), fl = i32(v[1]);
  const bad = (e) => { setErrno(rt, e); return NULLP; };
  if (!pth) return bad(E.EINVAL);
  if (!rt.semNames) rt.semNames = new Map();
  let nd = rt.k.vfs.get(pth);
  if (nd && (fl & O.CREAT) && (fl & O.EXCL)) return bad(E.EEXIST);
  if (!nd) {
    if (!(fl & O.CREAT)) return bad(E.ENOENT);
    nd = rt.k.vfs.create('/', pth, { mode: num(v[2]) & ~rt.proc.umask }).node;
    nd.buf = new Uint8Array(32); const d = new DataView(nd.buf.buffer); d.setInt32(0, num(v[3]) | 0, true); d.setInt32(8, semMark, true); d.setInt32(12, 1, true); nd.shm = true;
  }
  if (rt.semNames.has(pth) && rt.semNames.get(pth).nd === nd) return rt.semNames.get(pth);
  const p = mapSeg(rt, 32, nodeSeg(nd, 32), 'sémaphore ' + basename(pth).slice(4)); p.nd = nd;
  rt.semNames.set(pth, p);
  return p;
});
const basename = (p) => p.slice(p.lastIndexOf('/') + 1);
sys('sem_close', (rt, v) => { const a = ptr(v[0]).a; if (!unmap(rt, a)) return fail(rt, E.EINVAL); for (const [n, p] of rt.semNames || []) if (p.a === a) rt.semNames.delete(n); return 0; });
sys('sem_unlink', (rt, v, ctx) => { const e = shmUnlink(rt, semName(path(rt, v[0], ctx))); return e ? fail(rt, e) : 0; });

/* ---------- files de messages ---------- */
const mqOf = (rt, v) => { const f = rt.proc.fds.get(i32(v)); return f && f.of.type === 'mq' ? f.of : null; };
sys('mq_open', (rt, v, ctx) => {
  const n = path(rt, v[0], ctx), fl = i32(v[1]), k = rt.k;
  if (!/^\/[^/]+$/.test(n)) return fail(rt, n[0] === '/' ? E.EACCES : E.EINVAL);
  let q = k.mqs.get(n);
  if (q && (fl & O.CREAT) && (fl & O.EXCL)) return fail(rt, E.EEXIST);
  if (!q) {
    if (!(fl & O.CREAT)) return fail(rt, E.ENOENT);
    q = { name: n, max: 10, size: 8192, msgs: [], links: 1 };
    const a = v.length > 3 ? ptr(v[3]) : NULLP;
    if (a.a !== 0) { const g = (o) => Number(rt.ld(P(a.a + o, a.o), K.i64, 8, S(rt, ctx))); q.max = g(8); q.size = g(16); if (q.max <= 0 || q.size <= 0 || q.max > 10 || q.size > 8192) return fail(rt, E.EINVAL); }
    k.mqs.set(n, q);
  }
  return res(rt, k.newFd(rt.proc, new CC.Ofd('mq', fl, { mq: q }), true));
});
sys('mq_close', (rt, v) => (mqOf(rt, v[0]) ? res(rt, rt.k.close(rt, i32(v[0]))) : fail(rt, E.EBADF)));
sys('mq_unlink', (rt, v, ctx) => (rt.k.mqs.delete(path(rt, v[0], ctx)) ? 0 : fail(rt, E.ENOENT)));
sys('mq_send', (rt, v, ctx, s) => {
  const of = mqOf(rt, v[0]), n = u64n(v[2]);
  if (!of || !of.canW) return fail(rt, E.EBADF);
  const q = of.mq;
  if (n > q.size) return fail(rt, E.EMSGSIZE);
  if (q.msgs.length >= q.max) { if (of.flags & O.NONBLOCK) return fail(rt, E.EAGAIN); return rt.k.wait(rt, s, { ready: () => q.msgs.length < q.max, desc: 'mq_send() attend : la file de messages est pleine', kind: 'mq' }); }
  const pr = num(v[3]) >>> 0, m = { b: n ? rt.readBytes(ptr(v[1]), n, S(rt, ctx)) : [], pr };
  let i = q.msgs.length; while (i > 0 && q.msgs[i - 1].pr < pr) i--;
  q.msgs.splice(i, 0, m);
  return 0;
});
sys('mq_receive', (rt, v, ctx, s) => {
  const of = mqOf(rt, v[0]);
  if (!of || !of.canR) return fail(rt, E.EBADF);
  const q = of.mq;
  if (u64n(v[2]) < q.size) return fail(rt, E.EMSGSIZE);
  if (!q.msgs.length) { if (of.flags & O.NONBLOCK) return fail(rt, E.EAGAIN); return rt.k.wait(rt, s, { ready: () => q.msgs.length > 0, desc: 'mq_receive() attend un message', kind: 'mq' }); }
  const m = q.msgs.shift();
  rt.writeBytes(ptr(v[1]), m.b, S(rt, ctx));
  if (v.length > 3 && ptr(v[3]).a) rt.st(ptr(v[3]), K.u32, 4, m.pr, S(rt, ctx));
  return m.b.length;
});
const putAttr = (rt, p, of, ctx) => { [of.flags & O.NONBLOCK, of.mq.max, of.mq.size, of.mq.msgs.length].forEach((x, i) => rt.st(P(p.a + 8 * i, p.o), K.i64, 8, x, S(rt, ctx))); };
sys('mq_getattr', (rt, v, ctx) => { const of = mqOf(rt, v[0]); if (!of) return fail(rt, E.EBADF); putAttr(rt, ptr(v[1]), of, ctx); return 0; });
sys('mq_setattr', (rt, v, ctx) => { const of = mqOf(rt, v[0]); if (!of) return fail(rt, E.EBADF); if (ptr(v[2]).a) putAttr(rt, ptr(v[2]), of, ctx); const f = Number(rt.ld(ptr(v[1]), K.i64, 8, S(rt, ctx))); of.flags = (of.flags & ~O.NONBLOCK) | (f & O.NONBLOCK); return 0; });

/* ---------- threads ---------- */
const thOf = (rt, v) => rt.proc.threads.find((t) => t.id === u64n(v) || (t.n === 0 && u64n(v) === mainId(rt)));
const mainId = (rt) => rt.libBase - 0x28c0;
const selfId = (rt, th) => (th.n === 0 ? mainId(rt) : th.id);
sys('pthread_create', (rt, v, ctx) => {
  const k = rt.k, p = rt.proc, fp = ptr(v[2]), fo = rt.funcAt(fp), n = p.nextTid;
  if (p.threads.filter((t) => t.state !== 'end').length > 300) return E.EAGAIN;
  if (!fo) { /* plantera au démarrage du fil */ }
  const top = rt.libBase - 0x1000000 - n * 0x801000;
  const st = new Seg('pile du thread', top - 0x10000, 0x10000, { max: 8 << 20 }); st.kind = 'stack';
  rt.segs.push(st);
  const id = top - 0x940;
  const th = k.thread(p, { frames: [], stack: st, sp: top - 0x1000, mask: new Set(rt.th.mask), id, start: fp, arg: v[3] });
  if (ptr(v[1]).a) th.detached = rt.segAt(ptr(v[1]).a, 8).dv.getInt32(ptr(v[1]).a - rt.segAt(ptr(v[1]).a, 8).base, true) === 1;
  rt.st(ptr(v[0]), K.u64, 8, id, S(rt, ctx));
  k.event('thread', { pid: p.pid, tid: th.n });
  // premier cadre du nouveau fil
  const cur = rt.th; k.save(rt, cur); cur.frames = rt.frames;
  k.switchTo(rt, th);
  try { if (!fo) throw new Trap('segv', { why: 'callbad', addr: fp.a, site: ctx.site, stack: [] }); const F = rt.enter(fo.rec, [v[3]], ctx.site); F.onRet = { k: 'thread' }; k.save(rt, th); } finally { k.switchTo(rt, cur); }
  if (k.sched === 'fils') { cur.yieldFor = 900; } else th.readyAt = k.clock + (k.sched === 'hasard' ? k.rnd() * 600 : 60 + k.rnd() * 90);
  return 0;
});
sys('pthread_join', (rt, v, ctx, s) => {
  const t = thOf(rt, v[0]);
  if (!t) return E.ESRCH;
  if (t === rt.th) return E.EDEADLK;
  if (t.detached) return E.EINVAL;
  if (t.state !== 'end') return rt.k.wait(rt, s, { ready: () => t.state === 'end', desc: `pthread_join() attend la fin du thread ${t.n}`, kind: 'join', th: t });
  if (t.joined) return E.ESRCH;
  t.joined = true;
  if (ptr(v[1]).a) rt.st(ptr(v[1]), K.ptr, rt.ps, t.canceled ? P(-1, null) : ptr(t.val), S(rt, ctx));
  return 0;
});
sys('pthread_exit', (rt, v) => { if (rt.th.n === 0) { rt.th.val = v[0]; } rt.k.endThread(rt, v[0]); });
sys('pthread_detach', (rt, v) => { const t = thOf(rt, v[0]); if (!t) return E.ESRCH; if (t.detached) return E.EINVAL; t.detached = true; return 0; });
sys('pthread_self', (rt) => selfId(rt, rt.th));
L.pthread_equal = (rt, v) => (u64n(v[0]) === u64n(v[1]) ? 1 : 0);
sys('pthread_cancel', (rt, v) => { const t = thOf(rt, v[0]); if (!t || t.state === 'end') return E.ESRCH; t.canceled = true; t.state = 'end'; rt.k.unqueue(t); return 0; });
sys('pthread_kill', (rt, v) => { const t = thOf(rt, v[0]); if (!t) return E.ESRCH; const s = i32(v[1]); if (s) rt.k.post(rt.proc, s, { pid: rt.proc.pid, code: -6 }, t); return 0; });
const zero = (n) => (rt, v, ctx) => { rt.fill(ptr(v[0]), 0, n, S(rt, ctx)); return 0; };
L.pthread_attr_init = zero(56); L.pthread_attr_destroy = () => 0; L.pthread_mutexattr_init = zero(4); L.pthread_mutexattr_destroy = () => 0;
L.pthread_attr_setdetachstate = (rt, v, ctx) => { const x = i32(v[1]); if (x !== 0 && x !== 1) return E.EINVAL; wr32(rt, ptr(v[0]), x, ctx); return 0; };
L.pthread_mutexattr_settype = (rt, v, ctx) => { const x = i32(v[1]); if (x < 0 || x > 3) return E.EINVAL; const c = cell(rt, ptr(v[0]), ctx); c.v = (c.v & ~15) | x; return 0; };
L.pthread_mutexattr_setpshared = (rt, v, ctx) => { const c = cell(rt, ptr(v[0]), ctx); c.v = (c.v & 15) | (i32(v[1]) ? 16 : 0); return 0; };
// mutex : __lock en 0, __count en 4, __owner en 8, __kind en 16
sys('pthread_mutex_init', (rt, v, ctx) => { const p = ptr(v[0]); rt.fill(p, 0, 40, S(rt, ctx)); if (ptr(v[1]).a) cell(rt, p, ctx, 40).put(16, cell(rt, ptr(v[1]), ctx).v & 15); return 0; });
sys('pthread_mutex_destroy', (rt, v, ctx) => (cell(rt, ptr(v[0]), ctx, 40).v ? E.EBUSY : 0));
function lock(rt, p, ctx, s) {
  const c = cell(rt, p, ctx, 40), me = rt.th.tid, kind = c.at(16);
  if (!c.v) { c.v = 1; c.put(8, me); c.put(4, 1); return 0; }
  if (c.at(8) === me) { if (kind === 1) { c.put(4, c.at(4) + 1); return 0; } if (kind === 2) return E.EDEADLK; }
  rt.th.wait = { ready: () => !c.v, desc: `pthread_mutex_lock() : le mutex${semLabel(rt, p)} est pris` + (c.at(8) === me ? ' par ce même thread (interblocage !)' : ''), kind: 'mutex', nosig: true, key: keyOf(rt, p), owner: c.at(8) };
  return BLOCK;
}
sys('pthread_mutex_lock', (rt, v, ctx, s) => lock(rt, ptr(v[0]), ctx, s));
sys('pthread_mutex_trylock', (rt, v, ctx) => { const c = cell(rt, ptr(v[0]), ctx, 40); if (c.v && !(c.at(16) === 1 && c.at(8) === rt.th.tid)) return E.EBUSY; return lock(rt, ptr(v[0]), ctx); });
function unlock(rt, p, ctx) {
  const c = cell(rt, p, ctx, 40), kind = c.at(16);
  if (kind && c.at(8) !== rt.th.tid) return E.EPERM;
  if (!c.v || c.at(8) !== rt.th.tid) rt.memEvent('mutex', ctx.site, { p, n: 40, o: p.o, value: c.v ? 'autre' : 'libre' });
  if (kind === 1 && c.at(4) > 1) { c.put(4, c.at(4) - 1); return 0; }
  c.v = 0; c.put(8, 0); c.put(4, 0);
  return 0;
}
sys('pthread_mutex_unlock', (rt, v, ctx) => unlock(rt, ptr(v[0]), ctx));
const condOf = (rt, p) => { const k = keyOf(rt, p); let q = rt.k.conds.get(k); if (!q) rt.k.conds.set(k, q = []); return q; };
sys('pthread_cond_init', (rt, v, ctx) => { rt.fill(ptr(v[0]), 0, 48, S(rt, ctx)); return 0; });
sys('pthread_cond_destroy', () => 0);
sys('pthread_cond_wait', (rt, v, ctx, s) => {
  const c = ptr(v[0]), m = ptr(v[1]);
  if (!s.w) { rt.access(c, 48, S(rt, ctx), true); s.w = { go: false }; condOf(rt, c).push(s.w); unlock(rt, m, ctx); }
  if (!s.w.go) { rt.th.wait = { ready: () => s.w.go, desc: 'pthread_cond_wait() attend un signal sur la condition', kind: 'cond', nosig: true }; return BLOCK; }
  return lock(rt, m, ctx, s);
});
sys('pthread_cond_signal', (rt, v) => { const w = condOf(rt, ptr(v[0])).shift(); if (w) w.go = true; return 0; });
sys('pthread_cond_broadcast', (rt, v) => { const q = condOf(rt, ptr(v[0])); for (const w of q) w.go = true; q.length = 0; return 0; });
sys('pthread_barrier_init', (rt, v, ctx) => { const n = num(v[2]) >>> 0; if (!n) return E.EINVAL; rt.fill(ptr(v[0]), 0, 32, S(rt, ctx)); rt.k.bars.set(keyOf(rt, ptr(v[0])), { n, w: [] }); return 0; });
sys('pthread_barrier_destroy', () => 0);
sys('pthread_barrier_wait', (rt, v, ctx, s) => {
  const b = rt.k.bars.get(keyOf(rt, ptr(v[0])));
  if (!b) return E.EINVAL;
  if (s.w) { if (s.w.go) return 0; } else {
    if (b.w.length + 1 >= b.n) { for (const w of b.w) w.go = true; b.w = []; return -1; }
    s.w = { go: false }; b.w.push(s.w);
  }
  const w = s.w;
  rt.th.wait = { ready: () => w.go, desc: `pthread_barrier_wait() attend les autres (il faut être ${b.n})`, kind: 'barrier', nosig: true };
  return BLOCK;
});

})(typeof globalThis !== 'undefined' ? globalThis : this);
