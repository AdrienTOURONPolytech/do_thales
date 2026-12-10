/* Révisions C : chapitre 2 — Variables, types, mémoire et printf (TP, partie 2 : exercices 4 à 6). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'types');

const TAILLES = String.raw`#include <stdio.h>

int main(void)
{
    printf("sizeof(char) = %zu\n", sizeof(char));
    printf("sizeof(int) = %zu\n", sizeof(int));
    printf("sizeof(unsigned int) = %zu\n", sizeof(unsigned int));
    printf("sizeof(short) = %zu\n", sizeof(short));
    printf("sizeof(long) = %zu\n", sizeof(long));
    printf("sizeof(float) = %zu\n", sizeof(float));
    printf("sizeof(double) = %zu\n", sizeof(double));
    return 0;
}
`;

const EX6_START = String.raw`#include <math.h>
#include <stdio.h>

int main() {
  int a = 7;
  int b = -28;
  int c = 134;

  double pi = M_PI;
  double d = 299792458.0;

  char e = 'e';

  /* Completer la suite */


  return 0;
}
`;

const EX6_OUT = `a = 7
a =   7
a = 007
b =  -28
c = +134
pi = 3.1416
pi = 3.1415926535897931
pi = 3.14159265358979311600
d = 2.997925e+08
d = 2.9979e+08
d = 2.9979245800e+08
d =      +2.9979e+08
e = e
e = 101
e = 0x65
`;

const lastRun = (ctx) => { for (let i = ctx.history.length - 1; i >= 0; i--) { const e = ctx.history[i]; if (e.type === 'run') return e; } return null; };

ch.intro = `Un programme manipule des **données** : des nombres, des caractères, du texte. En C, chaque donnée vit dans une **variable**, et chaque variable a un **type** qui fixe sa taille en mémoire et la façon de lire ses octets. On verra aussi comment **afficher** ces valeurs avec \`printf\` (les fameux \`%d\`, \`%f\`…), et les pièges des calculs (division entière, conversions). C'est la partie 2 du TP (exercices 4 à 6).`;

