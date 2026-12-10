/* Révisions C : chapitre 11 — Listes chaînées et structures dynamiques
   (TP : exercices 34 et 35 ; annale exam_C_2 : liste chaînée LL/E, et toute la partie « histogramme »). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'listes');

// ---------- liste chaînée simple (TP exercice 35, version 1) ----------
const LL_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

#define OK 0
#define ERR_ALLOC 1
#define ERR_INDEX 2

/* Un maillon : une valeur et l'adresse du maillon suivant (NULL pour le dernier).
   La liste elle-même est un pointeur vers le premier maillon (NULL si elle est vide). */
struct LinkedElement {
    int value;
    struct LinkedElement *next;
};

`;
const LL_PRINT = String.raw`/* ----- programme de test (ne pas modifier) ----- */
void print_list(struct LinkedElement *list) {
    printf("[");
    for (struct LinkedElement *e = list; e != NULL; e = e->next) {
        printf(e == list ? "%d" : " -> %d", e->value);
    }
    printf("] (longueur %d)\n", length(list));
}

`;
const LL_MAIN1 = String.raw`int main(void) {
    struct LinkedElement *list = NULL;
    print_list(list);
    push_back(&list, 2);
    push_front(&list, 1);
    push_back(&list, 3);
    push_front(&list, 0);
    print_list(list);
    clear(&list);
    print_list(list);
    push_back(&list, 42);
    print_list(list);
    clear(&list);
    return 0;
}
`;
const LL_OUT1 = '[] (longueur 0)\n[0 -> 1 -> 2 -> 3] (longueur 4)\n[] (longueur 0)\n[42] (longueur 1)\n';
const LL_FN1 = String.raw`/* Ajoute value au début. Renvoie OK ou ERR_ALLOC. */
int push_front(struct LinkedElement **list, int value) {
    struct LinkedElement *e = malloc(sizeof(struct LinkedElement));
    if (e == NULL) {
        return ERR_ALLOC;
    }
    e->value = value;
    e->next = *list;        /* l'ancien premier maillon devient le second */
    *list = e;              /* e est le nouveau premier maillon */
    return OK;
}

/* Ajoute value à la fin. Renvoie OK ou ERR_ALLOC. */
int push_back(struct LinkedElement **list, int value) {
    struct LinkedElement *e = malloc(sizeof(struct LinkedElement));
    if (e == NULL) {
        return ERR_ALLOC;
    }
    e->value = value;
    e->next = NULL;
    if (*list == NULL) {    /* liste vide : e devient le premier maillon */
        *list = e;
        return OK;
    }
    struct LinkedElement *last = *list;
    while (last->next != NULL) {
        last = last->next;
    }
    last->next = e;
    return OK;
}

/* Nombre de maillons. */
int length(struct LinkedElement *list) {
    int n = 0;
    for (struct LinkedElement *e = list; e != NULL; e = e->next) {
        n++;
    }
    return n;
}

/* Libère tous les maillons ; la liste devient vide. */
void clear(struct LinkedElement **list) {
    struct LinkedElement *e = *list;
    while (e != NULL) {
        struct LinkedElement *next = e->next;   /* à lire AVANT le free */
        free(e);
        e = next;
    }
    *list = NULL;
}

`;
const LL_STUB1 = String.raw`/* Ajoute value au début. Renvoie OK ou ERR_ALLOC. */
int push_front(struct LinkedElement **list, int value) {
    // À compléter
    return OK;
}

/* Ajoute value à la fin. Renvoie OK ou ERR_ALLOC. */
int push_back(struct LinkedElement **list, int value) {
    // À compléter
    return OK;
}

/* Nombre de maillons. */
int length(struct LinkedElement *list) {
    // À compléter
    return 0;
}

/* Libère tous les maillons ; la liste devient vide. */
void clear(struct LinkedElement **list) {
    // À compléter
}

`;
const LL_FN2 = String.raw`/* Range dans *out la valeur d'indice i. Renvoie OK ou ERR_INDEX. */
int get(struct LinkedElement *list, int i, int *out) {
    if (i < 0) {
        return ERR_INDEX;
    }
    struct LinkedElement *e = list;
    for (int k = 0; k < i && e != NULL; k++) {
        e = e->next;
    }
    if (e == NULL) {
        return ERR_INDEX;
    }
    *out = e->value;
    return OK;
}

/* Insère value pour qu'elle soit à l'indice i (0 <= i <= longueur). Renvoie OK, ERR_INDEX ou ERR_ALLOC. */
int insert(struct LinkedElement **list, int i, int value) {
    if (i == 0) {
        return push_front(list, value);
    }
    if (i < 0) {
        return ERR_INDEX;
    }
    struct LinkedElement *prev = *list;          /* le maillon d'indice i - 1 */
    for (int k = 0; k < i - 1 && prev != NULL; k++) {
        prev = prev->next;
    }
    if (prev == NULL) {
        return ERR_INDEX;
    }
    struct LinkedElement *e = malloc(sizeof(struct LinkedElement));
    if (e == NULL) {
        return ERR_ALLOC;
    }
    e->value = value;
    e->next = prev->next;
    prev->next = e;
    return OK;
}

/* Supprime le maillon d'indice i (sa valeur est rangée dans *out). Renvoie OK ou ERR_INDEX. */
int pop(struct LinkedElement **list, int i, int *out) {
    if (i < 0 || *list == NULL) {
        return ERR_INDEX;
    }
    struct LinkedElement *victim;
    if (i == 0) {
        victim = *list;
        *list = victim->next;
    } else {
        struct LinkedElement *prev = *list;
        for (int k = 0; k < i - 1 && prev != NULL; k++) {
            prev = prev->next;
        }
        if (prev == NULL || prev->next == NULL) {
            return ERR_INDEX;
        }
        victim = prev->next;
        prev->next = victim->next;            /* on « saute » le maillon */
    }
    *out = victim->value;
    free(victim);
    return OK;
}

`;
const LL_STUB2 = String.raw`/* Range dans *out la valeur d'indice i. Renvoie OK ou ERR_INDEX. */
int get(struct LinkedElement *list, int i, int *out) {
    // À compléter
    return OK;
}

/* Insère value pour qu'elle soit à l'indice i (0 <= i <= longueur). Renvoie OK, ERR_INDEX ou ERR_ALLOC. */
int insert(struct LinkedElement **list, int i, int value) {
    // À compléter
    return OK;
}

