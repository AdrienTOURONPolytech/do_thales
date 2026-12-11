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

const VECTOR_MAIN = String.raw`int main(void)
{
    Vector v;
    int val, res, n;
    if (!vector_init(&v)) {
        printf("init impossible\n");
        return EXIT_FAILURE;
    }
    scanf("%d", &n);
    for (int i = 1; i <= n; i++) {
        if (!vector_push_back(&v, i)) {
            printf("push_back %d impossible\n", i);
        }
    }
    vector_print(&v);
    res = vector_push_front(&v, 100);
    printf("push_front 100 : %d\n", res);
    res = vector_insert(&v, 50, 2);
    printf("insert 50 en 2 : %d\n", res);
    vector_print(&v);
    res = vector_insert(&v, 7, 99);
    printf("insert 7 en 99 : %d\n", res);
    res = vector_pop(&v, &val);
    if (res) {
        printf("pop : %d\n", val);
    }
    res = vector_pop_at(&v, 1, &val);
    if (res) {
        printf("pop_at 1 : %d\n", val);
    }
    res = vector_pop_at(&v, vector_len(&v), &val);
    printf("pop_at %d : %d\n", vector_len(&v), res);
    vector_print(&v);
    printf("len : %d, capacite : %d\n", vector_len(&v), v.capacity);
    vector_clear(&v);
    res = vector_pop(&v, &val);
    printf("pop sur vide : %d\n", res);
    vector_free(&v);
    printf("apres free : %d %d %s\n", v.length, v.capacity, v.array == NULL ? "NULL" : "pas NULL");
    return 0;
}
`;

const VECTOR_FNS = String.raw`#include <stdio.h>
#include <stdlib.h>

#define SIZE_STEP 4

typedef struct {
    int *array;
    int length;
    int capacity;
} Vector;

int vector_init(Vector *vector) {
    vector->array = (int *) malloc(sizeof(int) * SIZE_STEP);
    if (vector->array == NULL) {
        return 0;
    }
    vector->length = 0;
    vector->capacity = SIZE_STEP;
    return 1;
}

/* agrandit le tableau s'il est plein (1 = OK, 0 = échec, vecteur inchangé) */
int vector_grow(Vector *vector) {
    if (vector->length < vector->capacity) {
        return 1;
    }
    int *tmp = (int *) realloc(vector->array, sizeof(int) * (vector->capacity + SIZE_STEP));
    if (tmp == NULL) {
        return 0;
    }
    vector->array = tmp;
    vector->capacity += SIZE_STEP;
    return 1;
}

int vector_push_back(Vector *vector, int elem) {
    if (!vector_grow(vector)) {
        return 0;
    }
    vector->array[vector->length] = elem;
    vector->length += 1;
    return 1;
}

int vector_insert(Vector *vector, int elem, int index) {
    if (index > vector->length || index < 0) {
        return 0;
    }
    if (!vector_grow(vector)) {
        return 0;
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

void vector_free(Vector *vector) {
    free(vector->array);
    vector->array = NULL;
    vector->length = 0;
    vector->capacity = 0;
}

/* ---- fourni ---- */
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

const STACK_MAIN = String.raw`int main(void)
{
    Stack s;
    char cmd[16];
    int v;
    if (!stack_init(&s)) {
        printf("init impossible\n");
        return EXIT_FAILURE;
    }
    while (scanf("%15s", cmd) == 1) {
        if (strcmp(cmd, "push") == 0) {
            scanf("%d", &v);
            if (!stack_push(&s, v)) {
                printf("push impossible\n");
            }
        } else if (strcmp(cmd, "pop") == 0) {
            if (stack_pop(&s, &v)) {
                printf("pop -> %d\n", v);
            } else {
                printf("pile vide\n");
            }
        } else if (strcmp(cmd, "top") == 0) {
            if (stack_lookup(&s, &v)) {
                printf("sommet : %d\n", v);
            } else {
                printf("pile vide\n");
            }
        } else if (strcmp(cmd, "len") == 0) {
            printf("taille : %d\n", stack_len(&s));
        }
    }
    stack_free(&s);
    return EXIT_SUCCESS;
}
`;

const STACK_FNS = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SIZE_STEP 4

typedef struct {
    int *data;
    int length;
    int capacity;
} Stack;

int stack_init(Stack *s) {
    s->data = malloc(SIZE_STEP * sizeof(int));
    if (s->data == NULL) {
        return 0;
    }
    s->length = 0;
    s->capacity = SIZE_STEP;
    return 1;
}

int stack_push(Stack *s, int elem) {
    if (s->length == s->capacity) {
        int *tmp = realloc(s->data, (s->capacity + SIZE_STEP) * sizeof(int));
        if (tmp == NULL) {
            return 0;
        }
        s->data = tmp;
        s->capacity += SIZE_STEP;
    }
    s->data[s->length] = elem;
    s->length++;
    return 1;
}

int stack_pop(Stack *s, int *res) {
    if (s->length == 0) {
        return 0;
    }
    s->length--;
    *res = s->data[s->length];
    return 1;
}

int stack_lookup(Stack *s, int *res) {
    if (s->length == 0) {
        return 0;
    }
    *res = s->data[s->length - 1];
    return 1;
}

int stack_len(Stack *s) {
    return s->length;
}

void stack_free(Stack *s) {
    free(s->data);
    s->data = NULL;
    s->length = 0;
    s->capacity = 0;
}

`;

const STRING_MAIN = String.raw`int signe(int x) {
    return (x > 0) - (x < 0);
}

int main(void) {
    struct string s1, s2, s3;
    char a[50], b[50];
    scanf("%49s %49s", a, b);

    printf("=== Test complet ===\n");
    if (string_make(&s1, a) != 0) {
        printf("erreur\n");
        return EXIT_FAILURE;
    }
    if (string_make(&s2, b) != 0) {
        printf("erreur\n");
        string_destroy(&s1);
        return EXIT_FAILURE;
    }
    if (string_clone(&s3, &s1) != 0) {
        printf("erreur\n");
        string_destroy(&s1);
        string_destroy(&s2);
        return EXIT_FAILURE;
    }

    printf("s1: ");
    string_print(&s1);
    printf("\ns2: ");
    string_print(&s2);
    printf("\ns3 (clone de s1): ");
    string_print(&s3);
    printf("\n");
    printf("compare(s1, s3) = %d\n", signe(string_compare(&s1, &s3)));
    printf("compare(s1, s2) = %d\n", signe(string_compare(&s1, &s2)));

    /* Modification du clone pour vérifier l'indépendance */
    s3.data[0] = 'Y';
    printf("\nApres modification de s3:\n");
    printf("s1: ");
    string_print(&s1);
    printf(" (inchange)\ns3: ");
    string_print(&s3);
    printf(" (modifie)\n");
    printf("compare(s1, s3) = %d\n", signe(string_compare(&s1, &s3)));

    /* Append */
    if (string_append(&s1, &s2) != 0) {
        printf("\nappend impossible\n");
    } else {
        printf("\nApres append(s1, s2):\n");
    }
    printf("s1: ");
    string_print(&s1);
    printf(" (%zu caracteres)\n", s1.length);
    printf("compare(s1, s2) = %d\n", signe(string_compare(&s1, &s2)));

    /* Nettoyage */
    string_destroy(&s1);
    string_destroy(&s2);
    string_destroy(&s3);
    return 0;
}
`;

const STRING_FNS = String.raw`#include <stdio.h>
#include <stdlib.h>

/* Structure pour représenter une chaîne de caractères */
struct string {
    char *data;     /* Pointeur vers les données de la chaîne */
    size_t length;  /* Longueur de la chaîne (sans le '\0') */
};

/**
 * Initialise une instance de string à partir d'une chaîne C
 * Retourne 0 en cas de succès, -1 en cas d'erreur
 */
int string_make(struct string *str, char *s) {
    /* Calcul de la longueur */
    size_t len = 0;
    while (s[len] != '\0') {
        len++;
    }

    str->data = (char *)malloc((len + 1) * sizeof(char));

    if (str->data == NULL) {
        return -1; /* Échec de l'allocation */
    }

    /* Copie des caractères, y compris le '\0' */
    for (size_t i = 0; i <= len; i++) {
        str->data[i] = s[i];
    }

    str->length = len;

    return 0;
}

/**
 * Libère la mémoire occupée par la chaîne
 */
void string_destroy(struct string *str) {
    free(str->data);
    str->data = NULL;
    str->length = 0;
}

/**
 * Clone la chaîne src dans la chaîne dest
 * Retourne 0 en cas de succès, -1 en cas d'erreur
 */
int string_clone(struct string *dest, struct string *src) {
    dest->data = (char *)malloc((src->length + 1) * sizeof(char));

    if (dest->data == NULL) {
        return -1; /* Échec de l'allocation */
    }

    /* Copie des caractères, y compris le '\0' */
    for (size_t i = 0; i <= src->length; i++) {
        dest->data[i] = src->data[i];
    }

    dest->length = src->length;

    return 0;
}

/**
 * Concatène la chaîne src à la fin de dest
 * Retourne 0 en cas de succès, -1 en cas d'erreur
 */
int string_append(struct string *dest, struct string *src) {
    size_t new_length = dest->length + src->length;
    char *new_data = (char *)realloc(dest->data, (new_length + 1) * sizeof(char));

    if (new_data == NULL) {
        return -1; /* Échec de la réallocation */
    }

    dest->data = new_data;

    /* Copie de src à la fin de dest */
    /* On notera que le '\0' initialement présent à la fin de "dest"
     * est écrasé par le premier caractère de "src" */
    for (size_t i = 0; i <= src->length; i++) {
        dest->data[dest->length + i] = src->data[i];
    }

    dest->length = new_length;

    return 0;
}

/**
 * Compare lexicographiquement str1 et str2
 * Retourne < 0 si str1 < str2, 0 si str1 == str2, > 0 si str1 > str2
 */
int string_compare(struct string *str1, struct string *str2) {
    size_t i = 0;

    /* Comparaison caractère par caractère */
    while (i < str1->length && i < str2->length) {
        if (str1->data[i] != str2->data[i]) {
            return str1->data[i] - str2->data[i];
        }
        i++;
    }

    /* Si tous les caractères sont égaux, comparer les longueurs */
    if (str1->length < str2->length) {
        return -1;
    }
    if (str1->length > str2->length) {
        return 1;
    }
    return 0;
}

/**
 * Affiche la chaîne sur la sortie standard
 */
void string_print(struct string *str) {
    printf("%s", str->data);
}

`;

