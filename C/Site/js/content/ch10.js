/* Révisions C : chapitre 10 — Allocation dynamique (TP partie 7 : exercices 31 à 34, 36, « chercher l'erreur » ;
   annale exam_C_2, partie 1 : malloc/realloc de doubles, tableau de structures, my_realloc). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'allocation');

const ARR_MAIN = String.raw`int main(void) {
    int *t = create_array(5, 7);
    if (t == NULL) {
        printf("erreur\n");
        return EXIT_FAILURE;
    }
    for (int i = 0; i < 5; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    free(t);

    int *u = create_array(3, -1);
    if (u != NULL) {
        printf("%d %d %d\n", u[0], u[1], u[2]);
        free(u);
    }

    if (create_array(0, 1) == NULL) {
        printf("longueur 0 : NULL\n");
    }
    if (create_array(-4, 1) == NULL) {
        printf("longueur -4 : NULL\n");
    }
    return EXIT_SUCCESS;
}
`;

const MYREALLOC_MAIN = String.raw`int main(void) {
    int *p = malloc(2 * sizeof(int));
    if (p == NULL) {
        return EXIT_FAILURE;
    }
    p[0] = 10;
    p[1] = 20;

    my_realloc(&p, 5);
    if (p == NULL) {
        printf("erreur\n");
        return EXIT_FAILURE;
    }
    for (int i = 2; i < 5; i++) {
        p[i] = (i + 1) * 10;
    }
    for (int i = 0; i < 5; i++) {
        printf("%d ", p[i]);
    }
    printf("\n");

    my_realloc(&p, 1000000000);   /* beaucoup trop grand : realloc échoue */
    printf("après l'échec : %s\n", p == NULL ? "NULL" : "pas NULL");
    free(p);                      /* free(NULL) ne fait rien */
    return EXIT_SUCCESS;
}
`;

const T2D_MAIN = String.raw`int main(void) {
    int X = 4, Y = 3;
    int **tab = alloc_2d(X, Y);
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int y = 0; y < Y; y++) {
        for (int x = 0; x < X; x++) {
            tab[y][x] = 10 * y + x;
        }
    }
    for (int y = 0; y < Y; y++) {
        for (int x = 0; x < X; x++) {
            printf("%3d", tab[y][x]);
        }
        printf("\n");
    }
    free_2d(tab, Y);

    if (alloc_2d(0, 5) == NULL && alloc_2d(5, -1) == NULL) {
        printf("tailles invalides : NULL\n");
    }
    return EXIT_SUCCESS;
}
`;

const VEC_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

#define OK 0
#define ERR_ALLOC 1
#define ERR_INDEX 2

/* Tableau dynamique d'entiers : les éléments sont rangés côte à côte dans data. */
struct Vector {
    int *data;      /* zone allouée avec malloc/realloc */
    int length;     /* nombre d'éléments utilisés */
    int capacity;   /* nombre d'éléments que data peut contenir */
};

`;
const VEC_MAIN = String.raw`/* ----- programme de test (ne pas modifier) ----- */
void print_vector(struct Vector *v) {
    printf("[");
    for (int i = 0; i < vector_length(v); i++) {
        int x;
        vector_get(v, i, &x);
        printf(i ? ", %d" : "%d", x);
    }
    printf("] (longueur %d)\n", vector_length(v));
}

int main(void) {
    struct Vector v;
    vector_init(&v);
    for (int i = 1; i <= 6; i++) {
        if (vector_push_back(&v, i * i) != OK) {
            printf("erreur d'allocation\n");
        }
    }
    print_vector(&v);

    vector_insert(&v, 0, -1);
    vector_insert(&v, 3, 100);
    printf("insert en 99 : %d\n", vector_insert(&v, 99, 0));
    print_vector(&v);

    int x;
    printf("pop(1) : %d", vector_pop(&v, 1, &x));
    printf(" -> %d\n", x);
    printf("get(42) : %d\n", vector_get(&v, 42, &x));
    print_vector(&v);

    vector_clear(&v);
    print_vector(&v);
    vector_push_back(&v, 7);
    print_vector(&v);
    vector_free(&v);
    return 0;
}
`;
const VEC_OUT = `[1, 4, 9, 16, 25, 36] (longueur 6)
insert en 99 : 2
[-1, 1, 4, 100, 9, 16, 25, 36] (longueur 8)
pop(1) : 0 -> 1
get(42) : 2
[-1, 4, 100, 9, 16, 25, 36] (longueur 7)
[] (longueur 0)
[7] (longueur 1)
`;
const VEC_STUBS = String.raw`/* Initialise un vecteur vide (sans allouer : data = NULL). */
void vector_init(struct Vector *v) {
    // À compléter
}

/* Nombre d'éléments. */
int vector_length(struct Vector *v) {
    // À compléter
    return 0;
}

/* Insère x à l'indice i (0 <= i <= length), en décalant la suite vers la droite.
   Renvoie OK, ERR_INDEX ou ERR_ALLOC. */
int vector_insert(struct Vector *v, int i, int x) {
    // À compléter
    return OK;
}

/* Ajoute x à la fin. Renvoie OK, ou ERR_ALLOC si l'agrandissement échoue
   (le vecteur est alors inchangé). */
int vector_push_back(struct Vector *v, int x) {
    // À compléter
    return OK;
}

/* Range dans *out l'élément d'indice i. Renvoie OK ou ERR_INDEX. */
int vector_get(struct Vector *v, int i, int *out) {
    // À compléter
    return OK;
}

/* Supprime l'élément d'indice i (rangé dans *out), en décalant la suite vers la gauche.
   Renvoie OK ou ERR_INDEX. */
int vector_pop(struct Vector *v, int i, int *out) {
    // À compléter
    return OK;
}

/* Supprime tous les éléments (la mémoire peut rester allouée). */
void vector_clear(struct Vector *v) {
    // À compléter
}

/* Libère la mémoire du vecteur. */
void vector_free(struct Vector *v) {
    // À compléter
}

`;
const VEC_SOL = String.raw`void vector_init(struct Vector *v) {
    v->data = NULL;
    v->length = 0;
    v->capacity = 0;
}

int vector_length(struct Vector *v) {
    return v->length;
}

/* agrandit data si elle est pleine (capacité doublée) */
static int vector_grow(struct Vector *v) {
    if (v->length < v->capacity) {
        return OK;
    }
    int new_cap = v->capacity == 0 ? 4 : 2 * v->capacity;
    int *tmp = realloc(v->data, new_cap * sizeof(int));
    if (tmp == NULL) {
        return ERR_ALLOC;            /* v->data est toujours valide */
    }
    v->data = tmp;
    v->capacity = new_cap;
    return OK;
}

int vector_insert(struct Vector *v, int i, int x) {
    if (i < 0 || i > v->length) {
        return ERR_INDEX;
    }
    if (vector_grow(v) != OK) {
        return ERR_ALLOC;
    }
    for (int k = v->length; k > i; k--) {
        v->data[k] = v->data[k - 1];
    }
    v->data[i] = x;
    v->length++;
    return OK;
}

int vector_push_back(struct Vector *v, int x) {
    return vector_insert(v, v->length, x);
}

int vector_get(struct Vector *v, int i, int *out) {
    if (i < 0 || i >= v->length) {
        return ERR_INDEX;
    }
    *out = v->data[i];
    return OK;
}

int vector_pop(struct Vector *v, int i, int *out) {
    if (i < 0 || i >= v->length) {
        return ERR_INDEX;
    }
    *out = v->data[i];
    for (int k = i; k < v->length - 1; k++) {
        v->data[k] = v->data[k + 1];
    }
    v->length--;
    return OK;
}

void vector_clear(struct Vector *v) {
    v->length = 0;
}

void vector_free(struct Vector *v) {
    free(v->data);
    vector_init(v);
}

`;

