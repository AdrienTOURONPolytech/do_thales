/* Révisions Systèmes : Intro, chapitre 7 — architecture d'un ordinateur (cours, hors TD). */
(function (G) {
'use strict';
const I = G.NUM.item;
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'archi');
ch.intro = 'De quoi est fait un ordinateur, et ce que le processeur fait à chaque instant. Ce chapitre n\'est pas dans le TD : lis-le une fois, puis entraîne-toi à **suivre** l\'exécution, plutôt qu\'à réciter.';
const HV = ['Harvard', 'Von Neumann', 'les deux'];
const H = (ask, a, s) => I.choice(ask, HV, a, s, 'Une seule chose les distingue vraiment : combien de mémoires ?');
const MEM = ['registre', 'cache', 'mémoire vive', 'mémoire de masse'];
const M = (ask, a, s) => I.choice(ask, MEM, a, s, 'Relis le schéma de la hiérarchie, de haut en bas.');

ch.items = [
  {
    id: 'archi-lecon-hv', type: 'lesson', title: 'Harvard et Von Neumann', skills: ['archi.hv'],
    body: `## Matériel et logiciel

Un ordinateur exécute les **instructions** de programmes pour traiter des **données** codées en binaire. On distingue :

- l'architecture **matérielle** : la carte mère et ses composants (processeur, mémoire vive, carte graphique, disque…) ;
- l'architecture **logicielle** : le système d'exploitation et les programmes.

Vers 1944-1945, on cherche comment organiser le matériel. Le cours compare deux modèles.

## Harvard

@fig harvard

- L'**UAL** (unité arithmétique et logique) fait les opérations élémentaires.
- L'**unité de contrôle** coordonne tout pendant l'exécution.
- Une mémoire pour les **instructions**, une autre pour les **données**.
- Des **entrées/sorties** pour communiquer.

## Von Neumann

@fig vonneumann

Les mêmes éléments, sauf un : la mémoire est **commune** aux instructions et aux données. C'est l'idée du programme enregistré en mémoire, comme n'importe quelle donnée.

Tu l'as déjà vu au chapitre 5 : \`.text\` (les instructions) et \`.data\` (des données) sont dans la même mémoire, à des adresses différentes.

## « Laquelle est la meilleure ? »

Le cours répond que la question est mal posée :

- Le nom vient du Harvard Mark I (1944), mais il lui a été donné **après coup**, dans les années 70.
- Le Mark I ne correspond même pas à la définition : la séparation entre programme et données n'apparaît qu'avec le Mark III.
- Des processeurs d'aujourd'hui sont dits « Harvard » alors qu'ils ont une mémoire commune : seuls leurs **caches** sont séparés.

Conclusion : l'« architecture d'Harvard » n'a jamais vraiment été une architecture, et ces machines se rangent très bien avec Von Neumann.`
  },
  {
    id: 'archi-calc-hv', type: 'calc', title: 'Harvard, Von Neumann ou les deux ?', skills: ['archi.hv'],
    q: 'Pour chaque description, choisis le modèle.',
    items: [
      H('Une UAL et une unité de contrôle', 'les deux', 'Les deux modèles ont les mêmes unités de calcul et de contrôle.'),
      H('Le programme et ses données sont dans la même mémoire', 'Von Neumann', 'C\'est ce qui définit Von Neumann.'),
      H('Une mémoire pour les instructions, une autre pour les données', 'Harvard', 'C\'est ce qui définit Harvard.'),
      H('Des entrées/sorties pour communiquer', 'les deux', 'Elles existent dans les deux schémas.'),
      H('Un PC, où un programme peut afficher l\'adresse de `main` et celle d\'une variable, dans la même mémoire', 'Von Neumann', 'C\'est ce que tu as fait au chapitre 5 : `.text` et `.data` dans une mémoire commune.')
    ]
  },
  {
    id: 'archi-qcm-mythe', type: 'qcm', title: 'Le « mythe » d\'Harvard', skills: ['archi.hv'],
    q: 'Un processeur récent a une mémoire vive commune, mais un cache pour les instructions et un autre pour les données. D\'après le cours, comment le classer ?',
    choices: [
      { t: 'Harvard, sans hésiter : les deux flux sont séparés', why: 'On lit souvent cela, et c\'est justement ce que le cours critique. La mémoire reste commune, seuls les caches sont séparés.' },
      { t: 'On peut le ranger avec Von Neumann, puisque la mémoire est commune', ok: true, why: 'C\'est la conclusion du cours : ces machines sont facilement assimilables à Von Neumann.' },
      { t: 'Ni l\'un ni l\'autre, c\'est une troisième architecture', why: 'Le cours n\'en fait pas une troisième catégorie.' },
      { t: 'Harvard, parce que le nom date de 1944', why: 'Le nom a été donné dans les années 70, et cela ne dit rien de ce processeur.' }
    ]
  },
  {
    id: 'archi-lecon-cpu', type: 'lesson', title: 'Dans le processeur', skills: ['archi.cpu'],
    body: `## La version actualisée

@fig moderne

- UAL et unité de contrôle sont réunies : c'est le **processeur**, ou **CPU**, ou **UCT** (unité centrale de traitement).
- Il a plusieurs **cœurs**, et chaque cœur est un processeur à lui tout seul.
- Les périphériques sont lents et irréguliers : une **interface** (un contrôleur) les sépare du reste.
- La mémoire est au **centre** des échanges.

## L'UAL calcule

- Logique : AND, OR, XOR, NOT. Arithmétique : + − × ÷. Et les décalages et rotations. Tu as utilisé tout cela en C et en RISC-V.
- Elle travaille avec des registres : **arithmétiques** (opérandes et résultats), de **base** et d'**index** (parcourir des adresses), **banalisés** (valeurs intermédiaires), et un registre d'**état** (comment s'est passée l'opération : résultat nul, retenue…).
- Les calculs à virgule sont faits par une unité à part, l'**UVF** (unité de calcul en virgule flottante).

## L'unité de contrôle organise

| Élément | Rôle |
|---|---|
| **CO**, compteur ordinal | l'**adresse** de l'instruction |
| **RI**, registre instruction | l'**instruction** à exécuter, elle-même |
| **RAD** et **RDO** | l'adresse et la donnée échangées avec la mémoire |
| décodeur | trouve quelle opération faire |
| horloge | donne le rythme et synchronise tout |

@fig cycle

> [!attention] CO ou RI ?
> CO contient une **adresse** (« où ? »), RI contient une **instruction** (« quoi ? »). Un saut (\`j\`, \`beq\`…) ne fait rien d'autre que changer la valeur de CO.`
  },
  {
    id: 'archi-calc-cpu', type: 'calc', title: 'Qui fait quoi ?', skills: ['archi.cpu'],
    q: 'Le processeur exécute `add t2, t0, t1`, rangée à l\'adresse 400. Associe chaque étape à l\'élément qui s\'en charge.',
    items: (() => {
      const O = ['CO', 'RI', 'décodeur', 'UAL', 'horloge', 'UVF'], x = (q, a, s, h) => I.choice(q, O, a, s, h);
      return [
        x('Il contient 400', 'CO', 'Une adresse d\'instruction : le compteur ordinal.', 'Une adresse ou une instruction ?'),
        x('Il contient `add t2, t0, t1`, codée en binaire', 'RI', 'L\'instruction elle-même : le registre instruction.', 'Une adresse ou une instruction ?'),
        x('Il comprend qu\'il s\'agit d\'une addition entre `t0` et `t1`', 'décodeur', 'C\'est l\'étape *decode*.', 'De quelle étape du cycle s\'agit-il ?'),
        x('Elle calcule la somme', 'UAL', 'C\'est l\'étape *execute*, confiée à l\'unité arithmétique et logique.', 'De quelle étape du cycle s\'agit-il ?'),
        x('Elle synchronise toutes ces étapes', 'horloge', 'Son rythme se mesure en gigahertz : des milliards de battements par seconde.', 'Quel élément donne le rythme ?'),
        x('Elle ferait le calcul si `t0` et `t1` étaient des flottants', 'UVF', 'L\'unité de calcul en virgule flottante.', 'Les flottants ont leur propre unité.')
      ];
    })()
  },
  {
    id: 'archi-calc-cycle', type: 'calc', title: 'Suivre le compteur ordinal', skills: ['archi.cpu'],
    q: `Chaque instruction RISC-V occupe 4 octets. Voici un programme, avec l'adresse de chaque instruction. \`beq\` et \`j\` indiquent directement l'adresse où sauter.

\`\`\`asm
100     li t0, 2
104     li t1, 0
108     beq t0, zero, 124
112     add t1, t1, t0
116     addi t0, t0, -1
120     j 108
124     li a0, 10
\`\`\`

CO vaut 100 au départ. Fais un tableau : CO, instruction, t0, t1.`,
    items: [
      I.dec('Combien vaut CO après la première instruction ?', 104, 'Pas de saut : l\'instruction suivante est 4 octets plus loin, 100 + 4 = **104**.', 'Une instruction occupe 4 octets.'),
      I.dec('t0 vaut 2 et CO vaut 108. Combien vaut CO après cette instruction ?', 112, '`beq` ne saute que si t0 = 0. Ici t0 = 2 : on continue à **112**.', 'Le saut a-t-il lieu ?'),
      I.dec('Combien vaut CO après l\'instruction de l\'adresse 120 ?', 108, '`j 108` range **108** dans CO : on revient au début de la boucle.', 'Un saut remplace la valeur de CO.'),
      I.dec('Combien de fois l\'instruction de l\'adresse 112 est-elle exécutée ?', 2, 'Une fois avec t0 = 2, une fois avec t0 = 1. Avec t0 = 0, `beq` saute à 124.', 'Pour quelles valeurs de t0 entre-t-on dans la boucle ?'),
      I.dec('Combien d\'instructions sont exécutées en tout avant d\'arriver à l\'adresse 124 ?', 11, 'Deux `li`, puis deux tours de 4 instructions, puis un dernier `beq` qui saute : 2 + 8 + 1 = **11** cycles.', 'Compte aussi le dernier `beq`, celui qui saute.'),
      I.dec('Combien vaut t1 à la fin ?', 3, '0 + 2 + 1 = **3**.', 't1 accumule les valeurs successives de t0.')
    ],
    after: 'Tu peux vérifier dans le bac à sable « Assembleur RISC-V », onglet « Pas à pas ».'
  },
  {
    id: 'archi-lecon-mem', type: 'lesson', title: 'Les mémoires et les bus', skills: ['archi.mem'],
    body: `## Pourquoi plusieurs mémoires ?

Une mémoire à la fois très rapide, très grande et bon marché n'existe pas. On en combine donc plusieurs.

@fig hierarchie

| | Contient | Sans courant |
|---|---|---|
| **Registres** | l'instruction en cours et ses opérandes | perdus |
| **Cache** | des copies de données souvent utilisées, et de leurs voisines | perdu |
| **Mémoire vive** (RAM) | les programmes en cours d'exécution | perdue : elle est **volatile** |
| **Mémoire de masse** | les fichiers | conservée : **non volatile** |

## Le cache

C'est un tampon entre deux mémoires de vitesses différentes. Quand le processeur veut une donnée, il regarde d'abord dans le cache :

- elle y est : c'est un **cache hit**, on évite la mémoire vive ;
- elle n'y est pas : on va la chercher en mémoire vive, et le cache la garde, **avec ses voisines**, pour la prochaine fois.

On trouve aussi du cache dans les disques durs et les SSD, entre le disque et la mémoire vive.

## Entrées/sorties et bus

- Le **contrôleur d'entrées/sorties** est l'intermédiaire entre le processeur et les périphériques.
- Un **bus** est un ensemble de fils ou de pistes qui relie les composants :
  - le bus de **données** transporte les valeurs ;
  - le bus d'**adresse** transporte les adresses ;
  - le bus d'**extension** relie les périphériques à ces deux bus.

La mémoire de masse est branchée comme un périphérique : elle passe par les entrées/sorties.

## Vocabulaire des tailles

- **mot machine** : la suite de bits que le processeur manipule d'un coup. Sa taille est celle du bus mémoire : 16, 32 ou 64 bits.
- **byte** : la plus petite unité qui a une adresse, presque toujours 8 bits. **octet** : exactement 8 bits.
- Côté logiciel : *word* = 16 bits, *dword* = 32 bits, *qword* = 64 bits.

> [!attention] Le mot « word » change de taille
> Dans le vocabulaire du cours, un *word* fait 16 bits. Mais en RISC-V, \`lw\` (*load word*) lit **32** bits, et 16 bits s'appellent un *half* (\`lh\`).`
  },
  {
    id: 'archi-calc-mem', type: 'calc', title: 'Quelle mémoire ?', skills: ['archi.mem'],
    q: 'De quelle mémoire parle-t-on ?',
    items: [
      M('Ton programme en cours d\'exécution y est chargé, et elle s\'efface sans courant', 'mémoire vive', 'Volatile, et contient les programmes en cours : la RAM.'),
      M('Elle garde `main.c` quand tu éteins l\'ordinateur', 'mémoire de masse', 'Non volatile : disque dur ou SSD.'),
      M('`t0` en est un', 'registre', 'Les registres sont dans le processeur.'),
      M('Elle évite de retourner en mémoire vive pour une donnée utilisée à l\'instant', 'cache', 'C\'est un *cache hit*.'),
      M('La plus lente des quatre', 'mémoire de masse', 'Tout en bas de la hiérarchie : la plus grande, la moins chère, la plus lente.')
    ]
  },
  {
    id: 'archi-calc-cache', type: 'calc', title: 'Compter les cache hits', skills: ['archi.mem'],
    q: `Un exemple simplifié. Un tableau \`tab\` est en mémoire vive, et le cache est vide au départ. Quand une case manque, le cache charge son **groupe de 4 voisines** : les cases 0 à 3, ou 4 à 7, ou 8 à 11, etc. Il est assez grand pour tout garder.

Une lecture qui trouve la case dans le cache est un *hit*.`,
    items: [
      I.dec('On lit les cases 0, 1, 2, …, 7 dans l\'ordre. Combien de hits ?', 6, 'La case 0 manque et charge 0 à 3 ; la 4 manque et charge 4 à 7. Les 6 autres sont déjà là : **6** hits sur 8.', 'Quelles lectures obligent à charger un groupe ?'),
      I.dec('Cache de nouveau vide. On lit les cases 0, 4, 8, 12. Combien de hits ?', 0, 'Chaque case est dans un groupe différent : que des échecs, **0** hit.', 'Dans quel groupe est chaque case ?'),
      I.dec('Cache de nouveau vide. On lit les cases 5, 6, 5, 9, 4. Combien de hits ?', 3, '5 manque (charge 4 à 7), 6 hit, 5 hit, 9 manque (charge 8 à 11), 4 hit : **3**.', 'Note ce que contient le cache après chaque lecture.')
    ],
    after: 'C\'est pour cela que parcourir un tableau dans l\'ordre est plus rapide que de sauter d\'une case à l\'autre : le cache garde aussi les données **à proximité**.'
  },
  {
    id: 'archi-calc-tailles', type: 'calc', title: 'Mots, octets, adresses', skills: ['archi.mem'],
    q: 'Avec le vocabulaire du cours.',
    items: [
      I.dec('Combien d\'octets dans un mot machine de 64 bits ?', 8, '64 / 8 = **8** octets.', 'Un octet = 8 bits.'),
      I.dec('Combien de *word* dans un *qword* ?', 4, 'Un *qword* fait 64 bits, un *word* 16 : 64 / 16 = **4**.', 'word 16, dword 32, qword 64.'),
      I.dec('Un bus d\'adresse transporte 16 bits. Combien d\'adresses différentes peut-il désigner ?', 65536, 'Avec n bits, on écrit 2^{n} valeurs : 2^{16} = **65536** adresses, donc 65536 octets.', 'Combien de valeurs différentes avec 16 bits ?'),
      I.choice('Quel type C a la taille d\'un *dword* ?', ['`char`', '`short`', '`int`', '`long`'], '`int`', 'Un *dword* fait 32 bits, soit 4 octets : `sizeof(int)` = 4.', 'Un *dword* fait 32 bits.')
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.archi = `### Les deux modèles
Tous deux : UAL, unité de contrôle, entrées/sorties.
- **Harvard** : mémoire des instructions **séparée** de celle des données.
- **Von Neumann** : une mémoire **commune**.
- Mythe : nom donné dans les années 70 ; le Mark I (1944) n'est pas « Harvard » ; des caches séparés ne suffisent pas.

### Processeur (CPU, UCT) = UAL + UC, plusieurs cœurs
- **UAL** : AND OR XOR NOT, + − × ÷, décalages, rotations. Flottants : **UVF**.
- **CO** : adresse de l'instruction. **RI** : l'instruction. **RAD**, **RDO** : adresse et donnée. Décodeur, horloge.
- Cycle : **fetch, decode, execute, repeat**. Un saut change CO.

### Mémoires (de la plus rapide à la plus grande)
Registres, cache, RAM (**volatile**), masse (**non volatile**).
*Cache hit* : la donnée est déjà dans le cache. Il garde aussi les voisines.

### Bus
Données, adresse, extension (périphériques).

### Tailles
Mot machine : taille du bus (16, 32, 64 bits). *word* 16, *dword* 32, *qword* 64. *byte* : plus petite unité adressable.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
