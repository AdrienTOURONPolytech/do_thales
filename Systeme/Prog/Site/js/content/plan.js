/* Révisions Systèmes : plan des deux parcours (Introduction Système et Programmation Système ; dans chacun, d'abord tout le TD,
   puis le reste du cours) et notions évaluées. Le poids « w » d'une notion reflète la place que lui donne le TD. */
(function (G) {
'use strict';
G.CONTENT_CHAPTERS = G.CONTENT_CHAPTERS || [];
// les deux matières de l'examen ; chacune a ses chapitres, numérotés à partir de 1 (« Intro 3 », « Prog 3 »)
G.CONTENT_PARTS = [
  { id: 'intro', title: 'Introduction Système', short: 'Intro', groups: [{ from: 1, title: 'Le TD', note: 'Presque sûr à l\'examen' }, { from: 7, title: 'Le reste du cours', note: 'Vu en cours, pas en TD' }] },
  { id: 'prog', title: 'Programmation Système', short: 'Prog', groups: [{ from: 1, title: 'Le TD', note: 'Presque sûr à l\'examen' }, { from: 8, title: 'Le reste du cours', note: 'Vu en cours, pas en TD' }] }
];
let part = 'intro';
const ch = (id, num, title) => { if (!G.CONTENT_CHAPTERS.find((c) => c.id === id)) G.CONTENT_CHAPTERS.push({ id, part, num, title, items: [], intro: '' }); };
ch('ent', 1, 'Entiers en binaire');
ch('flt', 2, 'Flottants : IEEE 754');
ch('car', 3, 'Caractères et hexadécimal');
ch('impl', 4, 'Voir les bits en C');
ch('mem', 5, 'Sections de la mémoire et compilation');
ch('rv', 6, 'Assembleur RISC-V');
ch('archi', 7, 'Architecture d\'un ordinateur');
ch('sys', 8, 'Système d\'exploitation, compilation, CISC et RISC');
part = 'prog';
ch('proc', 1, 'Processus : états, PCB, terminal');
ch('fork', 2, 'fork() : créer des processus');
ch('wait', 3, 'Zombies, orphelins, wait et waitpid');
ch('exec', 4, 'exec : lancer un autre programme');
ch('sig', 5, 'Signaux');
ch('pipe', 6, 'Tubes anonymes');
ch('fifo', 7, 'Tubes nommés et messagerie');
ch('ordo', 8, 'Ordonnancement');
ch('mq', 9, 'Files de messages');
ch('shm', 10, 'Mémoire partagée');
ch('sync', 11, 'Synchronisation et sémaphores');
ch('threads', 12, 'Threads et mutex');

G.CONTENT_SKILLS = [
  { id: 'ent.conv', ch: 'ent', name: 'Décimal ↔ binaire (non signé)', w: 4 },
  { id: 'ent.sign', ch: 'ent', name: 'Nombres négatifs : complément à deux', w: 4 },
  { id: 'ent.add', ch: 'ent', name: 'Addition signée, extension de signe', w: 3 },
  { id: 'flt.fix', ch: 'flt', name: 'Virgule en binaire', w: 2 },
  { id: 'flt.enc', ch: 'flt', name: 'Écrire un décimal en IEEE 754', w: 4 },
  { id: 'flt.dec', ch: 'flt', name: 'Lire un flottant IEEE 754', w: 4 },
  { id: 'flt.add', ch: 'flt', name: 'Additionner deux flottants', w: 3 },
  { id: 'flt.special', ch: 'flt', name: 'Zéro, infini, NaN, arrondis, double', w: 2 },
  { id: 'car.ascii', ch: 'car', name: 'Texte ↔ binaire (ASCII)', w: 3 },
  { id: 'car.utf8', ch: 'car', name: 'UTF-8 : octets d\'un caractère', w: 3 },
  { id: 'car.hex', ch: 'car', name: 'Hexadécimal ↔ binaire et décimal', w: 4 },
  { id: 'impl.ops', ch: 'impl', name: 'Décalages, &, et (x >> n) & 1', w: 4 },
  { id: 'impl.size', ch: 'impl', name: 'sizeof et bornes des types', w: 3 },
  { id: 'impl.int', ch: 'impl', name: 'Afficher un entier en binaire', w: 4 },
  { id: 'impl.float', ch: 'impl', name: 'Lire les bits d\'un float (memcpy)', w: 3 },
  { id: 'impl.str', ch: 'impl', name: 'Afficher un texte en binaire', w: 3 },
  { id: 'mem.sect', ch: 'mem', name: 'Sections : .text, .rodata, .data, .bss, tas, pile', w: 4 },
  { id: 'mem.size', ch: 'mem', name: 'size, ls -l et tableaux initialisés', w: 3 },
  { id: 'mem.addr', ch: 'mem', name: 'Afficher et lire des adresses', w: 2 },
  { id: 'mem.comp', ch: 'mem', name: 'gcc -S, fichier .s, -O2', w: 3 },
  { id: 'rv.base', ch: 'rv', name: 'Instructions, registres et ecall', w: 4 },
  { id: 'rv.mem', ch: 'rv', name: 'Données : la, lw, sw, chaînes', w: 3 },
  { id: 'rv.branch', ch: 'rv', name: 'Boucles et branchements', w: 4 },
  { id: 'rv.toc', ch: 'rv', name: 'call, ret et traduction en C', w: 3 },
  { id: 'archi.hv', ch: 'archi', name: 'Harvard et Von Neumann', w: 2 },
  { id: 'archi.cpu', ch: 'archi', name: 'UAL, unité de contrôle, cycle d\'une instruction', w: 2 },
  { id: 'archi.mem', ch: 'archi', name: 'Mémoires, bus, mot machine', w: 2 },
  { id: 'sys.os', ch: 'sys', name: 'Rôles du système d\'exploitation, MMU', w: 2 },
  { id: 'sys.comp', ch: 'sys', name: 'Étapes de la compilation, compilé ou interprété', w: 1 },
  { id: 'sys.isa', ch: 'sys', name: 'CISC ou RISC', w: 1 },
  { id: 'proc.def', ch: 'proc', name: 'Processus, démon, PCB, commutation de contexte', w: 1 },
  { id: 'proc.states', ch: 'proc', name: 'États d\'un processus et transitions', w: 1 },
  { id: 'proc.shell', ch: 'proc', name: 'Observer les processus (ps, pstree, PID, PPID)', w: 2 },
  { id: 'fork.ret', ch: 'fork', name: 'Valeur de retour de fork', w: 4 },
  { id: 'fork.tree', ch: 'fork', name: 'Compter les processus, dessiner l\'arbre', w: 4 },
  { id: 'fork.copy', ch: 'fork', name: 'Mémoire copiée, tampon de printf', w: 3 },
  { id: 'fork.loop', ch: 'fork', name: 'fork dans une boucle', w: 3 },
  { id: 'wait.zombie', ch: 'wait', name: 'Zombies et orphelins', w: 4 },
  { id: 'wait.wait', ch: 'wait', name: 'wait : attendre ses fils', w: 4 },
  { id: 'wait.waitpid', ch: 'wait', name: 'waitpid et ordre d\'attente', w: 3 },
  { id: 'wait.status', ch: 'wait', name: 'Code de sortie (exit, WIFEXITED, WEXITSTATUS)', w: 3 },
  { id: 'exec.family', ch: 'exec', name: 'Famille exec (execlp, execvp…)', w: 4 },
  { id: 'exec.err', ch: 'exec', name: 'Erreurs : errno, perror', w: 3 },
  { id: 'exec.args', ch: 'exec', name: 'argc, argv et tableaux d\'arguments', w: 3 },
  { id: 'sig.basics', ch: 'sig', name: 'Signaux courants et kill', w: 4 },
  { id: 'sig.action', ch: 'sig', name: 'sigaction et routines', w: 4 },
  { id: 'sig.chld', ch: 'sig', name: 'SIGCHLD : éviter les zombies', w: 3 },
  { id: 'sig.status', ch: 'sig', name: 'Fils tué ou arrêté (WIFSIGNALED…)', w: 3 },
  { id: 'sig.mask', ch: 'sig', name: 'Masques, pause, alarm, sigsuspend', w: 1 },
  { id: 'pipe.basics', ch: 'pipe', name: 'pipe + fork : père vers fils', w: 4 },
  { id: 'pipe.close', ch: 'pipe', name: 'Fermer les extrémités, fin de fichier, SIGPIPE', w: 4 },
  { id: 'pipe.double', ch: 'pipe', name: 'Deux tubes : dialogue', w: 3 },
  { id: 'pipe.dup', ch: 'pipe', name: 'Redirection avec dup2', w: 1 },
  { id: 'fifo.basics', ch: 'fifo', name: 'mkfifo et open bloquant', w: 4 },
  { id: 'fifo.chat', ch: 'fifo', name: 'Messagerie avec deux tubes nommés', w: 4 },
  { id: 'fifo.nonblock', ch: 'fifo', name: 'Lecture non bloquante (O_NONBLOCK, fcntl)', w: 4 },
  { id: 'ordo.levels', ch: 'ordo', name: 'Long, moyen et court terme ; préemption', w: 1 },
  { id: 'ordo.np', ch: 'ordo', name: 'FCFS et SJF', w: 2 },
  { id: 'ordo.p', ch: 'ordo', name: 'SRT et tourniquet (RR)', w: 2 },
  { id: 'ordo.ml', ch: 'ordo', name: 'Priorités : MLQ, MLFQ, famine', w: 1 },
  { id: 'mq.api', ch: 'mq', name: 'mq_open, mq_send, mq_receive', w: 1 },
  { id: 'mq.prio', ch: 'mq', name: 'Priorités et attributs', w: 1 },
  { id: 'shm.anon', ch: 'shm', name: 'mmap anonyme partagé', w: 2 },
  { id: 'shm.named', ch: 'shm', name: 'shm_open, ftruncate, mmap de fichier', w: 1 },
  { id: 'sync.race', ch: 'sync', name: 'Concurrence critique, section critique', w: 2 },
  { id: 'sync.algo', ch: 'sync', name: 'Dekker, Peterson, attente active', w: 1 },
  { id: 'sync.sem', ch: 'sync', name: 'Sémaphores : P, V, sem_wait, sem_post', w: 2 },
  { id: 'sync.patterns', ch: 'sync', name: 'Mutex, cohorte, rendez-vous, producteur/consommateur', w: 2 },
  { id: 'sync.dead', ch: 'sync', name: 'Interblocage', w: 1 },
  { id: 'thr.basics', ch: 'threads', name: 'pthread_create, join, arguments', w: 2 },
  { id: 'thr.vs', ch: 'threads', name: 'Threads ou processus ?', w: 1 },
  { id: 'thr.mutex', ch: 'threads', name: 'Mutex', w: 2 },
  { id: 'thr.cond', ch: 'threads', name: 'Conditions, barrières, annulation', w: 1 }
];
// période annoncée de l'examen (la date exacte se règle dans les réglages du site)
G.CONTENT_EXAM_PERIOD = { from: '2027-01-04', to: '2027-01-21', label: 'entre le 4 et le 21 janvier' };
G.CONTENT_FICHES = G.CONTENT_FICHES || {};
})(typeof globalThis !== 'undefined' ? globalThis : this);
