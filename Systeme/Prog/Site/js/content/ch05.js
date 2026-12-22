/* Révisions Prog Système : chapitre 5 — les signaux (cours, partie 4 ; TD, partie 2.1). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'sig');
ch.intro = 'Prévenir, réveiller, arrêter ou tuer un processus. La partie 2.1 du TD en entier : envoyer un signal avec `kill`, savoir qu\'un fils a été tué, et surtout **intercepter** un signal avec `sigaction`.';
const INC = '#include <unistd.h>\n#include <signal.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <stdio.h>\n';
const SLEEPER = '#include <unistd.h>\n#include <sys/types.h>\n\nint main()\n{\n    if (fork() == 0)\n        sleep(100);\n    return 0;\n}\n';
const USR1 = INC + String.raw`
void routine(int code)
{
    printf("J'ai recu le signal...\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    sleep(100);
    return 0;
}
`;
const CHLD = String.raw`#include <unistd.h>
#include <signal.h>
#include <sys/types.h>
#include <sys/wait.h>

void routine(int code)
{
    wait(NULL);
}

int main()
{
    if (fork() != 0)
    {
        struct sigaction sig = {0};
        sig.sa_handler = routine;
        sigaction(SIGCHLD, &sig, NULL);
        int x = 0;
        while (1)
            x++;
    }
    else
    {
        sleep(4);
    }
    return 0;
}
`;
// envoie un signal au fils (le n-ième créé) ou au père
const toSon = (s, n) => (k, p) => { const f = k.events.filter((e) => e.type === 'fork')[n || 0]; if (f) k.kill(k.term, f.child, CC.SIGNUM[s]); };
const sigs = (r, s) => r.kevents.filter((e) => e.type === 'signal' && e.sig === CC.SIGNUM[s]);
const CC = G.CC;

ch.items = [
  {
    id: 'sig-lecon', type: 'lesson', title: 'Un signal, c\'est quoi ?', skills: ['sig.basics'],
    body: `## Une tape sur l'épaule

Un **signal** est un petit message sans contenu envoyé à un processus : juste un **numéro**. Il arrive à n'importe quel moment et interrompt ce que le processus était en train de faire.

Face à un signal, un processus peut :

1. l'**ignorer** ;
2. exécuter la routine **par défaut** du noyau (presque toujours : mourir) ;
3. exécuter une routine **personnalisée**, écrite par toi.

## Ceux à connaître

| Signal | N° | Par défaut | D'où il vient |
|---|---|---|---|
| \`SIGINT\` | 2 | tue | \`Ctrl+C\` |
| \`SIGKILL\` | 9 | tue | \`kill -SIGKILL pid\` |
| \`SIGUSR1\`, \`SIGUSR2\` | 10, 12 | tue | rien de prévu : ils sont à toi |
| \`SIGTERM\` | 15 | tue | \`kill pid\`, sans option |
| \`SIGCHLD\` | 17 | ignoré | un **fils** se termine (ou s'arrête) |
| \`SIGCONT\` | 18 | relance | \`fg\`, \`bg\`, \`kill -SIGCONT pid\` |
| \`SIGSTOP\` | 19 | arrête (pause) | \`kill -SIGSTOP pid\` |
| \`SIGTSTP\` | 20 | arrête (pause) | \`Ctrl+Z\` |

> [!retenir] Deux signaux intouchables
> \`SIGKILL\` et \`SIGSTOP\` ne peuvent être ni ignorés, ni interceptés. Tous les autres, si.

> [!attention] Deux erreurs dans les diapos
> - Le cours donne le numéro 3 à \`SIGINT\` : c'est **2** (3, c'est \`SIGQUIT\`, envoyé par \`Ctrl+\\\`).
> - Il dit que \`SIGTSTP\` et \`SIGCONT\` ne peuvent pas être personnalisés : en réalité on peut (un éditeur comme \`vim\` intercepte \`Ctrl+Z\`). Seuls \`SIGKILL\` et \`SIGSTOP\` sont protégés.
>
> Si le prof pose la question avec ses diapos, réponds comme le cours. Et écris toujours le **nom** du signal, jamais son numéro : ça évite le problème.

« Tuer » a donc deux forces : \`SIGTERM\` est une demande polie (le programme peut l'intercepter pour ranger avant de partir), \`SIGKILL\` est sans appel.`
  },
  {
    id: 'sig-qcm-intouchable', type: 'qcm', title: 'Intouchables', skills: ['sig.basics'],
    q: 'Un programme installe une routine pour `SIGINT`, `SIGTERM` et `SIGUSR1`. Comment être **sûr** de pouvoir le tuer ?',
    choices: [
      { t: '`Ctrl+C` dans son terminal', why: '`Ctrl+C` envoie `SIGINT`, qu\'il intercepte.' },
      { t: '`kill pid`', why: 'Sans option, `kill` envoie `SIGTERM`, qu\'il intercepte aussi.' },
      { t: '`kill -SIGKILL pid`', ok: true, why: '`SIGKILL` ne peut être ni ignoré ni intercepté.' },
      { t: '`kill -SIGUSR1 pid`', why: 'Il intercepte `SIGUSR1` : ça lance juste sa routine.' }
    ]
  },
  {
    id: 'sig-shell-kill', type: 'shell', title: 'TD : terminer des processus avec kill', skills: ['sig.basics', 'proc.shell'],
    files: { 'main.c': SLEEPER }, noRunButton: true,
    q: `**Exercice du TD** : « Reprenons ce morceau de code. Terminer le et/ou les processus à l'aide de la commande shell \`kill\` et du signal \`SIGKILL\`. »

\`kill -SIGNAL pid\` envoie un signal. On en profite pour essayer aussi la pause (\`SIGSTOP\`) et la reprise (\`SIGCONT\`).`,
    goals: [
      { id: 'run', text: 'Compile et lance `main.c` : il laisse derrière lui un orphelin qui dort', check: (ev) => ev.type === 'done' && /\.\/main\b/.test(ev.line) },
      { id: 'ps', text: 'Récupère le PID de l\'orphelin avec `ps` ou `top` (`q` pour quitter `top`)', after: 'run', check: (ev) => (ev.type === 'done' && /^ps\b/.test(ev.line) && /main/.test(ev.out)) || (ev.type === 'done' && /^top\b/.test(ev.line)) },
      { id: 'stop', text: 'Mets-le en pause avec `SIGSTOP`', after: 'ps', check: (ev) => ev.type === 'kernel' && ev.e.type === 'arret' },
      { id: 't', text: 'Vérifie son état avec `ps aux` : que lis-tu dans la colonne STAT ?', after: 'stop', check: (ev) => ev.type === 'done' && /^ps\s+-?(aux|l|ax|el)/.test(ev.line) && /\sT\S*\s.*main/.test(ev.out), expl: '`T` (*stopped*) : le processus est arrêté, il reprendra avec `SIGCONT`.' },
      { id: 'cont', text: 'Relance-le avec `SIGCONT`', after: 't', check: (ev) => ev.type === 'kernel' && ev.e.type === 'reprise' },
      { id: 'kill', text: 'Termine-le avec `SIGKILL`', after: 'cont', check: (ev) => ev.type === 'kernel' && ev.e.type === 'exit' && ev.e.comm === 'main' && ev.e.sig === 9 }
    ],
    hints: ['`gcc main.c -o main` puis `./main`. Le terminal rend la main tout de suite.', '`ps` liste les processus de ce terminal, avec leur PID.', '`kill -SIGSTOP pid`, `kill -SIGCONT pid`, `kill -SIGKILL pid`.'],
    sol: ['gcc main.c -o main', './main', 'ps', 'kill -SIGSTOP {main}', 'ps aux', 'kill -SIGCONT {main}', 'kill -SIGKILL {main}'],
    after: 'Le corrigé : « on peut utiliser la commande kill avec le signal (en format macro ou en entier) et le pid de spécifié ». Donc `kill -SIGKILL pid`, `kill -KILL pid` et `kill -9 pid` sont équivalents.'
  },
  {
    id: 'sig-kill', type: 'lesson', title: 'Envoyer un signal en C : kill', skills: ['sig.basics'],
    body: `## La fonction kill

\`\`\`c
#include <signal.h>
int kill(pid_t pid, int signal);     // 0, ou -1 si erreur
\`\`\`

Malgré son nom, elle ne sert pas qu'à tuer : elle **envoie** n'importe quel signal.

À qui peut-on envoyer un signal ?

- à son **fils** : \`kill(fils, SIGUSR1)\`, avec le PID renvoyé par \`fork\` ;
- à son **père** : \`kill(getppid(), SIGUSR1)\` ;
- à soi-même : \`kill(getpid(), SIGUSR1)\`, ou plus court \`raise(SIGUSR1)\`.

> [!attention] Pas de kill(0, …) !
> Dans le fils, la variable \`fils\` vaut **0**. Or \`kill(0, signal)\` envoie le signal à **tout le groupe** de processus : père, fils et frères. Vérifie toujours que c'est bien le père qui appelle \`kill(fils, …)\`.

## L'exemple du cours : tuer son fils`,
    annot: [
      { code: 'int ret;', expl: '' },
      { code: 'pid_t fils = fork();', expl: 'Le père a besoin du PID de son fils pour lui envoyer un signal.' },
      { code: 'if (fils == 0)', expl: '' },
      { code: '    sleep(1);', expl: 'Le fils dort une seconde.' },
      { code: 'else', expl: '' },
      { code: '    kill(fils, SIGKILL);', expl: 'Le père le tue pendant son sommeil (ou même avant qu\'il ait commencé).' },
      { code: 'waitpid(fils, &ret, 0);', expl: 'Un processus tué par un signal devient zombie comme les autres : il faut l\'attendre.' },
      { code: 'if (WIFSIGNALED(ret))', expl: '`WIFEXITED(ret)` est **faux** ici : le fils n\'est pas mort de mort naturelle.', words: [['WIFSIGNALED', '**W**ait – **IF** – **SIGNALED** : « tué par un signal ? ». Le numéro du signal : `WTERMSIG(ret)`.']] },
      { code: '    printf("Il a ete assassine...\\n");', expl: 'Affiché par le père.' }
    ],
    after: 'Le fils exécute aussi le `waitpid`, s\'il a le temps d\'y arriver, mais il n\'a pas de fils : -1 tout de suite.',
    tryCode: INC + String.raw`
int main()
{
    int ret;
    pid_t fils = fork();
    if (fils == 0)
        sleep(1);
    else
        kill(fils, SIGKILL);
    waitpid(fils, &ret, 0);
    if (WIFSIGNALED(ret))
        printf("Il a ete assassine...\n");
    return 0;
}
`
  },
  {
    id: 'sig-code-tue', type: 'code', title: 'TD : mon fils a été tué', skills: ['sig.status', 'wait.status'], prof: true,
    q: `**Exercice du TD** : écris un programme où le père attend un fils qui dort longtemps (100 secondes), et remarque si son fils meurt d'un signal, en affichant \`Mon fils a ete tue...\`.

Si le fils se termine normalement, rien n'est affiché. Le test tue le fils depuis un autre terminal au bout de 2 secondes.`,
    starter: '',
    tests: [
      { name: 'le fils est tué (SIGKILL)', at: [[2, toSon('SIGKILL')]], out: 'Mon fils a ete tue...\n' },
      { name: 'le fils est tué (SIGTERM)', at: [[2, toSon('SIGTERM')]], out: 'Mon fils a ete tue...\n' },
      { name: 'le fils finit sa nuit', out: '', alt: [{ out: 'Mon fils a ete tue...\n', note: 'le message est affiché alors que personne n\'a été tué. À son réveil, le fils exécute lui aussi la suite, avec un `ret` jamais rempli (n\'importe quelle valeur). Le corrigé du prof a ce défaut ; un `return 0;` après le `sleep` du fils le corrige.' }], want: 'Rien', check: (r) => (r.kevents.some((e) => e.type === 'exit' && e.pid !== r.pid && e.t > 90e6)) || 'Le fils doit dormir 100 secondes.' }
    ],
    must: [['WIFSIGNALED\\s*\\(', 'Utilise la macro `WIFSIGNALED`.']],
    noWarnings: true,
    hints: ['`int ret; wait(&ret);`', '`if (WIFSIGNALED(ret))`', 'Le fils, à son réveil, ne doit pas exécuter la suite avec un `ret` jamais rempli : termine-le avec `return 0;`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    if (fork() == 0)
    {
        sleep(100);
        return 0;
    }
    int ret;
    wait(&ret);
    if (WIFSIGNALED(ret))
        printf("Mon fils a ete tue...\n");
    return 0;
}
`,
    solExpl: 'Dans le corrigé, le fils n\'a pas de `return 0;` : à son réveil il teste un `ret` jamais rempli (n\'importe quelle valeur). Le `return` évite ça.'
  },
  {
    id: 'sig-predict-status', type: 'predict', title: 'Mort naturelle ou pas ?', skills: ['sig.status', 'wait.status'],
    code: INC + '#include <stdlib.h>\n' + String.raw`
int main()
{
    int ret;
    for (int i = 0; i < 2; i++)
    {
        pid_t fils = fork();
        if (fils == 0)
        {
            sleep(5);
            exit(7);
        }
        if (i == 1)
            kill(fils, SIGTERM);
        waitpid(fils, &ret, 0);
        if (WIFEXITED(ret))
            printf("code %d\n", WEXITSTATUS(ret));
        if (WIFSIGNALED(ret))
            printf("signal %d\n", WTERMSIG(ret));
    }
    return 0;
}
`,
    rows: 3,
    expl: 'Le premier fils se termine tout seul avec le code 7. Le deuxième est tué par `SIGTERM`, le numéro 15. Les deux macros ne sont jamais vraies en même temps.'
  },
  {
    id: 'sig-code-bilan', type: 'code', title: 'Comment est-il mort ?', skills: ['sig.status', 'exec.args', 'exec.family'],
    q: `Variante qui combine deux questions du TD : \`./main commande arguments…\` exécute la commande dans un fils, puis le père affiche comment elle s'est terminée :

- \`Fin normale, code 0\` (avec le vrai code),
- ou \`Tuee par le signal 15\` (avec le vrai numéro).`,
    starter: '',
    runCmd: './main sleep 5',
    tests: [
      { name: './main true', args: ['true'], out: 'Fin normale, code 0\n' },
      { name: './main false', args: ['false'], out: 'Fin normale, code 1\n' },
      { name: './main sleep 50, tué par SIGTERM', args: ['sleep', '50'], at: [[1, toSon('SIGTERM')]], out: 'Tuee par le signal 15\n' }
    ],
    noWarnings: true,
    must: [['execvp\\s*\\(', 'Utilise `execvp`.']],
    hints: ['Reprends `execvp(argv[1], argv+1);`.', '`WIFEXITED` / `WEXITSTATUS` d\'un côté, `WIFSIGNALED` / `WTERMSIG` de l\'autre.'],
    solution: INC + String.raw`
int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    if (fork() == 0)
    {
        execvp(argv[1], argv+1);
        perror(argv[1]);
        return 127;
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        printf("Fin normale, code %d\n", WEXITSTATUS(ret));
    if (WIFSIGNALED(ret))
        printf("Tuee par le signal %d\n", WTERMSIG(ret));
    return 0;
}
`
  },
  {
    id: 'sig-stop', type: 'lesson', title: 'Fils arrêté, fils relancé', skills: ['sig.status'],
    body: `## Arrêté n'est pas terminé

Par défaut, \`waitpid\` attend la **mort** du fils. Un fils mis en pause par \`SIGSTOP\` ne le débloque pas. Pour être prévenu, on passe une option :

| Option de \`waitpid\` | Débloque aussi quand… | Macro pour vérifier |
|---|---|---|
| \`WUNTRACED\` | un fils est **arrêté** | \`WIFSTOPPED(ret)\` |
| \`WCONTINUED\` | un fils est **relancé** | \`WIFCONTINUED(ret)\` |

L'exemple du cours : le père arrête son fils, constate l'arrêt, le relance, puis attend sa vraie fin.`,
    annot: [
      { code: 'pid_t fils = fork();', expl: '' },
      { code: 'if (fils == 0)', expl: '' },
      { code: '    sleep(1);', expl: '' },
      { code: 'else', expl: '' },
      { code: '    kill(fils, SIGSTOP);', expl: 'Pause.' },
      { code: 'waitpid(fils, &ret, WUNTRACED);', expl: 'Se débloque dès que le fils est arrêté. Sans `WUNTRACED`, le père attendrait pour toujours : personne ne relancerait le fils.' },
      { code: 'if (WIFSTOPPED(ret))', expl: 'Vrai : il est arrêté, pas terminé.' },
      { code: '{', expl: '' },
      { code: '    kill(fils, SIGCONT);', expl: 'On le relance.' },
      { code: '    waitpid(fils, &ret, 0);', expl: 'Deuxième attente, normale cette fois : la fin du fils.' },
      { code: '}', expl: '' }
    ]
  },
  {
    id: 'sig-code-stop', type: 'code', title: 'Pause, reprise, fin', skills: ['sig.status', 'sig.basics'],
    q: `Le fils dort 2 secondes, affiche \`Fils termine\` et se termine. Le père, lui :

1. l'arrête tout de suite avec \`SIGSTOP\` et attend qu'il soit arrêté, puis affiche \`Fils arrete\` ;
2. dort 5 secondes, puis le relance ;
3. attend sa fin et affiche \`Fin\`.`,
    starter: '',
    tests: [{ name: 'arrêt puis reprise', out: 'Fils arrete\nFils termine\nFin\n', check: (r) => { if (!r.kevents.some((e) => e.type === 'arret')) return 'Le fils n\'a jamais été arrêté.'; const c = r.kevents.find((e) => e.type === 'reprise'); return (c && c.t > 4.5e6) || 'Le fils doit être relancé au bout de 5 secondes.'; } }],
    must: [['WUNTRACED', 'Pour savoir que le fils est arrêté : `waitpid(…, WUNTRACED)`.']],
    noWarnings: true,
    hints: ['`kill(fils, SIGSTOP);` puis `waitpid(fils, &ret, WUNTRACED);`', '`kill(fils, SIGCONT);` puis `waitpid(fils, &ret, 0);`'],
    solution: INC + String.raw`
int main()
{
    int ret;
    pid_t fils = fork();
    if (fils == 0)
    {
        sleep(2);
        printf("Fils termine\n");
        return 0;
    }
    kill(fils, SIGSTOP);
    waitpid(fils, &ret, WUNTRACED);
    if (WIFSTOPPED(ret))
        printf("Fils arrete\n");
    sleep(5);
    kill(fils, SIGCONT);
    waitpid(fils, &ret, 0);
    printf("Fin\n");
    return 0;
}
`
  },
  {
    id: 'sig-routine', type: 'lesson', title: 'Intercepter un signal : sigaction', skills: ['sig.action'],
    body: `## Deux ingrédients

1. Une **routine** : une fonction qui sera exécutée à l'arrivée du signal. Sa forme est imposée : \`void routine(int code)\`.
2. L'appel à **\`sigaction\`**, qui associe un signal à cette routine.

\`\`\`c
int sigaction(int signal, const struct sigaction *nouvelle, struct sigaction *ancienne);
\`\`\`

Le TD demande d'intercepter \`SIGUSR1\` et d'afficher un message personnalisé :`,
    annot: [
      { code: '#include <signal.h>', expl: 'Pour `sigaction`, `struct sigaction` et les noms `SIG…`. Le corrigé l\'oublie parfois (avec Debian, ça passe grâce à `<sys/wait.h>`, mais mets-le).' },
      { code: 'void routine(int code)', expl: '', words: [['int code', 'Le **numéro du signal** reçu. Le noyau remplit ce paramètre : une même routine peut ainsi servir à plusieurs signaux.'], ['void', 'Elle ne renvoie rien : c\'est le noyau qui l\'appelle, pas toi.']] },
      { code: '{', expl: '' },
      { code: '    printf("J\'ai recu le signal...\\n");', expl: '' },
      { code: '}', expl: 'À la fin de la routine, le programme **reprend** là où il avait été interrompu.' },
      { code: '', expl: '' },
      { code: 'int main()', expl: '' },
      { code: '{', expl: '' },
      { code: '    struct sigaction sig = {0};', expl: 'Une structure qui décrit ce qu\'il faut faire.', words: [['= {0}', 'Met **tous** les champs à zéro (il y en a d\'autres que `sa_handler`).']] },
      { code: '    sig.sa_handler = routine;', expl: 'On range la fonction dans le champ `sa_handler` (*handler* = gestionnaire).', words: [['routine', '**Sans parenthèses** : on donne la fonction, on ne l\'appelle pas.'], ['sa_handler', 'On peut aussi y mettre `SIG_IGN` (ignorer) ou `SIG_DFL` (comportement par défaut).']] },
      { code: '    sigaction(SIGUSR1, &sig, NULL);', expl: 'À partir de cette ligne, `SIGUSR1` déclenche `routine` au lieu de tuer le programme.', words: [['SIGUSR1', 'Le signal à intercepter.'], ['&sig', 'L\'**adresse** de la structure.'], ['NULL', 'On pourrait récupérer l\'ancienne routine ici. Ça ne nous intéresse pas.']] },
      { code: '    sleep(100);', expl: 'Le programme doit rester vivant assez longtemps pour recevoir le signal.' },
      { code: '    return 0;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] Le \`= {0}\` n'est pas dans le corrigé du prof
> Il écrit seulement \`struct sigaction sig;\`. Les autres champs, dont \`sa_flags\`, contiennent alors **n'importe quoi**. Le programme marche souvent, mais de temps en temps \`sa_flags\` contient par hasard une option qui veut dire « une seule fois » : la routine marche pour le premier signal, et le **deuxième tue le programme**. Avec \`= {0}\`, ça n'arrive jamais.

## Et signal() ?

\`signal(SIGUSR1, routine);\` fait la même chose en une ligne. Mais son comportement change d'un système à l'autre. Le corrigé le dit : « on aurait pu utiliser la fonction signal […] mais elle n'est pas portable ». À l'examen, utilise \`sigaction\`.`
  },
  {
    id: 'sig-lines-usr1', type: 'lines', title: 'sigaction, ligne par ligne', skills: ['sig.action'],
    intro: 'Le même programme, mais pour `SIGINT` : `Ctrl+C` ne doit plus tuer le programme, il affiche `Non !`.',
    pre: '#include <unistd.h>\n#include <signal.h>\n#include <stdio.h>\n',
    steps: [
      { ask: 'L\'en-tête de la routine, que tu appelleras `routine`, avec un paramètre `code`.', expect: ['void routine(int code)'], mistakes: [['^\\s*int\\s+routine', 'Une routine ne renvoie rien : `void`.'], ['\\(\\s*\\)', 'Elle reçoit le numéro du signal : `int code`.']], expl: '' },
      { ask: 'Accolade ouvrante.', expect: ['{'], expl: '' },
      { ask: 'Affiche `Non !` et un saut de ligne.', expect: ['printf("Non !\\n");'], indent: '    ', expl: '' },
      { ask: 'Accolade fermante.', expect: ['}'], expl: '' },
      { ask: 'Le début de `main`, sans arguments.', expect: ['int main()', 'int main(void)'], expl: '' },
      { ask: 'Accolade ouvrante.', expect: ['{'], expl: '' },
      { ask: 'Déclare la structure `sig`.', expect: ['struct sigaction sig = {0};', 'struct sigaction sig = {};', 'struct sigaction sig;'], show: 'struct sigaction sig = {0};', indent: '    ', mistakes: [['^\\s*sigaction\\s+sig', 'En C, il faut le mot `struct` devant.']], expl: 'Avec `= {0}`, tous les champs qu\'on n\'utilise pas valent 0. Le corrigé du prof écrit seulement `struct sigaction sig;` : c\'est accepté, mais moins sûr.' },
      { ask: 'Range la routine dans son champ.', expect: ['sig.sa_handler = routine;', 'sig.sa_handler = &routine;'], indent: '    ', mistakes: [['routine\\s*\\(', 'Pas de parenthèses : sinon tu **appelles** la fonction.'], ['->', '`sig` est une structure, pas un pointeur : utilise le point.']], expl: '' },
      { ask: 'Associe `SIGINT` à cette structure.', expect: ['sigaction(SIGINT, &sig, NULL);'], indent: '    ', mistakes: [[',\\s*sig\\s*,', 'Il faut l\'adresse de la structure : `&sig`.'], ['"SIGINT"', '`SIGINT` est une constante, pas une chaîne : pas de guillemets.'], ['SIGINT\\s*,\\s*&sig\\s*\\)', 'Il manque le troisième paramètre.']], expl: '' },
      { ask: 'Une boucle infinie…', expect: ['while (1)', 'while (1);', 'for (;;)'], show: 'while (1)', indent: '    ', expl: '' },
      { ask: '… qui dort jusqu\'au prochain signal, sans utiliser le processeur.', expect: ['pause();', 'sleep(100);', 'sleep(1);'], show: 'pause();', indent: '        ', hint: 'La fonction `pause()`.', expl: '`pause()` bloque jusqu\'à l\'arrivée d\'un signal. Avec la boucle, le programme se rendort après chaque `Ctrl+C`.' }
    ],
    post: '    return 0;\n}',
    until: 3, final: 'Pour l\'arrêter, il faudra utiliser autre chose que `Ctrl+C` : `kill`, `Ctrl+\\` ou `kill -SIGKILL`.'
  },
  {
    id: 'sig-code-usr1', type: 'code', title: 'TD : intercepter SIGUSR1', skills: ['sig.action'], prof: true,
    q: `**Exercice du TD** : écris un programme qui intercepte le signal \`SIGUSR1\` et affiche un message personnalisé : \`J'ai recu le signal...\`

Fais-le dormir assez longtemps (100 secondes) pour qu'on puisse lui envoyer le signal. Le test l'envoie au bout de 2 secondes.`,
    starter: '',
    tests: [{ name: 'kill -SIGUSR1', at: [[2, 'SIGUSR1']], out: 'J\'ai recu le signal...\n' }],
    must: [['sigaction\\s*\\(', 'Utilise `sigaction` (préféré à `signal` par le cours et le corrigé).']],
    noWarnings: true,
    hints: ['La routine : `void routine(int code)`.', 'Trois lignes dans `main` : la structure, son champ `sa_handler`, l\'appel à `sigaction`.', 'Puis `sleep(100);`.'],
    solution: USR1
  },
  {
    id: 'sig-shell-usr1', type: 'shell', title: 'TD : lui envoyer le signal avec kill', skills: ['sig.action', 'sig.basics', 'proc.shell'],
    files: { 'main.c': USR1 }, noRunButton: true,
    q: `**Exercice du TD** : « Faire en sorte que ce programme tourne indéfiniment, et lui envoyer le signal avec \`kill\`. »

Le programme est donné. Lance-le en arrière-plan avec \`&\` pour garder la main, ou ouvre un deuxième terminal avec « + ».`,
    goals: [
      { id: 'run', text: 'Compile et lance `./main` sans perdre la main', check: (ev) => ev.type === 'cmd' && /\.\/main\b/.test(ev.line) },
      { id: 'usr1', text: 'Envoie-lui `SIGUSR1` avec `kill` : le message s\'affiche', after: 'run', check: (ev) => ev.type === 'kernel' && ev.e.type === 'routine' && ev.e.sig === 10 },
      { id: 'fin', text: 'Regarde avec `ps` : le programme est-il toujours là ?', after: 'usr1', check: (ev) => ev.type === 'done' && /^ps\b/.test(ev.line), expl: 'Non ! Le signal a **réveillé** le `sleep(100)` : après la routine, `sleep` se termine tout de suite, et `main` arrive à `return 0;`.' },
      { id: 'usr2', text: 'Relance-le et envoie-lui cette fois `SIGUSR2`', after: 'fin', check: (ev) => ev.type === 'kernel' && ev.e.type === 'exit' && ev.e.comm === 'main' && ev.e.sig === 12, expl: 'Aucune routine n\'est prévue pour `SIGUSR2` : c\'est le comportement par défaut, le programme est tué (« User defined signal 2 »).' }
    ],
    hints: ['`gcc main.c -o main`, puis `./main &`. Le PID s\'affiche après `[1]`.', '`kill -SIGUSR1 pid`', 'Pour la suite : `./main &` puis `kill -SIGUSR2 pid`.'],
    sol: ['gcc main.c -o main', './main &', 'kill -SIGUSR1 {main}', 'ps', './main &', 'kill -SIGUSR2 {main}'],
    after: 'C\'est pour cette raison que le corrigé écrit : « soit faire une boucle infinie, soit le faire dormir suffisamment longtemps ». Avec le `sleep(100)`, un seul signal suffit à terminer le programme. Avec `while (1) pause();`, il en reçoit autant qu\'on veut.'
  },
  {
    id: 'sig-interrompt', type: 'lesson', title: 'Un signal interrompt ce qui bloque', skills: ['sig.action', 'sig.mask'],
    body: `## sleep, pause, wait, read…

Quand un signal **intercepté** arrive pendant un appel bloquant, le noyau exécute la routine, puis l'appel est **abandonné** :

| Appel | Après la routine |
|---|---|
| \`sleep(100)\` | se termine tout de suite ; renvoie les secondes qui restaient |
| \`pause()\` | se termine : c'est son rôle |
| \`wait(NULL)\` | renvoie **-1**, sans avoir attendu le fils (\`errno\` = \`EINTR\`) |
| \`read(…)\` | renvoie **-1** (\`errno\` = \`EINTR\`) |

> [!attention] Le wait interrompu
> Si le père intercepte \`SIGUSR1\` et reçoit ce signal pendant son \`wait\`, il n'attend plus son fils, et peut se terminer avant lui : un orphelin. Solution simple : \`while (wait(NULL) > 0 || errno == EINTR);\`, ou recommencer le \`wait\`.

## Tourner indéfiniment

Pour un programme qui réagit à **plusieurs** signaux, on boucle :

\`\`\`c
while (1)
    pause();        // dort jusqu'au prochain signal, puis recommence
\`\`\`

> [!astuce] pause ou boucle vide ?
> \`while (1);\` marche aussi, mais occupe le processeur à 100 % pour ne rien faire (c'est une **attente active**). \`pause()\` met le processus en état bloqué : il ne consomme rien.`
  },
  {
    id: 'sig-code-compte', type: 'code', title: 'Un programme qui ne s\'arrête plus', skills: ['sig.action'],
    q: `Variante du TD : le programme tourne **indéfiniment**.

- À chaque \`SIGUSR1\`, il affiche \`Signal numero n\`, où n compte les signaux reçus (1, 2, 3…).
- À la réception de \`SIGINT\` (\`Ctrl+C\`), il affiche \`Au revoir\` et se termine avec le code 0.`,
    starter: '',
    tests: [
      { name: 'trois SIGUSR1 puis Ctrl+C', at: [[1, 'SIGUSR1'], [2, 'SIGUSR1'], [3, 'SIGUSR1'], [4, 'SIGINT']], out: 'Signal numero 1\nSignal numero 2\nSignal numero 3\nAu revoir\n', code: 0 },
      { name: 'rien ne se passe pendant 30 s', until: 30, endless: true, out: '', want: 'Rien, mais le programme est toujours vivant', check: (r) => r.alive.some((p) => p.pid === r.pid) || 'Le programme s\'est arrêté tout seul.' }
    ],
    must: [['sigaction\\s*\\(', 'Utilise `sigaction`.']],
    noWarnings: true,
    hints: ['Le compteur doit survivre entre deux appels de la routine : une variable **globale**.', 'Une routine par signal, ou une seule avec `if (code == SIGINT)`.', 'Pour terminer : `exit(0);` dans la routine (`<stdlib.h>`).', '`while (1) pause();`'],
    solution: String.raw`#include <unistd.h>
#include <signal.h>
#include <sys/types.h>
#include <stdio.h>
#include <stdlib.h>

int n = 0;

void routine(int code)
{
    if (code == SIGINT)
    {
        printf("Au revoir\n");
        exit(0);
    }
    n++;
    printf("Signal numero %d\n", n);
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    sigaction(SIGINT, &sig, NULL);
    while (1)
        pause();
    return 0;
}
`,
    solExpl: 'Une seule routine pour deux signaux, comme le suggère le corrigé : « ce qui peut permettre d\'avoir une unique routine pour plusieurs signaux et gérer a posteriori en fonction du paramètre ». La variable est globale parce que `main` et la routine ne peuvent pas se passer d\'arguments.'
  },
  {
    id: 'sig-bug-routine', type: 'bug', title: 'La routine part trop tôt', skills: ['sig.action'],
    q: 'Ce programme affiche `Signal recu` dès le démarrage, sans qu\'on lui ait rien envoyé, et gcc proteste. Corrige-le.',
    starter: String.raw`#include <unistd.h>
#include <signal.h>
#include <stdio.h>

void routine(int code)
{
    printf("Signal recu\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine(SIGUSR1);
    sigaction(SIGUSR1, &sig, NULL);
    sleep(100);
    return 0;
}
`,
    tests: [{ name: 'un seul message, après le signal', at: [[3, 'SIGUSR1']], out: 'Signal recu\n', check: (r) => r.clock >= 2.9e6 || 'Le message est affiché avant le signal.' }],
    hints: ['Lis bien l\'erreur de gcc : « void value not ignored ».', '`routine(SIGUSR1)` **appelle** la fonction. Il faut donner la fonction elle-même.'],
    solution: String.raw`#include <unistd.h>
#include <signal.h>
#include <stdio.h>

void routine(int code)
{
    printf("Signal recu\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    sleep(100);
    return 0;
}
`
  },
  {
    id: 'sig-chld', type: 'lesson', title: 'SIGCHLD : ne plus avoir à attendre', skills: ['sig.chld'],
    body: `## Le problème

\`wait\` bloque le père. Mais si le père a du travail ? S'il ne fait pas \`wait\`, son fils devient zombie ; s'il le fait, il ne travaille plus.

La solution : quand un fils se termine, le noyau envoie **\`SIGCHLD\`** à son père. Il suffit d'intercepter ce signal et de faire le \`wait\` **dans la routine**. À ce moment-là, le fils est déjà mort : \`wait\` ne bloque pas.

C'est la question du TD : « un programme où le père réalise indéfiniment des additions mais intercepte le signal \`SIGCHLD\` lorsque son fils meurt et le gère correctement, et ce avec la fonction \`sigaction\` ».`,
    annot: [
      { code: 'void routine(int code)', expl: '' },
      { code: '{', expl: '' },
      { code: '    wait(NULL);', expl: 'Le fils vient de mourir : `wait` revient immédiatement, et le zombie disparaît.' },
      { code: '}', expl: '' },
      { code: '', expl: '' },
      { code: 'int main()', expl: '' },
      { code: '{', expl: '' },
      { code: '    if (fork() != 0)', expl: 'Le **père** (attention, c\'est `!= 0`).' },
      { code: '    {', expl: '' },
      { code: '        struct sigaction sig = {0};', expl: '' },
      { code: '        sig.sa_handler = routine;', expl: '' },
      { code: '        sigaction(SIGCHLD, &sig, NULL);', expl: 'Installe la routine pour `SIGCHLD`.' },
      { code: '        int x = 0;', expl: '' },
      { code: '        while (1)', expl: '' },
      { code: '            x++;', expl: 'Le père travaille, sans se soucier de son fils. Il sera interrompu un court instant par la routine, puis continuera.' },
      { code: '    }', expl: '' },
      { code: '    else', expl: '' },
      { code: '    {', expl: '' },
      { code: '        sleep(4);', expl: 'Le fils vit 4 secondes.' },
      { code: '    }', expl: '' },
      { code: '    return 0;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] Plusieurs fils ?
> Les signaux **ne se comptent pas** : si trois fils meurent presque en même temps, le père peut ne recevoir qu'**un seul** \`SIGCHLD\`. Avec un seul \`wait\` dans la routine, il resterait des zombies. La version complète :
>
> \`\`\`c
> void routine(int code)
> {
>     while (waitpid(-1, NULL, WNOHANG) > 0);
> }
> \`\`\`
>
> « Tant qu'il y a un fils déjà mort, attends-le, sans jamais bloquer. »

> [!pourquoi] Et si le fils meurt avant le sigaction ?
> Dans le corrigé, la routine est installée **après** le \`fork\`. Ici le fils dort 4 secondes, donc aucun risque. En général, il vaut mieux l'installer **avant** le \`fork\`, pour ne pas rater la mort d'un fils très rapide.`,
    tryCode: CHLD
  },
  {
    id: 'sig-code-sigchld', type: 'code', title: 'TD : additions sans fin et SIGCHLD', skills: ['sig.chld', 'sig.action'], prof: true,
    q: `**Exercice du TD** : écris un programme où le père réalise indéfiniment des additions, mais intercepte le signal \`SIGCHLD\` lorsque son fils meurt et le gère correctement, avec la fonction \`sigaction\`. Le fils dort 4 secondes puis se termine.

Le programme ne s'arrête jamais : c'est normal, le test le regarde pendant 8 secondes. (Rien à afficher.)`,
    starter: '',
    tests: [{ name: 'pendant 8 secondes', until: 8, endless: true, want: 'Le fils meurt au bout de 4 s, son père l\'attend aussitôt et continue ses additions', check: (r) => { const f = r.kevents.find((e) => e.type === 'exit' && e.pid !== r.pid); if (!r.kevents.some((e) => e.type === 'fork')) return 'Il faut créer un fils.'; if (!f) return 'Le fils devait se terminer au bout de 4 secondes.'; if (!r.alive.some((p) => p.pid === r.pid)) return 'Le père s\'est arrêté : il devait continuer ses additions sans fin.'; if (!r.kevents.some((e) => e.type === 'routine' && e.sig === 17)) return 'La routine n\'a pas été exécutée à la mort du fils.'; const w = r.kevents.find((e) => e.type === 'reap'); if (!w) return 'Le fils est resté zombie : il faut un wait dans la routine.'; return w.t - f.t < 5e5 || 'Le fils est resté zombie un moment.'; } }],
    must: [['sigaction\\s*\\(\\s*(SIGCHLD|17)', 'Associe `SIGCHLD` à une routine avec `sigaction`.'], ['while\\s*\\(\\s*1\\s*\\)|for\\s*\\(\\s*;\\s*;\\s*\\)|while\\s*\\(\\s*true', 'Le père doit faire une boucle infinie.']],
    noWarnings: true,
    hints: ['La routine ne contient que `wait(NULL);`.', 'Dans le père : la structure, `sa_handler`, `sigaction(SIGCHLD, &sig, NULL);`, puis `while (1) x++;`.', 'Dans le fils : `sleep(4);`.'],
    solution: CHLD
  },
  {
    id: 'sig-code-chld3', type: 'code', title: 'SIGCHLD avec plusieurs fils', skills: ['sig.chld', 'wait.waitpid', 'fork.loop'],
    q: `Le père crée **5 fils** qui dorment tous 2 secondes et meurent donc presque en même temps. Il doit ensuite travailler indéfiniment (une boucle \`pause()\` ou des additions), et **aucun** fils ne doit rester zombie.

Le test regarde le programme pendant 6 secondes.`,
    starter: '',
    tests: [{ name: 'cinq morts d\'un coup', until: 6, endless: true, scheds: ['pere', 'fils', 'hasard'], want: 'Les 5 fils sont attendus, le père est toujours là', check: (r) => { const f = r.kevents.filter((e) => e.type === 'fork').length; if (f !== 5) return `Il faut 5 fils (il y a ${f} fork).`; if (!r.alive.some((p) => p.pid === r.pid)) return 'Le père s\'est arrêté.'; const w = r.kevents.filter((e) => e.type === 'reap').length; return w === 5 || `${5 - w} fils ${5 - w > 1 ? 'sont restés zombies' : 'est resté zombie'} : un seul SIGCHLD peut annoncer plusieurs morts.`; } }],
    must: [['sigaction\\s*\\(', 'Utilise `sigaction`.']],
    noWarnings: true,
    hints: ['Installe la routine **avant** de créer les fils.', 'Dans la routine : `while (waitpid(-1, NULL, WNOHANG) > 0);`', 'Pourquoi `WNOHANG` ? Sans lui, la routine bloquerait en attendant les fils encore vivants.'],
    solution: String.raw`#include <unistd.h>
#include <signal.h>
#include <sys/types.h>
#include <sys/wait.h>

void routine(int code)
{
    while (waitpid(-1, NULL, WNOHANG) > 0);
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGCHLD, &sig, NULL);
    for (int i = 0; i < 5; i++)
    {
        if (fork() == 0)
        {
            sleep(2);
            return 0;
        }
    }
    while (1)
        pause();
    return 0;
}
`
  },
  {
    id: 'sig-heritage', type: 'lesson', title: 'Signaux et fork : qui hérite de quoi ?', skills: ['sig.action', 'fork.copy'],
    body: `## Le fils hérite des routines

Au moment du \`fork\`, le fils reçoit une copie de tout, **y compris des routines installées**. Si le père a intercepté \`SIGUSR1\` avant le \`fork\`, le fils l'intercepte aussi, de la même façon.

Ensuite, chacun est libre de changer : un \`sigaction\` dans le fils ne modifie que le fils.

> [!retenir] Avant ou après le fork ?
> - \`sigaction\` **avant** le \`fork\` : les deux ont la routine, dès leur naissance.
> - \`sigaction\` **après** : seul celui qui l'exécute est concerné.
> - \`exec\` efface les routines (le code n'existe plus), mais garde les signaux **ignorés**.

## Le piège de la course

\`\`\`c
pid_t fils = fork();
if (fils == 0)
{
    sigaction(SIGUSR1, &sig, NULL);    // trop tard ?
    sleep(100);
}
else
    kill(fils, SIGUSR1);
\`\`\`

Rien ne garantit que le fils ait exécuté son \`sigaction\` quand le \`kill\` arrive. Si le père est plus rapide, le fils n'a pas encore de routine : il est **tué**.

Le corrigé évite le problème en installant la routine **avant** le \`fork\` : le fils naît avec. Il fait aussi cette remarque pour le programme où le fils change de routine : « il existe un laps de temps où le fils a la même routine que le père, et donc si on lui envoie le signal à ce moment-là, alors cela exécutera l'ancienne routine ».`
  },
  {
    id: 'sig-code-fils', type: 'code', title: 'TD : envoyer le signal à son fils', skills: ['sig.action', 'sig.basics', 'fork.ret'], prof: true,
    q: `**Exercice du TD** : fais en sorte que le programme crée un fils et lui envoie le signal \`SIGUSR1\`, fils qui devra gérer ce signal en affichant \`J'ai recu le signal...\`. Le fils dort 100 secondes en attendant.

Le programme doit marcher quel que soit celui des deux qui démarre en premier.`,
    starter: '',
    tests: [{ name: 'le fils reçoit le signal', out: 'J\'ai recu le signal...\n', check: (r) => { const f = r.kevents.find((e) => e.type === 'fork'); if (!f) return 'Il faut créer un fils.'; const s = sigs(r, 'SIGUSR1')[0]; if (!s) return 'Aucun SIGUSR1 envoyé.'; return s.pid === f.child || 'Le signal n\'a pas été envoyé au fils.'; } }],
    must: [['sigaction\\s*\\(', 'Utilise `sigaction`.'], ['\\bkill\\s*\\(', 'Le père envoie le signal avec `kill`.']],
    noWarnings: true,
    hints: ['Installe la routine **avant** le `fork` : le fils en hérite.', 'Garde le PID du fils : `pid_t fils = fork();`', 'Dans le père : `kill(fils, SIGUSR1);`, puis `wait(NULL);`.'],
    solution: INC + String.raw`
void routine(int code)
{
    printf("J'ai recu le signal...\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    pid_t fils = fork();
    if (fils == 0)
        sleep(100);
    else
        kill(fils, SIGUSR1);
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Le corrigé : « si on définit une routine pour un signal avant une duplication, le fils va hériter de cette gestion du signal ». Sur ta machine, le signal arrive souvent **avant** que le fils s\'endorme : le message s\'affiche, puis il dort quand même ses 100 secondes. C\'est normal (`Ctrl+C` pour l\'arrêter).'
  },
  {
    id: 'sig-bug-course', type: 'bug', title: 'Parfois ça marche, parfois non', skills: ['sig.action', 'fork.ret'],
    q: 'Ce programme affiche parfois `Recu !`, et parfois rien du tout. Trouve pourquoi et corrige-le pour qu\'il marche **toujours**.',
    starter: INC + String.raw`
void routine(int code)
{
    printf("Recu !\n");
}

int main()
{
    pid_t fils = fork();
    if (fils == 0)
    {
        struct sigaction sig = {0};
        sig.sa_handler = routine;
        sigaction(SIGUSR1, &sig, NULL);
        sleep(100);
        return 0;
    }
    kill(fils, SIGUSR1);
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'quel que soit l\'ordre', out: 'Recu !\n' }],
    must: [['!\\b(sleep|usleep)\\s*\\([^)]*\\)\\s*;\\s*kill', 'Un `sleep` avant le `kill` rend le problème plus rare, mais ne le supprime pas. Il y a une vraie solution.']],
    hints: ['Que se passe-t-il si le père fait son `kill` avant que le fils ait eu le temps de faire son `sigaction` ?', 'Installe la routine avant le `fork`.'],
    solution: INC + String.raw`
void routine(int code)
{
    printf("Recu !\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    pid_t fils = fork();
    if (fils == 0)
    {
        sleep(100);
        return 0;
    }
    kill(fils, SIGUSR1);
    wait(NULL);
    return 0;
}
`,
    solExpl: 'C\'est une **course** entre le père et le fils. Seule la version où la routine existe déjà à la naissance du fils est sûre.'
  },
  {
    id: 'sig-code-diff', type: 'code', title: 'TD : le fils réagit différemment', skills: ['sig.action', 'fork.copy'], prof: true,
    q: `**Exercice du TD** : fais en sorte que le fils gère le signal \`SIGUSR1\` **différemment** du père :

- le père afficherait \`J'ai recu le signal...\` ;
- le fils affiche \`J'ai recu le signal et je suis le fils\`.

Le fils dort 100 secondes, le père l'attend. Le test envoie \`SIGUSR1\` au fils au bout de 2 secondes, puis (dans un autre test) au père.`,
    starter: '',
    tests: [
      { name: 'signal envoyé au fils', at: [[2, toSon('SIGUSR1')]], out: 'J\'ai recu le signal et je suis le fils\n' },
      { name: 'signal envoyé au père', at: [[2, 'SIGUSR1']], clean: false, out: 'J\'ai recu le signal...\n' }
    ],
    must: [['sigaction\\s*\\([\\s\\S]*sigaction\\s*\\(', 'Il faut deux `sigaction` : une pour chaque routine.']],
    noWarnings: true,
    hints: ['Deux routines : `routine` et `routine_fils`.', 'Première possibilité (celle du corrigé) : le père installe `routine` avant le `fork`, et le fils la remplace par la sienne.', 'Deuxième possibilité : chacun installe la sienne après le `fork`.'],
    solution: INC + String.raw`
void routine(int code)
{
    printf("J'ai recu le signal...\n");
}

void routine_fils(int code)
{
    printf("J'ai recu le signal et je suis le fils\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    pid_t fils = fork();
    if (fils == 0)
    {
        struct sigaction sig_fils = {0};
        sig_fils.sa_handler = routine_fils;
        sigaction(SIGUSR1, &sig_fils, NULL);
        sleep(100);
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Remarque : dans le deuxième test, le signal interrompt le `wait` du père, qui se termine en laissant son fils orphelin. Le corrigé ne s\'en occupe pas.'
  },
  {
    id: 'sig-qcm-wait', type: 'qcm', title: 'Le père reçoit le signal', skills: ['sig.action', 'wait.zombie'],
    q: 'Dans le programme précédent, le père est bloqué dans `wait(NULL);` et reçoit `SIGUSR1`, qu\'il intercepte. Que se passe-t-il ensuite ?',
    choices: [
      { t: 'La routine s\'exécute, puis le père retourne attendre son fils', why: 'Pas avec ce `sigaction` : l\'appel interrompu est abandonné.' },
      { t: 'La routine s\'exécute, `wait` renvoie -1, le père se termine et le fils devient orphelin', ok: true, why: '`wait` a été interrompu (`EINTR`). La ligne suivante est `return 0;`.' },
      { t: 'Le père est tué', why: 'Le signal est intercepté : la routine remplace la mort par défaut.' },
      { t: 'Le fils reçoit aussi le signal', why: 'Un signal est envoyé à un seul processus (sauf `kill(0, …)` ou `Ctrl+C`, qui visent tout le groupe).' }
    ]
  },
  {
    id: 'sig-predict-cours', type: 'predict', title: 'L\'exemple du cours', skills: ['sig.action', 'sig.status'],
    q: 'Au bout d\'une seconde, le fils envoie `SIGTERM` à son père (`getppid()`).',
    code: INC + String.raw`
pid_t fils;

void sigTerm(int code)
{
    printf("Mon fils a essaye de me tuer !\n");
    kill(fils, SIGKILL);
}

int main()
{
    int ret;
    struct sigaction psa;
    psa.sa_handler = sigTerm;
    sigaction(SIGTERM, &psa, NULL);
    fils = fork();
    if (fils == 0)
    {
        sleep(1);
        kill(getppid(), SIGTERM);
        while (1)
            pause();
    }
    while (waitpid(fils, &ret, 0) < 0);
    if (WIFSIGNALED(ret))
        printf("Il est mort par le signal %d\n", WTERMSIG(ret));
    return 0;
}
`,
    rows: 3,
    expl: 'Le père intercepte `SIGTERM` et se venge avec `SIGKILL` (9). La variable `fils` est **globale** pour que la routine puisse s\'en servir. Le `while` autour de `waitpid` sert à recommencer si le signal l\'a interrompu : dans le cours, ce n\'est pas fait, et la diapo le signale par « skip après sigterm ». Le `sleep(1)` a son importance : sans lui, le signal pourrait arriver avant que le père ait rangé le PID dans `fils`, et `kill(0, SIGKILL)` tuerait tout le groupe, père compris.'
  },
  {
    id: 'sig-autres', type: 'lesson', title: 'alarm, raise, et bloquer un signal', skills: ['sig.mask'],
    body: `## Les autres fonctions citées dans le cours

| Fonction | Rôle |
|---|---|
| \`raise(sig)\` | s'envoyer un signal à soi-même |
| \`alarm(n)\` | recevoir \`SIGALRM\` dans n secondes (par défaut, ça tue) |
| \`pause()\` | dormir jusqu'à l'arrivée d'un signal |
| \`sigprocmask(…)\` | **bloquer** des signaux : ils sont mis en attente |
| \`sigpending(…)\` | connaître les signaux en attente |
| \`sigsuspend(…)\` | débloquer des signaux **et** attendre, en une seule opération |

## Bloquer n'est pas ignorer

- **Ignorer** : le signal est perdu.
- **Bloquer** : le signal est gardé de côté, et livré quand on débloque (une seule fois, même s'il est arrivé dix fois).

\`\`\`c
sigset_t ens;
sigemptyset(&ens);                         // ensemble vide
sigaddset(&ens, SIGINT);                   // on y met SIGINT
sigprocmask(SIG_BLOCK, &ens, NULL);        // Ctrl+C est mis en attente
/* ... partie délicate ... */
sigprocmask(SIG_UNBLOCK, &ens, NULL);      // il est livré maintenant
\`\`\`

Le TD n'en parle pas : sache à quoi ça sert, sans plus.`
  },
  {
    id: 'sig-code-alarm', type: 'code', title: 'Minuteur', skills: ['sig.mask', 'sig.action'],
    q: `Écris un minuteur : \`./main 3\` attend 3 secondes grâce à \`alarm\`, puis affiche \`Driiing\` et se termine normalement (code 0). Sans argument, il ne fait rien.

Le programme ne doit pas utiliser \`sleep\`.`,
    starter: '',
    runCmd: './main 3',
    tests: [
      { name: './main 3', args: ['3'], out: 'Driiing\n', code: 0, check: (r) => (r.clock > 2.9e6 && r.clock < 3.6e6) || 'L\'alarme doit sonner au bout de 3 secondes.' },
      { name: './main', args: [], out: '', want: 'Rien', check: (r) => !r.signal || 'Le programme plante sans argument.' }
    ],
    must: [['!\\bsleep\\s*\\(', 'Sans `sleep` : utilise `alarm` et `pause`.'], ['\\balarm\\s*\\(', 'Utilise `alarm`.']],
    noWarnings: true,
    hints: ['Par défaut, `SIGALRM` tue le programme : il faut l\'intercepter.', '`alarm(atoi(argv[1])); pause();`'],
    solution: String.raw`#include <unistd.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>

void routine(int code)
{
    printf("Driiing\n");
}

int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGALRM, &sig, NULL);
    alarm(atoi(argv[1]));
    pause();
    return 0;
}
`
  }
];

