/* Révisions C : chapitre 4 — Boucles (TP, partie 4 : exercices 11 à 13). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'boucles');

const TABLES = (() => { let s = ''; for (let i = 1; i <= 9; i++) { const r = []; for (let j = 1; j <= 9; j++) r.push(`${i}x${j}=${i * j}`); s += r.join(' ') + '\n'; } return s; })();
const multiples = (n) => { const r = []; for (let i = 1; i <= 100; i++) if (i % n === 0) r.push(i); return r.join(' ') + '\n'; };
const syr = (n) => { const seq = [n]; let mx = n; while (n !== 1) { n = n % 2 === 0 ? n / 2 : 3 * n + 1; seq.push(n); if (n > mx) mx = n; } return `${seq.join(' -> ')}\naltitude max : ${mx}\ntemps de vol : ${seq.length - 1}\n`; };

ch.intro = `Répéter une action sans réécrire le code : c'est le rôle des **boucles** (\`for\`, \`while\`, \`do … while\`). On les combine avec tout ce qu'on a vu (conditions, fonctions) pour écrire des programmes enfin un peu longs : tables de multiplication, suite de Syracuse… TP partie 4 : exercices 11 à 13. À partir de ce chapitre, les explications deviennent un peu plus courtes : tu as les bases.`;

ch.items = [
  {
    id: 'loops-for', type: 'lesson', title: 'La boucle for, mot par mot', skills: ['loops.for'],
    body: 'La boucle la plus utilisée en C : répéter un bloc en faisant varier un **compteur**. Ce programme affiche `1 2 3 4 5`.',
    annot: [
      { code: 'for (int i = 1; i <= 5; i++) {', expl: 'L\'en-tête du `for` contient **trois parties** séparées par des **points-virgules**. Ordre d\'exécution : (1) l\'initialisation, **une seule fois** ; puis (2) on teste la condition : si elle est fausse, on sort ; sinon on exécute le bloc, puis (3) l\'incrément, et on revient au test (2).',
        words: [['for', 'Mot-clé de la boucle « pour ».'], ['int i = 1', '(1) **Initialisation** : exécutée une seule fois, avant tout. On peut y déclarer le compteur (C99) : il n\'existe alors **que dans la boucle**.'], [';', 'Sépare les trois parties (ce sont bien des `;`, pas des virgules).'], ['i <= 5', '(2) **Condition** : testée **avant chaque tour**. Tant qu\'elle est vraie, on fait un tour. Ici les tours se font pour i = 1, 2, 3, 4, 5 ; quand i vaut 6, on sort.'], ['i++', '(3) **Incrément** : exécuté **à la fin de chaque tour**, juste avant de retester la condition.'], ['{', 'Le corps de la boucle (exécuté à chaque tour).']] },
      { code: '    printf("%d ", i);', expl: 'Le corps : affiche la valeur courante de i suivie d\'un espace.' },
      { code: '}', expl: 'Fin du corps : on exécute `i++`, puis on reteste `i <= 5`.' },
      { code: 'printf("\\n");', expl: 'Après la boucle : un saut de ligne final. Ici, `i` n\'existe plus (il a été déclaré dans le `for`).' }
    ],
    after: `## Les variantes à connaître par cœur

| En-tête | Valeurs de i | Nombre de tours |
|---|---|---|
| \`for (i = 0; i < n; i++)\` | 0, 1, …, n−1 | n (le plus courant : indices d'un tableau) |
| \`for (i = 1; i <= n; i++)\` | 1, 2, …, n | n |
| \`for (i = n; i > 0; i--)\` | n, n−1, …, 1 | n |
| \`for (i = 0; i < n; i += 2)\` | 0, 2, 4, … | environ n/2 |

> [!attention]
> L'erreur classique est le **décalage de un** (*off-by-one*) : \`<\` au lieu de \`<=\`, ou départ à 0 au lieu de 1. Avant d'écrire une boucle, demande-toi : **quelle est la première valeur ? la dernière ? combien de tours ?**

> [!attention]
> Pas de \`;\` après la parenthèse : \`for (i = 0; i < 5; i++);\` fait 5 tours… d'une instruction vide, puis exécute **une seule fois** le bloc qui suit.`
  },
  {
    id: 'loops-predict-for', type: 'predict', title: 'Prédire : des boucles for', skills: ['loops.for'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    for (int i = 0; i < 4; i++) {
        printf("%d ", i);
    }
    printf("\n");
    for (int i = 10; i > 0; i -= 3) {
        printf("%d ", i);
    }
    printf("\n");
    int s = 0;
    for (int k = 1; k <= 4; k++) {
        s = s + k;
    }
    printf("s = %d\n", s);
    return 0;
}
`,
    rows: 3,
    expl: 'Première boucle : 0, 1, 2, 3 (4 n\'est pas < 4). Deuxième : 10, 7, 4, 1 (ensuite −2 n\'est pas > 0). Troisième : s accumule 1 + 2 + 3 + 4 = 10. (Les espaces en fin de ligne ne comptent pas dans la comparaison.)'
  },
  {
    id: 'loops-qcm-tours', type: 'qcm', title: 'Combien de tours ?', skills: ['loops.for'],
    q: 'Combien de fois `Bonjour` est-il affiché ?',
    code: String.raw`for (int i = 3; i <= 12; i++) {
    printf("Bonjour\n");
}`,
    choices: [
      { t: '9', why: 'Ce serait le cas avec `i < 12`.' },
      { t: '10', ok: true, why: 'De 3 à 12 **inclus** : 12 − 3 + 1 = 10 valeurs. Formule : de a à b inclus, il y a b − a + 1 entiers.' },
      { t: '12', why: 'On ne part pas de 1.' },
      { t: '11', why: 'Compte les valeurs : 3, 4, 5, 6, 7, 8, 9, 10, 11, 12.' }
    ]
  },
  {
    id: 'loops-lines-for', type: 'lines', title: 'Une boucle, ligne par ligne', skills: ['loops.for', 'fn.scanf'],
    intro: 'Écris un programme qui lit un entier n et affiche le **carré** de chaque entier de 1 à n, un par ligne, sous la forme `3^2 = 9`. Pour l\'essai final, n = 4.',
    stdin: '4\n',
    steps: [
      { ask: 'Ligne 1 : l\'include.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 3 : déclare l\'entier `n` (sans valeur).', expect: ['int n;'], indent: '    ', expl: '' },
      { ask: 'Ligne 4 : lis n au clavier.', expect: ['scanf("%d", &n);'], indent: '    ', mistakes: [['"%d"\\s*,\\s*n\\s*\\)', 'Le `&` devant n !']], expl: '' },
      { ask: 'Ligne 5 : l\'en-tête d\'une boucle `for` avec un compteur `i` déclaré dans la boucle, qui va de **1 à n inclus**. Termine la ligne par `{`.', expect: ['for (int i = 1; i <= n; i++) {', 'for (int i = 1; i < n + 1; i++) {', 'for (int i = 1; i <= n; ++i) {', 'for (int i = 1; i <= n; i += 1) {', 'for (int i = 1; i <= n; i = i + 1) {'], show: 'for (int i = 1; i <= n; i++) {', indent: '    ', hint: '`for (int i = 1; i <= n; i++) {`',
        mistakes: [['i\\s*<\\s*n\\s*;', 'Avec `i < n`, la dernière valeur serait n − 1. On veut n **inclus** : `i <= n`.'], ['int\\s+i\\s*=\\s*0', 'On commence à 1 (le carré de 0 ne nous intéresse pas ici).'], [',', 'Les trois parties du `for` sont séparées par des **points-virgules**, pas des virgules.'], ['\\)\\s*;', 'Pas de `;` après la parenthèse du `for` : ce serait une boucle vide !']],
        expl: 'i prendra les valeurs 1, 2, …, n.' },
      { ask: 'Ligne 6 (dans la boucle) : affiche `i^2 = carré` puis un saut de ligne.', expect: ['printf("%d^2 = %d\\n", i, i * i);'], indent: '        ', hint: '`printf("%d^2 = %d\\n", i, i * i);` — en C, `^` n\'est **pas** la puissance (c\'est le « ou exclusif » bit à bit) : pour un carré on multiplie.',
        mistakes: [['i\\s*\\^\\s*2\\s*\\)', 'En C, `^` n\'est pas la puissance ! Le carré, c\'est `i * i`. (Dans la **chaîne**, le `^` n\'est que du texte affiché.)']],
        expl: 'Il n\'y a pas d\'opérateur puissance en C (il existe `pow` dans `math.h`, pour les `double`).' },
      { ask: 'Ligne 7 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 8 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 9 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'Retiens les deux pièges de cette ligne : `^` n\'est pas une puissance, et `<=` pour inclure la borne.'
  },
  {
    id: 'loops-tp-ex11', type: 'code', title: 'TP exercice 11 : les multiples', skills: ['loops.for', 'fn.scanf', 'fn.ops'],
    q: `**Exercice 11 du TP** : un programme qui lit un entier sur l'entrée standard (\`scanf\`), et affiche tous les entiers entre 1 et 100 **divisibles** par cet entier, sur une seule ligne, séparés par des espaces, puis un saut de ligne.

Exemple pour 30 : \`30 60 90\``,
    starter: '',
    tests: [
      { name: '30', stdin: '30\n', out: multiples(30) },
      { name: '7', stdin: '7\n', out: multiples(7) },
      { name: '13', stdin: '13\n', out: multiples(13) }
    ],
    noWarnings: true,
    must: [['\\bfor\\b|\\bwhile\\b', 'Utilise une boucle.']],
    hints: ['Une boucle `for (int i = 1; i <= 100; i++)` parcourt tous les candidats.', 'Dans la boucle, `if (i % a == 0)` : i est divisible par a. Affiche alors `printf("%d ", i);`', 'Après la boucle, un `printf("\\n");`. (Une version plus efficace : `for (int i = a; i <= 100; i += a)`, sans `if` !)'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main()
{
    int a;
    scanf("%d", &a);

    for (int i = 1; i <= 100; i++) {
        if (i % a == 0) {
            printf("%d ", i);
        }
    }
    printf("\n");
    return EXIT_SUCCESS;
}
`,
    solExpl: 'C\'est la solution du prof (Solution 10), avec `i <= 100` : son corrigé écrit `i < 100`, ce qui oublie 100 lui-même (pour les diviseurs de 100). L\'espace après le dernier nombre ne gêne pas.'
  },
  {
    id: 'loops-while', type: 'lesson', title: 'while et do … while', skills: ['loops.for'],
    body: `## while : tant que

\`\`\`c
while (condition) {
    /* corps */
}
\`\`\`

On teste la condition ; si elle est vraie, on exécute le corps, puis on revient au test. Si elle est fausse **dès le début**, le corps n'est **jamais** exécuté. On l'utilise quand on ne connaît pas à l'avance le nombre de tours. Exemple : la somme des chiffres d'un nombre.`,
    annot: [
      { code: 'int n = 4072, somme = 0;', expl: 'Deux variables : le nombre à traiter et l\'accumulateur (initialisé à 0 !).' },
      { code: 'while (n > 0) {', expl: 'Tant qu\'il reste des chiffres.', words: [['while', '« tant que ». La condition est testée **avant** chaque tour.'], ['n > 0', 'Quand n atteint 0, on sort. Il faut que le corps **fasse évoluer** n, sinon la boucle ne s\'arrête jamais (boucle infinie).']] },
      { code: '    somme += n % 10;', expl: '`n % 10` est le dernier chiffre (2 au premier tour), on l\'ajoute.' },
      { code: '    n /= 10;', expl: '`n / 10` enlève le dernier chiffre (division entière) : 4072 → 407 → 40 → 4 → 0.' },
      { code: '}', expl: '' },
      { code: 'printf("%d\\n", somme);', expl: 'Affiche 13 (2 + 7 + 0 + 4).' }
    ],
    after: `## do … while : au moins une fois

\`\`\`c
int note;
do {
    printf("Note (0 a 20) : ");
    scanf("%d", &note);
} while (note < 0 || note > 20);
\`\`\`

Le corps est exécuté **d'abord**, la condition testée **après**. Le corps s'exécute donc **au moins une fois**. Idéal pour redemander une saisie tant qu'elle est invalide. Attention au \`;\` **obligatoire** après le \`while (…)\` final.

## Équivalence for / while

\`for (init; cond; incr) { corps }\` équivaut à \`init; while (cond) { corps incr; }\`. On choisit \`for\` quand on compte, \`while\` quand on attend un événement.

> [!astuce]
> Si ton programme semble bloqué : boucle infinie probable. Dans le terminal, **Ctrl+C** l'arrête. Le simulateur l'arrête aussi tout seul au bout d'un moment.`
  },
  {
    id: 'loops-predict-while', type: 'predict', title: 'Prédire : while et do … while', skills: ['loops.for'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int n = 1;
    while (n < 50) {
        n = n * 3;
    }
    printf("%d\n", n);

    int k = 10;
    while (k < 5) {
        printf("jamais ?\n");
    }
    do {
        printf("au moins une fois\n");
    } while (k < 5);

    int c = 0;
    for (int i = 100; i >= 1; i /= 2) {
        c++;
    }
    printf("%d\n", c);
    return 0;
}
`,
    rows: 3,
    expl: 'n : 1 → 3 → 9 → 27 → 81, et 81 n\'est plus < 50 : on affiche 81. Le `while (k < 5)` ne fait aucun tour (10 < 5 est faux dès le départ), mais le `do … while` fait un tour avant de tester. Dernière boucle : i vaut 100, 50, 25, 12, 6, 3, 1 (puis 0, qui n\'est pas ≥ 1) : 7 tours.'
  },
  {
    id: 'loops-bug-infinie', type: 'bug', title: 'Chasse au bug : la boucle qui ne finit pas', skills: ['loops.for'],
    q: `Ce programme doit afficher le compte à rebours \`5 4 3 2 1 Partez !\`. Exécute-le : il ne s'arrête jamais (le simulateur finit par le couper). Trouve pourquoi et corrige.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    int n = 5;
    while (n > 0) {
        printf("%d ", n);
    }
    printf("Partez !\n");
    return 0;
}
`,
    tests: [{ name: 'compte à rebours', out: '5 4 3 2 1 Partez !\n' }],
    hints: ['Que vaut `n` après le premier tour ? Et après le deuxième ?', 'Rien dans la boucle ne modifie `n` : la condition reste vraie pour toujours. Ajoute `n--;` dans le corps.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int n = 5;
    while (n > 0) {
        printf("%d ", n);
        n--;
    }
    printf("Partez !\n");
    return 0;
}
`
  },
  {
    id: 'loops-bug-offbyone', type: 'bug', title: 'Chasse au bug : un de trop, un de moins', skills: ['loops.for'],
    q: `Ce programme doit calculer la somme S = Σ_{k=1}^{n} k (la somme des entiers de 1 à n) pour n lu au clavier, puis l'afficher : pour 10, \`S = 55\`. Il compile sans avertissement mais le résultat est faux. Corrige-le.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    int n, s;
    scanf("%d", &n);
    for (int k = 1; k < n; k++) {
        s += k;
    }
    printf("S = %d\n", s);
    return 0;
}
`,
    tests: [{ name: 'n = 10', stdin: '10\n', out: 'S = 55\n' }, { name: 'n = 1', stdin: '1\n', out: 'S = 1\n' }, { name: 'n = 100', stdin: '100\n', out: 'S = 5050\n' }],
    noWarnings: true,
    hints: ['Il y a **deux** bugs. Le premier : quelle est la dernière valeur de k avec `k < n` ?', 'Le second : quelle est la valeur de `s` avant la boucle ? Ici gcc ne dit rien (la lecture est dans la boucle, qui peut ne faire aucun tour), c\'est à toi d\'y penser.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int n, s = 0;
    scanf("%d", &n);
    for (int k = 1; k <= n; k++) {
        s += k;
    }
    printf("S = %d\n", s);
    return 0;
}
`,
    after: 'Un accumulateur (somme, compteur, produit…) doit **toujours** être initialisé avant la boucle : 0 pour une somme ou un compteur, 1 pour un produit. On vérifie : la formule donne n(n+1)/2, soit 5050 pour n = 100.'
  },
  {
    id: 'loops-break', type: 'lesson', title: 'break et continue', skills: ['loops.for'],
    body: `Deux instructions pour un contrôle plus fin d'une boucle :

- \`continue;\` : **passe au tour suivant** immédiatement (dans un \`for\`, l'incrément est quand même exécuté). Pratique pour ignorer les données qui ne nous intéressent pas.
- \`break;\` : **sort de la boucle** immédiatement (seulement de la boucle la plus intérieure). Un \`return\` sortirait de toute la fonction.

\`\`\`c
for (int i = 1; i <= 10; i++) {
    if (i % 3 == 0) {
        continue;          /* on saute les multiples de 3 */
    }
    if (i > 7) {
        break;             /* on arrête tout après 7 */
    }
    printf("%d ", i);      /* affiche 1 2 4 5 7 */
}
\`\`\`

> [!astuce]
> Une boucle de recherche s'écrit souvent avec \`break\` (ou un \`return\` dans une fonction) : dès qu'on a trouvé, inutile de continuer.`
  },
  {
    id: 'loops-predict-break', type: 'predict', title: 'Prédire : break et continue', skills: ['loops.for'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    for (int i = 0; i < 6; i++) {
        if (i == 2) {
            continue;
        }
        if (i == 5) {
            break;
        }
        printf("%d ", i);
    }
    printf("\n");
    int n = 91, d = 2;
    while (d < n) {
        if (n % d == 0) {
            break;
        }
        d++;
    }
    printf("%d\n", d);
    return 0;
}
`,
    rows: 2,
    expl: 'Première boucle : 0, 1, (2 sauté), 3, 4, puis à 5 on sort. Seconde : on cherche le plus petit diviseur de 91 à partir de 2 : 91 = 7 × 13, on s\'arrête à d = 7.'
  },
  {
    id: 'loops-nested', type: 'lesson', title: 'Boucles imbriquées', skills: ['loops.nested'],
    body: 'Une boucle dans une boucle : pour **chaque** tour de la boucle extérieure, la boucle intérieure fait **tous** ses tours. Idéal pour tout ce qui a des lignes et des colonnes. Exemple : un rectangle de 3 lignes de 4 étoiles.',
    annot: [
      { code: 'for (int ligne = 0; ligne < 3; ligne++) {', expl: 'La boucle **extérieure** : une itération par ligne (3 tours).' },
      { code: '    for (int col = 0; col < 4; col++) {', expl: 'La boucle **intérieure** : pour la ligne en cours, une itération par colonne. Elle **recommence à 0** à chaque nouvelle ligne, car son initialisation est réexécutée à chaque tour de la boucle extérieure.', words: [['col', 'Un compteur **différent** de celui de la boucle extérieure. Réutiliser le même nom (i et i) est une erreur classique.']] },
      { code: '        printf("*");', expl: 'Exécutée 3 × 4 = 12 fois en tout.' },
      { code: '    }', expl: 'Fin de la ligne en cours…' },
      { code: '    printf("\\n");', expl: '…donc on passe à la ligne. Ce `printf` est dans la boucle extérieure mais **hors** de l\'intérieure : exécuté 3 fois.' },
      { code: '}', expl: '' }
    ],
    after: `> [!astuce]
> La boucle intérieure peut dépendre du compteur extérieur : \`for (int col = 0; col <= ligne; col++)\` donne un **triangle** (1 étoile, puis 2, puis 3…).`
  },
  {
    id: 'loops-tp-ex12', type: 'code', title: 'TP exercice 12 : les tables de multiplication', skills: ['loops.nested', 'types.printf'],
    q: `**Exercice 12 du TP** : afficher les tables de multiplication de 1 à 9 sous cette forme (une table par ligne, éléments séparés par un espace) :

\`\`\`term
${TABLES.split('\n').slice(0, 3).join('\n')}
…
9x1=9 9x2=18 9x3=27 9x4=36 9x5=45 9x6=54 9x7=63 9x8=72 9x9=81
\`\`\``,
    starter: '',
    tests: [{ name: 'les 9 tables', out: TABLES }],
    noWarnings: true,
    hints: ['Deux boucles imbriquées : `i` de 1 à 9 pour les lignes, `j` de 1 à 9 pour les colonnes.', 'Dans la boucle intérieure : `printf("%dx%d=%d ", i, j, i * j);`. Après elle : `printf("\\n");`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main()
{
    for (int i = 1; i < 10; i++) {
        for (int j = 1; j < 10; j++) {
            printf("%dx%d=%d ", i, j, i * j);
        }
        printf("\n");
    }
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Solution du prof (Solution 11), avec les boucles qui partent de 1 (son corrigé part de 0, ce qui ajouterait une table de 0 et une colonne `x0`).'
  },
  {
    id: 'loops-predict-nested', type: 'predict', title: 'Prédire : triangle', skills: ['loops.nested'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    for (int i = 1; i <= 4; i++) {
        for (int j = 0; j < 4 - i; j++) {
            printf(" ");
        }
        for (int j = 0; j < i; j++) {
            printf("*");
        }
        printf("\n");
    }
    return 0;
}
`,
    rows: 4,
    expl: 'À la ligne i : 4 − i espaces, puis i étoiles. On obtient un triangle aligné à droite.'
  },
  {
    id: 'loops-code-triangle', type: 'code', title: 'Dessiner un triangle', skills: ['loops.nested', 'fn.scanf'],
    q: `Lis un entier n puis affiche un triangle de n lignes : la ligne k (de 1 à n) contient k fois le caractère \`#\`. Pour n = 4 :

\`\`\`term
#
##
###
####
\`\`\``,
    starter: '',
    tests: [{ name: 'n = 4', stdin: '4\n', out: '#\n##\n###\n####\n' }, { name: 'n = 1', stdin: '1\n', out: '#\n' }, { name: 'n = 6', stdin: '6\n', out: '#\n##\n###\n####\n#####\n######\n' }],
    noWarnings: true,
    hints: ['Boucle extérieure : `for (int k = 1; k <= n; k++)`.', 'Boucle intérieure : k tours qui affichent `#`, puis un `\\n` après.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int n;
    scanf("%d", &n);
    for (int k = 1; k <= n; k++) {
        for (int j = 0; j < k; j++) {
            printf("#");
        }
        printf("\n");
    }
    return 0;
}
`
  },
  {
    id: 'loops-tp-ex13a', type: 'code', title: 'TP exercice 13.1 : la suite de Syracuse', skills: ['loops.for', 'fn.functions'],
    q: `**Exercice 13 du TP**. La conjecture de Syracuse dit que pour tout entier positif n, la suite définie par « si n est pair, on le divise par 2 ; s'il est impair, on le multiplie par 3 et on ajoute 1 » finit toujours par atteindre 1.

**Question 1** : lis un nombre, calcule la suite jusqu'à atteindre 1, et affiche :
- la suite, éléments séparés par \` -> \` ;
- l'**altitude maximale** (la plus grande valeur atteinte) ;
- le **temps de vol** (le nombre d'itérations pour arriver à 1).

Pour 6 :

\`\`\`term
${syr(6).trimEnd()}
\`\`\`

Écris le calcul dans une fonction \`void collatz(int a)\` appelée par \`main\`.`,
    starter: '',
    tests: [
      { name: '6', stdin: '6\n', out: syr(6) },
      { name: '7', stdin: '7\n', out: syr(7) },
      { name: '1 (déjà arrivé)', stdin: '1\n', out: syr(1) },
      { name: '27 (vol très long)', stdin: '27\n', out: syr(27) }
    ],
    must: [['void\\s+collatz\\s*\\(\\s*int\\s+\\w+\\s*\\)', 'Écris la fonction `void collatz(int a)`.']],
    noWarnings: true,
    hints: ['Affiche d\'abord `a` seul (`printf("%d", a);`), puis à chaque itération ` -> ` suivi de la nouvelle valeur : `printf(" -> %d", a);`.', 'La boucle : `while (a != 1) { if (a % 2 == 0) { a = a / 2; } else { a = 3 * a + 1; } … }`. Compte les tours dans une variable `vol` initialisée à 0.', 'Pour l\'altitude : une variable `altitude_max` initialisée à la valeur de départ, mise à jour si `a > altitude_max`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

void collatz(int a) {
    int iter;
    int altitude_max = a;
    printf("%d", a);
    for (iter = 0; a != 1; iter++) {
        if (a % 2 == 0) {
            a /= 2;
        } else {
            a = 1 + a * 3;
        }
        if (altitude_max < a) {
            altitude_max = a;
        }
        printf(" -> %d", a);
    }
    printf("\n");
    printf("altitude max : %d\n", altitude_max);
    printf("temps de vol : %d\n", iter);
}

int main()
{
    int a;
    scanf("%d", &a);
    collatz(a);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'C\'est la fonction `collatz` du corrigé du prof (Solution 12). Remarque la boucle `for (iter = 0; a != 1; iter++)` : un `for` dont la condition ne porte pas sur le compteur, ce qui est permis. `iter` est déclaré **avant** la boucle pour pouvoir l\'afficher **après**.'
  },
  {
    id: 'loops-tp-ex13b', type: 'code', title: 'TP exercice 13.2 : l\'altitude après un temps de vol', skills: ['loops.for', 'fn.functions'],
    q: `**Question 2 de l'exercice 13** : le programme lit deux nombres, le premier nombre de la suite et un temps de vol t. Il affiche l'altitude après t itérations.

Le code doit contenir une fonction \`int collatz_bounded(int a, int b)\` qui **retourne** l'altitude après b itérations, ou **−1** si la suite atteint 1 **avant** la fin du temps de vol.

Affichages attendus :
- \`7 3\` → \`altitude apres 3 iteration(s) : 34\`
- \`7 20\` → \`1 atteint avant l'objectif de 20 iteration(s).\``,
    starter: '',
    tests: [
      { name: '7 3', stdin: '7 3\n', out: 'altitude apres 3 iteration(s) : 34\n' },
      { name: '7 0', stdin: '7 0\n', out: 'altitude apres 0 iteration(s) : 7\n' },
      { name: '7 16 (arrive à 1 pile)', stdin: '7 16\n', out: 'altitude apres 16 iteration(s) : 1\n' },
      { name: '7 20', stdin: '7 20\n', out: '1 atteint avant l\'objectif de 20 iteration(s).\n' }
    ],
    must: [['int\\s+collatz_bounded\\s*\\(\\s*int\\s+\\w+\\s*,\\s*int\\s+\\w+\\s*\\)', 'Écris la fonction `int collatz_bounded(int a, int b)`.']],
    noWarnings: true,
    hints: ['Une boucle qui s\'arrête **soit** quand a vaut 1, **soit** quand on a fait b itérations : `for (iter = 0; a != 1 && iter != b; iter++)`.', 'Après la boucle, si `iter != b`, c\'est qu\'on s\'est arrêté parce que a valait 1 trop tôt : `return -1;`. Sinon `return a;`.', 'Dans main : `int alt = collatz_bounded(a, b); if (alt == -1) { … } else { … }`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int collatz_bounded(int a, int b) {
    int iter;
    for (iter = 0; a != 1 && iter != b; iter++) {
        if (a % 2 == 0) {
            a /= 2;
        } else {
            a = 1 + a * 3;
        }
    }
    if (iter != b) {
        return -1;
    }
    return a;
}

int main()
{
    int a, b;
    scanf("%d", &a);
    scanf("%d", &b);
    int alt = collatz_bounded(a, b);
    if (alt == -1) {
        printf("1 atteint avant l'objectif de %d iteration(s).\n", b);
    } else {
        printf("altitude apres %d iteration(s) : %d\n", b, alt);
    }
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Inspiré de la Solution 12 du prof. Attention, dans son corrigé la fonction se termine par `return b;` (le temps de vol) au lieu de `return a;` (l\'altitude) : c\'est une coquille, l\'énoncé demande bien l\'altitude.'
  },
  {
    id: 'loops-code-saisie', type: 'code', title: 'Saisie contrôlée avec do … while', skills: ['loops.for', 'fn.scanf'],
    q: `Demande une note entre 0 et 20 **tant que** la saisie est invalide. À chaque note invalide, affiche \`Note invalide\`. Quand elle est valide, affiche \`Note acceptee : 14\` (par exemple). Utilise une boucle \`do … while\`.

Exemple : si l'utilisateur tape 25, puis -1, puis 14, le programme affiche :

\`\`\`term
Note invalide
Note invalide
Note acceptee : 14
\`\`\``,
    starter: '',
    tests: [
      { name: '25, -1, 14', stdin: '25\n-1\n14\n', out: 'Note invalide\nNote invalide\nNote acceptee : 14\n' },
      { name: 'directement 0', stdin: '0\n', out: 'Note acceptee : 0\n' },
      { name: '21 puis 20', stdin: '21\n20\n', out: 'Note invalide\nNote acceptee : 20\n' }
    ],
    must: [['\\bdo\\b[\\s\\S]*\\bwhile\\s*\\(', 'Utilise une boucle `do { … } while (…);`.']],
    noWarnings: true,
    hints: ['`do { scanf("%d", &note); … } while (note < 0 || note > 20);`', 'Dans le corps, après le scanf : `if (note < 0 || note > 20) { printf("Note invalide\\n"); }`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int note;
    do {
        scanf("%d", &note);
        if (note < 0 || note > 20) {
            printf("Note invalide\n");
        }
    } while (note < 0 || note > 20);
    printf("Note acceptee : %d\n", note);
    return 0;
}
`
  },
  {
    id: 'loops-code-premier', type: 'code', title: 'Nombre premier', skills: ['loops.for', 'fn.functions'],
    q: `Écris une fonction \`int est_premier(int n)\` qui renvoie 1 si n est premier, 0 sinon (n ≥ 0). Un nombre est premier s'il est ≥ 2 et n'a aucun diviseur entre 2 et n − 1.

Dans \`main\`, lis un entier N et affiche tous les nombres premiers de 2 à N inclus, séparés par des espaces, sur une ligne. Pour 20 : \`2 3 5 7 11 13 17 19\``,
    starter: '',
    tests: [
      { name: '20', stdin: '20\n', out: '2 3 5 7 11 13 17 19\n' },
      { name: '2', stdin: '2\n', out: '2\n' },
      { name: '50', stdin: '50\n', out: '2 3 5 7 11 13 17 19 23 29 31 37 41 43 47\n' }
    ],
    must: [['int\\s+est_premier\\s*\\(\\s*int\\s+\\w+\\s*\\)', 'Écris la fonction `int est_premier(int n)`.']],
    noWarnings: true,
    hints: ['Dans `est_premier` : si n < 2, renvoyer 0. Puis une boucle `for (int d = 2; d < n; d++)` : si `n % d == 0`, on a trouvé un diviseur, `return 0;`.', 'Si la boucle se termine sans trouver de diviseur : `return 1;`.', 'Optimisation possible : il suffit de tester d tant que `d * d <= n`.'],
    solution: String.raw`#include <stdio.h>

int est_premier(int n)
{
    if (n < 2) {
        return 0;
    }
    for (int d = 2; d * d <= n; d++) {
        if (n % d == 0) {
            return 0;
        }
    }
    return 1;
}

int main(void)
{
    int n;
    scanf("%d", &n);
    for (int i = 2; i <= n; i++) {
        if (est_premier(i)) {
            printf("%d ", i);
        }
    }
    printf("\n");
    return 0;
}
`
  },
  {
    id: 'loops-qcm-portee', type: 'qcm', title: 'Le compteur après la boucle', skills: ['loops.for', 'fn.scope'],
    q: 'Que se passe-t-il à la compilation ?',
    code: String.raw`for (int i = 0; i < 5; i++) {
    printf("%d\n", i);
}
printf("fin : %d\n", i);`,
    choices: [
      { t: 'Ça affiche 0 à 4 puis `fin : 5`.', why: 'Ce serait vrai si `i` était déclaré **avant** la boucle (`int i; for (i = 0; …)`).' },
      { t: 'Erreur : `\'i\' undeclared`.', ok: true, why: 'Un `i` déclaré dans l\'en-tête du `for` n\'existe que dans la boucle. Pour l\'utiliser après, il faut le déclarer avant (comme `iter` dans le corrigé de Syracuse).' },
      { t: 'Ça affiche 0 à 4 puis `fin : 4`.', why: 'Même déclaré avant, i vaudrait 5 à la sortie (c\'est la valeur qui rend la condition fausse).' },
      { t: 'Un simple avertissement.', why: 'C\'est une vraie erreur : le nom n\'existe pas à cet endroit.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.boucles = `## for

\`\`\`c
for (int i = 0; i < n; i++) {   /* init ; condition ; incrément */
    ...
}
\`\`\`

Ordre : init (1 fois) → test → corps → incrément → test → … Le \`i\` déclaré dans le \`for\` n'existe pas après la boucle.

| En-tête | Valeurs | Tours |
|---|---|---|
| \`i = 0; i < n; i++\` | 0 … n−1 | n |
| \`i = 1; i <= n; i++\` | 1 … n | n |
| \`i = n; i > 0; i--\` | n … 1 | n |
| \`i = a; i <= b; i++\` | a … b | b − a + 1 |

## while / do … while

\`\`\`c
while (n > 0) {          /* testé avant : 0 tour possible */
    n /= 10;
}
do {                     /* testé après : au moins 1 tour */
    scanf("%d", &x);
} while (x < 0);         /* ; obligatoire */
\`\`\`

- \`break;\` sort de la boucle (la plus intérieure) ; \`continue;\` passe au tour suivant.
- Boucle infinie = la condition ne devient jamais fausse (variable jamais modifiée). Ctrl+C.

## Pièges

- \`;\` après \`for (…)\` ou \`while (…)\` → boucle vide.
- \`<\` / \`<=\` : décalage de un.
- Accumulateur non initialisé (\`int s;\` → \`int s = 0;\`).
- Boucles imbriquées : compteurs différents (\`i\`, \`j\`), l'intérieure recommence à chaque tour de l'extérieure.
- \`^\` n'est pas la puissance : \`i * i\`, ou \`pow(x, y)\` de \`math.h\` (lier avec \`-lm\`).

## Motifs classiques

- Somme : \`s = 0; for (…) s += x;\` — produit : \`p = 1\`.
- Chiffres d'un nombre : \`n % 10\` (dernier), \`n /= 10\` (l'enlever).
- Recherche : boucle + \`break\` / \`return\` dès qu'on trouve.
- Saisie contrôlée : \`do { scanf } while (invalide);\``;

})(typeof globalThis !== 'undefined' ? globalThis : this);