/* Supprime le maillon d'indice i (sa valeur est rangée dans *out). Renvoie OK ou ERR_INDEX. */
int pop(struct LinkedElement **list, int i, int *out) {
    // À compléter
    return OK;
}

`;
const LL_MAIN2 = String.raw`int main(void) {
    struct LinkedElement *list = NULL;
    for (int i = 1; i <= 4; i++) {
        push_back(&list, 10 * i);
    }
    print_list(list);
    insert(&list, 0, 5);
    insert(&list, 3, 25);
    insert(&list, 6, 50);
    printf("insert(99) : %d\n", insert(&list, 99, 0));
    print_list(list);

    int x;
    get(list, 3, &x);
    printf("get(3) = %d, get(7) : %d\n", x, get(list, 7, &x));
    pop(&list, 0, &x);
    printf("pop(0) = %d\n", x);
    pop(&list, 2, &x);
    printf("pop(2) = %d\n", x);
    pop(&list, 4, &x);
    printf("pop(4) = %d, pop(4) : %d\n", x, pop(&list, 4, &x));
    print_list(list);
    clear(&list);
    return 0;
}
`;
const LL_OUT2 = '[10 -> 20 -> 30 -> 40] (longueur 4)\ninsert(99) : 2\n[5 -> 10 -> 20 -> 25 -> 30 -> 40 -> 50] (longueur 7)\nget(3) = 25, get(7) : 2\npop(0) = 5\npop(2) = 25\npop(4) = 50, pop(4) : 2\n[10 -> 20 -> 30 -> 40] (longueur 4)\n';

// ---------- annale exam_C_2, exercice 4 ----------
const E_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

// Element of a LinkedList
struct E {
    float val;
    struct E *next;
};

// LinkedList
struct LL {
    struct E *first;
    int length;
};

`;
const E_MAIN = String.raw`/* ----- programme de test (ne pas modifier) ----- */
void ll_print(struct LL *list) {
    printf("(%d)", list->length);
    for (struct E *e = list->first; e != NULL; e = e->next) {
        printf(" %.1f", e->val);
    }
    printf("\n");
}

int main(void) {
    struct LL list;
    ll_init(&list);
    ll_print(&list);
    ll_insert(&list, 2.5, 0);
    ll_insert(&list, 1.5, 0);
    ll_insert(&list, 4.5, 10);
    ll_insert(&list, 3.5, 2);
    ll_insert(&list, 5.5, 4);
    ll_insert(&list, 0.5, 0);
    ll_print(&list);

    struct E *e = list.first;          /* libération (pas demandée dans le sujet) */
    while (e != NULL) {
        struct E *next = e->next;
        free(e);
        e = next;
    }
    return 0;
}
`;
const E_SOL = String.raw`void ll_init(struct LL *list) {
    list->first = NULL;
    list->length = 0;
}

void ll_insert(struct LL *list, float val, int pos) {
    struct E *e = malloc(sizeof(struct E));
    e->val = val;
    if (pos <= 0 || list->first == NULL) {
        e->next = list->first;
        list->first = e;
    } else {
        struct E *prev = list->first;              /* maillon après lequel insérer */
        for (int i = 1; i < pos && prev->next != NULL; i++) {
            prev = prev->next;
        }
        e->next = prev->next;
        prev->next = e;
    }
    list->length++;
}

`;

// ---------- annale exam_C_2, partie 2 : histogramme ----------
const H_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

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

