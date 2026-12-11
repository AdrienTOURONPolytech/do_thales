/* Révisions C : chapitre 10 — Allocation dynamique (cours « Allocation dynamique & Casting »,
   TP exercices 31 à 42, examen 2 exercices 1 à 3). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'allocation');

/* ---------- programmes réutilisés ---------- */

const MALLOC_BASE = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *tab = malloc(n * sizeof(int));
    if (tab == NULL) {
        printf("Erreur d'allocation\n");
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        tab[i] = 10 * i;
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    free(tab);
    tab = NULL;
    return EXIT_SUCCESS;
}
`;

// exemple complet du cours (diapo « Ce code présente des problèmes ») et sa version corrigée
const COURS_BUG = String.raw`#include <stdlib.h>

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
    // free memory
    free(array_1);
    free(array_2);
    return EXIT_SUCCESS;
}
`;
const COURS_OK = String.raw`#include <stdlib.h>

int main(void) {

    short *array_1 = (short *) malloc(2* sizeof(short));
    // Check each allocation separately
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

    free(array_1);
    free(array_2);
    return EXIT_SUCCESS;
}
`;

// TP « Chercher l'erreur » : fichiers recréés d'après les corrigés du prof
const ERR1 = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *tab = malloc(n * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i <= n; i++) {
        tab[i] = i * i;
    }
    int somme = 0;
    for (int i = 0; i <= n; i++) {
        somme += tab[i];
    }
    printf("somme = %d\n", somme);
    free(tab);
    return EXIT_SUCCESS;
}
`;
const ERR2 = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void)
{
    char *noms[] = {"Ada", "Alan", "Grace"};
    for (int i = 0; i < 3; i++) {
        char *copie = malloc(strlen(noms[i]) + 1);
        if (copie == NULL) {
            return EXIT_FAILURE;
        }
        strcpy(copie, noms[i]);
        copie[0] = copie[0] - 'A' + 'a';   /* 1re lettre en minuscule */
        printf("%s\n", copie);
    }
    return EXIT_SUCCESS;
}
`;
const ERR3 = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int taille = 3;
    int *p = malloc(taille * sizeof(int));
    if (p == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < taille; i++) {
        p[i] = i + 1;
    }
    taille = 2 * taille;
    p = realloc(p, taille * sizeof(int));
    if (p == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = taille / 2; i < taille; i++) {
        p[i] = 10 * (i + 1);
    }
    for (int i = 0; i < taille; i++) {
        printf("%d ", p[i]);
    }
    printf("\n");
    free(p);
    return EXIT_SUCCESS;
}
`;
const ERR4 = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int *tab = malloc(2 * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    tab[0] = 10;
    tab[1] = 20;
    int *p_second_value = &tab[1];
    int *tmp = realloc(tab, 100 * sizeof(int));
    if (tmp == NULL) {
        free(tab);
        return EXIT_FAILURE;
    }
    tab = tmp;
    *p_second_value = 25;
    printf("%d %d\n", tab[0], tab[1]);
    free(tab);
    return EXIT_SUCCESS;
}
`;
const ERR5 = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int lignes = 3, colonnes = 4;
    int **mat = malloc(lignes * sizeof(int *));
    if (mat == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < lignes; i++) {
        mat[i] = malloc(colonnes * sizeof(int));
        if (mat[i] == NULL) {
            for (int k = 0; k < i; k++) {
                free(mat[k]);
            }
            free(mat);
            return EXIT_FAILURE;
        }
        for (int j = 0; j < colonnes; j++) {
            mat[i][j] = i * colonnes + j;
        }
    }
    for (int i = 0; i < lignes; i++) {
        for (int j = 0; j < colonnes; j++) {
            printf("%3d", mat[i][j]);
        }
        printf("\n");
    }
    free(mat);
    return EXIT_SUCCESS;
}
`;

// exercice valgrind dans le terminal
const NOTES_BUG = String.raw`#include <stdio.h>
#include <stdlib.h>

int *copie_inverse(int *t, int n)
{
    int *r = malloc(n * sizeof(int));
    if (r == NULL) {
        return NULL;
    }
    for (int i = 0; i < n; i++) {
        r[i] = t[n - i];
    }
    return r;
}

int main(void)
{
    int n = 4;
    int *notes = malloc(n * sizeof(int));
    if (notes == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        notes[i] = 12 + 2 * i;
    }
    int *inv = copie_inverse(notes, n);
    if (inv == NULL) {
        free(notes);
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", inv[i]);
    }
    printf("\n");
    free(notes);
    return EXIT_SUCCESS;
}
`;

const VEC_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

#define SIZE_STEP 10

typedef struct {
    int *array;
    int length;
    int capacity;
} Vector;

int vector_len(Vector *vector) {
    return vector->length;
}

void vector_print(Vector *vector) {
    for (int i = 0; i < vector->length; i++) {
        printf("%d ", vector->array[i]);
    }
    printf("\n");
}

void vector_clear(Vector *vector) {
    vector->length = 0;
}
`;
const VEC_MAIN = String.raw`
int main(void)
{
    Vector l;
    int n, val, res;
    if (!vector_init(&l)) {
        printf("init impossible\n");
        return EXIT_FAILURE;
    }
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        if (!vector_push_back(&l, i)) {
            printf("push_back impossible (i = %d)\n", i);
        }
    }
    printf("len: %d capacite: %d\n", vector_len(&l), l.capacity);
    vector_clear(&l);

    vector_push_back(&l, 1);
    vector_print(&l);
    vector_push_back(&l, 2);
    vector_print(&l);
    vector_push_back(&l, 3);
    vector_print(&l);
    vector_push_front(&l, 4);
    vector_print(&l);
    vector_insert(&l, 50, 2);
    vector_print(&l);

    res = vector_pop(&l, &val);
    printf("pop success ?: %d\n", res);
    printf("val= %d\n", val);
    vector_print(&l);
    res = vector_pop_at(&l, 2, &val);
    printf("val= %d\n", val);
    printf("pop success ?: %d\n", res);
    vector_print(&l);

    printf("len: %d\n", vector_len(&l));
    vector_clear(&l);
    res = vector_pop(&l, &val);
    printf("pop success ?: %d\n", res);
    vector_free(&l);
    return 0;
}
`;
const VEC_FUNCS = String.raw`
int vector_init(Vector *vector) {
    vector->array = (int *) malloc(sizeof(int) * SIZE_STEP);
    if (vector->array == NULL) {
        return 0;
    }
    vector->length = 0;
    vector->capacity = SIZE_STEP;
    return 1;
}

int vector_push_back(Vector *vector, int elem) {
    if (vector->length == vector->capacity) {
        int *tmp = (int *) realloc(vector->array, sizeof(int) * (vector->capacity + SIZE_STEP));
        if (tmp == NULL) {
            return 0;
        }
        vector->array = tmp;
        vector->capacity += SIZE_STEP;
    }
    vector->array[vector->length] = elem;
    vector->length += 1;
    return 1;
}

int vector_pop(Vector *vector, int *res_val) {
    if (vector->length == 0) {
        return 0;
    }
    vector->length--;
    *res_val = vector->array[vector->length];
    return 1;
}

int vector_pop_at(Vector *vector, int index, int *res_val) {
    if (index >= vector->length || index < 0) {
        return 0;
    }
    *res_val = vector->array[index];
    vector->length--;
    for (int i = index; i < vector->length; i++) {
        vector->array[i] = vector->array[i + 1];
    }
    return 1;
}

int vector_insert(Vector *vector, int elem, int index) {
    if (index > vector->length || index < 0) {
        return 0;
    }
    if (vector->length == vector->capacity) {
        int *tmp = (int *) realloc(vector->array, sizeof(int) * (vector->capacity + SIZE_STEP));
        if (tmp == NULL) {
            return 0;
        }
        vector->array = tmp;
        vector->capacity += SIZE_STEP;
    }
    for (int i = vector->length - 1; i >= index; i--) {
        vector->array[i + 1] = vector->array[i];
    }
    vector->array[index] = elem;
    vector->length += 1;
    return 1;
}

int vector_push_front(Vector *vector, int elem) {
    return vector_insert(vector, elem, 0);
}

void vector_free(Vector *vector) {
    free(vector->array);
    vector->array = NULL;
    vector->length = 0;
    vector->capacity = 0;
}
`;

const STR_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

/* Structure pour représenter une chaîne de caractères */
struct string {
    char *data;     /* Pointeur vers les données de la chaîne */
    size_t length;  /* Longueur de la chaîne (sans le '\0') */
};
`;
const STR_MAIN = String.raw`
/* signe d'un entier : -1, 0 ou 1 (string_compare peut renvoyer n'importe quel négatif/positif) */
int signe(int x) {
    return (x > 0) - (x < 0);
}

int main(void) {
    struct string s1, s2, s3;

    printf("=== Test complet ===\n");
    string_make(&s1, "Hello");
    string_make(&s2, " World");
    string_clone(&s3, &s1);

    printf("s1: ");
    string_print(&s1);
    printf("\n");
    printf("s2: ");
    string_print(&s2);
    printf("\n");
    printf("s3 (clone de s1): ");
    string_print(&s3);
    printf("\n");
    printf("compare(s1, s3) = %d\n", signe(string_compare(&s1, &s3)));

    /* Modification du clone pour vérifier l'indépendance */
    s3.data[0] = 'Y';
    printf("\nAprès modification de s3:\n");
    printf("s1: ");
    string_print(&s1);
    printf(" (inchangé)\n");
    printf("s3: ");
    string_print(&s3);
    printf(" (modifié)\n");
    printf("compare(s1, s3) = %d\n", signe(string_compare(&s1, &s3)));

    /* Append et comparaison */
    string_append(&s1, &s2);
    printf("\nAprès append(s1, s2):\n");
    printf("s1: ");
    string_print(&s1);
    printf(" (longueur %zu)\n", s1.length);
    printf("compare(s1, s3) = %d\n", signe(string_compare(&s1, &s3)));
    printf("compare(s3, s1) = %d\n", signe(string_compare(&s3, &s1)));

    /* Nettoyage */
    string_destroy(&s1);
    string_destroy(&s2);
    string_destroy(&s3);
    return 0;
}
`;
const STR_FUNCS = String.raw`
int string_make(struct string *str, char *s) {
    size_t len = 0;
    while (s[len] != '\0') {
        len++;
    }
    str->data = (char *) malloc((len + 1) * sizeof(char));
    if (str->data == NULL) {
        return -1;
    }
    for (size_t i = 0; i <= len; i++) {   /* <= : on copie aussi le '\0' */
        str->data[i] = s[i];
    }
    str->length = len;
    return 0;
}

void string_destroy(struct string *str) {
    free(str->data);
    str->data = NULL;
    str->length = 0;
}

int string_clone(struct string *dest, struct string *src) {
    dest->data = (char *) malloc((src->length + 1) * sizeof(char));
    if (dest->data == NULL) {
        return -1;
    }
    for (size_t i = 0; i <= src->length; i++) {
        dest->data[i] = src->data[i];
    }
    dest->length = src->length;
    return 0;
}

int string_append(struct string *dest, struct string *src) {
    size_t new_length = dest->length + src->length;
    char *new_data = (char *) realloc(dest->data, (new_length + 1) * sizeof(char));
    if (new_data == NULL) {
        return -1;
    }
    dest->data = new_data;
    /* le '\0' de dest est écrasé par le 1er caractère de src */
    for (size_t i = 0; i <= src->length; i++) {
        dest->data[dest->length + i] = src->data[i];
    }
    dest->length = new_length;
    return 0;
}

int string_compare(struct string *str1, struct string *str2) {
    size_t i = 0;
    while (i < str1->length && i < str2->length) {
        if (str1->data[i] != str2->data[i]) {
            return str1->data[i] - str2->data[i];
        }
        i++;
    }
    if (str1->length < str2->length) {
        return -1;
    }
    if (str1->length > str2->length) {
        return 1;
    }
    return 0;
}

void string_print(struct string *str) {
    printf("%s", str->data);
}
`;

