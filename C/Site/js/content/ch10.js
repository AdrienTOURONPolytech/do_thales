/* Révisions C : chapitre 10 — Allocation dynamique (cours « Allocation dynamique & Casting »,
   TP partie 7 : exercices 31 à 34 et 36 à 42, examen : partie cours et histogramme). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'allocation');

ch.intro = `Jusqu'ici, toute la mémoire était réservée **à la compilation** : un tableau \`int t[50]\` a 50 cases, ni plus ni moins, et il disparaît à la fin de sa fonction. L'**allocation dynamique** demande de la mémoire **pendant l'exécution**, dans une zone appelée le **tas** (*heap*), avec \`malloc\`, \`calloc\` et \`realloc\`… et c'est au programmeur de la rendre avec \`free\`. C'est l'une des notions les plus importantes de l'examen : vérifier chaque allocation, ne rien perdre en cas d'erreur, ne jamais oublier un \`free\`. TP : exercices 31 à 34 et 36 à 42.`;

const COURS_BUG = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {

    short *array_1 = (short *) malloc(2* sizeof(short));
    char *array_2 = (char *) malloc(5* sizeof(char));
    // Check alloc error
    if (array_1 == NULL || array_2 == NULL) {
        return EXIT_FAILURE;
    }

    array_1[0] = 12;
    array_1[1] = 42;
    // Check alloc error
    array_1 = (short *) realloc(array_1, 4 * sizeof(short));
    if (array_1 == NULL) {
        return EXIT_FAILURE;
    }
    printf("%d %d\n", array_1[0], array_1[1]);
    // free memory
    free(array_1);
    free(array_2);
    return EXIT_SUCCESS;
}
`;

const COURS_OK = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {

    short *array_1 = (short *) malloc(2* sizeof(short));
    // Check each allocation separetely
    if (array_1 == NULL) {
        return EXIT_FAILURE;
    }
    char *array_2 = (char *) malloc(5* sizeof(char));

    if (array_2 == NULL) {
        // Free each allocated array
        free(array_1);
        return EXIT_FAILURE;
    }

    array_1[0] = 12;
    array_1[1] = 42;
    // Use a temporary pointer to check if realloc failed
    short* tmp_1 = (short *) realloc(array_1, 4 * sizeof(short));
    if (tmp_1 == NULL) {
        free(array_1);
        free(array_2);
        return EXIT_FAILURE;
    }
    // If it succeed, realloc returns the new pointer, replace
    array_1 = tmp_1;
    printf("%d %d\n", array_1[0], array_1[1]);

    free(array_1);
    free(array_2);
    return EXIT_SUCCESS;
}
`;

const CALCUL = String.raw`#include <stdio.h>
#include <stdlib.h>

void display(short magenta) {
    printf("The result is %d\n", magenta);
}

// multiply by 2 and store in the heap
short *multiply(short orange) {
    short *yellow = malloc(sizeof(short));
    *yellow = orange * 2;
    return yellow;
}

// add 5
short add(short green) {
    short *cyan = multiply(green + 5);
    short blue = *cyan;
    free(cyan);
    return blue;
}

int main() {
    short grey = add(4);
    display(grey);
    return EXIT_SUCCESS;
}
`;

const MYREALLOC_COURS = String.raw`#include <stdio.h>
#include <stdlib.h>

void my_realloc(char **ptr_addr, int new_size) {
    // [0] has a higher priority
    (*ptr_addr)[0] = 42;
    char *tmp = realloc(*ptr_addr, new_size);
    if (tmp != NULL) {
        *ptr_addr = tmp;
    }
}

int main(void) {
    char *tab = (char *) malloc(sizeof(char) * 2);
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    char *dummy = malloc(1);   // la « zone factice » du cours : elle empêche realloc d'agrandir sur place
    printf("avant : tab = %p\n", (void *) tab);
    my_realloc(&tab, sizeof(char) * 100);   // 100 et non 4 : un petit bloc a toujours un peu de marge
    printf("apres : tab = %p, tab[0] = %d\n", (void *) tab, tab[0]);
    free(tab);
    free(dummy);
    return EXIT_SUCCESS;
}
`;

const MYREALLOC_MAIN = String.raw`int main(void)
{
    int n;
    scanf("%d", &n);
    int *tab = malloc(2 * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    tab[0] = 10;
    tab[1] = 20;
    my_realloc(&tab, n);
    if (tab == NULL) {
        printf("echec : tab vaut NULL\n");
        return EXIT_FAILURE;
    }
    for (int i = 2; i < n; i++) {
        tab[i] = 10 * (i + 1);
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    free(tab);
    return EXIT_SUCCESS;
}
`;

const EX31_MAIN = String.raw`int main(void)
{
    int n, v;
    scanf("%d %d", &n, &v);
    int *tab = alloc(n, v);
    if (tab == NULL) {
        printf("erreur\n");
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    free(tab);
    return EXIT_SUCCESS;
}
`;

ch.items = [
  {
    id: 'alloc-pourquoi', type: 'lesson', title: 'Pourquoi allouer dynamiquement ? malloc et free', skills: ['alloc.malloc'],
    body: `## Le problème

Le cours part d'une liste Python : on peut y ajouter des éléments sans fin. En mémoire, elle a une **longueur** (*length*, le nombre d'éléments) et une **capacité** (*capacity*, la place réservée). Quand la capacité est insuffisante, elle est agrandie (par exemple de 4 à 8 au 5e élément). En C, rien de tout cela n'est automatique.

Avec ce que l'on sait déjà, trois choses sont impossibles :

1. **une taille connue seulement à l'exécution** : \`int t[50]\` réserve 50 cases à la compilation, même si l'utilisateur n'en veut que 3… ou 1000 ;
2. **changer de taille** : un tableau ne s'agrandit pas ;
3. **survivre à la fonction** : un tableau local est détruit au retour de sa fonction (on ne peut pas renvoyer son adresse).

## La solution : le tas

L'allocation dynamique demande, **pendant l'exécution**, un pointeur vers une zone mémoire du **tas** (*heap*). Le programme n'appelle pas directement le système (\`mmap\`, \`brk\`, \`sbrk\`) : il passe par des fonctions de \`<stdlib.h>\`.

| Fonction | Rôle |
|---|---|
| \`malloc(n)\` | réserve **n octets**, **non initialisés** |
| \`calloc(nb, taille)\` | réserve \`nb\` éléments de \`taille\` octets, **mis à zéro** |
| \`realloc(p, n)\` | redimensionne la zone pointée par \`p\` à **n octets** (copie possible, la partie ajoutée n'est pas initialisée) |
| \`free(p)\` | rend la zone : elle pourra resservir pour un futur malloc |

Le programmeur reste **responsable** (cours) : il doit **vérifier le retour** (l'allocation peut échouer), **gérer les tailles** (capacité), **réallouer** si nécessaire et **libérer** la mémoire, ce n'est pas automatique.

Voici l'allocation d'un tableau de \`n\` entiers, \`n\` étant tapé par l'utilisateur.`,
    annot: [
      { code: '#include <stdlib.h>', expl: '`malloc`, `calloc`, `realloc`, `free`, `NULL` (et `EXIT_SUCCESS` / `EXIT_FAILURE`) sont déclarés dans `stdlib.h`. Sans lui : « implicit declaration of function \'malloc\' ».' },
      { code: 'int n;', expl: '' },
      { code: 'scanf("%d", &n);', expl: 'La taille n\'est connue qu\'**à l\'exécution** : impossible d\'écrire `int t[n]` proprement pour un grand n ou de le garder après la fonction.' },
      { code: 'int *t = (int *) malloc(n * sizeof(int));', expl: 'On demande `n * sizeof(int)` **octets** (malloc compte en octets, pas en éléments !) et on récupère l\'adresse du premier dans le pointeur `t`.',
        words: [['int *t', 'Un pointeur : il contiendra l\'adresse du bloc, qui est dans le tas. `t` lui-même est une variable locale, sur la pile.'], ['(int *)', 'Le *cast* : malloc renvoie un `void *` (adresse « sans type »). En C, la conversion est **automatique**, le cast est facultatif. Le cours l\'écrit pour rappeler la conversion (il est obligatoire en C++).'], ['n * sizeof(int)', 'Le nombre d\'octets : n éléments de 4 octets. On écrit aussi `n * sizeof(*t)` (la taille de ce que pointe t), qui reste juste si on change le type de t.']] },
      { code: 'if (t == NULL) {', expl: '**Toujours tester le retour** : en cas d\'échec (plus de mémoire, taille absurde), malloc renvoie `NULL` (l\'adresse 0). Écrire dans `t[0]` ferait alors planter le programme.' },
      { code: '    return EXIT_FAILURE;', expl: 'On abandonne proprement (EXIT_FAILURE vaut 1).' },
      { code: '}', expl: '' },
      { code: 'for (int i = 0; i < n; i++) {', expl: '' },
      { code: '    t[i] = i * i;', expl: 'Le bloc s\'utilise **exactement comme un tableau** : `t[i]` ⟺ `*(t + i)` (chapitre 7).' },
      { code: '}', expl: '' },
      { code: 'free(t);', expl: 'On **rend** la mémoire quand on n\'en a plus besoin. On passe l\'adresse **reçue de malloc**, telle quelle.' },
      { code: 't = NULL;', expl: 'Facultatif mais prudent : après `free`, `t` contient toujours l\'ancienne adresse (devenue invalide). Le mettre à NULL évite de la réutiliser par erreur.' }
    ],
    after: `## Pile ou tas ?

| | Pile (*stack*) | Tas (*heap*) |
|---|---|---|
| Qui réserve ? | le compilateur, à l'entrée de la fonction | toi, avec malloc / calloc / realloc |
| Taille | fixée à la compilation | choisie à l'exécution, modifiable (realloc) |
| Durée de vie | jusqu'à la fin de la fonction | jusqu'au \`free\` (ou la fin du programme) |
| Libération | automatique | **manuelle**, avec \`free\` |

> [!attention]
> - \`malloc(n)\` compte en **octets** : \`malloc(10)\` ne fait pas 10 entiers mais 2 (et demi) ! Écris toujours \`malloc(10 * sizeof(int))\`.
> - \`sizeof(t)\` sur un pointeur vaut **8** (la taille d'une adresse), pas la taille du bloc : il faut garder la taille dans une variable.
> - La zone de \`malloc\` n'est **pas initialisée** : elle contient n'importe quoi. Utilise \`calloc\` si tu veux des zéros.

Dans le bac à sable, ouvre la **Mémoire pas à pas** : le bloc apparaît dans le **tas** au moment du \`malloc\` et disparaît au \`free\`.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *t = (int *) malloc(n * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        t[i] = i * i;
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    int *z = calloc(n, sizeof(int));
    if (z == NULL) {
        free(t);
        return EXIT_FAILURE;
    }
    printf("calloc : %d %d\n", z[0], z[4]);
    free(t);
    free(z);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-qcm-fonctions', type: 'qcm', title: 'malloc, calloc, realloc, free', skills: ['alloc.malloc'],
    q: 'Quelles affirmations sont vraies ?',
    choices: [
      { t: '`malloc(5)` réserve de la place pour 5 entiers.', why: 'malloc compte en **octets** : 5 octets, soit un seul int (4 octets) et un morceau. Il faut `malloc(5 * sizeof(int))`.' },
      { t: '`calloc(5, sizeof(int))` réserve 20 octets, tous à zéro.', ok: true, why: '5 éléments de 4 octets, initialisés à 0 (c\'est la différence avec malloc).' },
      { t: 'Si l\'allocation échoue, malloc renvoie `NULL`.', ok: true, why: 'Et il faut le tester avant d\'utiliser le pointeur.' },
      { t: 'La mémoire obtenue par malloc est libérée automatiquement à la fin de la fonction qui l\'a demandée.', why: 'Non : seules les variables locales (la pile) le sont. Un bloc du tas vit jusqu\'au `free`… ou jusqu\'à la fin du **processus** (le système récupère tout à ce moment-là).' },
      { t: 'En C, `int *t = malloc(10 * sizeof(int));` compile sans cast.', ok: true, why: 'malloc renvoie un `void *`, converti automatiquement en `int *`. Le cast `(int *)` est facultatif en C (obligatoire en C++).' },
      { t: 'Après `free(t);`, le pointeur `t` vaut automatiquement `NULL`.', why: '`free` ne peut pas modifier `t` (il reçoit une **copie** de l\'adresse) : `t` garde l\'ancienne adresse, devenue invalide. On écrit soi-même `t = NULL;`.' }
    ]
  },
  {
    id: 'alloc-predict-bases', type: 'predict', title: 'Prédire : tableau, pointeur et calloc', skills: ['alloc.malloc', 'ptr.arith'],
    code: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int tab[5] = {0};
    int *p = malloc(5 * sizeof(int));
    int *z = calloc(5, sizeof(int));
    if (p == NULL || z == NULL) {
        free(p);
        free(z);
        return EXIT_FAILURE;
    }
    printf("%zu %zu\n", sizeof(tab), sizeof(p));
    for (int i = 0; i < 5; i++) {
        p[i] = i * i;
    }
    printf("%d %d\n", p[4], z[4]);
    int *q = p + 2;
    printf("%d %d\n", *q, q[1]);
    free(p);
    free(z);
    return EXIT_SUCCESS;
}
`,
    rows: 3,
    expl: '`sizeof(tab)` : un vrai tableau de 5 int = **20** ; `sizeof(p)` : un pointeur = **8**, quelle que soit la taille du bloc. Ensuite p contient 0 1 4 9 16 → `p[4]` = 16, et calloc a tout mis à zéro → `z[4]` = 0. Enfin `q` pointe sur `p[2]` : `*q` = 4 et `q[1]` = `p[3]` = 9. (Remarque : `free(NULL)` ne fait rien, c\'est pourquoi on peut libérer p et z sans tester lequel a échoué.)'
  },
  {
    id: 'alloc-lines-tableau', type: 'lines', title: 'Un tableau dynamique, ligne par ligne', skills: ['alloc.malloc', 'arr.basics'],
    intro: 'Écris un programme qui lit un entier `n`, alloue un tableau de `n` entiers, y range les carrés 0, 1, 4, 9… en les affichant, puis libère la mémoire. L\'utilisateur tapera `4`.',
    stdin: '4\n',
    steps: [
      { ask: 'Ligne 1 : l\'include pour printf et scanf.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : l\'include pour malloc et free.', expect: ['#include <stdlib.h>'], mistakes: [['malloc\\.h', '`<malloc.h>` existe sur Linux mais n\'est pas standard : malloc est déclaré dans `<stdlib.h>`.']], expl: '' },
      { ask: 'Ligne 3 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 4 : déclare l\'entier `n`.', expect: ['int n;'], indent: '    ', expl: '' },
      { ask: 'Ligne 5 : lis `n` au clavier.', expect: ['scanf("%d", &n);'], indent: '    ', mistakes: [['scanf\\("%d",\\s*n\\)', 'scanf a besoin de l\'**adresse** de n : `&n`.']], expl: '' },
      { ask: 'Ligne 6 : déclare un pointeur `t` et alloue de quoi ranger `n` entiers.', expect: ['int *t = malloc(n * sizeof(int));', 'int *t = (int *) malloc(n * sizeof(int));', 'int *t = (int *)malloc(n * sizeof(int));', 'int *t = malloc(sizeof(int) * n);', 'int *t = (int *) malloc(sizeof(int) * n);', 'int *t = malloc(n * sizeof(*t));', 'int *t = malloc(n * sizeof *t);', 'int *t = calloc(n, sizeof(int));'], show: 'int *t = malloc(n * sizeof(int));', indent: '    ',
        hint: 'malloc compte en octets : `n * sizeof(int)`.',
        mistakes: [['malloc\\(\\s*n\\s*\\)', 'malloc compte en **octets** : `malloc(n)` ne réserve que n octets, soit n/4 entiers. Multiplie par `sizeof(int)`.'], ['int\\s+t\\s*\\[', 'Pas de tableau ici : on veut un **pointeur** `int *t` qui recevra l\'adresse du bloc.'], ['^\\s*int\\s+t\\s*=', 'Il manque l\'étoile : `t` est un **pointeur**, `int *t`.']], expl: 'malloc renvoie l\'adresse du premier octet du bloc (ou NULL).' },
      { ask: 'Ligne 7 : teste si l\'allocation a échoué (ouvre l\'accolade).', expect: ['if (t == NULL) {', 'if (!t) {', 'if (NULL == t) {'], show: 'if (t == NULL) {', indent: '    ', mistakes: [['t\\s*=\\s*NULL', 'Un seul `=` est une **affectation** : il faut `==` pour comparer.']], expl: '' },
      { ask: 'Ligne 8 : quitte `main` avec le code d\'échec de stdlib.h.', expect: ['return EXIT_FAILURE;', 'return 1;'], show: 'return EXIT_FAILURE;', indent: '        ', expl: '' },
      { ask: 'Ligne 9 : ferme le `if`.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 10 : une boucle `for` sur `i` de 0 à n-1.', expect: ['for (int i = 0; i < n; i++) {', 'for (int i = 0; i < n; ++i) {'], show: 'for (int i = 0; i < n; i++) {', indent: '    ', mistakes: [['<=\\s*n', '`i <= n` ferait n+1 tours : `t[n]` est **hors du bloc** (valgrind : *Invalid write*).']], expl: '' },
      { ask: 'Ligne 11 : range `i * i` dans la case i.', expect: ['t[i] = i * i;', '*(t + i) = i * i;'], show: 't[i] = i * i;', indent: '        ', expl: 'Le bloc s\'indexe comme un tableau.' },
      { ask: 'Ligne 12 : affiche la case i suivie d\'un espace.', expect: ['printf("%d ", t[i]);', 'printf("%d ", *(t + i));'], show: 'printf("%d ", t[i]);', indent: '        ', expl: '' },
      { ask: 'Ligne 13 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 14 : un saut de ligne.', expect: ['printf("\\n");'], indent: '    ', expl: '' },
      { ask: 'Ligne 15 : rends la mémoire.', expect: ['free(t);'], indent: '    ', mistakes: [['free\\(\\s*&', 'On passe l\'adresse **du bloc**, c\'est-à-dire la valeur de t : `free(t)`, pas `&t` (qui est l\'adresse de la variable t, sur la pile).'], ['free\\(\\s*t\\s*\\[', 'On libère tout le bloc d\'un coup avec son adresse de départ : `free(t)`.']], expl: 'Un `free` pour chaque malloc réussi.' },
      { ask: 'Ligne 16 : renvoie le code de succès.', expect: ['return EXIT_SUCCESS;', 'return 0;'], show: 'return EXIT_SUCCESS;', indent: '    ', expl: '' },
      { ask: 'Ligne 17 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'C\'est **le** squelette à connaître par cœur : `malloc(n * sizeof(type))`, test de `NULL`, utilisation comme un tableau, `free`.'
  },
  {
    id: 'alloc-tp-ex31', type: 'code', title: 'TP exercice 31 : allouer un tableau initialisé', skills: ['alloc.malloc', 'fn.functions'],
    q: `**Exercice 31 du TP.** Écrire une fonction prenant un entier positif \`length\` et un entier \`default_value\`. La fonction alloue un tableau de \`length\` éléments initialisés avec la valeur par défaut. Traiter les cas d'erreur. Renvoyer le tableau.

Écris \`int *alloc(int length, int default_value)\` :

- si \`length\` n'est pas strictement positif, renvoyer \`NULL\` (sans rien allouer) ;
- si malloc échoue, renvoyer \`NULL\` ;
- sinon remplir les \`length\` cases et renvoyer l'adresse du tableau.

Le \`main\` est fourni : il lit \`length\` et \`default_value\`, affiche le tableau puis le libère. Les tests vérifient aussi, comme **valgrind**, qu'il n'y a ni fuite ni accès en dehors du bloc. Un des tests fait **échouer malloc**.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int *alloc(int length, int default_value) {
    // À compléter
}

` + EX31_MAIN,
    tests: [
      { name: '5 cases à 7', stdin: '5 7\n', out: '7 7 7 7 7 \n' },
      { name: 'une case', stdin: '1 -3\n', out: '-3 \n' },
      { name: 'longueur nulle', stdin: '0 4\n', out: 'erreur\n', code: 1 },
      { name: 'malloc échoue', stdin: '3 1\n', failAlloc: 1, out: 'erreur\n', code: 1 }
    ],
    memcheck: true,
    noWarnings: true,
    must: [['malloc\\s*\\(|calloc\\s*\\(', 'Alloue le tableau avec `malloc`.']],
    hints: ['Commence par `if (length <= 0) { return NULL; }`.', '`int *tab = (int *) malloc(sizeof(int) * length);` puis `if (tab == NULL) { return NULL; }`.', 'Une boucle `for` remplit `tab[i] = default_value;`, puis `return tab;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int *alloc(int length, int default_value) {
    if (length <= 0) {
        return NULL;
    }
    int *tab = (int *) malloc(sizeof(int) * length);
    if (tab == NULL) {
        return NULL;
    }
    for (int i = 0; i < length; i++) {
        tab[i] = default_value;
    }
    return tab;
}

` + EX31_MAIN,
    solExpl: 'C\'est la solution 30 du prof, avec en plus le test de `length` (le corrigé ne le fait pas : `malloc(0)` peut alors renvoyer un pointeur non NULL, qu\'il faudra quand même libérer). La fonction **renvoie** le bloc : c\'est l\'appelant (main) qui devient responsable du `free`.',
    after: `> [!retenir]
> Une fonction qui **renvoie** un bloc alloué transfère la responsabilité du \`free\` à son appelant. C'est pour cela qu'il faut le documenter (« le tableau renvoyé doit être libéré avec free »).`
  },
  {
    id: 'alloc-exemple-cours', type: 'lesson', title: 'L\'exemple du cours : « saurez-vous trouver les problèmes ? »', skills: ['alloc.malloc', 'alloc.errors'],
    body: `Le cours déroule ce programme instruction par instruction, en dessinant la mémoire (pile en haut, tas en bas). Il fonctionne… **la plupart du temps**. Le prof prévient : « ce code présente des problèmes, saurez-vous les trouver ? ». Lis-le ligne par ligne, puis réponds à la question suivante.`,
    annot: [
      { code: 'short *array_1 = (short *) malloc(2* sizeof(short));', expl: '**Première allocation** dans le tas : 4 octets (2 shorts). `array_1`, sur la pile, contient leur adresse.' },
      { code: 'char *array_2 = (char *) malloc(5* sizeof(char));', expl: '**Seconde allocation** : 5 octets, placés (dans le dessin du cours) juste derrière array_1.' },
      { code: '// Check alloc error', expl: '' },
      { code: 'if (array_1 == NULL || array_2 == NULL) {', expl: 'On teste les deux allocations **en même temps**… Que se passe-t-il si la première réussit et la seconde échoue ?' },
      { code: '    return EXIT_FAILURE;', expl: 'On quitte… sans libérer **celle des deux allocations qui a réussi** (array_1 si seul array_2 a échoué, ou l\'inverse). **Problème n° 1 : fuite mémoire.**' },
      { code: '}', expl: '' },
      { code: 'array_1[0] = 12;', expl: 'Assignation de données dans le tas.' },
      { code: 'array_1[1] = 42;', expl: '' },
      { code: '// Check alloc error', expl: '' },
      { code: 'array_1 = (short *) realloc(array_1, 4 * sizeof(short));', expl: 'On agrandit array_1 à 4 shorts. array_2 étant juste derrière, realloc ne peut pas agrandir sur place : il **alloue une nouvelle zone, y copie 12 et 42, et libère l\'ancienne** (qui devient « éligible pour de futures allocations, mais les données ne sont pas nettoyées »).',
        words: [['array_1 = realloc(array_1, …)', 'Si realloc échoue, il renvoie NULL **et ne libère pas** l\'ancienne zone. On écrase alors array_1 avec NULL : l\'adresse de l\'ancienne zone est **perdue** à jamais. **Problème n° 2.**']] },
      { code: 'if (array_1 == NULL) {', expl: '' },
      { code: '    return EXIT_FAILURE;', expl: 'Et on quitte sans libérer array_2. **Problème n° 3.** (Et l\'ancienne zone d\'array_1 ne peut même plus être libérée.)' },
      { code: '}', expl: '' },
      { code: '// free memory', expl: '' },
      { code: 'free(array_1);', expl: 'Libération de la mémoire pointée par array_1 (la nouvelle zone).' },
      { code: 'free(array_2);', expl: 'Puis array_2. Dans le cas normal, tout est bien libéré.' },
      { code: 'return EXIT_SUCCESS;', expl: '' }
    ],
    after: `## « Ce n'est pas grave, c'est le main » ?

Le cours le reconnaît : *en pratique ce bout de code n'est pas dangereux sur un système moderne, à condition que cette fonction reste la fonction main* : à la **fin du processus**, le système récupère toute sa mémoire.

Mais **que peut-il se passer si cette fonction n'est plus la fonction principale** ? Si elle est appelée 10 000 fois dans une boucle, chaque échec laisse un bloc perdu : c'est une **fuite mémoire**, et le programme consomme de plus en plus de mémoire. À l'examen, on attend un code qui ne fuit **jamais**, même en cas d'erreur.

## Les règles de la version corrigée (cours)

1. Traiter les cas d'erreur **après chaque allocation**, séparément.
2. En cas de réussite partielle, **libérer la mémoire déjà allouée** avant de retourner une erreur.
3. **Toujours** utiliser un **pointeur temporaire** pour stocker le retour de \`realloc\`.
4. Utiliser des outils de qualité logicielle (**valgrind**).`,
    tryCode: COURS_BUG
  },
  {
    id: 'alloc-qcm-problemes', type: 'qcm', title: 'Les problèmes de l\'exemple du cours', skills: ['alloc.errors'],
    q: 'Dans le programme précédent (array_1, array_2, realloc), quels scénarios provoquent une **fuite mémoire** ?',
    code: COURS_BUG,
    choices: [
      { t: 'Tout fonctionne (aucune allocation n\'échoue).', why: 'Dans le cas normal, les deux `free` libèrent tout : pas de fuite.' },
      { t: 'Le premier malloc échoue et le second réussit.', ok: true, why: 'Le second malloc est fait **avant** le test : array_2 est alloué, puis le `if` quitte sans `free(array_2)`.' },
      { t: 'Le premier malloc réussit et le second échoue.', ok: true, why: 'On quitte avec `return EXIT_FAILURE` sans `free(array_1)`.' },
      { t: 'Les deux malloc échouent.', why: 'Rien n\'a été alloué : rien à libérer, pas de fuite.' },
      { t: 'Les deux malloc réussissent et realloc échoue.', ok: true, why: 'Double fuite : `array_1 = realloc(…)` écrase l\'adresse de l\'ancienne zone (perdue, impossible à libérer), et on quitte sans `free(array_2)`.' }
    ],
    expl: 'La correction : tester chaque malloc juste après lui, libérer ce qui a déjà été alloué avant chaque `return` d\'erreur, et stocker le résultat de realloc dans un pointeur temporaire. C\'est l\'exercice suivant.'
  },
  {
    id: 'alloc-bug-cours', type: 'bug', title: 'Corriger l\'exemple du cours', skills: ['alloc.malloc', 'alloc.errors'],
    q: `Voici le programme du cours (avec un \`printf\` en plus). Corrige-le pour qu'il **ne fuie jamais**, quelle que soit l'allocation qui échoue, en appliquant les règles de la version corrigée :

1. un test séparé après chaque allocation ;
2. en cas d'échec, libérer ce qui a déjà été alloué, puis \`return EXIT_FAILURE;\` ;
3. un pointeur temporaire \`tmp_1\` pour le retour de \`realloc\`.

Les tests font échouer successivement le 1er malloc, le 2e malloc puis le realloc, et vérifient à chaque fois qu'aucun bloc n'est perdu (comme valgrind).`,
    starter: COURS_BUG,
    tests: [
      { name: 'tout réussit', out: '12 42\n', code: 0 },
      { name: '1er malloc échoue', failAlloc: 1, out: '', code: 1 },
      { name: '2e malloc échoue', failAlloc: 2, out: '', code: 1 },
      { name: 'realloc échoue', failAlloc: 3, out: '', code: 1 }
    ],
    bugTest: 3,
    memcheck: true,
    must: [['=\\s*\\(?\\s*(short\\s*\\*\\s*\\))?\\s*realloc', 'Utilise bien `realloc` (dans un pointeur temporaire).']],
    hints: ['Sépare le test : `if (array_1 == NULL) { return EXIT_FAILURE; }` juste après le premier malloc (rien à libérer à ce moment-là).', 'Après le second malloc : `if (array_2 == NULL) { free(array_1); return EXIT_FAILURE; }`.', '`short *tmp_1 = (short *) realloc(array_1, 4 * sizeof(short));` — si `tmp_1 == NULL`, libérer array_1 (toujours valide !) et array_2 ; sinon `array_1 = tmp_1;`.'],
    solution: COURS_OK,
    solExpl: 'C\'est la « version corrigée » du cours (malloc_corrige.c). Remarque : quand realloc échoue, **l\'ancienne zone est toujours valide** et toujours pointée par array_1, d\'où le `free(array_1)`.'
  },
  {
    id: 'alloc-fonctions', type: 'lesson', title: 'Fonctions + pointeurs + allocations', skills: ['alloc.malloc', 'ptr.params'],
    body: `Un bloc du tas **survit** à la fonction qui l'a alloué. C'est ce qui permet à une fonction de **fabriquer** des données et de les renvoyer. Voici l'exemple du cours (calcul.c), qui ajoute 5 puis multiplie par 2. Pour gagner de la place, le prof utilise des \`short\` et **ne teste pas** le retour de malloc (il faut normalement le tester).`,
    annot: [
      { code: 'void display(short magenta) {', expl: '' },
      { code: '    printf("The result is %d\\n", magenta);', expl: '' },
      { code: '}', expl: '' },
      { code: '// multiply by 2 and store in the heap', expl: '' },
      { code: 'short *multiply(short orange) {', expl: 'La fonction **renvoie une adresse** (`short *`) : celle d\'un short rangé dans le tas.' },
      { code: '    short *yellow = malloc(sizeof(short));', expl: 'Appel à malloc (le cours ne dessine pas sa frame) : 2 octets dans le tas. Le pointeur `yellow` est local (pile), **le bloc ne l\'est pas**. ⚠ Ici le retour de malloc n\'est pas testé.' },
      { code: '    *yellow = orange * 2;', expl: 'On écrit `orange * 2` (9 × 2 = 18) **dans la zone pointée** par yellow.' },
      { code: '    return yellow;', expl: 'On renvoie l\'**adresse**. La frame de multiply disparaît (yellow et orange avec), mais le bloc du tas reste : l\'adresse renvoyée est toujours valide.' },
      { code: '}', expl: '' },
      { code: '// add 5', expl: '' },
      { code: 'short add(short green) {', expl: '' },
      { code: '    short *cyan = multiply(green + 5);', expl: 'On passe la **valeur** green + 5 (4 + 5 = 9). Le pointeur retourné par multiply est copié dans `cyan`.' },
      { code: '    short blue = *cyan;', expl: 'On copie la valeur pointée (18) dans la variable locale `blue`.' },
      { code: '    free(cyan);', expl: 'Libération de la mémoire pointée par cyan. C\'est `add` qui libère un bloc alloué par `multiply` : **le free peut se faire dans une autre fonction**, il suffit d\'avoir l\'adresse.' },
      { code: '    return blue;', expl: 'On renvoie une **valeur** (18), copiée : plus aucun lien avec le tas.' },
      { code: '}', expl: '' },
      { code: 'int main() {', expl: '' },
      { code: '    short grey = add(4);', expl: 'grey reçoit 18.' },
      { code: '    display(grey);', expl: 'Affiche « The result is 18 ».' },
      { code: '    return EXIT_SUCCESS;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `## Renvoyer un tableau local : l'erreur classique

\`\`\`c
int *mauvais(void) {
    int t[3] = {1, 2, 3};
    return t;        /* warning: function returns address of local variable */
}
\`\`\`

\`t\` vit dans la frame de \`mauvais\`, détruite au \`return\` : l'adresse renvoyée pointe vers une zone qui sera écrasée par le prochain appel de fonction. Pour renvoyer un tableau, il faut l'**allouer dans le tas** :

\`\`\`c
int *bon(void) {
    int *t = malloc(3 * sizeof(int));
    if (t == NULL) return NULL;
    t[0] = 1; t[1] = 2; t[2] = 3;
    return t;        /* l'appelant devra faire free */
}
\`\`\`

> [!retenir]
> Une variable locale meurt avec sa fonction ; un bloc du tas vit jusqu'à son \`free\`, **quelle que soit** la fonction qui le fait.`,
    tryCode: CALCUL
  },
  {
    id: 'alloc-predict-calcul', type: 'predict', title: 'Prédire : multiply, add et le tas', skills: ['alloc.malloc', 'fn.functions'],
    code: String.raw`#include <stdio.h>
#include <stdlib.h>

void display(short magenta) {
    printf("The result is %d\n", magenta);
}

short *multiply(short orange) {
    short *yellow = malloc(sizeof(short));
    *yellow = orange * 2;
    return yellow;
}

short add(short green) {
    short *cyan = multiply(green + 5);
    short blue = *cyan;
    free(cyan);
    return blue;
}

int main() {
    short grey = add(4);
    display(grey);
    short *p = multiply(grey);
    short *q = p;
    *q = *q + 1;
    display(*p);
    display(add(*p - grey));
    free(p);
    return EXIT_SUCCESS;
}
`,
    rows: 3,
    expl: '`add(4)` : multiply(9) range 18 dans le tas, add le copie et libère → `The result is 18`. Puis `multiply(18)` range 36 ; `q = p` copie l\'**adresse** (même bloc), donc `*q + 1` modifie le bloc : `*p` vaut **37**. Enfin `add(37 - 18)` = add(19) = (19 + 5) × 2 = **48**. Un seul bloc reste alloué à la fin (p), et il est libéré.'
  },
  {
    id: 'alloc-qcm-duree', type: 'qcm', title: 'Quelles fonctions renvoient une adresse valide ?', skills: ['alloc.malloc', 'fn.scope'],
    q: 'Après l\'appel, l\'appelant peut-il utiliser sans danger l\'adresse renvoyée ? Coche les fonctions **correctes**.',
    choices: [
      { t: '`int *f1(void) { int x = 5; return &x; }`', why: '`x` est locale : sa place sur la pile est réutilisée dès l\'appel suivant. gcc avertit : *function returns address of local variable*.' },
      { t: '`int *f2(void) { int *p = malloc(sizeof(int)); if (p) *p = 5; return p; }`', ok: true, why: 'Le bloc est dans le tas : il survit à f2. L\'appelant devra tester NULL puis libérer.' },
      { t: '`int *f3(int n) { int t[10]; t[0] = n; return t; }`', why: 'Même erreur que f1 avec un tableau local.' },
      { t: '`int *f4(void) { int *p = malloc(sizeof(int)); *p = 5; free(p); return p; }`', why: 'Le bloc est libéré **avant** le retour : l\'adresse renvoyée est celle d\'une zone rendue (*use after free* si on la lit).' },
      { t: '`char *f5(void) { return "bonjour"; }`', ok: true, why: 'Une chaîne littérale est rangée dans une zone statique (en lecture seule) qui existe pendant tout le programme. On peut la lire, pas la modifier… ni la libérer !' }
    ]
  },
  {
    id: 'alloc-exam-dummy', type: 'code', title: 'Examen : un tableau de structures dans le tas', skills: ['alloc.malloc', 'struct.basics'],
    q: `**Sujet d'examen (partie cours, exercice 2).** *Pas de gestion des erreurs pour cet exercice.*

- déclarer une structure \`dummy\` composée de deux champs : \`a\` de type \`int\` et \`b\` de type \`float\` ;
- écrire une fonction \`main\` qui **alloue dynamiquement** un tableau \`tab\` de 5 éléments de type \`struct dummy\` ;
- écrire les instructions nécessaires afin d'assigner une valeur de type dummy (\`a = 5\` et \`b = 3.14\`) à la **dernière position** de \`tab\`.

*Attention à bien libérer la mémoire avant de quitter la fonction main.*

Pour la vérification, affiche ensuite \`a = 5, b = 3.14\` à partir de la dernière case (format \`%.2f\` pour b).`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{

    return 0;
}
`,
    tests: [{ name: 'dernière case', out: 'a = 5, b = 3.14\n' }],
    memcheck: true,
    noWarnings: true,
    must: [['struct\\s+dummy\\s*\\{', 'Déclare `struct dummy { … };`.'], ['malloc\\s*\\(|calloc\\s*\\(', 'Le tableau doit être alloué dynamiquement.'], ['sizeof\\s*\\(\\s*struct\\s+dummy\\s*\\)|sizeof\\s*\\(\\s*\\*\\s*tab\\s*\\)|sizeof\\s*\\*\\s*tab', 'La taille d\'un élément est `sizeof(struct dummy)`.'], ['free\\s*\\(\\s*tab\\s*\\)', 'Libère le tableau avec `free(tab)`.']],
    hints: ['`struct dummy *tab = malloc(5 * sizeof(struct dummy));`', 'La dernière position est l\'indice **4**. `tab[4].a = 5;` et `tab[4].b = 3.14;` (ou `tab[4] = (struct dummy){5, 3.14};`, ou encore `(tab + 4)->a = 5;`).', 'Affiche avec `printf("a = %d, b = %.2f\\n", tab[4].a, tab[4].b);` puis `free(tab);`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

struct dummy {
    int a;
    float b;
};

int main(void)
{
    struct dummy *tab = malloc(5 * sizeof(struct dummy));
    tab[4].a = 5;
    tab[4].b = 3.14;
    printf("a = %d, b = %.2f\n", tab[4].a, tab[4].b);
    free(tab);
    return 0;
}
`,
    solExpl: '`tab[4]` est une **structure** (pas un pointeur) : on utilise le point. Avec l\'arithmétique des pointeurs, `tab + 4` est un pointeur, d\'où `(tab + 4)->a`. Autre écriture : `struct dummy d = {5, 3.14}; tab[4] = d;` (copie de la structure).'
  },
  {
    id: 'alloc-realloc', type: 'lesson', title: 'realloc et le pointeur de pointeur', skills: ['alloc.malloc', 'ptr.params'],
    body: `## Ce que fait realloc

\`realloc(p, n)\` redimensionne le bloc pointé par \`p\` à **n octets** et renvoie l'adresse du bloc redimensionné :

- s'il y a de la place derrière, le bloc est agrandi **sur place** (même adresse) ;
- sinon, realloc **alloue une nouvelle zone**, y **copie** les anciennes données, **libère l'ancienne** et renvoie la nouvelle adresse ;
- en cas d'échec, il renvoie \`NULL\` **et l'ancienne zone reste intacte** (toujours allouée, toujours à libérer).

Cas particuliers : \`realloc(NULL, n)\` fait un \`malloc(n)\`.

## Toujours un pointeur temporaire

\`\`\`c
int *tmp = realloc(tab, 8 * sizeof(int));
if (tmp == NULL) {
    free(tab);              /* l'ancienne zone est toujours là */
    return EXIT_FAILURE;
}
tab = tmp;                  /* succès : on remplace */
\`\`\`

Écrire \`tab = realloc(tab, …)\` perd l'ancienne adresse si realloc échoue : **fuite mémoire**.

## Modifier un pointeur dans une fonction

Pour qu'une fonction modifie un \`int\` de l'appelant, on lui passe un \`int *\`. Pour qu'elle modifie un **pointeur** \`char *\` de l'appelant (parce que realloc peut le changer), on lui passe… un \`char **\` : l'**adresse de l'adresse**. C'est l'exemple du cours.`,
    annot: [
      { code: 'void my_realloc(char **ptr_addr, int new_size) {', expl: '`ptr_addr` contient l\'adresse de la variable `tab` du main. `*ptr_addr` est donc `tab` lui-même.', words: [['char **', 'Pointeur vers un `char *`. Une étoile de plus que ce qu\'on veut modifier.']] },
      { code: '    // [0] has a higher priority', expl: '' },
      { code: '    (*ptr_addr)[0] = 42;', expl: '`*ptr_addr` est `tab`, et `[0]` sa première case. Les parenthèses sont obligatoires : `[]` est prioritaire sur `*`, et `*ptr_addr[0]` voudrait dire `*(ptr_addr[0])`.' },
      { code: '    char *tmp = realloc(*ptr_addr, new_size);', expl: 'On stocke la nouvelle adresse dans un pointeur temporaire : sans `tmp`, on perdrait l\'ancienne adresse en cas d\'échec. Dans le dessin du cours, une « zone factice » (dummy) empêche realloc d\'agrandir sur place : **il copie les données vers une nouvelle zone**.' },
      { code: '    if (tmp != NULL) {', expl: '' },
      { code: '        *ptr_addr = tmp;', expl: 'On remplace la valeur à l\'adresse pointée par `ptr_addr` (c\'est-à-dire **le tab du main**) par la nouvelle adresse.' },
      { code: '    }', expl: '' },
      { code: '}', expl: 'En sortie de fonction, le pointeur d\'origine est donc modifié si le realloc n\'a pas échoué. S\'il a échoué, tab pointe toujours sur l\'ancienne zone (valide) : le `free(tab)` du main fonctionne dans les deux cas.' },
      { code: 'int main(void) {', expl: '' },
      { code: '    char *tab = (char *) malloc(sizeof(char) * 2);', expl: 'Un tableau de 2 caractères dans le tas.' },
      { code: '    if (tab == NULL) {', expl: '' },
      { code: '        return EXIT_FAILURE;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    my_realloc(&tab, sizeof(char) * 4);', expl: 'On passe l\'**adresse de tab** (`&tab`, de type `char **`), pas tab. Avec `my_realloc(tab, 4)`, la fonction recevrait une copie de l\'adresse et ne pourrait pas mettre à jour tab.' },
      { code: '    free(tab);', expl: 'Comme toujours, on libère la mémoire.' },
      { code: '    return EXIT_SUCCESS;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention]
> Après un realloc qui a **déplacé** le bloc, toutes les anciennes adresses (\`&tab[1]\`, un pointeur \`p = tab + 3\`…) pointent vers la zone **libérée**. Il faut les recalculer à partir de la nouvelle adresse (ou travailler avec des indices). C'est l'erreur de l'exercice 41 du TP.

Dans le bac à sable, le programme affiche \`tab\` avant et après : l'adresse a changé.`,
    tryCode: MYREALLOC_COURS
  },
  {
    id: 'alloc-exam-realloc', type: 'code', title: 'Examen : malloc puis realloc dans main', skills: ['alloc.malloc', 'alloc.errors'],
    q: `**Sujet d'examen (partie cours, exercice 1).** Écrire une fonction \`main\` dans laquelle vous :

- créerez une variable locale \`tab\` initialisée avec une **allocation dynamique de 4 nombres réels** (de type \`double\`) et traiterez le cas d'erreur en retournant \`EXIT_FAILURE\`,
- puis vous **doublerez la taille** de cette allocation dynamique à l'aide de \`realloc\` et traiterez les cas d'erreur de la même façon.

*Attention à bien libérer la mémoire avant de quitter la fonction main.*

Pour la vérification : après le realloc, range \`i + 0.5\` dans chacune des 8 cases et affiche-les avec \`"%.1f "\`, puis un saut de ligne. En cas d'erreur, n'affiche rien.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{

    return EXIT_SUCCESS;
}
`,
    tests: [
      { name: 'tout réussit', out: '0.5 1.5 2.5 3.5 4.5 5.5 6.5 7.5 \n', code: 0 },
      { name: 'malloc échoue', failAlloc: 1, out: '', code: 1 },
      { name: 'realloc échoue', failAlloc: 2, out: '', code: 1 }
    ],
    memcheck: true,
    noWarnings: true,
    must: [['realloc\\s*\\(', 'Utilise `realloc` pour doubler la taille.'], ['sizeof\\s*\\(\\s*double\\s*\\)|sizeof\\s*\\(?\\s*\\*\\s*\\w+', 'Les tailles se calculent avec `sizeof(double)`.']],
    hints: ['`double *tab = malloc(4 * sizeof(double));` puis `if (tab == NULL) { return EXIT_FAILURE; }`.', '`double *tmp = realloc(tab, 8 * sizeof(double));` — en cas d\'échec, `tab` est toujours alloué : `free(tab);` avant le `return EXIT_FAILURE;`.', 'Si realloc réussit : `tab = tmp;`, la boucle d\'affichage, puis `free(tab);`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    double *tab = malloc(4 * sizeof(double));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    double *tmp = realloc(tab, 8 * sizeof(double));
    if (tmp == NULL) {
        free(tab);
        return EXIT_FAILURE;
    }
    tab = tmp;
    for (int i = 0; i < 8; i++) {
        tab[i] = i + 0.5;
    }
    for (int i = 0; i < 8; i++) {
        printf("%.1f ", tab[i]);
    }
    printf("\n");
    free(tab);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Les trois points notés à l\'examen : `4 * sizeof(double)` (en octets), le **pointeur temporaire** pour realloc avec `free(tab)` en cas d\'échec, et le `free` final.'
  },
  {
    id: 'alloc-exam-myrealloc', type: 'code', title: 'Examen : la fonction my_realloc', skills: ['alloc.malloc', 'alloc.errors', 'ptr.params'],
    q: `**Sujet d'examen (partie cours, exercice 3).** Écrire une fonction \`my_realloc\` wrappant \`realloc\` qui permet d'étendre la zone mémoire pointée par une adresse donnée en argument. On souhaite gérer les cas d'erreur d'allocation (**y compris les fuites mémoire**). **L'adresse doit valoir NULL en sortie de fonction en cas d'erreur.** Le type de retour de la fonction est \`void\`. Le type pointé peut être \`int\`, et la nouvelle taille est aussi un argument.

Ici, la nouvelle taille est un **nombre d'entiers** : \`void my_realloc(int **ptr, int new_size)\`.

Le \`main\` fourni crée un tableau de 2 entiers {10, 20}, l'étend à \`n\` cases (n lu au clavier) avec ta fonction, complète et affiche le tableau.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

// À compléter : my_realloc

` + MYREALLOC_MAIN,
    tests: [
      { name: 'n = 5', stdin: '5\n', out: '10 20 30 40 50 \n' },
      { name: 'n = 3', stdin: '3\n', out: '10 20 30 \n' },
      { name: 'realloc échoue', stdin: '6\n', failAlloc: 2, out: 'echec : tab vaut NULL\n', code: 1 }
    ],
    memcheck: true,
    noWarnings: true,
    must: [['void\\s+my_realloc\\s*\\(\\s*int\\s*\\*\\s*\\*\\s*\\w+\\s*,\\s*int\\s+\\w+\\s*\\)', 'La signature attendue est `void my_realloc(int **ptr, int new_size)`.'], ['realloc\\s*\\(', 'my_realloc doit appeler `realloc`.']],
    hints: ['La fonction reçoit l\'**adresse** du pointeur : `*ptr` est le `tab` du main.', '`int *tmp = realloc(*ptr, new_size * sizeof(int));`', 'Si `tmp == NULL` : `free(*ptr);` (sinon fuite) puis `*ptr = NULL;`. Sinon `*ptr = tmp;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

void my_realloc(int **ptr, int new_size) {
    int *tmp = realloc(*ptr, new_size * sizeof(int));
    if (tmp == NULL) {
        free(*ptr);
        *ptr = NULL;
        return;
    }
    *ptr = tmp;
}

` + MYREALLOC_MAIN,
    solExpl: 'Pourquoi `int **` ? Parce que la fonction doit **modifier le pointeur du main** (nouvelle adresse, ou NULL). Avec `void my_realloc(int *ptr, …)`, elle ne modifierait qu\'une copie. Et le `free(*ptr)` en cas d\'échec est indispensable : realloc n\'a pas libéré l\'ancienne zone, et on va perdre son adresse en mettant `*ptr` à NULL.'
  }
];

})(typeof globalThis !== 'undefined' ? globalThis : this);
