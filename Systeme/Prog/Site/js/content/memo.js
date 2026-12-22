/* Révisions Systèmes : aide-mémoire de Prog (prototype, en-têtes, valeur de retour) ; celui d'Intro est dans memo-intro.js. */
(function (G) {
'use strict';
G.CONTENT_MEMO = [
  { id: 'fork', for: ['proc', 'fork', 'wait', 'exec'], title: 'Processus et fork', inc: ['unistd.h', 'sys/types.h'], rows: [
    ['pid_t fork(void);', 'Crée un fils. Renvoie **0 dans le fils**, le **PID du fils dans le père**, **-1** en cas d\'erreur.'],
    ['pid_t getpid(void);', 'Mon PID. `getppid()` : le PID de mon père.'],
    ['unsigned int sleep(unsigned int secondes);', 'Dort. Renvoie les secondes restantes si un signal l\'a réveillé.'],
    ['void exit(int code);', '`<stdlib.h>`. Termine le processus avec ce code (0 à 255 ; 0 = tout va bien).']
  ] },
  { id: 'wait', for: ['wait', 'exec', 'sig'], title: 'Attendre un fils', inc: ['sys/types.h', 'sys/wait.h'], rows: [
    ['pid_t wait(int *etat);', 'Attend la fin d\'**un** fils, n\'importe lequel. Renvoie son PID, ou **-1** s\'il n\'y a plus de fils. `wait(NULL)` si l\'état ne nous intéresse pas.'],
    ['pid_t waitpid(pid_t pid, int *etat, int options);', 'Attend **ce** fils (`-1` : n\'importe lequel). Options : `0`, `WNOHANG` (ne pas bloquer : renvoie 0 si rien n\'est fini), `WUNTRACED` (aussi un fils arrêté), `WCONTINUED` (aussi un fils relancé).'],
    ['WIFEXITED(etat)', 'Vrai si le fils s\'est terminé normalement ; son code : `WEXITSTATUS(etat)`.'],
    ['WIFSIGNALED(etat)', 'Vrai si le fils a été tué par un signal ; lequel : `WTERMSIG(etat)`.'],
    ['WIFSTOPPED(etat)', 'Vrai si le fils est arrêté (avec `WUNTRACED`). `WIFCONTINUED(etat)` : il a été relancé (avec `WCONTINUED`).']
  ] },
  { id: 'exec', for: ['exec', 'pipe'], title: 'Exécuter un autre programme', inc: ['unistd.h', 'stdio.h', 'errno.h'], rows: [
    ['int execlp(const char *prog, const char *arg0, ..., NULL);', 'Arguments en **liste**, programme cherché dans le `PATH`. Ne revient **que s\'il échoue** (-1).'],
    ['int execvp(const char *prog, char *const args[]);', 'Arguments dans un **tableau** terminé par `NULL`, cherché dans le `PATH`.'],
    ['int execl(const char *chemin, const char *arg0, ..., NULL);', 'Comme `execlp`, mais avec le **chemin** complet (`/usr/bin/ls`). `execv` : pareil avec un tableau.'],
    ['void perror(const char *message);', 'Affiche `message: ` puis la raison de l\'erreur (d\'après `errno`), sur la sortie d\'erreur.'],
    ['int atoi(const char *s);', '`<stdlib.h>`. Convertit `"12"` en `12` (0 si ce n\'est pas un nombre).'],
    ['void *memcpy(void *dest, const void *src, size_t n);', '`<string.h>`. Copie n **octets**.']
  ], note: 'Lettres : **l** = liste, **v** = tableau (*vector*), **p** = cherche dans le `PATH`, **e** = environnement en plus.' },
  { id: 'sig', for: ['sig'], title: 'Signaux', inc: ['signal.h', 'unistd.h', 'sys/types.h'], rows: [
    ['int kill(pid_t pid, int signal);', 'Envoie un signal. 0, ou -1 en cas d\'erreur.'],
    ['int sigaction(int signal, const struct sigaction *nouvelle, struct sigaction *ancienne);', 'Installe une routine. `struct sigaction sig = {0}; sig.sa_handler = routine; sigaction(SIGUSR1, &sig, NULL);`'],
    ['void routine(int code)', 'La forme d\'une routine : `code` reçoit le numéro du signal.'],
    ['sighandler_t signal(int signal, sighandler_t routine);', 'L\'ancienne façon (moins portable). `SIG_IGN` : ignorer ; `SIG_DFL` : comportement par défaut.'],
    ['int pause(void);', 'Dort jusqu\'à l\'arrivée d\'un signal. `alarm(n)` : reçoit `SIGALRM` dans n secondes. `raise(s)` : s\'envoie un signal.'],
    ['int sigprocmask(int comment, const sigset_t *ens, sigset_t *ancien);', 'Bloque (`SIG_BLOCK`) ou débloque (`SIG_UNBLOCK`) un ensemble préparé avec `sigemptyset(&ens)` et `sigaddset(&ens, SIGINT)`.']
  ], note: `| Signal | N° | Effet par défaut | D'où il vient |
|---|---|---|---|
| \`SIGINT\` | 2 | tue | Ctrl+C |
| \`SIGKILL\` | 9 | tue, **toujours** | \`kill -9\` |
| \`SIGUSR1\`, \`SIGUSR2\` | 10, 12 | tue | à toi de choisir |
| \`SIGPIPE\` | 13 | tue | écrire dans un tube sans lecteur |
| \`SIGALRM\` | 14 | tue | \`alarm\` |
| \`SIGTERM\` | 15 | tue | \`kill\` sans option |
| \`SIGCHLD\` | 17 | ignoré | un fils se termine |
| \`SIGCONT\` | 18 | relance | \`kill -SIGCONT\`, \`fg\` |
| \`SIGSTOP\` | 19 | arrête, **toujours** | \`kill -SIGSTOP\` |
| \`SIGTSTP\` | 20 | arrête | Ctrl+Z |` },
  { id: 'pipe', for: ['pipe', 'fifo'], title: 'Tubes, read et write', inc: ['unistd.h', 'string.h'], rows: [
    ['int pipe(int fd[2]);', 'Crée un tube : `fd[0]` pour **lire**, `fd[1]` pour **écrire**. À appeler **avant** le `fork`.'],
    ['ssize_t read(int fd, void *memoire, size_t taille);', 'Lit **au plus** `taille` octets. Renvoie le nombre d\'octets lus, **0** s\'il n\'y a plus d\'écrivain, **-1** en cas d\'erreur. Bloque si le tube est vide.'],
    ['ssize_t write(int fd, const void *memoire, size_t taille);', 'Écrit `taille` octets. Bloque si le tube est plein ; `SIGPIPE` s\'il n\'y a plus de lecteur.'],
    ['int close(int fd);', 'Ferme un descripteur.'],
    ['int dup2(int ancien, int nouveau);', 'Le descripteur `nouveau` devient une copie d\'`ancien` : `dup2(fd[1], STDOUT_FILENO)` redirige la sortie vers le tube.'],
    ['size_t strlen(const char *s);', 'Longueur **sans** le `\\0` : on écrit `strlen(message)+1` octets pour l\'envoyer aussi.']
  ], note: 'Descripteurs toujours ouverts : `STDIN_FILENO` (0), `STDOUT_FILENO` (1), `STDERR_FILENO` (2).' },
  { id: 'fifo', for: ['fifo', 'mq'], title: 'Tubes nommés', inc: ['fcntl.h', 'sys/stat.h', 'unistd.h'], rows: [
    ['int mkfifo(const char *chemin, mode_t droits);', '`mkfifo("/tmp/tube", 0644);` : -1 si le fichier existe déjà (pas grave ici).'],
    ['int open(const char *chemin, int mode);', '`O_RDONLY` (lire), `O_WRONLY` (écrire), `O_RDWR` (les deux). **Bloque** jusqu\'à ce que l\'autre côté ouvre aussi. Renvoie le descripteur, ou -1.'],
    ['int fcntl(int fd, int commande, ...);', '`fcntl(fd, F_GETFL, 0)` : lit les drapeaux ; `fcntl(fd, F_SETFL, drapeaux | O_NONBLOCK)` : rend la lecture non bloquante (`read` renvoie alors -1 s\'il n\'y a rien).'],
    ['int unlink(const char *chemin);', 'Supprime le tube.']
  ] },
  { id: 'mq', for: ['mq'], title: 'Files de messages', inc: ['mqueue.h', 'fcntl.h'], rows: [
    ['struct mq_attr attr = {0, 10, 128, 0};', 'Dans l\'ordre : drapeaux, nombre maximal de messages, taille maximale d\'un message, messages présents.'],
    ['mqd_t mq_open(const char *nom, int mode, mode_t droits, struct mq_attr *attr);', 'Le nom commence par `/`. `O_CREAT` pour la créer.'],
    ['int mq_send(mqd_t file, const char *msg, size_t taille, unsigned int priorite);', 'Bloque si la file est pleine.'],
    ['ssize_t mq_receive(mqd_t file, char *msg, size_t taille, unsigned int *priorite);', 'Reçoit le message le **plus prioritaire**. `taille` ≥ taille maximale d\'un message.'],
    ['int mq_close(mqd_t file);', 'Ferme ; `mq_unlink("/file")` supprime.']
  ] },
  { id: 'shm', for: ['shm', 'sync'], title: 'Mémoire partagée', inc: ['sys/mman.h', 'fcntl.h', 'sys/stat.h', 'unistd.h'], rows: [
    ['void *mmap(void *adresse, size_t taille, int protection, int drapeaux, int fd, off_t debut);', 'Entre père et fils : `mmap(NULL, taille, PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0)`, **avant** le `fork`. Renvoie `MAP_FAILED` en cas d\'erreur.'],
    ['int munmap(void *adresse, size_t taille);', 'Supprime la projection.'],
    ['int shm_open(const char *nom, int mode, mode_t droits);', 'Partage nommé (`"/partage"`). `shm_unlink(nom)` le supprime.'],
    ['int ftruncate(int fd, off_t taille);', 'Donne sa taille au partage ou au fichier. `fstat(fd, &sb)` puis `sb.st_size` pour la lire.']
  ] },
  { id: 'sync', for: ['sync', 'threads'], title: 'Sémaphores', inc: ['semaphore.h', 'fcntl.h'], rows: [
    ['int sem_init(sem_t *sem, int partage, unsigned int valeur);', '`partage` : 1 entre processus (le sémaphore doit être en **mémoire partagée**), 0 entre threads. Fin : `sem_destroy(sem)`.'],
    ['int sem_wait(sem_t *sem);', '**P** : prend un jeton ; bloque si la valeur est 0. `sem_trywait` : ne bloque pas (-1).'],
    ['int sem_post(sem_t *sem);', '**V** : rend un jeton, réveille un processus en attente.'],
    ['sem_t *sem_open(const char *nom, int mode, mode_t droits, unsigned int valeur);', 'Sémaphore nommé. Puis `sem_close(sem)` et `sem_unlink(nom)`.']
  ] },
  { id: 'threads', for: ['threads'], title: 'Threads', inc: ['pthread.h'], rows: [
    ['int pthread_create(pthread_t *thread, const pthread_attr_t *attr, void *(*routine)(void *), void *arg);', '`pthread_create(&t, NULL, routine, &valeur);`. 0, ou le code d\'erreur.'],
    ['int pthread_join(pthread_t thread, void **retour);', 'Attend la fin du thread (et récupère son retour, ou `NULL`).'],
    ['void pthread_exit(void *retour);', 'Termine **ce** thread (`exit` terminerait tout le processus).'],
    ['int pthread_mutex_lock(pthread_mutex_t *mutex);', 'Puis `pthread_mutex_unlock(&mutex)`. Déclaration : `pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;`'],
    ['int pthread_cond_wait(pthread_cond_t *cond, pthread_mutex_t *mutex);', 'Attend une condition (en boucle `while`) ; `pthread_cond_signal(&cond)` réveille.']
  ], note: 'Compilation : `gcc prog.c -o prog -pthread`.' }
];
})(typeof globalThis !== 'undefined' ? globalThis : this);
