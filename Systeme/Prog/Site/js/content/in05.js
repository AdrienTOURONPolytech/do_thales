/* Révisions Systèmes : Intro, chapitre 5 — sections de la mémoire et compilation (TD d'introduction, partie 2).
   Le corrigé du prof s'arrête à la partie 1 : les réponses de ce chapitre viennent du cours et d'un vrai gcc. */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'mem');
ch.intro = 'Où la machine range-t-elle chaque variable ? Quatre questions suffisent pour répondre à coup sûr. Ensuite, on regarde ce que gcc fabrique vraiment, avec `size`, `ls` et `-S`.';
const SEC = ['.text', '.rodata', '.data', '.bss', 'pile', 'tas'];
const S = (ask, a, s, slip) => I.choice(ask, SEC, a, s, slip || 'Reprends les quatre questions dans l\'ordre : malloc ? locale sans `static` ? `const` ? valeur de départ non nulle ?');
const TD = String.raw`int w;
const int x = 1;

int main()
{
    static int y = 4;
    static int z = 1;
    int a = 10;
    int b = a + 7;
    return 0;
}
`;
const ADD = String.raw`int add()
{
    int a = 0;
    for (int i = 0; i < 100; i++)
    {
        a += i;
    }
    return a;
}

int main()
{
    int a = add();
    return 0;
}
`;
const TAB = (d) => `${d}\n\nint main()\n{\n    return 0;\n}\n`;

