/* Chapitre 12 : préprocesseur, prototypes, étapes de la compilation, compilation séparée et Makefile.
   Les exemples preprocessor.c, preproc.c, scanf.c, scanf_argc.c, prototype.c et sqrt.c reprennent ceux du cours. */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'modules');
if (!ch) return;

/* ---------- aides pour vérifier les objectifs du terminal ---------- */
// événements gcc déclenchés par la dernière commande make
const madeBy = (ctx) => { const hh = ctx.history; let i = hh.length - 1; while (i >= 0 && !(hh[i].type === 'cmd' && hh[i].name === 'make')) i--; return hh.slice(i + 1).filter((e) => e.type === 'gcc'); };
const compiledBy = (ctx, f) => madeBy(ctx).some((g) => g.mode === 'c' && g.ok && g.file === f);
const linkedBy = (ctx) => madeBy(ctx).some((g) => g.mode === 'link' && g.ok);
const isExe = (ws, n) => { const x = ws.fs.get(n); return !!(x && x.exe); };
const out = (ev) => (ev.type === 'run' && ev.result ? ev.result.stdout || '' : '');
const undefRef = (ev, name) => ev.type === 'gcc' && ev.mode === 'link' && !ev.ok && ev.build && (ev.build.linkErrors || []).some((e) => e.kind === 'undefined' && (!name || e.name === name));

/* ---------- les programmes du cours ---------- */
const PREPROCESSOR = String.raw`#include <stdio.h>

#define MY_CONST 42
#define SQUARE(x) x * x

int main(void) {
    int a = 3;

    int b = SQUARE(a + 1);   // a + 1 * a + 1
    printf("b vaut %d\n", b);

    int c = SQUARE((a + 1)); // (a + 1) * (a + 1)
    printf("c vaut %d\n", c);

    // défini dans le fichier
    printf("MY_CONST vaut %d\n", MY_CONST);
    // passé en argument de gcc
    printf("OTHER_CONST vaut %d\n", OTHER_CONST);
    return 0;
}
`;

const PREPROC = String.raw`#include <stdio.h>

int main(void) {

    #ifndef VAL
        printf("-DVAL=<val> required\n");
    #else
        #if VAL > 0
            printf("VAL est positif\n");
        #elif VAL < 0
            printf("VAL est négatif\n");
        #else
            printf("VAL vaut 0\n");
        #endif
    #endif

    return 0;
}
`;

const SCANF_COUNT = String.raw`#include <stdio.h>

// C preprocessor
#ifndef COUNT
#define COUNT 10
#endif

int main(void) {

    int array[COUNT] = {0};
    for (int i = 0; i < COUNT; i++) {
        scanf("%d", &array[i]);
    }
    for (int i = 0; i < COUNT; i++) {
        printf("%d ", array[i]);
    }
    printf("\n");
    return 0;
}
`;

const SCANF_ARGC = String.raw`#include <stdio.h>

int main(int argc, char *argv[]) {
    // ne faites pas ça
    int array[argc];
    for (int i = 0; i < argc; i++) {
        scanf("%d", &array[i]);
    }
    printf("---\ninputs :\n");
    for (int i = 0; i < argc; i++) {
        printf("%d ", array[i]);
    }
    printf("\n");
    return 0;
}
`;

const PROTOTYPE = String.raw`#include <stdio.h>

int is_odd(int n);

int is_even(int n) {
    if (n == 0)
        return 1;
    else
        return is_odd(n - 1);
}

int is_odd(int n) {
    if (n == 0)
        return 0;
    else
        return is_even(n - 1);
}

int main(void) {
    int num = 7;
    // opérateur ternaire :
    // <cond> ? <expr> : <alt> (si <cond> alors <expr> sinon <alt>)
    printf("%d is even? %s\n", num, is_even(num) ? "Yes" : "No");
    printf("%d is odd? %s\n", num, is_odd(num) ? "Yes" : "No");
    return 0;
}
`;

const SQRT = String.raw`#include <stdlib.h>
#include <stdio.h>
#include <math.h> // pour sqrt

int main(int argc, char *argv[]) {
    if (argc < 2) {
        printf("Usage: $ %s <float>\n", argv[0]);
        return EXIT_FAILURE;
    }

    // Pour l'exemple : atof marche aussi,
    // mais ne détecte pas les erreurs
    char *res = NULL;
    float f = strtof(argv[1], &res);
    if (res == argv[1]) {
        printf("%s is not a float\n", argv[1]);
        return EXIT_FAILURE;
    }
    printf("sqrt(%f) = %f\n", f, sqrt(f));
    return EXIT_SUCCESS;
}
`;

/* ---------- le projet « notes » : un module stats ---------- */
const STATS_H = String.raw`#ifndef STATS_H
#define STATS_H

int somme(const int tab[], int n);
double moyenne(const int tab[], int n);
int maximum(const int tab[], int n);

#endif
`;

const STATS_C = String.raw`#include "stats.h"

int somme(const int tab[], int n) {
    int s = 0;
    for (int i = 0; i < n; i++)
        s += tab[i];
    return s;
}

double moyenne(const int tab[], int n) {
    return (double)somme(tab, n) / n;
}

int maximum(const int tab[], int n) {
    int m = tab[0];
    for (int i = 1; i < n; i++)
        if (tab[i] > m)
            m = tab[i];
    return m;
}
`;

const NOTES_MAIN = String.raw`#include <stdio.h>
#include "stats.h"

int main(void) {
    int notes[] = {12, 8, 15, 10, 17};
    int n = sizeof(notes) / sizeof(notes[0]);

    printf("somme : %d\n", somme(notes, n));
    printf("moyenne : %.2f\n", moyenne(notes, n));
    printf("max : %d\n", maximum(notes, n));
    return 0;
}
`;

// le Makefile du projet, écrit « en clair » (sans variables automatiques)
const MAKEFILE_OK = `# Makefile du projet « notes »
CC = gcc
CFLAGS = -Wall -Wextra

notes: main.o stats.o
\t$(CC) main.o stats.o -o notes

main.o: main.c stats.h
\t$(CC) $(CFLAGS) -c main.c

stats.o: stats.c stats.h
\t$(CC) $(CFLAGS) -c stats.c

clean:
\trm -f *.o notes

.PHONY: clean
`;
// la même chose, avec 4 espaces au lieu d'une tabulation ligne 9
const MAKEFILE_BUG = MAKEFILE_OK.replace('\t$(CC) $(CFLAGS) -c main.c', '    $(CC) $(CFLAGS) -c main.c');

// la version compacte, avec les variables automatiques
const MAKEFILE_AUTO = `CC = gcc
CFLAGS = -Wall -Wextra

notes: main.o stats.o
\t$(CC) $^ -o $@

main.o: main.c stats.h
\t$(CC) $(CFLAGS) -c $<

stats.o: stats.c stats.h
\t$(CC) $(CFLAGS) -c $<

clean:
\trm -f *.o notes

.PHONY: clean
`;

/* ---------- le projet « texte » : un module chaine ---------- */
const CHAINE_H = String.raw`#ifndef CHAINE_H
#define CHAINE_H

int longueur(const char *s);
int compter(const char *s, char c);
void majuscules(char *s);

#endif
`;

const CHAINE_MAIN = String.raw`#include <stdio.h>
#include <string.h>
#include "chaine.h"

int main(void) {
    char ligne[100];
    if (fgets(ligne, sizeof(ligne), stdin) == NULL)
        return 1;
    ligne[strcspn(ligne, "\n")] = '\0';   // enlève le '\n' gardé par fgets

    printf("longueur : %d\n", longueur(ligne));
    printf("espaces : %d\n", compter(ligne, ' '));
    majuscules(ligne);
    printf("%s\n", ligne);
    return 0;
}
`;

const CHAINE_C = String.raw`#include "chaine.h"

int longueur(const char *s) {
    int n = 0;
    while (s[n] != '\0')
        n++;
    return n;
}

int compter(const char *s, char c) {
    int n = 0;
    for (int i = 0; s[i] != '\0'; i++)
        if (s[i] == c)
            n++;
    return n;
}

void majuscules(char *s) {
    for (int i = 0; s[i] != '\0'; i++)
        if (s[i] >= 'a' && s[i] <= 'z')
            s[i] = s[i] - 'a' + 'A';
}
`;

const CHAINE_MAKEFILE_START = `# Makefile du projet « texte » : écris les règles ici.
#  - l'exécutable texte est fabriqué à partir de main.o et chaine.o
#  - main.o à partir de main.c (qui inclut chaine.h)
#  - chaine.o à partir de chaine.c (qui inclut chaine.h)
#  - clean supprime les .o et l'exécutable
# Rappel : chaque commande commence par une TABULATION (touche Tab).
`;

const CHAINE_MAKEFILE = `CC = gcc
CFLAGS = -Wall -Wextra

texte: main.o chaine.o
\t$(CC) main.o chaine.o -o texte

main.o: main.c chaine.h
\t$(CC) $(CFLAGS) -c main.c

chaine.o: chaine.c chaine.h
\t$(CC) $(CFLAGS) -c chaine.c

clean:
\trm -f *.o texte

.PHONY: clean
`;

const MOY_BUG = String.raw`#include <stdio.h>

int main(void) {
    int notes[] = {12, 8, 15, 10, 17};
    printf("somme : %d\n", somme(notes, 5));
    printf("moyenne : %.2f\n", moyenne(notes, 5));
    return 0;
}

int somme(int tab[], int n) {
    int s = 0;
    for (int i = 0; i < n; i++)
        s += tab[i];
    return s;
}

double moyenne(int tab[], int n) {
    return (double)somme(tab, n) / n;
}
`;
const MOY_FIX = MOY_BUG.replace('#include <stdio.h>\n', '#include <stdio.h>\n\nint somme(int tab[], int n);\ndouble moyenne(int tab[], int n);\n');

ch.intro = `Jusqu'ici, tous tes programmes tenaient dans un seul fichier, compilé d'une seule commande. Ce chapitre ouvre la « boîte noire » de gcc : le **préprocesseur** (les lignes en \`#\`), les **prototypes**, les **trois étapes** de la compilation (et les erreurs propres à chacune), puis la **compilation séparée** d'un projet en plusieurs fichiers (\`.h\` + \`.c\`), et enfin **make** et le **Makefile**, qui recompilent pour toi uniquement ce qui a changé. Tous les exemples du cours sont là (preprocessor.c, preproc.c, prototype.c, sqrt.c…) : tu vas les compiler dans le terminal, avec les vraies options de gcc (\`-D\`, \`-E\`, \`-c\`, \`-lm\`).`;