const STR_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* Chaîne de caractères dont le texte est alloué dynamiquement. */
struct string {
    char *data;     /* texte terminé par '\0', alloué avec malloc */
    int length;     /* nombre de caractères (sans le '\0') */
};

`;
const STR_MAIN = String.raw`/* ----- programme de test (ne pas modifier) ----- */
int main(void) {
    struct string a, b, c;
    if (string_make(&a, "Bonjour") != 0 || string_make(&b, " le monde") != 0) {
        return EXIT_FAILURE;
    }
    string_clone(&c, &a);
    c.data[0] = 'b';
    string_print(&a);
    string_print(&c);

    string_append(&a, &b);
    string_append(&a, &b);
    string_print(&a);
    printf("longueur : %d\n", a.length);

    printf("%d %d %d\n", string_compare(&a, &a) == 0, string_compare(&c, &a) > 0, string_compare(&b, &c) < 0);

    string_destroy(&a);
    string_destroy(&b);
    string_destroy(&c);
    return EXIT_SUCCESS;
}
`;
const STR_OUT = 'Bonjour\nbonjour\nBonjour le monde le monde\nlongueur : 25\n1 1 1\n';
const STR_STUBS = String.raw`/* Initialise str avec une copie de s. Renvoie 0, ou -1 si l'allocation échoue. */
int string_make(struct string *str, char *s) {
    // À compléter
    return 0;
}

/* Libère la mémoire occupée par la chaîne. */
void string_destroy(struct string *str) {
    // À compléter
}

/* dest devient une copie indépendante de src. Renvoie 0 ou -1. */
int string_clone(struct string *dest, struct string *src) {
    // À compléter
    return 0;
}

/* Ajoute src à la fin de dest (en réallouant). Renvoie 0 ou -1. */
int string_append(struct string *dest, struct string *src) {
    // À compléter
    return 0;
}

/* < 0, 0 ou > 0 comme strcmp. */
int string_compare(struct string *str1, struct string *str2) {
    // À compléter
    return 0;
}

/* Affiche la chaîne, suivie d'un saut de ligne. */
void string_print(struct string *str) {
    // À compléter
}

`;
const STR_SOL = String.raw`int string_make(struct string *str, char *s) {
    int len = strlen(s);
    str->data = malloc(len + 1);              /* + 1 pour le '\0' */
    if (str->data == NULL) {
        str->length = 0;
        return -1;
    }
    memcpy(str->data, s, len + 1);
    str->length = len;
    return 0;
}

void string_destroy(struct string *str) {
    free(str->data);
    str->data = NULL;
    str->length = 0;
}

int string_clone(struct string *dest, struct string *src) {
    return string_make(dest, src->data);
}

int string_append(struct string *dest, struct string *src) {
    int len = dest->length + src->length;
    char *tmp = realloc(dest->data, len + 1);
    if (tmp == NULL) {
        return -1;                           /* dest est inchangée */
    }
    memcpy(tmp + dest->length, src->data, src->length + 1);
    dest->data = tmp;
    dest->length = len;
    return 0;
}

int string_compare(struct string *str1, struct string *str2) {
    return strcmp(str1->data, str2->data);
}

void string_print(struct string *str) {
    printf("%s\n", str->data);
}