const A2D_MAIN = String.raw`
int main(void)
{
    int X, Y;
    scanf("%d %d", &X, &Y);
    int **tab = alloc2D(X, Y);
    if (tab == NULL) {
        printf("Erreur d'allocation\n");
        return EXIT_FAILURE;
    }
    for (int x = 0; x < X; x++) {
        for (int y = 0; y < Y; y++) {
            tab[x][y] = x + y * X;
        }
    }
    for (int y = 0; y < Y; y++) {
        for (int x = 0; x < X; x++) {
            printf("%3d", tab[x][y]);
        }
        printf("\n");
    }
    free2D(tab, X);
    return EXIT_SUCCESS;
}
`;
const A2D_FUNCS = String.raw`
int **alloc2D(int X, int Y)
{
    int **tab = (int **) malloc(sizeof(int *) * X);
    if (tab == NULL) {
        return NULL;
    }
    for (int x = 0; x < X; x++) {
        tab[x] = (int *) malloc(sizeof(int) * Y);
        if (tab[x] == NULL) {
            /* échec en cours de route : on libère les colonnes déjà allouées */
            for (int k = 0; k < x; k++) {
                free(tab[k]);
            }
            free(tab);
            return NULL;
        }
    }
    return tab;
}

void free2D(int **tab, int X)
{
    for (int x = 0; x < X; x++) {
        free(tab[x]);
    }
    free(tab);
}
`;

const ONE_MAIN = String.raw`
int main(void)
{
    int cols, rows;
    scanf("%d %d", &cols, &rows);
    short **tab = alloc2D_unique(cols, rows);
    if (tab == NULL) {
        printf("Erreur d'allocation\n");
        return EXIT_FAILURE;
    }
    for (int i = 0; i < cols; i++) {
        for (int j = 0; j < rows; j++) {
            tab[i][j] = 10 * i + j;
        }
    }
    for (int j = 0; j < rows; j++) {
        for (int i = 0; i < cols; i++) {
            printf("%3d", tab[i][j]);
        }
        printf("\n");
    }
    free(tab);   /* une seule allocation : un seul free */
    return EXIT_SUCCESS;
}
`;
const ONE_FUNC = String.raw`
short **alloc2D_unique(int cols, int rows)
{
    /* les cols pointeurs d'abord, puis les cols * rows données */
    short **tab = (short **) malloc(sizeof(short *) * cols + sizeof(short) * cols * rows);
    if (tab == NULL) {
        return NULL;
    }
    short *data = (short *) (tab + cols);   /* les données commencent juste après les pointeurs */
    for (int i = 0; i < cols; i++) {
        tab[i] = data;
        data += rows;
    }
    return tab;
}
`;

const MYREALLOC_MAIN = String.raw`
int main(void)
{
    int *t = malloc(3 * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < 3; i++) {
        t[i] = i + 1;
    }
    my_realloc(&t, 6);
    if (t == NULL) {
        printf("echec\n");
        return EXIT_FAILURE;
    }
    for (int i = 3; i < 6; i++) {
        t[i] = 10 * (i + 1);
    }
    for (int i = 0; i < 6; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    free(t);
    return EXIT_SUCCESS;
}
`;

const ALLOC31_MAIN = String.raw`
int main(void)
{
    int length, value;
    scanf("%d %d", &length, &value);
    int *tab = alloc(length, value);
    if (tab == NULL) {
        printf("Erreur d'allocation\n");
        return EXIT_FAILURE;
    }
    for (int i = 0; i < length; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    free(tab);
    return EXIT_SUCCESS;
}
`;

ch.intro = `Jusqu'ici, la taille de chaque tableau était fixée **à la compilation**, et chaque variable disparaissait à la fin de sa fonction. L'allocation dynamique lève ces deux limites : on demande de la mémoire **pendant l'exécution**, de la taille qu'on veut, et elle reste à nous **jusqu'à ce qu'on la rende**. En échange, c'est à toi de la gérer : vérifier chaque allocation, libérer chaque bloc une fois (et une seule), ne jamais déborder. Pour t'aider : **valgrind**, l'outil qui voit les erreurs mémoire. TP : exercices 31 à 42 ; annale : examen 2, exercices 1 à 3.`;