`;
const H_INIT_DAY = String.raw`void init_day(Day *day) {
    day->measures = malloc(STEP * sizeof(int));
    day->capacity = STEP;
    day->length = 0;
    day->sum_measures = 0;
}
`;
const H_ADD_MEASURE = String.raw`void add_measure(Day *day, int measure) {
    if (day->length == day->capacity) {
        day->capacity += STEP;
        day->measures = realloc(day->measures, day->capacity * sizeof(int));
    }
    day->measures[day->length] = measure;
    day->length++;
    day->sum_measures += measure;
}
`;
const H_INIT_HISTO = String.raw`void init_histo(Histo *histo) {
    histo->days = malloc(STEP * sizeof(Day));
    histo->capacity = STEP;
    histo->length = 0;
    histo->sum_measures = 0;
    histo->max_height = 0;
}
`;
const H_ADD_DAY = String.raw`void add_day(Histo *histo, Day day) {
    if (histo->length == histo->capacity) {
        histo->capacity += STEP;
        histo->days = realloc(histo->days, histo->capacity * sizeof(Day));
    }
    histo->days[histo->length] = day;
    histo->length++;
    histo->sum_measures += day.sum_measures;
    if (day.length > histo->max_height) {
        histo->max_height = day.length;
    }
}
`;
const H_ADD_TO_DAY = String.raw`void add_measure_to_day(Histo *histo, int index, int measure) {
    Day *day = &histo->days[index];
    add_measure(day, measure);
    histo->sum_measures += measure;
    if (day->length > histo->max_height) {
        histo->max_height = day->length;
    }
}
`;
const H_REMOVE = String.raw`void remove_day(Histo *histo, int index) {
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
`;
const H_FREE = String.raw`void free_histo(Histo *histo) {
    for (int i = 0; i < histo->length; i++) {
        free(histo->days[i].measures);
    }
    free(histo->days);
    histo->days = NULL;
    histo->capacity = 0;
    histo->length = 0;
    histo->sum_measures = 0;
    histo->max_height = 0;
}
`;
const H_PRINT = String.raw`void print(Histo *histo) {
    for (int h = histo->max_height; h >= 1; h--) {
        for (int i = 0; i < histo->length; i++) {
            if (histo->days[i].length >= h) {
                printf(" %3d", histo->days[i].measures[h - 1]);
            } else {
                printf("    ");
            }
        }
        printf("\n");
    }
    for (int i = 0; i < histo->length; i++) {
        printf("----");
    }
    printf("\n");
    for (int i = 0; i < histo->length; i++) {
        printf(" %3d", histo->days[i].sum_measures);
    }
    printf("\n");
    printf("Total : %d, Moyenne : %.3f\n", histo->sum_measures, (double) histo->sum_measures / histo->length);
}
`;
const H_DATA = String.raw`    int data[8][10] = {
        {1, 3, 2, 5}, {4, 2, 7, 6, 3}, {2, 8, 1, 11}, {123, 234, 382, 111},
        {6, 5, 4, 3, 2, 1}, {1, 2, 3, 4, 5, 6, 7, 13}, {8, 1, 9}, {3, 4, 5, 6, 7, 8, 9, 10, 15}
    };
    int lengths[8] = {4, 5, 4, 4, 6, 8, 3, 9};
    Histo h;
    init_histo(&h);
    for (int d = 0; d < 8; d++) {
        Day day;
        init_day(&day);
        for (int i = 0; i < lengths[d]; i++) {
            add_measure(&day, data[d][i]);
        }
        add_day(&h, day);
    }
`;
const H_STATE = String.raw`/* ----- programme de test (ne pas modifier) ----- */
void state(Histo *h) {
    printf("histo : %d jours (capacité %d), somme %d, hauteur %d\n", h->length, h->capacity, h->sum_measures, h->max_height);
    for (int i = 0; i < h->length; i++) {
        printf("  jour %d : %d mesures (capacité %d), somme %d :", i, h->days[i].length, h->days[i].capacity, h->days[i].sum_measures);
        for (int k = 0; k < h->days[i].length; k++) {
            printf(" %d", h->days[i].measures[k]);
        }
        printf("\n");
    }
}

`;
const H_MAIN_A = H_STATE + String.raw`int main(void) {
    Day vide;
    init_day(&vide);
    printf("jour vide : longueur %d, capacité %d, somme %d\n", vide.length, vide.capacity, vide.sum_measures);
    free(vide.measures);

` + H_DATA + String.raw`    state(&h);

    for (int i = 0; i < h.length; i++) {      /* libération (free_histo n'est pas encore écrite) */
        free(h.days[i].measures);
    }
    free(h.days);
    return 0;
}
`;
const H_MAIN_B = H_STATE + String.raw`int main(void) {
` + H_DATA + String.raw`    add_measure_to_day(&h, 6, 20);
    add_measure_to_day(&h, 0, 100);
    printf("après les ajouts : somme %d, hauteur %d\n", h.sum_measures, h.max_height);
    remove_day(&h, 7);
    remove_day(&h, 3);
    state(&h);
    free_histo(&h);
    printf("après free_histo : %d jours\n", h.length);
    return 0;
}
`;
const H_MAIN_C = String.raw`/* ----- programme de test (ne pas modifier) ----- */
int main(void) {
` + H_DATA + String.raw`    print(&h);
    remove_day(&h, 3);
    print(&h);
    free_histo(&h);
    return 0;
}
`;
const H_STUBS_A = String.raw`// Exercice 5
void init_day(Day *day) {
    // À compléter
}

// Exercice 6
void add_measure(Day *day, int measure) {
    // À compléter
}

// Exercice 7
void init_histo(Histo *histo) {
    // À compléter
}

// Exercice 8
void add_day(Histo *histo, Day day) {
    // À compléter
}

`;
const H_STUBS_B = String.raw`// Exercice 10
void add_measure_to_day(Histo *histo, int index, int measure) {
    // À compléter
}

// Exercice 11
void remove_day(Histo *histo, int index) {
    // À compléter
}

// Exercice 12
void free_histo(Histo *histo) {
    // À compléter
}

`;
const H_STUB_C = String.raw`// Exercice 13
void print(Histo *histo) {
    // À compléter
}

`;
const DAYS = [[1, 3, 2, 5], [4, 2, 7, 6, 3], [2, 8, 1, 11], [123, 234, 382, 111], [6, 5, 4, 3, 2, 1], [1, 2, 3, 4, 5, 6, 7, 13], [8, 1, 9], [3, 4, 5, 6, 7, 8, 9, 10, 15]];
const sum = (a) => a.reduce((s, x) => s + x, 0);
const cap = (n) => Math.max(4, Math.ceil(n / 4) * 4);
const stateOut = (days, hcap) => `histo : ${days.length} jours (capacité ${hcap}), somme ${sum(days.map(sum))}, hauteur ${Math.max(...days.map((d) => d.length))}\n` +
  days.map((d, i) => `  jour ${i} : ${d.length} mesures (capacité ${cap(d.length)}), somme ${sum(d)} : ${d.join(' ')}\n`).join('');
const H_OUT_A = 'jour vide : longueur 0, capacité 4, somme 0\n' + stateOut(DAYS, 8);
const DAYS_B = DAYS.map((d) => d.slice());
DAYS_B[6].push(20); DAYS_B[0].push(100);
const H_OUT_B = `après les ajouts : somme ${sum(DAYS_B.map(sum))}, hauteur 9\n` + stateOut(DAYS_B.filter((d, i) => i !== 7 && i !== 3), 8) + 'après free_histo : 0 jours\n';
const histoText = (days) => {
  const hmax = Math.max(...days.map((d) => d.length));
  let out = '';
  for (let r = hmax; r >= 1; r--) out += days.map((d) => (d.length >= r ? ' ' + String(d[r - 1]).padStart(3) : '    ')).join('') + '\n';
  out += '----'.repeat(days.length) + '\n' + days.map((d) => ' ' + String(sum(d)).padStart(3)).join('') + '\n';
  const tot = sum(days.map(sum));
  return out + `Total : ${tot}, Moyenne : ${(tot / days.length).toFixed(3)}\n`;
};
const H_OUT_C = histoText(DAYS) + histoText(DAYS.filter((d, i) => i !== 3));

ch.intro = `Deux façons d'organiser des données dont le nombre varie : la **liste chaînée**, où chaque élément (un **maillon**) est alloué séparément et contient l'adresse du suivant, et les **tableaux dynamiques de structures** qui contiennent eux-mêmes des tableaux dynamiques. Les deux tombent à l'examen : le sujet 2 demande une liste chaînée (\`ll_init\`, \`ll_insert\`) puis tout un « histogramme » (8 fonctions). TP : exercices 34 et 35.`;

ch.items = [
  {
    id: 'list-intro', type: 'lesson', title: 'Une liste chaînée, maillon par maillon', skills: ['list.linked', 'struct.basics'],
    body: `Dans un tableau, les éléments sont **collés** en mémoire : on accède directement au i-ème, mais insérer au début oblige à tout décaler. Dans une **liste chaînée**, chaque élément est un **maillon** alloué séparément, qui contient l'**adresse du maillon suivant**. On ne garde que l'adresse du **premier** ; le dernier a \`next == NULL\`.`,
    annot: [
      { code: 'struct maillon {', expl: 'Un maillon : la donnée + le lien vers le suivant.' },
      { code: '    int value;', expl: 'La donnée (ici un entier).' },
      { code: '    struct maillon *next;', expl: 'L\'adresse du maillon suivant, ou **NULL** pour le dernier.',
        words: [['struct maillon *', 'Une structure peut contenir un **pointeur** vers son propre type (pas la structure elle-même : elle serait infinie). C\'est ce qui permet de « chaîner ».']] },
      { code: '};', expl: '' },
      { code: 'struct maillon *tete = NULL;', expl: 'La liste est désignée par l\'adresse de son premier maillon. **NULL = liste vide.**' },
      { code: 'for (struct maillon *e = tete; e != NULL; e = e->next) {', expl: 'Le **parcours** type : on part du premier maillon et on suit les liens jusqu\'à NULL.',
        words: [['e = e->next', '« passer au maillon suivant » : l\'équivalent de `i++` pour un tableau.']] },
      { code: '    printf("%d ", e->value);', expl: '`e` est un pointeur sur le maillon courant : `e->value` est sa donnée.' },
      { code: '}', expl: '' }
    ],
    after: `## Ajouter au début

\`\`\`c
struct maillon *m = malloc(sizeof(struct maillon));
m->value = 7;
m->next = tete;      /* le nouveau maillon pointe sur l'ancien premier */
tete = m;            /* et devient le premier                          */
\`\`\`

Aucun décalage : 2 affectations, quelle que soit la longueur. Ajouter **à la fin** demande de parcourir la liste jusqu'au dernier maillon (\`while (last->next != NULL) last = last->next;\`).

## Tableau ou liste ?

| | Tableau (dynamique) | Liste chaînée |
|---|---|---|
| Accès au i-ème | immédiat : \`t[i]\` | parcourir i maillons |
| Ajout / suppression au début | décaler tout | 2 affectations |
| Mémoire | un seul bloc | un bloc par maillon + un pointeur chacun |

## Libérer toute la liste

\`\`\`c
struct maillon *e = tete;
while (e != NULL) {
    struct maillon *suivant = e->next;   /* lire next AVANT le free */
    free(e);
    e = suivant;
}
tete = NULL;
\`\`\`

> [!attention]
> \`free(e); e = e->next;\` lit \`e->next\` **après** avoir libéré \`e\` : utilisation après free. Il faut sauvegarder le suivant d'abord.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

struct maillon {
    int value;
    struct maillon *next;
};

int main(void)
{
    struct maillon *tete = NULL;
    for (int i = 1; i <= 3; i++) {
        struct maillon *m = malloc(sizeof(struct maillon));
        if (m == NULL) {
            return EXIT_FAILURE;
        }
        m->value = i * 10;
        m->next = tete;
        tete = m;
    }
    for (struct maillon *e = tete; e != NULL; e = e->next) {
        printf("%d (maillon en %p, suivant %p)\n", e->value, (void *) e, (void *) e->next);
    }
    struct maillon *e = tete;
    while (e != NULL) {
        struct maillon *suivant = e->next;
        free(e);
        e = suivant;
    }
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'list-predict', type: 'predict', title: 'Prédire : suivre les liens', skills: ['list.linked'],
    code: String.raw`#include <stdio.h>

struct maillon {
    int value;
    struct maillon *next;
};

int main(void)
{
    struct maillon c = {3, NULL};
    struct maillon b = {2, &c};
    struct maillon a = {1, &b};
    struct maillon *tete = &a;

    for (struct maillon *e = tete; e != NULL; e = e->next) {
        printf("%d ", e->value);
    }
    printf("\n");

    b.next = NULL;
    struct maillon d = {4, &c};
    a.next = &d;
    int n = 0;
    for (struct maillon *e = tete; e != NULL; e = e->next) {
        n += e->value;
    }
    printf("%d %d\n", n, tete->next->next->value);
    return 0;
}
`,
    rows: 2,
    expl: 'Les maillons sont ici des variables locales (pas besoin de malloc pour comprendre les liens). Liste a → b → c : `1 2 3`. Ensuite `b.next = NULL` détache c de b, et `a.next = &d` : la liste devient a → d → c (b n\'est plus dans la liste). Somme 1 + 4 + 3 = 8, et `tete->next->next` est c : 3.'
  },
  {
    id: 'list-ptrptr', type: 'lesson', title: 'Modifier la tête : struct maillon **', skills: ['list.linked', 'ptr.params'],
    body: `Une fonction \`push_front\` doit changer **le pointeur de tête de l'appelant** (il désigne un nouveau maillon). Comme pour \`swap_pointers\` (chapitre 7), il faut donc lui passer **l'adresse de ce pointeur** :

\`\`\`c
int push_front(struct LinkedElement **list, int value) {
    struct LinkedElement *e = malloc(sizeof(struct LinkedElement));
    if (e == NULL) {
        return ERR_ALLOC;
    }
    e->value = value;
    e->next = *list;     /* *list : le pointeur de tête de l'appelant */
    *list = e;           /* on le modifie */
    return OK;
}

struct LinkedElement *list = NULL;
push_front(&list, 3);    /* &list : adresse du pointeur de tête */
\`\`\`

Avec \`void push_front(struct LinkedElement *list, int value)\`, l'affectation \`list = e;\` ne changerait que la **copie** locale : l'appelant garderait son ancienne tête (et le nouveau maillon serait perdu : fuite).

Les fonctions qui ne font que **lire** la liste (\`length\`, \`get\`, affichage) reçoivent simplement \`struct LinkedElement *list\`.

> [!astuce]
> Autre solution courante (c'est celle du sujet d'examen) : ranger la tête dans une **structure** \`struct LL { struct E *first; int length; };\` et passer \`struct LL *list\` aux fonctions, qui modifient \`list->first\`. Bonus : la longueur est tenue à jour sans parcourir la liste.`
  },
  {
    id: 'list-tp-ex35a', type: 'code', title: 'TP exercice 35 (1) : push_front, push_back, length, clear', skills: ['list.linked', 'alloc.malloc', 'ptr.params'],
    q: `**Exercice 35 du TP**, version 1 (« les éléments sont des maillons ; le début de la liste est un pointeur vers le premier élément, et l'élément comprend un pointeur vers le suivant »).

Complète \`push_front\`, \`push_back\`, \`length\` et \`clear\` (qui libère tout). Les erreurs sont gérées par des codes de retour, comme pour le Vector. Mémoire vérifiée.`,
    file: 'linkedlist.c',
    starter: LL_HEAD + LL_STUB1 + LL_PRINT + LL_MAIN1,
    tests: [{ name: 'programme de test', out: LL_OUT1 }],
    noWarnings: true, memcheck: true,
    hints: ['`push_front` : voir la leçon précédente (`e->next = *list; *list = e;`).', '`push_back` : nouveau maillon avec `next = NULL` ; si `*list == NULL`, il devient la tête ; sinon, avance un pointeur `last` tant que `last->next != NULL`, puis `last->next = e;`.', '`clear` : la boucle de libération avec la sauvegarde de `next` avant le `free`, puis `*list = NULL;`.'],
    solution: LL_HEAD + LL_FN1 + LL_PRINT + LL_MAIN1
  },
  {
    id: 'list-tp-ex35b', type: 'code', title: 'TP exercice 35 (2) : get, insert, pop', skills: ['list.linked', 'alloc.malloc'],
    q: `Suite de l'exercice 35 : complète \`get\`, \`insert\` (à l'indice i, de 0 à la longueur) et \`pop\` (supprimer l'indice i). Les fonctions de la partie (1) sont fournies.

Pour insérer ou supprimer à l'indice i (> 0), il faut se placer sur le maillon **précédent** (indice i − 1) : c'est son \`next\` qu'on modifie.`,
    file: 'linkedlist.c',
    starter: LL_HEAD + LL_FN1 + LL_STUB2 + LL_PRINT + LL_MAIN2,
    tests: [{ name: 'programme de test', out: LL_OUT2 }],
    noWarnings: true, memcheck: true,
    hints: ['`get` : avance de i maillons (en t\'arrêtant si tu tombes sur NULL : indice trop grand → `ERR_INDEX`).', '`insert` : si `i == 0`, c\'est `push_front`. Sinon, avance `prev` jusqu\'à l\'indice i − 1 (NULL → `ERR_INDEX`), puis `e->next = prev->next; prev->next = e;` (dans cet ordre !).', '`pop` : si `i == 0`, la victime est `*list` et `*list = victime->next`. Sinon, avance `prev` jusqu\'à i − 1 ; la victime est `prev->next` (NULL → `ERR_INDEX`), et `prev->next = victime->next`. Puis `*out = victime->value; free(victime);`.'],
    solution: LL_HEAD + LL_FN1 + LL_FN2 + LL_PRINT + LL_MAIN2,
    solExpl: 'Les versions 2 (structure `LinkedList` dédiée, maillons pointant vers la donnée) et 3 (liste **doublement** chaînée, avec un pointeur `prev` en plus) du TP reprennent les mêmes idées : dans une liste doublement chaînée, chaque insertion ou suppression met à jour **deux** liens de chaque côté.'
  },
  {
    id: 'list-bug-free', type: 'bug', title: 'Chasse au bug : libérer une liste', skills: ['list.linked', 'alloc.errors'],
    q: `\`detruire\` doit libérer tous les maillons. Le programme affiche le bon résultat, mais les tests mémoire échouent (et sur un vrai PC, il peut planter). Trouve et corrige l'erreur.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

struct maillon {
    int value;
    struct maillon *next;
};

struct maillon *ajouter(struct maillon *tete, int value) {
    struct maillon *m = malloc(sizeof(struct maillon));
    if (m == NULL) {
        return tete;
    }
    m->value = value;
    m->next = tete;
    return m;
}

void detruire(struct maillon *tete) {
    struct maillon *e = tete;
    while (e != NULL) {
        free(e);
        e = e->next;
    }
}

int main(void)
{
    struct maillon *tete = NULL;
    for (int i = 1; i <= 5; i++) {
        tete = ajouter(tete, i);
    }
    int somme = 0;
    for (struct maillon *e = tete; e != NULL; e = e->next) {
        somme += e->value;
    }
    printf("somme = %d\n", somme);
    detruire(tete);
    return 0;
}
`,
    tests: [{ name: 'affichage et mémoire', out: 'somme = 15\n' }],
    noWarnings: true, memcheck: true,
    hints: ['Dans `detruire`, que vaut `e->next` juste après `free(e)` ?', 'Il faut lire le suivant **avant** de libérer : `struct maillon *suivant = e->next; free(e); e = suivant;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

struct maillon {
    int value;
    struct maillon *next;
};

struct maillon *ajouter(struct maillon *tete, int value) {
    struct maillon *m = malloc(sizeof(struct maillon));
    if (m == NULL) {
        return tete;
    }
    m->value = value;
    m->next = tete;
    return m;
}

void detruire(struct maillon *tete) {
    struct maillon *e = tete;
    while (e != NULL) {
        struct maillon *suivant = e->next;
        free(e);
        e = suivant;
    }
}

int main(void)
{
    struct maillon *tete = NULL;
    for (int i = 1; i <= 5; i++) {
        tete = ajouter(tete, i);
    }
    int somme = 0;
    for (struct maillon *e = tete; e != NULL; e = e->next) {
        somme += e->value;
    }
    printf("somme = %d\n", somme);
    detruire(tete);
    return 0;
}
`,
    after: `> [!retenir]
> Ici \`ajouter\` **renvoie** la nouvelle tête (\`tete = ajouter(tete, i);\`) : c'est la troisième façon de modifier la tête, sans pointeur de pointeur. Elle a un défaut : si l'appelant oublie \`tete = \`, le maillon est perdu.`
  },
  {
    id: 'list-exam-ll', type: 'code', title: 'Annale : ll_init et ll_insert', skills: ['list.linked', 'alloc.malloc', 'ptr.params'],
    q: `**Sujet 2, exercice 4.** Les structures ci-dessous (fournies) permettent de représenter des listes chaînées (\`LL\`) composées de maillons (\`E\`). Afin de simplifier l'écriture du code, vous ne traiterez **pas** les cas d'erreur. Écrire les fonctions suivantes en respectant les noms de fonctions et les arguments indiqués (« à vous de trouver s'il faut utiliser des pointeurs ») :

- la fonction \`ll_init\` qui prend en argument une liste \`list\` de type \`struct LL\`, et l'initialise dans un état de liste vide ;
- la fonction \`ll_insert\` qui prend en argument une liste \`list\`, une valeur \`val\` et une position \`pos\` ; cette fonction est responsable de créer un nouveau maillon avec la valeur indiquée, et de l'insérer à la bonne position dans la liste. Une position 0 correspondra à la première position, et une position supérieure ou égale à la taille de la liste correspondra à la dernière position.`,
    starter: E_HEAD + String.raw`// ll_init

// ll_insert

` + E_MAIN,
    tests: [{ name: 'programme de test', out: '(0)\n(6) 0.5 1.5 2.5 3.5 4.5 5.5\n' }],
    noWarnings: true, memcheck: true,
    must: [['ll_init\\s*\\(\\s*struct\\s+LL\\s*\\*\\s*\\w+\\s*\\)', '`ll_init` doit modifier la liste : elle reçoit un `struct LL *`.'], ['ll_insert\\s*\\(\\s*struct\\s+LL\\s*\\*\\s*\\w+\\s*,\\s*float\\s+\\w+\\s*,\\s*int\\s+\\w+\\s*\\)', '`ll_insert(struct LL *list, float val, int pos)` (dans l\'ordre de l\'énoncé).']],
    hints: ['`ll_init` : `list->first = NULL; list->length = 0;`.', '`ll_insert` : `struct E *e = malloc(sizeof(struct E)); e->val = val;`. Si `pos == 0` (ou liste vide) : insertion en tête (`e->next = list->first; list->first = e;`).', 'Sinon, avance `prev` depuis `list->first` tant que tu n\'as pas fait `pos - 1` pas **et** que `prev->next != NULL` (ça gère « pos ≥ taille → dernière position »), puis `e->next = prev->next; prev->next = e;`. Dans tous les cas : `list->length++;`.'],
    solution: E_HEAD + E_SOL + E_MAIN,
    after: `> [!examen]
> Ne pas oublier \`list->length++\` : le sujet insiste sur la **cohérence des données**. Dans le programme de test, l'insertion de 5.5 à la position 4, dans une liste de 4 éléments, le place en **dernière** position (position ≥ taille).`
  },
  {
    id: 'list-tp-ex34', type: 'code', title: 'TP exercice 34 : une pile (Stack)', skills: ['alloc.malloc', 'struct.basics', 'ptr.params'],
    q: `**Exercice 34 du TP.** Une pile (*stack*) fonctionne avec un tableau dynamique : on empile et on dépile **au sommet** (le dernier élément ajouté sort en premier). Écrire :

- \`void stack_init(struct Stack *s)\` ;
- \`int stack_push(struct Stack *s, int x)\` : empile (agrandit le tableau de 4 cases quand il est plein) ; renvoie \`OK\` ou \`ERR_ALLOC\` ;
- \`int stack_pop(struct Stack *s, int *out)\` : dépile dans \`*out\` ; renvoie \`OK\` ou \`ERR_EMPTY\` ;
- \`int stack_lookup(struct Stack *s, int *out)\` : comme pop, sans retirer l'élément ;
- \`int stack_length(struct Stack *s)\` et \`void stack_free(struct Stack *s)\`.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

#define OK 0
#define ERR_ALLOC 1
#define ERR_EMPTY 2

struct Stack {
    int *data;
    int length;
    int capacity;
};

// vos fonctions

/* ----- programme de test (ne pas modifier) ----- */
int main(void) {
    struct Stack s;
    stack_init(&s);
    for (int i = 1; i <= 6; i++) {
        stack_push(&s, i * 11);
    }
    int x;
    stack_lookup(&s, &x);
    printf("sommet : %d, longueur : %d\n", x, stack_length(&s));
    while (stack_pop(&s, &x) == OK) {
        printf("%d ", x);
    }
    printf("\nvide : pop = %d, lookup = %d, longueur = %d\n", stack_pop(&s, &x), stack_lookup(&s, &x), stack_length(&s));
    stack_push(&s, 7);
    stack_lookup(&s, &x);
    printf("sommet : %d\n", x);
    stack_free(&s);
    return 0;
}
`,
    tests: [{ name: 'programme de test', out: 'sommet : 66, longueur : 6\n66 55 44 33 22 11 \nvide : pop = 2, lookup = 2, longueur = 0\nsommet : 7\n' }],
    noWarnings: true, memcheck: true,
    hints: ['Le sommet est la case `data[length - 1]`. Empiler = écrire en `data[length]` puis `length++` (en agrandissant d\'abord si `length == capacity`).', 'Agrandir : `int *tmp = realloc(s->data, (s->capacity + 4) * sizeof(int));` (avec `data = NULL` au départ, realloc se comporte comme malloc).', 'Dépiler : si `length == 0`, `return ERR_EMPTY;` ; sinon `*out = s->data[s->length - 1]; s->length--;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

#define OK 0
#define ERR_ALLOC 1
#define ERR_EMPTY 2

struct Stack {
    int *data;
    int length;
    int capacity;
};

void stack_init(struct Stack *s) {
    s->data = NULL;
    s->length = 0;
    s->capacity = 0;
}

int stack_push(struct Stack *s, int x) {
    if (s->length == s->capacity) {
        int *tmp = realloc(s->data, (s->capacity + 4) * sizeof(int));
        if (tmp == NULL) {
            return ERR_ALLOC;
        }
        s->data = tmp;
        s->capacity += 4;
    }
    s->data[s->length] = x;
    s->length++;
    return OK;
}

int stack_pop(struct Stack *s, int *out) {
    if (s->length == 0) {
        return ERR_EMPTY;
    }
    *out = s->data[s->length - 1];
    s->length--;
    return OK;
}

int stack_lookup(struct Stack *s, int *out) {
    if (s->length == 0) {
        return ERR_EMPTY;
    }
    *out = s->data[s->length - 1];
    return OK;
}

int stack_length(struct Stack *s) {
    return s->length;
}

void stack_free(struct Stack *s) {
    free(s->data);
    stack_init(s);
}

/* ----- programme de test (ne pas modifier) ----- */
int main(void) {
    struct Stack s;
    stack_init(&s);
    for (int i = 1; i <= 6; i++) {
        stack_push(&s, i * 11);
    }
    int x;
    stack_lookup(&s, &x);
    printf("sommet : %d, longueur : %d\n", x, stack_length(&s));
    while (stack_pop(&s, &x) == OK) {
        printf("%d ", x);
    }
    printf("\nvide : pop = %d, lookup = %d, longueur = %d\n", stack_pop(&s, &x), stack_lookup(&s, &x), stack_length(&s));
    stack_push(&s, 7);
    stack_lookup(&s, &x);
    printf("sommet : %d\n", x);
    stack_free(&s);
    return 0;
}
`
  },
  {
    id: 'histo-intro', type: 'lesson', title: 'Annale « histogramme » : le sujet', skills: ['alloc.malloc', 'struct.typedef', 'arr.2d'],
    body: `La **partie 2 du sujet 2** (la plus longue de l'examen) : un chercheur collecte chaque jour un nombre variable de mesures et les affiche en « histogramme riche » (une colonne par jour, empilant les mesures du jour).

\`\`\`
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

Le jour 1 compte les mesures 1, 3, 2 et 5 (de bas en haut), de somme 11. La **hauteur** (\`max_height\`) est 9 : la plus haute colonne compte 9 mesures. La moyenne est la somme totale divisée par le nombre de jours.

## Les données (fournies par le sujet)

\`\`\`c
#define STEP 4

struct day {
    int *measures;      /* tableau dynamique des mesures du jour */
    int capacity;
    int length;
    int sum_measures;
};
typedef struct day Day;

struct histo {
    Day *days;          /* tableau dynamique de jours */
    int capacity;
    int length;
    int sum_measures;
    int max_height;
};
typedef struct histo Histo;
\`\`\`

## Les consignes à respecter

- L'allocation se fait **par 4 éléments** (\`STEP\`), et chaque réallocation ajoute 4 éléments.
- **Pas** de gestion des erreurs d'allocation (et pas de points bonus pour ça) ; mais **pas de fuite** (question dédiée).
- **Maintenir la cohérence des données** : \`length\`, \`capacity\`, \`sum_measures\`, \`max_height\` doivent toujours être justes.
- Ne pas changer les noms des fonctions ni leurs arguments.

C'est un **tableau dynamique de structures qui contiennent chacune un tableau dynamique** : deux niveaux de malloc/realloc/free. Les trois exercices suivants reprennent les questions 5 à 13.`
  },
  {
    id: 'histo-a', type: 'code', title: 'Histogramme (1) : init_day, add_measure, init_histo, add_day', skills: ['alloc.malloc', 'struct.typedef', 'ptr.params'],
    q: `**Sujet 2, exercices 5 à 8.**

- **Ex. 5** \`init_day\` : initialiser un \`Day\` passé en argument (on alloue directement \`STEP\` mesures).
- **Ex. 6** \`add_measure\` : ajouter une mesure (\`int\`) dans la liste des mesures d'un \`Day\` passé en argument (réallouer de \`STEP\` mesures de plus si c'est plein). Penser à maintenir la cohérence des données, y compris la somme des mesures.
- **Ex. 7** \`init_histo\` : initialiser les membres d'un \`Histo\` passé en argument (on alloue directement \`STEP\` jours).
- **Ex. 8** \`add_day\` : ajouter un \`Day\` passé en argument (**par valeur**) à la liste des jours d'un \`Histo\` passé en argument. Maintenir la cohérence, y compris la hauteur (\`max_height\`) et la somme des mesures.

Le programme de test construit l'histogramme du sujet et affiche l'état interne.`,
    file: 'histo.c',
    starter: H_HEAD + H_STUBS_A + H_MAIN_A,
    tests: [{ name: 'programme de test', out: H_OUT_A }],
    noWarnings: true, memcheck: true,
    hints: ['`init_day` : `day->measures = malloc(STEP * sizeof(int)); day->capacity = STEP; day->length = 0; day->sum_measures = 0;`.', '`add_measure` : si `day->length == day->capacity`, `day->capacity += STEP;` et `day->measures = realloc(day->measures, day->capacity * sizeof(int));` (pas de gestion d\'erreur demandée). Puis on range la mesure, `length++`, et on met à jour `sum_measures`.', '`add_day` : même principe sur `histo->days` (avec `sizeof(Day)`), puis `histo->days[histo->length] = day;` (copie de la structure), `length++`, `sum_measures += day.sum_measures`, et `max_height` si `day.length` est plus grand.'],
    solution: H_HEAD + H_INIT_DAY + '\n' + H_ADD_MEASURE + '\n' + H_INIT_HISTO + '\n' + H_ADD_DAY + '\n' + H_MAIN_A
  },
  {
    id: 'histo-qcm-ex9', type: 'qcm', title: 'Histogramme : la question 9', skills: ['struct.basics', 'alloc.malloc', 'ptr.params'],
    q: '**Sujet 2, exercice 9.** « On peut remarquer que l\'appel à la fonction `add_measure` peut poser problème si le `Day` en question fait déjà partie de l\'histogramme. Expliquer pourquoi avec une phrase maximum. » Quelles explications sont justes ?',
    choices: [
      { t: '`add_day` a rangé une **copie** du `Day` dans l\'histogramme : `add_measure` sur la variable d\'origine ne met à jour que l\'original (length, sum), pas la copie, ni `sum_measures` / `max_height` de l\'histogramme : les données deviennent incohérentes.', ok: true, why: 'C\'est l\'idée attendue : la structure `Day` est copiée (par valeur), mais les deux copies partagent le même tableau `measures`.' },
      { t: 'Si `add_measure` fait un `realloc`, le tableau de mesures peut déménager : la copie dans l\'histogramme garde l\'ancienne adresse, libérée par realloc (pointeur invalide).', ok: true, why: 'Conséquence encore plus grave du partage du pointeur `measures` : utilisation après free.' },
      { t: 'Parce que `add_measure` ne peut pas recevoir l\'adresse d\'un élément d\'un tableau.', why: '`add_measure(&histo->days[i], m)` est tout à fait valide : c\'est d\'ailleurs ce que fait `add_measure_to_day` (exercice 10).' },
      { t: 'Il n\'y a aucun problème : le `Day` est passé par adresse à `add_measure`.', why: 'Le problème n\'est pas `add_measure` elle-même mais le fait que l\'histogramme contient une autre copie du `Day`.' }
    ]
  },
  {
    id: 'histo-b', type: 'code', title: 'Histogramme (2) : add_measure_to_day, remove_day, free_histo', skills: ['alloc.malloc', 'alloc.errors', 'arr.algo'],
    q: `**Sujet 2, exercices 10 à 12** (les fonctions des exercices 5 à 8 sont fournies).

- **Ex. 10** \`add_measure_to_day\` : ajouter une mesure (\`int\`) à un \`Histo\` passé en argument, au jour d'indice \`index\` (\`int\`). Maintenir la cohérence des données (les entrées sont valides).
- **Ex. 11** \`remove_day\` : supprimer d'un \`Histo\` la colonne du jour à l'indice \`index\`. Maintenir la cohérence des données (attention : la hauteur peut **diminuer**).
- **Ex. 12** \`free_histo\` : éviter les fuites mémoire.`,
    file: 'histo.c',
    starter: H_HEAD + H_INIT_DAY + '\n' + H_ADD_MEASURE + '\n' + H_INIT_HISTO + '\n' + H_ADD_DAY + '\n' + H_STUBS_B + H_MAIN_B,
    tests: [{ name: 'programme de test', out: H_OUT_B }],
    noWarnings: true, memcheck: true,
    hints: ['Ex. 10 : `Day *day = &histo->days[index];` (un **pointeur** vers le jour **dans** l\'histogramme, pas une copie), `add_measure(day, measure);`, puis mets à jour `histo->sum_measures` et `histo->max_height`.', 'Ex. 11 : retire la somme du jour, **libère** ses mesures, décale les jours suivants d\'une case vers la gauche, `length--`, puis **recalcule** `max_height` en parcourant les jours restants.', 'Ex. 12 : libère les mesures de **chaque** jour, puis le tableau `days`, et remets les champs à zéro / NULL.'],
    solution: H_HEAD + H_INIT_DAY + '\n' + H_ADD_MEASURE + '\n' + H_INIT_HISTO + '\n' + H_ADD_DAY + '\n' + H_ADD_TO_DAY + '\n' + H_REMOVE + '\n' + H_FREE + '\n' + H_MAIN_B
  },
  {
    id: 'histo-c', type: 'code', title: 'Histogramme (3) : l\'affichage', skills: ['arr.2d', 'loops.nested', 'types.printf'],
    q: `**Sujet 2, exercice 13.** Écrire une fonction \`print\` pour afficher un \`Histo\` passé en argument, comme dans l'exemple du sujet. L'affichage d'une colonne se fait sur **4 caractères** de large ; un élément s'affiche avec :

\`\`\`c
printf(" %3d", ???);
\`\`\`

Une case sans mesure s'affiche avec 4 espaces. Sous l'histogramme : une ligne de tirets (4 par jour), la ligne des sommes de chaque jour (même format), puis \`Total : 1052, Moyenne : 131.500\` (moyenne avec 3 décimales).

« Cette question est légèrement plus algorithmique : on fera bien attention aux bornes des tableaux, et on se rappellera que l'affichage se fait **ligne par ligne**. Il est conseillé de considérer l'histogramme, les tirets de séparation, et les deux lignes du footer comme 4 éléments d'affichage indépendants (au sein d'une unique fonction). »`,
    file: 'histo.c',
    starter: H_HEAD + H_INIT_DAY + '\n' + H_ADD_MEASURE + '\n' + H_INIT_HISTO + '\n' + H_ADD_DAY + '\n' + H_ADD_TO_DAY + '\n' + H_REMOVE + '\n' + H_FREE + '\n' + H_STUB_C + H_MAIN_C,
    tests: [{ name: 'histogramme du sujet, puis sans le 4e jour', out: H_OUT_C }],
    noWarnings: true, memcheck: true,
    hints: ['Les lignes de l\'histogramme vont de la hauteur `max_height` (en haut) jusqu\'à 1 (en bas) : `for (int h = histo->max_height; h >= 1; h--)`.', 'Pour la ligne de niveau h, chaque jour i affiche `measures[h - 1]` s\'il a au moins h mesures (`histo->days[i].length >= h`), sinon 4 espaces. Saut de ligne après chaque ligne.', 'Puis `----` pour chaque jour, les `sum_measures` avec `" %3d"`, et `printf("Total : %d, Moyenne : %.3f\\n", histo->sum_measures, (double) histo->sum_measures / histo->length);` (attention à la division entière).'],
    solution: H_HEAD + H_INIT_DAY + '\n' + H_ADD_MEASURE + '\n' + H_INIT_HISTO + '\n' + H_ADD_DAY + '\n' + H_ADD_TO_DAY + '\n' + H_REMOVE + '\n' + H_FREE + '\n' + H_PRINT + '\n' + H_MAIN_C,
    after: `> [!examen]
> Le piège de cette question est l'ordre : on affiche **ligne par ligne** (de haut en bas), alors que les données sont rangées **colonne par colonne** (jour par jour). D'où la boucle extérieure sur la hauteur et la boucle intérieure sur les jours. Et « éviter les calculs inutiles pour le footer » : les sommes sont déjà dans \`sum_measures\`, pas besoin de les recalculer.`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.listes = `## Liste chaînée

\`\`\`c
struct maillon { int value; struct maillon *next; };
struct maillon *tete = NULL;                         /* liste vide */

for (struct maillon *e = tete; e != NULL; e = e->next) { ... e->value ... }

/* ajouter en tête (modifie la tête : ** ou structure LL) */
int push_front(struct maillon **list, int v) {
    struct maillon *e = malloc(sizeof(*e));
    if (e == NULL) return ERR_ALLOC;
    e->value = v; e->next = *list; *list = e;
    return OK;
}

/* insérer après prev */
e->next = prev->next;  prev->next = e;               /* dans cet ordre */
/* supprimer après prev */
victime = prev->next;  prev->next = victime->next;  free(victime);

/* tout libérer */
while (e != NULL) { suivant = e->next; free(e); e = suivant; }
\`\`\`

Pour insérer/supprimer à l'indice i > 0 : se placer sur le maillon i − 1. Cas particuliers : liste vide, indice 0, dernier maillon.

## Structure « liste » (sujet d'examen)

\`\`\`c
struct LL { struct E *first; int length; };
void ll_init(struct LL *list) { list->first = NULL; list->length = 0; }
\`\`\`
Toujours mettre \`length\` à jour.

## Pile (tableau dynamique)

Sommet = \`data[length - 1]\`. push : agrandir si plein, \`data[length++] = x\`. pop : \`ERR_EMPTY\` si vide, sinon \`*out = data[--length]\`.

## Structures dynamiques imbriquées (histogramme)

- Ajouter : \`if (length == capacity) { capacity += STEP; t = realloc(t, capacity * sizeof(*t)); }\` puis \`t[length++] = x;\` + sommes / max.
- Modifier un élément **dans** le tableau : \`Day *d = &h->days[i];\` (pas \`Day d = h->days[i];\` qui est une copie).
- Supprimer : free de ce qu'il possède, décaler à gauche, \`length--\`, **recalculer** le max.
- Libérer : d'abord les tableaux internes, puis le tableau principal.
- Afficher en colonnes : boucle sur les lignes (hauteur → 1) **puis** sur les jours.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
