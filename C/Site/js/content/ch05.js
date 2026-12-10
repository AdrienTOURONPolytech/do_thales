/* Révisions C : chapitre 5 — Tableaux (TP, partie 4 : exercices 14 et 17, plus des exercices d'entraînement). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'tableaux');

const EX14_OUT = '1 43 2 23 -23 123 0 12 -4 7\n5 47 6 27 -19 127 4 16 0 11\n127\n';

// fichier matrix_product.c du TP (recréé : squelette à compléter, main identique à celui du prof)
const MATRIX_MAIN = String.raw`int main() {
    double mat[3][3] = {
        { 0.36, 0.48, -0.80 },
        { -0.80, 0.60, 0.00 },
        { 0.48, 0.64, 0.60 }
    };

    print_matrix(mat);
    printf("------------------\n");

    double vec1[3] = { 1, 0, 0 };
    double vec2[3] = { 0, 1, 0 };
    double vec3[3] = { 0, 0, 1 };
    double vec4[3] = { -0.5, 1, 1 };

    printf("mat * vec1 :\n");
    matmul_vec(mat, vec1);
    printf("------------------\n");
    printf("mat * vec2 :\n");
    matmul_vec(mat, vec2);
    printf("------------------\n");
    printf("mat * vec3 :\n");
    matmul_vec(mat, vec3);
    printf("------------------\n");
    printf("mat * vec4 :\n");
    matmul_vec(mat, vec4);
    printf("------------------\n");

    printf("mat * mat :\n");
    matmul_mat(mat, mat);

    return EXIT_SUCCESS;
}
`;
const MATRIX_STARTER = String.raw`#include <stdio.h>
#include <stdlib.h>

/* Affiche la matrice 3x3 : une ligne de la matrice par ligne de texte.
   Chaque valeur est affichée avec le format "%6.2f " (6 caractères dont
   2 décimales, puis un espace), et chaque ligne se termine par "\n". */
void print_matrix(double mat[3][3]) {
    // À compléter (question 1)
}

/* Calcule le produit matriciel res = mat * vec (vec est un vecteur colonne
   de 3 valeurs), puis affiche res sous la forme :
   [  0.36,  -0.80,   0.48]
   c'est-à-dire printf("[%6.2f, %6.2f, %6.2f]\n", ...) */
void matmul_vec(double mat[3][3], double vec[3]) {
    // À compléter (question 2)
}

/* (bonus) Calcule le produit matriciel res = mat_A * mat_B,
   puis l'affiche avec print_matrix. */
void matmul_mat(double mat_A[3][3], double mat_B[3][3]) {
    // À compléter (question 3, bonus)
}

` + MATRIX_MAIN;
const MATRIX_SOL_12 = String.raw`void print_matrix(double mat[3][3]) {
    for (int r = 0; r < 3; ++r) {
        for (int c = 0; c < 3; ++c) {
            printf("%6.2f ", mat[r][c]);
        }
        printf("\n");
    }
}

void matmul_vec(double mat[3][3], double vec[3]) {
    double res[3];

    for (int r = 0; r < 3; ++r) {
        res[r] = 0;
        for (int c = 0; c < 3; ++c) {
            res[r] += mat[r][c] * vec[c];
        }
    }

    printf("[%6.2f, %6.2f, %6.2f]\n", res[0], res[1], res[2]);
}
`;
const MATRIX_SOL_3 = String.raw`void matmul_mat(double mat_A[3][3], double mat_B[3][3]) {
    double res[3][3];

    for (int r = 0; r < 3; ++r) {
        for (int c = 0; c < 3; ++c) {
            res[r][c] = 0;
            for (int i = 0; i < 3; ++i) {
                res[r][c] += mat_A[r][i] * mat_B[i][c];
            }
        }
    }

    print_matrix(res);
}
`;
const MATRIX_OUT_12 = `  0.36   0.48  -0.80
 -0.80   0.60   0.00
  0.48   0.64   0.60
------------------
mat * vec1 :
[  0.36,  -0.80,   0.48]
------------------
mat * vec2 :
[  0.48,   0.60,   0.64]
------------------
mat * vec3 :
[ -0.80,   0.00,   0.60]
------------------
mat * vec4 :
[ -0.50,   1.00,   1.00]
------------------
mat * mat :
`;
const MATRIX_OUT_3 = MATRIX_OUT_12 + ` -0.64  -0.05  -0.77
 -0.77  -0.02   0.64
 -0.05   1.00  -0.02
