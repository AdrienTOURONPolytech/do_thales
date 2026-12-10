/* Révisions C : chapitre 3 — Opérateurs, conditions, scanf et fonctions (TP, partie 3 : exercices 7 à 10). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'fonctions');

const CALC_START = String.raw`#include <stdio.h>
int main()
{
    int a;
    int b;
    char op;
    scanf("%d", &a);
    scanf(" %c", &op);
    scanf("%d", &b);

}
`;

const CALC_SOL = String.raw`#include <stdio.h>
#include <stdlib.h>
int main()
{
    int a;
    int b;
    int res;
    char op;
    scanf("%d", &a);
    scanf(" %c", &op);
    scanf("%d", &b);

    if (op == '+') {
        res = a + b;
    } else if (op == '-') {
        res = a - b;
    } else if (op == '*') {
        res = a * b;
    } else if (op == '/') {
        res = a / b;
    } else {
        printf("Operateur '%c' invalide\n", op);
        return EXIT_FAILURE;
    }
    printf("%d %c %d = %d\n", a, op, b, res);
    return EXIT_SUCCESS;
}
`;

ch.intro = `On passe aux programmes qui **décident** et qui **dialoguent** : calculer avec les opérateurs, choisir avec \`if\`/\`else\`, lire ce que tape l'utilisateur avec \`scanf\`, et surtout découper le code en **fonctions**. On verra aussi ce qui se passe en mémoire quand une fonction est appelée (la **pile d'exécution**), ce qui expliquera le mystère de l'exercice 10. TP partie 3 : exercices 7 à 10.`;

ch.items = [
  {
    id: 'fn-ops', type: 'lesson', title: 'Les opérateurs', skills: ['fn.ops'],
    body: `## Arithmétiques

\`+\` \`-\` \`*\` \`/\` \`%\` : tu les connais (attention à la division entière, chapitre 2). Comme en maths, \`*\`, \`/\` et \`%\` passent **avant** \`+\` et \`-\` ; à priorité égale, on calcule de gauche à droite. Dans le doute, mets des parenthèses.

## Affectation et raccourcis

| Écriture | Équivaut à |
|---|---|
| \`x += 3;\` | \`x = x + 3;\` |
| \`x -= 3;\` \`x *= 3;\` \`x /= 3;\` \`x %= 3;\` | idem avec l'opérateur |
| \`x++;\` ou \`++x;\` | \`x = x + 1;\` |
| \`x--;\` ou \`--x;\` | \`x = x - 1;\` |

Seule le moment change entre \`x++\` et \`++x\`, quand on utilise **la valeur** de l'expression :

\`\`\`c
int x = 5;
int a = x++;   /* a vaut 5 (l'ancienne valeur), puis x passe à 6 */
int b = ++x;   /* x passe à 7, puis b vaut 7 (la nouvelle valeur) */
\`\`\`

## Relationnels (comparaisons)

\`==\` (égal), \`!=\` (différent), \`<\`, \`>\`, \`<=\`, \`>=\`. Une comparaison **vaut un entier** : **1** si elle est vraie, **0** si elle est fausse. \`printf("%d", 3 < 5);\` affiche 1.

## Logiques

| Opérateur | Sens | Vrai quand |
|---|---|---|
| \`a && b\` | ET | les deux sont vrais |
| \`a \\|\\| b\` | OU | au moins un est vrai |
| \`!a\` | NON | a est faux |

Il n'y a **pas de vrai type booléen** dans le C du cours : **0 veut dire faux, toute autre valeur veut dire vrai** (-1, 2, 42… sont « vrais »). Ainsi \`-1 && 2\` vaut 1, et \`!5\` vaut 0.

## L'évaluation paresseuse (court-circuit)

\`&&\` et \`||\` évaluent l'opérande de gauche **d'abord**, et ne calculent celle de droite **que si c'est nécessaire** :

- \`a && b\` : si \`a\` est faux, le résultat est faux quoi qu'il arrive : \`b\` n'est **pas évalué** ;
- \`a || b\` : si \`a\` est vrai, \`b\` n'est pas évalué.

C'est très pratique pour se protéger : \`if (b != 0 && a / b > 2)\` ne divise jamais par zéro.

## Priorités (de la plus forte à la plus faible)

\`!\` \`++\` \`--\` (unaires) → \`*\` \`/\` \`%\` → \`+\` \`-\` → \`<\` \`<=\` \`>\` \`>=\` → \`==\` \`!=\` → \`&&\` → \`||\` → \`=\` \`+=\`…

Donc \`a + 1 < b * 2 && c == 0\` se lit \`((a + 1) < (b * 2)) && (c == 0)\`.`
  },
  {
    id: 'fn-predict-ops', type: 'predict', title: 'Prédire : opérateurs', skills: ['fn.ops'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int x = 5;
    int a = x++;
    int b = ++x;
    printf("%d %d %d\n", a, b, x);
    printf("%d %d %d\n", 3 < 5, 3 == 5, 7 != 2);
    printf("%d %d %d\n", -1 && 2, 0 || 0, !5);
    int n = 10;
    n += 4;
    n %= 5;
    printf("%d\n", n);
    printf("%d\n", 2 + 3 * 4 % 5);
    return 0;
}
`,
    rows: 5,
    expl: '`a = x++` : a reçoit 5, x passe à 6. `b = ++x` : x passe à 7, b reçoit 7. Les comparaisons valent 1 ou 0. `-1 && 2` : deux valeurs non nulles, donc vrai, 1 ; `0 || 0` : 0 ; `!5` : 5 est vrai, sa négation vaut 0. `n` : 10 + 4 = 14, puis 14 % 5 = 4. Enfin `3 * 4 % 5` se calcule de gauche à droite (même priorité) : 12 % 5 = 2, puis 2 + 2 = 4.'
  },
  {
    id: 'fn-if', type: 'lesson', title: 'if, else if, else', skills: ['fn.if'],
    body: 'La structure de base pour **choisir** quoi exécuter. Exemple tiré du cours : afficher la meilleure appréciation pour une note.',
    annot: [
      { code: 'if (note > 15) {', expl: 'Si la condition entre parenthèses est vraie (non nulle), on exécute le bloc qui suit ; sinon on le saute.', words: [['if', '« si ». Mot-clé du C.'], ['( … )', 'Les parenthèses autour de la condition sont **obligatoires**.'], ['note > 15', 'La condition : une expression qui vaut 1 (vrai) ou 0 (faux). N\'importe quelle expression est acceptée : 0 = faux, le reste = vrai.'], ['{', 'Le bloc exécuté si la condition est vraie. Le cours recommande de **toujours** mettre des accolades, même pour une seule instruction.'], ['(pas de ;)', 'Surtout **pas** de point-virgule après la parenthèse : `if (note > 15);` serait un `if` qui ne contrôle… rien (une instruction vide), et le bloc suivant s\'exécuterait toujours.']] },
      { code: '    printf("Super\\n");', expl: 'Exécuté seulement si `note > 15`.' },
      { code: '} else if (note > 10) {', expl: 'Sinon (la note est donc ≤ 15), on teste une nouvelle condition. On n\'arrive ici **que** si la condition précédente était fausse : l\'intervalle « note > 15 » est déjà exclu, pas besoin de réécrire `note > 10 && note <= 15`.', words: [['else', '« sinon » : ce qui suit n\'est exécuté que si la condition du `if` précédent est fausse.'], ['else if', 'Un `if` placé dans le `else` : on enchaîne les tests, et **un seul** bloc de la chaîne s\'exécute (le premier dont la condition est vraie).']] },
      { code: '    printf("Ok\\n");', expl: 'Note entre 11 et 15 (pour des notes entières).' },
      { code: '} else {', expl: 'Dernier recours : aucune des conditions n\'était vraie. Le `else` final est facultatif.' },
      { code: '    printf("Peut mieux faire\\n");', expl: 'Note ≤ 10.' },
      { code: '}', expl: 'Fin de la chaîne.' }
    ],
    after: `> [!attention]
> **\`=\` n'est pas \`==\`.** \`if (x = 0)\` **range** 0 dans x, puis teste la valeur 0 : la condition est toujours fausse (et \`if (x = 5)\` toujours vraie). gcc avertit avec \`-Wall\` : \`suggest parentheses around assignment used as truth value\`.

> [!attention]
> Pas de « double inégalité » en C : \`if (0 < x < 10)\` compile mais ne fait pas ce que tu crois. On calcule \`0 < x\` (0 ou 1), puis on compare ce 0 ou 1 à 10 : toujours vrai ! Il faut écrire \`if (0 < x && x < 10)\`.`
  },
  {
    id: 'fn-qcm-elseif', type: 'qcm', title: 'Chaîne de if', skills: ['fn.if'],
    q: 'Qu\'affiche ce code avec `note = 17` ?',
    code: String.raw`if (note > 10) {
    printf("Ok\n");
} else if (note > 15) {
    printf("Super\n");
} else {
    printf("Bof\n");
}`,
    choices: [
      { t: '`Super`', why: 'Le premier test (`note > 10`) est déjà vrai : on exécute son bloc et on **saute tout le reste** de la chaîne. `Super` n\'est jamais affiché, même pour 20 : l\'ordre des tests est mauvais.' },
      { t: '`Ok`', ok: true, why: 'Un seul bloc d\'une chaîne `if / else if / else` s\'exécute : le premier dont la condition est vraie. Il fallait tester `note > 15` **en premier**.' },
      { t: '`Ok` puis `Super`', why: 'Ce serait le cas avec deux `if` séparés (sans `else`).' },
      { t: '`Bof`', why: 'Le `else` final n\'est atteint que si toutes les conditions sont fausses.' }
    ]
  },
  {
    id: 'fn-bug-if', type: 'bug', title: 'Chasse au bug : deux pièges dans les if', skills: ['fn.if', 'env.errors'],
    q: `Ce programme doit afficher si un nombre est nul, puis s'il est « grand » (strictement plus que 100). Avec \`n = 7\`, il devrait afficher uniquement \`7 n'est pas nul\`. Or il affiche n'importe quoi. Exécute-le, **lis les trois avertissements** de gcc, et corrige.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    int n = 7;
    if (n = 0) {
        printf("%d est nul\n", n);
    } else {
        printf("%d n'est pas nul\n", n);
    }
    if (n > 100);
    {
        printf("%d est grand\n", n);
    }
    return 0;
}
`,
    tests: [{ name: 'n = 7', out: '7 n\'est pas nul\n' }],
    noWarnings: true,
    hints: ['Ligne 6 : `n = 0` est une **affectation**. Pour comparer, c\'est `==`.', 'Ligne 11 : regarde bien la fin de la ligne du `if`. Le `;` termine le `if` : le bloc qui suit est exécuté dans tous les cas.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int n = 7;
    if (n == 0) {
        printf("%d est nul\n", n);
    } else {
        printf("%d n'est pas nul\n", n);
    }
    if (n > 100) {
        printf("%d est grand\n", n);
    }
    return 0;
}
`,
    after: 'Avec le bug, `n = 0` met **vraiment** n à 0 : c\'est pour ça que le programme affichait `0 n\'est pas nul`. Ces deux erreurs ne sont pas des erreurs de compilation : seuls les avertissements de `-Wall -Wextra` les révèlent.'
  },
  {
    id: 'fn-switch', type: 'lesson', title: 'switch : choisir selon une valeur', skills: ['fn.if'],
    body: `Quand on compare **une même variable** à plusieurs **constantes** (entières ou caractères), \`switch\` est plus lisible qu'une chaîne de \`else if\` :

\`\`\`c
switch (op) {
case '+':
    res = a + b;
    break;
case '-':
    res = a - b;
    break;
default:
    printf("Operateur inconnu\\n");
}
\`\`\`

- \`switch (expression)\` : la valeur à examiner (un entier ou un \`char\`, **pas** une chaîne ni un \`double\`).
- \`case constante:\` : l'exécution **saute** à l'étiquette dont la constante est égale à la valeur.
- \`break;\` : sort du \`switch\`.
- \`default:\` : si aucun \`case\` ne correspond (facultatif).

> [!attention]
> Sans \`break\`, l'exécution **continue dans le case suivant** (on dit qu'elle « tombe » à travers, *fall-through*). C'est la source de bugs n°1 avec \`switch\`. gcc avertit avec \`-Wextra\` : \`this statement may fall through\`.`
  },
  {
    id: 'fn-predict-switch', type: 'predict', title: 'Prédire : le break oublié', skills: ['fn.if'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int jour = 2;
    switch (jour) {
    case 1:
        printf("lundi\n");
    case 2:
        printf("mardi\n");
    case 3:
        printf("mercredi\n");
        break;
    default:
        printf("autre\n");
    }
    return 0;
}
`,
    rows: 2,
    expl: 'On saute à `case 2` : `mardi`. Pas de `break` : on continue dans `case 3` : `mercredi`, puis `break` sort du switch. Le `default` n\'est pas exécuté.'
  },
  {
    id: 'fn-scanf', type: 'lesson', title: 'Lire au clavier avec scanf', skills: ['fn.scanf'],
    body: 'Voici le début du programme `calculatrice.c` de l\'exercice 7, tel que donné par le prof. Clique sur les lignes.',
    annot: [
      { code: 'int a;', expl: 'Une variable **sans** valeur initiale : c\'est normal ici, puisque `scanf` va y écrire juste après.' },
      { code: 'char op;', expl: 'Pour stocker l\'opérateur tapé (`+`, `-`, `*` ou `/`).' },
      { code: 'scanf("%d", &a);', expl: 'Attend que l\'utilisateur tape un entier (puis Entrée), le convertit, et le **range dans `a`**.',
        words: [['scanf', '*scan formatted* : lit l\'**entrée standard** (le clavier, ou un fichier avec `< fichier`) selon un format. Déclarée dans `stdio.h`.'], ['"%d"', 'Le format : comme pour `printf`, `%d` = un `int` en décimal. `scanf` saute d\'abord les espaces et sauts de ligne, puis lit les chiffres.'], ['&a', '`&` = « l\'**adresse** de ». `scanf` doit **écrire** dans `a` : on lui donne donc l\'adresse de `a` (où se trouve `a` en mémoire), pas sa valeur. On comprendra pourquoi au chapitre sur les pointeurs. **Oublier le `&` est une erreur grave** (plantage probable) ; gcc avertit.']] },
      { code: 'scanf(" %c", &op);', expl: 'Lit **un caractère**. L\'espace avant `%c` est indispensable : il demande de **sauter les blancs** (espaces, sauts de ligne). Sans lui, `%c` lirait le saut de ligne laissé par la touche Entrée après le premier nombre !',
        words: [['" %c"', 'Espace puis `%c` : saute les blancs, puis lit un caractère. Contrairement à `%d`, `%c` ne saute **pas** les blancs tout seul.'], ['&op', 'L\'adresse de `op`.']] },
      { code: 'scanf("%d", &b);', expl: 'Le second nombre.' }
    ],
    after: `## Les formats de scanf

| Type de la variable | Format scanf | (rappel printf) |
|---|---|---|
| \`int\` | \`%d\` | \`%d\` |
| \`double\` | **\`%lf\`** | \`%f\` |
| \`float\` | \`%f\` | \`%f\` |
| \`char\` | \`" %c"\` | \`%c\` |
| chaîne (\`char mot[50]\`) | \`%49s\` (sans \`&\`) | \`%s\` |

> [!attention]
> Pour lire un \`double\`, c'est **\`%lf\`** (l = *long float*) dans scanf, alors que printf accepte \`%f\`. \`scanf("%f", &x)\` avec \`x\` double range un \`float\` dans les 8 octets du \`double\` : valeur absurde.

> [!astuce]
> \`scanf\` **renvoie le nombre de valeurs lues avec succès**. Si l'utilisateur tape \`abc\` au lieu d'un nombre, \`scanf("%d", &a)\` renvoie 0 et \`a\` n'est pas modifié. Pour une saisie « sécurisée » : \`if (scanf("%d", &a) != 1) { /* erreur */ }\`.`
  },
  {
    id: 'fn-lines-somme', type: 'lines', title: 'Lire deux nombres : ligne par ligne', skills: ['fn.scanf', 'types.printf'],
    intro: 'Écris un programme qui lit deux entiers et affiche leur somme. Pour l\'essai final, l\'utilisateur tapera `12` puis `30`.',
    stdin: '12\n30\n',
    steps: [
      { ask: 'Ligne 1 : l\'include pour `printf` **et** `scanf`.', expect: ['#include <stdio.h>'], hint: 'Les deux sont dans la même bibliothèque.', expl: '`scanf` est aussi dans `stdio.h`.' },
      { ask: 'Ligne 2 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', hint: '`int main(void) {`', expl: '' },
      { ask: 'Ligne 3 : déclare deux entiers `x` et `y` sur une seule ligne, sans valeur initiale.', expect: ['int x, y;'], indent: '    ', hint: 'Un seul type, les noms séparés par une virgule : `int x, y;`', mistakes: [['int\\s+x\\s*;', 'Les deux sur une seule ligne : `int x, y;`'], ['int\\s+x\\s*,\\s*int', 'Le type n\'est écrit qu\'une fois : `int x, y;`']], expl: 'Pas besoin de valeur initiale : `scanf` va les remplir.' },
      { ask: 'Ligne 4 : lis un entier dans `x`.', expect: ['scanf("%d", &x);'], indent: '    ', hint: 'Format `"%d"` et **adresse** de x.', mistakes: [['"%d"\\s*,\\s*x\\s*\\)', 'Il manque le `&` : scanf a besoin de l\'**adresse** de `x` pour écrire dedans : `&x`.'], ['%d\\\\n', 'Ne mets pas de `\\n` dans le format de scanf : il demanderait de sauter tous les blancs **suivants**, et scanf attendrait encore une saisie.']], expl: '`&x` : l\'adresse de `x`.' },
      { ask: 'Ligne 5 : lis un entier dans `y`.', expect: ['scanf("%d", &y);'], indent: '    ', hint: 'Même chose avec `y`.', mistakes: [['"%d"\\s*,\\s*y\\s*\\)', 'Le `&` !']], expl: '' },
      { ask: 'Ligne 6 : affiche `12 + 30 = 42` (avec les vraies valeurs de x, y et leur somme) puis un saut de ligne.', expect: ['printf("%d + %d = %d\\n", x, y, x + y);'], indent: '    ', hint: 'Trois `%d`, et trois arguments : `x, y, x + y`.', mistakes: [['&x', 'Pas de `&` dans printf : printf a besoin des **valeurs**, pas des adresses.']], expl: 'Un argument de printf peut être une expression (`x + y`) : elle est calculée avant l\'appel.' },
      { ask: 'Ligne 7 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 8 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'Note bien l\'asymétrie : `scanf("%d", &x)` avec `&`, `printf("%d", x)` sans `&`.'
  },
  {
    id: 'fn-qcm-scanf', type: 'qcm', title: 'scanf : quel appel est correct ?', skills: ['fn.scanf'],
    q: 'On a déclaré `double prix;`. Quel appel lit correctement un prix tapé au clavier ?',
    choices: [
      { t: '`scanf("%f", &prix);`', why: '`%f` dans scanf attend l\'adresse d\'un `float` (4 octets). gcc avertit, et la valeur est fausse.' },
      { t: '`scanf("%lf", prix);`', why: 'Il manque le `&` : scanf recevrait la valeur (indéterminée) de `prix` et l\'utiliserait comme une adresse. Plantage probable.' },
      { t: '`scanf("%lf", &prix);`', ok: true, why: '`%lf` pour un `double`, et l\'adresse `&prix`.' },
      { t: '`scanf("%lf\\n", &prix);`', why: 'Le `\\n` final oblige scanf à attendre un caractère non blanc **après** le nombre : le programme semble bloqué après la saisie.' }
    ]
  },
  {
    id: 'fn-tp-ex7', type: 'code', title: 'TP exercice 7 : la calculatrice', skills: ['fn.if', 'fn.scanf', 'fn.ops'],
    q: `**Exercice 7 du TP** : un programme qui calcule l'addition, la soustraction, la multiplication ou la division de deux entiers. L'utilisateur entre le premier nombre, puis l'opérateur (\`+\`, \`-\`, \`*\` ou \`/\`), puis le second nombre. Le programme affiche le calcul et son résultat :

\`\`\`term
./calculatrice
12
*
3
12 * 3 = 36
\`\`\`

Complète le programme donné par le prof. Si l'opérateur n'est pas l'un des quatre, affiche \`Operateur 'x' invalide\` (avec le caractère tapé à la place de x) et termine avec \`EXIT_FAILURE\` (pense à l'include qui va avec).`,
    starter: CALC_START,
    tests: [
      { name: '12 * 3', stdin: '12\n*\n3\n', out: '12 * 3 = 36\n' },
      { name: '7 + 5', stdin: '7\n+\n5\n', out: '7 + 5 = 12\n' },
      { name: '9 - 12', stdin: '9\n-\n12\n', out: '9 - 12 = -3\n' },
      { name: '17 / 5 (division entière)', stdin: '17\n/\n5\n', out: '17 / 5 = 3\n' },
      { name: 'opérateur invalide', stdin: '4\n%\n2\n', out: 'Operateur \'%\' invalide\n', code: 1 }
    ],
    noWarnings: true,
    hints: ['Compare `op` à chaque caractère avec `==` : `if (op == \'+\') { … } else if (op == \'-\') { … }`. Les caractères s\'écrivent entre apostrophes.', 'Range le résultat dans une variable `res`, et fais un seul `printf("%d %c %d = %d\\n", a, op, b, res);` à la fin.', 'Pour le cas invalide : un dernier `else` qui affiche le message et fait `return EXIT_FAILURE;` (`#include <stdlib.h>` en haut).', 'gcc avertit que `main` peut se terminer sans `return` ? Ajoute `return EXIT_SUCCESS;` à la fin.'],
    solution: CALC_SOL,
    solExpl: 'C\'est la solution du prof (Solution 6). Une variante avec `switch (op) { case \'+\': res = a + b; break; … default: … }` est tout aussi correcte. Bonus de réflexion : que se passe-t-il avec `5 / 0` ? (Le programme plante : « Floating point exception ». Il faudrait tester `b != 0` avant de diviser.)'
  },
  {
    id: 'fn-functions', type: 'lesson', title: 'Écrire ses propres fonctions', skills: ['fn.functions'],
    body: `Une **fonction** est un bloc de code autonome, avec un nom, qui peut recevoir des **entrées** (paramètres) et rendre **une** valeur de sortie. On l'écrit une fois, on l'appelle autant de fois qu'on veut. Exemple : la solution du prof pour l'exercice 8.`,
    annot: [
      { code: 'int max(int a, int b) {', expl: 'La **définition** (l\'en-tête puis le corps) d\'une fonction nommée `max`, qui reçoit deux entiers et renvoie un entier.',
        words: [['int (au début)', '1) Le **type de retour** : la fonction rend un `int`. Si elle ne rend rien, on écrit `void`.'], ['max', '2) Le **nom** de la fonction (mêmes règles que pour les variables).'], ['(int a, int b)', '3) Les **paramètres** : une liste de variables **typées**, séparées par des virgules. Chacune a son type, même si c\'est le même (`int a, b` est interdit ici). Une fonction sans paramètre : `(void)`.'], ['{', '4) Le **bloc** (corps). Les paramètres s\'y utilisent comme des variables locales ordinaires.']] },
      { code: '    if (a > b) {', expl: 'On compare les deux paramètres.' },
      { code: '        return a;', expl: '`return` **arrête immédiatement** la fonction et renvoie la valeur `a` à l\'appelant. La suite de la fonction n\'est pas exécutée.', words: [['return', '5) Retour : renvoie une valeur du type de retour annoncé. Une fonction peut avoir plusieurs `return` ; le premier atteint termine la fonction.']] },
      { code: '    }', expl: '' },
      { code: '    return b;', expl: 'On n\'arrive ici que si `a > b` était faux : b est le plus grand (ou égal).' },
      { code: '}', expl: 'Fin de la fonction. Elle est écrite **avant** `main` : en C, une fonction doit être connue (déclarée) avant d\'être appelée, sinon gcc se plaint (`implicit declaration`). On verra plus tard les **prototypes**, qui permettent de l\'écrire après.' },
      { code: '', expl: '' },
      { code: 'int main()', expl: '' },
      { code: '{', expl: '' },
      { code: '    int a, b;', expl: 'Ces `a` et `b` sont ceux de `main` : ce ne sont **pas** les mêmes variables que les paramètres `a` et `b` de `max`, même s\'ils ont le même nom. Chaque fonction a ses propres variables.' },
      { code: '    scanf("%d", &a);', expl: '' },
      { code: '    scanf("%d", &b);', expl: '' },
      { code: '    printf("max(%d, %d) : %d\\n", a, b, max(a, b));', expl: 'L\'**appel** `max(a, b)` : les **valeurs** de `a` et `b` (de main) sont **copiées** dans les paramètres de `max`, la fonction s\'exécute, et l\'appel est remplacé par la valeur renvoyée.',
        words: [['max(a, b)', 'Appel de fonction : nom, puis les **arguments** entre parenthèses, dans l\'ordre des paramètres. Le résultat s\'utilise comme une valeur ordinaire (ici, il est passé à printf).']] },
      { code: '    return EXIT_SUCCESS;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!retenir]
> **Passage par valeur** : un argument est **copié** dans le paramètre. Si la fonction modifie son paramètre, elle modifie sa **copie** : la variable de l'appelant ne change pas. (Pour modifier une variable de l'appelant, il faudra lui passer son **adresse** : chapitre pointeurs.)

> [!retenir]
> Une fonction \`void\` ne renvoie rien : \`void afficher(int n) { printf("%d\\n", n); }\`. On l'appelle comme une instruction : \`afficher(5);\`. On peut y écrire \`return;\` (sans valeur) pour en sortir plus tôt.`
  },
  {
    id: 'fn-stack', type: 'lesson', title: 'La pile d\'exécution : ce qui se passe lors d\'un appel', skills: ['fn.functions', 'fn.scope'],
    body: `## Une pile, c'est quoi ?

Une **pile** (*stack*) est une structure où l'on ne peut **ajouter** qu'au sommet (*push*) et **retirer** que le sommet (*pop*) : le dernier arrivé est le premier parti (LIFO, *Last In First Out*), comme une pile d'assiettes.

## La pile d'exécution

Une partie de la mémoire du processus est gérée comme une pile : la **pile d'exécution**. À **chaque appel** de fonction, on empile un **cadre** (*frame*) qui contient les **paramètres** et les **variables locales** de cet appel. Quand la fonction se termine (\`return\` ou accolade finale), son cadre est **dépilé** et l'exécution reprend dans la fonction appelante, juste après l'appel.

Exemple du cours :

\`\`\`c
int add_with_ten(int a, int b)
{
    int res = a + b + 10;
    return res;
}

int main(void)
{
    int blue = 2;
    int orange = add_with_ten(blue, 3);
    printf("%d\\n", orange);
    return 0;
}
\`\`\`

1. Appel de \`main\` : cadre de main avec \`blue\` et \`orange\`.
2. \`blue = 2\`.
3. Appel \`add_with_ten(blue, 3)\` : nouveau cadre **au-dessus**, avec \`a\` = 2 (copie de blue), \`b\` = 3, et \`res\`.
4. \`res\` = 15 ; \`return res\` : la valeur 15 est transmise à main, le cadre est dépilé.
5. 15 est rangé dans \`orange\`.

> [!attention]
> Sur la plupart des machines, la pile est « à l'envers » : elle **grandit vers les adresses basses**. Le cadre de la fonction appelée a donc des adresses plus **petites** que celui de main.

> [!pourquoi]
> **Les valeurs d'un cadre dépilé ne sont pas effacées.** Dépiler, c'est juste déplacer le « sommet de pile » : les octets restent en mémoire, dans une zone désormais libre. Le prochain appel de fonction réutilisera **la même zone**… et une variable non initialisée y retrouvera les anciennes valeurs. C'est exactement le mystère de l'exercice 10.

> [!astuce]
> Clique sur « Essayer ce code dans le bac à sable », exécute-le, puis ouvre l'onglet « Mémoire pas à pas » : tu verras le cadre de \`add_with_ten\` apparaître au-dessus de celui de \`main\`, puis disparaître.`,
    tryCode: String.raw`#include <stdio.h>

int add_with_ten(int a, int b)
{
    int res = a + b + 10;
    return res;
}

int main(void)
{
    int blue = 2;
    int orange = add_with_ten(blue, 3);
    printf("%d\n", orange);
    return 0;
}
`
  },
  {
    id: 'fn-predict-valeur', type: 'predict', title: 'Prédire : passage par valeur', skills: ['fn.functions'],
    code: String.raw`#include <stdio.h>

void doubler(int n)
{
    n = n * 2;
    printf("dans doubler : %d\n", n);
}

int triple(int n)
{
    return n * 3;
}

int main(void)
{
    int n = 5;
    doubler(n);
    printf("dans main : %d\n", n);
    n = triple(n);
    printf("apres triple : %d\n", n);
    printf("%d\n", triple(triple(2)));
    return 0;
}
`,
    rows: 4,
    expl: '`doubler` reçoit une **copie** de n : elle double sa copie (10) mais le `n` de main vaut toujours 5. `triple` **renvoie** une valeur : en l\'affectant (`n = triple(n)`), main récupère 15. `triple(triple(2))` : d\'abord `triple(2)` = 6, puis `triple(6)` = 18. Clique sur « Voir l\'exécution » pour observer les cadres empilés.'
  },
  {
    id: 'fn-tp-ex8', type: 'code', title: 'TP exercice 8 : le plus grand de deux entiers', skills: ['fn.functions', 'fn.scanf'],
    q: `**Exercice 8 du TP** : un programme qui lit 2 entiers (avec \`scanf\`) et affiche le plus grand des deux. Le code source doit contenir une **fonction** responsable de **retourner** le plus grand nombre.

Format d'affichage (comme dans le corrigé du prof) : pour \`12\` et \`7\`, afficher \`max(12, 7) : 12\`.`,
    starter: '',
    tests: [
      { name: '12 et 7', stdin: '12 7\n', out: 'max(12, 7) : 12\n' },
      { name: '-3 et 8', stdin: '-3\n8\n', out: 'max(-3, 8) : 8\n' },
      { name: 'égaux', stdin: '5 5\n', out: 'max(5, 5) : 5\n' }
    ],
    must: [['^\\s*int\\s+\\w+\\s*\\(\\s*int\\s+\\w+\\s*,\\s*int\\s+\\w+\\s*\\)\\s*\\{?', 'Écris une fonction de la forme `int max(int a, int b)` qui **renvoie** le plus grand (avec `return`), et appelle-la depuis `main`.']],
    noWarnings: true,
    hints: ['Structure : les includes, puis la fonction `int max(int a, int b) { … }`, puis `main`.', 'Dans `max` : `if (a > b) { return a; } return b;`', 'Dans `main` : deux `scanf("%d", &…)`, puis `printf("max(%d, %d) : %d\\n", a, b, max(a, b));`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int max(int a, int b) {
    if (a > b) {
        return a;
    }
    return b;
}

int main()
{
    int a, b;
    scanf("%d", &a);
    scanf("%d", &b);
    printf("max(%d, %d) : %d\n", a, b, max(a, b));
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Solution du prof (Solution 7). Une version plus compacte utilise l\'**opérateur ternaire** : `return a > b ? a : b;` (« si a > b alors a sinon b »).'
  },
  {
    id: 'fn-tp-ex9', type: 'code', title: 'TP exercice 9 : divisible ?', skills: ['fn.functions', 'fn.ops'],
    q: `**Exercice 9 du TP** : un programme qui lit 2 entiers (avec \`scanf\`). Le code source doit présenter une **fonction** qui **affiche** si le premier entier est divisible par le second.

Format (celui du corrigé) : pour \`12\` et \`3\` → \`3 divise 12\` ; pour \`13\` et \`3\` → \`3 ne divise pas 13\`.`,
    starter: '',
    tests: [
      { name: '12 et 3', stdin: '12 3\n', out: '3 divise 12\n' },
      { name: '13 et 3', stdin: '13 3\n', out: '3 ne divise pas 13\n' },
      { name: '0 et 5', stdin: '0 5\n', out: '5 divise 0\n' },
      { name: '-12 et 4', stdin: '-12 4\n', out: '4 divise -12\n' }
    ],
    must: [['^\\s*void\\s+\\w+\\s*\\(\\s*int\\s+\\w+\\s*,\\s*int\\s+\\w+\\s*\\)', 'La fonction **affiche** le résultat et ne renvoie rien : elle est de type `void`, avec deux paramètres `int`.']],
    noWarnings: true,
    hints: ['« a est divisible par b » signifie : le reste de la division de a par b est nul, c\'est-à-dire `a % b == 0`.', 'La fonction : `void divise(int a, int b) { if (a % b == 0) { printf(…); } else { printf(…); } }`', 'Attention à l\'ordre des valeurs dans le printf : on affiche **b** d\'abord : `printf("%d divise %d\\n", b, a);`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

void divise(int a, int b) {
    if (a % b == 0) {
        printf("%d divise %d\n", b, a);
    } else {
        printf("%d ne divise pas %d\n", b, a);
    }
}

int main()
{
    int a, b;
    scanf("%d", &a);
    scanf("%d", &b);
    divise(a, b);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Solution du prof (Solution 8). Et si b vaut 0 ? `a % 0` est une division par zéro : plantage. Une version robuste testerait `b == 0` d\'abord.'
  },
  {
    id: 'fn-scope', type: 'lesson', title: 'Blocs, portée et durée de vie', skills: ['fn.scope'],
    body: `## Un bloc limite la portée

Un **bloc** est une suite d'instructions entre \`{\` et \`}\`. Une variable déclarée dans un bloc n'existe **que dans ce bloc** (sa **portée**, *scope*), à partir de sa déclaration. À la sortie du bloc, elle disparaît (fin de sa **durée de vie**).

\`\`\`c
int main(void)
{
    int a = 1;
    {
        int b = 2;
        printf("%d %d\\n", a, b);   /* OK : a et b sont visibles */
    }
    printf("%d\\n", b);             /* ERREUR : 'b' undeclared */
    return 0;
}
\`\`\`

- Les variables d'une fonction (paramètres compris) ne sont visibles **que dans cette fonction**. Deux fonctions peuvent avoir chacune une variable \`i\` : ce sont deux variables différentes.
- Un bloc seul ne crée pas de nouveau cadre de pile (seul un **appel de fonction** le fait), mais ses variables n'en sont pas moins inaccessibles en dehors.
- Une variable d'un bloc intérieur peut porter le **même nom** qu'une variable extérieure : elle la **masque** (*shadowing*) jusqu'à la fin du bloc. À éviter : c'est source de confusion.

## Variables globales

Une variable déclarée **en dehors de toute fonction** est **globale** : visible dans tout le fichier, elle existe pendant toute l'exécution, et elle est initialisée à **0** si on ne lui donne pas de valeur. Pratique mais dangereux (n'importe quelle fonction peut la modifier) : le cours et le prof les évitent, sauf pour des constantes.

> [!attention]
> **Seules les variables globales sont mises à zéro automatiquement.** Une variable locale non initialisée contient ce qui traîne dans la pile.`
  },
  {
    id: 'fn-predict-scope', type: 'predict', title: 'Prédire : portée et masquage', skills: ['fn.scope'],
    code: String.raw`#include <stdio.h>

int total;

void ajouter(int x)
{
    total = total + x;
}

int main(void)
{
    int x = 1;
    {
        int x = 10;
        x = x + 5;
        printf("bloc : %d\n", x);
    }
    printf("main : %d\n", x);
    ajouter(3);
    ajouter(x);
    printf("total : %d\n", total);
    return 0;
}
`,
    rows: 3,
    expl: 'Dans le bloc, un **autre** `x` (10) masque celui de main : il devient 15. À la sortie du bloc, on retrouve le `x` de main, qui vaut toujours 1. `total` est globale, donc initialisée à 0 : 0 + 3 + 1 = 4.'
  },
  {
    id: 'fn-tp-ex10', type: 'code', title: 'TP exercice 10 : maybe_init', skills: ['fn.scope', 'fn.functions'],
    q: `**Exercice 10 du TP** : écrire une fonction \`maybe_init\` qui prend un booléen \`init\` (un entier) en argument et ne renvoie rien.

- La fonction commence par déclarer 3 entiers \`a\`, \`b\` et \`c\` **sans les initialiser**.
- Ensuite, **si** \`init\` est vrai, elle leur affecte 42, 2077 et 2029.
- Avant de se terminer, **quelle que soit** la valeur de \`init\`, elle affiche a, b et c au format \`a: 42, b: 2077, c: 2029\`.

Dans \`main\`, faire 3 appels successifs à \`maybe_init\` avec faux (0), vrai (1), puis faux (0).

**Que se passe-t-il ?** Exécute plusieurs fois et observe la **première** et la **troisième** ligne.`,
    starter: '',
    tests: [{ name: 'trois appels', outRe: '^a: -?\\d+, b: -?\\d+, c: -?\\d+\\na: 42, b: 2077, c: 2029\\na: 42, b: 2077, c: 2029\\n?$' }],
    must: [['void\\s+maybe_init\\s*\\(\\s*int\\s+\\w+\\s*\\)', 'La fonction doit s\'appeler `maybe_init`, prendre un `int` et être `void`.']],
    hints: ['`void maybe_init(int init) { int a, b, c; if (init) { a = 42; … } printf(…); }`', 'Le format : `printf("a: %d, b: %d, c: %d\\n", a, b, c);`', 'Dans main : `maybe_init(0); maybe_init(1); maybe_init(0);`'],
    solution: String.raw`#include <stdio.h>

void maybe_init(int init) {
    int a, b, c;
    if (init) {
        a = 42;
        b = 2077;
        c = 2029;
    }
    printf("a: %d, b: %d, c: %d\n", a, b, c);
}

int main()
{
    maybe_init(0);
    maybe_init(1);
    maybe_init(0);
    return 0;
}
`,
    solExpl: 'Solution du prof (Solution 9).',
    after: `**Explication.** Le 1er appel affiche des valeurs **imprévisibles** : a, b et c occupent des octets de la pile qui avaient déjà servi (au démarrage du programme), et personne ne les a initialisés. Le 2e appel affiche 42, 2077, 2029. Le 3e appel affiche… **encore 42, 2077, 2029**, alors que \`init\` est faux ! Le cadre du 3e appel occupe **exactement la même zone** de pile que celui du 2e, et les valeurs n'ont jamais été effacées (dépiler ne fait que déplacer le sommet de pile).

> [!attention]
> C'est un **comportement indéfini** : rien ne garantit ce résultat (avec d'autres options de compilation, ou un autre appel entre les deux, tout change). La seule leçon pratique : **toujours initialiser ses variables** avant de les lire.`
  },
  {
    id: 'fn-code-bissextile', type: 'code', title: 'Année bissextile', skills: ['fn.functions', 'fn.ops', 'fn.if'],
    q: `Une année est **bissextile** si elle est divisible par 4 mais pas par 100, **ou** si elle est divisible par 400. (2024 et 2000 le sont ; 1900 et 2023 ne le sont pas.)

1. Écris une fonction \`int est_bissextile(int annee)\` qui renvoie 1 si l'année est bissextile, 0 sinon. Essaie de l'écrire avec **un seul** \`return\` et les opérateurs \`&&\`, \`||\`, \`%\`.
2. Dans \`main\`, lis une année avec \`scanf\` et affiche \`2024 est bissextile\` ou \`2023 n'est pas bissextile\`.`,
    starter: '',
    tests: [
      { name: '2024', stdin: '2024\n', out: '2024 est bissextile\n' },
      { name: '2023', stdin: '2023\n', out: '2023 n\'est pas bissextile\n' },
      { name: '1900', stdin: '1900\n', out: '1900 n\'est pas bissextile\n' },
      { name: '2000', stdin: '2000\n', out: '2000 est bissextile\n' }
    ],
    must: [['int\\s+est_bissextile\\s*\\(\\s*int\\s+\\w+\\s*\\)', 'Écris la fonction `int est_bissextile(int annee)`.']],
    noWarnings: true,
    hints: ['« divisible par 4 » : `annee % 4 == 0`. « pas par 100 » : `annee % 100 != 0`.', 'La condition complète : `(annee % 4 == 0 && annee % 100 != 0) || annee % 400 == 0`. Une comparaison vaut déjà 1 ou 0 : tu peux renvoyer directement cette expression.', 'Dans main : `if (est_bissextile(a)) { … } else { … }`.'],
    solution: String.raw`#include <stdio.h>

int est_bissextile(int annee)
{
    return (annee % 4 == 0 && annee % 100 != 0) || annee % 400 == 0;
}

int main(void)
{
    int a;
    scanf("%d", &a);
    if (est_bissextile(a)) {
        printf("%d est bissextile\n", a);
    } else {
        printf("%d n'est pas bissextile\n", a);
    }
    return 0;
}
`,
    solExpl: 'Comme une expression logique vaut 1 ou 0, la fonction peut renvoyer directement la condition. Les parenthèses autour du `&&` ne sont pas obligatoires (`&&` passe avant `||`) mais rendent le code lisible ; gcc suggère même de les mettre (`-Wparentheses`).'
  },
  {
    id: 'fn-qcm-court', type: 'qcm', title: 'Court-circuit', skills: ['fn.ops'],
    q: 'Avec `int a = 0, b = 5;`, que valent `r`, `a` et `b` après cette ligne ?',
    code: 'int r = (a != 0) && (b++ > 3);',
    choices: [
      { t: '`r = 0`, `a = 0`, `b = 6`', why: '`b++` n\'est jamais exécuté.' },
      { t: '`r = 0`, `a = 0`, `b = 5`', ok: true, why: '`a != 0` est faux : le `&&` sait déjà que le résultat est faux, il **n\'évalue pas** la partie droite. `b++` n\'a pas lieu.' },
      { t: '`r = 1`, `a = 0`, `b = 6`', why: 'Pour `&&`, il faut que les deux côtés soient vrais.' },
      { t: 'Erreur de compilation', why: 'C\'est du C parfaitement valide.' }
    ]
  },
  {
    id: 'fn-code-signe', type: 'code', title: 'Signe et valeur absolue', skills: ['fn.functions', 'fn.if'],
    q: `Écris deux fonctions :

- \`int signe(int n)\` qui renvoie −1 si n est négatif, 0 s'il est nul, 1 s'il est positif ;
- \`int valeur_absolue(int n)\` qui renvoie |n| **en utilisant** \`signe\` (indice : |n| = n × signe(n)).

Dans \`main\`, lis un entier et affiche par exemple pour −7 :

\`\`\`term
signe(-7) = -1
|-7| = 7
\`\`\``,
    starter: '',
    tests: [
      { name: '-7', stdin: '-7\n', out: 'signe(-7) = -1\n|-7| = 7\n' },
      { name: '0', stdin: '0\n', out: 'signe(0) = 0\n|0| = 0\n' },
      { name: '12', stdin: '12\n', out: 'signe(12) = 1\n|12| = 12\n' }
    ],
    must: [['int\\s+signe\\s*\\(\\s*int\\s+\\w+\\s*\\)', 'Écris `int signe(int n)`.'], ['int\\s+valeur_absolue\\s*\\(\\s*int\\s+\\w+\\s*\\)[^}]*signe\\s*\\(', '`valeur_absolue` doit appeler `signe`.']],
    noWarnings: true,
    hints: ['`signe` : trois cas, `if (n < 0) return -1; else if (n == 0) return 0; return 1;` (avec des accolades, c\'est mieux).', '`valeur_absolue` : `return n * signe(n);` — une fonction peut en appeler une autre, à condition que celle-ci soit écrite **avant**.'],
    solution: String.raw`#include <stdio.h>

int signe(int n)
{
    if (n < 0) {
        return -1;
    } else if (n == 0) {
        return 0;
    }
    return 1;
}

int valeur_absolue(int n)
{
    return n * signe(n);
}

int main(void)
{
    int n;
    scanf("%d", &n);
    printf("signe(%d) = %d\n", n, signe(n));
    printf("|%d| = %d\n", n, valeur_absolue(n));
    return 0;
}
`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.fonctions = `## Opérateurs

- Arithmétiques : \`+ - * / %\` (\`*\`, \`/\`, \`%\` avant \`+\`, \`-\`).
- Raccourcis : \`x += 3;\` \`x++;\` \`x--;\`. \`a = x++\` → a reçoit l'**ancienne** valeur ; \`a = ++x\` → la **nouvelle**.
- Comparaisons \`== != < > <= >=\` : valent **1** (vrai) ou **0** (faux).
- Logiques \`&&\` (et), \`||\` (ou), \`!\` (non). 0 = faux, tout le reste = vrai.
- **Court-circuit** : \`a && b\` n'évalue pas b si a est faux ; \`a || b\` n'évalue pas b si a est vrai.
- Priorités : \`! ++ --\` > \`* / %\` > \`+ -\` > \`< <= > >=\` > \`== !=\` > \`&&\` > \`||\` > \`= +=\`.

## Conditions

\`\`\`c
if (n > 15) {
    ...
} else if (n > 10) {       /* seulement si n <= 15 */
    ...
} else {
    ...
}

switch (op) {              /* entier ou char seulement */
case '+': res = a + b; break;
default: printf("?\\n");
}
\`\`\`

Pièges : \`if (x = 0)\` (affectation !) ; \`if (cond);\` (le \`;\` vide le if) ; \`0 < x < 10\` (→ \`0 < x && x < 10\`) ; \`break\` oublié dans un \`switch\`.

## scanf

\`\`\`c
scanf("%d", &n);       /* int : & obligatoire        */
scanf("%lf", &x);      /* double : %lf (pas %f)      */
scanf(" %c", &c);      /* espace : saute les blancs  */
if (scanf("%d", &n) != 1) { /* saisie invalide */ }
\`\`\`

## Fonctions

\`\`\`c
int max(int a, int b)        /* type de retour, nom, paramètres typés */
{
    if (a > b) {
        return a;            /* return termine la fonction */
    }
    return b;
}
void afficher(int n) { printf("%d\\n", n); }   /* void : ne renvoie rien */
\`\`\`

- Définir (ou déclarer) une fonction **avant** de l'appeler.
- **Passage par valeur** : les arguments sont **copiés** ; modifier un paramètre ne change pas la variable de l'appelant.
- Chaque appel empile un **cadre** (paramètres + variables locales) sur la **pile d'exécution** ; il est dépilé au retour, mais les octets restent (→ valeurs « fantômes » dans les variables non initialisées).

## Portée

- Variable locale : visible dans son bloc \`{ }\`, à partir de sa déclaration. Non initialisée = valeur imprévisible.
- Variable globale (hors fonction) : visible partout, initialisée à 0.
- Un nom intérieur masque le même nom extérieur.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
