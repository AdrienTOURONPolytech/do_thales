/* Révisions C : chapitre 13 — Compilation séparée, préprocesseur et Makefile
   (cours : « Prototypes, Headers, Compilation », « Préprocesseur & VLAs », « Makefile »). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'modules');

const PP_MAIN = String.raw`#include <stdio.h>

/* taille par défaut, modifiable à la compilation avec -DCOUNT=... */
#ifndef COUNT
#define COUNT 10
#endif

int main(void)
{
    int t[COUNT];
    for (int i = 0; i < COUNT; i++) {
        t[i] = i * i;
    }
    printf("%d valeurs, la dernière vaut %d\n", COUNT, t[COUNT - 1]);
#ifdef DEBUG
    printf("[debug] t = %p\n", (void *) t);
#endif
    return 0;
}
`;

const GEO_H = String.raw`#ifndef GEOMETRIE_H
#define GEOMETRIE_H

struct point {
    double x;
    double y;
};

double distance(struct point a, struct point b);
struct point milieu(struct point a, struct point b);

#endif
`;
const GEO_C = String.raw`#include <math.h>
#include "geometrie.h"

double distance(struct point a, struct point b) {
    double dx = b.x - a.x, dy = b.y - a.y;
    return sqrt(dx * dx + dy * dy);
}

struct point milieu(struct point a, struct point b) {
    struct point m = { (a.x + b.x) / 2, (a.y + b.y) / 2 };
    return m;
}
`;
const GEO_MAIN = String.raw`#include <stdio.h>
#include "geometrie.h"

int main(void)
{
    struct point a = {0, 0}, b = {3, 4};
    struct point m = milieu(a, b);
    printf("distance = %.1f, milieu = (%.1f, %.1f)\n", distance(a, b), m.x, m.y);
    return 0;
}
`;
const GEO_H_NOGUARD = String.raw`struct point {
    double x;
    double y;
};

double distance(struct point a, struct point b);
struct point milieu(struct point a, struct point b);
`;
const TRI_H = String.raw`#ifndef TRIANGLE_H
#define TRIANGLE_H

#include "geometrie.h"

double perimetre(struct point a, struct point b, struct point c);

#endif
`;
const TRI_H_NOGUARD = String.raw`#include "geometrie.h"

double perimetre(struct point a, struct point b, struct point c);
`;
const TRI_C = String.raw`#include "triangle.h"

double perimetre(struct point a, struct point b, struct point c) {
    return distance(a, b) + distance(b, c) + distance(c, a);
}
`;
const TRI_MAIN = String.raw`#include <stdio.h>
#include "geometrie.h"
#include "triangle.h"