const HISTO_PRINT_MAIN = String.raw`/* Exercice 13 (fourni) : affichage */
void print(Histo *histo) {
    for (int row = histo->max_height; row >= 1; row--) {
        for (int d = 0; d < histo->length; d++) {
            if (histo->days[d].length >= row) {
                printf(" %3d", histo->days[d].measures[row - 1]);
            } else {
                printf("    ");
            }
        }
        printf("\n");
    }
    for (int d = 0; d < histo->length; d++) {
        printf("----");
    }
    printf("\n");
    for (int d = 0; d < histo->length; d++) {
        printf(" %3d", histo->days[d].sum_measures);
    }
    printf("\n");
    if (histo->length > 0) {
        printf("Total : %d, Moyenne : %.3f\n", histo->sum_measures, (double) histo->sum_measures / histo->length);
    }
}

int main(void)
{
    Histo h;
    char cmd[16];
    init_histo(&h);
    while (scanf("%15s", cmd) == 1) {
        if (strcmp(cmd, "jour") == 0) {
            int k, m;
            Day d;
            scanf("%d", &k);
            init_day(&d);
            for (int j = 0; j < k; j++) {
                scanf("%d", &m);
                add_measure(&d, m);
            }
            add_day(&h, d);
        } else if (strcmp(cmd, "ajout") == 0) {
            int i, m;
            scanf("%d %d", &i, &m);
            add_measure_to_day(&h, i, m);
        } else if (strcmp(cmd, "suppr") == 0) {
            int i;
            scanf("%d", &i);
            remove_day(&h, i);
        } else if (strcmp(cmd, "affiche") == 0) {
            print(&h);
        }
    }
    free_histo(&h);
    return 0;
}
`;

const HISTO_FNS = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define STEP 4

struct day {
    int *measures;
    int capacity;
    int length;
    int sum_measures;
};
typedef struct day Day;

struct histo {
    Day *days;
    int capacity;
    int length;
    int sum_measures;
    int max_height;
};
typedef struct histo Histo;

/* Exercice 5 */
void init_day(Day *day) {
    day->measures = malloc(STEP * sizeof(int));
    day->capacity = STEP;
    day->length = 0;
    day->sum_measures = 0;
}

/* Exercice 6 */
void add_measure(Day *day, int measure) {
    if (day->length == day->capacity) {
        day->measures = realloc(day->measures, (day->capacity + STEP) * sizeof(int));
        day->capacity += STEP;
    }
    day->measures[day->length] = measure;
    day->length++;
    day->sum_measures += measure;
}

/* Exercice 7 */
void init_histo(Histo *histo) {
    histo->days = malloc(STEP * sizeof(Day));
    histo->capacity = STEP;
    histo->length = 0;
    histo->sum_measures = 0;
    histo->max_height = 0;
}

/* Exercice 8 */
void add_day(Histo *histo, Day day) {
    if (histo->length == histo->capacity) {
        histo->days = realloc(histo->days, (histo->capacity + STEP) * sizeof(Day));
        histo->capacity += STEP;
    }
    histo->days[histo->length] = day;
    histo->length++;
    histo->sum_measures += day.sum_measures;
    if (day.length > histo->max_height) {
        histo->max_height = day.length;
    }
}

/* Exercice 10 */
void add_measure_to_day(Histo *histo, int index, int measure) {
    Day *day = &histo->days[index];
    add_measure(day, measure);
    histo->sum_measures += measure;
    if (day->length > histo->max_height) {
        histo->max_height = day->length;
    }
}

/* Exercice 11 */
void remove_day(Histo *histo, int index) {
    histo->sum_measures -= histo->days[index].sum_measures;
    free(histo->days[index].measures);
    for (int i = index; i < histo->length - 1; i++) {
        histo->days[i] = histo->days[i + 1];
    }
    histo->length--;
    histo->max_height = 0;
    for (int i = 0; i < histo->length; i++) {
        if (histo->days[i].length > histo->max_height) {
            histo->max_height = histo->days[i].length;
        }
    }
}

/* Exercice 12 */
void free_histo(Histo *histo) {
    for (int i = 0; i < histo->length; i++) {
        free(histo->days[i].measures);
    }
    free(histo->days);
    histo->days = NULL;
    histo->length = 0;
    histo->capacity = 0;
    histo->sum_measures = 0;
    histo->max_height = 0;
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
  },
  {
    id: 'alloc-erreurs', type: 'lesson', title: 'Les erreurs mémoire et valgrind', skills: ['alloc.errors'],
    body: `Les erreurs d'allocation sont sournoises : le programme **semble marcher**, puis plante ailleurs, plus tard, ou seulement sur une autre machine. Il faut savoir les reconnaître **en lisant le code** (examen sur papier) et avec **valgrind** (en TP).

## Le catalogue

| Erreur | Exemple | Conséquence |
|---|---|---|
| **Fuite** (*memory leak*) | un \`malloc\` sans \`free\`, ou l'adresse écrasée | la mémoire n'est rendue qu'à la fin du processus |
| **Débordement** (*off-by-one*) | \`for (i = 0; i <= n; i++) t[i] = …\` | écrit hors du bloc : corrompt le tas |
| **Utilisation après free** (*use after free*) | \`free(t); printf("%d", t[0]);\` | lit une zone rendue (peut-être déjà réutilisée) |
| **Double free** | \`free(t); … free(t);\` | le programme s'arrête : *free(): double free detected* |
| **free invalide** | \`free(&x)\`, \`free(t + 1)\` | *free(): invalid pointer* (on ne libère que l'adresse **reçue** de malloc) |
| **Valeur non initialisée** | lire \`malloc(…)[0]\` sans l'avoir écrit | valeur imprévisible |
| **Pas de test de NULL** | \`t = malloc(…); t[0] = 1;\` | *Segmentation fault* si l'allocation échoue |
| **Pointeur périmé après realloc** | \`p = &t[1]; t = realloc(…); *p\` | même chose qu'un use after free |

## Lire un rapport de valgrind

On compile avec \`-g\` (pour avoir les numéros de ligne) puis on lance \`valgrind ./prog\` :

\`\`\`term
==4242== Invalid write of size 4
==4242==    at 0x1091B4: main (main.c:12)
==4242==  Address 0x4a8e054 is 0 bytes after a block of size 20 alloc'd
...
==4242== HEAP SUMMARY:
==4242==     in use at exit: 20 bytes in 1 blocks
==4242==   total heap usage: 2 allocs, 1 frees, 1,044 bytes allocated
==4242==
==4242== 20 bytes in 1 blocks are definitely lost in loss record 1 of 1
==4242==    at 0x4846828: malloc (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)
==4242==    by 0x10919E: main (main.c:7)
\`\`\`

- **Invalid write / read of size 4** : un accès de 4 octets (un int) hors d'un bloc valide, **ligne 12**. « 0 bytes after a block of size 20 » : juste après la fin d'un bloc de 5 int → typiquement un \`<=\` au lieu de \`<\`.
- **definitely lost** : un bloc dont **plus aucun pointeur** ne connaît l'adresse, alloué **ligne 7** (la ligne du malloc, pas celle où il fallait le free !).
- **total heap usage: 2 allocs, 1 frees** : un free de moins que de malloc. Le bloc de 1024 octets est le tampon de \`printf\`, libéré par la bibliothèque.
- Le but : **« All heap blocks were freed -- no leaks are possible »** et **« ERROR SUMMARY: 0 errors »**.

> [!astuce]
> Dans ce site, le terminal accepte \`valgrind ./prog\`, et l'onglet **Mémoire pas à pas** signale aussi chaque accès invalide au moment où il se produit.`,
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
    printf("%d\n", t[4]);
    return EXIT_SUCCESS;              /* et pas de free */
}
`
  },
  {
    id: 'alloc-qcm-erreurs', type: 'qcm', title: 'Reconnaître les erreurs mémoire', skills: ['alloc.errors'],
    q: 'Chaque extrait commence par `int *t = malloc(4 * sizeof(int));` (on suppose que l\'allocation réussit). Lesquels sont **corrects** ?',
    choices: [
      { t: '`for (int i = 0; i < 4; i++) t[i] = 0; free(t);`', ok: true, why: 'Indices 0 à 3, puis un free : parfait.' },
      { t: '`t[4] = 1; free(t);`', why: 'L\'indice 4 est **hors du bloc** (cases 0 à 3) : *Invalid write of size 4*.' },
      { t: '`free(t); t = NULL; free(t);`', ok: true, why: '`free(NULL)` ne fait **rien** : c\'est justement l\'intérêt de remettre le pointeur à NULL après free.' },
      { t: '`int *u = t; free(t); free(u);`', why: '`u` et `t` contiennent la **même adresse** : c\'est un double free (le programme s\'arrête).' },
      { t: '`t++; free(t);`', why: 'On ne peut libérer que l\'adresse **exacte** renvoyée par malloc : *free(): invalid pointer*. Ne déplace jamais le pointeur d\'origine, utilise un second pointeur.' },
      { t: '`t = malloc(8 * sizeof(int)); free(t);`', why: 'Le premier bloc n\'a jamais été libéré et son adresse vient d\'être écrasée : **fuite** de 16 octets.' },
      { t: '`int *p = t + 3; *p = 7; free(t);`', ok: true, why: '`p` est un second pointeur dans le bloc (case 3) : l\'accès est valide, et on libère bien l\'adresse d\'origine `t`.' }
    ]
  },
  {
    id: 'alloc-shell-valgrind', type: 'shell', title: 'Trouver une fuite avec valgrind', skills: ['alloc.errors', 'env.compile'],
    files: { 'fuite.c': String.raw`#include <stdio.h>