`;

ch.intro = `Jusqu'ici, la taille de chaque tableau était fixée **à la compilation**, et les variables locales disparaissaient à la fin de leur fonction. L'**allocation dynamique** réserve de la mémoire **pendant l'exécution**, de la taille voulue, dans une zone appelée le **tas** (*heap*) ; elle existe jusqu'à ce qu'on la **libère** avec \`free\`. C'est un sujet central de l'examen (partie 1 du sujet 2, et tout le sujet « histogramme »). TP partie 7 : exercices 31 à 34, 36 et « chercher l'erreur ». Dans ce chapitre, les tests vérifient aussi la mémoire, **comme valgrind** : aucune fuite, aucun accès invalide.`;

ch.items = [
  {
    id: 'alloc-intro', type: 'lesson', title: 'malloc et free, mot par mot', skills: ['alloc.malloc'],
    body: `\`malloc\` (*memory allocation*, dans \`<stdlib.h>\`) réserve un bloc d'octets sur le tas et renvoie son **adresse** ; on la range dans un pointeur, et on utilise le bloc comme un tableau. \`free\` rend le bloc quand on n'en a plus besoin.`,
    annot: [
      { code: 'int n = 5;', expl: 'La taille peut être une **variable** (lue au clavier, calculée…) : c\'est tout l\'intérêt.' },
      { code: 'int *t = malloc(n * sizeof(int));', expl: 'Réserve la place pour 5 `int` (20 octets) et range l\'adresse du bloc dans `t`.',
        words: [['int *t', 'Un pointeur : il contiendra l\'adresse du premier `int` du bloc.'], ['malloc(…)', 'Renvoie l\'adresse d\'un bloc d\'**octets** non initialisés (type `void *`, converti automatiquement en `int *`), ou **NULL** si la mémoire manque.'], ['n * sizeof(int)', 'malloc compte en **octets** : nombre d\'éléments × taille d\'un élément. Écrire `malloc(5)` ne réserverait que 5 octets, à peine plus d\'un int !']] },
      { code: 'if (t == NULL) {', expl: 'On **vérifie toujours** le résultat : si l\'allocation a échoué, utiliser `t` ferait planter le programme.' },
      { code: '    return EXIT_FAILURE;', expl: 'Traiter le cas d\'erreur : ici on quitte avec un code d\'échec (dans une fonction, on renverrait NULL ou un code d\'erreur).' },
      { code: '}', expl: '' },
      { code: 't[2] = 42;', expl: 'Le bloc s\'utilise exactement comme un tableau : `t[i]` ≡ `*(t + i)`. Ses valeurs sont **indéterminées** tant qu\'on ne les a pas écrites.' },
      { code: 'free(t);', expl: 'Rend le bloc au système. Après ça, `t` contient toujours l\'adresse… d\'une zone qui ne nous appartient plus : ne plus l\'utiliser.',
        words: [['free', 'Chaque `malloc` doit avoir **exactement un** `free`. Oublier → **fuite mémoire** ; deux fois → plantage (« double free detected »).']] },
      { code: 't = NULL;', expl: 'Bonne habitude : un pointeur libéré est remis à NULL (un `free(NULL)` ne fait rien, et un accès par erreur plante immédiatement au lieu de corrompre la mémoire).' }
    ],
    after: `## Pile ou tas ?

| | Variable locale (pile) | Bloc alloué (tas) |
|---|---|---|
| Taille | fixée à la compilation | choisie à l'exécution |
| Durée de vie | jusqu'à la fin du bloc \`{ }\` | jusqu'au \`free\` |
| Libération | automatique | **manuelle** (\`free\`) |
| Peut être renvoyé par une fonction | **non** (\`return t;\` d'un tableau local : interdit) | **oui** (on renvoie l'adresse) |

## L'idiome sizeof(*p)

\`\`\`c
double *d = malloc(n * sizeof(*d));     /* sizeof(*d) = sizeof(double) */
\`\`\`

Si on change le type de \`d\`, la taille suit automatiquement.

> [!examen]
> Les trois points notés à chaque allocation : **la bonne taille** (\`n * sizeof(type)\`), **le test de NULL** (« traiter les cas d'erreur »), **le free** (« attention à bien libérer la mémoire avant de quitter »). Dans le terminal du site, \`valgrind ./main\` détecte les fuites et les accès invalides.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *t = malloc(n * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        t[i] = i * i;
    }
    printf("t = %p, t[2] = %d\n", (void *) t, t[2]);
    free(t);
    t = NULL;
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-qcm-malloc', type: 'qcm', title: 'Allouer correctement', skills: ['alloc.malloc'],
    q: 'On veut un tableau dynamique de `n` valeurs `double`. Quelles écritures sont correctes ?',
    choices: [
      { t: '`double *t = malloc(n);`', why: '`n` **octets** seulement : il en faut `n * 8`. Écrire au-delà est un débordement (valgrind : « Invalid write of size 8 »).' },
      { t: '`double *t = malloc(n * sizeof(double));`', ok: true, why: 'Nombre d\'éléments × taille d\'un élément.' },
      { t: '`double *t = malloc(n * sizeof(*t));`', ok: true, why: '`*t` est un `double` : même taille, et ça reste juste si on change le type de `t`.' },
      { t: '`double *t = malloc(n * sizeof(t));`', why: '`sizeof(t)` est la taille du **pointeur** (8). Ici ça tombe juste par hasard (un double fait aussi 8 octets), mais avec un `int *` ou un `char *` ce serait faux.' },
      { t: '`double *t = calloc(n, sizeof(double));`', ok: true, why: '`calloc(nombre, taille)` alloue **et met tout à zéro**.' }
    ]
  },
  {
    id: 'alloc-tp-ex31', type: 'code', title: 'TP exercice 31 : un tableau initialisé', skills: ['alloc.malloc', 'fn.functions'],
    q: `**Exercice 31 du TP.** Écrire une fonction \`int *create_array(int length, int default_value)\` prenant un entier positif \`length\` et un entier \`default_value\`. La fonction alloue un tableau de \`length\` éléments initialisés avec la valeur par défaut. **Traiter les cas d'erreur** (longueur ≤ 0, échec de malloc) en renvoyant \`NULL\`. Renvoyer le tableau.

Le \`main\` de test est fourni. Les tests vérifient aussi qu'il n'y a **aucune fuite** (le \`main\` libère ce qu'il reçoit).`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int *create_array(int length, int default_value) {
    // À compléter
    return NULL;
}