int main(void)
{
    struct point a = {0, 0}, b = {3, 0}, c = {3, 4};
    printf("périmètre = %.1f\n", perimetre(a, b, c));
    printf("AC = %.1f\n", distance(a, c));
    return 0;
}
`;

const MK_START = 'CC = gcc\nCFLAGS = -Wall -Wextra\n\n# À compléter : les règles pour fabriquer prog, main.o et geometrie.o, puis clean\n';
const MK_SOL = 'CC = gcc\nCFLAGS = -Wall -Wextra\n\nprog: main.o geometrie.o\n\t$(CC) $(CFLAGS) $^ -o $@ -lm\n\nmain.o: main.c geometrie.h\n\t$(CC) $(CFLAGS) -c $<\n\ngeometrie.o: geometrie.c geometrie.h\n\t$(CC) $(CFLAGS) -c $<\n\n.PHONY: clean\nclean:\n\trm -f *.o prog\n';

ch.intro = `Un vrai programme ne tient pas dans un seul fichier : on le découpe en **modules** (un \`.c\` et son \`.h\` par thème), compilés séparément puis assemblés. Ce chapitre explique ce que fait gcc en coulisses (préprocesseur, compilation, édition de liens), d'où viennent les erreurs \`implicit declaration\`, \`undefined reference\` et \`multiple definition\`, et comment un **Makefile** automatise tout ça. Le terminal du site comprend \`gcc -c\`, \`-D\`, les fichiers \`.o\` et \`make\`.`;

ch.items = [
  {
    id: 'mod-pp', type: 'lesson', title: 'Le préprocesseur : #include, #define, #ifndef', skills: ['mod.pp'],
    body: `Avant de compiler, gcc fait passer le fichier par le **préprocesseur**, qui traite les lignes commençant par \`#\`. Il ne connaît rien au C : il fait du **remplacement de texte**.

## #include

\`#include <stdio.h>\` recopie le fichier \`stdio.h\` des dossiers du système ; \`#include "geometrie.h"\` (guillemets) cherche d'abord dans le **dossier courant** : c'est la forme pour **tes** fichiers d'en-tête.

## #define : constantes et macros

\`\`\`c
#define N 100                        /* N est remplacé par 100 partout (pas de = ni de ;) */
#define CARRE(x) ((x) * (x))         /* macro avec paramètre */
\`\`\`

Les parenthèses sont indispensables : avec \`#define CARRE(x) x * x\`, \`CARRE(1 + 2)\` devient \`1 + 2 * 1 + 2\` = 5, et \`100 / CARRE(5)\` devient \`100 / 5 * 5\` = 100.

## Compilation conditionnelle

\`\`\`c
#ifndef COUNT          /* si COUNT n'est pas défini…         */
#define COUNT 10       /* … valeur par défaut                 */
#endif

#ifdef DEBUG           /* compilé seulement si DEBUG est défini */
printf("[debug] …");
#endif
\`\`\`

L'option \`-D\` de gcc définit une macro depuis la ligne de commande : \`gcc -DCOUNT=3 main.c\` (comme si le fichier commençait par \`#define COUNT 3\`), \`gcc -DDEBUG main.c\` (DEBUG vaut 1). Il faut **recompiler** pour changer la valeur : c'est fixé dans l'exécutable.

> [!retenir]
> Une macro n'est pas une variable : elle n'a pas de type, pas d'adresse, et n'existe plus après le préprocesseur. Pour voir le résultat du préprocesseur sur un vrai système : \`gcc -E main.c\`.`
  },
  {
    id: 'mod-predict-macros', type: 'predict', title: 'Prédire : les pièges des macros', skills: ['mod.pp'],
    code: String.raw`#include <stdio.h>

#define N 4
#define DOUBLE(x) x + x
#define CARRE(x) ((x) * (x))
#define MAX(a, b) ((a) > (b) ? (a) : (b))

int main(void)
{
    printf("%d\n", DOUBLE(N) * 10);
    printf("%d %d\n", CARRE(N + 1), 100 / CARRE(2));
    int i = 3;
    int m = MAX(i++, 2);
    printf("%d %d\n", m, i);
#ifdef N
    printf("N est défini\n");
#else
    printf("N n'est pas défini\n");
#endif
    return 0;
}
`,
    rows: 4,
    expl: '`DOUBLE(N) * 10` devient `4 + 4 * 10` = 44 (pas 80 : il manque les parenthèses autour du corps). `CARRE(N + 1)` = `((4 + 1) * (4 + 1))` = 25 et `100 / ((2) * (2))` = 25. `MAX(i++, 2)` devient `((i++) > (2) ? (i++) : (2))` : `i++` est évalué **deux fois** (3 > 2 vrai, puis la valeur 4 est renvoyée), donc m = 4 et i = 5. Enfin N est bien défini.'
  },
  {
    id: 'mod-shell-define', type: 'shell', title: 'Changer une taille à la compilation (-D)', skills: ['mod.pp', 'env.compile'],
    files: { 'main.c': PP_MAIN }, edit: 'main.c', noRunButton: true,
    q: `Le programme \`main.c\` utilise une taille \`COUNT\`, **10 par défaut** grâce à \`#ifndef\`, et un affichage de débogage compilé seulement si \`DEBUG\` est défini (c'est l'exemple du cours « Préprocesseur & VLAs »). Sans modifier le fichier, utilise l'option \`-D\` de gcc.`,
    goals: [
      { id: 'def', text: 'Compile `main.c` en un exécutable `main`, sans option -D, et exécute-le : il doit annoncer 10 valeurs.', check: (ev) => ev.type === 'run' && ev.name === './main' && ev.result && /^10 valeurs/.test(ev.result.stdout), expl: '`COUNT` n\'était pas défini : `#ifndef COUNT` a choisi 10.' },
      { id: 'd3', after: 'def', text: 'Recompile avec `-DCOUNT=3` et exécute : 3 valeurs, la dernière vaut 4.', check: (ev) => ev.type === 'run' && ev.result && /^3 valeurs, la dernière vaut 4/.test(ev.result.stdout), expl: '`-DCOUNT=3` équivaut à `#define COUNT 3` en tête du fichier : la taille du tableau est fixée **à la compilation**.' },
      { id: 'dbg', after: 'd3', text: 'Recompile en définissant aussi `DEBUG` (`-DDEBUG`), et exécute : la ligne `[debug]` apparaît.', check: (ev) => ev.type === 'run' && ev.result && /\[debug\]/.test(ev.result.stdout), expl: 'On peut cumuler plusieurs `-D`. Sans `-DDEBUG`, les lignes entre `#ifdef DEBUG` et `#endif` ne sont même pas compilées.' }
    ],
    after: `> [!retenir]
> \`gcc -DNOM=valeur\` ≡ \`#define NOM valeur\` ; \`gcc -DNOM\` ≡ \`#define NOM 1\`. Avec \`#ifndef NOM … #define NOM défaut … #endif\` dans le code, on obtient une valeur par défaut modifiable sans toucher au fichier.`
  },
  {
    id: 'mod-separate', type: 'lesson', title: 'Compilation séparée : .h, .c, .o', skills: ['mod.separate'],
    body: `## Découper un programme

- **\`geometrie.h\`** (*header*, en-tête) : ce que le module **offre** aux autres : définitions de structures, constantes, **prototypes** des fonctions. Pas de code de fonction.
- **\`geometrie.c\`** : les **définitions** (le code) des fonctions. Il commence par \`#include "geometrie.h"\` (ainsi le compilateur vérifie que le code correspond aux prototypes).
- **\`main.c\`** : utilise le module avec \`#include "geometrie.h"\`.

\`\`\`c
/* geometrie.h */
#ifndef GEOMETRIE_H          /* garde d'inclusion : voir plus bas */
#define GEOMETRIE_H

struct point { double x; double y; };
double distance(struct point a, struct point b);     /* prototype : se termine par ; */

#endif
\`\`\`

## Les trois étapes de gcc

| Étape | Commande | Produit | Erreurs typiques |
|---|---|---|---|
| préprocesseur | \`gcc -E f.c\` | texte C sans les \`#\` | \`No such file\` (include introuvable) |
| compilation | \`gcc -c f.c\` | **\`f.o\`** (code machine, fonctions externes non résolues) | erreurs de syntaxe, \`implicit declaration\` (prototype absent) |
| édition de liens (*link*) | \`gcc a.o b.o -o prog\` | exécutable | \`undefined reference\` (fonction jamais définie), \`multiple definition\` |

\`gcc main.c geometrie.c -o prog\` fait tout d'un coup. Avec \`-c\`, on ne **recompile que ce qui a changé**, puis on refait l'édition de liens : sur un gros projet, ça change tout (et c'est ce que \`make\` automatise).

## La garde d'inclusion

Si \`triangle.h\` inclut \`geometrie.h\`, et que \`main.c\` inclut les deux, \`struct point\` serait définie **deux fois** dans \`main.c\` : erreur « redefinition of ‘struct point’ ». Le trio \`#ifndef GEOMETRIE_H / #define GEOMETRIE_H / #endif\` fait que le contenu n'est recopié qu'**une** fois.

> [!attention]
> On ne met **jamais** le code d'une fonction dans un \`.h\` (ni une variable globale initialisée) : si deux \`.c\` l'incluent, la fonction est définie deux fois → \`multiple definition\` à l'édition de liens. Et on n'inclut jamais un \`.c\`.

> [!astuce]
> Une fonction « interne » au module, qu'on ne veut pas exposer, se déclare \`static\` dans le \`.c\` (et n'apparaît pas dans le \`.h\`) : elle n'est visible que dans ce fichier.`
  },
  {
    id: 'mod-qcm-erreurs', type: 'qcm', title: 'Quelle étape, quelle erreur ?', skills: ['mod.separate', 'env.errors'],
    q: 'Le projet contient `main.c` (qui appelle `distance`), `geometrie.c` (qui la définit) et `geometrie.h` (son prototype). Quelles affirmations sont vraies ?',
    choices: [
      { t: '`gcc main.c -o prog` donne « undefined reference to `distance\' » : le code de `distance` n\'a pas été fourni à l\'édition de liens.', ok: true, why: 'main.c compile (le prototype est dans le .h), mais l\'éditeur de liens ne trouve la fonction nulle part. Il faut ajouter `geometrie.c` (ou `geometrie.o`).' },
      { t: 'Si `main.c` oublie `#include "geometrie.h"`, gcc signale « implicit declaration of function ‘distance’ » à la compilation.', ok: true, why: 'Sans prototype, le compilateur ne connaît pas la fonction (et suppose qu\'elle renvoie un `int` : le résultat `double` serait faux !).' },
      { t: '`gcc -c main.c` échoue car `distance` n\'est pas définie dans `main.c`.', why: '`-c` s\'arrête **avant** l\'édition de liens : un appel à une fonction externe déclarée par un prototype est accepté. Le `.o` garde une « référence non résolue ».' },
      { t: 'Si le code de `distance` est écrit dans `geometrie.h`, inclus par `main.c` et `geometrie.c`, l\'édition de liens échoue avec « multiple definition of `distance\' ».', ok: true, why: 'Chaque `.o` contient alors sa propre copie de la fonction.' },
      { t: '`#include "geometrie.c"` dans `main.c` est la bonne façon d\'utiliser le module.', why: 'Ça « marche » si on ne compile que main.c, mais c\'est à proscrire : le module est recompilé à chaque fois, et si on compile aussi geometrie.c → multiple definition.' }
    ]
  },
  {
    id: 'mod-shell-separate', type: 'shell', title: 'Compiler un programme en plusieurs fichiers', skills: ['mod.separate', 'env.compile', 'env.errors'],
    multi: true,
    files: { 'main.c': GEO_MAIN, 'geometrie.h': GEO_H, 'geometrie.c': GEO_C }, edit: 'main.c', noRunButton: true,
    q: `Le dossier contient un petit module de géométrie : \`geometrie.h\`, \`geometrie.c\`, et un \`main.c\` qui l'utilise. Clique sur les noms de fichiers au-dessus de l'éditeur pour les lire. Puis, dans le terminal :`,
    goals: [
      { id: 'undef', text: 'Essaie de compiler **seulement** `main.c` (`gcc main.c -o prog`) et lis l\'erreur.', check: (ev) => ev.type === 'gcc' && !ev.ok && ev.build && ev.build.stage === 'link', expl: '« undefined reference to `milieu\' / `distance\' » : la compilation de main.c a réussi (les prototypes sont dans le .h), mais l\'**édition de liens** ne trouve pas le code des fonctions.' },
      { id: 'all', after: 'undef', text: 'Compile les deux fichiers `.c` ensemble (sans oublier `-lm` : `distance` utilise `sqrt`) en un exécutable `prog`, et lance-le.', check: (ev) => ev.type === 'run' && ev.name === './prog' && ev.result && /distance = 5\.0, milieu = \(1\.5, 2\.0\)/.test(ev.result.stdout), expl: '`gcc main.c geometrie.c -o prog -lm` : les deux fichiers sont compilés puis liés. On ne donne **jamais** le `.h` à gcc : il est recopié par `#include`.' },
      { id: 'objs', after: 'all', text: 'Maintenant en deux temps : compile chaque `.c` en `.o` avec `-c` (tape `ls` pour voir les `.o`)…', check: (ev, ctx, ws) => ws.fs.has('main.o') && ws.fs.has('geometrie.o'), expl: '`gcc -c main.c` crée `main.o`, `gcc -c geometrie.c` crée `geometrie.o` : du code compilé, pas encore exécutable.' },
      { id: 'link', after: 'objs', text: '… puis fais l\'édition de liens des deux `.o` en un exécutable `prog2`, et lance-le.', check: (ev) => ev.type === 'run' && ev.name === './prog2' && ev.result && /distance = 5\.0/.test(ev.result.stdout), expl: '`gcc main.o geometrie.o -o prog2 -lm`. Si on modifie seulement `main.c`, il suffit de refaire `gcc -c main.c` et l\'édition de liens.' }
    ],
    after: `> [!retenir]
> \`gcc -c f.c\` → \`f.o\` (compilation seule). \`gcc a.o b.o -o prog\` → édition de liens. Les \`.h\` ne se compilent pas : ils sont inclus. \`-lm\` (bibliothèque mathématique) se place à l'édition de liens.`
  },
  {
    id: 'mod-shell-garde', type: 'shell', title: 'Chasse au bug : la structure définie deux fois', skills: ['mod.separate', 'mod.pp'],
    multi: true,
    files: { 'main.c': TRI_MAIN, 'geometrie.h': GEO_H_NOGUARD, 'geometrie.c': GEO_C, 'triangle.h': TRI_H_NOGUARD, 'triangle.c': TRI_C }, edit: 'geometrie.h', noRunButton: true,
    q: `On a ajouté un module \`triangle\` qui utilise \`geometrie\`. Mais \`gcc main.c geometrie.c triangle.c -o prog -lm\` échoue. Compile, lis la **première** erreur, puis corrige les en-têtes (sans toucher aux \`.c\`).`,
    goals: [
      { id: 'err', text: 'Compile les trois fichiers `.c` et observe l\'erreur « redefinition of ‘struct point’ ».', check: (ev) => ev.type === 'gcc' && !ev.ok && ev.build && /redefinition/.test(ev.build.text || ''), expl: '`main.c` inclut `geometrie.h`, puis `triangle.h`… qui inclut **à nouveau** `geometrie.h` : `struct point` est définie deux fois dans `main.c`.' },
      { id: 'fix', after: 'err', text: 'Ajoute une **garde d\'inclusion** (`#ifndef` / `#define` / `#endif`) à `geometrie.h` (et, par habitude, à `triangle.h`), puis recompile : la compilation doit réussir.', check: (ev, ctx, ws) => ev.type === 'gcc' && ev.ok && ev.out === 'prog' && /#ifndef\s+\w+/.test((ws.fs.get('geometrie.h') || {}).text || ''), expl: 'La première inclusion définit la macro `GEOMETRIE_H` ; à la seconde, `#ifndef GEOMETRIE_H` est faux et tout le contenu est sauté.' },
      { id: 'run', after: 'fix', text: 'Lance `./prog` : périmètre = 12.0 et AC = 5.0.', check: (ev) => ev.type === 'run' && ev.result && /périmètre = 12\.0\s+AC = 5\.0/.test(ev.result.stdout), expl: '' }
    ],
    after: `> [!retenir]
> **Tous** les \`.h\` commencent par \`#ifndef NOM_H\` / \`#define NOM_H\` et finissent par \`#endif\`, avec un nom de macro unique (en général le nom du fichier en majuscules). C'est un réflexe, même quand le problème ne s'est pas encore posé.`
  },
  {
    id: 'mod-make', type: 'lesson', title: 'Le Makefile', skills: ['mod.make'],
    body: `\`make\` lit un fichier nommé **\`Makefile\`** qui décrit **comment fabriquer** chaque fichier et **à partir de quoi**. Il ne refait que ce qui est nécessaire : une cible est refabriquée si elle n'existe pas ou si l'une de ses dépendances est **plus récente** qu'elle.

## Une règle

\`\`\`make
cible: dépendances
<TAB>commande
<TAB>commande
\`\`\`

\`\`\`make
CC = gcc                          # variables : $(CC), $(CFLAGS)
CFLAGS = -Wall -Wextra

prog: main.o geometrie.o          # prog dépend des deux .o
	$(CC) $(CFLAGS) $^ -o $@ -lm

main.o: main.c geometrie.h        # main.o dépend de main.c ET du .h qu'il inclut
	$(CC) $(CFLAGS) -c $<

geometrie.o: geometrie.c geometrie.h
	$(CC) $(CFLAGS) -c $<

.PHONY: clean                     # clean n'est pas un fichier
clean:
	rm -f *.o prog
\`\`\`

| Variable automatique | Valeur |
|---|---|
| \`$@\` | la cible (\`prog\`) |
| \`$<\` | la **première** dépendance (\`main.c\`) |
| \`$^\` | **toutes** les dépendances (\`main.o geometrie.o\`) |

## Utilisation

- \`make\` : fabrique la **première** cible du fichier (ici \`prog\`), en fabriquant d'abord ses dépendances.
- \`make clean\` : fabrique la cible \`clean\` (supprime les fichiers générés).
- Relancer \`make\` sans rien changer : « ‘prog’ est à jour », rien n'est recompilé. Après une modification de \`geometrie.c\` : seuls \`geometrie.o\` puis \`prog\` sont refaits.

> [!attention]
> Les lignes de commande commencent par une **tabulation**, pas par des espaces : sinon \`make\` répond « séparateur manquant ». (Dans l'éditeur du site, la touche Tab insère une vraie tabulation dans un Makefile.)

> [!astuce]
> On peut aussi écrire une seule règle générique pour tous les \`.o\` : \`%.o: %.c\` (avec \`$<\` et \`$@\`). Et sans règle du tout pour un \`.o\`, \`make\` sait le fabriquer à partir du \`.c\` du même nom (règle implicite, avec \`$(CC)\` et \`$(CFLAGS)\`).`
  },
  {
    id: 'mod-qcm-make', type: 'qcm', title: 'Que va refaire make ?', skills: ['mod.make'],
    q: 'Avec le Makefile de la leçon, on a déjà fait `make` (tout est à jour). Quelles affirmations sont vraies ?',
    choices: [
      { t: 'Après avoir modifié `geometrie.h`, `make` recompile `main.o` et `geometrie.o`, puis refait `prog`.', ok: true, why: 'Les deux `.o` dépendent de `geometrie.h` : ils sont plus anciens que lui, donc refaits ; puis `prog` est plus ancien que les `.o`.' },
      { t: 'Après avoir modifié `main.c`, `make` recompile tout.', why: 'Seul `main.o` dépend de `main.c` : `geometrie.o` reste à jour. Puis `prog` est refait (édition de liens).' },
      { t: 'Si on oublie `geometrie.h` dans les dépendances de `main.o`, une modification de la structure dans le `.h` peut laisser un `main.o` compilé avec l\'ancienne version.', ok: true, why: 'make ne lit pas les `#include` : il ne connaît que les dépendances écrites dans le Makefile. Un `.o` obsolète peut provoquer des bugs très bizarres.' },
      { t: '`make clean` supprime le Makefile.', why: '`clean` exécute seulement la commande écrite (`rm -f *.o prog`).' },
      { t: 'Si un fichier nommé `clean` existe dans le dossier, `make clean` dit « ‘clean’ est à jour » sauf si `clean` est déclarée `.PHONY`.', ok: true, why: 'C\'est le rôle de `.PHONY` : indiquer que la cible n\'est pas un fichier et doit toujours être exécutée.' }
    ]
  },
  {
    id: 'mod-shell-make', type: 'shell', title: 'Écrire le Makefile du module géométrie', skills: ['mod.make', 'mod.separate'],
    multi: true,
    files: { 'Makefile': MK_START, 'main.c': GEO_MAIN, 'geometrie.h': GEO_H, 'geometrie.c': GEO_C }, edit: 'Makefile', noRunButton: true,
    q: `Complète le \`Makefile\` (ouvert dans l'éditeur ; les autres fichiers sont dans les onglets) pour que :

- \`make\` fabrique \`prog\` à partir de \`main.o\` et \`geometrie.o\` (édition de liens avec \`-lm\`) ;
- chaque \`.o\` soit fabriqué avec \`-c\` à partir de son \`.c\`, et dépende aussi de \`geometrie.h\` ;
- \`make clean\` supprime les \`.o\` et \`prog\`.

Utilise les variables \`$(CC)\` et \`$(CFLAGS)\` et les variables automatiques. Rappel : les commandes commencent par une **tabulation**.`,
    goals: [
      { id: 'make', text: 'Lance `make` : il doit compiler les deux `.o` puis fabriquer `prog`.', check: (ev, ctx, ws) => ev.type === 'make' && ev.status === 0 && ws.fs.has('prog') && ws.fs.get('prog').exe && ws.fs.has('main.o') && ws.fs.has('geometrie.o'), expl: 'make a lu la première cible (`prog`), vu qu\'il lui fallait `main.o` et `geometrie.o`, les a fabriqués, puis a fait l\'édition de liens.' },
      { id: 'run', after: 'make', text: 'Lance `./prog`.', check: (ev) => ev.type === 'run' && ev.name === './prog' && ev.result && /distance = 5\.0/.test(ev.result.stdout), expl: '' },
      { id: 'uptodate', after: 'run', text: 'Relance `make` sans rien modifier : rien n\'est recompilé.', check: (ev) => ev.type === 'make' && ev.status === 0 && ev.changed.length === 0, expl: '« ‘prog’ est à jour » : toutes les cibles sont plus récentes que leurs dépendances.' },
      { id: 'touch', after: 'uptodate', text: 'Modifie `geometrie.c` (ou tape `touch geometrie.c`), puis `make` : seuls `geometrie.o` et `prog` doivent être refaits.', check: (ev) => ev.type === 'make' && ev.status === 0 && ev.changed.includes('geometrie.o') && ev.changed.includes('prog') && !ev.changed.includes('main.o'), expl: '`main.o` ne dépend pas de `geometrie.c` : il est conservé. Sur un projet de centaines de fichiers, c\'est un gain de temps énorme.' },
      { id: 'clean', after: 'touch', text: 'Termine par `make clean` : les `.o` et `prog` disparaissent.', check: (ev, ctx, ws) => ev.type === 'make' && ev.status === 0 && !ws.fs.has('main.o') && !ws.fs.has('geometrie.o') && !ws.fs.has('prog'), expl: '' }
    ],
    after: `**Un Makefile possible :**

\`\`\`make
${MK_SOL.replace(/\t/g, '\t')}\`\`\`

> [!examen]
> À savoir écrire de mémoire : une règle (cible, dépendances, **tabulation**, commande), les variables \`CC\`/\`CFLAGS\`, \`$@\` \`$<\` \`$^\`, et la cible \`clean\` avec \`.PHONY\`.`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.modules = `## Préprocesseur

\`\`\`c
#include <stdio.h>        /* système */          #include "mon.h"   /* dossier courant */
#define N 100             /* pas de = ni de ; */
#define CARRE(x) ((x) * (x))                     /* parenthèses partout */
#ifndef COUNT                                    /* valeur par défaut… */
#define COUNT 10
#endif
#ifdef DEBUG ... #endif
\`\`\`
\`gcc -DCOUNT=3\` ≡ \`#define COUNT 3\` ; \`gcc -DDEBUG\` ≡ \`#define DEBUG 1\`. Macro = remplacement de texte (attention à MAX(i++, …)).

## Modules

\`\`\`c
/* mod.h */                          /* mod.c */
#ifndef MOD_H                        #include "mod.h"
#define MOD_H                        int f(int x) { return 2 * x; }
struct s { int a; };
int f(int x);          /* prototype */
#endif
\`\`\`
- .h : structures, #define, prototypes. Jamais de code de fonction. Toujours une garde d'inclusion.
- \`static\` dans un .c : fonction privée au fichier.

## gcc

| | |
|---|---|
| \`gcc -c f.c\` | → f.o (compilation seule) |
| \`gcc a.o b.o -o prog -lm\` | édition de liens |
| \`gcc a.c b.c -o prog\` | tout d'un coup |

Erreurs : \`implicit declaration\` (prototype manquant, compilation) · \`undefined reference\` (définition manquante, édition de liens) · \`multiple definition\` (définie deux fois) · \`redefinition of struct\` (pas de garde d'inclusion).

## Makefile

\`\`\`make
CC = gcc
CFLAGS = -Wall -Wextra

prog: main.o mod.o
	$(CC) $(CFLAGS) $^ -o $@          # TAB avant la commande

%.o: %.c mod.h
	$(CC) $(CFLAGS) -c $<

.PHONY: clean
clean:
	rm -f *.o prog
\`\`\`
$@ cible · $< 1re dépendance · $^ toutes. Refait une cible si elle manque ou si une dépendance est plus récente. \`make\` = 1re cible ; \`make clean\`.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
