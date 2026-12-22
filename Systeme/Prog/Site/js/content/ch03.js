/* Révisions Prog Système : chapitre 3 — zombies, orphelins, wait et waitpid (cours, partie 3 ; TD, partie 1). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'wait');
ch.intro = 'La règle du TD : « sauf indications contraires, vous ferez tout pour éviter d\'avoir des processus zombies ou orphelins ». Ici on apprend à les reconnaître, à les éviter avec `wait` et `waitpid`, et à récupérer le code de sortie d\'un fils.';
const ORPH = String.raw`#include <unistd.h>
#include <sys/types.h>

int main()
{
    if (fork() == 0)
        sleep(100);
    return 0;
}
`;
const ZOMB = ORPH.replace('fork() == 0', 'fork() != 0');
const INC = '#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <stdio.h>\n';
const INCX = INC + '#include <stdlib.h>\n';
// durée (en secondes simulées) pendant laquelle chaque fils est resté zombie
const zombieTimes = (r) => r.kevents.filter((e) => e.type === 'exit' && e.pid !== r.pid).map((e) => { const w = r.kevents.find((x) => x.type === 'reap' && x.pid === e.pid); return ((w ? w.t : r.clock) - e.t) / 1e6; });

ch.items = [
  {
    id: 'wait-orphelin', type: 'lesson', title: 'L\'orphelin : le père meurt le premier', skills: ['wait.zombie'],
    body: `## Premier programme du TD

\`\`\`c
if (fork() == 0)
    sleep(100);
return 0;
\`\`\`

- Le **fils** entre dans le \`if\` et dort 100 secondes.
- Le **père** trouve la condition fausse, va directement à \`return 0;\` et se termine.

Le père est mort alors que son fils vit encore : le fils devient **orphelin**.

> [!retenir] Orphelin
> Processus dont le **père est terminé** avant lui. Le noyau le fait **adopter** par un processus système : \`init\` (PID 1), qui s'appelle aujourd'hui \`systemd\` sur Debian et Ubuntu.

Son PPID change donc : \`getppid()\` renvoie maintenant le PID du processus adoptif (1).

## Est-ce grave ?

L'orphelin continue de travailler normalement. Le problème est qu'il **échappe à notre contrôle** : le terminal a déjà rendu la main, \`Ctrl+C\` ne l'atteint plus, et personne n'attend son résultat. S'il a été créé par erreur, il faut le retrouver avec \`ps\` et le tuer avec \`kill\`.`
  },
  {
    id: 'wait-shell-orphelin', type: 'shell', title: 'TD : voir l\'orphelin avec pstree', skills: ['wait.zombie', 'proc.shell'],
    files: { 'main.c': ORPH }, noRunButton: true,
    q: '**Exercice du TD** : « Que fait-il ? L\'exécuter, et expliciter ce qu\'il se passe à l\'aide de la commande `pstree`. »\n\nPense à la réponse avant d\'exécuter : où sera le fils dans l\'arbre ?',
    goals: [
      { id: 'gcc', text: 'Compile `main.c` et lance `./main` (le terminal rend la main tout de suite : le père est déjà terminé)', check: (ev) => ev.type === 'done' && /\.\/main\b/.test(ev.line) },
      { id: 'tree', text: 'Affiche l\'arbre avec les PID et retrouve `main` : qui est son père maintenant ?', after: 'gcc', check: (ev) => ev.type === 'done' && /pstree\s.*-\w*p/.test(ev.line) && /main\(\d+\)/.test(ev.out), expl: '`main` est accroché directement à `systemd(1)` : il a été adopté.' },
      { id: 'ps', text: 'Vérifie avec `ps -ef` : la colonne PPID de `main` vaut 1', after: 'tree', check: (ev) => ev.type === 'done' && /ps\s+-ef/.test(ev.line) && /\d+\s+1\s+.*main/.test(ev.out) },
      { id: 'kill', text: 'Tue l\'orphelin avec `kill`', after: 'tree', check: (ev) => ev.type === 'kernel' && ev.e.type === 'exit' && ev.e.comm === 'main' && ev.e.sig > 0 }
    ],
    hints: ['`gcc main.c -o main` puis `./main`', '`pstree -p` : les PID sont entre parenthèses.', '`kill` suivi du PID lu dans l\'arbre.'],
    sol: ['gcc main.c -o main', './main', 'pstree -p', 'ps -ef', 'kill {main}'],
    after: 'Sur une vraie machine avec bureau graphique, l\'orphelin peut aussi être adopté par le `systemd` de ta session plutôt que par le PID 1. L\'idée est la même : un processus système prend la place du père.'
  },
  {
    id: 'wait-zombie', type: 'lesson', title: 'Le zombie : le fils meurt sans que son père le constate', skills: ['wait.zombie'],
    body: `## Deuxième programme du TD

Un seul caractère change :

\`\`\`c
if (fork() != 0)
    sleep(100);
return 0;
\`\`\`

Cette fois c'est le **père** qui dort, et le **fils** qui se termine tout de suite.

Quand un processus se termine, le noyau libère sa mémoire, mais garde sa ligne dans la table des processus, avec son **code de sortie**, en attendant que son père vienne la lire. Tant que le père n'a pas appelé \`wait\`, le fils est un **zombie**.

> [!retenir] Zombie
> Processus **terminé** mais dont le père n'a **pas constaté la mort** (pas de \`wait\`). Il n'exécute plus rien, mais il occupe un PID et une place dans la table des processus. Dans \`ps\` : état \`Z\`, \`<defunct>\`.

> [!attention] On ne peut pas tuer un zombie
> \`kill -9\` sur un zombie ne fait rien : il est déjà mort. Il disparaît quand son père fait \`wait\`, ou quand le père se termine (il est alors adopté par \`init\`, qui fait le \`wait\` à sa place).

## Orphelin ou zombie ?

| | Orphelin | Zombie |
|---|---|---|
| Qui est terminé ? | le **père** | le **fils** |
| Le fils travaille encore ? | oui | non |
| État dans \`ps\` | \`S\` ou \`R\`, PPID = 1 | \`Z\` (\`<defunct>\`) |
| Solution | le père attend avec \`wait\` | le père attend avec \`wait\` |

> [!astuce] La même solution pour les deux
> « Un \`wait\` par fils » règle les deux problèmes : si le fils est encore vivant, le père patiente (pas d'orphelin) ; s'il est déjà mort, le père constate son décès (plus de zombie).`
  },
  {
    id: 'wait-shell-zombie', type: 'shell', title: 'TD : voir le zombie', skills: ['wait.zombie', 'proc.shell'],
    files: { 'main.c': ZOMB }, noRunButton: true,
    q: '**Exercice du TD** : même question pour ce programme. Comme le père garde le terminal pendant 100 secondes, lance-le **en arrière-plan** (`&`) pour pouvoir taper d\'autres commandes.',
    goals: [
      { id: 'run', text: 'Compile, puis lance `./main` en arrière-plan', check: (ev) => ev.type === 'cmd' && /\.\/main\s*&\s*$/.test(ev.line) },
      { id: 'z', text: 'Trouve le zombie avec `ps aux` (ou `ps`) : quel est son état ?', after: 'run', check: (ev) => ev.type === 'done' && /^ps\b/.test(ev.line) && /<defunct>/.test(ev.out), expl: 'Le fils est noté `<defunct>`, et `Z` dans la colonne STAT de `ps aux`.' },
      { id: 'tree', text: 'Regarde l\'arbre avec `pstree -p` : le zombie est toujours sous son père', after: 'run', check: (ev) => ev.type === 'done' && /pstree/.test(ev.line) },
      { id: 'k9', text: 'Essaie de tuer le **zombie** avec `kill -9`, puis refais `ps` : il est toujours là', after: 'z', check: (ev, ctx) => { if (ev.type === 'kernel' && ev.e.type === 'signal' && ev.e.sig === 9) { const p = ctx.ws.world.k.procs.get(ev.e.pid); if (p && p.state === 'Z') ctx.data.k9 = true; } if (ev.type === 'cmd' && /^kill\s/.test(ev.line)) { const m = /(\d+)\s*$/.exec(ev.line), p = m && ctx.ws.world.k.procs.get(+m[1]); if (p && p.state === 'Z' && /-(9|KILL|SIGKILL)/.test(ev.line)) ctx.data.k9 = true; } return !!ctx.data.k9 && ev.type === 'done' && /^ps\b/.test(ev.line) && /<defunct>/.test(ev.out); } },
      { id: 'pere', text: 'Tue le **père** : le zombie disparaît aussi. Vérifie avec `ps`', after: 'k9', check: (ev, ctx) => ev.type === 'done' && /^ps\b/.test(ev.line) && !/main/.test(ev.out) }
    ],
    hints: ['`gcc main.c -o main` puis `./main &`', '`ps aux` montre l\'état dans la colonne STAT.', 'Le père a le plus petit des deux PID ; c\'est aussi celui affiché après `[1]`.'],
    sol: ['gcc main.c -o main', './main &', 'ps aux', 'pstree -p', 'kill -9 {main}', 'ps', 'kill {main^}', 'ps'],
    after: 'À la mort du père, le zombie est adopté par `systemd`, qui fait aussitôt le `wait` : la ligne disparaît enfin.'
  },
  {
    id: 'wait-qcm-qui', type: 'qcm', title: 'Orphelin, zombie ou rien ?', skills: ['wait.zombie'],
    q: 'Que devient le **fils** dans ce programme, pendant les 10 secondes ?',
    code: String.raw`if (fork() == 0)
    return 0;
sleep(10);
wait(NULL);
return 0;`,
    choices: [
      { t: 'Orphelin', why: 'Le père est vivant : il dort.' },
      { t: 'Zombie pendant 10 secondes, puis il disparaît', ok: true, why: 'Il se termine tout de suite, mais son père ne le constate qu\'après son `sleep`, avec le `wait`.' },
      { t: 'Rien de spécial, il disparaît tout de suite', why: 'Sa ligne reste dans la table tant que le père n\'a pas fait `wait`.' },
      { t: 'Il reste zombie pour toujours', why: 'Le `wait` arrive au bout de 10 secondes ; et de toute façon à la mort du père, `init` s\'en occupe.' }
    ]
  },
  {
    id: 'wait-lecon', type: 'lesson', title: 'wait : attendre un fils', skills: ['wait.wait'],
    body: `## Ce que fait wait

\`\`\`c
pid_t wait(int *etat);      // <sys/wait.h>
\`\`\`

- Si un fils est **déjà terminé** : \`wait\` revient tout de suite et fait disparaître le zombie.
- Si tous les fils sont **encore vivants** : le père est **bloqué** jusqu'à la fin de l'un d'eux.
- S'il n'y a **aucun fils** : \`wait\` revient tout de suite avec **-1**.

Il renvoie le **PID** du fils qui s'est terminé. Son paramètre est l'adresse d'un entier où ranger l'état de sortie ; avec \`NULL\`, on dit que l'état ne nous intéresse pas.

> [!attention] Un wait = un fils
> Un appel à \`wait\` n'attend qu'**un seul** fils, le premier qui se termine. Pour 5 fils, il faut 5 appels.

Voici le programme du TD corrigé :`,
    annot: [
      { code: '#include <unistd.h>', expl: '' },
      { code: '#include <sys/types.h>', expl: '' },
      { code: '#include <sys/wait.h>', expl: 'Pour `wait`. Le corrigé l\'oublie dans plusieurs exercices ; sans lui, gcc affiche « implicit declaration of function ‘wait’ ».' },
      { code: '', expl: '' },
      { code: 'int main()', expl: '' },
      { code: '{', expl: '' },
      { code: '    if (fork() == 0)', expl: '' },
      { code: '        sleep(100);', expl: 'Seul le fils dort.' },
      { code: '    wait(NULL);', expl: 'Exécuté par **les deux** ! Le père attend son fils, 100 secondes. Le fils, à son réveil, appelle aussi `wait` : comme il n\'a pas de fils, `wait` renvoie -1 tout de suite. Ça ne gêne pas.', words: [['NULL', 'On ne veut pas récupérer l\'état de sortie.']] },
      { code: '    return 0;', expl: 'Le fils se termine, ce qui débloque le père, qui se termine à son tour.' },
      { code: '}', expl: '' }
    ],
    after: `> [!examen] Ce que dit le corrigé
> « Le père va ici attendre qu'un de ses fils termine avant de continuer. […] Le fils fera aussi appel au wait, mais comme il n'a pas de fils lui-même, cela ne sera pas bloquant ni gênant. »`
  },
  {
    id: 'wait-code-orphelin', type: 'code', title: 'TD : corriger l\'orphelin', skills: ['wait.wait', 'wait.zombie'], prof: true,
    q: '**Exercice du TD** : modifie le programme pour que le fils ne devienne plus orphelin. Le fils doit toujours dormir 100 secondes.',
    starter: ORPH,
    tests: [{ name: 'pas d\'orphelin', want: 'Le fils dort 100 s, le père se termine après lui', check: (r) => { if (!r.kevents.some((e) => e.type === 'fork')) return 'Il faut toujours créer un fils.'; const f = r.kevents.find((e) => e.type === 'exit' && e.pid !== r.pid); return (f && f.t >= 99e6) || 'Le fils doit toujours dormir 100 secondes.'; } }],
    noWarnings: true,
    hints: ['Le père doit attendre avant son `return 0;`.', '`wait(NULL);`, et l\'include qui va avec.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>

int main()
{
    if (fork() == 0)
        sleep(100);
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'wait-code-zombie', type: 'code', title: 'TD : corriger le zombie', skills: ['wait.wait', 'wait.zombie'], prof: true,
    q: '**Exercice du TD** : dans ce programme le père dort pendant que son fils, déjà terminé, reste zombie. Corrige-le : le fils ne doit **jamais** rester zombie.',
    starter: ZOMB,
    tests: [{ name: 'pas de zombie', want: 'Le fils est attendu dès sa mort', check: (r) => { if (!r.kevents.some((e) => e.type === 'fork')) return 'Il faut toujours créer un fils.'; const z = Math.max(0, ...zombieTimes(r)); return z < 1 || `Le fils est resté zombie ${Math.round(z)} secondes : le père doit appeler wait avant de dormir.`; } }],
    noWarnings: true,
    hints: ['Si le `wait` est après le `sleep`, le fils reste zombie pendant tout le `sleep`.', 'Le père doit attendre **avant** de dormir, ou ne pas dormir du tout.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>

int main()
{
    if (fork() != 0)
    {
        wait(NULL);
        sleep(100);
    }
    return 0;
}
`,
    solExpl: 'Le corrigé dit que la solution est « strictement identique à la solution pour les orphelins » et réécrit le programme précédent (`if (fork() == 0) sleep(100); wait(NULL);`), où le père n\'a plus besoin de dormir. C\'est accepté aussi. Ici on garde le `sleep` du père, avec le `wait` **avant** : placé après, le zombie durerait 100 secondes.'
  },
  {
    id: 'wait-code-cent', type: 'code', title: 'TD : créer 100 orphelins', skills: ['wait.zombie', 'fork.loop'], prof: true,
    q: '**Exercice du TD** : écris un programme qui crée **100 processus orphelins**. (Exceptionnellement, on veut des orphelins !) Attention : ce doit être le père, et lui seul, qui crée les 100.',
    starter: '',
    tests: [{ name: '100 orphelins', clean: false, want: '100 `fork`, tous par le père, et 100 processus adoptés par `systemd`', check: (r) => { const f = r.kevents.filter((e) => e.type === 'fork'); const o = r.kevents.filter((e) => e.type === 'orphelin').length; if (f.length !== 100) return `Il y a ${f.length} fork au lieu de 100${f.length > 100 ? ' : les fils continuent la boucle (il manque break ou return)' : ''}.`; if (f.some((e) => e.pid !== r.pid)) return 'Ce doit être le père qui crée les 100 processus.'; return o === 100 || `${o} orphelins au lieu de 100 : les fils doivent être encore vivants quand le père se termine (sleep).`; } }],
    noWarnings: true,
    hints: ['Pars du programme qui crée **un** orphelin, et mets-le dans une boucle de 100 tours.', 'Après son `sleep(100)`, le fils doit quitter la boucle : `break;`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>

int main()
{
    for (int i = 0; i < 100; i++)
    {
        if (fork() == 0)
        {
            sleep(100);
            break;
        }
    }
    return 0;
}
`,
    solExpl: 'Le corrigé insiste : « il faut faire attention à ce que ce ne soit que le père qui fasse des enfants ». Le `break;` fait sortir le fils de la boucle ; `return 0;` marcherait aussi. Et « pour qu\'ils ne soient plus orphelins, il faudrait réaliser 100 appels à wait ».'
  },
  {
    id: 'wait-plusieurs', type: 'lesson', title: 'Attendre plusieurs fils', skills: ['wait.wait'],
    body: `## Autant de wait que de fils

\`\`\`c
for (int i = 0; i < 5; i++)
    wait(NULL);
\`\`\`

L'ordre dans lequel les fils se terminent n'a pas d'importance : chaque \`wait\` prend **le premier qui se présente**.

## Quand on ne connaît pas le nombre de fils

\`wait\` renvoie -1 quand il n'y a plus de fils. On peut donc écrire :

\`\`\`c
while (wait(NULL) > 0);     // tant qu'il reste des fils
\`\`\`

Le point-virgule est voulu : le corps de la boucle est vide, tout se passe dans la condition.

## L'exemple du cours

\`\`\`c
for (int i = 0; i < 10; i++)
    if (fork() == 0) break;
for (int i = 0; i < 10; i++)
{
    if (wait(NULL) > 0)
        printf("Fin d'un fils\\n");
}
\`\`\`

Les fils font \`break\` : ils continuent **eux aussi** avec la deuxième boucle. Mais ils n'ont pas de fils, donc leurs \`wait\` renvoient -1 et le \`if\` les empêche d'afficher.

> [!attention] wait n'attend que ses propres fils
> Ni ses petits-fils, ni ses frères. Chaque processus s'occupe des processus qu'il a créés lui-même.`
  },
  {
    id: 'wait-qcm-dix', type: 'qcm', title: 'L\'exemple du cours', skills: ['wait.wait', 'fork.loop'],
    q: 'Combien de fois `Fin d\'un fils` est-il affiché ?',
    code: String.raw`for (int i = 0; i < 10; i++)
    if (fork() == 0) break;
for (int i = 0; i < 10; i++)
{
    if (wait(NULL) > 0)
        printf("Fin d'un fils\n");
}`,
    choices: [
      { t: '10 fois', ok: true, why: 'Seul le père a des fils : ses 10 `wait` renvoient chacun un PID. Dans les fils, `wait` renvoie -1, donc rien ne s\'affiche.' },
      { t: '1 fois', why: 'Le père appelle `wait` 10 fois.' },
      { t: '100 fois', why: 'Les fils exécutent bien la deuxième boucle, mais ils n\'ont pas de fils : `wait` renvoie -1.' },
      { t: '1024 fois', why: 'Le `break` empêche les fils de créer d\'autres processus.' }
    ]
  },
  {
    id: 'wait-predict-ordre', type: 'predict', title: 'Le wait impose un ordre', skills: ['wait.wait', 'fork.ret'],
    code: INC + String.raw`
int main()
{
    printf("Debut\n");
    if (fork() == 0)
    {
        printf("Fils\n");
        return 0;
    }
    wait(NULL);
    printf("Pere\n");
    if (fork() == 0)
    {
        printf("Petit dernier\n");
        return 0;
    }
    wait(NULL);
    printf("Fin\n");
    return 0;
}
`,
    rows: 6,
    expl: 'Grâce aux `wait`, un seul ordre est possible : le père n\'affiche `Pere` qu\'après la fin du premier fils, et `Fin` qu\'après la fin du second.'
  },
  {
    id: 'wait-predict-sans-return', type: 'predict', title: 'Qui exécute la dernière ligne ?', skills: ['wait.wait', 'fork.ret', 'fork.tree'],
    code: INC + String.raw`
int main()
{
    if (fork() == 0)
        printf("A\n");
    else
        wait(NULL);
    printf("B\n");
    return 0;
}
`,
    rows: 4,
    expl: 'Le fils affiche `A`, puis continue : il affiche aussi `B`. Le père attend la fin du fils, puis affiche `B` à son tour. Donc A, B, B, dans cet ordre à coup sûr.'
  },
  {
    id: 'wait-status', type: 'lesson', title: 'Récupérer le code de sortie d\'un fils', skills: ['wait.status'],
    body: `## Le fils parle avec exit, le père écoute avec wait

Un fils ne peut pas modifier les variables de son père, mais il peut lui laisser un petit nombre en partant : son **code de sortie**, entre **0** et **255**.

- Le fils : \`exit(2);\` (\`<stdlib.h>\`), ou \`return 2;\` depuis \`main\`.
- Le père : \`int ret; wait(&ret);\`, puis il décode \`ret\`.

> [!attention] ret n'est pas le code de sortie
> L'entier rempli par \`wait\` contient plusieurs informations mélangées (code, signal…). Si le fils fait \`exit(2)\`, \`ret\` vaut 512 ! Il faut passer par les **macros** :
>
> - \`WIFEXITED(ret)\` : vrai si le fils s'est terminé **normalement** (pas tué par un signal) ;
> - \`WEXITSTATUS(ret)\` : le code de sortie, à lire **seulement si** \`WIFEXITED\` est vrai.

Moyen de lire leur nom : **W**ait – **IF** – **EXITED** (« si terminé »), et **W** – **EXIT** – **STATUS** (« état de sortie »).`,
    annot: [
      { code: 'if (fork() == 0)', expl: '' },
      { code: '    exit(2);', expl: 'Le fils se termine avec le code 2. Contrairement à `return`, `exit` termine le processus depuis n\'importe quelle fonction.', words: [['exit', 'Par convention : 0 = tout va bien, autre valeur = un problème, dont le numéro dit lequel.']] },
      { code: 'int ret;', expl: 'Une variable ordinaire du père.' },
      { code: 'wait(&ret);', expl: '`&ret` : on donne son **adresse** pour que `wait` puisse la remplir.' },
      { code: 'if (WIFEXITED(ret))', expl: 'Fin normale ?', words: [['ret', 'Les macros prennent la **valeur**, sans `&`.']] },
      { code: '    printf("Code : %d\\n", WEXITSTATUS(ret));', expl: 'Affiche `Code : 2`.' }
    ],
    after: 'Le shell fait exactement ça : `echo $?` affiche le `WEXITSTATUS` de la dernière commande.'
  },
  {
    id: 'wait-qcm-exit', type: 'qcm', title: 'Les limites du code de sortie', skills: ['wait.status'],
    q: 'Un fils calcule une somme qui vaut 300 et la renvoie avec `exit(300);`. Que lit le père avec `WEXITSTATUS` ?',
    choices: [
      { t: '300', why: 'Le code de sortie tient sur un seul octet : 0 à 255.' },
      { t: '44', ok: true, why: 'Seul le dernier octet est gardé : 300 − 256 = 44. Pour transmettre un vrai résultat, il faut un tube ou une mémoire partagée.' },
      { t: '255', why: 'La valeur n\'est pas plafonnée, elle est tronquée (modulo 256).' },
      { t: '-1', why: 'Le code lu est toujours entre 0 et 255.' }
    ]
  },
  {
    id: 'wait-predict-code', type: 'predict', title: 'Le fils répond', skills: ['wait.status', 'fork.copy'],
    code: INCX + String.raw`
int main()
{
    int n = 5;
    if (fork() == 0)
    {
        n = n + 1;
        exit(n);
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        printf("%d %d\n", n, WEXITSTATUS(ret));
    return 0;
}
`,
    rows: 2,
    expl: 'Le `n` du père n\'a pas bougé (5) : le fils a modifié sa copie. Mais il a transmis la valeur 6 par son code de sortie.'
  },
  {
    id: 'wait-bug-ret', type: 'bug', title: '768 ?', skills: ['wait.status'],
    q: 'Le fils se termine avec le code 3, et le père devrait afficher `Code : 3`. Il affiche autre chose. Corrige.',
    starter: INCX + String.raw`
int main()
{
    if (fork() == 0)
        exit(3);
    int ret;
    wait(&ret);
    printf("Code : %d\n", ret);
    return 0;
}
`,
    tests: [{ name: 'code 3', out: 'Code : 3\n' }],
    must: [['WIFEXITED\\s*\\(', 'Vérifie d\'abord avec `WIFEXITED(ret)` que le fils s\'est terminé normalement.'], ['WEXITSTATUS\\s*\\(', 'Utilise `WEXITSTATUS(ret)`.']],
    hints: ['`ret` contient l\'état complet, pas seulement le code.', '`if (WIFEXITED(ret))` puis `WEXITSTATUS(ret)`.'],
    solution: INCX + String.raw`
int main()
{
    if (fork() == 0)
        exit(3);
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        printf("Code : %d\n", WEXITSTATUS(ret));
    return 0;
}
`,
    solExpl: 'Le programme affichait 768 = 3 × 256 : le code est rangé dans le deuxième octet de `ret`.'
  },
  {
    id: 'wait-waitpid', type: 'lesson', title: 'waitpid : attendre un fils précis', skills: ['wait.waitpid'],
    body: `## Choisir qui on attend

\`\`\`c
pid_t waitpid(pid_t pid, int *etat, int options);
\`\`\`

| Paramètre | Valeur |
|---|---|
| \`pid\` | le PID du fils à attendre (**-1** : n'importe lequel) |
| \`etat\` | comme pour \`wait\` : \`&ret\` ou \`NULL\` |
| \`options\` | \`0\` : attente normale ; \`WNOHANG\` : ne pas bloquer |

\`wait(&ret)\` est donc exactement \`waitpid(-1, &ret, 0)\`.

Pour pouvoir désigner un fils, le père doit avoir **gardé son PID** : cette fois, on range le retour de \`fork\` dans une variable. C'est l'exercice du TD : *attendre le deuxième fils avant le premier*.`,
    annot: [
      { code: 'pid_t fils1 = fork();', expl: 'Dans le père, `fils1` contient le PID du premier fils. Dans le premier fils, il vaut 0.' },
      { code: 'if (fils1 == 0)', expl: '' },
      { code: '    return 0;', expl: 'Le premier fils s\'arrête : il ne créera pas le second.' },
      { code: 'pid_t fils2 = fork();', expl: 'Exécuté seulement par le père.' },
      { code: 'if (fils2 == 0)', expl: '' },
      { code: '    return 0;', expl: '' },
      { code: 'waitpid(fils2, NULL, 0);', expl: 'Bloque jusqu\'à la fin du **deuxième** fils, même si le premier est déjà terminé (il reste zombie un instant).' },
      { code: 'waitpid(fils1, NULL, 0);', expl: 'Puis le premier.' }
    ],
    after: `## WNOHANG : jeter un œil sans bloquer

\`waitpid(fils, &ret, WNOHANG)\` renvoie tout de suite :

- **0** si le fils n'est pas encore terminé ;
- son **PID** s'il vient d'être attendu ;
- **-1** en cas d'erreur.

Le père peut ainsi travailler pendant que son fils tourne, et vérifier de temps en temps.`
  },
  {
    id: 'wait-code-deux', type: 'code', title: 'TD : attendre le deuxième avant le premier', skills: ['wait.waitpid'], prof: true,
    q: '**Exercice du TD** : écris un programme où le père crée deux fils, et où il attend spécifiquement que son **deuxième** fils termine avant son premier. (Rien à afficher.)',
    starter: '',
    tests: [{ name: 'le deuxième d\'abord', want: 'Deux fils ; le deuxième créé est attendu en premier', check: (r) => { const f = r.kevents.filter((e) => e.type === 'fork' && e.pid === r.pid).map((e) => e.child); if (f.length !== 2) return `Le père doit créer 2 fils (il en crée ${f.length}).`; if (r.kevents.filter((e) => e.type === 'fork').length !== 2) return 'Un fils crée lui aussi un processus : il manque un return dans le premier fils.'; const w = r.kevents.filter((e) => e.type === 'reap').map((e) => e.pid); return (w[0] === f[1] && w[1] === f[0]) || 'Le premier fils a été attendu avant le deuxième.'; } }],
    must: [['waitpid\\s*\\(', 'Il faut `waitpid` pour choisir le fils.']],
    noWarnings: true,
    hints: ['Garde les PID : `pid_t fils1 = fork();`, puis `pid_t fils2 = fork();`.', 'Chaque fils se termine tout de suite (`return 0;`), avant le `fork` suivant.', '`waitpid(fils2, NULL, 0);` puis `waitpid(fils1, NULL, 0);`'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>

int main()
{
    pid_t fils1 = fork();
    if (fils1 == 0)
        return 0;
    pid_t fils2 = fork();
    if (fils2 == 0)
        return 0;
    waitpid(fils2, NULL, 0);
    waitpid(fils1, NULL, 0);
    return 0;
}
`
  },
  {
    id: 'wait-lines-codes', type: 'lines', title: 'TD : deux codes différents, ligne par ligne', skills: ['wait.status', 'wait.waitpid'],
    intro: 'Suite du TD : **« Le modifier pour que les deux fils renvoient un code retour différent et que leur père les affiche. »** Le début du programme est donné : le premier fils se termine avec le code 1.',
    pre: INCX + '\nint main()\n{\n    pid_t fils1 = fork();\n    if (fils1 == 0)\n        exit(1);',
    steps: [
      { ask: 'Crée le deuxième fils, en gardant son PID dans `fils2`.', expect: ['pid_t fils2 = fork();'], indent: '    ', mistakes: [['^\\s*fils2\\s*=', 'Il faut déclarer la variable : `pid_t fils2 = …`.']], expl: '' },
      { ask: 'Teste si on est dans ce deuxième fils.', expect: ['if (fils2 == 0)'], indent: '    ', expl: '' },
      { ask: 'Il se termine avec le code 2.', expect: ['exit(2);', 'return 2;'], show: 'exit(2);', indent: '        ', expl: '' },
      { ask: 'Le père déclare l\'entier `ret` qui recevra l\'état.', expect: ['int ret;'], indent: '    ', expl: '' },
      { ask: 'Il attend le **deuxième** fils, en récupérant son état dans `ret`.', expect: ['waitpid(fils2, &ret, 0);'], indent: '    ', hint: '`waitpid(` PID du fils `,` adresse de ret `,` pas d\'option `);`', mistakes: [[',\\s*ret\\s*,', '`waitpid` doit pouvoir **remplir** `ret` : il lui faut son adresse, `&ret`.'], ['fils1', 'C\'est le **deuxième** qu\'on attend d\'abord.'], ['^\\s*wait\\s*\\(', '`wait` prendrait n\'importe quel fils. Ici il faut choisir : `waitpid`.']], expl: '' },
      { ask: 'Si ce fils s\'est terminé normalement…', expect: ['if (WIFEXITED(ret))'], indent: '    ', mistakes: [['WIFEXITED\\s*\\(\\s*&', 'La macro prend la valeur, sans `&`.']], expl: '' },
      { ask: '… affiche `Code : ` suivi de son code et d\'un saut de ligne.', expect: ['printf("Code : %d\\n", WEXITSTATUS(ret));'], indent: '        ', mistakes: [[',\\s*ret\\s*\\)', '`ret` n\'est pas le code : il faut `WEXITSTATUS(ret)`.']], expl: '' },
      { ask: 'Même chose pour le premier fils : attends-le.', expect: ['waitpid(fils1, &ret, 0);'], indent: '    ', expl: 'On peut réutiliser la même variable `ret`.' },
      { ask: 'Teste sa fin normale.', expect: ['if (WIFEXITED(ret))'], indent: '    ', expl: '' },
      { ask: 'Affiche son code.', expect: ['printf("Code : %d\\n", WEXITSTATUS(ret));'], indent: '        ', expl: '' }
    ],
    post: '    return 0;\n}',
    final: 'C\'est le corrigé, ligne pour ligne. Il affiche toujours `Code : 2` puis `Code : 1`, quel que soit l\'ordre dans lequel les fils se terminent.'
  },
  {
    id: 'wait-code-codes', type: 'code', title: 'TD : les deux codes, sans filet', skills: ['wait.status', 'wait.waitpid'], prof: true,
    q: '**Exercice du TD** : le père crée deux fils qui se terminent avec les codes 1 et 2. Il attend le deuxième avant le premier et affiche leurs codes : `Code : 2`, puis `Code : 1`.',
    starter: '',
    tests: [{ name: 'codes 2 puis 1', out: 'Code : 2\nCode : 1\n' }],
    must: [['waitpid\\s*\\(', 'Utilise `waitpid`.'], ['WIFEXITED\\s*\\(', 'Vérifie que le fils s\'est terminé normalement : `WIFEXITED(ret)`.'], ['WEXITSTATUS\\s*\\(', 'Le code se lit avec `WEXITSTATUS(ret)`.']],
    noWarnings: true,
    hints: ['Include en plus : `<stdlib.h>` pour `exit`.', '`waitpid(fils2, &ret, 0);`', '`if (WIFEXITED(ret)) printf("Code : %d\\n", WEXITSTATUS(ret));`'],
    solution: String.raw`#include <unistd.h>
#include <sys/wait.h>
#include <sys/types.h>
#include <stdio.h>
#include <stdlib.h>

int main()
{
    pid_t fils1 = fork();
    if (fils1 == 0)
        exit(1);
    pid_t fils2 = fork();
    if (fils2 == 0)
        exit(2);
    int ret;
    waitpid(fils2, &ret, 0);
    if (WIFEXITED(ret))
        printf("Code : %d\n", WEXITSTATUS(ret));
    waitpid(fils1, &ret, 0);
    if (WIFEXITED(ret))
        printf("Code : %d\n", WEXITSTATUS(ret));
    return 0;
}
`
  },
  {
    id: 'wait-code-somme', type: 'code', title: 'Partager le travail entre des fils', skills: ['wait.status', 'fork.loop', 'wait.wait'],
    q: `Variante dans l'esprit du TD. Le père crée **4 fils**. Le fils numéro i (de 1 à 4) se termine avec le code i × i. Le père attend tous ses fils, additionne leurs codes et affiche le total :

\`\`\`term
Total : 30
\`\`\``,
    starter: '',
    tests: [{ name: 'total 30', out: 'Total : 30\n', check: (r) => { const f = r.kevents.filter((e) => e.type === 'fork' && e.pid === r.pid).length; if (f !== 4) return `Le père doit créer 4 fils (il en crée ${f}).`; const c = r.kevents.filter((e) => e.type === 'exit' && e.pid !== r.pid).map((e) => e.code).sort((a, b) => a - b).join(); return c === '1,4,9,16' || `Codes des fils : ${c}. Attendu : 1, 4, 9 et 16.`; } }],
    must: [['WEXITSTATUS\\s*\\(', 'Les codes se lisent avec `WEXITSTATUS`.']],
    noWarnings: true,
    hints: ['Boucle de création : `if (fork() == 0) exit(i * i);`.', 'Boucle d\'attente : `wait(&ret);` puis, si `WIFEXITED(ret)`, ajoute `WEXITSTATUS(ret)` au total.', 'Ici l\'ordre d\'attente ne compte pas : `wait` suffit.'],
    solution: INCX + String.raw`
int main()
{
    for (int i = 1; i <= 4; i++)
    {
        if (fork() == 0)
            exit(i * i);
    }
    int total = 0;
    for (int i = 0; i < 4; i++)
    {
        int ret;
        wait(&ret);
        if (WIFEXITED(ret))
            total = total + WEXITSTATUS(ret);
    }
    printf("Total : %d\n", total);
    return 0;
}
`,
    solExpl: 'Schéma classique : une boucle qui crée, une boucle qui attend. Ça ne marche que parce que chaque code tient entre 0 et 255.'
  },
  {
    id: 'wait-code-nohang', type: 'code', title: 'Travailler en attendant (WNOHANG)', skills: ['wait.waitpid'],
    q: `Le fils dort 3 secondes puis se termine. Pendant ce temps, le père ne reste pas bloqué : **une fois par seconde**, il regarde si son fils a fini. Tant que ce n'est pas le cas, il affiche \`J'attends...\`. Quand c'est fini, il affiche \`Fini\`.

Le nombre exact de \`J'attends...\` peut varier d'une unité.`,
    starter: '',
    tests: [{ name: '3 secondes', want: 'Trois ou quatre fois `J\'attends...`, puis `Fini`', check: (r) => (/^(J'attends\.\.\.\n){3,4}Fini\n$/.test(r.stdout) && r.clock < 5.5e6) || 'Attendu : 3 ou 4 lignes « J\'attends... » (une par seconde), puis « Fini ».' }],
    must: [['WNOHANG', 'Utilise l\'option `WNOHANG`.']],
    noWarnings: true,
    hints: ['`waitpid(fils, NULL, WNOHANG)` renvoie 0 tant que le fils n\'est pas terminé.', '`while (waitpid(fils, NULL, WNOHANG) == 0) { … sleep(1); }`'],
    solution: INC + String.raw`
int main()
{
    pid_t fils = fork();
    if (fils == 0)
    {
        sleep(3);
        return 0;
    }
    while (waitpid(fils, NULL, WNOHANG) == 0)
    {
        printf("J'attends...\n");
        sleep(1);
    }
    printf("Fini\n");
    return 0;
}
`,
    solExpl: 'Le dernier `waitpid`, celui qui renvoie le PID, a aussi fait disparaître le zombie : pas besoin d\'un `wait` de plus.'
  },
  {
    id: 'wait-bug-boucle', type: 'bug', title: 'Un fils a été oublié', skills: ['wait.wait', 'wait.zombie'],
    q: 'Ce programme crée 3 fils, mais il en laisse traîner derrière lui. Corrige-le pour qu\'il n\'y ait ni zombie ni orphelin, sans changer ce qui est affiché.',
    starter: INC + String.raw`
int main()
{
    for (int i = 1; i <= 3; i++)
    {
        if (fork() == 0)
        {
            sleep(i);
            printf("Fils %d\n", i);
            return 0;
        }
    }
    wait(NULL);
    printf("Fin\n");
    return 0;
}
`,
    tests: [{ name: 'tous attendus', out: 'Fils 1\nFils 2\nFils 3\nFin\n' }],
    hints: ['Combien de fils ? Combien de `wait` ?', 'Remplace le `wait` par une boucle.'],
    solution: INC + String.raw`
int main()
{
    for (int i = 1; i <= 3; i++)
    {
        if (fork() == 0)
        {
            sleep(i);
            printf("Fils %d\n", i);
            return 0;
        }
    }
    for (int i = 1; i <= 3; i++)
        wait(NULL);
    printf("Fin\n");
    return 0;
}
`,
    solExpl: 'Avec un seul `wait`, le père affichait `Fin` après le premier fils et se terminait : les fils 2 et 3 devenaient orphelins.'
  }
];

G.CONTENT_FICHES.wait = `### Orphelin ou zombie
| | Orphelin | Zombie |
|---|---|---|
| Terminé avant l'autre | le père | le fils |
| Conséquence | adopté par \`systemd\` (PID 1) | reste dans la table des processus (\`Z\`, \`<defunct>\`) |
| Remède | \`wait\` dans le père | \`wait\` dans le père |

### wait — \`<sys/wait.h>\`
- \`wait(NULL)\` : attend **un** fils, renvoie son PID, ou -1 s'il n'y en a plus.
- Un \`wait\` par fils : \`for (int i = 0; i < n; i++) wait(NULL);\` ou \`while (wait(NULL) > 0);\`

### waitpid
\`waitpid(fils, &ret, 0)\` : attend **ce** fils. \`-1\` : n'importe lequel. \`WNOHANG\` : ne bloque pas (0 si pas fini).

### Code de sortie
\`\`\`c
if (fork() == 0)
    exit(2);
int ret;
wait(&ret);
if (WIFEXITED(ret))
    printf("Code : %d\\n", WEXITSTATUS(ret));
\`\`\`
Entre 0 et 255. \`ret\` n'est **pas** le code (il vaudrait 512).

### Pièges
- \`wait\` après un long \`sleep\` : zombie pendant tout le \`sleep\`.
- \`waitpid(fils, ret, 0)\` sans \`&\`.
- Un seul \`wait\` pour plusieurs fils.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
