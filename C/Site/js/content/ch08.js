/* Révisions C : chapitre 8 — Structures (TP, partie 5 : exercices 26, 28, 29 ;
   annale exam_C_1 : structure demo, compléter struct1/struct2). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'structures');

const CHAR_DEF = String.raw`struct character {
    char name[50];
    unsigned int level;
    unsigned int health;
};

void print_character(struct character c) {
    printf("Name: %s\n", c.name);
    printf("Level: %u\n", c.level);
    printf("Health: %u\n", c.health);
}
`;
const CHAR28_MAIN = String.raw`int main()
{
    struct character hero = { .level = 1, .name = "Hero", .health = 100 };
    print_character(hero);
    level_up_by_value(hero);
    heal_by_address(&hero);
    printf("-- Final --\n");
    print_character(hero);
    return 0;
}
`;
const CHAR28_OUT = `Name: Hero
Level: 1
Health: 100
-- level_up_by_value --
Name: Hero
Level: 2
Health: 100
-- heal_by_address --
Name: Hero
Level: 1
Health: 120
-- Final --
Name: Hero
Level: 1
Health: 120
`;

const RECT_MAIN = String.raw`int main()
{
    struct Rectangle r = { .top_left = {20, 50}, .bottom_right = {25, 40} };
    printf("aire avant : %.2f\n", compute_area(r));
    scale_rectangle(&r, 2);
    printf("aire après : %.2f\n", compute_area(r));

    struct Rectangle carre = { .top_left = {-1.5, 1.5}, .bottom_right = {1.5, -1.5} };
    printf("aire avant : %.2f\n", compute_area(carre));
    scale_rectangle(&carre, 0.5);
    printf("aire après : %.2f\n", compute_area(carre));
    return 0;
}
`;

const MYST_MAIN = String.raw`int main(void)
{
    struct struct1 s1 = { .a = 10, .b = 5, .name = "Ada" };
    struct struct2 s2;
    long counter = 100;

    fonction_mystere(s1, &counter, &s2);
    printf("counter = %ld, s2.c = %ld, s2.d = %c\n", counter, (long) s2.c, s2.d);
    return 0;
}
`;
const MYST_FN = String.raw`<???> fonction_mystere(<???>, <???>, <???>) {
    printf("s1.a = %ld, s1.name = %s\n", s1.a, s1.name);
    printf("counter = %ld\n", *counter);
    *counter += s1.b;
    s2->c = s1.a - 3;
    s2->d = 'k';
    return EXIT_SUCCESS;
}
`;

ch.intro = `Une **structure** regroupe sous un seul nom plusieurs variables de types **différents** (les **champs**) : le nom, le niveau et les points de vie d'un personnage, les coordonnées d'un point… C'est l'outil pour représenter des « objets » en C, et la base des listes chaînées. On verra la syntaxe (\`.\`, \`->\`, \`typedef\`), le passage d'une structure à une fonction **par valeur** (copie) ou **par adresse**, et ce que ça coûte sur la pile. TP partie 5 : exercices 26, 28, 29.`;

ch.items = [
  {
    id: 'struct-intro', type: 'lesson', title: 'Définir et utiliser une structure', skills: ['struct.basics'],
    body: `On définit d'abord un **nouveau type** (le « modèle »), en général en haut du fichier, puis on déclare des variables de ce type.`,
    annot: [
      { code: 'struct point {', expl: 'Début de la définition du type `struct point`.',
        words: [['struct', 'Mot-clé qui introduit une structure.'], ['point', 'L\'**étiquette** de la structure. Le nom complet du type est `struct point` (les deux mots).']] },
      { code: '    double x;', expl: 'Un **champ** (ou membre) : chaque variable de type `struct point` contiendra un `double` nommé `x`…' },
      { code: '    double y;', expl: '… et un `double` nommé `y`. Les champs peuvent être de types différents (int, char[50], double, pointeurs, autres structures…).' },
      { code: '};', expl: 'Fin de la définition. **Le point-virgule est obligatoire** : l\'oublier donne une erreur souvent incompréhensible à la ligne suivante. Aucune variable n\'existe encore : on a seulement décrit un type.' },
      { code: 'struct point a = {1.5, -2.0};', expl: 'Déclare une variable `a` de type `struct point`, initialisée **dans l\'ordre des champs** : x = 1.5, y = −2.0.' },
      { code: 'struct point b = { .y = 4.0, .x = 3.0 };', expl: 'Initialisation **désignée** : on nomme les champs (dans n\'importe quel ordre). Les champs oubliés sont mis à 0.' },
      { code: 'a.x = a.x + b.x;', expl: 'On accède à un champ avec le **point** : `a.x` s\'utilise comme une variable `double` ordinaire.',
        words: [['a.x', '« le champ x de la variable a ». On peut le lire, l\'affecter, passer son adresse à scanf (`&a.x`)…']] },
      { code: 'printf("(%.1f, %.1f)\\n", a.x, a.y);', expl: 'Affiche `(4.5, -2.0)`. Pas de format pour afficher une structure d\'un coup : on affiche champ par champ.' }
    ],
    after: `## Ce qu'on peut faire avec une structure entière

| Opération | Possible ? |
|---|---|
| \`b = a;\` | **oui** : copie **tous** les champs (même un tableau \`char name[50]\` à l'intérieur !) |
| passer à une fonction, \`return\` | **oui** (par copie) |
| \`a == b\` | **non** : erreur « invalid operands to binary == ». Comparer champ par champ. |
| \`printf("%?", a)\` | **non** : champ par champ |
| \`a = {1, 2};\` après la déclaration | **non** (accolades réservées à l'initialisation) ; \`a = (struct point){1, 2};\` est permis |

## En mémoire

Les champs sont rangés **dans l'ordre**, les uns après les autres. Le compilateur peut ajouter des octets de **remplissage** (*padding*) pour aligner chaque champ : \`struct { char c; int i; }\` fait **8** octets, pas 5 (3 octets perdus après \`c\` pour que \`i\` soit à une adresse multiple de 4). D'où la règle : \`sizeof(struct …)\` ≥ somme des tailles des champs.

> [!examen]
> Écris toujours \`struct point\` en entier dans les déclarations et les paramètres (\`void f(struct point p)\`), sauf si tu as défini un raccourci avec \`typedef\` (plus loin).`,
    tryCode: String.raw`#include <stdio.h>

struct point {
    double x;
    double y;
};

int main(void)
{
    struct point a = {1.5, -2.0};
    struct point b = { .y = 4.0, .x = 3.0 };
    a.x = a.x + b.x;
    printf("(%.1f, %.1f)\n", a.x, a.y);
    struct point c = a;
    c.y = 0;
    printf("(%.1f, %.1f) (%.1f, %.1f)\n", a.x, a.y, c.x, c.y);
    printf("%zu\n", sizeof(struct point));
    return 0;
}
`
  },
  {
    id: 'struct-qcm-syntaxe', type: 'qcm', title: 'Syntaxe des structures', skills: ['struct.basics'],
    q: 'Avec la définition `struct point { int x; int y; };`, quelles instructions sont correctes ?',
    choices: [
      { t: '`point p = {1, 2};`', why: 'Sans `typedef`, le nom du type est `struct point` : gcc répond « unknown type name ‘point’ ».' },
      { t: '`struct point p = {1, 2};`', ok: true, why: 'Initialisation dans l\'ordre des champs : x = 1, y = 2.' },
      { t: '`struct point q = p; q.x = 5;` (ne modifie pas p)', ok: true, why: 'L\'affectation **copie** la structure : `q` est une variable indépendante.' },
      { t: '`if (p == q) { … }`', why: 'Erreur de compilation : `==` n\'est pas défini sur les structures. Il faut `p.x == q.x && p.y == q.y`.' },
      { t: '`scanf("%d", &p.x);`', ok: true, why: '`&p.x` est l\'adresse du champ x (le `.` est prioritaire sur `&`).' }
    ]
  },
  {
    id: 'struct-predict-copie', type: 'predict', title: 'Prédire : copies de structures', skills: ['struct.basics'],
    code: String.raw`#include <stdio.h>
#include <string.h>

struct joueur {
    char nom[20];
    int score;
};

int main(void)
{
    struct joueur a = {"Ada", 10};
    struct joueur b = a;
    b.score += 5;
    strcpy(b.nom, "Bob");
    printf("%s %d / %s %d\n", a.nom, a.score, b.nom, b.score);
    struct joueur t[2] = { {"Eve", 3}, { .score = 7 } };
    t[0] = a;
    t[0].nom[0] = 'E';
    printf("%s %d / [%s] %d\n", t[0].nom, t[0].score, t[1].nom, t[1].score);
    printf("%s\n", a.nom);
    return 0;
}
`,
    rows: 3,
    expl: '`b = a` copie **tous** les champs, y compris le tableau `nom` : modifier `b` (score et nom) ne touche pas `a`. D\'où `Ada 10 / Bob 15`. `t[0] = a` écrase `{"Eve", 3}` par une **autre** copie de `a` : on change sa première lettre → `Eda` ; `t[1]` n\'a que `score` = 7, son `nom` est rempli de zéros → chaîne vide `[]`. Enfin `a.nom` est toujours `Ada`.'
  },
  {
    id: 'struct-tp-ex26', type: 'code', title: 'TP exercice 26 : la structure character', skills: ['struct.basics', 'fn.functions'],
    q: `**Exercice 26 du TP.**

- Déclarez une structure nommée \`character\` contenant :
  - un champ \`name\` (tableau de 50 \`char\` pour le nom) ;
  - un champ \`level\` (entier pour le niveau) ;
  - un champ \`health\` (entier pour les points de vie).
- Dans la fonction \`main\`, déclarez et initialisez une variable de type \`character\` avec : nom \`"Hero"\`, niveau 1, points de vie 100.
- Écrivez la fonction \`print_character\` qui prend un \`character\` en paramètre et affiche ses informations sous la forme :

\`\`\`
Name: Hero
Level: 1
Health: 100
\`\`\`

- Appelez la fonction dans \`main\`.`,
    starter: String.raw`#include <stdio.h>

int main()
{

    return 0;
}
`,
    tests: [{ name: 'affichage', out: 'Name: Hero\nLevel: 1\nHealth: 100\n' }],
    noWarnings: true,
    must: [['struct\\s+character\\s*\\{', 'Déclare la structure `struct character { … };`.'], ['char\\s+name\\s*\\[\\s*50\\s*\\]', 'Le champ `name` est un tableau de 50 `char`.'], ['print_character\\s*\\(\\s*struct\\s+character\\s+\\w+\\s*\\)', 'La fonction `print_character` prend un `struct character` en paramètre.']],
    hints: ['La structure : `struct character { char name[50]; int level; int health; };` (avant les fonctions).', 'Dans main : `struct character hero = {"Hero", 1, 100};` puis `print_character(hero);`.', 'La fonction : `void print_character(struct character c) { printf("Name: %s\\n", c.name); … }`'],
    solution: String.raw`#include <stdio.h>

` + CHAR_DEF + String.raw`
int main()
{
    struct character hero = { .level = 1, .name = "Hero", .health = 100 };
    print_character(hero);
    return 0;
}
`,
    solExpl: 'C\'est la solution du prof (solution 25) : il choisit `unsigned int` pour le niveau et les points de vie (ils ne sont jamais négatifs), d\'où le format `%u`. Il initialise avec des désignateurs (`.level = 1, …`) ; la forme `{ "Hero", 1, 100 }` (dans l\'ordre des champs) est équivalente.'
  },
  {
    id: 'struct-ptr', type: 'lesson', title: 'Structures et fonctions : par valeur, par adresse, ->', skills: ['struct.basics', 'ptr.params'],
    body: `Comme toute variable, une structure passée à une fonction est **copiée** (tous ses octets) dans le paramètre. Pour qu'une fonction **modifie** la structure de l'appelant, on lui passe son **adresse**.`,
    annot: [
      { code: 'void soigner(struct character *c, int pv) {', expl: 'Le paramètre est un **pointeur** sur une structure : 8 octets copiés, quelle que soit la taille de la structure.' },
      { code: '    (*c).health += pv;', expl: '`*c` est la structure de l\'appelant, et `.health` son champ. Les parenthèses sont **obligatoires** : `*c.health` se lirait `*(c.health)`.' },
      { code: '    c->health += pv;', expl: 'Exactement la même chose, en plus lisible : la **flèche** `->` combine `*` et `.`.',
        words: [['c->health', '« le champ health de la structure pointée par c ». `p->champ` ≡ `(*p).champ`. On utilise `.` sur une structure, `->` sur un **pointeur** de structure.']] },
      { code: '}', expl: '' },
      { code: 'soigner(&hero, 20);', expl: 'À l\'appel : l\'adresse de la structure, avec `&`.' }
    ],
    after: `## Le choix

| | Par valeur : \`f(struct character c)\` | Par adresse : \`f(struct character *c)\` |
|---|---|---|
| Appel | \`f(hero)\` | \`f(&hero)\` |
| Accès aux champs | \`c.level\` | \`c->level\` |
| Modifie l'original ? | **non** (copie) | **oui** |
| Copié sur la pile | \`sizeof(struct character)\` octets | 8 octets (une adresse) |

> [!astuce]
> Même pour une fonction qui ne modifie rien (affichage), passer l'adresse évite de copier une grosse structure. On peut alors écrire \`const struct character *c\` pour promettre de ne pas la modifier.

> [!attention]
> Utiliser \`.\` sur un pointeur donne l'erreur « ‘c’ is a pointer; did you mean to use '->'? ». L'inverse (\`->\` sur une structure) : « invalid type argument of '->' ». Le compilateur te dit lequel utiliser !`,
    tryCode: String.raw`#include <stdio.h>

struct character {
    char name[50];
    unsigned int level;
    unsigned int health;
};

void soigner_copie(struct character c, int pv) {
    c.health += pv;
}

void soigner(struct character *c, int pv) {
    c->health += pv;
}

int main(void)
{
    struct character hero = {"Hero", 1, 100};
    soigner_copie(hero, 20);
    printf("%u\n", hero.health);
    soigner(&hero, 20);
    printf("%u\n", hero.health);
    printf("%zu %zu\n", sizeof(hero), sizeof(&hero));
    return 0;
}
`
  },
  {
    id: 'struct-predict-ptr', type: 'predict', title: 'Prédire : point, flèche et copies', skills: ['struct.basics', 'ptr.params'],
    code: String.raw`#include <stdio.h>

struct compteur {
    int n;
    int pas;
};

void avance(struct compteur c) {
    c.n += c.pas;
}

void avance2(struct compteur *c) {
    c->n += c->pas;
    c->pas *= 2;
}

struct compteur double_pas(struct compteur c) {
    c.pas *= 2;
    return c;
}

int main(void)
{
    struct compteur a = {0, 3};
    avance(a);
    printf("%d %d\n", a.n, a.pas);
    avance2(&a);
    avance2(&a);
    printf("%d %d\n", a.n, a.pas);
    struct compteur b = double_pas(a);
    struct compteur *p = &b;
    p->n = -1;
    printf("%d %d %d %d\n", a.n, a.pas, b.n, (*p).pas);
    return 0;
}
`,
    rows: 3,
    expl: '`avance(a)` travaille sur une **copie** : a reste `0 3`. `avance2(&a)` modifie a : n = 0 + 3 = 3, pas = 6 ; puis n = 3 + 6 = 9, pas = 12 → `9 12`. `double_pas(a)` renvoie une copie modifiée (pas = 24) rangée dans `b` ; `a` n\'est pas touché. `p` pointe sur `b` : `p->n = -1` modifie b. D\'où `9 12 -1 24`.'
  },
  {
    id: 'struct-tp-ex28', type: 'code', title: 'TP exercice 28 : par valeur ou par adresse', skills: ['struct.basics', 'ptr.params'],
    q: `**Exercice 28 du TP.** Écrire des fonctions qui mettent à jour une structure de type \`character\` (définie précédemment, fournie avec \`print_character\`) en utilisant le passage par valeur et par adresse.

- Écrivez une fonction \`level_up_by_value\` qui :
  - prend un \`character\` **par valeur** ;
  - incrémente son niveau de 1 ;
  - affiche la ligne \`-- level_up_by_value --\` puis le personnage (avec \`print_character\`), **à l'intérieur de la fonction**.
- Écrivez une fonction \`heal_by_address\` qui :
  - prend un \`character\` **par adresse** (pointeur) ;
  - ajoute 20 points de vie au personnage ;
  - affiche la ligne \`-- heal_by_address --\` puis le personnage.

Le \`main\` est fourni : il appelle les deux fonctions puis affiche l'état final. Observe le résultat !`,
    starter: String.raw`#include <stdio.h>

` + CHAR_DEF + String.raw`
// level_up_by_value

// heal_by_address

` + CHAR28_MAIN,
    tests: [{ name: 'main', out: CHAR28_OUT }],
    noWarnings: true,
    must: [['level_up_by_value\\s*\\(\\s*struct\\s+character\\s+\\w+\\s*\\)', '`level_up_by_value` prend un `struct character` **par valeur**.'], ['heal_by_address\\s*\\(\\s*struct\\s+character\\s*\\*\\s*\\w+\\s*\\)', '`heal_by_address` prend un `struct character *`.']],
    hints: ['`void level_up_by_value(struct character c) { c.level += 1; printf("-- level_up_by_value --\\n"); print_character(c); }`', '`void heal_by_address(struct character *c) { c->health += 20; … }`', 'Pour afficher depuis `heal_by_address` : `print_character` attend une structure, pas un pointeur : `print_character(*c);`.'],
    solution: String.raw`#include <stdio.h>

` + CHAR_DEF + String.raw`
void level_up_by_value(struct character c) {
    c.level += 1;
    printf("-- level_up_by_value --\n");
    print_character(c);
}

void heal_by_address(struct character *c) {
    c->health += 20;
    printf("-- heal_by_address --\n");
    print_character(*c);
}

` + CHAR28_MAIN,
    solExpl: 'C\'est la solution du prof (solution 27). Le niveau vaut 2 **dans** `level_up_by_value`, mais 1 à la fin : la fonction a modifié une copie. Les points de vie, eux, restent à 120 : `heal_by_address` a écrit dans la structure de `main`.'
  },
  {
    id: 'struct-qcm-ex28', type: 'qcm', title: 'TP exercice 28 : questions de compréhension', skills: ['struct.basics', 'ptr.params'],
    q: 'Les questions du prof sur l\'exercice 28 (avec `struct character { char name[50]; unsigned int level; unsigned int health; }` sur un PC 64 bits). Quelles réponses sont justes ?',
    choices: [
      { t: 'La modification du niveau dans `level_up_by_value` n\'affecte pas le personnage original parce que la fonction modifie une **copie** (rangée dans le cadre de pile de la fonction).', ok: true, why: 'C\'est la réponse du prof : le paramètre est une copie de la mémoire représentant le personnage.' },
      { t: 'Pour `level_up_by_value`, l\'argument ajoute `sizeof(struct character)` octets sur la pile, soit au minimum 58 octets.', ok: true, why: '50 + 4 + 4 = 58 octets au minimum ; avec l\'alignement, `sizeof(struct character)` vaut en fait 60 (2 octets de remplissage après `name` pour aligner `level` sur 4).' },
      { t: 'Pour `heal_by_address`, l\'argument ajoute aussi 60 octets sur la pile.', why: 'Seule l\'**adresse** est copiée : 8 octets.' },
      { t: 'Pour `heal_by_address`, l\'argument ajoute 8 octets sur la pile.', ok: true, why: 'La taille d\'un pointeur en 64 bits, quelle que soit la taille de la structure pointée.' },
      { t: '`level_up_by_value` serait correcte si elle faisait `return c;` et que `main` écrivait `hero = level_up_by_value(hero);`.', ok: true, why: 'C\'est l\'autre façon de faire « remonter » une modification : renvoyer la structure modifiée (type de retour `struct character`). Mais elle copie la structure deux fois.' }
    ]
  },
  {
    id: 'struct-bug-compte', type: 'bug', title: 'Chasse au bug : le crédit qui disparaît', skills: ['struct.basics', 'ptr.params'],
    q: `Ce programme gère un compte bancaire. Après \`crediter(c, 50)\` puis \`debiter(c, 30)\`, le solde de 100 € devrait valoir 120 €. Il affiche toujours 100. Corrige les deux fonctions et leurs appels (sans changer \`afficher\`).`,
    starter: String.raw`#include <stdio.h>

struct compte {
    char titulaire[30];
    double solde;
};

void crediter(struct compte c, double montant) {
    c.solde += montant;
}

void debiter(struct compte c, double montant) {
    c.solde -= montant;
}

void afficher(struct compte c) {
    printf("%s : %.2f euros\n", c.titulaire, c.solde);
}

int main(void)
{
    struct compte c = {"Ada", 100.0};
    crediter(c, 50);
    debiter(c, 30);
    afficher(c);
    return 0;
}
`,
    tests: [{ name: 'main', out: 'Ada : 120.00 euros\n' }],
    noWarnings: true,
    must: [['crediter\\s*\\(\\s*&\\s*c\\s*,', 'Appelle `crediter(&c, 50);` : la fonction doit recevoir l\'adresse du compte.'], ['debiter\\s*\\(\\s*&\\s*c\\s*,', 'Appelle `debiter(&c, 30);`.']],
    hints: ['Les deux fonctions reçoivent une **copie** du compte.', 'En-têtes : `void crediter(struct compte *c, double montant)`, corps : `c->solde += montant;`. Même chose pour `debiter`. Appels : `crediter(&c, 50);`.'],
    solution: String.raw`#include <stdio.h>

struct compte {
    char titulaire[30];
    double solde;
};

void crediter(struct compte *c, double montant) {
    c->solde += montant;
}

void debiter(struct compte *c, double montant) {
    c->solde -= montant;
}

void afficher(struct compte c) {
    printf("%s : %.2f euros\n", c.titulaire, c.solde);
}

int main(void)
{
    struct compte c = {"Ada", 100.0};
    crediter(&c, 50);
    debiter(&c, 30);
    afficher(c);
    return 0;
}
`
  },
  {
    id: 'struct-typedef', type: 'lesson', title: 'typedef, structures imbriquées, tableaux de structures', skills: ['struct.typedef', 'struct.basics'],
    body: `## typedef : donner un nom court à un type

\`\`\`c
struct day {
    int length;
    int sum_measures;
};
typedef struct day Day;        /* Day est maintenant synonyme de struct day */

