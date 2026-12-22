/* Révisions Systèmes : Intro, chapitre 3 — caractères (ASCII, UTF-8) et hexadécimal (TD d'introduction, parties 1.3 et 1.4). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'car');
ch.intro = 'Un texte n\'est qu\'une suite de nombres. On apprend à le lire et à l\'écrire en binaire, à reconnaître un caractère de plusieurs octets, et à utiliser l\'hexadécimal pour aller plus vite.';

ch.items = [
  {
    id: 'car-lecon-ascii', type: 'lesson', title: 'ASCII : un caractère, un nombre', skills: ['car.ascii'],
    body: `## La table ASCII

La mémoire ne contient que des nombres. Pour stocker du texte, on se met d'accord sur une table : un numéro par caractère. La plus ancienne, **ASCII**, compte 128 caractères (de 0 à 127). Ils tiennent sur 7 bits, donc dans un octet dont le premier bit est toujours 0.

| Caractères | Codes | En binaire |
|---|---|---|
| \`A\` à \`Z\` | 65 à 90 | \`01000001\` à \`01011010\` |
| \`a\` à \`z\` | 97 à 122 | \`01100001\` à \`01111010\` |
| \`0\` à \`9\` | 48 à 57 | \`00110000\` à \`00111001\` |
| espace | 32 | \`00100000\` |
| retour à la ligne | 10 | \`00001010\` |

La table complète est dans l'**aide-mémoire** (bouton en bas à droite). Le TD dit « en suivant la table ASCII » : on te la donnera sûrement, mais mieux vaut savoir s'en passer.

## Lire une lettre sans la table

Coupe l'octet en deux : les **3 premiers bits** donnent la famille, les **5 derniers** le rang dans l'alphabet.

- \`010\` : majuscule. \`011\` : minuscule.
- \`01000010\` → \`010\` puis \`00010\` = 2 : la 2^{e} lettre, en majuscule → **B**.
- \`01101111\` → \`011\` puis \`01111\` = 15 : la 15^{e} lettre, en minuscule → **o**.

Pour un chiffre, c'est encore plus simple : \`0011\` suivi du chiffre sur 4 bits. \`00110111\` → **7**.

> [!attention] Le caractère \`7\` n'est pas le nombre 7
> Le caractère \`7\` a pour code 55. En C, \`'7'\` vaut 55, et \`'7' - '0'\` vaut 7.

> [!astuce] Majuscule et minuscule
> Elles ont **32** d'écart, soit un seul bit : \`A\` = \`01000001\`, \`a\` = \`01100001\`.`
  },
  {
    id: 'car-td-lire', type: 'calc', title: 'TD : du binaire au texte', skills: ['car.ascii'],
    q: '**Question du TD** : convertir ces sept octets en texte, en suivant la table ASCII. Le corrigé passe par le décimal (66, 111, …) ; tu peux aussi utiliser l\'astuce des 5 derniers bits.',
    items: [I.bin2txt('Bonjour')],
    after: 'Sur ta copie, écris la ligne des codes en décimal, comme le corrigé : 66 111 110 106 111 117 114. Même avec une faute de lecture dans la table, on verra que tu as la méthode.'
  },
  {
    id: 'car-td-ecrire', type: 'calc', title: 'TD : du texte au binaire', skills: ['car.ascii'],
    q: '**Question du TD** : convertir `Bienvenue` en binaire en suivant la table ASCII. D\'abord les codes en décimal, puis les octets.',
    items: [I.txt2dec('Bienvenue'), I.txt2bin('Bienvenue')],
    after: 'La lettre `e` revient trois fois et `n` deux fois : inutile de refaire la conversion. Repère les lettres répétées avant de commencer.'
  },
  {
    id: 'car-serie-ascii', type: 'calc', title: 'Série au hasard : ASCII', skills: ['car.ascii'],
    q: 'Trois mots tirés au hasard. Essaie sans la table.',
    gen: ['bin2txt', 'txt2bin', 'bin2txt']
  },
  {
    id: 'car-lecon-utf8', type: 'lesson', title: 'Accents, Unicode et UTF-8', skills: ['car.utf8'],
    body: `## ASCII ne suffit pas

Pas d'accents, pas de €, pas de grec ni de chinois. On a d'abord utilisé le huitième bit pour ajouter 128 caractères, mais chacun à sa façon :

| Codage | Ce qu'il ajoute |
|---|---|
| ISO-8859-1 | les langues d'Europe de l'Ouest (é, à, ç) |
| ISO-8859-15 | la même chose, avec œ et € |
| Windows-1252 | proche d'ISO-8859-1, appelé à tort « ANSI » sous Windows |
| ISO-2022 | de grands jeux de caractères (cyrillique, chinois), jusqu'à 16 bits |

Le défaut : le **même octet** ne donne pas le même caractère selon le codage. Il faut savoir lequel a servi, sinon le texte est illisible.

## Unicode : un seul numéro par caractère

**Unicode** donne un numéro à chaque caractère du monde (é = 233, δ = 948, € = 8364). Il reste à écrire ce numéro en octets, et il y a plusieurs façons :

- **UTF-8** : 1 à 4 octets selon le caractère. Un texte ASCII est déjà de l'UTF-8.
- **UTF-16** : 2 ou 4 octets (utilisé par Windows).
- **UTF-32** : toujours 4 octets.

## UTF-8 : les premiers bits disent tout

| Octets | Numéros | Forme |
|---|---|---|
| 1 | 0 à 127 | \`0xxxxxxx\` |
| 2 | 128 à 2047 | \`110xxxxx 10xxxxxx\` |
| 3 | 2048 à 65 535 | \`1110xxxx 10xxxxxx 10xxxxxx\` |
| 4 | au-delà | \`11110xxx 10xxxxxx 10xxxxxx 10xxxxxx\` |

> [!retenir] Lire un octet UTF-8
> - Il commence par **0** : un caractère à lui tout seul.
> - Il commence par **10** : c'est la **suite** d'un caractère.
> - Il commence par **11** : c'est le début d'un caractère, et le **nombre de 1** en tête donne le nombre d'octets.

## Écrire un caractère : é

1. Numéro 233 : entre 128 et 2047, donc 2 octets, soit 5 + 6 = 11 cases \`x\`.
2. 233 sur 11 bits : \`00011101001\`.
3. On remplit les cases : \`00011\` et \`101001\` → \`11000011 10101001\`.`
  },
  {
    id: 'car-td-delta', type: 'calc', title: 'TD : δ, un caractère ou deux ?', skills: ['car.utf8'],
    q: `**Question du TD** : pour ajouter le caractère δ à un texte, on écrit (11001110 10110100)_{2}. À la lecture, comment savoir qu'il s'agit d'un seul caractère sur 16 bits, et non de deux caractères sur 8 bits ?`,
    items: [
      I.choice('Que dit le premier octet, `11001110` ?', ['Un caractère ASCII, seul', 'Le début d\'un caractère de 2 octets', 'Le début d\'un caractère de 3 octets', 'La suite d\'un caractère'], 'Le début d\'un caractère de 2 octets', 'Il commence par `110` : deux 1 en tête, donc **2 octets** en tout.', 'Compte les 1 au début de l\'octet.'),
      I.choice('Et le second, `10110100` ?', ['Un caractère ASCII, seul', 'Le début d\'un caractère de 2 octets', 'La suite d\'un caractère'], 'La suite d\'un caractère', 'Il commence par `10` : c\'est toujours une **suite**, jamais un début.', 'Regarde seulement ses deux premiers bits.'),
      I.u8dec('δ')
    ],
    after: 'Phrase à écrire sur ta copie : « Le premier octet commence par `110`, donc le caractère est codé sur deux octets, et le deuxième commence bien par `10`. Un caractère sur un seul octet commencerait par `0`. » Le numéro (la dernière question) n\'est pas demandé dans le TD, mais il montre que tu sais lire les bits restants.'
  },
  {
    id: 'car-calc-utf8', type: 'calc', title: 'Manipuler l\'UTF-8', skills: ['car.utf8'],
    q: 'Un caractère à écrire, un à lire, et un texte où compter les caractères.',
    items: [I.u8enc('à'), I.u8dec('€'), I.u8count('né à'), I.dec('Combien d\'octets occupe le mot « Noël » en UTF-8 ?', 5, '`N`, `o` et `l` sont en ASCII : 1 octet chacun. `ë` (numéro 235) en prend 2. Total : 3 + 2 = **5** octets.', 'Les lettres sans accent prennent 1 octet, `ë` en prend 2.')]
  },
  {
    id: 'car-serie-utf8', type: 'calc', title: 'Série au hasard : UTF-8', skills: ['car.utf8'],
    q: 'Énoncés tirés au hasard. Commence toujours par découper les octets : début ou suite ?',
    gen: ['u8count', 'u8dec', 'u8enc']
  },
  {
    id: 'car-qcm-unicode', type: 'qcm', title: 'Unicode et UTF-8', skills: ['car.utf8'],
    q: 'Quelle est la différence entre Unicode et UTF-8 ?',
    choices: [
      { t: 'Aucune, ce sont deux noms du même codage', why: 'Unicode ne dit pas comment écrire le numéro en octets.' },
      { t: 'Unicode donne un **numéro** à chaque caractère ; UTF-8 est une façon d\'**écrire** ce numéro en octets', ok: true, why: 'Le numéro de € est toujours 8364. En UTF-8 il occupe 3 octets, en UTF-16 il en occupe 2, en UTF-32 il en occupe 4.' },
      { t: 'Unicode est limité à l\'Europe, UTF-8 couvre le monde entier', why: 'C\'est ISO-8859-1 qui se limite à l\'Europe de l\'Ouest.' },
      { t: 'UTF-8 utilise toujours 8 bits par caractère', why: 'Le 8 vient de la taille du morceau de base (un octet), mais un caractère peut en prendre jusqu\'à 4.' }
    ]
  },
  {
    id: 'car-qcm-illisible', type: 'qcm', title: 'Un texte illisible', skills: ['car.utf8'],
    q: 'Un fichier est enregistré en **UTF-8**, puis ouvert par un logiciel qui croit lire de l\'**ISO-8859-1** (un octet par caractère). Que devient `été` ?',
    choices: [
      { t: '`ete`', why: 'Rien n\'enlève les accents : les octets restent les mêmes, seule la lecture change.' },
      { t: '`Ã©tÃ©`', ok: true, why: '`é` s\'écrit sur 2 octets en UTF-8. Lus séparément en ISO-8859-1, ils donnent `Ã` puis `©`. C\'est à ça qu\'on reconnaît ce problème.' },
      { t: '`?t?`', why: 'Un `?` apparaît quand un octet n\'est pas valide. En ISO-8859-1, tous les octets donnent un caractère.' },
      { t: '`été`', why: 'Seulement si le logiciel lisait en UTF-8.' }
    ]
  },
  {
    id: 'car-predict-strlen', type: 'predict', title: 'strlen et les accents', skills: ['car.utf8'],
    q: 'Le fichier source est en UTF-8, comme partout sous Linux. Qu\'affiche ce programme ?',
    code: String.raw`#include <stdio.h>
#include <string.h>

int main()
{
    printf("%zu\n", strlen("ete"));
    printf("%zu\n", strlen("été"));
    return 0;
}
`,
    rows: 2,
    expl: '`strlen` compte des **octets**, pas des caractères : `é` en prend 2, donc `été` en occupe 2 + 1 + 2 = 5. En C, un `char` est un octet, rien de plus.'
  },
  {
    id: 'car-lecon-hex', type: 'lesson', title: 'L\'hexadécimal : 4 bits d\'un coup', skills: ['car.hex'],
    body: `## Seize symboles

La base 16 utilise les chiffres 0 à 9, puis les lettres A à F pour 10 à 15. Son intérêt : **un symbole = exactement 4 bits**. Un octet s'écrit donc toujours avec 2 symboles.

| Hexa | Déc. | Binaire | Hexa | Déc. | Binaire |
|---|---|---|---|---|---|
| 0 | 0 | \`0000\` | 8 | 8 | \`1000\` |
| 1 | 1 | \`0001\` | 9 | 9 | \`1001\` |
| 2 | 2 | \`0010\` | A | 10 | \`1010\` |
| 3 | 3 | \`0011\` | B | 11 | \`1011\` |
| 4 | 4 | \`0100\` | C | 12 | \`1100\` |
| 5 | 5 | \`0101\` | D | 13 | \`1101\` |
| 6 | 6 | \`0110\` | E | 14 | \`1110\` |
| 7 | 7 | \`0111\` | F | 15 | \`1111\` |

## Avec le binaire : par paquets de 4

- **Hexa → binaire** : chaque symbole devient 4 bits. \`2C\` → \`0010 1100\`.
- **Binaire → hexa** : on groupe par 4 **en partant de la droite**, on complète le dernier groupe avec des 0 à gauche. \`1011010\` → \`0101 1010\` → \`5A\`.

> [!attention] Toujours 4 bits
> 3 s'écrit \`0011\`, pas \`11\`. Sinon tout ce qui suit est décalé.

## Avec le décimal

- **Hexa → décimal** : les poids sont des puissances de 16 (1, 16, 256, 4096). \`2C\` = 2 × 16 + 12 = 44.
- **Décimal → hexa** : on divise par 16 et on lit les restes de bas en haut. 44 ÷ 16 = 2 reste 12 (C), 2 ÷ 16 = 0 reste 2 → \`2C\`. On peut aussi passer par le binaire, puis grouper par 4 : le corrigé donne les deux méthodes.

## En C

On écrit \`0x\` devant : \`int n = 0x2C;\`. Pour afficher : \`printf("%x", n);\`. Les adresses mémoire s'affichent toujours en hexadécimal.`
  },
  {
    id: 'car-td-hex', type: 'calc', title: 'TD : les quatre conversions', skills: ['car.hex'],
    q: '**Questions du TD**, dans l\'ordre du sujet : `1FF3` en binaire, `EE44` en décimal, (11101001)_{2} en hexadécimal, (145)_{10} en hexadécimal.',
    items: [I.hex2bin('1FF3'), I.hex2dec('EE44'), I.bin2hex('11101001'), I.dec2hex(145)],
    after: 'Pour `EE44`, le corrigé écrit la somme : 14 × 16^{3} + 14 × 16^{2} + 4 × 16^{1} + 4 × 16^{0}. À apprendre : 16^{2} = 256 et 16^{3} = 4096.'
  },
  {
    id: 'car-serie-hex', type: 'calc', title: 'Série au hasard : hexadécimal', skills: ['car.hex'],
    q: 'Une conversion de chaque sorte, tirée au hasard.',
    gen: ['hex2bin', 'bin2hex', 'hex2dec', 'dec2hex']
  },
  {
    id: 'car-qcm-octet', type: 'qcm', title: 'Le plus grand octet', skills: ['car.hex'],
    q: 'Quel est le plus grand nombre qu\'on peut écrire sur un octet non signé, en hexadécimal ?',
    choices: [
      { t: '`FF`', ok: true, why: '`11111111` → `1111 1111` → `FF` = 15 × 16 + 15 = 255.' },
      { t: '`99`', why: 'En hexadécimal, on continue après 9 : A, B, C, D, E, F.' },
      { t: '`255`', why: 'C\'est la bonne valeur, mais en **décimal**. `255` en hexadécimal vaudrait 597.' },
      { t: '`FFF`', why: 'Trois symboles, donc 12 bits : ça ne tient pas dans un octet.' }
    ]
  },
  {
    id: 'car-predict-printf', type: 'predict', title: 'Le même nombre, trois affichages', skills: ['car.hex', 'car.ascii'],
    q: '`%d` affiche en décimal, `%x` en hexadécimal (en minuscules), `%c` affiche le caractère.',
    code: String.raw`#include <stdio.h>

int main()
{
    int n = 0x1F;
    char c = 'A';
    printf("%d\n", n);
    printf("%x\n", 200);
    printf("%d\n", c);
    printf("%c\n", c + 2);
    return 0;
}
`,
    rows: 4,
    expl: '`0x1F` = 16 + 15 = **31**. 200 = 12 × 16 + 8 = **c8**. `\'A\'` est le nombre **65**, et 65 + 2 = 67 est le code de **C**. Dans la mémoire, il n\'y a que des bits : c\'est le format de `printf` qui décide comment les montrer.'
  },
  {
    id: 'car-calc-exam', type: 'calc', title: 'Comme à l\'examen', skills: ['car.ascii', 'car.utf8', 'car.hex'], paper: true,
    q: 'Un exercice complet, à faire sur une feuille avant de taper les réponses. Compte environ 10 minutes.',
    items: [I.bin2txt('Exam'), I.txt2bin('OK'), I.u8count('été 42'), I.u8enc('ç'), I.hex2bin('B07'), I.bin2hex('1101111010'), I.hex2dec('3E8'), I.dec2hex(250)]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.car = `### ASCII (1 octet, commence par 0)
| \`A\` | \`a\` | \`0\` | espace | \`\\n\` |
|---|---|---|---|---|
| 65 | 97 | 48 | 32 | 10 |

- \`010\` + rang sur 5 bits : **majuscule** ; \`011\` + rang : **minuscule** ; \`0011\` + 4 bits : chiffre.
- Majuscule → minuscule : + 32.

### UTF-8
| Octets | Numéros | Forme |
|---|---|---|
| 1 | 0 à 127 | \`0xxxxxxx\` |
| 2 | 128 à 2047 | \`110xxxxx 10xxxxxx\` |
| 3 | 2048 à 65 535 | \`1110xxxx 10xxxxxx 10xxxxxx\` |
| 4 | au-delà | \`11110xxx\` puis 3 × \`10xxxxxx\` |

- \`10…\` = suite, jamais un début. Nombre de 1 en tête = nombre d'octets.
- Unicode = un numéro par caractère ; UTF-8, 16, 32 = façons de l'écrire.
- ISO-8859-1 : Europe de l'Ouest ; -15 : œ et €.

### Hexadécimal
- 1 symbole = 4 bits, 1 octet = 2 symboles. A = 10, F = 15.
- Binaire → hexa : groupes de 4 **depuis la droite**.
- Hexa → décimal : poids 1, 16, 256, 4096.
- Décimal → hexa : divisions par 16, restes de bas en haut.
- En C : \`0x2C\`, \`%x\`.

### Pièges
- \`strlen\` compte des octets : \`strlen("été")\` = 5.
- Le caractère \`7\` (code 55) n'est pas le nombre 7.
- 3 en hexa = \`0011\`, pas \`11\`.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
