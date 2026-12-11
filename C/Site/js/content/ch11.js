/* Révisions C : chapitre 11 — Listes chaînées et structures dynamiques (TP exercices 34 et 35,
   corrigés du prof, examen 2 exercice 4). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'listes');

/* ---------- programmes réutilisés (corrigé du prof, exercice 35, version simple) ---------- */

const HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

typedef struct _elem {
    int val;
    struct _elem *next;
} Element;
`;

const INIT = String.raw`
Element *init(int value) {
    Element *new_elem = malloc(sizeof(Element));
    if (new_elem == NULL) {
        return NULL;
    }
    new_elem->val = value;
    new_elem->next = NULL;
    return new_elem;
}
`;

const PUSH_BACK = String.raw`
int LL_push_back(Element *head, int value) {
    if (head == NULL) {
        return 0;
    }
    Element *new_elem = init(value);
    if (!new_elem) {
        return 0;
    }
    Element *curr = head;
    while (curr->next) {
        curr = curr->next;
    }
    curr->next = new_elem;
    return 1;
}
`;

const INSERT = String.raw`
int LL_insert(Element *head, int index, int value) {
    if (head == NULL || index < 1) {
        return 0;
    }
    Element *curr = head;
    for (int i = 1; curr->next && i < index; i++) {
        curr = curr->next;
    }
    Element *new_elem = init(value);
    if (new_elem == NULL) {
        return 0;
    }
    new_elem->next = curr->next;
    curr->next = new_elem;
    return 1;
}
`;

const POP = String.raw`
int LL_pop(Element *head, int index, int *res_val) {
    if (head == NULL || index <= 0 || head->next == NULL) {
        return 0;
    }
    Element *prev = head;
    Element *curr = head->next;
    for (int i = 1; curr != NULL && i < index; i++) {
        prev = curr;
        curr = curr->next;
    }
    if (curr == NULL) {
        return 0;
    }
    *res_val = curr->val;
    prev->next = curr->next;
    free(curr);
    return 1;
}
`;

const GET = String.raw`
int LL_get(Element *head, int index, int *res_val) {
    if (head == NULL || index < 0) {
        return 0;
    }
    Element *curr = head;
    for (int i = 0; curr != NULL && i < index; i++)
        curr = curr->next;
    if (curr == NULL) {
        return 0;
    }
    *res_val = curr->val;
    return 1;
}
`;

const LENGTH = String.raw`
int LL_length(Element *head) {
    int count = 0;
    Element *curr = head;
    while (curr) {
        count++;
        curr = curr->next;
    }
    return count;
}
`;

const CLEAR = String.raw`
int LL_clear(Element *head) {
    if (head == NULL) {
        return 0;
    }
    Element *curr = head->next;
    while (curr) {
        Element *next = curr->next;
        free(curr);
        curr = next;
    }
    head->next = NULL;
    return 1;
}
`;

const FREE = String.raw`
void LL_free(Element *head) {
    Element *curr = head;
    while (curr) {
        Element *next = curr->next;
        free(curr);
        curr = next;
    }
}
`;

const PRINT = String.raw`
void LL_print(Element *head) {
    for (Element *curr = head; curr != NULL; curr = curr->next) {
        printf("%d -> ", curr->val);
    }
    printf("NULL\n");
}
`;

// main de l'exercice « parcours » : la liste est construite au fur et à mesure de la lecture
const SUM_MAIN = String.raw`
int main(void)
{
    Element *head = NULL;   /* liste vide */
    Element *last = NULL;   /* dernier maillon (pour ajouter à la fin sans parcourir) */
    int x;
    while (scanf("%d", &x) == 1) {
        Element *e = init(x);
        if (e == NULL) {
            LL_free(head);
            return EXIT_FAILURE;
        }
        if (head == NULL) {
            head = e;
        } else {
            last->next = e;
        }
        last = e;
    }
    LL_print(head);
    printf("somme = %d\n", LL_sum(head));
    int m;
    if (LL_max(head, &m)) {
        printf("max = %d\n", m);
    } else {
        printf("pas de max : liste vide\n");
    }
    LL_free(head);
    return EXIT_SUCCESS;
}
`;

// main de l'exercice 35 (1re partie) : n valeurs, puis des indices à consulter
const V1A_MAIN = String.raw`
int main(void)
{
    int n, x, idx, val;
    if (scanf("%d", &n) != 1 || n < 1 || scanf("%d", &x) != 1) {
        return EXIT_FAILURE;
    }
    Element *list = init(x);
    if (list == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 1; i < n; i++) {
        scanf("%d", &x);
        if (!LL_push_back(list, x)) {
            printf("push_back(%d) impossible\n", x);
        }
    }
    printf("Length: %d\n", LL_length(list));
    while (scanf("%d", &idx) == 1) {
        if (LL_get(list, idx, &val)) {
            printf("Element at index %d: %d\n", idx, val);
        } else {
            printf("Pas d'element a l'index %d\n", idx);
        }
    }
    LL_free(list);
    return EXIT_SUCCESS;
}
`;

// main de l'exercice 35 (2e partie) : une commande par ligne (b = push_back, i = insert, p = pop, c = clear)
const V1B_MAIN = String.raw`
int main(void)
{
    Element *list = init(10);
    if (list == NULL) {
        return EXIT_FAILURE;
    }
    char cmd;
    int a, b, val;
    while (scanf(" %c", &cmd) == 1) {
        if (cmd == 'b' && scanf("%d", &a) == 1) {
            printf("push_back(%d) : %d    ", a, LL_push_back(list, a));
        } else if (cmd == 'i' && scanf("%d %d", &a, &b) == 2) {
            printf("insert(%d, %d) : %d    ", a, b, LL_insert(list, a, b));
        } else if (cmd == 'p' && scanf("%d", &a) == 1) {
            if (LL_pop(list, a, &val)) {
                printf("pop(%d) = %d    ", a, val);
            } else {
                printf("pop(%d) : echec    ", a);
            }
        } else if (cmd == 'c') {
            printf("clear : %d    ", LL_clear(list));
        } else {
            continue;
        }
        LL_print(list);
    }
    printf("Length: %d\n", LL_length(list));
    LL_free(list);
    return EXIT_SUCCESS;
}
`;

// main du corrigé du prof (version simple)
const PROF_V1_MAIN = String.raw`
int main() {
    Element *list = init(10);

    LL_push_back(list, 20);
    LL_push_back(list, 30);
    LL_push_back(list, 40);

    LL_insert(list, 2, 25);

    printf("Length: %d\n", LL_length(list));

    int val;
    LL_get(list, 3, &val);
    printf("Element at index 3: %d\n", val);

    int popped;
    LL_pop(list, 2, &popped);
    printf("Popped value: %d\n", popped);

    printf("Length after pop: %d\n", LL_length(list));

    LL_clear(list);
    printf("Length after clear: %d\n", LL_length(list));

    LL_free(list);
    return 0;
}
`;

// exercice dans le terminal : une liste jamais libérée, puis une libération fautive
const LISTE_BUG = String.raw`#include <stdio.h>
#include <stdlib.h>

typedef struct _elem {
    int val;
    struct _elem *next;
} Element;

Element *init(int value)
{
    Element *new_elem = malloc(sizeof(Element));
    if (new_elem == NULL) {
        return NULL;
    }
    new_elem->val = value;
    new_elem->next = NULL;
    return new_elem;
}

int LL_push_back(Element *head, int value)
{
    Element *new_elem = init(value);
    if (new_elem == NULL) {
        return 0;
    }
    Element *curr = head;
    while (curr->next != NULL) {
        curr = curr->next;
    }
    curr->next = new_elem;
    return 1;
}

void afficher(Element *head)
{
    for (Element *curr = head; curr != NULL; curr = curr->next) {
        printf("%d -> ", curr->val);
    }
    printf("NULL\n");
}

void liberer(Element *head)
{
    Element *curr = head;
    while (curr != NULL) {
        free(curr);
        curr = curr->next;
    }
}

int main(void)
{
    Element *liste = init(3);
    if (liste == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 1; i <= 3; i++) {
        LL_push_back(liste, 3 + 4 * i);
    }
    afficher(liste);
    return EXIT_SUCCESS;
}
`;

const POP_BUG = String.raw`
int LL_pop(Element *head, int index, int *res_val) {
    if (head == NULL || index <= 0 || head->next == NULL) {
        return 0;
    }
    Element *prev = head;
    Element *curr = head->next;
    for (int i = 1; curr != NULL && i < index; i++) {
        prev = curr;
        curr = curr->next;
    }
    if (curr == NULL) {
        return 0;
    }
    free(curr);
    *res_val = curr->val;
    prev->next = curr->next;
    return 1;
}
`;

const INSERT_BUG = String.raw`
int LL_insert(Element *head, int index, int value) {
    if (head == NULL || index < 1) {
        return 0;
    }
    Element *curr = head;
    for (int i = 1; curr->next && i < index; i++) {
        curr = curr->next;
    }
    Element *new_elem = init(value);
    if (new_elem == NULL) {
        return 0;
    }
    curr->next = new_elem;
    new_elem->next = curr->next;
    return 1;
}
`;

// main des deux chasses au bug : la liste est lue sur l'entrée, puis on insère / retire
const BUG_MAIN = String.raw`
int main(void)
{
    int n, x, idx;
    if (scanf("%d %d", &n, &x) != 2) {
        return EXIT_FAILURE;
    }
    Element *list = init(x);
    if (list == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 1; i < n; i++) {
        if (scanf("%d", &x) != 1 || !LL_push_back(list, x)) {
            LL_free(list);
            return EXIT_FAILURE;
        }
    }
    LL_print(list);
    char cmd;
    while (scanf(" %c %d", &cmd, &idx) == 2) {
        if (cmd == 'i' && scanf("%d", &x) == 1) {
            printf("insert(%d, %d) : %d\n", idx, x, LL_insert(list, idx, x));
        } else if (cmd == 'p') {
            if (LL_pop(list, idx, &x)) {
                printf("pop(%d) = %d\n", idx, x);
            } else {
                printf("pop(%d) : echec\n", idx);
            }
        }
        LL_print(list);
    }
    LL_free(list);
    return EXIT_SUCCESS;
}
`;

/* ---------- pile chaînée (exercice 34) ---------- */

const STACK_FUNCS = String.raw`
int push(Element **top, int val) {
    Element *e = malloc(sizeof(Element));
    if (e == NULL) {
        return 0;
    }
    e->val = val;
    e->next = *top;
    *top = e;
    return 1;
}

int pop(Element **top, int *res) {
    if (*top == NULL) {
        return 0;
    }
    Element *old = *top;
    *res = old->val;
    *top = old->next;
    free(old);
    return 1;
}

int lookup(Element *top, int *res) {
    if (top == NULL) {
        return 0;
    }
    *res = top->val;
    return 1;
}

int length(Element *top) {
    int n = 0;
    for (Element *c = top; c != NULL; c = c->next) {
        n++;
    }
    return n;
}

void free_stack(Element **top) {
    Element *curr = *top;
    while (curr != NULL) {
        Element *next = curr->next;
        free(curr);
        curr = next;
    }
    *top = NULL;
}
`;

const STACK_MAIN = String.raw`
/* vérifie que les parenthèses, crochets et accolades d'une ligne sont bien appariés */
int main(void)
{
    Element *pile = NULL;   /* pile vide */
    int c, top, ok = 1, maxi = 0;
    while ((c = getchar()) != EOF && c != '\n') {
        if (c == '(' || c == '[' || c == '{') {
            if (!push(&pile, c)) {
                printf("memoire insuffisante\n");
                free_stack(&pile);
                return EXIT_FAILURE;
            }
            if (length(pile) > maxi) {
                maxi = length(pile);
            }
        } else if (c == ')' || c == ']' || c == '}') {
            int attendu = c == ')' ? '(' : c == ']' ? '[' : '{';
            if (!lookup(pile, &top) || top != attendu) {
                ok = 0;
                break;
            }
            pop(&pile, &top);
        }
    }
    if (pile != NULL) {
        ok = 0;
    }
    printf("%s (profondeur max : %d)\n", ok ? "equilibre" : "desequilibre", maxi);
    free_stack(&pile);
    if (pile != NULL) {
        printf("free_stack doit remettre la pile a NULL\n");
    }
    return EXIT_SUCCESS;
}
`;

/* ---------- annale : examen 2, exercice 4 ---------- */

const EX4_HEAD = String.raw`#include <stdio.h>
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

const EX4_FUNCS = String.raw`
void ll_init(struct LL *list) {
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
        struct E *prev = list->first;
        for (int i = 1; i < pos && prev->next != NULL; i++) {
            prev = prev->next;
        }
        e->next = prev->next;
        prev->next = e;
    }
    list->length++;
}
`;