ch.items = [
  {
    id: 'alloc-intro', type: 'lesson', title: 'malloc et free : demander de la mémoire, puis la rendre', skills: ['alloc.malloc'],
    body: `## Pourquoi ?

Trois limites des variables « normales » (sur la **pile**) :

1. **Leur taille est fixée à la compilation** : \`int tab[100];\` réserve toujours 100 cases, même s'il n'en faut que 3… ou s'il en faut 1000. On ne connaît souvent la taille qu'à l'exécution (une valeur tapée, un fichier lu).
2. **Elles meurent à la fin de leur fonction** : on ne peut pas renvoyer l'adresse d'un tableau local (chapitre 7 : pointeur « pendouillant »).
3. **La pile est petite** (8 Mo par défaut sous Linux) : un gros tableau local fait planter le programme.

Le **tas** (*heap*) est une autre zone de la mémoire, beaucoup plus grande. On y **demande** un bloc avec \`malloc\`, il existe jusqu'à ce qu'on le **rende** avec \`free\`, même si la fonction qui l'a demandé est terminée. Les 4 fonctions (dans \`<stdlib.h>\`) :

| Fonction | Rôle |
|---|---|
| \`malloc(taille)\` | réserve \`taille\` **octets**, **non initialisés** |
| \`calloc(nb, taille)\` | réserve \`nb × taille\` octets, **mis à 0** |
| \`realloc(ptr, taille)\` | agrandit / rétrécit un bloc (peut le **déplacer**) |
| \`free(ptr)\` | rend le bloc |

Voici le schéma à connaître par cœur, ligne par ligne.`,
    annot: [
      { code: '#include <stdlib.h>', expl: 'Déclare `malloc`, `calloc`, `realloc`, `free`, `NULL`, `EXIT_SUCCESS` et `EXIT_FAILURE`. Sans lui : « implicit declaration of function \'malloc\' ».' },
      { code: 'int n = 5;', expl: 'Le nombre de cases. Ici une constante, mais ce pourrait être une valeur lue avec `scanf` : c\'est tout l\'intérêt.' },
      { code: 'int *tab = malloc(n * sizeof(int));', expl: 'On demande un bloc de `n × 4` octets = 20 octets sur le tas, et on range **son adresse** dans le pointeur `tab` (qui, lui, est une variable locale sur la pile).',
        words: [['int *tab', 'Un pointeur vers des int : il contiendra l\'adresse du 1er int du bloc. Ensuite, `tab[i]` s\'utilise exactement comme un tableau.'], ['malloc', '*memory allocation*. Renvoie l\'adresse du bloc (de type `void *` : « adresse de n\'importe quoi », convertie automatiquement en `int *`), ou `NULL` si c\'est impossible.'], ['n * sizeof(int)', 'malloc compte en **octets** ! `sizeof(int)` vaut 4 : pour 5 int, il faut 20 octets. Écrire `malloc(n)` ne réserverait que 5 octets (même pas 2 int).']] },
      { code: 'if (tab == NULL) {', expl: 'malloc peut **échouer** (plus de mémoire, taille absurde) : il renvoie alors `NULL`. Utiliser `tab[i]` sur NULL = plantage. **On vérifie toujours**, c\'est noté à l\'examen.' },
      { code: '    printf("Erreur d\'allocation\\n");', expl: '' },
      { code: '    return EXIT_FAILURE;', expl: '`EXIT_FAILURE` (= 1) : le code de retour qui signale l\'échec au système (`echo $?`).' },
      { code: '}', expl: '' },
      { code: 'for (int i = 0; i < n; i++) {', expl: 'Les cases vont de `0` à `n - 1`. Avec `<= n`, on écrirait **en dehors** du bloc (le classique *off-by-one*, TP exercice 38).' },
      { code: '    tab[i] = 10 * i;', expl: 'Le bloc ne contient **rien de défini** au départ (malloc n\'initialise pas) : on le remplit avant de lire.' },
      { code: '}', expl: '' },
      { code: 'free(tab);', expl: 'On **rend** le bloc. Règle d\'or : **à chaque malloc, exactement un free**. Oublier = fuite mémoire ; libérer deux fois = plantage (« double free »).',
        words: [['free', 'Prend l\'adresse **exacte** renvoyée par malloc (pas `tab + 1`, pas `&tab`).']] },
      { code: 'tab = NULL;', expl: 'Facultatif mais prudent : après `free`, `tab` contient **toujours** l\'ancienne adresse (free ne la modifie pas). La remettre à NULL évite de s\'en resservir par erreur.' },
      { code: 'return EXIT_SUCCESS;', expl: '`EXIT_SUCCESS` (= 0) : tout s\'est bien passé.' }
    ],
    after: `## En mémoire

\`\`\`term
   PILE (variables locales)            TAS (blocs alloués)
 ┌──────────────────────────┐        ┌───────────────────────────────┐
 │ n   : 5                  │        │ bloc de 20 octets :           │
 │ tab : 0x5555555592a0 ────┼──────▶ │  0 | 10 | 20 | 30 | 40        │
 └──────────────────────────┘        └───────────────────────────────┘
\`\`\`

Quand \`main\` se termine, \`n\` et \`tab\` disparaissent (pile), mais **pas** le bloc : s'il n'a pas été libéré, il est perdu (on n'a plus son adresse) — c'est une **fuite**.

> [!retenir]
> - \`malloc(nb * sizeof(type))\` : la taille est en **octets**.
> - Tester \`== NULL\` juste après **chaque** allocation.
> - Un \`free\` par bloc, avec l'adresse renvoyée par malloc.

> [!astuce]
> Le cast \`(int *) malloc(...)\` (qu'écrit souvent le prof) est **autorisé mais facultatif** en C : \`void *\` se convertit tout seul. Les deux écritures sont justes à l'examen. On voit aussi \`malloc(n * sizeof(*tab))\` : la taille d'**un élément pointé**, qui reste juste si on change le type de \`tab\`.

Ouvre le bac à sable et regarde la **Mémoire pas à pas** : le bloc apparaît dans la zone « tas », puis passe en « libéré » au \`free\`.`,
    tryCode: MALLOC_BASE
  },
  {
    id: 'alloc-qcm-malloc', type: 'qcm', title: 'Ce que fait vraiment malloc', skills: ['alloc.malloc'],
    q: 'On exécute `double *t = malloc(10 * sizeof(double));` (machine 64 bits). Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Le bloc réservé fait 80 octets.', ok: true, why: '`sizeof(double)` vaut 8 : 10 × 8 = 80 octets.' },
      { t: 'Les 10 cases valent 0.', why: 'malloc **n\'initialise pas** : les cases contiennent n\'importe quoi. C\'est `calloc` qui met à 0.' },
      { t: 'Si la mémoire manque, `t` vaut `NULL`.', ok: true, why: 'D\'où le test `if (t == NULL)` obligatoire.' },
      { t: '`sizeof(t)` vaut 80.', why: '`t` est un **pointeur** : `sizeof(t)` vaut 8 (la taille d\'une adresse), quelle que soit la taille du bloc. La taille d\'un bloc alloué, c\'est à toi de la retenir.' },
      { t: 'À la fin de la fonction, la variable `t` disparaît, mais pas le bloc.', ok: true, why: '`t` est une variable locale (pile) ; le bloc est sur le tas et reste réservé jusqu\'au `free`. Si on perd `t` sans avoir fait `free(t)` : fuite.' },
      { t: 'Sans `(double *)` devant `malloc`, gcc refuse de compiler.', why: 'En C, `void *` se convertit implicitement en n\'importe quel pointeur : le cast est facultatif (il est obligatoire en C++, d\'où l\'habitude).' }
    ]
  },
  {
    id: 'alloc-predict-sizeof', type: 'predict', title: 'Prédire : sizeof, calloc et pointeurs', skills: ['alloc.malloc', 'ptr.arith'],
    code: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int tab[10];
    int *p = malloc(10 * sizeof(int));
    if (p == NULL) {
        return 1;
    }
    printf("%zu %zu\n", sizeof(tab), sizeof(p));
    int *z = calloc(4, sizeof(int));
    if (z == NULL) {
        free(p);
        return 1;
    }
    printf("%d %d\n", z[0], z[3]);
    z[1] = 7;
    int *q = z + 1;
    printf("%d %zu\n", *q, sizeof(*q));
    free(p);
    free(z);
    return 0;
}
`,
    rows: 3,
    expl: '`tab` est un vrai tableau de 10 int : 40 octets. `p` est un pointeur : 8 octets, même s\'il pointe sur 40 octets alloués → `40 8`. `calloc` met tout à 0 → `0 0`. `q = z + 1` pointe sur la case 1, qui vaut 7, et `*q` est un int (4 octets) → `7 4`.'
  },
  {
    id: 'alloc-lines-somme', type: 'lines', title: 'Écrire, ligne par ligne : un tableau de taille choisie à l\'exécution', skills: ['alloc.malloc', 'arr.basics'],
    intro: 'Le programme lit un nombre `n`, puis `n` entiers, et affiche leur somme. Comme `n` n\'est connu qu\'à l\'exécution, le tableau est alloué sur le tas. Le début (inclusions, lecture de `n`) et la fin sont fournis. Test avec l\'entrée `4` puis `3 5 -2 10`.',
    stdin: '4\n3 5 -2 10\n',
    pre: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n;
    scanf("%d", &n);
`,
    post: String.raw`    return EXIT_SUCCESS;
}
`,
    steps: [
      { ask: 'Ligne 1 : déclare un pointeur `t` vers des int, initialisé par un `malloc` de **n entiers**.', indent: '    ',
        expect: ['int *t = malloc(n * sizeof(int));', 'int *t = (int *) malloc(n * sizeof(int));', 'int *t = (int *)malloc(n * sizeof(int));', 'int *t = malloc(sizeof(int) * n);', 'int *t = (int *) malloc(sizeof(int) * n);', 'int *t = (int *)malloc(sizeof(int) * n);', 'int *t = malloc(n * sizeof(*t));', 'int *t = malloc(n * sizeof *t);'],
        show: 'int *t = malloc(n * sizeof(int));',
        mistakes: [['malloc\\(\\s*n\\s*\\)', 'malloc compte en **octets** : `malloc(n)` ne réserve que n octets, soit n/4 int. Il faut `n * sizeof(int)`.'], ['sizeof\\(\\s*t\\s*\\)', '`sizeof(t)` est la taille du **pointeur** (8), pas d\'un int. Utilise `sizeof(int)` (ou `sizeof(*t)`).'], ['^int\\s+t\\b', '`t` doit être un **pointeur** : `int *t`.'], ['int\\s+t\\s*\\[', 'Pas de tableau ici : on veut un pointeur `int *t` qui reçoit l\'adresse du bloc.']],
        hint: 'int *t = malloc(n * sizeof(int));', expl: 'Le bloc fait `n × 4` octets ; `t` reçoit son adresse.' },
      { ask: 'Ligne 2 : teste l\'échec de l\'allocation (ouvre l\'accolade).', indent: '    ', expect: ['if (t == NULL) {', 'if (NULL == t) {', 'if (!t) {'],
        mistakes: [['t\\s*=\\s*NULL', 'Attention : `=` est une **affectation** ! Pour comparer : `==`.']], expl: 'malloc renvoie NULL quand il échoue.' },
      { ask: 'Ligne 3 : quitte le programme en signalant l\'échec.', indent: '        ', expect: ['return EXIT_FAILURE;', 'return 1;'], show: 'return EXIT_FAILURE;', expl: 'Rien n\'a été alloué : rien à libérer avant de partir.' },
      { ask: 'Ligne 4 : ferme le if.', indent: '    ', expect: ['}'] },
      { ask: 'Ligne 5 : une boucle `for` sur les n cases (compteur `i`).', indent: '    ', expect: ['for (int i = 0; i < n; i++) {'],
        mistakes: [['<=\\s*n', 'Les cases vont de 0 à n - 1 : avec `<= n` on déborde du bloc (off-by-one).']], expl: '' },
      { ask: 'Ligne 6 : lis un entier dans la case i.', indent: '        ', expect: ['scanf("%d", &t[i]);', 'scanf("%d", t + i);', 'scanf("%d", &(t[i]));'], show: 'scanf("%d", &t[i]);',
        mistakes: [['scanf\\(\\s*"%d"\\s*,\\s*t\\[i\\]\\s*\\)', 'scanf veut une **adresse** : `&t[i]` (ou `t + i`).']], expl: '`&t[i]` et `t + i` sont la même adresse.' },
      { ask: 'Ligne 7 : ferme la boucle.', indent: '    ', expect: ['}'] },
      { ask: 'Ligne 8 : une variable `somme` initialisée à 0.', indent: '    ', expect: ['int somme = 0;'] },
      { ask: 'Ligne 9 : une boucle sur les n cases.', indent: '    ', expect: ['for (int i = 0; i < n; i++) {'] },
      { ask: 'Ligne 10 : ajoute la case i à la somme.', indent: '        ', expect: ['somme += t[i];', 'somme = somme + t[i];', 'somme += *(t + i);'], show: 'somme += t[i];' },
      { ask: 'Ligne 11 : ferme la boucle.', indent: '    ', expect: ['}'] },
      { ask: 'Ligne 12 : affiche la somme suivie d\'un retour à la ligne.', indent: '    ', expect: ['printf("%d\\n", somme);'] },
      { ask: 'Ligne 13 : rends le bloc.', indent: '    ', expect: ['free(t);'],
        mistakes: [['free\\(\\s*\\*\\s*t\\s*\\)', '`*t` est le premier **int**, pas l\'adresse du bloc : `free(t)`.'], ['free\\(\\s*&\\s*t\\s*\\)', '`&t` est l\'adresse de la variable pointeur (sur la pile) : `free(t)`.']],
        expl: 'Un malloc → un free. Ici juste avant de quitter.' }
    ],
    final: 'Le programme affiche `16`. Remarque l\'ordre : allocation, **test**, utilisation, libération. Ce squelette revient dans presque tous les exercices du chapitre.'
  },
  {
    id: 'alloc-tp-ex31', type: 'code', title: 'TP exercice 31 : une fonction qui alloue un tableau', skills: ['alloc.malloc', 'fn.functions'],
    q: `**Exercice 31 du TP.** Écris une fonction \`alloc\` qui alloue dynamiquement un tableau de \`length\` entiers, **tous initialisés** à la valeur \`value\`, et qui renvoie son adresse. En cas d'échec de l'allocation, elle renvoie \`NULL\` (c'est \`main\`, fournie, qui affiche le message d'erreur).

\`\`\`c
int *alloc(int length, int value);
\`\`\`

Pourquoi est-ce possible ici, alors qu'au chapitre 7 on ne pouvait pas renvoyer l'adresse d'un tableau local ? Parce que le bloc est sur le **tas** : il survit à la fin de \`alloc\`. C'est \`main\` qui le libère.`,
    example: '$ ./alloc\n4 7\n7 7 7 7 ',
    file: 'alloc.c',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

/* Écris la fonction alloc ici */

` + ALLOC31_MAIN,
    mem: true,
    tests: [
      { name: '4 cases à 7', stdin: '4 7\n', out: '7 7 7 7 \n' },
      { name: '1 case à -3', stdin: '1 -3\n', out: '-3 \n' },
      { name: '6 cases à 0', stdin: '6 0\n', out: '0 0 0 0 0 0 \n' },
      { name: 'malloc échoue', stdin: '5 1\n', failAlloc: 1, out: 'Erreur d\'allocation\n', code: 1 }
    ],
    hints: ['Le squelette : `int *tab = malloc(length * sizeof(int));`, puis `if (tab == NULL) return NULL;`, puis une boucle qui remplit, puis `return tab;`.', 'Ne fais **pas** de `free` dans `alloc` : le bloc doit survivre pour que `main` l\'utilise (c\'est `main` qui libère).', 'Le paramètre ne peut pas s\'appeler `default` : c\'est un **mot-clé** du C (utilisé dans `switch`).'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int *alloc(int length, int value)
{
    int *tab = (int *) malloc(sizeof(int) * length);
    if (tab == NULL) {
        return NULL;
    }
    for (int i = 0; i < length; i++) {
        tab[i] = value;
    }
    return tab;
}
` + ALLOC31_MAIN,
    solExpl: 'C\'est le corrigé du prof : allocation, test, remplissage, `return tab`. La **responsabilité** de libérer passe à l\'appelant : c\'est pour ça qu\'on documente ce genre de fonction (« le résultat doit être libéré avec free »).',
    after: `> [!examen]
> Le test « malloc échoue » simule un manque de mémoire. Un correcteur vérifie toujours : **que se passe-t-il si l'allocation échoue ?** Ta fonction doit renvoyer NULL proprement, sans utiliser le bloc.`
  },
  {
    id: 'alloc-realloc', type: 'lesson', title: 'calloc et realloc, et le piège du pointeur temporaire', skills: ['alloc.malloc'],
    body: `## calloc : allouer **et** mettre à zéro

\`\`\`c
int *t = calloc(n, sizeof(int));   /* n cases de sizeof(int) octets, toutes à 0 */
\`\`\`

Deux arguments (le nombre, puis la taille d'un élément) au lieu d'une multiplication. Pratique pour un compteur, un histogramme…

## realloc : changer la taille d'un bloc

\`\`\`c
nouveau = realloc(ancien, nouvelle_taille_en_octets);
\`\`\`

- Si possible, realloc **agrandit sur place** et renvoie la même adresse.
- Sinon, il **réserve un nouveau bloc ailleurs**, y **copie** l'ancien contenu, **libère** l'ancien et renvoie la **nouvelle** adresse. Toute autre variable qui pointait dans l'ancien bloc devient invalide (TP exercice 41).
- S'il échoue, il renvoie \`NULL\` et **l'ancien bloc reste intact** (toujours alloué, toujours à libérer).
- Les cases ajoutées ne sont pas initialisées.
- \`realloc(NULL, t)\` se comporte comme \`malloc(t)\` ; \`free(NULL)\` ne fait rien.

## Le piège : \`p = realloc(p, …)\`

Si realloc échoue, \`p\` reçoit \`NULL\` : on a **perdu la seule copie de l'adresse** de l'ancien bloc, qu'on ne pourra plus jamais libérer → fuite. D'où le **pointeur temporaire** (corrigé du cours) :`,
    annot: [
      { code: 'short *tmp_1 = (short *) realloc(array_1, 4 * sizeof(short));', expl: 'Le résultat va dans une **autre** variable : `array_1` garde l\'ancienne adresse, quoi qu\'il arrive.',
        words: [['array_1', 'Le bloc à agrandir (2 shorts au départ).'], ['4 * sizeof(short)', 'La **nouvelle taille totale** en octets (pas « ce qu\'on ajoute »).']] },
      { code: 'if (tmp_1 == NULL) {', expl: 'Échec : l\'ancien bloc existe toujours…' },
      { code: '    free(array_1);', expl: '…donc on le libère (avec **tous** les autres blocs déjà alloués) avant de quitter.' },
      { code: '    free(array_2);', expl: '' },
      { code: '    return EXIT_FAILURE;', expl: '' },
      { code: '}', expl: '' },
      { code: 'array_1 = tmp_1;', expl: 'Succès seulement : on remplace l\'ancienne adresse par la nouvelle (l\'ancien bloc a éventuellement déjà été libéré par realloc : il ne faut **pas** le libérer soi-même).' }
    ],
    after: `## Les 4 conseils de la diapo « Version corrigée »

1. Traiter les cas d'erreur **après chaque allocation** (un \`if\` par malloc, pas un seul \`||\` pour deux).
2. En cas de réussite **partielle**, libérer ce qui a déjà été alloué avant de retourner une erreur.
3. Toujours utiliser un **pointeur temporaire** pour le retour de realloc.
4. Utiliser des outils de qualité logicielle (**valgrind**, plus loin dans ce chapitre).

> [!retenir]
> \`realloc\` prend et rend une taille **en octets**, peut **déplacer** le bloc, et ne libère **jamais** l'ancien bloc quand il échoue.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int *t = calloc(3, sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    t[0] = 7;
    printf("avant : %d %d %d (adresse %p)\n", t[0], t[1], t[2], (void *) t);
    int *tmp = realloc(t, 1000 * sizeof(int));
    if (tmp == NULL) {
        free(t);
        return EXIT_FAILURE;
    }
    t = tmp;
    printf("apres : %d %d %d (adresse %p)\n", t[0], t[1], t[2], (void *) t);
    free(t);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-qcm-realloc', type: 'qcm', title: 'realloc sans se tromper', skills: ['alloc.malloc'],
    q: '`int *p` pointe sur un bloc de 4 int alloué avec malloc. On veut le passer à 8 int. Quelles écritures sont correctes (sans fuite, même si realloc échoue) ?',
    choices: [
      { t: '`p = realloc(p, 8 * sizeof(int)); if (p == NULL) return EXIT_FAILURE;`', why: 'Si realloc échoue, `p` devient NULL et l\'adresse du bloc de 4 int est perdue : il ne sera jamais libéré (TP exercice 40).' },
      { t: '`int *tmp = realloc(p, 8 * sizeof(int)); if (tmp == NULL) { free(p); return EXIT_FAILURE; } p = tmp;`', ok: true, why: 'Le schéma du cours.' },
      { t: '`int *tmp = realloc(p, 4 * sizeof(int)); …` pour **ajouter** 4 int.', why: 'La taille est la **nouvelle taille totale** : `4 * sizeof(int)` ne changerait rien. Il faut `8 * sizeof(int)`.' },
      { t: '`int *tmp = realloc(p, 8 * sizeof(int)); if (tmp == NULL) { free(p); return EXIT_FAILURE; } free(p); p = tmp;`', why: 'Si realloc a déplacé le bloc, il a **déjà** libéré l\'ancien : `free(p)` serait un double free. Et s\'il ne l\'a pas déplacé, `tmp == p` : on libérerait le bloc qu\'on vient d\'agrandir !' },
      { t: 'Après un realloc réussi, les 4 premières valeurs sont conservées.', ok: true, why: 'realloc copie l\'ancien contenu (dans la limite de la nouvelle taille).' }
    ]
  },
  {
    id: 'alloc-bug-cours', type: 'bug', title: 'Chasse au bug : l\'exemple complet du cours', skills: ['alloc.malloc', 'alloc.errors'],
    q: `C'est l'« exemple complet » du cours, avec son avertissement : **ce code présente des problèmes, saurez-vous les trouver ?** Quand tout va bien, il fonctionne. Les tests simulent ce qui arrive quand **une** des allocations échoue, et vérifient avec valgrind qu'il ne reste aucune fuite. Corrige-le.`,
    file: 'malloc.c',
    starter: COURS_BUG,
    mem: true,
    tests: [
      { name: 'tout se passe bien', code: 0 },
      { name: 'le 1er malloc échoue', failAlloc: 1, code: 1 },
      { name: 'le 2e malloc échoue', failAlloc: 2, code: 1 },
      { name: 'realloc échoue', failAlloc: 3, code: 1 }
    ],
    hints: ['Si le **premier** malloc réussit et le **second** échoue, `array_1` n\'est jamais libéré. Teste chaque allocation séparément.', 'Si realloc échoue, `array_1` vaut NULL : l\'ancien bloc est perdu. Utilise un pointeur temporaire `tmp_1`.', 'Avant chaque `return EXIT_FAILURE`, libère **tout** ce qui a été alloué jusque-là.'],
    solution: COURS_OK,
    solExpl: 'C\'est la « Version corrigée » de la diapo suivante du cours : un test par allocation, libération en cas de réussite partielle, et `tmp_1` pour realloc.'
  },
  {
    id: 'alloc-annale-ex1', type: 'code', title: 'Annale (examen 2, exercice 1) : malloc puis realloc', skills: ['alloc.malloc'],
    q: `**Sujet d'examen.** Écrire une fonction \`main\` dans laquelle vous :

- créerez une variable locale \`tab\` initialisée avec une allocation dynamique de **4 nombres réels** (de type \`double\`) et traiterez le cas d'erreur en retournant \`EXIT_FAILURE\`,
- puis vous **doublerez** la taille de cette allocation dynamique à l'aide de \`realloc\` et traiterez les cas d'erreur de la même façon.

**Attention** à bien libérer la mémoire avant de quitter la fonction main.

*(Le programme n'affiche rien : les tests vérifient le code de retour et les fuites, y compris quand malloc ou realloc échouent.)*`,
    starter: String.raw`#include <stdlib.h>

int main(void)
{

}
`,
    mem: true,
    tests: [
      { name: 'tout se passe bien', code: 0 },
      { name: 'malloc échoue', failAlloc: 1, code: 1 },
      { name: 'realloc échoue', failAlloc: 2, code: 1 }
    ],
    must: [['realloc\\s*\\(', 'Il faut utiliser `realloc` pour doubler la taille.'], ['realloc\\s*\\([^;]*(8|2\\s*\\*)', 'Doubler la taille : 4 doubles → **8 doubles**, soit `8 * sizeof(double)` octets (realloc prend la nouvelle taille totale).'], ['free\\s*\\(', 'Il faut libérer la mémoire avec `free`.']],
    hints: ['Commence comme au cours : `double *tab = malloc(4 * sizeof(double));` puis le test `== NULL`.', 'Pour realloc : `double *tmp = realloc(tab, 8 * sizeof(double));`. Si `tmp == NULL`, il faut libérer `tab` avant de retourner EXIT_FAILURE.', 'Si realloc réussit : `tab = tmp;`, puis `free(tab);` et `return EXIT_SUCCESS;`.'],
    solution: String.raw`#include <stdlib.h>

int main(void)
{
    double *tab = (double *) malloc(4 * sizeof(double));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    double *tmp = (double *) realloc(tab, 8 * sizeof(double));
    if (tmp == NULL) {
        free(tab);
        return EXIT_FAILURE;
    }
    tab = tmp;
    free(tab);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Les points notés : la **taille en octets** (`4 * sizeof(double)`), le **test** après chaque allocation, le **pointeur temporaire** pour realloc, le `free(tab)` dans le cas d\'erreur de realloc, et le `free` final.',
    after: `> [!examen]
> Sur papier, écris tout : les \`#include\`, les tests, les \`free\`. Un oubli du \`free(tab)\` dans le cas « realloc échoue » est une faute classique… et visible : c'est exactement la fuite du TP exercice 40.`
  },
  {
    id: 'alloc-errors', type: 'lesson', title: 'Les erreurs mémoire, et valgrind pour les voir', skills: ['alloc.errors'],
    body: `Les erreurs mémoire sont traîtresses : souvent le programme **a l'air de marcher**, puis plante ailleurs, plus tard, ou seulement chez le correcteur. **valgrind** exécute ton programme en surveillant chaque accès à la mémoire. On l'utilise ainsi :

\`\`\`term
$ gcc -Wall -Wextra -g -o prog prog.c
$ valgrind --leak-check=full ./prog
\`\`\`

- \`-g\` (option de gcc) garde les noms de fichiers et les numéros de ligne dans l'exécutable : sans lui, valgrind ne peut pas te dire **à quelle ligne** est l'erreur.
- \`--leak-check=full\` (option de valgrind) détaille chaque fuite (où le bloc perdu a été alloué).

## Les 6 erreurs à reconnaître

| Erreur | Sans valgrind | Message de valgrind |
|---|---|---|
| Déborder d'un bloc (\`i <= n\`) | souvent rien… | \`Invalid write of size 4\` / \`Invalid read\` + « 0 bytes **after** a block of size 20 alloc'd » |
| Utiliser un bloc après \`free\` | valeurs bizarres | \`Invalid read/write\` + « inside a block of size … **free'd** » |
| Libérer deux fois | \`free(): double free detected in tcache 2\` puis \`Aborted (core dumped)\` | \`Invalid free() / delete / delete[] / realloc()\` |
| Libérer ce qui n'a pas été alloué (\`free(&x)\`, \`free(t + 1)\`) | \`free(): invalid pointer\`, \`Aborted\` | \`Invalid free()\` + « is on thread 1's stack » ou « 4 bytes inside a block » |
| Oublier un \`free\` (fuite) | rien du tout ! | \`definitely lost\` dans le LEAK SUMMARY |
| Lire une valeur jamais écrite | valeurs au hasard | \`Conditional jump or move depends on uninitialised value(s)\` |

## Lire un rapport

\`\`\`term
==4821== Invalid write of size 4
==4821==    at 0x1091D1: main (prog.c:12)
==4821==  Address 0x4a7b054 is 0 bytes after a block of size 20 alloc'd
==4821==    at 0x4846828: malloc (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)
==4821==    by 0x1091AC: main (prog.c:7)
\`\`\`

- \`==4821==\` : le numéro du processus, sur chaque ligne de valgrind (pour les distinguer de l'affichage du programme).
- **Invalid write of size 4** : on a écrit 4 octets (un int) là où il ne fallait pas.
- **at … main (prog.c:12)** : la ligne fautive. Les lignes **by** en dessous donnent la chaîne des appels (qui a appelé qui).
- **0 bytes after a block of size 20** : juste après la fin d'un bloc de 20 octets (5 int) : on a écrit \`t[5]\`.
- Le second paquet **at malloc / by main (prog.c:7)** : où ce bloc a été alloué.

À la fin, le bilan :

\`\`\`term
==4821== HEAP SUMMARY:
==4821==     in use at exit: 16 bytes in 1 blocks
==4821==   total heap usage: 3 allocs, 2 frees, 1,060 bytes allocated
==4821==
==4821== 16 bytes in 1 blocks are definitely lost in loss record 1 of 1
==4821==    at 0x4846828: malloc (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)
==4821==    by 0x10919E: copie (prog.c:5)
==4821==    by 0x109247: main (prog.c:20)
==4821==
==4821== LEAK SUMMARY:
==4821==    definitely lost: 16 bytes in 1 blocks
==4821==    indirectly lost: 0 bytes in 0 blocks
==4821==      possibly lost: 0 bytes in 0 blocks
==4821==    still reachable: 0 bytes in 0 blocks
==4821==         suppressed: 0 bytes in 0 blocks
==4821==
==4821== ERROR SUMMARY: 2 errors from 2 contexts (suppressed: 0 from 0)
\`\`\`

- **in use at exit** : ce qui n'a pas été libéré. **total heap usage** : nombre de malloc et de free (un écart = une fuite). Le bloc de 1 024 octets en plus est le tampon de \`printf\`, alloué et libéré par la bibliothèque.
- **definitely lost** : plus aucun pointeur vers ce bloc, il est perdu (vraie fuite).
- **indirectly lost** : perdu parce que le bloc qui pointait dessus est lui-même perdu (une liste chaînée oubliée : la tête est *definitely*, les maillons suivants *indirectly*).
- **still reachable** : encore pointé (par une variable globale, par exemple) mais pas libéré.
- L'objectif : \`All heap blocks were freed -- no leaks are possible\` et \`ERROR SUMMARY: 0 errors\`.

> [!attention]
> valgrind surveille le **tas**. Un débordement d'un tableau **local** (\`int t[4]; t[4] = 1;\`) ne lui est pas visible : il faut être rigoureux sur les bornes, partout.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *t = malloc(n * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i <= n; i++) {   /* <= : une case de trop */
        t[i] = i;
    }
    int *u = malloc(4 * sizeof(int));   /* jamais libéré */
    if (u == NULL) {
        free(t);
        return EXIT_FAILURE;
    }
    u[0] = t[2];
    printf("%d\n", u[0]);
    free(t);
    return EXIT_SUCCESS;
}
`,
    after: `Essaie dans le terminal du bac à sable : \`gcc -Wall -g -o prog main.c\`, puis \`./prog\` (tout a l'air normal), puis \`valgrind ./prog\` et \`valgrind --leak-check=full ./prog\`. Compile ensuite **sans** \`-g\` et relance valgrind : les numéros de ligne disparaissent.`
  },
  {
    id: 'alloc-shell-valgrind', type: 'shell', title: 'valgrind dans le terminal : trouver et corriger deux erreurs', skills: ['alloc.errors', 'env.compile'],
    files: { 'notes.c': NOTES_BUG },
    edit: 'notes.c', noRunButton: true,
    q: `Le programme \`notes.c\` copie un tableau de notes **à l'envers** dans un nouveau bloc, puis l'affiche. Il devrait afficher \`18 16 14 12\`. Il a l'air de presque marcher… mais il contient **deux** erreurs mémoire. Suis les étapes.`,
    goals: [
      { id: 'c', text: 'Compile **avec `-g`** (pour avoir les numéros de ligne) : `gcc -Wall -Wextra -g -o notes notes.c`', check: (ev) => ev.type === 'gcc' && ev.ok && ev.args.includes('-g') && ev.args.includes('notes.c'), expl: 'Aucun avertissement : gcc ne voit pas ce genre d\'erreur, il faut un outil qui observe l\'exécution.' },
      { id: 'r', after: 'c', text: 'Lance-le normalement : `./notes`. Que remarques-tu sur la première valeur ?', check: (ev) => ev.type === 'run' && !ev.valgrind && /notes/.test(ev.name || ''), expl: 'La première valeur n\'est pas 18 : le programme lit une case qui n\'existe pas.' },
      { id: 'v', after: 'r', text: 'Lance-le sous valgrind : `valgrind ./notes`. Lis le premier message d\'erreur : quelle ligne ? quelle fonction ?', check: (ev) => ev.type === 'run' && ev.valgrind && ev.vgErrors > 0, expl: '« Invalid read of size 4, at copie_inverse (notes.c:11) » et « 0 bytes after a block of size 16 » : à la ligne 11, `t[n - i]` vaut `t[4]` quand `i = 0`, une case **après** la fin du bloc de 4 int. Et le LEAK SUMMARY signale 16 octets *definitely lost*.' },
      { id: 'f', after: 'v', text: 'Affiche le détail de la fuite : `valgrind --leak-check=full ./notes`. Où le bloc perdu a-t-il été alloué ?', check: (ev) => ev.type === 'run' && ev.valgrind && ev.valgrind.leakCheck === 'full', expl: '« 16 bytes in 1 blocks are definitely lost », alloué dans `copie_inverse` (ligne 6), appelée par main (ligne 26) : c\'est le bloc `inv`, que main ne libère jamais.' },
      { id: 'ok', after: 'f', text: 'Corrige les **deux** erreurs dans l\'éditeur (à droite), recompile avec `-g`, puis relance `valgrind --leak-check=full ./notes` jusqu\'à obtenir `18 16 14 12`, « All heap blocks were freed » et « ERROR SUMMARY: 0 errors ».',
        check: (ev) => ev.type === 'run' && ev.valgrind && ev.vgErrors === 0 && ev.result && ev.result.leaks && ev.result.leaks.inUseBlocks === 0 && /18 16 14 12/.test(ev.result.stdout),
        expl: 'Les deux corrections : `r[i] = t[n - 1 - i];` (le dernier indice est n - 1) et `free(inv);` avant la fin de main.' }
    ],
    after: `> [!retenir]
> La démarche : **compiler avec \`-g\`**, lancer \`valgrind --leak-check=full\`, traiter la **première** erreur (les suivantes en découlent souvent), recompiler, recommencer jusqu'à 0 erreur et 0 fuite.`
  },
  {
    id: 'alloc-bug-err1', type: 'bug', title: 'TP exercice 38 : allocation_error_1.c', skills: ['alloc.errors', 'loops.for'],
    q: `**Exercice 38 du TP** : identifie l'erreur et corrige-la. Le programme doit afficher la somme des carrés de 0 à 4 (\`somme = 30\`). Les tests passent le programme sous valgrind.`,
    file: 'allocation_error_1.c',
    starter: ERR1,
    mem: true,
    tests: [{ name: 'somme des carrés', out: 'somme = 30\n' }],
    hints: ['Lance les tests : le rapport valgrind parle d\'« Invalid write » **ligne 11** et d\'« Invalid read » **ligne 15**.', 'Le bloc contient `n` cases : les indices valides vont de 0 à `n - 1`.'],
    solution: ERR1.replace(/i <= n/g, 'i < n'),
    solExpl: 'Corrigé du prof : « Erreur de type *off-by-one*, lignes 11 et 15. Il faut utiliser `< n` dans les conditions des boucles. » Avec `<= n`, la boucle fait n + 1 tours : elle écrit puis lit `tab[5]`, juste après le bloc (d\'où « 0 bytes after a block of size 20 »). Sans valgrind, le programme affichait `somme = 55` (30 + 25) sans planter : l\'erreur passait inaperçue.'
  },
  {
    id: 'alloc-bug-err2', type: 'bug', title: 'TP exercice 39 : allocation_error_2.c', skills: ['alloc.errors', 'str.basics'],
    q: `**Exercice 39 du TP** : le programme affiche les noms en minuscule… mais valgrind n'est pas content. Identifie l'erreur et corrige-la.`,
    file: 'allocation_error_2.c',
    starter: ERR2,
    mem: true,
    tests: [
      { name: 'affichage', out: 'ada\nalan\ngrace\n' },
      { name: 'le 2e malloc échoue', failAlloc: 2, out: 'ada\n', code: 1 }
    ],
    hints: ['Regarde le LEAK SUMMARY : combien de blocs sont *definitely lost* ? Combien de malloc le programme fait-il ?', 'Chaque tour de boucle alloue un nouveau bloc `copie`… et la variable `copie` disparaît à la fin du tour.'],
    solution: ERR2.replace('        printf("%s\\n", copie);\n    }', '        printf("%s\\n", copie);\n        free(copie);\n    }'),
    solExpl: 'Corrigé du prof : « La zone mémoire allouée à chaque itération n\'est jamais libérée. » `copie` est une variable du bloc de la boucle : à chaque tour, on perd l\'adresse du bloc précédent. Il faut `free(copie);` **dans** la boucle, une fois le bloc utilisé. Bonus : avec la correction, si le 2e malloc échoue, le 1er bloc a déjà été libéré, donc pas de fuite non plus.'
  },
  {
    id: 'alloc-bug-err3', type: 'bug', title: 'TP exercice 40 : allocation_error_3.c', skills: ['alloc.errors', 'alloc.malloc'],
    q: `**Exercice 40 du TP** : ce programme marche… tant que realloc réussit. Le second test simule l'échec de realloc. Identifie l'erreur et corrige-la.`,
    file: 'allocation_error_3.c',
    starter: ERR3,
    mem: true,
    tests: [
      { name: 'tout se passe bien', out: '1 2 3 40 50 60 \n' },
      { name: 'realloc échoue', failAlloc: 2, out: '', code: 1 }
    ],
    hints: ['Que vaut `p` après la ligne 15 si realloc échoue ? Qu\'est devenu l\'ancien bloc ?', 'Pointeur temporaire : `int *tmp = realloc(p, …); if (tmp == NULL) { free(p); return EXIT_FAILURE; } p = tmp;`'],
    solution: ERR3.replace('    p = realloc(p, taille * sizeof(int));\n    if (p == NULL) {\n        return EXIT_FAILURE;\n    }', '    int *tmp = realloc(p, taille * sizeof(int));\n    if (tmp == NULL) {\n        free(p);\n        return EXIT_FAILURE;\n    }\n    p = tmp;'),
    solExpl: 'Corrigé du prof : « Si realloc échoue, un pointeur NULL est renvoyé, et il y a une fuite de mémoire. » Avec `p = realloc(p, …)`, l\'échec écrase la seule copie de l\'adresse du bloc de 3 int, qui reste alloué. Le pointeur temporaire garde `p` intact pour pouvoir le libérer.'
  },
  {
    id: 'alloc-bug-err4', type: 'bug', title: 'TP exercice 41 : allocation_error_4.c', skills: ['alloc.errors', 'ptr.basics'],
    q: `**Exercice 41 du TP** : on veut remplacer la deuxième valeur par 25 et afficher \`10 25\`. Le programme affiche \`10 20\`, et valgrind signale une écriture invalide. Identifie l'erreur et corrige-la.`,
    file: 'allocation_error_4.c',
    starter: ERR4,
    mem: true,
    tests: [{ name: 'affichage', out: '10 25\n' }],
    hints: ['valgrind dit « Invalid write of size 4 … inside a block of size 8 **free\'d** … at realloc ». Quel bloc a été libéré par realloc ?', 'realloc a pu **déplacer** le tableau : `p_second_value` pointe encore dans l\'**ancien** bloc. Recalcule-le après le realloc.'],
    solution: ERR4.replace('    tab = tmp;\n', '    tab = tmp;\n    p_second_value = &tab[1];   /* le bloc a pu bouger : on recalcule l\'adresse */\n'),
    solExpl: 'Corrigé du prof : « L\'adresse contenue dans `p_second_value` n\'est plus valide si realloc a déplacé la zone mémoire. » Passer de 8 à 400 octets oblige presque toujours realloc à déplacer le bloc : il copie 10 et 20 ailleurs et libère l\'ancien. Écrire via l\'ancienne adresse modifie de la mémoire libérée (sans effet sur le nouveau tableau, ou pire). Règle : après un realloc, **tout pointeur vers l\'intérieur du bloc doit être recalculé** (ou mieux, garde des indices plutôt que des pointeurs).'
  },
  {
    id: 'alloc-bug-err5', type: 'bug', title: 'TP exercice 42 : allocation_error_5.c', skills: ['alloc.errors', 'arr.2d'],
    q: `**Exercice 42 du TP** : une matrice 3 × 4 allouée ligne par ligne. L'affichage est juste, mais valgrind trouve des fuites. Identifie l'erreur et corrige-la.`,
    file: 'allocation_error_5.c',
    starter: ERR5,
    mem: true,
    tests: [
      { name: 'affichage', out: '  0  1  2  3\n  4  5  6  7\n  8  9 10 11\n' },
      { name: 'la 3e ligne ne peut pas être allouée', failAlloc: 4, out: '', code: 1 }
    ],
    hints: ['Combien d\'appels à malloc ? Combien d\'appels à free à la fin du programme ?', 'Avant `free(mat)`, il faut libérer chaque ligne `mat[i]`. L\'ordre compte : si on libère `mat` d\'abord, on ne peut plus lire `mat[i]`.'],
    solution: ERR5.replace('    free(mat);\n    return EXIT_SUCCESS;', '    for (int i = 0; i < lignes; i++) {\n        free(mat[i]);\n    }\n    free(mat);\n    return EXIT_SUCCESS;'),
    solExpl: 'Corrigé du prof : « Fuite mémoire pour chaque ligne de la matrice qui a été allouée. » 4 malloc (le tableau de pointeurs + 3 lignes) → il faut 4 free : d\'abord les lignes, **puis** le tableau de pointeurs. Remarque que le cas d\'erreur (la boucle `for k`) était, lui, déjà correct.'
  },
  {
    id: 'alloc-qcm-valgrind', type: 'qcm', title: 'Lire un rapport valgrind', skills: ['alloc.errors'],
    q: `Voici un extrait de rapport :

\`\`\`term
==3141== Invalid read of size 4
==3141==    at 0x1092B4: afficher (liste.c:21)
==3141==    by 0x109301: main (liste.c:35)
==3141==  Address 0x4a7c048 is 8 bytes inside a block of size 16 free'd
==3141==    at 0x484988F: free (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)
==3141==    by 0x1092F0: main (liste.c:34)
==3141==  Block was alloc'd at
==3141==    at 0x4846828: malloc (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)
==3141==    by 0x109225: creer (liste.c:9)
==3141==    by 0x1092D9: main (liste.c:30)
\`\`\`

Quelles affirmations sont vraies ?`,
    choices: [
      { t: 'L\'erreur se produit à la ligne 21 de liste.c, dans la fonction `afficher`.', ok: true, why: 'La première ligne **at** sous le titre est l\'endroit de l\'erreur.' },
      { t: 'Le programme lit une case d\'un bloc déjà libéré.', ok: true, why: '« inside a block of size 16 **free\'d** » : utilisation après free.' },
      { t: 'Le bloc a été libéré à la ligne 34, puis `afficher` a été appelée à la ligne 35.', ok: true, why: 'free à la ligne 34 (by main (liste.c:34)), puis l\'appel fautif `afficher(…)` ligne 35 : il faut inverser les deux lignes ou ne pas libérer si tôt.' },
      { t: 'Le bloc avait été alloué par `creer`, à la ligne 9.', ok: true, why: 'Section « Block was alloc\'d at ».' },
      { t: 'C\'est une fuite mémoire.', why: 'Une fuite apparaît dans le LEAK SUMMARY (« definitely lost »). Ici c\'est l\'inverse : on utilise un bloc **trop tard**, après l\'avoir rendu.' },
      { t: 'Le programme lit 16 octets.', why: '« of size 4 » : la lecture fait 4 octets (un int ou un float). 16 est la taille du bloc ; « 8 bytes inside » est la position lue dans le bloc.' }
    ]
  },
  {
    id: 'alloc-annale-ex3', type: 'code', title: 'Annale (examen 2, exercice 3) : my_realloc', skills: ['alloc.malloc', 'ptr.params'],
    q: `**Sujet d'examen.** Écrire une fonction \`my_realloc\` wrappant \`realloc\` qui permet d'étendre la zone mémoire pointée par une adresse donnée en argument. On souhaite gérer les cas d'erreur d'allocation (incl. fuites mémoire). L'adresse doit valoir \`NULL\` en sortie de fonction en cas d'erreur. Le type de retour de la fonction est \`void\`. Le type pointé peut être \`int\`, et la nouvelle taille est aussi un argument.

*Précision pour les tests : la nouvelle taille est un **nombre d'int** (\`my_realloc(&t, 6)\` → 6 int). Le main de test est fourni.*`,
    file: 'my_realloc.c',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

/* Écris my_realloc ici */

` + MYREALLOC_MAIN,
    mem: true,
    tests: [
      { name: 'agrandir de 3 à 6 int', out: '1 2 3 40 50 60 \n' },
      { name: 'realloc échoue', failAlloc: 2, out: 'echec\n', code: 1 }
    ],
    hints: ['La fonction doit **modifier le pointeur de main** : elle reçoit donc son adresse, un `int **`. Signature : `void my_realloc(int **ptr, int new_size)`.', 'Dedans, `*ptr` est le pointeur de main. `int *tmp = realloc(*ptr, new_size * sizeof(int));`', 'En cas d\'échec, l\'adresse doit devenir NULL… mais alors main ne pourra plus libérer l\'ancien bloc : c\'est donc à `my_realloc` de le libérer **avant** : `free(*ptr); *ptr = NULL;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

void my_realloc(int **ptr, int new_size)
{
    int *tmp = (int *) realloc(*ptr, new_size * sizeof(int));
    if (tmp == NULL) {
        free(*ptr);     /* sinon l'ancien bloc serait perdu (fuite) */
        *ptr = NULL;
        return;
    }
    *ptr = tmp;
}
` + MYREALLOC_MAIN,
    solExpl: 'C\'est le « pointeur de pointeur » du cours (`my_realloc(char **ptr_addr, int new_size)`). Les trois idées notées : `int **` pour modifier le pointeur de l\'appelant, le **pointeur temporaire**, et en cas d\'erreur `free` puis `*ptr = NULL` (pas de fuite, et l\'appelant voit NULL).',
    after: `> [!pourquoi]
> Pourquoi pas \`void my_realloc(int *ptr, int new_size)\` ? Parce que \`ptr\` serait une **copie** du pointeur de main : \`ptr = tmp\` ne changerait que la copie, et main continuerait d'utiliser l'ancienne adresse (peut-être libérée par realloc). Même raisonnement qu'au chapitre 7 pour modifier un int : pour modifier une variable de l'appelant, on passe son adresse ; ici la variable est un \`int *\`, son adresse est un \`int **\`.`
  },
  {
    id: 'alloc-2d', type: 'lesson', title: 'Tableaux à deux dimensions dynamiques', skills: ['alloc.malloc', 'arr.2d'],
    body: `## Méthode 1 : un tableau de pointeurs (TP exercice 32)

On alloue d'abord un tableau de \`X\` pointeurs (un par colonne, ou par ligne), puis **chaque** colonne séparément :`,
    annot: [
      { code: 'int **tab = malloc(X * sizeof(int *));', expl: 'Un bloc de X **pointeurs** (8 octets chacun). Le type `int **` : « adresse d\'une case qui contient l\'adresse d\'un int ».',
        words: [['sizeof(int *)', 'La taille d\'un **pointeur**, pas d\'un int : ce bloc contient des adresses.']] },
      { code: 'for (int x = 0; x < X; x++) {', expl: '' },
      { code: '    tab[x] = malloc(Y * sizeof(int));', expl: 'Chaque case `tab[x]` reçoit l\'adresse d\'un bloc de Y int. Les colonnes sont **séparées** en mémoire (pas forcément à la suite).' },
      { code: '}', expl: '' },
      { code: 'tab[2][1] = 7;', expl: '`tab[2]` est un `int *` (l\'adresse de la colonne 2), puis `[1]` choisit l\'int. La syntaxe est la même qu\'un vrai tableau 2D.' },
      { code: 'for (int x = 0; x < X; x++) {', expl: 'Libération dans l\'ordre **inverse** : d\'abord chaque colonne…' },
      { code: '    free(tab[x]);', expl: '' },
      { code: '}', expl: '' },
      { code: 'free(tab);', expl: '…puis le tableau de pointeurs (après, on ne pourrait plus lire les `tab[x]`). X + 1 malloc → X + 1 free.' }
    ],
    after: `(Il manque les tests \`== NULL\` pour la lisibilité : l'exercice 32 les ajoute, avec la libération de ce qui a été alloué en cas d'échec au milieu.)

## Méthode 2 : un seul bloc, un pointeur vers des lignes

\`\`\`c
int (*tab)[Y] = malloc(X * sizeof(int[Y]));   /* X lignes de Y int, contiguës */
tab[2][1] = 7;
free(tab);                                      /* un seul free */
\`\`\`

\`int (*tab)[Y]\` se lit « tab est un **pointeur vers un tableau de Y int** » (les parenthèses comptent : \`int *tab[Y]\` serait un tableau de Y pointeurs). C'est le \`alloc2Dalt\` du corrigé du prof.

## Un vrai tableau 2D n'est pas un \`int **\`

\`\`\`c
int t[10][8];
int **p = t;        /* FAUX : warning: initialization of 'int **' from incompatible pointer type 'int (*)[8]' */
int (*q)[8] = t;    /* juste */
\`\`\`

Un \`int t[10][8]\` est **un seul bloc** de 80 int, ligne après ligne. Son nom se convertit en l'adresse de sa première **ligne** : un \`int (*)[8]\`, pas un \`int **\` (il n'y a aucun tableau de pointeurs en mémoire). Conséquence : une fonction qui reçoit \`int **\` n'accepte **pas** un tableau \`int t[10][8]\`, et inversement. Pour un tableau statique, on écrit \`void f(int t[][8], int n)\` (ou \`int (*t)[8]\`).

> [!retenir]
> | Déclaration | Mémoire | Libération |
> |---|---|---|
> | \`int t[X][Y];\` | un bloc sur la pile | rien |
> | \`int **t\` + X malloc | 1 tableau de pointeurs + X blocs séparés | X free + 1 free |
> | \`int (*t)[Y] = malloc(X * sizeof(int[Y]))\` | un bloc sur le tas | 1 free |`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int X = 3, Y = 2;
    int **tab = malloc(X * sizeof(int *));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int x = 0; x < X; x++) {
        tab[x] = malloc(Y * sizeof(int));
        if (tab[x] == NULL) {
            for (int k = 0; k < x; k++) {
                free(tab[k]);
            }
            free(tab);
            return EXIT_FAILURE;
        }
        for (int y = 0; y < Y; y++) {
            tab[x][y] = 10 * x + y;
        }
    }
    printf("%d %d\n", tab[2][1], tab[0][1]);
    for (int x = 0; x < X; x++) {
        free(tab[x]);
    }
    free(tab);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'alloc-tp-ex32', type: 'code', title: 'TP exercice 32 : alloc2D', skills: ['alloc.malloc', 'arr.2d'],
    q: `**Exercice 32 du TP.** Écris :

- \`int **alloc2D(int X, int Y)\` : alloue un tableau à deux dimensions \`tab[X][Y]\` (X colonnes de Y entiers) avec un tableau de pointeurs, et renvoie son adresse, ou \`NULL\` si une allocation échoue. **Sans fuite** : si l'allocation de la colonne \`x\` échoue, libère tout ce qui a déjà été alloué.
- \`void free2D(int **tab, int X)\` : libère tout.

Le \`main\` (fourni) lit X et Y, remplit \`tab[x][y]\` et affiche le tableau (une ligne par \`y\`).`,
    example: '$ ./alloc2D\n3 2\n  0  1  2\n  3  4  5',
    file: 'alloc2D.c',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

