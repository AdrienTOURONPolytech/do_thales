/* Révisions Systèmes : Intro, chapitre 4 — voir les bits en C (TD d'introduction, partie 1.5 « Implémentation »). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'impl');
ch.intro = 'Fini les calculs à la main : on fait afficher les bits par un programme. Une seule expression à maîtriser, `(x >> n) & 1`, et toutes les fonctions du TD en découlent.';
const B32 = (n) => (n >>> 0).toString(2).padStart(32, '0'), B8 = (n) => (n & 255).toString(2).padStart(8, '0');
const FB = (f) => { const v = new DataView(new ArrayBuffer(4)); v.setFloat32(0, f); return B32(v.getUint32(0)); };
const PIB = String.raw`void printIntBinary(int x)
{
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);
    }
    printf("\n");
}
`;
const PCB = String.raw`void printCharBinary(char c)
{
    for (int i = 0; i < sizeof(char) * 8; i++)
    {
        printf("%d", (c >> ((sizeof(char) * 8) - 1 - i)) & 1);
    }
    printf("\n");
}
`;
const PFB = String.raw`void printFloatBinary(float f)
{
    int x;
    memcpy(&x, &f, sizeof(float));
    printIntBinary(x);
}
`;
const MAIN_INT = String.raw`
int main()
{
    int n;
    scanf("%d", &n);
    printIntBinary(n);
    return 0;
}
`;

ch.items = [
  {
    id: 'impl-lecon-ops', type: 'lesson', title: 'Les opérateurs sur les bits', skills: ['impl.ops'],
    body: `## Bit par bit

Le TD donne les tables de vérité. En C, ces opérateurs travaillent sur **tous les bits en même temps**, chacun avec celui d'en face :

| a | b | \`a & b\` (ET) | \`a \\| b\` (OU) | \`a ^ b\` (OU exclusif) |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 |
| 0 | 1 | 0 | 1 | 1 |
| 1 | 0 | 0 | 1 | 1 |
| 1 | 1 | 1 | 1 | 0 |

\`~a\` (NON) inverse chaque bit. Exemple avec 12 et 10 :

\`\`\`text
  1 1 0 0   (12)
& 1 0 1 0   (10)
---------
  1 0 0 0   (8)
\`\`\`

> [!attention] \`&\` n'est pas \`&&\`
> \`12 & 10\` vaut 8 : c'est un calcul sur les bits. \`12 && 10\` vaut 1 : c'est « les deux sont vrais ».

## Les décalages

- \`x >> n\` décale les bits de n rangs vers la **droite** : les n bits de droite disparaissent. C'est une division entière par 2^{n}.
- \`x << n\` décale vers la **gauche** : des 0 entrent à droite. C'est une multiplication par 2^{n}.

120 = \`1111000\` ; \`120 >> 1\` = \`111100\` = 60.

## L'expression à connaître : \`(x >> n) & 1\`

1. \`x >> n\` amène le bit de rang n tout à droite.
2. \`& 1\` efface tous les autres, parce que 1 = \`…0001\` : seul le dernier bit survit.

Résultat : **le bit de rang n** de x, 0 ou 1. Les rangs se comptent **de droite à gauche, à partir de 0**.

## Modifier un seul bit

\`1 << n\` fabrique un nombre avec un unique 1, au rang n : c'est un **masque**.

| But | Expression |
|---|---|
| mettre le bit n à 1 | \`x \\| (1 << n)\` |
| mettre le bit n à 0 | \`x & ~(1 << n)\` |
| inverser le bit n | \`x ^ (1 << n)\` |`
  },
  {
    id: 'impl-calc-ops', type: 'calc', title: 'Tous les opérateurs, une fois', skills: ['impl.ops'],
    q: 'Écris les nombres l\'un sous l\'autre sur ta feuille, puis travaille colonne par colonne.',
    items: [I.op('&', '11001010', '10100110'), I.op('|', '11001010', '10100110'), I.op('^', '11001010', '10100110'), I.not('00110101'), I.shl('00010110', 2), I.shr('10110100', 3)]
  },
  {
    id: 'impl-predict-ops', type: 'predict', title: 'En C, sur des entiers', skills: ['impl.ops'],
    q: 'Écris 12 et 10 en binaire avant de répondre. Attention à la dernière ligne.',
    code: String.raw`#include <stdio.h>

int main()
{
    int a = 12;
    int b = 10;
    printf("%d\n", a & b);
    printf("%d\n", a | b);
    printf("%d\n", a ^ b);
    printf("%d\n", a << 2);
    printf("%d\n", a >> 2);
    printf("%d\n", a && b);
    return 0;
}
`,
    rows: 6,
    expl: '12 = `1100` et 10 = `1010`. ET : `1000` = **8**. OU : `1110` = **14**. OU exclusif : `0110` = **6**. `<< 2` : × 4 = **48**. `>> 2` : ÷ 4 = **3**. Et `&&` ne regarde pas les bits : 12 et 10 sont tous les deux non nuls, donc « vrai », qui vaut **1**.'
  },
  {
    id: 'impl-predict-decalage', type: 'predict', title: 'TD : que fait ce code ?', skills: ['impl.ops'],
    q: '**Question du TD** : qu\'affiche ce programme ?',
    code: String.raw`#include <stdio.h>

int main()
{
    int x = 120;
    printf("%d\n", (x >> 4) & 1);
    return 0;
}
`,
    rows: 1,
    expl: '120 = `1111000`. Décalé de 4 rangs : `111`. Le `& 1` garde le dernier bit : **1**. Le corrigé conclut : `(x >> 4) & 1` vaut 1 si le **5^{e} bit en partant de la droite** vaut 1, et 0 sinon (rang 4, donc 5^{e} en comptant à partir de 1).'
  },
  {
    id: 'impl-calc-decalages', type: 'calc', title: 'TD : changer le décalage', skills: ['impl.ops'],
    q: '**Suite de la question** : modifier la valeur de décalage pour voir ce qu\'il se passe. Ici, x = 120 = `1111000`.',
    items: [I.bit(120, 0), I.bit(120, 2), I.bit(120, 3), I.bit(120, 6), I.bit(120, 7)],
    after: 'En lisant les résultats pour les décalages 7, 6, 5, …, 0, on retrouve les bits de 120 dans le bon sens : `01111000`. C\'est toute l\'idée de `printIntBinary`.'
  },
  {
    id: 'impl-serie-ops', type: 'calc', title: 'Série au hasard : opérateurs', skills: ['impl.ops'],
    q: 'Quatre calculs tirés au hasard.',
    gen: ['op', 'shift', 'bit', 'op']
  },
  {
    id: 'impl-calc-masque', type: 'calc', title: 'Choisir la bonne expression', skills: ['impl.ops'],
    q: 'x est un `int` quelconque. Quelle expression fait ce qu\'on demande ?',
    items: [
      I.choice('Savoir si x est **pair**', ['`(x & 1) == 0`', '`(x >> 1) == 0`', '`x & 2`'], '`(x & 1) == 0`', 'Le dernier bit pèse 1, tous les autres poids sont pairs : x est pair quand ce bit vaut 0.', 'Quel bit dit si un nombre est pair ?'),
      I.choice('Mettre le bit de rang 3 à 1, sans toucher aux autres', ['`x & (1 << 3)`', '`x | (1 << 3)`', '`x | 3`'], '`x | (1 << 3)`', '`1 << 3` = `1000`. Le OU met ce bit à 1 et laisse les autres comme ils sont (OU avec 0). `x | 3` agirait sur les bits 0 et 1.', 'Un OU avec 0 ne change rien, un OU avec 1 donne toujours 1.'),
      I.choice('Mettre le bit de rang 3 à 0, sans toucher aux autres', ['`x & ~(1 << 3)`', '`x ^ (1 << 3)`', '`x & 0`'], '`x & ~(1 << 3)`', '`~(1 << 3)` = `…11110111` : que des 1, sauf au rang 3. Le ET garde tout et efface ce bit. `x ^ (1 << 3)` l\'**inverse** : s\'il valait déjà 0, il passerait à 1.', 'Un ET avec 1 ne change rien, un ET avec 0 donne toujours 0.'),
      I.choice('Garder seulement les 8 bits de droite', ['`x >> 8`', '`x & 0xFF`', '`x | 0xFF`'], '`x & 0xFF`', '`0xFF` = `11111111` : le ET garde les 8 derniers bits et met le reste à 0. `x >> 8` fait l\'inverse : il les jette.', '`0xFF` en binaire, c\'est huit 1.')
    ]
  },
  {
    id: 'impl-lecon-size', type: 'lesson', title: 'sizeof et les bornes des types', skills: ['impl.size'],
    body: `## Combien de place ?

\`sizeof(type)\` donne la taille en **octets**, pas en bits. Sur ta machine (Linux 64 bits) :

| Type | Octets | Bits | Valeurs possibles |
|---|---|---|---|
| \`char\` | 1 | 8 | −128 à 127 |
| \`unsigned char\` | 1 | 8 | 0 à 255 |
| \`short\` | 2 | 16 | −32 768 à 32 767 |
| \`int\` | **4** | **32** | **−2^{31} à 2^{31} − 1** |
| \`unsigned int\` | 4 | 32 | **0 à 2^{32} − 1** |
| \`long\` | 8 | 64 | −2^{63} à 2^{63} − 1 |
| \`float\` | 4 | 32 | IEEE 754 simple précision |
| \`double\` | 8 | 64 | IEEE 754 double précision |

Pas besoin d'apprendre les bornes : elles viennent du chapitre 1. Sur n bits, un signé va de −2^{n−1} à 2^{n−1} − 1, un non signé de 0 à 2^{n} − 1.

> [!astuce] Ordre de grandeur
> 2^{10} = 1024, soit environ mille. Donc 2^{31} ≈ 2 × mille × mille × mille : environ **2 milliards**.

## Pourquoi c'est important dans le TD

Pour afficher tous les bits d'une variable, il faut savoir combien il y en a : \`sizeof(int) * 8\` = 32. Écrire \`sizeof\` plutôt que 32 marche sur toutes les machines, et le corrigé le fait partout.

> [!attention] Le format de printf
> \`sizeof\` renvoie un \`size_t\` : on l'affiche avec \`%zu\`. Avec \`%d\`, gcc affiche un avertissement.`
  },
  {
    id: 'impl-code-sizeof', type: 'code', title: 'TD : la taille d\'un int', skills: ['impl.size'],
    q: '**Question du TD** : afficher la valeur renvoyée par `sizeof(int)`. Ajoute une deuxième ligne avec le nombre de **bits**, calculé à partir de `sizeof`.',
    example: '4\n32',
    starter: String.raw`#include <stdio.h>

int main()
{

    return 0;
}
`,
    tests: [{ name: 'octets puis bits', out: '4\n32\n' }],
    must: [['sizeof', 'Utilise `sizeof(int)`, sans écrire 4 en dur.']],
    noWarnings: true,
    hints: ['`printf("%zu\\n", sizeof(int));`', 'Un octet fait 8 bits : `sizeof(int) * 8`.'],
    solution: String.raw`#include <stdio.h>

int main()
{
    printf("%zu\n", sizeof(int));
    printf("%zu\n", sizeof(int) * 8);
    return 0;
}
`,
    solExpl: 'Le corrigé insiste : `sizeof(int) = 4`, soit 4 **octets** (et non bits).'
  },
  {
    id: 'impl-calc-bornes', type: 'calc', title: 'TD : l\'intervalle d\'un int', skills: ['impl.size'],
    q: '**Suite de la question** : sur combien de bits est stocké un entier ? Quel intervalle de valeurs peut contenir un `int` ? Un `unsigned int` ?\n\nPour avoir les valeurs exactes : 2^{31} = 2147483648 et 2^{32} = 4294967296.',
    items: [
      I.dec('Nombre de bits d\'un `int`', 32, '4 octets × 8 = **32** bits, dont 1 bit de signe.', '`sizeof(int)` vaut 4, et un octet fait 8 bits.'),
      I.dec('Plus petite valeur d\'un `int`', -2147483648, 'Sur n bits signés, le minimum est −2^{n−1} : −2^{31} = **−2147483648**.', 'Le minimum sur n bits signés est −2^{n−1}.'),
      I.dec('Plus grande valeur d\'un `int`', 2147483647, 'Le maximum est 2^{n−1} − 1 : 2^{31} − 1 = **2147483647**. Il y a un positif de moins que de négatifs, parce que 0 prend une place.', 'Le maximum est 2^{n−1} − 1 : n\'oublie pas le − 1.'),
      I.dec('Plus grande valeur d\'un `unsigned int`', 4294967295, 'Pas de bit de signe, donc de 0 à 2^{32} − 1 = **4294967295**.', 'Sans signe, les 32 bits servent à la valeur : 2^{32} − 1.')
    ],
    after: 'Sur ta copie, écris les puissances : « de −2^{31} à 2^{31} − 1 », « de 0 à 2^{32} − 1 ». C\'est la réponse du corrigé.'
  },
  {
    id: 'impl-lines-int', type: 'lines', title: 'printIntBinary, ligne par ligne', skills: ['impl.int'],
    intro: '**Question du TD** : coder une fonction `printIntBinary` qui affiche le binaire d\'un entier donné en paramètre. On construit la version du corrigé, ligne par ligne.',
    pre: '#include <stdio.h>\n',
    steps: [
      { ask: 'La première ligne : une fonction `printIntBinary` qui ne renvoie rien et reçoit un entier `x`.', expect: ['void printIntBinary(int x)', 'void printIntBinary(int x) {'], show: 'void printIntBinary(int x)', hint: '`void printIntBinary(int x)`', mistakes: [['^int ', 'Elle **affiche** le binaire, elle ne renvoie rien : `void`.']], expl: '' },
      { ask: 'Ouvre le bloc de la fonction.', expect: ['{'], expl: '' },
      { ask: 'Une boucle `for` avec `i` qui part de 0 et fait un tour **par bit** de l\'entier. N\'écris pas 32 en dur : utilise `sizeof`.', expect: ['for (int i = 0; i < sizeof(int) * 8; i++)', 'for (int i = 0; i < (sizeof(int) * 8); i++)', 'for (int i = 0; i < 8 * sizeof(int); i++)', 'for (int i = 0; i < sizeof(x) * 8; i++)', 'for (int i = 0; i < sizeof(int) * 8; ++i)'], indent: '    ', hint: '`sizeof(int)` donne des octets : il y a `sizeof(int) * 8` bits.', mistakes: [['i\\s*<\\s*sizeof\\s*\\(\\s*int\\s*\\)\\s*;', '`sizeof(int)` vaut 4 : tu n\'afficherais que 4 bits. Il en faut `sizeof(int) * 8`.'], ['<=', 'Avec `<=`, il y a un tour de trop : 33 au lieu de 32.']], expl: '32 tours, avec i de 0 à 31.' },
      { ask: 'Ouvre le bloc de la boucle.', expect: ['{'], indent: '    ', expl: '' },
      { ask: 'Le cœur de la fonction : affiche **un** bit, sans retour à la ligne. On veut commencer par le bit de **gauche** : au premier tour (i = 0), il faut décaler de 31 ; au dernier (i = 31), de 0.', expect: ['printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);', 'printf("%d", (x >> (sizeof(int) * 8 - 1 - i)) & 1);', 'printf("%d", (x >> (31 - i)) & 1);', 'printf("%d", (x >> (sizeof(int) * 8 - i - 1)) & 1);', 'printf("%d", x >> (sizeof(int) * 8 - 1 - i) & 1);', 'printf("%d", x >> (31 - i) & 1);', 'printf("%d", (x >> ((sizeof(int) * 8) - i - 1)) & 1);', 'printf("%d", (x >> (sizeof(x) * 8 - 1 - i)) & 1);'], show: 'printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);', indent: '        ', hint: 'Le décalage vaut « nombre de bits − 1 − i » : `(x >> ((sizeof(int) * 8) - 1 - i)) & 1`', mistakes: [['>>\\s*i\\s*\\)', 'Avec `x >> i`, le premier bit affiché est celui de **droite** : le binaire sort à l\'envers.'], ['\\\\n', 'Pas de `\\n` ici : les 32 bits doivent rester sur la même ligne.'], ['sizeof\\(int\\)\\s*\\*\\s*8\\)?\\s*-\\s*i', 'Au premier tour, le décalage vaudrait 32, un de trop : il manque le `- 1`.'], ['&&', '`&&` est le ET logique : il te faut `&`, bit par bit.']], expl: 'Au premier tour, le bit de signe ; au dernier, le bit qui pèse 1.' },
      { ask: 'Ferme le bloc de la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Une fois tous les bits affichés, passe à la ligne.', expect: ['printf("\\n");', "putchar('\\n');"], show: 'printf("\\n");', indent: '    ', expl: '' },
      { ask: 'Ferme la fonction.', expect: ['}'], expl: '' }
    ],
    post: '\nint main()\n{\n    printIntBinary(45);\n    printIntBinary(-45);\n    return 0;\n}',
    final: 'Cette fonction sert à toutes les questions suivantes. Remarque sur le résultat : le binaire de −45 commence par beaucoup de 1, c\'est l\'extension de signe jusqu\'à 32 bits.'
  },
  {
    id: 'impl-code-int', type: 'code', title: 'TD : printIntBinary, sans filet', skills: ['impl.int'], prof: true,
    q: '**Question du TD** : écris la fonction `printIntBinary`, qui affiche le binaire (32 bits) d\'un entier puis passe à la ligne. Le `main` est donné : il lit un entier au clavier et appelle ta fonction.',
    example: '45\n' + B32(45),
    starter: '#include <stdio.h>\n\nvoid printIntBinary(int x)\n{\n\n}\n' + MAIN_INT,
    stdin: '45\n',
    tests: [{ name: '45', stdin: '45\n', out: B32(45) + '\n' }, { name: '-1 : que des 1', stdin: '-1\n', out: B32(-1) + '\n' }, { name: '-580', stdin: '-580\n', out: B32(-580) + '\n' }, { name: '0', stdin: '0\n', out: B32(0) + '\n' }],
    hints: ['Une boucle de `sizeof(int) * 8` tours, et un `printf("%d", …)` sans `\\n` à chaque tour.', 'Pour partir du bit de gauche, décale de `(sizeof(int) * 8) - 1 - i`.', '`printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);` puis, après la boucle, `printf("\\n");`.'],
    solution: '#include <stdio.h>\n\n' + PIB + MAIN_INT,
    solExpl: 'Avec un `int` négatif, `>>` fait entrer des 1 à gauche au lieu de 0. Ici ça ne gêne pas : `& 1` ne garde que le dernier bit.'
  },
  {
    id: 'impl-bug-sens', type: 'bug', title: 'Le miroir', skills: ['impl.int'],
    q: 'Pour 6, on attend `…000110`, mais ce programme affiche `011000…`. Corrige la fonction.',
    starter: String.raw`#include <stdio.h>

void printIntBinary(int x)
{
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        printf("%d", (x >> i) & 1);
    }
    printf("\n");
}
` + MAIN_INT,
    stdin: '6\n',
    tests: [{ name: '6', stdin: '6\n', out: B32(6) + '\n' }, { name: '-2', stdin: '-2\n', out: B32(-2) + '\n' }],
    hints: ['Au premier tour, i = 0 : quel bit est affiché ?', 'Le bit de rang 0 est celui de **droite**. Il faut commencer par le rang 31.'],
    solution: '#include <stdio.h>\n\n' + PIB + MAIN_INT,
    solExpl: 'Deux corrections possibles : décaler de `31 - i` comme le corrigé, ou faire une boucle qui descend, `for (int i = sizeof(int) * 8 - 1; i >= 0; i--)`, en gardant `x >> i`.'
  },
  {
    id: 'impl-code-add', type: 'code', title: 'TD : l\'addition signée, vérifiée en C', skills: ['impl.int'], paper: true,
    q: '**Question du TD** : réaliser l\'addition d\'entiers signés de l\'exercice précédent, et afficher le résultat ainsi que son binaire.\n\nLes deux nombres sont −183 et −397. Écris le programme **complet** : la fonction `printIntBinary`, puis un `main` qui calcule la somme, l\'affiche en décimal, et affiche son binaire.',
    example: '-580\n' + B32(-580),
    starter: '',
    tests: [{ name: 'la somme et ses 32 bits', out: '-580\n' + B32(-580) + '\n' }],
    must: [['-\\s*183[\\s\\S]*-\\s*397|-\\s*397[\\s\\S]*-\\s*183', 'Le programme doit faire l\'addition : utilise −183 et −397.']],
    hints: ['Commence par `#include <stdio.h>`, puis la fonction, puis `main`.', 'Dans `main` : `int a = -183; int b = -397; int s = a + b;`', '`printf("%d\\n", s);` puis `printIntBinary(s);`'],
    solution: '#include <stdio.h>\n\n' + PIB + String.raw`
int main()
{
    int a = -183;
    int b = -397;
    int s = a + b;
    printf("%d\n", s);
    printIntBinary(s);
    return 0;
}
`,
    solExpl: 'Compare avec ton calcul du chapitre 1 : `10110111100`. Les 11 bits de droite sont les mêmes ; à gauche, l\'extension de signe ajoute des 1. (Le corrigé ne traite pas cette question : cette solution est une proposition du site.)'
  },
  {
    id: 'impl-lecon-float', type: 'lesson', title: 'Les bits d\'un float : memcpy', skills: ['impl.float'],
    body: `## Le problème

On voudrait appeler \`printIntBinary\` avec un \`float\`, ou décaler directement un \`float\`. Rien de tout ça ne marche :

- \`f >> 1\` ne compile pas : « invalid operands to binary >> ». Décaler un flottant n'a pas de sens pour le C.
- \`int x = (int)f;\` compile, mais **convertit la valeur** : 34,2 devient l'entier 34, avec les bits de 34. On voulait les bits du \`float\`.

## La solution : copier la mémoire

\`float\` et \`int\` occupent tous les deux 4 octets. On copie donc les octets du premier dans le second, sans les interpréter :`,
    annot: [
      { code: '#include <stdio.h>', expl: '' },
      { code: '#include <string.h>', expl: 'Pour `memcpy`.' },
      { code: '', expl: '' },
      { code: 'void printFloatBinary(float f)', expl: '' },
      { code: '{', expl: '' },
      { code: '    int x;', expl: 'Un entier de la même taille que le `float`. Pas besoin de l\'initialiser : il va être rempli.' },
      { code: '    memcpy(&x, &f, sizeof(float));', expl: 'Copie 4 octets, de `f` vers `x`, **sans rien convertir**.', words: [['&x', 'L\'adresse de **destination** vient en premier.'], ['&f', 'Puis l\'adresse de la **source**.'], ['sizeof(float)', 'Et le nombre d\'**octets** à copier : 4.']] },
      { code: '    printIntBinary(x);', expl: '`x` contient maintenant les bits du `float` : on réutilise la fonction des entiers.' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] L'ordre des paramètres
> \`memcpy(destination, source, taille)\` : comme \`x = f\`, la destination est à **gauche**.

> [!retenir] Deux idées différentes
> \`(int)f\` garde la **valeur** (34,2 → 34) et change les bits. \`memcpy\` garde les **bits** et change la façon de les lire.`
  },
  {
    id: 'impl-qcm-cast', type: 'qcm', title: 'Et avec (int)f ?', skills: ['impl.float'],
    q: 'On écrit `float f = 34.2; int x = (int)f; printIntBinary(x);`. Qu\'est-ce qui s\'affiche ?',
    choices: [
      { t: 'Les bits IEEE 754 de 34,2', why: 'Il faudrait copier la mémoire avec `memcpy`. Le `(int)` convertit la valeur.' },
      { t: 'Le binaire de l\'entier 34', ok: true, why: 'La conversion enlève la partie après la virgule : x vaut 34, soit `…00100010`. Le corrigé le dit : on **modifie** le binaire.' },
      { t: 'Une erreur de compilation', why: 'Convertir un `float` en `int` est tout à fait permis.' },
      { t: 'Le binaire de 35', why: 'La conversion ne fait pas d\'arrondi : elle coupe après la virgule. 34,9 donnerait aussi 34.' }
    ]
  },
  {
    id: 'impl-code-float', type: 'code', title: 'TD : printFloatBinary', skills: ['impl.float'], prof: true,
    q: '**Question du TD** : écris la fonction `printFloatBinary`, qui affiche le binaire d\'un flottant simple précision donné en paramètre. `printIntBinary` et `main` sont déjà là.',
    example: '182.5\n' + FB(182.5),
    starter: '#include <stdio.h>\n\n' + PIB + String.raw`
void printFloatBinary(float f)
{

}

int main()
{
    float f;
    scanf("%f", &f);
    printFloatBinary(f);
    return 0;
}
`,
    stdin: '182.5\n',
    tests: [{ name: '182.5', stdin: '182.5\n', out: FB(182.5) + '\n' }, { name: '-21.75', stdin: '-21.75\n', out: FB(-21.75) + '\n' }, { name: '34.2', stdin: '34.2\n', out: FB(34.2) + '\n' }],
    noWarnings: true,
    hints: ['Il faut un entier `x` de la même taille, et copier dedans les octets de `f`.', '`memcpy(&x, &f, sizeof(float));`, puis `printIntBinary(x);`', '`memcpy` est déclarée dans `<string.h>` : ajoute l\'`#include`.'],
    solution: '#include <stdio.h>\n#include <string.h>\n\n' + PIB + '\n' + PFB + String.raw`
int main()
{
    float f;
    scanf("%f", &f);
    printFloatBinary(f);
    return 0;
}
`,
    solExpl: 'Le corrigé explique pourquoi ça marche : `sizeof(int)` est égal à `sizeof(float)`. Avec un `double`, il faudrait un `long` (8 octets).'
  },
  {
    id: 'impl-predict-342', type: 'predict', title: 'TD : le binaire de 34,2', skills: ['impl.float', 'flt.enc'],
    q: '**Question du TD** : créer une variable de type `float` avec comme valeur 34,2, et constater son binaire. Tu l\'as déjà calculé au chapitre 2 : retrouve-le à la main avant de lancer le programme.',
    code: '#include <stdio.h>\n#include <string.h>\n\n' + PIB + '\n' + PFB + String.raw`
int main()
{
    float f = 34.2;
    printFloatBinary(f);
    return 0;
}
`,
    rows: 1,
    expl: 'Signe `0`, exposant 5 + 127 = 132 = `10000100`, mantisse `00010001100110011001101` : on voit le motif `0011` de 0,2 qui se répète, et l\'arrondi au dernier bit.'
  },
  {
    id: 'impl-code-fadd', type: 'code', title: 'TD : l\'addition de flottants, vérifiée en C', skills: ['impl.float'], paper: true,
    q: '**Question du TD** : réaliser l\'addition de flottants de l\'exercice précédent, et afficher le résultat ainsi que son binaire.\n\nLes deux nombres sont 98,175 et 10,825. Écris le programme complet : les deux fonctions, puis un `main` qui affiche la somme avec `%f`, puis son binaire.',
    example: '109.000000\n' + FB(109),
    starter: '',
    tests: [{ name: 'la somme et ses 32 bits', out: '109.000000\n' + FB(109) + '\n' }],
    must: [['98\\.175[\\s\\S]*10\\.82|10\\.82[\\s\\S]*98\\.175', 'Le programme doit faire l\'addition : utilise 98.175 et 10.825.'], ['float\\s+\\w+', 'Utilise des variables de type `float`.']],
    noWarnings: true,
    hints: ['Deux `#include` : `<stdio.h>` et `<string.h>`.', '`printFloatBinary` appelle `printIntBinary` : écris-les dans cet ordre.', 'Dans `main` : `float a = 98.175; float b = 10.825; float s = a + b;`'],
    solution: '#include <stdio.h>\n#include <string.h>\n\n' + PIB + '\n' + PFB + String.raw`
int main()
{
    float a = 98.175;
    float b = 10.825;
    float s = a + b;
    printf("%f\n", s);
    printFloatBinary(s);
    return 0;
}
`,
    solExpl: 'On retrouve `0 10000101 10110100000000000000000` du chapitre 2. (Le corrigé ne traite pas cette question : cette solution est une proposition du site.)'
  },
  {
    id: 'impl-code-char', type: 'code', title: 'TD : printCharBinary', skills: ['impl.str', 'impl.int'], prof: true,
    q: '**Question du TD** : écris la fonction `printCharBinary`, qui affiche le binaire d\'un caractère donné en paramètre. Combien de bits, cette fois ?',
    example: 'B\n' + B8(66),
    starter: String.raw`#include <stdio.h>

void printCharBinary(char c)
{

}

int main()
{
    char c;
    scanf("%c", &c);
    printCharBinary(c);
    return 0;
}
`,
    stdin: 'B\n',
    tests: [{ name: 'B', stdin: 'B\n', out: B8(66) + '\n' }, { name: 'a', stdin: 'a\n', out: B8(97) + '\n' }, { name: 'le caractère 7', stdin: '7\n', out: B8(55) + '\n' }],
    hints: ['C\'est `printIntBinary` avec `char` à la place de `int`.', '`sizeof(char)` vaut 1, donc 8 tours de boucle.'],
    solution: '#include <stdio.h>\n\n' + PCB + String.raw`
int main()
{
    char c;
    scanf("%c", &c);
    printCharBinary(c);
    return 0;
}
`,
    solExpl: 'Pourquoi ne pas simplement appeler `printIntBinary(c)` ? Le `char` serait converti en `int` et on verrait 32 bits au lieu de 8.'
  },
  {
    id: 'impl-code-chaine', type: 'code', title: 'TD : une chaîne en binaire', skills: ['impl.str'], prof: true,
    q: '**Question du TD** : faire en sorte d\'afficher le binaire d\'une chaîne de caractères. Écris `printStringBinary`, avec un octet par ligne. `printCharBinary` est déjà là.',
    example: 'Bon\n' + [66, 111, 110].map(B8).join('\n'),
    starter: '#include <stdio.h>\n\n' + PCB + String.raw`
void printStringBinary(char *s)
{

}

int main()
{
    char s[100];
    scanf("%99s", s);
    printStringBinary(s);
    return 0;
}
`,
    stdin: 'Bon\n',
    tests: [{ name: 'Bonjour', stdin: 'Bonjour\n', out: [...'Bonjour'].map((c) => B8(c.charCodeAt(0))).join('\n') + '\n' }, { name: 'une lettre', stdin: 'x\n', out: B8(120) + '\n' }, { name: 'é : deux octets', stdin: 'é\n', out: B8(0xC3) + '\n' + B8(0xA9) + '\n' }],
    hints: ['Une chaîne se termine par le caractère `\\0`, qui vaut 0.', '`int i = 0; while (s[i] != 0) { … i++; }`', 'Dans la boucle : `printCharBinary(s[i]);`'],
    solution: '#include <stdio.h>\n\n' + PCB + String.raw`
void printStringBinary(char *s)
{
    int i = 0;
    while (s[i] != 0)
    {
        printCharBinary(s[i]);
        i++;
    }
}

int main()
{
    char s[100];
    scanf("%99s", s);
    printStringBinary(s);
    return 0;
}
`,
    solExpl: 'Regarde le test avec `é` : deux lignes, `110…` puis `10…`. Tu viens de voir l\'UTF-8 de tes propres yeux.'
  },
  {
    id: 'impl-code-uns', type: 'code', title: 'Compter les bits à 1', skills: ['impl.ops', 'impl.int'], paper: true,
    q: 'Pour aller un peu plus loin que le TD : écris une fonction `int nbUns(int x)` qui **renvoie** le nombre de bits à 1 de `x`. Le `main` est donné.',
    example: '45\n4',
    starter: String.raw`#include <stdio.h>

int nbUns(int x)
{

}

int main()
{
    int n;
    scanf("%d", &n);
    printf("%d\n", nbUns(n));
    return 0;
}
`,
    stdin: '45\n',
    tests: [{ name: '45 = 101101', stdin: '45\n', out: '4\n' }, { name: '-1 : tous les bits', stdin: '-1\n', out: '32\n' }, { name: '0', stdin: '0\n', out: '0\n' }, { name: '1024', stdin: '1024\n', out: '1\n' }],
    hints: ['Même boucle que `printIntBinary`, mais on additionne les bits au lieu de les afficher.', '`n = n + ((x >> i) & 1);` : l\'ordre des bits n\'a plus d\'importance.'],
    solution: String.raw`#include <stdio.h>

int nbUns(int x)
{
    int n = 0;
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        n = n + ((x >> i) & 1);
    }
    return n;
}

int main()
{
    int n;
    scanf("%d", &n);
    printf("%d\n", nbUns(n));
    return 0;
}
`,
    solExpl: 'Chaque bit vaut 0 ou 1 : les additionner revient à compter les 1. C\'est le genre de variante qu\'un examen peut demander à partir du TD.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.impl = `### Opérateurs
| \`&\` | \`\\|\` | \`^\` | \`~\` | \`>> n\` | \`<< n\` |
|---|---|---|---|---|---|
| ET | OU | différent | inverse | ÷ 2^{n} | × 2^{n} |

**\`(x >> n) & 1\`** : le bit de rang n (depuis la droite, à partir de 0).

- Mettre à 1 : \`x | (1 << n)\` ; à 0 : \`x & ~(1 << n)\` ; inverser : \`x ^ (1 << n)\`.
- Pair : \`(x & 1) == 0\`.

### Tailles
\`char\` 1, \`short\` 2, \`int\` 4, \`float\` 4, \`long\` 8, \`double\` 8 (octets).
\`int\` : −2^{31} à 2^{31} − 1 ; \`unsigned int\` : 0 à 2^{32} − 1.

### Les fonctions du corrigé
\`\`\`c
void printIntBinary(int x)
{
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);
    }
    printf("\\n");
}

void printFloatBinary(float f)
{
    int x;
    memcpy(&x, &f, sizeof(float));
    printIntBinary(x);
}

void printStringBinary(char *s)
{
    int i = 0;
    while (s[i] != 0)
    {
        printCharBinary(s[i]);
        i++;
    }
}
\`\`\`
\`printCharBinary\` : comme \`printIntBinary\`, avec \`char\` partout.

### Pièges
- \`x >> i\` au lieu de \`31 - i\` : affichage à l'envers.
- \`(int)f\` convertit la valeur ; \`memcpy(&x, &f, …)\` copie les bits.
- \`memcpy\` : destination d'abord, et \`#include <string.h>\`.
- \`&\` n'est pas \`&&\`.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
