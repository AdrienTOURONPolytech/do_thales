/* Révisions Systèmes : Intro, chapitre 6 — assembleur RISC-V (TD d'introduction, partie 3).
   Le corrigé du prof s'arrête à la partie 1 : les solutions de ce chapitre sont celles du site, exécutées dans son simulateur
   (numéros de service de Jupiter : numéro dans a0, arguments dans a1 et a2). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'rv');
ch.intro = 'Écrire et lire de l\'assembleur RISC-V : registres, `ecall`, labels, boucles. Un simulateur exécute ton code dans la page, instruction par instruction, avec les mêmes services que Jupiter.';
const D = '.globl __start\n\n';
const FIN = '\n    li a0, 10\n    ecall\n';
const SOMME = D + String.raw`.text
__start:
    li t0, 7
    li t1, 8
    add t2, t0, t1

    li a0, 1
    mv a1, t2
    ecall
` + FIN;
const COUCOU = D + String.raw`.rodata
    msg: .string "Coucou "
    nbr: .int 12

.text
__start:
    li a0, 4
    la a1, msg
    ecall

    li a0, 1
    la a1, nbr
    ecall
` + FIN;
const PRENOM = D + String.raw`.rodata
    question: .string "Prenom : "
    bonjour: .string "Bonjour "

.bss
    prenom: .zero 50

.text
__start:
    li a0, 4
    la a1, question
    ecall

    li a0, 8
    la a1, prenom
    li a2, 50
    ecall

    li a0, 4
    la a1, bonjour
    ecall

    li a0, 4
    la a1, prenom
    ecall
` + FIN;
const TDCALL = D + String.raw`.text
__start:
    li a0, 7
    li a1, 8
    call label

    mv a1, a0
    li a0, 1
    ecall
` + FIN + String.raw`
label:
    add a0, a0, a1
    ret
`;
const TDLOOP = D + String.raw`.text
__start:
    li t0, 30
    li a1, 0

label1:
    bgt a1, t0, label2

    li a0, 1
    ecall

    addi a1, a1, 1
    j label1

label2:` + FIN;
const UP = Array.from({ length: 31 }, (_, i) => i).join(''), DOWN = Array.from({ length: 31 }, (_, i) => 30 - i).join('');

ch.items = [
  {
    id: 'rv-lecon-base', type: 'lesson', title: 'Registres, instructions, ecall', skills: ['rv.base'], lang: 'asm',
    body: `## Pas de variables : des registres

L'**assembleur** est la version lisible du langage machine : une ligne, une instruction du processeur. À la place des variables, on a **32 registres** entiers, de petites cases dans le processeur (et 32 autres pour les flottants) :

| Registre | Usage |
|---|---|
| \`a0\` à \`a7\` | arguments et résultats, pour les fonctions et les services |
| \`t0\` à \`t6\` | temporaires : pour tes calculs |
| \`s0\` à \`s11\` | valeurs à conserver longtemps |
| \`zero\` | vaut toujours 0 |
| \`ra\` | adresse de retour d'une fonction |
| \`sp\` | sommet de la pile |

## Les instructions de base

La **destination vient en premier**, comme à gauche d'un \`=\` :

| Assembleur | Équivalent C |
|---|---|
| \`li t0, 7\` | \`t0 = 7\` (*load immediate* : une constante) |
| \`mv a1, t0\` | \`a1 = t0\` |
| \`add t2, t0, t1\` | \`t2 = t0 + t1\` |
| \`addi t0, t0, -1\` | \`t0 = t0 - 1\` (avec une constante) |
| \`sub\`, \`mul\`, \`div\`, \`rem\` | \`-\`, \`*\`, \`/\`, \`%\` |

> [!attention] Il n'y a pas de \`subi\`
> Pour enlever une constante : \`addi t0, t0, -1\`.

## ecall : demander un service

Pour afficher ou lire, le programme demande au système avec \`ecall\`. Le **numéro du service** va dans \`a0\`, son **argument** dans \`a1\` :

| \`a0\` | Service |
|---|---|
| 1 | afficher l'entier contenu dans \`a1\` |
| 4 | afficher la chaîne dont l'**adresse** est dans \`a1\` |
| 5 | lire un entier au clavier : il arrive dans \`a0\` |
| 8 | lire une chaîne : adresse où la ranger dans \`a1\`, taille dans \`a2\` |
| 10 | terminer le programme |
| 11 | afficher le caractère dont le code est dans \`a1\` |

Ces numéros sont propres à Jupiter, le simulateur du TD. D'autres simulateurs mettent le numéro dans \`a7\` : sur ta copie, suis la convention du cours.

Un premier programme complet :`,
    annot: [
      { code: '.globl __start', expl: 'Rend le point de départ visible. Jupiter commence toujours à `__start`.' },
      { code: '', expl: '' },
      { code: '.text', expl: 'Ce qui suit va dans la section des instructions.' },
      { code: '__start:', expl: 'Un **label** : une étiquette sur l\'adresse de la ligne suivante. C\'est ici que tout commence.' },
      { code: '    li t0, 7', expl: 't0 = 7' },
      { code: '    li t1, 8', expl: 't1 = 8' },
      { code: '    add t2, t0, t1', expl: 't2 = t0 + t1, donc 15.' },
      { code: '', expl: '' },
      { code: '    li a0, 1', expl: 'Service 1 : afficher un entier.' },
      { code: '    mv a1, t2', expl: 'L\'entier à afficher se met dans `a1`.' },
      { code: '    ecall', expl: 'Appel du service : `15` s\'affiche.' },
      { code: '', expl: '' },
      { code: '    li a0, 10', expl: 'Service 10 : terminer.' },
      { code: '    ecall', expl: 'Sans ces deux lignes, le processeur continuerait au-delà du programme.' }
    ],
    tryCode: SOMME,
    after: 'Lance-le, puis ouvre l\'onglet « Pas à pas » : on voit les registres changer instruction par instruction.'
  },
  {
    id: 'rv-predict-base', type: 'predict', title: 'Suivre les registres', skills: ['rv.base'], lang: 'asm',
    q: 'Fais un tableau sur ta feuille : une colonne par registre, une ligne par instruction. Qu\'affiche ce programme ?',
    code: D + String.raw`.text
__start:
    li t0, 20
    li t1, 6
    sub t2, t0, t1
    addi t2, t2, -4
    mul t2, t2, t1

    li a0, 1
    mv a1, t2
    ecall
` + FIN,
    rows: 1,
    expl: 't2 = 20 − 6 = 14, puis 14 − 4 = 10, puis 10 × 6 = **60**.'
  },
  {
    id: 'rv-qcm-ordre', type: 'qcm', title: 'L\'ordre compte', skills: ['rv.base'], lang: 'asm',
    q: 'Le résultat d\'un calcul est dans `a0`, et vaut 15. On veut l\'afficher. Quel morceau est correct ?',
    choices: [
      { t: '`li a0, 1` puis `mv a1, a0` puis `ecall`', why: 'La première ligne **écrase** le résultat : `a0` vaut 1, et c\'est 1 qui s\'affiche.' },
      { t: '`mv a1, a0` puis `li a0, 1` puis `ecall`', ok: true, why: 'On met d\'abord le résultat à l\'abri dans `a1`, puis on met le numéro du service dans `a0`. C\'est l\'ordre du programme du TD.' },
      { t: '`li a1, a0` puis `li a0, 1` puis `ecall`', why: '`li` attend une constante. Pour copier un registre, c\'est `mv`.' },
      { t: '`li a0, 4` puis `ecall`', why: 'Le service 4 affiche une chaîne, à partir d\'une adresse dans `a1`.' }
    ]
  },
  {
    id: 'rv-td-soustraction', type: 'asm', title: 'TD : de l\'addition à la soustraction', skills: ['rv.base'],
    q: `**Question du TD** : modifier le code de façon à réaliser non pas une addition, mais une **soustraction**.

Le sujet part d'un exemple du cours qui additionne. Celui-ci calcule 7 + 8 : fais-lui calculer 7 − 8.`,
    example: '-1',
    starter: SOMME,
    tests: [{ name: '7 - 8', out: '-1' }],
    must: [['^\\s*sub\\b', 'Utilise l\'instruction `sub`.']],
    hints: ['Une seule ligne à changer.', '`sub t2, t0, t1` calcule t0 − t1, dans cet ordre.'],
    solution: SOMME.replace('add t2', 'sub t2'),
    solExpl: '`sub rd, rs1, rs2` calcule rs1 − rs2 : l\'ordre des deux derniers registres compte. Le résultat négatif est en complément à deux, comme au chapitre 1.'
  },
  {
    id: 'rv-asm-expression', type: 'asm', title: 'Calculer une expression', skills: ['rv.base'],
    q: 'Écris un programme qui calcule (12 − 5) × 3 + 1 avec des registres, et affiche le résultat. Pars d\'une page blanche, et n\'écris pas le résultat en dur.',
    example: '22',
    starter: '',
    tests: [{ name: 'le résultat', out: '22' }],
    must: [['^\\s*(mul|slli)\\b', 'Il faut une multiplication : `mul`.'], ['!\\b22\\b', 'N\'écris pas 22 dans le programme : c\'est lui qui doit le trouver.'], ['^\\s*(sub|addi)\\b', 'La soustraction doit être faite par le programme.']],
    hints: ['Le squelette : `.globl __start`, `.text`, `__start:`, tes calculs, l\'affichage, puis le service 10.', '`li t0, 12`, `li t1, 5`, `sub t0, t0, t1`, puis `li t1, 3` et `mul t0, t0, t1`.', '`addi t0, t0, 1`, puis `li a0, 1`, `mv a1, t0`, `ecall`.'],
    solution: D + String.raw`.text
__start:
    li t0, 12
    li t1, 5
    sub t0, t0, t1
    li t1, 3
    mul t0, t0, t1
    addi t0, t0, 1

    li a0, 1
    mv a1, t0
    ecall
` + FIN,
    solExpl: 'Une instruction ne fait qu\'une opération : on découpe l\'expression dans l\'ordre des priorités. `mul` n\'accepte que des registres, d\'où le `li t1, 3`.'
  },
  {
    id: 'rv-lecon-mem', type: 'lesson', title: 'Les données : la, lw, sw', skills: ['rv.mem'], lang: 'asm',
    body: `## Déclarer des données

On retrouve les sections du chapitre 5. Chaque donnée a un **label**, qui désigne son adresse :

\`\`\`asm
.rodata
    msg: .string "Coucou "
.data
    n: .int 12
.bss
    prenom: .zero 50
\`\`\`

- \`.string\` : un texte, terminé par un octet 0, comme en C.
- \`.int\` (ou \`.word\`) : un entier de 4 octets. \`.int 10, 20, 30\` en range trois à la suite.
- \`.zero 50\` : 50 octets à 0.

## L'adresse ou la valeur ?

C'est **la** question à se poser. Un registre peut contenir l'un ou l'autre :

| Assembleur | Effet | En C |
|---|---|---|
| \`la t0, n\` | t0 reçoit l'**adresse** de n (*load address*) | \`p = &n\` |
| \`lw t1, 0(t0)\` | t1 reçoit l'entier **rangé à** l'adresse t0 (*load word*) | \`x = *p\` |
| \`sw t1, 0(t0)\` | range t1 **à** l'adresse t0 (*store word*) | \`*p = x\` |
| \`lb\`, \`sb\` | pareil pour un seul octet, un caractère | |

Le nombre devant la parenthèse est un décalage en **octets** : \`4(t0)\` désigne l'entier suivant.

> [!attention] \`sw\` se lit dans l'autre sens
> Pour \`sw t1, 0(t0)\`, la destination est à **droite** : on range t1 en mémoire.

## L'exemple du cours, à regarder de près

La diapo affiche « Coucou » puis 12, avec \`la a1, msg\` pour le texte et \`la a1, nbr\` pour le nombre. Lance le programme ci-dessous : il n'affiche pas 12, mais un grand nombre.

> [!pourquoi] Que se passe-t-il ?
> - Le service 4 attend l'**adresse** du texte : \`la a1, msg\` est correct.
> - Le service 1 attend la **valeur** de l'entier. Or \`la a1, nbr\` met dans \`a1\` l'adresse de nbr, et c'est elle qui s'affiche.
>
> Pour afficher 12, il faut aller lire la valeur : \`la t0, nbr\` puis \`lw a1, 0(t0)\`, ou en une ligne \`lw a1, nbr\`. Le code devient alors équivalent au \`printf("%s %d", msg, nbr)\` de la diapo.`,
    tryCode: COUCOU
  },
  {
    id: 'rv-calc-mem', type: 'calc', title: 'Choisir la bonne instruction', skills: ['rv.mem', 'rv.base'],
    q: 'Sauf indication contraire, `t0` contient déjà l\'adresse de l\'entier `n`.',
    items: [
      I.choice('Mettre la constante 7 dans t2', ['`li t2, 7`', '`mv t2, 7`', '`la t2, 7`'], '`li t2, 7`', '`li` : *load immediate*, une constante. `mv` copie un registre, `la` charge l\'adresse d\'un label.', 'Une constante : *load immediate*.'),
      I.choice('Mettre la **valeur** de n dans t1', ['`mv t1, t0`', '`lw t1, 0(t0)`', '`sw t1, 0(t0)`'], '`lw t1, 0(t0)`', '`mv` copierait l\'adresse. `lw` va lire l\'entier rangé à cette adresse.', 'Il faut aller **lire** en mémoire.'),
      I.choice('Ranger t1 dans n', ['`lw t1, 0(t0)`', '`sw t0, 0(t1)`', '`sw t1, 0(t0)`'], '`sw t1, 0(t0)`', '`sw` : on écrit en mémoire. D\'abord le registre à ranger, puis l\'adresse.', '`sw` écrit en mémoire : le registre à ranger vient en premier.'),
      I.choice('Préparer `a1` pour afficher la chaîne `msg` avec le service 4', ['`lw a1, msg`', '`la a1, msg`', '`li a1, msg`'], '`la a1, msg`', 'Le service 4 attend l\'**adresse** du texte.', 'Le service 4 veut-il une adresse ou une valeur ?'),
      I.choice('t0 contient l\'adresse d\'un tableau d\'entiers. Lire la **troisième** case', ['`lw t1, 2(t0)`', '`lw t1, 3(t0)`', '`lw t1, 8(t0)`'], '`lw t1, 8(t0)`', 'Le décalage est en octets et un entier en occupe 4 : la case 2 est à 2 × 4 = **8** octets du début.', 'Le décalage se compte en octets, à partir de 0.')
    ]
  },
  {
    id: 'rv-bug-coucou', type: 'asm', title: 'Réparer l\'exemple du cours', skills: ['rv.mem'],
    q: 'Voici le programme de la diapo. Corrige-le pour qu\'il affiche vraiment `Coucou 12`, sans écrire 12 dans la partie `.text`.',
    example: 'Coucou 12',
    starter: COUCOU,
    tests: [{ name: 'Coucou 12', out: 'Coucou 12' }],
    must: [['^\\s*lw\\b', 'Il faut lire la valeur en mémoire avec `lw`.']],
    hints: ['La chaîne est bien affichée : c\'est l\'autre `la` qui pose problème.', '`la t0, nbr` puis `lw a1, 0(t0)`.'],
    solution: COUCOU.replace('la a1, nbr', 'la t0, nbr\n    lw a1, 0(t0)'),
    solExpl: '`lw a1, nbr` marche aussi : l\'assembleur le remplace lui-même par un calcul d\'adresse suivi d\'un `lw`.'
  },
  {
    id: 'rv-predict-mem', type: 'predict', title: 'Un tableau en mémoire', skills: ['rv.mem'], lang: 'asm',
    q: 'Dessine les trois cases du tableau sur ta feuille et barre les valeurs quand elles changent.',
    code: D + String.raw`.data
    tab: .int 10, 20, 30

.text
__start:
    la t0, tab
    lw t1, 0(t0)
    lw t2, 8(t0)
    add t3, t1, t2
    sw t3, 4(t0)

    lw a1, 4(t0)
    li a0, 1
    ecall
` + FIN,
    rows: 1,
    expl: 't1 = 10 (case 0), t2 = 30 (case 2, à 8 octets), t3 = 40. `sw` range 40 dans la case 1, qui valait 20. On la relit et on l\'affiche : **40**.'
  },
  {
    id: 'rv-lines-prenom', type: 'lines', title: 'Bonjour + prénom, ligne par ligne', skills: ['rv.mem', 'rv.base'], lang: 'asm', stdin: 'Lina\n',
    intro: '**Question du TD** : écrire un programme qui demande un prénom et affiche « Bonjour » suivi du prénom. « Bien lire la partie read string » : le service 8 a besoin de **deux** arguments, l\'adresse où ranger le texte (`a1`) et la taille de la place réservée (`a2`).',
    pre: D + '.rodata\n    question: .string "Prenom : "\n    bonjour: .string "Bonjour "\n\n.bss',
    steps: [
      { ask: 'Dans `.bss`, réserve 50 octets à 0 pour le texte tapé, avec le label `prenom`.', expect: ['prenom: .zero 50', 'prenom: .space 50'], show: 'prenom: .zero 50', indent: '    ', hint: '`prenom: .zero 50`', mistakes: [['\\.string', 'On ne connaît pas encore le texte : on réserve seulement de la place, avec `.zero`.']], expl: 'Il faut une zone où l\'on peut écrire : `.bss` ou `.data`, mais pas `.rodata`.' },
      { ask: 'Passe à la section des instructions.', expect: ['.text'], expl: '' },
      { ask: 'Le point de départ du programme.', expect: ['__start:'], hint: 'Deux traits de soulignement, et deux points à la fin.', expl: '' },
      { ask: 'Affiche la question. D\'abord, le numéro du service « afficher une chaîne ».', expect: ['li a0, 4'], indent: '    ', expl: '' },
      { ask: 'Puis l\'adresse du texte `question`.', expect: ['la a1, question'], indent: '    ', mistakes: [['^lw', '`lw` lirait le contenu. Le service 4 veut l\'**adresse** : `la`.']], expl: '' },
      { ask: 'Appelle le service.', expect: ['ecall'], indent: '    ', expl: '' },
      { ask: 'Lis le prénom : numéro du service « lire une chaîne ».', expect: ['li a0, 8'], indent: '    ', hint: 'Lire un entier : 5. Lire une chaîne : 8.', expl: '' },
      { ask: 'Où ranger le texte tapé ?', expect: ['la a1, prenom'], indent: '    ', expl: '' },
      { ask: 'Quelle taille maximale ?', expect: ['li a2, 50'], indent: '    ', hint: 'La taille va dans `a2`.', expl: 'Le service lit au plus 49 caractères et ajoute le 0 final. Sans cette limite, un texte trop long déborderait sur les données voisines.' },
      { ask: 'Appelle le service.', expect: ['ecall'], indent: '    ', expl: 'Le programme attend que quelqu\'un tape un texte.' },
      { ask: 'Affiche « Bonjour ». Numéro du service :', expect: ['li a0, 4'], indent: '    ', expl: 'Il faut le remettre à chaque fois : `a0` a servi pour le service précédent.' },
      { ask: 'Le texte à afficher :', expect: ['la a1, bonjour'], indent: '    ', expl: '' },
      { ask: 'Appelle le service.', expect: ['ecall'], indent: '    ', expl: '' }
    ],
    post: '\n    li a0, 4\n    la a1, prenom\n    ecall\n\n    li a0, 10\n    ecall',
    final: 'La fin (afficher le prénom, puis terminer) est sur le même modèle. Tout programme de ce genre est une suite de blocs « numéro, arguments, `ecall` ».'
  },
  {
    id: 'rv-td-prenom', type: 'asm', title: 'TD : Bonjour + prénom, sans filet', skills: ['rv.mem'], paper: true,
    q: '**Question du TD** : écrire un programme qui demande un prénom et affiche « Bonjour » suivi du prénom.',
    example: 'Prenom : Lina\nBonjour Lina',
    starter: '',
    stdin: 'Lina\n',
    tests: [{ name: 'Lina', stdin: 'Lina\n', outRe: 'Bonjour Lina\\s*$', want: 'Bonjour Lina' }, { name: 'Max', stdin: 'Max\n', outRe: 'Bonjour Max\\s*$', want: 'Bonjour Max' }],
    hints: ['Trois textes : la question, `Bonjour `, et 50 octets libres pour le prénom.', 'Quatre blocs « numéro, arguments, `ecall` » : afficher (4), lire (8), afficher (4), afficher (4). Puis terminer (10).', 'Pour lire : `li a0, 8`, `la a1, prenom`, `li a2, 50`, `ecall`.'],
    solution: PRENOM,
    solExpl: 'La réponse tapée au clavier est rangée dans la zone `prenom`. On affiche ensuite cette zone comme n\'importe quel texte.'
  },
  {
    id: 'rv-lecon-labels', type: 'lesson', title: 'Sauts et fonctions : j, call, ret', skills: ['rv.toc'], lang: 'asm',
    body: `## Un label, c'est une adresse

Un mot suivi de deux points donne un nom à l'instruction qui suit. On peut ensuite y **sauter** :

- \`j label\` : saute au label, **sans se souvenir** d'où l'on vient.
- \`call label\` : saute au label, et range dans \`ra\` l'adresse de l'instruction **juste après** le \`call\`.
- \`ret\` : revient à l'adresse rangée dans \`ra\`.

\`call\` et \`ret\` sont des raccourcis pour \`jal\` (*jump and link*) et \`jalr\`. Avec eux, on fabrique des fonctions. La convention : les **arguments** dans \`a0\`, \`a1\`, …, le **résultat** dans \`a0\`.`,
    annot: [
      { code: '.globl __start', expl: '' },
      { code: '', expl: '' },
      { code: '.text', expl: '' },
      { code: '__start:', expl: '' },
      { code: '    li a0, 21', expl: 'L\'argument.' },
      { code: '    call double', expl: 'Saute à `double`. `ra` retient l\'adresse de la ligne suivante.' },
      { code: '', expl: '' },
      { code: '    mv a1, a0', expl: 'On revient ici après le `ret`. Le résultat est dans `a0`.' },
      { code: '    li a0, 1', expl: '' },
      { code: '    ecall', expl: 'Affiche 42.' },
      { code: '', expl: '' },
      { code: '    li a0, 10', expl: '**Indispensable** : sans cette fin, le processeur continuerait tout droit et entrerait dans `double` une deuxième fois.' },
      { code: '    ecall', expl: '' },
      { code: '', expl: '' },
      { code: 'double:', expl: 'La fonction, placée après la fin du programme.' },
      { code: '    add a0, a0, a0', expl: 'Résultat dans `a0`.' },
      { code: '    ret', expl: 'Retour à l\'appelant.' }
    ],
    tryCode: D + String.raw`.text
__start:
    li a0, 21
    call double

    mv a1, a0
    li a0, 1
    ecall
` + FIN + String.raw`
double:
    add a0, a0, a0
    ret
`,
    after: `En C, ce serait \`int f(int n) { return n + n; }\` et \`printf("%d", f(21));\`.

> [!attention] Une fonction qui en appelle une autre
> Il n'y a qu'un seul \`ra\` : un second \`call\` l'écrase. Une fonction qui en appelle une autre doit d'abord sauvegarder \`ra\` (sur la pile). Le TD n'en a pas besoin.`
  },
  {
    id: 'rv-td-call', type: 'predict', title: 'TD : que fait ce code ? (call)', skills: ['rv.toc'], lang: 'asm',
    q: '**Question du TD** : que fait ce programme ? Donne ce qu\'il affiche.',
    code: TDCALL,
    rows: 1,
    expl: '`a0` = 7 et `a1` = 8 sont les deux arguments. `label` les additionne et met le résultat dans `a0`. Au retour, on affiche **15**, puis le programme se termine.'
  },
  {
    id: 'rv-code-call', type: 'code', title: 'TD : le code équivalent en C (call)', skills: ['rv.toc'],
    q: `**Question du TD** : écrire un code équivalent **en C**. \`label\` devient une fonction, avec ses deux arguments et sa valeur de retour.

\`\`\`asm
${TDCALL}\`\`\``,
    starter: '',
    tests: [{ name: 'affiche 15', out: '15' }],
    must: [['int\\s+\\w+\\s*\\(\\s*int\\s+\\w+\\s*,\\s*int\\s+\\w+\\s*\\)', 'Écris une fonction qui reçoit deux entiers et renvoie leur somme, comme `label`.'], ['!printf\\s*\\([^;]*15', 'Fais faire le calcul par la fonction.']],
    noWarnings: true,
    hints: ['`call label` … `ret` : c\'est un appel de fonction.', '`int label(int a, int b) { return a + b; }`', 'Dans `main` : `printf("%d", label(7, 8));` puis `return 0;`.'],
    solution: String.raw`#include <stdio.h>

int label(int a, int b)
{
    return a + b;
}

int main()
{
    int r = label(7, 8);
    printf("%d", r);
    return 0;
}
`,
    solExpl: 'La correspondance à écrire sur ta copie : `li a0, 7` / `li a1, 8` → les arguments ; `call` → l\'appel ; `add a0, a0, a1` / `ret` → `return a + b;` ; service 1 → `printf("%d", …)` ; service 10 → `return 0;`.'
  },
  {
    id: 'rv-lecon-branch', type: 'lesson', title: 'Conditions et boucles', skills: ['rv.branch'], lang: 'asm',
    body: `## Sauter seulement si…

\`beq a, b, label\` compare deux **registres** et saute si la condition est vraie. Sinon, on passe simplement à la ligne suivante.

| Instruction | Saute si | |
|---|---|---|
| \`beq\` | a = b | *equal* |
| \`bne\` | a ≠ b | *not equal* |
| \`blt\` | a < b | *less than* |
| \`ble\` | a ≤ b | *less or equal* |
| \`bgt\` | a > b | *greater than* |
| \`bge\` | a ≥ b | *greater or equal* |

Pour comparer à 0, on utilise le registre \`zero\` : \`beq t0, zero, fin\`.

## Traduire un if

On saute **par-dessus** le bloc quand la condition est fausse : il faut donc écrire la condition **inverse**.

\`\`\`c
if (t0 > t1)
    t2 = 5;
\`\`\`

\`\`\`asm
    ble t0, t1, suite
    li t2, 5
suite:
\`\`\`

## Traduire une boucle

Un label au début, un test pour sortir, un \`j\` à la fin :

\`\`\`c
for (int i = 0; i < 5; i++)
    corps
\`\`\`

\`\`\`asm
    li t0, 0
    li t1, 5
boucle:
    bge t0, t1, fin
    corps
    addi t0, t0, 1
    j boucle
fin:
\`\`\`

> [!retenir] Lire une boucle en assembleur
> 1. Trouve le **saut en arrière** (\`j boucle\`) : c'est lui qui fait la boucle.
> 2. Trouve le **test de sortie** : son inverse est la condition du \`while\` ou du \`for\`.
> 3. Trouve ce qui change à chaque tour (\`addi\`) : c'est le compteur.`
  },
  {
    id: 'rv-calc-branch', type: 'calc', title: 'Le saut a-t-il lieu ?', skills: ['rv.branch'],
    q: 'Pour chaque ligne, dis si le processeur saute à `L` ou passe à l\'instruction suivante.',
    items: (() => {
      const O = ['saute à `L`', 'passe à la suite'], x = (i, v, yes, s) => I.choice(`\`${i}\` avec ${v}`, O, O[yes ? 0 : 1], s, 'Remplace les registres par leurs valeurs, puis lis la condition.');
      return [
        x('bgt t0, t1, L', 't0 = 5 et t1 = 5', false, '5 > 5 est **faux** : on passe à la suite. C\'est là qu\'on se trompe souvent d\'un tour de boucle.'),
        x('bge t0, t1, L', 't0 = 5 et t1 = 5', true, '5 ≥ 5 est vrai : on saute.'),
        x('blt t0, t1, L', 't0 = −1 et t1 = 2', true, '−1 < 2 : la comparaison tient compte du signe, on saute.'),
        x('bne t0, zero, L', 't0 = 0', false, 't0 est égal à zéro, et `bne` saute quand c\'est **différent**.')
      ];
    })()
  },
  {
    id: 'rv-td-boucle', type: 'predict', title: 'TD : que fait ce code ? (boucle)', skills: ['rv.branch'], lang: 'asm',
    q: '**Question du TD** : que fait ce programme ? Écris exactement ce qui s\'affiche, sur une seule ligne. Attention au premier et au dernier nombre.',
    code: TDLOOP,
    rows: 1,
    expl: 'Il affiche tous les entiers de **0 à 30**, collés les uns aux autres. `a1` commence à 0 et on sort quand `a1` > 30 : 30 est donc affiché. Il n\'y a pas d\'espace, parce que le service 1 affiche seulement le nombre.'
  },
  {
    id: 'rv-code-boucle', type: 'code', title: 'TD : le code équivalent en C (boucle)', skills: ['rv.toc', 'rv.branch'],
    q: `**Question du TD** : écrire un code équivalent **en C**.

\`\`\`asm
${TDLOOP}\`\`\``,
    starter: '',
    tests: [{ name: 'de 0 à 30', out: UP }],
    must: [['\\b(for|while)\\b', 'Il faut une boucle.']],
    noWarnings: true,
    hints: ['Le compteur est `a1` : il part de 0 et augmente de 1.', 'On sort quand a1 > 30, donc on **continue** tant que i <= 30.', '`printf("%d", i);`, sans espace ni retour à la ligne.'],
    solution: String.raw`#include <stdio.h>

int main()
{
    for (int i = 0; i <= 30; i++)
    {
        printf("%d", i);
    }
    return 0;
}
`,
    solExpl: '`bgt a1, t0, label2` : on sort si a1 > 30, donc on continue si i <= 30. `label1` est le début de la boucle, `j label1` son retour en arrière, `label2` la suite du programme.'
  },
  {
    id: 'rv-td-envers', type: 'asm', title: 'TD : la boucle à l\'envers', skills: ['rv.branch'],
    q: '**Question du TD** : modifier le code pour que sa sortie soit affichée dans l\'autre sens, de 30 à 0.',
    starter: TDLOOP,
    tests: [{ name: 'de 30 à 0', out: DOWN }],
    must: [['^\\s*(j|b\\w+)\\b', 'Garde une boucle.']],
    hints: ['Trois choses à changer : la valeur de départ, le test de sortie, et le sens du compteur.', 'On part de `li a1, 30`, et on ajoute -1 à chaque tour.', 'On sort quand a1 < 0 : `blt a1, zero, label2`.'],
    solution: D + String.raw`.text
__start:
    li a1, 30

label1:
    blt a1, zero, label2

    li a0, 1
    ecall

    addi a1, a1, -1
    j label1

label2:` + FIN,
    solExpl: 'On peut aussi garder `t0` et y mettre 0 : `li t0, 0` puis `blt a1, t0, label2`. Le piège est de sortir à `a1 = 0` au lieu de `a1 < 0` : le 0 manquerait.'
  },
  {
    id: 'rv-asm-signe', type: 'asm', title: 'Positif, négatif ou nul', skills: ['rv.branch', 'rv.mem'],
    q: 'Lis un entier au clavier (service 5, il arrive dans `a0`), puis affiche `positif`, `negatif` ou `nul`. Les textes sont déjà déclarés.',
    example: '-4\nnegatif',
    starter: D + String.raw`.rodata
    pos: .string "positif"
    neg: .string "negatif"
    nul: .string "nul"

.text
__start:
    li a0, 5
    ecall

` + FIN,
    stdin: '-4\n',
    tests: [{ name: '-4', stdin: '-4\n', out: 'negatif' }, { name: '12', stdin: '12\n', out: 'positif' }, { name: '0', stdin: '0\n', out: 'nul' }],
    hints: ['Range d\'abord l\'entier lu ailleurs que dans `a0` : `mv t0, a0`.', 'Trois cas, trois labels. `bgt t0, zero, plus`, puis `blt t0, zero, moins`, et le cas nul juste en dessous.', 'Une astuce : chaque cas met seulement la bonne adresse dans `a1`, puis saute à un label `affiche` commun.'],
    solution: D + String.raw`.rodata
    pos: .string "positif"
    neg: .string "negatif"
    nul: .string "nul"

.text
__start:
    li a0, 5
    ecall

    bgt a0, zero, plus
    blt a0, zero, moins

    la a1, nul
    j affiche

plus:
    la a1, pos
    j affiche

moins:
    la a1, neg

affiche:
    li a0, 4
    ecall
` + FIN,
    solExpl: 'Les `j affiche` sont indispensables : sans eux, le cas « nul » continuerait dans le cas « positif ». Un label n\'arrête pas l\'exécution.'
  },
  {
    id: 'rv-asm-somme', type: 'asm', title: 'La somme de 1 à n', skills: ['rv.branch'], paper: true,
    q: 'Lis un entier n au clavier, puis affiche la somme des entiers de 1 à n, avec une boucle.',
    example: '10\n55',
    starter: '',
    stdin: '10\n',
    tests: [{ name: 'n = 10', stdin: '10\n', out: '55' }, { name: 'n = 100', stdin: '100\n', out: '5050' }, { name: 'n = 0', stdin: '0\n', out: '0' }],
    must: [['^\\s*b\\w+\\b', 'Il faut une boucle, donc un branchement conditionnel.']],
    hints: ['Trois registres : n, le compteur i, la somme s.', 'On sort quand i > n : `bgt t1, t0, fin`.', 'Dans la boucle : `add t2, t2, t1`, puis `addi t1, t1, 1`, puis `j boucle`.'],
    solution: D + String.raw`.text
__start:
    li a0, 5
    ecall
    mv t0, a0

    li t1, 1
    li t2, 0

boucle:
    bgt t1, t0, fin
    add t2, t2, t1
    addi t1, t1, 1
    j boucle

fin:
    li a0, 1
    mv a1, t2
    ecall
` + FIN,
    solExpl: 'Le test est **au début** : avec n = 0, on n\'entre jamais dans la boucle et la somme reste à 0.'
  },
  {
    id: 'rv-bug-fin', type: 'asm', title: 'Le programme qui retombe dans sa fonction', skills: ['rv.toc'],
    q: 'Ce programme devait afficher `10`, la moitié de 20. Lance-le : il affiche `10`, puis des zéros sans s\'arrêter. Corrige-le.',
    example: '10',
    starter: D + String.raw`.text
__start:
    li a0, 20
    call moitie

    mv a1, a0
    li a0, 1
    ecall

moitie:
    li t0, 2
    div a0, a0, t0
    ret
`,
    tests: [{ name: 'affiche 10 et s\'arrête', out: '10' }],
    hints: ['Après le `ecall`, quelle est l\'instruction suivante ?', 'Le programme entre dans `moitie` sans `call`, puis `ret` le renvoie après le premier `call`. Il faut terminer avant.', 'Ajoute `li a0, 10` et `ecall` juste avant `moitie:`.'],
    solution: D + String.raw`.text
__start:
    li a0, 20
    call moitie

    mv a1, a0
    li a0, 1
    ecall
` + FIN + String.raw`
moitie:
    li t0, 2
    div a0, a0, t0
    ret
`,
    solExpl: 'Regarde-le « Pas à pas » avant de corriger : on voit le processeur passer du `ecall` à `moitie`, puis revenir en arrière avec `ret`.'
  },
  {
    id: 'rv-asm-exam', type: 'asm', title: 'Comme à l\'examen : du C à l\'assembleur', skills: ['rv.toc', 'rv.branch'], paper: true,
    q: `Traduis ce programme C en assembleur RISC-V. \`carre\` doit être une vraie fonction, appelée avec \`call\`. Compte 15 minutes.

\`\`\`c
int carre(int n)
{
    return n * n;
}

int main()
{
    for (int i = 1; i <= 5; i++)
        printf("%d ", carre(i));
    return 0;
}
\`\`\`

L'espace s'affiche avec le service 11 (code 32), ou avec une chaîne et le service 4.`,
    example: '1 4 9 16 25 ',
    starter: '',
    tests: [{ name: 'les cinq carrés', out: '1 4 9 16 25 ' }],
    must: [['^\\s*(call|jal)\\b', 'Appelle la fonction avec `call`.'], ['^\\s*(ret|jalr|jr)\\b', 'La fonction se termine par `ret`.'], ['^\\s*b\\w+\\b', 'Il faut une boucle.']],
    hints: ['Garde i dans un registre que ni la fonction ni les `ecall` ne touchent, par exemple `s0`.', 'Dans la boucle : `mv a0, s0`, `call carre`, puis l\'affichage du résultat, puis l\'espace.', 'Le résultat est dans `a0` : `mv a1, a0` **avant** `li a0, 1`.'],
    solution: D + String.raw`.text
__start:
    li s0, 1
    li s1, 5

boucle:
    bgt s0, s1, fin

    mv a0, s0
    call carre

    mv a1, a0
    li a0, 1
    ecall

    li a0, 11
    li a1, 32
    ecall

    addi s0, s0, 1
    j boucle

fin:` + FIN + String.raw`
carre:
    mul a0, a0, a0
    ret
`,
    solExpl: 'Tout y est : une boucle, une fonction, l\'affichage. Si tu écris ce programme sans aide, la partie 3 du TD est acquise.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.rv = `### Squelette
\`\`\`asm
.globl __start

.rodata
    msg: .string "Bonjour "

.text
__start:
    li a0, 4
    la a1, msg
    ecall

    li a0, 10
    ecall
\`\`\`

### Services (numéro dans \`a0\`)
| 1 | 4 | 5 | 8 | 10 | 11 |
|---|---|---|---|---|---|
| affiche l'entier \`a1\` | affiche la chaîne à l'adresse \`a1\` | lit un entier → \`a0\` | lit une chaîne : \`a1\` adresse, \`a2\` taille | termine | affiche le caractère \`a1\` |

### Instructions
- \`li\` constante, \`mv\` registre, \`la\` **adresse**, \`lw\` / \`sw\` lire / écrire la **valeur** en mémoire.
- \`add sub mul div rem\` ; \`addi t0, t0, -1\` (pas de \`subi\`).
- \`j\` saute ; \`call\` saute et retient le retour dans \`ra\` ; \`ret\` revient.
- \`beq bne blt ble bgt bge a, b, label\`.

### Boucle
\`\`\`asm
    li t0, 0
    li t1, 5
boucle:
    bge t0, t1, fin
    corps
    addi t0, t0, 1
    j boucle
fin:
\`\`\`
On teste la condition **inverse** pour sortir.

### Traduire en C
\`call\` / \`ret\` → fonction, arguments \`a0\`, \`a1\`, résultat \`a0\`. Saut en arrière → boucle. Service 10 → \`return 0;\`.

### Pièges
- \`mv a1, a0\` **avant** \`li a0, 1\`.
- \`la a1, nbr\` + service 1 affiche une adresse : il faut \`lw\`.
- Terminer (service 10) avant le code des fonctions.
- \`bgt\` ou \`bge\` : un tour de plus ou de moins.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