#include <stdlib.h>

/* renvoie un tableau de n carrés, alloué dans le tas */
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
    for (int n = 1; n <= 3; n++) {
        int *t = carres(n);
        if (t == NULL) {
            return EXIT_FAILURE;
        }
        printf("dernier carre pour n = %d : %d\n", n, t[n - 1]);
    }
    return EXIT_SUCCESS;
}
` }, edit: 'fuite.c', noRunButton: true,
    q: `Le programme \`fuite.c\` affiche des résultats justes… mais il perd de la mémoire. On va le prouver avec valgrind, puis le corriger.

1. Compile avec les numéros de ligne : \`gcc -Wall -g fuite.c -o fuite\`
2. Lance \`valgrind ./fuite\` et lis le **HEAP SUMMARY** et le **LEAK SUMMARY**.
3. Corrige le code dans l'éditeur, recompile, et relance valgrind jusqu'à obtenir « All heap blocks were freed ».`,
    goals: [
      { id: 'c', text: 'Compile `fuite.c` en `fuite` (avec `-g`).', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'fuite' && ev.args.includes('-g'), expl: '`-g` ajoute les informations de débogage : valgrind pourra citer les numéros de ligne.' },
      { id: 'v', after: 'c', text: 'Lance `valgrind ./fuite` et observe les blocs *definitely lost*.', check: (ev) => ev.type === 'run' && ev.valgrind && ev.result && ev.result.leaks && ev.result.leaks.blocks.some((b) => b.cat === 'definite'), expl: '3 blocs perdus (4 + 8 + 12 octets), tous alloués **ligne 6**, dans `carres`. Mais l\'oubli est dans **main** : c\'est lui qui reçoit les tableaux et ne les rend jamais.' },
      { id: 'f', after: 'v', text: 'Corrige, recompile et relance valgrind : plus aucune fuite.', check: (ev) => ev.type === 'run' && ev.valgrind && ev.result && ev.result.leaks && !ev.result.leaks.blocks.some((b) => b.cat === 'definite' || b.cat === 'indirect') && /n = 3 : 4/.test(ev.result.stdout), expl: 'Un `free(t);` après le printf, dans la boucle : chaque tour libère le tableau qu\'il a reçu.' }
    ],
    after: `> [!retenir]
> valgrind indique **où le bloc a été alloué**, pas où il aurait fallu le libérer. Il faut ensuite suivre l'adresse : qui la reçoit, et à quel moment on n'en a plus besoin ?`
  },
  {
    id: 'alloc-bug-err1', type: 'bug', title: 'TP exercice 38 : chercher l\'erreur (1)', skills: ['alloc.errors', 'arr.basics'],
    q: `**Exercices 38 à 42 du TP : « Chercher l'erreur ».** Les fichiers \`allocation_error_N.c\` sont sur Moodle ; ici, chaque programme est **recréé** à partir de l'erreur décrite dans le corrigé du prof.

Ce programme range 0, 10, 20, 30, 40 dans un tableau dynamique et affiche leur somme, **100**. Il affiche autre chose, et valgrind signale des accès invalides. Trouve et corrige l'erreur.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *tab = malloc(n * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i <= n; i++) {
        tab[i] = i * 10;
    }
    int sum = 0;
    for (int i = 0; i <= n; i++) {
        sum += tab[i];
    }
    printf("somme = %d\n", sum);
    free(tab);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'somme', out: 'somme = 100\n' }],
    memcheck: true,
    hints: ['Combien de tours font les boucles ? Quels indices sont valides pour un bloc de n int ?', 'Erreur de type *off-by-one*, lignes 11 et 15 : il faut `i < n`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 5;
    int *tab = malloc(n * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        tab[i] = i * 10;
    }
    int sum = 0;
    for (int i = 0; i < n; i++) {
        sum += tab[i];
    }
    printf("somme = %d\n", sum);
    free(tab);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Corrigé du prof (solution 37) : « Erreur de type off-by-one, lignes 11 et 15. Il faut utiliser `< n` dans les conditions des boucles. » Avec `<=`, on écrit `tab[5]`, 4 octets après la fin du bloc : gcc ne dit rien, et le programme ne plante pas forcément (malloc arrondit souvent la taille des blocs)… c\'est pourquoi l\'erreur passe inaperçue sans valgrind.'
  },
  {
    id: 'alloc-bug-err2', type: 'bug', title: 'TP exercice 39 : chercher l\'erreur (2)', skills: ['alloc.errors', 'str.lib'],
    q: `Ce programme met des mots en majuscules. L'affichage est correct, mais valgrind n'est pas content. Trouve et corrige l'erreur (sans modifier la fonction \`majuscules\`, qui est correcte).`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

/* renvoie une copie en majuscules de mot (à libérer avec free) */
char *majuscules(const char *mot) {
    size_t n = strlen(mot);
    char *res = malloc(n + 1);
    if (res == NULL) {
        return NULL;
    }
    for (size_t i = 0; i <= n; i++) {
        res[i] = toupper(mot[i]);
    }
    return res;
}

int main(void)
{
    char *mots[] = {"chat", "chien", "poisson"};
    for (int i = 0; i < 3; i++) {
        char *m = majuscules(mots[i]);
        if (m == NULL) {
            return EXIT_FAILURE;
        }
        printf("%s\n", m);
    }
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'trois mots', out: 'CHAT\nCHIEN\nPOISSON\n' }],
    memcheck: true,
    hints: ['Combien de malloc ? Combien de free ?', 'La zone allouée à chaque itération n\'est jamais libérée : ajoute `free(m);` après le printf, **dans** la boucle.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>

/* renvoie une copie en majuscules de mot (à libérer avec free) */
char *majuscules(const char *mot) {
    size_t n = strlen(mot);
    char *res = malloc(n + 1);
    if (res == NULL) {
        return NULL;
    }
    for (size_t i = 0; i <= n; i++) {
        res[i] = toupper(mot[i]);
    }
    return res;
}

int main(void)
{
    char *mots[] = {"chat", "chien", "poisson"};
    for (int i = 0; i < 3; i++) {
        char *m = majuscules(mots[i]);
        if (m == NULL) {
            return EXIT_FAILURE;
        }
        printf("%s\n", m);
        free(m);
    }
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Corrigé du prof (solution 38) : « La zone mémoire allouée à chaque itération n\'est jamais libérée. » Le `free` doit être **dans** la boucle : après la boucle, `m` n\'existe plus (et seule la dernière adresse serait connue). `n + 1` : la place du `\'\\0\'` (copié par le `<=` de la boucle, ici volontaire).'
  },
  {
    id: 'alloc-bug-err3', type: 'bug', title: 'TP exercice 40 : chercher l\'erreur (3)', skills: ['alloc.errors'],
    q: `Ce programme double la taille d'un tableau avec realloc. Il fonctionne quand la mémoire ne manque pas… Le test 2 simule un **échec de realloc** : le programme doit afficher \`plus de memoire\`, quitter avec le code 1 **sans fuite**. Corrige.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 4;
    int *tab = malloc(n * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        tab[i] = i + 1;
    }
    n = 2 * n;
    tab = realloc(tab, n * sizeof(int));
    if (tab == NULL) {
        printf("plus de memoire\n");
        return EXIT_FAILURE;
    }
    for (int i = n / 2; i < n; i++) {
        tab[i] = i + 1;
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    free(tab);
    return EXIT_SUCCESS;
}
`,
    tests: [
      { name: 'tout réussit', out: '1 2 3 4 5 6 7 8 \n', code: 0 },
      { name: 'realloc échoue', failAlloc: 2, out: 'plus de memoire\n', code: 1 }
    ],
    bugTest: 1,
    memcheck: true,
    hints: ['Que vaut `tab` après la ligne du realloc, si realloc échoue ? Où est passée l\'adresse de l\'ancien bloc ?', 'Stocke le retour dans `int *tmp`, et en cas d\'échec : `free(tab);` avant de quitter. Sinon : `tab = tmp;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    int n = 4;
    int *tab = malloc(n * sizeof(int));
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < n; i++) {
        tab[i] = i + 1;
    }
    n = 2 * n;
    int *tmp = realloc(tab, n * sizeof(int));
    if (tmp == NULL) {
        printf("plus de memoire\n");
        free(tab);
        return EXIT_FAILURE;
    }
    tab = tmp;
    for (int i = n / 2; i < n; i++) {
        tab[i] = i + 1;
    }
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    free(tab);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Corrigé du prof (solution 39) : « Si realloc échoue, un pointeur NULL est renvoyé, et il y a une fuite de mémoire. » `tab = realloc(tab, …)` écrase la seule copie de l\'adresse de l\'ancien bloc, qui n\'a **pas** été libéré.'
  },
  {
    id: 'alloc-bug-err4', type: 'bug', title: 'TP exercice 41 : chercher l\'erreur (4)', skills: ['alloc.errors', 'ptr.arith'],
    q: `Ce programme devrait afficher \`mesures : 10 20 1000\`. La deuxième valeur est fausse (et valgrind signale une lecture invalide). Trouve et corrige l'erreur.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void)
{
    int *values = malloc(2 * sizeof(int));
    if (values == NULL) {
        return EXIT_FAILURE;
    }
    values[0] = 10;
    values[1] = 20;
    int *p_second_value = &values[1];

    char *name = malloc(16);
    if (name == NULL) {
        free(values);
        return EXIT_FAILURE;
    }
    strcpy(name, "mesures");

    int *tmp = realloc(values, 100 * sizeof(int));
    if (tmp == NULL) {
        free(values);
        free(name);
        return EXIT_FAILURE;
    }
    values = tmp;
    for (int i = 2; i < 100; i++) {
        values[i] = 10 * (i + 1);
    }
    printf("%s : %d %d %d\n", name, values[0], *p_second_value, values[99]);
    free(values);
    free(name);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'affichage', out: 'mesures : 10 20 1000\n' }],
    memcheck: true,
    hints: ['Le realloc est fait correctement (pointeur temporaire). Mais que devient l\'**ancien** bloc quand realloc ne peut pas l\'agrandir sur place ?', '`name` est alloué juste derrière `values` : realloc **déplace** le bloc et libère l\'ancien. `p_second_value` pointe toujours dans l\'ancien : recalcule-le après le realloc (`p_second_value = &values[1];`), ou utilise `values[1]`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void)
{
    int *values = malloc(2 * sizeof(int));
    if (values == NULL) {
        return EXIT_FAILURE;
    }
    values[0] = 10;
    values[1] = 20;
    int *p_second_value = &values[1];

    char *name = malloc(16);
    if (name == NULL) {
        free(values);
        return EXIT_FAILURE;
    }
    strcpy(name, "mesures");

    int *tmp = realloc(values, 100 * sizeof(int));
    if (tmp == NULL) {
        free(values);
        free(name);
        return EXIT_FAILURE;
    }
    values = tmp;
    p_second_value = &values[1];   /* l'ancienne adresse n'est plus valide */
    for (int i = 2; i < 100; i++) {
        values[i] = 10 * (i + 1);
    }
    printf("%s : %d %d %d\n", name, values[0], *p_second_value, values[99]);
    free(values);
    free(name);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Corrigé du prof (solution 40) : « L\'adresse contenue dans p_second_value n\'est plus valide si realloc a déplacé la zone mémoire. » Les valeurs, elles, ont bien été **copiées** dans le nouveau bloc : `values[1]` vaut toujours 20.'
  },
  {
    id: 'alloc-bug-err5', type: 'bug', title: 'TP exercice 42 : chercher l\'erreur (5)', skills: ['alloc.errors', 'arr.2d'],
    q: `Ce programme alloue une matrice 3 × 4 (un tableau de lignes), la remplit avec 0, 1, …, 11 et affiche la somme. Le résultat est juste, mais valgrind trouve des fuites. Corrige la fonction fautive.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int **matrix_create(int rows, int cols) {
    int **m = malloc(rows * sizeof(int *));
    if (m == NULL) {
        return NULL;
    }
    for (int i = 0; i < rows; i++) {
        m[i] = malloc(cols * sizeof(int));
        if (m[i] == NULL) {
            for (int j = 0; j < i; j++) {
                free(m[j]);
            }
            free(m);
            return NULL;
        }
    }
    return m;
}

void matrix_free(int **m, int rows) {
    (void) rows;
    free(m);
}

int main(void)
{
    int rows = 3, cols = 4;
    int **m = matrix_create(rows, cols);
    if (m == NULL) {
        return EXIT_FAILURE;
    }
    int sum = 0;
    for (int i = 0; i < rows; i++) {
        for (int j = 0; j < cols; j++) {
            m[i][j] = i * cols + j;
            sum += m[i][j];
        }
    }
    printf("somme = %d\n", sum);
    matrix_free(m, rows);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'somme', out: 'somme = 66\n' }],
    memcheck: true,
    hints: ['Combien de malloc pour une matrice 3 × 4 ? Combien de free dans matrix_free ?', 'Il faut libérer **chaque ligne** (`free(m[i])` dans une boucle) **avant** le tableau de pointeurs `m`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int **matrix_create(int rows, int cols) {
    int **m = malloc(rows * sizeof(int *));
    if (m == NULL) {
        return NULL;
    }
    for (int i = 0; i < rows; i++) {
        m[i] = malloc(cols * sizeof(int));
        if (m[i] == NULL) {
            for (int j = 0; j < i; j++) {
                free(m[j]);
            }
            free(m);
            return NULL;
        }
    }
    return m;
}

void matrix_free(int **m, int rows) {
    for (int i = 0; i < rows; i++) {
        free(m[i]);
    }
    free(m);
}

int main(void)
{
    int rows = 3, cols = 4;
    int **m = matrix_create(rows, cols);
    if (m == NULL) {
        return EXIT_FAILURE;
    }
    int sum = 0;
    for (int i = 0; i < rows; i++) {
        for (int j = 0; j < cols; j++) {
            m[i][j] = i * cols + j;
            sum += m[i][j];
        }
    }
    printf("somme = %d\n", sum);
    matrix_free(m, rows);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Corrigé du prof (solution 41) : « Fuite mémoire pour chaque ligne de la matrice qui a été allouée. » L\'ordre compte : si on fait `free(m)` d\'abord, lire `m[i]` ensuite est un *use after free*. On libère dans l\'ordre **inverse** de la construction. (Le `(void) rows;` du code fautif servait à faire taire l\'avertissement « unused parameter » : un indice !)'
  },
  {
    id: 'alloc-tp-ex32', type: 'code', title: 'TP exercice 32 : un tableau à deux dimensions', skills: ['alloc.malloc', 'alloc.errors', 'arr.2d'],
    q: `**Exercice 32 du TP.** Écrire une fonction prenant deux entiers positifs \`X\` et \`Y\`, et allouer un tableau à 2 dimensions (\`X\` colonnes et \`Y\` lignes). Traiter les cas d'erreur. Renvoyer le tableau.

Comme dans le corrigé, on s'en sert avec \`tab[x][y]\` : \`tab\` est un tableau de \`X\` pointeurs (un par **colonne**), et chaque \`tab[x]\` un tableau de \`Y\` entiers.

1. \`int **alloc2D(int X, int Y)\` : alloue le tableau de pointeurs, puis chaque colonne. Si une allocation échoue **en cours de route**, libérer tout ce qui a déjà été alloué et renvoyer \`NULL\`.
2. \`void free2D(int **tab, int X)\` : libère tout.

Le \`main\` fourni lit X et Y, remplit \`tab[x][y] = 10 * x + y\` et affiche le tableau ligne par ligne. Les tests font aussi échouer une allocation **au milieu** des colonnes.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int **alloc2D(int X, int Y) {
    // À compléter
}

void free2D(int **tab, int X) {
    // À compléter
}

int main(void)
{
    int X, Y;
    scanf("%d %d", &X, &Y);
    int **tab = alloc2D(X, Y);
    if (tab == NULL) {
        printf("erreur\n");
        return EXIT_FAILURE;
    }
    for (int x = 0; x < X; x++) {
        for (int y = 0; y < Y; y++) {
            tab[x][y] = 10 * x + y;
        }
    }
    // pour chaque ligne (Y), pour chaque colonne (X)
    for (int y = 0; y < Y; y++) {
        for (int x = 0; x < X; x++) {
            printf("%d ", tab[x][y]);
        }
        printf("\n");
    }
    free2D(tab, X);
    return EXIT_SUCCESS;
}
`,
    tests: [
      { name: '3 colonnes, 2 lignes', stdin: '3 2\n', out: '0 10 20 \n1 11 21 \n' },
      { name: '1 × 1', stdin: '1 1\n', out: '0 \n' },
      { name: 'le tableau de pointeurs échoue', stdin: '4 2\n', failAlloc: 1, out: 'erreur\n', code: 1 },
      { name: 'la 2e colonne échoue', stdin: '4 2\n', failAlloc: 3, out: 'erreur\n', code: 1 },
      { name: 'la dernière colonne échoue', stdin: '4 2\n', failAlloc: 5, out: 'erreur\n', code: 1 }
    ],
    memcheck: true,
    noWarnings: true,
    hints: ['`int **tab = malloc(sizeof(int *) * X);` : X **pointeurs** (attention, `sizeof(int *)`, pas `sizeof(int)`).', 'Une boucle : `tab[i] = malloc(sizeof(int) * Y);`. Si `tab[i] == NULL`, libère `tab[0]` à `tab[i-1]`, puis `tab`, et renvoie NULL.', '`free2D` : une boucle `free(tab[i])` pour i de 0 à X-1, puis `free(tab)`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int **alloc2D(int X, int Y) {
    int **tab = (int **) malloc(sizeof(int *) * X);
    if (tab == NULL) {
        return NULL;
    }

    int allocated;
    for (allocated = 0; allocated < X; ) {
        tab[allocated] = malloc(sizeof(int) * Y);
        if (tab[allocated] != NULL) {
            allocated++;
        } else {
            break;
        }
    }
    if (allocated != X) {
        for (int i = 0; i < allocated; i++) {
            free(tab[i]);
        }
        free(tab);
        return NULL;
    }
    return tab;
}

void free2D(int **tab, int X) {
    for (int i = 0; i < X; i++) {
        free(tab[i]);
    }
    free(tab);
}

int main(void)
{
    int X, Y;
    scanf("%d %d", &X, &Y);
    int **tab = alloc2D(X, Y);
    if (tab == NULL) {
        printf("erreur\n");
        return EXIT_FAILURE;
    }
    for (int x = 0; x < X; x++) {
        for (int y = 0; y < Y; y++) {
            tab[x][y] = 10 * x + y;
        }
    }
    // pour chaque ligne (Y), pour chaque colonne (X)
    for (int y = 0; y < Y; y++) {
        for (int x = 0; x < X; x++) {
            printf("%d ", tab[x][y]);
        }
        printf("\n");
    }
    free2D(tab, X);
    return EXIT_SUCCESS;
}
`,
    solExpl: 'C\'est la solution 31 du prof : la variable `allocated` compte les colonnes réussies, ce qui donne exactement le nombre de `free` à faire en cas d\'échec. Le prof propose aussi, « hors programme », `int (*tab)[Y] = malloc(sizeof(int[Y]) * X);` : **un seul** bloc, un seul free (voir la leçon suivante).'
  },
  {
    id: 'alloc-2d-un-malloc', type: 'lesson', title: 'TP exercice 37 (difficile) : un tableau 2D en un seul malloc', skills: ['alloc.malloc', 'arr.2d', 'ptr.arith'],
    body: `**Exercice 37.** Allouer un tableau à deux dimensions \`tab[X][Y]\` utilisable avec la syntaxe \`tab[i][j]\`, mais avec **un seul appel à malloc** (donc un seul \`free\`, et aucun cas d'échec partiel à gérer).

Les conseils du sujet : calculer la taille totale ; se demander s'il vaut mieux mettre les **adresses avant ou après les données** ; et se rappeler que les pointeurs doivent pointer vers les bonnes zones de la partie données.

L'idée : un seul bloc contient **d'abord les pointeurs** (un par colonne), **puis toutes les données**. Chaque pointeur reçoit l'adresse du début de « sa » colonne dans la partie données. Voici la solution 36 du prof (des \`short\`, 10 colonnes de 15 lignes).`,
    annot: [
      { code: 'int cols = 10;', expl: '' },
      { code: 'int rows = 15;', expl: '' },
      { code: '// pour tab[col][row], x/y way', expl: '' },
      { code: 'short **tab = malloc(sizeof(short *) * cols + sizeof(short) * cols * rows);', expl: 'La taille totale : 10 pointeurs (10 × 8 = 80 octets) **plus** 150 shorts (300 octets). `tab` pointe sur le début du bloc, c\'est-à-dire sur le premier **pointeur** : son type est bien `short **`.' },
      { code: 'short *data = (short *) (tab + cols);', expl: '`tab + cols` : arithmétique des pointeurs sur des `short *`, donc **cols × 8 octets** plus loin : juste après les pointeurs, au début des données. On le convertit en `short *` pour parcourir les données.',
        words: [['tab + cols', 'Avance de `cols` **éléments** de type `short *`, pas de cols octets.'], ['(short *)', 'Le même octet vu autrement : à partir d\'ici, on compte en shorts.']] },
      { code: 'for(int i = 0; i < cols; i++) {', expl: '' },
      { code: '    tab[i] = data;', expl: 'Le pointeur de la colonne i reçoit l\'adresse du début de ses données.' },
      { code: '    data += rows;', expl: 'On avance de `rows` shorts (15 × 2 = 30 octets) : début de la colonne suivante.' },
      { code: '}', expl: 'Désormais `tab[i][j]` fonctionne : `tab[i]` lit le i-ème pointeur, `[j]` avance de j shorts depuis cette adresse.' },
      { code: 'tab[9][14] = 5;', expl: 'La toute dernière case (colonne 9, ligne 14).' },
      { code: 'free(tab);', expl: '**Un seul** free libère tout (pointeurs et données).' }
    ],
    after: `## Pourquoi les adresses **avant** les données ?

Parce que le début du bloc (l'adresse renvoyée par malloc) est forcément **bien aligné** pour n'importe quel type, en particulier pour des pointeurs (8 octets). Avec les données d'abord, les pointeurs commenceraient après 300 octets de shorts : il faudrait vérifier que ce décalage est un multiple de 8.

## La variante « hors programme » du corrigé

\`\`\`c
int (*tab)[Y] = malloc(sizeof(int[Y]) * X);   /* pointeur vers des tableaux de Y int */
tab[2][5] = 42;
free(tab);
\`\`\`

\`tab\` est un **pointeur vers un tableau de Y entiers** : \`tab[i]\` avance de \`i × Y\` entiers. Ici, pas de tableau de pointeurs du tout, juste X × Y entiers contigus.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main()
{
    int cols = 10;
    int rows = 15;
    // pour tab[col][row], x/y way
    short **tab = malloc(sizeof(short *) * cols + sizeof(short) * cols * rows);
    if (tab == NULL) {
        return EXIT_FAILURE;
    }
    short *data = (short *) (tab + cols);

    for(int i = 0; i < cols; i++) {
        tab[i] = data;
        data += rows;
    }
    for (int i = 0; i < cols; i++) {
        for (int j = 0; j < rows; j++) {
            tab[i][j] = i * 100 + j;
        }
    }
    printf("tab[9][14] = %d\n", tab[9][14]);
    printf("ecart entre tab[0] et tab[1] : %ld shorts\n", (long) (tab[1] - tab[0]));
    printf("ecart entre tab et tab[0] : %ld octets\n", (long) ((char *) tab[0] - (char *) tab));
    free(tab);
    return 0;
}
`
  },
  {
    id: 'alloc-qcm-2d', type: 'qcm', title: 'Deux façons d\'allouer un tableau 2D', skills: ['alloc.malloc', 'arr.2d'],
    q: 'On compare la version de l\'exercice 32 (un tableau de X pointeurs, puis X mallocs de Y int) et celle de l\'exercice 37 (un seul bloc : X pointeurs puis X × Y données). Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Version 32 : X + 1 appels à malloc, donc X + 1 appels à free.', ok: true, why: 'Un pour le tableau de pointeurs, un par colonne.' },
      { t: 'Version 37 : un seul free suffit.', ok: true, why: 'Tout est dans un seul bloc.' },
      { t: 'Dans les deux versions, on accède à une case avec `tab[x][y]`.', ok: true, why: 'Dans les deux cas, `tab[x]` est un pointeur vers le début d\'une colonne.' },
      { t: 'Version 32 : les colonnes sont forcément contiguës en mémoire.', why: 'Chaque colonne est un bloc séparé, placé où malloc le décide.' },
      { t: 'Version 37 : la taille à allouer est `sizeof(int) * X * Y`.', why: 'Il manque la place des **pointeurs** : `sizeof(int *) * X + sizeof(int) * X * Y`.' },
      { t: 'Version 32 : si le 3e malloc de colonne échoue, il suffit de faire `free(tab)`.', why: 'Il faut d\'abord libérer les colonnes déjà allouées (`tab[0]` et `tab[1]`), sinon elles fuient.' }
    ]
  },
  {
    id: 'alloc-vector', type: 'lesson', title: 'Le Vector : un tableau dynamique qui grandit', skills: ['alloc.malloc', 'struct.fn'],
    body: `**Exercice 33.** Un *Vector* (tableau dynamique) garde ses données **alignées en mémoire**, comme un tableau, mais peut grandir. C'est ce qu'est en réalité la liste de Python (on réserve le mot « liste » aux listes **chaînées**, chapitre suivant).

On regroupe dans une structure tout ce qu'il faut savoir sur le tableau : son adresse, sa **longueur** (nombre d'éléments utilisés) et sa **capacité** (nombre de cases réservées). Quand \`length == capacity\`, on agrandit avec \`realloc\` (de \`SIZE_STEP\` cases dans le corrigé).

## Gérer les erreurs sans renvoyer une structure

Le sujet demande : *« Trouver un moyen pour résoudre le problème de la gestion des cas d'erreur sans renvoyer une structure. »* La solution du corrigé :

- chaque fonction qui peut échouer **renvoie un int** : 1 si ça a marché, 0 sinon ;
- quand il faut en plus renvoyer une valeur (pop, get), on la donne **par un pointeur** passé en argument : \`int vector_pop(Vector *v, int *res_val)\`.

Voici le début du corrigé (solution 32).`,
    annot: [
      { code: '#define SIZE_STEP 10', expl: 'Le pas d\'agrandissement : on réserve 10 cases de plus à chaque fois.' },
      { code: 'typedef struct {', expl: '' },
      { code: '    int *array;', expl: 'L\'adresse du bloc dans le tas.' },
      { code: '    int length;', expl: 'Nombre d\'éléments **utilisés**.' },
      { code: '    int capacity;', expl: 'Nombre de cases **réservées** (toujours ≥ length).' },
      { code: '} Vector;', expl: '' },
      { code: 'int vector_init(Vector *vector){', expl: 'On passe l\'**adresse** du Vector : la fonction doit modifier les membres de la variable de l\'appelant.' },
      { code: '    vector->array = (int *) malloc(sizeof(int) * SIZE_STEP);', expl: '' },
      { code: '    if (vector->array == NULL) {', expl: '' },
      { code: '        return 0;', expl: '0 = échec : à l\'appelant de réagir.' },
      { code: '    }', expl: '' },
      { code: '    vector->length = 0;', expl: '' },
      { code: '    vector->capacity = SIZE_STEP;', expl: '' },
      { code: '    return 1;', expl: '1 = succès.' },
      { code: '}', expl: '' },
      { code: 'int vector_push_back(Vector *vector, int elem){', expl: 'Ajouter à la fin.' },
      { code: '    if (vector->length == vector->capacity){', expl: 'Plein : il faut agrandir **avant** d\'écrire.' },
      { code: '        int * tmp = (int *) realloc(vector->array, sizeof(int) * (vector->capacity + SIZE_STEP));', expl: 'Toujours le pointeur temporaire. La taille en **octets** : (capacité + 10) × 4.' },
      { code: '        if (tmp == NULL) {', expl: '' },
      { code: '            return 0;', expl: 'Échec : le Vector est **intact** (ancien tableau, même longueur). Rien n\'est perdu.' },
      { code: '        }', expl: '' },
      { code: '        vector->array = tmp;', expl: '' },
      { code: '        vector->capacity += SIZE_STEP;', expl: 'On n\'oublie pas de mettre à jour la capacité : la structure doit rester **cohérente**.' },
      { code: '    }', expl: '' },
      { code: '    vector->array[vector->length] = elem;', expl: 'La première case libre est à l\'indice `length`.' },
      { code: '    vector->length += 1;', expl: '' },
      { code: '    return 1;', expl: '' },
      { code: '}', expl: '' },
      { code: 'int vector_pop(Vector *vector, int *res_val){', expl: 'Retirer le dernier élément : sa valeur sort par `res_val`.' },
      { code: '    if (vector->length == 0){', expl: '' },
      { code: '        return 0;', expl: 'Rien à retirer.' },
      { code: '    }', expl: '' },
      { code: '    vector->length--;', expl: 'Pas besoin d\'effacer la case : elle est simplement considérée comme libre.' },
      { code: '    *res_val = vector->array[vector->length];', expl: '' },
      { code: '    return 1;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `## Côté appelant

\`\`\`c
Vector l;
if (!vector_init(&l)) { return EXIT_FAILURE; }
vector_push_back(&l, 1);
int val;
if (vector_pop(&l, &val)) {
    printf("val = %d\\n", val);
}
vector_free(&l);   /* free(l.array), puis array = NULL, length = capacity = 0 */
\`\`\`

## Insérer au milieu

Pour insérer à l'indice \`index\`, on décale tous les éléments de \`index\` à la fin **d'une case vers la droite**, en partant **de la fin** (sinon on écrase ce qu'on n'a pas encore déplacé) :

\`\`\`c
for (int i = vector->length - 1; i >= index; i--) {
    vector->array[i + 1] = vector->array[i];
}
vector->array[index] = elem;
\`\`\`

Pour supprimer à l'indice \`index\`, on décale vers la **gauche**, en partant de \`index\`. Vider le Vector (\`clear\`) consiste juste à mettre \`length\` à 0.`
  },
  {
    id: 'alloc-tp-ex33', type: 'code', title: 'TP exercice 33 : le Vector', skills: ['alloc.malloc', 'alloc.errors', 'struct.fn'],
    q: `**Exercice 33.** Complète les fonctions du Vector (tableau dynamique d'\`int\`), en suivant les conventions du corrigé : les fonctions qui peuvent échouer renvoient **1 en cas de succès, 0 en cas d'erreur**, et les valeurs retirées sortent par un pointeur.

| Fonction | Rôle | Erreur si… |
|---|---|---|
| \`vector_init(v)\` | tableau de \`SIZE_STEP\` cases, longueur 0 | malloc échoue |
| \`vector_push_back(v, e)\` | ajoute à la fin | realloc échoue |
| \`vector_push_front(v, e)\` | insère à l'indice 0 | realloc échoue |
| \`vector_insert(v, e, index)\` | insère à l'indice \`index\` (0 à length) | index invalide, realloc échoue |
| \`vector_pop(v, &val)\` | retire le dernier | vide |
| \`vector_pop_at(v, index, &val)\` | retire l'élément \`index\` | index invalide |
| \`vector_free(v)\` | libère, puis \`array = NULL\`, longueur et capacité à 0 | |

\`vector_len\`, \`vector_print\` et \`vector_clear\` sont fournies, ainsi que le \`main\` (il lit n, ajoute 1, 2, …, n, puis teste tout le reste). Avec \`SIZE_STEP\` = 4, le tableau doit grandir plusieurs fois. En cas d'échec de realloc, **le Vector ne doit pas changer**.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

#define SIZE_STEP 4

typedef struct {
    int *array;
    int length;
    int capacity;
} Vector;

int vector_init(Vector *vector) {
    // À compléter
}

int vector_push_back(Vector *vector, int elem) {
    // À compléter
}

int vector_push_front(Vector *vector, int elem) {
    // À compléter
}

int vector_insert(Vector *vector, int elem, int index) {
    // À compléter
}

int vector_pop(Vector *vector, int *res_val) {
    // À compléter
}

int vector_pop_at(Vector *vector, int index, int *res_val) {
    // À compléter
}

void vector_free(Vector *vector) {
    // À compléter
}

/* ---- fourni ---- */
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
` + '\n' + VECTOR_MAIN,
    tests: [
      { name: 'n = 3', stdin: '3\n', outSol: true },
      { name: 'n = 9 (plusieurs realloc)', stdin: '9\n', outSol: true },
      { name: 'n = 0', stdin: '0\n', outSol: true },
      { name: 'init échoue', stdin: '3\n', failAlloc: 1, outSol: true, code: 1 },
      { name: 'un realloc échoue (n = 4)', stdin: '4\n', failAlloc: 2, outSol: true }
    ],
    memcheck: true,
    noWarnings: true,
    hints: ['Commence par `vector_init`, `vector_push_back` et `vector_free` (le début du corrigé est dans la leçon précédente).', '`vector_push_front(v, e)` peut simplement appeler `vector_insert(v, e, 0)`. Dans `vector_insert` : index valide si `0 <= index <= length` ; agrandir si plein ; décaler **de la fin vers index** ; écrire ; `length++`.', '`vector_pop_at` : index valide si `0 <= index < length` ; `*res_val = array[index]` ; `length--` ; puis décaler vers la gauche : `for (i = index; i < length; i++) array[i] = array[i + 1];`.'],
    solution: VECTOR_FNS + '\n' + VECTOR_MAIN,
    solExpl: 'Proche de la solution 32 du prof. Le corrigé recopie le bloc « agrandir si plein » dans push_back, insert et push_front : une petite fonction `vector_grow` évite cette répétition. Remarque : quand un realloc échoue, la fonction renvoie 0 **avant** de toucher au Vector, qui reste donc cohérent.'
  },
  {
    id: 'alloc-tp-ex34', type: 'code', title: 'TP exercice 34 : la pile (Stack)', skills: ['alloc.malloc', 'alloc.errors', 'struct.fn'],
    q: `**Exercice 34.** Une *pile* (stack) : on empile et on dépile **par le même bout** (le dernier arrivé est le premier sorti). Elle fonctionne avec un tableau dynamique, comme le Vector (le corrigé note simplement qu'« un vecteur fait l'affaire, en enlevant certaines fonctions »).

Écris, avec \`SIZE_STEP\` = 4 et les mêmes conventions (1 = succès, 0 = erreur, valeurs par pointeur) :

- \`int stack_init(Stack *s)\`
- \`int stack_push(Stack *s, int elem)\` : empile (agrandit si plein) ;
- \`int stack_pop(Stack *s, int *res)\` : dépile (erreur si vide) ;
- \`int stack_lookup(Stack *s, int *res)\` : renvoie le sommet **sans** le dépiler (erreur si vide) ;
- \`int stack_len(Stack *s)\`
- \`void stack_free(Stack *s)\`

Le \`main\` fourni lit des commandes : \`push v\`, \`pop\`, \`top\`, \`len\`.`,
    example: '$ ./main\npush 5\npush 8\ntop\nsommet : 8\npop\npop -> 8\nlen\ntaille : 1',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define SIZE_STEP 4

typedef struct {
    int *data;
    int length;
    int capacity;
} Stack;

// À compléter : stack_init, stack_push, stack_pop, stack_lookup, stack_len, stack_free

` + STACK_MAIN,
    tests: [
      { name: 'quelques commandes', stdin: 'push 5\npush 8\ntop\npop\nlen\npop\npop\ntop\nlen\n', out: 'sommet : 8\npop -> 8\ntaille : 1\npop -> 5\npile vide\npile vide\ntaille : 0\n' },
      { name: '10 éléments (realloc)', stdin: 'push 1\npush 2\npush 3\npush 4\npush 5\npush 6\npush 7\npush 8\npush 9\npush 10\nlen\npop\npop\ntop\nlen\n', out: 'taille : 10\npop -> 10\npop -> 9\nsommet : 8\ntaille : 8\n' },
      { name: 'init échoue', stdin: 'push 1\n', failAlloc: 1, out: 'init impossible\n', code: 1 },
      { name: 'push échoue (pile pleine, realloc refusé)', stdin: 'push 1\npush 2\npush 3\npush 4\npush 5\nlen\ntop\npush 6\nlen\n', failAlloc: 2, out: 'push impossible\ntaille : 4\nsommet : 4\ntaille : 5\n' }
    ],
    memcheck: true,
    noWarnings: true,
    hints: ['La structure est celle du Vector. `stack_init` : `s->data = malloc(SIZE_STEP * sizeof(int));`, test, `length = 0`, `capacity = SIZE_STEP`.', 'Le sommet est la case `length - 1`. `stack_push` = push_back du Vector ; `stack_pop` = pop du Vector.', '`stack_lookup` : `if (s->length == 0) return 0; *res = s->data[s->length - 1]; return 1;`'],
    solution: STACK_FNS + STACK_MAIN,
    solExpl: 'Empiler et dépiler à la **fin** du tableau coûte un seul accès (pas de décalage), d\'où ce choix. Dans le dernier test, le 5e push échoue (realloc refusé) : la pile reste intacte (4 éléments, sommet 4), et le push suivant réussit.'
  },
  {
    id: 'alloc-tp-ex36', type: 'code', title: 'TP exercice 36 : une structure string', skills: ['alloc.malloc', 'alloc.errors', 'str.basics'],
    q: `**Exercice 36.** Déclarer une structure \`string\` qui supportera les opérations classiques sur les chaînes de caractères. Vous devrez gérer dynamiquement la mémoire et **éviter les fuites ou les accès invalides**.

\`\`\`c
struct string {
    char *data;      /* les caractères, avec le '\\0' final, dans le tas */
    size_t length;   /* longueur, sans le '\\0' */
};
\`\`\`

Fonctions à écrire (0 = succès, -1 = erreur d'allocation, comme le corrigé) :

1. \`int string_make(struct string *str, char *s)\` : initialise à partir d'une chaîne C (allouer, copier) ;
2. \`void string_destroy(struct string *str)\` : libère la mémoire ;
3. \`int string_clone(struct string *dest, struct string *src)\` : copie **indépendante** ;
4. \`int string_append(struct string *dest, struct string *src)\` : ajoute src à la fin de dest (réallouer) ;
5. \`int string_compare(struct string *str1, struct string *str2)\` : < 0, 0 ou > 0 (ordre lexicographique) ;
6. \`void string_print(struct string *str)\` : affiche la chaîne.

Le \`main\` fourni (celui du corrigé, adapté) lit deux mots et teste tout.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

struct string {
    char *data;
    size_t length;
};

// À compléter : string_make, string_destroy, string_clone, string_append, string_compare, string_print

` + STRING_MAIN,
    tests: [
      { name: 'Hello World', stdin: 'Hello World\n', outSol: true },
      { name: 'abc abd', stdin: 'abc abd\n', outSol: true },
      { name: 'Zoo Hello', stdin: 'Zoo Hello\n', outSol: true },
      { name: 'string_make échoue', stdin: 'Hello World\n', failAlloc: 2, outSol: true, code: 1 },
      { name: 'string_append échoue', stdin: 'Hello World\n', failAlloc: 4, outSol: true }
    ],
    memcheck: true,
    noWarnings: true,
    hints: ['`string_make` : compte la longueur (une boucle jusqu\'au `\'\\0\'`, ou strlen), `malloc(len + 1)` (la place du `\'\\0\'` !), copie les len + 1 caractères, range la longueur.', '`string_clone` : comme make, à partir de `src->data`. Surtout pas `dest->data = src->data;` : les deux partageraient le même bloc (modifier l\'un modifierait l\'autre, et on ferait un double free).', '`string_append` : `realloc(dest->data, new_length + 1)` dans un pointeur temporaire ; copier src **à partir de** `dest->data[dest->length]` (on écrase l\'ancien `\'\\0\'`), y compris le `\'\\0\'` de src. `string_compare` : compare caractère par caractère tant que les deux ont des caractères, puis compare les longueurs.'],
    solution: STRING_FNS + STRING_MAIN,
    solExpl: 'C\'est la solution du prof (exercice 36), avec un `main` qui vérifie les retours et lit les mots au clavier. Le compare du prof renvoie la **différence** des deux premiers caractères différents (comme strcmp) : seul le **signe** compte, c\'est pourquoi le main affiche -1, 0 ou 1.'
  },
  {
    id: 'alloc-exam-histo-lecon', type: 'lesson', title: 'Examen : l\'histogramme (présentation)', skills: ['alloc.malloc', 'struct.fn'],
    body: `La **partie 2** du sujet d'examen est un problème complet sur l'allocation dynamique : un tableau dynamique de jours, chaque jour contenant un tableau dynamique de mesures.

## L'objectif

Chaque jour, un chercheur collecte un nombre variable de mesures. Il les affiche en « histogramme riche » : une colonne par jour, contenant les mesures du jour (la première mesure en bas), puis une ligne de tirets, la somme de chaque jour, et le total et la moyenne par jour.

\`\`\`term
                              15
                      13      10
                       7       9
                   1   6       8
       3           2   5       7
   5   6  11 111   3   4       6
   2   7   1 382   4   3   9   5
   3   2   8 234   5   2   1   4
   1   4   2 123   6   1   8   3
--------------------------------
  11  22  22 850  21  41  18  67
Total : 1052, Moyenne : 131.500
\`\`\`

Chaque case fait 4 caractères (\`" %3d"\`). Il peut décider de **supprimer** un jour qui fausse ses moyennes (ici le 4e, 850) : tout est recalculé.

## Les données

\`\`\`c
#define STEP 4

struct day {
    int *measures;      /* tableau dynamique des mesures */
    int capacity;
    int length;
    int sum_measures;   /* somme des mesures du jour */
};
typedef struct day Day;

struct histo {
    Day *days;          /* tableau dynamique de jours (des structures, pas des pointeurs) */
    int capacity;
    int length;
    int sum_measures;   /* somme de toutes les mesures */
    int max_height;     /* hauteur de la plus haute colonne */
};
typedef struct histo Histo;
\`\`\`

## Les consignes de l'examen

- L'allocation dynamique se fait **par 4 éléments**, et la réallocation ajoute **4 éléments** (\`STEP\`).
- **Il faut maintenir la cohérence des données** : \`length\`, \`capacity\`, \`sum_measures\` et \`max_height\` doivent toujours être justes.
- *Sur cette machine, malloc(0) renvoie NULL.* La mémoire ne sera pas un problème : il n'est **pas** nécessaire de gérer les erreurs d'allocation (pas de points bonus). On souhaite par contre **éviter les fuites** (question dédiée).
- On ne change ni le nom des fonctions ni leurs arguments.

| Exercice | Fonction |
|---|---|
| 5 | \`init_day\` : initialiser un Day passé en argument |
| 6 | \`add_measure\` : ajouter une mesure à un Day (et sa somme) |
| 7 | \`init_histo\` : initialiser un Histo |
| 8 | \`add_day\` : ajouter un Day à un Histo (hauteur, somme) |
| 9 | question de cours (voir le QCM suivant) |
| 10 | \`add_measure_to_day\` : ajouter une mesure au jour d'indice donné d'un Histo |
| 11 | \`remove_day\` : supprimer le jour d'indice donné |
| 12 | \`free_histo\` : tout libérer |
| 13 | \`print\` : l'affichage (plus algorithmique) |

> [!astuce]
> « Passé en argument » et « initialiser » : la fonction doit **modifier** la variable de l'appelant, il faut donc un **pointeur** (\`void init_day(Day *day)\`). Seul \`add_day\` peut recevoir le Day **par valeur** : on recopie la structure dans le tableau de l'histogramme.`
  },
  {
    id: 'alloc-exam-histo', type: 'code', title: 'Examen : l\'histogramme (exercices 5 à 8 et 10 à 12)', skills: ['alloc.malloc', 'alloc.errors', 'struct.fn', 'arr.algo'],
    q: `Écris les fonctions des exercices 5 à 8 et 10 à 12 (voir la leçon précédente). Les prototypes sont dans le code de départ. La fonction \`print\` (exercice 13) et le \`main\` sont fournis.

Le \`main\` lit des commandes :

- \`jour k m1 … mk\` : crée un Day (\`init_day\`), y ajoute les k mesures (\`add_measure\`), puis l'ajoute à l'histogramme (\`add_day\`) ;
- \`ajout i m\` : \`add_measure_to_day\` (jour d'indice i) ;
- \`suppr i\` : \`remove_day\` ;
- \`affiche\` : \`print\`.

À la fin, il appelle \`free_histo\` : les tests vérifient qu'il n'y a **aucune fuite**. Pas besoin de tester les retours de malloc (consigne de l'examen).`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define STEP 4

struct day {
    int *measures;
    int capacity;
    int length;
    int sum_measures;
};
typedef struct day Day;

struct histo {
    Day *days;
    int capacity;
    int length;
    int sum_measures;
    int max_height;
};
typedef struct histo Histo;

/* Exercice 5 */
void init_day(Day *day) {
}

/* Exercice 6 */
void add_measure(Day *day, int measure) {
}

/* Exercice 7 */
void init_histo(Histo *histo) {
}

/* Exercice 8 */
void add_day(Histo *histo, Day day) {
}

/* Exercice 10 */
void add_measure_to_day(Histo *histo, int index, int measure) {
}

/* Exercice 11 */
void remove_day(Histo *histo, int index) {
}

/* Exercice 12 */
void free_histo(Histo *histo) {
}

` + HISTO_PRINT_MAIN,
    tests: [
      { name: 'le sujet : 8 jours puis suppression du 4e', stdin: 'jour 4 1 3 2 5\njour 5 4 2 7 6 3\njour 4 2 8 1 11\njour 4 123 234 382 111\njour 6 6 5 4 3 2 1\njour 8 1 2 3 4 5 6 7 13\njour 3 8 1 9\njour 9 3 4 5 6 7 8 9 10 15\naffiche\nsuppr 3\naffiche\n', outSol: true },
      { name: 'ajouts dans un jour', stdin: 'jour 2 1 2\njour 1 5\najout 1 7\najout 1 8\najout 1 9\najout 1 10\naffiche\n', outSol: true },
      { name: 'supprimer le jour le plus haut', stdin: 'jour 2 1 2\njour 5 5 7 8 9 10\njour 3 1 1 1\nsuppr 1\naffiche\nsuppr 0\nsuppr 0\naffiche\njour 1 42\naffiche\n', outSol: true }
    ],
    memcheck: true,
    noWarnings: true,
    hints: ['`init_day` : `day->measures = malloc(STEP * sizeof(int)); day->capacity = STEP; day->length = 0; day->sum_measures = 0;`. `init_histo` : pareil avec `sizeof(Day)`, plus `max_height = 0`.', '`add_measure` : si `length == capacity`, `realloc` de `(capacity + STEP) * sizeof(int)` et `capacity += STEP` ; puis `measures[length++] = measure; sum_measures += measure;`. `add_day` : même schéma avec `days`, puis mettre à jour `sum_measures` et `max_height`. `add_measure_to_day` : `add_measure(&histo->days[index], measure)` (avec **&** !), puis la somme et la hauteur de l\'histo.', '`remove_day` : retirer la somme du jour, `free` ses mesures, décaler les jours suivants vers la gauche, `length--`, puis **recalculer** `max_height` (c\'était peut-être le jour le plus haut). `free_histo` : free des mesures de chaque jour, puis free de `days`.'],
    solution: HISTO_FNS + HISTO_PRINT_MAIN,
    solExpl: 'Les deux pièges notés : `add_measure_to_day` doit passer **l\'adresse** du jour rangé dans l\'histogramme (`&histo->days[index]`), sinon on modifie une copie ; et `remove_day` doit libérer les mesures du jour supprimé et recalculer `max_height` en parcourant les jours restants.'
  },
  {
    id: 'alloc-exam-histo-qcm', type: 'qcm', title: 'Examen, exercice 9 : add_measure sur un jour déjà ajouté', skills: ['alloc.errors', 'struct.fn'],
    q: `**Exercice 9 du sujet.** *On peut remarquer que l'appel à la fonction add_measure peut poser problème si le Day en question fait déjà partie de l'histogramme. Expliquer pourquoi avec une phrase maximum.*

\`\`\`c
Day d;
init_day(&d);
add_measure(&d, 3);
add_day(&h, d);        /* h.days[0] est une COPIE de d */
add_measure(&d, 5);    /* ??? */
\`\`\`

Quelles explications sont justes ?`,
    choices: [
      { t: '`add_day` a recopié la structure : la mesure 5 met à jour `d.length` et `d.sum_measures`, mais pas ceux de la copie rangée dans l\'histogramme (ni `h.sum_measures`, ni `h.max_height`). Les données deviennent incohérentes.', ok: true, why: 'La copie et l\'original partagent le **même tableau** `measures` (même adresse), mais pas leurs compteurs.' },
      { t: 'Si `add_measure` doit faire un `realloc` qui déplace le tableau, la copie dans l\'histogramme pointe vers l\'ancienne zone, **libérée** par realloc.', ok: true, why: 'C\'est la réponse attendue la plus forte : un pointeur périmé (*use after free*), et plus tard un double free dans `free_histo`.' },
      { t: 'Il n\'y a aucun problème, car `measures` est un pointeur : la copie voit toutes les modifications.', why: 'Elle voit les **valeurs** écrites dans le tableau partagé, mais pas les nouveaux `length` / `sum_measures`, ni un éventuel déplacement du tableau.' },
      { t: 'Le programme ne compile pas : on ne peut pas réutiliser `d` après `add_day`.', why: 'Rien n\'interdit de réutiliser d : le problème est à l\'exécution, pas à la compilation.' }
    ],
    expl: 'Une réponse en une phrase : « add_day stocke une copie du Day : add_measure sur l\'original ne met pas à jour la copie (length, sommes), et si realloc déplace measures, la copie pointe vers une zone libérée. » C\'est pour cela qu\'il faut passer par `add_measure_to_day`.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.allocation = `## Les quatre fonctions (\`#include <stdlib.h>\`)

| Appel | Effet |
|---|---|
| \`malloc(n * sizeof(T))\` | n éléments de type T, **non initialisés** (malloc compte en **octets**) |
| \`calloc(n, sizeof(T))\` | n éléments **à zéro** |
| \`realloc(p, n * sizeof(T))\` | redimensionne ; peut **déplacer** (copie + libère l'ancien) ; échec → NULL, ancien bloc **intact** |
| \`free(p)\` | rend le bloc ; \`free(NULL)\` ne fait rien |

Toutes renvoient \`void *\` (conversion automatique en C, cast facultatif) ou \`NULL\` en cas d'échec.

## Le squelette

\`\`\`c
int *t = malloc(n * sizeof(int));
if (t == NULL) { return EXIT_FAILURE; }
/* … t[i] … */
free(t);
t = NULL;            /* facultatif, évite de réutiliser l'adresse */
\`\`\`

## realloc : toujours un pointeur temporaire

\`\`\`c
int *tmp = realloc(t, 2 * n * sizeof(int));
if (tmp == NULL) { free(t); return EXIT_FAILURE; }
t = tmp;
\`\`\`

Après un realloc, les anciennes adresses (\`p = &t[1]\`) sont **périmées**.

## Plusieurs allocations : libérer ce qui a réussi

\`\`\`c
a = malloc(…); if (a == NULL) return EXIT_FAILURE;
b = malloc(…); if (b == NULL) { free(a); return EXIT_FAILURE; }
\`\`\`

## Modifier un pointeur dans une fonction : \`T **\`

\`\`\`c
void my_realloc(int **ptr, int new_size) {
    int *tmp = realloc(*ptr, new_size * sizeof(int));
    if (tmp == NULL) { free(*ptr); *ptr = NULL; return; }
    *ptr = tmp;
}
my_realloc(&tab, 8);
\`\`\`

## Durée de vie

- Une variable locale meurt au \`return\` : ne **jamais** renvoyer \`&x\` ou un tableau local.
- Un bloc du tas vit jusqu'à son \`free\`, qui peut se faire dans **une autre fonction**.
- Une fonction qui renvoie un bloc alloué transfère le \`free\` à l'appelant.

## Tableaux 2D

\`\`\`c
int **tab = malloc(X * sizeof(int *));             /* X pointeurs */
for (i = 0; i < X; i++) tab[i] = malloc(Y * sizeof(int));
/* échec à i : free(tab[0..i-1]), free(tab) */
for (i = 0; i < X; i++) free(tab[i]);              /* libérer : lignes d'abord */
free(tab);
\`\`\`

Un seul malloc : \`malloc(X * sizeof(int *) + X * Y * sizeof(int))\`, données à partir de \`(int *)(tab + X)\`, puis \`tab[i] = data + i * Y\`.

## Structures dynamiques (Vector, Stack, Histo)

\`\`\`c
typedef struct { int *array; int length; int capacity; } Vector;
\`\`\`

- \`length == capacity\` → realloc de \`capacity + STEP\`, puis \`capacity += STEP\`.
- Erreurs sans renvoyer de structure : la fonction **renvoie 1/0** (ou 0/-1), la valeur sort par un **pointeur** : \`int pop(Vector *v, int *res)\`.
- Insérer à \`index\` : décaler **de la fin vers index** ; supprimer : décaler de index vers la fin.
- Maintenir la **cohérence** : length, capacity, sommes, max… à chaque modification.
- Une structure copiée (\`add_day(&h, d)\`) partage le **même** tableau que l'original, pas ses compteurs.

## Erreurs et messages

| Erreur | Message |
|---|---|
| \`<=\` au lieu de \`<\` | valgrind : *Invalid write/read of size 4* |
| malloc sans free | valgrind : *definitely lost* (ligne du **malloc**) |
| lire après free / après realloc | valgrind : *Invalid read* |
| \`free\` deux fois | *free(): double free detected* (abort) |
| \`free(t + 1)\`, \`free(&x)\` | *free(): invalid pointer* |
| pas de test de NULL | *Segmentation fault* |
| \`return t;\` (tableau local) | gcc : *function returns address of local variable* |

Objectif : \`valgrind ./prog\` → *All heap blocks were freed -- no leaks are possible*.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