ch.items = [
  /* =================== 1. Le préprocesseur =================== */
  {
    id: 'mod-pp-lesson', type: 'lesson', title: 'Le préprocesseur : #include et #define', skills: ['mod.pp'],
    body: `Avant de compiler ton programme, gcc le fait passer par le **préprocesseur**. C'est un outil très simple : il lit ton fichier comme du **texte**, et il exécute les lignes qui commencent par \`#\` (les **directives**). Il ne connaît rien au C : pas de types, pas de variables, pas de calcul. Il fait du **rechercher / remplacer**, puis il donne le texte obtenu au vrai compilateur.

Tu t'en sers depuis ton tout premier programme :

| Directive | Ce que fait le préprocesseur |
|---|---|
| \`#include <stdio.h>\` | remplace la ligne par **tout le contenu** du fichier \`/usr/include/stdio.h\` (les prototypes de printf, scanf…) |
| \`#include "stats.h"\` | pareil avec **ton** fichier, cherché d'abord dans le dossier du \`.c\` |
| \`#define N 10\` | à partir de cette ligne, remplace chaque **mot** \`N\` par le texte \`10\` |
| \`#define CARRE(x) ((x) * (x))\` | une **macro à paramètre** : \`CARRE(a + 1)\` devient \`((a + 1) * (a + 1))\` |

Il supprime aussi tous les **commentaires**.

## #define : une constante, sans variable

\`\`\`c
#define TAILLE 10
int tab[TAILLE];             /* le compilateur voit : int tab[10]; */
for (int i = 0; i < TAILLE; i++)
\`\`\`

Pour changer la taille partout, on change **une** ligne. Trois règles :
- pas de \`=\` et pas de \`;\` : **tout** ce qui suit le nom, jusqu'à la fin de la ligne, est recopié ;
- le nom s'écrit en **MAJUSCULES** (convention : on voit tout de suite que ce n'est pas une variable) ;
- le remplacement se fait mot par mot : \`TAILLE_MAX\` ou \`"TAILLE"\` (dans une chaîne) ne sont pas touchés.

## Les macros à paramètre : attention aux priorités

Une macro peut prendre des paramètres. Ça ressemble à une fonction, mais **ce n'en est pas une** : le préprocesseur recopie le **texte** de l'argument à la place du paramètre, sans rien calculer. C'est l'exemple du cours :

\`\`\`c
#define SQUARE(x) x * x

int b = SQUARE(a + 1);      /* devient  a + 1 * a + 1      : 3 + 3 + 1 = 7 (pas 16 !) */
int c = SQUARE((a + 1));    /* devient  (a + 1) * (a + 1)  : 16 */
\`\`\`

La bonne façon d'écrire une macro : des parenthèses autour de **chaque** paramètre, **et** autour du tout :

\`\`\`c
#define CARRE(x) ((x) * (x))
\`\`\`

> [!attention]
> Pas d'espace entre le nom de la macro et la parenthèse : \`#define CARRE (x) ...\` définit une macro **sans** paramètre nommée CARRE, qui vaut \`(x) ...\` !

Clique sur chaque ligne du programme du cours pour voir ce que le préprocesseur en fait :`,
    annot: [
      { code: '#include <stdio.h>', expl: 'Directive (elle commence par `#`). Le préprocesseur remplace cette ligne par tout le fichier `/usr/include/stdio.h` : des centaines de lignes de déclarations, dont le prototype de `printf`.' },
      { code: '' },
      { code: '#define MY_CONST 42', expl: 'Définit la macro `MY_CONST`. À partir d\'ici, chaque mot `MY_CONST` du fichier est remplacé par le texte `42`, **avant** la compilation. Le compilateur ne verra jamais le nom MY_CONST.',
        words: [['#define', 'directive : « définis un remplacement ».'], ['MY_CONST', 'le nom de la macro, en MAJUSCULES par convention.'], ['42', 'le texte de remplacement : tout ce qui suit le nom jusqu\'à la fin de la ligne. Ni `=`, ni `;`.']] },
      { code: '#define SQUARE(x) x * x', expl: 'Une macro à paramètre : `SQUARE(quelque chose)` sera remplacé par `quelque chose * quelque chose`, en recopiant **le texte exact** de l\'argument. Sans parenthèses, c\'est un piège (lignes 9 et 12).',
        words: [['SQUARE(x)', 'la parenthèse est **collée** au nom : c\'est ce qui en fait une macro à paramètre.'], ['x * x', 'le modèle : chaque `x` sera remplacé par le texte de l\'argument.']] },
      { code: '' },
      { code: 'int main(void) {' },
      { code: '    int a = 3;' },
      { code: '' },
      { code: '    int b = SQUARE(a + 1);   // a + 1 * a + 1', expl: 'Le texte de l\'argument est `a + 1`. Le préprocesseur écrit `a + 1 * a + 1`. Le compilateur applique ensuite les priorités habituelles (`*` avant `+`) : `3 + (1 * 3) + 1` = **7**, et pas 16.' },
      { code: '    printf("b vaut %d\\n", b);', expl: 'Affiche `b vaut 7`.' },
      { code: '' },
      { code: '    int c = SQUARE((a + 1)); // (a + 1) * (a + 1)', expl: 'Ici l\'argument contient ses parenthèses : `(a + 1) * (a + 1)` = **16**. La vraie solution est de mettre ces parenthèses **dans** la macro : `#define SQUARE(x) ((x) * (x))`.' },
      { code: '    printf("c vaut %d\\n", c);', expl: 'Affiche `c vaut 16`.' },
      { code: '' },
      { code: '    // défini dans le fichier', expl: 'Les commentaires sont supprimés par le préprocesseur : le compilateur ne les voit jamais.' },
      { code: '    printf("MY_CONST vaut %d\\n", MY_CONST);', expl: 'Devient `printf("MY_CONST vaut %d\\n", 42);`. Le `MY_CONST` **entre guillemets** n\'est pas remplacé : le préprocesseur ne touche jamais au contenu des chaînes.' },
      { code: '    // passé en argument de gcc' },
      { code: '    printf("OTHER_CONST vaut %d\\n", OTHER_CONST);', expl: '`OTHER_CONST` n\'est défini **nulle part** dans le fichier ! Il est donné au moment de compiler, avec l\'option `-D` : `gcc -DOTHER_CONST=34 preprocessor.c -o preprocessor` revient à ajouter `#define OTHER_CONST 34` en haut du fichier. Sans `-D`, gcc s\'arrête : « \'OTHER_CONST\' undeclared ».',
        words: [['-DOTHER_CONST=34', '`-D` (*define*) suivi de `NOM=valeur`, collé ou non (`-D OTHER_CONST=34` marche aussi). Sans valeur (`-DDEBUG`), la macro vaut 1.']] },
      { code: '    return 0;' },
      { code: '}' }
    ],
    after: `Avec \`gcc -DOTHER_CONST=34 preprocessor.c -o preprocessor\`, le programme affiche :

\`\`\`term
b vaut 7
c vaut 16
MY_CONST vaut 42
OTHER_CONST vaut 34
\`\`\`

> [!retenir]
> Le préprocesseur fait du **rechercher / remplacer de texte**, avant la compilation. \`#define NOM texte\` : pas de \`=\`, pas de \`;\`. Dans une macro à paramètre, mets des parenthèses autour de chaque paramètre et autour du tout.`,
    tryCode: '// Dans le terminal du bac à sable, compile avec : gcc -DOTHER_CONST=34 main.c -o main\n// puis lance ./main. Essaie aussi sans le -D, et avec gcc -E main.c pour voir le texte produit.\n' + PREPROCESSOR
  },
  {
    id: 'mod-predict-macros', type: 'predict', title: 'Prédire : ce que deviennent les macros', skills: ['mod.pp', 'fn.ops'],
    q: 'Qu\'affiche ce programme ? Pour chaque `printf`, écris d\'abord (sur un brouillon) le texte que produit le préprocesseur, **puis** calcule avec les priorités du C.',
    code: String.raw`#include <stdio.h>

#define N 5
#define SQUARE(x) x * x
#define CARRE(x) ((x) * (x))
#define DOUBLE(x) (x) + (x)

int main(void) {
    int a = 3;
    printf("%d\n", SQUARE(a + 1));
    printf("%d\n", CARRE(a + 1));
    printf("%d\n", 10 * DOUBLE(2));
    printf("%d\n", N * N + 1);
    printf("%d\n", 100 / SQUARE(5));
    return 0;
}
`,
    rows: 5,
    expl: '`SQUARE(a + 1)` → `a + 1 * a + 1` = 3 + 3 + 1 = **7**. `CARRE(a + 1)` → `((a + 1) * (a + 1))` = **16** (la macro bien écrite). `10 * DOUBLE(2)` → `10 * (2) + (2)` = 20 + 2 = **22** : les parenthèses autour des paramètres ne suffisent pas, il en faut aussi autour du **tout** (`((x) + (x))` donnerait 40). `N * N + 1` → `5 * 5 + 1` = **26**. `100 / SQUARE(5)` → `100 / 5 * 5` : `/` et `*` ont la même priorité et se calculent de gauche à droite, donc (100 / 5) * 5 = **100** (et pas 100 / 25 = 4).'
  },
  {
    id: 'mod-qcm-define', type: 'qcm', title: 'Le piège du = et du ; dans un #define', skills: ['mod.pp'],
    q: 'Ce programme ne compile pas : gcc affiche « error: expected expression before \'=\' token » à la ligne 6. Pourquoi ?',
    code: String.raw`#include <stdio.h>

#define TAILLE = 10;

int main(void) {
    int tab[TAILLE];
    tab[0] = 1;
    printf("%d\n", tab[0]);
    return 0;
}
`,
    choices: [
      { t: 'Le préprocesseur remplace `TAILLE` par **tout** le texte `= 10;` : le compilateur voit `int tab[= 10;];`', ok: true, why: 'Exactement. `#define` n\'est pas une affectation : on écrit `#define TAILLE 10`, sans `=` ni `;`. L\'erreur est signalée à la ligne qui **utilise** la macro, pas à celle du `#define` : c\'est ce qui rend ce bug difficile à trouver.' },
      { t: 'Une macro doit avoir un type : il faut écrire `#define int TAILLE 10`', why: 'Une macro n\'a pas de type : c\'est du texte. `#define int TAILLE 10` remplacerait le mot `int` par `TAILLE 10` partout… catastrophe.' },
      { t: 'On ne peut pas utiliser une macro comme taille de tableau', why: 'Au contraire, c\'est l\'usage le plus courant (`int tab[TAILLE];` avec `#define TAILLE 10`) : après remplacement, le compilateur voit une vraie constante.' },
      { t: 'Il faut écrire `#define TAILLE(10)`', why: 'Ça définirait une macro à paramètre, et `10` n\'est pas un nom de paramètre valide : gcc refuse.' }
    ]
  },
  {
    id: 'mod-pp-cond-lesson', type: 'lesson', title: 'Compilation conditionnelle : #if, #ifdef, #ifndef et l\'option -D', skills: ['mod.pp'],
    body: `Le préprocesseur peut aussi **garder ou supprimer** des morceaux de code, selon les macros définies. C'est la *compilation conditionnelle* :

| Directive | Le code qui suit est gardé si… |
|---|---|
| \`#if EXPR\` | l'expression (calculée avec des entiers et des macros) est différente de 0 |
| \`#elif EXPR\` | les conditions précédentes étaient fausses et celle-ci est vraie (*else if*) |
| \`#else\` | aucune des conditions précédentes n'était vraie |
| \`#ifdef NOM\` | la macro NOM est définie (*if defined*) |
| \`#ifndef NOM\` | la macro NOM n'est **pas** définie (*if not defined*) |
| \`#endif\` | (ferme le bloc) |

Et \`#undef NOM\` supprime une macro.

Combinées à l'option **\`-D\`** de gcc, ces directives permettent de produire plusieurs programmes différents à partir du même fichier, **sans le modifier** :

| Commande | Équivaut à écrire en haut du fichier |
|---|---|
| \`gcc -DVAL=2 preproc.c\` | \`#define VAL 2\` |
| \`gcc -DVAL=-4 preproc.c\` | \`#define VAL -4\` |
| \`gcc -DDEBUG prog.c\` | \`#define DEBUG 1\` |

## Deux usages très courants

**Une valeur par défaut**, que l'on peut changer à la compilation (exemple scanf.c du cours) :

\`\`\`c
#ifndef COUNT
#define COUNT 10      /* seulement si on n'a pas donné -DCOUNT=… */
#endif
\`\`\`

**Des affichages de mise au point**, qui n'existent que si on compile avec \`-DDEBUG\` :

\`\`\`c
#ifdef DEBUG
    printf("i = %d, somme = %d\\n", i, somme);
#endif
\`\`\`

## Voir ce que produit le préprocesseur : gcc -E

\`gcc -E prog.c\` s'arrête **après** le préprocesseur et affiche le texte obtenu : plus de \`#define\`, plus de commentaires, les macros remplacées, les blocs \`#if\` faux supprimés (et des centaines de lignes pour chaque \`#include\` du système). Les lignes \`# 1 "prog.c"\` sont des repères pour le compilateur (fichier et numéro de ligne d'origine).

## Et les tableaux dont on ne connaît la taille qu'à l'exécution ?

Une taille donnée par \`#define\` ou \`-D\` est fixée **à la compilation** : pour la changer, il faut recompiler. Si la taille n'est connue qu'**à l'exécution**, il y a deux possibilités :
- le **VLA** (*Variable-Length Array*) : \`int array[argc];\`. Le tableau est dans la pile, sa taille est choisie à l'exécution puis ne change plus. L'option \`-Wvla\` le signale (« ISO C90 forbids variable length array »). Le cours dit clairement « ne faites pas ça » : aucune vérification possible si la taille est trop grande (la pile déborde et le programme plante), pas d'initialisation \`= {0}\` possible ;
- **malloc** (chapitre 10) : la bonne solution, avec un test d'échec.

Le programme \`preproc.c\` du cours, ligne par ligne :`,
    annot: [
      { code: '#include <stdio.h>' },
      { code: '' },
      { code: 'int main(void) {' },
      { code: '' },
      { code: '    #ifndef VAL', expl: 'Si la macro `VAL` n\'est **pas** définie (on a compilé sans `-DVAL=…`)… Les directives peuvent être indentées : seul compte le `#` en début de ligne (après les espaces).' },
      { code: '        printf("-DVAL=<val> required\\n");', expl: '… on garde ce `printf`, qui rappelle comment compiler.' },
      { code: '    #else', expl: 'Sinon (VAL est définie) : on garde le bloc suivant, jusqu\'au `#endif` correspondant.' },
      { code: '        #if VAL > 0', expl: '`#if` calcule une expression entière **pendant le préprocesseur** : `VAL` y est remplacé par sa valeur. Avec `-DVAL=2` : `2 > 0`, vrai.' },
      { code: '            printf("VAL est positif\\n");' },
      { code: '        #elif VAL < 0', expl: '`#elif` : *else if*. Avec `-DVAL=-4`, c\'est ce `printf` qui reste.' },
      { code: '            printf("VAL est négatif\\n");' },
      { code: '        #else' },
      { code: '            printf("VAL vaut 0\\n");', expl: 'Avec `-DVAL=0`.' },
      { code: '        #endif', expl: 'Ferme le `#if` de la ligne 8.' },
      { code: '    #endif', expl: 'Ferme le `#ifndef` de la ligne 5. Au final, le compilateur ne reçoit **qu\'un seul** des quatre `printf` : les trois autres n\'existent pas dans le programme compilé.' },
      { code: '' },
      { code: '    return 0;' },
      { code: '}' }
    ],
    after: `> [!retenir]
> \`#ifdef\` / \`#ifndef\` testent si une macro existe, \`#if\` / \`#elif\` calculent une expression entière, et tout bloc se ferme par \`#endif\`. \`gcc -DNOM=valeur\` définit une macro sans toucher au fichier, et \`gcc -E\` montre le texte que reçoit le compilateur.`
  },
  {
    id: 'mod-shell-preproc', type: 'shell', title: 'Le terminal : un même fichier, quatre programmes (preproc.c)', skills: ['mod.pp', 'env.compile'],
    files: { 'preproc.c': PREPROC }, edit: 'preproc.c', noRunButton: true,
    q: `Le programme \`preproc.c\` du cours est dans le dossier. Sans **jamais** modifier le fichier, fais-lui afficher les quatre messages possibles, uniquement avec l'option \`-D\` de gcc. Rappel : \`gcc -DVAL=2 preproc.c -o preproc\` puis \`./preproc\`.`,
    goals: [
      { id: 'a', text: 'Compile **sans** `-D` et lance le programme : quel message ?', check: (ev) => /-DVAL=<val> required/.test(out(ev)),
        expl: '`VAL` n\'est pas définie : c\'est le bloc `#ifndef VAL` qui est gardé.' },
      { id: 'b', after: 'a', text: 'Recompile pour obtenir « VAL est positif », puis lance.', check: (ev) => /VAL est positif/.test(out(ev)),
        expl: 'Par exemple `gcc -DVAL=2 preproc.c -o preproc`. Remarque : `-DVAL` tout court marche aussi, car une macro définie sans valeur vaut 1.' },
      { id: 'c', after: 'b', text: 'Puis « VAL est négatif ».', check: (ev) => /VAL est négatif/.test(out(ev)), expl: '`gcc -DVAL=-4 preproc.c -o preproc`.' },
      { id: 'd', after: 'c', text: 'Puis « VAL vaut 0 ».', check: (ev) => /VAL vaut 0/.test(out(ev)), expl: '`gcc -DVAL=0 preproc.c -o preproc`.' },
      { id: 'e', after: 'd', text: 'Regarde enfin ce que reçoit vraiment le compilateur : `gcc -E -DVAL=-4 preproc.c`. Que reste-t-il des quatre `printf` ?',
        check: (ev) => ev.type === 'gcc' && ev.mode === 'E' && ev.ok && (ev.args.some((a) => /^-DVAL/.test(a)) || ev.args.includes('-D')),
        expl: 'Il ne reste qu\'**un** `printf` (celui du bloc gardé) ; les lignes des directives sont devenues vides. Le `#include <stdio.h>` a été remplacé par le contenu de stdio.h (résumé ici en une ligne grisée : en vrai, plusieurs centaines de lignes). Les lignes `# 1 "preproc.c"` indiquent au compilateur de quel fichier et de quelle ligne vient la suite.' }
    ],
    after: `> [!retenir]
> \`-D\` change le programme **sans toucher au code**. Cela sert à choisir une taille, à activer des affichages de mise au point (\`-DDEBUG\`), ou à adapter un programme à une machine.`
  },
  {
    id: 'mod-shell-count', type: 'shell', title: 'Le terminal : une taille choisie à la compilation (-D) ou à l\'exécution (VLA)', skills: ['mod.pp', 'arr.basics'],
    files: { 'scanf.c': SCANF_COUNT, 'scanf_argc.c': SCANF_ARGC }, edit: 'scanf.c', noRunButton: true,
    q: `Deux programmes du cours sont dans le dossier :
- \`scanf.c\` lit \`COUNT\` entiers, puis les réaffiche. \`COUNT\` vaut 10… sauf si on le définit avec \`-D\` ;
- \`scanf_argc.c\` utilise un **VLA** : un tableau dont la taille est le nombre d'arguments \`argc\`, connu seulement à l'exécution.

Tu peux taper \`cat scanf_argc.c\` pour lire le second.`,
    goals: [
      { id: 'c', text: 'Compile `scanf.c` pour qu\'il ne lise que **3** entiers : `gcc -Wall -Wextra -DCOUNT=3 scanf.c -o scanf`.', check: (ev) => ev.type === 'gcc' && ev.ok && /(^| )-D ?COUNT=3( |$)/.test(ev.args.join(' ')),
        expl: 'Le `#ifndef COUNT` est faux (COUNT est définie par `-D`) : le `#define COUNT 10` est ignoré, et le compilateur voit `int array[3] = {0};`.' },
      { id: 'r', after: 'c', text: 'Lance `./scanf` et tape trois entiers (par exemple `123 -2 9`, puis Entrée).', check: (ev) => /^-?\d+ -?\d+ -?\d+ \n$/.test(out(ev)),
        expl: 'Le programme lit exactement 3 nombres. Pour en lire 5, il faudrait **recompiler** avec `-DCOUNT=5` : la taille est fixée à la compilation.' },
      { id: 'v', after: 'r', text: 'Compile `scanf_argc.c` avec l\'option `-Wvla` (en plus de `-Wall -Wextra`), en appelant l\'exécutable `scanf_argc`. Que signale gcc ?', check: (ev) => ev.type === 'gcc' && ev.args.includes('-Wvla') && ev.build && (ev.build.diags || []).some((d) => /variable length array/.test(d.gcc)),
        expl: '« ISO C90 forbids variable length array \'array\' [-Wvla] » : la taille de `array` n\'est pas une constante. (Et `-Wextra` signale aussi que `argv` ne sert à rien.) Ce n\'est qu\'un avertissement : le programme est créé.' },
      { id: 'x', after: 'v', text: 'Lance-le avec deux arguments : `./scanf_argc un deux`. Combien d\'entiers faut-il taper ? Tape-les.', check: (ev) => ev.type === 'run' && /inputs :/.test(out(ev)) && (ev.args || []).length === 2,
        expl: '`argc` vaut **3** (le nom du programme compte : `./scanf_argc`, `un`, `deux`), donc le tableau a 3 cases. La taille a été choisie **à l\'exécution**, sans recompiler.' }
    ],
    after: `> [!retenir]
> Taille connue en écrivant le programme : \`#define\` (ou \`-D\`). Taille connue seulement à l'exécution : **malloc** (chapitre 10). Le VLA existe, mais il est déconseillé (pas de vérification possible, risque de déborder la pile).`
  },
  {
    id: 'mod-qcm-cond', type: 'qcm', title: '#ifndef, #ifdef et -D ensemble', skills: ['mod.pp'],
    q: 'On compile ce programme avec `gcc -DTAILLE=8 prog.c -o prog`. Qu\'affiche `./prog` ?',
    code: String.raw`#include <stdio.h>

#ifndef TAILLE
#define TAILLE 4
#endif

int main(void) {
    int t[TAILLE];
#ifdef DEBUG
    printf("debug : TAILLE = %d\n", TAILLE);
#endif
    printf("%zu cases\n", sizeof(t) / sizeof(t[0]));
    return 0;
}
`,
    choices: [
      { t: '`8 cases`', ok: true, why: '`TAILLE` est définie par `-D` : le `#ifndef` est faux, le `#define TAILLE 4` est ignoré. `DEBUG` n\'est pas définie : le premier `printf` disparaît.' },
      { t: '`debug : TAILLE = 8` puis `8 cases`', why: 'Le bloc `#ifdef DEBUG` n\'est gardé que si l\'on compile **aussi** avec `-DDEBUG`. Ici, il n\'existe pas dans le programme compilé.' },
      { t: '`4 cases`', why: 'Le `#define TAILLE 4` est dans un `#ifndef TAILLE` : il ne s\'applique que si TAILLE n\'est pas déjà définie. Or `-DTAILLE=8` l\'a définie avant même la première ligne.' },
      { t: 'Rien : gcc refuse, TAILLE est définie deux fois', why: 'C\'est justement ce que le `#ifndef` évite. (Sans lui, gcc avertirait « "TAILLE" redefined » et garderait la dernière valeur : 4.)' }
    ]
  },

  /* =================== 2. Prototypes et étapes de la compilation =================== */
  {
    id: 'mod-proto-lesson', type: 'lesson', title: 'Prototypes : déclarer une fonction avant de l\'appeler', skills: ['mod.proto', 'fn.functions'],
    body: `gcc lit ton fichier **de haut en bas**, une seule fois. Quand il rencontre un appel \`is_odd(n - 1)\`, il doit déjà connaître \`is_odd\` : combien de paramètres, de quels types, et le type du résultat. Jusqu'ici, tu définissais toutes tes fonctions **avant** \`main\`. Mais ce n'est pas toujours possible : dans l'exemple du cours, \`is_even\` appelle \`is_odd\`, **et** \`is_odd\` appelle \`is_even\`. Aucun ordre ne marche.

La solution : un **prototype**. C'est la première ligne de la fonction (sa *signature*), suivie d'un **point-virgule** au lieu du corps :

\`\`\`c
int is_odd(int n);          /* prototype (ou déclaration) : « is_odd existe, prend un int, renvoie un int » */

int is_odd(int n) {         /* définition : le code, qui peut être plus loin (ou dans un autre fichier) */
    ...
}
\`\`\`

Le nom des paramètres est facultatif dans un prototype (\`int is_odd(int);\`), mais on le garde en général : il documente.

## Et sans prototype ?

Si on appelle une fonction que gcc ne connaît pas encore, il avertit :

\`\`\`term
prototype.c:9:16: warning: implicit declaration of function 'is_odd' [-Wimplicit-function-declaration]
\`\`\`

Il **suppose** alors que la fonction renvoie un \`int\` et accepte n'importe quels arguments. C'est dangereux :
- plus aucune vérification des arguments : le cours montre qu'on peut appeler \`is_odd(n - 1)\` alors que la fonction attend **deux** paramètres, et que ça « marche » par hasard (ne faites pas ça) ;
- si la fonction renvoie autre chose qu'un \`int\` (un \`double\` par exemple), gcc s'arrête quand il rencontre la vraie définition : « conflicting types » ;
- avec gcc 14 et plus, c'est même devenu une **erreur**.

Pourquoi seulement un avertissement avec ta version ? Parce que gcc compile chaque fonction **sans avoir besoin du code** des fonctions qu'elle appelle : il écrit juste « appeler is_odd ici ». C'est une étape plus tardive, l'**édition de liens**, qui retrouve où est le code d'\`is_odd\`. On voit ces étapes juste après.

Le programme \`prototype.c\` du cours :`,
    annot: [
      { code: '#include <stdio.h>', expl: 'Le fichier stdio.h contient… des prototypes ! Par exemple `int printf(const char *format, ...);`. C\'est grâce à lui que gcc peut vérifier tes appels à printf.' },
      { code: '' },
      { code: 'int is_odd(int n);', expl: 'Le **prototype** d\'`is_odd` : le type renvoyé, le nom, les types des paramètres, et un `;`. Sans lui, l\'appel de la ligne 9 arriverait avant que gcc connaisse `is_odd`.',
        words: [['int', 'type du résultat.'], ['is_odd', 'nom de la fonction.'], ['(int n)', 'types (et noms, facultatifs) des paramètres.'], [';', 'le point-virgule fait la différence entre un prototype et une définition (qui aurait un corps `{ … }`).']] },
      { code: '' },
      { code: 'int is_even(int n) {', expl: '« n est pair » : 0 est pair, et n est pair si n − 1 est impair.' },
      { code: '    if (n == 0)' },
      { code: '        return 1;' },
      { code: '    else' },
      { code: '        return is_odd(n - 1);', expl: 'Appel d\'une fonction **définie plus bas** : c\'est le prototype de la ligne 3 qui permet à gcc de vérifier cet appel (un argument, de type int).' },
      { code: '}' },
      { code: '' },
      { code: 'int is_odd(int n) {', expl: 'La définition. Elle doit correspondre exactement au prototype (mêmes types), sinon : « conflicting types for \'is_odd\' ».' },
      { code: '    if (n == 0)' },
      { code: '        return 0;' },
      { code: '    else' },
      { code: '        return is_even(n - 1);', expl: '`is_even` est déjà défini plus haut : pas besoin de prototype pour elle.' },
      { code: '}' },
      { code: '' },
      { code: 'int main(void) {' },
      { code: '    int num = 7;' },
      { code: '    // opérateur ternaire :' },
      { code: '    // <cond> ? <expr> : <alt> (si <cond> alors <expr> sinon <alt>)', expl: 'L\'opérateur ternaire `cond ? a : b` vaut `a` si la condition est vraie, `b` sinon. Ici il choisit la chaîne à afficher.' },
      { code: '    printf("%d is even? %s\\n", num, is_even(num) ? "Yes" : "No");', expl: '`is_even(7)` appelle `is_odd(6)`, qui appelle `is_even(5)`… jusqu\'à `is_odd(0)` qui renvoie 0 : `7 is even? No`.' },
      { code: '    printf("%d is odd? %s\\n", num, is_odd(num) ? "Yes" : "No");', expl: '`7 is odd? Yes`.' },
      { code: '    return 0;' },
      { code: '}' }
    ],
    after: `> [!retenir]
> Une fonction doit être **déclarée avant d'être appelée** : soit définie plus haut, soit annoncée par son **prototype** (\`type nom(paramètres);\`). Le prototype et la définition doivent avoir exactement les mêmes types. « implicit declaration of function » veut presque toujours dire : prototype ou \`#include\` manquant… ou faute de frappe dans le nom.`,
    tryCode: PROTOTYPE.replace('int is_odd(int n);\n\n', '')
  },
  {
    id: 'mod-bug-proto', type: 'bug', title: 'Chasse au bug : main avant les fonctions', skills: ['mod.proto', 'fn.functions'],
    q: `Ce programme place \`main\` **en premier** (certains trouvent ça plus lisible), puis les fonctions \`somme\` et \`moyenne\`. Il ne compile pas. Compile-le, lis **dans l'ordre** les messages de gcc, puis corrige-le **sans déplacer les fonctions** : ajoute ce qu'il faut en haut du fichier.`,
    file: 'moyenne.c',
    starter: MOY_BUG,
    tests: [{ name: 'affichage', out: 'somme : 62\nmoyenne : 12.40\n' }],
    must: [['^\\s*double\\s+moyenne\\s*\\([^)]*\\)\\s*;', 'Garde `main` en premier et ajoute le **prototype** de `moyenne` (et celui de `somme`) avant `main`.']],
    noWarnings: true,
    hints: ['Premier message : « implicit declaration of function \'somme\' ». À la ligne 5, gcc ne connaît pas encore `somme` : il suppose qu\'elle renvoie un int.', 'Pour `moyenne`, cette supposition est fausse (elle renvoie un `double`) : d\'où « conflicting types for \'moyenne\' » quand gcc arrive à la vraie définition, et l\'avertissement sur `%.2f`.', 'Ajoute, avant `main`, les deux lignes `int somme(int tab[], int n);` et `double moyenne(int tab[], int n);` (avec le point-virgule).'],
    solution: MOY_FIX,
    solExpl: 'Les deux prototypes annoncent les fonctions avant `main`. Pour `somme`, l\'oubli « passait » (avec un avertissement) parce que gcc suppose un `int`, ce qui est son vrai type de retour ; pour `moyenne`, qui renvoie un `double`, c\'est une erreur. Avec les prototypes, plus aucun avertissement : gcc vérifie aussi le nombre et le type des arguments de chaque appel.'
  },
  {
    id: 'mod-stages-lesson', type: 'lesson', title: 'Les trois étapes de la compilation (et leurs erreurs)', skills: ['mod.proto', 'mod.separate'],
    body: `La commande \`gcc prog.c -o prog\` enchaîne en fait **trois étapes** (le cours les présente « à l'envers », en partant des erreurs). On peut arrêter gcc après chacune :

| Étape | Ce qu'elle fait | Résultat | Pour s'arrêter là |
|---|---|---|---|
| **1. Préprocesseur** | supprime les commentaires, remplace les macros, recopie les \`#include\`, garde ou supprime les blocs \`#if\` | du C « développé » | \`gcc -E prog.c\` |
| **2. Compilation** (et assemblage) | vérifie le C (syntaxe, types) et le traduit en code machine | un **fichier objet** \`prog.o\` | \`gcc -c prog.c\` |
| **3. Édition de liens** (programme \`ld\`) | rassemble les \`.o\` et les **bibliothèques**, et relie chaque appel de fonction à son code | l'**exécutable** (sans extension) | \`gcc prog.o -o prog\` |

## À chaque étape ses erreurs

Savoir **quelle étape** se plaint dit tout de suite où chercher :

| Message | Étape | Cause habituelle |
|---|---|---|
| \`fatal error: stats.h: No such file or directory\` | préprocesseur | nom du \`.h\` mal écrit, fichier absent du dossier |
| \`expected ';' before …\`, \`'x' undeclared\`, \`conflicting types\`… | compilation | erreur dans **ton** code : le message donne fichier, ligne et colonne |
| \`undefined reference to 'somme'\` | édition de liens | le **code** de la fonction n'est dans aucun des fichiers donnés à gcc (un \`.c\` oublié, une bibliothèque oubliée, une faute de frappe) |
| \`multiple definition of 'carre'\` | édition de liens | la même fonction est définie dans **deux** fichiers |

Les erreurs de l'édition de liens se reconnaissent à leur forme : elles commencent par \`/usr/bin/ld:\`, ne donnent **pas** de numéro de ligne (seulement \`main.c:(.text+0x5d)\` : une position dans le code machine) et finissent par \`collect2: error: ld returned 1 exit status\`.

## Les bibliothèques : -l

Une **bibliothèque** (*library*, souvent traduit « librairie ») est une archive de code déjà compilé. Pour utiliser \`sqrt\` (racine carrée), il faut **deux** choses, à deux étapes différentes :
- \`#include <math.h>\` : le **prototype** de sqrt, pour l'étape 2 (le « quoi ») ;
- \`-lm\` : le **code** de sqrt, dans la bibliothèque \`libm\`, pour l'étape 3 (le « où »).

L'option \`-lNOM\` dit à l'éditeur de liens d'utiliser la bibliothèque \`libNOM\` (\`-lm\` → \`libm\`, *m* pour maths). Pourquoi pas d'option pour printf ou malloc ? Parce que gcc ajoute **tout seul** \`-lc\`, la bibliothèque standard \`libc\`.

> [!attention]
> L'éditeur de liens lit la ligne de commande **dans l'ordre** : une bibliothèque ne sert qu'aux fichiers placés **avant** elle. Écris \`-lm\` **à la fin** : \`gcc prog.c -o prog -lm\`. Avec \`gcc -lm prog.c\`, l'erreur « undefined reference to 'sqrt' » revient !

## Bibliothèques statiques et dynamiques

Il en existe deux sortes :

| | Statique \`libNOM.a\` (*archive*) | Dynamique \`libNOM.so\` (*shared object*, \`.dll\` sous Windows) |
|---|---|---|
| à l'édition de liens | le code utilisé est **copié** dans l'exécutable | l'exécutable garde seulement une **référence** à la bibliothèque |
| à l'exécution | rien à faire | le *dynamic loader* charge la bibliothèque en mémoire, **partagée** par tous les programmes qui s'en servent |
| avantage | l'exécutable se suffit à lui-même | un seul exemplaire de printf sur la machine, au lieu d'une copie par programme |

La même option \`-lNOM\` trouve les deux (\`libNOM.a\` ou \`libNOM.so\`). Pour une bibliothèque qui n'est pas dans \`/lib\` ou \`/usr/lib\`, on indique où la chercher avec \`-L\` (par exemple \`-L.\` pour le dossier courant). Et pour une \`.so\` personnelle, le *loader* doit aussi la retrouver **à l'exécution** : avec \`-Wl,-rpath=<chemin>\` (le chemin est enregistré dans l'exécutable) ou la variable d'environnement \`LD_LIBRARY_PATH\` (plus souple : pas besoin de recompiler si la bibliothèque change de place).

La cartographie des commandes (fabriquer et utiliser une bibliothèque) :

\`\`\`term
gcc -c stats.c                        # stats.c → stats.o
ar -rcs libstats.a stats.o            # bibliothèque statique (archive de .o)
gcc -c -fPIC stats.c                  # .o « relogeable », pour une bibliothèque dynamique
gcc -shared -o libstats.so stats.o    # bibliothèque dynamique
gcc main.c -o notes -L. -lstats       # utiliser libstats (.so ou .a) du dossier courant
LD_LIBRARY_PATH=. ./notes             # exécuter : le loader cherche aussi libstats.so dans « . »
\`\`\``,
    after: `> [!retenir]
> Préprocesseur (\`-E\`) → compilation (\`-c\`, donne un \`.o\`) → édition de liens (\`ld\` : les \`.o\` + les bibliothèques → l'exécutable). Le \`.h\` donne les **prototypes** (à la compilation), la bibliothèque donne le **code** (à l'édition de liens) : \`#include <math.h>\` **et** \`-lm\` à la fin de la commande.`
  },
  {
    id: 'mod-qcm-undef', type: 'qcm', title: 'Lire une erreur de l\'éditeur de liens', skills: ['mod.proto', 'mod.separate'],
    q: `Le projet « notes » contient \`main.c\`, \`stats.c\` et \`stats.h\`. On le compile ainsi :

\`\`\`term
$ gcc -Wall -Wextra main.c -o notes
/usr/bin/ld: /tmp/cc8xKq2b.o: in function \`main':
main.c:(.text+0x5d): undefined reference to \`somme'
collect2: error: ld returned 1 exit status
\`\`\`

Quel est le problème ?`,
    choices: [
      { t: 'Le code de `somme` n\'est dans aucun fichier donné à gcc : il faut ajouter `stats.c` à la commande', ok: true, why: 'C\'est l\'éditeur de liens (`ld`) qui se plaint : main.c a bien été compilé (le prototype était connu grâce à stats.h), mais personne ne fournit le **code** de `somme`. La bonne commande : `gcc -Wall -Wextra main.c stats.c -o notes`. Le fichier `/tmp/cc8xKq2b.o` est le `.o` temporaire que gcc a fabriqué à partir de main.c.' },
      { t: 'Il manque `#include "stats.h"` dans main.c', why: 'Sans le `#include`, on aurait d\'abord un avertissement de **compilation** (« implicit declaration of function \'somme\' ») ; l\'erreur affichée ici vient de l\'étape suivante, l\'édition de liens.' },
      { t: 'Une erreur de syntaxe à la ligne 0x5d de main.c', why: '`0x5d` n\'est pas un numéro de ligne : c\'est une position (en hexadécimal) dans le **code machine** de main. L\'éditeur de liens ne voit plus le C.' },
      { t: 'Il faut ajouter `-lm`', why: '`-lm` apporte le code des fonctions mathématiques (sqrt, pow…). `somme` est **ta** fonction : son code est dans stats.c.' }
    ]
  },
  {
    id: 'mod-qcm-which-stage', type: 'qcm', title: 'Quelle étape se plaint ?', skills: ['mod.proto'],
    q: 'Lesquels de ces messages viennent de l\'**édition de liens** (et pas du préprocesseur ni du compilateur) ?',
    choices: [
      { t: '``undefined reference to `sqrt\'``', ok: true, why: 'Le code de sqrt est dans libm : on a oublié `-lm` (ou on l\'a mis avant le fichier).' },
      { t: '``multiple definition of `carre\'; pile.o:pile.c:(.text+0x0): first defined here``', ok: true, why: 'Deux `.o` contiennent chacun le code de `carre` : souvent une fonction **définie** dans un `.h` inclus par deux `.c`.' },
      { t: '`implicit declaration of function \'carre\'`', why: 'Compilation : à cet endroit du fichier, gcc ne connaît pas encore `carre` (prototype ou `#include` manquant).' },
      { t: '`fatal error: stats.h: No such file or directory`', why: 'Préprocesseur : il ne trouve pas le fichier à recopier pour le `#include`.' },
      { t: '`expected \';\' before \'}\' token`', why: 'Compilation : une erreur de syntaxe dans ton code (fichier, ligne et colonne sont donnés).' }
    ]
  },
  {
    id: 'mod-shell-lm', type: 'shell', title: 'Le terminal : sqrt et la bibliothèque mathématique (-lm)', skills: ['mod.proto', 'str.argv'],
    files: { 'sqrt.c': SQRT }, edit: 'sqrt.c', noRunButton: true,
    q: `Le programme \`sqrt.c\` du cours calcule la racine carrée du nombre donné en argument (\`./sqrt 2\`). Il convertit l'argument avec \`strtof\` (*string to float*), qui range dans \`res\` l'adresse du premier caractère **non lu** : si \`res\` est encore au début de la chaîne, c'est que rien n'a pu être lu.`,
    goals: [
      { id: 'a', text: 'Compile-le normalement : `gcc -Wall -Wextra sqrt.c -o sqrt`. Quelle étape échoue ?', check: (ev) => undefRef(ev, 'sqrt'),
        expl: '« undefined reference to `sqrt\' » : la compilation s\'est bien passée (le prototype vient de math.h), mais l\'**éditeur de liens** ne trouve le code de sqrt nulle part. Il est dans la bibliothèque libm, que gcc n\'ajoute pas tout seul.' },
      { id: 'b', after: 'a', text: 'Recompile en ajoutant `-lm` **à la fin** de la commande.', check: (ev) => ev.type === 'gcc' && ev.mode === 'link' && ev.ok && ev.args.includes('-lm'),
        expl: 'Plus d\'erreur : l\'éditeur de liens a trouvé sqrt dans libm.' },
      { id: 'c', after: 'b', text: 'Calcule la racine carrée de 2 : `./sqrt 2`.', check: (ev) => /sqrt\(2\.000000\) = 1\.414214/.test(out(ev)), expl: '`%f` affiche 6 chiffres après la virgule.' },
      { id: 'd', after: 'c', text: 'Teste les deux cas d\'erreur : `./sqrt` (sans argument) et `./sqrt abc`.', check: (ev, ctx) => ctx.history.some((e) => /Usage: \$ /.test(out(e))) && ctx.history.some((e) => /abc is not a float/.test(out(e))),
        expl: 'Sans argument, `argc` vaut 1 : le programme affiche la façon de l\'utiliser (`argv[0]` est son propre nom) et renvoie `EXIT_FAILURE` (tape `echo $?` : 1). Avec `abc`, strtof ne lit aucun caractère, donc `res == argv[1]`.' },
      { id: 'e', after: 'd', text: 'Dernière expérience : mets `-lm` **avant** le fichier : `gcc -lm sqrt.c -o sqrt`. Que se passe-t-il ?', check: (ev) => undefRef(ev, 'sqrt') && ev.args.indexOf('-lm') >= 0 && ev.args.indexOf('-lm') < ev.args.indexOf('sqrt.c'),
        expl: 'L\'erreur revient ! L\'éditeur de liens lit la commande de gauche à droite : quand il passe sur libm, aucun fichier n\'a encore demandé sqrt, donc il n\'en prend rien. D\'où la règle : les `-l` **à la fin**.' }
    ],
    after: `> [!retenir]
> \`#include <math.h>\` donne le **prototype** (compilation), \`-lm\` donne le **code** (édition de liens), et \`-lm\` se place **après** les fichiers. Le cours le montre aussi : en gardant \`-lm\` mais en retirant \`#include <math.h>\`, on n'a plus qu'un avertissement (« implicit declaration ») et le programme fonctionne. Le code n'est pas dans le \`.h\` : il est dans la bibliothèque.`
  },

  /* =================== 3. Compilation séparée =================== */
  {
    id: 'mod-sep-lesson', type: 'lesson', title: 'Compilation séparée : un module = un .h + un .c', skills: ['mod.separate'],
    body: `Un vrai projet ne tient pas dans un seul fichier. On le découpe en **modules** : un module regroupe des fonctions qui vont ensemble (les statistiques, les chaînes, la liste chaînée…), et il est formé de **deux** fichiers :

| Fichier | Contient | Rôle |
|---|---|---|
| \`stats.h\` (*header*, en-tête) | les **prototypes**, les \`typedef\` / \`struct\`, les \`#define\` | la « vitrine » : ce que les autres fichiers ont le droit d'utiliser |
| \`stats.c\` | les **définitions** des fonctions (leur code) | l'« arrière-boutique » |

Et le fichier qui s'en sert (\`main.c\`) écrit \`#include "stats.h"\` : avec des **guillemets** pour tes fichiers (cherchés dans le dossier du projet), des **chevrons** \`< >\` pour ceux du système.

## Les règles d'un bon .h

- **Pas de définition de fonction** dans un \`.h\` (pas de corps \`{ … }\`) : si deux \`.c\` l'incluent, la fonction existe dans deux \`.o\`, et l'éditeur de liens refuse (« multiple definition »).
- Une **garde d'inclusion** (*include guard*) autour de tout le contenu :

\`\`\`c
#ifndef STATS_H        /* première fois : STATS_H n'est pas défini…     */
#define STATS_H        /* … on le définit, et on garde le contenu       */
   ...                 /* deuxième fois : #ifndef faux, tout est ignoré */
#endif
\`\`\`

  Sans elle, un \`.h\` inclus **deux fois** dans le même \`.c\` (directement, et par l'intermédiaire d'un autre \`.h\`) définit deux fois ses structures : « redefinition of 'struct …' ».
- \`stats.c\` inclut **son propre** \`stats.h\` : gcc vérifie ainsi que prototypes et définitions sont identiques.
- On n'écrit **jamais** \`#include "stats.c"\`, et on ne compile **jamais** un \`.h\` : il est recopié dans les \`.c\` qui l'incluent.

## Compiler un projet en plusieurs fichiers

\`\`\`term
$ gcc -Wall -Wextra -c stats.c      # stats.c (+ stats.h) → stats.o
$ gcc -Wall -Wextra -c main.c       # main.c  (+ stats.h) → main.o
$ gcc main.o stats.o -o notes       # édition de liens : main.o + stats.o → notes
$ ./notes
\`\`\`

On peut aussi tout faire d'un coup : \`gcc -Wall -Wextra main.c stats.c -o notes\` (gcc fabrique alors des \`.o\` temporaires). L'intérêt de \`-c\` : si tu ne modifies que \`main.c\`, il suffit de refaire \`main.o\` puis l'édition de liens ; \`stats.o\` est réutilisé tel quel. Sur un gros projet, ça change tout. Mais attention : si tu modifies \`stats.h\`, **tous** les \`.c\` qui l'incluent doivent être recompilés. Retenir tout ça à la main est pénible et risqué : c'est le travail de **make** (partie suivante).

Le fichier \`stats.h\` du projet « notes », ligne par ligne :`,
    annot: [
      { code: '#ifndef STATS_H', expl: 'Début de la garde d\'inclusion. Le nom est libre, mais la convention est le nom du fichier en majuscules, avec `_` à la place du point.' },
      { code: '#define STATS_H', expl: 'Défini dès la première inclusion : si stats.h est inclus une seconde fois dans le même `.c`, le `#ifndef` sera faux et tout le contenu sera sauté.' },
      { code: '' },
      { code: 'int somme(const int tab[], int n);', expl: 'Un **prototype** : pas de code, juste ce qu\'il faut à gcc pour vérifier les appels dans main.c.',
        words: [['const int tab[]', 'un paramètre tableau est en fait un **pointeur** (`const int *tab`) ; `const` promet que la fonction ne modifie pas les cases.']] },
      { code: 'double moyenne(const int tab[], int n);' },
      { code: 'int maximum(const int tab[], int n);' },
      { code: '' },
      { code: '#endif', expl: 'Fin de la garde. Rien ne doit se trouver après.' }
    ],
    after: `> [!retenir]
> \`.h\` = prototypes, types, macros, entourés d'une garde \`#ifndef\` / \`#define\` / \`#endif\`. \`.c\` = le code, qui inclut son \`.h\`. \`gcc -c\` fabrique un \`.o\` par \`.c\`, puis \`gcc a.o b.o -o prog\` les relie.`
  },
  {
    id: 'mod-lines-header', type: 'lines', title: 'Écrire, ligne par ligne : le fichier d\'en-tête chaine.h', skills: ['mod.separate', 'mod.pp'],
    intro: 'Le module « chaine » contiendra trois fonctions sur les chaînes de caractères : `longueur(s)` renvoie le nombre de caractères de `s` ; `compter(s, c)` renvoie le nombre de fois où le caractère `c` apparaît dans `s` ; `majuscules(s)` met en majuscules les lettres de `s` (elle **modifie** la chaîne et ne renvoie rien). Écris son fichier d\'en-tête `chaine.h`.',
    runnable: false,
    steps: [
      { ask: 'Ligne 1 : commence la garde d\'inclusion, avec le nom `CHAINE_H`.', expect: ['#ifndef CHAINE_H', '# ifndef CHAINE_H'], show: '#ifndef CHAINE_H',
        mistakes: [['ifdef', '`#ifdef` garderait le contenu seulement si CHAINE_H **est** déjà défini : jamais la première fois ! C\'est `#ifndef` (*if not defined*).'], ['chaine\\.h|CHAINE\\.H', 'Un nom de macro ne peut pas contenir de point : on écrit `CHAINE_H`.'], [';\\s*$', 'Pas de point-virgule après une directive du préprocesseur.']],
        expl: 'La première fois que chaine.h est inclus dans un `.c`, CHAINE_H n\'est pas défini : le contenu est gardé.' },
      { ask: 'Ligne 2 : définis `CHAINE_H` (sans valeur).', expect: ['#define CHAINE_H', '# define CHAINE_H'], show: '#define CHAINE_H',
        mistakes: [['=', 'Pas de `=` dans un `#define`. Et ici, pas besoin de valeur : il suffit que la macro existe.']],
        expl: 'Dès maintenant CHAINE_H existe : une seconde inclusion dans le même `.c` sautera tout jusqu\'au `#endif`.' },
      { ask: 'Ligne 3 : le prototype de `longueur` : elle reçoit une chaîne qu\'elle ne modifie pas (`const char *s`) et renvoie un `int`.', re: '^int\\s+longueur\\s*\\(\\s*(const\\s+)?char\\s*(\\*\\s*\\w*|\\w*\\s*\\[\\s*\\])\\s*\\)\\s*;$', show: 'int longueur(const char *s);',
        mistakes: [['\\{', 'Dans un `.h`, pas de corps `{ … }` : seulement le prototype, terminé par `;`. Le code ira dans chaine.c.'], ['\\)\\s*$', 'Un prototype se termine par un point-virgule.'], ['char\\s+\\w+\\s*\\)', '`char s` serait **un seul** caractère : une chaîne se passe par son adresse, `char *s`.']],
        expl: '`const` : la fonction promet de ne pas modifier la chaîne. On peut lui passer une chaîne littérale comme `"abc"`.' },
      { ask: 'Ligne 4 : le prototype de `compter` : une chaîne (non modifiée) et un caractère `c`, renvoie un `int`.', re: '^int\\s+compter\\s*\\(\\s*(const\\s+)?char\\s*(\\*\\s*\\w*|\\w*\\s*\\[\\s*\\])\\s*,\\s*char\\s*\\w*\\s*\\)\\s*;$', show: 'int compter(const char *s, char c);',
        mistakes: [['char\\s*\\*\\s*\\w*\\s*\\)\\s*;\\s*$', 'Le second paramètre est **un** caractère : `char c`, pas `char *`.'], ['\\)\\s*$', 'Un prototype se termine par un point-virgule.']] },
      { ask: 'Ligne 5 : le prototype de `majuscules` : elle reçoit une chaîne qu\'elle **modifie**, et ne renvoie rien.', re: '^void\\s+majuscules\\s*\\(\\s*char\\s*(\\*\\s*\\w*|\\w*\\s*\\[\\s*\\])\\s*\\)\\s*;$', show: 'void majuscules(char *s);',
        mistakes: [['const', 'Pas de `const` ici : la fonction **modifie** les caractères de la chaîne.'], ['^(int|char)', 'Elle ne renvoie rien : type `void`.'], ['\\)\\s*$', 'Un prototype se termine par un point-virgule.']] },
      { ask: 'Ligne 6 : ferme la garde d\'inclusion.', expect: ['#endif', '# endif', '#endif /* CHAINE_H */', '#endif // CHAINE_H'], show: '#endif',
        mistakes: [['#end\\s*$|#endf', 'La directive s\'écrit `#endif`.']], expl: 'Tout ce qui est entre `#ifndef` et `#endif` n\'est lu qu\'une fois par `.c`.' }
    ],
    final: 'Le fichier d\'en-tête est prêt : il annonce **ce que fait** le module, sans dire **comment**. Le code ira dans `chaine.c` (exercice suivant), et tout fichier qui veut s\'en servir écrira `#include "chaine.h"`.'
  },
  {
    id: 'mod-shell-separate', type: 'shell', title: 'Le terminal : compiler le projet « notes » en plusieurs fichiers', skills: ['mod.separate', 'env.compile'],
    files: { 'main.c': NOTES_MAIN, 'stats.h': STATS_H, 'stats.c': STATS_C }, editFiles: ['main.c', 'stats.h', 'stats.c'], noRunButton: true,
    q: `Le projet « notes » a trois fichiers : \`main.c\`, \`stats.h\` et \`stats.c\` (clique sur les onglets au-dessus de l'éditeur pour les lire). Compile-le **fichier par fichier**, comme le ferait un gros projet.`,
    goals: [
      { id: 's', text: 'Fabrique `stats.o` : `gcc -Wall -Wextra -c stats.c`', check: (ev) => ev.type === 'gcc' && ev.mode === 'c' && ev.ok && ev.file === 'stats.c', expl: '`-c` : compiler **sans** faire l\'édition de liens. Pas besoin de `-o` : le `.o` prend le nom du `.c`.' },
      { id: 'm', after: 's', text: 'Fabrique `main.o` de la même façon, puis tape `ls`.', check: (ev, ctx, ws) => ev.type === 'cmd' && ev.name === 'ls' && ws.fs.has('main.o') && ws.fs.has('stats.o'),
        expl: 'Deux fichiers objets. Essaie `cat main.o` : c\'est du code machine (binaire), illisible. Et `./main.o` ne marche pas : ce n\'est pas un exécutable, il lui manque le code de `somme`, `moyenne`, `maximum`… et de `printf`.' },
      { id: 'u', after: 'm', text: 'Essaie de faire l\'exécutable avec **seulement** `main.o` : `gcc main.o -o notes`. Quelle étape échoue, et pourquoi ?', check: (ev) => undefRef(ev, null) && ev.args.includes('main.o') && !ev.args.includes('stats.o'),
        expl: 'L\'**édition de liens** : « undefined reference to `somme\' » (et à `moyenne`, `maximum`). main.o contient des appels à ces fonctions, mais leur code est dans stats.o, qu\'on n\'a pas donné.' },
      { id: 'l', after: 'u', text: 'Fais l\'édition de liens avec les deux `.o`, puis lance `./notes`.', check: (ev) => /somme : 62\nmoyenne : 12\.40\nmax : 17/.test(out(ev)), expl: '`gcc main.o stats.o -o notes` : l\'éditeur de liens relie chaque appel de main.o au code de stats.o (et printf à la libc).' },
      { id: 'r', after: 'l', text: 'Ajoute la note `20` à la fin du tableau dans `main.c`. Recompile **seulement** ce qui est nécessaire (sans refaire stats.o), refais l\'exécutable et relance-le : le max doit valoir 20.',
        check: (ev, ctx) => {
          if (!/max : 20/.test(out(ev))) return false;
          const hh = ctx.history;
          let i = hh.length - 1;
          while (i >= 0 && !/max : 17/.test(out(hh[i]))) i--;
          return !hh.slice(i + 1).some((e) => e.type === 'gcc' && e.args.includes('stats.c'));
        },
        expl: '`gcc -Wall -Wextra -c main.c` puis `gcc main.o stats.o -o notes` : stats.o n\'a pas changé, inutile de le refaire. Remarque que `n` se calcule tout seul avec `sizeof(notes) / sizeof(notes[0])` : 6 notes maintenant.' }
    ],
    after: `> [!retenir]
> \`gcc -c fichier.c\` → \`fichier.o\` (compilation seule) ; \`gcc a.o b.o -o prog\` → édition de liens. Après une modification, on ne recompile que les \`.c\` concernés… et **tous** ceux qui incluent un \`.h\` modifié. make va s'en charger.`
  },
  {
    id: 'mod-qcm-guard', type: 'qcm', title: 'La garde d\'inclusion', skills: ['mod.separate', 'mod.pp'],
    q: `Ni \`point.h\` ni \`forme.h\` n'ont de garde d'inclusion :

\`\`\`c
/* point.h */
typedef struct {
    int x, y;
} Point;

/* forme.h */
#include "point.h"
void deplacer(Point *p, int dx, int dy);

/* dessin.c */
#include <stdio.h>
#include "point.h"
#include "forme.h"
\`\`\`

\`gcc -c dessin.c\` affiche :

\`\`\`term
In file included from forme.h:1,
                 from dessin.c:3:
point.h:3:3: error: conflicting types for 'Point'; have 'struct <anonymous>'
    3 | } Point;
      |   ^~~~~
In file included from dessin.c:2:
point.h:3:3: note: previous declaration of 'Point' with type 'Point'
\`\`\`

Que se passe-t-il ?`,
    choices: [
      { t: 'point.h est recopié **deux fois** dans dessin.c (ligne 2, et ligne 3 via forme.h) : le type Point est défini deux fois', ok: true, why: 'Les lignes « In file included from » racontent le chemin : la première copie vient de dessin.c ligne 2, la seconde de forme.h ligne 1, lui-même inclus par dessin.c ligne 3. La correction : entourer **chaque** `.h` d\'une garde `#ifndef POINT_H` / `#define POINT_H` / … / `#endif`. La seconde copie est alors entièrement sautée.' },
      { t: 'forme.h n\'a pas le droit d\'inclure un autre .h', why: 'C\'est au contraire normal : forme.h utilise le type Point, il doit donc inclure point.h. C\'est la garde d\'inclusion qui rend ces inclusions multiples sans danger.' },
      { t: 'Il faut d\'abord compiler point.h avec `gcc -c point.h`', why: 'On ne compile jamais un `.h` : il est recopié par le préprocesseur dans les `.c` qui l\'incluent.' },
      { t: 'On ne peut pas écrire de typedef dans un .h', why: 'Les types partagés entre plusieurs fichiers (typedef, struct) vont justement dans les `.h`.' }
    ]
  },
  {
    id: 'mod-code-chaine', type: 'code', title: 'Écrire le module chaine.c', skills: ['mod.separate', 'str.basics'],
    q: `Écris le fichier \`chaine.c\`, qui **définit** les trois fonctions annoncées dans \`chaine.h\` (le fichier d'en-tête de l'exercice précédent). Le \`main.c\` est fourni : il lit une ligne au clavier, affiche sa longueur, son nombre d'espaces, puis la ligne en majuscules. Le bouton « Exécuter » lance \`gcc -Wall -Wextra main.c chaine.c -o texte && ./texte\`.

\`\`\`c
/* chaine.h (fourni) */
#ifndef CHAINE_H
#define CHAINE_H

int longueur(const char *s);
int compter(const char *s, char c);
void majuscules(char *s);

#endif
\`\`\`

\`\`\`c
/* main.c (fourni) */
#include <stdio.h>
#include <string.h>
#include "chaine.h"

int main(void) {
    char ligne[100];
    if (fgets(ligne, sizeof(ligne), stdin) == NULL)
        return 1;
    ligne[strcspn(ligne, "\\n")] = '\\0';   // enlève le '\\n' gardé par fgets

    printf("longueur : %d\\n", longueur(ligne));
    printf("espaces : %d\\n", compter(ligne, ' '));
    majuscules(ligne);
    printf("%s\\n", ligne);
    return 0;
}
\`\`\`

Écris les fonctions toi-même, avec des boucles (sans \`strlen\` ni \`toupper\`). Attention : **pas de main** dans chaine.c !`,
    example: '$ ./texte\nbonjour le monde\nlongueur : 16\nespaces : 2\nBONJOUR LE MONDE',
    file: 'chaine.c',
    files: { 'main.c': CHAINE_MAIN, 'chaine.h': CHAINE_H },
    runCmd: 'gcc -Wall -Wextra main.c chaine.c -o texte && ./texte',
    starter: '#include "chaine.h"\n\n/* Écris ici les trois fonctions déclarées dans chaine.h */\n\n',
    tests: [
      { name: 'une phrase', stdin: 'bonjour le monde\n', out: 'longueur : 16\nespaces : 2\nBONJOUR LE MONDE\n' },
      { name: 'majuscules, chiffres et ponctuation', stdin: 'Abc 12 xyZ!\n', out: 'longueur : 11\nespaces : 2\nABC 12 XYZ!\n' },
      { name: 'espaces au début et à la fin', stdin: '  deux  espaces  \n', out: 'longueur : 17\nespaces : 6\n  DEUX  ESPACES  \n' },
      { name: 'ligne vide', stdin: '\n', out: 'longueur : 0\nespaces : 0\n\n' }
    ],
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\bstrlen\\s*\\()', 'Écris `longueur` avec une boucle, sans `strlen` (c\'est l\'exercice !).'], ['(?<![\\s\\S])(?![\\s\\S]*\\btoupper\\s*\\()', 'Écris `majuscules` sans `toupper` : une lettre minuscule c devient `c - \'a\' + \'A\'`.']],
    noWarnings: true,
    hints: ['Commence par `#include "chaine.h"` (déjà là), puis recopie chaque prototype **sans** le `;`, suivi d\'un corps `{ … }`.', 'longueur : avance un indice tant que `s[n] != \'\\0\'`. compter : parcours la chaîne et compte les cases égales à `c`.', 'majuscules : pour chaque caractère entre `\'a\'` et `\'z\'`, `s[i] = s[i] - \'a\' + \'A\';` (dans la table ASCII, l\'écart entre une minuscule et sa majuscule est le même pour toutes les lettres).', 'Si gcc affiche « multiple definition of `main\' », c\'est que ton chaine.c contient aussi un main : le seul main du programme est dans main.c.'],
    solution: CHAINE_C,
    solExpl: 'Chaque fonction a exactement la signature de son prototype (gcc le vérifie, puisque chaine.c inclut chaine.h). `longueur` et `compter` ne modifient pas la chaîne : `const char *`. `majuscules` la modifie sur place : la chaîne `ligne` de main est changée, puisque la fonction reçoit son **adresse**.'
  },

  /* =================== 4. make et le Makefile =================== */
  {
    id: 'mod-make-lesson', type: 'lesson', title: 'Le Makefile : recompiler automatiquement ce qui a changé', skills: ['mod.make'],
    body: `Le C n'a pas d'outil intégré pour construire un projet (comme Cargo pour Rust) : il faut lancer soi-même les \`gcc -c\`, puis l'édition de liens, et se souvenir de ce qui doit être refait après chaque modification. L'outil historique pour automatiser ça s'appelle **make**. Il lit un fichier nommé **\`Makefile\`** (dans le dossier courant), qui décrit des **règles** :

\`\`\`make
cible: dépendances
\tcommande
\`\`\`

Ce qui se lit : « pour fabriquer la **cible**, il faut les **dépendances** ; si la cible n'existe pas, ou si l'une des dépendances est **plus récente** qu'elle (date de modification), lance la **commande** ».

> [!attention]
> La commande commence **obligatoirement par une tabulation** (la touche Tab), jamais par des espaces. Sinon : \`Makefile:9: *** missing separator.  Stop.\` C'est l'erreur n° 1 des débutants (et des éditeurs qui remplacent les tabulations par des espaces). Dans l'éditeur du site, la tabulation est surlignée en bleu.

## Comment make décide

Quand tu tapes \`make\`, il fabrique la cible de la **première règle** du fichier (le *but par défaut*). \`make clean\` fabrique la cible \`clean\`. Pour chaque cible, il commence par mettre à jour ses dépendances (récursivement), puis il compare les dates :

\`\`\`term
notes   ←  main.o   ←  main.c, stats.h
        ←  stats.o  ←  stats.c, stats.h
\`\`\`

- tu modifies \`stats.c\` : seul \`stats.o\` est refait, puis \`notes\` (qui dépend de stats.o, maintenant plus récent) ;
- tu modifies \`stats.h\` : \`main.o\` **et** \`stats.o\` sont refaits, puis \`notes\` ;
- rien n'a changé : \`make: 'notes' is up to date.\`

C'est pour ça qu'on met les \`.h\` dans les dépendances des \`.o\` : make ne lit pas tes \`#include\`, il ne connaît que ce que dit le Makefile.

## Variables

\`CC = gcc\` définit une variable, \`$(CC)\` l'utilise (make remplace le texte). Par convention : \`CC\` pour le compilateur, \`CFLAGS\` pour ses options. Changer d'options = changer une ligne.

Make définit aussi des **variables automatiques**, valables dans la commande d'une règle :

| Variable | Vaut | Dans \`stats.o: stats.c stats.h\` |
|---|---|---|
| \`$@\` | la cible | \`stats.o\` |
| \`$<\` | la **première** dépendance | \`stats.c\` |
| \`$^\` | **toutes** les dépendances | \`stats.c stats.h\` |

## clean et .PHONY

\`clean\` n'est pas un fichier à fabriquer : c'est une commande pratique (\`make clean\` efface tout ce qui a été fabriqué). \`.PHONY: clean\` le dit à make. Sinon, s'il existait un fichier nommé \`clean\` dans le dossier, make dirait que la cible est à jour et ne ferait rien.

## Les messages de make

| Message | Signification |
|---|---|
| \`gcc -Wall -Wextra -c stats.c\` | make affiche chaque commande avant de la lancer (\`@\` devant la commande l'en empêche) |
| \`make: 'notes' is up to date.\` | rien n'a changé depuis la dernière fois |
| \`make: Nothing to be done for 'all'.\` | la cible n'a pas de commande, et ses dépendances sont à jour |
| \`Makefile:9: *** missing separator.  Stop.\` | ligne 9 : des espaces au lieu d'une tabulation (ou une ligne incompréhensible) |
| \`make: *** No rule to make target 'stat.h', needed by 'main.o'.  Stop.\` | une dépendance n'existe pas et aucune règle ne la fabrique (faute de frappe ?) |
| \`make: *** [Makefile:6: notes] Error 1\` | une commande a échoué (lis le message de gcc juste au-dessus) : make s'arrête |

\`make -n\` affiche les commandes qu'il **lancerait**, sans les exécuter : pratique pour vérifier un Makefile.

Le Makefile du projet « notes », version compacte avec les variables automatiques :`,
    annotMode: 'make',
    annot: [
      { code: 'CC = gcc', expl: 'Une variable : le compilateur à utiliser. Partout où l\'on écrit `$(CC)`, make mettra `gcc`.' },
      { code: 'CFLAGS = -Wall -Wextra', expl: 'Les options de compilation (*C flags*). Pour ajouter `-g` (débogage), on ne change que cette ligne.' },
      { code: '' },
      { code: 'notes: main.o stats.o', expl: 'Première règle : c\'est elle que `make` (sans argument) fabrique. L\'exécutable `notes` dépend des deux fichiers objets.',
        words: [['notes', 'la cible : le fichier à fabriquer.'], [':', 'sépare la cible de ses dépendances.'], ['main.o stats.o', 'les dépendances : make les met d\'abord à jour (avec leurs propres règles).']] },
      { code: '\t$(CC) $^ -o $@', expl: 'L\'édition de liens. Elle commence par une **tabulation**. make la transforme en `gcc main.o stats.o -o notes`.',
        words: [['$^', 'toutes les dépendances : `main.o stats.o`.'], ['$@', 'la cible : `notes`.']] },
      { code: '' },
      { code: 'main.o: main.c stats.h', expl: 'main.o doit être refait si main.c **ou** stats.h change (main.c inclut stats.h).' },
      { code: '\t$(CC) $(CFLAGS) -c $<', expl: 'Devient `gcc -Wall -Wextra -c main.c`.', words: [['$<', 'la **première** dépendance seulement : `main.c`. On ne donne pas le `.h` à gcc (il est inclus par le `.c`).']] },
      { code: '' },
      { code: 'stats.o: stats.c stats.h' },
      { code: '\t$(CC) $(CFLAGS) -c $<', expl: 'Devient `gcc -Wall -Wextra -c stats.c`.' },
      { code: '' },
      { code: 'clean:', expl: 'Une cible sans dépendance, qui ne correspond à aucun fichier : on la lance avec `make clean`.' },
      { code: '\trm -f *.o notes', expl: 'Efface les fichiers fabriqués. `-f` (*force*) : pas d\'erreur si un fichier n\'existe pas.' },
      { code: '' },
      { code: '.PHONY: clean', expl: 'Déclare que `clean` n\'est pas un vrai fichier : make lancera toujours sa commande.' }
    ],
    after: `> [!retenir]
> Une règle = \`cible: dépendances\` + des commandes qui commencent par une **tabulation**. make ne refait une cible que si elle manque ou si une dépendance est plus récente. Mets les \`.h\` dans les dépendances des \`.o\`. \`$@\` = la cible, \`$<\` = la première dépendance, \`$^\` = toutes.`
  },
  {
    id: 'mod-qcm-make-what', type: 'qcm', title: 'Que va refaire make ?', skills: ['mod.make', 'mod.separate'],
    q: `Voici le Makefile du projet « notes » :

\`\`\`make
${MAKEFILE_OK}\`\`\`

On vient de lancer \`make\` : tout est à jour. Puis on modifie **stats.h** (on y ajoute un prototype). Quelles commandes le prochain \`make\` va-t-il lancer ?`,
    choices: [
      { t: '`gcc -Wall -Wextra -c main.c`, `gcc -Wall -Wextra -c stats.c`, puis `gcc main.o stats.o -o notes`', ok: true, why: 'stats.h est une dépendance de main.o **et** de stats.o : les deux sont plus anciens que lui, donc refaits. Ensuite notes est plus ancien que ses dépendances toutes neuves : l\'édition de liens est refaite.' },
      { t: 'Seulement `gcc -Wall -Wextra -c stats.c`, puis l\'édition de liens', why: 'main.c inclut aussi stats.h (et la règle `main.o: main.c stats.h` le dit) : main.o doit être refait.' },
      { t: 'Rien : un .h ne se compile pas', why: 'C\'est vrai qu\'on ne compile pas un `.h`… mais les `.o` des `.c` qui l\'incluent sont périmés : make les refait.' },
      { t: '`gcc -c stats.h`', why: 'Aucune règle ne contient cette commande, et on ne compile jamais un `.h`.' }
    ]
  },
  {
    id: 'mod-qcm-make-vars', type: 'qcm', title: 'Les variables automatiques', skills: ['mod.make'],
    q: 'Avec `CC = gcc` et `CFLAGS = -Wall -Wextra`, quelle commande make lance-t-il pour fabriquer `stats.o` avec cette règle ?\n\n```make\nstats.o: stats.c stats.h\n\t$(CC) $(CFLAGS) -c $<\n```',
    choices: [
      { t: '`gcc -Wall -Wextra -c stats.c`', ok: true, why: '`$<` est la **première** dépendance : stats.c.' },
      { t: '`gcc -Wall -Wextra -c stats.c stats.h`', why: 'Ce serait avec `$^` (toutes les dépendances). gcc compilerait alors aussi stats.h en `stats.h.gch` : inutile.' },
      { t: '`gcc -Wall -Wextra -c stats.o`', why: '`$@` vaudrait stats.o (la cible), pas `$<`.' },
      { t: '`$(CC) $(CFLAGS) -c $<`, tel quel', why: 'make remplace toujours les variables avant de lancer (et d\'afficher) la commande.' }
    ]
  },
  {
    id: 'mod-shell-make-fix', type: 'shell', title: 'Le terminal : réparer et utiliser un Makefile', skills: ['mod.make', 'mod.separate'],
    files: { 'Makefile': MAKEFILE_BUG, 'main.c': NOTES_MAIN, 'stats.h': STATS_H, 'stats.c': STATS_C }, editFiles: ['Makefile', 'main.c', 'stats.c', 'stats.h'], noRunButton: true,
    q: `Le projet « notes » a maintenant un \`Makefile\` (onglet ouvert dans l'éditeur). Tape \`make\` dans le terminal… et suis les objectifs. Pour modifier un fichier, clique sur son onglet au-dessus de l'éditeur. La commande \`touch fichier\` change la date de modification d'un fichier sans toucher à son contenu : c'est comme si tu l'avais modifié.`,
    goals: [
      { id: 'e', text: 'Lance `make`. Quelle ligne du Makefile pose problème ?', check: (ev) => ev.type === 'make' && ev.status !== 0,
        expl: '`Makefile:9: *** missing separator.  Stop.` : la commande de la ligne 9 commence par 4 **espaces**, au lieu d\'une **tabulation**. Dans l\'éditeur, les vraies tabulations sont surlignées en bleu : compare la ligne 9 aux lignes 6 et 12.' },
      { id: 'f', after: 'e', text: 'Corrige la ligne 9 (efface les espaces, appuie sur la touche Tab), puis relance `make`.', check: (ev, ctx, ws) => ev.type === 'make' && ev.status === 0 && isExe(ws, 'notes'),
        expl: 'make affiche puis lance trois commandes : les deux compilations (`-c`), puis l\'édition de liens. Dans l\'ordre des dépendances : pour faire notes, il lui faut d\'abord main.o et stats.o.' },
      { id: 'r', after: 'f', text: 'Lance `./notes`, puis relance `make`. Que répond-il ?', check: (ev, ctx) => ev.type === 'make' && ev.status === 0 && ev.ran === 0 && !ev.dry && ctx.history.some((e) => /somme : /.test(out(e))),
        expl: '« make: \'notes\' is up to date. » : notes est plus récent que main.o et stats.o, eux-mêmes plus récents que leurs sources. Rien à refaire.' },
      { id: 's', after: 'r', text: 'Modifie `stats.c` (ou tape `touch stats.c`), puis `make`. Quelles commandes sont relancées ?', check: (ev, ctx) => ev.type === 'make' && ev.status === 0 && compiledBy(ctx, 'stats.c') && !compiledBy(ctx, 'main.c') && linkedBy(ctx),
        expl: 'Seulement `gcc -Wall -Wextra -c stats.c` puis l\'édition de liens : main.o est toujours à jour. Sur un projet de 200 fichiers, ce n\'est plus 200 compilations, mais une seule.' },
      { id: 'h', after: 's', text: 'Et si on modifie `stats.h` ? Tape `touch stats.h`, puis `make`.', check: (ev, ctx) => ev.type === 'make' && ev.status === 0 && compiledBy(ctx, 'stats.c') && compiledBy(ctx, 'main.c'),
        expl: 'Les deux `.o` dépendent de stats.h : tout est recompilé. Si on avait oublié `stats.h` dans les dépendances, make ne referait rien, et le programme pourrait mélanger l\'ancienne et la nouvelle version du `.h` : des bugs très difficiles à comprendre.' },
      { id: 'c', after: 'h', text: 'Fais le ménage : `make clean`, puis `ls`.', check: (ev, ctx, ws) => ev.type === 'cmd' && ev.name === 'ls' && !ws.fs.has('main.o') && !ws.fs.has('stats.o') && !ws.fs.has('notes') && ctx.history.some((e) => e.type === 'make' && e.goals && e.goals.includes('clean') && e.status === 0),
        expl: '`rm -f *.o notes` : il ne reste que les sources et le Makefile. Le prochain `make` recompilera tout.' }
    ],
    after: `> [!retenir]
> \`make\` fabrique la première cible, \`make clean\` la cible clean. Il ne relance que les commandes dont la cible est plus ancienne qu'une de ses dépendances. « missing separator » = des espaces au lieu d'une tabulation.`
  },
  {
    id: 'mod-shell-make-write', type: 'shell', title: 'Le terminal : écrire ton propre Makefile', skills: ['mod.make', 'mod.separate'],
    files: { 'Makefile': CHAINE_MAKEFILE_START, 'main.c': CHAINE_MAIN, 'chaine.h': CHAINE_H, 'chaine.c': CHAINE_C }, editFiles: ['Makefile', 'main.c', 'chaine.c', 'chaine.h'], noRunButton: true,
    q: `Le projet « texte » (le module chaine de tout à l'heure, avec un main.c) n'a pas encore de Makefile. **Écris-le** dans l'onglet \`Makefile\` : l'exécutable s'appellera \`texte\`, chaque \`.c\` sera compilé séparément en \`.o\` avec les options \`-Wall -Wextra\`, et \`make clean\` effacera tout ce qui a été fabriqué. Inspire-toi du Makefile du projet « notes », mais sans le recopier : écris chaque règle en te demandant de quoi dépend chaque fichier.`,
    goals: [
      { id: 'b', text: 'Avec ton Makefile, `make` doit fabriquer `main.o`, `chaine.o` (compilés avec `-Wall -Wextra`) puis `texte`.',
        check: (ev, ctx, ws) => ev.type === 'make' && ev.status === 0 && isExe(ws, 'texte') && ws.fs.has('main.o') && ws.fs.has('chaine.o') && madeBy(ctx).filter((g) => g.mode === 'c').every((g) => g.args.includes('-Wall') && g.args.includes('-Wextra')) && madeBy(ctx).some((g) => g.mode === 'c'),
        expl: 'Trois règles : `texte: main.o chaine.o`, `main.o: main.c chaine.h`, `chaine.o: chaine.c chaine.h`, chacune avec sa commande (après une tabulation). Si make n\'a lancé qu\'une partie des commandes, vérifie que la règle de `texte` est bien la **première** du fichier.' },
      { id: 't', after: 'b', text: 'Lance `./texte` et tape une phrase.', check: (ev) => /longueur : \d+\nespaces : \d+\n/.test(out(ev)) },
      { id: 'u', after: 't', text: 'Relance `make` : il doit répondre que tout est à jour.', check: (ev) => ev.type === 'make' && ev.status === 0 && ev.ran === 0 && !ev.dry,
        expl: '« make: \'texte\' is up to date. »' },
      { id: 'h', after: 'u', text: 'Tape `touch chaine.h`, puis `make` : les **deux** `.o` doivent être recompilés.', check: (ev, ctx) => ev.type === 'make' && ev.status === 0 && compiledBy(ctx, 'main.c') && compiledBy(ctx, 'chaine.c'),
        expl: 'Ton Makefile déclare bien que main.o et chaine.o dépendent de chaine.h. (Si un seul .o était refait, il manquerait `chaine.h` dans les dépendances de l\'autre.)' },
      { id: 'c', after: 'h', text: '`make clean` doit effacer les deux `.o` et `texte`.', check: (ev, ctx, ws) => ev.type === 'make' && ev.goals && ev.goals.includes('clean') && ev.status === 0 && !ws.fs.has('main.o') && !ws.fs.has('chaine.o') && !ws.fs.has('texte'),
        expl: 'Pense aussi à `.PHONY: clean`.' }
    ],
    after: `Un Makefile possible :

\`\`\`make
${CHAINE_MAKEFILE}\`\`\`

> [!retenir]
> Pour écrire un Makefile : une règle par fichier fabriqué (l'exécutable d'abord, puis un \`.o\` par \`.c\`), avec comme dépendances le \`.c\` **et les \`.h\` qu'il inclut** ; plus une règle \`clean\` déclarée \`.PHONY\`.`
  }
];

