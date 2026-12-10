/* Révisions C : chapitre 8 — Structures (cours « Pointeurs & Structures », TP partie 5 : exercices 26, 28 et 29). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'structures');

const CHAR_STRUCT = String.raw`struct character {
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

const EX28_OUT = 'Name: Hero\nLevel: 1\nHealth: 100\n-- level_up_by_value --\nName: Hero\nLevel: 2\nHealth: 100\n-- heal_by_address --\nName: Hero\nLevel: 1\nHealth: 120\n-- Final --\nName: Hero\nLevel: 1\nHealth: 120\n';

const RECT_MAIN = String.raw`int main()
{
    struct Rectangle r;
    scanf("%lf %lf %lf %lf", &r.top_left.x, &r.top_left.y, &r.bottom_right.x, &r.bottom_right.y);
    printf("aire avant : %.2f\n", compute_area(r));
    scale_rectangle(&r, 2);
    printf("aire apres : %.2f\n", compute_area(r));
    return 0;
}
`;

const ETU_MAIN = String.raw`int main(void)
{
    Etudiant promo[50];
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        scanf("%19s %lf", promo[i].nom, &promo[i].note);
    }
    int m = meilleur(promo, n);
    printf("meilleur : %s (%.1f)\n", promo[m].nom, promo[m].note);
    printf("moyenne : %.2f\n", moyenne(promo, n));
    return 0;
}
`;

ch.intro = `Une structure regroupe plusieurs données (de types différents) qui décrivent **un même concept** : un point (x, y), un personnage (nom, niveau, points de vie), une date… On la manipule comme un tout : on la copie, on la passe à une fonction, on en fait des tableaux. Avec les pointeurs du chapitre précédent, on verra la flèche \`->\`. TP : exercices 26, 28 et 29.`;

ch.items = [
  {
    id: 'struct-intro', type: 'lesson', title: 'Définir et utiliser une structure', skills: ['struct.basics'],
    body: `Pour de la programmation plus haut niveau, les types primitifs ne suffisent plus : on veut traiter, copier et passer en argument les différentes caractéristiques d'un concept **comme un tout**. Une structure se déclare (cours) avec :

1. le mot-clé \`struct\` ;
2. son **nom** ;
3. un bloc contenant des déclarations de variables : ses **membres** (appelés aussi champs ou attributs) ;
4. un **point-virgule**.

Une fois déclarée, \`struct <nom>\` peut être utilisé comme un type. Voici l'exemple du cours.`,
    annot: [
      { code: 'struct date {', expl: 'On définit un nouveau type : `struct date`. Cette définition se place en général **en dehors** des fonctions, en haut du fichier, pour être connue partout.' },
      { code: '    short jour;', expl: 'Premier membre : un `short` nommé `jour`.' },
      { code: '    short mois;', expl: '' },
      { code: '    short annee;', expl: '' },
      { code: '};', expl: '**Le point-virgule est obligatoire** après l\'accolade. Sans lui : « expected \';\', identifier or \'(\' before … » sur la ligne suivante.' },
      { code: 'struct personne {', expl: 'Une structure peut contenir d\'autres structures (et des tableaux).' },
      { code: '    char prenom[11];', expl: 'Un tableau de 11 char (10 lettres + `\'\\0\'`).' },
      { code: '    struct date naissance;', expl: 'Un membre de type `struct date` : ses 3 shorts sont **juste à la suite** en mémoire.' },
      { code: '};', expl: '' },
      { code: 'struct personne p = {"Ada", {10, 12, 1815}};', expl: 'Une variable `p` de type `struct personne`, initialisée **dans l\'ordre des membres** (accolades imbriquées pour la date).',
        words: [['struct personne', 'Le type, avec le mot-clé `struct` (obligatoire, sauf avec typedef, voir plus loin).'], ['{"Ada", {10, 12, 1815}}', 'Comme pour un tableau. Les membres non cités sont mis à 0.']] },
      { code: 'p.naissance.annee = 1816;', expl: 'On accède à un membre avec le **point** : `p.naissance` est une `struct date`, et `.annee` son membre. Un membre s\'utilise comme une variable ordinaire.' },
      { code: 'printf("%s est née en %d\\n", p.prenom, p.naissance.annee);', expl: '`p.prenom` est un tableau de char : `%s`.' }
    ],
    after: `## Initialiser par nom (initialiseurs désignés)

\`\`\`c
struct character hero = { .level = 1, .name = "Hero", .health = 100 };
\`\`\`

On nomme les membres avec \`.membre =\`, dans **n'importe quel ordre** (c'est ce qu'utilise le corrigé du prof). Les membres oubliés valent 0.

## Copier une structure

Contrairement aux tableaux, **l'affectation copie tous les membres** (y compris les tableaux qu'elle contient) :

\`\`\`c
struct personne q = p;   /* q est une copie indépendante de p */
q.prenom[0] = 'E';       /* ne modifie pas p */
\`\`\`

> [!attention]
> - On ne peut **pas comparer** deux structures avec \`==\` (erreur : *invalid operands to binary ==*) : il faut comparer membre par membre.
> - Un membre tableau ne s'affecte pas : \`p.prenom = "Eve";\` est une erreur (*assignment to expression with array type*), il faut \`strcpy(p.prenom, "Eve");\`.

## En mémoire : le *padding*

Une structure obéit aux mêmes règles que les types primitifs (copiée dans les cadres de pile, etc.), mais ses membres ne sont **pas forcément contigus** : le compilateur peut ajouter des octets de bourrage (*padding*) pour placer chaque membre sur une adresse « qui l'arrange » (multiple de sa taille). Dans l'exemple du cours, \`prenom\` fait 11 octets, puis **1 octet de padding** avant \`naissance\` (des shorts, alignés sur 2) : \`sizeof(struct personne)\` vaut **18** et non 17.

| Membre | Octets |
|---|---|
| \`prenom\` | 0 à 10 |
| *(padding)* | 11 |
| \`naissance.jour\` | 12 et 13 |
| \`naissance.mois\` | 14 et 15 |
| \`naissance.annee\` | 16 et 17 |

Ouvre la **Mémoire pas à pas** dans le bac à sable : tu y verras chaque membre.`,
    tryCode: String.raw`#include <stdio.h>

struct date {
    short jour;
    short mois;
    short annee;
};

struct personne {
    char prenom[11];
    struct date naissance;
};

int main(void)
{
    struct personne p = {"Ada", {10, 12, 1815}};
    p.naissance.annee = 1816;
    printf("%s est nee en %d\n", p.prenom, p.naissance.annee);
    struct personne q = p;
    q.prenom[0] = 'E';
    printf("%s %s\n", p.prenom, q.prenom);
    printf("sizeof : %zu\n", sizeof(struct personne));
    return 0;
}
`
  },
  {
    id: 'struct-qcm-syntaxe', type: 'qcm', title: 'Syntaxe des structures', skills: ['struct.basics'],
    q: 'On a défini `struct Point { int x; int y; };`. Quelles lignes sont correctes (dans main) ?',
    choices: [
      { t: '`struct Point a = {3, 4};`', ok: true, why: 'x = 3, y = 4, dans l\'ordre des membres.' },
      { t: '`Point b;`', why: 'Sans typedef, le type s\'appelle `struct Point` : gcc dit « unknown type name \'Point\'; use \'struct\' keyword to refer to the type ».' },
      { t: '`struct Point c = { .y = 1 };`', ok: true, why: 'Initialiseur désigné : y = 1 et x = 0.' },
      { t: '`a.z = 0;`', why: '« \'struct Point\' has no member named \'z\' ».' },
      { t: '`struct Point d = a; d.x++;`', ok: true, why: 'Copie complète de a dans d, puis on modifie d seulement.' },
      { t: '`if (a == d) { … }`', why: 'Pas de == entre structures : `if (a.x == d.x && a.y == d.y)`.' }
    ]
  },
  {
    id: 'struct-predict-copie', type: 'predict', title: 'Prédire : copie de structures', skills: ['struct.basics'],
    code: String.raw`#include <stdio.h>

struct Point {
    int x;
    int y;
};

int main(void)
{
    struct Point a = {1, 2};
    struct Point b = a;
    b.x = 10;
    printf("%d %d %d %d\n", a.x, a.y, b.x, b.y);
    struct Point c = { .y = 7 };
    a = c;
    printf("%d %d\n", a.x, a.y);
    struct Point t[3] = { {1, 1}, {2, 4}, {3, 9} };
    t[0] = t[2];
    t[2].y = 0;
    printf("%d %d %d\n", t[0].y, t[1].x + t[1].y, t[2].y);
    return 0;
}
`,
    rows: 3,
    expl: '`b = a` copie : modifier b.x ne touche pas a → `1 2 10 2`. c vaut {0, 7} (x non cité → 0), et `a = c` copie tout → `0 7`. Dans le tableau, `t[0] = t[2]` copie {3, 9} ; ensuite seul t[2].y passe à 0 → `9 6 0`.'
  },
  {
    id: 'struct-lines-point', type: 'lines', title: 'Une structure, ligne par ligne', skills: ['struct.basics'],
    intro: 'Écris un programme qui définit une structure `Point` (deux entiers x et y), crée le point (3, 4), le déplace de 1 vers la droite, et affiche `(4, 4)`.',
    steps: [
      { ask: 'Ligne 1 : l\'include.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : commence la définition de la structure `Point`.', expect: ['struct Point {'], expl: 'Le mot-clé `struct`, le nom, l\'accolade.', mistakes: [['typedef', 'Pas de typedef pour l\'instant : `struct Point {`'], ['\\(', 'Pas de parenthèses : ce n\'est pas une fonction.']] },
      { ask: 'Ligne 3 : le membre `x`, un entier.', expect: ['int x;'], indent: '    ', expl: '' },
      { ask: 'Ligne 4 : le membre `y`.', expect: ['int y;'], indent: '    ', expl: '' },
      { ask: 'Ligne 5 : ferme la définition (attention à ce qui suit l\'accolade).', expect: ['};'], hint: '`};` — le point-virgule est obligatoire.', mistakes: [['^\\s*\\}\\s*$', 'Il manque le **point-virgule** après l\'accolade d\'une structure : `};`']], expl: 'Une définition de structure se termine toujours par `};`.' },
      { ask: 'Ligne 6 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 7 : déclare une variable `p` de type `struct Point` qui vaut (3, 4).', expect: ['struct Point p = {3, 4};', 'struct Point p = { 3, 4 };', 'struct Point p = {.x = 3, .y = 4};', 'struct Point p = { .x = 3, .y = 4 };'], show: 'struct Point p = {3, 4};', indent: '    ',
        mistakes: [['^\\s*Point\\b', 'Le type complet est `struct Point` (avec le mot-clé struct).'], ['\\(\\s*3', 'Des accolades, pas des parenthèses : `{3, 4}`.']], expl: '' },
      { ask: 'Ligne 8 : ajoute 1 au membre x de p.', expect: ['p.x = p.x + 1;', 'p.x += 1;', 'p.x++;', '++p.x;'], show: 'p.x = p.x + 1;', indent: '    ', mistakes: [['p->x', 'p est une structure (pas un pointeur) : on utilise le point, `p.x`.'], ['^\\s*x\\b', 'x seul n\'existe pas : c\'est un membre de p, `p.x`.']], expl: '' },
      { ask: 'Ligne 9 : affiche `(4, 4)` à partir de p.', expect: ['printf("(%d, %d)\\n", p.x, p.y);'], indent: '    ', mistakes: [['%d\\)\\\\n",\\s*p\\s*\\)', 'printf ne sait pas afficher une structure entière : passe les membres un par un, `p.x, p.y`.']], expl: '' },
      { ask: 'Ligne 10 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 11 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'Retiens les deux pièges : le `};` final, et le type qui s\'écrit `struct Point` en entier.'
  },
  {
    id: 'struct-bug-pointvirgule', type: 'bug', title: 'Chasse au bug : l\'erreur à la mauvaise ligne', skills: ['struct.basics', 'env.errors'],
    q: `gcc signale une erreur **ligne 8**, sur \`int main(void)\`… qui est pourtant parfaitement correcte. Trouve la vraie faute et corrige-la.`,
    starter: String.raw`#include <stdio.h>

struct Point {
    int x;
    int y;
}

int main(void)
{
    struct Point p = {1, 2};
    printf("(%d, %d)\n", p.x, p.y);
    return 0;
}
`,
    tests: [{ name: 'affichage', out: '(1, 2)\n' }],
    noWarnings: true,
    hints: ['Quand gcc se plaint « before \'int\' », la faute est souvent juste **avant** : regarde la fin de la ligne précédente.', 'Il manque le point-virgule après l\'accolade fermante de la structure : `};`'],
    solution: String.raw`#include <stdio.h>

struct Point {
    int x;
    int y;
};

int main(void)
{
    struct Point p = {1, 2};
    printf("(%d, %d)\n", p.x, p.y);
    return 0;
}
`,
    after: `> [!pourquoi]
> Sans point-virgule, gcc lit \`struct Point { … } int main(void)\` comme une seule déclaration : après le type \`struct Point\`, il attend un point-virgule, un nom de variable ou une parenthèse… et trouve \`int\`. D'où « expected ';', identifier or '(' before 'int' » sur la ligne de main.`
  },
  {
    id: 'struct-tp-ex26', type: 'code', title: 'TP exercice 26 : struct character', skills: ['struct.basics'],
    q: `**Exercice 26 du TP.**

- Déclarez une structure nommée \`character\` contenant : un champ \`name\` (tableau de 50 \`char\` pour le nom), un champ \`level\` (entier pour le niveau) et un champ \`health\` (entier pour les points de vie).
- Dans \`main\`, déclarez et initialisez une variable de type \`character\` avec : nom \`"Hero"\`, niveau 1, points de vie 100.
- Écrivez la fonction \`print_character\` qui prend un \`character\` en paramètre et affiche ses informations sous la forme :

\`\`\`term
Name: Hero
Level: 1
Health: 100
\`\`\`

- Appelez la fonction dans \`main\`.`,
    starter: String.raw`#include <stdio.h>

// À compléter : la structure et print_character

int main()
{
    // À compléter
    return 0;
}
`,
    tests: [{ name: 'Hero', out: 'Name: Hero\nLevel: 1\nHealth: 100\n' }],
    noWarnings: true,
    must: [['struct\\s+character\\s*\\{', 'Déclare `struct character { … };`.'], ['char\\s+name\\s*\\[\\s*50\\s*\\]', 'Le champ `name` est un tableau de 50 char.'], ['print_character\\s*\\(\\s*struct\\s+character\\s+\\w+\\s*\\)', '`print_character` prend un `struct character` en paramètre.']],
    hints: ['`struct character { char name[50]; unsigned int level; unsigned int health; };` (le prof prend des `unsigned int` : un niveau n\'est jamais négatif, format `%u`). Des `int` avec `%d` marchent aussi.', 'Dans la fonction : `printf("Name: %s\\n", c.name);` etc.', 'Dans main : `struct character hero = {"Hero", 1, 100};` puis `print_character(hero);`'],
    solution: String.raw`#include <stdio.h>

` + CHAR_STRUCT + String.raw`
int main()
{
    // struct character hero = { "Hero", 1, 100 };
    struct character hero = { .level = 1, .name = "Hero", .health = 100 };
    print_character(hero);
    return 0;
}
`,
    solExpl: 'C\'est la solution 25 du prof : il montre les deux façons d\'initialiser (dans l\'ordre, en commentaire, et avec des initialiseurs désignés).'
  },
  {
    id: 'struct-fn', type: 'lesson', title: 'Structures, fonctions et la flèche ->', skills: ['struct.fn', 'ptr.params'],
    body: `## Par valeur : une copie

Passer une structure à une fonction la **copie entièrement** dans le cadre de pile de la fonction (comme un int, et contrairement à un tableau). Conséquences :

- modifier le paramètre ne change **pas** la structure de l'appelant ;
- la copie coûte \`sizeof(struct …)\` octets sur la pile (60 pour \`struct character\`).

## Par adresse : modifier l'original

On passe l'**adresse** de la structure (8 octets seulement). Pour accéder à un membre à travers le pointeur, il faut déréférencer **puis** accéder au membre, avec des parenthèses (le \`.\` est prioritaire sur l'étoile) :

\`\`\`c
(*struct_ptr).val = 42;
\`\`\`

Le langage C propose une syntaxe plus pratique, **la flèche**, directement applicable à une adresse de structure : elle fait le déréférencement.

\`\`\`c
struct_ptr->val = 42;      /* exactement pareil */
\`\`\`

Voici l'exemple du cours : on ajoute membre à membre les valeurs d'une structure dans une autre. On a besoin de **l'adresse** de celle qu'on modifie, et seulement des **valeurs** de la seconde.`,
    annot: [
      { code: 'struct data {', expl: '' },
      { code: '    short a;', expl: '' },
      { code: '    short b;', expl: '' },
      { code: '};', expl: '' },
      { code: 'void add_into(struct data *dest, struct data with) {', expl: '`dest` : un pointeur (on va modifier la structure pointée). `with` : une copie (on ne fait que la lire).' },
      { code: '    (*dest).a += with.a;', expl: '`*dest` est la structure de l\'appelant ; `.a` son membre. Les parenthèses sont obligatoires : `*dest.a` voudrait dire `*(dest.a)`, et dest n\'est pas une structure.' },
      { code: '    dest->b += with.b; // préférable', expl: 'La même chose avec la flèche : `dest->b` ⟺ `(*dest).b`. C\'est l\'écriture recommandée.', words: [['->', 'Un tiret et un chevron. À utiliser quand ce qui est à gauche est un **pointeur** vers une structure ; le point `.` quand c\'est une structure.']] },
      { code: '}', expl: '' },
      { code: 'int main(void) {', expl: '' },
      { code: '    struct data orange = {-4, 5};', expl: '' },
      { code: '    struct data yellow = {20, -8};', expl: '' },
      { code: '    add_into(&orange, yellow);', expl: 'L\'adresse d\'orange (pour la modifier), la valeur de yellow.' },
      { code: '    printf("a: %d, b: %d\\n", orange.a, orange.b);', expl: 'Affiche `a: 16, b: -3`.' },
      { code: '}', expl: '' }
    ],
    after: `## Choisir . ou ->

| À gauche… | on écrit | exemple |
|---|---|---|
| une structure | \`.\` | \`hero.level\`, \`r.top_left.x\` |
| un **pointeur** vers une structure | \`->\` | \`c->health\`, \`r->top_left.x\` |

Dans \`r->top_left.x\` : \`r\` est un pointeur (→), \`r->top_left\` est une structure (.).

gcc t'aide quand tu te trompes : \`p.x\` sur un pointeur donne *'p' is a pointer; did you mean to use '->'?* et \`p->x\` sur une structure donne *invalid type argument of '->' (have 'struct Point')*.

## Les affectations du cours

On peut directement copier tous les membres d'une structure avec une affectation, avec ou sans indirection :

\`\`\`c
void example_1(struct data *dest, struct data src)  { *dest = src; }    /* modifie l'original */
void example_2(struct data *dest, struct data *src) { *dest = *src; }   /* modifie l'original */
void example_3(struct data dest, struct data *src)  { dest = *src; }    /* ne modifie qu'une copie locale ! */
void example_5(struct data src) { struct data tab[10]; tab[3] = src; }   /* une case d'un tableau de structures */
\`\`\`

## Renvoyer une structure

Une fonction peut aussi **renvoyer** une structure (copiée vers l'appelant) :

\`\`\`c
struct Point milieu(struct Point a, struct Point b) {
    struct Point m = { (a.x + b.x) / 2, (a.y + b.y) / 2 };
    return m;
}
\`\`\``,
    tryCode: String.raw`#include <stdio.h>

struct data {
    short a;
    short b;
};

void add_into(struct data *dest, struct data with) {
    (*dest).a += with.a;
    dest->b += with.b; // préférable
}

int main(void) {
    struct data orange = {-4, 5};
    struct data yellow = {20, -8};
    add_into(&orange, yellow);
    printf("a: %d, b: %d\n", orange.a, orange.b);
    return 0;
}
`
  },
  {
    id: 'struct-predict-fn', type: 'predict', title: 'Prédire : valeur, adresse, retour', skills: ['struct.fn'],
    code: String.raw`#include <stdio.h>

struct compte {
    int solde;
    int operations;
};

void deposer_copie(struct compte c, int montant) {
    c.solde += montant;
    c.operations++;
}

void deposer(struct compte *c, int montant) {
    c->solde += montant;
    c->operations++;
}

struct compte fusion(struct compte a, struct compte b) {
    struct compte r = { a.solde + b.solde, a.operations + b.operations };
    return r;
}

int main(void)
{
    struct compte x = {100, 0}, y = {50, 3};
    deposer_copie(x, 10);
    printf("%d %d\n", x.solde, x.operations);
    deposer(&x, 10);
    deposer(&y, -20);
    printf("%d %d / %d %d\n", x.solde, x.operations, y.solde, y.operations);
    struct compte z = fusion(x, y);
    printf("%d %d\n", z.solde, z.operations);
    return 0;
}
`,
    rows: 3,
    expl: '`deposer_copie` modifie une **copie** : x reste `100 0`. `deposer` reçoit des adresses : x devient {110, 1} et y {30, 4}. `fusion` renvoie une nouvelle structure : 110 + 30 = 140 et 1 + 4 = 5.'
  },
  {
    id: 'struct-tp-ex28', type: 'code', title: 'TP exercice 28 : par valeur ou par adresse', skills: ['struct.fn'],
    q: `**Exercice 28 du TP.** Écrire des fonctions qui mettent à jour une structure de type \`character\` (définie à l'exercice 26, fournie ici avec \`print_character\`) en utilisant le passage par valeur et par adresse.

- \`level_up_by_value\` : prend un \`character\` **par valeur**, incrémente son niveau de 1, puis affiche \`-- level_up_by_value --\` et le personnage **à l'intérieur de la fonction**.
- \`heal_by_address\` : prend un \`character\` **par adresse** (pointeur), ajoute 20 points de vie, puis affiche \`-- heal_by_address --\` et le personnage.
- Dans \`main\` : créez le personnage (Hero, 1, 100) et affichez-le ; appelez \`level_up_by_value\` puis \`heal_by_address\` ; enfin affichez \`-- Final --\` et l'état final du personnage.`,
    starter: String.raw`#include <stdio.h>

` + CHAR_STRUCT + String.raw`
// À compléter : level_up_by_value et heal_by_address

int main()
{
    struct character hero = { .level = 1, .name = "Hero", .health = 100 };
    print_character(hero);
    // À compléter
    return 0;
}
`,
    tests: [{ name: 'Hero', out: EX28_OUT }],
    noWarnings: true,
    must: [['level_up_by_value\\s*\\(\\s*struct\\s+character\\s+\\w+\\s*\\)', '`level_up_by_value` prend un `struct character` (par valeur).'], ['heal_by_address\\s*\\(\\s*struct\\s+character\\s*\\*\\s*\\w+\\s*\\)', '`heal_by_address` prend un `struct character *` (par adresse).']],
    hints: ['`void level_up_by_value(struct character c) { c.level += 1; printf("-- level_up_by_value --\\n"); print_character(c); }`', '`void heal_by_address(struct character *c) { c->health += 20; … print_character(*c); }` — `*c` est la structure pointée.', 'Dans main : `level_up_by_value(hero); heal_by_address(&hero); printf("-- Final --\\n"); print_character(hero);`'],
    solution: String.raw`#include <stdio.h>

` + CHAR_STRUCT + String.raw`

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

int main()
{
    struct character hero = { .level = 1, .name = "Hero", .health = 100 };
    print_character(hero);
    level_up_by_value(hero);
    heal_by_address(&hero);
    printf("-- Final --\n");
    print_character(hero);
    return 0;
}
`,
    solExpl: 'C\'est la solution 27 du prof. Observe la sortie : dans `level_up_by_value`, le niveau affiché est 2… mais à la fin il vaut toujours 1. Les points de vie, eux, sont bien passés à 120.'
  },
  {
    id: 'struct-qcm-ex28', type: 'qcm', title: 'TP exercice 28 : questions de compréhension', skills: ['struct.fn', 'types.sizes'],
    q: 'Les questions de compréhension de l\'exercice 28 (avec `struct character { char name[50]; unsigned int level; unsigned int health; };`). Quelles affirmations sont vraies ?',
    choices: [
      { t: 'La modification du niveau dans `level_up_by_value` n\'affecte pas le personnage original, parce que la fonction modifie une **copie** (qui se trouve dans le cadre de pile de la fonction).', ok: true, why: 'C\'est la réponse du corrigé.' },
      { t: 'Pour l\'argument de `level_up_by_value`, la pile reçoit `sizeof(struct character)` octets : au minimum 58 (50 + 4 + 4), en pratique 60 avec le padding.', ok: true, why: '50 octets de nom, puis 2 octets de padding pour aligner `level` sur un multiple de 4, puis 4 + 4. Le corrigé dit « sizeof(struct character) (i.e. minimum 58 octets) ».' },
      { t: 'Pour l\'argument de `heal_by_address`, la pile reçoit aussi 60 octets.', why: 'On ne copie qu\'une **adresse** : 8 octets (sur une machine 64 bits), quelle que soit la taille de la structure.' },
      { t: 'Passer une grosse structure par adresse évite une copie coûteuse, même si la fonction ne la modifie pas.', ok: true, why: 'C\'est la raison pour laquelle on passe souvent les structures par pointeur.' }
    ]
  },
  {
    id: 'struct-bug-fleche', type: 'bug', title: 'Chasse au bug : point ou flèche ?', skills: ['struct.fn'],
    q: `La fonction \`deplacer\` doit translater un point **de l'appelant**. Le programme ne compile pas : lis le message d'erreur (il propose même la correction) et corrige la fonction. Résultat attendu : \`(4, 0)\`.`,
    starter: String.raw`#include <stdio.h>

struct Point {
    int x;
    int y;
};

void deplacer(struct Point *p, int dx, int dy) {
    p.x = p.x + dx;
    p.y = p.y + dy;
}

int main(void)
{
    struct Point a = {1, 2};
    deplacer(&a, 3, -2);
    printf("(%d, %d)\n", a.x, a.y);
    return 0;
}
`,
    tests: [{ name: 'déplacement', out: '(4, 0)\n' }],
    noWarnings: true,
    must: [['deplacer\\s*\\(\\s*struct\\s+Point\\s*\\*', 'Garde le paramètre pointeur (`struct Point *p`) : c\'est lui qui permet de modifier le point de main.']],
    hints: ['`p` est un **pointeur** vers une structure : pour atteindre un membre, il faut `->`.', '`p->x = p->x + dx;` (ou `p->x += dx;`).'],
    solution: String.raw`#include <stdio.h>

struct Point {
    int x;
    int y;
};

void deplacer(struct Point *p, int dx, int dy) {
    p->x = p->x + dx;
    p->y = p->y + dy;
}

int main(void)
{
    struct Point a = {1, 2};
    deplacer(&a, 3, -2);
    printf("(%d, %d)\n", a.x, a.y);
    return 0;
}
`,
    after: `> [!attention]
> Ne « corrige » pas en enlevant l'étoile du paramètre (\`struct Point p\`) : ça compilerait, mais la fonction modifierait une **copie** et le point de main ne bougerait pas.`
  },
  {
    id: 'struct-tp-ex29', type: 'code', title: 'TP exercice 29 : Point2D et Rectangle', skills: ['struct.basics', 'struct.fn'],
    q: `**Exercice 29 du TP.**

- Déclarez une structure \`Point2D\` contenant deux champs \`x\` et \`y\` (coordonnées **réelles**, des \`double\`).
- Déclarez une structure \`Rectangle\` contenant deux champs \`top_left\` et \`bottom_right\` (des \`struct Point2D\`).
- Écrivez une fonction \`double compute_area(struct Rectangle r)\` qui calcule et retourne l'aire du rectangle (largeur × hauteur).
- Écrivez une fonction \`void scale_rectangle(struct Rectangle *r, double factor)\` qui **modifie** le rectangle pour l'agrandir du facteur donné (largeur et hauteur multipliées par factor ; un des coins reste fixe) et ne retourne rien.

Comme dans le corrigé, l'axe y est orienté **vers le haut** : le coin haut-gauche a le plus grand y. Le \`main\` fourni lit les 4 coordonnées, affiche l'aire, agrandit d'un facteur 2 et réaffiche l'aire.`,
    starter: String.raw`#include <stdio.h>

// À compléter : struct Point2D, struct Rectangle, compute_area, scale_rectangle

` + RECT_MAIN,
    tests: [
      { name: '(20, 50) (25, 40)', stdin: '20 50 25 40\n', out: 'aire avant : 50.00\naire apres : 200.00\n' },
      { name: 'carré unité', stdin: '0 1 1 0\n', out: 'aire avant : 1.00\naire apres : 4.00\n' },
      { name: 'réels', stdin: '-1.5 2 1 0.5\n', out: 'aire avant : 3.75\naire apres : 15.00\n' }
    ],
    noWarnings: true,
    must: [['struct\\s+Point2D\\s*\\{[^}]*double', '`struct Point2D` a des coordonnées réelles (`double`).'], ['struct\\s+Rectangle\\s*\\{[^}]*struct\\s+Point2D\\s+top_left[^}]*bottom_right', '`struct Rectangle` contient `struct Point2D top_left` et `bottom_right`.'], ['scale_rectangle\\s*\\(\\s*struct\\s+Rectangle\\s*\\*', '`scale_rectangle` doit recevoir l\'**adresse** du rectangle pour le modifier.']],
    hints: ['Largeur : `r.bottom_right.x - r.top_left.x` ; hauteur : `r.top_left.y - r.bottom_right.y`.', 'Dans scale_rectangle, r est un pointeur : `r->bottom_right.x`. Calcule la largeur l et la hauteur h, puis place le nouveau coin : par exemple `r->bottom_right.x = r->top_left.x + l * factor;` et `r->bottom_right.y = r->top_left.y - h * factor;`.'],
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
    double h = r.top_left.y - r.bottom_right.y;
    double l = r.bottom_right.x - r.top_left.x;
    return h * l;
}

void scale_rectangle(struct Rectangle *r, double factor) {
    double h = r->top_left.y - r->bottom_right.y;
    double l = r->bottom_right.x - r->top_left.x;
    r->top_left.y = r->bottom_right.y + h * factor;
    r->top_left.x = r->bottom_right.x - l * factor;
}

` + RECT_MAIN,
    solExpl: `C'est la solution 28 du prof, avec des \`double\` comme le demande l'énoncé (le prof a utilisé des \`int\` et le format \`"area before scaling : %d\\n"\`). Il garde le coin **bas-droit** fixe et déplace le coin haut-gauche. Note : dans \`scanf\`, \`&r.top_left.x\` est l'adresse du membre x du membre top_left (le \`&\` s'applique à toute l'expression \`r.top_left.x\`).`
  },
  {
    id: 'struct-typedef', type: 'lesson', title: 'typedef et tableaux de structures', skills: ['struct.typedef'],
    body: `## typedef : donner un nom court à un type

Écrire \`struct character\` partout est long. \`typedef\` crée un **alias** (un autre nom) pour un type existant :

\`\`\`c
typedef struct character Character;   /* Character ⟺ struct character */
typedef unsigned int uint;            /* marche avec n'importe quel type */
\`\`\`

On le combine souvent avec la définition :

\`\`\`c
typedef struct {
    char nom[20];
    double note;
} Etudiant;                 /* le nom du type est à la FIN */

Etudiant e = {"Alice", 15.5};     /* plus besoin du mot struct */
\`\`\`

> [!attention]
> Avec \`typedef struct { … } Etudiant;\`, le type s'appelle **seulement** \`Etudiant\` (\`struct Etudiant\` n'existe pas). Pour une structure qui se contient elle-même par un pointeur (listes chaînées, chapitre 11), il faut nommer les deux : \`typedef struct Noeud { int val; struct Noeud *suivant; } Noeud;\`

## Tableaux de structures

Un tableau de structures se déclare et se parcourt comme les autres :

\`\`\`c
Etudiant promo[3] = { {"Alice", 15.5}, {"Bob", 9}, {"Chloe", 12} };
for (int i = 0; i < 3; i++) {
    printf("%s : %.1f\\n", promo[i].nom, promo[i].note);   /* case i, puis membre */
}
promo[1].nom[0]          /* 'B' : case 1, membre nom, caractère 0 */
\`\`\`

Passé à une fonction, il se **dégrade en pointeur** (comme tout tableau) : la fonction peut modifier les cases, et il faut lui passer la longueur.

\`\`\`c
void bonus(Etudiant tab[], int n) {          /* ou Etudiant *tab */
    for (int i = 0; i < n; i++) {
        tab[i].note += 1;                     /* tab[i] est une structure : le point */
    }
}
\`\`\`

Avec un pointeur sur une case : \`Etudiant *p = &promo[2];\` puis \`p->note\` ; et \`(p + 1)\` pointe sur la case suivante.

> [!examen]
> Les sujets d'examen utilisent des tableaux de structures (un tableau de \`struct dummy\`, un histogramme de jours…) et des fonctions qui les remplissent par pointeur.`,
    tryCode: String.raw`#include <stdio.h>

typedef struct {
    char nom[20];
    double note;
} Etudiant;

void bonus(Etudiant tab[], int n) {
    for (int i = 0; i < n; i++) {
        tab[i].note += 1;
    }
}

int main(void)
{
    Etudiant promo[3] = { {"Alice", 15.5}, {"Bob", 9}, {"Chloe", 12} };
    bonus(promo, 3);
    for (int i = 0; i < 3; i++) {
        printf("%s : %.1f\n", promo[i].nom, promo[i].note);
    }
    Etudiant *p = &promo[2];
    printf("%c %.1f\n", promo[1].nom[0], p->note);
    return 0;
}
`
  },
  {
    id: 'struct-predict-tab', type: 'predict', title: 'Prédire : tableau de structures', skills: ['struct.typedef', 'struct.fn'],
    code: String.raw`#include <stdio.h>

typedef struct {
    char lettre;
    int nb;
} Compteur;

void compter(Compteur *c, char x) {
    if (c->lettre == x) {
        c->nb++;
    }
}

int main(void)
{
    Compteur t[3] = { {'a', 0}, {'b', 0}, {'c', 10} };
    char mot[] = "abracadabra";
    for (int i = 0; mot[i] != '\0'; i++) {
        for (int k = 0; k < 3; k++) {
            compter(&t[k], mot[i]);
        }
    }
    for (int k = 0; k < 3; k++) {
        printf("%c:%d ", t[k].lettre, t[k].nb);
    }
    printf("\n");
    Compteur *p = t + 1;
    p->nb = p[1].nb - p->nb;
    printf("%d %d\n", t[1].nb, (p - 1)->nb);
    return 0;
}
`,
    rows: 2,
    expl: '« abracadabra » contient 5 a, 2 b et 1 c : `a:5 b:2 c:11` (c partait de 10). Puis p pointe sur t[1] : `p[1]` est t[2] (11), donc t[1].nb = 11 − 2 = 9 ; `(p - 1)` est t[0] (5).'
  },
  {
    id: 'struct-code-promo', type: 'code', title: 'Le meilleur étudiant', skills: ['struct.typedef', 'struct.fn', 'arr.algo'],
    q: `Avec le type \`Etudiant\` fourni, écris :

- \`int meilleur(Etudiant tab[], int n)\` qui renvoie l'**indice** de l'étudiant qui a la meilleure note (le premier en cas d'égalité) ;
- \`double moyenne(Etudiant tab[], int n)\` qui renvoie la moyenne des notes.

Le \`main\` fourni lit n, puis n lignes « nom note ».`,
    starter: String.raw`#include <stdio.h>

typedef struct {
    char nom[20];
    double note;
} Etudiant;

// À compléter : meilleur et moyenne

` + ETU_MAIN,
    tests: [
      { name: '3 étudiants', stdin: '3\nAlice 15.5\nBob 9\nChloe 17\n', out: 'meilleur : Chloe (17.0)\nmoyenne : 13.83\n' },
      { name: 'premier en cas d\'égalité', stdin: '3\nZoe 12\nYann 14\nXavier 14\n', out: 'meilleur : Yann (14.0)\nmoyenne : 13.33\n' },
      { name: 'un seul', stdin: '1\nSeul 10\n', out: 'meilleur : Seul (10.0)\nmoyenne : 10.00\n' },
      { name: 'meilleur au début', stdin: '4\nAda 20\nBen 3\nCyd 5\nDan 0\n', out: 'meilleur : Ada (20.0)\nmoyenne : 7.00\n' }
    ],
    noWarnings: true,
    hints: ['meilleur : garde l\'indice `im = 0`, puis pour i de 1 à n − 1 : `if (tab[i].note > tab[im].note) im = i;` (strictement plus grand : le premier reste en cas d\'égalité).', 'moyenne : somme des `tab[i].note` dans un `double`, divisée par n.'],
    solution: String.raw`#include <stdio.h>

typedef struct {
    char nom[20];
    double note;
} Etudiant;

int meilleur(Etudiant tab[], int n) {
    int im = 0;
    for (int i = 1; i < n; i++) {
        if (tab[i].note > tab[im].note) {
            im = i;
        }
    }
    return im;
}

double moyenne(Etudiant tab[], int n) {
    double somme = 0;
    for (int i = 0; i < n; i++) {
        somme += tab[i].note;
    }
    return somme / n;
}

` + ETU_MAIN,
    solExpl: 'On renvoie un **indice** plutôt qu\'une copie de l\'étudiant : main peut alors afficher (ou modifier) la bonne case. On aurait aussi pu renvoyer un pointeur `Etudiant *` vers la case.'
  },
  {
    id: 'struct-code-fraction', type: 'code', title: 'Fractions : initialiser, afficher, multiplier', skills: ['struct.fn', 'struct.typedef'],
    q: `On définit \`typedef struct { int num; int den; } Fraction;\`. Écris :

1. \`void init(Fraction *f, int num, int den)\` qui remplit la fraction **pointée** ;
2. \`void afficher(Fraction f)\` qui affiche \`num/den\` suivi d'un saut de ligne ;
3. \`Fraction multiplier(Fraction a, Fraction b)\` qui **renvoie** le produit (sans simplifier).

Le \`main\` fourni lit deux fractions (4 entiers), les initialise avec \`init\`, puis affiche les deux et leur produit.`,
    starter: String.raw`#include <stdio.h>

typedef struct {
    int num;
    int den;
} Fraction;

// À compléter : init, afficher, multiplier

int main(void)
{
    int a, b, c, d;
    scanf("%d %d %d %d", &a, &b, &c, &d);
    Fraction f, g;
    init(&f, a, b);
    init(&g, c, d);
    afficher(f);
    afficher(g);
    afficher(multiplier(f, g));
    return 0;
}
`,
    tests: [{ name: '1/2 × 3/4', stdin: '1 2 3 4\n', out: '1/2\n3/4\n3/8\n' }, { name: 'négatif', stdin: '-2 3 5 7\n', out: '-2/3\n5/7\n-10/21\n' }, { name: 'sans simplifier', stdin: '2 4 2 4\n', out: '2/4\n2/4\n4/16\n' }],
    noWarnings: true,
    must: [['void\\s+init\\s*\\(\\s*Fraction\\s*\\*', '`init` reçoit l\'**adresse** de la fraction : `void init(Fraction *f, int num, int den)`.'], ['Fraction\\s+multiplier\\s*\\(', '`multiplier` renvoie une `Fraction`.']],
    hints: ['init : `f->num = num; f->den = den;`', 'afficher : `printf("%d/%d\\n", f.num, f.den);` (f est une copie : le point).', 'multiplier : `Fraction r = { a.num * b.num, a.den * b.den }; return r;`'],
    solution: String.raw`#include <stdio.h>

typedef struct {
    int num;
    int den;
} Fraction;

void init(Fraction *f, int num, int den) {
    f->num = num;
    f->den = den;
}

void afficher(Fraction f) {
    printf("%d/%d\n", f.num, f.den);
}

Fraction multiplier(Fraction a, Fraction b) {
    Fraction r = { a.num * b.num, a.den * b.den };
    return r;
}

int main(void)
{
    int a, b, c, d;
    scanf("%d %d %d %d", &a, &b, &c, &d);
    Fraction f, g;
    init(&f, a, b);
    init(&g, c, d);
    afficher(f);
    afficher(g);
    afficher(multiplier(f, g));
    return 0;
}
`,
    solExpl: 'Les trois façons de faire circuler une structure : par adresse pour la **remplir** (init), par valeur pour la **lire** (afficher), et en valeur de **retour** (multiplier). C\'est le schéma de l\'exercice 2 de l\'examen 1 (une fonction init qui remplit une structure, puis une fonction d\'affichage).'
  },
  {
    id: 'struct-qcm-acces', type: 'qcm', title: 'Accéder au bon membre', skills: ['struct.fn', 'struct.typedef'],
    q: 'On a `struct Rectangle r;`, `struct Rectangle *pr = &r;` et `struct Rectangle tab[4];` (avec les structures de l\'exercice 29). Quelles expressions désignent bien un `double` ?',
    choices: [
      { t: '`r.top_left.x`', ok: true, why: 'Structure → `.` → structure → `.` → double.' },
      { t: '`pr->top_left.x`', ok: true, why: 'pr est un pointeur (→), pr->top_left est une structure (.).' },
      { t: '`pr.top_left.x`', why: 'pr est un pointeur : « \'pr\' is a pointer; did you mean to use \'->\'? ».' },
      { t: '`(*pr).bottom_right.y`', ok: true, why: 'Équivalent à `pr->bottom_right.y`.' },
      { t: '`tab[2].top_left->y`', why: '`tab[2].top_left` est une structure, pas un pointeur : `tab[2].top_left.y`.' },
      { t: '`(tab + 1)->bottom_right.x`', ok: true, why: '`tab + 1` est l\'adresse de la case 1 : `(tab + 1)->…` ⟺ `tab[1].…`.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.structures = `## Définir, initialiser, accéder

\`\`\`c
struct character {
    char name[50];
    unsigned int level;
    unsigned int health;
};                                              /* ; obligatoire ! */

struct character hero = {"Hero", 1, 100};
struct character h2 = { .level = 1, .name = "Hero", .health = 100 };
hero.level++;                                  /* . pour une structure */
strcpy(hero.name, "Zelda");                    /* pas hero.name = "…" */
\`\`\`

- Le type s'écrit \`struct character\` (sauf typedef).
- Affectation = **copie de tous les membres** (tableaux compris). Pas de \`==\` entre structures.
- Padding : \`sizeof\` peut être plus grand que la somme des membres (60 au lieu de 58 ici).

## Fonctions

\`\`\`c
void level_up_by_value(struct character c) { c.level++; }      /* copie : sans effet dehors */
void heal_by_address(struct character *c) { c->health += 20; } /* modifie l'original */
heal_by_address(&hero);
struct Point milieu(struct Point a, struct Point b);            /* renvoyer une structure */
\`\`\`

- \`p->membre\` ⟺ \`(*p).membre\`. Pointeur à gauche → \`->\` ; structure → \`.\`.
- \`r->top_left.x\` : pointeur puis structure.
- Par valeur : copie de sizeof(struct) octets ; par adresse : 8 octets.

## typedef et tableaux

\`\`\`c
typedef struct { char nom[20]; double note; } Etudiant;
Etudiant promo[3];
promo[i].note           /* case i, membre note */
void f(Etudiant tab[], int n);   /* dégradation en pointeur, comme tout tableau */
typedef struct Noeud { int v; struct Noeud *suiv; } Noeud;   /* auto-référence */
\`\`\`

## Erreurs de gcc à reconnaître

- *expected ';', identifier or '(' before 'int'* → \`;\` oublié après \`}\` de la structure.
- *'p' is a pointer; did you mean to use '->'?*
- *invalid type argument of '->' (have 'struct Point')* → c'est une structure : \`.\`
- *unknown type name 'Point'; use 'struct' keyword*.
- *has no member named 'z'*.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