` + ARR_MAIN,
    tests: [{ name: 'main', out: '7 7 7 7 7 \n-1 -1 -1\nlongueur 0 : NULL\nlongueur -4 : NULL\n' }],
    noWarnings: true, memcheck: true,
    hints: ['Cas d\'erreur d\'abord : `if (length <= 0) return NULL;`', '`int *t = malloc(length * sizeof(int)); if (t == NULL) return NULL;`', 'Puis une boucle qui met `default_value` dans chaque case, et `return t;`. Surtout **pas** de `free(t)` ici : c\'est l\'appelant qui libérera.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int *create_array(int length, int default_value) {
    if (length <= 0) {
        return NULL;
    }
    int *t = malloc(length * sizeof(int));
    if (t == NULL) {
        return NULL;
    }
    for (int i = 0; i < length; i++) {
        t[i] = default_value;
    }
    return t;
}

` + ARR_MAIN,
    after: `> [!retenir]
> Une fonction peut **renvoyer** un bloc alloué (contrairement à un tableau local) : il survit à la fonction. La responsabilité du \`free\` passe alors à l'appelant : dis-le dans le commentaire de la fonction.`
  },
  {
    id: 'alloc-realloc', type: 'lesson', title: 'calloc, realloc, et les pièges de free', skills: ['alloc.malloc', 'alloc.errors'],
    body: `## calloc : allouer à zéro

\`\`\`c
int *t = calloc(n, sizeof(int));    /* n éléments, tous à 0 (malloc ne garantit rien) */
\`\`\`

## realloc : changer la taille d'un bloc

\`realloc(p, nouvelle_taille)\` renvoie l'adresse d'un bloc de la nouvelle taille qui **contient les anciennes données** (jusqu'à la plus petite des deux tailles). Le bloc peut avoir **déménagé** : l'ancienne adresse n'est alors plus valide (realloc a fait le \`free\` lui-même).

\`\`\`c
double *tmp = realloc(tab, 8 * sizeof(double));   /* doubler : 4 → 8 éléments */
if (tmp == NULL) {
    free(tab);              /* échec : tab est TOUJOURS alloué, il faut le libérer */
    return EXIT_FAILURE;
}
tab = tmp;                  /* succès : on ne garde que la nouvelle adresse */
\`\`\`

> [!attention]
> \`tab = realloc(tab, …);\` est un piège classique : en cas d'échec, realloc renvoie NULL **sans libérer** l'ancien bloc… dont on vient de perdre l'adresse : fuite mémoire. Toujours passer par une variable temporaire.

Cas particuliers : \`realloc(NULL, taille)\` ≡ \`malloc(taille)\` (pratique pour un tableau qui part de vide).

## Les erreurs mémoire classiques

| Erreur | Exemple | Conséquence |
|---|---|---|
| Fuite | \`malloc\` sans \`free\`, ou pointeur écrasé avant le \`free\` | mémoire perdue (valgrind : « definitely lost ») |
| Double free | \`free(p); free(p);\` | « free(): double free detected in tcache 2 », Aborted |
| Utilisation après free | \`free(p); printf("%d", p[0]);\` | valeur au hasard, corruption (« Invalid read ») |
| Débordement | \`malloc(strlen(s))\` puis \`strcpy\` (le \`'\\0'\` déborde) | corruption du tas (« Invalid write ») |
| Mauvaise taille | \`malloc(n)\` au lieu de \`malloc(n * sizeof(int))\` | débordement |
| free d'autre chose | \`free(&x)\`, \`free(t + 1)\` | « free(): invalid pointer », Aborted |

> [!astuce]
> Dans le terminal : \`valgrind ./main\` lance le programme et affiche à la fin un résumé (« HEAP SUMMARY ») : nombre d'allocations, de libérations, et les fuites avec la ligne du \`malloc\` responsable.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    double *tab = malloc(4 * sizeof(double));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < 4; i++) {
        tab[i] = i + 0.5;
    }
    printf("avant : %p\n", (void *) tab);
    double *tmp = realloc(tab, 8 * sizeof(double));
    if (tmp == NULL) {
        free(tab);
        return EXIT_FAILURE;
    }
    tab = tmp;
    printf("après : %p, tab[3] = %.1f\n", (void *) tab, tab[3]);
    free(tab);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-exam-ex1', type: 'code', title: 'Annale : malloc puis realloc (4 → 8 doubles)', skills: ['alloc.malloc'],
    q: `**Sujet 2, exercice 1.** Écrire une fonction \`main\` dans laquelle vous :

- créerez une variable locale \`tab\` initialisée avec une allocation dynamique de **4 nombres réels** (de type \`double\`) et traiterez le cas d'erreur en retournant \`EXIT_FAILURE\` ;
- puis vous **doublerez** la taille de cette allocation à l'aide de \`realloc\` et traiterez les cas d'erreur de la même façon.

Attention à bien libérer la mémoire avant de quitter la fonction \`main\`.

*Pour que les tests puissent vérifier ton programme : après le realloc, remplis les 8 cases avec \`i * 1.5\` et affiche-les avec \`"%.1f "\`, puis un saut de ligne.*`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{

    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'affichage et mémoire', out: '0.0 1.5 3.0 4.5 6.0 7.5 9.0 10.5 \n' }],
    noWarnings: true, memcheck: true,
    must: [['malloc\\s*\\(\\s*4\\s*\\*\\s*sizeof\\s*\\(\\s*(double|\\*\\s*tab)\\s*\\)\\s*\\)', 'Alloue 4 doubles : `malloc(4 * sizeof(double))`.'], ['realloc\\s*\\(\\s*tab\\s*,', 'Agrandis avec `realloc(tab, …)`.'], ['EXIT_FAILURE', 'Traite les cas d\'erreur avec `return EXIT_FAILURE;`.'], ['(?<![\\s\\S])(?![\\s\\S]*\\btab\\s*=\\s*realloc)', 'Piège : `tab = realloc(tab, …)` perd l\'ancien bloc si realloc échoue (fuite). Passe par une variable temporaire.']],
    hints: ['`double *tab = malloc(4 * sizeof(double)); if (tab == NULL) { return EXIT_FAILURE; }`', '`double *tmp = realloc(tab, 8 * sizeof(double));` : si `tmp == NULL`, il faut `free(tab);` avant `return EXIT_FAILURE;`.', 'Sinon `tab = tmp;`, la boucle de remplissage et d\'affichage, puis `free(tab);` avant `return EXIT_SUCCESS;`.'],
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
        tab[i] = i * 1.5;
        printf("%.1f ", tab[i]);
    }
    printf("\n");

    free(tab);
    return EXIT_SUCCESS;
}
`,
    after: `> [!examen]