`;

ch.intro = `Un **tableau** range plusieurs valeurs du même type les unes à côté des autres en mémoire, numérotées à partir de 0. C'est la première « structure de données » : avec une boucle, on peut traiter 10, 100 ou 1000 valeurs avec le même code. On verra aussi comment passer un tableau à une fonction (il n'est **pas copié** !) et les tableaux à deux dimensions (matrices). TP partie 4 : exercices 14 et 17.`;

ch.items = [
  {
    id: 'arr-intro', type: 'lesson', title: 'Un tableau, mot par mot', skills: ['arr.basics'],
    body: `Pour stocker les notes de 5 élèves, on pourrait déclarer 5 variables \`n0\`, \`n1\`… mais impossible alors de les parcourir avec une boucle. Un **tableau** est une suite de cases **du même type**, **collées** en mémoire, désignées par un seul nom et un **numéro** (l'**indice**).`,
    annot: [
      { code: 'int notes[5] = {12, 8, 15, 10, 17};', expl: 'Déclare un tableau de 5 entiers et donne une valeur à chaque case.',
        words: [['int', 'Le type de **chaque case** : ici, chaque case est un `int` (4 octets).'], ['notes', 'Le nom du tableau.'], ['[5]', 'Le **nombre de cases**, fixé une fois pour toutes. Il doit être connu à la compilation (une constante). Le tableau occupe donc 5 × 4 = 20 octets.'], ['= {12, 8, 15, 10, 17}', 'Les valeurs initiales, dans l\'ordre des cases, entre accolades et séparées par des virgules. Cette syntaxe n\'est permise **qu\'à la déclaration**.']] },
      { code: 'printf("%d\\n", notes[0]);', expl: 'Affiche la **première** case : 12.',
        words: [['notes[0]', 'La case d\'indice 0. Les indices commencent à **0** : les cases sont `notes[0]`, `notes[1]`, …, `notes[4]`. Il n\'y a **pas** de `notes[5]` !']] },
      { code: 'notes[1] = 9;', expl: 'Chaque case s\'utilise comme une variable `int` ordinaire : on peut l\'affecter, la lire, l\'incrémenter (`notes[1]++`).' },
      { code: 'for (int i = 0; i < 5; i++) {', expl: 'La boucle typique pour parcourir **toutes** les cases : i va de 0 à 4 (`i < 5`, et non `i <= 5`).' },
      { code: '    printf("%d ", notes[i]);', expl: 'L\'indice peut être une **variable** (ou n\'importe quelle expression entière) : c\'est ce qui rend les tableaux si pratiques avec les boucles.' },
      { code: '}', expl: 'Affiche `12 9 15 10 17`.' }
    ],
    after: `## En mémoire

Les 5 cases sont **contiguës** : si \`notes[0]\` est à l'adresse 1000, alors \`notes[1]\` est à 1004, \`notes[2]\` à 1008… (un \`int\` fait 4 octets). Clique sur « Essayer » puis ouvre l'onglet **Mémoire pas à pas** pour le voir.

## Les autres façons d'initialiser

| Déclaration | Contenu |
|---|---|
| \`int t[5] = {1, 2, 3, 4, 5};\` | 1 2 3 4 5 |
| \`int t[5] = {1, 2};\` | 1 2 0 0 0 (le reste est mis à **0**) |
| \`int t[5] = {0};\` | 0 0 0 0 0 (astuce pour tout mettre à zéro) |
| \`int t[] = {4, 7, 1};\` | taille **déduite** : 3 cases |
| \`int t[5];\` | **valeurs indéterminées** (ce qui traînait en mémoire) |

> [!examen]
> Le cours le précise : \`{0}\` est **la** façon classique de tout mettre à zéro, mais n'en déduis pas qu'on peut initialiser « à moitié » : **pas d'initialisation partielle** comme \`{1, 2}\` (c'est légal, mais trompeur). Soit tu donnes toutes les valeurs, soit \`{0}\`, soit tu remplis avec une boucle.

> [!attention]
> C ne vérifie **jamais** les indices. \`notes[5]\` ou \`notes[-1]\` compilent sans erreur, mais lisent ou écrasent la mémoire **à côté** du tableau (une autre variable, l'adresse de retour de la fonction…). Le programme peut afficher n'importe quoi ou planter : c'est un **comportement indéfini**.

> [!examen]
> Pour un tableau de **N** cases, les indices valides vont de **0 à N − 1**. C'est la source d'erreur n° 1 sur les tableaux.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int notes[5] = {12, 8, 15, 10, 17};
    printf("%d\n", notes[0]);
    notes[1] = 9;
    for (int i = 0; i < 5; i++) {
        printf("%d ", notes[i]);
    }
    printf("\n");
    return 0;
}
`
  },
  {
    id: 'arr-qcm-indices', type: 'qcm', title: 'Les indices', skills: ['arr.basics'],
    q: 'On déclare `double mesures[8];`. Quelles affirmations sont vraies ?',
    choices: [
      { t: 'La dernière case est `mesures[8]`.', why: 'Non : 8 cases, numérotées de 0 à **7**. `mesures[8]` est en dehors du tableau.' },
      { t: 'La dernière case est `mesures[7]`.', ok: true, why: 'Indices de 0 à N − 1 = 7.' },
      { t: 'Le tableau occupe 64 octets.', ok: true, why: '8 cases × 8 octets (`double`) = 64 octets. `sizeof(mesures)` vaut 64.' },
      { t: 'Toutes les cases valent 0.', why: 'Sans initialisation, un tableau local contient des valeurs **indéterminées**. Pour avoir des zéros : `double mesures[8] = {0};`' },
      { t: 'On peut écrire `mesures[2] = mesures[1] + 1.5;`', ok: true, why: 'Chaque case est une variable `double` ordinaire.' }
    ]
  },
  {
    id: 'arr-predict-init', type: 'predict', title: 'Prédire : initialisations et indices', skills: ['arr.basics'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int a[6] = {5, 3, 8};
    int b[] = {2, 4, 6, 8};
    a[3] = a[0] + a[2];
    a[a[1]] = 1;
    for (int i = 0; i < 6; i++) {
        printf("%d ", a[i]);
    }
    printf("\n");
    printf("%zu %zu\n", sizeof(a), sizeof(b) / sizeof(b[0]));
    return 0;
}
`,
    rows: 2,
    expl: '`a` commence à {5, 3, 8, 0, 0, 0} (le reste est mis à 0). `a[3] = 5 + 8 = 13`. `a[a[1]]` : a[1] vaut 3, donc on écrit dans `a[3]`, qui devient 1. D\'où `5 3 8 1 0 0`. `sizeof(a)` = 6 × 4 = 24 octets ; `b` a 4 cases (taille déduite) : `sizeof(b) / sizeof(b[0])` = 16 / 4 = 4 (c\'est la formule pour obtenir le **nombre de cases**).'
  },
  {
    id: 'arr-lines-inverse', type: 'lines', title: 'Lire puis afficher à l\'envers, ligne par ligne', skills: ['arr.basics', 'loops.for', 'fn.scanf'],
    intro: 'Écris un programme qui lit **5 entiers** au clavier, les range dans un tableau, puis les affiche dans l\'ordre **inverse**. Pour l\'essai : `1 2 3 4 5` doit donner `5 4 3 2 1`.',
    stdin: '1 2 3 4 5\n',
    steps: [
      { ask: 'Ligne 1 : l\'include pour printf et scanf.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 3 : déclare un tableau `t` de 5 entiers (sans valeurs : on va les lire).', expect: ['int t[5];'], indent: '    ',
        mistakes: [['int\\s+t\\s*\\[\\s*\\]\\s*;', 'Sans initialisation, il faut donner la taille entre les crochets : `int t[5];`'], ['int\\s+t\\s*\\[\\s*4\\s*\\]', 'On veut **5** cases (indices 0 à 4) : la déclaration contient le **nombre** de cases, `[5]`.'], ['int\\s+t\\s*\\(', 'Des crochets `[ ]` pour un tableau, pas des parenthèses.']],
        expl: '`int t[5];` réserve 5 cases de 4 octets, au contenu indéterminé pour l\'instant.' },
      { ask: 'Ligne 4 : une boucle `for` avec un compteur `i` qui parcourt les indices **de 0 à 4**.', expect: ['for (int i = 0; i < 5; i++) {', 'for (int i = 0; i <= 4; i++) {', 'for (int i = 0; i < 5; ++i) {'], show: 'for (int i = 0; i < 5; i++) {', indent: '    ',
        mistakes: [['i\\s*<=\\s*5', 'Avec `i <= 5`, on irait jusqu\'à `t[5]`, qui n\'existe pas ! Les indices vont de 0 à 4 : `i < 5`.'], ['i\\s*=\\s*1', 'Les indices commencent à **0**.']],
        expl: 'Les indices valides sont 0, 1, 2, 3, 4.' },
      { ask: 'Ligne 5 : lis un entier dans la case `t[i]`.', expect: ['scanf("%d", &t[i]);'], indent: '        ',
        mistakes: [['"%d"\\s*,\\s*t\\s*\\[', 'scanf veut l\'**adresse** de la case : `&t[i]`. (Une case de tableau d\'`int` s\'utilise comme une variable `int` : il faut le `&`.)'], ['&\\s*t\\s*\\)', 'On lit dans **une case** : `&t[i]`, pas `&t`.']],
        expl: '`&t[i]` est l\'adresse de la case numéro i : scanf y range le nombre lu. À chaque tour, une case différente est remplie.' },
      { ask: 'Ligne 6 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 7 : une deuxième boucle, qui parcourt les indices **à l\'envers**, de 4 jusqu\'à 0 inclus.', expect: ['for (int i = 4; i >= 0; i--) {', 'for (int i = 4; i > -1; i--) {', 'for (int i = 4; i >= 0; --i) {'], show: 'for (int i = 4; i >= 0; i--) {', indent: '    ',
        mistakes: [['i\\s*=\\s*5', 'La dernière case est `t[4]`, pas `t[5]` : il faut partir de 4.'], ['i\\s*>\\s*0\\s*;', 'Avec `i > 0`, on n\'afficherait pas `t[0]`. Il faut `i >= 0`.'], ['i\\+\\+', 'On descend : `i--`.']],
        hint: 'On part de 4, on continue tant que `i >= 0`, et on fait `i--`.',
        expl: 'On peut réutiliser le nom `i` : celui de la première boucle n\'existe plus.' },
      { ask: 'Ligne 8 : affiche la case `t[i]` suivie d\'un espace.', expect: ['printf("%d ", t[i]);'], indent: '        ', mistakes: [['&\\s*t', 'Pas de `&` dans printf : on affiche la **valeur** de la case.']], expl: '' },
      { ask: 'Ligne 9 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 10 : le saut de ligne final.', expect: ['printf("\\n");'], indent: '    ', expl: '' },
      { ask: 'Ligne 11 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 12 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'Ce schéma « une boucle pour remplir, une boucle pour traiter » est la base de presque tous les exercices sur les tableaux.'
  },
  {
    id: 'arr-parcours', type: 'lesson', title: 'Parcourir un tableau : les motifs classiques', skills: ['arr.basics', 'arr.algo'],
    body: `## Une taille écrite une seule fois

Plutôt que d'écrire \`5\` partout (et d'en oublier un quand la taille change), on donne un **nom** à la taille avec \`#define\`, en haut du fichier :

\`\`\`c
#define N 5          /* pas de = ni de ; : le préprocesseur remplace N par 5 partout */

int t[N];
for (int i = 0; i < N; i++) { ... }
\`\`\`

Autre possibilité, **là où le tableau est déclaré** : \`sizeof(t) / sizeof(t[0])\` = taille totale en octets ÷ taille d'une case = nombre de cases.

## Les quatre motifs à savoir écrire les yeux fermés

\`\`\`c
/* 1. Somme (et moyenne) : un accumulateur initialisé à 0 */
int somme = 0;
for (int i = 0; i < N; i++) {
    somme += t[i];
}
double moyenne = (double) somme / N;   /* attention à la division entière */

/* 2. Maximum : on part de la PREMIÈRE case, pas de 0 */
int max = t[0];
for (int i = 1; i < N; i++) {
    if (t[i] > max) {
        max = t[i];
    }
}

/* 3. Compter les cases qui vérifient une condition */
int nb = 0;
for (int i = 0; i < N; i++) {
    if (t[i] >= 10) {
        nb++;
    }
}

/* 4. Chercher une valeur : on s'arrête dès qu'on la trouve */
int pos = -1;                      /* -1 = « pas trouvé » */
for (int i = 0; i < N; i++) {
    if (t[i] == x) {
        pos = i;
        break;
    }
}
\`\`\`

> [!pourquoi]
> Pourquoi \`max = t[0]\` et pas \`max = 0\` ? Si toutes les valeurs sont négatives (−5, −2, −9), le maximum est −2, mais \`max = 0\` donnerait 0, qui n'est même pas dans le tableau.

> [!attention]
> On ne peut **pas** copier un tableau avec \`=\` (\`b = a;\` est une erreur de compilation), ni comparer deux tableaux avec \`==\` (cela compare leurs **adresses**). On copie case par case avec une boucle.`
  },
  {
    id: 'arr-predict-parcours', type: 'predict', title: 'Prédire : somme, maximum, comptage', skills: ['arr.basics', 'arr.algo'],
    code: String.raw`#include <stdio.h>

#define N 6

int main(void)
{
    int t[N] = {4, -2, 9, 9, 0, 7};
    int s = 0, m = t[0], nb = 0, pos = -1;
    for (int i = 0; i < N; i++) {
        s += t[i];
        if (t[i] > m) {
            m = t[i];
            pos = i;
        }
        if (t[i] % 2 == 0) {
            nb++;
        }
    }
    printf("s=%d m=%d pos=%d nb=%d\n", s, m, pos, nb);
    printf("%.2f\n", (double) s / N);
    printf("%d\n", s / N);
    return 0;
}
`,
    rows: 3,
    expl: 'Somme : 4 − 2 + 9 + 9 + 0 + 7 = 27. Maximum 9, trouvé à l\'indice 2 : en i = 3, `9 > 9` est faux, donc `pos` reste 2 (c\'est la **première** position du maximum). Pairs : 4, −2 et 0 (`-2 % 2` vaut 0), donc nb = 3. Moyenne réelle : 27 / 6 = 4.50 ; division entière : 27 / 6 = 4.'
  },
  {
    id: 'arr-bug-depasse', type: 'bug', title: 'Chasse au bug : une case de trop', skills: ['arr.basics', 'loops.for'],
    q: `Ce programme doit lire 5 entiers puis les afficher dans l'ordre inverse : pour \`1 2 3 4 5\`, il doit afficher \`5 4 3 2 1\`. Il compile sans avertissement, mais l'affichage est faux. Exécute-le (regarde aussi l'onglet **Mémoire pas à pas**) et corrige-le.`,
    starter: String.raw`#include <stdio.h>

#define N 5

int main(void)
{
    int t[N];
    for (int i = 0; i < N; i++) {
        scanf("%d", &t[i]);
    }
    for (int i = N; i > 0; i--) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`,
    tests: [{ name: '1 2 3 4 5', stdin: '1 2 3 4 5\n', out: '5 4 3 2 1\n' }, { name: '10 20 30 40 50', stdin: '10 20 30 40 50\n', out: '50 40 30 20 10\n' }],
    hints: ['Quels sont les indices valides pour un tableau de 5 cases ? Quelles valeurs prend `i` dans la deuxième boucle ?', 'La boucle affiche `t[5]`, `t[4]`, …, `t[1]` : `t[5]` est **en dehors** du tableau (on lit la mémoire voisine, une valeur quelconque) et `t[0]` n\'est jamais affiché. Il faut `for (int i = N - 1; i >= 0; i--)`.'],
    solution: String.raw`#include <stdio.h>

#define N 5

int main(void)
{
    int t[N];
    for (int i = 0; i < N; i++) {
        scanf("%d", &t[i]);
    }
    for (int i = N - 1; i >= 0; i--) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`,
    after: `> [!retenir]
> Lire \`t[5]\` dans un tableau de 5 cases donne ce qui se trouve **juste après** le tableau en mémoire : une valeur quelconque, sans aucune erreur. **Écrire** en dehors (\`t[5] = …\`) est encore pire : on écrase la mémoire voisine. Sur un vrai PC, le programme peut alors s'arrêter avec \`*** stack smashing detected ***\` (gcc place un « canari » après les tableaux pour détecter ce genre d'écrasement).`
  },
  {
    id: 'arr-bug-oubli', type: 'bug', title: 'Chasse au bug : un tableau jamais rempli', skills: ['arr.basics'],
    q: `Ce programme doit lire 4 températures et afficher leur maximum. Pour \`12 18 -3 15\`, il doit afficher \`max = 18\`. Il compile sans avertissement, mais le résultat est faux (et sur un vrai PC, il change d'une machine à l'autre). Exécute-le, ouvre l'onglet **Mémoire pas à pas** pour suivre le contenu de \`temp\`, puis corrige.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    int temp[4];
    int lu;
    for (int i = 0; i < 4; i++) {
        scanf("%d", &lu);
    }
    int max = temp[0];
    for (int i = 1; i < 4; i++) {
        if (temp[i] > max) {
            max = temp[i];
        }
    }
    printf("max = %d\n", max);
    return 0;
}
`,
    tests: [{ name: '12 18 -3 15', stdin: '12 18 -3 15\n', out: 'max = 18\n' }, { name: 'tout négatif', stdin: '-7 -2 -9 -4\n', out: 'max = -2\n' }],
    noWarnings: true,
    hints: ['À quel moment une valeur est-elle rangée dans les cases de `temp` ?', 'La première boucle lit dans la variable `lu`, toujours la même, et ne remplit jamais le tableau. Lis directement dans la case : `scanf("%d", &temp[i]);` (et supprime `lu`).'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int temp[4];
    for (int i = 0; i < 4; i++) {
        scanf("%d", &temp[i]);
    }
    int max = temp[0];
    for (int i = 1; i < 4; i++) {
        if (temp[i] > max) {
            max = temp[i];
        }
    }
    printf("max = %d\n", max);
    return 0;
}
`,
    after: `> [!attention]
> gcc ne repère ce genre d'oubli sur un tableau que dans les cas simples (il affiche alors « 'temp' is used uninitialized » ou « may be used uninitialized », avec \`-Wall\`). Ici il ne dit rien : dès qu'un appel de fonction comme \`scanf\` a lieu avant la lecture, il ne peut plus être sûr que le tableau n'a pas été rempli. Le seul réflexe fiable : vérifier que **chaque case est remplie avant d'être lue**.`
  },
  {
    id: 'arr-qcm-oob', type: 'qcm', title: 'En dehors du tableau', skills: ['arr.basics'],
    q: 'Que se passe-t-il quand un programme exécute `t[10] = 42;` avec `int t[10];` ?',
    choices: [
      { t: 'gcc refuse de compiler.', why: 'gcc compile sans erreur : il ne vérifie pas les indices (au mieux, un avertissement si l\'indice est une constante et que les optimisations sont activées).' },
      { t: 'Le programme s\'arrête toujours avec un message « index out of range ».', why: 'C\'est le cas en Python ou en Java, pas en C : aucune vérification n\'est faite à l\'exécution.' },
      { t: 'La valeur 42 est écrite dans la mémoire juste après le tableau, ce qui peut écraser autre chose : le comportement est indéfini.', ok: true, why: 'Le calcul d\'adresse est fait sans contrôle : adresse de t + 10 × 4 octets. Ce qui s\'y trouve (une autre variable, l\'adresse de retour…) est écrasé. Le programme peut sembler marcher, afficher n\'importe quoi ou planter.' },
      { t: 'Le tableau s\'agrandit automatiquement d\'une case.', why: 'La taille d\'un tableau est fixée à la déclaration. Pour une taille variable, il faudra `malloc`/`realloc` (chapitre 10).' }
    ]
  },
  {
    id: 'arr-fn', type: 'lesson', title: 'Passer un tableau à une fonction', skills: ['arr.basics', 'fn.functions'],
    body: `Une fonction qui traite un tableau reçoit **deux** choses : le tableau et son **nombre de cases** (la fonction n'a aucun moyen de le connaître autrement).`,
    annot: [
      { code: 'void ajouter(int tab[], int n, int val) {', expl: 'Une fonction qui ajoute `val` à chaque case. Elle marche pour **n\'importe quelle taille** de tableau.',
        words: [['int tab[]', 'Le paramètre tableau : on écrit les crochets **vides**. La fonction ne reçoit pas une copie des cases, mais l\'**adresse** de la première case (on verra au chapitre Pointeurs que `int tab[]` veut dire exactement `int *tab`).'], ['int n', 'Le nombre de cases, indispensable pour savoir où s\'arrêter.'], ['int val', 'Un paramètre ordinaire : lui est bien **copié**.']] },
      { code: '    for (int i = 0; i < n; i++) {', expl: 'On parcourt les n cases.' },
      { code: '        tab[i] = tab[i] + val;', expl: 'On modifie la case… **du tableau de l\'appelant** ! Comme `tab` contient l\'adresse du tableau d\'origine, ce sont ses cases qui changent.' },
      { code: '    }', expl: '' },
      { code: '}', expl: '' },
      { code: 'int t[4] = {1, 2, 3, 4};', expl: 'Dans `main` : le tableau d\'origine.' },
      { code: 'ajouter(t, 4, 10);', expl: 'À l\'appel, on écrit juste le **nom** du tableau, sans crochets ni `&`. Après l\'appel, `t` contient {11, 12, 13, 14}.',
        words: [['t', 'Le nom d\'un tableau, utilisé seul, donne l\'**adresse de sa première case** : c\'est elle qui est transmise.'], ['4', 'Le nombre de cases.']] }
    ],
    after: `## Copie ou pas copie ?

| Paramètre | Ce que reçoit la fonction | La fonction peut-elle modifier l'original ? |
|---|---|---|
| \`int x\` | une **copie** de la valeur | non |
| \`int tab[]\` | l'**adresse** du tableau | **oui** |

> [!attention]
> Dans la fonction, \`sizeof(tab)\` ne donne **pas** la taille du tableau mais celle d'une adresse (8 octets sur un PC 64 bits). gcc prévient d'ailleurs : « 'sizeof' on array function parameter 'tab' will return size of 'int *' ». C'est pour ça qu'on passe toujours la taille en paramètre.

> [!retenir]
> Une fonction **ne peut pas renvoyer** un tableau local (\`return t;\` renverrait l'adresse d'une zone qui disparaît à la fin de la fonction). Pour « produire » un tableau, on fait remplir par la fonction un tableau **fourni par l'appelant**.`,
    tryCode: String.raw`#include <stdio.h>

void ajouter(int tab[], int n, int val) {
    for (int i = 0; i < n; i++) {
        tab[i] = tab[i] + val;
    }
}

int main(void)
{
    int t[4] = {1, 2, 3, 4};
    ajouter(t, 4, 10);
    for (int i = 0; i < 4; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`
  },
  {
    id: 'arr-predict-fn', type: 'predict', title: 'Prédire : tableau ou variable en paramètre', skills: ['arr.basics', 'fn.functions'],
    code: String.raw`#include <stdio.h>

void f(int tab[], int n, int x) {
    tab[0] = 100;
    tab[n - 1] = tab[n - 1] * 2;
    x = x + 1;
}

int main(void)
{
    int t[3] = {1, 2, 3};
    int a = 7;
    f(t, 3, a);
    printf("%d %d %d | %d\n", t[0], t[1], t[2], a);
    f(t, 2, t[2]);
    printf("%d %d %d\n", t[0], t[1], t[2]);
    return 0;
}
`,
    rows: 2,
    expl: 'Premier appel : la fonction modifie les cases du **vrai** tableau : t[0] = 100, t[2] = 3 × 2 = 6. Mais `x` est une copie de `a` : `a` reste 7. Deuxième appel avec n = 2 : t[0] = 100, et `tab[n − 1]` est t[1], qui devient 4. Le troisième argument `t[2]` est une simple **valeur** (6) copiée dans x : modifier x ne change rien. Résultat `100 4 6`.'
  },
  {
    id: 'arr-qcm-copie', type: 'qcm', title: 'Copier un tableau', skills: ['arr.basics'],
    q: 'On a `int a[3] = {1, 2, 3};` et `int b[3];`. Comment mettre dans `b` une copie de `a` ?',
    choices: [
      { t: '`b = a;`', why: 'Erreur de compilation : « assignment to expression with array type ». On ne peut pas affecter un tableau entier.' },
      { t: '`b[3] = a[3];`', why: 'Cela copie (et lit) une seule case… qui n\'existe pas (indice 3 hors des deux tableaux) !' },
      { t: '`for (int i = 0; i < 3; i++) { b[i] = a[i]; }`', ok: true, why: 'On copie case par case. (Il existe aussi `memcpy(b, a, sizeof(a));` de `<string.h>`, vu au chapitre Pointeurs.)' },
      { t: '`int b[3] = a;`', why: 'Erreur : un tableau s\'initialise avec une liste entre accolades, pas avec un autre tableau.' }
    ]
  },
  {
    id: 'arr-tp-ex14', type: 'code', title: 'TP exercice 14 : print, add_val, max', skills: ['arr.basics', 'arr.algo', 'fn.functions'],
    q: `**Exercice 14 du TP.** Dans la fonction \`main\`, initialiser un tableau de 10 entiers :

\`\`\`c
int tab[10] = { 1, 43, 2, 23, -23, 123, 0, 12, -4, 7 };
\`\`\`

Puis créer 3 fonctions. **Attention**, les fonctions doivent fonctionner **peu importe la taille** du tableau en argument (qu'on admet non vide) :

- \`print\` pour afficher le tableau en ligne (valeurs séparées par un espace, avec un saut de ligne à la fin) ;
- \`add_val\` pour ajouter une valeur unique prise en argument à chaque élément du tableau ;
- \`max\` pour rendre la plus grande valeur du tableau.

Aide : vous pouvez utiliser la syntaxe \`int arg[]\` pour passer un tableau en argument d'une fonction.

Faire ensuite un appel à \`print\`, un appel à \`add_val\` **avec la valeur 4**, un nouvel appel à \`print\`, puis récupérer la valeur max et l'afficher (seule sur sa ligne).`,
    example: '1 43 2 23 -23 123 0 12 -4 7\n5 47 6 27 -19 127 4 16 0 11\n127',
    starter: String.raw`#include <stdio.h>

int main()
{
    int tab[10] = { 1, 43, 2, 23, -23, 123, 0, 12, -4, 7 };

    return 0;
}
`,
    tests: [{ name: 'affichage complet', out: EX14_OUT }],
    noWarnings: true,
    must: [['\\bprint\\s*\\(\\s*int\\s+\\w+\\s*\\[\\s*\\]\\s*,|\\bprint\\s*\\(\\s*int\\s*\\*\\s*\\w+\\s*,', 'La fonction `print` doit recevoir le tableau **et sa taille** (par exemple `void print(int tab[], int longueur)`), pour marcher avec n\'importe quelle taille.'],
      ['\\badd_val\\s*\\(\\s*int\\s+\\w+\\s*\\[\\s*\\]\\s*,[^)]*,|\\badd_val\\s*\\(\\s*int\\s*\\*\\s*\\w+\\s*,[^)]*,', 'La fonction `add_val` doit recevoir le tableau, sa taille et la valeur à ajouter.'],
      ['\\bmax\\s*\\(\\s*int\\s+\\w+\\s*\\[\\s*\\]\\s*,|\\bmax\\s*\\(\\s*int\\s*\\*\\s*\\w+\\s*,', 'La fonction `max` doit recevoir le tableau et sa taille.']],
    hints: ['Les trois fonctions prennent `(int tab[], int longueur, …)`. `print` et `add_val` ne renvoient rien (`void`), `max` renvoie un `int`.', '`max` : `int m = tab[0];` puis une boucle de 1 à longueur − 1 qui garde la plus grande valeur.', 'Dans `main` : `print(tab, 10); add_val(tab, 10, 4); print(tab, 10); printf("%d\\n", max(tab, 10));`'],
    solution: String.raw`#include <stdio.h>

void add_val(int tab[], int longueur, int val) {
    for (int i = 0; i < longueur; i++) {
        tab[i] = tab[i] + val;
    }
}

int max(int tab[], int longueur) {
    int m = tab[0];
    for (int i = 1; i < longueur; i++) {
        if (tab[i] > m) {
            m = tab[i];
        }
    }
    return m;
}

void print(int tab[], int longueur) {
    for (int i = 0; i < longueur; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
}

int main()
{
    int tab[10] = { 1, 43, 2, 23, -23, 123, 0, 12, -4, 7 };
    print(tab, 10);
    add_val(tab, 10, 4);
    print(tab, 10);
    int m = max(tab, 10);
    printf("%d\n", m);
    return 0;
}
`,
    solExpl: 'C\'est la solution du prof, à un détail près : dans le corrigé, `print` est déclarée `int print(...)` mais ne contient aucun `return`. gcc avertit alors « control reaches end of non-void function » [-Wreturn-type]. Une fonction qui ne renvoie rien doit être déclarée `void`.'
  },
  {
    id: 'arr-algo', type: 'lesson', title: 'Algorithmes : inverser, trier', skills: ['arr.algo'],
    body: `## Échanger deux cases

Pour échanger \`t[i]\` et \`t[j]\`, il faut une variable **temporaire** (sinon la première valeur est perdue) :

\`\`\`c
int tmp = t[i];
t[i] = t[j];
t[j] = tmp;
\`\`\`

## Inverser un tableau « sur place »

On échange la première et la dernière case, puis la deuxième et l'avant-dernière, etc., **jusqu'au milieu** (si on allait jusqu'au bout, on ré-échangerait tout et on reviendrait au départ) :

\`\`\`c
for (int i = 0; i < n / 2; i++) {
    int tmp = t[i];
    t[i] = t[n - 1 - i];        /* la case « miroir » de i */
    t[n - 1 - i] = tmp;
}
\`\`\`

## Trier : le tri par sélection

Idée : on cherche le **plus petit** élément et on le met en position 0 ; puis le plus petit parmi les cases restantes, qu'on met en position 1 ; etc.

\`\`\`c
for (int i = 0; i < n - 1; i++) {
    int imin = i;                       /* indice du plus petit, parmi t[i..n-1] */
    for (int j = i + 1; j < n; j++) {
        if (t[j] < t[imin]) {
            imin = j;
        }
    }
    int tmp = t[i];                     /* on l'échange avec t[i] */
    t[i] = t[imin];
    t[imin] = tmp;
}
\`\`\`

Exemple avec \`{5, 2, 8, 1}\` : on place 1 (→ \`{1, 2, 8, 5}\`), puis 2 (déjà en place), puis 5 (→ \`{1, 2, 5, 8}\`).

## Trier : le tri à bulles

On parcourt le tableau en échangeant chaque paire **voisine** mal ordonnée ; après le premier passage, le plus grand élément est arrivé à la fin. On recommence n − 1 fois :

\`\`\`c
for (int k = 0; k < n - 1; k++) {
    for (int i = 0; i < n - 1 - k; i++) {
        if (t[i] > t[i + 1]) {
            int tmp = t[i];
            t[i] = t[i + 1];
            t[i + 1] = tmp;
        }
    }
}
\`\`\`

> [!attention]
> Avec \`t[i + 1]\`, la boucle doit s'arrêter à \`i < n - 1\`, sinon \`t[i + 1]\` déborde au dernier tour.

> [!examen]
> Ces deux tris font de l'ordre de n² comparaisons (exactement Σ_{i=1}^{n−1} i = n(n − 1)/2 pour le tri par sélection) : c'est lent pour un million de valeurs, mais parfait pour un examen. Sache en écrire au moins un sans hésiter.`
  },
  {
    id: 'arr-code-recherche', type: 'code', title: 'Rechercher une valeur', skills: ['arr.algo', 'fn.functions'],
    q: `Complète la fonction \`indice\` : elle renvoie l'indice de la **première** case de \`t\` (qui a \`n\` cases) égale à \`x\`, ou **-1** si \`x\` n'est pas dans le tableau.

Le \`main\` est fourni : il lit le nombre de cases n (au plus 100), les n valeurs, puis la valeur cherchée, et affiche le résultat.`,
    starter: String.raw`#include <stdio.h>

int indice(int t[], int n, int x) {
    // À compléter
}

int main(void)
{
    int t[100];
    int n, x;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &t[i]);
    }
    scanf("%d", &x);
    printf("indice de %d : %d\n", x, indice(t, n, x));
    return 0;
}
`,
    tests: [
      { name: 'au milieu', stdin: '5\n4 8 15 16 23\n15\n', out: 'indice de 15 : 2\n' },
      { name: 'absent', stdin: '5\n4 8 15 16 23\n42\n', out: 'indice de 42 : -1\n' },
      { name: 'en double : la première', stdin: '6\n7 3 9 3 1 3\n3\n', out: 'indice de 3 : 1\n' },
      { name: 'dernière case', stdin: '3\n1 2 3\n3\n', out: 'indice de 3 : 2\n' },
      { name: 'première case', stdin: '3\n5 5 5\n5\n', out: 'indice de 5 : 0\n' }
    ],
    noWarnings: true,
    hints: ['Parcours les cases de 0 à n − 1 ; dès que `t[i] == x`, tu peux faire `return i;` (cela arrête la fonction, donc la boucle).', 'Si la boucle se termine sans avoir trouvé, c\'est que x n\'est pas là : `return -1;` **après** la boucle.'],
    solution: String.raw`#include <stdio.h>

int indice(int t[], int n, int x) {
    for (int i = 0; i < n; i++) {
        if (t[i] == x) {
            return i;
        }
    }
    return -1;
}

int main(void)
{
    int t[100];
    int n, x;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &t[i]);
    }
    scanf("%d", &x);
    printf("indice de %d : %d\n", x, indice(t, n, x));
    return 0;
}
`,
    solExpl: 'Erreur fréquente : mettre `else return -1;` **dans** la boucle. La fonction s\'arrêterait alors dès la première case différente de x, sans regarder les suivantes.'
  },
  {
    id: 'arr-code-inverse', type: 'code', title: 'Inverser un tableau sur place', skills: ['arr.algo', 'fn.functions'],
    q: `Complète la fonction \`inverser\` qui renverse l'ordre des \`n\` cases du tableau \`t\` **sur place** (sans utiliser de deuxième tableau). Par exemple \`{1, 2, 3, 4, 5}\` devient \`{5, 4, 3, 2, 1}\`.

Le \`main\` fourni lit n puis les n valeurs, appelle \`inverser\`, et affiche le tableau.`,
    starter: String.raw`#include <stdio.h>

void inverser(int t[], int n) {
    // À compléter
}

int main(void)
{
    int t[100];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &t[i]);
    }
    inverser(t, n);
    for (int i = 0; i < n; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`,
    tests: [
      { name: '5 cases (impair)', stdin: '5\n1 2 3 4 5\n', out: '5 4 3 2 1\n' },
      { name: '4 cases (pair)', stdin: '4\n10 20 30 40\n', out: '40 30 20 10\n' },
      { name: '1 case', stdin: '1\n7\n', out: '7\n' },
      { name: '2 cases', stdin: '2\n-1 8\n', out: '8 -1\n' }
    ],
    noWarnings: true,
    must: [['\\btmp\\b|\\btemp\\b|\\baux\\b|\\bt\\s*\\[[^\\]]*\\]\\s*=\\s*\\w+\\s*;', 'Pense à échanger les cases deux à deux avec une variable temporaire.']],
    hints: ['Échange `t[0]` et `t[n-1]`, puis `t[1]` et `t[n-2]`… La case « miroir » de i est `t[n - 1 - i]`.', 'Arrête-toi au **milieu** : `for (int i = 0; i < n / 2; i++)`. Si tu vas jusqu\'à n, tu ré-échanges tout et le tableau revient à l\'identique !'],
    solution: String.raw`#include <stdio.h>

void inverser(int t[], int n) {
    for (int i = 0; i < n / 2; i++) {
        int tmp = t[i];
        t[i] = t[n - 1 - i];
        t[n - 1 - i] = tmp;
    }
}

int main(void)
{
    int t[100];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &t[i]);
    }
    inverser(t, n);
    for (int i = 0; i < n; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`
  },
  {
    id: 'arr-code-tri', type: 'code', title: 'Trier un tableau', skills: ['arr.algo', 'loops.nested'],
    q: `Complète la fonction \`trier\` qui range les \`n\` cases de \`t\` dans l'ordre **croissant** (tri par sélection ou tri à bulles, au choix — sans utiliser \`qsort\`).

Le \`main\` fourni lit n puis les n valeurs, trie, et affiche le tableau.`,
    starter: String.raw`#include <stdio.h>

void trier(int t[], int n) {
    // À compléter
}

int main(void)
{
    int t[100];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &t[i]);
    }
    trier(t, n);
    for (int i = 0; i < n; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`,
    tests: [
      { name: 'désordre', stdin: '6\n5 2 8 1 9 3\n', out: '1 2 3 5 8 9\n' },
      { name: 'déjà trié', stdin: '4\n1 2 3 4\n', out: '1 2 3 4\n' },
      { name: 'ordre inverse', stdin: '5\n50 40 30 20 10\n', out: '10 20 30 40 50\n' },
      { name: 'doublons et négatifs', stdin: '7\n3 -1 3 0 -8 3 2\n', out: '-8 -1 0 2 3 3 3\n' },
      { name: 'une case', stdin: '1\n42\n', out: '42\n' }
    ],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\bqsort\\b)', 'Écris le tri toi-même, sans `qsort`.']],
    hints: ['Tri par sélection : pour chaque i de 0 à n − 2, cherche l\'indice `imin` du plus petit élément parmi `t[i]`, …, `t[n-1]`, puis échange `t[i]` et `t[imin]`.', 'Il faut deux boucles imbriquées : `for (int i = 0; i < n - 1; i++)` et, dedans, `for (int j = i + 1; j < n; j++)`.'],
    solution: String.raw`#include <stdio.h>

void trier(int t[], int n) {
    for (int i = 0; i < n - 1; i++) {
        int imin = i;
        for (int j = i + 1; j < n; j++) {
            if (t[j] < t[imin]) {
                imin = j;
            }
        }
        int tmp = t[i];
        t[i] = t[imin];
        t[imin] = tmp;
    }
}

int main(void)
{
    int t[100];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &t[i]);
    }
    trier(t, n);
    for (int i = 0; i < n; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    return 0;
}
`
  },
  {
    id: 'arr-code-notes', type: 'code', title: 'Statistiques sur des notes', skills: ['arr.basics', 'arr.algo', 'types.conv'],
    q: `Écris un programme complet qui lit un entier \`n\` (entre 1 et 50), puis \`n\` notes entières, et affiche :

\`\`\`term
moyenne : 11.25
au-dessus : 2
\`\`\`

- la **moyenne** avec deux décimales ;
- le nombre de notes **strictement supérieures** à la moyenne.

Il faut garder les notes dans un tableau : on ne connaît la moyenne qu'après les avoir toutes lues, et il faut alors les reparcourir.`,
    starter: '',
    tests: [
      { name: '4 notes', stdin: '4\n12 8 15 10\n', out: 'moyenne : 11.25\nau-dessus : 2\n' },
      { name: '3 notes égales', stdin: '3\n10 10 10\n', out: 'moyenne : 10.00\nau-dessus : 0\n' },
      { name: 'division entière piégeuse', stdin: '3\n10 11 11\n', out: 'moyenne : 10.67\nau-dessus : 2\n' },
      { name: 'une note', stdin: '1\n17\n', out: 'moyenne : 17.00\nau-dessus : 0\n' }
    ],
    noWarnings: true,
    hints: ['Déclare un tableau de 50 cases (le maximum) : `int notes[50];`. On n\'en utilisera que les n premières.', 'Première boucle : lire les notes et les additionner. Moyenne : `(double) somme / n` — sans le `(double)`, la division est entière (10.67 deviendrait 10.00).', 'Deuxième boucle : compter les `notes[i] > moyenne`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int notes[50];
    int n;
    scanf("%d", &n);

    int somme = 0;
    for (int i = 0; i < n; i++) {
        scanf("%d", &notes[i]);
        somme += notes[i];
    }
    double moyenne = (double) somme / n;

    int nb = 0;
    for (int i = 0; i < n; i++) {
        if (notes[i] > moyenne) {
            nb++;
        }
    }
    printf("moyenne : %.2f\n", moyenne);
    printf("au-dessus : %d\n", nb);
    return 0;
}
`
  },
  {
    id: 'arr-2d', type: 'lesson', title: 'Tableaux à deux dimensions', skills: ['arr.2d'],
    body: `Une grille, une matrice, un plateau de jeu : on utilise un tableau **à deux dimensions**, c'est-à-dire un tableau de lignes, chaque ligne étant elle-même un tableau.`,
    annot: [
      { code: 'int m[2][3] = { {1, 2, 3}, {4, 5, 6} };', expl: 'Une matrice de 2 lignes et 3 colonnes.',
        words: [['[2]', 'Le **nombre de lignes**.'], ['[3]', 'Le **nombre de colonnes** (de cases par ligne).'], ['{1, 2, 3}', 'La ligne 0. Chaque ligne s\'écrit entre ses propres accolades.'], ['{4, 5, 6}', 'La ligne 1.']] },
      { code: 'm[1][0] = 40;', expl: 'Case de la ligne **1**, colonne **0** : le 4 devient 40. Toujours **ligne d\'abord, colonne ensuite**, et chaque indice entre ses propres crochets (`m[1, 0]` ne veut pas dire ça en C !).' },
      { code: 'for (int i = 0; i < 2; i++) {', expl: 'Pour parcourir : une boucle sur les lignes…' },
      { code: '    for (int j = 0; j < 3; j++) {', expl: '…et, dedans, une boucle sur les colonnes.' },
      { code: '        printf("%3d", m[i][j]);', expl: 'Chaque valeur sur 3 caractères, pour aligner les colonnes.' },
      { code: '    }', expl: '' },
      { code: '    printf("\\n");', expl: 'Saut de ligne **à la fin de chaque ligne** de la matrice (dans la boucle sur i, après la boucle sur j).' },
      { code: '}', expl: 'Affiche `  1  2  3` puis ` 40  5  6`.' }
    ],
    after: `## En mémoire

Les lignes sont rangées **les unes après les autres** : \`m[0][0] m[0][1] m[0][2] m[1][0] m[1][1] m[1][2]\`. La case \`m[i][j]\` est donc la (i × 3 + j)-ième en partant du début.

## En paramètre de fonction

\`\`\`c
void afficher(int m[2][3]) { ... }     /* ou : int m[][3] */
\`\`\`

Seule la **première** dimension peut être omise : le compilateur a besoin du nombre de colonnes pour calculer où commence chaque ligne. Comme pour un tableau simple, la fonction travaille sur la **matrice d'origine** (pas de copie).

> [!astuce]
> Le produit d'une matrice A (n × n) par un vecteur v donne un vecteur r avec r[i] = Σ_{j} A[i][j] × v[j] : une boucle sur i, et dedans une boucle sur j qui **accumule** (penser à mettre r[i] à 0 d'abord).`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int m[2][3] = { {1, 2, 3}, {4, 5, 6} };
    m[1][0] = 40;
    for (int i = 0; i < 2; i++) {
        for (int j = 0; j < 3; j++) {
            printf("%3d", m[i][j]);
        }
        printf("\n");
    }
    return 0;
}
`
  },
  {
    id: 'arr-qcm-2d', type: 'qcm', title: 'Lignes et colonnes', skills: ['arr.2d'],
    q: 'On déclare `char grille[6][7];` (6 lignes, 7 colonnes, comme un Puissance 4). Quelles affirmations sont vraies ?',
    choices: [
      { t: 'La case en bas à droite est `grille[5][6]`.', ok: true, why: 'Dernière ligne : indice 5 ; dernière colonne : indice 6.' },
      { t: 'La case en bas à droite est `grille[6][7]`.', why: 'Hors du tableau : les indices vont de 0 à 5 et de 0 à 6.' },
      { t: 'Le tableau contient 42 cases.', ok: true, why: '6 × 7 = 42 `char`, donc 42 octets.' },
      { t: '`grille[2]` désigne la troisième ligne entière (un tableau de 7 `char`).', ok: true, why: 'Un tableau 2D est un tableau de lignes : `grille[2]` est la ligne d\'indice 2.' },
      { t: 'Dans une fonction, on peut déclarer le paramètre `char g[][]`.', why: 'Seule la première dimension peut être omise : `char g[][7]` ou `char g[6][7]`.' }
    ]
  },
  {
    id: 'arr-predict-2d', type: 'predict', title: 'Prédire : une matrice', skills: ['arr.2d', 'loops.nested'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int m[3][3] = { {1, 2, 3}, {4, 5, 6}, {7, 8, 9} };
    int diag = 0;
    for (int i = 0; i < 3; i++) {
        diag += m[i][i];
    }
    printf("diag = %d\n", diag);
    for (int j = 0; j < 3; j++) {
        printf("%d ", m[2][j] - m[0][j]);
    }
    printf("\n");
    for (int i = 0; i < 3; i++) {
        printf("%d ", m[i][2 - i]);
    }
    printf("\n");
    return 0;
}
`,
    rows: 3,
    expl: 'La diagonale : m[0][0] + m[1][1] + m[2][2] = 1 + 5 + 9 = 15. Deuxième boucle : ligne 2 moins ligne 0, colonne par colonne : 7 − 1, 8 − 2, 9 − 3 = 6 6 6. Troisième : m[0][2], m[1][1], m[2][0] = 3 5 7 (l\'anti-diagonale).'
  },
  {
    id: 'arr-tp-ex17', type: 'code', title: 'TP exercice 17 : produit matrice × vecteur', skills: ['arr.2d', 'loops.nested', 'types.printf'],
    q: `**Exercice 17 du TP**, questions 1 et 2. Le fichier \`matrix_product.c\` (sur Moodle, recréé ici) est fourni dans l'éditeur.

1. Compléter la fonction \`print_matrix\` pour afficher la matrice 3x3.
2. Compléter la fonction \`matmul_vec\` pour calculer et afficher le produit matriciel entre la matrice \`mat\` et le vecteur \`vec\` en arguments.

Les formats d'affichage attendus sont décrits dans les commentaires du fichier. La question 3 (\`matmul_mat\`) est l'exercice suivant : laisse-la vide pour l'instant.`,
    starter: MATRIX_STARTER,
    file: 'matrix_product.c',
    tests: [{ name: 'affichage de main', out: MATRIX_OUT_12 }],
    hints: ['`print_matrix` : deux boucles imbriquées (r pour les lignes, c pour les colonnes), `printf("%6.2f ", mat[r][c]);` dans la boucle intérieure, et `printf("\\n");` après elle.', '`matmul_vec` : déclare `double res[3];`. Pour chaque ligne r : `res[r] = 0;` puis, pour chaque c, `res[r] += mat[r][c] * vec[c];`.', 'Enfin : `printf("[%6.2f, %6.2f, %6.2f]\\n", res[0], res[1], res[2]);`'],
    solution: MATRIX_STARTER.replace(/void print_matrix[\s\S]*?\n}\n\n\/\*[^]*?\*\/\nvoid matmul_vec[\s\S]*?\n}\n/, MATRIX_SOL_12),
    solExpl: 'C\'est la solution du prof. Remarque : `matmul_mat` est vide, donc gcc avertit que ses paramètres `mat_A` et `mat_B` ne sont pas utilisés : c\'est normal tant que la question 3 n\'est pas faite.'
  },
  {
    id: 'arr-tp-ex17b', type: 'code', title: 'TP exercice 17 (bonus) : produit de matrices', skills: ['arr.2d', 'loops.nested'],
    q: `**Exercice 17, question 3 (bonus).** Complète maintenant \`matmul_mat\` pour calculer le produit matriciel de deux matrices 3x3 passées en arguments, et l'afficher avec \`print_matrix\`.

Rappel : (A × B)[r][c] = Σ_{i=0}^{2} A[r][i] × B[i][c] (ligne r de A « fois » colonne c de B).`,
    starter: MATRIX_STARTER.replace(/void print_matrix[\s\S]*?\n}\n\n\/\*[^]*?\*\/\nvoid matmul_vec[\s\S]*?\n}\n/, MATRIX_SOL_12),
    file: 'matrix_product.c',
    tests: [{ name: 'affichage de main', out: MATRIX_OUT_3 }],
    noWarnings: true,
    hints: ['Déclare `double res[3][3];`. Il faut **trois** boucles imbriquées : r (lignes), c (colonnes), et i pour la somme.', 'Pour chaque (r, c) : `res[r][c] = 0;` puis `for (int i = 0; i < 3; ++i) res[r][c] += mat_A[r][i] * mat_B[i][c];`. Puis `print_matrix(res);` après les boucles.'],
    solution: MATRIX_STARTER.replace(/void print_matrix[\s\S]*?\n}\n\n\/\*[^]*?\*\/\nvoid matmul_vec[\s\S]*?\n}\n/, MATRIX_SOL_12).replace(/void matmul_mat[\s\S]*?\n}\n/, MATRIX_SOL_3),
    after: `> [!retenir]
> Une matrice déclarée dans une fonction (\`double res[3][3]\`) peut être passée à une autre fonction (\`print_matrix(res)\`) : c'est son adresse qui est transmise. Mais elle ne peut pas être **renvoyée** avec \`return\` : elle disparaît à la fin de la fonction. C'est pour ça que \`matmul_mat\` affiche le résultat au lieu de le renvoyer.`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.tableaux = `## Déclarer, initialiser

\`\`\`c
int t[5];                     /* 5 cases, contenu indéterminé */
int t[5] = {1, 2, 3, 4, 5};
int t[5] = {1, 2};            /* 1 2 0 0 0 */
int t[5] = {0};               /* tout à 0 */
int t[] = {4, 7, 1};          /* 3 cases */
#define N 10                  /* taille nommée : int t[N]; */
\`\`\`

- Indices de **0 à N − 1**. Aucun contrôle : \`t[N]\` = débordement (comportement indéfini).
- Nombre de cases (là où le tableau est déclaré) : \`sizeof(t) / sizeof(t[0])\`.
- Pas de \`=\` entre tableaux, pas de \`==\` : boucle case par case.
- \`scanf("%d", &t[i]);\` (le \`&\` devant la case).

## Tableau en paramètre

\`\`\`c
void f(int tab[], int n);     /* tab = adresse de la 1re case : PAS de copie */
f(t, 5);                      /* le nom seul, sans [] ni & */
\`\`\`

- La fonction modifie le tableau **de l'appelant**.
- \`sizeof(tab)\` dans la fonction = taille d'une adresse (8) → toujours passer n.
- On ne renvoie pas un tableau local.

## Motifs

\`\`\`c
int s = 0;   for (i = 0; i < n; i++) s += t[i];
int m = t[0]; for (i = 1; i < n; i++) if (t[i] > m) m = t[i];
for (i = 0; i < n; i++) if (t[i] == x) return i;   return -1;
for (i = 0; i < n / 2; i++) { tmp = t[i]; t[i] = t[n-1-i]; t[n-1-i] = tmp; }
\`\`\`

Tri par sélection : pour i de 0 à n − 2, trouver imin dans t[i..n−1], échanger t[i] et t[imin].

## 2D

\`\`\`c
int m[L][C];  m[i][j]          /* ligne i, colonne j */
void f(int m[][C]);            /* seule la 1re dimension peut manquer */
\`\`\`

Rangement ligne par ligne. Produit matrice × vecteur : r[i] = Σ_j A[i][j] × v[j] (r[i] = 0 avant d'accumuler).`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