Day d;                         /* équivaut à : struct day d; */
\`\`\`

Les deux en une fois (forme très courante) :

\`\`\`c
typedef struct {
    double x;
    double y;
} Point2D;                     /* Point2D p = {1.0, 2.0}; */
\`\`\`

\`typedef\` marche pour n'importe quel type : \`typedef unsigned char octet;\`. Les sujets d'examen l'utilisent (\`typedef struct histo Histo;\`) et précisent « vous pouvez utiliser struct histo ou Histo ».

## Une structure dans une structure

\`\`\`c
typedef struct {
    Point2D top_left;          /* un champ de type structure */
    Point2D bottom_right;
} Rectangle;

Rectangle r = { {20, 50}, {25, 40} };        /* accolades imbriquées */
r.top_left.x = 0;                            /* on enchaîne les points */
Rectangle *pr = &r;
pr->bottom_right.y = 10;                     /* flèche, puis point */
\`\`\`

## Tableau de structures

\`\`\`c
Point2D pts[3] = { {0, 0}, {1, 2}, {3, 1} };
for (int i = 0; i < 3; i++) {
    printf("(%.0f, %.0f)\\n", pts[i].x, pts[i].y);   /* pts[i] est un Point2D */
}
\`\`\`

> [!retenir]
> Lis de gauche à droite : \`pr->bottom_right.y\` = « dans la structure pointée par pr, le champ bottom_right, puis son champ y ». Chaque \`.\` s'applique à une **structure**, chaque \`->\` à un **pointeur** de structure.`,
    tryCode: String.raw`#include <stdio.h>

typedef struct {
    double x;
    double y;
} Point2D;

typedef struct {
    Point2D top_left;
    Point2D bottom_right;
} Rectangle;

int main(void)
{
    Rectangle r = { {20, 50}, {25, 40} };
    r.top_left.x = 0;
    Rectangle *pr = &r;
    pr->bottom_right.y = 10;
    printf("(%.0f, %.0f) (%.0f, %.0f)\n", r.top_left.x, r.top_left.y, r.bottom_right.x, r.bottom_right.y);

    Point2D pts[3] = { {0, 0}, {1, 2}, {3, 1} };
    for (int i = 0; i < 3; i++) {
        printf("(%.0f, %.0f)\n", pts[i].x, pts[i].y);
    }
    return 0;
}
`
  },
  {
    id: 'struct-qcm-sizeof', type: 'qcm', title: 'Taille d\'une structure', skills: ['struct.basics', 'types.sizes'],
    q: 'Sur un PC 64 bits, que vaut `sizeof(struct s)` avec `struct s { char c; int i; char d; };` ?',
    choices: [
      { t: '6', why: '1 + 4 + 1 = 6 est la somme des champs, mais le compilateur aligne chaque champ sur une adresse multiple de sa taille.' },
      { t: '9', why: 'Pas de raison d\'obtenir 9.' },
      { t: '12', ok: true, why: '`c` (1 octet) + 3 octets de remplissage pour aligner `i` sur 4, `i` (4), `d` (1) + 3 octets de remplissage à la fin pour que la taille totale soit un multiple de 4 (utile dans un tableau de structures). En plaçant les deux `char` côte à côte, on tomberait à 8.' },
      { t: '16', why: 'Le plus grand champ fait 4 octets : l\'alignement se fait sur 4, pas sur 8.' }
    ]
  },
  {
    id: 'struct-tp-ex29', type: 'code', title: 'TP exercice 29 : Point2D et Rectangle', skills: ['struct.typedef', 'struct.basics', 'ptr.params'],
    q: `**Exercice 29 du TP.**

- Déclarez une structure \`Point2D\` contenant deux champs \`x\` et \`y\` (coordonnées **réelles**).
- Déclarez une structure \`Rectangle\` contenant deux champs \`top_left\` et \`bottom_right\` (le coin en haut à gauche et le coin en bas à droite ; l'axe y est orienté **vers le haut**, donc \`top_left.y\` > \`bottom_right.y\`).
- Écrivez une fonction \`compute_area\` qui prend un \`Rectangle\` en paramètre, puis calcule et retourne son aire (largeur × hauteur).
- Écrivez une fonction \`scale_rectangle\` qui prend un **pointeur** sur un \`Rectangle\` et un facteur d'agrandissement (réel). La fonction doit modifier le rectangle (largeur et hauteur multipliées par le facteur, le coin en haut à gauche ne bouge pas) et ne rien retourner.

Le \`main\` est fourni (avec \`struct Rectangle\` : si tu utilises \`typedef\`, garde aussi l'étiquette \`struct Rectangle\`).`,
    example: 'aire avant : 50.00\naire après : 200.00\naire avant : 9.00\naire après : 2.25',
    starter: String.raw`#include <stdio.h>

// structures Point2D et Rectangle

// compute_area

// scale_rectangle

` + RECT_MAIN,
    tests: [{ name: 'main', out: 'aire avant : 50.00\naire après : 200.00\naire avant : 9.00\naire après : 2.25\n' }],
    noWarnings: true,
    must: [['struct\\s+Point2D\\s*\\{[^}]*double', 'Les coordonnées de `Point2D` sont des réels : `double x; double y;`.'], ['scale_rectangle\\s*\\(\\s*struct\\s+Rectangle\\s*\\*\\s*\\w+\\s*,|scale_rectangle\\s*\\(\\s*Rectangle\\s*\\*\\s*\\w+\\s*,', '`scale_rectangle` reçoit un **pointeur** sur le rectangle (pour pouvoir le modifier).']],
    hints: ['`struct Point2D { double x; double y; };` puis `struct Rectangle { struct Point2D top_left; struct Point2D bottom_right; };`.', '`double compute_area(struct Rectangle r)` : largeur = `r.bottom_right.x - r.top_left.x`, hauteur = `r.top_left.y - r.bottom_right.y`.', '`void scale_rectangle(struct Rectangle *r, double factor)` : calcule largeur et hauteur avec `r->…`, puis `r->bottom_right.x = r->top_left.x + largeur * factor;` et `r->bottom_right.y = r->top_left.y - hauteur * factor;`.'],
    solution: String.raw`#include <stdio.h>

struct Point2D {
    double x;
    double y;
};

struct Rectangle {
    struct Point2D top_left;
    struct Point2D bottom_right;
};

double compute_area(struct Rectangle r) {
    double l = r.bottom_right.x - r.top_left.x;
    double h = r.top_left.y - r.bottom_right.y;
    return l * h;
}

void scale_rectangle(struct Rectangle *r, double factor) {
    double l = r->bottom_right.x - r->top_left.x;
    double h = r->top_left.y - r->bottom_right.y;
    r->bottom_right.x = r->top_left.x + l * factor;
    r->bottom_right.y = r->top_left.y - h * factor;
}

` + RECT_MAIN,
    solExpl: 'La solution du prof (solution 28) utilise des `int` pour les coordonnées (alors que l\'énoncé dit « réelles ») et garde fixe le coin **en bas à droite** (elle déplace `top_left`) : l\'aire obtenue est la même. Petit détail chez lui : un `};` après l\'accolade de `compute_area`, accepté par gcc mais inutile (une fonction ne se termine pas par `;`).'
  },
  {
    id: 'struct-exam-demo', type: 'code', title: 'Annale : la structure demo', skills: ['struct.basics', 'ptr.params'],
    q: `**Exercice 2 de l'examen** (« à vous de trouver s'il faut utiliser des pointeurs »).

Créer une structure \`demo\` comportant 2 membres, un entier (\`int\`) et un caractère. Créer une première fonction \`init\` qui initialise les champs de cette structure à \`42\` et \`'a'\`. Créer une deuxième fonction \`print\` pour afficher cette structure, au format :

\`\`\`
demo : 42, a
\`\`\`

Écrire une fonction \`main\` avec une structure de type \`demo\` et faire un appel à la fonction d'initialisation, puis à la fonction d'affichage.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

`,
    tests: [{ name: 'main', out: 'demo : 42, a\n' }],
    noWarnings: true,
    must: [['struct\\s+demo\\s*\\{', 'Déclare `struct demo { … };`.'], ['\\binit\\s*\\(\\s*struct\\s+demo\\s*\\*\\s*\\w+\\s*\\)|\\binit\\s*\\(\\s*demo\\s*\\*\\s*\\w+\\s*\\)', '`init` doit **modifier** la structure de main : elle doit recevoir son **adresse** (`struct demo *d`). C\'est le piège de l\'exercice !']],
    hints: ['`struct demo { int n; char c; };`', 'Piège : `init` doit modifier la structure du `main`, donc la recevoir **par adresse** : `void init(struct demo *d) { d->n = 42; d->c = \'a\'; }`, appelée avec `init(&d);`.', '`print` peut la recevoir par valeur : `void print(struct demo d) { printf("demo : %d, %c\\n", d.n, d.c); }`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

struct demo {
    int n;
    char c;
};

void init(struct demo *d) {
    d->n = 42;
    d->c = 'a';
}

void print(struct demo d) {
    printf("demo : %d, %c\n", d.n, d.c);
}

int main(void) {
    struct demo d;
    init(&d);
    print(d);
    return EXIT_SUCCESS;
}
`,
    after: `> [!examen]
> Avec \`void init(struct demo d)\`, le programme compile, mais \`init\` remplit une copie : \`main\` affiche des valeurs indéterminées. C'est exactement ce que la consigne « à vous de trouver s'il faut utiliser des pointeurs » veut vérifier.`
  },
  {
    id: 'struct-exam-mystere', type: 'code', title: 'Annale : compléter les <???>', skills: ['struct.basics', 'ptr.params', 'types.printf'],
    q: `**Exercice 11 de l'examen** (lecture de code). Compléter le code suivant en remplaçant les blocs \`<???>\` : deux définitions de structures et l'en-tête de la fonction.

\`\`\`c
<???> struct1 {
    <???>
    <???>
    <???>
};

<???> struct2 {
    <???>
    <???>
};

${MYST_FN}\`\`\`

Tout se **déduit** du corps de la fonction : formats de printf, \`.\` ou \`->\`, \`*\`… Un \`main\` de test est ajouté à la fin de l'éditeur (ne le modifie pas). Le programme doit compiler **sans avertissement**.`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

<???> struct1 {
    <???>
    <???>
    <???>
};

<???> struct2 {
    <???>
    <???>
};

` + MYST_FN + '\n' + MYST_MAIN,
    tests: [{ name: 'main de test', out: 's1.a = 10, s1.name = Ada\ncounter = 100\ncounter = 105, s2.c = 7, s2.d = k\n' }],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*<\\?\\?\\?>)', 'Il reste des `<???>` à remplacer.']],
    hints: ['`s1.a` est affiché avec `%ld` : c\'est un `long`. `s1.name` avec `%s` : une chaîne (`char name[20]` ou `char *name`). `*counter += s1.b` : `b` est un nombre (un `long`, par exemple).', '`s1.` avec un point → `s1` est une **structure** (`struct struct1 s1`). `s2->` avec une flèche → `s2` est un **pointeur** (`struct struct2 *s2`). `*counter` affiché en `%ld` → `long *counter`.', '`s2->c = s1.a - 3` : `c` est un nombre (`long`), `s2->d = \'k\'` : `d` est un `char`. La fonction renvoie `EXIT_SUCCESS` : elle renvoie un `int`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

struct struct1 {
    long a;
    long b;
    char name[20];
};

struct struct2 {
    long c;
    char d;
};

` + MYST_FN.replace('<???> fonction_mystere(<???>, <???>, <???>)', 'int fonction_mystere(struct struct1 s1, long *counter, struct struct2 *s2)') + '\n' + MYST_MAIN,
    after: `> [!retenir]
> Méthode pour ce genre d'exercice : chaque utilisation donne un indice de type. \`%ld\` → \`long\`, \`%s\` → chaîne, \`.\` → structure, \`->\` → pointeur de structure, \`*x\` → \`x\` est un pointeur, \`return EXIT_SUCCESS\` → \`int\`. L'ordre des paramètres n'est pas imposé par le corps : choisis-en un et reste cohérent.`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.structures = `## Définir, déclarer, accéder

\`\`\`c
struct character {             /* définition du type (en haut du fichier) */
    char name[50];
    unsigned int level;
    unsigned int health;
};                             /* ; obligatoire */

struct character h = {"Hero", 1, 100};              /* dans l'ordre */
struct character g = { .level = 1, .name = "Hero" }; /* désigné, le reste à 0 */
h.level++;                     /* . sur une structure */
strcpy(h.name, "Zelda");       /* champ tableau : strcpy, pas = */
\`\`\`

- \`b = a;\` copie tout (même les tableaux internes). Pas de \`==\` : comparer champ par champ.
- \`sizeof(struct …)\` ≥ somme des champs (remplissage d'alignement).

## Fonctions

\`\`\`c
void print(struct character c);         /* par valeur : copie de sizeof octets */
void heal(struct character *c) {        /* par adresse : 8 octets, modifie l'original */
    c->health += 20;                    /* p->champ ≡ (*p).champ */
}
heal(&h);
struct character lvl(struct character c) { c.level++; return c; }   /* h = lvl(h); */
\`\`\`

\`.\` sur une structure, \`->\` sur un pointeur de structure. « Il faut des pointeurs ? » → oui si la fonction **modifie** la structure.

## typedef, imbrication, tableaux

\`\`\`c
typedef struct day Day;                  /* Day ≡ struct day */
typedef struct { double x, y; } Point2D;
typedef struct { Point2D top_left, bottom_right; } Rectangle;

r.top_left.x       pr->bottom_right.y     t[i].x     (t + i)->x
Point2D pts[3] = { {0, 0}, {1, 2}, {3, 1} };
\`\`\`

## Déduire les types (lecture de code)

\`%ld\` → long, \`%s\` → chaîne, \`%c\` → char, \`s.x\` → s structure, \`s->x\` → s pointeur, \`*p\` → p pointeur, \`return EXIT_SUCCESS\` → int.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