ch.items = [
  {
    id: 'mem-lecon-sections', type: 'lesson', title: 'Les sections : où va chaque variable', skills: ['mem.sect'],
    body: `## La mémoire d'un processus est découpée en sections

@fig memoire

| Section | Contient | Dans le cours |
|---|---|---|
| \`.text\` | les instructions du programme | ROM |
| \`.rodata\` | les données en lecture seule (*read-only data*) | ROM |
| \`.data\` | les globales et \`static\` avec une valeur de départ | ROM, puis RAM |
| \`.bss\` | les globales et \`static\` sans valeur, ou initialisées à 0 | RAM |
| tas | ce que \`malloc\` alloue | RAM |
| pile | les variables locales, les paramètres, les appels | RAM |

> [!pourquoi] « ROM, puis RAM »
> ROM veut dire « lecture seule ». Les valeurs de départ de \`.data\` sont enregistrées avec le programme ; au lancement, elles sont copiées en mémoire vive, parce qu'on a le droit de les modifier ensuite.

## Quatre questions, dans cet ordre

1. Obtenue avec \`malloc\` ? → **tas**.
2. Déclarée dans une fonction, sans \`static\` (ou paramètre) ? → **pile**.
3. Sinon, elle est globale ou \`static\`. Est-elle \`const\` ? → **\`.rodata\`**.
4. A-t-elle une valeur de départ non nulle ? → **\`.data\`**. Sinon → **\`.bss\`**.

Voici l'exemple du cours :`,
    annot: [
      { code: 'const int x = 4;', expl: 'Globale et `const` : `.rodata`.' },
      { code: '', expl: '' },
      { code: 'int main()', expl: 'Les instructions de `main` sont dans `.text`.' },
      { code: '{', expl: '' },
      { code: '    static int a;', expl: '`static`, sans valeur de départ : `.bss`. Elle vaut 0.' },
      { code: '    static int b = 2;', expl: '`static`, avec une valeur : `.data`.' },
      { code: '    int c = 10;', expl: 'Locale ordinaire : la **pile**. Sa valeur de départ n\'y change rien.' },
      { code: '    char *p = (char *) malloc(sizeof(char));', expl: 'Deux choses différentes. L\'octet alloué est dans le **tas** (c\'est ce que dit la diapo). Mais `p`, la variable qui contient son adresse, est une locale : elle est sur la **pile**.' },
      { code: '    return 0;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] \`static\` dans une fonction
> Une locale \`static\` n'est **pas** sur la pile. Elle est rangée comme une globale : elle existe pendant tout le programme et garde sa valeur d'un appel à l'autre. Seul son nom est réservé à la fonction.

> [!attention] \`const\` dans une fonction
> \`int main() { const int k = 3; … }\` : \`k\` est une locale sans \`static\`, donc sur la **pile**. C'est pour ça que l'ordre des questions compte.`
  },
  {
    id: 'mem-td-sections', type: 'calc', title: 'TD : dans quelle section ?', skills: ['mem.sect'],
    q: `**Question du TD** : dans quelle section de la mémoire sera stockée chacune de ces variables ?

\`\`\`c
${TD}\`\`\``,
    items: [
      S('`w`', '.bss', 'Globale, pas `const`, et sans valeur de départ : `.bss`. Elle vaut 0 au lancement.'),
      S('`x`', '.rodata', 'Globale et `const` : `.rodata`.'),
      S('`y`', '.data', '`static`, avec une valeur de départ non nulle : `.data`, même si elle est déclarée dans `main`.'),
      S('`z`', '.data', 'Comme `y` : `.data`.'),
      S('`a`', 'pile', 'Locale sans `static` : la pile.'),
      S('`b`', 'pile', 'Locale sans `static` : la pile. Sa valeur est calculée pendant l\'exécution.')
    ],
    after: 'Sur ta copie, justifie en trois mots : « `w` : `.bss` (globale non initialisée) ». La justification vaut souvent des points.'
  },
  {
    id: 'mem-qcm-chaine', type: 'qcm', title: 'Et les chaînes ?', skills: ['mem.sect'],
    q: 'Dans une fonction, on écrit `char *s = "Bonjour";`. Où se trouvent `s` et le texte `Bonjour` ?',
    choices: [
      { t: '`s` et le texte sont sur la pile', why: 'Ce serait vrai avec un tableau : `char s[] = "Bonjour";` copie le texte sur la pile.' },
      { t: '`s` est sur la pile, le texte dans `.rodata`', ok: true, why: '`s` est une locale qui contient seulement une adresse. Le texte écrit entre guillemets est une donnée en lecture seule : c\'est pour ça que `s[0] = \'b\';` fait planter le programme.' },
      { t: '`s` est dans `.data`, le texte dans `.rodata`', why: '`s` est une locale sans `static` : elle est sur la pile.' },
      { t: '`s` est sur la pile, le texte dans le tas', why: 'Le tas ne contient que ce qui vient de `malloc`.' }
    ]
  },
  {
    id: 'mem-predict-static', type: 'predict', title: 'static garde sa valeur', skills: ['mem.sect'],
    q: '`n` est `static`, `m` est une locale ordinaire. Qu\'affichent les trois appels ?',
    code: String.raw`#include <stdio.h>

void f()
{
    static int n = 0;
    int m = 0;
    n++;
    m++;
    printf("%d %d\n", n, m);
}

int main()
{
    f();
    f();
    f();
    return 0;
}
`,
    rows: 3,
    expl: '`m` est créée sur la pile à chaque appel et remise à 0 : elle vaut toujours 1. `n` est dans `.bss` (initialisée à 0) : elle n\'est mise à 0 qu\'**une fois**, au lancement, puis garde sa valeur. 1, 2, 3.'
  },
  {
    id: 'mem-lecon-size', type: 'lesson', title: 'Mesurer avec size et ls', skills: ['mem.size'],
    body: `## La commande size

\`size\` affiche la taille des sections d'un exécutable. Avec le programme du TD :

\`\`\`term
$ gcc main.c
$ size a.out
   text    data     bss     dec     hex filename
   1248     552       8    1808     710 a.out
\`\`\`

- **text** : les instructions **et** les données en lecture seule. \`size\` compte \`.rodata\` avec \`.text\`.
- **data** : \`.data\`.
- **bss** : \`.bss\`.
- **dec** et **hex** : le total, en décimal puis en hexadécimal. 1248 + 552 + 8 = 1808 = 0x710.

La pile et le tas n'y sont pas : ils n'existent qu'une fois le programme lancé.

> [!pourquoi] Pourquoi autant pour un si petit programme ?
> gcc ajoute du code de démarrage. Même avec un \`main\` vide, \`size\` donne environ 1228, 544 et 8. On regarde donc surtout les **différences**.

## Ce qui est écrit dans le fichier

- Pour \`.data\`, les valeurs de départ doivent être **enregistrées dans l'exécutable** : un gros tableau initialisé fait un gros fichier.
- Pour \`.bss\`, tout vaut 0 : inutile d'enregistrer des zéros. Le fichier note seulement **la taille à réserver**, et le système met la zone à 0 au lancement.

Pour la taille du fichier : \`ls -l\` (en octets) ou \`ls -lh\` (unités lisibles : K, M).`
  },
  {
    id: 'mem-shell-size', type: 'shell', title: 'TD : size sur l\'exécutable', skills: ['mem.size', 'mem.sect'],
    files: { 'main.c': TD },
    q: `**Questions du TD** : compiler ce code et utiliser la commande \`size\` sur l'exécutable. Puis : sachant que \`sizeof(int)\` = 4, quelles seront les tailles de \`.text\`, \`.data\` et \`.bss\` si on remplace \`int w;\` par \`int w = 1;\` ? Vérifier avec \`size\`.

**Écris ta prévision sur une feuille avant de vérifier.**`,
    goals: [
      { id: 'man', text: 'Lis la description de `size` avec `man`', check: (ev) => ev.type === 'done' && /^man\s+size\s*$/.test(ev.line), expl: 'Le TD le suggère. À l\'examen il n\'y a pas de terminal, mais savoir que `man` existe sert toute l\'année.' },
      { id: 'size', text: 'Compile `main.c`, puis affiche les tailles de l\'exécutable', check: (ev) => ev.type === 'done' && /size/.test(ev.line) && /\b1248\s+552\s+8\b/.test(ev.out), expl: '1248 pour `text`, 552 pour `data` (dont `y` et `z`), 8 pour `bss` (dont `w`).' },
      { id: 'w', text: 'Dans l\'éditeur, donne la valeur 1 à `w`, recompile, et regarde à nouveau', after: 'size', check: (ev) => ev.type === 'done' && /size/.test(ev.line) && /\b1248\s+556\s+4\b/.test(ev.out), expl: '`w` a déménagé de `.bss` vers `.data` : **data + 4**, **bss − 4**, et `text` ne change pas.' }
    ],
    hints: ['`man size`', '`gcc main.c` crée `a.out`. Ensuite : `size a.out`.', 'Remplace la première ligne par `int w = 1;`, puis `gcc main.c && size a.out`.'],
    sol: ['man size', 'gcc main.c', 'size a.out', '@edit int w;=>int w = 1;', 'gcc main.c && size a.out'],
    after: 'Réponse à écrire : « `w` devient une globale initialisée. Elle passe de `.bss` à `.data` : `.text` reste à 1248, `.data` passe de 552 à 556, `.bss` de 8 à 4. »'
  },
  {
    id: 'mem-calc-size', type: 'calc', title: 'Prévoir les tailles', skills: ['mem.size'],
    q: 'On repart du programme du TD : `text` = 1248, `data` = 552, `bss` = 8. Les modifications sont faites **une par une**, à partir du programme de départ.',
    items: [
      I.dec('On remplace `static int z = 1;` par `static int z = 0;`. Combien vaut `data` ?', 548, '`z` vaut 0 au départ : elle quitte `.data` pour `.bss`. 552 − 4 = **548** (et `bss` gagne 4 octets).', 'Où va une `static` initialisée à 0 ?'),
      I.dec('On remplace `int a = 10;` par `int a = 1000;`. Combien vaut `data` ?', 552, '`a` est sur la pile : elle n\'apparaît dans aucune section du fichier. Rien ne change : **552**.', '`a` est une locale sans `static`.'),
      I.dec('Combien vaut la colonne `dec` du programme de départ ?', 1808, 'C\'est le total : 1248 + 552 + 8 = **1808**.', '`dec` est la somme des trois premières colonnes.')
    ],
    after: 'Avec de vraies tailles, il peut y avoir quelques octets d\'écart : gcc laisse parfois des trous pour aligner les variables sur des adresses multiples de 4, 8 ou 32.'
  },
  {
    id: 'mem-predict-tableau', type: 'predict', title: 'Que contient le tableau ?', skills: ['mem.size'],
    q: '**Question du TD** : `int x[1000000] = {1};`. Que contient le tableau `x` ?',
    code: String.raw`#include <stdio.h>

int x[1000000] = {1};

int main()
{
    printf("%d\n", x[0]);
    printf("%d\n", x[1]);
    printf("%d\n", x[999999]);
    return 0;
}
`,
    rows: 3,
    expl: '`{1}` ne donne une valeur qu\'à la **première** case. Toutes les autres valent **0**. Le tableau ne contient pas un million de 1 !'
  },
  {
    id: 'mem-shell-tableaux', type: 'shell', title: 'TD : trois tableaux, trois tailles', skills: ['mem.size'],
    files: { 'un.c': TAB('int x[1000000] = {1};'), 'zero.c': TAB('int x[1000000] = {0};'), 'rien.c': TAB('int x[1000000];') },
    q: `**Questions du TD** : les trois versions du tableau sont prêtes, dans \`un.c\` (\`= {1}\`), \`zero.c\` (\`= {0}\`) et \`rien.c\` (sans valeur). Compile-les **sous trois noms différents** (\`gcc un.c -o un\`…), puis compare leurs sections et la taille des fichiers.

Avant de lancer quoi que ce soit : combien d'octets occupe un tableau d'un million d'\`int\` ?`,
    goals: [
      { id: 'un', text: 'Affiche les sections de la version `{1}`', check: (ev) => ev.type === 'done' && /size/.test(ev.line) && /\b4000560\b/.test(ev.out), expl: '`data` = 4 000 560 : le tableau entier est dans `.data`, à cause d\'une seule case non nulle.' },
      { id: 'zero', text: 'Affiche les sections de la version `{0}`', check: (ev) => ev.type === 'done' && /size/.test(ev.line) && /\b544\s+4000032\b[^\n]*zero/.test(ev.out), expl: 'Initialisé à 0 : il passe dans `.bss`.' },
      { id: 'rien', text: 'Affiche les sections de la version sans valeur', check: (ev) => ev.type === 'done' && /size/.test(ev.line) && /\b544\s+4000032\b[^\n]*rien/.test(ev.out), expl: 'Exactement comme `{0}` : une globale sans valeur vaut 0.' },
      { id: 'ls', text: 'Compare la taille des trois exécutables avec `ls`', check: (ev) => ev.type === 'done' && /^ls\s+(-\w*l\w*)/.test(ev.line) && /\bun\b/.test(ev.out) && /\bzero\b/.test(ev.out), expl: 'Environ 4 Mo contre 16 Ko.' }
    ],
    hints: ['`gcc un.c -o un`, `gcc zero.c -o zero`, `gcc rien.c -o rien`.', '`size` accepte plusieurs fichiers : `size un zero rien`.', '`ls -l` donne les tailles en octets, `ls -lh` en unités lisibles.'],
    sol: ['gcc un.c -o un', 'gcc zero.c -o zero', 'gcc rien.c -o rien', 'size un zero rien', 'ls -lh'],
    after: `| Déclaration | Contenu | Section | Fichier |
|---|---|---|---|
| \`int x[1000000] = {1};\` | un 1, puis des 0 | \`.data\` | ≈ 4 Mo |
| \`int x[1000000] = {0};\` | que des 0 | \`.bss\` | ≈ 16 Ko |
| \`int x[1000000];\` | que des 0 | \`.bss\` | ≈ 16 Ko |

Le tableau occupe toujours 4 000 000 octets **en mémoire** une fois le programme lancé. Seule la place **dans le fichier** change.`
  },
  {
    id: 'mem-qcm-bss', type: 'qcm', title: 'TD : pourquoi si petit ?', skills: ['mem.size'],
    q: 'Avec `{0}`, l\'exécutable est environ 250 fois plus petit qu\'avec `{1}`. Pourquoi ?',
    choices: [
      { t: 'gcc compresse les zéros', why: 'Il n\'y a pas de compression. Avec `{1}`, les 999 999 zéros sont bel et bien écrits dans le fichier.' },
      { t: 'Le tableau n\'existe pas tant qu\'on ne s\'en sert pas', why: 'Il a bien une adresse et 4 Mo réservés dès le lancement.' },
      { t: 'Le tableau est dans `.bss` : le fichier ne contient que la taille à réserver', ok: true, why: 'Tout vaut 0, donc il n\'y a rien à enregistrer. Le système réserve la zone et la remplit de zéros au lancement.' },
      { t: 'Le tableau est sur la pile', why: 'Il est global. D\'ailleurs, 4 Mo sur la pile seraient risqués : elle est limitée (8 Mo en général).' }
    ]
  },
  {
    id: 'mem-code-adresses', type: 'code', title: 'TD : afficher les adresses', skills: ['mem.addr'],
    q: `**Question du TD** : afficher l'adresse mémoire de chacune de ces variables, et faire le lien avec la disposition des sections. « Il faut faire attention aux paramètres de printf » : une adresse s'affiche avec \`%p\`, et se donne avec \`(void *)\`.

Une ligne par variable, dans l'ordre \`w x y z a b\`, comme dans l'exemple (tes adresses seront différentes à chaque lancement).`,
    example: 'w : 0x5639a482d01c\nx : 0x5639a482b004\ny : 0x5639a482d010\nz : 0x5639a482d014\na : 0x7ffe0bf4e270\nb : 0x7ffe0bf4e274',
    starter: '#include <stdio.h>\n\n' + TD.replace('    return 0;', '\n    return 0;'),
    tests: [{
      name: 'six adresses, dans les bonnes sections',
      check: (r) => {
        const A = {};
        for (const n of 'wxyzab') { const m = new RegExp('^' + n + '\\s*:\\s*(0x[0-9a-f]+)\\s*$', 'm').exec(r.stdout); if (!m) return new RegExp('^' + n + '\\s*:', 'm').test(r.stdout) ? `La ligne de \`${n}\` ne contient pas une adresse (\`0x…\`) : il faut \`%p\` et \`&${n}\`.` : `Il manque la ligne \`${n} : 0x…\`.`; A[n] = parseInt(m[1], 16); }
        if (new Set(Object.values(A)).size < 6) return 'Deux variables ont la même adresse : vérifie que chaque ligne affiche la bonne variable.';
        return (A.x < A.y && A.x < A.z && A.y < A.w && A.z < A.w && A.w < A.a && A.w < A.b) || 'Ces adresses ne sont pas celles des bonnes variables : affiche `&w`, `&x`, … (l\'adresse), et non la valeur.';
      },
      want: 'Six lignes `nom : 0x…`'
    }],
    noWarnings: true,
    hints: ['`&w` est l\'adresse de `w`.', '`printf("w : %p\\n", (void *)&w);`', 'Même ligne pour les six variables, en changeant le nom **deux fois**.'],
    solution: String.raw`#include <stdio.h>

int w;
const int x = 1;

int main()
{
    static int y = 4;
    static int z = 1;
    int a = 10;
    int b = a + 7;
    printf("w : %p\n", (void *)&w);
    printf("x : %p\n", (void *)&x);
    printf("y : %p\n", (void *)&y);
    printf("z : %p\n", (void *)&z);
    printf("a : %p\n", (void *)&a);
    printf("b : %p\n", (void *)&b);
    return 0;
}
`,
    solExpl: `Trie les adresses de la plus petite à la plus grande : \`x\` (\`.rodata\`), puis \`y\` et \`z\` (\`.data\`, côte à côte à 4 octets d'écart), puis \`w\` (\`.bss\`), et beaucoup plus haut \`a\` et \`b\` (la pile). C'est exactement l'ordre du schéma du cours, de bas en haut.

Pourquoi des adresses différentes à chaque lancement ? Linux place le programme à un endroit tiré au hasard, par sécurité. L'**ordre** des sections, lui, ne change pas.`
  },
  {
    id: 'mem-calc-adresses', type: 'calc', title: 'Retrouver la section à partir de l\'adresse', skills: ['mem.addr', 'mem.sect'],
    q: `Un programme contient une variable de chaque sorte et affiche leurs adresses, plus celle de \`main\` :

\`\`\`term
main : 0x56179d9bd1a9
A    : 0x56179d9be008
B    : 0x56179d9c0010
C    : 0x56179d9c0018
D    : 0x56179e6812a0
E    : 0x7ffc8386640c
\`\`\`

Range les cinq adresses sur ta feuille, de bas en haut, et compare avec le schéma.`,
    items: [
      S('`main` (l\'adresse de la fonction)', '.text', 'La plus basse : ce sont les instructions, dans `.text`.', 'De bas en haut : `.text`, `.rodata`, `.data`, `.bss`, tas, pile.'),
      S('`A`', '.rodata', 'Juste après les instructions : `.rodata`.', 'De bas en haut : `.text`, `.rodata`, `.data`, `.bss`, tas, pile.'),
      S('`B`', '.data', 'Après `.rodata` vient `.data`. `C` est à 8 octets de là, dans la section suivante.', 'De bas en haut : `.text`, `.rodata`, `.data`, `.bss`, tas, pile.'),
      S('`C`', '.bss', 'Juste après `.data` : `.bss`.', 'De bas en haut : `.text`, `.rodata`, `.data`, `.bss`, tas, pile.'),
      S('`D`', 'tas', 'Un peu plus haut, après un trou : le tas, donc une zone obtenue avec `malloc`.', 'De bas en haut : `.text`, `.rodata`, `.data`, `.bss`, tas, pile.'),
      S('`E`', 'pile', '`0x7ff…` : tout en haut, c\'est la pile.', 'Une adresse qui commence par `0x7ff` est tout en haut de la mémoire.')
    ]
  },
  {
    id: 'mem-lecon-comp', type: 'lesson', title: 'gcc -S et -O2', skills: ['mem.comp'],
    body: `## Le fichier .s

\`gcc -S main.c\` s'arrête avant la fin et écrit \`main.s\` : le programme **traduit en assembleur**, c'est-à-dire les instructions du processeur sous forme lisible. L'étape suivante les transforme en langage machine (des nombres), dans l'exécutable.

Voici ce qu'on y trouve pour le programme du TD, sans les lignes de service :

\`\`\`text
        .bss
w:
        .zero   4
        .section        .rodata
x:
        .long   1
        .text
main:
        movl    $10, -8(%rbp)
        movl    -8(%rbp), %eax
        addl    $7, %eax
        movl    %eax, -4(%rbp)
        movl    $0, %eax
        ret
        .data
z.1:
        .long   1
y.0:
        .long   4
\`\`\`

- Un nom suivi de \`:\` est un **label** : une étiquette sur une adresse.
- \`.bss\`, \`.section .rodata\`, \`.text\`, \`.data\` : « ce qui suit va dans cette section ».
- \`.zero 4\` réserve 4 octets à 0 ; \`.long 1\` écrit un entier de 4 octets qui vaut 1.
- \`y\` et \`z\` s'appellent \`y.0\` et \`z.1\` : gcc numérote les \`static\` locales, pour que deux fonctions puissent utiliser le même nom.
- \`a\` et \`b\` n'ont **pas de label** : elles sont sur la pile, désignées par leur position (\`-8(%rbp)\`, \`-4(%rbp)\`).

## Les optimisations : -O2

Par défaut (\`-O0\`), gcc traduit ligne par ligne, sans chercher à aller vite. Avec \`-O2\`, il a le droit de tout réorganiser, à condition que le **résultat reste le même** : supprimer des variables, calculer à l'avance, enlever des appels inutiles.

> [!astuce] godbolt.org
> Le site du TD, Compiler Explorer, affiche côte à côte le C et l'assembleur, avec une case pour les options comme \`-O2\`. Ici, tu fais la même chose dans le terminal.`
  },
  {
    id: 'mem-shell-s', type: 'shell', title: 'TD : regarder le fichier .s', skills: ['mem.comp'],
    files: { 'main.c': TD },
    q: '**Question du TD** : reprendre le code de la première question et le compiler avec l\'option `-S`. Regarder le fichier avec l\'extension `.s`. Que représente-t-il ? Identifier les différentes sections.',
    goals: [
      { id: 's', text: 'Fabrique le fichier `.s`', check: (ev, ctx, ws) => ev.type === 'done' && /^gcc\b.*\s-S\b/.test(ev.line) && !/error/.test(ev.out), expl: 'gcc s\'est arrêté après la traduction en assembleur : pas d\'exécutable cette fois.' },
      { id: 'cat', text: 'Affiche son contenu', after: 's', check: (ev) => ev.type === 'done' && /^(cat|less|more|head|tail)\b.*\.s\b/.test(ev.line) && /\.zero/.test(ev.out), expl: 'Remonte dans le terminal et repère `.bss`, `.section .rodata`, `.text` et `.data`.' }
    ],
    hints: ['`gcc -S main.c`', 'Le fichier s\'appelle `main.s` : `cat main.s`.'],
    sol: ['gcc -S main.c', 'cat main.s'],
    after: 'Réponse à écrire : « Le fichier `.s` est le programme traduit en **assembleur**, l\'étape avant le langage machine. On y retrouve `w` dans `.bss`, `x` dans `.rodata`, les instructions de `main` dans `.text`, `y` et `z` dans `.data`. `a` et `b` n\'y sont pas déclarées : elles sont sur la pile. »'
  },
  {
    id: 'mem-calc-s', type: 'calc', title: 'Lire un .s', skills: ['mem.comp', 'mem.sect'],
    q: `Voici un morceau du \`.s\` d'un autre programme. À partir de l'assembleur, retrouve les déclarations C.

\`\`\`text
        .data
n:
        .long   5
        .bss
tab:
        .zero   400
        .section        .rodata
max:
        .long   100
\`\`\``,
    items: [
      I.choice('Quelle est la déclaration de `n` ?', ['`int n;`', '`int n = 5;`', '`const int n = 5;`'], '`int n = 5;`', '`.data` et `.long 5` : une globale modifiable, avec 5 comme valeur de départ.', 'Regarde la section : `.data` contient les globales initialisées qu\'on peut modifier.'),
      I.choice('Et celle de `tab` ?', ['`int tab[400];`', '`int tab[100];`', '`int tab[100] = {1};`'], '`int tab[100];`', '`.zero 400` réserve 400 **octets**, soit 100 `int` de 4 octets. Dans `.bss`, donc sans valeur (ou `{0}`).', '`.zero` compte en octets.'),
      I.choice('Et celle de `max` ?', ['`int max = 100;`', '`const int max = 100;`', '`static int max = 100;`'], '`const int max = 100;`', '`.rodata` : une donnée en lecture seule, donc `const`.', 'Dans quelle section est `max` ?')
    ]
  },
  {
    id: 'mem-predict-add', type: 'predict', title: 'TD : que fait ce code ?', skills: ['mem.comp'],
    q: '**Question du TD** : que fait la fonction `add` ? On a ajouté un `printf` pour voir son résultat.',
    code: '#include <stdio.h>\n\n' + ADD.replace('    return 0;', '    printf("%d\\n", a);\n    return 0;'),
    rows: 1,
    expl: 'Elle additionne tous les entiers i de 0 à **99** (la boucle s\'arrête avant 100). La somme des entiers de 0 à n vaut n(n + 1)/2, donc ici 99 × 100 / 2 = **4950**. Avec 100 inclus, on aurait 5050.'
  },
  {
    id: 'mem-shell-o2', type: 'shell', title: 'TD : qu\'a fait le compilateur ?', skills: ['mem.comp'],
    files: { 'add.c': ADD },
    q: '**Question du TD** : regarder l\'assembleur de ce code, puis ajouter l\'argument `-O2` à la compilation. Qu\'a fait le compilateur ?\n\nDans la version sans option, repère la boucle : une comparaison (`cmpl`), puis un saut en arrière (`jle` : *jump if less or equal*).',
    goals: [
      { id: 'o0', text: 'Fabrique le `.s` sans option, et affiche-le', check: (ev) => ev.type === 'done' && /^cat\b/.test(ev.line) && /jle/.test(ev.out), expl: '`cmpl $99` puis `jle` : tant que `i` est inférieur ou égal à 99, on recommence. La boucle est bien là.' },
      { id: 'o2', text: 'Refais-le avec `-O2`, et affiche le résultat', check: (ev) => ev.type === 'done' && /^cat\b/.test(ev.line) && /\$4950/.test(ev.out) && !/jle/.test(ev.out), expl: 'La boucle a disparu : `add` se résume à `movl $4950, %eax` puis `ret`.' }
    ],
    hints: ['`gcc -S add.c` crée `add.s`, puis `cat add.s`.', '`gcc -O2 -S add.c`, puis `cat add.s`.'],
    sol: ['gcc -S add.c', 'cat add.s', 'gcc -O2 -S add.c', 'cat add.s']
  },
  {
    id: 'mem-qcm-o2', type: 'qcm', title: 'TD : la réponse à écrire', skills: ['mem.comp'],
    q: 'Avec `-O2`, qu\'a fait le compilateur ?',
    choices: [
      { t: 'Il a rendu la boucle plus rapide', why: 'Il n\'y a plus de boucle du tout : ni `cmpl`, ni saut.' },
      { t: 'Il a calculé la somme lui-même, à la compilation, et l\'a mise directement dans le code', ok: true, why: '`add` renvoie la constante 4950. Et comme `main` n\'utilise pas le résultat, il n\'appelle même plus `add` : il renvoie 0 tout de suite.' },
      { t: 'Il a supprimé la fonction `add`', why: '`add` est toujours dans le `.s` (une autre fonction, dans un autre fichier, pourrait l\'appeler). C\'est l\'**appel** dans `main` qui a disparu.' },
      { t: 'Il a mis `a` dans `.data`', why: '`a` n\'existe même plus : la valeur est écrite dans l\'instruction.' }
    ]
  },
  {
    id: 'mem-code-compteur', type: 'code', title: 'Une mémoire sans globale', skills: ['mem.sect'], paper: true,
    q: 'Écris la fonction `int appels()` : elle renvoie 1 au premier appel, 2 au deuxième, et ainsi de suite. **Sans variable globale.** Le `main` est donné.',
    example: '1\n2\n3',
    starter: String.raw`#include <stdio.h>

int appels()
{

}

int main()
{
    printf("%d\n", appels());
    printf("%d\n", appels());
    printf("%d\n", appels());
    return 0;
}
`,
    tests: [{ name: 'trois appels', out: '1\n2\n3\n' }],
    must: [['\\bstatic\\s+int\\b', 'Il faut une variable `static` dans la fonction.']],
    hints: ['Une locale ordinaire est recréée à chaque appel. Laquelle garde sa valeur ?', '`static int n = 0;`, puis `n++;` et `return n;`'],
    solution: String.raw`#include <stdio.h>

int appels()
{
    static int n = 0;
    n++;
    return n;
}

int main()
{
    printf("%d\n", appels());
    printf("%d\n", appels());
    printf("%d\n", appels());
    return 0;
}
`,
    solExpl: '`n` est dans `.bss` : elle existe pendant tout le programme, et l\'initialisation n\'a lieu qu\'une fois.'
  },
  {
    id: 'mem-calc-exam', type: 'calc', title: 'Comme à l\'examen', skills: ['mem.sect', 'mem.size'], paper: true,
    q: `Pour chaque élément, donne sa section. Compte environ 10 minutes, avec une justification courte sur ta feuille.

\`\`\`c
int n = 5;
int tab[100];
const char c = 'x';

int carre(int k)
{
    static int appels;
    int r = k * k;
    appels++;
    return r;
}

int main()
{
    int *p = malloc(10 * sizeof(int));
    p[0] = carre(n);
    free(p);
    return 0;
}
\`\`\``,
    items: [
      S('`n`', '.data', 'Globale avec une valeur de départ non nulle : `.data`.'),
      S('`tab`', '.bss', 'Globale sans valeur : `.bss`.'),
      S('`c`', '.rodata', 'Globale `const` : `.rodata`.'),
      S('`k`', 'pile', 'Un paramètre : la pile.'),
      S('`appels`', '.bss', '`static` sans valeur : `.bss`.'),
      S('`p`', 'pile', '`p` est une locale : elle contient une adresse, et elle est sur la pile.'),
      S('`p[0]`', 'tas', 'C\'est la zone obtenue avec `malloc` : le tas.'),
      S('Les instructions de `carre`', '.text', 'Le code est dans `.text`.'),
      I.dec('Combien d\'octets occupe `tab` ?', 400, '100 cases de `sizeof(int)` = 4 octets : **400**.', 'Un `int` fait 4 octets.'),
      I.choice('On écrit maintenant `int tab[100] = {1};`. Le fichier exécutable…', ['ne change pas', 'grossit d\'environ 400 octets', 'grossit d\'environ 100 octets'], 'grossit d\'environ 400 octets', '`tab` passe de `.bss` à `.data` : ses 400 octets doivent maintenant être enregistrés dans le fichier.', 'Dans quelle section passe `tab` ? Est-elle enregistrée dans le fichier ?')
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.mem = `### Où va la variable ? (dans l'ordre)
1. \`malloc\` → **tas** (le pointeur, lui, suit les règles suivantes).
2. Locale sans \`static\`, paramètre → **pile**.
3. Globale ou \`static\`, \`const\` → **\`.rodata\`**.
4. Valeur de départ non nulle → **\`.data\`**, sinon → **\`.bss\`**.

Instructions → \`.text\`. Texte entre guillemets → \`.rodata\`.

### De bas en haut
\`.text\`, \`.rodata\`, \`.data\`, \`.bss\`, tas (monte), …, pile (descend, adresses en \`0x7ff…\`).

### size
- Colonnes : text (\`.text\` + \`.rodata\`), data, bss, dec (total), hex.
- \`int w;\` → \`int w = 1;\` : bss − 4, data + 4.
- \`.data\` est enregistrée dans le fichier, \`.bss\` non : seulement sa taille.
- \`int x[1000000] = {1};\` : un 1 puis des 0, \`.data\`, fichier de 4 Mo. \`= {0}\` ou rien : \`.bss\`, 16 Ko.
- \`ls -l\`, \`ls -lh\` : taille du fichier.

### Compilation
- \`gcc -S main.c\` → \`main.s\`, l'**assembleur**.
- \`.long 4\` : un entier ; \`.zero 4\` : 4 octets à 0 ; \`nom:\` : un label.
- \`-O2\` : la boucle de 0 à 99 est remplacée par la constante 4950, et \`main\` n'appelle plus \`add\`.
- Adresse : \`printf("%p\\n", (void *)&w);\`

### Pièges
- \`static\` dans une fonction : pas sur la pile.
- \`const\` locale : sur la pile.
- \`{1}\` n'initialise que la première case.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
