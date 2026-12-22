/* Révisions Prog Système : chapitre 4 — la famille exec, perror, argc et argv (cours, partie 3 ; TD, partie 1). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'exec');
ch.intro = 'Un fils qui exécute un **autre** programme : `ls`, `mkdir`, ou celui qu\'on lui donne en argument. C\'est la fin de la partie 1 du TD, et sa question la plus longue (`./a.out 2 ls -al 1 pstree`).';
const INC = '#include <unistd.h>\n#include <sys/wait.h>\n#include <sys/types.h>\n#include <stdio.h>\n';
const INCS = INC + '#include <stdlib.h>\n#include <string.h>\n';
// les exec réussis, avec leurs arguments
const execs = (r) => r.kevents.filter((e) => e.type === 'exec' && e.pid !== r.pid);
const forks = (r) => r.kevents.filter((e) => e.type === 'fork');

const LS = String.raw`#include <unistd.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <stdio.h>

int main()
{
    if (fork() == 0)
    {
        execlp("ls", "", "/home/etudiant", "-al", NULL);
        perror("ls");
        return 1;
    }
    wait(NULL);
    return 0;
}
`;

ch.items = [
  {
    id: 'exec-lecon', type: 'lesson', title: 'exec : devenir un autre programme', skills: ['exec.family'],
    body: `## Remplacer, pas créer

Jusqu'ici, le fils exécutait une partie du **même** programme que son père. Avec \`exec\`, un processus **remplace** son programme par un autre : son code, ses variables, sa pile, tout est jeté, et le nouveau programme démarre à son \`main\`.

> [!retenir] exec ne crée pas de processus
> Le processus garde son **PID**, son père et ses fichiers ouverts. Seul le programme change. C'est pour ça qu'on l'utilise presque toujours **après un \`fork\`** : le fils se transforme, le père reste lui-même et attend.

\`\`\`c
fork()   →   exec dans le fils   →   wait dans le père
\`\`\`

C'est exactement ce que fait le shell quand tu tapes \`ls\`.

## La question du TD

« Écrire un programme où un processus fils liste le contenu du répertoire utilisateur. » Voici le corrigé :`,
    annot: [
      { code: 'if (fork() == 0)', expl: 'Seul le fils va se transformer.' },
      { code: '{', expl: '' },
      { code: '    execlp("ls", "", "/home/etudiant", "-al", NULL);', expl: 'Le fils devient `ls`. Les arguments sont donnés un par un, comme une **liste**, terminée par `NULL`.', words: [['"ls"', 'Le **programme** à lancer. Le `p` de `execlp` veut dire qu\'il est cherché dans le `PATH` : pas besoin d\'écrire `/usr/bin/ls`.'], ['""', 'L\'**argument fantôme** : c\'est `argv[0]`, normalement le nom du programme. Le prof met une chaîne vide, le cours répète le nom (`"ls"`) : les deux marchent.'], ['"/home/etudiant"', 'Premier **vrai** argument : `argv[1]` de `ls`.'], ['"-al"', 'Deuxième argument.'], ['NULL', 'Obligatoire : marque la fin de la liste.']] },
      { code: '    perror("ls");', expl: 'On n\'arrive ici **que si `exec` a échoué** : sinon ce code n\'existe plus, il a été remplacé. Inutile donc d\'écrire un `if`.' },
      { code: '    return 1;', expl: 'Si `exec` échoue, le fils doit s\'arrêter là : sinon il continuerait à exécuter le code de son père. (Le corrigé ne le met pas ; dans cet exemple, le fils ferait juste un `wait` inutile.)' },
      { code: '}', expl: '' },
      { code: 'wait(NULL);', expl: 'Le père attend la fin de `ls`.' }
    ],
    after: `> [!examen] Ce que dit le corrigé
> « exec peut échouer, il est donc judicieux d'afficher une erreur à l'aide de perror. Inutile de tester le retour de exec, si ça réussit, le programme sera remplacé. »

Lance-le dans le « Pas à pas » : au moment de l'\`exec\`, le code du fils disparaît.`,
    tryCode: LS
  },
  {
    id: 'exec-qcm-retour', type: 'qcm', title: 'Quand exec réussit', skills: ['exec.family'],
    q: 'Dans le fils, l\'appel `execlp("ls", "ls", NULL);` **réussit**. Que renvoie-t-il ?',
    choices: [
      { t: '0', why: 'Il ne peut rien renvoyer : le code qui l\'a appelé n\'existe plus.' },
      { t: 'Rien : il ne revient jamais', ok: true, why: 'Le programme est remplacé par `ls`. Quand `ls` se termine, le processus se termine. La ligne suivante n\'est jamais exécutée.' },
      { t: 'Le PID du nouveau processus', why: 'Il n\'y a pas de nouveau processus : le fils garde son PID.' },
      { t: 'Le code de sortie de `ls`', why: 'C\'est le **père** qui le récupère, avec `wait`. Dans le fils, plus rien n\'est exécuté.' }
    ]
  },
  {
    id: 'exec-predict-apres', type: 'predict', title: 'Après l\'exec', skills: ['exec.family', 'fork.ret'],
    code: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        printf("Je me transforme\n");
        fflush(stdout);
        execlp("echo", "echo", "Bonjour", NULL);
        printf("Et maintenant ?\n");
    }
    wait(NULL);
    printf("Fin\n");
    return 0;
}
`,
    rows: 4,
    expl: '`echo` remplace le fils : il affiche `Bonjour` et se termine. `Et maintenant ?` n\'est jamais affiché, et `Fin` ne l\'est qu\'une fois, par le père.'
  },
  {
    id: 'exec-predict-echec', type: 'predict', title: 'Quand exec échoue', skills: ['exec.family', 'exec.err'],
    code: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        execlp("programme_inconnu", "programme_inconnu", NULL);
        printf("A\n");
    }
    wait(NULL);
    printf("B\n");
    return 0;
}
`,
    rows: 4,
    expl: 'Le programme n\'existe pas : `exec` renvoie -1 et le fils **continue**. Il affiche `A`, puis sort du `if` (il manque un `return`) : son `wait` échoue tout de suite, et il affiche `B`. Le père affiche `B` aussi. C\'est pour ça qu\'on met `return 1;` après le `perror`.'
  },
  {
    id: 'exec-famille', type: 'lesson', title: 'Les cinq fonctions exec', skills: ['exec.family'],
    body: `## Une lettre = une information

| Lettre | Signification |
|---|---|
| **l** | arguments en **liste** : \`"cat", "/proc/version", NULL\` |
| **v** | arguments dans un tableau (**v**ecteur) : \`char *args[] = {"cat", "/proc/version", NULL};\` |
| **p** | le programme est cherché dans le **PATH** |
| **e** | on donne aussi l'**environnement** |

| Fonction | Programme | Arguments |
|---|---|---|
| \`execl\` | chemin complet | liste |
| \`execv\` | chemin complet | tableau |
| \`execlp\` | nom, cherché dans le PATH | liste |
| \`execvp\` | nom, cherché dans le PATH | tableau |
| \`execle\` | chemin complet | liste, puis environnement |

Les trois exemples du cours font la même chose, \`cat /proc/version\` :

\`\`\`c
execl("/usr/bin/cat", "cat", "/proc/version", NULL);

char *args[] = {"cat", "/proc/version", NULL};
execv("/usr/bin/cat", args);

execvp("cat", args);
\`\`\`

## Comment choisir ?

- Tu connais les arguments en écrivant le programme → **liste** : \`execlp\`.
- Les arguments arrivent dans un tableau (par exemple \`argv\`), ou tu n'en connais pas le nombre → **tableau** : \`execvp\`.
- Dans le TD, toujours la version avec **p** : pas de chemin à connaître.

> [!attention] Deux règles, toujours
> 1. Le premier argument après le programme est **\`argv[0]\`**, le nom (l'argument fantôme).
> 2. La liste ou le tableau se termine par **\`NULL\`**.`
  },
  {
    id: 'exec-qcm-lettres', type: 'qcm', title: 'Choisir la bonne', skills: ['exec.family'],
    q: 'Tu as `char *args[] = {"grep", "fork", "main.c", NULL};` et tu ne connais pas le chemin de `grep`. Quel appel est correct ?',
    choices: [
      { t: '`execlp("grep", args);`', why: '`l` attend une liste d\'arguments séparés, pas un tableau.' },
      { t: '`execv("grep", args);`', why: 'Sans `p`, le programme est cherché dans le dossier courant : « No such file or directory ».' },
      { t: '`execvp("grep", args);`', ok: true, why: '`v` pour le tableau, `p` pour chercher dans le `PATH`. On peut aussi écrire `execvp(args[0], args)`.' },
      { t: '`execvp(args);`', why: 'Il faut deux paramètres : le programme, puis ses arguments.' }
    ]
  },
  {
    id: 'exec-code-ls', type: 'code', title: 'TD : un fils liste le répertoire utilisateur', skills: ['exec.family', 'exec.err'], prof: true,
    q: '**Exercice du TD** : écris un programme où un processus fils liste le contenu du répertoire utilisateur (ici `/home/etudiant`), avec les détails et les fichiers cachés (`-al`). Si la commande ne peut pas être lancée, affiche pourquoi.',
    starter: '',
    tests: [{ name: 'ls -al /home/etudiant', want: 'Un fils devient `ls` avec les arguments `/home/etudiant` et `-al`, et le père l\'attend', check: (r) => { const e = r.kevents.filter((x) => x.type === 'exec'); if (!e.length) return forks(r).length ? 'Le fils ne lance aucun programme (l\'exec a échoué, ou il manque).' : 'Il faut créer un fils, puis lancer ls avec exec.'; if (e.some((x) => x.pid === r.pid)) return 'C\'est le père qui a fait l\'exec : il a disparu. Fais-le dans le fils.'; const a = e[0].args; if (e[0].comm !== 'ls') return `Le programme lancé est ${e[0].comm}, pas ls.`; if (!a.slice(1).some((x) => /^\/home\/etudiant\/?$/.test(x))) return a[0] === '/home/etudiant' ? 'Le premier argument (argv[0]) est l\'argument fantôme : ls ne le lit pas. Ajoute-le devant.' : 'ls n\'a pas reçu le répertoire /home/etudiant.'; return a.slice(1).some((x) => /^-(?=.*a)(?=.*l)[al]+$/.test(x)) || (a.includes('-a') && a.includes('-l')) || 'ls n\'a pas reçu les options -al.'; } }],
    must: [['perror\\s*\\(', 'Ajoute `perror` juste après l\'`exec`, pour le cas où il échoue.']],
    noWarnings: true,
    hints: ['Squelette : `if (fork() == 0) { exec…; perror(…); }` puis `wait(NULL);`.', '`execlp("ls", "", "/home/etudiant", "-al", NULL);`', 'N\'oublie ni l\'argument fantôme, ni le `NULL`.'],
    solution: LS,
    solExpl: 'Le corrigé, avec un `return 1;` en plus après le `perror`. L\'ordre des arguments de `ls` n\'a pas d\'importance.'
  },
  {
    id: 'exec-bug-fantome', type: 'bug', title: 'Où sont passées les options ?', skills: ['exec.family'],
    q: 'Ce programme devrait faire `ls -al /tmp`, mais il affiche une liste toute simple, sans détails. Corrige-le.',
    starter: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        execlp("ls", "-al", "/tmp", NULL);
        perror("ls");
        return 1;
    }
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'ls -al /tmp', want: 'La liste détaillée de `/tmp`', check: (r) => { const e = execs(r)[0]; if (!e || e.comm !== 'ls') return 'Le fils doit devenir ls.'; return (e.args.slice(1).includes('-al') && e.args.slice(1).includes('/tmp')) || `ls a reçu : argv[0] = "${e.args[0]}", puis ${e.args.slice(1).map((x) => '"' + x + '"').join(', ') || 'rien'}.`; } }],
    hints: ['Quel argument est `argv[0]` ici ?', 'Il manque l\'argument fantôme.'],
    solution: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        execlp("ls", "", "-al", "/tmp", NULL);
        perror("ls");
        return 1;
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Sans l\'argument fantôme, `"-al"` devenait `argv[0]`, le nom du programme, que `ls` ignore. Erreur très fréquente, et gcc ne dit rien.'
  },
  {
    id: 'exec-errno', type: 'lesson', title: 'perror et errno : l\'erreur exacte', skills: ['exec.err'],
    body: `## Un appel système qui échoue

Presque tous les appels système renvoient **-1** en cas d'échec, et rangent un numéro d'erreur dans la variable globale \`errno\` (\`<errno.h>\`). Personne ne connaît ces numéros par cœur : \`perror\` les traduit.

\`\`\`c
execlp("ls_mal_ecrit", "", NULL);
perror("ls_mal_ecrit");
\`\`\`

\`\`\`term
ls_mal_ecrit: No such file or directory
\`\`\`

\`perror\` affiche **ton** texte, deux-points, puis la raison, sur la sortie d'erreur.

| Message | Erreur | Exemple |
|---|---|---|
| No such file or directory | \`ENOENT\` | programme ou fichier introuvable |
| Permission denied | \`EACCES\` | pas le droit d'exécuter, d'écrire… |
| File exists | \`EEXIST\` | \`mkfifo\` sur un tube qui existe déjà |
| Resource temporarily unavailable | \`EAGAIN\` | trop de processus ; ou lecture non bloquante sans rien à lire |
| No child processes | \`ECHILD\` | \`wait\` sans fils |

## Qui affiche l'erreur ?

Avec \`exec\`, deux choses différentes peuvent rater :

1. **\`exec\` lui-même échoue** (le programme n'existe pas) : on revient dans **notre** code, c'est notre \`perror\` qui parle.
2. **\`exec\` réussit, mais le programme lancé échoue** (\`mkdir\` sur un dossier qui existe déjà) : c'est **\`mkdir\`** qui affiche son propre message. Notre \`perror\` n'existe plus.

> [!examen] Ce que dit le corrigé
> « Il n'y a cependant aucune précaution supplémentaire à prendre : si exec s'exécute avec succès, c'est l'exécutable mkdir qui fera le retour d'erreur. »

> [!attention] perror tout de suite
> \`errno\` est écrasé par l'appel suivant qui échoue. Le \`perror\` se met **juste après** l'appel concerné, et seulement s'il a échoué.`
  },
  {
    id: 'exec-qcm-erreur', type: 'qcm', title: 'Qui a parlé ?', skills: ['exec.err'],
    q: 'Le dossier `/tmp/test` existe déjà. Qu\'affiche ce fils ?',
    code: String.raw`execlp("mkdir", "", "/tmp/test", NULL);
perror("exec");`,
    choices: [
      { t: '`exec: File exists`', why: '`exec` a réussi : `mkdir` a bien démarré, donc `perror` n\'est jamais exécuté.' },
      { t: 'Un message d\'erreur écrit par `mkdir` lui-même (« cannot create directory… File exists »)', ok: true, why: 'Le fils est devenu `mkdir`. C\'est lui qui découvre que le dossier existe, et qui le dit.' },
      { t: 'Rien du tout', why: '`mkdir` signale son erreur.' },
      { t: '`exec: No such file or directory`', why: 'Ce serait le message si la commande `mkdir` n\'existait pas.' }
    ]
  },
  {
    id: 'exec-code-mkdir', type: 'code', title: 'TD : un fils crée un répertoire', skills: ['exec.family', 'exec.err'], prof: true,
    q: '**Exercice du TD** : écris un programme où un processus fils crée le répertoire `/tmp/test`. Gère les cas d\'erreur en affichant l\'erreur exacte qui s\'est produite.',
    starter: '',
    tests: [
      { name: 'le dossier est créé', want: 'Un fils devient `mkdir`, et `/tmp/test` existe à la fin', check: (r) => { if (!forks(r).length) return 'Il faut créer un fils.'; const e = execs(r); if (e.length && e[0].comm !== 'mkdir') return `Le programme lancé est ${e[0].comm}, pas mkdir.`; return !!r.files.get('/tmp/test') || 'Le dossier /tmp/test n\'a pas été créé.'; } },
      { name: 'le dossier existe déjà', files: { '/tmp/test/ancien.txt': 'x' }, want: 'L\'erreur exacte est affichée : « File exists »', check: (r) => /File exists/.test(r.stderr + r.stdout) || 'Aucune erreur exacte affichée.' }
    ],
    must: [['perror\\s*\\(', 'Affiche l\'erreur avec `perror`.'], ['\\bfork\\s*\\(', 'C\'est un **fils** qui doit créer le répertoire.']],
    noWarnings: true,
    hints: ['Même structure que pour `ls`.', '`execlp("mkdir", "", "/tmp/test", NULL);`'],
    solution: String.raw`#include <unistd.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <stdio.h>

int main()
{
    if (fork() == 0)
    {
        execlp("mkdir", "", "/tmp/test", NULL);
        perror("mkdir");
        return 1;
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Autre solution, sans `exec` : l\'appel système `mkdir("/tmp/test", 0755)` (`<sys/stat.h>`), qui renvoie -1 en cas d\'erreur. Là, il faut tester son retour : `if (mkdir(…) < 0) perror("mkdir");`. Le corrigé utilise `exec`.'
  },
  {
    id: 'exec-code-bilan', type: 'code', title: 'Le père fait le bilan', skills: ['exec.err', 'wait.status', 'exec.family'],
    q: `Variante qui mélange tout : un fils exécute \`mkdir /tmp/test\`. Le père attend, regarde le **code de sortie** et affiche \`Dossier cree\` si tout s'est bien passé (code 0), ou \`Echec, code 1\` (avec le vrai code) sinon.

Si \`mkdir\` ne peut pas être lancé, le fils se termine avec le code 127.`,
    starter: '',
    tests: [
      { name: 'le dossier n\'existe pas', out: 'Dossier cree\n' },
      { name: 'le dossier existe déjà', files: { '/tmp/test/ancien.txt': 'x' }, out: 'Echec, code 1\n' }
    ],
    must: [['WEXITSTATUS\\s*\\(', 'Le code se lit avec `WEXITSTATUS`.'], ['exec[lv]', 'Le fils doit utiliser une fonction `exec`.'], ['127', 'Prévois le code 127 si l\'`exec` échoue.']],
    noWarnings: true,
    hints: ['Le code de sortie de `mkdir` devient le code de sortie du fils : `wait(&ret)` le récupère.', 'Après le `perror`, `exit(127);` (`<stdlib.h>`) ou `return 127;`.', '`if (WIFEXITED(ret) && WEXITSTATUS(ret) == 0)`'],
    solution: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        execlp("mkdir", "", "/tmp/test", NULL);
        perror("mkdir");
        return 127;
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret) && WEXITSTATUS(ret) == 0)
        printf("Dossier cree\n");
    else if (WIFEXITED(ret))
        printf("Echec, code %d\n", WEXITSTATUS(ret));
    return 0;
}
`,
    solExpl: 'Le cours : « on se sert normalement de ça pour notifier si le fils a bien réussi l\'exécution de son code (0 = aucun souci) ». 127 est le code que le shell utilise pour « command not found ».'
  },
  {
    id: 'exec-argv', type: 'lesson', title: 'argc et argv', skills: ['exec.args'],
    body: `## Les paramètres de main

\`\`\`c
int main(int argc, char *argv[])
\`\`\`

Quand on tape \`./a.out ls -al\`, le programme reçoit :

| | Valeur |
|---|---|
| \`argc\` | \`3\` : le nombre d'arguments, **programme compris** |
| \`argv[0]\` | \`"./a.out"\` |
| \`argv[1]\` | \`"ls"\` |
| \`argv[2]\` | \`"-al"\` |
| \`argv[3]\` | \`NULL\` : \`argv[argc]\` vaut toujours \`NULL\` |

Chaque \`argv[i]\` est une **chaîne**, même si l'utilisateur a tapé un nombre : pour l'avoir en entier, il faut \`atoi(argv[1])\`.

## argv + 1

\`argv\` est un tableau de pointeurs. \`argv + 1\`, c'est **le même tableau, vu à partir de la case 1** :

\`\`\`c
argv      →  "./a.out"   "ls"   "-al"   NULL
argv + 1  →              "ls"   "-al"   NULL
\`\`\`

Regarde bien la deuxième ligne : un nom de programme, ses arguments, un \`NULL\` à la fin. C'est **exactement** la forme que \`execvp\` demande !

\`\`\`c
execvp(argv[1], argv+1);
\`\`\`

- le programme : \`argv[1]\` ;
- ses arguments : \`argv+1\`, dont la première case (\`"ls"\`) joue le rôle de l'argument fantôme.

> [!attention] Vérifier argc
> Si on lance \`./a.out\` sans rien, \`argv[1]\` vaut \`NULL\`. Toujours commencer par \`if (argc < 2) return 0;\`.`,
    after: '> [!astuce] Une faute dans le corrigé\n> Le texte du corrigé parle de `argc[1]` et `argc[argc - 1]` : il faut lire `argv[1]` et `argv[argc - 1]`. `argc` est un simple entier.',
    tryCode: String.raw`#include <stdio.h>

int main(int argc, char *argv[])
{
    printf("argc = %d\n", argc);
    for (int i = 0; i < argc; i++)
        printf("argv[%d] = %s\n", i, argv[i]);
    return 0;
}
`
  },
  {
    id: 'exec-predict-argv', type: 'predict', title: 'Lire argv', skills: ['exec.args'],
    q: 'Le programme est lancé avec `./main 2 ls -al`.',
    args: ['2', 'ls', '-al'],
    code: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    printf("%d\n", argc);
    printf("%s\n", argv[2]);
    int n = atoi(argv[1]);
    printf("%s\n", argv[1 + n]);
    char **suite = argv + 2;
    printf("%s %s\n", suite[0], suite[1]);
    return 0;
}
`,
    rows: 5,
    expl: '`argc` compte `./main` : 4. `argv[2]` est `ls`. `n` vaut 2, donc `argv[3]` est `-al`. Et `suite`, c\'est `argv` vu à partir de la case 2 : `suite[0]` est `ls`, `suite[1]` est `-al`.'
  },
  {
    id: 'exec-lines-args', type: 'lines', title: 'TD : exécuter un programme donné en argument, ligne par ligne', skills: ['exec.args', 'exec.family'],
    intro: '**« Écrire un programme qui prend en argument un programme et ses paramètres, et l\'exécute au sein d\'un processus fils, en gérant les cas d\'erreur possibles. »** Exemple : `./a.out ls -al`.',
    pre: INC,
    args: ['echo', 'Salut'],
    steps: [
      { ask: 'L\'en-tête de `main`, avec les arguments.', expect: ['int main(int argc, char *argv[])', 'int main(int argc, char **argv)'], mistakes: [['main\\s*\\(\\s*\\)', 'Il faut récupérer les arguments : `argc` et `argv`.']], expl: '' },
      { ask: 'Accolade ouvrante.', expect: ['{'], expl: '' },
      { ask: 'Teste si l\'utilisateur a oublié de donner un programme.', expect: ['if (argc < 2)', 'if (argc <= 1)', 'if (argc == 1)'], indent: '    ', mistakes: [['argc\\s*<\\s*1', '`argc` vaut au moins 1 : le nom de notre programme compte.']], expl: '' },
      { ask: 'Dans ce cas, on quitte.', expect: ['return 0;', 'return 1;'], indent: '        ', expl: '' },
      { ask: 'Crée un fils et teste si on est dedans, en une ligne.', expect: ['if (fork() == 0)'], indent: '    ', expl: '' },
      { ask: 'Accolade ouvrante du bloc du fils.', expect: ['{'], indent: '    ', expl: '' },
      { ask: 'Le fils devient le programme demandé, avec ses paramètres.', expect: ['execvp(argv[1], argv+1);', 'execvp(argv[1], &argv[1]);'], indent: '        ', hint: 'Tableau d\'arguments : `v`. Chercher dans le PATH : `p`. Programme : `argv[1]`. Arguments : à partir de la case 1.', mistakes: [['execlp', 'Les arguments sont dans un tableau : il faut la version `v`.'], ['argv\\s*\\+\\s*2', 'La première case du tableau est l\'argument fantôme : il faut partir de `argv+1`.'], ['execvp\\s*\\(\\s*argv\\[1\\]\\s*,\\s*argv\\s*\\)', '`argv` commence par `./a.out`. Il faut partir de la case suivante.'], ['argv\\[0\\]', '`argv[0]` est notre propre programme.']], expl: '`argv+1` est déjà terminé par `NULL` : rien à ajouter.' },
      { ask: 'Si on est encore là, c\'est raté : affiche l\'erreur, avec le nom du programme.', expect: ['perror(argv[1]);'], indent: '        ', mistakes: [['perror\\s*\\(\\s*"', 'Utilise plutôt le nom donné par l\'utilisateur : `argv[1]`.']], expl: '' },
      { ask: 'Le fils s\'arrête (avec un code d\'erreur).', expect: ['return 1;', 'exit(1);', 'return 127;', 'return 0;'], show: 'return 1;', indent: '        ', expl: '' },
      { ask: 'Accolade fermante.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Le père attend.', expect: ['wait(NULL);'], indent: '    ', expl: '' },
      { ask: 'Fin du programme.', expect: ['return 0;'], indent: '    ', expl: '' }
    ],
    post: '}',
    final: 'Cinq lignes utiles, et tu viens d\'écrire un mini-shell.'
  },
  {
    id: 'exec-code-args', type: 'code', title: 'TD : ./a.out ls -al, sans filet', skills: ['exec.args', 'exec.family', 'exec.err'], prof: true,
    q: `**Exercice du TD** : écris un programme qui prend en argument un programme et ses paramètres, et l'exécute au sein d'un processus fils, en gérant les cas d'erreur possibles.

Exemple : \`./a.out ls -al\`.`,
    starter: '',
    runCmd: './main ls -al',
    tests: [
      { name: './main echo un deux', args: ['echo', 'un', 'deux'], out: 'un deux\n', check: (r) => (execs(r).length === 1) || 'Le programme doit être lancé par un fils, avec exec.' },
      { name: './main commande_inconnue', args: ['commande_inconnue'], want: 'L\'erreur exacte : « No such file or directory »', check: (r) => /No such file or directory/.test(r.stderr + r.stdout) || 'L\'erreur exacte n\'est pas affichée (perror).' },
      { name: './main (aucun argument)', args: [], want: 'Rien, et surtout pas de plantage', check: (r) => !r.signal && !/Bad address|EFAULT/.test(r.stderr) || 'Sans argument, le programme ne doit pas tenter de lancer quoi que ce soit : vérifie argc.' }
    ],
    noWarnings: true,
    hints: ['`int main(int argc, char *argv[])`', '`if (argc < 2) return 0;`', '`execvp(argv[1], argv+1); perror(argv[1]);`'],
    solution: String.raw`#include <unistd.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <stdio.h>
#include <string.h>

int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    if (fork() == 0)
    {
        execvp(argv[1], argv+1);
        perror(argv[1]);
        return 1;
    }
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'exec-liste', type: 'lesson', title: 'Plusieurs commandes : 2 ls -al 1 pstree', skills: ['exec.args'],
    body: `## La question la plus longue du TD

« Adapter le programme précédent pour pouvoir mettre en argument une **liste** de programmes et paramètres, en précisant en amont combien d'arguments sont compris dans la commande. »

\`\`\`term
./a.out 2 ls -al 1 pstree
\`\`\`

se lit : « **2** mots : \`ls -al\` ; puis **1** mot : \`pstree\` ».

| Case | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| \`argv\` | \`./a.out\` | \`2\` | \`ls\` | \`-al\` | \`1\` | \`pstree\` | \`NULL\` |

## L'idée

On se place sur un nombre (case \`i\`), on lit combien de mots suivent (\`nbrArg\`), on lance la commande qui commence case \`i+1\`, puis on saute au nombre suivant : \`i += nbrArg + 1\`.

- \`i = 1\` : \`nbrArg = 2\`, commande en \`argv[2]\`, prochain \`i = 1 + 2 + 1 = 4\`.
- \`i = 4\` : \`nbrArg = 1\`, commande en \`argv[5]\`, prochain \`i = 4 + 1 + 1 = 6\` = \`argc\` : fini.

> [!pourquoi] Pourquoi ne pas donner directement argv+i+1 ?
> Parce qu'après \`ls -al\`, le tableau continue avec \`"1"\` et \`"pstree"\` : \`ls\` recevrait tout. Il faut **copier** les bons mots dans un petit tableau, et le terminer par \`NULL\`.`,
    annot: [
      { code: 'int nbrArg = 0;', expl: 'Déclaré **avant** la boucle : le `for` s\'en sert pour avancer.' },
      { code: 'for (int i = 1; i < argc; i += nbrArg+1)', expl: 'On saute le nombre et ses mots.', words: [['i = 1', 'La case 0 est `./a.out`.'], ['i += nbrArg+1', '`nbrArg` mots, plus le nombre lui-même.']] },
      { code: '{', expl: '' },
      { code: '    nbrArg = atoi(argv[i]);', expl: 'Convertit `"2"` en `2`. Si ce n\'est pas un nombre, `atoi` renvoie 0.' },
      { code: '    if (i + nbrArg >= argc || nbrArg == 0)', expl: 'Deux erreurs possibles : on annonce plus de mots qu\'il n\'en reste, ou ce n\'était pas un nombre.', words: [['i + nbrArg', 'La case du **dernier** mot de la commande : elle doit exister, donc être < `argc`.']] },
      { code: '        continue;', expl: 'On passe au tour suivant, sans rien lancer (`i` avance quand même).' },
      { code: '    char *args[nbrArg+1];', expl: 'Un tableau de pointeurs : les mots, **plus une case** pour le `NULL`.' },
      { code: '    memcpy(args, &argv[i+1], sizeof(char*)*nbrArg);', expl: 'Copie `nbrArg` pointeurs à partir de la case `i+1`. Une boucle `for (int j = 0; j < nbrArg; j++) args[j] = argv[i+1+j];` fait la même chose.' },
      { code: '    args[nbrArg] = NULL;', expl: 'La fin, obligatoire pour `execvp`.' },
      { code: '    if (fork() == 0)', expl: 'Un fils par commande.' },
      { code: '    {', expl: '' },
      { code: '        execvp(argv[i+1], args);', expl: '' },
      { code: '        perror(argv[i+1]);', expl: '' },
      { code: '        return 1;', expl: 'Indispensable ici ! Sans lui, un fils dont l\'`exec` échoue continuerait la **boucle** et relancerait les commandes suivantes. Le corrigé l\'oublie : avec `./a.out 1 rien 1 ls`, `ls` serait exécuté deux fois.' },
      { code: '    }', expl: '' },
      { code: '    wait(NULL);', expl: 'Dans la boucle : on attend que la commande soit finie avant de lancer la suivante.' },
      { code: '}', expl: '' }
    ]
  },
  {
    id: 'exec-qcm-liste', type: 'qcm', title: 'Suivre l\'indice', skills: ['exec.args'],
    q: 'Avec la boucle du corrigé, on lance `./a.out 3 echo a b 1 ls 2 cat x`. Quelles valeurs prend `i` au début de chaque tour ?',
    choices: [
      { t: '1, 4, 5, 7', why: 'Il faut sauter les `nbrArg` mots **et** le nombre lui-même : `nbrArg + 1`.' },
      { t: '1, 5, 7', ok: true, why: '1 → 1+3+1 = 5 → 5+1+1 = 7 → 7+2+1 = 10 = `argc` : fini.' },
      { t: '0, 4, 6', why: 'On commence à la case 1 : la case 0 est `./a.out`.' },
      { t: '1, 2, 3, 4, 5, 6, 7, 8, 9', why: 'On saute de nombre en nombre, pas de mot en mot.' }
    ]
  },
  {
    id: 'exec-code-liste', type: 'code', title: 'TD : ./a.out 2 ls -al 1 pstree', skills: ['exec.args', 'exec.family', 'exec.err'], prof: true,
    q: `**Exercice du TD** : adapte le programme précédent pour pouvoir mettre en argument une liste de programmes et de paramètres, en précisant en amont combien d'arguments sont compris dans chaque commande. Chaque commande est exécutée dans un fils, **l'une après l'autre**. Gère les cas d'erreur.

Exemple : \`./a.out 2 ls -al 1 pstree\`. Indication : \`int atoi(const char*)\` de \`stdlib.h\`.`,
    starter: String.raw`#include <unistd.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;

    return 0;
}
`,
    runCmd: './main 2 ls -al 1 pstree',
    tests: [
      { name: './main 2 echo un 3 echo deux trois', args: ['2', 'echo', 'un', '3', 'echo', 'deux', 'trois'], out: 'un\ndeux trois\n' },
      { name: './main 1 inconnu 2 echo ok', args: ['1', 'inconnu', '2', 'echo', 'ok'], out: 'ok\n', alt: [{ out: 'ok\nok\n', note: '`ok` est affiché **deux fois**. Le fils dont l\'`exec` a échoué continue la boucle, et lance lui aussi la commande suivante. Le corrigé du prof a ce défaut ; un `return 1;` juste après le `perror` le corrige.' }], want: '`ok` **une** seule fois, et une erreur pour `inconnu`', note: 'La première commande échoue, la deuxième doit quand même être lancée, une seule fois.', check: (r) => /No such file or directory/.test(r.stderr) || 'L\'erreur de la première commande n\'est pas affichée.' },
      { name: './main 5 echo a', args: ['5', 'echo', 'a'], out: '', want: 'Rien : 5 mots sont annoncés, il n\'y en a que 2', note: 'Il ne faut pas lire au-delà du tableau.', check: (r) => !r.signal || 'Le programme plante.' }
    ],
    noWarnings: true,
    hints: ['Une boucle dont l\'indice saute : `for (int i = 1; i < argc; i += nbrArg+1)`, avec `nbrArg` déclaré avant.', 'Vérifie `i + nbrArg >= argc || nbrArg == 0` avant de lancer quoi que ce soit.', 'Copie les mots dans `char *args[nbrArg+1];` et mets `NULL` dans la dernière case.', 'Après le `perror`, le fils doit s\'arrêter : `return 1;`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    int nbrArg = 0;
    for (int i = 1; i < argc; i += nbrArg+1)
    {
        nbrArg = atoi(argv[i]);
        if (i + nbrArg >= argc || nbrArg == 0)
            continue;
        char *args[nbrArg+1];
        memcpy(args, &argv[i+1], sizeof(char*)*nbrArg);
        args[nbrArg] = NULL;
        if (fork() == 0)
        {
            execvp(argv[i+1], args);
            perror(argv[i+1]);
            return 1;
        }
        wait(NULL);
    }
    return 0;
}
`,
    solExpl: 'Le corrigé du prof, avec le `return 1;` du fils en plus (sans lui, le deuxième test afficherait `ok` deux fois).'
  },
  {
    id: 'exec-bug-null', type: 'bug', title: 'Le tableau sans fin', skills: ['exec.args', 'exec.family'],
    q: 'Ce fils doit exécuter `echo Bonjour`. `execvp` échoue avec « Bad address », ou `echo` affiche n\'importe quoi. Corrige.',
    starter: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        char *args[2];
        args[0] = "echo";
        args[1] = "Bonjour";
        execvp("echo", args);
        perror("echo");
        return 1;
    }
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'echo Bonjour', out: 'Bonjour\n', check: (r) => { const e = execs(r)[0]; return (!!e && e.args.length === 2) || 'Le tableau d\'arguments n\'est pas correct.'; } }],
    must: [['NULL\\s*[;}]', 'Le tableau doit se terminer par `NULL`.']],
    hints: ['Comment `execvp` sait-il où le tableau s\'arrête ?', 'Une case de plus, avec `NULL`.'],
    solution: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        char *args[3];
        args[0] = "echo";
        args[1] = "Bonjour";
        args[2] = NULL;
        execvp("echo", args);
        perror("echo");
        return 1;
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: '`execvp` lit les cases jusqu\'à trouver `NULL`. Sans lui, il sort du tableau et lit ce qui se trouve derrière en mémoire.'
  },
  {
    id: 'exec-code-parallele', type: 'code', title: 'Toutes les commandes en même temps', skills: ['exec.args', 'exec.family', 'wait.wait'],
    q: `Le corrigé remarque : « on pourrait aussi lancer tous les fils à la fois ». Écris cette variante, plus simple : chaque argument est **une commande d'un seul mot** (\`./main date pwd\`). Tous les fils sont lancés **sans attendre**, puis le père les attend tous et affiche \`Termine\`.

Le test utilise deux programmes qui dorment 3 secondes : le tout doit durer 3 secondes, pas 6.`,
    starter: '',
    runCmd: './main date pwd',
    files: {},
    tests: [
      { name: './main pwd whoami', args: ['pwd', 'whoami'], unordered: true, want: 'Les deux résultats (dans un ordre quelconque), puis `Termine`', check: (r) => { if (execs(r).length !== 2) return `Il faut lancer 2 programmes (il y en a ${execs(r).length}).`; return /Termine\n$/.test(r.stdout) || '« Termine » doit être affiché à la fin.'; } },
      { name: 'les fils existent en même temps', args: ['yes_inconnu', 'pwd', 'whoami'], want: 'Trois `fork` d\'abord, les `wait` ensuite', check: (r) => { const f = forks(r); if (f.length !== 3) return `Il faut 3 fork, il y en a ${f.length}${f.length > 3 ? ' : un fils dont l\'exec échoue continue la boucle' : ''}.`; const i = r.kevents.findIndex((e) => e.type === 'reap'), l = r.kevents.lastIndexOf(f[2]); return i > l || 'Un wait a eu lieu avant le dernier fork : les fils sont lancés l\'un après l\'autre.'; } }
    ],
    noWarnings: true,
    hints: ['Première boucle : `fork` + `execlp(argv[i], argv[i], NULL);`.', 'Deuxième boucle : autant de `wait` que de commandes, donc `argc - 1`.', 'N\'oublie pas `perror` et `return 1;` dans le fils.'],
    solution: INC + String.raw`
int main(int argc, char *argv[])
{
    for (int i = 1; i < argc; i++)
    {
        if (fork() == 0)
        {
            execlp(argv[i], argv[i], NULL);
            perror(argv[i]);
            return 1;
        }
    }
    for (int i = 1; i < argc; i++)
        wait(NULL);
    printf("Termine\n");
    return 0;
}
`,
    solExpl: 'La seule différence avec la version séquentielle : les `wait` sont dans une **deuxième** boucle.'
  }
];

G.CONTENT_FICHES.exec = `### Le modèle
\`\`\`c
if (fork() == 0)
{
    execlp("ls", "", "/home/loic", "-al", NULL);
    perror("ls");      // seulement si exec a échoué
    return 1;
}
wait(NULL);
\`\`\`
- \`exec\` **remplace** le programme, garde le PID, et ne revient que s'il échoue.
- Argument fantôme (\`argv[0]\`) puis vrais arguments, puis \`NULL\`.

### Les lettres
**l** liste, **v** tableau, **p** cherche dans le PATH, **e** environnement.
- \`execlp("cat", "cat", "/proc/version", NULL);\`
- \`char *args[] = {"cat", "/proc/version", NULL}; execvp("cat", args);\`

### argc, argv
\`./a.out ls -al\` : \`argc = 3\`, \`argv[1] = "ls"\`, \`argv[argc] = NULL\`.
\`\`\`c
if (argc < 2) return 0;
if (fork() == 0)
{
    execvp(argv[1], argv+1);
    perror(argv[1]);
    return 1;
}
wait(NULL);
\`\`\`

### La liste de commandes
\`i += nbrArg+1\` ; vérifier \`i + nbrArg >= argc || nbrArg == 0\` ; copier dans \`char *args[nbrArg+1]\` ; \`args[nbrArg] = NULL\`.

### Qui affiche l'erreur ?
- Programme introuvable : notre \`perror\`.
- Programme lancé mais qui rate (\`mkdir\` sur un dossier existant) : le programme lui-même ; son code de sortie se lit avec \`WEXITSTATUS\`.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