ch.items = [
  {
    id: 'types-intro', type: 'lesson', title: 'Une variable : un nom posé sur une zone de mémoire', skills: ['types.vars'],
    body: `## La mémoire : une longue rangée d'octets numérotés

La mémoire de l'ordinateur est une immense suite d'**octets** (un octet = 8 bits, 8 chiffres binaires 0 ou 1). Chaque octet a un **numéro** : son **adresse**. On écrit souvent les adresses en hexadécimal (\`0x7ffc…\`), mais ce ne sont que des numéros.

Une **variable**, c'est une **étiquette** (un nom, par exemple \`age\`) collée sur une zone de quelques octets de cette mémoire. Quand tu écris \`age\` dans ton code, le programme va lire ou écrire **dans ces octets-là**.

## Le type : comment lire les octets

Quatre octets en mémoire, ce ne sont que des bits. Est-ce un nombre entier ? Un nombre à virgule ? Quatre caractères ? Le **type** de la variable répond à cette question. Il fixe trois choses :

1. la **taille** de la zone (\`char\` : 1 octet, \`int\` : 4 octets, \`double\` : 8 octets…) ;
2. la **façon d'interpréter** les bits (entier, nombre à virgule, caractère…) ;
3. les **opérations** possibles et leur sens (la division de deux entiers ne fonctionne pas comme celle de deux nombres à virgule, on le verra).

## Déclarer une variable

\`\`\`c
int age = 20;
\`\`\`

Quatre morceaux, toujours dans cet ordre :

1. le **type** (\`int\`) ;
2. le **nom** (\`age\`) : lettres, chiffres et \`_\`, sans commencer par un chiffre, sans accent ni espace ; majuscules et minuscules sont différentes (\`age\` ≠ \`Age\`) ;
3. le signe \`=\` suivi de la **valeur initiale** (facultatif, mais très recommandé) ;
4. le point-virgule.

Ensuite, on peut **changer** la valeur : c'est une **affectation**.

\`\`\`c
age = 21;          /* affectation : on écrase l'ancienne valeur   */
age = age + 1;     /* lit age (21), calcule 22, puis le range dans age */
\`\`\`

> [!attention]
> Le signe \`=\` du C n'est **pas** l'égalité des maths : c'est « **range** la valeur de droite **dans** la variable de gauche ». \`age = age + 1\` est absurde en maths mais parfaitement normal en C. Pour **comparer** deux valeurs, on utilisera \`==\` (chapitre suivant).

> [!attention]
> Une variable déclarée **sans** valeur initiale (\`int x;\`) contient… ce qui traînait dans ces octets avant : une valeur **imprévisible** (on dit « indéterminée », ou familièrement « des déchets »). La lire avant de lui avoir donné une valeur est un bug classique. gcc le signale avec \`-Wall\` (\`'x' is used uninitialized\`).`
  },
  {
    id: 'types-annot', type: 'lesson', title: 'Un programme avec des variables, mot par mot', skills: ['types.vars', 'types.printf'],
    body: 'Ce programme déclare trois variables de types différents, les affiche, puis modifie l\'une d\'elles. Clique sur chaque ligne.',
    annot: [
      { code: '#include <stdio.h>', expl: 'Pour `printf`, comme au chapitre 1.' },
      { code: '', expl: '' },
      { code: 'int main(void)', expl: 'La fonction principale. Ici l\'accolade est sur la ligne suivante : c\'est le style du prof dans plusieurs corrigés, les deux sont corrects.' },
      { code: '{', expl: 'Début du corps de `main`.' },
      { code: '    int age = 20;', expl: 'Déclare une variable entière nommée `age` et y range 20. Le programme réserve 4 octets (la taille d\'un `int`) et écrit dedans la représentation binaire de 20.',
        words: [['int', '*integer* : nombre **entier** (positif, négatif ou nul), sans virgule. 4 octets sur nos machines.'], ['age', 'Le **nom** choisi pour la variable. Choisis des noms qui disent ce que contient la variable.'], ['=', 'Ici, c\'est une **initialisation** : la valeur est donnée au moment de la création de la variable.'], ['20', 'La valeur initiale : une **constante entière** écrite en décimal.']] },
      { code: '    double taille = 1.75;', expl: 'Un nombre à **virgule** (on dit *à virgule flottante*). Attention : en C on écrit un **point** décimal, jamais une virgule.',
        words: [['double', 'Nombre à virgule en **double précision** : 8 octets, environ 15 à 16 chiffres significatifs. C\'est le type à utiliser par défaut pour les nombres réels.'], ['1.75', 'Une constante à virgule s\'écrit avec un **point**. Une constante comme \`1.75\` est de type `double`. Avec un `f` à la fin (\`1.75f\`), elle serait de type `float` (4 octets, moins précis).']] },
      { code: "    char initiale = 'A';", expl: 'Un **caractère**. En réalité, un `char` est un petit entier sur 1 octet : la machine stocke le **code ASCII** du caractère, ici 65 pour `A`.',
        words: [['char', '*character* : 1 octet. Sert à stocker un caractère… sous la forme de son code numérique.'], ["'A'", 'Un caractère s\'écrit entre **apostrophes** (simples quotes). `\'A\'` vaut 65, `\'a\'` vaut 97, `\'0\'` vaut 48. Ne pas confondre avec `"A"` (guillemets doubles), qui est une **chaîne** de caractères.']] },
      { code: '', expl: '' },
      { code: '    printf("age = %d, taille = %f, initiale = %c\\n", age, taille, initiale);', expl: 'Affiche les trois valeurs. Dans la chaîne, chaque `%…` est un **emplacement** qui sera remplacé par une valeur. Les valeurs sont données **après** la chaîne, dans le **même ordre** que les `%`. Affichage : `age = 20, taille = 1.750000, initiale = A`.',
        words: [['%d', 'Emplacement pour un `int`, affiché en **d**écimal. Remplacé par la valeur de `age` (1er argument après la chaîne).'], ['%f', 'Emplacement pour un `double` (ou `float`), affiché avec **6 chiffres après la virgule** par défaut : `1.750000`.'], ['%c', 'Emplacement pour un **c**aractère : affiche le caractère dont le code est donné (`A`).'], [', age, taille, initiale', 'Les **arguments** à afficher, séparés par des virgules, **dans l\'ordre des %**. Il doit y en avoir exactement autant que de `%`, et du bon type.']] },
      { code: '    age = age + 1;', expl: '**Affectation** : on calcule `age + 1` (20 + 1 = 21) avec l\'ancienne valeur, puis on range le résultat dans `age`. L\'ancienne valeur 20 est écrasée.',
        words: [['age (à gauche)', 'La variable **où l\'on écrit**.'], ['=', 'Affectation : « range le résultat de droite dans la variable de gauche ».'], ['age + 1 (à droite)', 'Une **expression** calculée d\'abord, avec la valeur actuelle de `age`.']] },
      { code: '    printf("Dans un an : %d ans\\n", age);', expl: 'Affiche `Dans un an : 21 ans`.' },
      { code: '    return 0;', expl: 'Fin du programme, code de retour 0.' },
      { code: '}', expl: '' }
    ],
    after: `> [!astuce]
> Dans les exercices avec éditeur, l'onglet **Mémoire pas à pas** te montre chaque variable dans sa case mémoire, avec son adresse, et l'évolution instruction par instruction. Pense à t'en servir dès que tu as un doute sur ce que fait une ligne.

> [!retenir]
> - Déclaration : \`type nom = valeur;\`. Une affectation (\`nom = valeur;\`) écrase l'ancienne valeur.
> - \`int\` : entier ; \`double\` : nombre à virgule (avec un **point**) ; \`char\` : caractère entre apostrophes (c'est un petit entier : son code ASCII).
> - \`printf\` : un \`%\` par valeur à afficher, dans l'ordre : \`%d\` pour \`int\`, \`%f\` pour \`double\`, \`%c\` pour \`char\`.`
  },
  {
    id: 'types-qcm-decl', type: 'qcm', title: 'Quelle déclaration est correcte ?', skills: ['types.vars'],
    q: 'Une seule de ces lignes est une déclaration C correcte. Laquelle ?',
    choices: [
      { t: '`int 2emeNote = 15;`', why: 'Un nom de variable ne peut pas **commencer** par un chiffre (il peut en contenir ensuite : `note2` est correct).' },
      { t: '`double moyenne = 12,5;`', why: 'En C, le séparateur décimal est le **point** : `12.5`. La virgule a un autre sens (elle sépare des éléments), gcc refuse cette ligne.' },
      { t: '`int nb_eleves = 32;`', ok: true, why: 'Type, nom (lettres et `_`), `=`, valeur, `;` : tout y est.' },
      { t: '`char lettre = "a";`', why: '`"a"` est une **chaîne** (un tableau de caractères), pas un caractère. Pour un `char`, on écrit `\'a\'` avec des apostrophes. gcc signale une erreur de type.' }
    ]
  },
  {
    id: 'types-lines-decl', type: 'lines', title: 'Déclare, affiche, modifie : ligne par ligne', skills: ['types.vars', 'types.printf'],
    intro: 'Écris ce petit programme ligne par ligne. Il déclare une température et un caractère, les affiche, puis modifie la température.',
    steps: [
      { ask: 'Ligne 1 : l\'include nécessaire pour `printf`.', expect: ['#include <stdio.h>'], hint: 'Comme au chapitre 1.', mistakes: [[';\\s*$', 'Pas de `;` après un `#include`.']], expl: 'Toujours en premier.' },
      { ask: 'Ligne 2 : le début de `main` (avec l\'accolade sur la même ligne).', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', hint: '`int main(void) {`', expl: 'Point d\'entrée du programme.' },
      { ask: 'Ligne 3 : déclare une variable **réelle** (nombre à virgule, type à utiliser par défaut) nommée `temp`, initialisée à `21.5`.', expect: ['double temp = 21.5;'], indent: '    ', hint: 'Type `double`, puis le nom, puis `= 21.5;` (avec un point).',
        mistakes: [['21,5', 'En C, le séparateur décimal est un **point** : `21.5`.'], ['^\\s*int\\b', '`int` ne peut contenir que des entiers : 21.5 deviendrait 21. Il faut un type à virgule.'], ['^\\s*float\\b', '`float` fonctionnerait, mais le type à virgule « par défaut », plus précis, est `double`.']],
        expl: '`double temp = 21.5;` réserve 8 octets et y range 21,5.' },
      { ask: 'Ligne 4 : déclare un caractère `unite` valant la lettre `C` (majuscule).', expect: ["char unite = 'C';"], indent: '    ', hint: 'Type `char`, et le caractère entre **apostrophes**.',
        mistakes: [['"C"', 'Avec des guillemets doubles, `"C"` est une **chaîne**. Un caractère seul s\'écrit entre apostrophes : `\'C\'`.'], ["=\\s*C\\s*;", 'Sans apostrophes, `C` serait le nom d\'une variable (qui n\'existe pas). Écris `\'C\'`.']],
        expl: 'Le `char` contient le code ASCII de `C` (67).' },
      { ask: 'Ligne 5 : affiche `Il fait 21.500000 C` suivi d\'un saut de ligne, en utilisant les deux variables (`%f` puis `%c`).', expect: ['printf("Il fait %f %c\\n", temp, unite);'], indent: '    ', hint: '`printf("Il fait %f %c\\n", …);` puis les deux variables dans l\'ordre des `%`.',
        mistakes: [['%d', '`%d` est pour les `int`. Pour un `double`, c\'est `%f`.'], ['unite\\s*,\\s*temp', 'Les arguments doivent être dans le **même ordre** que les `%` : d\'abord `temp` (pour `%f`), puis `unite` (pour `%c`).'], ['%s', '`%s` est pour une chaîne. Pour un seul caractère : `%c`.']],
        expl: '`%f` affiche le `double` avec 6 décimales, `%c` affiche le caractère.' },
      { ask: 'Ligne 6 : **augmente** `temp` de 2 (affectation, sans redéclarer la variable).', expect: ['temp = temp + 2;', 'temp += 2;', 'temp = temp + 2.0;', 'temp += 2.0;', 'temp = 2 + temp;'], show: 'temp = temp + 2;', indent: '    ', hint: 'La variable existe déjà : pas de type devant. `temp = temp + 2;`',
        mistakes: [['^\\s*double', 'Ne remets pas le type : ce serait une **nouvelle** déclaration de `temp`, et gcc refuse de déclarer deux fois le même nom (`redefinition of \'temp\'`).']],
        expl: 'On lit l\'ancienne valeur (21.5), on ajoute 2, on range 23.5 dans `temp`. (`temp += 2;` est un raccourci équivalent, on le reverra.)' },
      { ask: 'Ligne 7 : affiche à nouveau la température, cette fois avec **une seule décimale** (`%.1f`) : `Plus tard : 23.5 C`.', expect: ['printf("Plus tard : %.1f %c\\n", temp, unite);'], indent: '    ', hint: '`%.1f` : un point puis le nombre de décimales voulu.',
        mistakes: [['%1f', 'Il faut le point **avant** le 1 : `%.1f` (précision). `%1f` serait une largeur minimale de 1.']],
        expl: '`.1` est la **précision** : le nombre de chiffres après la virgule (arrondi).' },
      { ask: 'Ligne 8 : termine `main` avec le code de succès.', expect: ['return 0;', 'return EXIT_SUCCESS;'], show: 'return 0;', indent: '    ', hint: '`return 0;`', expl: '' },
      { ask: 'Ligne 9 : ferme `main`.', expect: ['}'], hint: '`}`', expl: '' }
    ],
    final: 'Tu sais maintenant déclarer, afficher et modifier des variables. Remarque `%.1f` : on va voir toutes ces options de `printf` en détail.'
  },
  {
    id: 'types-table', type: 'lesson', title: 'Les types de base et leur taille', skills: ['types.sizes'],
    body: `## Les types entiers

| Type | Taille (Linux 64 bits) | Valeurs possibles |
|---|---|---|
| \`char\` | 1 octet | −128 à 127 (ou 0 à 255, voir plus bas) |
| \`short\` | 2 octets | −32 768 à 32 767 |
| \`int\` | 4 octets | environ −2,1 milliards à +2,1 milliards |
| \`long\` | 8 octets (4 en 32 bits !) | environ ±9,2 × 10^18 |
| \`long long\` | 8 octets | idem |

Un type sur **n bits** (n = 8 × nombre d'octets) peut prendre 2^n valeurs différentes :

- **signé** (par défaut) : de −2^(n−1) à 2^(n−1) − 1 (on « coupe en deux », 0 étant compté dans la moitié positive) ;
- **non signé** (\`unsigned\` devant le type) : de 0 à 2^n − 1.

Exemple : \`unsigned char\` va de 0 à 255, \`signed char\` de −128 à 127. Pour un simple \`char\`, le signe dépend de la machine (signé sur PC).

## Les types à virgule

| Type | Taille | Précision |
|---|---|---|
| \`float\` | 4 octets | environ 7 chiffres significatifs |
| \`double\` | 8 octets | environ 15 à 16 chiffres significatifs |

Une constante comme \`3.14\` est un \`double\` ; \`3.14f\` est un \`float\`.

## L'opérateur sizeof

\`sizeof(type)\` ou \`sizeof(variable)\` donne la **taille en octets**. Son résultat est de type \`size_t\` (un entier **non signé**, de 8 octets sur Linux 64 bits). Pour l'afficher avec \`printf\`, on utilise \`%zu\` (z = taille de \`size_t\`, u = *unsigned*) ; on voit aussi \`%lu\` dans le cours, qui marche sur Linux 64 bits.

\`\`\`c
printf("sizeof(int) = %zu\\n", sizeof(int));     /* sizeof(int) = 4 */
\`\`\`

> [!attention]
> Les tailles ci-dessus sont celles de **ta machine de TP** (Linux, 64 bits). La norme du C ne garantit que des **minimums** (un \`int\` fait au moins 2 octets, un \`long\` au moins 4…). C'est l'objet des exercices 4 et 5 du TP : **mesurer** au lieu de supposer.`
  },
  {
    id: 'types-qcm-char', type: 'qcm', title: 'Un char est un nombre', skills: ['types.vars', 'types.printf'],
    q: 'Qu\'affiche ce code ?',
    code: String.raw`char c = 'A';
printf("%d %c\n", c, c + 1);`,
    choices: [
      { t: '`A B`', why: '`%d` affiche le **nombre** stocké dans `c`, pas le caractère.' },
      { t: '`65 B`', ok: true, why: '`c` contient 65 (code ASCII de `A`). `%d` l\'affiche en décimal ; `c + 1` vaut 66, et `%c` affiche le caractère de code 66 : `B`.' },
      { t: '`65 66`', why: '`%c` affiche le **caractère** dont le code est donné : 66 → `B`.' },
      { t: 'Une erreur : on ne peut pas ajouter 1 à un caractère.', why: 'Si : un `char` est un petit entier, on peut faire des calculs dessus. C\'est très utilisé (passer de `a` à `b`, d\'une minuscule à une majuscule…).' }
    ]
  },
  {
    id: 'types-tp-ex4', type: 'code', title: 'TP exercice 4 : mesurer la taille des types', skills: ['types.sizes', 'types.printf'],
    q: `**Exercice 4 du TP** : à l'aide de \`printf\` et \`sizeof\`, déterminer la taille des types \`char\`, \`int\`, \`unsigned int\`, \`short\`, \`long\`, \`float\` et \`double\`.

Le programme doit afficher **exactement** (une ligne par type, dans cet ordre) :

\`\`\`term
sizeof(char) = 1
sizeof(int) = 4
sizeof(unsigned int) = 4
sizeof(short) = 2
sizeof(long) = 8
sizeof(float) = 4
sizeof(double) = 8
\`\`\`

…mais les nombres doivent être **calculés** par \`sizeof\`, pas écrits à la main !`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    printf("sizeof(char) = %zu\n", sizeof(char));
    /* à toi pour les 6 autres types */

    return 0;
}
`,
    tests: [{ name: 'les 7 tailles', out: 'sizeof(char) = 1\nsizeof(int) = 4\nsizeof(unsigned int) = 4\nsizeof(short) = 2\nsizeof(long) = 8\nsizeof(float) = 4\nsizeof(double) = 8\n' }],
    must: [['sizeof\\s*\\(\\s*double\\s*\\)', 'Utilise `sizeof(double)` (et `sizeof` pour chaque type) au lieu d\'écrire les nombres à la main.'], ['sizeof\\s*\\(\\s*long\\s*\\)', 'Il manque `sizeof(long)`.']],
    noWarnings: true,
    hints: ['Recopie la ligne donnée en changeant le type, à deux endroits : dans le texte entre guillemets, et dans `sizeof(…)`.', 'Pour l\'entier non signé : `sizeof(unsigned int)`.', 'Si gcc avertit `format \'%d\' expects argument of type \'int\', but argument 2 has type \'long unsigned int\'` : le résultat de `sizeof` s\'affiche avec `%zu` (ou `%lu`), pas `%d`.'],
    solution: TAILLES,
    solExpl: 'C\'est la solution du prof (Solution 4) : une ligne `printf("sizeof(type) = %zu\\n", sizeof(type));` par type.',
    after: 'Garde ces valeurs en tête pour l\'examen : `char` 1, `short` 2, `int` 4, `long` 8, `float` 4, `double` 8, et un **pointeur** 8 (on le verra).'
  },
  {
    id: 'types-tp-ex5', type: 'shell', title: 'TP exercice 5 : recompiler en 32 bits (-m32)', skills: ['types.sizes', 'env.compile'],
    files: { 'tailles.c': TAILLES }, edit: 'tailles.c', noRunButton: true,
    q: `**Exercice 5 du TP** : recompiler l'exercice précédent avec l'option \`-m32\` de gcc, puis regarder le résultat.

L'option \`-m32\` demande à gcc de fabriquer un programme pour un processeur **32 bits** (l'ancienne génération). Le fichier \`tailles.c\` contient la solution de l'exercice 4.

1. Compile-le normalement en \`tailles\` et exécute-le (programme 64 bits).
2. Recompile-le avec \`-m32\` (par exemple \`gcc -m32 tailles.c -o tailles32\`) et exécute ce nouveau programme.
3. Compare les deux affichages : quelle taille a changé ?`,
    goals: [
      { id: 'r64', text: 'Compile sans option et exécute : `sizeof(long) = 8`.', check: (ev) => ev.type === 'run' && ev.result && /sizeof\(long\) = 8/.test(ev.result.stdout), expl: 'En 64 bits, un `long` fait 8 octets.' },
      { id: 'g32', after: 'r64', text: 'Recompile avec l\'option `-m32`.', check: (ev) => ev.type === 'gcc' && ev.ok && ev.args.includes('-m32'), expl: 'gcc a fabriqué un exécutable 32 bits.' },
      { id: 'r32', after: 'g32', text: 'Exécute le programme 32 bits : `sizeof(long) = 4`.', check: (ev) => ev.type === 'run' && ev.result && /sizeof\(long\) = 4/.test(ev.result.stdout), expl: 'En 32 bits, `long` ne fait plus que 4 octets, comme `int`.' }
    ],
    after: `> [!retenir]
> Seule la taille de \`long\` change (8 → 4 octets), et aussi celle des **pointeurs** et de \`size_t\` (8 → 4). \`char\`, \`short\`, \`int\`, \`float\`, \`double\` ne bougent pas. La taille des types dépend donc de la **machine cible** : pour écrire du code portable, utilise \`sizeof\` plutôt que des nombres écrits en dur.`
  },
  {
    id: 'types-qcm-m32', type: 'qcm', title: '32 bits ou 64 bits', skills: ['types.sizes'],
    q: 'Quelles tailles **changent** quand on compile avec `-m32` au lieu du mode 64 bits habituel ?',
    choices: [
      { t: '`sizeof(int)`', why: '`int` fait 4 octets dans les deux cas.' },
      { t: '`sizeof(long)`', ok: true, why: '8 octets en 64 bits, 4 en 32 bits.' },
      { t: '`sizeof(double)`', why: '`double` fait 8 octets dans les deux cas.' },
      { t: 'la taille d\'un pointeur (une adresse)', ok: true, why: 'Une adresse tient sur 8 octets en 64 bits et sur 4 en 32 bits (c\'est même la définition de « 32 bits » : la taille des adresses).' }
    ]
  },
  {
    id: 'types-printf', type: 'lesson', title: 'printf en détail : les formats', skills: ['types.printf'],
    body: `## La forme d'un format

Chaque emplacement commence par \`%\` et se termine par une **lettre de conversion**. Entre les deux, des réglages facultatifs, toujours dans cet ordre :

\`\`\`term
%  [drapeaux]  [largeur]  [.précision]  [taille]  conversion
%     +           16          .4                     e
\`\`\`

## Les conversions

| Format | Pour le type | Affiche | Exemple |
|---|---|---|---|
| \`%d\` (ou \`%i\`) | \`int\` (et \`char\`, \`short\`) | entier décimal | \`-28\` |
| \`%u\` | \`unsigned int\` | entier non signé | \`4294967295\` |
| \`%ld\` / \`%lu\` | \`long\` / \`unsigned long\` | entier long | \`8000000000\` |
| \`%zu\` | \`size_t\` (résultat de \`sizeof\`) | taille | \`8\` |
| \`%f\` | \`double\` (et \`float\`) | 6 décimales par défaut | \`3.141593\` |
| \`%e\` | \`double\` | notation scientifique | \`2.997925e+08\` |
| \`%c\` | \`char\` (ou \`int\`) | le caractère | \`e\` |
| \`%s\` | chaîne (\`char *\`) | le texte | \`Hero\` |
| \`%x\` / \`%X\` | \`unsigned int\` | hexadécimal (minuscules / majuscules) | \`65\`, \`ff\` |
| \`%p\` | pointeur | adresse | \`0x7ffd5e8c\` |
| \`%%\` | rien | le caractère % | \`%\` |

\`2.997925e+08\` se lit « 2,997925 × 10^8 ».

## Largeur, précision, drapeaux

- **Largeur** (un nombre) : nombre **minimum** de caractères. Si la valeur est plus courte, on complète par des espaces **à gauche** : \`%5d\` avec 42 donne \`␣␣␣42\` (␣ = espace). Si elle est plus longue, rien n'est coupé.
- **Précision** (\`.\` puis un nombre) : pour \`%f\` et \`%e\`, le nombre de chiffres **après la virgule** (avec arrondi) : \`%.2f\` avec 3.14159 donne \`3.14\`. Pour \`%s\`, le nombre maximum de caractères affichés.
- **Drapeaux** :
  - \`-\` : aligner à **gauche** (les espaces vont à droite) : \`%-5d|\` donne \`42␣␣␣|\` ;
  - \`0\` : compléter avec des **zéros** au lieu d'espaces : \`%03d\` avec 7 donne \`007\` ;
  - \`+\` : toujours afficher le **signe**, même \`+\` : \`%+d\` avec 134 donne \`+134\` ;
  - \`#\` : forme « alternative » : \`%#x\` ajoute \`0x\` devant l'hexadécimal.

> [!attention]
> Le type de la valeur doit **correspondre** au format. \`printf("%d", 3.5)\` ou \`printf("%f", 3)\` compilent (avec un avertissement de \`-Wall\`) mais affichent **n'importe quoi** : printf lit les octets en croyant que c'est l'autre type. Lis toujours les avertissements \`format '%d' expects argument of type…\`.

> [!examen]
> Les questions « qu'affiche ce code ? » adorent \`%5d\`, \`%-5d\`, \`%05d\`, \`%.2f\` et \`%x\`. Compte les espaces !`
  },
  {
    id: 'types-printf-annot', type: 'lesson', title: 'Décortiquer un format', skills: ['types.printf'],
    body: 'Chaque ligne ci-dessous vient de l\'exercice 6 du TP. Clique pour décomposer le format, caractère par caractère.',
    annot: [
      { code: 'printf("a = %3d\\n", a);          /* a = 7   */', expl: 'Affiche `a =   7` : le 7 est complété à gauche par 2 espaces pour occuper 3 caractères.', words: [['%', 'Début de l\'emplacement.'], ['3', 'Largeur minimale : 3 caractères.'], ['d', 'Conversion : entier décimal (`int`).']] },
      { code: 'printf("a = %03d\\n", a);         /* a = 007 */', expl: 'Même largeur 3, mais complétée par des zéros : `007`.', words: [['0', 'Drapeau : compléter avec des 0.'], ['3', 'Largeur : 3.'], ['d', 'Entier décimal.']] },
      { code: 'printf("b = %4d\\n", b);          /* b = -28 */', expl: 'b vaut −28 : 3 caractères (le signe compte !), complétés à 4 par un espace : `b =  -28` (deux espaces après le `=` : celui du texte, plus celui de la largeur).', words: [['4', 'Largeur 4 ; le signe moins fait partie des caractères comptés.']] },
      { code: 'printf("c = %+d\\n", c);          /* c = +134 */', expl: 'Le drapeau `+` force l\'affichage du signe pour un nombre positif.', words: [['+', 'Drapeau : afficher le signe, même `+`.']] },
      { code: 'printf("pi = %.4f\\n", pi);       /* pi = 3.1416 */', expl: '4 chiffres après la virgule, **arrondi** : 3.14159… devient 3.1416.', words: [['.4', 'Précision : 4 décimales.'], ['f', 'Nombre à virgule, notation décimale.']] },
      { code: 'printf("pi = %.20f\\n", pi);      /* pi = 3.14159265358979311600 */', expl: '20 décimales : on voit que le `double` n\'est **pas** exactement π. Au-delà de la 16e décimale environ, les chiffres sont l\'erreur d\'arrondi de la représentation binaire.' },
      { code: 'printf("d = %e\\n", d);           /* d = 2.997925e+08 */', expl: 'Notation scientifique, 6 décimales par défaut : 2,997925 × 10^8.', words: [['e', 'Conversion scientifique : un chiffre, la virgule, les décimales, puis `e` et l\'exposant de 10 (au moins 2 chiffres, avec signe).']] },
      { code: 'printf("d = %+16.4e\\n", d);      /* d =      +2.9979e+08 */', expl: 'Tout à la fois : signe forcé, largeur 16, 4 décimales. `+2.9979e+08` fait 11 caractères, d\'où 5 espaces devant.', words: [['+', 'Signe forcé.'], ['16', 'Largeur minimale 16.'], ['.4', '4 décimales.'], ['e', 'Notation scientifique.']] },
      { code: 'printf("e = %d\\n", e);           /* e = 101 */', expl: '`e` est le `char` `\'e\'` : `%d` affiche son code ASCII, 101.' },
      { code: 'printf("e = %#x\\n", e);          /* e = 0x65 */', expl: '101 en hexadécimal s\'écrit 65 (6 × 16 + 5 = 101) ; le drapeau `#` ajoute le préfixe `0x`.', words: [['#', 'Forme alternative : préfixe `0x` pour `%x`.'], ['x', 'Hexadécimal, chiffres a à f en minuscules.']] }
    ]
  },
  {
    id: 'types-predict-printf', type: 'predict', title: 'Prédire l\'affichage : largeurs et précisions', skills: ['types.printf'],
    q: 'Qu\'affiche ce programme ? Les barres `|` t\'aident à compter les espaces.',
    code: String.raw`#include <stdio.h>

int main(void)
{
    int n = 42;
    double x = 2.71828;
    printf("|%5d|\n", n);
    printf("|%-5d|\n", n);
    printf("|%05d|\n", n);
    printf("|%.2f|\n", x);
    printf("|%8.3f|\n", x);
    printf("|%x|\n", n);
    return 0;
}
`,
    rows: 6,
    expl: '`%5d` : 3 espaces + 42. `%-5d` : 42 + 3 espaces. `%05d` : 00042. `%.2f` : 2.72 (arrondi de 2.718…). `%8.3f` : `2.718` fait 5 caractères, donc 3 espaces devant. `%x` : 42 = 2 × 16 + 10, et 10 s\'écrit `a` en hexadécimal : `2a`.'
  },
  {
    id: 'types-tp-ex6', type: 'code', title: 'TP exercice 6 : reproduire un affichage', skills: ['types.printf'],
    q: `**Exercice 6 du TP** (le but du prof : apprendre à chercher dans la documentation, \`man 3 printf\` ou cppreference.com). Complète le programme avec des \`printf\` utilisant les variables déclarées au début de \`main\`, pour obtenir **exactement** cet affichage :

\`\`\`term
${EX6_OUT.trimEnd()}
\`\`\`

\`M_PI\` est la constante π définie dans \`math.h\`. Une ligne de \`printf\` par ligne affichée.`,
    starter: EX6_START,
    tests: [{ name: 'les 15 lignes', out: EX6_OUT }],
    must: [['printf\\s*\\(\\s*"pi = %\\.20f', 'Les lignes avec π doivent être calculées à partir de la variable `pi` (indice : `%.20f` pour 20 décimales), pas recopiées.'], ['%#x|0x%x', 'Pour `0x65`, utilise un format hexadécimal sur la variable `e`.']],
    noWarnings: true,
    hints: ['Lignes 1 à 5 : `%d`, puis une largeur (`%3d`), des zéros (`%03d`), une largeur 4 pour b, le signe forcé (`%+d`).', 'π : `%.4f`, `%.16f`, `%.20f`. d : `%e`, `%.4e`, `%.10e`, puis largeur 16 avec signe et 4 décimales : `%+16.4e`.', 'e : `%c` (caractère), `%d` (son code), `%#x` (hexadécimal avec 0x).'],
    solution: String.raw`#include <math.h>
#include <stdio.h>

int main() {
  int a = 7;
  int b = -28;
  int c = 134;

  double pi = M_PI;
  double d = 299792458.0;

  char e = 'e';

  printf("a = %d\n", a);
  printf("a = %3d\n", a);
  printf("a = %03d\n", a);

  printf("b = %4d\n", b);
  printf("c = %+d\n", c);

  printf("pi = %.4f\n", pi);
  printf("pi = %.16f\n", pi);
  printf("pi = %.20f\n", pi);

  printf("d = %e\n", d);
  printf("d = %.4e\n", d);
  printf("d = %.10e\n", d);
  printf("d = %+16.4e\n", d);

  printf("e = %c\n", e);
  printf("e = %d\n", e);
  printf("e = %#x\n", e);

  return 0;
}
`,
    solExpl: 'C\'est la solution du prof (Solution 5 de son corrigé).'
  },
  {
    id: 'types-qcm-mismatch', type: 'qcm', title: 'Mauvais format', skills: ['types.printf'],
    q: 'Que se passe-t-il avec `double moy = 12.5; printf("%d\\n", moy);` compilé avec `-Wall` ?',
    choices: [
      { t: 'Affiche `12`.', why: 'printf ne **convertit** rien : elle ne connaît pas le type réel de l\'argument, elle croit le format.' },
      { t: 'Erreur de compilation, pas d\'exécutable.', why: 'Ce n\'est qu\'un **avertissement** : l\'exécutable est créé.' },
      { t: 'Avertissement de gcc, et l\'affichage est une valeur sans rapport (imprévisible).', ok: true, why: 'gcc prévient : `format \'%d\' expects argument of type \'int\', but argument 2 has type \'double\'`. À l\'exécution, printf va chercher un `int` là où il n\'y en a pas : la valeur affichée n\'a aucun sens.' },
      { t: 'Affiche `12.5`.', why: 'Il faudrait `%f` (ou `%.1f`).' }
    ]
  },
  {
    id: 'types-bug-formats', type: 'bug', title: 'Chasse au bug : les formats', skills: ['types.printf', 'env.errors'],
    q: `Ce programme compile, mais avec des **avertissements**, et il affiche n'importe quoi. Exécute-le, lis les avertissements, puis corrige les formats (sans changer les variables) pour obtenir :

\`\`\`term
Article : livre
Prix : 12.99 euros
Quantite : 3
Initiale : L
\`\`\``,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    double prix = 12.99;
    int quantite = 3;
    char initiale = 'L';
    printf("Article : %c\n", "livre");
    printf("Prix : %d euros\n", prix);
    printf("Quantite : %f\n", quantite);
    printf("Initiale : %s\n", initiale);
    return 0;
}
`,
    tests: [{ name: 'affichage', out: 'Article : livre\nPrix : 12.99 euros\nQuantite : 3\nInitiale : L\n' }],
    noWarnings: true,
    hints: ['Une chaîne (`"livre"`) s\'affiche avec `%s`, un caractère avec `%c`.', 'Pour le prix, il faut `%f` avec une précision de 2 : `%.2f`.', 'Pour un `int` : `%d`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    double prix = 12.99;
    int quantite = 3;
    char initiale = 'L';
    printf("Article : %s\n", "livre");
    printf("Prix : %.2f euros\n", prix);
    printf("Quantite : %d\n", quantite);
    printf("Initiale : %c\n", initiale);
    return 0;
}
`,
    after: 'Avec `%s` sur un `char`, le programme peut même **planter** (Segmentation fault) : `%s` attend une adresse, et reçoit 76 (le code de L). D\'où l\'importance de lire les avertissements.'
  },
  {
    id: 'types-conv', type: 'lesson', title: 'Calculs : division entière, modulo, conversions', skills: ['types.conv'],
    body: `## Division entière et reste

Quand les **deux** opérandes de \`/\` sont entiers, le résultat est **entier** : la partie après la virgule est **tronquée** (coupée, pas arrondie).

\`\`\`c
7 / 2      /* vaut 3, pas 3.5 */
-7 / 2     /* vaut -3 (on tronque vers 0) */
7 % 2      /* vaut 1 : le reste de la division (modulo) */
\`\`\`

L'opérateur \`%\` (**modulo**) donne le reste de la division entière. Il ne fonctionne qu'avec des entiers. Il sert énormément : \`n % 2 == 0\` teste si \`n\` est pair, \`n % 10\` donne le dernier chiffre de \`n\`, \`n / 10\` enlève le dernier chiffre.

## Mélanger entiers et réels

Si **au moins un** des deux opérandes est un \`double\`, l'autre est converti en \`double\` et le calcul se fait en réel :

\`\`\`c
7 / 2.0    /* vaut 3.5 */
7.0 / 2    /* vaut 3.5 */
\`\`\`

## Le piège classique

\`\`\`c
int somme = 7, n = 2;
double moyenne = somme / n;     /* 3.0 !!! */
\`\`\`

La division \`somme / n\` est calculée **d'abord**, entre deux \`int\` : elle donne 3. Ensuite seulement, 3 est converti en \`double\` pour être rangé dans \`moyenne\` : 3.0. Le fait que la variable de gauche soit un \`double\` ne change rien au calcul de droite.

**Solution** : convertir un des opérandes avec un **cast** (une conversion explicite), en écrivant le type voulu entre parenthèses :

\`\`\`c
double moyenne = (double)somme / n;   /* 3.5 */
\`\`\`

## Conversions à l'affectation

Ranger une valeur dans une variable d'un autre type la **convertit** :

- réel → entier : la partie décimale est **tronquée** : \`int k = 3.99;\` donne 3 ;
- entier → réel : sans perte (pour des valeurs raisonnables) : \`double x = 5;\` donne 5.0 ;
- vers un type plus petit : on garde ce qui rentre. Pour un type **non signé**, le calcul « fait le tour » (modulo 2^n) : \`unsigned char u = 256;\` donne 0, \`unsigned char v = 255 + 2;\` donne 1.

> [!attention]
> Pour un entier **signé**, dépasser la valeur maximale (\`int\` au-delà d'environ 2,1 milliards) est un **comportement indéfini** : le résultat n'est pas garanti (en pratique, souvent un grand nombre négatif).

> [!examen]
> La division entière est **le** piège n°1 des questions « qu'affiche ce code ? ». Pour chaque \`/\`, regarde le type des **deux** opérandes.`
  },
  {
    id: 'types-predict-div', type: 'predict', title: 'Prédire : divisions et modulo', skills: ['types.conv', 'types.printf'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int a = 17, b = 5;
    double x = a / b;
    double y = (double)a / b;
    printf("%d %d\n", a / b, a % b);
    printf("%.2f %.2f\n", x, y);
    printf("%d\n", 1 / 2 * 10);
    printf("%.1f\n", 1.0 / 2 * 10);
    int k = 9.99;
    printf("%d\n", k);
    return 0;
}
`,
    rows: 5,
    expl: '17 / 5 = 3 (division entière) et 17 % 5 = 2. `x` reçoit le résultat entier 3, converti en 3.00 ; `y` est calculé en réel : 3.40. `1 / 2 * 10` : on calcule de gauche à droite, `1 / 2` vaut 0, puis 0 × 10 = 0. Avec `1.0`, on obtient 0.5 × 10 = 5.0. Enfin 9.99 rangé dans un `int` est tronqué à 9, sans aucun avertissement avec `-Wall -Wextra` (seule l\'option `-Wconversion` le signalerait).'
  },
  {
    id: 'types-qcm-moy', type: 'qcm', title: 'Le piège de la moyenne', skills: ['types.conv'],
    q: 'Les variables `int note1 = 12, note2 = 15;` sont déclarées. Quelle ligne calcule correctement la moyenne 13.5 ?',
    choices: [
      { t: '`double m = (note1 + note2) / 2;`', why: 'Division entière : 27 / 2 = 13, puis converti en 13.0.' },
      { t: '`double m = (note1 + note2) / 2.0;`', ok: true, why: '`2.0` est un `double` : le calcul se fait en réel, 27 / 2.0 = 13.5.' },
      { t: '`double m = (double)((note1 + note2) / 2);`', why: 'Le cast arrive **trop tard** : la division entière (13) est déjà faite, on convertit 13 en 13.0.' },
      { t: '`int m = (note1 + note2) / 2.0;`', why: 'Le calcul donne bien 13.5, mais on le range dans un `int` : tronqué à 13.' }
    ]
  },
  {
    id: 'types-bug-moyenne', type: 'bug', title: 'Chasse au bug : une moyenne fausse', skills: ['types.conv'],
    q: `Ce programme compile **sans avertissement**… et pourtant il affiche \`Moyenne : 14.00\` au lieu de \`Moyenne : 14.33\`. Trouve le problème et corrige-le (en gardant les notes en \`int\`).`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    int n1 = 12, n2 = 17, n3 = 14;
    double moyenne = (n1 + n2 + n3) / 3;
    printf("Moyenne : %.2f\n", moyenne);
    return 0;
}
`,
    tests: [{ name: 'affichage', out: 'Moyenne : 14.33\n' }],
    hints: ['Calcule à la main : `n1 + n2 + n3` vaut 43, et 43 / 3 entre deux entiers vaut… ?', 'Il faut qu\'au moins un des deux opérandes de `/` soit un `double` : `3.0`, ou un cast `(double)`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int n1 = 12, n2 = 17, n3 = 14;
    double moyenne = (n1 + n2 + n3) / 3.0;
    printf("Moyenne : %.2f\n", moyenne);
    return 0;
}
`,
    after: 'Ce bug est sournois : aucun avertissement, le programme « marche », seul le résultat est faux. Les compilateurs ne peuvent pas deviner que tu voulais une division réelle.'
  },
  {
    id: 'types-code-secondes', type: 'code', title: 'Convertir des secondes', skills: ['types.conv', 'types.vars', 'types.printf'],
    q: `Écris un programme qui part d'une durée en secondes, \`int duree = 3725;\`, et affiche la même durée en heures, minutes et secondes :

\`\`\`term
3725 s = 1 h 2 min 5 s
\`\`\`

Contraintes : utilise la division entière \`/\` et le modulo \`%\` (pas de nombres écrits à la main dans le \`printf\`). Ton programme doit marcher si on change la valeur de \`duree\` : par exemple \`7384\` donnerait \`7384 s = 2 h 3 min 4 s\`.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    int duree = 3725;

    return 0;
}
`,
    tests: [{ name: 'durée 3725', out: '3725 s = 1 h 2 min 5 s\n' }],
    must: [['%\\s*60', 'Utilise le modulo (`% 60`) pour obtenir les minutes ou les secondes restantes.'], ['/\\s*3600|/\\s*60', 'Utilise la division entière (`/ 3600`, `/ 60`).'], ['printf\\s*\\(\\s*"%d s = %d h %d min %d s', 'Le `printf` doit être de la forme `printf("%d s = %d h %d min %d s\\n", …)`.']],
    noWarnings: true,
    hints: ['Une heure = 3600 secondes : `duree / 3600` donne le nombre d\'heures entières.', 'Ce qui reste après les heures : `duree % 3600`. Dans ce reste, `/ 60` donne les minutes et `% 60` les secondes.', 'Tu peux créer des variables intermédiaires : `int h = duree / 3600;` `int reste = duree % 3600;` …'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    int duree = 3725;
    int h = duree / 3600;
    int reste = duree % 3600;
    int min = reste / 60;
    int s = reste % 60;
    printf("%d s = %d h %d min %d s\n", duree, h, min, s);
    return 0;
}
`
  },
  {
    id: 'types-predict-char', type: 'predict', title: 'Prédire : calculs sur les caractères', skills: ['types.conv', 'types.printf'],
    q: 'Rappel : `\'A\'` vaut 65, `\'a\'` vaut 97, `\'0\'` vaut 48, et les lettres (comme les chiffres) se suivent dans la table ASCII.',
    code: String.raw`#include <stdio.h>

int main(void)
{
    char c = 'a';
    char d = c + 2;
    printf("%c %d\n", d, d);
    printf("%c\n", 'A' + 25);
    printf("%c\n", c - 'a' + 'A');
    printf("%d\n", '7' - '0');
    unsigned char u = 250;
    u = u + 10;
    printf("%d\n", u);
    return 0;
}
`,
    rows: 5,
    expl: '`\'a\' + 2` = 99 = `c`. `\'A\' + 25` = 90 = `Z`. `c - \'a\' + \'A\'` : la position de la lettre dans l\'alphabet (0), plus `\'A\'` : la **majuscule** correspondante. `\'7\' - \'0\'` = 55 − 48 = 7 : convertit un **chiffre-caractère** en nombre (très utile pour `atoi` plus tard). Enfin 250 + 10 = 260 ne rentre pas dans un `unsigned char` (0 à 255) : on garde 260 − 256 = 4.'
  },
  {
    id: 'types-qcm-uninit', type: 'qcm', title: 'Variable non initialisée', skills: ['types.vars'],
    q: 'Que vaut `x` à l\'affichage ?',
    code: String.raw`int x;
printf("%d\n", x);
x = 5;`,
    choices: [
      { t: '0', why: 'Une variable locale n\'est **pas** mise à zéro automatiquement en C.' },
      { t: '5', why: 'L\'affectation vient **après** l\'affichage : les instructions s\'exécutent dans l\'ordre.' },
      { t: 'Une valeur imprévisible (ce qui traînait dans la mémoire) ; gcc avertit avec `-Wall`.', ok: true, why: 'Exactement. Ça peut afficher 0 par hasard, ou 32767, ou autre chose d\'une exécution à l\'autre. gcc : `\'x\' is used uninitialized`. On le reverra en détail au chapitre suivant (exercice 10 du TP).' },
      { t: 'Le programme ne compile pas.', why: 'C\'est seulement un avertissement : le programme compile.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.types = `## Déclarer, affecter

\`\`\`c
int n = 5;            /* déclaration + initialisation */
double x = 2.5;       /* point décimal, jamais de virgule */
char c = 'A';         /* apostrophes ; c vaut 65 (ASCII) */
n = n + 1;            /* affectation : n vaut 6 */
int a = 1, b = 2;     /* plusieurs à la fois */
\`\`\`

- Nom : lettres, chiffres, \`_\`, pas de chiffre au début ; \`Age\` ≠ \`age\`.
- \`=\` range la valeur de droite dans la variable de gauche (\`==\` compare).
- Variable locale non initialisée = valeur **imprévisible**.

## Tailles (Linux 64 bits)

| Type | Octets | Valeurs |
|---|---|---|
| \`char\` | 1 | −128 à 127 ; \`unsigned char\` 0 à 255 |
| \`short\` | 2 | −32 768 à 32 767 |
| \`int\` / \`unsigned int\` | 4 | ±2,1 × 10^9 / 0 à 4,29 × 10^9 |
| \`long\` | 8 (4 avec \`-m32\`) | ±9,2 × 10^18 |
| \`float\` / \`double\` | 4 / 8 | 7 / 15 chiffres significatifs |
| pointeur, \`size_t\` | 8 (4 avec \`-m32\`) | adresses |

Sur n bits : signé de −2^(n−1) à 2^(n−1) − 1, non signé de 0 à 2^n − 1. \`sizeof(type)\` → taille en octets (\`size_t\`, format \`%zu\`).

## printf

\`%[drapeaux][largeur][.précision]conversion\`

| Format | Type | Exemple |
|---|---|---|
| \`%d\` | int, char, short | \`%5d\` → \`␣␣␣42\`, \`%-5d\` → \`42␣␣␣\`, \`%05d\` → \`00042\`, \`%+d\` → \`+42\` |
| \`%u\`, \`%ld\`, \`%lu\`, \`%zu\` | unsigned, long, unsigned long, size_t | |
| \`%f\` | double, float | 6 décimales ; \`%.2f\` → \`3.14\` ; \`%8.3f\` largeur 8 |
| \`%e\` | double | \`2.997925e+08\` |
| \`%c\` | char | le caractère |
| \`%s\` | chaîne | \`%.3s\` → 3 caractères max |
| \`%x\`, \`%#x\` | unsigned | \`2a\`, \`0x2a\` |
| \`%p\` | pointeur | adresse |
| \`%%\` | | \`%\` |

Format et type doivent correspondre, sinon affichage absurde (avertissement \`-Wall\`).

## Calculs

- \`int / int\` → **division entière** tronquée : \`7 / 2\` = 3, \`-7 / 2\` = −3.
- \`%\` = reste (entiers seulement) : \`7 % 2\` = 1. Pair : \`n % 2 == 0\`. Dernier chiffre : \`n % 10\`.
- Un \`double\` dans l'opération → calcul en réel : \`7 / 2.0\` = 3.5.
- \`double m = s / n;\` avec s, n entiers : division **entière** d'abord ! → \`(double)s / n\`.
- \`int k = 3.99;\` → 3 (tronqué). \`unsigned char u = 260;\` → 4 (modulo 256).
- Caractères : \`'a' + 1\` = \`'b'\` ; \`c - 'a' + 'A'\` → majuscule ; \`'7' - '0'\` = 7.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