/* Écris alloc2D et free2D ici */

` + A2D_MAIN,
    mem: true,
    tests: [
      { name: '3 colonnes, 2 lignes', stdin: '3 2\n', outSol: true },
      { name: '1 colonne, 4 lignes', stdin: '1 4\n', outSol: true },
      { name: '4 colonnes, 3 lignes', stdin: '4 3\n', outSol: true },
      { name: 'le tableau de pointeurs échoue', stdin: '3 2\n', failAlloc: 1, out: 'Erreur d\'allocation\n', code: 1 },
      { name: 'la 2e colonne échoue', stdin: '3 2\n', failAlloc: 3, out: 'Erreur d\'allocation\n', code: 1 },
      { name: 'la dernière colonne échoue', stdin: '3 2\n', failAlloc: 4, out: 'Erreur d\'allocation\n', code: 1 }
    ],
    hints: ['Premier malloc : `X * sizeof(int *)` (des pointeurs). Puis dans une boucle, `tab[x] = malloc(Y * sizeof(int));`.', 'Si `tab[x] == NULL` : les colonnes 0 à x - 1 existent. Libère-les (boucle `for k < x`), puis `free(tab)`, puis `return NULL`.', 'free2D : boucle de `free(tab[x])`, puis `free(tab)`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
` + A2D_FUNCS + A2D_MAIN,
    solExpl: 'C\'est le corrigé du prof (plus `free2D`, que son main n\'appelait pas). Le point délicat est le nettoyage en cas d\'échec **partiel** : sans lui, le test « la 2e colonne échoue » trouverait une fuite (le tableau de pointeurs et la 1re colonne).',
    after: `Le prof propose aussi une variante \`alloc2Dalt\` en **un seul** malloc : \`int (*tab)[Y] = malloc(sizeof(int[Y]) * X);\` (voir la leçon). Et l'exercice 37 (plus bas) range pointeurs **et** données dans un seul bloc.`
  },
  {
    id: 'alloc-qcm-2d', type: 'qcm', title: 'Types des tableaux 2D', skills: ['arr.2d', 'alloc.malloc'],
    q: 'Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Avec `int t[4][5];`, l\'expression `t` (dans `f(t)`) a le type `int (*)[5]`.', ok: true, why: 'Un tableau se convertit en l\'adresse de son premier élément ; ici le premier élément est une **ligne** de 5 int.' },
      { t: '`void f(int **m)` peut recevoir `int t[4][5];` (appel `f(t)`).', why: 'Types incompatibles (avertissement de gcc, puis plantage à l\'exécution) : `t` ne contient aucun pointeur, `m[0]` lirait les int de la 1re ligne comme si c\'était une adresse.' },
      { t: 'Avec `int **tab` alloué colonne par colonne, `tab[1]` et `tab[2]` peuvent être n\'importe où en mémoire.', ok: true, why: 'Chaque colonne est un bloc séparé, à l\'adresse choisie par malloc.' },
      { t: 'Pour un `int **tab` de X colonnes, `free(tab)` libère tout le tableau.', why: '`free(tab)` ne libère que le tableau de **pointeurs** : les X colonnes restent allouées et sont perdues (TP exercice 42).' },
      { t: '`int (*tab)[3] = malloc(5 * sizeof(int[3]));` alloue 5 lignes de 3 int en un seul bloc, libéré par un seul `free(tab)`.', ok: true, why: '15 int contigus ; `tab[i][j]` fonctionne directement.' }
    ]
  },
  {
    id: 'alloc-annale-ex2', type: 'code', title: 'Annale (examen 2, exercice 2) : un tableau de structures', skills: ['alloc.malloc', 'struct.basics'],
    q: `**Sujet d'examen.** Pas de gestion des erreurs pour cet exercice.

- déclarer une structure \`dummy\` composée de deux champs : \`a\` de type \`int\` et \`b\` de type \`float\`,
- écrire une fonction \`main\` qui alloue dynamiquement un tableau \`tab\` de **5** éléments de type \`struct dummy\`,
- écrire les instructions nécessaires afin d'assigner une valeur de type \`dummy\` (a = 5 et b = 3.14) à la **dernière** position de \`tab\`.

**Attention** à bien libérer la mémoire avant de quitter la fonction main.

*Pour les tests : affiche ensuite la dernière case avec \`printf("%d %.2f\\n", …)\`.*`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

`,
    mem: true,
    tests: [{ name: 'dernière case', out: '5 3.14\n' }],
    must: [['struct\\s+dummy\\s*\\{', 'Déclare la structure `struct dummy { … };`.'], ['malloc\\s*\\(', 'Le tableau doit être alloué dynamiquement (malloc).']],
    hints: ['`struct dummy *tab = malloc(5 * sizeof(struct dummy));` : 5 éléments de la taille d\'une structure.', 'La dernière position est l\'indice **4**. On peut affecter une structure entière : `struct dummy d = {5, 3.14}; tab[4] = d;`, ou champ par champ : `tab[4].a = 5; tab[4].b = 3.14;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

struct dummy {
    int a;
    float b;
};

int main(void)
{
    struct dummy *tab = (struct dummy *) malloc(5 * sizeof(struct dummy));
    struct dummy d = {5, 3.14};
    tab[4] = d;
    printf("%d %.2f\n", tab[4].a, tab[4].b);
    free(tab);
    return 0;
}
`,
    solExpl: 'Les points notés : `sizeof(struct dummy)` (pas `sizeof(int) + sizeof(float)` écrit à la main : il peut y avoir du padding), l\'indice **4** pour la dernière case, une valeur de type `struct dummy` (initialisée avec `{5, 3.14}`, ou champ par champ), et le `free`. `tab[4]` est une structure (pas un pointeur) : on utilise le **point**, `tab[4].a` (ou `(tab + 4)->a`).'
  },
  {
    id: 'alloc-vector-lesson', type: 'lesson', title: 'Le vecteur : un tableau qui grandit tout seul', skills: ['alloc.malloc', 'struct.fn'],
    body: `Un **vecteur** (tableau dynamique) regroupe dans une structure tout ce qu'il faut pour gérer un tableau extensible :

\`\`\`c
#define SIZE_STEP 10

typedef struct {
    int *array;     /* le bloc alloué sur le tas */
    int length;     /* nombre de cases UTILISÉES */
    int capacity;   /* nombre de cases RÉSERVÉES */
} Vector;
\`\`\`

## Capacité et longueur

\`\`\`term
 capacity = 10 (cases réservées)
 ┌───┬───┬───┬───┬───┬───┬───┬───┬───┬───┐
 │ 4 │ 1 │ 50│ 2 │ 3 │ ? │ ? │ ? │ ? │ ? │
 └───┴───┴───┴───┴───┴───┴───┴───┴───┴───┘
 length = 5 (cases utilisées)          ↑ prochaine case libre : array[length]
\`\`\`

Appeler realloc à **chaque** ajout coûterait cher (copie possible de tout le tableau à chaque fois). On réserve donc **plus** que nécessaire, et on n'agrandit (de \`SIZE_STEP\` cases) que quand \`length == capacity\`.`,
    annot: [
      { code: 'int vector_push_back(Vector *vector, int elem) {', expl: 'Le vecteur est passé **par adresse** : la fonction modifie sa longueur (et peut-être son tableau).' },
      { code: '    if (vector->length == vector->capacity) {', expl: 'Plein : il faut agrandir.' },
      { code: '        int *tmp = (int *) realloc(vector->array, sizeof(int) * (vector->capacity + SIZE_STEP));', expl: 'Nouvelle taille totale : capacité + 10 cases. Toujours le **pointeur temporaire**.' },
      { code: '        if (tmp == NULL) {', expl: '' },
      { code: '            return 0;', expl: 'Échec : on renvoie 0 sans rien toucher. Le vecteur est intact (ancien tableau toujours valide) : pas de fuite, pas de donnée perdue.' },
      { code: '        }', expl: '' },
      { code: '        vector->array = tmp;', expl: '' },
      { code: '        vector->capacity += SIZE_STEP;', expl: 'On n\'oublie pas de mettre à jour la capacité.' },
      { code: '    }', expl: '' },
      { code: '    vector->array[vector->length] = elem;', expl: 'La première case libre est à l\'indice `length`.' },
      { code: '    vector->length += 1;', expl: '' },
      { code: '    return 1;', expl: 'Succès.' },
      { code: '}', expl: '' }
    ],
    after: `## Gérer les erreurs sans renvoyer une structure

\`vector_pop\` doit à la fois **rendre une valeur** et **dire si ça a marché** (impossible sur un vecteur vide). Solution du prof (c'est aussi la réponse de l'exercice 34, la pile) : la fonction **renvoie un code** (1 = succès, 0 = échec) et écrit la valeur **à une adresse reçue en paramètre** :

\`\`\`c
int vector_pop(Vector *vector, int *res_val) {
    if (vector->length == 0) {
        return 0;
    }
    vector->length--;
    *res_val = vector->array[vector->length];
    return 1;
}
/* appel : if (vector_pop(&l, &val)) printf("%d\\n", val); */
\`\`\`

> [!astuce]
> **Exercice 34 (pile)** : « Un vecteur fait l'affaire » (corrigé du prof). \`push\` = \`vector_push_back\`, \`pop\` = \`vector_pop\`, \`lookup\` = lire \`array[length - 1]\` sans décrémenter, \`free_stack\` = \`vector_free\`.`
  },
  {
    id: 'alloc-tp-ex33', type: 'code', title: 'TP exercice 33 : le vecteur', skills: ['alloc.malloc', 'struct.fn', 'alloc.errors'],
    q: `**Exercice 33 du TP.** La structure \`Vector\`, \`vector_len\`, \`vector_print\` et \`vector_clear\` sont fournies. Écris (conventions du corrigé du prof : **1 = succès, 0 = échec**) :

| Fonction | Rôle |
|---|---|
| \`int vector_init(Vector *vector)\` | alloue \`SIZE_STEP\` cases, longueur 0 |
| \`int vector_push_back(Vector *vector, int elem)\` | ajoute à la fin (agrandit de \`SIZE_STEP\` si plein) |
| \`int vector_push_front(Vector *vector, int elem)\` | ajoute au début (décale tout d'une case) |
| \`int vector_insert(Vector *vector, int elem, int index)\` | insère à l'indice \`index\` (de 0 à length) |
| \`int vector_pop(Vector *vector, int *res_val)\` | retire le dernier, le range dans \`*res_val\` |
| \`int vector_pop_at(Vector *vector, int index, int *res_val)\` | retire l'élément \`index\` (décale la suite) |
| \`void vector_free(Vector *vector)\` | libère le tableau |

Le main (fourni, c'est celui du prof avec deux ajouts) lit d'abord un nombre \`n\` et ajoute \`0, 1, …, n-1\` pour tester l'agrandissement, puis déroule la démonstration du corrigé.`,
    file: 'vector.c',
    starter: VEC_HEAD + String.raw`
/* Écris ici vector_init, vector_push_back, vector_pop, vector_pop_at,
   vector_insert, vector_push_front et vector_free */

` + VEC_MAIN,
    mem: true,
    tests: [
      { name: 'démonstration (n = 0)', stdin: '0\n', outSol: true },
      { name: '25 ajouts : deux agrandissements', stdin: '25\n', outSol: true },
      { name: 'realloc échoue une fois au 11e ajout', stdin: '15\n', failAlloc: 2, outSol: true },
      { name: 'vector_init échoue', stdin: '0\n', failAlloc: 1, out: 'init impossible\n', code: 1 }
    ],
    hints: ['vector_init : `vector->array = malloc(sizeof(int) * SIZE_STEP);`, test NULL (renvoie 0), puis `length = 0`, `capacity = SIZE_STEP`, `return 1`.', 'Insérer à l\'indice `index` : agrandir si plein (comme push_back), puis décaler **de la fin vers index** : `for (int i = length - 1; i >= index; i--) array[i + 1] = array[i];` (dans l\'autre sens, on écraserait tout avec la même valeur), puis `array[index] = elem; length++`.', 'push_front, c\'est `vector_insert(vector, elem, 0)`.', 'pop_at : vérifier `0 <= index < length`, ranger `array[index]` dans `*res_val`, puis décaler la suite d\'une case vers la gauche et décrémenter `length`.'],
    solution: VEC_HEAD + VEC_FUNCS + VEC_MAIN,
    solExpl: 'C\'est le corrigé du prof, avec une simplification : `vector_push_front` réutilise `vector_insert` au lieu de recopier le code. Remarque le test « realloc échoue » : grâce au pointeur temporaire, le 11e ajout est refusé mais les 10 premiers éléments sont intacts, et l\'ajout suivant réussit.',
    after: `> [!examen]
> Le décalage est la partie la plus souvent ratée : pour **insérer**, on décale en partant de la **fin** ; pour **retirer**, en partant de l'indice retiré. Dessine les cases sur ton brouillon avant d'écrire la boucle.`
  },
  {
    id: 'alloc-tp-ex36', type: 'code', title: 'TP exercice 36 : une structure string', skills: ['alloc.malloc', 'str.basics', 'struct.fn'],
    q: `**Exercice 36 du TP.** Une structure \`string\` qui gère dynamiquement sa mémoire (déclarée dans le code de départ). Implémente, **sans utiliser \`<string.h>\`** (comme le corrigé du prof) :

1. \`int string_make(struct string *str, char *s)\` : initialise \`str\` à partir d'une chaîne C (alloue et copie). Renvoie 0, ou -1 si l'allocation échoue.
2. \`void string_destroy(struct string *str)\` : libère la mémoire.
3. \`int string_clone(struct string *dest, struct string *src)\` : copie **indépendante** de \`src\` dans \`dest\` (0 ou -1).
4. \`int string_append(struct string *dest, struct string *src)\` : ajoute \`src\` à la fin de \`dest\`, en réallouant (0 ou -1).
5. \`int string_compare(struct string *str1, struct string *str2)\` : négatif, nul ou positif (ordre alphabétique, comme strcmp).
6. \`void string_print(struct string *str)\` : affiche la chaîne (sans retour à la ligne).

Le main de test est celui du corrigé du prof (il affiche le signe de \`string_compare\`).`,
    file: 'string.c',
    starter: STR_HEAD + String.raw`
/* Écris les 6 fonctions ici */

` + STR_MAIN,
    mem: true,
    tests: [{ name: 'test complet du prof', outSol: true }],
    hints: ['string_make : compte d\'abord la longueur (boucle jusqu\'au `\'\\0\'`), alloue **longueur + 1** octets (pour le `\'\\0\'`), copie avec `i <= len`.', 'string_clone : même chose à partir de `src->data` et `src->length`. Une copie de structure (`*dest = *src`) ne suffit **pas** : les deux partageraient le même bloc (et le double free arriverait au destroy).', 'string_append : `realloc(dest->data, dest->length + src->length + 1)`, puis copie src à partir de l\'indice `dest->length` (cela écrase l\'ancien `\'\\0\'`), `\'\\0\'` compris.', 'string_compare : parcourir tant que les deux chaînes ont des caractères ; au premier caractère différent, renvoyer la différence ; sinon la plus courte est la plus petite.'],
    solution: STR_HEAD + STR_FUNCS + STR_MAIN,
    solExpl: 'C\'est le corrigé du prof. Deux pièges vérifiés par valgrind : allouer **len + 1** (sinon le `\'\\0\'` déborde : « Invalid write of size 1 ») et faire un **vrai** clone (sinon s3.data[0] = \'Y\' modifierait aussi s1, et `string_destroy(&s3)` libérerait un bloc déjà libéré).'
  },
  {
    id: 'alloc-tp-ex37', type: 'code', title: 'TP exercice 37 (difficile) : un tableau 2D en un seul malloc', skills: ['alloc.malloc', 'arr.2d', 'ptr.arith'],
    q: `**Exercice 37 du TP (difficile).** On veut un tableau 2D \`tab[i][j]\` (de \`short\`) utilisable avec deux crochets, mais en n'utilisant qu'**un seul appel à malloc**. Écris \`short **alloc2D_unique(int cols, int rows)\` (NULL en cas d'échec). Le main fourni le remplit, l'affiche et le libère avec **un seul** \`free\`.

Conseils du sujet :
- commencer par calculer la taille totale à allouer : d'abord les **pointeurs** (un par colonne), puis **toutes les données** ;
- se demander s'il vaut mieux mettre les adresses avant ou après les données ;
- si des pointeurs sont en jeu, quelles sont les valeurs de ces adresses ?

*Un test vérifie que tu ne fais qu'une allocation : il fait échouer la 2e.*`,
    example: '$ ./unique\n3 2\n  0 10 20\n  1 11 21',
    file: 'unique.c',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

/* Écris alloc2D_unique ici */

` + ONE_MAIN,
    mem: true,
    tests: [
      { name: '3 colonnes, 2 lignes', stdin: '3 2\n', outSol: true },
      { name: '2 colonnes, 5 lignes', stdin: '2 5\n', outSol: true },
      { name: 'une seule allocation', stdin: '4 3\n', failAlloc: 2, outSol: true },
      { name: 'le malloc échoue', stdin: '3 2\n', failAlloc: 1, out: 'Erreur d\'allocation\n', code: 1 }
    ],
    hints: ['Taille totale : `cols * sizeof(short *) + cols * rows * sizeof(short)` octets.', 'Les données commencent juste après les `cols` pointeurs : `short *data = (short *) (tab + cols);` (`tab + cols` saute cols **pointeurs**).', 'Puis chaque `tab[i]` pointe sur le début de sa colonne : `tab[i] = data + i * rows;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
` + ONE_FUNC + ONE_MAIN,
    solExpl: 'C\'est le corrigé du prof (fonction extraite de son main). Les pointeurs sont placés **avant** les données : `tab` est alors à la fois l\'adresse du bloc et celle du tableau de pointeurs, et un seul `free(tab)` libère tout. Ici les pointeurs (8 octets) sont alignés au début du bloc, et les shorts (2 octets) juste après : l\'alignement est bon. Dans l\'autre sens (données puis pointeurs), il faudrait vérifier que les pointeurs tombent sur une adresse multiple de 8.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.allocation = `## Les 4 fonctions (\`<stdlib.h>\`)

| Appel | Effet | Échec |
|---|---|---|
| \`p = malloc(n * sizeof(T))\` | n éléments **non initialisés** | NULL |
| \`p = calloc(n, sizeof(T))\` | n éléments **à 0** | NULL |
| \`tmp = realloc(p, n2 * sizeof(T))\` | nouvelle taille **totale** ; copie ; peut **déplacer** | NULL, **p intact** |
| \`free(p)\` | rend le bloc (\`free(NULL)\` : rien) | — |

## Le squelette

\`\`\`c
int *t = malloc(n * sizeof(int));
if (t == NULL) {
    return EXIT_FAILURE;          /* ou return NULL dans une fonction */
}
/* … utiliser t[0] … t[n-1] … */
free(t);
\`\`\`

## realloc sans fuite

\`\`\`c
int *tmp = realloc(t, 2 * n * sizeof(int));
if (tmp == NULL) {
    free(t);                      /* l'ancien bloc existe toujours */
    return EXIT_FAILURE;
}
t = tmp;                          /* tout pointeur vers l'ancien bloc est à recalculer */
\`\`\`

## Échec partiel : libérer ce qui existe déjà

\`\`\`c
int **tab = malloc(X * sizeof(int *));
if (tab == NULL) return NULL;
for (int x = 0; x < X; x++) {
    tab[x] = malloc(Y * sizeof(int));
    if (tab[x] == NULL) {
        for (int k = 0; k < x; k++) free(tab[k]);
        free(tab);
        return NULL;
    }
}
/* libération : chaque tab[x], PUIS tab */
\`\`\`

## Modifier le pointeur de l'appelant

\`\`\`c
void my_realloc(int **ptr, int new_size) {
    int *tmp = realloc(*ptr, new_size * sizeof(int));
    if (tmp == NULL) { free(*ptr); *ptr = NULL; return; }
    *ptr = tmp;
}
/* appel : my_realloc(&t, 6); */
\`\`\`

## Vecteur

\`array\` (bloc), \`length\` (cases utilisées), \`capacity\` (cases réservées). Agrandir de \`SIZE_STEP\` quand \`length == capacity\`. Renvoyer 1/0 et rendre la valeur par un \`int *res_val\`.

## Erreurs et valgrind

\`gcc -Wall -g -o p p.c\` puis \`valgrind --leak-check=full ./p\`

| Message | Erreur |
|---|---|
| \`Invalid write/read of size N\` + « bytes after a block » | débordement (\`<= n\`) |
| « inside a block … free'd » | utilisation après free (ou après realloc) |
| \`Invalid free()\` | double free, ou free d'une adresse non allouée |
| \`definitely lost\` | fuite : un malloc sans free |
| \`indirectly lost\` | perdu via un bloc lui-même perdu (liste) |
| \`Conditional jump … uninitialised\` | lecture d'une valeur jamais écrite |

Objectif : « All heap blocks were freed » et « ERROR SUMMARY: 0 errors ».

## Pièges d'examen

- \`malloc(n)\` au lieu de \`malloc(n * sizeof(int))\`.
- \`sizeof(p)\` sur un pointeur = 8, pas la taille du bloc.
- \`p = realloc(p, …)\`.
- \`free\` d'une adresse non renvoyée par malloc (\`t + 1\`, \`&x\`), ou deux fois.
- Un \`int t[X][Y]\` n'est **pas** un \`int **\`.
- Chaîne : allouer **longueur + 1** pour le \`'\\0'\`.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
