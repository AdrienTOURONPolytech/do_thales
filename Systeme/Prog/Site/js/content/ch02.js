/* Révisions Prog Système : chapitre 2 — fork (cours, partie 3 ; TD, partie 1). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'fork');
ch.intro = 'L\'appel système au centre de tout l\'examen. Savoir ce que `fork` renvoie, compter les processus, prévoir ce qui s\'affiche, et reconnaître les ordres possibles.';
const INC = '#include <unistd.h>\n#include <sys/types.h>\n#include <stdio.h>\n';

ch.items = [
  {
    id: 'fork-lecon', type: 'lesson', title: 'fork : un appel, deux retours', skills: ['fork.ret'],
    body: `## Se dupliquer

\`fork()\` demande au noyau de **dupliquer** le processus qui l'appelle. Après l'appel, il y a **deux** processus :

- le **père** : celui qui a appelé \`fork\` ;
- le **fils** : une copie du père, qui continue **au même endroit**, juste après le \`fork\`.

> [!attention] Le fils ne recommence pas au début
> Le fils n'exécute pas les lignes situées **avant** le \`fork\`. Il reprend à la sortie du \`fork\`, avec les mêmes variables et les mêmes valeurs que son père.

## Comment savoir qui on est ?

\`fork\` est appelé **une** fois mais il revient **deux** fois, avec une valeur différente dans chaque processus :

| Valeur renvoyée | Où ? |
|---|---|
| \`0\` | dans le **fils** |
| le **PID du fils** (> 0) | dans le **père** |
| \`-1\` | erreur, aucun fils n'a été créé (on est toujours dans le père) |

> [!astuce] Pour ne pas les confondre
> Le fils peut toujours retrouver son père avec \`getppid()\`, donc 0 lui suffit. Le père, lui, peut avoir plusieurs fils : il a besoin qu'on lui donne le numéro de celui qui vient de naître.

Voici l'exemple du cours, avec les trois cas :`,
    annot: [
      { code: '#include <unistd.h>', expl: 'Pour `fork`.' },
      { code: '#include <sys/types.h>', expl: 'Pour le type `pid_t`.' },
      { code: '#include <stdio.h>', expl: 'Pour `printf`.' },
      { code: '', expl: '' },
      { code: 'int main()', expl: '' },
      { code: '{', expl: '' },
      { code: '    pid_t pid = fork();', expl: 'Ici, un processus entre dans `fork`, deux en sortent. Chacun range **sa** valeur dans **sa** variable `pid`.', words: [['pid_t', 'Le type d\'un numéro de processus. Sous Linux c\'est un `int` (la diapo dit `long int`, mais `%d` est le bon format).'], ['fork()', 'Pas de paramètre.']] },
      { code: '    if (pid < 0)', expl: 'Cas d\'erreur : trop de processus, ou plus de mémoire. Aucun fils.' },
      { code: '        printf("Erreur de creation.\\n");', expl: '' },
      { code: '    else if (pid == 0)', expl: 'Vrai seulement dans le **fils**.', words: [['== 0', 'Attention : 0 n\'est pas le PID du fils ! C\'est juste un repère qui veut dire « tu es le fils ». Son vrai PID est `getpid()`.']] },
      { code: '        printf("Fils\\n");', expl: 'Exécuté par le fils uniquement.' },
      { code: '    else', expl: '`pid` est positif : on est dans le **père**.' },
      { code: '        printf("Pere\\n");', expl: 'Exécuté par le père uniquement.' },
      { code: '    return 0;', expl: 'Exécuté par **les deux** : chacun se termine.' },
      { code: '}', expl: '' }
    ],
    after: `## Dans quel ordre ?

> [!examen] L'ordre n'est pas garanti
> Après un \`fork\`, c'est l'**ordonnanceur** qui choisit lequel avance d'abord. « Pere » puis « Fils », ou l'inverse : les deux sont possibles. À l'examen, dis-le toujours.

Essaie dans le « Pas à pas » : tu verras la fenêtre d'un deuxième processus s'ouvrir au moment du \`fork\`.`,
    tryCode: INC + String.raw`
int main()
{
    pid_t pid = fork();
    if (pid < 0)
        printf("Erreur de creation.\n");
    else if (pid == 0)
        printf("Fils\n");
    else
        printf("Pere\n");
    return 0;
}
`
  },
  {
    id: 'fork-qcm-ret', type: 'qcm', title: 'La valeur de retour', skills: ['fork.ret'],
    q: 'Après `pid_t pid = fork();` réussi, que vaut `pid` **dans le fils** ?',
    choices: [
      { t: 'Le PID du fils', why: 'C\'est ce que reçoit le **père**.' },
      { t: 'Le PID du père', why: 'Le fils l\'obtient avec `getppid()`, pas avec `fork`.' },
      { t: '0', ok: true, why: '0 veut dire « tu es le fils ».' },
      { t: '-1', why: '-1 signale une erreur, renvoyée au père.' }
    ]
  },
  {
    id: 'fork-qcm-reprise', type: 'qcm', title: 'Où reprend le fils ?', skills: ['fork.ret'],
    q: 'Combien de lignes `A` et combien de lignes `B` sont affichées dans un terminal ?',
    code: String.raw`printf("A\n");
fork();
printf("B\n");`,
    choices: [
      { t: 'Une ligne A, deux lignes B', ok: true, why: '`A` est affiché avant la naissance du fils. `B` est exécuté par le père **et** par le fils.' },
      { t: 'Deux lignes A, deux lignes B', why: 'Le fils ne recommence pas depuis le début : il reprend juste après le `fork`.' },
      { t: 'Une ligne A, une ligne B', why: 'Après le `fork`, deux processus exécutent la suite.' },
      { t: 'Deux lignes A, une ligne B', why: 'C\'est l\'inverse.' }
    ]
  },
  {
    id: 'fork-lines', type: 'lines', title: 'Le père et son fils affichent leur pid (TD), ligne par ligne', skills: ['fork.ret'],
    intro: 'Exercice du TD : **« Écrire un programme où le père et son fils affichent leur pid. »** On le construit ligne par ligne, exactement comme le corrigé. Les `#include` sont déjà là.',
    pre: '#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <stdio.h>\n\nint main()\n{',
    steps: [
      { ask: 'Ligne 1 : crée un fils et entre dans un bloc réservé **au fils**. Le prof teste directement le retour de `fork` dans le `if`, sans variable.', expect: ['if (fork() == 0)', 'if (fork() == 0) {', 'if (!fork())'], show: 'if (fork() == 0)', indent: '    ', hint: 'Dans le fils, `fork()` vaut 0 : `if (fork() == 0)`', mistakes: [['fork\\(\\)\\s*=\\s*0', 'Un seul `=` est une affectation. Pour comparer : `==`.'], ['>\\s*0|!=\\s*0', 'Ce test est vrai dans le **père**. On veut le fils.']], expl: 'Pas besoin de garder le PID du fils ici : on n\'attendra pas un fils précis.' },
      { ask: 'Ligne 2 : ouvre le bloc.', expect: ['{'], indent: '    ', expl: '' },
      { ask: 'Ligne 3 : le fils affiche `Fils : ` suivi de **son** PID et d\'un saut de ligne.', expect: ['printf("Fils : %d\\n", getpid());'], indent: '        ', hint: '`printf("Fils : %d\\n", getpid());`', mistakes: [['getppid', '`getppid` donne le PID du **père**.']], expl: '' },
      { ask: 'Ligne 4 : le fils a fini son travail, il doit **s\'arrêter là**.', expect: ['return 0;', 'exit(0);'], show: 'return 0;', indent: '        ', hint: '`return 0;` dans `main` termine le processus.', expl: 'Sans ce `return`, le fils continuerait et afficherait aussi la ligne du père ! C\'est l\'oubli le plus fréquent.' },
      { ask: 'Ligne 5 : ferme le bloc du fils.', expect: ['}'], indent: '    ', expl: 'À partir d\'ici, **seul le père** s\'exécute : pas besoin de `else`.' },
      { ask: 'Ligne 6 : le père affiche `Pere : ` suivi de son PID.', expect: ['printf("Pere : %d\\n", getpid());'], indent: '    ', expl: '' },
      { ask: 'Ligne 7 : le père attend la fin de son fils (sans récupérer son état).', expect: ['wait(NULL);'], indent: '    ', hint: '`wait(NULL);`', expl: 'Ça évite que le fils devienne orphelin ou zombie. On détaille au chapitre suivant ; pour l\'instant, retiens : **un `wait` par fils**.' },
      { ask: 'Ligne 8 : fin normale du père.', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 9 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'C\'est mot pour mot la structure du corrigé : `if (fork() == 0) { … return 0; }` puis la suite du père et `wait(NULL)`. Presque tous les exercices de l\'examen commencent comme ça.'
  },
  {
    id: 'fork-code-pid', type: 'code', title: 'Le même, sans filet', skills: ['fork.ret'], prof: true,
    q: '**Exercice du TD** : écris un programme où le père et son fils affichent leur pid. Format : `Fils : 1234` et `Pere : 1233`. Ni zombie, ni orphelin.',
    starter: '',
    unordered: true,
    tests: [{ name: 'père et fils', check: (r) => { const f = /^Fils : (\d+)$/m.exec(r.stdout), p = /^Pere : (\d+)$/m.exec(r.stdout); if (!f || !p) return 'Il faut une ligne `Fils : …` et une ligne `Pere : …`.'; if (r.stdout.trim().split('\n').length !== 2) return 'Il y a trop de lignes : un des processus affiche aussi la ligne de l\'autre (il manque un `return 0;` dans le fils ?).'; return (+p[1] === r.pid && f[1] !== p[1]) || 'Les numéros ne sont pas les bons : chacun affiche son propre `getpid()`.'; }, want: 'Une ligne `Fils : …` et une ligne `Pere : …`, dans un ordre quelconque' }],
    noWarnings: true,
    hints: ['Commence par les quatre `#include` : `unistd.h`, `sys/types.h`, `sys/wait.h`, `stdio.h`.', 'Le bloc du fils se termine par `return 0;`.', 'Après le bloc : l\'affichage du père, `wait(NULL);`, `return 0;`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    if (fork() == 0)
    {
        printf("Fils : %d\n", getpid());
        return 0;
    }
    printf("Pere : %d\n", getpid());
    wait(NULL);
    return 0;
}
`,
    solExpl: 'C\'est le code du corrigé, avec les `#include` au complet : le corrigé ne met pas `<sys/wait.h>` (pour `wait`) ni `<stdio.h>` (pour `printf`), ce que gcc signale par « implicit declaration ». L\'énoncé demande d\'inclure les bonnes bibliothèques : sur ta copie, mets-les.'
  },
  {
    id: 'fork-compter', type: 'lesson', title: 'Compter les processus', skills: ['fork.tree'],
    body: `## Chaque fork double

Première question du TD :

\`\`\`c
fork();
fork();
printf("Bonjour\\n");
\`\`\`

Combien de \`Bonjour\` ? Suis les processus :

1. au départ : **P** ;
2. premier \`fork\` : P crée F1. Il y a **2** processus, et tous les deux exécutent la suite ;
3. deuxième \`fork\` : P crée F2, **et F1 crée FF1**. Il y a **4** processus ;
4. les quatre exécutent le \`printf\` : **4** \`Bonjour\`.

L'arbre :

\`\`\`term
P
├── F1
│   └── FF1
└── F2
\`\`\`

> [!retenir] La règle du corrigé
> Avec n appels à \`fork\` à la suite, exécutés par tous, on a **2ⁿ processus** : 1 fork → 2, 2 forks → 4, 3 forks → 8. Dont 2ⁿ − 1 créés (le premier existait déjà).

Avec un troisième \`fork\` avant le \`printf\`, on a donc **8** \`Bonjour\` (deuxième partie de la question).

## Le risque

La croissance est **exponentielle** : on arrive vite à la limite du nombre de processus, et la machine se bloque. La commande \`ulimit -u\` affiche le nombre maximal de processus d'un utilisateur (quelques dizaines de milliers sur une Debian). Quand elle est atteinte, \`fork\` renvoie -1.

## Quand la formule 2ⁿ ne marche pas

Elle suppose que **tous** les processus exécutent **tous** les \`fork\`. Dès qu'il y a un \`if\`, un \`return\` ou un \`break\`, il faut dessiner l'arbre :

\`\`\`c
if (fork() == 0)
    fork();
printf("X\\n");
\`\`\`

P crée F. Seul F entre dans le \`if\` et crée FF. Ça fait 3 processus, donc 3 \`X\`.

> [!astuce] Méthode sur papier
> 1. Écris les processus sur une ligne.
> 2. Pour chaque ligne avec un \`fork\`, demande-toi **quels** processus l'exécutent : chacun en ajoute un.
> 3. Pour chaque \`printf\`, compte combien de processus passent dessus.`
  },
  {
    id: 'fork-predict-bonjour', type: 'predict', title: 'TD, question 1', skills: ['fork.tree'],
    code: INC + String.raw`
int main()
{
    fork();
    fork();
    printf("Bonjour\n");
    return 0;
}
`,
    rows: 5, unordered: true,
    expl: 'P, F1, F2 et FF1 (le fils de F1) : 4 processus, 4 `Bonjour`. Remarque : personne n\'attend ses fils, donc certains peuvent finir orphelins.'
  },
  {
    id: 'fork-qcm-trois', type: 'qcm', title: 'Trois forks', skills: ['fork.tree'],
    q: 'On ajoute un troisième `fork();` avant le `printf`. Combien de `Bonjour` ? Et combien de processus ont été **créés** par `fork` ?',
    choices: [
      { t: '6 Bonjour, 3 créés', why: 'Chaque `fork` est exécuté par **tous** les processus présents, pas seulement par le premier.' },
      { t: '8 Bonjour, 8 créés', why: 'Presque : le tout premier processus existait déjà.' },
      { t: '8 Bonjour, 7 créés', ok: true, why: '2³ = 8 processus au total, dont le père d\'origine : 7 créés.' },
      { t: '9 Bonjour, 8 créés', why: 'Le nombre de processus double à chaque `fork` : 2, 4, 8.' }
    ]
  },
  {
    id: 'fork-predict-if', type: 'predict', title: 'Avec un if', skills: ['fork.tree', 'fork.ret'],
    code: INC + String.raw`
int main()
{
    if (fork() == 0)
    {
        printf("A\n");
        fork();
        printf("B\n");
        return 0;
    }
    printf("C\n");
    return 0;
}
`,
    rows: 5, unordered: true,
    expl: 'Le fils affiche `A`, puis crée un petit-fils : tous deux affichent `B`, puis s\'arrêtent (`return 0`). Le père affiche `C`. Il y a donc un A, deux B, un C. Le `A` est toujours avant les `B`, mais `C` peut arriver n\'importe quand.'
  },
  {
    id: 'fork-qcm-ou', type: 'qcm', title: 'fork dans une condition', skills: ['fork.tree', 'fork.ret'],
    q: 'Combien de processus au total (père compris) après cette instruction ?',
    code: 'if (fork() && fork())\n    printf("X\\n");',
    choices: [
      { t: '2', why: 'Le deuxième `fork` est bien exécuté… par un des deux processus.' },
      { t: '3', ok: true, why: 'Le premier `fork` vaut 0 dans F1 : `0 && …` est faux, F1 n\'évalue **pas** le deuxième. Seul P (valeur > 0) exécute le deuxième `fork` et crée F2. Total : P, F1, F2. Seul P affiche X.' },
      { t: '4', why: 'Ce serait le cas si les deux processus exécutaient le deuxième `fork`. Mais `&&` s\'arrête au premier faux.' },
      { t: '5', why: 'Impossible avec deux appels à `fork`.' }
    ]
  },
  {
    id: 'fork-memoire', type: 'lesson', title: 'La mémoire est copiée', skills: ['fork.copy'],
    body: `## Même contenu, mais chacun le sien

Au moment du \`fork\`, le fils reçoit une **copie** de toute la mémoire du père : variables globales, pile, tas (\`malloc\`). Ensuite, chacun modifie **sa** copie :

\`\`\`c
int x = 10;
if (fork() == 0)
{
    x = x + 5;
    printf("Fils : %d\\n", x);   // 15
    return 0;
}
wait(NULL);
printf("Pere : %d\\n", x);       // 10, pas 15 !
\`\`\`

> [!attention] Un fils ne peut pas modifier une variable de son père
> Même une variable globale, même à travers un pointeur. Pour échanger des données, il faut un **tube**, une **mémoire partagée**, un **signal** ou le **code de retour**.

## Copy-on-Write

Copier toute la mémoire à chaque \`fork\` serait lent. Le noyau utilise la **copie à l'écriture** (*copy-on-write*) : au début, père et fils partagent les mêmes pages de mémoire ; une page n'est réellement copiée que lorsque l'un des deux **écrit** dedans. Pour le programmeur, c'est comme si tout avait été copié.

## Les adresses

Si tu affiches \`&x\` dans le père et dans le fils, tu obtiens **la même adresse**, avec des valeurs différentes. Ce n'est pas une contradiction : ce sont des adresses **virtuelles**, chaque processus a son propre espace d'adressage.`,
    tryCode: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    int x = 10;
    if (fork() == 0)
    {
        x = x + 5;
        printf("Fils : %d a l'adresse %p\n", x, (void *) &x);
        return 0;
    }
    wait(NULL);
    printf("Pere : %d a l'adresse %p\n", x, (void *) &x);
    return 0;
}
`
  },
  {
    id: 'fork-predict-x', type: 'predict', title: 'Chacun sa variable', skills: ['fork.copy'],
    code: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int n = 1;

int main()
{
    n = 2;
    if (fork() == 0)
    {
        n = n * 10;
        printf("%d\n", n);
        return 0;
    }
    wait(NULL);
    n = n + 1;
    printf("%d\n", n);
    return 0;
}
`,
    rows: 3,
    expl: 'Le fils part avec `n = 2` (la valeur au moment du `fork`, pas 1) et affiche 20. Le `20` reste dans la copie du fils : le père a toujours 2, il affiche 3. Le `wait` impose l\'ordre : le fils d\'abord.'
  },
  {
    id: 'fork-tampon', type: 'lesson', title: 'Piège : le tampon de printf est copié aussi', skills: ['fork.copy'],
    body: `## printf n'écrit pas tout de suite

\`printf\` range d'abord les caractères dans un **tampon** (*buffer*), en mémoire. Il n'est vidé vers l'écran que :

- quand il rencontre un \`\\n\` (si la sortie est un **terminal**) ;
- quand le programme se termine normalement (\`return\` de \`main\`, \`exit\`) ;
- quand on appelle \`fflush(stdout)\`.

Or \`fork\` copie **toute** la mémoire, donc aussi le tampon pas encore vidé :

\`\`\`c
printf("Bonjour ");     // pas de \\n : reste dans le tampon
fork();
printf("!\\n");
\`\`\`

Affichage : \`Bonjour !\` **deux fois**, alors qu'un seul processus a exécuté le premier \`printf\` !

> [!examen] À vérifier sur chaque question « qu'affiche ce programme ? »
> Y a-t-il un \`\\n\` à la fin du \`printf\` situé **avant** le \`fork\` ? S'il n'y en a pas, le texte est dupliqué.

> [!astuce] La parade
> Mettre un \`\\n\`, ou appeler \`fflush(stdout);\` juste avant le \`fork\`.

Si la sortie est redirigée vers un fichier ou un tube (\`./prog > f\`), même le \`\\n\` ne vide plus le tampon : le texte est alors dupliqué dans tous les cas.`
  },
  {
    id: 'fork-predict-tampon', type: 'predict', title: 'Sans \\n', skills: ['fork.copy', 'fork.tree'],
    code: INC + String.raw`
int main()
{
    printf("Un ");
    fork();
    printf("deux\n");
    return 0;
}
`,
    rows: 3,
    expl: '« Un » attend dans le tampon au moment du `fork` : le fils en reçoit une copie. Chacun affiche donc `Un deux`.'
  },
  {
    id: 'fork-predict-tampon2', type: 'predict', title: 'Avec \\n, dans un terminal', skills: ['fork.copy', 'fork.tree'],
    code: INC + String.raw`
int main()
{
    printf("Un\n");
    fork();
    printf("deux\n");
    return 0;
}
`,
    rows: 4,
    expl: 'Cette fois le `\\n` a vidé le tampon avant le `fork` : un seul `Un`, deux `deux`.'
  },
  {
    id: 'fork-boucle', type: 'lesson', title: 'fork dans une boucle', skills: ['fork.loop'],
    body: `## Le piège

« Le père crée 5 fils. » Premier réflexe, **faux** :

\`\`\`c
for (int i = 0; i < 5; i++)
    fork();
\`\`\`

Les fils sont dans la boucle eux aussi, et ils créent à leur tour des fils : 2⁵ = 32 processus.

## La bonne forme

Il faut que chaque fils **sorte** de la boucle. Deux façons, toutes les deux dans le corrigé :

\`\`\`c
for (int i = 0; i < 5; i++)
{
    if (fork() == 0)
    {
        printf("Fils n %d : %d\\n", i+1, getpid());
        return 0;        // le fils se termine ici
    }
}
\`\`\`

- \`return 0;\` (ou \`exit(0);\`) : le fils a fini, il se termine. C'est le cas général.
- \`break;\` : le fils quitte la **boucle** mais continue la suite du programme, qu'il partage alors avec le père.

> [!retenir] La phrase du corrigé
> « Comme le \`return 0;\` fait quitter le programme du fils après avoir affiché son pid, on a la certitude qu'il n'y a que le père qui va se dupliquer. »

## Et i ?

Chaque fils a sa copie de \`i\`, figée à la valeur du tour où il est né : c'est comme ça qu'il connaît son numéro.`,
    annot: [
      { code: 'for (int i = 0; i < 5; i++)', expl: 'Exécuté par le père : 5 tours, 5 fils.' },
      { code: '{', expl: '' },
      { code: '    if (fork() == 0)', expl: 'Un fils par tour. Le père trouve la condition fausse et passe au tour suivant **sans attendre** : les 5 fils existent en même temps.' },
      { code: '    {', expl: '' },
      { code: '        printf("Fils n %d : %d\\n", i+1, getpid());', expl: '`i+1` car on numérote les fils à partir de 1.' },
      { code: '        return 0;', expl: '**Indispensable** : empêche le fils de continuer la boucle.' },
      { code: '    }', expl: '' },
      { code: '}', expl: '' },
      { code: 'printf("Pere : %d\\n", getpid());', expl: 'Seul le père arrive ici.' },
      { code: 'for (int i = 0; i < 5; i++)', expl: 'Une **deuxième** boucle pour attendre.' },
      { code: '    wait(NULL);', expl: 'Un `wait` par fils : 5 fils, 5 `wait`.' }
    ],
    after: `> [!attention] Ne mets pas le wait dans la première boucle
> Avec \`wait(NULL)\` juste après chaque \`fork\`, le père attend la fin du fils 1 avant de créer le fils 2 : les fils se suivent au lieu de travailler en même temps. C'est correct seulement si l'énoncé le veut (comme pour la liste de commandes du chapitre 4).`
  },
  {
    id: 'fork-code-cinq', type: 'code', title: 'TD : le père et ses cinq fils', skills: ['fork.loop', 'wait.wait'], prof: true,
    q: '**Exercice du TD** : écris un programme où le père et ses cinq fils affichent leur pid. Format : `Fils n 1 : 1234` (numérotés de 1 à 5) et `Pere : 1233`. Tous les fils doivent exister en même temps, et il ne doit rester ni zombie ni orphelin.',
    starter: '',
    tests: [{ name: 'cinq fils', check: (r) => { const f = [...r.stdout.matchAll(/^Fils n (\d) : (\d+)$/mg)]; if (f.length !== 5) return `Il faut 5 lignes « Fils n … », il y en a ${f.length}.`; if (new Set(f.map((x) => x[1])).size !== 5 || f.some((x) => x[1] < 1 || x[1] > 5)) return 'Les fils doivent être numérotés de 1 à 5.'; if (new Set(f.map((x) => x[2])).size !== 5) return 'Les 5 fils doivent avoir des PID différents.'; const p = [...r.stdout.matchAll(/^Pere : (\d+)$/mg)]; if (p.length !== 1) return `Il faut une seule ligne « Pere », il y en a ${p.length}.`; if (r.kevents.filter((e) => e.type === 'fork').length !== 5) return 'Il doit y avoir exactement 5 fork.'; return +p[0][1] === r.pid || 'Le PID du père n\'est pas le bon.'; }, want: '5 lignes `Fils n …` et une ligne `Pere : …`, ordre libre' }],
    noWarnings: true,
    hints: ['Une boucle de 5 tours qui contient `if (fork() == 0) { … return 0; }`.', 'Le numéro du fils est `i+1`.', 'Une deuxième boucle de 5 tours avec `wait(NULL);`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    for (int i = 0; i < 5; i++)
    {
        if (fork() == 0)
        {
            printf("Fils n %d : %d\n", i+1, getpid());
            return 0;
        }
    }
    printf("Pere : %d\n", getpid());
    for (int i = 0; i < 5; i++)
        wait(NULL);
    return 0;
}
`,
    solExpl: 'Exactement le corrigé (plus `<sys/wait.h>` et `<stdio.h>`). Deux points notés : le `return 0;` du fils et la deuxième boucle avec **autant** de `wait` que de fils.'
  },
  {
    id: 'fork-qcm-boucle', type: 'qcm', title: 'Sans return', skills: ['fork.loop', 'fork.tree'],
    q: 'Combien de `x` affiche ce programme ?',
    code: String.raw`for (int i = 0; i < 3; i++)
    fork();
printf("x\n");`,
    choices: [
      { t: '3', why: 'Le `printf` est après la boucle, et chaque processus créé l\'exécute.' },
      { t: '4', why: 'Ce serait vrai si seuls les tours du père créaient des fils. Mais les fils continuent la boucle.' },
      { t: '6', why: 'Ça double à chaque tour, ça n\'augmente pas de 2.' },
      { t: '8', ok: true, why: 'Trois `fork` exécutés par tous : 2³ = 8 processus.' }
    ]
  },
  {
    id: 'fork-bug-return', type: 'bug', title: 'Trop de fils', skills: ['fork.loop'],
    q: 'Ce programme devait créer **3 fils**, qui affichent chacun `Fils`, puis le père affiche `Fin`. Lance-le : il affiche beaucoup trop de lignes. Corrige-le.',
    starter: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    for (int i = 0; i < 3; i++)
    {
        if (fork() == 0)
        {
            printf("Fils\n");
        }
    }
    for (int i = 0; i < 3; i++)
        wait(NULL);
    printf("Fin\n");
    return 0;
}
`,
    tests: [{ name: '3 fils puis Fin', out: 'Fils\nFils\nFils\nFin\n' }],
    hints: ['Que fait un fils après son `printf` ?', 'Il continue la boucle et crée des petits-fils. Il manque une ligne dans le bloc du fils.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    for (int i = 0; i < 3; i++)
    {
        if (fork() == 0)
        {
            printf("Fils\n");
            return 0;
        }
    }
    for (int i = 0; i < 3; i++)
        wait(NULL);
    printf("Fin\n");
    return 0;
}
`,
    solExpl: 'Il manquait `return 0;` à la fin du bloc du fils.'
  },
  {
    id: 'fork-bomb', type: 'lesson', title: 'Le risque : limite de processus et forkbomb', skills: ['fork.tree'],
    body: `## Une croissance exponentielle

Le TD demande : **« Quel est le risque de multiplier les appels au fork ? »** Chaque \`fork\` exécuté par tous double le nombre de processus. Avec 10 appels, on a déjà 2¹⁰ = 1024 processus ; avec 20, plus d'un million. La machine n'a plus assez de mémoire ni de temps processeur, et elle se fige.

## La limite : ulimit -u

Pour s'en protéger, chaque utilisateur a un nombre **maximal** de processus. La commande \`ulimit -u\` l'affiche (\`-u\` pour *user processes*). Sur une Debian, c'est quelques dizaines de milliers. Une fois la limite atteinte, \`fork()\` échoue : il renvoie **-1**.

## La forkbomb

C'est une attaque par déni de service : un programme qui se duplique sans fin.

\`\`\`c
while (1)
    fork();
\`\`\`

À chaque tour, tous les processus existants se dupliquent. En quelques fractions de seconde la limite est atteinte et plus personne ne peut créer de processus, pas même le shell dans lequel tu voudrais taper \`kill\`.

Le corrigé cite aussi la version **récursive** : une fonction qui fait \`fork()\` puis s'appelle elle-même. En plus de saturer les processus, elle remplit la pile de chacun.

> [!attention] Pas sur ta machine
> L'énoncé prévient : « pas sûr que ce soit une bonne idée de l'exécuter ». Ici tu peux : la machine est simulée et s'arrête toute seule.`
  },
  {
    id: 'fork-qcm-risque', type: 'qcm', title: 'TD : le risque de multiplier les fork', skills: ['fork.tree'],
    q: 'Un programme exécute 15 `fork();` à la suite. Pourquoi est-ce dangereux ?',
    choices: [
      { t: 'Parce que 15 processus, c\'est trop pour un seul programme', why: 'Il n\'y en aurait pas 15 : chaque `fork` est exécuté par tous les processus déjà créés.' },
      { t: 'Parce que le nombre de processus double à chaque appel : on arrive à 2¹⁵ = 32 768', ok: true, why: 'La croissance est **exponentielle** : on peut atteindre la limite de l\'utilisateur et bloquer la machine.' },
      { t: 'Parce que les fils modifient les variables du père', why: 'Chaque processus a sa propre copie de la mémoire.' },
      { t: 'Parce qu\'un processus ne peut avoir qu\'un seul fils', why: 'Un processus peut avoir beaucoup de fils.' }
    ]
  },
  {
    id: 'fork-shell-ulimit', type: 'shell', title: 'TD : ulimit -u', skills: ['fork.tree', 'fork.ret'],
    files: { 'main.c': String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    int n = 0;
    for (int i = 0; i < 50; i++)
    {
        pid_t pid = fork();
        if (pid == 0)
        {
            sleep(5);
            return 0;
        }
        if (pid > 0)
            n++;
        else
            perror("fork");
    }
    printf("%d fils crees\n", n);
    while (wait(NULL) > 0);
    return 0;
}
` },
    q: `La commande \`ulimit -u\` affiche le nombre maximal de processus que l'utilisateur peut créer. Avec un nombre en plus (\`ulimit -u 20\`), elle **abaisse** cette limite pour ce terminal : pratique pour voir ce qui se passe quand on l'atteint, sans rien casser.

\`main.c\` essaie de créer 50 fils.`,
    goals: [
      { id: 'u', text: 'Affiche la limite de l\'utilisateur', check: (ev) => ev.type === 'done' && /^ulimit\s+-u\s*$/.test(ev.line), expl: 'C\'est le nombre maximal de processus en même temps, tous programmes confondus.' },
      { id: 'run', text: 'Compile `main.c` et lance-le : il crée bien ses 50 fils', after: 'u', check: (ev) => ev.type === 'done' && /50 fils crees/.test(ev.out) },
      { id: 'low', text: 'Abaisse la limite à 20 processus', after: 'run', check: (ev) => ev.type === 'done' && /^ulimit\s+-u\s+20\s*$/.test(ev.line) },
      { id: 'fail', text: 'Relance le programme : certains `fork` échouent', after: 'low', check: (ev) => ev.type === 'done' && /Resource temporarily unavailable/.test(ev.out), expl: '`fork` a renvoyé -1, et `perror` affiche la raison : « Resource temporarily unavailable » (erreur `EAGAIN`).' }
    ],
    hints: ['Juste `ulimit -u`.', 'Le bouton « Exécuter » compile et lance ; ou tape `gcc main.c -o main && ./main`.', '`ulimit -u 20`, puis `./main`.'],
    sol: ['ulimit -u', 'gcc main.c -o main && ./main', '@skip', 'ulimit -u 20', './main', '@skip'],
    after: 'Voilà pourquoi le cours dit de vérifier le retour de `fork` : avec `if (pid < 0)` le programme s\'en rend compte, au lieu de continuer comme si de rien n\'était.'
  },
  {
    id: 'fork-code-bombe', type: 'code', title: 'TD : écrire une forkbomb', skills: ['fork.tree'], prof: true,
    q: '**Exercice du TD** : écris un programme qui réalise infiniment des appels à `fork`. Il ne tourne que dans la machine simulée, limitée ici à 60 processus.',
    starter: '',
    tests: [{ name: 'explosion jusqu\'à la limite', endless: true, clean: false, maxProcs: 60, maxSteps: 60000, scheds: ['fils'], want: 'Le nombre de processus double jusqu\'à la limite, puis `fork` renvoie -1', check: (r) => { const n = r.kevents.filter((e) => e.type === 'fork').length; if (!r.kevents.some((e) => e.type === 'eagain')) return `La limite n'est pas atteinte : ${n} fork seulement.`; return new Set(r.kevents.filter((e) => e.type === 'fork').map((e) => e.pid)).size > 5 || 'Un seul processus se duplique : dans une forkbomb, les fils continuent eux aussi à appeler fork.'; } }],
    must: [['\\bfork\\s*\\(\\s*\\)', 'Il faut appeler `fork()`.']],
    noWarnings: true,
    hints: ['Une boucle infinie : `while (1)`.', 'Rien d\'autre dans la boucle que `fork();`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>

int main()
{
    while (1)
        fork();
    return 0;
}
`,
    solExpl: 'La version du corrigé. Les fils sont dans la boucle eux aussi : 1, 2, 4, 8… processus.'
  },
  {
    id: 'fork-qcm-ulimit', type: 'qcm', title: 'La limite', skills: ['fork.tree', 'fork.ret'],
    q: 'La limite `ulimit -u` est atteinte. Que se passe-t-il à l\'appel suivant de `fork()` ?',
    choices: [
      { t: 'Le programme est tué', why: '`fork` échoue mais le processus continue : c\'est à lui de tester le retour.' },
      { t: '`fork` renvoie -1 et aucun fils n\'est créé', ok: true, why: 'Et `errno` vaut `EAGAIN` (« ressource temporairement indisponible »). D\'où l\'intérêt de tester `pid < 0`.' },
      { t: '`fork` renvoie 0', why: '0 signifie « tu es le fils ». Or il n\'y a pas de fils.' },
      { t: '`fork` attend qu\'un processus se termine', why: 'Non, il échoue tout de suite.' }
    ]
  },
  {
    id: 'fork-code-arbre', type: 'code', title: 'Dessine-moi un arbre', skills: ['fork.tree', 'fork.loop'],
    q: `Écris un programme qui crée exactement cette famille : un père, son fils, et son petit-fils (le fils du fils).

\`\`\`term
Pere
└── Fils
    └── Petit-fils
\`\`\`

Chacun affiche une ligne : \`Petit-fils\`, puis \`Fils\`, puis \`Pere\`, **dans cet ordre** à chaque exécution. (Utilise le \`wait\`.)`,
    starter: '',
    tests: [{ name: 'trois générations', out: 'Petit-fils\nFils\nPere\n', check: (r) => { const f = r.kevents.filter((e) => e.type === 'fork'); return (f.length === 2 && f[1].pid === f[0].child) || 'Il faut deux fork : un par le père, un par le fils.'; } }],
    noWarnings: true,
    hints: ['Le deuxième `fork` se trouve **à l\'intérieur** du bloc du fils.', 'Le fils attend le petit-fils avant d\'afficher, le père attend le fils avant d\'afficher.', 'Chaque bloc se termine par `return 0;`.'],
    solution: String.raw`#include <unistd.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <stdio.h>

int main()
{
    if (fork() == 0)
    {
        if (fork() == 0)
        {
            printf("Petit-fils\n");
            return 0;
        }
        wait(NULL);
        printf("Fils\n");
        return 0;
    }
    wait(NULL);
    printf("Pere\n");
    return 0;
}
`,
    solExpl: '`wait` n\'attend que **ses propres fils**, pas les petits-fils : c\'est au fils d\'attendre le petit-fils.'
  }
];

G.CONTENT_FICHES.fork = `### fork
\`pid_t pid = fork();\` — \`<unistd.h>\`, \`<sys/types.h>\`

| Retour | Où |
|---|---|
| 0 | dans le fils |
| PID du fils | dans le père |
| -1 | erreur, pas de fils |

- Le fils reprend **juste après** le \`fork\`, avec une **copie** de la mémoire (copy-on-write). Rien n'est partagé ensuite.
- L'ordre père/fils n'est **pas garanti**.

### Squelette du corrigé
\`\`\`c
if (fork() == 0)
{
    printf("Fils : %d\\n", getpid());
    return 0;
}
printf("Pere : %d\\n", getpid());
wait(NULL);
return 0;
\`\`\`

### Compter
n \`fork\` exécutés par tous : **2ⁿ** processus. Avec des \`if\`, \`return\`, \`break\`, \`&&\` : dessiner l'arbre.

### Boucle
\`return 0;\` dans le fils, sinon il continue la boucle. Puis une deuxième boucle avec un \`wait\` par fils.

### Pièges
- \`printf\` sans \`\\n\` avant un \`fork\` : texte affiché deux fois.
- Oublier le \`return 0;\` du fils.
- Forkbomb : \`while (1) fork();\` ; limite : \`ulimit -u\`.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