const EX4_MAIN = String.raw`
/* ---- fourni pour les tests ---- */
void ll_print(struct LL *list) {
    for (struct E *e = list->first; e != NULL; e = e->next) {
        printf("%.2f ", e->val);
    }
    printf("(length %d)\n", list->length);
}

void ll_free(struct LL *list) {
    struct E *e = list->first;
    while (e != NULL) {
        struct E *next = e->next;
        free(e);
        e = next;
    }
    list->first = NULL;
    list->length = 0;
}

int main(void)
{
    struct LL list;
    ll_init(&list);
    ll_print(&list);
    float val;
    int pos;
    while (scanf("%f %d", &val, &pos) == 2) {
        ll_insert(&list, val, pos);
        printf("insert(%.2f, %d) -> ", val, pos);
        ll_print(&list);
    }
    ll_free(&list);
    return 0;
}
`;

/* ---------- liste doublement chaînée (corrigé du prof, 3e version) ---------- */

const DHEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

typedef struct _elem {
    int val;
    struct _elem *next;
    struct _elem *prev;
} Element;

Element* init_elem(int value) {
    Element *new_elem = malloc(sizeof(Element));
    if (new_elem == NULL) {
        return NULL;
    }
    new_elem->val = value;
    new_elem->next = NULL;
    new_elem->prev = NULL; // double chaînage
    return new_elem;
}

typedef struct _ll {
    Element *first;
    int length;
    Element *last;
} List;

void ll_init(List *l) {
    l->first = NULL;
    l->length = 0;
    l->last = NULL;
}
`;

const D_PUSH_BACK = String.raw`
int ll_push_back(List *l, int val) {
    Element *new_elem = init_elem(val);
    if (new_elem == NULL) {
        return 0;
    }

    if (l->last == NULL) {
        l->first = new_elem;
    } else {
        l->last->next = new_elem;
    }

    new_elem->prev = l->last; // double chaînage
    l->last = new_elem;
    l->length++;
    return 1;
}
`;

const D_PUSH_FRONT = String.raw`
int ll_push_front(List *l, int val) {
    Element *new_elem = init_elem(val);
    if (new_elem == NULL) {
        return 0;
    }

    if (l->first == NULL) {
        l->last = new_elem;
    } else {
        new_elem->next = l->first;
        l->first->prev = new_elem; // double chaînage
    }
    l->first = new_elem;
    l->length++;
    return 1;
}
`;

const D_INSERT = String.raw`
int ll_insert(List *l, int index, int val) {
    if (index < 0 || index > l->length) {
        return 0;
    }
    Element *new_elem = init_elem(val);
    if (new_elem == NULL) {
        return 0;
    }

    Element *new_prev = NULL;
    Element *new_next = l->first;
    for (int i = 0; i < index; i++) {
        new_prev = new_next;
        new_next = new_next->next;
    }

    if (new_prev == NULL) {
        l->first = new_elem;
    } else {
        new_prev->next = new_elem;
    }
    if (new_next == NULL) {
        l->last = new_elem;
    } else {
        new_next->prev = new_elem; // double chaînage
    }

    new_elem->prev = new_prev; // double chaînage
    new_elem->next = new_next;
    l->length++;
    return 1;
}
`;

const D_GET = String.raw`
int ll_get(List *l, int index, int *val_res) {
    if (index < 0 || index >= l->length) {
        return 0;
    }

    Element *curr = l->first;
    for (int i = 0; i < index; i++) {
        curr = curr->next;
    }

    *val_res = curr->val;
    return 1;
}
`;

const D_POP = String.raw`
int ll_pop_double(List *l, int *val_res) {
    if (l->length == 0) {
        return 0;
    }
    *val_res = l->last->val;

    if (l->length == 1) {
        free(l->first);
        l->first = NULL;
        l->last = NULL;
        l->length = 0;
        return 1;
    }

    Element *new_last = l->last->prev;
    free(l->last);
    new_last->next = NULL;
    l->last = new_last;
    l->length--;
    return 1;
}
`;

const D_POP_AT = String.raw`
int ll_pop_at_double(List *l, int index, int *val_res) {
    if (l == NULL || index < 0 || index >= l->length)
        return 0;

    Element *curr;

    curr = l->first;
    for (int i = 0; i < index; i++)
        curr = curr->next;

    *val_res = curr->val;

    if (curr->prev != NULL)
        curr->prev->next = curr->next;
    else
        l->first = curr->next;

    if (curr->next != NULL)
        curr->next->prev = curr->prev;
    else
        l->last = curr->prev;

    free(curr);
    l->length--;
    return 1;
}
`;

const D_CLEAR_BUG = String.raw`
void ll_clear(List *l) {
    // Attention, si les pointeurs vers les éléments ne sont pas stockés
    // autre part pour free la mémoire plus tard, on a ici une fuite
    l->first = NULL;
    l->last = NULL;
    l->length = 0;
}
`;

const D_FREE = String.raw`
void ll_free(List *l) {
    Element *curr = l->first;
    while (curr != NULL) {
        Element *next = curr->next;
        free(curr);
        curr = next;
    }
    l->first = NULL;
    l->last = NULL;
    l->length = 0;
}
`;

const D_PRINT = String.raw`
/* ---- fourni : affiche la liste dans les deux sens (vérifie aussi les prev) ---- */
void ll_print(List *l) {
    printf("[");
    for (Element *c = l->first; c != NULL; c = c->next) {
        printf(c == l->first ? "%d" : " %d", c->val);
    }
    printf("] a l'envers : [");
    for (Element *c = l->last; c != NULL; c = c->prev) {
        printf(c == l->last ? "%d" : " %d", c->val);
    }
    printf("] longueur %d\n", l->length);
}
`;

// une commande par ligne : b x (push_back), f x (push_front), i index x (insert), g index (get),
// p (pop à la fin), a index (pop à l'indice)
const D_MAIN = String.raw`
int main(void)
{
    List l;
    ll_init(&l);
    char cmd;
    int a, b, val;
    while (scanf(" %c", &cmd) == 1) {
        if (cmd == 'b' && scanf("%d", &a) == 1) {
            printf("push_back(%d) : %d    ", a, ll_push_back(&l, a));
        } else if (cmd == 'f' && scanf("%d", &a) == 1) {
            printf("push_front(%d) : %d    ", a, ll_push_front(&l, a));
        } else if (cmd == 'i' && scanf("%d %d", &a, &b) == 2) {
            printf("insert(%d, %d) : %d    ", a, b, ll_insert(&l, a, b));
        } else if (cmd == 'g' && scanf("%d", &a) == 1) {
            if (ll_get(&l, a, &val)) {
                printf("get(%d) = %d    ", a, val);
            } else {
                printf("get(%d) : echec    ", a);
            }
        } else if (cmd == 'p') {
            if (ll_pop_double(&l, &val)) {
                printf("pop = %d    ", val);
            } else {
                printf("pop : echec    ");
            }
        } else if (cmd == 'a' && scanf("%d", &a) == 1) {
            if (ll_pop_at_double(&l, a, &val)) {
                printf("pop_at(%d) = %d    ", a, val);
            } else {
                printf("pop_at(%d) : echec    ", a);
            }
        } else {
            continue;
        }
        ll_print(&l);
    }
    ll_free(&l);
    if (l.first != NULL || l.last != NULL || l.length != 0) {
        printf("ll_free doit remettre la liste a vide\n");
    }
    return EXIT_SUCCESS;
}
`;

const CLEAR_MAIN = String.raw`
void ll_print(List *l) {
    printf("[");
    for (Element *c = l->first; c != NULL; c = c->next) {
        printf(c == l->first ? "%d" : " %d", c->val);
    }
    printf("] longueur %d\n", l->length);
}

int main(void)
{
    List l;
    ll_init(&l);
    for (int i = 1; i <= 4; i++) {
        ll_push_back(&l, 10 * i);
    }
    ll_print(&l);
    ll_clear(&l);
    ll_print(&l);
    ll_push_back(&l, 7);
    ll_push_front(&l, 3);
    ll_print(&l);
    ll_free(&l);
    return 0;
}
`;

ch.intro = `Un vecteur (chapitre 10) range ses éléments **côte à côte** : pour insérer au début, il faut tout décaler ; pour grandir, il faut parfois tout recopier. Une **liste chaînée** fait l'inverse : chaque élément vit dans son **propre petit bloc** (un *maillon*) alloué avec malloc, et connaît l'adresse du suivant. Insérer ou retirer, c'est changer deux ou trois pointeurs. En échange, il faut **parcourir** la chaîne pour atteindre le i-ème élément, et libérer chaque maillon un par un. Au programme : maillons, parcours, insertion, suppression sans fuite, pointeur de pointeur, pile, structure liste (first, last, length) et double chaînage. TP : exercices 34 et 35 ; annale : examen 2, exercice 4.`;