/* ---------- la fiche du chapitre ---------- */
G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.modules = `## Le préprocesseur (rechercher / remplacer, avant la compilation)

\`\`\`c
#include <stdio.h>          /* recopie /usr/include/stdio.h (prototypes du système) */
#include "stats.h"          /* recopie TON fichier (cherché dans le dossier)        */
#define N 10                /* pas de = ni de ;  →  int t[N]; devient int t[10];    */
#define CARRE(x) ((x) * (x))  /* parenthèses autour de chaque x ET du tout      */
\`\`\`

\`SQUARE(x) x * x\` : \`SQUARE(a + 1)\` → \`a + 1 * a + 1\` (7 pour a = 3, pas 16).

| Directive / option | Effet |
|---|---|
| \`#if E\` / \`#elif E\` / \`#else\` / \`#endif\` | garde le bloc si l'expression entière E ≠ 0 |
| \`#ifdef M\` / \`#ifndef M\` | si la macro M est (n'est pas) définie |
| \`#undef M\` | supprime la macro |
| \`gcc -DM=3\` / \`gcc -DM\` | \`#define M 3\` / \`#define M 1\`, sans toucher au fichier |
| \`gcc -E prog.c\` | affiche le texte après le préprocesseur |

Valeur par défaut : \`#ifndef COUNT\` / \`#define COUNT 10\` / \`#endif\`. VLA \`int t[n];\` : signalé par \`-Wvla\`, déconseillé (préférer malloc).

## Prototypes

\`\`\`c
int is_odd(int n);      /* déclaration : type, nom, types des paramètres, ;  */
\`\`\`

Une fonction doit être déclarée **avant** d'être appelée. Sinon : \`implicit declaration of function\` (gcc suppose \`int f()\`) et, si elle ne renvoie pas un int, \`conflicting types\`.

## Les trois étapes

| Étape | Commande | Produit | Erreurs typiques |
|---|---|---|---|
| préprocesseur | \`gcc -E\` | C développé | \`x.h: No such file or directory\` |
| compilation | \`gcc -c f.c\` | \`f.o\` | syntaxe, types, \`implicit declaration\` |
| édition de liens (\`ld\`) | \`gcc a.o b.o -o prog\` | exécutable | \`undefined reference\`, \`multiple definition\` |

\`#include <math.h>\` = le prototype ; \`-lm\` = le code (libm), **à la fin** : \`gcc prog.c -o prog -lm\`. La libc (\`-lc\`) est ajoutée d'office. \`.a\` statique (copiée dans l'exécutable), \`.so\` dynamique (chargée à l'exécution, \`LD_LIBRARY_PATH\` ou \`-Wl,-rpath=\`). \`-L.\` : chercher les bibliothèques dans le dossier courant.

## Un module

\`\`\`c
/* stats.h */
#ifndef STATS_H
#define STATS_H
int somme(const int tab[], int n);     /* prototypes, typedef, #define */
#endif

/* stats.c */
#include "stats.h"
int somme(const int tab[], int n) { … }   /* le code */

/* main.c */
#include "stats.h"
\`\`\`

Jamais de définition de fonction dans un \`.h\` (\`multiple definition\`), jamais \`#include "x.c"\`, jamais \`gcc -c x.h\`.

\`\`\`term
gcc -Wall -Wextra -c stats.c       # → stats.o
gcc -Wall -Wextra -c main.c        # → main.o
gcc main.o stats.o -o notes        # édition de liens
\`\`\`

## Makefile

\`\`\`make
${MAKEFILE_AUTO}\`\`\`

- commande précédée d'une **tabulation** (sinon \`missing separator\`) ;
- \`make\` = première cible ; refait une cible si elle manque ou si une dépendance est plus récente ;
- les \`.h\` dans les dépendances des \`.o\` ;
- \`$@\` cible, \`$<\` première dépendance, \`$^\` toutes ;
- \`make -n\` : montre sans exécuter ; \`'notes' is up to date\` : rien à faire.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
