/* Révisions Prog Système : chapitre 1 — Processus, états, PCB, terminal (cours, partie 1). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'proc');
ch.intro = 'Le vocabulaire de base (programme, processus, PID, états, PCB, commutation de contexte) et les commandes qui servent dans tous les exercices du TD : `ps`, `pstree`, `kill`.';

ch.items = [
  {
    id: 'proc-def', type: 'lesson', title: 'Programme ou processus ?', skills: ['proc.def'],
    body: `## Un programme en cours d'exécution

Quand tu tapes \`gcc prog.c -o prog\`, tu fabriques un **programme** : un fichier rangé sur le disque, qui ne fait rien. Quand tu tapes \`./prog\`, le **noyau** (le cœur du système d'exploitation) lui attribue un espace en mémoire et commence à exécuter ses instructions : c'est maintenant un **processus**.

> [!retenir] Définition du cours
> Un **processus** est un programme **en cours d'exécution**.

Un même programme peut donner plusieurs processus : si tu lances \`./prog\` dans deux terminaux, il y a un seul fichier mais deux processus, avec chacun sa mémoire.

## Multiprogrammation

Nos systèmes sont **multiprogrammés** : plusieurs processus sont en mémoire en même temps. L'utilisateur a l'impression que tout s'exécute en parallèle, mais un cœur de processeur n'exécute qu'**un** processus à la fois : le système passe très vite de l'un à l'autre.

## Les démons

Certains processus tournent en arrière-plan, sans être contrôlés par l'utilisateur, pour les tâches de fond du système (réseau, impression…). Sous Linux on les appelle des **démons** (*daemons*), sous Windows des **services**.

## Le PID et le PPID

Chaque processus a un numéro unique, le **PID** (*process identifier*). Il a aussi un **père** : le processus qui l'a créé, dont le numéro est le **PPID** (*parent PID*). Voici le programme qui les affiche :`,
    annot: [
      { code: '#include <stdio.h>', expl: 'Pour `printf`.' },
      { code: '#include <unistd.h>', expl: 'Pour `getpid` et `getppid`.', words: [['unistd.h', '« Unix standard » : la bibliothèque des appels système courants (`fork`, `getpid`, `sleep`, `read`, `write`, `close`…). Elle est dans presque tous les programmes du TD.']] },
      { code: '', expl: '' },
      { code: 'int main()', expl: 'Le prof écrit `int main()` et met l\'accolade à la ligne suivante.' },
      { code: '{', expl: '' },
      { code: '    printf("Mon pid : %d\\n", getpid());', expl: 'Affiche le numéro du processus en cours.', words: [['getpid()', '*get process id* : renvoie le PID du processus qui l\'appelle.'], ['%d', 'Un PID est un entier (le type exact est `pid_t`) : on l\'affiche avec `%d`.']] },
      { code: '    printf("Mon pere : %d\\n", getppid());', expl: 'Affiche le numéro du père.', words: [['getppid()', '*get parent process id*. Quand tu lances le programme depuis un terminal, le père est le **shell** (bash).']] },
      { code: '    return 0;', expl: 'Fin normale : le processus se termine avec le code 0.' },
      { code: '}', expl: '' }
    ],
    after: 'Exécute-le deux fois : le PID change (un nouveau processus à chaque lancement), le PPID reste le même (c\'est toujours ton shell).',
    tryCode: String.raw`#include <stdio.h>
#include <unistd.h>

int main()
{
    printf("Mon pid : %d\n", getpid());
    printf("Mon pere : %d\n", getppid());
    return 0;
}
`
  },
  {
    id: 'proc-qcm-def', type: 'qcm', title: 'Deux terminaux', skills: ['proc.def'],
    q: 'Tu compiles une fois `prog.c`, puis tu lances `./prog` dans deux terminaux différents. Qu\'y a-t-il dans le système ?',
    choices: [
      { t: 'Un programme et un processus', why: 'Chaque lancement crée un processus.' },
      { t: 'Un programme et deux processus', ok: true, why: 'Un seul fichier exécutable, mais deux exécutions : deux PID, deux mémoires séparées, deux pères différents (les deux shells).' },
      { t: 'Deux programmes et deux processus', why: 'Le fichier `prog` est unique.' },
      { t: 'Deux programmes et un processus', why: 'C\'est l\'inverse.' }
    ]
  },
  {
    id: 'proc-etats', type: 'lesson', title: 'Les cinq états d\'un processus', skills: ['proc.states'],
    body: `## Un processus n'est pas toujours en train de s'exécuter

Comme il y a bien plus de processus que de cœurs, chacun passe d'un **état** à l'autre :

| État | Signification |
|---|---|
| **Créé** (nouveau) | il vient d'être créé |
| **Prêt** (en attente) | il pourrait s'exécuter, il attend son tour |
| **En cours d'exécution** (élu) | ses instructions s'exécutent sur le processeur |
| **Bloqué** | il attend quelque chose : une lecture au clavier, la fin d'un fils, un message dans un tube… |
| **Terminé** | il a fini |

> [!attention] « En attente » n'est pas « bloqué »
> Le cours appelle « en attente » l'état **prêt** : le processus n'attend **que le processeur**. Un processus **bloqué** attend un **événement** ; lui donner le processeur ne servirait à rien.

## Qui passe où, et pourquoi

| Transition | Cause |
|---|---|
| Créé → Prêt | l'ordonnanceur à long terme l'admet |
| Prêt → En cours | l'ordonnanceur à court terme le choisit |
| En cours → Prêt | interruption : son temps est écoulé, il est **préempté** |
| En cours → Bloqué | un appel système qui doit attendre (entrée-sortie, \`wait\`, \`sleep\`…) |
| Bloqué → Prêt | l'attente est finie |
| En cours → Terminé | fin du programme, ou un signal qui le tue |

> [!examen] Le piège classique
> Un processus bloqué ne repasse **jamais** directement « en cours d'exécution » : il redevient d'abord **prêt**, puis attend que l'ordonnanceur le choisisse. De même un processus prêt ne peut pas se bloquer : pour se bloquer il faut exécuter une instruction.

Quand la mémoire manque, un processus prêt ou bloqué peut aussi être rangé temporairement sur le disque (le *swap*, fichier d'échange). C'est l'ordonnanceur à **moyen terme** qui s'en occupe, et le processus ne s'en aperçoit pas.`
  },
  {
    id: 'proc-qcm-clavier', type: 'qcm', title: 'Le programme attend une saisie', skills: ['proc.states'],
    q: 'Un processus exécute `scanf("%d", &n);` et l\'utilisateur ne tape rien. Dans quel état est-il ?',
    choices: [
      { t: 'Prêt', why: 'Prêt voudrait dire qu\'il ne lui manque que le processeur. Ici, même avec le processeur, il ne pourrait pas avancer.' },
      { t: 'En cours d\'exécution', why: 'Il ne consomme pas de temps processeur en attendant.' },
      { t: 'Bloqué', ok: true, why: 'Il attend une entrée-sortie. Quand l\'utilisateur appuie sur Entrée, il devient **prêt**, puis sera choisi.' },
      { t: 'Terminé', why: 'Il reprendra après la saisie.' }
    ]
  },
  {
    id: 'proc-qcm-transition', type: 'qcm', title: 'Une transition impossible', skills: ['proc.states'],
    q: 'Laquelle de ces transitions est **impossible** ?',
    choices: [
      { t: 'En cours d\'exécution → Prêt', why: 'Possible : c\'est la préemption (fin du quantum).' },
      { t: 'Bloqué → En cours d\'exécution', ok: true, why: 'Un processus débloqué repasse par **prêt**, puis l\'ordonnanceur le choisit.' },
      { t: 'En cours d\'exécution → Bloqué', why: 'Possible : lecture au clavier, `sleep`, `wait`…' },
      { t: 'Prêt → En cours d\'exécution', why: 'Possible : c\'est le choix de l\'ordonnanceur à court terme.' }
    ]
  },
  {
    id: 'proc-pcb', type: 'lesson', title: 'Le PCB et la commutation de contexte', skills: ['proc.def'],
    body: `## Une fiche par processus

Pour gérer les processus, le noyau garde pour chacun une structure de données : le **bloc de contrôle du processus** (PCB, *Process Control Block*). Elle contient entre autres :

- les identifiants : **pid**, **ppid** (père), **uid** (utilisateur) ;
- l'**état** et la **priorité** ;
- le **compteur ordinal** : l'adresse de la prochaine instruction ;
- le pointeur de pile et les valeurs des **registres** ;
- l'espace d'adressage (où est sa mémoire) ;
- les **descripteurs de fichiers** ouverts (tu les retrouveras avec les tubes).

## La commutation de contexte

Pour passer du processus A au processus B, le noyau :

1. arrête A (interruption ou appel système) ;
2. **sauvegarde** le contexte de A (registres, compteur ordinal…) dans le PCB de A ;
3. **restaure** le contexte de B depuis le PCB de B ;
4. reprend B exactement là où il s'était arrêté.

> [!retenir] À savoir dire
> La **commutation de contexte** consiste à sauvegarder l'état d'un processus dans son PCB et à charger celui d'un autre. Elle prend un peu de temps, pendant lequel aucun processus n'avance : trop de commutations font perdre en efficacité.`
  },
  {
    id: 'proc-qcm-pcb', type: 'qcm', title: 'À quoi sert le compteur ordinal ?', skills: ['proc.def'],
    q: 'Pourquoi le PCB doit-il contenir le compteur ordinal ?',
    choices: [
      { t: 'Pour compter le nombre de processus', why: 'Ce n\'est pas un compteur de processus.' },
      { t: 'Pour reprendre le processus à la bonne instruction', ok: true, why: 'C\'est l\'adresse de la prochaine instruction : sans elle, après une commutation, on ne saurait pas où reprendre.' },
      { t: 'Pour connaître le temps restant du processus', why: 'Ça, c\'est une information d\'ordonnancement (et souvent une simple estimation).' },
      { t: 'Pour retrouver le père du processus', why: 'C\'est le rôle du ppid.' }
    ]
  },
  {
    id: 'proc-shell-lecon', type: 'lesson', title: 'Observer les processus dans le terminal', skills: ['proc.shell'],
    body: `## Les commandes du TD

| Commande | Effet |
|---|---|
| \`ps\` | les processus de **ce** terminal |
| \`ps aux\` | **tous** les processus du système, avec leur état |
| \`ps -ef\` | tous les processus, avec la colonne PPID |
| \`pstree\` | l'arbre des processus (qui est le père de qui) |
| \`pstree -p\` | pareil, avec les PID |
| \`top\` | la liste en direct, triée par consommation |
| \`kill pid\` | envoie un signal (par défaut : demande de terminaison) |
| \`kill -SIGKILL pid\` | tue le processus à coup sûr |

Pour lire les options : \`a\` = les processus de tous les utilisateurs, \`u\` = affichage détaillé orienté utilisateur, \`x\` = aussi ceux sans terminal (les démons). Dans \`ps -ef\`, \`-e\` = tous (*every*) et \`-f\` = format complet (*full*).

## Lancer en arrière-plan

Un \`&\` à la fin de la ligne lance le programme **en arrière-plan** : le shell rend la main tout de suite, ce qui permet de taper \`ps\` pendant que le programme tourne.

\`\`\`term
$ ./prog &
[1] 4242
$ ps
\`\`\`

\`[1]\` est le numéro de tâche du shell, \`4242\` le PID. \`Ctrl+C\` arrête le programme au premier plan, \`Ctrl+Z\` le met en pause.

## La colonne STAT de ps

| Lettre | État |
|---|---|
| \`R\` | en cours d'exécution ou prêt (*running*) |
| \`S\` | bloqué (*sleeping*) |
| \`T\` | arrêté (*stopped*, par Ctrl+Z ou SIGSTOP) |
| \`Z\` | zombie, noté \`<defunct>\` : terminé, mais pas encore constaté par son père |`
  },
  {
    id: 'proc-shell-tp', type: 'shell', title: 'À toi : ps, pstree et kill', skills: ['proc.shell'],
    files: { 'dormeur.c': String.raw`#include <stdio.h>
#include <unistd.h>

int main()
{
    printf("Mon pid : %d\n", getpid());
    sleep(100);
    return 0;
}
` },
    noRunButton: true,
    q: `Le fichier \`dormeur.c\` affiche son PID puis dort 100 secondes. Compile-le **toi-même** dans le terminal, lance-le en arrière-plan, observe-le, puis tue-le.

(Le temps est simulé : le bouton « Avancer de 10 s » le fait passer plus vite. Tape \`help\` pour la liste des commandes.)`,
    goals: [
      { id: 'gcc', text: 'Compile `dormeur.c` pour obtenir un exécutable `dormeur`', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'dormeur' },
      { id: 'bg', text: 'Lance `./dormeur` **en arrière-plan**', after: 'gcc', check: (ev) => ev.type === 'cmd' && /\.\/dormeur\s*&\s*$/.test(ev.line) },
      { id: 'ps', text: 'Affiche la liste des processus avec `ps` et repère son PID', after: 'bg', check: (ev) => ev.type === 'done' && /^\s*ps\b/.test(ev.line) && /dormeur/.test(ev.out) },
      { id: 'tree', text: 'Affiche l\'arbre des processus avec les PID : qui est le père de `dormeur` ?', after: 'bg', check: (ev) => ev.type === 'done' && /pstree\s.*-\w*p/.test(ev.line) },
      { id: 'kill', text: 'Tue-le avec `kill` et le signal SIGKILL (exercice du TD)', after: 'ps', check: (ev) => ev.type === 'kernel' && ev.e.type === 'exit' && ev.e.comm === 'dormeur' && ev.e.sig === 'SIGKILL' }
    ],
    hints: ['Compiler : `gcc dormeur.c -o dormeur` (`-o dormeur` donne le nom du fichier produit).', 'Arrière-plan : `./dormeur &`', 'Tuer : `kill -SIGKILL` suivi du PID lu dans `ps` (ou `kill -9`, c\'est le même signal).'],
    sol: ['gcc dormeur.c -o dormeur', './dormeur &', 'ps', 'pstree -p', 'kill -SIGKILL {dormeur}'],
    after: 'C\'est la première question de la partie « Signaux » du TD : récupérer le PID avec `ps` (ou `top`), puis `kill -SIGKILL pid`. Le père de `dormeur` était ton shell `bash`.'
  },
  {
    id: 'proc-qcm-stat', type: 'qcm', title: 'Lire ps', skills: ['proc.shell', 'proc.states'],
    q: 'Dans la sortie de `ps aux`, un processus a l\'état `S`. Que peut-on dire ?',
    choices: [
      { t: 'Il est arrêté par Ctrl+Z', why: 'Ce serait `T` (*stopped*).' },
      { t: 'Il est bloqué : il attend un événement', ok: true, why: '`S` pour *sleeping* : il attend une saisie, un délai, un fils, un message…' },
      { t: 'Il est zombie', why: 'Ce serait `Z`, avec `<defunct>`.' },
      { t: 'Il utilise le processeur', why: 'Ce serait `R`.' }
    ]
  },
  {
    id: 'proc-code-pid', type: 'code', title: 'Afficher son PID et celui de son père', skills: ['proc.shell'],
    q: 'De mémoire : écris un programme complet qui affiche son PID puis celui de son père, exactement sous cette forme (avec les vrais numéros) :\n\n```term\nPid : 4242\nPere : 4100\n```',
    starter: '',
    tests: [{ name: 'les deux numéros', check: (r) => (r.stdout.trim() === `Pid : ${r.pid}\nPere : ${r.k.procs.get(r.pid) ? r.k.procs.get(r.pid).ppid : (r.stdout.match(/Pere : (\d+)/) || [])[1]}`) || 'Il faut deux lignes : `Pid : …` puis `Pere : …`, avec les valeurs de getpid() et getppid().', want: 'Une ligne `Pid : …` puis une ligne `Pere : …`' }],
    must: [['getpid\\s*\\(\\s*\\)', 'Utilise `getpid()`.'], ['getppid\\s*\\(\\s*\\)', 'Utilise `getppid()`.']],
    noWarnings: true,
    hints: ['Deux `#include` : `stdio.h` pour `printf`, `unistd.h` pour `getpid` et `getppid`.', '`printf("Pid : %d\\n", getpid());`'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <stdio.h>

int main()
{
    printf("Pid : %d\n", getpid());
    printf("Pere : %d\n", getppid());
    return 0;
}
`,
    solExpl: '`sys/types.h` définit le type `pid_t` ; le prof l\'inclut toujours avec `unistd.h`. Ici il n\'est pas indispensable, mais il ne gêne pas.'
  }
];

G.CONTENT_FICHES.proc = `### Définitions
- **Processus** : programme en cours d'exécution. **PID** : son numéro ; **PPID** : celui de son père.
- **Démon** : processus d'arrière-plan du système (Windows : service).
- **PCB** : la fiche du noyau sur un processus (pid, ppid, uid, état, priorité, compteur ordinal, registres, pile, mémoire, descripteurs de fichiers).
- **Commutation de contexte** : sauvegarder le contexte d'un processus dans son PCB, charger celui d'un autre.

### États
Créé → **Prêt** ⇄ **En cours** → Terminé ; En cours → **Bloqué** → Prêt.
Jamais Bloqué → En cours directement. Prêt = attend le processeur ; bloqué = attend un événement.

### Terminal
| Commande | Rôle |
|---|---|
| \`ps\`, \`ps aux\`, \`ps -ef\` | lister les processus |
| \`pstree -p\` | arbre avec les PID |
| \`./prog &\` | lancer en arrière-plan |
| \`kill -SIGKILL pid\` | tuer |

STAT : \`R\` actif, \`S\` bloqué, \`T\` arrêté, \`Z\` zombie (\`<defunct>\`).`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
