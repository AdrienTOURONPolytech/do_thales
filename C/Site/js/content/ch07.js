/* Révisions C : chapitre 7 — Pointeurs (cours « Pointeurs & Structures », TP partie 5 : exercices 22 à 25 et 27). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'pointeurs');

const MAYBE_INIT = String.raw`#include <stdio.h>

void maybe_init(int init) {
    int a, b, c;
    if (init) {
        a = 42;
        b = 2077;
        c = 2029;
    }
    printf("a: %d, b: %d, c: %d\n", a, b, c);
    // À compléter : afficher les adresses de a, b et c
}

int main()
{
    maybe_init(0);
    maybe_init(1);
    maybe_init(0);
    return 0;
}
`;

const MEMCPY_DEMO = String.raw`#include <stdio.h>
#include <string.h>

void f1() {
    char arr[300];
    for (int i = 0; i < 300; i++) {
        arr[i] = '*';
    }
    printf("f1 : %c\n", arr[299]);
}

void my_memcpy(void *dst, void *src, size_t len) {
    char *d = dst, *s = src;
    char *end = d + len;
    for (; d < end; d++, s++) {
        *d = *s;
    }
}

void f2() {
    char *s1 = "hello ";
    char *s2 = "World!";
    char arr[30];

    my_memcpy(arr, s1, strlen(s1));
    my_memcpy(arr + strlen(s1), s2, strlen(s2));

    printf("%zu\n", strlen(s1));
    printf("%s\n", arr);
}

int main()
{
    f1();
    f2();
    return 0;
}
`;

const CONCAT_MAIN = String.raw`int main(void)
{
    char a[50], b[50];
    char res[16];
    scanf("%49s %49s", a, b);
    if (concat(res, sizeof(res), a, b) == 0) {
        printf("resultat : %s\n", res);
    } else {
        printf("erreur : resultat trop long\n");
    }
    return 0;
}
`;

const SWAPPP_RE = '^ptr1 = (0x[0-9a-f]+) -> 42, ptr2 = (0x[0-9a-f]+) -> 100\\nptr1 = \\2 -> 100, ptr2 = \\1 -> 42\\nsensor1 = 42, sensor2 = 100\\n?$';

ch.intro = `Le chapitre le plus important du cours (et de l'examen) : une variable a une **adresse** en mémoire, et un **pointeur** est simplement une variable qui contient une adresse. Grâce à eux, une fonction peut modifier les variables de celle qui l'appelle (c'est pour ça que scanf veut des \`&\`), et on comprend enfin ce qu'est vraiment un tableau. Le volet **Mémoire pas à pas** te montre les flèches. TP : exercices 22 à 25 et 27.`;

ch.items = [
  {
    id: 'ptr-intro', type: 'lesson', title: 'Adresses et pointeurs', skills: ['ptr.basics'],
    body: `## Toute variable a une adresse

La mémoire est une immense suite d'octets numérotés. Le numéro d'un octet est son **adresse**. Une variable \`int x\` occupe 4 octets consécutifs ; son adresse est celle du premier. L'opérateur **\`&\`** donne l'adresse d'une variable, et \`printf\` l'affiche avec **\`%p\`** (en hexadécimal) :

\`\`\`c
int x = 42;
printf("%p\\n", &x);      /* 0x7ffd5e8c3a4c, par exemple */
\`\`\`

## Un pointeur est juste une variable contenant une adresse

C'est la phrase clé du cours. Un pointeur se déclare avec une **étoile** après le type de ce qu'il pointe.`,
    annot: [
      { code: 'int x = 42;', expl: 'Une variable entière ordinaire, rangée quelque part dans la pile (disons à l\'adresse 0x7ffd...a4c).' },
      { code: 'int *p = &x;', expl: '`p` est un **pointeur vers un int** : il contient l\'adresse de `x`. On dit que « p pointe sur x ».',
        words: [['int *', 'Le type « pointeur vers int ». Ici, l\'étoile sert à **déclarer** un pointeur. Un pointeur occupe 8 octets (sur nos machines 64 bits), quel que soit le type pointé.'], ['p', 'Le nom du pointeur. C\'est une variable comme une autre : elle a sa propre case mémoire (et sa propre adresse `&p`).'], ['&x', '**L\'adresse de** x. C\'est la valeur rangée dans p.']] },
      { code: 'printf("%d\\n", *p);', expl: 'Affiche **42**.',
        words: [['*p', 'Ici, l\'étoile est l\'opérateur de **déréférencement** : « la valeur qui se trouve à l\'adresse contenue dans p », c\'est-à-dire x. Même étoile, rôle différent de la déclaration !']] },
      { code: '*p = 10;', expl: 'On écrit **à l\'adresse** contenue dans p : c\'est `x` qui vaut maintenant 10. On a modifié x sans écrire son nom.' },
      { code: 'printf("%p %p\\n", (void *)p, (void *)&x);', expl: 'Les deux affichent la **même adresse** : p contient l\'adresse de x. (Le `(void *)` est la conversion recommandée pour `%p` ; sans elle, gcc ne dit rien avec -Wall.)' },
      { code: 'int y = 5;', expl: 'Une autre variable.' },
      { code: 'p = &y;', expl: 'Sans étoile : on change **le pointeur lui-même**, qui pointe maintenant sur y. x n\'est pas touchée.' }
    ],
    after: `## Les deux rôles de l'étoile (et du &)

| Écriture | Où ? | Sens |
|---|---|---|
| \`int *p;\` | dans une **déclaration** (variable, paramètre) | p est un pointeur vers int |
| \`*p\` | dans une **expression** | la valeur pointée (déréférencement) |
| \`&x\` | dans une expression | l'adresse de x |

> [!attention]
> \`int* a, b;\` déclare **un pointeur a et un entier b** : l'étoile ne s'applique qu'à la variable qui la suit. C'est pourquoi le cours conseille d'écrire l'étoile collée au nom : \`int *a, *b;\`. Les trois écritures \`int* p\`, \`int *p\`, \`int * p\` sont valides.

> [!retenir]
> - \`p\` : l'adresse (le contenu du pointeur) ; \`*p\` : la valeur à cette adresse ; \`&p\` : l'adresse du pointeur lui-même.
> - Le type du pointeur doit correspondre : un \`int *\` pointe sur un \`int\`, un \`double *\` sur un \`double\`.
> - \`NULL\` (de \`<stdlib.h>\` ou \`<stdio.h>\`) est l'adresse « nulle » : un pointeur qui ne pointe sur rien.

Lance le code dans le bac à sable et ouvre l'onglet **Mémoire pas à pas** : les pointeurs y sont affichés avec une flèche vers la variable pointée.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int x = 42;
    int *p = &x;
    printf("%d\n", *p);
    *p = 10;
    printf("x vaut maintenant %d\n", x);
    printf("%p %p\n", (void *)p, (void *)&x);
    int y = 5;
    p = &y;
    *p = *p * 2;
    printf("x = %d, y = %d\n", x, y);
    return 0;
}
`
  },
  {
    id: 'ptr-qcm-syntaxe', type: 'qcm', title: 'Étoiles et esperluettes', skills: ['ptr.basics'],
    q: 'On a écrit `int n = 7; int* a, b; a = &n;`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`a` et `b` sont deux pointeurs.', why: 'L\'étoile ne porte que sur `a` : `b` est un simple `int`. Pour deux pointeurs : `int *a, *b;`.' },
      { t: '`*a` vaut 7.', ok: true, why: 'a contient l\'adresse de n, donc `*a` est la valeur de n.' },
      { t: '`b = &n;` provoque un avertissement de gcc.', ok: true, why: 'b est un int : on y range une adresse. gcc : « assignment to \'int\' from \'int *\' makes integer from pointer without a cast ».' },
      { t: 'Après `*a = 8;`, n vaut 8.', ok: true, why: 'On écrit à l\'adresse de n.' },
      { t: 'Après `a = 8;`, n vaut 8.', why: 'Sans étoile, on change l\'adresse rangée dans a (qui pointe maintenant n\'importe où, et gcc avertit). n est inchangé.' }
    ]
  },
  {
    id: 'ptr-predict-base', type: 'predict', title: 'Prédire : suivre les flèches', skills: ['ptr.basics'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int x = 5, y = 20;
    int *p = &x;
    int *q = &y;
    *p = *p + 1;
    printf("%d %d\n", x, y);
    q = p;
    *q = 100;
    printf("%d %d %d\n", x, y, *p);
    p = &y;
    *p = *q + *p;
    printf("%d %d\n", x, y);
    printf("%d\n", p == q);
    return 0;
}
`,
    rows: 4,
    expl: '`*p = *p + 1` augmente x : `6 20`. Puis `q = p` : q pointe aussi sur x, donc `*q = 100` modifie x : `100 20 100`. Ensuite p pointe sur y : `*p = *q + *p` calcule x + y = 120 et le range dans y : `100 120`. Enfin p (adresse de y) et q (adresse de x) sont différents : `0`.'
  },
  {
    id: 'ptr-lines-base', type: 'lines', title: 'Premier pointeur, ligne par ligne', skills: ['ptr.basics'],
    intro: 'Écris un programme qui crée une variable `note`, un pointeur vers elle, puis modifie la note **en passant par le pointeur**. Résultat attendu : `note = 15`.',
    steps: [
      { ask: 'Ligne 1 : l\'include.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 3 : déclare un entier `note` qui vaut 12.', expect: ['int note = 12;'], indent: '    ', expl: '' },
      { ask: 'Ligne 4 : déclare un pointeur vers int nommé `p`, initialisé avec l\'adresse de `note`.', expect: ['int *p = &note;', 'int* p = &note;', 'int * p = &note;'], show: 'int *p = &note;', indent: '    ',
        mistakes: [['int\\s+p\\b', 'Il manque l\'étoile : `int p` est un entier, pas un pointeur. Écris `int *p`.'], ['=\\s*note\\s*;', 'Il faut l\'**adresse** de note : `&note`. (Ranger la valeur 12 dans un pointeur n\'a pas de sens : gcc avertirait « makes pointer from integer without a cast ».)'], ['\\*p\\s*=\\s*\\*', 'À droite, on veut l\'adresse : `&note`.']],
        hint: '`int *p = &note;`', expl: 'p contient l\'adresse de note.' },
      { ask: 'Ligne 5 : **en utilisant p** (pas le nom `note`), ajoute 3 à la note.', expect: ['*p = *p + 3;', '*p += 3;'], show: '*p = *p + 3;', indent: '    ',
        mistakes: [['^\\s*p\\s*(\\+=|=)', 'Sans étoile, tu modifies l\'adresse rangée dans p ! Il faut `*p` pour atteindre la valeur pointée.'], ['note', 'Le but est de passer par le pointeur : utilise `*p`.']],
        hint: '`*p = *p + 3;` ou `*p += 3;`', expl: '`*p` désigne la variable note : lire `*p` donne 12, écrire dans `*p` modifie note.' },
      { ask: 'Ligne 6 : affiche `note = 15` (avec la variable note).', expect: ['printf("note = %d\\n", note);'], indent: '    ', expl: 'note a bien été modifiée à travers le pointeur.' },
      { ask: 'Ligne 7 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 8 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'C\'est exactement ce que fait `scanf("%d", &note)` : on lui donne l\'adresse, et elle écrit à cette adresse avec une étoile.'
  },
  {
    id: 'ptr-tp-ex22', type: 'shell', title: 'TP exercice 22 : les adresses changent à chaque exécution', skills: ['ptr.basics', 'fn.scope'],
    files: { 'maybe_init.c': MAYBE_INIT }, edit: 'maybe_init.c', noRunButton: true,
    q: `**Exercice 22 du TP.** Reprendre l'exercice avec \`maybe_init\` (exercice 10, dans l'éditeur) et compléter la fonction avec l'affichage des **adresses** de a, b et c, par exemple :