G.CONTENT_FICHES.sig = `### À connaître
\`SIGINT\` (Ctrl+C), \`SIGTSTP\` (Ctrl+Z), \`SIGTERM\` (\`kill\` seul), \`SIGKILL\` (9), \`SIGSTOP\` / \`SIGCONT\`, \`SIGCHLD\` (un fils meurt), \`SIGUSR1\` / \`SIGUSR2\` (à toi).
- \`SIGKILL\` et \`SIGSTOP\` : impossibles à intercepter ou ignorer.

### Envoyer
- Terminal : \`kill -SIGUSR1 pid\` (PID avec \`ps\` ou \`top\`).
- C : \`kill(fils, SIGUSR1);\` — jamais depuis le fils, où \`fils\` vaut 0.

### Intercepter
\`\`\`c
void routine(int code)
{
    printf("J'ai recu le signal...\\n");
}
/* dans main */
struct sigaction sig = {0};        // tout à zéro
sig.sa_handler = routine;          // sans parenthèses
sigaction(SIGUSR1, &sig, NULL);
\`\`\`

### Fils tué par un signal
\`\`\`c
int ret;
wait(&ret);
if (WIFSIGNALED(ret))
    printf("Mon fils a ete tue...\\n");   // WTERMSIG(ret) : lequel
\`\`\`
Fils arrêté : \`waitpid(fils, &ret, WUNTRACED)\` puis \`WIFSTOPPED(ret)\`.

### SIGCHLD
\`wait(NULL);\` **dans** la routine : le père travaille sans laisser de zombie. Plusieurs fils : \`while (waitpid(-1, NULL, WNOHANG) > 0);\`

### Pièges
- Installer la routine **avant** le \`fork\` : le fils en hérite, pas de course.
- Un signal intercepté interrompt \`sleep\`, \`wait\`, \`read\`.
- \`while (1) pause();\` pour tourner sans fin sans occuper le processeur.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