> Le \`free(tab)\` dans le cas d'échec de realloc est le point que la plupart des copies oublient. Et un seul \`free\` à la fin : après \`tab = tmp\`, \`tab\` et \`tmp\` désignent le **même** bloc (les libérer tous les deux = double free).`
  },
  {
    id: 'alloc-exam-ex2', type: 'code', title: 'Annale : un tableau dynamique de structures', skills: ['alloc.malloc', 'struct.basics'],
    q: `**Sujet 2, exercice 2** (pas de gestion des erreurs pour cet exercice).

- Déclarer une structure \`dummy\` composée de deux champs : \`a\` de type \`int\` et \`b\` de type \`float\`.
- Écrire une fonction \`main\` qui alloue dynamiquement un tableau \`tab\` de **5 éléments** de type \`struct dummy\`.
- Écrire les instructions nécessaires afin d'assigner une valeur de type \`dummy\` (\`a = 5\` et \`b = 3.14\`) à la **dernière position** de \`tab\`.

Attention à bien libérer la mémoire avant de quitter la fonction \`main\`.

*Pour les tests : affiche ensuite \`tab[4] : a = 5, b = 3.14\` (format \`%d\` et \`%.2f\`).*`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

`,
    tests: [{ name: 'affichage et mémoire', out: 'tab[4] : a = 5, b = 3.14\n' }],
    noWarnings: true, memcheck: true,
    must: [['struct\\s+dummy\\s*\\{', 'Déclare `struct dummy { int a; float b; };`.'], ['malloc\\s*\\(\\s*5\\s*\\*\\s*sizeof\\s*\\(\\s*(struct\\s+dummy|\\*\\s*tab)\\s*\\)\\s*\\)', 'Alloue 5 structures : `malloc(5 * sizeof(struct dummy))`.']],
    hints: ['`struct dummy *tab = malloc(5 * sizeof(struct dummy));`', 'La dernière position est `tab[4]` : `tab[4].a = 5; tab[4].b = 3.14;` (ou `tab[4] = (struct dummy){5, 3.14};`).', 'Puis l\'affichage et `free(tab);`.'],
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
    printf("tab[4] : a = %d, b = %.2f\n", tab[4].a, tab[4].b);
    free(tab);
    return EXIT_SUCCESS;
}
`,
    after: `> [!retenir]
> \`tab[4]\` est une **structure** (pas un pointeur) : on utilise le point, \`tab[4].a\`. La notation flèche marche aussi en passant par l'adresse : \`(tab + 4)->a\`. Avec un \`float\`, 3.14 est arrondi (\`3.1400001…\`), d'où l'affichage avec \`%.2f\`.`
  },
  {
    id: 'alloc-exam-ex3', type: 'code', title: 'Annale : my_realloc sans fuite', skills: ['alloc.malloc', 'alloc.errors', 'ptr.params'],
    q: `**Sujet 2, exercice 3.** Écrire une fonction \`my_realloc\` « enveloppant » \`realloc\`, qui permet d'étendre la zone mémoire pointée par une adresse donnée en argument. On souhaite gérer les cas d'erreur d'allocation (**y compris les fuites mémoire**). L'adresse doit valoir **NULL** en sortie de fonction en cas d'erreur. Le type de retour de la fonction est \`void\`. Le type pointé peut être \`int\`, et la nouvelle taille (en nombre d'\`int\`) est aussi un argument.

Le \`main\` de test est fourni : il provoque aussi un échec de realloc (taille démesurée).`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

// votre fonction my_realloc

` + MYREALLOC_MAIN,
    tests: [{ name: 'main', out: '10 20 30 40 50 \naprès l\'échec : NULL\n' }],
    noWarnings: true, memcheck: true,
    must: [['void\\s+my_realloc\\s*\\(\\s*int\\s*\\*\\s*\\*\\s*\\w+\\s*,', 'Pour que l\'adresse de l\'appelant puisse devenir NULL (ou changer), la fonction doit recevoir **l\'adresse du pointeur** : `void my_realloc(int **ptr, int new_length)`.']],
    hints: ['Le `main` appelle `my_realloc(&p, 5)` : le premier paramètre est un `int **`. `*ptr` est le pointeur de l\'appelant.', '`int *tmp = realloc(*ptr, new_length * sizeof(int));`', 'Si `tmp == NULL` : `free(*ptr); *ptr = NULL;` (sinon fuite). Sinon : `*ptr = tmp;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

void my_realloc(int **ptr, int new_length) {
    int *tmp = realloc(*ptr, new_length * sizeof(int));
    if (tmp == NULL) {
        free(*ptr);          /* l'ancien bloc est toujours alloué : on le libère */
        *ptr = NULL;         /* l'appelant voit l'erreur */
        return;
    }
    *ptr = tmp;
}

` + MYREALLOC_MAIN,
    after: `> [!examen]
> Les trois idées de l'exercice : un **pointeur de pointeur** (pour modifier l'adresse de l'appelant), une **variable temporaire** pour le résultat de realloc, et le **free** de l'ancien bloc en cas d'échec. Remarque : \`new_length * sizeof(int)\` est calculé en \`size_t\` (non signé, 64 bits) : pas de dépassement pour 1 000 000 000.`
  },
  {
    id: 'alloc-tp-ex32', type: 'code', title: 'TP exercice 32 : un tableau 2D dynamique', skills: ['alloc.malloc', 'arr.2d', 'alloc.errors'],
    q: `**Exercice 32 du TP.** Écrire une fonction \`int **alloc_2d(int X, int Y)\` prenant deux entiers positifs X et Y, qui alloue un tableau à 2 dimensions (**X colonnes** et **Y lignes**), utilisable avec \`tab[y][x]\`. Traiter les cas d'erreur (tailles ≤ 0, échec d'une allocation : dans ce cas, libérer ce qui a déjà été alloué et renvoyer NULL). Renvoyer le tableau.

Écrire aussi \`void free_2d(int **tab, int Y)\` qui libère tout.

Principe : un tableau de Y **pointeurs** (un par ligne), puis Y blocs de X entiers.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int **alloc_2d(int X, int Y) {
    // À compléter
    return NULL;
}

void free_2d(int **tab, int Y) {
    // À compléter
}

` + T2D_MAIN,
    tests: [{ name: 'main', out: '  0  1  2  3\n 10 11 12 13\n 20 21 22 23\ntailles invalides : NULL\n' }],
    noWarnings: true, memcheck: true,
    hints: ['`int **tab = malloc(Y * sizeof(int *));` : Y cases, chacune contiendra l\'adresse d\'une ligne (attention : `sizeof(int *)`, pas `sizeof(int)`).', 'Puis `for (int y = 0; y < Y; y++) { tab[y] = malloc(X * sizeof(int)); … }`. Si une allocation échoue, libère les lignes 0 à y − 1 **et** `tab`, puis `return NULL;`.', '`free_2d` : libère chaque ligne `tab[y]`, puis `tab` lui-même (dans cet ordre : après `free(tab)`, on ne peut plus lire `tab[y]`).'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int **alloc_2d(int X, int Y) {
    if (X <= 0 || Y <= 0) {
        return NULL;
    }
    int **tab = malloc(Y * sizeof(int *));
    if (tab == NULL) {
        return NULL;
    }
    for (int y = 0; y < Y; y++) {
        tab[y] = malloc(X * sizeof(int));
        if (tab[y] == NULL) {
            for (int k = 0; k < y; k++) {
                free(tab[k]);
            }
            free(tab);
            return NULL;
        }
    }
    return tab;
}

void free_2d(int **tab, int Y) {
    for (int y = 0; y < Y; y++) {
        free(tab[y]);
    }
    free(tab);
}

` + T2D_MAIN,
    after: `> [!retenir]
> \`tab\` est un \`int **\` : \`tab[y]\` est un \`int *\` (l'adresse de la ligne y), et \`tab[y][x]\` l'entier. Les lignes ne sont **pas** contiguës en mémoire (contrairement à \`int t[3][4]\`). L'exercice 37 du TP (difficile) demande de tout faire avec **un seul** malloc : les Y pointeurs au début du bloc, puis les données, chaque pointeur visant le début de sa ligne.`
  },
  {
    id: 'alloc-bug-fuite', type: 'bug', title: 'Chercher l\'erreur : la fuite dans la boucle', skills: ['alloc.errors'],
    q: `*(Les fichiers \`allocation_error_X.c\` de Moodle ne sont pas dans le dépôt : ces chasses au bug reprennent les erreurs classiques qu'ils illustrent.)*

Ce programme affiche correctement les carrés, mais les tests échouent : il **fuit**. Lance \`valgrind ./main\` dans le terminal pour voir le rapport, puis corrige.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int *carres(int n) {
    int *t = malloc(n * sizeof(int));
    if (t == NULL) {
        return NULL;
    }
    for (int i = 0; i < n; i++) {
        t[i] = i * i;
    }
    return t;
}

int main(void)
{
    for (int n = 1; n <= 4; n++) {
        int *t = carres(n);
        if (t == NULL) {
            return EXIT_FAILURE;
        }
        printf("%d\n", t[n - 1]);
    }
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'affichage et mémoire', out: '0\n1\n4\n9\n' }],
    noWarnings: true, memcheck: true,
    hints: ['valgrind dit « 40 bytes in 4 blocks are definitely lost » : 4 blocs alloués par `carres`, jamais libérés.', 'Chaque tour de boucle reçoit un **nouveau** bloc : il faut le libérer à la fin du tour, `free(t);` après le printf.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int *carres(int n) {
    int *t = malloc(n * sizeof(int));
    if (t == NULL) {
        return NULL;
    }
    for (int i = 0; i < n; i++) {
        t[i] = i * i;
    }
    return t;
}

int main(void)
{
    for (int n = 1; n <= 4; n++) {
        int *t = carres(n);
        if (t == NULL) {
            return EXIT_FAILURE;
        }
        printf("%d\n", t[n - 1]);
        free(t);
    }
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-bug-copie', type: 'bug', title: 'Chercher l\'erreur : une copie trop courte', skills: ['alloc.errors', 'str.lib'],
    q: `\`dupliquer\` doit renvoyer une **copie** de la chaîne reçue, allouée dynamiquement (c'est ce que fait la fonction \`strdup\`). L'affichage semble correct, mais les tests mémoire échouent. Trouve l'erreur (indice : compte les octets).`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

char *dupliquer(char *s) {
    char *copie = malloc(strlen(s));
    if (copie == NULL) {
        return NULL;
    }
    strcpy(copie, s);
    return copie;
}

int main(void)
{
    char *a = dupliquer("Polytech");
    char *b = dupliquer("C");
    if (a == NULL || b == NULL) {
        return EXIT_FAILURE;
    }
    printf("%s %s\n", a, b);
    free(a);
    free(b);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'affichage et mémoire', out: 'Polytech C\n' }],
    noWarnings: true, memcheck: true,
    hints: ['`strlen("Polytech")` vaut 8. Combien d\'octets `strcpy` écrit-il ?', '`strcpy` copie aussi le `\'\\0\'` : 9 octets dans un bloc de 8. Il faut `malloc(strlen(s) + 1)`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

char *dupliquer(char *s) {
    char *copie = malloc(strlen(s) + 1);
    if (copie == NULL) {
        return NULL;
    }
    strcpy(copie, s);
    return copie;
}

int main(void)
{
    char *a = dupliquer("Polytech");
    char *b = dupliquer("C");
    if (a == NULL || b == NULL) {
        return EXIT_FAILURE;
    }
    printf("%s %s\n", a, b);
    free(a);
    free(b);
    return EXIT_SUCCESS;
}
`,
    after: `> [!attention]
> Ce bug ne se voit **pas** à l'affichage : l'octet en trop tombe dans l'espace libre qui suit le bloc (les blocs du tas sont arrondis à 16 octets). Le programme « marche »… jusqu'au jour où il corrompt un autre bloc. D'où l'intérêt de valgrind.`
  },
  {
    id: 'alloc-bug-apresfree', type: 'bug', title: 'Chercher l\'erreur : utilisé après free', skills: ['alloc.errors'],
    q: `Ce programme calcule la moyenne de notes lues au clavier (d'abord leur nombre, puis les notes). Pour \`3\` puis \`12 15 9\`, il doit afficher \`moyenne = 12.00\` puis \`max = 15\`. Le résultat est faux ou change d'une exécution à l'autre. Corrige-le.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n;
    if (scanf("%d", &n) != 1 || n <= 0) {
        return EXIT_FAILURE;
    }
    int *notes = malloc(n * sizeof(int));
    if (notes == NULL) {
        return EXIT_FAILURE;
    }
    int somme = 0;
    for (int i = 0; i < n; i++) {
        scanf("%d", &notes[i]);
        somme += notes[i];
    }
    printf("moyenne = %.2f\n", (double) somme / n);
    free(notes);

    int max = notes[0];
    for (int i = 1; i < n; i++) {
        if (notes[i] > max) {
            max = notes[i];
        }
    }
    printf("max = %d\n", max);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: '3 notes', stdin: '3\n12 15 9\n', out: 'moyenne = 12.00\nmax = 15\n' }, { name: '5 notes', stdin: '5\n8 19 11 4 13\n', out: 'moyenne = 11.00\nmax = 19\n' }],
    noWarnings: true, memcheck: true,
    hints: ['À quel moment le bloc `notes` est-il libéré ? Est-il encore utilisé après ?', 'Après `free(notes)`, la zone peut être réutilisée (ici par le tampon de printf) : lire `notes[0]` est une **utilisation après libération**. Déplace le `free(notes);` juste avant le `return EXIT_SUCCESS;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n;
    if (scanf("%d", &n) != 1 || n <= 0) {
        return EXIT_FAILURE;
    }
    int *notes = malloc(n * sizeof(int));
    if (notes == NULL) {
        return EXIT_FAILURE;
    }
    int somme = 0;
    for (int i = 0; i < n; i++) {
        scanf("%d", &notes[i]);
        somme += notes[i];
    }
    printf("moyenne = %.2f\n", (double) somme / n);

    int max = notes[0];
    for (int i = 1; i < n; i++) {
        if (notes[i] > max) {
            max = notes[i];
        }
    }
    printf("max = %d\n", max);
    free(notes);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-bug-double', type: 'bug', title: 'Chercher l\'erreur : libéré deux fois', skills: ['alloc.errors', 'alloc.malloc'],
    q: `Ce programme agrandit un tableau avec realloc. Il affiche les bonnes valeurs, puis s'arrête avec \`free(): double free detected in tcache 2\` et \`Aborted (core dumped)\`. Corrige-le.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int *t = malloc(2 * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    t[0] = 1;
    t[1] = 2;
    int *plus = realloc(t, 100 * sizeof(int));
    if (plus == NULL) {
        free(t);
        return EXIT_FAILURE;
    }
    for (int i = 2; i < 100; i++) {
        plus[i] = plus[i - 1] + plus[i - 2];
    }
    printf("%d %d %d\n", plus[0], plus[10], plus[20]);
    free(plus);
    free(t);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'affichage et mémoire', out: '1 144 17711\n' }],
    noWarnings: true, memcheck: true,
    hints: ['Après un realloc réussi, combien de blocs existent ? `t` et `plus` désignent-ils des blocs différents ?', 'Quand realloc réussit, l\'ancien bloc a **déjà** été libéré (ou c\'est le même bloc, agrandi) : `t` n\'est plus valide. Il ne faut libérer que `plus` : supprime `free(t);` à la fin.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int *t = malloc(2 * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    t[0] = 1;
    t[1] = 2;
    int *plus = realloc(t, 100 * sizeof(int));
    if (plus == NULL) {
        free(t);
        return EXIT_FAILURE;
    }
    for (int i = 2; i < 100; i++) {
        plus[i] = plus[i - 1] + plus[i - 2];
    }
    printf("%d %d %d\n", plus[0], plus[10], plus[20]);
    free(plus);
    return EXIT_SUCCESS;
}
`,
    after: `> [!retenir]
> Un \`free\` par **bloc**, pas par pointeur. Après \`t2 = realloc(t, …)\` réussi, il n'y a plus qu'un bloc, celui de \`t2\` ; après \`q = p;\`, \`p\` et \`q\` désignent le même bloc : un seul \`free\`.`
  },
  {
    id: 'alloc-qcm-local', type: 'qcm', title: 'Renvoyer un tableau', skills: ['alloc.malloc', 'alloc.errors'],
    q: 'Quelles fonctions renvoient correctement un tableau de `n` entiers que l\'appelant pourra utiliser ?',
    choices: [
      { t: '`int *f(int n) { int t[n]; …; return t; }`', why: '`t` est un tableau **local** : il disparaît au `return`. gcc avertit « function returns address of local variable » et renvoie même NULL.' },
      { t: '`int *f(int n) { int *t = malloc(n * sizeof(int)); …; return t; }`', ok: true, why: 'Le bloc du tas survit à la fonction. L\'appelant devra faire `free`.' },
      { t: '`int *f(int n) { int *t = malloc(n * sizeof(int)); …; free(t); return t; }`', why: 'Le bloc est libéré **avant** d\'être renvoyé : l\'appelant reçoit une adresse invalide (utilisation après free).' },
      { t: '`void f(int n, int **res) { *res = malloc(n * sizeof(int)); … }`', ok: true, why: 'Variante avec un paramètre de sortie (`f(n, &t);`) : pratique quand la valeur de retour sert déjà à un code d\'erreur.' }
    ]
  },
  {
    id: 'alloc-vector', type: 'lesson', title: 'Un tableau dynamique (Vector) et la gestion des erreurs', skills: ['alloc.malloc', 'struct.basics'],
    body: `Les exercices 33 (Vector) et 34 (Stack) du TP demandent d'écrire une **structure de données** et ses fonctions. Le principe du tableau dynamique (la \`list\` de Python) :

\`\`\`c
struct Vector {
    int *data;      /* bloc alloué                         */
    int length;     /* nombre d'éléments utilisés           */
    int capacity;   /* nombre d'éléments que le bloc contient */
};
\`\`\`

- Ajouter : si \`length == capacity\`, on agrandit le bloc avec \`realloc\` en **doublant** la capacité (agrandir d'une case à chaque ajout copierait tout le tableau à chaque fois) ; puis \`data[length++] = x\`.
- Insérer à l'indice i : décaler \`data[i..length-1]\` d'une case vers la droite (en partant de la fin !), puis écrire en \`data[i]\`.
- Supprimer à l'indice i : décaler la suite vers la gauche, \`length--\`.

## Les erreurs « sans renvoyer une structure »

\`vector_get(v, 42)\` : que renvoyer si l'indice n'existe pas ? Toute valeur \`int\` pourrait être un élément valide. La solution demandée : la fonction **renvoie un code d'erreur** et range le résultat à une adresse donnée en paramètre (comme \`scanf\`) :

\`\`\`c
#define OK 0
#define ERR_ALLOC 1
#define ERR_INDEX 2

int vector_get(struct Vector *v, int i, int *out);   /* renvoie OK ou ERR_INDEX */

int x;
if (vector_get(&v, 3, &x) == OK) {
    printf("%d\\n", x);
}
\`\`\`

> [!retenir]
> « Quelles fonctions sont susceptibles de générer des erreurs ? » (question du TP) : celles qui **allouent** (push, insert : échec de realloc) et celles qui reçoivent un **indice** (get, pop, insert). \`length\`, \`clear\` et \`free\` ne peuvent pas échouer.`
  },
  {
    id: 'alloc-tp-ex33', type: 'code', title: 'TP exercice 33 : Vector', skills: ['alloc.malloc', 'struct.basics', 'ptr.params', 'arr.algo'],
    q: `**Exercice 33 du TP** (tableau dynamique). Les codes d'erreur et la structure sont fournis. Complète les fonctions \`vector_init\`, \`vector_length\`, \`vector_push_back\`, \`vector_insert\` (push_front = insert à l'indice 0), \`vector_get\`, \`vector_pop\`, \`vector_clear\` et \`vector_free\`, en suivant les commentaires.

Le programme de test est fourni à la fin. Mémoire vérifiée (aucune fuite, aucun accès hors du bloc).`,
    file: 'vector.c',
    starter: VEC_HEAD + VEC_STUBS + VEC_MAIN,
    tests: [{ name: 'programme de test', out: VEC_OUT }],
    noWarnings: true, memcheck: true,
    hints: ['`vector_init` : `data = NULL`, `length = 0`, `capacity = 0`. `vector_free` : `free(v->data)` puis remise à zéro.', 'Pour ajouter (push_back ou insert), si `v->length == v->capacity`, agrandis : nouvelle capacité = 4 si elle était 0, sinon le double ; `int *tmp = realloc(v->data, new_cap * sizeof(int));` (realloc(NULL, …) se comporte comme malloc). Si `tmp == NULL`, renvoie `ERR_ALLOC` sans rien changer.', '`vector_insert` : vérifie `0 <= i <= length`, agrandis si besoin, décale `for (k = length; k > i; k--) data[k] = data[k - 1];`, puis `data[i] = x; length++;`. `vector_push_back(v, x)` peut simplement appeler `vector_insert(v, v->length, x)`.'],
    solution: VEC_HEAD + VEC_SOL + VEC_MAIN,
    solExpl: '`static` devant `vector_grow` indique une fonction « interne » au fichier (non visible depuis les autres fichiers, chapitre 13). Les décalages se font dans le bon sens : vers la droite en partant de la fin (sinon on écrase les valeurs avant de les copier), vers la gauche en partant de l\'indice supprimé.'
  },
  {
    id: 'alloc-tp-ex36', type: 'code', title: 'TP exercice 36 : une structure string', skills: ['alloc.malloc', 'str.lib', 'struct.basics'],
    q: `**Exercice 36 du TP.** Une structure \`string\` gère dynamiquement le texte d'une chaîne. Implémenter :

1. \`int string_make(struct string *str, char *s)\` : initialise une instance à partir d'une chaîne C classique. Attention à bien allouer la mémoire et à copier le contenu.
2. \`void string_destroy(struct string *str)\` : libère la mémoire.
3. \`int string_clone(struct string *dest, struct string *src)\` : clone \`src\` dans \`dest\` (modifier le clone ne doit pas modifier l'original).
4. \`int string_append(struct string *dest, struct string *src)\` : concatène \`src\` à la fin de \`dest\`, en réallouant.
5. \`int string_compare(struct string *str1, struct string *str2)\` : comme \`strcmp\`.
6. \`void string_print(struct string *str)\` : affiche la chaîne (et un saut de ligne).

Les fonctions qui allouent renvoient 0 si tout va bien, -1 en cas d'échec d'allocation.`,
    file: 'string.c',
    starter: STR_HEAD + STR_STUBS + STR_MAIN,
    tests: [{ name: 'programme de test', out: STR_OUT }],
    noWarnings: true, memcheck: true,
    hints: ['`string_make` : `str->length = strlen(s); str->data = malloc(str->length + 1);` (le + 1 pour le `\'\\0\'`), test de NULL, puis `strcpy(str->data, s);`.', '`string_clone` : il faut un **nouveau** bloc (`dest->data = src->data` partagerait le même texte : modifier le clone modifierait l\'original, et les deux `destroy` feraient un double free). Le plus simple : `return string_make(dest, src->data);`.', '`string_append` : `char *tmp = realloc(dest->data, dest->length + src->length + 1);`, puis copie `src->data` à partir de `tmp + dest->length` (strcpy ou memcpy avec le `\'\\0\'`), et mets à jour `data` et `length`.'],
    solution: STR_HEAD + STR_SOL + STR_MAIN,
    solExpl: 'Garder la longueur dans la structure évite de rappeler `strlen` (qui parcourt toute la chaîne) à chaque concaténation. `string_append(&a, &b)` deux fois de suite fonctionne car `b` n\'est pas modifiée ; `string_append(&a, &a)` demanderait plus de précautions (le texte source serait déplacé par realloc).'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.allocation = `## Les fonctions (<stdlib.h>)

\`\`\`c
T *p = malloc(n * sizeof(T));        /* n éléments, NON initialisés ; NULL si échec */
T *p = calloc(n, sizeof(T));         /* n éléments à 0 */
T *tmp = realloc(p, m * sizeof(T));  /* nouvelle taille, données conservées, peut déménager */
free(p);  p = NULL;                  /* un free par bloc ; free(NULL) ne fait rien */
\`\`\`

## Le squelette à écrire à chaque fois

\`\`\`c
double *tab = malloc(4 * sizeof(double));
if (tab == NULL) {
    return EXIT_FAILURE;
}
double *tmp = realloc(tab, 8 * sizeof(double));
if (tmp == NULL) {
    free(tab);                  /* l'ancien bloc existe toujours */
    return EXIT_FAILURE;
}
tab = tmp;
...
free(tab);
\`\`\`

- Jamais \`p = realloc(p, …)\` (fuite si échec).
- Chaîne : \`malloc(strlen(s) + 1)\`.
- Tableau de structures : \`struct dummy *t = malloc(5 * sizeof(struct dummy)); t[4].a = 5;\`
- Une fonction peut renvoyer un bloc alloué (pas un tableau local) ; l'appelant fait le free.
- Modifier le pointeur de l'appelant : \`void f(int **p) { … *p = tmp; }\`, appel \`f(&p)\`.

## 2D dynamique

\`\`\`c
int **t = malloc(Y * sizeof(int *));
for (y = 0; y < Y; y++) t[y] = malloc(X * sizeof(int));     /* + gestion d'erreur */
...
for (y = 0; y < Y; y++) free(t[y]);
free(t);
\`\`\`

## Erreurs (valgrind)

Fuite (definitely lost) · double free (Aborted) · utilisation après free (Invalid read) · débordement (Invalid write) · free d'une adresse non allouée (invalid pointer).

## Codes d'erreur sans renvoyer de structure

\`int get(struct Vector *v, int i, int *out)\` : renvoie OK / ERR_INDEX, résultat dans \`*out\`.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
