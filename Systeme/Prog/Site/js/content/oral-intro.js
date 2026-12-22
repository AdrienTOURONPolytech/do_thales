/* Révisions Systèmes : banque de questions pour le mode Oral, partie Introduction Système. Même format que oral.js.
   lang : 'asm' pour du RISC-V. out (et stdin) : seulement pour les tests, comme dans oral.js. */
(function (G) {
'use strict';
const Q = G.CONTENT_ORAL = G.CONTENT_ORAL || [];
const add = (list) => { for (const x of list) if (!Q.find((y) => y.id === x.id)) Q.push(x); };

/* ---------- entiers en binaire ---------- */
add([
  {
    id: 'o-ent-methode', ch: 'ent', skills: ['ent.conv'], level: 1,
    q: "Comment convertit-on un nombre décimal en binaire ? Fais-le avec 45.",
    answer: "On **divise par 2** jusqu'à arriver à 0, en notant les restes, puis on lit les restes de **bas en haut**. On peut aussi décomposer en puissances de 2 : 45 = 32 + 8 + 4 + 1, donc `101101`.",
    points: ["des divisions par 2 jusqu'à 0, ou une somme de puissances de 2", "les restes se lisent de bas en haut", "45 donne 101101"]
  },
  {
    id: 'o-ent-plage', ch: 'ent', skills: ['ent.conv', 'ent.sign'], level: 2,
    q: "Quelles valeurs peut-on écrire sur 8 bits, en non signé ? Et en complément à deux ? Pourquoi y a-t-il un négatif de plus ?",
    answer: "Non signé : de **0 à 255**, soit 256 valeurs. Signé : de **-128 à 127**, toujours 256 valeurs. La moitié des codes commence par 1 : ce sont les 128 négatifs. L'autre moitié commence par 0, mais **zéro** prend un de ces codes : il ne reste que 127 positifs.",
    points: ["non signé : 0 à 255", "signé : -128 à 127", "zéro occupe un des codes qui commencent par 0"]
  },
  {
    id: 'o-ent-negatif', ch: 'ent', skills: ['ent.sign'], level: 1,
    q: "Donne les étapes pour écrire -12 en binaire signé.",
    answer: "On part de la valeur absolue : 12 s'écrit `1100`. On ajoute un **bit de signe 0** devant : `01100`. On **inverse** tous les bits, c'est le complément à un : `10011`. On **ajoute 1**, c'est le complément à deux : `10100`.",
    points: ["la valeur absolue en binaire, avec un 0 devant", "on inverse tous les bits", "on ajoute 1", "résultat : 10100"]
  },
  {
    id: 'o-ent-lire', ch: 'ent', skills: ['ent.sign'], level: 2,
    q: "Que vaut `11110110`, lu comme un nombre signé ? Comment le trouves-tu ?",
    answer: "Il commence par 1 : il est **négatif**. On défait les étapes : on enlève 1, on obtient `11110101` ; on inverse, on obtient `00001010`, qui vaut 10. C'est donc **-10**. On peut vérifier : le premier bit pèse -128, et les autres valent 118 ; -128 + 118 = -10.",
    points: ["le premier bit est 1, donc négatif", "on enlève 1 puis on inverse (ou le premier bit pèse -128)", "résultat : -10"]
  },
  {
    id: 'o-ent-pourquoi', ch: 'ent', skills: ['ent.sign'], level: 3,
    q: "Pourquoi utilise-t-on le complément à deux, au lieu de garder le nombre et de changer seulement le premier bit ?",
    answer: "Parce qu'avec le complément à deux, **la même addition** fonctionne pour les positifs et les négatifs : le processeur n'a pas besoin d'un circuit à part. En changeant seulement le premier bit, 5 + (-5) ne donnerait pas 0, et il y aurait **deux zéros**, un positif et un négatif.",
    points: ["l'addition normale marche avec les négatifs", "un seul zéro", "changer seulement le premier bit donne des additions fausses"]
  },
  {
    id: 'o-ent-extension', ch: 'ent', skills: ['ent.add'], level: 2,
    q: "On veut additionner un nombre signé de 5 bits, `10100`, et un nombre de 8 bits. Que faut-il faire d'abord ? Et si on complète avec des zéros ?",
    answer: "Il faut les mettre sur le **même nombre de bits**, en recopiant le **bit de signe** à gauche : `10100` devient `11110100`, qui vaut toujours -12. Avec des zéros, on obtiendrait `00010100`, donc +20 : le nombre aurait changé de valeur.",
    points: ["même nombre de bits avant d'additionner", "on recopie le bit de signe", "avec des zéros, -12 deviendrait 20"]
  },
  {
    id: 'o-ent-depassement', ch: 'ent', skills: ['ent.add', 'ent.sign'], level: 3,
    q: "Sur 8 bits signés, que se passe-t-il quand on calcule 100 + 50 ? Comment repère-t-on ce problème ?",
    answer: "Le résultat, 150, dépasse le maximum, **127** : c'est un **dépassement**. Les 8 bits obtenus, `10010110`, commencent par 1 et se lisent -106. On le repère au signe : deux positifs qui donnent un négatif, ou deux négatifs qui donnent un positif. À la main, on l'évite en calculant sur un bit de plus.",
    points: ["150 dépasse 127 : dépassement", "le résultat se lit comme un nombre négatif, -106", "deux positifs donnent un négatif (ou l'inverse)"]
  }
]);

/* ---------- flottants ---------- */
add([
  {
    id: 'o-flt-format', ch: 'flt', skills: ['flt.enc', 'flt.dec'], level: 1,
    q: "De quoi sont faits les 32 bits d'un `float` ? À quoi sert chaque morceau ?",
    answer: "**1 bit de signe** : 0 pour positif, 1 pour négatif. **8 bits d'exposant**, enregistré avec un décalage de 127 : il dit où est la virgule. **23 bits de mantisse** : les chiffres après la virgule, sans le 1 de devant.",
    points: ["1 bit de signe", "8 bits d'exposant, avec 127 en plus", "23 bits de mantisse, les chiffres après la virgule"]
  },
  {
    id: 'o-flt-virgule', ch: 'flt', skills: ['flt.fix'], level: 1,
    q: "Comment écrit-on 5,75 en binaire, avec une virgule ?",
    answer: "La partie entière : 5 = `101`. Après la virgule, on **multiplie par 2** et on note la partie entière à chaque fois : 0,75 × 2 = 1,5, donc 1 ; 0,5 × 2 = 1, donc 1. On lit de haut en bas : `11`. Résultat : `101,11`. Vérification : 4 + 1 + 0,5 + 0,25.",
    points: ["la partie entière comme d'habitude : 101", "des multiplications par 2 pour la partie après la virgule", "résultat : 101,11"]
  },
  {
    id: 'o-flt-encoder', ch: 'flt', skills: ['flt.enc'], level: 2,
    q: "Dis les étapes pour écrire -6,5 en IEEE 754 simple précision.",
    answer: "Le nombre est négatif : **signe 1**. 6,5 s'écrit `110,1`. On **normalise** : `1,101` × 2 puissance 2. L'exposant enregistré est 2 + 127 = **129**, soit `10000001`. La mantisse est `101`, complétée par des 0 à droite jusqu'à 23 bits.",
    points: ["signe 1", "6,5 = 110,1 = 1,101 × 2 puissance 2", "exposant 2 + 127 = 129", "mantisse 101, complétée par des 0 à droite"]
  },
  {
    id: 'o-flt-cache', ch: 'flt', skills: ['flt.enc', 'flt.dec', 'flt.add'], level: 2,
    q: "Pourquoi le 1 qui est devant la virgule n'est-il pas enregistré ? Quand faut-il y penser ?",
    answer: "Un nombre normalisé commence **toujours** par 1 : l'enregistrer ne servirait à rien, et on gagne un bit de précision. Il faut le **remettre** pour lire la valeur, et avant d'**additionner** les mantisses. Seule exception : quand tous les bits de l'exposant sont à 0, il n'y a pas de 1 caché. C'est ce qui permet d'écrire zéro.",
    points: ["un nombre normalisé commence toujours par 1", "il faut le remettre pour lire la valeur", "et avant d'additionner deux flottants"]
  },
  {
    id: 'o-flt-biais', ch: 'flt', skills: ['flt.dec'], level: 2,
    q: "L'exposant enregistré d'un `float` vaut 130. Quel est le vrai exposant ? Et s'il valait 125 ?",
    answer: "On enlève 127. 130 - 127 = **3** : la virgule se décale de 3 rangs vers la droite. 125 - 127 = **-2** : c'est un exposant négatif, donc un nombre plus petit que 1. Le décalage de 127 sert justement à écrire des exposants négatifs sans bit de signe.",
    points: ["on enlève 127", "130 donne 3", "125 donne -2, un nombre plus petit que 1"]
  },
  {
    id: 'o-flt-add', ch: 'flt', skills: ['flt.add'], level: 2,
    q: "Comment additionne-t-on deux flottants qui n'ont pas le même exposant ?",
    answer: "On remet le **1 caché** devant les deux mantisses. On ramène le **plus petit** exposant au plus grand, en décalant sa mantisse vers la **droite**. On additionne les mantisses. Si le résultat ne commence plus par un seul 1 devant la virgule, on **normalise** : on décale, et on corrige l'exposant.",
    points: ["remettre le 1 caché", "même exposant : on décale le plus petit vers la droite", "on additionne les mantisses", "on normalise si besoin"]
  },
  {
    id: 'o-flt-arrondi', ch: 'flt', skills: ['flt.special', 'flt.fix'], level: 3,
    q: "Ce code affiche 0, alors que 0,1 + 0,2 font bien 0,3. Pourquoi ? Que faudrait-il écrire ?",
    code: String.raw`double a = 0.1 + 0.2;
printf("%d\n", a == 0.3);`,
    out: '0\n',
    answer: "En binaire, 0,1, 0,2 et 0,3 ont une **infinité de chiffres** après la virgule : ils sont **arrondis**. Les petites erreurs ne sont pas les mêmes des deux côtés. On ne compare donc jamais deux flottants avec `==` : on regarde si leur **écart** est très petit, par exemple avec `fabs(a - 0.3) < 0.000001`.",
    points: ["0,1 n'est pas exact en binaire, il est arrondi", "les erreurs d'arrondi sont différentes", "on compare l'écart à une petite valeur"]
  },
  {
    id: 'o-flt-special', ch: 'flt', skills: ['flt.special'], level: 2,
    q: "Que signifie un exposant dont les 8 bits sont à 1 ? Et dont les 8 bits sont à 0 ?",
    answer: "**Tous à 1** : si la mantisse est nulle, c'est l'**infini** ; sinon c'est `NaN`, qui veut dire « pas un nombre », par exemple 0 divisé par 0. **Tous à 0** : si la mantisse est nulle, c'est **zéro** ; sinon c'est un nombre dénormalisé, très petit, sans 1 caché.",
    points: ["tous à 1 : l'infini, ou NaN si la mantisse n'est pas nulle", "tous à 0 : zéro, ou un nombre très petit (dénormalisé)"]
  }
]);

/* ---------- caractères et hexadécimal ---------- */
add([
  {
    id: 'o-car-ascii', ch: 'car', skills: ['car.ascii'], level: 1,
    q: "Comment un texte est-il rangé en mémoire, en ASCII ? Sachant que `A` vaut 65, donne l'octet de la lettre `C`.",
    answer: "Chaque caractère a un **numéro**, rangé dans **un octet**. Les lettres se suivent : `C` vaut 65 + 2 = **67**, soit 64 + 2 + 1, donc `01000011`.",
    points: ["un numéro par caractère, sur un octet", "C vaut 67", "en binaire : 01000011"]
  },
  {
    id: 'o-car-chiffre', ch: 'car', skills: ['car.ascii'], level: 2,
    q: "Quelle est la différence entre le caractère `7` et le nombre 7, en mémoire ? Comment passe-t-on de l'un à l'autre ?",
    answer: "Le caractère `7` a le code **55**, parce que le caractère `0` a le code 48 et que les chiffres se suivent. Le nombre 7, lui, s'écrit `00000111`. Pour passer du caractère au nombre, on enlève 48, c'est-à-dire le code de `0`.",
    points: ["le caractère a le code 55 (48 + 7)", "le nombre 7 est 00000111", "on enlève 48 pour passer au nombre"]
  },
  {
    id: 'o-car-utf8', ch: 'car', skills: ['car.utf8'], level: 2,
    q: "Dans un texte en UTF-8, comment sait-on combien d'octets prend chaque caractère ?",
    answer: "On regarde le **début du premier octet**. S'il commence par 0 : un seul octet, c'est de l'ASCII. Par `110` : deux octets. Par `1110` : trois. Par `11110` : quatre. Les octets suivants commencent tous par `10`. Le nombre de 1 en tête donne donc le nombre d'octets.",
    points: ["un octet qui commence par 0 : un caractère sur 1 octet", "sinon, le nombre de 1 en tête donne le nombre d'octets", "les octets de suite commencent par 10"]
  },
  {
    id: 'o-car-strlen', ch: 'car', skills: ['car.utf8'], level: 3,
    q: "Qu'affiche ce code, dans un fichier enregistré en UTF-8 ? Pourquoi ?",
    code: String.raw`printf("%d\n", (int)strlen("été"));`,
    out: '5\n',
    answer: "Il affiche **5**, et non 3. En UTF-8, chaque `é` prend **deux octets**, et le `t` un seul : 2 + 1 + 2. `strlen` compte les **octets** jusqu'au zéro final, pas les caractères.",
    points: ["5", "é prend deux octets en UTF-8", "strlen compte les octets, pas les caractères"]
  },
  {
    id: 'o-car-unicode', ch: 'car', skills: ['car.utf8'], level: 2,
    q: "Quelle est la différence entre Unicode et UTF-8 ?",
    answer: "**Unicode** est une grande table : elle donne un **numéro** à chaque caractère, dans toutes les langues. **UTF-8** est une façon d'**écrire ce numéro** avec des octets, de 1 à 4. Il existe d'autres façons d'écrire les mêmes numéros : UTF-16 et UTF-32.",
    points: ["Unicode : un numéro pour chaque caractère", "UTF-8 : une façon d'écrire ce numéro en octets", "de 1 à 4 octets, ou d'autres codages comme UTF-16"]
  },
  {
    id: 'o-car-hexa', ch: 'car', skills: ['car.hex'], level: 1,
    q: "Pourquoi écrit-on souvent les octets en hexadécimal ? Donne `2F` en binaire, puis en décimal.",
    answer: "Parce qu'un chiffre hexadécimal vaut exactement **4 bits** : un octet s'écrit avec deux symboles, et on passe au binaire sans calcul. 2 donne `0010` et F, qui vaut 15, donne `1111` : `00101111`. En décimal : 2 × 16 + 15 = **47**.",
    points: ["un chiffre hexadécimal = 4 bits", "2F donne 0010 1111", "et 47 en décimal"]
  },
  {
    id: 'o-car-groupes', ch: 'car', skills: ['car.hex'], level: 2,
    q: "Pour écrire `1101011` en hexadécimal, de quel côté commence-t-on les groupes de 4 bits ? Quel est le résultat ?",
    answer: "On part de la **droite**, et on complète le dernier groupe avec des zéros à **gauche** : `0110` et `1011`. Cela donne 6 et 11, donc `6B`. Si on partait de la gauche, on changerait le poids des bits.",
    points: ["on groupe à partir de la droite", "on complète à gauche avec des zéros", "résultat : 6B"]
  }
]);

/* ---------- les bits en C ---------- */
add([
  {
    id: 'o-impl-bit', ch: 'impl', skills: ['impl.ops'], level: 1,
    q: "Que donne l'expression `(x >> n) & 1` ? Explique le rôle de chaque opérateur.",
    answer: "Elle donne le **bit de rang n** de x, en comptant à partir de 0, depuis la droite. Le **décalage** amène ce bit tout à droite. Le **ET avec 1** efface tous les autres : il ne reste que 0 ou 1.",
    points: ["le bit de rang n, à partir de la droite", "le décalage l'amène tout à droite", "et 1 efface les autres bits"]
  },
  {
    id: 'o-impl-boucle', ch: 'impl', skills: ['impl.int'], level: 2,
    q: "Explique, sans écrire le code, comment la fonction `printIntBinary` affiche un entier en binaire.",
    answer: "Une boucle fait **32 tours**, un par bit. À chaque tour, on décale l'entier vers la droite pour amener un bit tout à droite, on le garde avec un ET avec 1, et on l'affiche **sans passer à la ligne**. On commence par le bit de **gauche** : on décale de 31, puis de 30, jusqu'à 0. Après la boucle, on passe à la ligne.",
    points: ["une boucle de 32 tours, un par bit", "décalage puis ET avec 1", "on commence par le bit de gauche : décalage de 31, puis 30, jusqu'à 0"]
  },
  {
    id: 'o-impl-envers', ch: 'impl', skills: ['impl.int'], level: 2,
    q: "Ce code devait afficher 6 en binaire. Quel est le problème, et comment le corriger ?",
    code: String.raw`int x = 6;
for (int i = 0; i < 32; i++)
    printf("%d", (x >> i) & 1);`,
    out: '01100000000000000000000000000000',
    answer: "Les bits s'affichent **à l'envers**. Au premier tour, i vaut 0 : on affiche le bit de **droite** en premier. Il faut décaler de `31 - i`, ou faire descendre la boucle de 31 à 0.",
    points: ["les bits sont affichés à l'envers", "le premier affiché est le bit de droite", "décaler de 31 - i, ou faire descendre la boucle"]
  },
  {
    id: 'o-impl-memcpy', ch: 'impl', skills: ['impl.float'], level: 3,
    q: "Pour afficher les bits d'un `float`, pourquoi utilise-t-on `memcpy` vers un `int`, et pas simplement `(int)f` ?",
    answer: "`(int)f` convertit la **valeur** : 3,75 devient 3, avec de tout autres bits. `memcpy` copie les **4 octets tels quels** : on garde le signe, l'exposant et la mantisse. Il faut passer par un entier, car le décalage est interdit sur un `float`.",
    points: ["(int)f convertit la valeur, et perd la partie après la virgule", "memcpy copie les bits sans les changer", "on ne peut pas décaler un float"]
  },
  {
    id: 'o-impl-tailles', ch: 'impl', skills: ['impl.size'], level: 1,
    q: "Combien d'octets occupent un `char`, un `int`, un `float` et un `double` ? Pourquoi écrit-on `sizeof(int) * 8` plutôt que 32 ?",
    answer: "`char` : **1** octet. `int` et `float` : **4**. `double` : **8**. `sizeof` donne une taille en octets, on multiplie par 8 pour avoir des bits. C'est plus sûr que 32, car la taille d'un `int` peut changer d'une machine à l'autre, et on voit d'où vient le nombre.",
    points: ["char 1, int 4, float 4, double 8", "sizeof est en octets, fois 8 pour des bits", "la taille peut dépendre de la machine"]
  },
  {
    id: 'o-impl-bornes', ch: 'impl', skills: ['impl.size', 'ent.sign'], level: 2,
    q: "Quelle est la plus grande valeur d'un `int` ? Et d'un `unsigned int` ? Explique d'où viennent ces nombres.",
    answer: "Un `int` a 32 bits, dont un pour le signe : le maximum est **2 puissance 31, moins 1**, environ 2,1 milliards. Un `unsigned int` utilise les 32 bits pour la valeur : jusqu'à **2 puissance 32, moins 1**, environ 4,3 milliards. Le moins 1 vient de ce que zéro compte aussi.",
    points: ["int : 2 puissance 31, moins 1", "unsigned int : 2 puissance 32, moins 1", "le premier bit d'un int sert au signe"]
  },
  {
    id: 'o-impl-chaine', ch: 'impl', skills: ['impl.str'], level: 2,
    q: "Tu as une fonction qui affiche un caractère en binaire. Comment afficher toute une chaîne ? Comment sais-tu où t'arrêter ?",
    answer: "On parcourt la chaîne case par case, avec un indice i qui part de 0, et on appelle la fonction sur `s[i]`. On s'arrête quand `s[i]` vaut **0** : toutes les chaînes se terminent par le caractère `\\0`, dont tous les bits sont à 0.",
    points: ["une boucle sur s[i], à partir de 0", "on appelle la fonction du caractère à chaque tour", "on s'arrête au zéro final"]
  },
  {
    id: 'o-impl-et', ch: 'impl', skills: ['impl.ops'], level: 2,
    q: "Qu'affiche ce code ? Quelle est la différence entre ces deux opérateurs ?",
    code: String.raw`printf("%d %d\n", 6 & 1, 6 && 1);`,
    out: '0 1\n',
    answer: "Il affiche **0** puis **1**. `6 & 1` compare les nombres **bit par bit** : 6 s'écrit `110`, son dernier bit vaut 0, donc 0. `6 && 1` demande si les deux sont **vrais**, c'est-à-dire différents de 0 : oui, donc 1.",
    points: ["0 puis 1", "et simple : bit par bit", "et double : vrai ou faux, différent de zéro"]
  }
]);

/* ---------- mémoire et compilation ---------- */
add([
  {
    id: 'o-mem-sections', ch: 'mem', skills: ['mem.sect'], level: 1,
    q: "Que contiennent les sections `.text`, `.rodata`, `.data` et `.bss` ?",
    answer: "`.text` : les **instructions** du programme. `.rodata` : les données en **lecture seule**, les constantes et les textes entre guillemets. `.data` : les globales et les `static` avec une valeur de départ **non nulle**. `.bss` : celles qui n'ont pas de valeur, ou qui valent 0.",
    points: [".text : les instructions", ".rodata : les constantes, en lecture seule", ".data : globales et static avec une valeur", ".bss : sans valeur, ou à zéro"]
  },
  {
    id: 'o-mem-ranger', ch: 'mem', skills: ['mem.sect'], level: 2,
    q: "Dans quelle section est rangée chaque variable de ce code ?",
    code: String.raw`int a = 4;
int b;
const int c = 3;

void f()
{
    static int d = 2;
    int e = 1;
}`,
    answer: "`a` : globale avec une valeur, dans `.data`. `b` : globale sans valeur, dans `.bss`. `c` : globale constante, dans `.rodata`. `d` : elle est `static`, elle n'est donc pas sur la pile, et elle a une valeur : `.data`. `e` : une locale ordinaire, sur la **pile**.",
    points: ["a dans .data", "b dans .bss", "c dans .rodata", "d dans .data, à cause de static", "e sur la pile"]
  },
  {
    id: 'o-mem-size', ch: 'mem', skills: ['mem.size'], level: 2,
    q: "Dans le programme du TD, on remplace la globale `int w;` par `int w = 1;`. Que voit-on avec la commande `size` ?",
    answer: "`w` passe de `.bss` à `.data`. Un `int` fait 4 octets : la colonne **data** augmente de 4, et la colonne **bss** diminue de 4. La colonne text ne change pas.",
    points: ["w quitte .bss pour .data", "data + 4, bss - 4", "parce qu'un int fait 4 octets"]
  },
  {
    id: 'o-mem-tableau', ch: 'mem', skills: ['mem.size'], level: 3,
    q: "On déclare une globale `int x[1000000] = {1};`. Que contient le tableau ? Pourquoi l'exécutable fait-il 4 mégaoctets, alors qu'il reste tout petit avec `{0}` ?",
    answer: "Il contient **un seul 1**, dans la première case, puis des zéros. Une valeur est non nulle, donc tout le tableau va dans `.data`, et `.data` est **enregistrée dans le fichier** : un million de fois 4 octets. Avec `{0}`, il va dans `.bss` : le fichier note seulement la **taille** à réserver, et le système la remplit de zéros au lancement.",
    points: ["un 1 dans la première case, puis des zéros", ".data est enregistrée dans le fichier : 4 Mo", ".bss : seule la taille est notée"]
  },
  {
    id: 'o-mem-adresse', ch: 'mem', skills: ['mem.addr'], level: 2,
    q: "Comment affiche-t-on l'adresse d'une variable en C ? En lisant des adresses, comment reconnaît-on une variable de la pile ?",
    answer: "Avec le format `%p` et l'opérateur `&`, qui donne l'adresse. La **pile** est tout en haut de la mémoire : ses adresses commencent par 7FFF, elles sont bien plus grandes que celles des globales. Deux locales voisines ont des adresses très proches.",
    points: ["printf avec %p et l'opérateur &", "la pile est tout en haut : de très grandes adresses, en 7FFF", "les globales sont beaucoup plus bas"]
  },
  {
    id: 'o-mem-assembleur', ch: 'mem', skills: ['mem.comp'], level: 1,
    q: "À quoi sert la commande `gcc -S main.c` ? Que peut-on voir dans le fichier obtenu ?",
    answer: "Elle s'arrête juste avant l'assemblage et produit `main.s` : le programme en **assembleur**, encore lisible. On y voit les instructions de chaque fonction, et les globales, avec leur section et leur valeur de départ.",
    points: ["elle produit main.s, en assembleur", "on y lit les instructions des fonctions", "et les globales avec leur section"]
  },
  {
    id: 'o-mem-o2', ch: 'mem', skills: ['mem.comp'], level: 2,
    q: "Le programme du TD additionne les entiers de 0 à 99 avec une boucle. Que devient cette boucle avec l'option `-O2` ? Pourquoi ?",
    answer: "Elle **disparaît**. Tout est connu à l'avance, donc le compilateur calcule le résultat lui-même et écrit directement la constante **4950**. Le programme fait la même chose, mais sans aucun tour de boucle. C'est l'**optimisation**.",
    points: ["la boucle disparaît", "elle est remplacée par la constante 4950", "le compilateur a fait le calcul à l'avance"]
  },
  {
    id: 'o-mem-lecture', ch: 'mem', skills: ['mem.sect'], level: 3,
    q: "Que se passe-t-il quand ce code s'exécute ? Comment le corriger en changeant une seule ligne ?",
    code: String.raw`char *s = "abc";
s[0] = 'A';`,
    answer: "Le programme s'arrête avec une **erreur de segmentation**. Le texte est dans `.rodata`, en **lecture seule**, et `s` est juste un pointeur vers cette zone : on n'a pas le droit d'y écrire. Il faut déclarer un **tableau**, `char s[] = \"abc\";` : le texte est alors copié sur la pile, où on peut le modifier.",
    points: ["erreur de segmentation", "le texte est dans .rodata, en lecture seule", "avec un tableau, le texte est copié sur la pile"]
  }
]);

/* ---------- RISC-V ---------- */
add([
  {
    id: 'o-rv-afficher', ch: 'rv', skills: ['rv.base'], level: 1,
    q: "En RISC-V, avec Jupiter, comment affiche-t-on l'entier qui se trouve dans `t0` ?",
    answer: "On met le **numéro du service** dans `a0` : `li a0, 1`. On copie l'entier dans `a1` : `mv a1, t0`. Puis on appelle le système avec `ecall`.",
    points: ["le numéro du service, 1, dans a0", "l'entier dans a1", "ecall"]
  },
  {
    id: 'o-rv-ecrase', ch: 'rv', skills: ['rv.base'], level: 2, lang: 'asm',
    q: "Ce code doit lire un entier, puis l'afficher. Pourquoi affiche-t-il toujours 1 ? Comment le corriger ?",
    code: String.raw`li a0, 5
ecall
li a0, 1
mv a1, a0
ecall`,
    stdin: ['42'], out: '1',
    answer: "Le service 5 range l'entier lu dans `a0`. Mais `li a0, 1` l'**écrase** tout de suite : quand on copie `a0` dans `a1`, il vaut déjà 1. Il faut **d'abord** copier l'entier, avec `mv a1, a0`, et **ensuite** charger le numéro du service.",
    points: ["l'entier lu arrive dans a0", "li a0, 1 l'écrase", "il faut faire le mv avant le li"]
  },
  {
    id: 'o-rv-adresse', ch: 'rv', skills: ['rv.mem'], level: 2,
    q: "Quelle est la différence entre `la` et `lw` ? Laquelle utilise-t-on pour afficher un texte, et pour afficher un entier rangé en mémoire ?",
    answer: "`la` met dans un registre l'**adresse** d'une donnée. `lw` va **lire la valeur** qui se trouve à une adresse. Pour un **texte**, le service 4 attend une adresse : `la` suffit. Pour un **entier**, le service 1 attend la valeur : il faut `la`, puis `lw`.",
    points: ["la charge une adresse", "lw lit la valeur en mémoire", "texte : la suffit ; entier : la puis lw"]
  },
  {
    id: 'o-rv-octet', ch: 'rv', skills: ['rv.mem'], level: 3,
    q: "Pour parcourir une chaîne caractère par caractère en RISC-V, pourquoi utilise-t-on `lb` et pas `lw` ? De combien avance-t-on à chaque tour, et quand s'arrête-t-on ?",
    answer: "Un caractère occupe **un octet**, et `lb` lit un octet ; `lw` en lirait **quatre** d'un coup. On avance donc l'adresse de **1** à chaque tour, avec `addi t0, t0, 1`. On s'arrête quand l'octet lu vaut **0**, la fin de la chaîne. Pour un tableau d'entiers, ce serait `lw`, et on avancerait de 4.",
    points: ["lb lit un octet, lw en lit quatre", "on avance de 1 à chaque tour", "on s'arrête à l'octet zéro"]
  },
  {
    id: 'o-rv-boucle', ch: 'rv', skills: ['rv.branch'], level: 2,
    q: "Comment traduit-on une boucle `for` qui va de 0 à 4 en assembleur ?",
    answer: "On met le compteur et la limite dans deux registres. Un **label** marque le début de la boucle. Juste après, un **branchement** saute vers la fin si le compteur a atteint la limite. Viennent ensuite le corps, puis `addi` pour augmenter le compteur, puis `j` pour revenir au label.",
    points: ["un compteur et une limite dans des registres", "un label au début, et un branchement pour sortir", "on augmente le compteur, puis on saute au début"]
  },
  {
    id: 'o-rv-inverse', ch: 'rv', skills: ['rv.branch'], level: 2,
    q: "Pour traduire `while (i < n)`, on écrit souvent `bge` au début de la boucle, et pas `blt`. Pourquoi ?",
    answer: "En C, la condition dit quand on **reste** dans la boucle. En assembleur, le branchement du début sert à en **sortir**. Il teste donc la condition **inverse** : on sort si i est supérieur ou égal à n, donc `bge`. L'inverse de inférieur est supérieur **ou égal** : avec `bgt`, on ferait un tour de trop.",
    points: ["le branchement sert à sortir de la boucle", "il teste la condition inverse", "l'inverse de inférieur est supérieur ou égal"]
  },
  {
    id: 'o-rv-fin', ch: 'rv', skills: ['rv.base'], level: 2,
    q: "Que se passe-t-il si on oublie `li a0, 10` et `ecall` à la fin du programme principal, juste avant le code d'une fonction ?",
    answer: "Le processeur ne sait pas que c'est fini : il exécute la **ligne suivante**. Il entre donc dans la fonction **sans l'avoir appelée**. Au `ret`, il repart juste après le dernier `call` : le programme **tourne en rond**. Il faut le terminer avec le **service 10** avant le code des fonctions.",
    points: ["le programme continue avec les lignes suivantes", "il entre dans la fonction sans l'avoir appelée, et peut tourner en rond", "il faut le service 10 avant les fonctions"]
  },
  {
    id: 'o-rv-call', ch: 'rv', skills: ['rv.toc'], level: 2,
    q: "Quelle est la différence entre `j` et `call` ? À quoi sert `ret` ?",
    answer: "`j` **saute** à un label, et c'est tout. `call` saute aussi, mais il **note l'adresse de retour** dans le registre `ra`. `ret` saute à cette adresse : on revient juste après le `call`. C'est l'équivalent d'un appel de fonction en C, et `j` celui d'une boucle.",
    points: ["j saute sans retenir d'où on vient", "call range l'adresse de retour dans ra", "ret revient juste après le call"]
  },
  {
    id: 'o-rv-traduire', ch: 'rv', skills: ['rv.toc', 'rv.base'], level: 2, lang: 'asm',
    q: "Que fait ce programme ? Dis comment tu l'écrirais en C.",
    code: String.raw`li a0, 5
ecall
mv t0, a0
add t0, t0, t0
li a0, 1
mv a1, t0
ecall`,
    stdin: ['21'], out: '42',
    answer: "Il **lit un entier**, le **double**, et affiche le résultat. En C : une variable `int n;`, un `scanf` pour la lire, `n = n + n;`, puis un `printf` pour l'afficher. Le service 5 correspond à `scanf`, le service 1 à `printf`, et le registre `t0` à la variable.",
    points: ["il lit un entier", "il le double", "scanf, n = n + n, printf"]
  }
]);

/* ---------- architecture ---------- */
add([
  {
    id: 'o-archi-modeles', ch: 'archi', skills: ['archi.hv'], level: 1,
    q: "Quelle est la différence entre l'architecture de Harvard et celle de Von Neumann ?",
    answer: "**Harvard** : la mémoire des **instructions** est séparée de celle des **données**, avec un chemin pour chacune. **Von Neumann** : une **seule mémoire** contient les deux. Tout le reste est commun : une unité de calcul, une unité de contrôle, des entrées et des sorties.",
    points: ["Harvard : deux mémoires séparées, instructions et données", "Von Neumann : une seule mémoire pour les deux"]
  },
  {
    id: 'o-archi-roles', ch: 'archi', skills: ['archi.cpu'], level: 1,
    q: "Dans un processeur, que fait l'UAL ? Et l'unité de contrôle ?",
    answer: "L'**UAL**, l'unité arithmétique et logique, fait les **calculs** : additions, comparaisons, ET, OU, décalages. L'**unité de contrôle** va chercher les instructions, les **décode**, et dit aux autres parties quoi faire et quand.",
    points: ["UAL : calculs arithmétiques et logiques", "unité de contrôle : elle décode les instructions et commande le reste"]
  },
  {
    id: 'o-archi-cycle', ch: 'archi', skills: ['archi.cpu'], level: 2,
    q: "Raconte ce que fait le processeur pour exécuter une instruction. Que change un saut comme `j` ?",
    answer: "Trois étapes, qui se répètent. **Chercher** l'instruction : le **compteur ordinal** donne son adresse, et elle est rangée dans le registre d'instruction. La **décoder** : quelle opération, quels registres ? L'**exécuter**. Normalement, le compteur ordinal passe à l'instruction suivante ; un **saut** y met une autre adresse.",
    points: ["chercher, décoder, exécuter", "le compteur ordinal contient l'adresse de l'instruction", "un saut change le compteur ordinal"]
  },
  {
    id: 'o-archi-hierarchie', ch: 'archi', skills: ['archi.mem'], level: 2,
    q: "Classe ces mémoires de la plus rapide à la plus lente : disque, registres, mémoire vive, cache. Pourquoi ne pas tout mettre dans la plus rapide ?",
    answer: "**Registres**, **cache**, **mémoire vive**, **disque**. Plus une mémoire est rapide, plus elle est **petite** et **chère** : on garde donc près du processeur ce qui sert souvent. Et seul le disque garde les données quand on coupe le courant.",
    points: ["registres, cache, mémoire vive, disque", "plus c'est rapide, plus c'est petit et cher", "seul le disque garde les données sans courant"]
  },
  {
    id: 'o-archi-cache', ch: 'archi', skills: ['archi.mem'], level: 3,
    q: "Pourquoi est-il plus rapide de parcourir un tableau dans l'ordre que de sauter au hasard d'une case à l'autre ?",
    answer: "À cause du **cache**. Quand le processeur lit une case, le cache garde aussi les **cases voisines**. Si on avance dans l'ordre, les suivantes y sont déjà : c'est un « cache hit », très rapide. Au hasard, il faut presque à chaque fois aller jusqu'à la **mémoire vive**, bien plus lente.",
    points: ["le cache garde aussi les données voisines", "dans l'ordre, la case suivante est déjà dans le cache", "au hasard, il faut retourner à la mémoire vive"]
  }
]);

/* ---------- système et compilation ---------- */
add([
  {
    id: 'o-sys-noyau', ch: 'sys', skills: ['sys.os'], level: 1,
    q: "Cite trois rôles du noyau d'un système d'exploitation, avec un exemple pour chacun.",
    answer: "Il gère les **processus** : il les crée et partage le processeur entre eux. Il gère la **mémoire** : chaque processus a la sienne, protégée des autres. Il gère les **fichiers** et les dossiers. Il pilote aussi le **matériel**, avec les pilotes : clavier, écran, disque.",
    points: ["les processus et le partage du processeur", "la mémoire de chaque processus", "les fichiers, ou le matériel avec les pilotes"]
  },
  {
    id: 'o-sys-adresses', ch: 'sys', skills: ['sys.os', 'fork.copy'], level: 3,
    q: "Après un `fork`, le père et le fils affichent la même adresse pour une variable, mais deux valeurs différentes. Comment est-ce possible ?",
    answer: "L'adresse affichée est **virtuelle**. Chaque processus a sa propre table de pagination, remplie par le **noyau**, et la **MMU**, dans le processeur, traduit chaque adresse. La même adresse virtuelle mène donc à **deux endroits différents** de la mémoire réelle : la variable a été copiée.",
    points: ["ce sont des adresses virtuelles", "la MMU les traduit, avec une table par processus", "elles mènent à deux endroits différents en mémoire réelle"]
  },
  {
    id: 'o-sys-langages', ch: 'sys', skills: ['sys.comp'], level: 1,
    q: "Quelle est la différence entre un langage compilé et un langage interprété ? Donne un exemple de chaque.",
    answer: "Un programme **compilé**, comme en C, est traduit **une fois pour toutes** en langage machine : il est rapide, mais il faut le recompiler pour chaque type de machine. Un programme **interprété**, comme en Python, est lu et exécuté **au fur et à mesure** par un autre programme : plus lent, mais il tourne partout où l'interpréteur existe.",
    points: ["compilé : traduit à l'avance en langage machine, comme le C", "interprété : exécuté au fur et à mesure, comme Python", "rapide d'un côté, facile à transporter de l'autre"]
  },
  {
    id: 'o-sys-etapes', ch: 'sys', skills: ['sys.comp'], level: 2,
    q: "Tu oublies un point-virgule, puis tu utilises une variable jamais déclarée. À quelle étape de la compilation chaque erreur est-elle trouvée ?",
    answer: "Le point-virgule oublié : à l'analyse **syntaxique**. Les mots existent, mais la phrase est mal construite. La variable jamais déclarée : à l'analyse **sémantique**. La phrase est bien construite, mais elle n'a pas de sens, car ce nom ne désigne rien.",
    points: ["point-virgule : analyse syntaxique", "variable non déclarée : analyse sémantique", "la construction de la phrase, puis son sens"]
  },
  {
    id: 'o-sys-risc', ch: 'sys', skills: ['sys.isa'], level: 2,
    q: "Quelle est la différence entre un processeur CISC et un processeur RISC ? Donne un exemple de chaque.",
    answer: "**CISC** : beaucoup d'instructions, parfois **complexes**, qui font plusieurs choses à la fois, comme le x86 des PC. **RISC** : peu d'instructions, **simples** et toutes codées de la même façon ; seules quelques-unes accèdent à la mémoire, le reste se fait entre registres. C'est le cas de RISC-V et d'ARM.",
    points: ["CISC : instructions nombreuses et complexes, comme x86", "RISC : instructions simples et régulières, comme RISC-V ou ARM", "en RISC, les calculs se font entre registres"]
  }
]);
})(typeof globalThis !== 'undefined' ? globalThis : this);
