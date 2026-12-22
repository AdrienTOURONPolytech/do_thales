/* Révisions Systèmes : Intro, chapitre 8 — système d'exploitation, compilation, CISC et RISC (cours, hors TD). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'sys');
ch.intro = 'Ce qui se passe entre ton code et le matériel : le noyau, la mémoire virtuelle, les étapes de la compilation, et les deux grandes familles de processeurs. Ce chapitre n\'est pas dans le TD.';
const D = '.globl __start\n\n';
const FIN = '\n    li a0, 10\n    ecall\n';
const ROLE = ['processus et ordonnancement', 'pilotes', 'système de fichiers', 'mémoire virtuelle'];
const R = (ask, a, s) => I.choice(ask, ROLE, a, s, 'Quel service du noyau est concerné ?');
const ETAPE = ['analyse lexicale', 'analyse syntaxique', 'analyse sémantique', 'optimisation'];
const E = (ask, a, s, slip) => I.choice(ask, ETAPE, a, s, slip);
const hex = (ask, ans, steps, slip) => ({ ask, kind: 'hex', ans, steps, slip: () => slip });
const ISA = ['CISC', 'RISC'];
const C = (ask, a, s) => I.choice(ask, ISA, a, s, 'CISC : *Complex Instruction Set Computer*. RISC : *Reduced Instruction Set Computer*.');

ch.items = [
  {
    id: 'sys-lecon-os', type: 'lesson', title: 'Le système d\'exploitation et son noyau', skills: ['sys.os'],
    body: `## Entre les programmes et le matériel

Le **système d'exploitation** (Linux, Windows, macOS…) est le logiciel principal : il offre une interface utilisable par un humain et se sert du matériel en arrière-plan. Il est installé sur un périphérique de stockage.

Son cœur est le **noyau** : le programme qui tourne au plus bas niveau et fait communiquer les programmes et les composants. Il s'occupe de quatre choses :

| Rôle | Ce que ça permet |
|---|---|
| les **processus** et leur ordonnancement | faire tourner plusieurs programmes, chacun son tour sur un cœur |
| les **pilotes** (*drivers*) | utiliser un périphérique sans connaître ses détails |
| le **système de fichiers** | voir des fichiers, des dossiers et des droits au lieu de suites de bits |
| la **mémoire virtuelle** | donner à chaque processus son propre espace mémoire |

Quand ton programme appelle \`printf\`, \`fork\` ou \`open\`, il finit par demander un service au noyau, comme avec \`ecall\` en RISC-V.

## La mémoire virtuelle

Les adresses que tu affiches avec \`%p\` ne sont pas les vraies positions dans la mémoire vive : ce sont des adresses **virtuelles**. Elles sont traduites en adresses **physiques** au dernier moment.

@fig virtuelle

- La mémoire est découpée en **pages** de taille fixe (4096 octets en général).
- La **MMU** (unité de gestion de la mémoire), dans le processeur, fait la **traduction** à chaque accès.
- Elle s'appuie sur des **tables de pagination**, et c'est le **noyau** qui les remplit.

Ce que ça apporte : un espace propre à chaque processus, une protection entre processus, la possibilité de partager une zone si on le demande, et celle de ranger des pages sur le disque.

> [!pourquoi] Tu l'as déjà vu avec \`fork\`
> Après un \`fork\`, le père et le fils affichent la **même adresse** pour \`x\`, mais peuvent avoir deux **valeurs** différentes. C'est la même adresse virtuelle, traduite vers deux endroits différents de la mémoire vive.`
  },
  {
    id: 'sys-calc-roles', type: 'calc', title: 'Quel service du noyau ?', skills: ['sys.os'],
    q: 'Pour chaque situation, quel rôle du noyau est en jeu ?',
    items: [
      R('`chmod 600 notes.txt` interdit aux autres de lire ton fichier', 'système de fichiers', 'Les droits d\'accès font partie du système de fichiers.'),
      R('Deux programmes avancent en même temps sur un seul cœur', 'processus et ordonnancement', 'Le noyau leur donne le processeur à tour de rôle, très vite.'),
      R('Le même programme imprime sur n\'importe quelle marque d\'imprimante', 'pilotes', 'Chaque imprimante a son pilote, et le programme n\'a pas à connaître les détails.'),
      R('Un programme qui se trompe de pointeur ne peut pas abîmer les données d\'un autre', 'mémoire virtuelle', 'Chaque processus a son propre espace : les adresses de l\'un ne mènent pas chez l\'autre.'),
      R('Le total de mémoire utilisée dépasse la mémoire vive, et tout fonctionne encore', 'mémoire virtuelle', 'Des pages sont rangées sur le disque en attendant.')
    ]
  },
  {
    id: 'sys-qcm-fork', type: 'qcm', title: 'Même adresse, deux valeurs', skills: ['sys.os'],
    q: `Un programme fait un \`fork\`. Le fils modifie \`x\`, puis chacun affiche l'adresse et la valeur :

\`\`\`term
fils 0x7ffde97e3bb4 2
pere 0x7ffde97e3bb4 1
\`\`\`

Comment est-ce possible ?`,
    choices: [
      { t: 'Une adresse mémoire peut contenir deux valeurs', why: 'Non : à une adresse physique, il n\'y a qu\'une valeur à la fois.' },
      { t: 'Ce sont des adresses virtuelles : la MMU les traduit vers deux endroits différents', ok: true, why: 'Chaque processus a sa table de pagination. La même adresse virtuelle mène à deux adresses physiques.' },
      { t: 'Le père a affiché sa valeur avant que le fils ne la modifie', why: 'Même en attendant la fin du fils (`wait`), le père affiche toujours 1 : la mémoire a été copiée.' },
      { t: '`x` est dans un registre, pas en mémoire', why: 'On affiche `&x` : elle a donc une adresse en mémoire.' }
    ]
  },
  {
    id: 'sys-calc-mmu', type: 'calc', title: 'Jouer le rôle de la MMU', skills: ['sys.os'],
    q: `Un exemple simplifié, avec des adresses de 4 chiffres hexadécimaux. Une page fait 4096 octets, soit \`1000\` en hexadécimal. Le **premier chiffre** est donc le numéro de page, et les **trois derniers** la position dans la page. La traduction change le numéro de page en numéro de cadre, et garde la position.

| Processus | Page 0 | Page 1 | Page 2 |
|---|---|---|---|
| **A** | cadre 2 | cadre 0 | sur le disque |
| **B** | cadre 1 | inutilisée | cadre 3 |`,
    items: [
      hex('Processus A, adresse virtuelle `0123`. Adresse physique ?', '2123', 'Page 0 → cadre 2, position `123` : **2123**.', 'Remplace seulement le premier chiffre.'),
      hex('Processus B, adresse virtuelle `0123`. Adresse physique ?', '1123', 'Page 0 de B → cadre 1 : **1123**. Même adresse virtuelle que A, autre endroit en mémoire vive.', 'Regarde la ligne de B.'),
      hex('Processus B, adresse virtuelle `2A3F`. Adresse physique ?', '3A3F', 'Page 2 → cadre 3, position `A3F` : **3A3F**.', 'La page est le premier chiffre.'),
      I.choice('Processus A, adresse virtuelle `2F00`. Que se passe-t-il ?', ['le programme plante', 'le noyau charge la page depuis le disque, puis le programme continue', 'la MMU lit directement le disque'], 'le noyau charge la page depuis le disque, puis le programme continue', 'La page n\'est pas en mémoire vive. La MMU prévient le noyau, qui la charge dans un cadre libre et met la table à jour.', 'Qui remplit les tables de pagination ?')
    ],
    after: 'Retiens la répartition : la **MMU** traduit, le **noyau** remplit les tables.'
  },
  {
    id: 'sys-lecon-comp', type: 'lesson', title: 'Les étapes de la compilation', skills: ['sys.comp'],
    body: `## Du texte au langage machine

Un **compilateur** traduit un code source dans un autre langage, en général le langage machine. Il procède par étapes :

| Étape | Question posée | Exemple d'erreur |
|---|---|---|
| 1. Analyse **lexicale** | Quels sont les mots ? Elle découpe le texte en *tokens* : \`int\`, \`a\`, \`=\`, \`3\`, \`;\` | un caractère inconnu : \`3 @ 4\` |
| 2. Analyse **syntaxique** | Les mots forment-ils une phrase correcte ? | un \`;\` ou une parenthèse oubliée |
| 3. Analyse **sémantique** | La phrase a-t-elle un sens ? Types, portée des variables | une variable jamais déclarée |
| 4. **Code intermédiaire** | | |
| 5. **Optimisation** | Peut-on faire plus court ou plus rapide ? | |
| 6. **Génération** du code | | |

> [!astuce] Comme en français
> « Le xq#z dort » : un mot n'existe pas (lexical). « Dort le chat le » : l'ordre est faux (syntaxique). « La table mange un rêve » : la phrase est correcte, mais n'a pas de sens (sémantique).

## Compilé, interprété, semi-compilé

- **Compilé** (C, C++, Rust) : tout est traduit **avant**, en langage machine. Rapide, mais l'exécutable ne marche que sur un type de processeur et de système.
- **Interprété** (Python, PHP) : un programme, l'**interpréteur**, lit et exécute le code au fur et à mesure. Le même fichier marche partout où il y a l'interpréteur, mais c'est plus lent.
- **Semi-compilé** (Java) : on compile vers un langage **intermédiaire**, puis un interpréteur l'exécute.

En résumé : l'interprété gagne en **portabilité** et perd en **rapidité**.`
  },
  {
    id: 'sys-calc-erreurs', type: 'calc', title: 'À quelle étape ?', skills: ['sys.comp'],
    q: 'Voici de vrais messages de gcc. À quelle étape de la compilation correspond chacun ?',
    items: [
      E('`int a = 3` sans point-virgule — « expected \',\' or \';\' before \'return\' »', 'analyse syntaxique', 'Tous les mots existent, mais la phrase est mal construite.', 'Les mots sont corrects. Leur enchaînement ?'),
      E('`int a = b + 1;` sans déclarer `b` — « \'b\' undeclared »', 'analyse sémantique', 'La phrase est bien construite, mais `b` n\'a pas de sens ici : c\'est une question de **portée**.', 'La phrase est bien construite. A-t-elle un sens ?'),
      E('`int a = 3 @ 4;` — « stray \'@\' in program »', 'analyse lexicale', '`@` ne peut appartenir à aucun mot du C.', 'Le problème vient d\'un seul caractère.'),
      E('`int *p = 3.5;` — « incompatible types »', 'analyse sémantique', 'La phrase est correcte, mais on range un `double` dans un pointeur : contrôle des **types**.', 'Le contrôle des types se fait à quelle étape ?'),
      E('La boucle de 0 à 99 remplacée par 4950 avec `-O2`', 'optimisation', 'Ce n\'est pas une erreur : le compilateur calcule à l\'avance (chapitre 5).', 'Tu l\'as vu au chapitre 5.')
    ]
  },
  {
    id: 'sys-calc-langages', type: 'calc', title: 'Compilé, interprété ou entre les deux ?', skills: ['sys.comp'],
    q: 'À partir de la situation, dis comment le langage est exécuté.',
    items: (() => {
      const O = ['compilé', 'interprété', 'semi-compilé'], x = (q, a, s) => I.choice(q, O, a, s, 'Quand la traduction en langage machine a-t-elle lieu ?');
      return [
        x('Tu envoies ton fichier source à quelqu\'un : son ordinateur l\'exécute directement, sans étape de traduction préalable, avec un programme déjà installé', 'interprété', 'C\'est l\'interpréteur (celui de Python, par exemple) qui lit le code au fur et à mesure.'),
        x('Tu copies `a.out` sur une machine avec un processeur ARM : il refuse de se lancer', 'compilé', 'L\'exécutable contient des instructions pour **un** type de processeur.'),
        x('Une première commande produit un fichier intermédiaire, qu\'un second programme exécute sur n\'importe quel système', 'semi-compilé', 'C\'est le cas de Java.'),
        x('À programme égal, le plus rapide à l\'exécution', 'compilé', 'La traduction est déjà faite, et le code a été optimisé.')
      ];
    })()
  },
  {
    id: 'sys-lecon-isa', type: 'lesson', title: 'CISC et RISC', skills: ['sys.isa'],
    body: `## Deux philosophies

Chaque processeur a son **jeu d'instructions** : la liste des opérations qu'il comprend. Il y a deux grandes familles :

- **CISC** (*Complex Instruction Set Computer*) : beaucoup d'instructions, et certaines font **plusieurs choses à la fois**. Exemple : x86-64, celui de la plupart des PC.
- **RISC** (*Reduced Instruction Set Computer*) : peu d'instructions, simples, qui font **une seule chose**. Exemples : RISC-V, ARM.

## La même opération dans les deux mondes

« Ajouter 5 à une variable en mémoire » :

\`\`\`text
x86-64 (CISC)              RISC-V

addl $5, n(%rip)           la   t0, n
                           lw   t1, 0(t0)
                           addi t1, t1, 5
                           sw   t1, 0(t0)
\`\`\`

L'instruction x86 lit la mémoire, additionne et réécrit. En RISC-V, il faut lire, calculer, puis écrire : trois instructions, une par étape (plus \`la\`, pour connaître l'adresse).

## Les cinq caractéristiques du RISC

Tu les as toutes rencontrées au chapitre 6 :

1. **Codage uniforme** : toutes les instructions ont la même taille (32 bits en RISC-V).
2. **Registres nombreux et indifférenciés** : 32 registres, chacun peut contenir n'importe quelle donnée.
3. **Accès mémoire limités** : seules les instructions de chargement et de rangement (\`lw\`, \`sw\`…) y touchent.
4. **Peu de modes d'adressage** : une adresse s'écrit \`décalage(registre)\`, et c'est tout.
5. **Peu de types de données**.

> [!astuce] La frontière est floue
> Le cours le précise : aujourd'hui, RISC est plus une philosophie qu'une règle stricte.`
  },
  {
    id: 'sys-calc-isa', type: 'calc', title: 'CISC ou RISC ?', skills: ['sys.isa'],
    q: 'Pour chaque indice, donne la famille.',
    items: [
      C('`addl %eax, -8(%rbp)` : une seule instruction lit la mémoire, additionne et réécrit', 'CISC', 'Plusieurs opérations élémentaires en une instruction. C\'est du x86-64, produit par `gcc -S` au chapitre 5.'),
      C('Pour additionner deux nombres en mémoire, il faut d\'abord les charger dans des registres', 'RISC', 'Accès mémoire limités aux chargements et rangements.'),
      C('Toutes les instructions sont codées sur 32 bits', 'RISC', 'C\'est le codage uniforme.'),
      C('Le processeur d\'un PC de bureau classique (Intel ou AMD)', 'CISC', 'x86-64.'),
      C('Le processeur ARM d\'un téléphone', 'RISC', 'ARM, comme RISC-V.')
    ]
  },
  {
    id: 'sys-asm-memoire', type: 'asm', title: 'Une instruction CISC en RISC-V', skills: ['sys.isa', 'rv.mem'],
    q: 'En x86-64, `addl $5, n(%rip)` ajoute 5 à la variable `n`, directement en mémoire. Écris l\'équivalent en RISC-V, à l\'endroit indiqué. La fin du programme relit `n` et l\'affiche.',
    example: '17',
    starter: D + String.raw`.data
    n: .int 12

.text
__start:
    # ajoute 5 à n, en mémoire


    lw a1, n
    li a0, 1
    ecall
` + FIN,
    tests: [{ name: 'n vaut 17', out: '17' }],
    must: [['^\\s*sw\\b', 'Le résultat doit être rangé en mémoire avec `sw`.']],
    hints: ['Quatre lignes : l\'adresse, la lecture, le calcul, l\'écriture.', '`la t0, n`, puis `lw t1, 0(t0)`.', '`addi t1, t1, 5`, puis `sw t1, 0(t0)`.'],
    solution: D + String.raw`.data
    n: .int 12

.text
__start:
    la t0, n
    lw t1, 0(t0)
    addi t1, t1, 5
    sw t1, 0(t0)

    lw a1, n
    li a0, 1
    ecall
` + FIN,
    solExpl: 'Sans le `sw`, le calcul resterait dans `t1` et la mémoire contiendrait toujours 12.'
  },
  {
    id: 'sys-lecon-instr', type: 'lesson', title: 'Les autres instructions RISC-V du cours', skills: ['rv.base'],
    body: `Le cours cite toute une liste d'instructions. Tu connais déjà les principales. Voici les autres, rangées par famille. À l'examen, l'essentiel est de savoir **lire** ce qu'elles font.

| Famille | Instructions | Remarque |
|---|---|---|
| Chargement | \`lw\` 32 bits, \`lh\` 16, \`lb\` 8 | \`lhu\`, \`lbu\` : version **non signée** |
| Rangement | \`sw\`, \`sh\`, \`sb\` | mêmes tailles |
| Logique | \`and\`, \`or\`, \`xor\`, \`not\` | \`andi\`, \`ori\`, \`xori\` avec une constante |
| Décalages | \`sll\` ←, \`srl\` →, \`sra\` → signé | \`slli\`, \`srli\`, \`srai\` avec une constante |
| Calcul | \`neg\`, \`mulh\`, \`divu\`, \`remu\` | \`mulh\` : les 32 bits de poids fort du produit |
| Sauts | \`jal\`, \`jalr\` | saute et retient l'adresse de retour |

La lettre **i** (*immediate*) veut dire « avec une constante ». La lettre **u** (*unsigned*), « sans signe ».

## Deux pièges qui viennent du chapitre 1

**\`sra\` ou \`srl\` ?** \`sra\` recopie le bit de signe à gauche : −8 décalé de 1 donne −4. \`srl\` remplit avec des 0 : un nombre négatif devient un énorme nombre positif.

**\`lb\` ou \`lbu\` ?** Un octet doit remplir un registre de 32 bits. \`lb\` fait une **extension de signe** ; \`lbu\` complète avec des 0. L'octet \`11111111\` donne −1 avec \`lb\`, 255 avec \`lbu\`.

> [!attention] \`noti\` n'existe pas
> La diapo le cite, mais l'assembleur RISC-V ne le connaît pas. Pour inverser tous les bits : \`not t1, t0\`.`
  },
  {
    id: 'sys-calc-instr', type: 'calc', title: 'Lire des opérations sur les bits', skills: ['rv.base'],
    q: 'Écris les nombres en binaire sur ta feuille, puis donne le résultat **en décimal**.',
    items: [
      I.dec('t0 = 13. Que vaut t1 après `andi t1, t0, 6` ?', 4, '`1101` & `0110` = `0100` = **4**.', '13 = `1101`, 6 = `0110`. ET : 1 seulement si les deux bits valent 1.'),
      I.dec('t0 = 13. Que vaut t1 après `xori t1, t0, 1` ?', 12, '`1101` ^ `0001` = `1100` = **12** : le dernier bit est inversé.', 'XOR : 1 si les deux bits sont différents.'),
      I.dec('t0 = 13. Que vaut t1 après `slli t1, t0, 2` ?', 52, 'Décaler de 2 vers la gauche multiplie par 4 : **52**.', 'Un décalage d\'un cran vers la gauche multiplie par 2.'),
      I.dec('t0 = −8. Que vaut t1 après `srai t1, t0, 1` ?', -4, 'Le signe est conservé : −8 / 2 = **−4**.', '`sra` recopie le bit de signe.'),
      I.dec('t0 contient l\'adresse d\'un octet qui vaut `11111111`. Que vaut t1 après `lb t1, 0(t0)` ?', -1, '`lb` lit l\'octet comme un nombre signé : `11111111` = **−1**. Avec `lbu`, on aurait 255.', '`lb` tient compte du signe.')
    ]
  },
  {
    id: 'sys-asm-binaire', type: 'asm', title: 'Afficher un nombre en binaire, en assembleur', skills: ['rv.branch', 'rv.base'], paper: true,
    q: `Au chapitre 4, tu as affiché un entier en binaire en C, avec \`(x >> (7 - i)) & 1\`. Fais la même chose en RISC-V : lis un entier entre 0 et 255, puis affiche ses **8 bits**, du poids fort au poids faible.`,
    example: '13\n00001101',
    starter: '',
    stdin: '13\n',
    tests: [{ name: '13', stdin: '13\n', out: '00001101' }, { name: '255', stdin: '255\n', out: '11111111' }, { name: '0', stdin: '0\n', out: '00000000' }, { name: '128', stdin: '128\n', out: '10000000' }],
    must: [['^\\s*(sr[al]i?|and|andi|rem|div)\\b', 'Sers-toi d\'un décalage et d\'un masque.']],
    hints: ['Fais descendre un compteur de 7 à 0 : c\'est le nombre de crans du décalage.', '`srl a1, t0, t1` amène le bit voulu tout à droite, puis `andi a1, a1, 1` ne garde que lui.', 'On sort quand le compteur est négatif : `blt t1, zero, fin`.'],
    solution: D + String.raw`.text
__start:
    li a0, 5
    ecall
    mv t0, a0

    li t1, 7

boucle:
    blt t1, zero, fin

    srl a1, t0, t1
    andi a1, a1, 1
    li a0, 1
    ecall

    addi t1, t1, -1
    j boucle

fin:` + FIN,
    solExpl: 'C\'est exactement `(x >> i) & 1`, avec i de 7 à 0. Cet exercice réunit les trois parties du TD : le binaire, les décalages et la boucle en assembleur.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.sys = `### Système d'exploitation
Noyau : **processus** et ordonnancement, **pilotes**, **système de fichiers**, **mémoire virtuelle**.
- Adresses affichées = **virtuelles**. La **MMU** traduit, le **noyau** remplit les **tables de pagination**.
- Après \`fork\` : même adresse, deux valeurs possibles.

### Compilation
Lexicale (mots) → syntaxique (phrase) → sémantique (types, portée) → code intermédiaire → optimisation → génération.
- **Compilé** : C, C++, Rust — rapide. **Interprété** : Python, PHP — portable. **Semi-compilé** : Java.

### CISC et RISC
- **CISC** (x86-64) : instructions nombreuses, complexes, plusieurs opérations à la fois.
- **RISC** (RISC-V, ARM) : codage uniforme, registres nombreux et indifférenciés, accès mémoire limités, peu de modes d'adressage, peu de types.

### RISC-V : lire les suffixes
**i** : avec une constante. **u** : non signé. \`w\` 32 bits, \`h\` 16, \`b\` 8.
- \`sra\` garde le signe, \`srl\` non. \`lb\` étend le signe, \`lbu\` non.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