ch.items = [
  {
    id: 'list-intro', type: 'lesson', title: 'Une liste chaînée : des maillons reliés par des pointeurs', skills: ['list.linked', 'struct.typedef'],
    body: `## L'idée

Chaque valeur est rangée dans un **maillon** : une petite structure allouée sur le tas, qui contient la valeur **et l'adresse du maillon suivant**. Le dernier maillon a pour suivant \`NULL\` (« il n'y a plus rien »). Pour tenir la liste, il suffit de garder l'adresse du **premier** maillon (la *tête*).

\`\`\`term
  list (pile)           maillon (tas)          maillon (tas)          maillon (tas)
 ┌───────────┐        ┌─────┬───────────┐    ┌─────┬───────────┐    ┌─────┬───────────┐
 │ 0x...2a0 ─┼──────▶ │ 10  │ 0x...2c0 ─┼──▶ │ 20  │ 0x...2e0 ─┼──▶ │ 30  │   NULL    │
 └───────────┘        └─────┴───────────┘    └─────┴───────────┘    └─────┴───────────┘
                        val     next
\`\`\`

Les maillons ne sont **pas** côte à côte en mémoire : chacun vient de son propre \`malloc\`, n'importe où dans le tas. Seuls les pointeurs \`next\` les relient.

## Vecteur ou liste ?

| Opération | Vecteur (chapitre 10) | Liste chaînée |
|---|---|---|
| Lire l'élément i | immédiat : \`array[i]\` | suivre i pointeurs depuis la tête |
| Ajouter au début | décaler **tous** les éléments | 2 pointeurs à changer |
| Ajouter / retirer au milieu | décaler la suite | 2 pointeurs (une fois la place trouvée) |
| Grandir | \`realloc\` (copie possible de tout) | un \`malloc\` par maillon |
| Mémoire | compacte | un pointeur en plus par élément |

## Le maillon, ligne par ligne

C'est la structure du corrigé du prof (exercice 35) :`,
    annot: [
      { code: 'typedef struct _elem {', expl: 'On définit une structure **et** on lui donne un nom court (`typedef`, chapitre 8). Le nom de structure `_elem` (l\'*étiquette*) est indispensable ici : à l\'intérieur des accolades, on a besoin de parler du type lui-même, et le nom court `Element` n\'existe pas encore.',
        words: [['_elem', 'L\'étiquette de la structure : le type complet s\'écrit `struct _elem`. Le `_` n\'a rien de spécial, c\'est une convention pour dire « nom interne ».']] },
      { code: '    int val;', expl: 'La donnée du maillon (ici un entier ; à l\'examen 2, c\'était un `float`).' },
      { code: '    struct _elem *next;', expl: 'L\'adresse du maillon suivant (ou `NULL` pour le dernier). C\'est un **pointeur** : 8 octets, quelle que soit la taille d\'un maillon.',
        words: [['struct _elem *', 'On ne peut pas écrire `Element *next;` : à cette ligne, `Element` n\'est pas encore défini (gcc : « unknown type name \'Element\' »).'], ['*', 'Sans l\'étoile, un maillon contiendrait un maillon, qui contiendrait un maillon… taille infinie : gcc refuse (« field \'next\' has incomplete type »).']] },
      { code: '} Element;', expl: 'À partir d\'ici, `Element` est synonyme de `struct _elem`. Sur une machine 64 bits, `sizeof(Element)` vaut **16** : 4 octets pour `val`, 4 octets de remplissage (pour aligner le pointeur sur un multiple de 8), 8 pour `next`.' }
    ],
    after: `## Fabriquer un maillon : \`init\`

Le corrigé du prof regroupe l'allocation et l'initialisation dans une fonction :

\`\`\`c
Element *init(int value) {
    Element *new_elem = malloc(sizeof(Element));   /* un maillon sur le tas */
    if (new_elem == NULL) {
        return NULL;                               /* échec : l'appelant le saura */
    }
    new_elem->val = value;
    new_elem->next = NULL;                         /* pas encore de suivant */
    return new_elem;                               /* le maillon survit à la fonction */
}
\`\`\`

On accroche ensuite les maillons entre eux en remplissant les \`next\` : \`list->next = init(20);\`. Et \`list->next->val\` se lit « la valeur du maillon qui suit le premier ».

> [!retenir]
> - Un maillon = une valeur + l'adresse du suivant. Le dernier a \`next == NULL\`.
> - Une liste vide = un pointeur de tête qui vaut \`NULL\`.
> - Chaque maillon vient d'un \`malloc\` : il faudra un \`free\` **par maillon**.

Lance le programme ci-dessous dans le bac à sable, et regarde la **Mémoire pas à pas** : trois blocs de 16 octets apparaissent sur le tas, reliés par leurs champs \`next\`.`,
    tryCode: HEAD + INIT + String.raw`
int main(void)
{
    Element *list = init(10);
    list->next = init(20);
    list->next->next = init(30);
    /* (pour rester court, on ne teste pas ici le retour de init) */

    printf("%d %d %d\n", list->val, list->next->val, list->next->next->val);
    printf("sizeof(Element) = %zu\n", sizeof(Element));

    free(list->next->next);
    free(list->next);
    free(list);
    return 0;
}
`
  },
  {
    id: 'list-qcm-struct', type: 'qcm', title: 'Le maillon et sa structure', skills: ['list.linked', 'struct.typedef'],
    q: 'Avec `typedef struct _elem { int val; struct _elem *next; } Element;` sur une machine 64 bits, quelles affirmations sont vraies ?',
    choices: [
      { t: 'Écrire `struct _elem next;` (sans étoile) dans la structure est refusé par gcc.', ok: true, why: 'Une structure ne peut pas se contenir elle-même (sa taille serait infinie) : « field \'next\' has incomplete type ». Un **pointeur** vers elle, oui.' },
      { t: 'On peut écrire `Element *next;` au lieu de `struct _elem *next;` dans ce typedef.', why: 'Pendant qu\'on définit la structure, le nom `Element` n\'existe pas encore (il n\'apparaît qu\'après l\'accolade fermante) : « unknown type name \'Element\' ».' },
      { t: '`sizeof(Element)` vaut 16.', ok: true, why: '4 (int) + 4 octets de remplissage + 8 (pointeur) : le pointeur doit commencer à une adresse multiple de 8.' },
      { t: 'Les maillons d\'une liste sont rangés côte à côte en mémoire, comme les cases d\'un tableau.', why: 'Chaque maillon vient de son propre malloc : ils peuvent être n\'importe où dans le tas. Seuls les `next` les relient.' },
      { t: 'Pour atteindre le 100e maillon, il faut partir du premier et suivre 99 pointeurs `next`.', ok: true, why: 'C\'est le prix de la liste : pas d\'accès direct par indice.' },
      { t: 'Le champ `next` du dernier maillon vaut `NULL`.', ok: true, why: 'C\'est ainsi qu\'un parcours sait qu\'il est arrivé au bout.' }
    ]
  },
  {
    id: 'list-predict-chain', type: 'predict', title: 'Prédire : accrocher, décrocher, insérer en tête', skills: ['list.linked', 'ptr.basics'],
    code: HEAD + INIT + String.raw`
void afficher(Element *p)
{
    while (p != NULL) {
        printf("%d ", p->val);
        p = p->next;
    }
    printf("\n");
}

int main(void)
{
    /* (pour rester court, on ne teste pas le retour de init) */
    Element *a = init(1);
    Element *b = init(2);
    Element *c = init(3);
    a->next = b;
    b->next = c;
    printf("%d %d\n", a->next->val, a->next->next->val);
    afficher(a);

    a->next = b->next;      /* on décroche b */
    free(b);
    afficher(a);

    Element *d = init(9);
    d->next = a;            /* d devient la tête */
    a = d;
    afficher(a);

    afficher(c);
    free(a->next->next);
    free(a->next);
    free(a);
    return 0;
}
`,
    rows: 5,
    expl: '`a->next` est b (2) et `a->next->next` est c (3) → `2 3`. Le parcours suit les `next` depuis a → `1 2 3`. `a->next = b->next` fait pointer a directement sur c : b n\'est plus dans la chaîne (on peut le libérer) → `1 3`. En mettant d devant a puis en faisant de d la tête → `9 1 3`. Enfin `afficher(c)` part de c, le dernier maillon → `3`. Remarque : `afficher` reçoit une **copie** du pointeur et l\'avance sans risque pour la variable de main.'
  },
  {
    id: 'list-lines-init', type: 'lines', title: 'Écrire, ligne par ligne : la fonction init', skills: ['list.linked', 'alloc.malloc'],
    intro: 'La fonction `init(value)` du corrigé : elle alloue **un** maillon, le remplit et renvoie son adresse (ou `NULL` si malloc échoue). Le main fourni crée un maillon de valeur 42 et vérifie qu\'il n\'a pas de suivant.',
    pre: HEAD + String.raw`
Element *init(int value)
{
`,
    post: String.raw`}

int main(void)
{
    Element *e = init(42);
    if (e == NULL) {
        return EXIT_FAILURE;
    }
    printf("%d %s\n", e->val, e->next == NULL ? "(dernier)" : "(suivant ?)");
    free(e);
    return EXIT_SUCCESS;
}
`,
    steps: [
      { ask: 'Ligne 1 : déclare un pointeur `new_elem` vers un Element, initialisé par un `malloc` de la taille **d\'un maillon**.', indent: '    ',
        expect: ['Element *new_elem = malloc(sizeof(Element));', 'Element *new_elem = (Element *) malloc(sizeof(Element));', 'Element *new_elem = (Element *)malloc(sizeof(Element));', 'Element *new_elem = malloc(sizeof(*new_elem));', 'Element *new_elem = malloc(sizeof *new_elem);', 'Element *new_elem = malloc(sizeof(struct _elem));'],
        show: 'Element *new_elem = malloc(sizeof(Element));',
        mistakes: [['sizeof\\s*\\(\\s*Element\\s*\\*\\s*\\)', '`sizeof(Element *)` est la taille d\'un **pointeur** (8 octets), pas d\'un maillon (16) : le bloc serait trop petit, et écrire `new_elem->next` déborderait.'], ['sizeof\\s*\\(\\s*new_elem\\s*\\)', '`sizeof(new_elem)` : taille du pointeur (8), pas du maillon. Écris `sizeof(Element)` (ou `sizeof(*new_elem)`).'], ['^Element\\s+new_elem', '`new_elem` doit être un **pointeur** (`Element *new_elem`) : il reçoit l\'adresse du bloc alloué.']],
        expl: 'Un maillon de 16 octets sur le tas ; `new_elem` reçoit son adresse.' },
      { ask: 'Ligne 2 : teste l\'échec de l\'allocation (ouvre l\'accolade).', indent: '    ', expect: ['if (new_elem == NULL) {', 'if (NULL == new_elem) {', 'if (!new_elem) {'],
        mistakes: [['new_elem\\s*=\\s*NULL', '`=` affecte ! Pour comparer : `==`.']] },
      { ask: 'Ligne 3 : en cas d\'échec, renvoie l\'adresse « vide ».', indent: '        ', expect: ['return NULL;'], expl: 'La fonction renvoie un `Element *` : en cas d\'échec, `NULL`. C\'est l\'appelant qui décidera quoi faire.' },
      { ask: 'Ligne 4 : ferme le if.', indent: '    ', expect: ['}'] },
      { ask: 'Ligne 5 : range `value` dans le champ `val` du maillon.', indent: '    ', expect: ['new_elem->val = value;', '(*new_elem).val = value;'], show: 'new_elem->val = value;',
        mistakes: [['new_elem\\s*\\.\\s*val', '`new_elem` est un **pointeur** : on accède au champ avec `->` (ou `(*new_elem).val`).']], expl: '`->` : « le champ du maillon pointé ».' },
      { ask: 'Ligne 6 : le maillon n\'a pas (encore) de suivant.', indent: '    ', expect: ['new_elem->next = NULL;', '(*new_elem).next = NULL;'], show: 'new_elem->next = NULL;',
        expl: 'Indispensable : malloc n\'initialise pas, `next` contiendrait n\'importe quoi, et un parcours suivrait une adresse au hasard (plantage).' },
      { ask: 'Ligne 7 : renvoie l\'adresse du maillon.', indent: '    ', expect: ['return new_elem;'],
        mistakes: [['return\\s*\\*\\s*new_elem', 'On renvoie l\'**adresse** (`new_elem`), pas le maillon lui-même (`*new_elem`, qui est une structure).']],
        expl: 'Le bloc est sur le tas : il survit à la fin de `init`. C\'est à l\'appelant de le libérer un jour.' }
    ],
    final: 'Le programme affiche `42 (dernier)`. Ce trio « allouer, tester, remplir **tous** les champs » est la base de toutes les fonctions d\'ajout du chapitre.'
  },
  {
    id: 'list-parcours', type: 'lesson', title: 'Parcourir une liste : longueur, dernier maillon, i-ème élément', skills: ['list.linked', 'loops.for'],
    body: `Toutes les opérations sur une liste commencent par un **parcours** : un pointeur \`curr\` (*current*, le maillon courant) part de la tête et avance de maillon en maillon avec \`curr = curr->next\`. Voici \`LL_length\`, du corrigé du prof :`,
    annot: [
      { code: 'int LL_length(Element *head) {', expl: '`head` reçoit une **copie** de l\'adresse du premier maillon. La liste elle-même n\'est pas copiée.' },
      { code: '    int count = 0;', expl: '' },
      { code: '    Element *curr = head;', expl: 'Le curseur commence sur la tête. (On pourrait avancer `head` directement puisque c\'est une copie, mais un curseur à part est plus clair, et indispensable dans main où perdre la tête = perdre la liste.)' },
      { code: '    while (curr) {', expl: '`while (curr)` veut dire `while (curr != NULL)` : tant qu\'on est sur un vrai maillon. Une liste vide (`head == NULL`) donne 0 tour.' },
      { code: '        count++;', expl: '' },
      { code: '        curr = curr->next;', expl: 'On passe au maillon suivant. Après le dernier, `curr` devient `NULL` et la boucle s\'arrête.',
        words: [['curr->next', 'Le champ `next` du maillon courant : l\'adresse du suivant.']] },
      { code: '    }', expl: '' },
      { code: '    return count;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `## Les trois boucles à connaître

\`\`\`c
/* 1. visiter TOUS les maillons (afficher, compter, sommer…) */
for (Element *curr = head; curr != NULL; curr = curr->next) {
    printf("%d ", curr->val);
}

/* 2. s'arrêter SUR le dernier maillon (pour accrocher un nouveau maillon après lui) */
Element *curr = head;               /* head ne doit pas être NULL ! */
while (curr->next != NULL) {
    curr = curr->next;
}
curr->next = new_elem;              /* c'est le cœur de LL_push_back */

/* 3. s'arrêter sur le maillon d'indice index (0 = la tête), s'il existe */
Element *curr = head;
for (int i = 0; curr != NULL && i < index; i++) {
    curr = curr->next;
}
if (curr == NULL) { /* la liste est trop courte */ }
\`\`\`

Différence entre 1 et 2 : \`curr != NULL\` va **jusqu'au bout** (curr finit à NULL), \`curr->next != NULL\` s'arrête **sur le dernier**. Et la boucle 2 plante (*Segmentation fault*) si la liste est vide : \`curr->next\` avec \`curr == NULL\`. D'où le test \`if (head == NULL) return 0;\` au début de \`LL_push_back\` dans le corrigé.

## Renvoyer une valeur **et** un succès

Comme pour le vecteur, \`LL_get\` renvoie 1 ou 0 (l'indice existe ou non) et écrit la valeur à une adresse reçue :

\`\`\`c
int val;
if (LL_get(list, 3, &val)) {
    printf("%d\\n", val);
}
\`\`\`

> [!retenir]
> \`curr = curr->next\` pour avancer ; \`while (curr != NULL)\` pour tout visiter ; \`while (curr->next != NULL)\` pour s'arrêter sur le dernier (liste non vide).`,
    tryCode: HEAD + INIT + PUSH_BACK + LENGTH + PRINT + FREE + String.raw`
int main(void)
{
    Element *list = init(4);
    if (list == NULL) {
        return EXIT_FAILURE;
    }
    LL_push_back(list, 8);
    LL_push_back(list, 15);
    LL_print(list);
    printf("longueur : %d\n", LL_length(list));
    LL_free(list);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'list-qcm-parcours', type: 'qcm', title: 'Où s\'arrête le curseur ?', skills: ['list.linked', 'loops.for'],
    q: 'La liste est `head → [4] → [8] → [15] → NULL`. Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Après `Element *c = head; while (c->next != NULL) c = c->next;`, `c->val` vaut 15.', ok: true, why: 'La boucle s\'arrête **sur** le dernier maillon (celui dont `next` vaut NULL).' },
      { t: 'Après `Element *c = head; while (c != NULL) c = c->next;`, `c->val` vaut 15.', why: 'Cette boucle va **au-delà** du dernier : `c` vaut NULL à la fin, et `c->val` ferait planter le programme.' },
      { t: 'Après `Element *c = head; for (int i = 0; i < 2; i++) c = c->next;`, `c->val` vaut 15.', ok: true, why: 'Deux pas depuis la tête (indice 0) : on arrive à l\'indice 2.' },
      { t: 'Si `head` vaut NULL, `while (head->next != NULL)` ne fait simplement aucun tour.', why: 'Évaluer `head->next` quand `head` vaut NULL lit à l\'adresse 0 (plus 8) : *Segmentation fault*. Il faut tester `head == NULL` avant.' },
      { t: '`head->next->next->val` vaut 15.', ok: true, why: '`head->next` est le maillon 8, `head->next->next` le maillon 15.' }
    ]
  },
  {
    id: 'list-code-somme', type: 'code', title: 'Parcourir : afficher, sommer, trouver le maximum', skills: ['list.linked', 'loops.for', 'ptr.params'],
    q: `Le main (fourni) lit des entiers jusqu'à la fin de l'entrée et les range dans une liste chaînée (regarde comment il gère la liste vide et le pointeur \`last\`). Écris les trois fonctions de parcours :

| Fonction | Rôle |
|---|---|
| \`void LL_print(Element *head)\` | affiche \`4 -> 8 -> 15 -> NULL\` (juste \`NULL\` si la liste est vide), puis un retour à la ligne |
| \`int LL_sum(Element *head)\` | renvoie la somme des valeurs (0 pour une liste vide) |
| \`int LL_max(Element *head, int *res)\` | range la plus grande valeur dans \`*res\` et renvoie 1 ; renvoie 0 si la liste est vide |`,
    example: '$ ./somme\n4 8 15\n4 -> 8 -> 15 -> NULL\nsomme = 27\nmax = 15',
    file: 'somme.c',
    starter: HEAD + INIT + FREE + String.raw`
/* Écris LL_print, LL_sum et LL_max ici */

` + SUM_MAIN,
    mem: true,
    tests: [
      { name: 'trois valeurs', stdin: '4 8 15\n', out: '4 -> 8 -> 15 -> NULL\nsomme = 27\nmax = 15\n' },
      { name: 'le maximum n\'est pas au bout', stdin: '-5 12 3 -1\n', out: '-5 -> 12 -> 3 -> -1 -> NULL\nsomme = 9\nmax = 12\n' },
      { name: 'que des négatifs', stdin: '-7 -2 -9\n', out: '-7 -> -2 -> -9 -> NULL\nsomme = -18\nmax = -2\n' },
      { name: 'une seule valeur', stdin: '6\n', out: '6 -> NULL\nsomme = 6\nmax = 6\n' },
      { name: 'liste vide', stdin: '', out: 'NULL\nsomme = 0\npas de max : liste vide\n' }
    ],
    hints: ['Les trois fonctions utilisent la même boucle : `for (Element *curr = head; curr != NULL; curr = curr->next) { … }`.', 'LL_max : teste d\'abord `head == NULL` (renvoie 0). Sinon, pars de `*res = head->val;` puis compare avec chaque maillon. (Ne pars pas de 0 : avec des valeurs toutes négatives, le max serait faux.)'],
    solution: HEAD + INIT + FREE + String.raw`
void LL_print(Element *head) {
    for (Element *curr = head; curr != NULL; curr = curr->next) {
        printf("%d -> ", curr->val);
    }
    printf("NULL\n");
}

int LL_sum(Element *head) {
    int s = 0;
    for (Element *curr = head; curr != NULL; curr = curr->next) {
        s += curr->val;
    }
    return s;
}

int LL_max(Element *head, int *res) {
    if (head == NULL) {
        return 0;
    }
    *res = head->val;
    for (Element *curr = head->next; curr != NULL; curr = curr->next) {
        if (curr->val > *res) {
            *res = curr->val;
        }
    }
    return 1;
}
` + SUM_MAIN,
    solExpl: 'Trois fois la même boucle de parcours. Pour le maximum, on initialise avec la **première valeur** (pas 0, faux si tout est négatif), et la liste vide est traitée à part, avec le code de retour 0 : c\'est la convention du prof (« une façon de traiter les erreurs sans renvoyer une structure »).',
    after: `> [!astuce]
> Regarde le main : une liste vide, c'est simplement \`head == NULL\`. Le pointeur \`last\` évite de reparcourir toute la liste à chaque ajout : c'est l'idée du champ \`last\` de la structure \`List\`, plus loin dans le chapitre.`
  },
  {
    id: 'list-tp-ex35a', type: 'code', title: 'TP exercice 35 (version simple, 1/2) : push_back, length, get', skills: ['list.linked', 'fn.functions', 'ptr.params'],
    q: `**Exercice 35 du TP**, version simple, avec les conventions du corrigé du prof : la liste est désignée par son **premier maillon** \`head\` (jamais NULL dans cette version : la tête est créée avec \`init\`), et les fonctions renvoient **1 en cas de succès, 0 en cas d'échec**. \`init\` et \`LL_free\` sont fournies. Écris :

| Fonction | Rôle |
|---|---|
| \`int LL_push_back(Element *head, int value)\` | ajoute un maillon \`value\` à la fin (0 si \`head\` vaut NULL ou si l'allocation échoue) |
| \`int LL_length(Element *head)\` | nombre de maillons |
| \`int LL_get(Element *head, int index, int *res_val)\` | range la valeur du maillon \`index\` (0 = la tête) dans \`*res_val\` ; 0 si l'indice n'existe pas |

Le main lit le nombre de valeurs, les valeurs, puis des indices à consulter.`,
    example: '$ ./liste\n4\n10 20 30 40\n3 0 4\nLength: 4\nElement at index 3: 40\nElement at index 0: 10\nPas d\'element a l\'index 4',
    file: 'liste.c',
    starter: HEAD + INIT + FREE + String.raw`
/* Écris LL_push_back, LL_length et LL_get ici */

` + V1A_MAIN,
    mem: true,
    tests: [
      { name: '4 valeurs, indices valides et invalides', stdin: '4\n10 20 30 40\n3 0 4 -1\n', out: 'Length: 4\nElement at index 3: 40\nElement at index 0: 10\nPas d\'element a l\'index 4\nPas d\'element a l\'index -1\n' },
      { name: 'une seule valeur', stdin: '1\n7\n0 1\n', out: 'Length: 1\nElement at index 0: 7\nPas d\'element a l\'index 1\n' },
      { name: 'beaucoup de valeurs', stdin: '8\n5 6 7 8 9 10 11 12\n7 5 8\n', out: 'Length: 8\nElement at index 7: 12\nElement at index 5: 10\nPas d\'element a l\'index 8\n' },
      { name: 'une allocation échoue (3e maillon)', stdin: '4\n1 2 3 4\n2\n', failAlloc: 3, out: 'push_back(3) impossible\nLength: 3\nElement at index 2: 4\n' }
    ],
    hints: ['LL_push_back : `init(value)` (tester NULL), puis la boucle « s\'arrêter sur le dernier » : `while (curr->next != NULL) curr = curr->next;` et enfin `curr->next = new_elem;`.', 'LL_get : avance de `index` pas depuis la tête, en t\'arrêtant si `curr` devient NULL : `for (int i = 0; curr != NULL && i < index; i++) curr = curr->next;`. Puis si `curr == NULL`, renvoie 0.', 'N\'oublie pas les indices négatifs dans LL_get : `index < 0` → 0.'],
    solution: HEAD + INIT + FREE + PUSH_BACK + LENGTH + GET + V1A_MAIN,
    solExpl: 'C\'est le corrigé du prof. Le test « une allocation échoue » vérifie que `LL_push_back` renvoie 0 **sans abîmer la liste** quand `init` échoue : l\'appelant est prévenu, et les maillons déjà présents restent accessibles (et libérables).',
    after: `> [!examen]
> Sur papier, le piège classique de \`LL_push_back\` est d'écrire \`while (curr != NULL)\` : on sort de la boucle avec \`curr == NULL\`, et \`curr->next = new_elem\` plante. Pour **accrocher** après le dernier, il faut s'arrêter **sur** lui.`
  },
  {
    id: 'list-free-lesson', type: 'lesson', title: 'Libérer une liste : sauver le suivant avant de libérer', skills: ['list.free', 'alloc.errors'],
    body: `Une liste de n maillons, c'est n blocs alloués : il faut **n** appels à \`free\`. On parcourt la liste en libérant chaque maillon… mais attention à l'ordre. Le corrigé du prof :`,
    annot: [
      { code: 'void LL_free(Element *head) {', expl: '' },
      { code: '    Element *curr = head;', expl: '' },
      { code: '    while (curr) {', expl: 'Tant qu\'il reste un maillon.' },
      { code: '        Element *next = curr->next;', expl: 'On **note l\'adresse du suivant AVANT** de libérer le maillon courant : après le `free`, le maillon ne nous appartient plus, on n\'a plus le droit de lire son champ `next`.',
        words: [['next', 'Une variable locale (un pointeur sur la pile), qui porte le même nom que le champ : aucune confusion pour le compilateur, `next` seul est la variable, `curr->next` est le champ.']] },
      { code: '        free(curr);', expl: 'Le maillon courant est rendu.' },
      { code: '        curr = next;', expl: 'On avance grâce à l\'adresse sauvegardée.' },
      { code: '    }', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `## L'erreur classique

\`\`\`c
while (curr != NULL) {
    free(curr);
    curr = curr->next;     /* lit le champ next d'un maillon déjà libéré ! */
}
\`\`\`

**gcc le voit** (avec \`-Wall\`, depuis gcc 12) :

\`\`\`term
liste.c: In function 'liberer':
liste.c:47:14: warning: pointer 'curr' used after 'free' [-Wuse-after-free]
   47 |         curr = curr->next;
      |         ~~~~~^~~~~~~~~~~~
liste.c:46:9: note: call to 'free' here
   46 |         free(curr);
      |         ^~~~~~~~~~
\`\`\`

Et à l'exécution, c'est un vrai plantage : la glibc range ses propres données dans le bloc qu'on vient de lui rendre, \`curr->next\` contient alors n'importe quoi, et le \`free\` suivant reçoit une adresse absurde → *Segmentation fault*. valgrind affiche \`Invalid read of size 8\` … « 8 bytes inside a block of size 16 free'd » : 8 octets (un pointeur) lus au décalage 8 (le champ \`next\`) d'un maillon de 16 octets déjà libéré.

## Oublier de libérer : *definitely* et *indirectly lost*

Si main se termine sans libérer une liste de 4 maillons, valgrind (\`--leak-check=full\`) affiche :

\`\`\`term
==1234== 64 (16 direct, 48 indirect) bytes in 1 blocks are definitely lost in loss record 4 of 4
==1234==    at 0x4846828: malloc (in /usr/libexec/valgrind/vgpreload_memcheck-amd64-linux.so)
==1234==    by 0x1091B6: init (liste.c:11)
==1234==    by 0x10932A: main (liste.c:53)
==1234==
==1234== LEAK SUMMARY:
==1234==    definitely lost: 16 bytes in 1 blocks
==1234==    indirectly lost: 48 bytes in 3 blocks
\`\`\`

- La **tête** (16 octets) n'est plus pointée par personne : *definitely lost*.
- Les 3 autres maillons sont encore pointés… mais seulement par des maillons perdus : *indirectly lost*. Ils sont comptés **dans** la ligne de la tête (« 64 (16 direct, 48 indirect) »).
- Corriger la tête suffit donc : libérer toute la liste à partir d'elle fait disparaître les deux lignes.

> [!attention]
> \`free(list);\` seul ne libère **que la tête** : les autres maillons deviennent *indirectly lost*… puis, la tête libérée, *definitely lost*. Il faut une boucle.

> [!retenir]
> \`next = curr->next; free(curr); curr = next;\` : on sauve, on libère, on avance.`
  },
  {
    id: 'list-shell-free', type: 'shell', title: 'valgrind dans le terminal : une liste jamais libérée, puis mal libérée', skills: ['list.free', 'alloc.errors', 'env.compile'],
    files: { 'liste.c': LISTE_BUG },
    edit: 'liste.c', noRunButton: true,
    q: `Le programme \`liste.c\` construit la liste \`3 -> 7 -> 11 -> 15\` et l'affiche. Il a une fonction \`liberer\`… que main n'appelle jamais (et qui, en plus, est fausse). Suis les étapes : tu vas voir les deux erreurs mémoire typiques des listes.`,
    goals: [
      { id: 'c', text: 'Compile avec les avertissements et `-g` : `gcc -Wall -Wextra -g -o liste liste.c`. Lis l\'avertissement : quelle ligne, quel pointeur ?', check: (ev) => ev.type === 'gcc' && ev.ok && ev.args.includes('-g') && ev.args.includes('liste.c'),
        expl: '« pointer \'curr\' used after \'free\' » ligne 47 : dans `liberer`, `curr->next` est lu **après** `free(curr)` (ligne 46). On le corrigera à la fin : regardons d\'abord ce que dit valgrind.' },
      { id: 'v', after: 'c', text: 'Lance `valgrind --leak-check=full ./liste`. Combien d\'octets sont *definitely lost* ? *indirectly lost* ?',
        check: (ev) => ev.type === 'run' && ev.valgrind && ev.valgrind.leakCheck === 'full' && ev.result && ev.result.leaks && ev.result.leaks.blocks.some((b) => b.cat === 'indirect'),
        expl: '« 64 (16 direct, 48 indirect) bytes in 1 blocks are definitely lost », alloué dans `init` appelée par main ligne 53 : c\'est la **tête** (16 octets), plus perdue que jamais puisque main est fini. Les 3 autres maillons (48 octets) ne sont accessibles que par elle : *indirectly lost*. Cause : main n\'appelle pas `liberer`.' },
      { id: 'u', after: 'v', text: 'Ajoute `liberer(liste);` dans main, juste avant le `return EXIT_SUCCESS;`. Recompile (avec `-g`) et relance `valgrind --leak-check=full ./liste`. Quelle est la nouvelle erreur ?',
        check: (ev) => ev.type === 'run' && ev.valgrind && ev.result && (ev.result.events.some((e) => e.kind === 'uaf') || (ev.vgErrors === 0 && ev.result.leaks && ev.result.leaks.inUseBlocks === 0)),
        expl: '« Invalid read of size 8, at liberer (liste.c:47) », « Address … is 8 bytes inside a block of size 16 free\'d » : on lit 8 octets (le champ `next`, situé 8 octets après le début du maillon) dans un maillon de 16 octets **déjà libéré** (par le `free` de la ligne 46). Exactement ce que gcc annonçait. Lance aussi `./liste` sans valgrind : *Segmentation fault*.' },
      { id: 'ok', after: 'u', text: 'Corrige `liberer` (sauve le suivant **avant** le `free`), recompile, et relance `valgrind --leak-check=full ./liste` jusqu\'à obtenir « All heap blocks were freed » et « ERROR SUMMARY: 0 errors ».',
        check: (ev) => ev.type === 'run' && ev.valgrind && ev.vgErrors === 0 && ev.result && ev.result.leaks && ev.result.leaks.inUseBlocks === 0 && /3 -> 7 -> 11 -> 15 -> NULL/.test(ev.result.stdout),
        expl: 'La boucle correcte : `Element *next = curr->next; free(curr); curr = next;`. Recompile aussi pour voir disparaître l\'avertissement de gcc.' }
    ],
    after: `> [!retenir]
> Pour une liste : une **fuite** se lit « X (D direct, I indirect) bytes … definitely lost » (la tête perdue entraîne tous les maillons), et un **mauvais ordre** dans la libération se lit « Invalid read of size 8 … inside a block of size 16 free'd ».`
  },
  {
    id: 'list-insert-lesson', type: 'lesson', title: 'Insérer et retirer au milieu : l\'ordre des pointeurs', skills: ['list.linked', 'list.free'],
    body: `## Insérer après le maillon \`curr\`

Deux pointeurs à changer, **dans cet ordre** :

\`\`\`term
 avant :    curr ──▶ [20] ──▶ [30]
                     new_elem : [25] ──▶ NULL

 1) new_elem->next = curr->next;     curr ──▶ [20] ──▶ [30]
                                               [25] ──┘

 2) curr->next = new_elem;           curr ──▶ [20]   [30]
                                                 ╲    ▲
                                                 [25] ┘
\`\`\`

Le nouveau maillon s'accroche d'abord à la suite, **puis** on le branche. Dans l'autre ordre, \`curr->next\` est écrasé avant d'avoir été recopié : la suite de la liste est perdue (fuite), et \`new_elem->next = curr->next\` fait pointer le maillon… sur lui-même (boucle infinie au prochain parcours).

Le corrigé du prof, \`LL_insert(head, index, value)\` (index ≥ 1 : la tête ne peut pas être remplacée dans cette version) :`,
    annot: [
      { code: 'int LL_insert(Element *head, int index, int value) {', expl: '' },
      { code: '    if (head == NULL || index < 1) {', expl: 'Indice 0 refusé : insérer avant la tête changerait l\'adresse du premier maillon, que l\'appelant détient. On verra plus loin comment faire (pointeur de pointeur, ou structure liste).' },
      { code: '        return 0;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    Element *curr = head;', expl: '' },
      { code: '    for (int i = 1; curr->next && i < index; i++) {', expl: 'On s\'arrête sur le maillon d\'indice `index - 1` (celui **après** lequel on insère), ou sur le dernier si la liste est trop courte (insertion à la fin).' },
      { code: '        curr = curr->next;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    Element *new_elem = init(value);', expl: 'On n\'alloue qu\'une fois la place trouvée (et l\'indice validé).' },
      { code: '    if (new_elem == NULL) {', expl: '' },
      { code: '        return 0;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    new_elem->next = curr->next;', expl: '① le nouveau maillon pointe sur la suite.' },
      { code: '    curr->next = new_elem;', expl: '② le maillon d\'avant pointe sur le nouveau.' },
      { code: '    return 1;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `## Retirer le maillon qui suit \`prev\`

\`\`\`term
 prev ──▶ [25] ──▶ [30]          prev ──────────▶ [30]
          curr                          [25] (libéré)
\`\`\`

\`\`\`c
*res_val = curr->val;          /* 1. récupérer ce dont on a besoin */
prev->next = curr->next;       /* 2. raccorder le précédent au suivant */
free(curr);                    /* 3. SEULEMENT ENSUITE, libérer */
\`\`\`

Il faut donc garder **deux** curseurs, \`prev\` et \`curr\`, qui avancent ensemble : c'est le \`LL_pop\` du corrigé. Libérer en premier, c'est lire \`curr->val\` et \`curr->next\` dans un bloc rendu (gcc : *used after 'free'*).

> [!retenir]
> **Insérer** : brancher le nouveau sur la suite, puis le précédent sur le nouveau. **Retirer** : lire, raccorder, libérer.`,
    tryCode: HEAD + INIT + PUSH_BACK + INSERT + POP + PRINT + FREE + String.raw`
int main(void)
{
    Element *list = init(10);
    if (list == NULL) {
        return EXIT_FAILURE;
    }
    LL_push_back(list, 20);
    LL_push_back(list, 30);
    LL_print(list);
    LL_insert(list, 2, 25);
    LL_print(list);
    int v;
    if (LL_pop(list, 1, &v)) {
        printf("retire : %d\n", v);
    }
    LL_print(list);
    LL_free(list);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'list-bug-pop', type: 'bug', title: 'Chasse au bug : un LL_pop qui libère trop tôt', skills: ['list.free', 'alloc.errors'],
    q: `Cette version de \`LL_pop(head, index, &val)\` (retirer le maillon d'indice \`index\` ≥ 1 et rendre sa valeur) contient **une** erreur. Le main lit une liste (le nombre de valeurs puis les valeurs), puis des commandes \`p indice\`. Les tests passent sous valgrind. Commence par compiler : que dit gcc ?`,
    file: 'pop.c',
    starter: HEAD + INIT + PUSH_BACK + INSERT + POP_BUG + PRINT + FREE + BUG_MAIN,
    mem: true,
    tests: [
      { name: 'retirer au milieu', stdin: '4 10 20 30 40\np 2\n', out: '10 -> 20 -> 30 -> 40 -> NULL\npop(2) = 30\n10 -> 20 -> 40 -> NULL\n' },
      { name: 'retirer le dernier, puis l\'indice 1', stdin: '3 1 2 3\np 2\np 1\n', out: '1 -> 2 -> 3 -> NULL\npop(2) = 3\n1 -> 2 -> NULL\npop(1) = 2\n1 -> NULL\n' },
      { name: 'indices impossibles', stdin: '2 5 6\np 0\np 2\n', out: '5 -> 6 -> NULL\npop(0) : echec\n5 -> 6 -> NULL\npop(2) : echec\n5 -> 6 -> NULL\n' }
    ],
    hints: ['gcc signale « pointer \'curr\' used after \'free\' » : quelles lignes lisent `curr` après le `free(curr)` ?', 'L\'ordre correct : lire la valeur, raccorder `prev->next` au suivant, et **seulement ensuite** `free(curr)`.'],
    solution: HEAD + INIT + PUSH_BACK + INSERT + POP + PRINT + FREE + BUG_MAIN,
    solExpl: 'Le `free(curr)` doit venir **en dernier** : `*res_val = curr->val; prev->next = curr->next; free(curr);`. C\'est l\'ordre du corrigé du prof. Avec le mauvais ordre, sans valgrind, la valeur lue est celle que la glibc vient d\'écrire dans le bloc libéré, et la liste est raccordée à une adresse absurde.'
  },
  {
    id: 'list-bug-insert', type: 'bug', title: 'Chasse au bug : un LL_insert qui ne s\'arrête plus', skills: ['list.linked'],
    q: `Ce \`LL_insert(head, index, value)\` compile sans avertissement… mais le premier affichage après une insertion ne s'arrête jamais. Les commandes \`i indice valeur\` insèrent. Trouve et corrige l'erreur (aide-toi d'un dessin des maillons, ou de la **Mémoire pas à pas** avec une petite liste).`,
    file: 'insert.c',
    starter: HEAD + INIT + PUSH_BACK + INSERT_BUG + POP + PRINT + FREE + BUG_MAIN,
    mem: true,
    tests: [
      { name: 'insérer au milieu', stdin: '3 10 20 30\ni 1 15\n', out: '10 -> 20 -> 30 -> NULL\ninsert(1, 15) : 1\n10 -> 15 -> 20 -> 30 -> NULL\n' },
      { name: 'insérer à la fin (indice trop grand)', stdin: '2 1 2\ni 9 3\n', out: '1 -> 2 -> NULL\ninsert(9, 3) : 1\n1 -> 2 -> 3 -> NULL\n' },
      { name: 'plusieurs insertions', stdin: '1 5\ni 1 7\ni 1 6\ni 3 8\n', out: '5 -> NULL\ninsert(1, 7) : 1\n5 -> 7 -> NULL\ninsert(1, 6) : 1\n5 -> 6 -> 7 -> NULL\ninsert(3, 8) : 1\n5 -> 6 -> 7 -> 8 -> NULL\n' }
    ],
    hints: ['Dessine : après `curr->next = new_elem;`, que vaut `curr->next` à la ligne suivante ?', '`new_elem->next = curr->next;` recopie… `new_elem` lui-même : le maillon pointe sur lui-même, et le parcours tourne en rond. Inverse les deux lignes.'],
    solution: HEAD + INIT + PUSH_BACK + INSERT + POP + PRINT + FREE + BUG_MAIN,
    solExpl: 'Les deux affectations étaient inversées. Il faut d\'abord accrocher le nouveau maillon à la suite (`new_elem->next = curr->next;`), **puis** le brancher (`curr->next = new_elem;`). Dans le mauvais ordre, l\'ancienne suite (20 → 30) est perdue — elle n\'est plus pointée par personne — et `new_elem->next` pointe sur `new_elem`.'
  },
  {
    id: 'list-tp-ex35b', type: 'code', title: 'TP exercice 35 (version simple, 2/2) : insert, pop, clear', skills: ['list.linked', 'list.free'],
    q: `Suite de l'exercice 35 (version simple). \`init\`, \`LL_push_back\`, \`LL_length\`, \`LL_print\` et \`LL_free\` sont fournies. Écris, avec les conventions du corrigé (**1 = succès, 0 = échec**) :

| Fonction | Rôle |
|---|---|
| \`int LL_insert(Element *head, int index, int value)\` | insère \`value\` pour qu'elle soit à l'indice \`index\` (≥ 1) ; si la liste est trop courte, à la fin |
| \`int LL_pop(Element *head, int index, int *res_val)\` | retire le maillon d'indice \`index\` (≥ 1), range sa valeur dans \`*res_val\` |
| \`int LL_clear(Element *head)\` | supprime **tous les maillons sauf la tête** (elle ne peut pas être retirée dans cette version) |

Le main crée la tête \`10\`, puis exécute une commande par ligne : \`b x\` (push_back), \`i indice x\`, \`p indice\`, \`c\` (clear). Le premier test reprend le scénario du main du prof.`,
    file: 'liste2.c',
    starter: HEAD + INIT + PUSH_BACK + LENGTH + PRINT + FREE + String.raw`
/* Écris LL_insert, LL_pop et LL_clear ici */

` + V1B_MAIN,
    mem: true,
    tests: [
      { name: 'scénario du main du prof', stdin: 'b 20\nb 30\nb 40\ni 2 25\np 2\nc\n', outSol: true },
      { name: 'insérer en position 1, puis au-delà de la fin', stdin: 'i 1 7\ni 9 99\n', outSol: true },
      { name: 'retraits impossibles', stdin: 'p 1\nb 20\np 0\np 2\np 1\np 1\n', outSol: true },
      { name: 'clear puis réutilisation', stdin: 'b 1\nb 2\nc\nb 3\ni 1 4\n', outSol: true },
      { name: 'l\'allocation de LL_insert échoue', stdin: 'b 20\ni 1 15\nb 30\n', failAlloc: 3, outSol: true }
    ],
    hints: ['LL_insert : voir la leçon (boucle `for (int i = 1; curr->next && i < index; i++)`, puis ① `new_elem->next = curr->next;` ② `curr->next = new_elem;`).', 'LL_pop : deux curseurs, `prev = head` et `curr = head->next`, qui avancent ensemble jusqu\'à l\'indice. Lire, raccorder, libérer.', 'LL_clear : c\'est `LL_free` appliqué à `head->next`… sans oublier de remettre `head->next = NULL` (sinon la tête pointe sur un maillon libéré).'],
    solution: HEAD + INIT + PUSH_BACK + LENGTH + PRINT + FREE + INSERT + POP + CLEAR + V1B_MAIN,
    solExpl: 'C\'est le corrigé du prof. Point délicat de `LL_clear` : après avoir libéré la suite, `head->next` contient encore l\'adresse du 2e maillon (libéré) ; sans `head->next = NULL`, le parcours suivant lirait de la mémoire libérée (valgrind : *Invalid read*).',
    after: `> [!astuce]
> Les limites de cette version (impossible de retirer la tête, pas de liste vide, \`LL_push_back\` qui reparcourt tout) disparaissent avec les deux techniques suivantes : le **pointeur de pointeur**, puis la **structure liste**.`
  },
  {
    id: 'list-pp-lesson', type: 'lesson', title: 'Modifier la tête : le pointeur de pointeur', skills: ['list.stack', 'ptr.params'],
    body: `Pour ajouter **au début**, le nouveau maillon devient la tête : la variable de l'appelant (\`list\` dans main) doit changer de valeur. Or une fonction reçoit une **copie** de ses arguments (chapitre 7) :

\`\`\`c
void push_front_faux(Element *head, int v) {
    Element *e = init(v);
    e->next = head;
    head = e;          /* ne change que la COPIE locale : list, dans main, n'a pas bougé */
}                      /* et e est perdu : fuite */
\`\`\`

Le prof le signale dans son corrigé : *« certaines actions ne peuvent pas être implémentées sans la méthode avec double pointeur : avoir liste vide, supprimer ou modifier le premier élément »*. La solution : passer **l'adresse de la variable** \`list\`, de type \`Element **\` (« adresse d'une adresse de maillon »), comme pour \`my_realloc(int **ptr, …)\` au chapitre 10 :`,
    annot: [
      { code: 'int LL_push_front(Element **head, int value) {', expl: '`head` contient l\'adresse de la variable `list` de main. `*head` **est** cette variable : la lire donne la tête actuelle, l\'écrire change la tête de l\'appelant.',
        words: [['Element **', 'Pointeur vers un `Element *`. On l\'appelle avec `&list`.']] },
      { code: '    Element *new_elem = init(value);', expl: '' },
      { code: '    if (new_elem == NULL) {', expl: '' },
      { code: '        return 0;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    new_elem->next = *head;', expl: 'L\'ancienne tête devient le 2e maillon. (Si la liste était vide, `*head` vaut NULL : le nouveau maillon est aussi le dernier.)' },
      { code: '    *head = new_elem;', expl: 'On écrit **dans la variable de l\'appelant** : `list` pointe maintenant sur le nouveau maillon.' },
      { code: '    return 1;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `\`\`\`term
 main :  list ─────────────────────────▶ [4] ──▶ [8] ──▶ NULL
          ▲
 push_front :  head ─┘   (head contient &list ; *head, c'est list)

 après :  list ──▶ [1] ──▶ [4] ──▶ [8] ──▶ NULL
\`\`\`

Appel : \`Element *list = NULL;\` (liste vide !) puis \`LL_push_front(&list, 1);\`.

## Retirer la tête

\`\`\`c
int LL_pop_front(Element **head, int *res_val) {
    if (*head == NULL) {
        return 0;                 /* liste vide */
    }
    Element *old = *head;
    *res_val = old->val;
    *head = old->next;            /* la tête de l'appelant passe au 2e maillon */
    free(old);
    return 1;
}
\`\`\`

## Une pile, gratuitement

Ajouter et retirer **au même bout** (la tête), c'est exactement une **pile** (*stack*, exercice 34) : le dernier empilé est le premier dépilé (*LIFO*, *last in, first out*), comme une pile d'assiettes. \`push\` = \`LL_push_front\`, \`pop\` = \`LL_pop_front\`, \`lookup\` = lire \`(*head)->val\` sans rien retirer. Le corrigé du prof propose un vecteur (\`push_back\` / \`pop\` à la fin) : les deux sont justes.

> [!retenir]
> Une fonction qui doit **changer la tête** reçoit \`Element **head\` et s'appelle avec \`&list\`. Dedans : \`*head\` est la tête.`,
    tryCode: HEAD + INIT + PRINT + FREE + String.raw`
int LL_push_front(Element **head, int value) {
    Element *new_elem = init(value);
    if (new_elem == NULL) {
        return 0;
    }
    new_elem->next = *head;
    *head = new_elem;
    return 1;
}

int LL_pop_front(Element **head, int *res_val) {
    if (*head == NULL) {
        return 0;
    }
    Element *old = *head;
    *res_val = old->val;
    *head = old->next;
    free(old);
    return 1;
}

int main(void)
{
    Element *list = NULL;
    for (int i = 1; i <= 4; i++) {
        LL_push_front(&list, i);
    }
    LL_print(list);
    int v;
    while (LL_pop_front(&list, &v)) {
        printf("depile %d\n", v);
    }
    LL_print(list);
    LL_free(list);
    return 0;
}
`
  },
  {
    id: 'list-qcm-pp', type: 'qcm', title: 'Element * ou Element ** ?', skills: ['list.stack', 'ptr.params'],
    q: 'Dans main : `Element *list = NULL;`. Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Avec `void f(Element *head)` qui fait `head = init(5);`, après `f(list);`, `list` vaut toujours NULL.', ok: true, why: '`head` est une copie de `list` : la modifier ne change pas `list`. Et le maillon alloué est perdu (fuite).' },
      { t: 'Avec `void g(Element **head)` qui fait `*head = init(5);`, on appelle `g(&list);` et ensuite `list->val` vaut 5.', ok: true, why: '`*head` désigne la variable `list` elle-même.' },
      { t: 'Dans `g`, `head->val` permet de lire la valeur de la tête.', why: '`head` est un `Element **` : il faut d\'abord le déréférencer, `(*head)->val`. Les parenthèses sont obligatoires : `*head->val` se lit `*(head->val)`.' },
      { t: 'Pour une fonction qui **parcourt** seulement la liste (longueur, affichage), `Element *head` suffit.', ok: true, why: 'Elle ne change pas la tête : une copie de l\'adresse suffit.' },
      { t: '`LL_push_back(list, 3)` (version simple du corrigé) fonctionne sur la liste vide `list == NULL`.', why: 'Elle renvoie 0 : avec `Element *head`, elle ne peut pas changer `list` pour y mettre le premier maillon. D\'où le test `head == NULL` au début du corrigé.' }
    ]
  },
  {
    id: 'list-tp-ex34', type: 'code', title: 'TP exercice 34 : une pile (version chaînée)', skills: ['list.stack', 'ptr.params', 'list.free'],
    q: `**Exercice 34 du TP** (pile), en version chaînée : la pile est un \`Element *\` qui pointe sur le **sommet** (le dernier élément empilé), et vaut \`NULL\` quand elle est vide. Écris (1 = succès, 0 = échec) :

| Fonction | Rôle |
|---|---|
| \`int push(Element **top, int val)\` | empile \`val\` (0 si l'allocation échoue) |
| \`int pop(Element **top, int *res)\` | dépile le sommet et range sa valeur dans \`*res\` (0 si la pile est vide) |
| \`int lookup(Element *top, int *res)\` | lit le sommet **sans** le dépiler (0 si vide) |
| \`int length(Element *top)\` | nombre d'éléments |
| \`void free_stack(Element **top)\` | libère tout, et remet la pile à \`NULL\` |

Le main (fourni) s'en sert pour vérifier qu'une ligne de parenthèses, crochets et accolades est **bien équilibrée** : chaque ouvrant est empilé ; chaque fermant doit correspondre au sommet, qu'on dépile.`,
    example: '$ ./pile\n([]{()})\nequilibre (profondeur max : 3)',
    file: 'pile.c',
    starter: HEAD + String.raw`
/* Écris push, pop, lookup, length et free_stack ici */

` + STACK_MAIN,
    mem: true,
    tests: [
      { name: 'bien équilibré', stdin: '([]{()})\n', out: 'equilibre (profondeur max : 3)\n' },
      { name: 'mauvais fermant', stdin: '(]\n', out: 'desequilibre (profondeur max : 1)\n' },
      { name: 'ouvrants jamais fermés (free_stack libère le reste)', stdin: '{(()\n', out: 'desequilibre (profondeur max : 3)\n' },
      { name: 'fermant sans ouvrant (pile vide)', stdin: 'a)b(\n', out: 'desequilibre (profondeur max : 0)\n' },
      { name: 'avec du texte autour', stdin: 'f(t[i], {x})\n', out: 'equilibre (profondeur max : 2)\n' },
      { name: 'ligne vide', stdin: '\n', out: 'equilibre (profondeur max : 0)\n' },
      { name: 'le 2e push échoue', stdin: '(((\n', failAlloc: 2, out: 'memoire insuffisante\n', code: 1 }
    ],
    hints: ['push : un nouveau maillon dont le suivant est l\'ancien sommet (`e->next = *top;`), puis `*top = e;`.', 'pop : `Element *old = *top; *res = old->val; *top = old->next; free(old);` (après avoir vérifié que la pile n\'est pas vide).', 'free_stack : la boucle « sauver le suivant, libérer, avancer » à partir de `*top`, puis `*top = NULL;`.'],
    solution: HEAD + STACK_FUNCS + STACK_MAIN,
    solExpl: '`push` et `pop` agissent sur la tête : il leur faut `Element **`. `lookup` et `length` ne font que lire : `Element *` suffit. `free_stack` reçoit `Element **` pour pouvoir remettre la variable de l\'appelant à NULL (sinon `pile` contiendrait l\'adresse d\'un maillon libéré). Chaque opération en tête coûte toujours le même petit nombre d\'étapes, quelle que soit la taille de la pile.',
    after: `> [!astuce]
> Les éditeurs de code, les compilateurs, la touche « annuler » et les appels de fonctions (la *pile* d'exécution !) fonctionnent sur ce principe du dernier arrivé, premier sorti.`
  },
  {
    id: 'list-struct-lesson', type: 'lesson', title: 'Une structure pour la liste : first et length (examen 2)', skills: ['list.double', 'struct.fn'],
    body: `Plutôt que de manipuler directement le premier maillon, on peut ranger la tête dans une **structure liste**, avec d'autres informations utiles. C'est la version 2 du TP (« une vraie data-structure LinkedList ») et c'est **le sujet de l'examen 2** :

\`\`\`c
// Element of a LinkedList
struct E {
    float val;
    struct E *next;
};

// LinkedList
struct LL {
    struct E *first;   /* adresse du premier maillon (NULL si la liste est vide) */
    int length;        /* nombre de maillons, tenu à jour par chaque fonction */
};
\`\`\`

Les fonctions reçoivent \`struct LL *list\` : elles peuvent modifier \`list->first\` (plus besoin de \`**\`) et \`list->length\`. Ajouter à la fin :`,
    annot: [
      { code: 'void ll_push_back(struct LL *list, float val) {', expl: 'L\'adresse de la structure liste (déclarée dans main : `struct LL list;`, appel `ll_push_back(&list, 2.5);`).' },
      { code: '    struct E *e = malloc(sizeof(struct E));', expl: 'Pas de typedef ici : le type s\'écrit `struct E` en entier.' },
      { code: '    e->val = val;', expl: '' },
      { code: '    e->next = NULL;', expl: 'Il sera le dernier.' },
      { code: '    if (list->first == NULL) {', expl: 'Liste vide : le nouveau maillon devient le premier…' },
      { code: '        list->first = e;', expl: '…et on modifie la structure de l\'appelant (à travers le pointeur `list`).' },
      { code: '    } else {', expl: '' },
      { code: '        struct E *curr = list->first;', expl: '' },
      { code: '        while (curr->next != NULL) {', expl: 'S\'arrêter sur le dernier (la liste n\'est pas vide ici).' },
      { code: '            curr = curr->next;', expl: '' },
      { code: '        }', expl: '' },
      { code: '        curr->next = e;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    list->length++;', expl: 'Ne jamais oublier de **tenir à jour** la longueur : c\'est une donnée en double, elle doit rester cohérente avec la chaîne.' },
      { code: '}', expl: '' }
    ],
    after: `## Initialiser

Une liste vide : \`first\` à NULL et \`length\` à 0. La fonction d'initialisation reçoit l'**adresse** de la liste : avec \`void ll_init(struct LL list)\` (sans étoile), elle initialiserait une copie, et la liste de main resterait pleine de valeurs indéterminées.

## Les cas à toujours vérifier

Pour toute fonction sur une liste, sur ton brouillon, teste mentalement :

1. la liste **vide** (\`first == NULL\`) ;
2. l'opération en **tête** (position 0 : \`first\` change) ;
3. l'opération en **fin** (le dernier \`next\` change) ;
4. le **milieu**.

> [!examen]
> L'examen 2 demande \`ll_init\` et une insertion à une position donnée, « sans traiter les cas d'erreur » (pas de test du malloc). Les cas 1 à 4 restent, eux, indispensables.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

struct E {
    float val;
    struct E *next;
};

struct LL {
    struct E *first;
    int length;
};

void ll_push_back(struct LL *list, float val) {
    struct E *e = malloc(sizeof(struct E));
    e->val = val;
    e->next = NULL;
    if (list->first == NULL) {
        list->first = e;
    } else {
        struct E *curr = list->first;
        while (curr->next != NULL) {
            curr = curr->next;
        }
        curr->next = e;
    }
    list->length++;
}

int main(void)
{
    struct LL list = {NULL, 0};
    ll_push_back(&list, 1.5);
    ll_push_back(&list, 2.5);
    ll_push_back(&list, 4.0);
    for (struct E *e = list.first; e != NULL; e = e->next) {
        printf("%.1f ", e->val);
    }
    printf("(longueur %d)\n", list.length);
    struct E *e = list.first;
    while (e != NULL) {
        struct E *next = e->next;
        free(e);
        e = next;
    }
    return 0;
}
`
  },
  {
    id: 'list-annale-ex4', type: 'code', title: 'Annale (examen 2, exercice 4) : ll_init et ll_insert', skills: ['list.double', 'list.linked'],
    q: `**Sujet d'examen.** Les structures ci-dessous permettent de représenter des listes chaînées (LL) composées de maillons (E). Écrire les fonctions suivantes en respectant les noms de fonctions et les arguments indiqués :

- la fonction \`ll_init\` qui prend en argument une liste « list » de type \`struct LL\` (par adresse : \`struct LL *list\`), et l'initialise dans un état de liste vide ;
- la fonction \`ll_insert\` qui prend en argument une liste « list », une valeur « val » et une position « pos » ; cette fonction est responsable de créer un nouveau maillon avec la valeur indiquée, et de l'insérer à la bonne position dans la liste. **Une position 0 correspondra à la première position, et une position supérieure ou égale à la taille de la liste correspondra à la dernière position.**

*Note du sujet : afin de simplifier l'écriture du code, vous ne traiterez pas les cas d'erreur.*

\`\`\`c
void ll_init(struct LL *list);
void ll_insert(struct LL *list, float val, int pos);
\`\`\`

Le main de test lit des couples « valeur position » et affiche la liste après chaque insertion.`,
    example: '$ ./ll\n1.5 0\n2.5 9\n(length 0)\ninsert(1.50, 0) -> 1.50 (length 1)\ninsert(2.50, 9) -> 1.50 2.50 (length 2)',
    file: 'll.c',
    starter: EX4_HEAD + String.raw`
/* Écris ll_init et ll_insert ici */

` + EX4_MAIN,
    mem: true,
    tests: [
      { name: 'en tête, en fin, au milieu', stdin: '1.5 0\n2.5 5\n0.5 0\n9 1\n', out: '(length 0)\ninsert(1.50, 0) -> 1.50 (length 1)\ninsert(2.50, 5) -> 1.50 2.50 (length 2)\ninsert(0.50, 0) -> 0.50 1.50 2.50 (length 3)\ninsert(9.00, 1) -> 0.50 9.00 1.50 2.50 (length 4)\n' },
      { name: 'position égale à la taille : à la fin', stdin: '1 0\n2 1\n3 2\n', out: '(length 0)\ninsert(1.00, 0) -> 1.00 (length 1)\ninsert(2.00, 1) -> 1.00 2.00 (length 2)\ninsert(3.00, 2) -> 1.00 2.00 3.00 (length 3)\n' },
      { name: 'avant-dernière position', stdin: '1 0\n3 1\n2 1\n4 3\n3.5 3\n', out: '(length 0)\ninsert(1.00, 0) -> 1.00 (length 1)\ninsert(3.00, 1) -> 1.00 3.00 (length 2)\ninsert(2.00, 1) -> 1.00 2.00 3.00 (length 3)\ninsert(4.00, 3) -> 1.00 2.00 3.00 4.00 (length 4)\ninsert(3.50, 3) -> 1.00 2.00 3.00 3.50 4.00 (length 5)\n' },
      { name: 'grande position sur liste vide', stdin: '7.25 3\n', out: '(length 0)\ninsert(7.25, 3) -> 7.25 (length 1)\n' },
      { name: 'liste vide', stdin: '', out: '(length 0)\n' }
    ],
    hints: ['ll_init : deux affectations, `list->first = NULL;` et `list->length = 0;`.', 'll_insert, cas « en tête » : si `pos == 0` **ou** si la liste est vide, le nouveau maillon pointe sur l\'ancien premier et devient `list->first`.', 'Sinon, avance un curseur `prev` jusqu\'au maillon d\'indice `pos - 1`, sans dépasser le dernier : `for (int i = 1; i < pos && prev->next != NULL; i++) prev = prev->next;`. Puis ① `e->next = prev->next;` ② `prev->next = e;`. Et `list->length++` dans tous les cas.'],
    solution: EX4_HEAD + EX4_FUNCS + EX4_MAIN,
    solExpl: 'Les points notés : `ll_init` par **adresse** (sinon on initialise une copie) ; l\'allocation avec `sizeof(struct E)` ; le cas **position 0 / liste vide**, où `first` change ; le parcours qui s\'arrête **avant** la position (sur le maillon précédent) et ne dépasse pas le dernier, ce qui réalise « position ≥ taille → à la fin » ; l\'ordre des deux affectations ; la mise à jour de `length`. Variante tout aussi juste : `if (pos > list->length) pos = list->length;` puis une boucle de `pos - 1` pas.',
    after: `> [!examen]
> Sur papier : dessine une liste de 3 maillons et fais tourner ta fonction pour \`pos = 0\`, \`pos = 1\`, \`pos = 3\` et \`pos = 10\`, puis sur la liste vide. Une fonction qui marche pour ces cinq cas est juste.`
  },
  {
    id: 'list-double-lesson', type: 'lesson', title: 'La liste doublement chaînée : prev, first, last et length', skills: ['list.double'],
    body: `Version 3 du TP (*DoubleLinkedList*) : chaque maillon connaît aussi son **précédent**, et la structure liste garde le **premier**, le **dernier** et la **longueur**. C'est le corrigé du prof :

\`\`\`c
typedef struct _elem {
    int val;
    struct _elem *next;
    struct _elem *prev;   /* double chaînage */
} Element;                /* sizeof(Element) = 24 */

typedef struct _ll {
    Element *first;
    int length;
    Element *last;
} List;
\`\`\`

\`\`\`term
  List l : first ──┐                                      ┌── last      length = 3
                   ▼                                      ▼
       NULL ◀── [ 5 ] ◀──────▶ [ 7 ] ◀──────▶ [ 10 ] ──▶ NULL
              prev  next      prev  next      prev  next
\`\`\`

Ce que ça apporte :
- **ajouter à la fin** sans parcourir (on a \`last\`) ;
- **retirer le dernier** sans parcourir (on a \`last->prev\`) ;
- parcourir **dans les deux sens** ;
- retirer un maillon dont on a l'adresse sans chercher son précédent.

Le prix : chaque opération doit maintenir **tous** les liens (\`next\`, \`prev\`, \`first\`, \`last\`, \`length\`). Ajouter à la fin, ligne par ligne (les lignes marquées « double chaînage » sont celles en plus par rapport à la version simple) :`,
    annot: [
      { code: 'int ll_push_back(List *l, int val) {', expl: '' },
      { code: '    Element *new_elem = init_elem(val);', expl: '`init_elem` met `next` **et** `prev` à NULL.' },
      { code: '    if (new_elem == NULL) {', expl: '' },
      { code: '        return 0;', expl: '' },
      { code: '    }', expl: '' },
      { code: '    if (l->last == NULL) {', expl: 'Liste vide…' },
      { code: '        l->first = new_elem;', expl: '…le nouveau maillon est aussi le premier.' },
      { code: '    } else {', expl: '' },
      { code: '        l->last->next = new_elem;', expl: 'Sinon, l\'ancien dernier pointe vers lui. Pas de boucle : on a `last`.' },
      { code: '    }', expl: '' },
      { code: '    new_elem->prev = l->last; // double chaînage', expl: 'Son précédent est l\'ancien dernier (NULL si la liste était vide : correct).' },
      { code: '    l->last = new_elem;', expl: 'Il devient le dernier.' },
      { code: '    l->length++;', expl: '' },
      { code: '    return 1;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `## Retirer un maillon \`curr\` (\`ll_pop_at_double\` du corrigé)

\`\`\`c
if (curr->prev != NULL)
    curr->prev->next = curr->next;   /* le précédent saute curr */
else
    l->first = curr->next;           /* curr était le premier */

if (curr->next != NULL)
    curr->next->prev = curr->prev;   /* le suivant revient vers le précédent */
else
    l->last = curr->prev;            /* curr était le dernier */

free(curr);
l->length--;
\`\`\`

Les deux \`if\` traitent tous les cas d'un coup : milieu, premier, dernier, et même le seul maillon (\`first\` et \`last\` deviennent NULL).

## Retirer le dernier : simple ou double ?

Le prof donne deux versions de \`pop\`. En simple chaînage (\`ll_pop_simple\`), il faut **reparcourir** la liste pour trouver l'avant-dernier (personne ne pointe vers lui depuis le dernier). En double chaînage (\`ll_pop_double\`), c'est \`l->last->prev\` : immédiat.

> [!attention]
> Le \`ll_clear\` du corrigé se contente de remettre \`first\`, \`last\` et \`length\` à zéro… et le prof prévient : *« si les pointeurs vers les éléments ne sont pas stockés autre part pour free la mémoire plus tard, on a ici une fuite »*. Tu le corrigeras dans un exercice plus bas.`,
    tryCode: DHEAD + D_PUSH_BACK + D_PUSH_FRONT + D_POP_AT + D_FREE + String.raw`
int main(void)
{
    List l;
    ll_init(&l);
    ll_push_back(&l, 7);
    ll_push_back(&l, 10);
    ll_push_front(&l, 5);
    for (Element *c = l.first; c != NULL; c = c->next) {
        printf("%d ", c->val);
    }
    printf("| a l'envers : ");
    for (Element *c = l.last; c != NULL; c = c->prev) {
        printf("%d ", c->val);
    }
    printf("\n");
    int v;
    ll_pop_at_double(&l, 1, &v);
    printf("retire %d, il reste %d -> %d (longueur %d)\n", v, l.first->val, l.last->val, l.length);
    ll_free(&l);
    return 0;
}
`
  },
  {
    id: 'list-qcm-double', type: 'qcm', title: 'Double chaînage : quels liens changer ?', skills: ['list.double'],
    q: 'Liste doublement chaînée (structure `List` du corrigé : `first`, `length`, `last`) contenant `5 ⇄ 7 ⇄ 10`. Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Pour retirer 7 (au milieu), il faut faire `curr->prev->next = curr->next;` et `curr->next->prev = curr->prev;` avant le `free(curr)`.', ok: true, why: 'Le précédent doit sauter `curr`, et le suivant doit revenir vers le précédent.' },
      { t: 'Pour retirer 5 (le premier), `curr->prev->next = curr->next;` suffit.', why: '`curr->prev` vaut NULL pour le premier : `curr->prev->next` planterait. C\'est `l->first = curr->next;` (et `curr->next->prev = NULL`).' },
      { t: 'Dans `ll_push_front`, il faut écrire `l->first->prev = new_elem;` quand la liste n\'est pas vide.', ok: true, why: 'Sinon l\'ancien premier n\'a pas de précédent : le parcours à l\'envers s\'arrêterait avant le nouveau maillon.' },
      { t: 'Retirer le dernier maillon demande de parcourir toute la liste.', why: 'C\'est vrai en **simple** chaînage (`ll_pop_simple`), pas ici : l\'avant-dernier est `l->last->prev`.' },
      { t: 'Après avoir retiré les 3 maillons, `l->first` et `l->last` doivent valoir NULL et `l->length` 0.', ok: true, why: 'L\'état « liste vide » doit être exactement celui de `ll_init`, sinon les ajouts suivants partiraient d\'adresses libérées.' },
      { t: 'Sur une machine 64 bits, un maillon (`int val` + `next` + `prev`) occupe 24 octets.', ok: true, why: '4 (int) + 4 de remplissage + 8 + 8.' }
    ]
  },
  {
    id: 'list-predict-double', type: 'predict', title: 'Prédire : parcours dans les deux sens', skills: ['list.double', 'ptr.basics'],
    code: String.raw`#include <stdio.h>
#include <stdlib.h>

typedef struct _elem {
    int val;
    struct _elem *next;
    struct _elem *prev;
} Element;

Element *nouveau(int v, Element *prev)
{
    Element *e = malloc(sizeof(Element));
    if (e == NULL) {
        exit(EXIT_FAILURE);
    }
    e->val = v;
    e->next = NULL;
    e->prev = prev;
    if (prev != NULL) {
        prev->next = e;
    }
    return e;
}

int main(void)
{
    Element *first = nouveau(1, NULL);
    Element *b = nouveau(2, first);
    Element *last = nouveau(3, b);

    for (Element *c = last; c != NULL; c = c->prev) {
        printf("%d ", c->val);
    }
    printf("\n");

    /* on retire b, comme ll_pop_at_double */
    b->prev->next = b->next;
    b->next->prev = b->prev;
    free(b);

    printf("%d %d\n", first->next->val, last->prev->val);
    printf("%d\n", first->next->next == NULL);

    first->val = 10 * last->prev->val + last->val;
    for (Element *c = first; c != NULL; c = c->next) {
        printf("%d ", c->val);
    }
    printf("\n");
    free(first);
    free(last);
    return 0;
}
`,
    rows: 4,
    expl: 'La fonction `nouveau` crée un maillon et l\'accroche **après** `prev` dans les deux sens. Parcours depuis `last` en suivant `prev` → `3 2 1`. Après le retrait de b, 1 et 3 sont voisins : `first->next` est 3 et `last->prev` est 1 → `3 1`. `first->next->next` est le `next` de 3, qui vaut NULL → la comparaison vaut `1`. Enfin `first->val = 10 * 1 + 3 = 13` → `13 3`.'
  },
  {
    id: 'list-tp-ex35-double', type: 'code', title: 'TP exercice 35 (version double) : la DoubleLinkedList complète', skills: ['list.double', 'list.free'],
    q: `**Exercice 35, version 3** : la liste doublement chaînée du corrigé. Les types \`Element\` (avec \`prev\`) et \`List\` (\`first\`, \`length\`, \`last\`), \`init_elem\` et \`ll_init\` sont fournis (ainsi que \`ll_print\`, qui affiche la liste **dans les deux sens** : un \`prev\` oublié se voit tout de suite). Écris, avec 1 = succès et 0 = échec :

| Fonction | Rôle |
|---|---|
| \`int ll_push_back(List *l, int val)\` | ajoute à la fin |
| \`int ll_push_front(List *l, int val)\` | ajoute au début |
| \`int ll_insert(List *l, int index, int val)\` | insère pour que \`val\` soit à l'indice \`index\` (de 0 à length ; sinon 0) |
| \`int ll_get(List *l, int index, int *val_res)\` | lit la valeur d'indice \`index\` |
| \`int ll_pop_double(List *l, int *val_res)\` | retire le **dernier** (sans parcourir la liste) |
| \`int ll_pop_at_double(List *l, int index, int *val_res)\` | retire le maillon d'indice \`index\` |
| \`void ll_free(List *l)\` | libère tous les maillons et remet la liste à vide |

Le main exécute une commande par ligne : \`b x\`, \`f x\`, \`i indice x\`, \`g indice\`, \`p\`, \`a indice\`. Le premier test est le scénario du main du prof.`,
    file: 'dlist.c',
    starter: DHEAD + D_PRINT + String.raw`
/* Écris ici ll_push_back, ll_push_front, ll_insert, ll_get,
   ll_pop_double, ll_pop_at_double et ll_free */

` + D_MAIN,
    mem: true,
    tests: [
      { name: 'scénario du main du prof', stdin: 'b 10\nb 20\nf 5\ni 1 7\ng 2\np\na 1\n', outSol: true },
      { name: 'insertions aux extrémités, sur liste vide', stdin: 'i 0 4\ni 1 6\ni 0 2\ni 3 8\ni 2 5\ni 9 1\n', outSol: true },
      { name: 'vider la liste puis la reremplir', stdin: 'f 1\nb 2\np\np\np\nb 3\nf 4\n', outSol: true },
      { name: 'retirer en tête, en fin, au milieu', stdin: 'b 1\nb 2\nb 3\nb 4\nb 5\na 0\na 3\na 1\na 5\ng 0\ng 1\ng 2\n', outSol: true },
      { name: 'une allocation échoue', stdin: 'b 1\nf 2\nb 3\ni 1 4\n', failAlloc: 2, outSol: true }
    ],
    hints: ['Commence par `ll_push_back` et `ll_free` (voir la leçon), teste, puis ajoute les autres une par une.', 'll_push_front : si la liste est vide, le nouveau est aussi `last` ; sinon `new_elem->next = l->first; l->first->prev = new_elem;`. Puis `l->first = new_elem; l->length++;`.', 'll_insert : avance deux curseurs `new_prev` (NULL au départ) et `new_next` (`l->first`) de `index` pas ; branche le nouveau entre eux, en traitant `new_prev == NULL` (il devient `first`) et `new_next == NULL` (il devient `last`).', 'll_pop_double : si un seul maillon, tout remettre à vide ; sinon `Element *new_last = l->last->prev; free(l->last); new_last->next = NULL; l->last = new_last;`.'],
    solution: DHEAD + D_PRINT + D_PUSH_BACK + D_PUSH_FRONT + D_INSERT + D_GET + D_POP + D_POP_AT + D_FREE + D_MAIN,
    solExpl: 'C\'est le corrigé du prof (versions « double » de pop). La règle d\'or : à chaque ajout ou retrait, mettre à jour **les quatre** liens possibles (`next` du précédent, `prev` du suivant, `first` si on touche le début, `last` si on touche la fin) et `length`. Le test « une allocation échoue » vérifie que chaque fonction renvoie 0 sans rien modifier quand `init_elem` renvoie NULL.'
  },
  {
    id: 'list-bug-clear', type: 'bug', title: 'Chasse au bug : le ll_clear du corrigé (« on a ici une fuite »)', skills: ['list.free', 'list.double'],
    q: `Voici le \`ll_clear\` du corrigé du prof, avec son propre avertissement en commentaire. Le main remplit la liste, la vide avec \`ll_clear\`, la réutilise, puis la libère. Les tests passent sous valgrind : corrige \`ll_clear\` pour qu'il **libère** les maillons (et laisse la liste vide et réutilisable).`,
    file: 'clear.c',
    starter: DHEAD + D_PUSH_BACK + D_PUSH_FRONT + D_CLEAR_BUG + D_FREE + CLEAR_MAIN,
    mem: true,
    tests: [{ name: 'remplir, vider, réutiliser, libérer', out: '[10 20 30 40] longueur 4\n[] longueur 0\n[3 7] longueur 2\n' }],
    hints: ['valgrind : « 96 (24 direct, 72 indirect) bytes in 1 blocks are definitely lost » : les 4 maillons d\'avant le clear (24 octets chacun) ne sont plus pointés par personne.', 'Il faut parcourir et libérer les maillons, exactement comme `ll_free`. Mais `ll_free` est définie **après** `ll_clear` dans le fichier : l\'appeler depuis `ll_clear` donnerait une erreur (« implicit declaration », puis « conflicting types »). Écris la boucle, ou déplace `ll_clear` après `ll_free`.'],
    solution: DHEAD + D_PUSH_BACK + D_PUSH_FRONT + String.raw`
void ll_clear(List *l) {
    Element *curr = l->first;
    while (curr != NULL) {
        Element *next = curr->next;
        free(curr);
        curr = next;
    }
    l->first = NULL;
    l->last = NULL;
    l->length = 0;
}
` + D_FREE + CLEAR_MAIN,
    solExpl: 'Remettre `first` à NULL **perd** la seule adresse qui menait aux maillons : ils sont *definitely lost* (la tête) et *indirectly lost* (les autres). Il faut les libérer d\'abord. Après correction, `ll_clear` et `ll_free` font la même chose : dans cette structure, « vider » et « libérer » coïncident, car la structure `List` elle-même n\'est pas allouée sur le tas (elle est dans main).'
  },
  {
    id: 'list-qcm-choix', type: 'qcm', title: 'Vecteur, liste simple ou liste double ?', skills: ['list.linked', 'list.double', 'alloc.malloc'],
    q: 'Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Pour lire souvent l\'élément d\'indice i (accès « au hasard »), un vecteur est préférable.', ok: true, why: '`array[i]` est immédiat ; une liste doit suivre i pointeurs.' },
      { t: 'Pour ajouter souvent au début, une liste chaînée est préférable à un vecteur.', ok: true, why: 'Liste : 2 pointeurs. Vecteur : décaler tous les éléments.' },
      { t: 'Une liste chaînée de 1000 `int` occupe à peu près la même mémoire qu\'un tableau de 1000 `int`.', why: 'Chaque maillon fait 16 octets (avec `next` et le remplissage) au lieu de 4, sans compter ce que malloc ajoute autour de chaque bloc.' },
      { t: 'Avec `last` dans la structure liste, ajouter à la fin ne demande plus de parcours, même en simple chaînage.', ok: true, why: '`l->last->next = e; l->last = e;` suffit. C\'est **retirer** le dernier qui demande un `prev`.' },
      { t: 'Pour libérer une liste de n maillons, un seul `free` sur la tête suffit.', why: 'n blocs alloués → n `free`. `free(tete)` seul laisse n - 1 maillons perdus.' },
      { t: 'Une pile peut être faite avec un vecteur (au bout du tableau) ou avec une liste (en tête).', ok: true, why: 'Le corrigé de l\'exercice 34 utilise un vecteur ; la version chaînée de ce chapitre empile en tête. Les deux sont justes.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.listes = `## Le maillon

\`\`\`c
typedef struct _elem {
    int val;
    struct _elem *next;      /* pas « Element *next » : Element n'existe pas encore */
} Element;                   /* sizeof = 16 (4 + 4 de remplissage + 8) */

Element *init(int value) {
    Element *e = malloc(sizeof(Element));
    if (e == NULL) return NULL;
    e->val = value;
    e->next = NULL;          /* toujours ! */
    return e;
}
\`\`\`

Liste vide : tête \`== NULL\`. Dernier maillon : \`next == NULL\`.

## Les trois parcours

\`\`\`c
for (Element *c = head; c != NULL; c = c->next) { … }   /* tous les maillons */
while (c->next != NULL) c = c->next;                    /* s'arrêter SUR le dernier (liste non vide) */
for (int i = 0; c != NULL && i < index; i++) c = c->next; /* maillon d'indice index, ou NULL */
\`\`\`

## Insérer après \`prev\` / retirer après \`prev\`

\`\`\`c
e->next = prev->next;        /* ① accrocher à la suite */
prev->next = e;              /* ② brancher */

Element *curr = prev->next;  /* retirer : lire, raccorder, libérer */
*res = curr->val;
prev->next = curr->next;
free(curr);
\`\`\`

## Libérer toute la liste

\`\`\`c
while (curr != NULL) {
    Element *next = curr->next;   /* sauver AVANT free */
    free(curr);
    curr = next;
}
\`\`\`

## Changer la tête : \`Element **\`

\`\`\`c
int push_front(Element **head, int v) {   /* appel : push_front(&list, v) */
    Element *e = init(v);
    if (e == NULL) return 0;
    e->next = *head;
    *head = e;
    return 1;
}
\`\`\`

Pile = ajouter et retirer en tête (ou à la fin d'un vecteur).

## Structure liste (examen 2)

\`\`\`c
struct LL { struct E *first; int length; };
void ll_init(struct LL *list) { list->first = NULL; list->length = 0; }
\`\`\`

Cas à vérifier pour chaque fonction : liste **vide**, **tête** (first change), **fin**, **milieu**. Tenir \`length\` à jour.

## Double chaînage (\`prev\`, \`first\`, \`last\`)

Retirer \`curr\` :

\`\`\`c
if (curr->prev) curr->prev->next = curr->next; else l->first = curr->next;
if (curr->next) curr->next->prev = curr->prev; else l->last = curr->prev;
free(curr); l->length--;
\`\`\`

## Conventions du corrigé

Fonctions qui renvoient **1 (succès) / 0 (échec)** et rendent la valeur par un \`int *res_val\`.

## Pièges et messages

| Erreur | gcc / valgrind |
|---|---|
| \`free(curr); curr = curr->next;\` | \`-Wuse-after-free\` ; \`Invalid read of size 8 … inside a block of size 16 free'd\` |
| liste jamais libérée | \`64 (16 direct, 48 indirect) bytes … definitely lost\` |
| \`ll_clear\` qui remet \`first\` à NULL sans libérer | idem (*definitely* + *indirectly lost*) |
| inverser ① et ② à l'insertion | maillon qui pointe sur lui-même : boucle infinie |
| \`curr->next\` avec \`curr == NULL\` | *Segmentation fault* |`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