\`\`\`c
printf("&a: %p, &b: %p, &c: %p\\n", (void *)&a, (void *)&b, (void *)&c);
\`\`\`

**Compiler une seule fois**, mais **exécuter plusieurs fois** le programme. Que conclure sur la tentative de réutilisation d'une adresse affichée lors d'une exécution précédente du programme ?`,
    goals: [
      { id: 'g', text: 'Ajoute l\'affichage des adresses (`%p`), puis compile (en `maybe_init`, par exemple).', check: (ev, ctx, ws) => ev.type === 'gcc' && ev.ok && /%p/.test(ws.code), expl: '' },
      { id: 'r1', after: 'g', text: 'Exécute le programme.', check: (ev) => ev.type === 'run' && ev.result && /0x[0-9a-f]+/.test(ev.result.stdout), expl: 'Dans une même exécution, les trois appels affichent les **mêmes** adresses : chaque appel de maybe_init réutilise la même zone de la pile (c\'est pour ça que le 3e appel retrouve 42, 2077, 2029).' },
      { id: 'r2', after: 'r1', text: 'Exécute-le **une deuxième fois** (sans recompiler) et compare les adresses.', check: (ev, ctx) => {
        if (ev.type !== 'run' || !ev.result) return false;
        const runs = ctx.history.filter((e) => e.type === 'run' && e.result && /0x[0-9a-f]+/.test(e.result.stdout));
        if (runs.length < 2) return false;
        const addr = (r) => (r.result.stdout.match(/0x[0-9a-f]+/) || [''])[0];
        return addr(runs[runs.length - 1]) !== addr(runs[runs.length - 2]);
      }, expl: 'Les adresses sont **différentes** d\'une exécution à l\'autre, alors que le programme n\'a pas changé.' }
    ],
    after: `**Conclusion (corrigé du prof).** Même si l'organisation de la mémoire du processus (le *layout*) ne change pas forcément d'un appel à l'autre, la **plage d'adresses** qui lui est attribuée change d'une exécution à l'autre. On ne peut donc **pas réutiliser** des adresses spécifiques d'une exécution à l'autre.

> [!pourquoi]
> C'est une protection du système appelée **ASLR** (*Address Space Layout Randomization*) : en plaçant la pile et le reste à des adresses aléatoires, on complique la vie des attaquants. Remarque que l'**écart** entre &a, &b et &c (4 octets, la taille d'un int) reste le même : seule la base change.`
  },
  {
    id: 'ptr-params', type: 'lesson', title: 'Passer l\'adresse pour modifier', skills: ['ptr.params'],
    body: `Rappel du chapitre 3 : les arguments d'une fonction sont **copiés** dans son cadre de pile. Modifier un paramètre ne change que la copie. **Passer un pointeur ne présente rien de spécial** : l'adresse est copiée elle aussi… mais la copie pointe vers **la même zone mémoire** que l'original. En déréférençant, la fonction peut donc modifier une variable **en dehors de son cadre**. Voici l'exemple du cours.`,
    annot: [
      { code: 'void add_ten(int *p) {', expl: 'Le paramètre est un **pointeur** : la fonction recevra une adresse.' },
      { code: '    *p = *p + 10;', expl: 'On lit la valeur à l\'adresse reçue, on ajoute 10 et on la réécrit **au même endroit** : c\'est la variable de l\'appelant qui change.' },
      { code: '}', expl: '' },
      { code: 'int main(void) {', expl: '' },
      { code: '    int green = 5;', expl: 'La variable à modifier (le cours la colorie en vert).' },
      { code: '    add_ten(&green);', expl: 'On passe **l\'adresse** de green. Dans add_ten, `p` est une copie de cette adresse, et `*p` désigne green.', words: [['&green', 'Sans le `&`, on passerait la valeur 5 (un int) là où la fonction attend une adresse : gcc avertit, et le programme plante en écrivant à l\'adresse 5.']] },
      { code: '    printf("%d\\n", green);', expl: 'Affiche **15** : la valeur en dehors de la fonction a bien été modifiée.' },
      { code: '}', expl: '' }
    ],
    after: `## Pourquoi c'est utile

1. **Modifier** les variables de l'appelant (échanger deux variables : exercice 24).
2. **Renvoyer plusieurs résultats** : une fonction n'a qu'un \`return\`, mais elle peut écrire dans autant de variables qu'on lui donne d'adresses.
3. **Éviter de copier** de grosses données (structures, chapitre suivant).

\`\`\`c
void division(int a, int b, int *quotient, int *reste) {
    *quotient = a / b;
    *reste = a % b;
}
/* appel : */  int q, r;  division(17, 5, &q, &r);   /* q = 3, r = 2 */
\`\`\`

> [!retenir]
> C'est exactement le fonctionnement de \`scanf\` : \`scanf("%d", &n)\` lui donne l'adresse de n pour qu'elle y écrive. Et pour une chaîne, \`scanf("%s", mot)\` sans \`&\`, car le nom d'un tableau est **déjà** une adresse (voir plus loin).

> [!examen]
> « Écrire une fonction swap qui échange les valeurs de deux entiers en utilisant des pointeurs » est tombé à l'examen. À connaître par cœur.`,
    tryCode: String.raw`#include <stdio.h>

void add_ten(int *p) {
    *p = *p + 10;
}

void division(int a, int b, int *quotient, int *reste) {
    *quotient = a / b;
    *reste = a % b;
}

int main(void) {
    int green = 5;
    add_ten(&green);
    printf("%d\n", green);
    int q, r;
    division(17, 5, &q, &r);
    printf("17 = 5 * %d + %d\n", q, r);
    return 0;
}
`
  },
  {
    id: 'ptr-predict-params', type: 'predict', title: 'Prédire : valeur ou adresse ?', skills: ['ptr.params', 'fn.functions'],
    code: String.raw`#include <stdio.h>

void f(int a, int *b) {
    a = a + 1;
    *b = *b + 1;
    printf("f : %d %d\n", a, *b);
}

void g(int *p) {
    int local = 50;
    p = &local;
    *p = 0;
}

int main(void)
{
    int x = 10, y = 20;
    f(x, &y);
    printf("main : %d %d\n", x, y);
    f(y, &x);
    printf("main : %d %d\n", x, y);
    g(&x);
    printf("main : %d\n", x);
    return 0;
}
`,
    rows: 5,
    expl: 'Premier appel : a est une copie de x (11 dans f, x reste 10), b pointe sur y (qui devient 21). Deuxième appel : a copie y (22, y reste 21), b pointe sur x (qui devient 11). Dans g, on **change la copie du pointeur** p pour qu\'elle pointe sur local : `*p = 0` modifie local, pas x. x vaut toujours 11.'
  },
  {
    id: 'ptr-tp-ex24', type: 'code', title: 'TP exercice 24 : swap', skills: ['ptr.params'],
    q: `**Exercice 24 du TP** (et exercice 3 de l'examen 1). Écrire une fonction \`swap\` qui échange les valeurs de deux entiers en utilisant des pointeurs. Afficher le contenu des variables avant et après l'appel de la fonction \`swap\`.

Ici, \`main\` lit deux entiers \`a\` et \`b\` au clavier, puis affiche (format du corrigé) :

\`\`\`term
a: 42, b: 12
a: 12, b: 42
\`\`\``,
    starter: String.raw`#include <stdio.h>

// À compléter : la fonction swap

int main()
{
    int a, b;
    scanf("%d %d", &a, &b);
    // À compléter : afficher, échanger, afficher
    return 0;
}
`,
    tests: [{ name: '42 12', stdin: '42 12\n', out: 'a: 42, b: 12\na: 12, b: 42\n' }, { name: '-3 7', stdin: '-3 7\n', out: 'a: -3, b: 7\na: 7, b: -3\n' }, { name: 'égaux', stdin: '5 5\n', out: 'a: 5, b: 5\na: 5, b: 5\n' }],
    noWarnings: true,
    must: [['void\\s+swap\\s*\\(\\s*int\\s*\\*\\s*\\w+\\s*,\\s*int\\s*\\*\\s*\\w+\\s*\\)', 'La fonction doit être `void swap(int *a, int *b)`.'], ['swap\\s*\\(\\s*&\\s*a\\s*,\\s*&\\s*b\\s*\\)', 'Dans main, appelle `swap(&a, &b);` (les adresses).']],
    hints: ['Il faut une variable temporaire, comme pour échanger le contenu de deux verres : `int c = *a;`', 'Puis `*a = *b;` et `*b = c;`.', 'Appel : `swap(&a, &b);` entre les deux printf.'],
    solution: String.raw`#include <stdio.h>

void swap(int *a, int *b) {
    int c = *a;
    *a = *b;
    *b = c;
}

int main()
{
    int a, b;
    scanf("%d %d", &a, &b);
    printf("a: %d, b: %d\n", a, b);
    swap(&a, &b);
    printf("a: %d, b: %d\n", a, b);
    return 0;
}
`,
    solExpl: 'C\'est la solution 23 du prof (avec a et b lus au clavier au lieu de 42 et 12). Dans swap, `a` et `b` sont des **adresses** ; `*a` et `*b` sont les variables de main.'
  },
  {
    id: 'ptr-bug-swap', type: 'bug', title: 'Chasse au bug : l\'échange qui n\'échange rien', skills: ['ptr.params'],
    q: `Ce programme doit trier deux nombres lus au clavier (le plus petit d'abord). Il compile sans aucun avertissement, mais n'échange jamais rien. Corrige-le **en gardant une fonction echanger**.`,
    starter: String.raw`#include <stdio.h>

void echanger(int a, int b) {
    int tmp = a;
    a = b;
    b = tmp;
}

int main(void)
{
    int x, y;
    scanf("%d %d", &x, &y);
    if (x > y) {
        echanger(x, y);
    }
    printf("%d %d\n", x, y);
    return 0;
}
`,
    tests: [{ name: '9 4', stdin: '9 4\n', out: '4 9\n' }, { name: '1 2', stdin: '1 2\n', out: '1 2\n' }],
    noWarnings: true,
    must: [['echanger\\s*\\(\\s*int\\s*\\*', 'Garde la fonction `echanger`, mais avec des pointeurs en paramètres.']],
    hints: ['echanger reçoit des **copies** de x et y : elle échange ses copies, puis elles disparaissent.', 'Paramètres `int *a, int *b`, échange avec `*a` et `*b`, et appel `echanger(&x, &y);`.'],
    solution: String.raw`#include <stdio.h>

void echanger(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void)
{
    int x, y;
    scanf("%d %d", &x, &y);
    if (x > y) {
        echanger(&x, &y);
    }
    printf("%d %d\n", x, y);
    return 0;
}
`
  },
  {
    id: 'ptr-bug-esperluette', type: 'bug', title: 'Chasse au bug : le & oublié', skills: ['ptr.params', 'ptr.basics'],
    q: `Ce programme doit afficher \`13 / 4 = 3 reste 1\`. Exécute-le : il plante (*Segmentation fault*). Lis les avertissements de gcc : ils disent exactement où est le problème.`,
    starter: String.raw`#include <stdio.h>

void division(int a, int b, int *q, int *r) {
    *q = a / b;
    *r = a % b;
}

int main(void)
{
    int quotient = 0, reste = 0;
    division(13, 4, quotient, reste);
    printf("13 / 4 = %d reste %d\n", quotient, reste);
    return 0;
}
`,
    tests: [{ name: 'division', out: '13 / 4 = 3 reste 1\n' }],
    noWarnings: true,
    hints: ['« passing argument 3 of \'division\' makes pointer from integer without a cast » : la fonction attend un `int *` (sous la flèche : le type attendu), tu lui donnes un `int` (le type écrit sous l\'argument).', 'La fonction reçoit la **valeur** 0 et l\'utilise comme adresse : écrire à l\'adresse 0 fait planter. Passe les adresses : `division(13, 4, &quotient, &reste);`'],
    solution: String.raw`#include <stdio.h>

void division(int a, int b, int *q, int *r) {
    *q = a / b;
    *r = a % b;
}

int main(void)
{
    int quotient = 0, reste = 0;
    division(13, 4, &quotient, &reste);
    printf("13 / 4 = %d reste %d\n", quotient, reste);
    return 0;
}
`,
    after: `> [!retenir]
> « makes pointer from integer without a cast » = « tu as donné un nombre là où j'attends une adresse ». C'est presque toujours un \`&\` oublié. Ne laisse **jamais** passer cet avertissement (avec les gcc récents, à partir de la version 14, c'est même devenu une erreur).`
  },
  {
    id: 'ptr-code-minmax', type: 'code', title: 'Renvoyer deux résultats', skills: ['ptr.params', 'arr.basics'],
    q: `Écris la fonction \`void min_max(int tab[], int n, int *min, int *max)\` qui range dans \`*min\` et \`*max\` le plus petit et le plus grand élément des \`n\` premières cases de \`tab\` (n ≥ 1).

Le \`main\` fourni lit n puis n entiers, appelle la fonction et affiche \`min = …, max = …\`.`,
    starter: String.raw`#include <stdio.h>

void min_max(int tab[], int n, int *min, int *max) {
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
    int mini, maxi;
    min_max(t, n, &mini, &maxi);
    printf("min = %d, max = %d\n", mini, maxi);
    return 0;
}
`,
    tests: [{ name: '5 valeurs', stdin: '5\n3 9 -2 7 4\n', out: 'min = -2, max = 9\n' }, { name: 'une valeur', stdin: '1\n42\n', out: 'min = 42, max = 42\n' }, { name: 'négatifs', stdin: '3\n-5 -1 -9\n', out: 'min = -9, max = -1\n' }, { name: 'max au début', stdin: '4\n100 1 2 3\n', out: 'min = 1, max = 100\n' }],
    noWarnings: true,
    hints: ['Commence avec `*min = tab[0];` et `*max = tab[0];` (pas 0 : si tous les nombres sont négatifs, le max serait faux).', 'Puis pour i de 1 à n − 1 : `if (tab[i] < *min) *min = tab[i];` et de même pour le max.'],
    solution: String.raw`#include <stdio.h>

void min_max(int tab[], int n, int *min, int *max) {
    *min = tab[0];
    *max = tab[0];
    for (int i = 1; i < n; i++) {
        if (tab[i] < *min) {
            *min = tab[i];
        }
        if (tab[i] > *max) {
            *max = tab[i];
        }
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
    int mini, maxi;
    min_max(t, n, &mini, &maxi);
    printf("min = %d, max = %d\n", mini, maxi);
    return 0;
}
`
  },
  {
    id: 'ptr-arith', type: 'lesson', title: 'Tableaux, dégradation et arithmétique des pointeurs', skills: ['ptr.arith'],
    body: `## La dégradation (*decay*) en pointeur

Les tableaux passés en arguments de fonctions **ne sont pas copiés** dans le cadre de pile : à la place, il y a une **conversion implicite en pointeur** vers leur première case. C'est très pratique (on ne copie pas toutes les données) et ça explique trois choses :

1. La fonction peut **modifier** le tableau de l'appelant (chapitre 5).
2. \`int tab[]\` en paramètre est du **sucre syntaxique** pour \`int *tab\`. Les deux écritures sont équivalentes.
3. Dans la fonction, \`sizeof(tab)\` donne la taille d'un **pointeur** (8), plus celle du tableau : la longueur doit être passée en argument. gcc prévient : *'sizeof' on array function parameter 'tab' will return size of 'int *'*.

## Les crochets sur un pointeur

Les crochets fonctionnent aussi sur les pointeurs. Le cours propose de lire \`tab[x]\` comme : « donne-moi la donnée à mon adresse, avec un **décalage** de x fois la taille de mon type ». On a l'équivalence :

\`\`\`c
tab[i]   ⟺   *(tab + i)
&tab[i]  ⟺   tab + i
\`\`\`

Le décalage peut même être négatif : \`p[-1]\` est la case juste avant celle pointée par p.

## L'arithmétique des pointeurs

Un pointeur est une adresse (un numéro d'octet), mais **son type compte** : \`p + 1\` n'ajoute pas 1 octet, il avance d'**une case** du type pointé.

| Opération | Résultat |
|---|---|
| \`p + n\` (int \\*p) | l'adresse \`n × sizeof(int)\` octets plus loin |
| \`p++\` | p avance d'une case |
| \`q - p\` (même tableau) | le **nombre de cases** entre les deux (pas d'octets !) |
| \`p < q\`, \`p == q\` | comparaison des positions |

> [!pourquoi]
> Le cours le montre sur un tableau de \`short\` : la différence de deux adresses affichées en hexadécimal fait 8 octets, mais \`&s[1][0] - &s[0][0]\` vaut **4**… des cases de 2 octets. Pour retrouver l'écart en octets, il faut convertir les adresses en entiers : \`(unsigned long)&s[1][0] - (unsigned long)&s[0][0]\` vaut 8.

## Parcourir un tableau avec un pointeur

Plus besoin de l'indice i, mais il faut une **adresse de fin** :

\`\`\`c
void print(short *array, int len) {
    short *end = array + len;         /* len cases plus loin : juste APRÈS la dernière */
    for (; array < end; array++) {    /* pas d'initialisation : array pointe déjà sur la 1re case */
        printf("%d ", *array);
    }
    printf("\\n");
}
\`\`\`

\`array\` est une **copie** (propre au cadre de la fonction) de l'adresse du tableau : l'avancer ne change rien pour l'appelant.

> [!retenir]
> L'indice 0 pour la première case prend tout son sens : \`tab[i]\` est à l'adresse \`tab + i × taille d'une case\`. La première case est à un décalage de **0**.`,
    tryCode: String.raw`#include <stdio.h>

void print_ptr(short *array, int len) {
    short *end = array + len;
    for (; array < end; array++) {
        printf("%d ", *array);
    }
    printf("\n");
}

int main(void)
{
    short s[5] = {10, 20, 30, 40, 50};
    print_ptr(s, 5);
    short *p = s + 1;
    printf("%d %d %d\n", *p, p[2], *(p - 1));
    printf("cases : %td\n", &s[4] - &s[0]);
    printf("octets : %lu\n", (unsigned long)&s[4] - (unsigned long)&s[0]);
    return 0;
}
`
  },
  {
    id: 'ptr-predict-arith', type: 'predict', title: 'Prédire : arithmétique des pointeurs', skills: ['ptr.arith'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int t[6] = {3, 1, 4, 1, 5, 9};
    int *p = t;
    int *q = &t[5];
    printf("%d %d\n", *p, *q);
    p = p + 2;
    printf("%d %d %d\n", *p, p[1], *(p - 1));
    printf("%td\n", q - p);
    q--;
    *q = 0;
    p++;
    printf("%d %d\n", *p, t[4]);
    printf("%d\n", *(t + 5) + t[0]);
    return 0;
}
`,
    rows: 5,
    expl: 'p pointe sur t[0] (3), q sur t[5] (9). `p = p + 2` : p pointe sur t[2] (4) ; `p[1]` est t[3] (1) et `*(p - 1)` est t[1] (1). `q - p` = 5 − 2 = **3 cases**. Puis q recule sur t[4] qui devient 0, et p avance sur t[3] (1). Enfin `*(t + 5)` est t[5] (9), plus t[0] (3) : 12.'
  },
  {
    id: 'ptr-predict-sizeof', type: 'predict', title: 'Prédire : sizeof dans une fonction', skills: ['ptr.arith', 'arr.basics'],
    code: String.raw`#include <stdio.h>

void modifier(int tab[]) {
    tab[1] = 42;
    printf("%zu\n", sizeof(tab));
}

int main(void)
{
    int my_tab[4] = {8, -5, 12, 7};
    printf("%zu\n", sizeof(my_tab));
    modifier(my_tab);
    printf("%d\n", my_tab[1]);
    int *p = my_tab;
    printf("%zu %zu\n", sizeof(p), sizeof(*p));
    return 0;
}
`,
    rows: 4,
    expl: 'Dans main, my_tab est un vrai tableau : 4 × 4 = **16** octets. Dans modifier, le tableau s\'est **dégradé en pointeur** : `sizeof(tab)` vaut **8** (taille d\'une adresse), et gcc l\'avertit. La modification de la case 1 est bien visible dans main (42). Enfin `sizeof(p)` = 8 (un pointeur) et `sizeof(*p)` = 4 (un int). C\'est l\'exercice 4 de l\'examen 1 : « Quelle est la valeur affichée par la fonction ? Justifiez en une phrase. »'
  },
  {
    id: 'ptr-tp-ex25', type: 'code', title: 'TP exercice 25 : doubler avec l\'arithmétique des pointeurs', skills: ['ptr.arith'],
    q: `**Exercice 25 du TP.** Écrire une fonction \`void double_tab(int *tab, int len)\` qui multiplie par 2 chaque élément d'un tableau d'entiers **en utilisant l'arithmétique des pointeurs** : pas de crochets \`[ ]\` dans la fonction !

Le \`main\` fourni lit la taille puis les valeurs, appelle ta fonction et affiche le tableau.`,
    starter: String.raw`#include <stdio.h>

void double_tab(int *tab, int len) {
    // À compléter, sans [ ]
}

int main()
{
    int tab[100];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &tab[i]);
    }
    double_tab(tab, n);
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    return 0;
}
`,
    tests: [{ name: '42 12 5', stdin: '3\n42 12 5\n', out: '84 24 10 \n' }, { name: 'négatifs', stdin: '4\n-1 0 7 -8\n', out: '-2 0 14 -16 \n' }, { name: 'une case', stdin: '1\n21\n', out: '42 \n' }],
    noWarnings: true,
    must: [['double_tab\\s*\\([^)]*\\)\\s*\\{(?:(?!\\n\\})[^\\[])*\\n\\}', 'Pas de crochets dans `double_tab` : utilise un pointeur qui avance (`tab++`) ou `*(tab + i)`.']],
    hints: ['Calcule l\'adresse de fin : `int *end = tab + len;` (juste après la dernière case).', 'Boucle `for (; tab < end; tab++)` et dans la boucle `*tab *= 2;` (ou `*tab = *tab * 2;`).'],
    solution: String.raw`#include <stdio.h>

void double_tab(int *tab, int len) {
    int *end = tab + len;
    for (; tab < end; tab++) {
        *tab *= 2;
    }
}

int main()
{
    int tab[100];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%d", &tab[i]);
    }
    double_tab(tab, n);
    for (int i = 0; i < n; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");
    return 0;
}
`,
    solExpl: 'C\'est la solution 24 du prof. Autre écriture possible : `for (int i = 0; i < len; i++) *(tab + i) *= 2;` (qui est exactement `tab[i] *= 2` déguisé).'
  },
  {
    id: 'ptr-code-crypter', type: 'code', title: 'Parcourir une chaîne avec un pointeur', skills: ['ptr.arith', 'str.char'],
    q: `Écris la fonction \`void rot13(char *s)\` qui chiffre la chaîne **en place** en décalant chaque lettre minuscule de 13 rangs dans l'alphabet (en revenant au début après \`z\` : \`a\`→\`n\`, \`m\`→\`z\`, \`n\`→\`a\`, \`z\`→\`m\`). Les autres caractères ne changent pas.

**Contrainte** (comme à l'exercice 7 de l'examen 1) : utilise l'**arithmétique des pointeurs** pour parcourir et modifier chaque caractère, sans crochets.`,
    starter: String.raw`#include <stdio.h>

void rot13(char *s) {
    // À compléter, sans [ ]
}

int main(void)
{
    char message[100];
    scanf("%99s", message);
    rot13(message);
    printf("%s\n", message);
    return 0;
}
`,
    tests: [{ name: 'bonjour', stdin: 'bonjour\n', out: 'obawbhe\n' }, { name: 'bornes', stdin: 'amnz\n', out: 'nzam\n' }, { name: 'autres caractères', stdin: 'C3-po!\n', out: 'C3-cb!\n' }, { name: 'deux fois = identité', stdin: 'obawbhe\n', out: 'bonjour\n' }],
    noWarnings: true,
    must: [['rot13\\s*\\([^)]*\\)\\s*\\{(?:(?!\\n\\})[^\\[])*\\n\\}', 'Pas de crochets dans `rot13` : avance un pointeur (`s++`) et utilise `*s`.']],
    hints: ['Boucle : `for (; *s != \'\\0\'; s++)` — on s\'arrête sur le caractère nul.', 'Pour une minuscule : son rang est `*s - \'a\'` (0 à 25). Nouveau rang : `(*s - \'a\' + 13) % 26`. Nouvelle lettre : `\'a\' + nouveau rang`.'],
    solution: String.raw`#include <stdio.h>

void rot13(char *s) {
    for (; *s != '\0'; s++) {
        if (*s >= 'a' && *s <= 'z') {
            *s = 'a' + (*s - 'a' + 13) % 26;
        }
    }
}

int main(void)
{
    char message[100];
    scanf("%99s", message);
    rot13(message);
    printf("%s\n", message);
    return 0;
}
`
  },
  {
    id: 'ptr-tp-ex23', type: 'code', title: 'TP exercice 23 : memcpy et concat', skills: ['ptr.arith', 'str.lib'],
    q: `**Exercice 23 du TP.** Recoder la fonction \`memcpy\`, puis l'utiliser pour créer une fonction \`concat\` qui concatène une chaîne à la suite d'une autre. **Attention aux conditions nécessaires et aux cas d'erreur.**

1. \`void my_memcpy(void *dst, void *src, size_t len)\` copie \`len\` octets de \`src\` vers \`dst\`. Un \`void *\` est une adresse « sans type » : on ne peut pas le déréférencer, il faut d'abord le ranger dans un \`char *\` (un octet à la fois).
2. \`int concat(char *res, size_t taille, char *s1, char *s2)\` écrit dans \`res\` (un tableau de \`taille\` octets) la chaîne s1 suivie de s2, **avec son \`'\\0'\`**, en utilisant \`my_memcpy\`. Elle renvoie 0 si tout va bien, et -1 **sans rien écrire** si le résultat ne tient pas dans \`taille\` octets.

Le \`main\` fourni lit deux mots et utilise un tableau \`res\` de 16 octets.`,
    starter: String.raw`#include <stdio.h>
#include <string.h>

void my_memcpy(void *dst, void *src, size_t len) {
    // À compléter
}

int concat(char *res, size_t taille, char *s1, char *s2) {
    // À compléter (avec my_memcpy)
}

` + CONCAT_MAIN,
    tests: [
      { name: 'hello World!', stdin: 'hello World!\n', out: 'resultat : helloWorld!\n' },
      { name: 'tout juste (15 lettres)', stdin: 'abcdefgh ijklmno\n', out: 'resultat : abcdefghijklmno\n' },
      { name: 'trop long (16 lettres)', stdin: 'abcdefgh ijklmnop\n', out: 'erreur : resultat trop long\n' },
      { name: 'un seul caractère', stdin: 'a b\n', out: 'resultat : ab\n' }
    ],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\b(?:memcpy|strcpy|strcat|strncpy|strncat)\\s*\\()', 'Pas de `memcpy`, `strcpy` ni `strcat` : utilise ta fonction `my_memcpy`.'], ['concat[\\s\\S]*my_memcpy\\s*\\(', '`concat` doit utiliser `my_memcpy`.']],
    hints: ['my_memcpy : `char *d = dst; char *s = src;` puis copie `len` octets : `for (size_t i = 0; i < len; i++) d[i] = s[i];` (ou avec un pointeur de fin, comme le prof).', 'concat : calcule `l1 = strlen(s1)` et `l2 = strlen(s2)`. Il faut `l1 + l2 + 1` octets (le `\'\\0\'` !). Si c\'est plus que `taille` : `return -1;`.', 'Puis `my_memcpy(res, s1, l1);` et `my_memcpy(res + l1, s2, l2 + 1);` (le + 1 copie aussi le `\'\\0\'` de s2).'],
    solution: String.raw`#include <stdio.h>
#include <string.h>

void my_memcpy(void *dst, void *src, size_t len) {
    char *d = dst, *s = src;
    char *end = d + len;
    for (; d < end; d++, s++) {
        *d = *s;
    }
}

int concat(char *res, size_t taille, char *s1, char *s2) {
    size_t l1 = strlen(s1);
    size_t l2 = strlen(s2);
    if (l1 + l2 + 1 > taille) {
        return -1;
    }
    my_memcpy(res, s1, l1);
    my_memcpy(res + l1, s2, l2 + 1);
    return 0;
}

` + CONCAT_MAIN,
    solExpl: '`my_memcpy` est celle du corrigé du prof (solution 22). Le piège principal de concat est la place du `\'\\0\'` : la chaîne finale occupe `l1 + l2 + 1` octets. Le test « tout juste » (8 + 7 = 15 lettres, 16 octets avec le `\'\\0\'`) vérifie que tu ne refuses pas un résultat qui tient pile ; le suivant (16 lettres) qu\'on refuse bien un débordement.'
  },
  {
    id: 'ptr-bug-memcpy', type: 'bug', title: 'Chasse au bug : la démonstration du prof', skills: ['ptr.arith', 'str.basics'],
    q: `Voici (presque mot pour mot) le corrigé de l'exercice 23 du prof. La fonction \`f1\` remplit un grand tableau d'étoiles, puis \`f2\` copie "hello " et "World!" dans \`arr\` avec \`my_memcpy\`. Exécute : des étoiles apparaissent après \`hello World!\`. Pourquoi ? Corrige \`f2\` (ne touche pas à \`f1\`) pour afficher :

\`\`\`term
f1 : *
6
hello World!
\`\`\``,
    starter: MEMCPY_DEMO,
    tests: [{ name: 'démonstration', out: 'f1 : *\n6\nhello World!\n' }],
    hints: ['`arr` n\'est pas initialisé : il occupe la zone de pile qu\'utilisait le tableau de f1 juste avant… pleine d\'étoiles. Que manque-t-il à la fin de la chaîne copiée ?', 'Le `\'\\0\'` final n\'est jamais copié : `strlen(s2)` ne le compte pas. Copie `strlen(s2) + 1` octets lors de la deuxième copie (le prof l\'indique en commentaire dans son corrigé).'],
    solution: MEMCPY_DEMO.replace('my_memcpy(arr + strlen(s1), s2, strlen(s2));', 'my_memcpy(arr + strlen(s1), s2, strlen(s2) + 1);'),
    after: `> [!pourquoi]
> C'est une démonstration volontaire du prof : f1 « salit » la pile avec des \`'*'\`, et comme f2 est appelée juste après, son tableau \`arr\` réutilise ces octets. Sans \`'\\0'\`, printf continue à lire jusqu'au premier octet nul rencontré. Avec un tableau qui contiendrait par chance des 0, le bug serait **invisible**… jusqu'au jour où il ne l'est plus.`
  },
  {
    id: 'ptr-dangers', type: 'lesson', title: 'Les pointeurs dangereux', skills: ['ptr.basics'],
    body: `Un pointeur qui ne contient pas une adresse valide est une bombe : le déréférencer est un **comportement indéfini**. Le plus souvent : *Segmentation fault* (le système arrête le programme qui accède à une zone mémoire interdite). Parfois… rien de visible, et c'est encore pire.

## 1. Le pointeur non initialisé

\`\`\`c
int *ptr;
*ptr = 10;      /* ptr contient une adresse au hasard : on écrit n'importe où */
\`\`\`

C'est l'exercice 10 de l'examen 1 : « La légende raconte que ce code peut déclencher une erreur à la ligne 6. Pourquoi ? » → \`ptr\` n'est pas initialisé, il contient une valeur indéterminée (ce qui traînait dans la pile) ; écrire à cette adresse peut provoquer une erreur de segmentation (ou corrompre une autre variable). gcc prévient : *'ptr' is used uninitialized*.

## 2. Le pointeur NULL

\`NULL\` signifie « ne pointe sur rien ». Le déréférencer provoque toujours une *Segmentation fault*. C'est une bonne valeur d'initialisation : on peut **tester** \`if (p != NULL)\` avant de s'en servir.

## 3. L'adresse d'une variable locale renvoyée

\`\`\`c
int *creer(int v) {
    int x = v;
    return &x;      /* x est détruite à la sortie de la fonction ! */
}
\`\`\`

Le cadre de pile de \`creer\` disparaît au \`return\` : l'adresse renvoyée ne désigne plus rien de valide (*dangling pointer*, pointeur pendant). gcc avertit (*function returns address of local variable*) et, pour limiter les dégâts, **renvoie carrément NULL** à la place. Pour créer une donnée qui survit à la fonction, il faudra \`malloc\` (chapitre 10).

## 4. Sortir du tableau

\`p + n\` au-delà de la fin du tableau, puis \`*p\` : on lit ou écrit chez le voisin (chapitre 5, en pire).

> [!retenir]
> Avant chaque \`*p\`, demande-toi : **sur quoi pointe p à ce moment-là ?** Une variable vivante, une case du tableau, un bloc alloué. Si tu ne sais pas répondre, c'est un bug.`,
    tryCode: String.raw`#include <stdio.h>

int *creer(int v) {
    int x = v;
    return &x;
}

int main(void)
{
    int *p = creer(5);
    printf("adresse renvoyee : %p\n", (void *)p);
    printf("valeur : %d\n", *p);
    return 0;
}
`
  },
  {
    id: 'ptr-qcm-dangers', type: 'qcm', title: 'Pointeur valide ou pas ?', skills: ['ptr.basics', 'ptr.params'],
    q: 'Dans lesquels de ces programmes `*p` (à la dernière ligne) est-il **valide** ?',
    choices: [
      { t: '`int *p; *p = 3;`', why: 'p n\'est pas initialisé : il pointe n\'importe où.' },
      { t: '`int t[3] = {0}; int *p = t + 2; *p = 3;`', ok: true, why: 't + 2 est l\'adresse de t[2], la dernière case : valide.' },
      { t: '`int t[3] = {0}; int *p = t + 3; *p = 3;`', why: 't + 3 est juste **après** la fin du tableau. L\'adresse peut servir de borne de fin (comme `end`), mais on n\'a pas le droit de la déréférencer.' },
      { t: '`int *p = NULL; *p = 3;`', why: 'Déréférencer NULL : Segmentation fault garantie.' },
      { t: '`int x; int *p = &x; *p = 3;`', ok: true, why: 'p pointe sur x, qui existe : on initialise x à 3 à travers p.' }
    ]
  },
  {
    id: 'ptr-pp', type: 'lesson', title: 'Pointeurs de pointeurs', skills: ['ptr.basics', 'ptr.params'],
    body: `Un pointeur est une variable : il a donc lui aussi une **adresse**, qu'on peut ranger dans… un pointeur de pointeur, de type \`int **\`.`,
    annot: [
      { code: 'int sensor1 = 42;', expl: 'Une variable entière.' },
      { code: 'int *ptr1 = &sensor1;', expl: 'Un pointeur vers sensor1.' },
      { code: 'int **pp = &ptr1;', expl: '`pp` contient l\'adresse de **ptr1**.', words: [['int **', 'Pointeur vers un `int *`. Chaque étoile est un niveau de « flèche ».']] },
      { code: 'printf("%d\\n", **pp);', expl: '`*pp` est ptr1 (une adresse), et `**pp` est `*ptr1`, c\'est-à-dire sensor1 : **42**.' },
      { code: 'int sensor2 = 100;', expl: '' },
      { code: '*pp = &sensor2;', expl: 'On modifie **ptr1** à travers pp : ptr1 pointe maintenant sur sensor2.' },
      { code: 'printf("%d\\n", *ptr1);', expl: 'Affiche **100**.' }
    ],
    after: `## À quoi ça sert ?

Exactement à la même chose qu'un \`int *\` pour un \`int\` : pour qu'une fonction puisse **modifier un pointeur** de l'appelant, il faut lui passer **l'adresse du pointeur**. C'est l'exercice 27 (échanger deux pointeurs) et ce sera indispensable pour les listes chaînées (modifier la tête de liste).

| Je veux modifier… | je passe… | le paramètre est… |
|---|---|---|
| un \`int\` | \`&n\` | \`int *\` |
| un \`int *\` | \`&p\` | \`int **\` |
| un tableau (ses cases) | \`tab\` | \`int *\` (ou \`int tab[]\`) |

> [!attention]
> \`argv\` (\`char *argv[]\`) est aussi un \`char **\` : un tableau de chaînes, donc un pointeur vers des \`char *\`.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int sensor1 = 42;
    int *ptr1 = &sensor1;
    int **pp = &ptr1;
    printf("%d\n", **pp);
    int sensor2 = 100;
    *pp = &sensor2;
    printf("%d\n", *ptr1);
    return 0;
}
`
  },
  {
    id: 'ptr-predict-pp', type: 'predict', title: 'Prédire : deux niveaux d\'étoiles', skills: ['ptr.basics'],
    code: String.raw`#include <stdio.h>

void raz(int **pp) {
    **pp = 0;
    *pp = NULL;
}

int main(void)
{
    int a = 1, b = 2;
    int *p = &a;
    int **pp = &p;
    **pp = 10;
    *pp = &b;
    *p = *p + a;
    printf("%d %d\n", a, b);
    raz(&p);
    printf("%d %d %d\n", a, b, p == NULL);
    return 0;
}
`,
    rows: 2,
    expl: '`**pp = 10` : pp → p → a, donc a = 10. `*pp = &b` : p pointe maintenant sur b. `*p = *p + a` : b = 2 + 10 = 12 → `10 12`. Dans raz, `**pp = 0` met à 0 la variable pointée par p (b), et `*pp = NULL` modifie **p lui-même** (dans main !) : `10 0 1`.'
  },
  {
    id: 'ptr-tp-ex27', type: 'code', title: 'TP exercice 27 : échanger deux pointeurs', skills: ['ptr.params', 'ptr.basics'],
    q: `**Exercice 27 du TP.** Écrire une fonction qui échange deux pointeurs vers des entiers, en utilisant des pointeurs de pointeurs.

- Dans \`main\` : déclarez deux variables entières \`sensor1\` et \`sensor2\` valant **42** et **100**, et deux pointeurs \`ptr1\` et \`ptr2\` qui pointent respectivement vers elles.
- Affichez les adresses contenues dans ptr1 et ptr2, ainsi que les valeurs pointées, avant l'échange.
- Écrivez une fonction \`void swap_pointers(int **a, int **b)\` qui échange les pointeurs qu'ils contiennent, et utilisez-la pour échanger ptr1 et ptr2.
- Affichez à nouveau les adresses et valeurs pointées, puis les valeurs de sensor1 et sensor2.

Format attendu (les adresses changent à chaque exécution) :

\`\`\`term
ptr1 = 0x7ffd27d8a2f0 -> 42, ptr2 = 0x7ffd27d8a2f4 -> 100
ptr1 = 0x7ffd27d8a2f4 -> 100, ptr2 = 0x7ffd27d8a2f0 -> 42
sensor1 = 42, sensor2 = 100
\`\`\``,
    starter: String.raw`#include <stdio.h>

// À compléter : swap_pointers

int main()
{
    // À compléter
    return 0;
}
`,
    tests: [{ name: 'échange des pointeurs', outRe: SWAPPP_RE }],
    noWarnings: true,
    must: [['void\\s+swap_pointers\\s*\\(\\s*int\\s*\\*\\s*\\*\\s*\\w+\\s*,\\s*int\\s*\\*\\s*\\*\\s*\\w+\\s*\\)', 'La fonction doit être `void swap_pointers(int **a, int **b)`.'], ['swap_pointers\\s*\\(\\s*&\\s*ptr1\\s*,\\s*&\\s*ptr2\\s*\\)', 'Appelle `swap_pointers(&ptr1, &ptr2);`.']],
    hints: ['Même schéma que swap, avec un niveau d\'étoile de plus : `int *tmp = *a; *a = *b; *b = tmp;`', 'L\'affichage : `printf("ptr1 = %p -> %d, ptr2 = %p -> %d\\n", (void *)ptr1, *ptr1, (void *)ptr2, *ptr2);`', 'sensor1 et sensor2 ne changent pas : seuls les pointeurs ont été échangés.'],
    solution: String.raw`#include <stdio.h>

void swap_pointers(int **a, int **b) {
    int *tmp = *a;
    *a = *b;
    *b = tmp;
}

int main()
{
    int sensor1 = 42;
    int sensor2 = 100;
    int *ptr1 = &sensor1;
    int *ptr2 = &sensor2;
    printf("ptr1 = %p -> %d, ptr2 = %p -> %d\n", (void *)ptr1, *ptr1, (void *)ptr2, *ptr2);
    swap_pointers(&ptr1, &ptr2);
    printf("ptr1 = %p -> %d, ptr2 = %p -> %d\n", (void *)ptr1, *ptr1, (void *)ptr2, *ptr2);
    printf("sensor1 = %d, sensor2 = %d\n", sensor1, sensor2);
    return 0;
}
`,
    solExpl: `C'est la solution 26 du prof, avec un affichage un peu différent (le sien : \`"*a_ptr : %d (@ %p) *b_ptr : %d (@ %p)\\n"\`). Le test vérifie que les adresses ont bien été **échangées** (la première adresse de la ligne 1 doit réapparaître en seconde position à la ligne 2), et que sensor1 et sensor2 n'ont **pas** changé.`
  },
  {
    id: 'ptr-qcm-types', type: 'qcm', title: 'Quel type pour quel appel ?', skills: ['ptr.params', 'ptr.arith'],
    q: 'On a `int n; int t[10]; int *p = &n; char mot[20];`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`scanf("%d", &n)` et `scanf("%d", p)` font la même chose.', ok: true, why: 'p contient déjà l\'adresse de n : pas de & devant p.' },
      { t: '`scanf("%19s", &mot)` est la bonne écriture.', why: '`mot` se dégrade déjà en adresse de la première case (`char *`). `&mot` est de type `char (*)[20]` : gcc avertit.' },
      { t: 'Pour qu\'une fonction modifie p (le faire pointer ailleurs), elle doit recevoir `&p`, de type `int **`.', ok: true, why: 'Pour modifier une variable, on passe son adresse ; p est de type `int *`, son adresse est de type `int **`.' },
      { t: '`t + 3` et `&t[3]` sont la même adresse.', ok: true, why: 'C\'est la définition des crochets : `t[3]` ⟺ `*(t + 3)`.' },
      { t: '`t++` fait avancer le tableau t d\'une case.', why: 'Un tableau n\'est pas un pointeur modifiable : `t++` est une erreur. Il faut un pointeur : `int *q = t; q++;`' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.pointeurs = `## Bases

\`\`\`c
int x = 42;
int *p = &x;      /* p contient l'adresse de x */
*p = 10;          /* x vaut 10 */
p = &y;           /* p pointe ailleurs */
printf("%p\\n", (void *)p);
\`\`\`

- \`*\` dans une **déclaration** : « pointeur vers ». Dans une **expression** : « valeur pointée ».
- \`&x\` : adresse de x. \`int* a, b;\` → **b est un int**.
- Pointeur = 8 octets (64 bits). \`NULL\` = ne pointe sur rien.
- Les adresses changent à chaque exécution (ASLR) : jamais réutiliser une adresse affichée.

## Passage par adresse

\`\`\`c
void swap(int *a, int *b) { int c = *a; *a = *b; *b = c; }
swap(&x, &y);
void division(int a, int b, int *q, int *r);   /* plusieurs « résultats » */
\`\`\`

« makes pointer from integer without a cast » = un \`&\` oublié.

## Tableaux et arithmétique

- Un tableau passé à une fonction **se dégrade** en pointeur vers sa 1re case. \`int tab[]\` ⟺ \`int *tab\`. Dans la fonction, \`sizeof(tab)\` = 8.
- \`tab[i]\` ⟺ \`*(tab + i)\` ; \`&tab[i]\` ⟺ \`tab + i\`.
- \`p + n\` avance de n **cases** (n × sizeof(type) octets). \`q - p\` = nombre de **cases**.

\`\`\`c
int *end = tab + len;
for (; tab < end; tab++) { *tab *= 2; }
for (; *s != '\\0'; s++) { ... }          /* chaîne */
\`\`\`

## void * et memcpy

\`\`\`c
void my_memcpy(void *dst, void *src, size_t len) {
    char *d = dst, *s = src;               /* void * : pas de déréférencement direct */
    for (size_t i = 0; i < len; i++) d[i] = s[i];
}
\`\`\`

Copier une chaîne : \`strlen(s) + 1\` octets (le \`'\\0'\`).

## Pointeurs de pointeurs

\`\`\`c
void swap_pointers(int **a, int **b) { int *t = *a; *a = *b; *b = t; }
swap_pointers(&ptr1, &ptr2);
\`\`\`

## Dangers

- Non initialisé (\`int *p; *p = 1;\`), \`NULL\`, hors du tableau → *Segmentation fault* ou pire.
- \`return &locale;\` → pointeur pendant (gcc renvoie NULL). Utiliser malloc.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
