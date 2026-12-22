/* Révisions Systèmes : Intro, chapitre 1 — les entiers en binaire (TD d'introduction, partie 1.1). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'ent');
ch.intro = 'Passer du décimal au binaire et retour, écrire un nombre négatif, additionner. Tout se fait à la main sur ta copie : on apprend la méthode du corrigé, puis on s\'entraîne sur des énoncés tirés au hasard.';

ch.items = [
  {
    id: 'ent-lecon-base', type: 'lesson', title: 'Décimal et binaire : la méthode', skills: ['ent.conv'],
    body: `## Chaque position a un poids

En décimal, 345 = 3 × 100 + 4 × 10 + 5 × 1 : chaque position pèse **10 fois** plus que celle de droite. En binaire, il n'y a que deux chiffres, 0 et 1 (les **bits**), et chaque position pèse **2 fois** plus que celle de droite :

| Poids | 2^{5} = 32 | 2^{4} = 16 | 2^{3} = 8 | 2^{2} = 4 | 2^{1} = 2 | 2^{0} = 1 |
|---|---|---|---|---|---|---|
| Bits | **1** | 0 | **1** | **1** | 0 | **1** |

Pour lire un nombre, on additionne les poids des bits à 1 : \`101101\` = 32 + 8 + 4 + 1 = **45**. Le corrigé l'écrit (101101)_{2} = (45)_{10}.

## Du décimal au binaire

On divise par 2 jusqu'à obtenir 0, en notant chaque **reste** :

| Division | Quotient | Reste |
|---|---|---|
| 45 ÷ 2 | 22 | **1** |
| 22 ÷ 2 | 11 | **0** |
| 11 ÷ 2 | 5 | **1** |
| 5 ÷ 2 | 2 | **1** |
| 2 ÷ 2 | 1 | **0** |
| 1 ÷ 2 | 0 | **1** |

On lit les restes **de bas en haut** : \`101101\`.

> [!pourquoi] Pourquoi de bas en haut ?
> Le premier reste dit si le nombre est pair ou impair : c'est donc le bit qui pèse 1, celui **de droite**. Le dernier reste est toujours le 1 de gauche.

## Vérifier en cinq secondes

- Nombre impair : le dernier bit est 1. Nombre pair : c'est 0.
- Avec **n bits**, on écrit 2^{n} valeurs : de 0 à 2^{n} − 1. Sur 8 bits, de 0 à 255. Donc 45, qui est entre 32 et 63, tient sur 6 bits.
- Relis ton résultat en additionnant les poids.

> [!examen] À savoir sans réfléchir
> Les puissances de 2 : 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024. Écris-les en haut de ta copie, de droite à gauche : toute la partie en dépend.`
  },
  {
    id: 'ent-td-dec2bin', type: 'calc', title: 'TD : 10, 45 et 127 en binaire', skills: ['ent.conv'],
    q: '**Question du TD** : convertir (10)_{10}, (45)_{10} et (127)_{10} en binaire non signé. Pose les divisions sur une feuille, puis tape le résultat.',
    items: [I.dec2bin(10), I.dec2bin(45), I.dec2bin(127)],
    after: '127 = 128 − 1 = 2^{7} − 1 : c\'est `1111111`, sept bits à 1. À retenir : 2^{n} − 1 s\'écrit toujours avec n bits à 1.'
  },
  {
    id: 'ent-td-bin2dec', type: 'calc', title: 'TD : du binaire au décimal', skills: ['ent.conv'],
    q: '**Question du TD** : convertir (10011)_{2}, (1001011)_{2} et (11101010)_{2}, binaires **non signés**, en décimal.',
    items: [I.bin2dec('10011'), I.bin2dec('1001011'), I.bin2dec('11101010')],
    after: 'Sur ta copie, écris la somme des puissances comme dans le corrigé : 2^{7} + 2^{6} + 2^{5} + 2^{3} + 2^{1} = 234. Le détail compte autant que le résultat.'
  },
  {
    id: 'ent-qcm-parite', type: 'qcm', title: 'Repérer une erreur sans calculer', skills: ['ent.conv'],
    q: 'Quel est le binaire de **77** ? Essaie d\'éliminer les mauvaises réponses sans faire les divisions.',
    choices: [
      { t: '`1001110`', why: 'Il finit par 0, donc il est **pair** : c\'est 78.' },
      { t: '`101101`', why: 'Six bits, donc au plus 63 : c\'est 45.' },
      { t: '`1001101`', ok: true, why: '64 + 8 + 4 + 1 = 77. Il fallait 7 bits (77 est entre 64 et 127) et un dernier bit à 1 (77 est impair).' },
      { t: '`10011011`', why: 'Huit bits commençant par 1, donc au moins 128 : c\'est 155.' }
    ]
  },
  {
    id: 'ent-calc-conv', type: 'calc', title: 'Série au hasard : dans les deux sens', skills: ['ent.conv'],
    q: 'Quatre conversions tirées au hasard. Refais cette série autant de fois que tu veux : l\'énoncé change à chaque fois.',
    gen: ['dec2bin', 'bin2dec', 'dec2bin', 'bin2dec']
  },
  {
    id: 'ent-lecon-signe', type: 'lesson', title: 'Les nombres négatifs : le complément à deux', skills: ['ent.sign'],
    body: `## Pourquoi pas un simple bit « moins » ?

On pourrait garder un bit pour le signe et écrire la valeur absolue derrière : 5 = \`0101\`, −5 = \`1101\`. Mais il y aurait deux zéros (\`0000\` et \`1000\`), et surtout l'addition serait fausse : \`0101\` + \`1101\` = \`10010\`, alors que 5 + (−5) devrait donner 0.

Le **complément à deux** règle les deux problèmes : un seul zéro, et la **même addition** marche pour tous les nombres, positifs ou négatifs. C'est ce que fait ta machine pour un \`int\`.

## Écrire un nombre négatif

La méthode du corrigé, avec −12 :

1. La valeur absolue en binaire : 12 = \`1100\`.
2. On ajoute le **bit de signe 0** devant : \`01100\`.
3. **Complément à un** : on inverse tous les bits. \`01100\` → \`10011\`.
4. **Complément à deux** : on ajoute 1. \`10011\` + 1 = \`10100\`.

Donc (−12)_{10} = (10100)_{2}, en binaire signé.

> [!attention] N'oublie pas le 0 de l'étape 2
> Sans lui : \`1100\` → \`0011\` → \`0100\`, qui vaut… +4. Le bit de signe s'ajoute **avant** d'inverser.

## Lire un binaire signé

On regarde le **premier bit** :

- **0** : le nombre est positif, on le lit normalement.
- **1** : il est négatif. On défait les étapes dans l'autre sens : on **enlève 1**, on **inverse** tous les bits, on lit la valeur, et on remet le signe moins.

\`10100\` − 1 = \`10011\`, inversé : \`01100\` = 12. Donc \`10100\` = **−12**.

> [!astuce] Enlever 1 sans se tromper (astuce du corrigé)
> En partant **de la droite**, on retourne chaque bit jusqu'au premier 1 **compris**, puis on s'arrête : \`101001000\` − 1 = \`101000111\`. Pour **ajouter** 1, c'est pareil jusqu'au premier 0 compris.

## Vérifier : le premier bit pèse négatif

En complément à deux, tous les poids sont ceux d'habitude, sauf le premier qui est **négatif**. Sur 5 bits, les poids sont −16, 8, 4, 2, 1 : \`10100\` = −16 + 4 = **−12**. C'est la vérification la plus rapide.

> [!retenir] Ce que tient un nombre signé
> Sur n bits : de −2^{n−1} à 2^{n−1} − 1. Sur 8 bits, de −128 à 127.
> Les mêmes bits ont deux lectures : \`10100\` vaut 20 en non signé et −12 en signé. Rien dans les bits ne le dit, c'est l'énoncé (ou le type C) qui décide.`
  },
  {
    id: 'ent-td-neg', type: 'calc', title: 'TD : −12, −65 et −234 en binaire signé', skills: ['ent.sign'],
    q: '**Question du TD** : convertir (−12)_{10}, (−65)_{10} et (−234)_{10} en binaire signé.',
    items: [I.neg2bin(-12), I.neg2bin(-65), I.neg2bin(-234)],
    after: 'Sur ta copie, montre les quatre étapes : valeur absolue, bit de signe 0, complément à un, complément à deux. C\'est exactement la rédaction du corrigé.'
  },
  {
    id: 'ent-td-lire', type: 'calc', title: 'TD : lire des binaires signés', skills: ['ent.sign'],
    q: '**Question du TD** : convertir (101001001)_{2}, (1001110011)_{2} et (0001110011)_{2}, binaires **signés**, en décimal. Que remarques-tu sur les deux derniers ?',
    items: [I.sbin2dec('101001001'), I.sbin2dec('1001110011'), I.sbin2dec('0001110011')],
    after: 'La remarque attendue par le corrigé : `0001110011` **n\'est pas** le positif de `1001110011`. Ils ne diffèrent que par le premier bit, mais l\'un vaut 115 et l\'autre −397. Changer le bit de signe ne change pas seulement le signe : ce bit pèse −2^{9} = −512, et 115 − 512 = −397.'
  },
  {
    id: 'ent-qcm-moins-un', type: 'qcm', title: 'Que des 1', skills: ['ent.sign'],
    q: 'Que vaut `11111111` en binaire **signé** sur 8 bits ?',
    choices: [
      { t: '255', why: 'C\'est sa valeur en **non signé**.' },
      { t: '−127', why: 'Ce serait vrai avec un bit de signe suivi de la valeur absolue. En complément à deux, il faut enlever 1 et inverser.' },
      { t: '−128', why: '−128 s\'écrit `10000000` : seulement le bit qui pèse −128.' },
      { t: '−1', ok: true, why: 'On enlève 1 : `11111110`, on inverse : `00000001` = 1. Et c\'est vrai quelle que soit la taille : **−1 s\'écrit toujours avec que des 1**.' }
    ]
  },
  {
    id: 'ent-calc-signe', type: 'calc', title: 'Série au hasard : nombres négatifs', skills: ['ent.sign'],
    q: 'Énoncés tirés au hasard. Attention au premier bit avant de commencer à calculer.',
    gen: ['neg2bin', 'sbin2dec', 'neg2bin', 'sbin2dec']
  },
  {
    id: 'ent-lecon-add', type: 'lesson', title: 'Additionner deux binaires signés', skills: ['ent.add'],
    body: `## Colonne par colonne

Comme en décimal, de droite à gauche, avec des retenues : 1 + 1 = \`10\` (on pose 0, on retient 1) et 1 + 1 + 1 = \`11\` (on pose 1, on retient 1). En complément à deux, c'est **la même addition** pour les positifs et les négatifs.

## D'abord, le même nombre de bits

Pour allonger un nombre signé sans changer sa valeur, on recopie son **bit de signe** à gauche autant de fois qu'on veut. C'est l'**extension de signe** :

- \`01100\` (12) → \`00001100\` : on ajoute des 0.
- \`10100\` (−12) → \`11110100\` : on ajoute des **1**.

> [!attention] Compléter un négatif avec des 0 le rend positif
> \`10100\` = −12, mais \`00010100\` = +20.

## Combien de bits pour le résultat ?

La méthode qui marche toujours : on étend les deux nombres à **un bit de plus** que le plus long, on additionne, et on **ignore** la retenue qui sort à gauche. Avec −12 + 7 (5 et 4 bits, donc on passe à 6) :

\`\`\`text
  1 1 0 1 0 0   (−12)
+ 0 0 0 1 1 1   (7)
-------------
  1 1 1 0 1 1   (−5)
\`\`\`

> [!pourquoi] Et la méthode du corrigé ?
> Le corrigé étend seulement à la taille du plus long, et **garde** la dernière retenue comme bit de plus. C'est juste quand les deux nombres sont négatifs (la question du TD). Avec un positif et un négatif, garder la retenue donnerait un résultat faux : \`0101\` + \`1101\` (5 − 3) donne \`10010\`, soit −14 si on garde le bit de gauche, et 2 si on l'ignore.

## Quand la taille est fixée : le dépassement

Un \`int\` a 32 bits, un \`char\` en a 8 : pas de bit en plus. Si le résultat ne tient pas, il est **faux** : c'est un dépassement (*overflow*). Sur 8 bits signés, 127 + 1 = \`01111111\` + \`00000001\` = \`10000000\` = **−128**.

> [!astuce] Repérer un dépassement
> Deux positifs qui donnent un négatif, ou deux négatifs qui donnent un positif. Avec un positif et un négatif, il n'y en a jamais.`
  },
  {
    id: 'ent-td-add', type: 'calc', title: 'TD : additionner deux binaires signés', skills: ['ent.add'],
    q: '**Question du TD** : additionner (101001001)_{2} avec (1001110011)_{2}, en binaire signé, puis vérifier le résultat en décimal. On fait l\'extension de signe d\'abord.',
    items: [I.sext('101001001', 10), I.sadd('101001001', '1001110011'), I.saddDec('101001001', '1001110011')],
    after: `Le corrigé pose (1101001001)_{2} + (1001110011)_{2} = (10110111100)_{2} : il garde la retenue de gauche comme 11^{e} bit, ce qui est juste ici puisque les deux nombres sont négatifs.

Il parle de « 8 bits » et « 9 bits » pour les deux nombres : en les comptant, on trouve **9** et **10**. La méthode ne change pas.`
  },
  {
    id: 'ent-calc-add', type: 'calc', title: 'Série au hasard : additions signées', skills: ['ent.add'],
    q: 'Trois additions, avec des nombres de tailles et de signes différents. Vérifie chaque résultat en décimal avant de valider.',
    gen: ['sadd', 'sadd', 'sadd']
  },
  {
    id: 'ent-qcm-depasse', type: 'qcm', title: '100 + 50 sur 8 bits', skills: ['ent.add'],
    q: 'On calcule 100 + 50 sur **8 bits signés**. Quelle valeur obtient-on ?',
    choices: [
      { t: '150', why: '150 est plus grand que 127, le maximum sur 8 bits signés : il ne tient pas.' },
      { t: '127', why: 'Le résultat n\'est pas « bloqué » au maximum : les bits font le tour.' },
      { t: '−106', ok: true, why: '`01100100` + `00110010` = `10010110`. Le premier bit vaut 1, donc c\'est négatif : −128 + 22 = −106, soit 150 − 256. Deux positifs qui donnent un négatif : dépassement.' },
      { t: '−22', why: 'Tu as lu `10010110` comme « signe moins, puis 22 ». Le premier bit pèse −128.' }
    ]
  },
  {
    id: 'ent-predict-char', type: 'predict', title: 'En C : faire le tour', skills: ['ent.add', 'ent.sign'],
    q: 'Un `char` occupe 8 bits. Qu\'affiche ce programme ?',
    code: String.raw`#include <stdio.h>

int main()
{
    unsigned char a = 255;
    signed char b = 127;
    a = a + 1;
    b = b + 1;
    printf("%d\n", a);
    printf("%d\n", b);
    return 0;
}
`,
    rows: 2,
    expl: '`a` est **non signé** : `11111111` + 1 = `100000000`, et le neuvième bit ne tient pas dans un octet. Il reste `00000000`, donc **0**. `b` est **signé** : `01111111` + 1 = `10000000`, qui se lit **−128**. Mêmes additions, mêmes bits perdus : seule la lecture change.'
  },
  {
    id: 'ent-predict-unsigned', type: 'predict', title: 'Les mêmes bits, deux lectures', skills: ['ent.sign'],
    q: '`%d` affiche un `int` signé, `%u` un `unsigned int`. Les deux font 32 bits.',
    code: String.raw`#include <stdio.h>

int main()
{
    int x = -1;
    unsigned int y = x;
    printf("%d\n", x);
    printf("%u\n", y);
    return 0;
}
`,
    rows: 2,
    expl: 'Copier `x` dans `y` ne change **aucun bit** : ce sont 32 bits à 1. Lus en signé : −1. Lus en non signé : 2^{32} − 1 = 4294967295.'
  },
  {
    id: 'ent-calc-exam', type: 'calc', title: 'Comme à l\'examen', skills: ['ent.conv', 'ent.sign', 'ent.add'], paper: true,
    q: 'Un exercice complet, à faire sur une feuille avant de taper quoi que ce soit. Compte environ 10 minutes.',
    items: [I.dec2bin(214), I.neg2bin(-100), I.sbin2dec('110110110'), I.sext('100110', 9), I.sadd('0110101', '100110'), I.saddDec('0110101', '100110')],
    after: 'Si une étape t\'a demandé du temps, refais une série au hasard : c\'est la vitesse qui compte le jour de l\'examen.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.ent = `### Puissances de 2
| 2^{0} | 2^{1} | 2^{2} | 2^{3} | 2^{4} | 2^{5} | 2^{6} | 2^{7} | 2^{8} | 2^{9} | 2^{10} |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2 | 4 | 8 | 16 | 32 | 64 | 128 | 256 | 512 | 1024 |

### Conversions
- Décimal → binaire : diviser par 2 jusqu'à 0, lire les **restes de bas en haut**.
- Binaire → décimal : additionner les poids des bits à 1.
- n bits non signés : de 0 à 2^{n} − 1.

### Négatif → binaire signé
1. Valeur absolue en binaire.
2. Bit de signe **0** devant.
3. Complément à un : tout inverser.
4. Complément à deux : + 1.

−12 : \`1100\` → \`01100\` → \`10011\` → \`10100\`.

### Binaire signé → décimal
Premier bit 0 : lecture normale. Premier bit 1 : enlever 1, inverser, lire, remettre le moins. Vérification : le premier bit pèse **−2^{n−1}**.

n bits signés : de −2^{n−1} à 2^{n−1} − 1 (8 bits : −128 à 127).

### Addition signée
- Même nombre de bits d'abord : recopier le **bit de signe** à gauche.
- Un bit de plus que le plus long, puis ignorer la retenue qui sort.
- Taille fixée : dépassement si deux positifs donnent un négatif, ou deux négatifs un positif.

### Pièges
- Oublier le bit de signe 0 avant d'inverser.
- Compléter un négatif avec des 0.
- Croire que changer le premier bit change seulement le signe.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
