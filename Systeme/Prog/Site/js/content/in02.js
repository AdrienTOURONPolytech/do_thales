/* Révisions Systèmes : Intro, chapitre 2 — les flottants IEEE 754 (TD d'introduction, partie 1.2). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'flt');
ch.intro = 'Écrire 182,5 en binaire comme le fait la machine, relire un flottant, en additionner deux. C\'est la partie la plus longue du TD : on la découpe en petites étapes, toujours les mêmes.';
const TDA = ['0', '10000101', '10001000101100110011010'], TDB = ['0', '10000010', '01011010011001100110011'];

ch.items = [
  {
    id: 'flt-lecon-virgule', type: 'lesson', title: 'Une virgule en binaire', skills: ['flt.fix'],
    body: `## Après la virgule, on divise par 2

À gauche de la virgule, les poids sont 1, 2, 4, 8. À droite, on continue à **diviser par 2** :

| Poids | 2^{2} = 4 | 2^{1} = 2 | 2^{0} = 1 | , | 2^{−1} = 0,5 | 2^{−2} = 0,25 | 2^{−3} = 0,125 |
|---|---|---|---|---|---|---|---|
| Bits | 1 | 1 | 0 | , | 1 | 0 | 1 |

\`110,101\` = 4 + 2 + 0,5 + 0,125 = **6,625**.

## Du décimal au binaire : deux méthodes, une par côté

**Partie entière** : divisions par 2, restes de bas en haut (chapitre 1).

**Partie après la virgule** : on **multiplie** par 2. Le chiffre qui passe devant la virgule est le bit suivant ; on l'enlève, et on recommence avec le reste, jusqu'à tomber sur 0. Avec 0,625 :

| Calcul | Bit | Il reste |
|---|---|---|
| 0,625 × 2 = 1,25 | **1** | 0,25 |
| 0,25 × 2 = 0,5 | **0** | 0,5 |
| 0,5 × 2 = 1 | **1** | 0, on s'arrête |

On lit les bits **de haut en bas** : 0,625 = \`0,101\`. Donc 5,625 = \`101,101\`.

> [!attention] Les deux sens de lecture
> Divisions (partie entière) : de **bas en haut**. Multiplications (après la virgule) : de **haut en bas**.

## Décaler la virgule

En décimal, déplacer la virgule d'un rang multiplie ou divise par 10. En binaire, c'est par **2** : \`101,1\` = \`10,11\` × 2^{1} = \`1,011\` × 2^{2}. C'est ce décalage qui va servir partout dans ce chapitre.`
  },
  {
    id: 'flt-calc-virgule', type: 'calc', title: 'La virgule, dans les deux sens', skills: ['flt.fix'],
    q: 'Quatre conversions pour prendre la main. Tape la virgule comme sur papier.',
    items: [I.bfrac2dec('110,101'), I.dec2bfrac('5,625'), I.bfrac2dec('1,0011'), I.dec2bfrac('12,375')]
  },
  {
    id: 'flt-serie-virgule', type: 'calc', title: 'Série au hasard : la virgule', skills: ['flt.fix'],
    q: 'Énoncés tirés au hasard.',
    gen: ['dec2bfrac', 'bfrac2dec', 'dec2bfrac', 'bfrac2dec']
  },
  {
    id: 'flt-lecon-ieee', type: 'lesson', title: 'IEEE 754 : écrire un décimal', skills: ['flt.enc'],
    body: `## L'idée : la notation scientifique, en base 2

En décimal, on écrit 1500 = 1,5 × 10^{3} : un seul chiffre devant la virgule, et un exposant. En binaire, on fait pareil : \`10110110,1\` = \`1,01101101\` × 2^{7}. Le chiffre devant la virgule est **toujours 1** (en binaire, il n'y a pas d'autre chiffre non nul) : inutile de le stocker. C'est le **bit caché**.

Un \`float\` (simple précision) range donc trois choses dans 32 bits :

@fig ieee

- **Signe** : 0 pour positif, 1 pour négatif.
- **Exposant biaisé** : l'exposant **+ 127**, sur 8 bits non signés. Le biais évite d'avoir à écrire des exposants négatifs.
- **Mantisse** : les 23 bits **après** la virgule.

## La méthode du corrigé, avec 182,5

1. Partie entière : 182 = \`10110110\`. Partie après la virgule : 0,5 × 2 = 1 → \`1\`. Donc 182,5 = \`10110110,1\`.
2. On **normalise** : on décale la virgule jusqu'à avoir un seul 1 devant. Ici 7 rangs : \`1,01101101\` × 2^{7}.
3. Exposant biaisé : 7 + 127 = 134 = \`10000110\`.
4. Mantisse : \`01101101\`, complétée par des **0 à droite** jusqu'à 23 bits.
5. On assemble : \`0 10000110 01101101000000000000000\`.

> [!attention] Trois erreurs classiques
> - Écrire le 1 caché dans la mantisse. Elle commence **après** la virgule.
> - Compléter avec des 0 à gauche. Après la virgule, on complète **à droite** (comme 0,5 = 0,500).
> - Oublier d'ajouter 127.

## Les nombres négatifs et les petits nombres

- −182,5 : mêmes bits, sauf le premier qui passe à 1. **Pas de complément à deux** ici.
- 0,375 = \`0,011\` = \`1,1\` × 2^{−2} : on décale vers la droite, l'exposant est négatif. Biaisé : −2 + 127 = 125 = \`01111101\`.

> [!astuce] L'exposant biaisé sans calcul
> 127 = \`01111111\` et 128 = \`10000000\`. Donc pour un exposant e positif, écris \`1\` suivi de e − 1 sur 7 bits : e = 7 → \`1\` puis 6 = \`0000110\` → \`10000110\`.`
  },
  {
    id: 'flt-td-enc', type: 'calc', title: 'TD : 182,5 en IEEE 754', skills: ['flt.enc'],
    q: '**Question du TD** : convertir (182,5)_{10} en flottant IEEE 754 simple précision. On le fait étape par étape, puis en entier.',
    items: [
      I.dec2bfrac('182,5'),
      I.dec('Quel est l\'exposant, une fois le nombre normalisé (1, … × 2^{e}) ?', 7, '`10110110,1` : la virgule doit reculer de 7 rangs vers la gauche pour n\'avoir qu\'un 1 devant : `1,01101101` × 2^{7}.', 'Compte de combien de rangs la virgule se déplace pour arriver juste après le premier 1.'),
      I.bin('L\'exposant biaisé, sur 8 bits', '10000110', '7 + 127 = 134 = `10000110`.', 8, 'Ajoute 127 à l\'exposant, puis convertis en binaire.'),
      I.enc('182,5')
    ],
    after: 'La rédaction du corrigé suit ces quatre étapes dans cet ordre. Sur ta copie, écris bien la ligne normalisée, `1,01101101` × 2^{7} : c\'est elle qui montre que tu as compris.'
  },
  {
    id: 'flt-serie-enc', type: 'calc', title: 'Série au hasard : décimal vers IEEE 754', skills: ['flt.enc'],
    q: 'Trois nombres tirés au hasard. Dans la mantisse, tu peux taper seulement les bits utiles : les 0 de droite sont ajoutés pour toi (sur ta copie, écris les 23).',
    gen: ['enc', 'enc', 'enc']
  },
  {
    id: 'flt-td-boucle', type: 'calc', title: 'TD : 34,2, que se passe-t-il ?', skills: ['flt.enc', 'flt.fix'],
    q: `**Question du TD** : essayer de convertir (34,2)_{10} en flottant IEEE 754 simple précision. Que se passe-t-il ?

Pose les multiplications par 2 de la partie 0,2 sur ta feuille, sur au moins six lignes, avant de répondre.`,
    items: [
      I.choice('Que donne la partie 0,2 ?', ['Elle s\'arrête au bout de 4 bits', 'Elle s\'arrête au bout de 23 bits', 'Elle boucle à l\'infini : 0011 0011 0011…'], 'Elle boucle à l\'infini : 0011 0011 0011…', '0,2 × 2 = 0,4 → **0** ; 0,4 × 2 = 0,8 → **0** ; 0,8 × 2 = 1,6 → **1** ; 0,6 × 2 = 1,2 → **1**, et il reste 0,2 : on est revenu au départ. Le motif `0011` se répète sans fin.', 'Continue les multiplications : au bout de quatre, il reste de nouveau 0,2.'),
      I.enc('34,2')
    ],
    after: 'La réponse attendue : **on boucle**. 0,2 ne peut pas s\'écrire exactement en binaire, donc la machine garde les 23 premiers bits et arrondit. Le `float` le plus proche de 34,2 vaut en réalité 34,200000762939453125.'
  },
  {
    id: 'flt-qcm-exact', type: 'qcm', title: 'Exact ou arrondi ?', skills: ['flt.fix'],
    q: 'Lequel de ces nombres peut être représenté **exactement** en binaire ?',
    choices: [
      { t: '0,1', why: '0,1 × 2 = 0,2, puis on retombe sur la boucle de 0,2.' },
      { t: '0,3', why: '0,3 → 0,6 → 1,2 → 0,2 : encore la boucle.' },
      { t: '0,625', ok: true, why: '0,625 = 0,5 + 0,125 = `0,101`. Un nombre est exact quand c\'est une somme de 1/2, 1/4, 1/8, 1/16… : sa fraction se réduit à un dénominateur puissance de 2 (ici 5/8).' },
      { t: '0,7', why: '0,7 → 1,4 → 0,4 → 0,8 → 1,6 → 0,6 → 1,2 → 0,2 : ça boucle.' }
    ]
  },
  {
    id: 'flt-lecon-lire', type: 'lesson', title: 'Relire un flottant', skills: ['flt.dec'],
    body: `## Les étapes dans l'autre sens

Prenons \`0 10000110 01101101000000000000000\`.

1. **Signe** : 0, positif.
2. **Exposant** : \`10000110\` = 134. On **enlève** le biais : 134 − 127 = 7.
3. **Mantisse** : on remet le bit caché devant : \`1,01101101\` × 2^{7}.
4. On **décale la virgule** de 7 rangs vers la droite : \`10110110,1\`.
5. On lit : 128 + 32 + 16 + 4 + 2 + 0,5 = **182,5**.

> [!astuce] Si l'exposant est négatif
> La virgule part vers la gauche : \`1,1\` × 2^{−2} = \`0,011\` = 0,25 + 0,125 = 0,375.

> [!attention] Le 1 caché
> C'est l'oubli le plus fréquent. La mantisse \`0110…\` se lit **1,0110…**, jamais 0,0110….

## Sur ta copie

Le corrigé écrit la somme des puissances de 2, positives devant la virgule, négatives derrière : 2^{7} + 2^{5} + 2^{4} + 2^{2} + 2^{1} + 2^{−1}. Quand la mantisse est longue, laisse le résultat sous cette forme si l'énoncé ne demande pas de valeur exacte.

| 2^{−1} | 2^{−2} | 2^{−3} | 2^{−4} | 2^{−5} | 2^{−6} |
|---|---|---|---|---|---|
| 0,5 | 0,25 | 0,125 | 0,0625 | 0,03125 | 0,015625 |`
  },
  {
    id: 'flt-td-lire', type: 'calc', title: 'TD : relire un flottant', skills: ['flt.dec'],
    q: '**Question du TD** : convertir (0 10000101 10001000101100110011010)_{2}, flottant simple précision, en décimal.',
    items: [
      I.dec('Quel est l\'exposant, une fois le biais enlevé ?', 6, '`10000101` = 133, et 133 − 127 = **6**.', 'Lis `10000101` en décimal, puis enlève 127.'),
      I.dec('La virgule est décalée de 6 rangs. Que vaut la partie **entière** ?', 98, '`1,10001000101100110011010` × 2^{6} = `1100010,00101100110011010`. Devant la virgule : 64 + 32 + 2 = **98**.', 'Remets le 1 caché devant la mantisse, puis décale la virgule de 6 rangs vers la droite.'),
      I.decf(TDA)
    ],
    after: 'Le corrigé trouve 98,1750030517578125. Une réponse au millième est acceptée ici ; sur ta copie, écris la somme des puissances et une valeur approchée. C\'est « presque » 98,175 : encore l\'arrondi.'
  },
  {
    id: 'flt-serie-lire', type: 'calc', title: 'Série au hasard : IEEE 754 vers décimal', skills: ['flt.dec'],
    q: 'Trois flottants tirés au hasard. Regarde bien le signe et le signe de l\'exposant.',
    gen: ['decf', 'decf', 'decf']
  },
  {
    id: 'flt-lecon-add', type: 'lesson', title: 'Additionner deux flottants', skills: ['flt.add'],
    body: `## Pourquoi pas une addition directe ?

En décimal, pour 1,5 × 10^{3} + 2 × 10^{1}, on ne peut pas additionner 1,5 et 2 : il faut d'abord la même puissance de 10. C'est pareil ici : il faut le **même exposant**.

## La méthode, avec l'exemple du TD

\`0 10000010 01010000000000000000000\` + \`0 10000011 00111000000000000000000\`

1. **Exposants sans le biais** : 130 − 127 = 3 et 131 − 127 = 4.
2. **Mantisses avec le bit caché** : \`1,0101\` × 2^{3} et \`1,00111\` × 2^{4}.
3. **Même exposant** : on ramène toujours le **plus petit au plus grand**. \`1,0101\` × 2^{3} = \`0,10101\` × 2^{4}.
4. **On additionne** les mantisses :

\`\`\`text
  0,10101
+ 1,00111
---------
  1,11100
\`\`\`

5. **Forme 1, … ?** Oui : l'exposant reste 4. Sinon, on normalise (voir plus bas).
6. **On reconstruit** : 4 + 127 = 131 = \`10000011\`, mantisse \`111\` complétée par des 0.

Résultat : \`0 10000011 11100000000000000000000\`. Vérification : 10,5 + 19,5 = 30 = \`11110\` = \`1,111\` × 2^{4}. C'est bon.

> [!attention] Si le résultat dépasse 2
> \`1,1\` + \`1,1\` = \`11,0\` : ce n'est plus de la forme 1, …. On décale la virgule d'un rang et on **augmente l'exposant de 1** : \`11,0\` × 2^{4} = \`1,10\` × 2^{5}.

> [!pourquoi] Pourquoi décaler le plus petit ?
> Décaler vers la droite fait sortir des bits à droite. Dans le plus petit nombre, ces bits comptent le moins : on perd le moins de précision possible.

## Et la multiplication ?

Le cours la décrit sans exercice dans le TD : on **additionne les exposants** (le biais n'est compté qu'une fois), on multiplie les mantisses avec leur 1 caché, puis on normalise. \`1,1\` × 2^{2} fois \`1,01\` × 2^{1} = \`1,111\` × 2^{3} : c'est 6 × 2,5 = 15.`
  },
  {
    id: 'flt-td-add', type: 'calc', title: 'TD : additionner deux flottants', skills: ['flt.add', 'flt.dec'],
    q: `**Question du TD** : additionner (0 10000101 10001000101100110011010)_{2} avec (0 10000010 01011010011001100110011)_{2}. Vérifier le résultat en décimal.

Tu as déjà lu le premier : c'est 98,175… Prends une feuille en largeur, les mantisses sont longues.`,
    items: [
      I.dec('De combien de rangs faut-il décaler la mantisse du second ?', 3, 'Les exposants valent 133 − 127 = 6 et 130 − 127 = 3. Pour passer de 2^{3} à 2^{6}, on décale de 6 − 3 = **3** rangs vers la droite.', 'Compare les deux exposants.'),
      I.fadd(TDA, TDB),
      I.dec('Et en décimal, le résultat vaut… ?', 109, '`1,1011010` × 2^{6} = `1101101` = 64 + 32 + 8 + 4 + 1 = **109**. La vraie somme, 98,1750030… + 10,8249998…, vaut 109,0000028… : ce petit reste est exactement dans les 3 bits supprimés. C\'est ce que le corrigé appelle « le jeu des arrondis ».', 'L\'exposant est toujours 6 : décale la virgule de 6 rangs et lis la partie entière.')
    ],
    after: 'Le corrigé **supprime** les 3 bits qui sortent à droite pour rester sur 23 bits (\`011\` ici). C\'est ce qui est fait ici aussi.'
  },
  {
    id: 'flt-serie-add', type: 'calc', title: 'Série au hasard : additions de flottants', skills: ['flt.add'],
    q: 'Deux additions tirées au hasard, avec des mantisses courtes. Parfois, il faut normaliser le résultat.',
    gen: ['fadd', 'fadd'],
    after: 'Vérifie toujours en décimal : lire les deux nombres prend une minute, et ça attrape presque toutes les erreurs.'
  },
  {
    id: 'flt-lecon-special', type: 'lesson', title: 'Zéro, infini, NaN et arrondis', skills: ['flt.special'],
    body: `## Les cas réservés

Avec un 1 caché, impossible d'écrire 0. La norme réserve donc deux valeurs de l'exposant : **tout à 0** et **tout à 1**.

| Exposant | Mantisse | Ce que c'est |
|---|---|---|
| ni tout à 0, ni tout à 1 | quelconque | nombre **normalisé** : 1, … × 2^{E − 127} |
| tout à 0 | nulle | **zéro** : +0 ou −0 selon le bit de signe |
| tout à 0 | non nulle | nombre **dénormalisé**, très petit : 0, … × 2^{−126} (le 1 caché devient 0) |
| tout à 1 | nulle | **infini** : +∞ ou −∞ |
| tout à 1 | non nulle | **NaN** (*Not a Number*) : par exemple 0 / 0 |

## Double précision

Un \`double\` occupe 64 bits : 1 de signe, **11** d'exposant (biais **1023**), **52** de mantisse. Même méthode, plus de précision.

## Les arrondis

Avec 32 bits, on ne peut représenter qu'un nombre fini de valeurs : le reste est arrondi au plus proche. Deux conséquences à connaître :

- 0,1 et 0,2 ne sont pas exacts. En C, \`0.1 + 0.2 == 0.3\` est **faux**. On ne compare pas deux flottants avec \`==\`.
- L'ordre des calculs compte : (a + b) + c peut être différent de a + (b + c), parce que l'arrondi se fait à chaque étape.

> [!attention] Le mot de la diapo
> Le cours dit que l'addition n'est « pas commutative », et montre (a + b) + c ≠ a + (b + c). Cette propriété s'appelle l'**associativité**. La commutativité, a + b = b + a, reste vraie avec des flottants. À l'examen, écris la formule : elle ne laisse aucun doute.`,
    tryCode: String.raw`#include <stdio.h>

int main()
{
    float x = 0.1f;
    float zero = 0;
    printf("%.20f\n", x);
    printf("%d\n", 0.1 + 0.2 == 0.3);
    printf("%f\n", 1 / zero);
    printf("%f\n", zero / zero);
    return 0;
}
`
  },
  {
    id: 'flt-calc-special', type: 'calc', title: 'Reconnaître les cas particuliers', skills: ['flt.special'],
    q: 'Que représentent ces flottants ? Regarde d\'abord l\'exposant.',
    items: (() => {
      const O = ['zéro', 'un nombre normalisé', 'un nombre dénormalisé', 'l\'infini', 'NaN'], z = '0'.repeat(23), x = (b, a, s) => I.choice('`' + b + '`', O, a, s, 'Exposant tout à 0 : zéro ou dénormalisé. Tout à 1 : infini ou NaN. La mantisse départage.');
      return [
        x('1 11111111 ' + z, 'l\'infini', 'Exposant tout à 1 et mantisse nulle : infini. Le signe est 1 : c\'est **−∞**.'),
        x('0 00000001 ' + z, 'un nombre normalisé', 'L\'exposant n\'est pas nul (il vaut 1) : c\'est un nombre normalisé, 1,0 × 2^{1 − 127} = 2^{−126}. C\'est le plus petit normalisé.'),
        x('0 11111111 10000000000000000000000', 'NaN', 'Exposant tout à 1 et mantisse **non nulle** : NaN.'),
        x('1 00000000 ' + z, 'zéro', 'Tout est à 0 sauf le signe : c\'est **−0**.'),
        x('0 00000000 00000000000000000000001', 'un nombre dénormalisé', 'Exposant nul et mantisse non nulle : dénormalisé. C\'est même le plus petit nombre positif d\'un `float` : 2^{−23} × 2^{−126} = 2^{−149}.')
      ];
    })()
  },
  {
    id: 'flt-predict-ordre', type: 'predict', title: 'L\'ordre des additions', skills: ['flt.special'],
    q: 'Un `float` garde environ 7 chiffres significatifs. Qu\'affiche ce programme ?',
    code: String.raw`#include <stdio.h>

int main()
{
    float a = 100000000;
    float b = -100000000;
    float c = 1;
    float x = a + b;
    float y = b + c;
    printf("%.1f\n", x + c);
    printf("%.1f\n", a + y);
    return 0;
}
`,
    rows: 2,
    expl: '(a + b) + c = 0 + 1 = **1**. Mais dans b + c, le 1 est trop petit devant 100 000 000 : pour égaliser les exposants, on décale sa mantisse de 26 rangs vers la droite, et elle sort des 23 bits. y vaut donc encore −100000000, et a + (b + c) = **0**.'
  },
  {
    id: 'flt-bug-egal', type: 'bug', title: 'La boucle qui ne s\'arrête pas', skills: ['flt.special'],
    q: 'Ce programme doit afficher `0.0`, `0.1`, … jusqu\'à `0.9`, une valeur par ligne. Il ne s\'arrête jamais. Corrige-le.',
    starter: String.raw`#include <stdio.h>

int main()
{
    float x = 0;
    while (x != 1)
    {
        printf("%.1f\n", x);
        x = x + 0.1f;
    }
    return 0;
}
`,
    tests: [{ name: 'de 0.0 à 0.9', out: '0.0\n0.1\n0.2\n0.3\n0.4\n0.5\n0.6\n0.7\n0.8\n0.9\n' }],
    hints: ['0,1 n\'est pas exact : après dix additions, `x` vaut 1,0000001 environ, jamais exactement 1.', 'Compte avec un entier `i` de 0 à 9, et calcule `i / 10.0` au moment d\'afficher.'],
    solution: String.raw`#include <stdio.h>

int main()
{
    for (int i = 0; i < 10; i++)
        printf("%.1f\n", i / 10.0);
    return 0;
}
`,
    solExpl: 'Un entier compte sans erreur. Remplacer `x != 1` par `x < 1` marche ici, mais c\'est fragile : avec un autre pas, l\'arrondi peut faire un tour de trop. Règle : **jamais** de `==` ni de `!=` entre flottants.'
  },
  {
    id: 'flt-calc-exam', type: 'calc', title: 'Comme à l\'examen', skills: ['flt.enc', 'flt.dec', 'flt.add'], paper: true,
    q: 'Un exercice complet, à rédiger sur une feuille avant de taper les réponses. Compte environ 15 minutes.',
    items: [I.enc('−21,75'), I.decf(['0', '10000011', '01101000000000000000000']), I.fadd(['0', '10000011', '01101000000000000000000'], ['0', '10000001', '11000000000000000000000'])],
    after: 'Vérification : 22,5 + 7 = 29,5. Si l\'addition t\'a posé problème, refais la série au hasard : la méthode ne change jamais.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.flt = `### Format simple précision (32 bits)
\`signe (1) | exposant biaisé (8) | mantisse (23)\` : (−1)^{s} × 1,mantisse × 2^{E − 127}

### Décimal → IEEE 754
1. Partie entière : divisions par 2 (restes de **bas en haut**).
2. Après la virgule : multiplications par 2 (bits de **haut en bas**).
3. Normaliser : 1, … × 2^{e}.
4. Exposant biaisé : e **+ 127**, sur 8 bits.
5. Mantisse : les bits après la virgule, complétés par des 0 **à droite**.

182,5 = \`10110110,1\` = \`1,01101101\` × 2^{7} → \`0 10000110 01101101000000000000000\`

### IEEE 754 → décimal
Exposant **− 127**, remettre le **1 caché**, décaler la virgule, lire.

### Addition
1. Exposants sans biais. 2. Mantisses avec le 1 caché. 3. Ramener le plus petit exposant au plus grand (décaler vers la droite). 4. Additionner. 5. Normaliser si besoin (exposant + 1). 6. Reconstruire.

### Cas particuliers
| Exposant | Mantisse | Valeur |
|---|---|---|
| tout à 0 | 0 | ±0 |
| tout à 0 | ≠ 0 | dénormalisé : 0, … × 2^{−126} |
| tout à 1 | 0 | ±∞ |
| tout à 1 | ≠ 0 | NaN |

Double : 1 + 11 + 52 bits, biais 1023.

### Pièges
- Mettre le 1 caché dans la mantisse, ou l'oublier à la lecture.
- 0,1 ; 0,2 ; 0,3 bouclent : valeurs arrondies. Jamais de \`==\` entre flottants.
- (a + b) + c peut différer de a + (b + c).
- Un flottant négatif n'utilise **pas** le complément à deux.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
