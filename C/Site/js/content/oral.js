/* Révisions C : banque de questions pour le mode Oral.
   Chaque question : id, ch (chapitre), skills (notions), level (1 : base, 2 : compréhension, 3 : piège),
   q (texte affiché, lu à voix haute), code (facultatif, lu entièrement à voix haute), lang ('c' par défaut, 'make'),
   answer (réponse de référence), points (ce qu'une bonne réponse doit contenir).
   wrap / out : servent seulement aux tests (le code, placé dans un main, doit afficher « out »). */
(function (G) {
'use strict';
const Q = G.CONTENT_ORAL = G.CONTENT_ORAL || [];
const add = (list) => { for (const x of list) if (!Q.find((y) => y.id === x.id)) Q.push(x); };

/* ---------- chapitre 1 : premier programme ---------- */
add([
  {
    id: 'o-env-main', ch: 'env', skills: ['env.structure', 'env.exit'], level: 1,
    q: 'À quoi sert la fonction `main` dans un programme C, et que renvoie-t-elle ?',
    answer: `C'est le **point d'entrée** du programme : l'exécution commence à la première ligne de \`main\`. Elle renvoie un \`int\`, le **code de retour** du programme, que récupère le système (le shell) : \`0\` (ou \`EXIT_SUCCESS\`) veut dire « tout s'est bien passé », une autre valeur signale une erreur. On le voit avec \`echo $?\`.`,
    points: ['main est le point d\'entrée : l\'exécution commence là', 'elle renvoie un int', '0 signifie succès, une autre valeur signale une erreur (code récupéré par le shell)']
  },
  {
    id: 'o-env-include', ch: 'env', skills: ['env.structure', 'env.errors'], level: 1,
    q: 'Pourquoi écrit-on `#include <stdio.h>` en haut d\'un programme qui utilise `printf` ?',
    answer: `C'est une directive du **préprocesseur** : avant la compilation, elle recopie le fichier d'en-tête \`stdio.h\`, qui contient la **déclaration** (le prototype) de \`printf\`. Le compilateur connaît alors ses paramètres et son type de retour. Sans elle, gcc avertit : *implicit declaration of function 'printf'*.`,
    points: ['directive du préprocesseur, traitée avant la compilation', 'stdio.h contient la déclaration (prototype) de printf', 'sans elle : avertissement « implicit declaration »']
  },
  {
    id: 'o-env-gcc', ch: 'env', skills: ['env.compile'], level: 1,
    q: 'Explique chaque partie de la commande `gcc -Wall -o hello hello.c`.',
    answer: `- \`gcc\` : le compilateur C ;
- \`-Wall\` : active les avertissements courants (« all warnings ») ;
- \`-o hello\` : nomme l'exécutable produit \`hello\` (sans \`-o\`, il s'appellerait \`a.out\`) ;
- \`hello.c\` : le fichier source à compiler.`,
    points: ['gcc est le compilateur', '-Wall active les avertissements', '-o hello donne le nom de l\'exécutable (sinon a.out)', 'hello.c est le fichier source']
  },
  {
    id: 'o-env-run', ch: 'env', skills: ['env.run', 'env.exit'], level: 1,
    q: 'Une fois le programme `hello` compilé, comment le lance-t-on, et comment connaître ensuite son code de retour ?',
    answer: `On tape \`./hello\` : le \`./\` désigne le **dossier courant**, car le shell ne cherche les commandes que dans les dossiers du \`PATH\`. Ensuite, \`echo $?\` affiche le code de retour de la dernière commande, c'est-à-dire la valeur renvoyée par \`main\`.`,
    points: ['./hello', './ = dossier courant (pas dans le PATH)', 'echo $? affiche le code de retour', 'c\'est la valeur du return de main']
  },
  {
    id: 'o-env-warn', ch: 'env', skills: ['env.errors'], level: 2,
    q: 'Quelle différence y a-t-il entre une **erreur** et un **avertissement** (warning) de gcc ?',
    answer: `Une **erreur** : le code n'est pas du C valide, la compilation échoue et **aucun exécutable** n'est produit. Un **avertissement** : le code compile et l'exécutable est produit, mais gcc signale quelque chose de suspect (variable non initialisée, mauvais format dans \`printf\`…), qui est très souvent un vrai bug : il faut le corriger quand même.`,
    points: ['erreur : pas d\'exécutable', 'avertissement : l\'exécutable est produit', 'un avertissement signale un bug probable, à corriger']
  },
  {
    id: 'o-env-newline', ch: 'env', skills: ['env.printf'], level: 1,
    q: 'Qu\'affiche exactement ce code ?',
    code: String.raw`printf("Bonjour");
printf("le monde\n");`,
    wrap: true, out: 'Bonjourle monde\n',
    answer: `\`Bonjourle monde\`, collé, puis un retour à la ligne. \`printf\` n'ajoute **rien** de lui-même, ni espace ni retour à la ligne : seul le \`\\n\` passe à la ligne.`,
    points: ['« Bonjourle monde » sans espace', 'printf n\'ajoute ni espace ni retour à la ligne', 'le \\n final passe à la ligne']
  },
  {
    id: 'o-env-semicolon', ch: 'env', skills: ['env.errors'], level: 2,
    q: 'gcc affiche `hello.c:5:5: error: expected \';\' before \'return\'`. Que signifient les deux nombres, et où se trouve vraiment l\'erreur ?',
    answer: `\`5:5\` donne la **ligne 5, colonne 5**, là où gcc s'est aperçu du problème. Il manque un **point-virgule** : gcc ne s'en rend compte qu'en tombant sur le mot suivant, \`return\`, donc l'oubli est en général **à la fin de la ligne d'avant** (souvent après un \`printf(...)\`). On corrige toujours la **première** erreur affichée, puis on recompile : les suivantes en découlent souvent.`,
    points: ['ligne 5, colonne 5', 'il manque un point-virgule', 'l\'oubli est à la fin de la ligne précédente', 'corriger la première erreur puis recompiler']
  },
  {
    id: 'o-env-recompile', ch: 'env', skills: ['env.compile', 'env.run'], level: 1,
    q: 'Tu modifies `hello.c`, tu relances `./hello`, et rien n\'a changé à l\'écran. Pourquoi ?',
    answer: `\`./hello\` lance l'**exécutable**, un fichier séparé fabriqué par gcc à partir du source. Modifier \`hello.c\` ne change pas cet exécutable : il faut **recompiler** (\`gcc -Wall -o hello hello.c\`) après chaque modification, puis relancer.`,
    points: ['l\'exécutable est un fichier séparé du source', 'il n\'a pas été refait', 'recompiler après chaque modification']
  },
  {
    id: 'o-env-exitcode', ch: 'env', skills: ['env.exit', 'env.run'], level: 2,
    q: 'Le `main` de `prog` se termine par `return 2;`. Qu\'affiche `echo $?` juste après `./prog` ? Et si on retape `echo $?` une deuxième fois ?',
    answer: `La première fois, **2** : \`$?\` est le code de retour de la **dernière commande**, ici \`./prog\`, donc la valeur du \`return\` de \`main\`. La deuxième fois, **0** : la dernière commande est maintenant le premier \`echo\`, qui a réussi.`,
    points: ['affiche 2 : la valeur renvoyée par main', '$? concerne la dernière commande', 'la deuxième fois : 0, le code du premier echo']
  },
  {
    id: 'o-env-escape', ch: 'env', skills: ['env.printf'], level: 1,
    q: 'Comment afficher avec `printf` un guillemet, une barre oblique inversée et le signe pourcent ?',
    answer: `Dans une chaîne, le guillemet s'écrit \`\\"\` (sinon il fermerait la chaîne) et la barre oblique inversée \`\\\\\` : ce sont des **séquences d'échappement**, comme \`\\n\` et \`\\t\`. Le pourcent s'écrit \`%%\`, car pour \`printf\` un \`%\` seul annonce un format. Exemple : \`printf("Il a dit \\"100 %%\\"\\n");\`.`,
    points: ['\\" pour un guillemet', '\\\\ pour la barre oblique inversée', '%% pour le signe pourcent']
  },
  {
    id: 'o-env-tab', ch: 'env', skills: ['env.printf'], level: 1,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`printf("Total :\t%d euros\n", 3 * 4);
printf("Fin");
printf("\n");`,
    wrap: true, out: 'Total :\t12 euros\nFin\n',
    answer: `\`Total :\`, une **tabulation** (\`\\t\`, un grand espace qui aligne sur la colonne suivante), \`12 euros\`, un retour à la ligne, puis \`Fin\` et un retour à la ligne. Le \`%d\` est remplacé par la valeur de \`3 * 4\`, calculée avant l'appel.`,
    points: ['\\t est une tabulation', '%d remplacé par 12', 'Fin sur la ligne suivante']
  },
  {
    id: 'o-env-typo', ch: 'env', skills: ['env.errors', 'env.compile'], level: 2,
    q: 'gcc affiche d\'abord `warning: implicit declaration of function \'prinft\'`, puis `undefined reference to \'prinft\'`. Que s\'est-il passé ?',
    answer: `Une **faute de frappe** : \`prinft\` au lieu de \`printf\`. L'avertissement vient de la **compilation** : aucune fonction de ce nom n'a été déclarée. L'erreur vient de l'**édition de liens** : gcc cherche le code de \`prinft\` dans les bibliothèques et ne le trouve pas, donc il n'y a pas d'exécutable.`,
    points: ['faute de frappe dans le nom de la fonction', 'avertissement : fonction non déclarée (compilation)', 'erreur : code introuvable à l\'édition de liens', 'pas d\'exécutable']
  },
  {
    id: 'o-env-comments', ch: 'env', skills: ['env.structure'], level: 1,
    q: 'Comment écrit-on un commentaire en C, et que devient-il à la compilation ?',
    answer: `Deux formes : \`/* ... */\`, qui peut s'étendre sur plusieurs lignes, et \`//\`, qui va jusqu'à la fin de la ligne. Les commentaires sont **supprimés** avant la compilation (par le préprocesseur) : ils ne changent rien au programme, ils servent au lecteur. On ne peut pas imbriquer \`/* */\` : le premier \`*/\` ferme le commentaire.`,
    points: ['/* ... */ sur plusieurs lignes', '// jusqu\'à la fin de la ligne', 'supprimés avant la compilation, aucun effet sur le programme']
  }
]);

/* ---------- chapitre 2 : variables, types, printf ---------- */
add([
  {
    id: 'o-types-sizes', ch: 'types', skills: ['types.sizes'], level: 1,
    q: 'Quelle est la taille en octets d\'un `char`, d\'un `int` et d\'un `double` sur un Linux 64 bits habituel ? Comment le vérifier ?',
    answer: `\`char\` : **1** octet (toujours), \`int\` : **4** octets, \`double\` : **8** octets. On le vérifie avec l'opérateur \`sizeof\`, par exemple \`printf("%zu\\n", sizeof(int));\` (\`sizeof\` donne un \`size_t\`, affiché avec \`%zu\`).`,
    points: ['char : 1 octet', 'int : 4 octets', 'double : 8 octets', 'on vérifie avec sizeof']
  },
  {
    id: 'o-types-div', ch: 'types', skills: ['types.conv', 'types.printf'], level: 1,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int a = 7, b = 2;
printf("%d %d\n", a / b, a % b);
printf("%f\n", a / 2.0);`,
    wrap: true, out: '3 1\n3.500000\n',
    answer: `\`3 1\` puis \`3.500000\`. Entre deux \`int\`, \`/\` est une **division entière** (tronquée) : 7 / 2 vaut 3, et \`%\` donne le **reste** : 1. Avec \`2.0\` (un \`double\`), \`a\` est converti en \`double\` : 3,5, que \`%f\` affiche avec 6 décimales.`,
    points: ['3 : division entière', '1 : reste de la division (modulo)', '3.500000 : 2.0 est un double, donc division réelle', '%f affiche 6 décimales']
  },
  {
    id: 'o-types-formats', ch: 'types', skills: ['types.printf'], level: 1,
    q: 'Quel format de `printf` utilise-t-on pour afficher un `int`, un `double`, un `char` et une chaîne de caractères ?',
    answer: `\`%d\` (ou \`%i\`) pour un \`int\`, \`%f\` pour un \`double\`, \`%c\` pour un \`char\`, \`%s\` pour une chaîne.`,
    points: ['%d pour int', '%f pour double', '%c pour char', '%s pour une chaîne']
  },
  {
    id: 'o-types-uninit', ch: 'types', skills: ['types.vars', 'fn.scope'], level: 2,
    q: 'Que vaut une variable locale déclarée par `int x;`, sans valeur initiale ? Que se passe-t-il si on l\'affiche ?',
    answer: `Sa valeur est **indéterminée** : ce qui traînait dans la mémoire à cet endroit, pas forcément 0. L'afficher est un comportement indéfini (un bug) : gcc \`-Wall\` peut avertir (*may be used uninitialized*) et valgrind signale une valeur non initialisée. Il faut toujours initialiser avant d'utiliser.`,
    points: ['valeur indéterminée, pas forcément 0', 'l\'utiliser est un bug (comportement indéfini)', 'il faut l\'initialiser avant usage']
  },
  {
    id: 'o-types-width', ch: 'types', skills: ['types.printf'], level: 2,
    q: 'Qu\'affichent ces trois lignes ?',
    code: String.raw`double prix = 3.14159;
printf("[%.2f]\n", prix);
printf("[%5d]\n", 42);
printf("[%-5d]\n", 42);`,
    wrap: true, out: '[3.14]\n[   42]\n[42   ]\n',
    answer: `\`[3.14]\` : \`.2\` garde 2 décimales (arrondi). \`[   42]\` : \`5\` est une **largeur minimale** de 5 caractères, le nombre est aligné à droite (3 espaces avant). \`[42   ]\` : le \`-\` aligne à gauche (3 espaces après).`,
    points: ['.2 : deux décimales, arrondies', '5 : largeur minimale, alignement à droite', '- : alignement à gauche']
  },
  {
    id: 'o-types-trunc', ch: 'types', skills: ['types.conv'], level: 1,
    q: 'Après `int n = 3.99;`, que vaut `n` ?',
    answer: `\`n\` vaut **3** : convertir un nombre à virgule en \`int\` **tronque** (on coupe la partie décimale, vers zéro), il n'y a pas d'arrondi.`,
    points: ['n vaut 3', 'la partie décimale est coupée (troncature), pas d\'arrondi']
  },
  {
    id: 'o-types-decl', ch: 'types', skills: ['types.vars'], level: 1,
    q: 'Déclare une variable entière `age` qui vaut 20 et une variable `taille` qui vaut 1,75. Explique chaque mot.',
    answer: `\`int age = 20;\` et \`double taille = 1.75;\`. D'abord le **type** (\`int\` pour un entier, \`double\` pour un nombre à virgule), puis le **nom**, puis \`=\` et la **valeur initiale**, et le point-virgule. En C, la virgule décimale s'écrit avec un **point** : \`1.75\`.`,
    points: ['int age = 20;', 'double taille = 1.75;', 'type, nom, valeur initiale, point-virgule', 'point décimal, pas de virgule']
  },
  {
    id: 'o-types-char', ch: 'types', skills: ['types.printf', 'str.char'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`char c = 'A';
printf("%c %d\n", c, c);
printf("%c\n", c + 2);`,
    wrap: true, out: 'A 65\nC\n',
    answer: `\`A 65\` puis \`C\`. Un \`char\` est un **petit entier** : le code ASCII de \`'A'\` est 65. \`%c\` affiche le caractère, \`%d\` le nombre. \`c + 2\` vaut 67, le code de \`'C'\`.`,
    points: ['A 65', 'un char est un entier (code ASCII)', '%c affiche le caractère, %d le code', 'c + 2 donne C']
  },
  {
    id: 'o-types-late', ch: 'types', skills: ['types.conv'], level: 2,
    q: 'Qu\'affiche ce code ? Comment obtenir 2,5 ?',
    code: String.raw`int a = 5, b = 2;
double r = a / b;
printf("%f\n", r);`,
    wrap: true, out: '2.000000\n',
    answer: `\`2.000000\`. \`a / b\` est calculé **d'abord**, entre deux \`int\` : division entière, 2. Ce n'est qu'ensuite que 2 est converti en \`double\` pour être rangé dans \`r\`. Pour obtenir 2,5, il faut qu'un des deux opérandes soit un \`double\` **avant** la division : \`(double) a / b\`.`,
    points: ['affiche 2.000000', 'la division entière est faite avant la conversion', 'convertir un opérande avant : (double) a / b']
  },
  {
    id: 'o-types-cast', ch: 'types', skills: ['types.conv'], level: 1,
    q: 'Qu\'est-ce qu\'un « cast », comme `(double) a` ? Donne un exemple d\'utilisation.',
    answer: `C'est une **conversion explicite** : on écrit le type voulu entre parenthèses devant une valeur. \`(double) a\` donne la valeur de \`a\` en \`double\`, sans changer la variable \`a\`. Exemple : \`(double) somme / n\` pour calculer une moyenne avec ses décimales, ou \`(int) 3.7\`, qui vaut 3.`,
    points: ['conversion explicite', 'type entre parenthèses devant la valeur', 'la variable elle-même ne change pas', 'exemple : moyenne avec (double) somme / n']
  },
  {
    id: 'o-types-hex', ch: 'types', skills: ['types.printf'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`printf("%x %X %d\n", 255, 255, 0x1F);`,
    wrap: true, out: 'ff FF 31\n',
    answer: `\`ff FF 31\`. \`%x\` affiche en **hexadécimal** (base 16), avec des minuscules : 255 = 15 × 16 + 15, soit \`ff\`. \`%X\` fait pareil en majuscules. Dans le code, le préfixe \`0x\` écrit un nombre en hexadécimal : \`0x1F\` = 16 + 15 = 31, affiché en décimal par \`%d\`.`,
    points: ['%x : hexadécimal en minuscules, ff', '%X : en majuscules, FF', '0x1F vaut 31']
  },
  {
    id: 'o-types-unsigned', ch: 'types', skills: ['types.sizes', 'types.vars'], level: 2,
    q: 'Quelle différence y a-t-il entre `int` et `unsigned int` ? Quelles valeurs peut contenir un `unsigned char` ?',
    answer: `\`unsigned\` veut dire **sans signe** : pas de nombres négatifs, mais une valeur maximale environ deux fois plus grande. Sur 4 octets, un \`int\` va d'environ moins 2,1 milliards à plus 2,1 milliards, un \`unsigned int\` de 0 à environ 4,3 milliards. Un \`unsigned char\` (8 bits) va de **0 à 255**, un \`char\` signé de −128 à 127. On affiche un \`unsigned int\` avec \`%u\`.`,
    points: ['unsigned : pas de valeurs négatives', 'valeur maximale environ deux fois plus grande', 'unsigned char : de 0 à 255', '%u pour l\'afficher']
  },
  {
    id: 'o-types-overflow', ch: 'types', skills: ['types.sizes'], level: 3,
    q: 'Un `int` fait 4 octets. Que se passe-t-il quand on ajoute 1 à la plus grande valeur qu\'il peut contenir ?',
    answer: `La plus grande valeur d'un \`int\` sur 4 octets (32 bits) est 2 147 483 647 (\`INT_MAX\`, dans \`limits.h\`). Lui ajouter 1 est un **dépassement de capacité** (*overflow*) : pour un \`int\`, c'est un comportement indéfini ; en pratique, on obtient souvent la plus petite valeur, −2 147 483 648 : le nombre « fait le tour ». Le C ne prévient pas : il faut choisir un type assez grand (\`long\`) ou tester avant.`,
    points: ['plus grande valeur : environ 2,1 milliards (INT_MAX)', 'dépassement de capacité', 'en pratique on repasse au négatif', 'aucune erreur signalée : choisir un type plus grand']
  },
  {
    id: 'o-types-m32', ch: 'types', skills: ['types.sizes', 'env.compile'], level: 3,
    q: 'Au TP, on recompile le programme des tailles avec `-m32`. Quelles tailles changent par rapport au 64 bits, et lesquelles restent les mêmes ?',
    answer: `Le \`long\` passe de 8 à **4** octets, et les **pointeurs** aussi (une adresse 32 bits), comme \`size_t\`. \`char\` (1), \`short\` (2), \`int\` (4), \`float\` (4) et \`double\` (8) ne changent pas. Les tailles dépendent donc de la machine cible : d'où l'intérêt de \`sizeof\` plutôt que des nombres écrits en dur.`,
    points: ['long : 8 octets en 64 bits, 4 avec -m32', 'pointeurs : 8 puis 4 octets', 'char, int, double ne changent pas', 'les tailles dépendent de la machine : sizeof']
  },
  {
    id: 'o-types-lf', ch: 'types', skills: ['types.printf', 'fn.scanf'], level: 2,
    q: 'Pourquoi lit-on un `double` avec `scanf("%lf", &d)`, alors qu\'on l\'affiche avec `printf("%f", d)` ?',
    answer: `\`scanf\` reçoit une **adresse** et doit savoir exactement combien d'octets écrire : \`%f\` est pour un \`float\` (4 octets), \`%lf\` pour un \`double\` (8 octets). Avec \`%f\` sur un \`double\`, la valeur lue est fausse. \`printf\`, lui, reçoit une **valeur**, et un \`float\` passé à \`printf\` est automatiquement converti en \`double\` : \`%f\` sert pour les deux.`,
    points: ['scanf écrit à une adresse : le type doit être exact', '%lf pour un double, %f pour un float', 'printf reçoit une valeur, un float y devient un double', 'donc %f suffit dans printf']
  }
]);

/* ---------- chapitre 3 : opérateurs, conditions, fonctions ---------- */
add([
  {
    id: 'o-fn-eq', ch: 'fonctions', skills: ['fn.ops', 'fn.if'], level: 2,
    q: 'Quelle est la différence entre `=` et `==` ? Que se passe-t-il si on écrit `if (x = 0)` ?',
    answer: `\`=\` est l'**affectation** (on range une valeur dans une variable), \`==\` est la **comparaison** (vaut 1 si égal, 0 sinon). \`if (x = 0)\` range 0 dans \`x\` puis teste la valeur de l'affectation, 0, donc **faux** : le bloc n'est jamais exécuté et \`x\` est écrasé. gcc \`-Wall\` avertit (*suggest parentheses*).`,
    points: ['= affecte', '== compare', 'if (x = 0) met x à 0', 'la condition vaut 0 : toujours fausse']
  },
  {
    id: 'o-fn-truth', ch: 'fonctions', skills: ['fn.ops'], level: 1,
    q: 'En C, qu\'est-ce qui est « vrai » et qu\'est-ce qui est « faux » dans une condition ? Que vaut l\'expression `3 > 2` ?',
    answer: `**0 est faux**, toute autre valeur est vraie. Une comparaison vaut **1** si elle est vraie, **0** sinon : \`3 > 2\` vaut 1 (un \`int\`).`,
    points: ['0 = faux', 'toute valeur non nulle = vrai', '3 > 2 vaut 1']
  },
  {
    id: 'o-fn-scanf', ch: 'fonctions', skills: ['fn.scanf'], level: 1,
    q: 'Pourquoi écrit-on `scanf("%d", &n)` avec un `&` devant `n`, alors que `printf("%d", n)` n\'en a pas ?',
    answer: `\`&n\` est l'**adresse** de \`n\`. \`scanf\` doit **écrire** dans \`n\`, il a donc besoin de savoir où elle se trouve. En C, les paramètres sont passés **par valeur** : \`printf\` reçoit une copie de la valeur de \`n\`, ce qui suffit pour l'afficher. Sans \`&\`, \`scanf\` prendrait la valeur de \`n\` pour une adresse et écrirait n'importe où (plantage).`,
    points: ['& donne l\'adresse de la variable', 'scanf modifie n, il lui faut son adresse', 'printf n\'a besoin que de la valeur (copie)']
  },
  {
    id: 'o-fn-proto', ch: 'fonctions', skills: ['fn.functions'], level: 1,
    q: 'Écris l\'en-tête d\'une fonction `moyenne` qui reçoit deux entiers et renvoie leur moyenne en nombre à virgule. Explique chaque mot.',
    answer: `\`double moyenne(int a, int b)\` : \`double\` est le **type de retour**, \`moyenne\` le **nom**, et entre parenthèses les **paramètres** avec leur type et leur nom. Dans le corps : \`return (a + b) / 2.0;\` (avec \`2.0\` pour éviter la division entière). Le prototype seul, placé avant \`main\`, se termine par un point-virgule.`,
    points: ['type de retour double', 'nom moyenne', 'deux paramètres int avec leur nom', 'division par 2.0 pour éviter la division entière (bonus)']
  },
  {
    id: 'o-fn-value', ch: 'fonctions', skills: ['fn.functions', 'fn.scope'], level: 2,
    q: 'Qu\'affiche ce programme, et pourquoi ?',
    code: String.raw`void doubler(int x)
{
    x = x * 2;
}

int main(void)
{
    int n = 5;
    doubler(n);
    printf("%d\n", n);
    return 0;
}`,
    out: '5\n',
    answer: `Il affiche **5**. Passage **par valeur** : \`x\` est une **copie** locale de \`n\` ; doubler \`x\` ne change pas \`n\`. Pour modifier \`n\`, on peut renvoyer le résultat (\`int doubler(int x) { return x * 2; }\` et \`n = doubler(n);\`) ou passer son adresse (pointeurs).`,
    points: ['affiche 5', 'passage par valeur : x est une copie de n', 'solution : renvoyer la valeur ou passer l\'adresse']
  },
  {
    id: 'o-fn-switch', ch: 'fonctions', skills: ['fn.if'], level: 2,
    q: 'Dans un `switch`, à quoi sert `break` ? Que se passe-t-il si on l\'oublie ?',
    answer: `\`break\` **sort du switch**. Sans lui, l'exécution **continue dans les case suivants** (on dit qu'elle « tombe » dans le cas suivant), jusqu'au prochain \`break\` ou la fin du \`switch\` : on exécute le code de plusieurs cas.`,
    points: ['break sort du switch', 'sans break, on continue dans les case suivants']
  },
  {
    id: 'o-fn-incr', ch: 'fonctions', skills: ['fn.ops'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int i = 5;
int a = i++;
int b = ++i;
printf("%d %d %d\n", a, b, i);`,
    wrap: true, out: '5 7 7\n',
    answer: `\`5 7 7\`. \`i++\` (post-incrémentation) donne l'**ancienne** valeur, 5, puis fait passer \`i\` à 6. \`++i\` (pré-incrémentation) fait d'abord passer \`i\` à 7, puis donne la **nouvelle** valeur, 7. Seuls sur une ligne (\`i++;\`), les deux font la même chose.`,
    points: ['a vaut 5 : i++ donne l\'ancienne valeur', 'b vaut 7 : ++i incrémente d\'abord', 'i vaut 7 à la fin']
  },
  {
    id: 'o-fn-prio', ch: 'fonctions', skills: ['fn.ops'], level: 1,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`printf("%d %d %d\n", 2 + 3 * 4, (2 + 3) * 4, 17 % 5 * 2);`,
    wrap: true, out: '14 20 4\n',
    answer: `\`14 20 4\`. \`*\`, \`/\` et \`%\` passent **avant** \`+\` et \`-\` : 2 + 12 = 14. Les parenthèses imposent l'ordre : 5 × 4 = 20. \`%\` et \`*\` ont la même priorité et se calculent de **gauche à droite** : 17 % 5 = 2, puis 2 × 2 = 4.`,
    points: ['14 : la multiplication passe avant l\'addition', '20 : les parenthèses d\'abord', '4 : % puis *, de gauche à droite']
  },
  {
    id: 'o-fn-and', ch: 'fonctions', skills: ['fn.ops', 'fn.if'], level: 3,
    q: 'Pourquoi la condition `if (n != 0 && 100 / n > 5)` ne plante-t-elle jamais, alors que `if (100 / n > 5 && n != 0)` peut planter ?',
    answer: `\`&&\` évalue de **gauche à droite** et **s'arrête dès que le résultat est connu** (évaluation paresseuse) : si \`n != 0\` est faux, le tout est faux et \`100 / n\` n'est **pas calculé**. Dans l'autre ordre, la division par zéro est faite d'abord : plantage (*Floating point exception*). De même, \`||\` s'arrête dès qu'un côté est vrai.`,
    points: ['&& évalue de gauche à droite', 'il s\'arrête dès que le résultat est connu', 'la division n\'est pas faite si n vaut 0', 'dans l\'autre ordre : division par zéro']
  },
  {
    id: 'o-fn-even', ch: 'fonctions', skills: ['fn.ops', 'fn.if'], level: 1,
    q: 'Comment tester si un entier `n` est pair ? Et s\'il est multiple de 3 ?',
    answer: `Avec le **reste** de la division : \`if (n % 2 == 0)\` (le reste de la division par 2 est nul : \`n\` est pair), et \`if (n % 3 == 0)\` pour un multiple de 3. Attention au double égal \`==\` pour comparer.`,
    points: ['n % 2 == 0 : pair', 'n % 3 == 0 : multiple de 3', '% donne le reste', '== pour comparer']
  },
  {
    id: 'o-fn-elseif', ch: 'fonctions', skills: ['fn.if'], level: 2,
    q: 'Qu\'affiche ce code ? Qu\'est-ce qui ne va pas ?',
    code: String.raw`int note = 16;
if (note >= 10)
    printf("admis\n");
else if (note >= 14)
    printf("mention bien\n");`,
    wrap: true, out: 'admis\n',
    answer: `Seulement \`admis\`. Dans une chaîne \`if\` / \`else if\`, on s'arrête au **premier test vrai** : \`note >= 10\` est vrai, donc le \`else if\` n'est jamais regardé, et « mention bien » ne peut jamais s'afficher. Il faut tester le cas le plus **restrictif d'abord** : \`note >= 14\` avant \`note >= 10\`.`,
    points: ['affiche seulement admis', 'on s\'arrête au premier test vrai', 'le else if n\'est jamais atteint', 'tester le cas le plus restrictif d\'abord']
  },
  {
    id: 'o-fn-void', ch: 'fonctions', skills: ['fn.functions'], level: 1,
    q: 'Que veut dire `void` dans `void afficher(int n)`, et dans `int main(void)` ?',
    answer: `Devant le nom, comme type de retour, \`void\` veut dire que la fonction **ne renvoie rien** : on y écrit \`return;\` ou rien du tout, et on ne peut pas utiliser son résultat. Entre les parenthèses, \`void\` veut dire que la fonction **ne prend aucun paramètre**.`,
    points: ['void en retour : la fonction ne renvoie rien', 'void entre parenthèses : aucun paramètre']
  },
  {
    id: 'o-fn-return', ch: 'fonctions', skills: ['fn.functions'], level: 2,
    q: 'Que fait `return` dans une fonction ? Que se passe-t-il si une fonction `int` peut se terminer sans `return` ?',
    answer: `\`return valeur;\` **termine immédiatement** la fonction et renvoie la valeur à l'appelant : ce qui suit dans la fonction n'est pas exécuté. Si une fonction qui doit renvoyer un \`int\` peut arriver à son accolade fermante sans \`return\`, la valeur récupérée est **indéterminée** ; gcc \`-Wall\` avertit : *control reaches end of non-void function*. Il faut un \`return\` sur **tous les chemins**.`,
    points: ['return termine la fonction tout de suite', 'renvoie la valeur à l\'appelant', 'sans return : valeur indéterminée, avertissement de gcc', 'un return sur tous les chemins']
  },
  {
    id: 'o-fn-order', ch: 'fonctions', skills: ['fn.functions', 'mod.proto'], level: 2,
    q: 'La fonction `carre` est écrite **après** `main`, qui l\'appelle. gcc avertit : *implicit declaration of function \'carre\'*. Pourquoi, et comment corriger ?',
    answer: `gcc lit le fichier **de haut en bas** : quand il arrive à l'appel dans \`main\`, il ne connaît pas encore \`carre\` (ni ses paramètres ni son type de retour). Correction : mettre son **prototype** avant \`main\`, par exemple \`int carre(int x);\` (l'en-tête suivi d'un point-virgule), ou déplacer la fonction au-dessus de \`main\`.`,
    points: ['gcc lit le fichier de haut en bas', 'à l\'appel, la fonction n\'est pas encore connue', 'ajouter le prototype avant main', 'ou écrire la fonction avant main']
  },
  {
    id: 'o-fn-block', ch: 'fonctions', skills: ['fn.scope'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int x = 1;
if (x > 0) {
    int x = 5;
    printf("%d ", x);
}
printf("%d\n", x);`,
    wrap: true, out: '5 1\n',
    answer: `\`5 1\`. Le \`int x = 5;\` dans les accolades déclare une **nouvelle** variable, qui n'existe que dans ce bloc et **masque** le \`x\` extérieur. À la sortie du bloc, elle disparaît, et on retrouve le premier \`x\`, qui vaut toujours 1.`,
    points: ['affiche 5 puis 1', 'int x dans le bloc crée une nouvelle variable', 'elle masque le x extérieur', 'elle disparaît à la fin du bloc']
  },
  {
    id: 'o-fn-fall', ch: 'fonctions', skills: ['fn.if'], level: 3,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int n = 2;
switch (n) {
case 1:
    printf("un ");
case 2:
    printf("deux ");
case 3:
    printf("trois ");
    break;
default:
    printf("autre ");
}
printf("\n");`,
    wrap: true, out: 'deux trois \n',
    answer: `\`deux trois\`. On saute directement au \`case 2\` ; comme il n'a pas de \`break\`, l'exécution **continue** dans le \`case 3\`, puis s'arrête au \`break\`. Le \`default\` n'est pas exécuté.`,
    points: ['on entre au case 2', 'sans break, on continue dans le case 3', 'le break arrête avant default', 'affiche deux trois']
  },
  {
    id: 'o-fn-scanfret', ch: 'fonctions', skills: ['fn.scanf'], level: 2,
    q: 'On exécute `int n = 0; int r = scanf("%d", &n);` et l\'utilisateur tape `abc`. Que valent `r` et `n` ?',
    answer: `\`r\` vaut **0** : \`scanf\` renvoie le **nombre de valeurs lues**, et \`abc\` n'est pas un entier. \`n\` **n'a pas changé** : il vaut toujours 0. Le texte \`abc\` reste dans le tampon d'entrée. C'est pour ça qu'on vérifie \`if (scanf("%d", &n) != 1)\` avant d'utiliser \`n\`.`,
    points: ['r vaut 0 : aucune valeur lue', 'scanf renvoie le nombre de valeurs lues', 'n n\'est pas modifié', 'tester le retour de scanf']
  }
]);

/* ---------- chapitre 4 : boucles ---------- */
add([
  {
    id: 'o-loops-for', ch: 'boucles', skills: ['loops.for'], level: 1,
    q: 'Explique les trois parties de `for (int i = 0; i < 10; i++)`. Combien de fois la boucle tourne-t-elle ?',
    answer: `1. \`int i = 0\` : l'**initialisation**, faite une seule fois au début ;
2. \`i < 10\` : la **condition**, testée **avant** chaque tour : on continue tant qu'elle est vraie ;
3. \`i++\` : l'**incrément**, fait **après** chaque tour.

La boucle tourne **10 fois**, pour \`i\` de 0 à 9.`,
    points: ['initialisation faite une fois', 'condition testée avant chaque tour', 'incrément après chaque tour', '10 tours, i de 0 à 9']
  },
  {
    id: 'o-loops-do', ch: 'boucles', skills: ['loops.for'], level: 2,
    q: 'Quelle est la différence entre une boucle `while` et une boucle `do ... while` ? Donne un cas où `do ... while` est pratique.',
    answer: `\`while\` teste la condition **avant** le corps : il peut ne jamais s'exécuter. \`do ... while\` la teste **après** : le corps s'exécute **au moins une fois**. Pratique pour redemander une saisie tant qu'elle est invalide (il faut lire au moins une fois). Attention au point-virgule final : \`do { ... } while (condition);\`.`,
    points: ['while teste avant (peut faire 0 tour)', 'do while teste après : au moins un tour', 'exemple : redemander une saisie invalide']
  },
  {
    id: 'o-loops-sum', ch: 'boucles', skills: ['loops.for'], level: 1,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int s = 0;
for (int i = 1; i <= 4; i++)
    s += i;
printf("%d\n", s);`,
    wrap: true, out: '10\n',
    answer: `**10** : \`s += i\` équivaut à \`s = s + i\`, et \`i\` prend les valeurs 1, 2, 3 et 4 (\`<=\` inclut 4), donc s = 1 + 2 + 3 + 4 = 10.`,
    points: ['affiche 10', 's += i ajoute i à s', 'i va de 1 à 4 inclus']
  },
  {
    id: 'o-loops-nested', ch: 'boucles', skills: ['loops.nested'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`for (int i = 0; i < 3; i++) {
    for (int j = 0; j <= i; j++)
        printf("*");
    printf("\n");
}`,
    wrap: true, out: '*\n**\n***\n',
    answer: `Trois lignes : \`*\`, puis \`**\`, puis \`***\`. Pour chaque valeur de \`i\`, la boucle intérieure est refaite en entier et fait \`i + 1\` tours, puis on passe à la ligne.`,
    points: ['trois lignes', '1, 2 puis 3 étoiles', 'la boucle intérieure est refaite à chaque tour de la boucle extérieure']
  },
  {
    id: 'o-loops-infinite', ch: 'boucles', skills: ['loops.for'], level: 2,
    q: 'Avec `i` valant 0 au départ, pourquoi cette boucle ne s\'arrête-t-elle jamais ? Comment la corriger ?',
    code: String.raw`while (i < 10)
    printf("%d\n", i);`,
    answer: `Rien ne modifie \`i\` dans le corps de la boucle : la condition \`i < 10\` reste toujours vraie, c'est une **boucle infinie**. Correction : ajouter \`i++\` dans le corps, avec des accolades : \`while (i < 10) { printf("%d\\n", i); i++; }\`.`,
    points: ['i n\'est jamais modifié', 'la condition reste vraie : boucle infinie', 'ajouter i++ dans le corps, avec des accolades']
  },
  {
    id: 'o-loops-break', ch: 'boucles', skills: ['loops.for'], level: 2,
    q: 'Que font `break` et `continue` dans une boucle ?',
    answer: `\`break\` **sort immédiatement** de la boucle (la plus proche). \`continue\` **passe directement au tour suivant** en sautant la fin du corps ; dans un \`for\`, l'incrément est quand même exécuté.`,
    points: ['break sort de la boucle', 'continue passe au tour suivant', 'dans un for, l\'incrément est exécuté après continue']
  },
  {
    id: 'o-loops-even', ch: 'boucles', skills: ['loops.for'], level: 2,
    q: 'Sujet d\'examen : afficher tous les nombres pairs de 0 à 100, **sans utiliser `if`**. Comment fais-tu ?',
    answer: `On avance **de 2 en 2** à partir de 0 : \`for (int i = 0; i <= 100; i += 2) printf("%d\\n", i);\`. Pas besoin de tester la parité. Attention au \`<=\` pour inclure 100.`,
    points: ['partir de 0', 'avancer de 2 en 2 avec i += 2', 'condition i <= 100 pour inclure 100']
  },
  {
    id: 'o-loops-digits', ch: 'boucles', skills: ['loops.for', 'fn.ops'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int n = 1234, s = 0;
while (n > 0) {
    s += n % 10;
    n /= 10;
}
printf("%d\n", s);`,
    wrap: true, out: '10\n',
    answer: `**10**, la **somme des chiffres** de 1234. À chaque tour, \`n % 10\` donne le dernier chiffre (4, puis 3, 2, 1), qu'on ajoute à \`s\`, et \`n /= 10\` l'enlève (division entière : 1234, 123, 12, 1, puis 0, et la boucle s'arrête).`,
    points: ['affiche 10', 'n % 10 donne le dernier chiffre', 'n /= 10 enlève le dernier chiffre', 'on s\'arrête quand n vaut 0']
  },
  {
    id: 'o-loops-semi', ch: 'boucles', skills: ['loops.for'], level: 3,
    q: 'Qu\'affiche ce code ? Où est le piège ?',
    code: String.raw`int i;
for (i = 0; i < 5; i++);
    printf("%d\n", i);`,
    wrap: true, out: '5\n',
    answer: `Il affiche **5**, une seule fois. Le **point-virgule** juste après la parenthèse du \`for\` est une instruction vide : c'est lui, le corps de la boucle. La boucle tourne 5 fois sans rien faire, puis le \`printf\`, qui n'en fait pas partie malgré l'indentation, s'exécute une fois avec \`i\` valant 5.`,
    points: ['affiche 5, une seule fois', 'le ; après le for est le corps de la boucle', 'le printf n\'est pas dans la boucle', 'l\'indentation ne compte pas en C']
  },
  {
    id: 'o-loops-count', ch: 'boucles', skills: ['loops.for'], level: 1,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`for (int i = 10; i > 0; i -= 3)
    printf("%d ", i);
printf("\n");`,
    wrap: true, out: '10 7 4 1 \n',
    answer: `\`10 7 4 1\`. \`i\` part de 10 et diminue de 3 à chaque tour ; après 1, \`i\` vaut −2 et la condition \`i > 0\` est fausse : la boucle a fait 4 tours.`,
    points: ['10 7 4 1', 'i diminue de 3', 'arrêt quand i devient négatif (−2)']
  },
  {
    id: 'o-loops-choose', ch: 'boucles', skills: ['loops.for'], level: 1,
    q: 'Quand préfère-t-on une boucle `for`, et quand une boucle `while` ?',
    answer: `\`for\` quand on connaît le **nombre de tours** à l'avance, ou qu'on parcourt un intervalle (les cases d'un tableau, les nombres de 1 à n) : initialisation, condition et incrément sont regroupés sur une ligne. \`while\` quand on répète **tant qu'une condition** est vraie sans savoir combien de fois : lire jusqu'à la fin de l'entrée, redemander une saisie… Les deux peuvent toujours se réécrire l'une dans l'autre.`,
    points: ['for : nombre de tours connu, parcours d\'intervalle', 'while : tant qu\'une condition est vraie, nombre de tours inconnu', 'on peut toujours passer de l\'une à l\'autre']
  },
  {
    id: 'o-loops-break2', ch: 'boucles', skills: ['loops.nested'], level: 3,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`for (int i = 0; i < 3; i++) {
    for (int j = 0; j < 3; j++) {
        if (j == 1)
            break;
        printf("%d%d ", i, j);
    }
}
printf("\n");`,
    wrap: true, out: '00 10 20 \n',
    answer: `\`00 10 20\`. \`break\` ne sort que de la boucle **la plus proche**, celle sur \`j\` : pour chaque valeur de \`i\`, on affiche seulement le cas \`j = 0\`, puis \`j = 1\` déclenche le \`break\` et on passe au \`i\` suivant. La boucle sur \`i\` fait bien ses 3 tours.`,
    points: ['00 10 20', 'break ne sort que de la boucle intérieure', 'la boucle extérieure continue']
  },
  {
    id: 'o-loops-table', ch: 'boucles', skills: ['loops.nested', 'types.printf'], level: 2,
    q: 'Comment afficher la table de multiplication de 1 à 10, bien alignée en colonnes ?',
    answer: `Deux boucles imbriquées : \`for (int i = 1; i <= 10; i++)\` pour les lignes, et dedans \`for (int j = 1; j <= 10; j++) printf("%4d", i * j);\`. Après la boucle intérieure, \`printf("\\n");\` pour passer à la ligne. Le \`%4d\` réserve 4 caractères par nombre : les colonnes sont alignées.`,
    points: ['deux boucles imbriquées, lignes puis colonnes', 'afficher i * j', '%4d pour aligner', 'retour à la ligne après la boucle intérieure']
  },
  {
    id: 'o-loops-validate', ch: 'boucles', skills: ['loops.for', 'fn.scanf'], level: 2,
    q: 'Écris une boucle qui redemande un nombre entre 1 et 10 tant que la saisie n\'est pas dans cet intervalle.',
    answer: `\`\`\`c
int n;
do {
    printf("Un nombre entre 1 et 10 : ");
    scanf("%d", &n);
} while (n < 1 || n > 10);
\`\`\`
Un \`do ... while\`, car il faut lire **au moins une fois**. La condition dit quand **recommencer** : \`n < 1 || n > 10\` (hors de l'intervalle), avec un « ou ».`,
    points: ['do ... while : au moins une lecture', 'scanf avec &n dans la boucle', 'condition pour recommencer : n < 1 || n > 10', 'point-virgule après le while']
  },
  {
    id: 'o-loops-fact', ch: 'boucles', skills: ['loops.for'], level: 2,
    q: 'Comment calculer la factorielle de `n`, c\'est-à-dire le produit des entiers de 1 à `n`, avec une boucle ? Avec quelle valeur initialiser le résultat ?',
    answer: `\`long f = 1; for (int i = 2; i <= n; i++) f *= i;\`. On initialise à **1**, l'élément neutre de la multiplication : avec 0, le produit resterait 0. On prend un \`long\`, car la factorielle grandit très vite (celle de 13 dépasse déjà la capacité d'un \`int\`).`,
    points: ['résultat initialisé à 1', 'pas 0 : le produit resterait nul', 'boucle jusqu\'à n inclus en multipliant', 'type long car le résultat grandit vite']
  }
]);

/* ---------- chapitre 5 : tableaux ---------- */
add([
  {
    id: 'o-arr-index', ch: 'tableaux', skills: ['arr.basics'], level: 1,
    q: 'On déclare `int t[5];`. Quels sont les indices valides ? Que se passe-t-il si on écrit `t[5] = 1;` ?',
    answer: `Les indices vont de **0 à 4**. \`t[5]\` est **hors du tableau** : le C ne vérifie pas les indices, on écrit dans la mémoire voisine (une autre variable…). C'est un comportement indéfini : résultat faux, plantage, ou rien de visible. gcc ne dit souvent rien ; valgrind ou \`-fsanitize=address\` peuvent le détecter.`,
    points: ['indices de 0 à 4', 't[5] est hors du tableau', 'le C ne vérifie pas les indices', 'comportement indéfini (écrasement, plantage)']
  },
  {
    id: 'o-arr-size', ch: 'tableaux', skills: ['arr.basics', 'ptr.arith'], level: 2,
    q: 'Pourquoi passe-t-on presque toujours la taille d\'un tableau en paramètre, comme dans `void afficher(int t[], int n)` ?',
    answer: `Un tableau passé à une fonction est transmis comme l'**adresse de son premier élément** : la fonction ne connaît pas sa taille. Dans la fonction, \`sizeof(t)\` donne la taille d'un pointeur (8 octets), pas celle du tableau. Il faut donc passer le nombre d'éléments \`n\`.`,
    points: ['le tableau est passé comme l\'adresse de son premier élément', 'la fonction ne connaît pas la taille', 'sizeof(t) dans la fonction donne la taille d\'un pointeur', 'donc on passe n']
  },
  {
    id: 'o-arr-max', ch: 'tableaux', skills: ['arr.algo'], level: 2,
    q: 'Décris l\'algorithme qui trouve le plus grand élément d\'un tableau `t` de `n` entiers. Avec quelle valeur initialiser le maximum ?',
    answer: `On initialise \`max = t[0]\` (pas 0 : si toutes les valeurs sont négatives, 0 serait faux). On parcourt les autres cases, \`i\` de 1 à \`n - 1\` ; si \`t[i] > max\`, on fait \`max = t[i]\`. À la fin, \`max\` est le plus grand élément.`,
    points: ['max initialisé à t[0]', 'pas 0, à cause des valeurs négatives', 'parcours des autres cases', 'si t[i] > max, max = t[i]']
  },
  {
    id: 'o-arr-init', ch: 'tableaux', skills: ['arr.basics'], level: 1,
    q: 'Que contient le tableau après `int t[5] = {1, 2};` ?',
    answer: `\`{1, 2, 0, 0, 0}\` : quand il y a un initialiseur, les cases non précisées sont mises à **0**. (Sans initialiseur, \`int t[5];\` dans une fonction contient des valeurs indéterminées.)`,
    points: ['1, 2 puis trois 0', 'les cases non précisées valent 0', 'sans initialiseur : valeurs indéterminées']
  },
  {
    id: 'o-arr-2d', ch: 'tableaux', skills: ['arr.2d', 'loops.nested'], level: 2,
    q: 'Comment déclarer un tableau de 3 lignes et 4 colonnes d\'entiers, et comment le parcourir en entier ?',
    answer: `\`int m[3][4];\` On le parcourt avec **deux boucles imbriquées** : \`for (int i = 0; i < 3; i++)\` pour les lignes, et dedans \`for (int j = 0; j < 4; j++)\` pour les colonnes ; la case est \`m[i][j]\` (ligne d'abord, colonne ensuite). En mémoire, les lignes sont rangées les unes à la suite des autres.`,
    points: ['int m[3][4]', 'm[i][j] : ligne puis colonne', 'deux boucles imbriquées']
  },
  {
    id: 'o-arr-sort', ch: 'tableaux', skills: ['arr.algo'], level: 3,
    q: 'Explique le principe du tri par sélection.',
    answer: `Pour chaque position \`i\` de 0 à \`n - 2\` : on cherche l'indice \`imin\` du **plus petit** élément parmi \`t[i]\` … \`t[n-1]\`, puis on **échange** \`t[i]\` et \`t[imin]\` (avec une variable temporaire). Après le tour \`i\`, les \`i + 1\` premières cases sont triées et définitives. Deux boucles imbriquées, de l'ordre de n² comparaisons.`,
    points: ['chercher le plus petit élément de la partie non triée', 'l\'échanger avec la case i (variable temporaire)', 'recommencer pour la case suivante', 'deux boucles imbriquées']
  },
  {
    id: 'o-arr-avg', ch: 'tableaux', skills: ['arr.basics', 'arr.algo'], level: 1,
    q: 'Comment calculer la moyenne des `n` entiers d\'un tableau `t` ?',
    answer: `On additionne les cases dans une variable initialisée à 0 : \`int somme = 0; for (int i = 0; i < n; i++) somme += t[i];\`. Puis on divise **en réel** : \`double moy = (double) somme / n;\`, sinon \`somme / n\` serait une division entière.`,
    points: ['somme initialisée à 0', 'boucle de 0 à n − 1', 'division en réel avec (double)']
  },
  {
    id: 'o-arr-search', ch: 'tableaux', skills: ['arr.algo'], level: 2,
    q: 'Écris une fonction qui renvoie l\'indice de la première case de `t` égale à `x`, ou −1 si `x` n\'est pas dans le tableau.',
    answer: `\`\`\`c
int chercher(int t[], int n, int x)
{
    for (int i = 0; i < n; i++)
        if (t[i] == x)
            return i;
    return -1;
}
\`\`\`
Le \`return i\` arrête la recherche dès qu'on trouve. Le \`return -1\` est **après** la boucle : on ne peut conclure que l'élément est absent qu'après avoir tout parcouru.`,
    points: ['parcours de 0 à n − 1', 'return i dès que t[i] == x', 'return -1 après la boucle seulement']
  },
  {
    id: 'o-arr-sizeof', ch: 'tableaux', skills: ['arr.basics', 'types.sizes'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int my_tab[] = {8, -5, 12, 7};
printf("%zu %zu\n", sizeof(my_tab), sizeof(my_tab) / sizeof(my_tab[0]));`,
    wrap: true, out: '16 4\n',
    answer: `\`16 4\`. Le tableau a 4 cases (la taille est déduite de l'initialiseur), de 4 octets chacune : \`sizeof(my_tab)\` vaut 16 octets. Diviser par la taille d'une case donne le **nombre d'éléments**, 4. Ça ne marche que là où le tableau est déclaré, pas dans une fonction qui le reçoit en paramètre.`,
    points: ['16 : 4 cases de 4 octets', '4 : nombre d\'éléments', 'sizeof(t) / sizeof(t[0])', 'ne marche pas sur un paramètre de fonction']
  },
  {
    id: 'o-arr-reverse', ch: 'tableaux', skills: ['arr.algo'], level: 2,
    q: 'Comment inverser l\'ordre des `n` cases d\'un tableau, sur place ? Jusqu\'où va la boucle ?',
    answer: `On échange \`t[i]\` et \`t[n - 1 - i]\` (la case symétrique), avec une variable temporaire, pour \`i\` allant de 0 à \`n / 2\` exclu. Si on allait jusqu'à \`n\`, chaque paire serait échangée **deux fois** et le tableau reviendrait à son état de départ.`,
    points: ['échanger t[i] et t[n - 1 - i]', 'variable temporaire', 's\'arrêter à la moitié (i < n / 2)', 'sinon on ré-échange tout']
  },
  {
    id: 'o-arr-assign', ch: 'tableaux', skills: ['arr.basics'], level: 2,
    q: 'On a `int a[5], b[5];`. Peut-on écrire `b = a;` pour copier le tableau ? Et `if (a == b)` pour les comparer ?',
    answer: `\`b = a;\` est une **erreur de compilation** : un tableau n'est pas affectable. Il faut copier **case par case** avec une boucle (\`b[i] = a[i]\`). \`a == b\` compile, mais compare les **adresses** des deux tableaux : c'est toujours faux. Pour comparer le contenu, il faut aussi une boucle.`,
    points: ['b = a ne compile pas', 'copier case par case avec une boucle', 'a == b compare les adresses', 'comparer case par case']
  },
  {
    id: 'o-arr-cumul', ch: 'tableaux', skills: ['arr.basics'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int t[5] = {3, 1, 4, 1, 5};
for (int i = 1; i < 5; i++)
    t[i] = t[i] + t[i - 1];
printf("%d %d\n", t[2], t[4]);`,
    wrap: true, out: '8 14\n',
    answer: `\`8 14\`. Chaque case reçoit sa valeur plus celle de la case précédente, **déjà modifiée** : le tableau devient 3, 4, 8, 9, 14 (les sommes cumulées). \`t[2]\` vaut 8 et \`t[4]\` vaut 14.`,
    points: ['la case précédente est déjà modifiée', 'le tableau devient 3 4 8 9 14', 'affiche 8 14']
  },
  {
    id: 'o-arr-param', ch: 'tableaux', skills: ['arr.basics', 'ptr.arith'], level: 2,
    q: 'Une fonction `void raz(int t[], int n)` met toutes les cases de `t` à 0. Après `raz(notes, 5);`, le tableau `notes` du `main` est-il modifié ? Pourquoi, alors qu\'un `int` passé en paramètre ne l\'est pas ?',
    answer: `**Oui**, il est modifié. La fonction ne reçoit pas une copie du tableau, mais l'**adresse de sa première case** : \`t[i]\` désigne donc directement les cases de \`notes\`. Pour un \`int\`, c'est la **valeur** qui est copiée, et la fonction travaille sur sa copie.`,
    points: ['oui, notes est modifié', 'la fonction reçoit l\'adresse de la première case', 'pas de copie du tableau', 'un int est copié, lui']
  },
  {
    id: 'o-arr-offby1', ch: 'tableaux', skills: ['arr.basics', 'alloc.errors'], level: 2,
    q: 'Quel est le problème dans ce code ?',
    code: String.raw`int t[10];
for (int i = 0; i <= 10; i++)
    t[i] = 0;`,
    answer: `Avec \`<=\`, le dernier tour utilise \`i = 10\` : \`t[10]\` est **hors du tableau** (indices 0 à 9). On écrase la mémoire juste après le tableau, sans message d'erreur. Il faut \`i < 10\`. C'est l'erreur « de un » la plus classique.`,
    points: ['i va jusqu\'à 10', 't[10] est hors du tableau', 'il faut i < 10']
  },
  {
    id: 'o-arr-2dparam', ch: 'tableaux', skills: ['arr.2d'], level: 3,
    q: 'Comment écrire le paramètre d\'une fonction qui reçoit un tableau `int m[3][4]` ? Peut-on écrire `int m[][]` ?',
    answer: `\`void afficher(int m[3][4])\`, ou \`void afficher(int m[][4], int lignes)\`. **Seule la première dimension peut être omise** : \`int m[][]\` est refusé. Le compilateur a besoin du **nombre de colonnes** pour savoir où se trouve \`m[i][j]\` : les lignes sont rangées à la suite, donc la case est à \`i × 4 + j\` cases du début.`,
    points: ['int m[][4] ou int m[3][4]', 'seule la première dimension peut manquer', 'le nombre de colonnes sert à calculer la position de m[i][j]']
  }
]);

/* ---------- chapitre 6 : chaînes ---------- */
add([
  {
    id: 'o-str-zero', ch: 'chaines', skills: ['str.basics'], level: 1,
    q: 'Qu\'est-ce que le caractère `\'\\0\'`, et à quoi sert-il dans une chaîne ?',
    answer: `C'est le caractère de **code 0**. Il marque la **fin d'une chaîne** : \`printf("%s")\`, \`strlen\` et les autres fonctions s'arrêtent dessus. Il occupe une case : \`"abc"\` prend **4** octets.`,
    points: ['caractère de code 0', 'marque la fin de la chaîne', 'les fonctions s\'arrêtent dessus', 'il prend une case de plus']
  },
  {
    id: 'o-str-strlen', ch: 'chaines', skills: ['str.basics', 'str.lib'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`char s[20] = "Bonjour";
printf("%zu %zu\n", strlen(s), sizeof(s));`,
    wrap: true, out: '7 20\n',
    answer: `\`7 20\`. \`strlen\` compte les caractères **avant** le \`'\\0'\` (7 lettres) ; \`sizeof\` donne la taille du **tableau** réservé : 20 octets.`,
    points: ['7 : strlen compte les caractères sans le \\0', '20 : sizeof donne la taille du tableau']
  },
  {
    id: 'o-str-cmp', ch: 'chaines', skills: ['str.lib'], level: 2,
    q: 'Pourquoi ne peut-on pas comparer deux chaînes avec `==` ? Que faut-il utiliser ?',
    answer: `\`==\` compare les **adresses** des deux chaînes, pas leur contenu. Il faut \`strcmp(a, b)\` (de \`string.h\`), qui renvoie **0** si elles sont identiques, un nombre négatif si \`a\` vient avant \`b\`, positif sinon.`,
    points: ['== compare les adresses', 'strcmp compare le contenu', 'strcmp renvoie 0 si les chaînes sont égales']
  },
  {
    id: 'o-str-ascii', ch: 'chaines', skills: ['str.char'], level: 1,
    q: 'Comment savoir si un caractère `c` est une lettre minuscule, et comment le mettre en majuscule sans fonction de bibliothèque ?',
    answer: `Test : \`c >= 'a' && c <= 'z'\`. Majuscule : \`c - 'a' + 'A'\` (ou \`c - 32\`), car les lettres se suivent dans la table **ASCII** et un caractère est un petit entier.`,
    points: ['test entre \'a\' et \'z\'', 'c - \'a\' + \'A\'', 'les lettres se suivent dans la table ASCII']
  },
  {
    id: 'o-str-argv', ch: 'chaines', skills: ['str.argv'], level: 2,
    q: 'On lance `./prog bonjour 42`. Que valent `argc`, `argv[0]`, `argv[1]` et `argv[2]` ? Comment obtenir le nombre 42 ?',
    answer: `\`argc\` vaut **3** (le nom du programme compte). \`argv[0]\` = \`"./prog"\`, \`argv[1]\` = \`"bonjour"\`, \`argv[2]\` = \`"42"\` : ce sont toutes des **chaînes**. Pour avoir l'entier : \`atoi(argv[2])\` (ou \`strtol\`), de \`stdlib.h\`.`,
    points: ['argc vaut 3', 'argv[0] est le nom du programme', 'les arguments sont des chaînes', 'atoi pour convertir en entier']
  },
  {
    id: 'o-str-copy', ch: 'chaines', skills: ['str.lib', 'str.basics'], level: 2,
    q: 'Pourquoi `char s[10]; s = "salut";` ne compile-t-il pas ? Comment copier une chaîne ?',
    answer: `Un tableau **n'est pas affectable** : son nom désigne une zone fixe. On copie avec \`strcpy(s, "salut");\`, en vérifiant que la destination est assez grande (6 octets avec le \`'\\0'\`). L'initialisation à la déclaration, \`char s[10] = "salut";\`, est permise.`,
    points: ['on ne peut pas affecter un tableau', 'strcpy copie la chaîne', 'la destination doit être assez grande, \\0 compris']
  },
  {
    id: 'o-str-walk', ch: 'chaines', skills: ['str.basics'], level: 1,
    q: 'Comment parcourir une chaîne `s` caractère par caractère, sans connaître sa longueur ?',
    answer: `On avance jusqu'au caractère de fin : \`for (int i = 0; s[i] != '\\0'; i++) { ... }\`, et \`s[i]\` est le caractère courant. Le \`'\\0'\` marque la fin : on n'a pas besoin de \`strlen\`.`,
    points: ['boucle sur i à partir de 0', 'condition s[i] != \'\\0\'', 's[i] est le caractère courant']
  },
  {
    id: 'o-str-mylen', ch: 'chaines', skills: ['str.basics'], level: 2,
    q: 'Écris ta propre version de `strlen`.',
    answer: `\`\`\`c
int longueur(char s[])
{
    int n = 0;
    while (s[n] != '\\0')
        n++;
    return n;
}
\`\`\`
On compte les caractères **avant** le \`'\\0'\`, qui n'est pas compté.`,
    points: ['compteur initialisé à 0', 'avancer tant que s[n] != \'\\0\'', 'le \\0 n\'est pas compté', 'renvoyer le compteur']
  },
  {
    id: 'o-str-count', ch: 'chaines', skills: ['str.basics', 'str.char'], level: 1,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`char s[] = "Bonjour";
int n = 0;
for (int i = 0; s[i] != '\0'; i++)
    if (s[i] == 'o')
        n++;
printf("%d\n", n);`,
    wrap: true, out: '2\n',
    answer: `**2** : le code compte les \`'o'\` minuscules de « Bonjour » (cases 1 et 4). On compare avec un caractère entre **apostrophes** : \`'o'\` est un caractère, alors que \`"o"\` serait une chaîne.`,
    points: ['affiche 2', 'compte les o de Bonjour', '\'o\' entre apostrophes : un caractère']
  },
  {
    id: 'o-str-cat', ch: 'chaines', skills: ['str.lib'], level: 2,
    q: 'Qu\'affiche ce code ? Quelle taille minimale faut-il pour `s` ?',
    code: String.raw`char s[10] = "Bon";
strcat(s, "jour");
printf("%s %zu\n", s, strlen(s));`,
    wrap: true, out: 'Bonjour 7\n',
    answer: `\`Bonjour 7\`. \`strcat\` **ajoute** la deuxième chaîne à la fin de la première (elle écrase son \`'\\0'\` et en remet un à la fin). Il faut au moins **8** octets (7 lettres et le \`'\\0'\`) : \`strcat\` ne vérifie rien, et si \`s\` est trop petit, elle déborde.`,
    points: ['Bonjour 7', 'strcat ajoute à la fin', 'au moins 8 octets avec le \\0', 'strcat ne vérifie pas la taille']
  },
  {
    id: 'o-str-digit', ch: 'chaines', skills: ['str.char'], level: 2,
    q: 'Comment obtenir l\'entier 7 à partir du caractère `\'7\'` ? Et l\'entier 42 à partir de la chaîne `"42"` ?',
    answer: `Pour un chiffre : \`c - '0'\`. Les chiffres se suivent dans la table ASCII (\`'0'\` vaut 48, \`'7'\` vaut 55), donc \`'7' - '0'\` vaut 7. Pour une chaîne : \`atoi("42")\` (de \`stdlib.h\`), ou à la main, pour chaque chiffre : \`n = n * 10 + (s[i] - '0');\`.`,
    points: ['c - \'0\' pour un chiffre', 'les chiffres se suivent en ASCII', 'atoi pour une chaîne', 'à la main : n * 10 + chiffre']
  },
  {
    id: 'o-str-crypt', ch: 'chaines', skills: ['str.char', 'arr.basics'], level: 2,
    q: 'Sujet d\'examen : `position_char` renvoie la position d\'une lettre minuscule dans l\'alphabet (0 pour `a`). Comment l\'écrire ? Et comment chiffrer une lettre avec une chaîne `cle` de 26 lettres ?',
    answer: `Position : \`return c - 'a';\` (c'est la même chose que \`c - 97\`, 97 étant le code de \`'a'\`), car les lettres se suivent dans la table ASCII. Chiffrement par substitution : la lettre chiffrée est \`cle[c - 'a']\`, la case de la clé qui correspond à la position de la lettre. Les caractères qui ne sont pas des minuscules restent inchangés.`,
    points: ['position : c - \'a\'', '\'a\' vaut 97', 'lettre chiffrée : cle[c - \'a\']', 'les autres caractères ne changent pas']
  },
  {
    id: 'o-str-scanf', ch: 'chaines', skills: ['str.basics', 'fn.scanf'], level: 2,
    q: 'Pourquoi écrit-on `scanf("%s", nom)` sans `&` devant `nom` (un `char nom[20]`) ? Quelles sont les limites de `%s` ?',
    answer: `Le nom d'un tableau donne déjà l'**adresse de sa première case** : pas besoin de \`&\`. Limites : \`%s\` s'arrête au **premier espace** (on ne lit qu'un mot), et il ne connaît pas la taille du tableau, donc il peut **déborder**. On écrit \`%19s\` (19 caractères au plus, plus le \`'\\0'\`), ou on lit une ligne entière avec \`fgets\`.`,
    points: ['le nom du tableau est déjà une adresse', '%s s\'arrête au premier espace', 'risque de débordement', '%19s ou fgets']
  },
  {
    id: 'o-str-argvloop', ch: 'chaines', skills: ['str.argv'], level: 2,
    q: 'Écris un `main` qui affiche tous les arguments reçus sur la ligne de commande, un par ligne, sans le nom du programme.',
    answer: `\`\`\`c
int main(int argc, char *argv[])
{
    for (int i = 1; i < argc; i++)
        printf("%s\\n", argv[i]);
    return 0;
}
\`\`\`
\`argv\` est un tableau de \`argc\` chaînes ; on commence à **1** pour sauter \`argv[0]\`, le nom du programme.`,
    points: ['int main(int argc, char *argv[])', 'boucle de 1 à argc − 1', 'printf avec %s de argv[i]']
  },
  {
    id: 'o-str-argc', ch: 'chaines', skills: ['str.argv'], level: 3,
    q: 'Un programme commence par `int n = atoi(argv[1]);`. Que se passe-t-il si on le lance avec `./prog`, sans argument ? Comment s\'en protéger ?',
    answer: `Sans argument, \`argc\` vaut 1 : \`argv[1]\` vaut \`NULL\` (le tableau se termine par \`NULL\`). \`atoi(NULL)\` lit à l'adresse nulle : **Segmentation fault**. Il faut **vérifier \`argc\` d'abord** : \`if (argc < 2) { fprintf(stderr, "Usage : %s nombre\\n", argv[0]); return 1; }\`.`,
    points: ['argc vaut 1', 'argv[1] vaut NULL', 'atoi(NULL) plante', 'tester argc avant d\'utiliser argv[1]']
  },
  {
    id: 'o-str-literal', ch: 'chaines', skills: ['str.basics', 'ptr.basics'], level: 3,
    q: 'Pourquoi ce code plante-t-il (*Segmentation fault*) ? Comment le corriger ?',
    code: String.raw`char *p = "chat";
p[0] = 'C';`,
    answer: `\`char *p = "chat";\` fait pointer \`p\` sur une chaîne **constante**, rangée dans une zone en **lecture seule** : la modifier fait planter. Avec \`char p[] = "chat";\`, on crée un **tableau** qui reçoit une copie modifiable de la chaîne : \`p[0] = 'C';\` marche.`,
    points: ['la chaîne littérale est en lecture seule', 'p pointe dessus sans la copier', 'char p[] = "chat" crée une copie modifiable']
  },
  {
    id: 'o-str-ctype', ch: 'chaines', skills: ['str.char'], level: 1,
    q: 'Que font `isdigit`, `isalpha`, `toupper` et `tolower`, et quel fichier faut-il inclure ?',
    answer: `Elles sont dans \`<ctype.h>\`. \`isdigit(c)\` est vrai si \`c\` est un chiffre, \`isalpha(c)\` si c'est une lettre ; \`toupper(c)\` renvoie la majuscule (et \`c\` inchangé si ce n'est pas une minuscule), \`tolower(c)\` la minuscule. En examen, on demande souvent de les réécrire avec les codes ASCII.`,
    points: ['ctype.h', 'isdigit : chiffre, isalpha : lettre', 'toupper et tolower renvoient le caractère converti', 'réécrivables avec les codes ASCII']
  }
]);

/* ---------- chapitre 7 : pointeurs ---------- */
add([
  {
    id: 'o-ptr-def', ch: 'pointeurs', skills: ['ptr.basics'], level: 1,
    q: 'Qu\'est-ce qu\'un pointeur ? Explique `int *p = &x;` mot par mot.',
    answer: `Un pointeur est une variable qui contient une **adresse** mémoire. \`int *\` : le type « pointeur vers un \`int\` » ; \`p\` : son nom ; \`&x\` : l'**adresse** de \`x\`. Donc \`p\` pointe sur \`x\`, et \`*p\` (déréférencement) désigne \`x\` lui-même.`,
    points: ['un pointeur contient une adresse', 'int * : pointeur vers un int', '&x : adresse de x', '*p désigne la variable pointée']
  },
  {
    id: 'o-ptr-swap', ch: 'pointeurs', skills: ['ptr.params'], level: 2,
    q: 'Écris une fonction `echanger` qui échange les valeurs de deux variables `int` de l\'appelant, et montre l\'appel.',
    answer: `\`\`\`c
void echanger(int *a, int *b)
{
    int tmp = *a;
    *a = *b;
    *b = tmp;
}
\`\`\`
Appel : \`echanger(&x, &y);\`. Les paramètres sont des **pointeurs** pour pouvoir modifier les variables de l'appelant, et il faut une **variable temporaire**.`,
    points: ['paramètres int *', 'appel avec &x et &y', 'utiliser *a et *b', 'variable temporaire']
  },
  {
    id: 'o-ptr-trace', ch: 'pointeurs', skills: ['ptr.basics'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int x = 3;
int *p = &x;
*p = *p + 4;
printf("%d %d\n", x, *p);`,
    wrap: true, out: '7 7\n',
    answer: `\`7 7\` : \`*p\` **est** \`x\` ; écrire dans \`*p\` modifie \`x\`.`,
    points: ['affiche 7 7', '*p désigne x', 'modifier *p modifie x']
  },
  {
    id: 'o-ptr-arith', ch: 'pointeurs', skills: ['ptr.arith'], level: 2,
    q: 'Si `p` pointe sur `t[0]`, la première case d\'un tableau d\'`int`, sur quoi pointe `p + 2` ? Que vaut `*(p + 2)` ?',
    answer: `\`p + 2\` pointe sur \`t[2]\` : on avance de **2 éléments**, soit 2 × \`sizeof(int)\` = 8 octets, pas de 2 octets. \`*(p + 2)\` vaut \`t[2]\` ; d'ailleurs \`t[i]\` est défini comme \`*(t + i)\`.`,
    points: ['p + 2 pointe sur t[2]', 'on avance de 2 éléments (8 octets), pas de 2 octets', '*(p + 2) vaut t[2]']
  },
  {
    id: 'o-ptr-null', ch: 'pointeurs', skills: ['ptr.basics'], level: 2,
    q: 'Qu\'est-ce que `NULL` ? Que se passe-t-il si on fait `*p` alors que `p` vaut `NULL` ?',
    answer: `\`NULL\` est l'adresse nulle : le pointeur **ne pointe sur rien**. Le déréférencer est un comportement indéfini : en pratique, **Segmentation fault** (plantage). On teste \`if (p != NULL)\` avant.`,
    points: ['NULL : le pointeur ne pointe sur rien', '*p avec p NULL : plantage (segmentation fault)', 'tester p avant de l\'utiliser']
  },
  {
    id: 'o-ptr-uninit', ch: 'pointeurs', skills: ['ptr.basics'], level: 3,
    q: 'Quel est le problème dans ce code ?',
    code: String.raw`int *p;
*p = 5;`,
    answer: `\`p\` n'est **pas initialisé** : il contient une adresse au hasard, et \`*p = 5\` écrit **n'importe où** (plantage ou corruption de la mémoire). Il faut d'abord le faire pointer sur une variable (\`p = &x;\`) ou sur une zone allouée avec \`malloc\`.`,
    points: ['p n\'est pas initialisé', 'il contient une adresse au hasard', 'on écrit n\'importe où', 'il faut d\'abord faire pointer p sur une zone valide']
  },
  {
    id: 'o-ptr-star', ch: 'pointeurs', skills: ['ptr.basics'], level: 1,
    q: 'L\'étoile n\'a pas le même rôle dans `int *p = &x;` et dans `*p = 3;`. Explique.',
    answer: `Dans une **déclaration**, \`int *p\` dit que \`p\` est un **pointeur vers un int**. Dans une **expression**, \`*p\` est le **déréférencement** : la variable pointée, ici \`x\` ; \`*p = 3;\` range donc 3 dans \`x\`. (Entre deux valeurs, \`a * b\` est encore autre chose : la multiplication.)`,
    points: ['dans la déclaration : p est un pointeur', 'dans une expression : *p est la variable pointée', '*p = 3 modifie x']
  },
  {
    id: 'o-ptr-print', ch: 'pointeurs', skills: ['ptr.basics'], level: 1,
    q: 'Comment afficher l\'adresse d\'une variable `x` ? Pourquoi la valeur change-t-elle d\'une exécution à l\'autre ?',
    answer: `\`printf("%p\\n", (void *) &x);\` : \`%p\` affiche une adresse, en hexadécimal (par exemple \`0x7ffd5e8c\`). Elle change d'une exécution à l'autre parce que le système place la pile à un endroit **un peu différent** à chaque lancement (par sécurité). Ce qui compte n'est jamais la valeur exacte d'une adresse.`,
    points: ['%p pour une adresse', '&x donne l\'adresse', 'affichée en hexadécimal', 'change à chaque exécution : placement aléatoire']
  },
  {
    id: 'o-ptr-size', ch: 'pointeurs', skills: ['ptr.basics', 'types.sizes'], level: 2,
    q: 'Sur un Linux 64 bits, que valent `sizeof(char *)`, `sizeof(int *)` et `sizeof(double *)` ?',
    answer: `**8** octets tous les trois : un pointeur contient une **adresse**, et toutes les adresses ont la même taille (64 bits), quel que soit le type pointé. Le type pointé sert à savoir combien d'octets lire avec \`*p\`, et de combien avancer avec \`p + 1\`.`,
    points: ['8 octets pour tous', 'un pointeur contient une adresse', 'la taille ne dépend pas du type pointé', 'le type pointé sert pour *p et p + 1']
  },
  {
    id: 'o-ptr-trace2', ch: 'pointeurs', skills: ['ptr.basics'], level: 3,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int a = 1, b = 2;
int *p = &a;
int *q = &b;
*p = *q;
p = q;
*p = 5;
printf("%d %d\n", a, b);`,
    wrap: true, out: '2 5\n',
    answer: `\`2 5\`. \`*p = *q\` copie la **valeur** de \`b\` dans \`a\` : \`a\` vaut 2. \`p = q\` copie l'**adresse** : \`p\` pointe maintenant sur \`b\`. Donc \`*p = 5\` modifie \`b\`. Avec une étoile, on travaille sur les variables pointées ; sans étoile, sur les pointeurs eux-mêmes.`,
    points: ['*p = *q copie la valeur : a vaut 2', 'p = q : p pointe sur b', '*p = 5 modifie b', 'affiche 2 5']
  },
  {
    id: 'o-ptr-scanfp', ch: 'pointeurs', skills: ['ptr.params', 'fn.scanf'], level: 2,
    q: 'Dans `void lire(int *n)`, on écrit `scanf("%d", n);` sans `&`. Pourquoi est-ce correct ?',
    answer: `\`n\` est déjà un **pointeur** : il contient l'adresse de la variable de l'appelant (appel : \`lire(&x);\`). \`scanf\` veut une adresse : on lui donne \`n\` tel quel. \`&n\` serait l'adresse du pointeur lui-même (un \`int **\`) : ce serait faux.`,
    points: ['n contient déjà une adresse', 'scanf attend une adresse', '&n serait l\'adresse du pointeur : faux']
  },
  {
    id: 'o-ptr-minmax', ch: 'pointeurs', skills: ['ptr.params', 'arr.algo'], level: 2,
    q: 'Une fonction doit donner à la fois le minimum et le maximum d\'un tableau. Comment fait-on, puisqu\'elle ne peut renvoyer qu\'une valeur ?',
    answer: `On lui passe les **adresses** de deux variables de l'appelant : \`void min_max(int t[], int n, int *min, int *max)\`. Dans la fonction, on écrit les résultats avec \`*min = ...;\` et \`*max = ...;\`. Appel : \`min_max(t, n, &mini, &maxi);\`. On parle de « paramètres de sortie ».`,
    points: ['paramètres pointeurs int *min et int *max', 'écrire avec *min = … dans la fonction', 'appel avec &mini et &maxi']
  },
  {
    id: 'o-ptr-walk', ch: 'pointeurs', skills: ['ptr.arith'], level: 2,
    q: 'Explique cette boucle.',
    code: String.raw`for (int *p = t; p < t + n; p++)
    printf("%d ", *p);`,
    answer: `Elle affiche les \`n\` cases du tableau \`t\` avec un **pointeur** au lieu d'un indice. \`p\` part de \`t\`, l'adresse de \`t[0]\` ; \`p++\` le fait avancer d'**une case** (4 octets pour un \`int\`) ; \`t + n\` est l'adresse juste après la dernière case, où l'on s'arrête. \`*p\` est la case courante.`,
    points: ['p part de la première case', 'p++ avance d\'une case', 't + n : juste après la dernière case', '*p est la case courante']
  },
  {
    id: 'o-ptr-tab', ch: 'pointeurs', skills: ['ptr.arith'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int my_tab[] = {8, -5, 12, 7};
int *p = my_tab;
printf("%d %d %d\n", *p + 1, *(p + 1), p[3]);`,
    wrap: true, out: '9 -5 7\n',
    answer: `\`9 -5 7\`. \`*p + 1\` : l'étoile passe avant le \`+\`, on prend \`my_tab[0]\` (8) et on ajoute 1. \`*(p + 1)\` : on avance d'une case puis on lit, c'est \`my_tab[1]\`. \`p[3]\` est \`*(p + 3)\`, soit \`my_tab[3]\`.`,
    points: ['*p + 1 vaut 9 : 8 + 1', '*(p + 1) vaut -5 : la case suivante', 'p[3] vaut 7', 'p[i] équivaut à *(p + i)']
  },
  {
    id: 'o-ptr-incr', ch: 'pointeurs', skills: ['ptr.arith'], level: 3,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`int t[3] = {10, 20, 30};
int *p = t;
(*p)++;
p++;
printf("%d %d\n", t[0], *p);`,
    wrap: true, out: '11 20\n',
    answer: `\`11 20\`. \`(*p)++\` augmente la **valeur pointée** : \`t[0]\` passe à 11. \`p++\` fait avancer le **pointeur** d'une case : il pointe sur \`t[1]\`, qui vaut 20. Attention : \`*p++\`, sans parenthèses, ferait avancer le pointeur, pas la valeur.`,
    points: ['(*p)++ modifie t[0] : 11', 'p++ avance le pointeur sur t[1]', '*p vaut 20', '*p++ sans parenthèses avance le pointeur']
  },
  {
    id: 'o-ptr-mystere', ch: 'pointeurs', skills: ['ptr.params', 'struct.fn'], level: 3,
    q: 'Sujet d\'examen : dans le corps d\'une fonction, on lit `printf("counter = %ld\\n", *counter);`, puis `*counter += s1.b;` et `s2->c = s1.a - 3;`. Quels sont les types des paramètres `counter`, `s1` et `s2` ?',
    answer: `\`counter\` est un \`long *\` : on écrit \`*counter\` (c'est donc un pointeur) et on l'affiche avec \`%ld\` (c'est donc un \`long\`). \`s1\` est une **structure** passée par valeur (\`struct struct1 s1\`), car on utilise le point. \`s2\` est un **pointeur** vers une structure (\`struct struct2 *s2\`), car on utilise la flèche. On déduit les types de la façon dont les variables sont utilisées.`,
    points: ['counter : long * (étoile et %ld)', 's1 : une structure, accès avec le point', 's2 : un pointeur vers une structure, accès avec la flèche']
  }
]);

/* ---------- chapitre 8 : structures ---------- */
add([
  {
    id: 'o-struct-def', ch: 'structures', skills: ['struct.basics'], level: 1,
    q: 'Écris la définition d\'une structure `point` avec deux champs `x` et `y` de type `double`, puis déclare une variable de ce type et initialise-la.',
    answer: `\`\`\`c
struct point {
    double x;
    double y;
};

struct point a = {1.5, 2.0};
\`\`\`
Le **point-virgule** après l'accolade fermante est obligatoire. On accède aux champs avec le point : \`a.x = 3.0;\`.`,
    points: ['struct point { double x; double y; };', 'point-virgule après l\'accolade', 'struct point a = {…};', 'accès avec a.x']
  },
  {
    id: 'o-struct-arrow', ch: 'structures', skills: ['struct.fn'], level: 1,
    q: 'Quelle est la différence entre `a.x` et `p->x` ?',
    answer: `Le point s'utilise sur une **variable structure** : \`a.x\`. La flèche s'utilise sur un **pointeur** vers une structure : \`p->x\` équivaut à \`(*p).x\`.`,
    points: ['. sur une structure', '-> sur un pointeur vers une structure', 'p->x équivaut à (*p).x']
  },
  {
    id: 'o-struct-copy', ch: 'structures', skills: ['struct.fn', 'ptr.params'], level: 2,
    q: 'Une fonction `void f(struct point p)` peut-elle modifier la structure de l\'appelant ? Comment faire autrement ?',
    answer: `Non : la structure est **copiée** (passage par valeur), les modifications portent sur la copie et sont perdues. Pour modifier l'original (ou éviter une copie coûteuse), on passe un **pointeur** : \`void f(struct point *p)\`, on utilise \`p->x\` dans la fonction, et on appelle \`f(&a);\`.`,
    points: ['la structure est copiée', 'les modifications sont perdues', 'passer un pointeur struct point *', 'utiliser -> et appeler avec &a']
  },
  {
    id: 'o-struct-typedef', ch: 'structures', skills: ['struct.typedef'], level: 1,
    q: 'À quoi sert `typedef` dans `typedef struct point Point;` ?',
    answer: `Il crée un **alias** (un autre nom) pour le type : on peut écrire \`Point a;\` au lieu de \`struct point a;\`. On écrit souvent directement \`typedef struct { double x; double y; } Point;\`.`,
    points: ['crée un nouveau nom (alias) pour le type', 'Point a; au lieu de struct point a;']
  },
  {
    id: 'o-struct-array', ch: 'structures', skills: ['struct.typedef', 'arr.basics'], level: 2,
    q: 'On a un tableau `Etudiant tab[30];`, où le type `Etudiant` a un champ `note`. Comment accède-t-on à la note du troisième étudiant ?',
    answer: `\`tab[2].note\` : le troisième élément a l'indice **2** (on compte à partir de 0), puis le point pour le champ. Avec un pointeur \`p\` sur \`tab\` : \`p[2].note\` ou \`(p + 2)->note\`.`,
    points: ['indice 2 pour le troisième', 'tab[2].note']
  },
  {
    id: 'o-struct-eq', ch: 'structures', skills: ['struct.basics'], level: 2,
    q: 'Peut-on comparer deux structures avec `==` ? Et les affecter avec `=` ?',
    answer: `**Comparer avec \`==\` : non**, c'est une erreur de compilation ; il faut comparer **champ par champ** (souvent dans une petite fonction). **Affecter avec \`=\` : oui**, \`a = b;\` copie tous les champs de \`b\` dans \`a\`.`,
    points: ['== interdit sur les structures (erreur de compilation)', 'comparer champ par champ', '= est permis : copie tous les champs']
  },
  {
    id: 'o-struct-demo', ch: 'structures', skills: ['struct.basics', 'struct.fn'], level: 2,
    q: 'Sujet d\'examen : une structure `demo` contient un `int n` et un `char c`. Écris la fonction `init` qui met ses champs à 42 et `\'a\'`, et son appel dans le `main`.',
    answer: `\`\`\`c
void init(struct demo *d)
{
    d->n = 42;
    d->c = 'a';
}
\`\`\`
Appel : \`struct demo d; init(&d);\`. \`init\` doit **modifier** la structure du \`main\` : elle reçoit son **adresse**, et on accède aux champs avec la flèche. Avec \`void init(struct demo d)\`, elle initialiserait une copie.`,
    points: ['paramètre struct demo *d', 'd->n = 42 et d->c = \'a\'', 'appel avec &d', 'sans pointeur, on initialise une copie']
  },
  {
    id: 'o-struct-trace', ch: 'structures', skills: ['struct.basics', 'struct.fn'], level: 2,
    q: 'Qu\'affiche ce code ?',
    code: String.raw`struct point { int x; int y; };
struct point a = {1, 2};
struct point b = a;
b.x = 10;
struct point *p = &a;
p->y = 7;
printf("%d %d %d %d\n", a.x, a.y, b.x, b.y);`,
    wrap: true, out: '1 7 10 2\n',
    answer: `\`1 7 10 2\`. \`b = a\` fait une **copie** : modifier \`b.x\` ne touche pas \`a\`. \`p\` pointe sur \`a\`, donc \`p->y = 7\` modifie \`a.y\`. \`b.y\` garde la valeur copiée, 2.`,
    points: ['b est une copie de a', 'b.x = 10 ne change pas a', 'p->y modifie a.y', 'affiche 1 7 10 2']
  },
  {
    id: 'o-struct-padding', ch: 'structures', skills: ['struct.basics', 'types.sizes'], level: 3,
    q: 'Qu\'affiche ce code ? Pourquoi pas 5 ?',
    code: String.raw`struct s { char c; int n; };
printf("%zu\n", sizeof(struct s));`,
    wrap: true, out: '8\n',
    answer: `**8**, et pas 1 + 4 = 5. Le compilateur place chaque champ à une adresse multiple de sa taille : l'\`int\` doit commencer à un multiple de 4. Il ajoute donc **3 octets de remplissage** (*padding*) après le \`char\`. C'est l'**alignement** : il rend les accès à la mémoire plus rapides. Ranger les champs du plus grand au plus petit limite le remplissage.`,
    points: ['affiche 8', 'l\'int est aligné sur un multiple de 4', '3 octets de remplissage après le char', 'la taille d\'une structure peut dépasser la somme de ses champs']
  },
  {
    id: 'o-struct-nested', ch: 'structures', skills: ['struct.basics'], level: 2,
    q: 'On a `struct rect { struct point coin; double largeur; };` et `struct rect r;`. Comment accéder à l\'abscisse `x` du coin ? Et avec un pointeur `pr` sur `r` ?',
    answer: `\`r.coin.x\` : on enchaîne les points, de l'extérieur vers l'intérieur. Avec le pointeur : \`pr->coin.x\` (la flèche pour \`pr\`, qui est un pointeur, puis le point pour \`coin\`, qui est une structure).`,
    points: ['r.coin.x', 'pr->coin.x', 'flèche pour un pointeur, point pour une structure']
  },
  {
    id: 'o-struct-return', ch: 'structures', skills: ['struct.fn'], level: 2,
    q: 'Une fonction peut-elle renvoyer une structure ? Écris l\'en-tête d\'une fonction `milieu` qui reçoit deux `struct point` et renvoie le point situé au milieu.',
    answer: `Oui : la structure renvoyée est **copiée** dans la variable de l'appelant. \`struct point milieu(struct point a, struct point b)\` ; dans le corps, on remplit une variable locale \`m\` (\`m.x = (a.x + b.x) / 2;\`, de même pour \`y\`), puis \`return m;\`. Appel : \`c = milieu(a, b);\`.`,
    points: ['oui, une fonction peut renvoyer une structure', 'elle est copiée chez l\'appelant', 'struct point milieu(struct point a, struct point b)', 'return d\'une structure locale']
  },
  {
    id: 'o-struct-moy', ch: 'structures', skills: ['struct.typedef', 'arr.basics'], level: 2,
    q: 'Écris une fonction qui renvoie la moyenne des notes d\'un tableau de `n` éléments de type `Etudiant` (champ `double note`).',
    answer: `\`\`\`c
double moyenne(Etudiant tab[], int n)
{
    double s = 0;
    for (int i = 0; i < n; i++)
        s += tab[i].note;
    return s / n;
}
\`\`\`
\`tab[i]\` est un \`Etudiant\`, et \`.note\` son champ. Le tableau est passé comme une adresse : on passe aussi \`n\`.`,
    points: ['paramètres Etudiant tab[] et int n', 'somme de tab[i].note', 'diviser par n', 'somme en double']
  },
  {
    id: 'o-struct-strfield', ch: 'structures', skills: ['struct.basics', 'str.lib'], level: 2,
    q: 'Une structure a un champ `char nom[20]`. Pourquoi `e.nom = "Alice";` ne compile-t-il pas ? Que faut-il écrire ?',
    answer: `\`e.nom\` est un **tableau**, et un tableau n'est pas affectable. On copie la chaîne avec \`strcpy(e.nom, "Alice");\` (de \`string.h\`). À l'initialisation, en revanche, c'est permis : \`Etudiant e = {"Alice", 15.5};\`.`,
    points: ['nom est un tableau, non affectable', 'strcpy(e.nom, "Alice")', 'permis à l\'initialisation']
  },
  {
    id: 'o-struct-prec', ch: 'structures', skills: ['struct.fn'], level: 3,
    q: 'Avec `struct point *p`, pourquoi `*p.x` ne compile-t-il pas, alors que `(*p).x` marche ?',
    answer: `Le point passe **avant** l'étoile : \`*p.x\` se lit \`*(p.x)\`, « le champ \`x\` de \`p\` », mais \`p\` est un pointeur, il n'a pas de champ. Les parenthèses forcent l'ordre : d'abord \`*p\` (la structure), puis \`.x\`. La flèche \`p->x\` est justement le raccourci de \`(*p).x\`.`,
    points: ['le point est prioritaire sur l\'étoile', '*p.x signifie *(p.x)', '(*p).x : d\'abord la structure, puis le champ', 'p->x est le raccourci']
  }
]);

/* ---------- chapitre 9 : mi-parcours (Puissance 4) ---------- */
add([
  {
    id: 'o-mid-drop', ch: 'miparcours', skills: ['mid.project', 'arr.2d'], level: 1,
    q: 'Dans le Puissance 4, le plateau est `char board[ROWS][COLS]`, avec la ligne 0 en haut. Comment fait-on « tomber » un jeton dans la colonne `col` ?',
    answer: `On vérifie d'abord que \`col\` est entre 0 et \`COLS - 1\`. Puis on parcourt la colonne **de bas en haut**, de la ligne \`ROWS - 1\` à la ligne 0, et on pose le jeton dans la **première case vide** (\`EMPTY\`). Si on arrive en haut sans case vide, la colonne est **pleine** : le coup est refusé.`,
    points: ['vérifier que la colonne est dans les limites', 'parcourir de bas en haut', 'poser dans la première case vide', 'colonne pleine : coup refusé']
  },
  {
    id: 'o-mid-col', ch: 'miparcours', skills: ['mid.project', 'arr.basics'], level: 1,
    q: 'L\'utilisateur tape un numéro de colonne entre 1 et 7. Pourquoi le corrigé fait-il `col--` juste après la saisie ?',
    answer: `Parce que les indices du tableau vont de **0 à 6**. Sans ce décalage, on jouerait une colonne trop à droite, et la colonne 7 **déborderait** du tableau.`,
    points: ['les indices vont de 0 à 6', 'décalage de 1 entre le numéro affiché et l\'indice', 'sinon 7 déborde du tableau']
  },
  {
    id: 'o-mid-win', ch: 'miparcours', skills: ['mid.project', 'arr.2d', 'loops.nested'], level: 2,
    q: 'Explique la « méthode des directions » pour savoir si le dernier coup est gagnant.',
    answer: `Un nouvel alignement contient forcément le jeton qu'on vient de poser. Pour chacune des **4 directions** (horizontale, verticale, deux diagonales), décrite par un déplacement \`(dx, dy)\` : on part de 1 (le jeton posé), on compte les jetons identiques qui suivent dans le sens \`(dx, dy)\`, puis dans le sens opposé \`(-dx, -dy)\`, en vérifiant **avant** de lire que la case est dans le plateau. Si le total atteint **4**, c'est gagné.`,
    points: ['partir du jeton posé', '4 directions', 'compter dans les deux sens', 'vérifier les bornes avant de lire la case', 'total d\'au moins 4 : gagné']
  },
  {
    id: 'o-mid-ptr', ch: 'miparcours', skills: ['mid.project', 'struct.fn'], level: 2,
    q: 'Pourquoi les fonctions du Puissance 4 reçoivent-elles `struct Board *board` plutôt que `struct Board board` ?',
    answer: `Pour **modifier** le plateau de l'appelant : \`make_move\` pose un jeton, \`switch_player\` change \`current_player\`. Avec \`struct Board board\`, la fonction travaillerait sur une **copie** et les changements seraient perdus. Le pointeur évite aussi de copier toute la structure à chaque appel. On accède aux champs avec la flèche : \`board->board[r][c]\`.`,
    points: ['les fonctions modifient le plateau', 'sans pointeur : copie, modifications perdues', 'évite de copier la structure', 'accès avec ->']
  },
  {
    id: 'o-mid-buffer', ch: 'miparcours', skills: ['fn.scanf', 'loops.for'], level: 3,
    q: 'Pourquoi cette boucle tourne-t-elle à l\'infini si l\'utilisateur tape une lettre ? Comment la corriger ?',
    code: String.raw`while (scanf("%d", &col) != 1)
    printf("Erreur, recommence\n");`,
    answer: `\`scanf\` échoue sur la lettre (il renvoie 0) et **la laisse dans le tampon d'entrée** : chaque nouvel appel retombe sur la même lettre, indéfiniment. Il faut **vider la ligne** après un échec : \`int c; while ((c = getchar()) != '\\n' && c != EOF) {}\`, ou bien lire toute la ligne avec \`fgets\` puis la convertir (\`sscanf\`, \`atoi\`).`,
    points: ['la lettre reste dans le tampon d\'entrée', 'scanf échoue à chaque fois (renvoie 0)', 'vider la ligne avec getchar jusqu\'à \\n', 'ou lire la ligne avec fgets']
  },
  {
    id: 'o-mid-init', ch: 'miparcours', skills: ['mid.project', 'arr.2d'], level: 1,
    q: 'Que doit faire `initialize_board(struct Board *board, int starting_player)` dans le Puissance 4 ?',
    answer: `Vider le plateau et choisir le premier joueur : deux boucles imbriquées, \`for (int r = 0; r < ROWS; r++)\` puis \`for (int c = 0; c < COLS; c++)\`, avec \`board->board[r][c] = EMPTY;\`. Après les boucles : \`board->current_player = starting_player;\`.`,
    points: ['deux boucles imbriquées sur les lignes et les colonnes', 'chaque case à EMPTY', 'current_player = starting_player', 'accès avec board->']
  },
  {
    id: 'o-mid-switch', ch: 'miparcours', skills: ['mid.project', 'fn.ops'], level: 2,
    q: 'Le corrigé change de joueur avec `board->current_player = (board->current_player % 2) + 1;`. Vérifie que ça alterne bien entre 1 et 2.',
    answer: `Si le joueur courant est 1 : 1 % 2 = 1, plus 1, ça donne **2**. Si c'est 2 : 2 % 2 = 0, plus 1, ça donne **1**. On alterne donc entre 1 et 2. Un \`if (board->current_player == 1) ... else ...\` fait la même chose, de façon plus lisible.`,
    points: ['1 donne 1 % 2 + 1 = 2', '2 donne 2 % 2 + 1 = 1', 'équivalent à un if / else']
  },
  {
    id: 'o-mid-full', ch: 'miparcours', skills: ['mid.project', 'arr.2d'], level: 2,
    q: 'Pour savoir si le plateau est plein, `is_board_full` ne regarde que la ligne 0. Pourquoi est-ce suffisant ?',
    answer: `Les jetons **tombent** : une colonne se remplit de bas en haut, et sa case du haut, sur la ligne 0, est la dernière occupée. Si aucune case de la ligne 0 n'est \`EMPTY\`, toutes les colonnes sont pleines : le plateau est plein, c'est match nul. On parcourt donc seulement les \`COLS\` cases \`board->board[0][c]\`.`,
    points: ['les jetons tombent : une colonne se remplit de bas en haut', 'la ligne 0 est remplie en dernier', 'ligne 0 sans case vide : plateau plein', 'une seule boucle sur les colonnes']
  },
  {
    id: 'o-mid-bounds', ch: 'miparcours', skills: ['mid.project', 'fn.ops'], level: 3,
    q: 'Dans `check_win`, pourquoi la condition s\'écrit-elle dans cet ordre : `nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target` ?',
    answer: `Grâce à l'évaluation paresseuse de \`&&\` : dès qu'une des conditions de bornes est fausse, la suite n'est **pas évaluée**, donc on ne lit jamais \`board[ny][nx]\` en dehors du tableau. Si la comparaison de la case venait en premier, on lirait hors du plateau (comportement indéfini) avant même d'avoir testé les bornes.`,
    points: ['&& s\'arrête à la première condition fausse', 'les bornes sont testées avant la lecture', 'on ne lit jamais hors du tableau', 'dans l\'autre ordre : lecture hors du tableau']
  },
  {
    id: 'o-mid-loop', ch: 'miparcours', skills: ['mid.project', 'loops.for'], level: 2,
    q: 'Décris la boucle principale du Puissance 4 : que fait-on à chaque tour ?',
    answer: `À chaque tour : **afficher** le plateau ; **demander** une colonne au joueur courant, et redemander tant que le coup est invalide (hors limites ou colonne pleine) ; **poser** le jeton ; si ce coup **gagne**, annoncer le gagnant et sortir ; sinon, si le plateau est **plein**, annoncer le match nul et sortir ; sinon, **changer de joueur**.`,
    points: ['afficher le plateau', 'saisir une colonne valide', 'poser le jeton', 'tester la victoire, puis le plateau plein', 'changer de joueur']
  },
  {
    id: 'o-mid-define', ch: 'miparcours', skills: ['mid.project', 'mod.pp'], level: 1,
    q: 'Pourquoi le Puissance 4 utilise-t-il `#define ROWS 6` et `#define COLS 7` plutôt que d\'écrire 6 et 7 partout ?',
    answer: `Ce sont des **constantes nommées** : le préprocesseur remplace \`ROWS\` par 6 partout, avant la compilation. Le code est plus **lisible** (on voit qu'il s'agit du nombre de lignes, pas d'un 6 quelconque) et plus facile à **modifier** : pour un plateau plus grand, on change une seule ligne.`,
    points: ['constantes nommées, remplacées par le préprocesseur', 'code plus lisible', 'une seule ligne à changer pour modifier la taille']
  }
]);

/* ---------- chapitre 10 : allocation dynamique ---------- */
add([
  {
    id: 'o-alloc-why', ch: 'allocation', skills: ['alloc.malloc'], level: 1,
    q: 'Pourquoi utiliser `malloc` plutôt qu\'un tableau comme `int t[100];` ?',
    answer: `- La taille n'est connue qu'**à l'exécution** (saisie de l'utilisateur, fichier…) ;
- la mémoire allouée dans le **tas** reste valide **après la fin de la fonction** (on peut renvoyer le pointeur), alors qu'un tableau local, sur la **pile**, disparaît au retour ;
- pour de grandes tailles (la pile est limitée).

En échange, il faut la libérer soi-même avec \`free\`.`,
    points: ['taille choisie à l\'exécution', 'la mémoire du tas survit à la fonction', 'un tableau local disparaît au retour de la fonction', 'il faut libérer avec free']
  },
  {
    id: 'o-alloc-line', ch: 'allocation', skills: ['alloc.malloc'], level: 1,
    q: 'Explique chaque partie de `int *t = malloc(n * sizeof(int));`, et dis ce qu\'il faut faire juste après.',
    answer: `\`malloc\` réserve dans le tas \`n * sizeof(int)\` **octets** (de quoi ranger \`n\` entiers) et renvoie l'**adresse** du début de la zone, rangée dans le pointeur \`t\` ; ou \`NULL\` si l'allocation échoue. Juste après : **tester** \`if (t == NULL)\` (message d'erreur, puis on quitte). Et plus tard, \`free(t);\`.`,
    points: ['malloc prend un nombre d\'octets : n * sizeof(int)', 'renvoie l\'adresse de la zone, ou NULL', 'tester NULL juste après', 'free à la fin']
  },
  {
    id: 'o-alloc-leak', ch: 'allocation', skills: ['alloc.errors'], level: 1,
    q: 'Qu\'est-ce qu\'une fuite de mémoire ? Comment la détecter ?',
    answer: `Une zone allouée avec \`malloc\` qui n'est **jamais libérée** : on a oublié le \`free\`, ou perdu son adresse (pointeur écrasé). Le programme consomme de plus en plus de mémoire. On la détecte avec **valgrind** : *definitely lost* dans le résumé des fuites (\`LEAK SUMMARY\`).`,
    points: ['zone allouée jamais libérée', 'oubli de free ou adresse perdue', 'valgrind la signale (definitely lost)']
  },
  {
    id: 'o-alloc-free', ch: 'allocation', skills: ['alloc.errors'], level: 2,
    q: 'Que se passe-t-il si on utilise un pointeur après `free(p)` ? Et si on appelle `free(p)` deux fois ?',
    answer: `Après \`free\`, la zone ne nous appartient plus : la lire ou l'écrire est une **utilisation après libération**, un comportement indéfini (valgrind : *Invalid read* ou *Invalid write*). Un **double free** est une erreur grave, souvent un plantage (*double free detected*). Bonne habitude : \`p = NULL;\` après \`free(p)\`, car \`free(NULL)\` ne fait rien.`,
    points: ['utiliser p après free est interdit (comportement indéfini)', 'double free : erreur, souvent plantage', 'mettre p à NULL après free']
  },
  {
    id: 'o-alloc-calloc', ch: 'allocation', skills: ['alloc.malloc'], level: 2,
    q: 'Quelle différence y a-t-il entre `malloc`, `calloc` et `realloc` ?',
    answer: `- \`malloc(taille)\` : une zone **non initialisée** ;
- \`calloc(nombre, taille)\` : une zone **mise à zéro**, avec deux paramètres ;
- \`realloc(p, nouvelle_taille)\` : **change la taille** d'une zone en gardant son contenu ; elle peut la **déplacer**, il faut donc utiliser le pointeur renvoyé (et garder l'ancien si elle renvoie \`NULL\`).`,
    points: ['malloc : non initialisé', 'calloc : mis à zéro, deux paramètres', 'realloc : change la taille et peut déplacer la zone', 'utiliser le pointeur renvoyé par realloc']
  },
  {
    id: 'o-alloc-local', ch: 'allocation', skills: ['alloc.errors', 'alloc.malloc'], level: 3,
    q: 'Quel est le problème dans cette fonction ?',
    code: String.raw`int *creer(void)
{
    int t[10];
    return t;
}`,
    answer: `\`t\` est un tableau **local**, sur la pile : il **disparaît** quand la fonction se termine. L'adresse renvoyée pointe donc vers une zone qui n'est plus valide (gcc avertit : *function returns address of local variable*). Solution : \`int *t = malloc(10 * sizeof(int));\`, et l'appelant fera le \`free\`.`,
    points: ['t est local, détruit à la fin de la fonction', 'l\'adresse renvoyée n\'est plus valide', 'utiliser malloc', 'l\'appelant libère avec free']
  },
  {
    id: 'o-alloc-stack', ch: 'allocation', skills: ['alloc.malloc'], level: 1,
    q: 'Quelle différence y a-t-il entre la **pile** et le **tas** ?',
    answer: `La **pile** contient les variables locales et les paramètres : ils sont créés à l'appel d'une fonction et **détruits automatiquement** à son retour. Le **tas** contient les zones allouées avec \`malloc\` : elles restent valides **jusqu'au \`free\`**, même après la fin de la fonction qui les a créées. La pile est petite (quelques Mo), le tas bien plus grand.`,
    points: ['pile : variables locales, libérées automatiquement au retour', 'tas : malloc, valide jusqu\'au free', 'la pile est limitée en taille']
  },
  {
    id: 'o-alloc-realloc', ch: 'allocation', skills: ['alloc.malloc', 'alloc.errors'], level: 3,
    q: 'Pourquoi cette ligne est-elle dangereuse ? Comment l\'écrire correctement ?',
    code: String.raw`t = realloc(t, 2 * n * sizeof(int));`,
    answer: `Si \`realloc\` échoue, elle renvoie \`NULL\` **sans libérer** l'ancien bloc. On écrase alors \`t\` avec \`NULL\` : l'adresse de l'ancien bloc est perdue, c'est une **fuite**, et les données sont perdues aussi. Il faut un **pointeur temporaire** :
\`\`\`c
int *tmp = realloc(t, 2 * n * sizeof(int));
if (tmp == NULL) {
    /* t est toujours valide : on peut le libérer ou continuer avec */
} else {
    t = tmp;
}
\`\`\``,
    points: ['realloc peut renvoyer NULL', 'dans ce cas, l\'ancien bloc n\'est pas libéré', 't écrasé par NULL : fuite et données perdues', 'passer par un pointeur temporaire']
  },
  {
    id: 'o-alloc-myrealloc', ch: 'allocation', skills: ['alloc.malloc', 'ptr.params'], level: 3,
    q: 'Sujet d\'examen : pourquoi `my_realloc` a-t-elle la signature `void my_realloc(int **ptr, int new_size)`, avec deux étoiles ?',
    answer: `La fonction doit **modifier le pointeur du \`main\`**, car \`realloc\` peut déplacer le bloc. Pour modifier une variable de l'appelant, on passe son adresse ; ici, la variable est un \`int *\`, son adresse est donc un \`int **\`. Dedans, \`*ptr\` est le pointeur du \`main\` : \`int *tmp = realloc(*ptr, new_size * sizeof(int));\`, puis \`*ptr = tmp;\` si ça a marché ; en cas d'échec, \`free(*ptr); *ptr = NULL;\` pour ne pas laisser de fuite. Appel : \`my_realloc(&t, 6);\`.`,
    points: ['il faut modifier le pointeur de l\'appelant', 'l\'adresse d\'un int * est un int **', 'pointeur temporaire pour realloc', 'en cas d\'échec : free, puis *ptr = NULL', 'appel avec &t']
  },
  {
    id: 'o-alloc-2d', ch: 'allocation', skills: ['alloc.malloc', 'arr.2d'], level: 2,
    q: 'Comment `alloc2D(X, Y)` alloue-t-elle un tableau `int **tab` de X colonnes de Y entiers ? Et dans quel ordre faut-il tout libérer ?',
    answer: `D'abord un tableau de X **pointeurs** : \`tab = malloc(X * sizeof(int *));\`. Puis, pour chaque \`x\`, une colonne : \`tab[x] = malloc(Y * sizeof(int));\`. On accède ensuite à \`tab[x][y]\`. Pour libérer : **les colonnes d'abord** (\`free(tab[x])\` pour chaque \`x\`), **puis** \`free(tab)\`. Dans l'autre ordre, on ne pourrait plus lire les \`tab[x]\`.`,
    points: ['malloc de X pointeurs (sizeof(int *))', 'un malloc par colonne', 'libérer les colonnes, puis le tableau de pointeurs', 'dans l\'autre ordre, tab[x] n\'est plus lisible']
  },
  {
    id: 'o-alloc-vginvalid', ch: 'allocation', skills: ['alloc.errors'], level: 2,
    q: 'valgrind affiche `Invalid write of size 4`, puis `Address ... is 0 bytes after a block of size 20 alloc\'d`. Qu\'est-ce que cela veut dire ?',
    answer: `On a **écrit 4 octets** (un \`int\`) là où il ne fallait pas : **juste après la fin** d'un bloc de 20 octets alloué avec \`malloc\`, c'est-à-dire 5 \`int\`. C'est un débordement d'une case, typiquement une boucle \`i <= n\` au lieu de \`i < n\`. valgrind indique aussi la **ligne** fautive et celle de l'allocation.`,
    points: ['écriture d\'un int hors du bloc', 'juste après la fin d\'un bloc de 20 octets (5 int)', 'débordement d\'une case : i <= n', 'valgrind donne la ligne']
  },
  {
    id: 'o-alloc-vguninit', ch: 'allocation', skills: ['alloc.errors'], level: 2,
    q: 'valgrind affiche `Conditional jump or move depends on uninitialised value(s)`. Quelle est l\'erreur typique ?',
    answer: `Un \`if\` ou une boucle dépend d'une valeur **jamais écrite** : par exemple une case d'un bloc obtenu avec \`malloc\` (qui n'initialise rien), ou une variable locale déclarée sans valeur. Il faut les remplir avant de les lire, ou utiliser \`calloc\`, qui met tout à zéro.`,
    points: ['une condition dépend d\'une valeur non initialisée', 'malloc ne met rien dans la zone', 'initialiser avant de lire, ou calloc']
  },
  {
    id: 'o-alloc-plus1', ch: 'allocation', skills: ['alloc.errors', 'str.basics'], level: 3,
    q: 'Quel est le bug dans ce code ?',
    code: String.raw`char *copie = malloc(strlen(s));
strcpy(copie, s);`,
    answer: `\`strlen\` ne compte pas le \`'\\0'\` final, mais \`strcpy\` le copie : on écrit **un octet après** la fin du bloc (valgrind : *Invalid write of size 1*). Il faut \`malloc(strlen(s) + 1)\`, et tester \`NULL\` avant le \`strcpy\`.`,
    points: ['strlen ne compte pas le \\0', 'strcpy copie le \\0', 'débordement d\'un octet', 'malloc(strlen(s) + 1)']
  },
  {
    id: 'o-alloc-structs', ch: 'allocation', skills: ['alloc.malloc', 'struct.basics'], level: 2,
    q: 'Sujet d\'examen : comment allouer dynamiquement un tableau de 5 `struct dummy`, l\'utiliser, puis le libérer ?',
    answer: `\`struct dummy *t = malloc(5 * sizeof(struct dummy));\`, puis tester \`NULL\`. On l'utilise comme un tableau : \`t[i].champ\` (\`t[i]\` est une structure, donc on met un point). À la fin, **un seul** \`free(t);\`, car il y a eu un seul \`malloc\`.`,
    points: ['malloc(5 * sizeof(struct dummy))', 'tester NULL', 't[i].champ', 'un seul free']
  },
  {
    id: 'o-alloc-vector', ch: 'allocation', skills: ['alloc.malloc'], level: 2,
    q: 'Le type `Vector` du cours a trois champs : `array`, `length` et `capacity`. Pourquoi distinguer `length` et `capacity` ?',
    answer: `\`capacity\` est le nombre de cases **réservées** dans \`array\`, \`length\` le nombre de cases **utilisées**. Tant que \`length < capacity\`, ajouter un élément ne coûte rien. Quand c'est plein, on agrandit avec \`realloc\` de **plusieurs cases d'un coup** (\`SIZE_STEP\` cases, ou en doublant) : on évite d'appeler \`realloc\` à chaque ajout, ce qui serait lent.`,
    points: ['capacity : cases réservées', 'length : cases utilisées', 'realloc seulement quand c\'est plein', 'agrandir de plusieurs cases d\'un coup']
  },
  {
    id: 'o-alloc-strdestroy', ch: 'allocation', skills: ['alloc.errors', 'struct.fn'], level: 3,
    q: 'On a `struct string { char *data; size_t length; };`. La structure a été allouée avec `malloc`, et son champ `data` aussi. Comment tout libérer, et dans quel ordre ?',
    answer: `Deux \`malloc\`, donc deux \`free\`, **le contenu d'abord** : \`free(str->data);\` puis \`free(str);\`. Dans l'autre ordre, après \`free(str)\`, lire \`str->data\` serait une lecture dans un bloc libéré. Faire seulement \`free(str)\` laisse \`data\` en **fuite**.`,
    points: ['un free par malloc', 'free(str->data) d\'abord', 'puis free(str)', 'sinon fuite ou lecture après libération']
  }
]);

/* ---------- chapitre 11 : listes chaînées ---------- */
add([
  {
    id: 'o-list-node', ch: 'listes', skills: ['list.linked'], level: 1,
    q: 'Écris la structure `Element` d\'une liste chaînée d\'entiers, comme dans le cours, et explique ses champs.',
    answer: `\`\`\`c
typedef struct _elem {
    int val;
    struct _elem *next;
} Element;
\`\`\`
\`val\` est la donnée ; \`next\` est l'**adresse de l'élément suivant**, \`NULL\` pour le dernier. À l'intérieur de la définition, on écrit \`struct _elem *\`, car le nom \`Element\` n'existe qu'après le \`typedef\`.`,
    points: ['un champ val pour la valeur', 'un pointeur next vers l\'élément suivant', 'NULL pour le dernier élément', 'struct _elem * à l\'intérieur de la définition']
  },
  {
    id: 'o-list-walk', ch: 'listes', skills: ['list.linked'], level: 1,
    q: 'Comment parcourt-on une liste chaînée pour afficher toutes ses valeurs, comme le fait `LL_print` ?',
    answer: `On part de la tête et on suit les \`next\` jusqu'à \`NULL\` :
\`\`\`c
for (Element *curr = head; curr != NULL; curr = curr->next)
    printf("%d -> ", curr->val);
printf("NULL\\n");
\`\`\``,
    points: ['partir de la tête', 'avancer avec curr = curr->next', 's\'arrêter quand curr vaut NULL']
  },
  {
    id: 'o-list-init', ch: 'listes', skills: ['list.linked', 'alloc.malloc'], level: 1,
    q: 'Écris la fonction `Element *init(int value)`, qui crée un élément de liste.',
    answer: `\`\`\`c
Element *init(int value)
{
    Element *new_elem = malloc(sizeof(Element));
    if (new_elem == NULL)
        return NULL;
    new_elem->val = value;
    new_elem->next = NULL;
    return new_elem;
}
\`\`\`
L'élément est alloué dans le **tas** pour survivre à la fonction ; \`next\` est mis à \`NULL\` : tout seul, il est aussi le dernier.`,
    points: ['malloc(sizeof(Element))', 'tester NULL', 'remplir val, et mettre next à NULL', 'renvoyer l\'adresse']
  },
  {
    id: 'o-list-length', ch: 'listes', skills: ['list.linked'], level: 1,
    q: 'Comment `LL_length` calcule-t-elle le nombre d\'éléments d\'une liste ?',
    answer: `Un compteur à 0, puis on parcourt la liste depuis la tête en ajoutant 1 pour chaque élément, jusqu'à \`NULL\` : \`while (curr) { count++; curr = curr->next; }\`. Il faut **tout parcourir** : c'est pour l'éviter que la structure \`List\` garde un champ \`length\`.`,
    points: ['compteur initialisé à 0', 'parcours jusqu\'à NULL en comptant', 'il faut tout parcourir (d\'où le champ length)']
  },
  {
    id: 'o-list-pushback', ch: 'listes', skills: ['list.linked'], level: 2,
    q: 'Dans `LL_push_back`, on cherche le dernier élément avec `while (curr->next) curr = curr->next;`. Pourquoi tester `curr->next` et pas `curr` ?',
    answer: `On veut s'arrêter **sur** le dernier élément, celui dont le \`next\` vaut \`NULL\`, pour pouvoir écrire \`curr->next = new_elem;\`. Avec \`while (curr)\`, on irait un cran trop loin : \`curr\` vaudrait \`NULL\` à la fin, et on n'aurait plus d'élément auquel raccrocher le nouveau.`,
    points: ['on s\'arrête sur le dernier élément', 'son next vaut NULL', 'puis curr->next = new_elem', 'avec while (curr), curr finirait à NULL']
  },
  {
    id: 'o-list-head', ch: 'listes', skills: ['list.linked', 'list.stack'], level: 2,
    q: 'Décris les étapes de `LL_push_front(Element **head, int value)`, qui ajoute une valeur au début de la liste. L\'ordre des étapes compte-t-il ?',
    answer: `1. Créer l'élément : \`Element *new_elem = init(value);\` (et renvoyer 0 s'il vaut \`NULL\`) ;
2. \`new_elem->next = *head;\` : il pointe sur l'ancienne tête ;
3. \`*head = new_elem;\` : la tête de l'appelant devient le nouvel élément.

L'ordre compte : si on change \`*head\` d'abord, on perd l'adresse de l'ancienne tête, et toute la liste avec.`,
    points: ['créer l\'élément avec init (tester NULL)', 'new_elem->next = *head', '*head = new_elem', 'dans l\'autre ordre, on perd la liste']
  },
  {
    id: 'o-list-pp', ch: 'listes', skills: ['list.stack', 'ptr.params'], level: 3,
    q: 'Pourquoi cette fonction ne marche-t-elle pas ? Pourquoi le cours utilise-t-il `Element **head` ?',
    code: String.raw`void push_front_faux(Element *head, int v)
{
    Element *e = init(v);
    e->next = head;
    head = e;
}`,
    answer: `\`head\` est une **copie** du pointeur de l'appelant : \`head = e;\` ne change que cette copie ; la variable \`list\` du \`main\` n'a pas bougé, et \`e\` est perdu (fuite). Pour modifier un \`Element *\` de l'appelant, il faut son **adresse**, un \`Element **\` : dans la fonction, \`e->next = *head; *head = e;\`, et l'appel s'écrit \`LL_push_front(&list, 5);\`. C'est indispensable pour partir d'une liste vide, ou pour ajouter ou retirer la tête.`,
    points: ['head est une copie : main ne voit pas le changement', 'e est perdu : fuite', 'passer l\'adresse : Element **', '*head = e dans la fonction, appel avec &list']
  },
  {
    id: 'o-list-trace', ch: 'listes', skills: ['list.stack', 'list.linked'], level: 2,
    q: 'Qu\'affiche ce code, avec les fonctions du cours ?',
    code: String.raw`Element *list = NULL;
for (int i = 1; i <= 3; i++)
    LL_push_front(&list, i);
LL_print(list);
LL_free(list);`,
    wrap: true, out: '3 -> 2 -> 1 -> NULL\n',
    answer: `\`3 -> 2 -> 1 -> NULL\`. Chaque valeur est ajoutée **au début** : 1 d'abord, puis 2 passe devant, puis 3. Les valeurs ressortent donc dans l'**ordre inverse** de leur ajout, comme dans une pile.`,
    points: ['3 -> 2 -> 1 -> NULL', 'chaque ajout passe devant', 'ordre inverse de l\'ajout']
  },
  {
    id: 'o-list-insert', ch: 'listes', skills: ['list.linked'], level: 3,
    q: 'Pour insérer `new_elem` après l\'élément `curr`, `LL_insert` fait d\'abord `new_elem->next = curr->next;`, puis `curr->next = new_elem;`. Que se passe-t-il si on inverse ces deux lignes ?',
    answer: `Après \`curr->next = new_elem;\`, l'adresse de la **suite de la liste** est perdue. La ligne suivante, \`new_elem->next = curr->next;\`, ferait alors pointer \`new_elem\` sur **lui-même** : boucle infinie au prochain parcours, et toute la suite de la liste en **fuite**. Il faut toujours raccrocher le nouvel élément à la suite **avant** de le raccrocher au précédent.`,
    points: ['on perd l\'adresse de la suite de la liste', 'new_elem pointerait sur lui-même', 'boucle infinie et fuite', 'raccrocher la suite d\'abord']
  },
  {
    id: 'o-list-pop', ch: 'listes', skills: ['list.free'], level: 2,
    q: 'Comment retirer un élément au milieu d\'une liste simplement chaînée, sans fuite ?',
    answer: `Il faut l'élément **précédent**, car c'est son \`next\` qui change. On avance deux curseurs ensemble, \`prev\` et \`curr\`, jusqu'à l'élément à retirer ; on lit sa valeur si besoin, on le **court-circuite** avec \`prev->next = curr->next;\`, et seulement ensuite \`free(curr);\`.`,
    points: ['il faut l\'élément précédent', 'deux curseurs prev et curr', 'prev->next = curr->next', 'free(curr) après le raccordement']
  },
  {
    id: 'o-list-free', ch: 'listes', skills: ['list.free', 'alloc.errors'], level: 2,
    q: 'Pourquoi ce code est-il faux ? Comment libérer toute la liste correctement ?',
    code: String.raw`for (Element *curr = head; curr != NULL; curr = curr->next)
    free(curr);`,
    answer: `Après \`free(curr)\`, l'incrément lit \`curr->next\` dans un élément **déjà libéré** : c'est une utilisation après libération (valgrind : *Invalid read*). Il faut **sauvegarder le suivant avant** de libérer, comme \`LL_free\` :
\`\`\`c
Element *curr = head;
while (curr) {
    Element *next = curr->next;
    free(curr);
    curr = next;
}
\`\`\``,
    points: ['curr->next est lu après free(curr)', 'sauvegarder le suivant avant le free', 'boucler jusqu\'à NULL']
  },
  {
    id: 'o-list-clear', ch: 'listes', skills: ['list.free', 'alloc.errors'], level: 3,
    q: 'Quel est le problème de cette fonction ?',
    code: String.raw`void ll_clear(List *l)
{
    l->first = NULL;
    l->last = NULL;
    l->length = 0;
}`,
    answer: `La liste paraît vide, mais **aucun élément n'est libéré** : leurs adresses sont perdues, c'est une **fuite** (valgrind : *definitely lost*). Il faut d'abord parcourir la liste et libérer chaque élément (en sauvegardant \`next\` avant), comme \`ll_free\`, puis remettre les champs à zéro.`,
    points: ['les éléments ne sont pas libérés', 'leurs adresses sont perdues : fuite', 'libérer chaque élément d\'abord', 'puis remettre first, last et length à zéro']
  },
  {
    id: 'o-list-stack', ch: 'listes', skills: ['list.stack'], level: 2,
    q: 'Qu\'est-ce qu\'une pile, et pourquoi une liste chaînée convient-elle bien pour la programmer ? Donne un exemple d\'utilisation.',
    answer: `Dans une **pile** (*stack*), le dernier élément ajouté est le premier retiré (*LIFO*, comme une pile d'assiettes). \`push\` ajoute et \`pop\` retire, toujours **au même bout**. Avec une liste chaînée, ce bout est la **tête** : ajouter ou retirer en tête est immédiat, sans parcours (avec \`Element **top\`). Exemple du TP : vérifier que les parenthèses, crochets et accolades d'une ligne sont bien appariés.`,
    points: ['dernier entré, premier sorti (LIFO)', 'push et pop au même bout', 'avec une liste : en tête, sans parcours', 'exemple : vérifier les parenthèses']
  },
  {
    id: 'o-list-vs', ch: 'listes', skills: ['list.linked'], level: 2,
    q: 'Quels sont les avantages et les inconvénients d\'une liste chaînée par rapport à un tableau dynamique (un vecteur) ?',
    answer: `**Liste** : insérer ou retirer en tête (ou à un endroit déjà atteint) est immédiat, sans décaler les autres éléments ni faire de \`realloc\`. **Tableau** : accès direct à la case \`i\` avec \`t[i]\`, alors que dans une liste, il faut **parcourir** \`i\` éléments ; et il prend moins de mémoire (pas de pointeur \`next\` par élément, un seul bloc).`,
    points: ['liste : insertion et suppression sans décalage', 'tableau : accès direct à la case i', 'liste : accès en parcourant', 'liste : un pointeur en plus par élément']
  },
  {
    id: 'o-list-struct', ch: 'listes', skills: ['list.double'], level: 2,
    q: 'Quel est l\'intérêt d\'une structure `List` avec `first`, `last` et `length`, et d\'un double chaînage ?',
    answer: `\`last\` permet d'**ajouter en fin sans parcourir** la liste ; \`length\` donne la **taille sans compter**. Le double chaînage (un pointeur \`prev\` en plus de \`next\` dans chaque \`Element\`) permet de **parcourir à l'envers** et de **retirer un élément** dont on connaît seulement l'adresse. En échange, il y a plus de pointeurs à mettre à jour à chaque opération.`,
    points: ['last : ajout en fin rapide', 'length : taille directe', 'prev : parcours à l\'envers, suppression facile', 'plus de pointeurs à maintenir']
  },
  {
    id: 'o-list-dpush', ch: 'listes', skills: ['list.double'], level: 2,
    q: 'Dans `ll_push_back(List *l, int val)`, pourquoi faut-il traiter à part le cas où `l->last` vaut `NULL` ?',
    answer: `\`l->last == NULL\` veut dire que la liste est **vide** : le nouvel élément devient aussi le **premier**, donc \`l->first = new_elem;\`. Sinon, on le raccroche après l'ancien dernier avec \`l->last->next = new_elem;\` (impossible si \`l->last\` vaut \`NULL\`). Dans les deux cas : \`new_elem->prev = l->last;\`, \`l->last = new_elem;\` et \`l->length++;\`.`,
    points: ['last NULL : la liste est vide', 'le nouvel élément devient aussi first', 'sinon l->last->next = new_elem', 'mettre à jour prev, last et length']
  },
  {
    id: 'o-list-poplast', ch: 'listes', skills: ['list.double', 'list.free'], level: 3,
    q: 'Dans une liste doublement chaînée avec `first`, `last` et `length`, comment retirer le dernier élément ? Quel cas faut-il traiter à part ?',
    answer: `On garde le futur dernier, \`Element *new_last = l->last->prev;\`, on libère \`l->last\`, puis \`new_last->next = NULL;\`, \`l->last = new_last;\` et \`l->length--;\`. Grâce à \`prev\`, pas besoin de parcourir. Cas à part : s'il n'y a **qu'un élément**, \`new_last\` vaudrait \`NULL\` : on libère l'élément et on remet \`first\` et \`last\` à \`NULL\`. Et si la liste est vide, il n'y a rien à retirer.`,
    points: ['new_last = l->last->prev', 'libérer l\'ancien dernier, new_last->next = NULL', 'mettre à jour last et length', 'un seul élément : first et last à NULL']
  }
]);

/* ---------- chapitre 12 : préprocesseur, compilation séparée, Makefile ---------- */
add([
  {
    id: 'o-mod-steps', ch: 'modules', skills: ['mod.proto'], level: 1,
    q: 'Quelles sont les grandes étapes entre un fichier `.c` et un exécutable ?',
    answer: `1. **Préprocesseur** : traite \`#include\`, \`#define\`… (\`gcc -E\`) ;
2. **compilation** : traduit le C en assembleur (\`gcc -S\`) ;
3. **assemblage** : produit un fichier objet \`.o\` (\`gcc -c\`) ;
4. **édition de liens** : relie les \`.o\` et les bibliothèques pour faire l'exécutable.`,
    points: ['préprocesseur', 'compilation', 'assemblage : fichier .o', 'édition de liens']
  },
  {
    id: 'o-mod-guard', ch: 'modules', skills: ['mod.pp'], level: 2,
    q: 'À quoi servent ces trois lignes, au début et à la fin d\'un fichier `.h` ?',
    code: String.raw`#ifndef PILE_H
#define PILE_H
/* ... */
#endif`,
    answer: `C'est une **garde d'inclusion**. La première fois, \`PILE_H\` n'est pas défini : on garde le contenu et on définit \`PILE_H\`. Si le \`.h\` est inclus une deuxième fois (directement ou par un autre \`.h\`), \`PILE_H\` est défini et tout le contenu est sauté. Cela évite les **redéfinitions** (une structure définie deux fois est une erreur).`,
    points: ['évite d\'inclure deux fois le même .h', 'première fois : contenu gardé et PILE_H défini', 'fois suivantes : contenu sauté', 'évite les erreurs de redéfinition']
  },
  {
    id: 'o-mod-separate', ch: 'modules', skills: ['mod.separate'], level: 2,
    q: 'On a `main.c`, `pile.c` et `pile.h`. Quelles commandes gcc donnent l\'exécutable `prog` par compilation séparée ?',
    answer: `\`gcc -Wall -c pile.c\` (donne \`pile.o\`), \`gcc -Wall -c main.c\` (donne \`main.o\`), puis l'édition de liens : \`gcc pile.o main.o -o prog\`. On ne compile **pas** le \`.h\` : il est inclus par les \`.c\`. L'intérêt : ne recompiler que les fichiers modifiés.`,
    points: ['gcc -c sur chaque .c donne un .o', 'on ne compile pas le .h', 'édition de liens des .o avec -o prog', 'ne recompiler que ce qui change']
  },
  {
    id: 'o-mod-lm', ch: 'modules', skills: ['mod.proto'], level: 2,
    q: 'Un programme utilise `sqrt` et inclut `math.h`, mais l\'édition de liens échoue avec « undefined reference to sqrt ». Pourquoi, et comment corriger ?',
    answer: `\`math.h\` ne contient que la **déclaration** de \`sqrt\` ; son **code** est dans la bibliothèque mathématique \`libm\`, qu'il faut lier avec **\`-lm\`**, à la fin de la commande : \`gcc prog.c -o prog -lm\`.`,
    points: ['le .h ne donne que la déclaration', 'le code est dans la bibliothèque libm', 'ajouter -lm à l\'édition de liens']
  },
  {
    id: 'o-mod-make', ch: 'modules', skills: ['mod.make'], level: 2,
    q: 'Explique cette règle de Makefile.',
    code: 'prog: main.o pile.o\n\tgcc main.o pile.o -o prog',
    lang: 'make',
    answer: `\`prog\` est la **cible**, \`main.o pile.o\` sont ses **dépendances**, et la ligne suivante, qui commence obligatoirement par une **tabulation**, est la **commande** qui fabrique la cible. \`make\` ne la lance que si \`prog\` n'existe pas ou si une dépendance est **plus récente** que \`prog\` (il compare les dates).`,
    points: ['prog : la cible', 'main.o pile.o : les dépendances', 'la commande commence par une tabulation', 'refaite seulement si une dépendance est plus récente']
  },
  {
    id: 'o-mod-macro', ch: 'modules', skills: ['mod.pp'], level: 3,
    q: 'Avec cette macro, que vaut `CARRE(2 + 1)` ? Pourquoi, et comment corriger ?',
    code: String.raw`#define CARRE(x) x * x`,
    answer: `Une macro est un **remplacement de texte** : \`CARRE(2 + 1)\` devient \`2 + 1 * 2 + 1\`, qui vaut **5** (la multiplication passe avant), et non 9. Correction : des parenthèses partout, \`#define CARRE(x) ((x) * (x))\`.`,
    points: ['une macro remplace du texte', 'on obtient 2 + 1 * 2 + 1', 'cela vaut 5', 'parenthèses autour de x et de l\'ensemble']
  },
  {
    id: 'o-mod-define', ch: 'modules', skills: ['mod.pp'], level: 1,
    q: 'Que fait `#define TAILLE 100` ? Pourquoi n\'y a-t-il ni signe égal ni point-virgule ?',
    answer: `C'est une directive du **préprocesseur** : avant la compilation, chaque \`TAILLE\` du code est **remplacé par le texte** \`100\`. Ce n'est pas une instruction C mais un remplacement de texte : tout ce qui suit le nom est recopié tel quel, donc un \`=\` ou un \`;\` serait recopié aussi.`,
    points: ['directive du préprocesseur', 'remplacement de texte avant la compilation', 'tout ce qui suit le nom est recopié, = ou ; compris']
  },
  {
    id: 'o-mod-definetrap', ch: 'modules', skills: ['mod.pp'], level: 3,
    q: 'Avec cette ligne, `int t[N];` provoque une erreur de compilation étrange. Pourquoi ?',
    code: String.raw`#define N 10;`,
    answer: `Le point-virgule fait partie du texte de remplacement : \`int t[N];\` devient \`int t[10;];\`, ce qui n'est pas du C valide. gcc signale l'erreur sur la ligne qui **utilise** \`N\`, pas sur le \`#define\`. Il faut écrire \`#define N 10\`, sans point-virgule.`,
    points: ['le ; est recopié avec la valeur', 'int t[N]; devient int t[10;];', 'l\'erreur apparaît là où N est utilisé', 'pas de point-virgule dans un #define']
  },
  {
    id: 'o-mod-debug', ch: 'modules', skills: ['mod.pp'], level: 2,
    q: 'Que fait ce code, et à quoi sert l\'option `-DDEBUG` de gcc ?',
    code: String.raw`#ifdef DEBUG
printf("x = %d\n", x);
#endif`,
    answer: `Le \`printf\` n'est gardé que si la macro \`DEBUG\` est **définie** ; sinon, le préprocesseur le supprime avant la compilation. \`gcc -DDEBUG prog.c\` définit \`DEBUG\` (elle vaut alors 1) depuis la ligne de commande, comme un \`#define DEBUG\` en haut du fichier. On active ainsi les messages de débogage **sans modifier le code**.`,
    points: ['le code n\'est gardé que si DEBUG est défini', '-D définit une macro depuis la ligne de commande', 'messages de débogage activés sans modifier le code']
  },
  {
    id: 'o-mod-which', ch: 'modules', skills: ['mod.proto'], level: 2,
    q: 'Quelle étape de la compilation signale chacune de ces erreurs : `fatal error: pile.h: No such file or directory`, `expected \';\' before \'}\'`, et `undefined reference to \'empiler\'` ?',
    answer: `- Fichier \`.h\` introuvable : le **préprocesseur** (c'est lui qui traite les \`#include\`) ;
- point-virgule manquant : la **compilation** (l'analyse du C) ;
- *undefined reference* : l'**édition de liens** : \`empiler\` est déclarée, mais son code n'est dans aucun \`.o\` ni aucune bibliothèque donnés à gcc (on a oublié \`pile.o\` ou \`pile.c\`).`,
    points: ['fichier .h introuvable : préprocesseur', 'point-virgule manquant : compilation', 'undefined reference : édition de liens', 'il manque le .o ou le .c qui définit la fonction']
  },
  {
    id: 'o-mod-hc', ch: 'modules', skills: ['mod.separate'], level: 2,
    q: 'Dans un module `pile`, que met-on dans `pile.h`, et que met-on dans `pile.c` ?',
    answer: `\`pile.h\` contient ce que les **autres fichiers doivent connaître** : la garde d'inclusion, les \`#define\`, les définitions de types (\`struct\`, \`typedef\`) et les **prototypes** des fonctions. \`pile.c\` contient le **code** des fonctions, et commence par \`#include "pile.h"\`. On ne met pas le code des fonctions dans le \`.h\` : inclus par deux \`.c\`, il serait défini deux fois.`,
    points: ['.h : prototypes, types, #define, garde d\'inclusion', '.c : le code des fonctions', 'le .c inclut son .h', 'pas de code de fonction dans le .h']
  },
  {
    id: 'o-mod-quotes', ch: 'modules', skills: ['mod.separate'], level: 1,
    q: 'Quelle différence y a-t-il entre `#include <stdio.h>` et `#include "pile.h"` ?',
    answer: `Avec les **chevrons**, le préprocesseur cherche le fichier dans les dossiers du **système** (les en-têtes de la bibliothèque standard). Avec les **guillemets**, il cherche d'abord dans le **dossier du fichier** qui contient l'\`#include\` : c'est la forme à utiliser pour tes propres \`.h\`.`,
    points: ['chevrons : dossiers du système', 'guillemets : d\'abord le dossier du fichier', 'guillemets pour ses propres .h']
  },
  {
    id: 'o-mod-auto', ch: 'modules', skills: ['mod.make'], level: 2,
    q: 'Dans ce Makefile, que valent `$@`, `$^` et `$<` ?',
    code: 'notes: main.o stats.o\n\t$(CC) $^ -o $@\n\nmain.o: main.c stats.h\n\t$(CC) $(CFLAGS) -c $<',
    lang: 'make',
    answer: `Ce sont des **variables automatiques** : \`$@\` est la **cible** de la règle (\`notes\`) ; \`$^\` est la liste de **toutes les dépendances** (\`main.o stats.o\`) ; \`$<\` est la **première dépendance** (\`main.c\`). Si \`CC\` vaut \`gcc\` et \`CFLAGS\` vaut \`-Wall -Wextra\`, la première règle lance donc \`gcc main.o stats.o -o notes\`, et la deuxième \`gcc -Wall -Wextra -c main.c\`.`,
    points: ['$@ : la cible', '$^ : toutes les dépendances', '$< : la première dépendance', 'on n\'a pas à répéter les noms de fichiers']
  },
  {
    id: 'o-mod-vars', ch: 'modules', skills: ['mod.make'], level: 1,
    q: 'Dans un Makefile, à quoi servent les lignes `CC = gcc` et `CFLAGS = -Wall -Wextra` ?',
    answer: `Ce sont des **variables** : on les utilise avec \`$(CC)\` et \`$(CFLAGS)\` dans les commandes. Le compilateur et les options sont écrits **une seule fois** : pour ajouter \`-g\` partout, on change une seule ligne.`,
    points: ['variables du Makefile', 'utilisées avec $(CC) et $(CFLAGS)', 'une seule ligne à modifier']
  },
  {
    id: 'o-mod-rebuild', ch: 'modules', skills: ['mod.make'], level: 3,
    q: 'Un Makefile a les règles `main.o: main.c stats.h`, `stats.o: stats.c stats.h` et `notes: main.o stats.o`. Qu\'est-ce que `make` refait si on modifie seulement `stats.h` ? Et seulement `main.c` ?',
    answer: `Si \`stats.h\` change : \`main.o\` **et** \`stats.o\` en dépendent, ils sont donc recompilés tous les deux, puis \`notes\` est refait (édition de liens). Si seul \`main.c\` change : seulement \`main.o\`, puis \`notes\` ; \`stats.o\` est déjà à jour. \`make\` compare les **dates** : une cible est refaite si l'une de ses dépendances est plus récente qu'elle.`,
    points: ['stats.h modifié : main.o et stats.o recompilés', 'main.c modifié : seulement main.o', 'notes refait dans les deux cas', 'make compare les dates des fichiers']
  },
  {
    id: 'o-mod-clean', ch: 'modules', skills: ['mod.make'], level: 2,
    q: 'À quoi sert cette règle, et pourquoi déclare-t-on `clean` dans `.PHONY` ?',
    code: '.PHONY: clean\nclean:\n\trm -f *.o notes',
    lang: 'make',
    answer: `\`make clean\` **supprime les fichiers produits** (les \`.o\` et l'exécutable) pour repartir de zéro. \`clean\` n'est pas un vrai fichier, et \`.PHONY\` le dit à \`make\`. Sans cela, si un fichier nommé \`clean\` existait dans le dossier, \`make\` le trouverait « à jour » (la règle n'a pas de dépendances) et ne lancerait jamais la commande.`,
    points: ['make clean supprime les .o et l\'exécutable', 'clean n\'est pas un fichier', '.PHONY : la commande est toujours lancée', 'sinon, un fichier clean bloquerait la règle']
  },
  {
    id: 'o-mod-tab', ch: 'modules', skills: ['mod.make'], level: 1,
    q: '`make` répond `Makefile:5: *** missing separator.  Stop.` Quelle est l\'erreur la plus probable ?',
    answer: `La commande de la ligne 5 commence par des **espaces** au lieu d'une **tabulation**. Dans un Makefile, chaque ligne de commande d'une règle doit commencer par une vraie tabulation (certains éditeurs la remplacent par des espaces).`,
    points: ['des espaces au lieu d\'une tabulation', 'les commandes doivent commencer par une tabulation', 'à la ligne 5']
  },
  {
    id: 'o-mod-multidef', ch: 'modules', skills: ['mod.separate'], level: 3,
    q: 'La fonction `afficher` est écrite en entier dans `outils.h`, inclus par `main.c` et par `outils.c`. L\'édition de liens échoue avec *multiple definition of \'afficher\'*. Pourquoi ? La garde d\'inclusion n\'aide-t-elle pas ?',
    answer: `Chaque \`.c\` est compilé **séparément** : \`main.o\` et \`outils.o\` contiennent donc chacun une copie du code de \`afficher\`, et l'éditeur de liens trouve **deux définitions**. La garde d'inclusion empêche seulement d'inclure deux fois le \`.h\` **dans un même \`.c\`**, pas dans deux \`.c\` différents. Solution : seulement le **prototype** dans le \`.h\`, et le code dans \`outils.c\`.`,
    points: ['chaque .c est compilé séparément', 'chaque .o contient sa copie de la fonction', 'la garde ne protège qu\'à l\'intérieur d\'un même .c', 'prototype dans le .h, code dans le .c']
  }
]);

/* ---------- chapitre 13 : entrées, sorties, fichiers ---------- */
add([
  {
    id: 'o-files-fopen', ch: 'fichiers', skills: ['files.io'], level: 1,
    q: 'Comment ouvre-t-on un fichier texte en lecture en C, et que faut-il vérifier ?',
    answer: `\`FILE *f = fopen("donnees.txt", "r");\` puis **tester** \`if (f == NULL)\` (fichier absent, pas les droits…). On lit avec \`fscanf\`, \`fgets\` ou \`fgetc\`, et on termine par \`fclose(f);\`. Les autres modes : \`"w"\` crée ou écrase, \`"a"\` ajoute à la fin.`,
    points: ['fopen avec le nom et le mode "r"', 'tester NULL', 'fclose à la fin', 'modes w (écrase) et a (ajoute)']
  },
  {
    id: 'o-files-eof', ch: 'fichiers', skills: ['files.io', 'fn.scanf'], level: 2,
    q: 'Comment lire des entiers avec `scanf` jusqu\'à la fin de l\'entrée ?',
    answer: `On utilise la **valeur de retour** de \`scanf\` : le nombre de valeurs lues. \`while (scanf("%d", &x) == 1) { ... }\` : elle vaut 1 si un entier a été lu, 0 si le texte n'est pas un nombre, et \`EOF\` à la fin de l'entrée.`,
    points: ['scanf renvoie le nombre de valeurs lues', 'boucle tant que scanf renvoie 1', 'EOF à la fin de l\'entrée']
  },
  {
    id: 'o-files-redir', ch: 'fichiers', skills: ['files.io'], level: 1,
    q: 'Que font les redirections `./prog < entree.txt` et `./prog > sortie.txt` ?',
    answer: `\`<\` : l'**entrée standard** (ce que lit \`scanf\`) vient du fichier au lieu du clavier. \`>\` : la **sortie standard** (ce qu'écrit \`printf\`) va dans le fichier, qui est écrasé, au lieu de l'écran. Le programme n'a pas besoin d'être modifié.`,
    points: ['< : stdin vient du fichier', '> : stdout va dans le fichier', '> écrase le fichier', 'le programme ne change pas']
  },
  {
    id: 'o-files-getchar', ch: 'fichiers', skills: ['files.io', 'str.char'], level: 2,
    q: 'Pourquoi la variable qui reçoit `getchar()` doit-elle être un `int`, et pas un `char` ?',
    answer: `\`getchar\` renvoie soit un caractère (une valeur de 0 à 255), soit **\`EOF\`** (en général -1), qui doit être **différent de tous les caractères**. Un \`char\` ne peut pas représenter ces 257 valeurs : \`EOF\` serait confondu avec un vrai caractère, ou jamais détecté.`,
    points: ['getchar renvoie un int', 'EOF doit être distinct de tous les caractères', 'un char ne peut pas contenir toutes ces valeurs']
  },
  {
    id: 'o-files-stderr', ch: 'fichiers', skills: ['files.io'], level: 2,
    q: 'À quoi sert `fprintf(stderr, ...)` ?',
    answer: `À écrire sur la **sortie d'erreur**, distincte de la sortie standard. Les messages d'erreur restent visibles à l'écran même quand la sortie standard est redirigée dans un fichier (\`>\` ne redirige que la sortie standard ; \`2>\` redirige la sortie d'erreur).`,
    points: ['écrit sur la sortie d\'erreur', 'séparée de la sortie standard', 'pas redirigée par >']
  },
  {
    id: 'o-files-modes', ch: 'fichiers', skills: ['files.io'], level: 1,
    q: 'Que se passe-t-il quand on ouvre un fichier avec le mode `"r"`, `"w"` ou `"a"`, selon que le fichier existe déjà ou non ?',
    answer: `- \`"r"\` (*read*, lecture) : le fichier doit exister, sinon \`fopen\` renvoie \`NULL\` ;
- \`"w"\` (*write*, écriture) : s'il existe, il est **vidé** ; sinon, il est créé ;
- \`"a"\` (*append*, ajout) : on écrit **à la fin**, sans rien effacer ; s'il n'existe pas, il est créé.`,
    points: ['r : lecture, échoue si le fichier n\'existe pas', 'w : vide le fichier, ou le crée', 'a : écrit à la fin, ou crée le fichier']
  },
  {
    id: 'o-files-write', ch: 'fichiers', skills: ['files.io'], level: 1,
    q: 'Écris le code qui enregistre les carrés des entiers de 1 à 10 dans le fichier `carres.txt`, un par ligne.',
    answer: `\`\`\`c
FILE *f = fopen("carres.txt", "w");
if (f == NULL) {
    perror("carres.txt");
    return 1;
}
for (int i = 1; i <= 10; i++)
    fprintf(f, "%d\\n", i * i);
fclose(f);
\`\`\`
\`fprintf\` s'utilise comme \`printf\`, avec le fichier en **premier** argument.`,
    points: ['fopen en mode "w"', 'tester NULL', 'fprintf(f, …) dans une boucle', 'fclose à la fin']
  },
  {
    id: 'o-files-fgets', ch: 'fichiers', skills: ['files.io', 'str.basics'], level: 2,
    q: 'Comment lire un fichier ligne par ligne avec `fgets` ? Que contient la chaîne lue ?',
    answer: `\`char ligne[100]; while (fgets(ligne, sizeof(ligne), f) != NULL) { ... }\`. \`fgets\` lit au plus \`taille − 1\` caractères et s'arrête **après** le \`'\\n'\`, qu'elle **garde** dans la chaîne ; puis elle ajoute le \`'\\0'\`. Elle renvoie \`NULL\` à la fin du fichier, ce qui arrête la boucle.`,
    points: ['fgets(ligne, taille, f)', 'lit au plus taille − 1 caractères', 'le \\n est gardé dans la chaîne', 'renvoie NULL à la fin']
  },
  {
    id: 'o-files-ctrld', ch: 'fichiers', skills: ['files.io'], level: 1,
    q: 'Un programme lit jusqu\'à la fin de l\'entrée. Au clavier, comment lui signaler que l\'entrée est finie ?',
    answer: `Avec **Ctrl+D** (sous Linux et macOS), en début de ligne : les fonctions de lecture voient alors la fin de l'entrée, et \`scanf\` comme \`getchar\` renvoient \`EOF\`. Ctrl+C, lui, **arrête** le programme brutalement.`,
    points: ['Ctrl+D', 'en début de ligne', 'les lectures renvoient EOF', 'Ctrl+C arrête le programme']
  },
  {
    id: 'o-files-count', ch: 'fichiers', skills: ['files.io'], level: 2,
    q: 'Comment compter le nombre de caractères et de lignes de l\'entrée standard ?',
    answer: `\`\`\`c
int c, nc = 0, nl = 0;
while ((c = getchar()) != EOF) {
    nc++;
    if (c == '\\n')
        nl++;
}
\`\`\`
On lit **caractère par caractère** jusqu'à \`EOF\` ; chaque \`'\\n'\` termine une ligne. Avec \`./compte < texte.txt\`, on compte le contenu d'un fichier.`,
    points: ['boucle de getchar jusqu\'à EOF', 'c de type int', 'compter tous les caractères', 'compter les \\n pour les lignes']
  },
  {
    id: 'o-files-paren', ch: 'fichiers', skills: ['files.io', 'fn.ops'], level: 3,
    q: 'Pourquoi faut-il des parenthèses dans `while ((c = getchar()) != EOF)` ? Que se passerait-il sans ?',
    answer: `\`!=\` est **prioritaire** sur \`=\`. Sans parenthèses, \`c = getchar() != EOF\` se lit \`c = (getchar() != EOF)\` : \`c\` reçoit le **résultat de la comparaison**, 1 ou 0, et non plus le caractère lu. La boucle s'arrête bien à la fin, mais les caractères sont perdus.`,
    points: ['!= est prioritaire sur =', 'sans parenthèses, c reçoit 1 ou 0', 'le caractère lu est perdu']
  },
  {
    id: 'o-files-fclose', ch: 'fichiers', skills: ['files.io', 'alloc.errors'], level: 2,
    q: 'Que risque-t-on si on oublie `fclose` ?',
    answer: `Les écritures passent par un **tampon** en mémoire : sans \`fclose\`, la fin des données peut ne **jamais être écrite** dans le fichier (si le programme plante, par exemple). \`fopen\` alloue aussi une structure \`FILE\`, que valgrind signale comme non libérée. Et le nombre de fichiers ouverts en même temps est limité.`,
    points: ['les données en tampon peuvent ne pas être écrites', 'la structure FILE n\'est pas libérée (valgrind)', 'nombre de fichiers ouverts limité']
  },
  {
    id: 'o-files-fscanf', ch: 'fichiers', skills: ['files.io', 'fn.scanf'], level: 2,
    q: 'Chaque ligne d\'un fichier contient un numéro et une note, par exemple `12 15.5`. Comment lire tout le fichier avec `fscanf` ?',
    answer: `\`int id; double note; while (fscanf(f, "%d %lf", &id, &note) == 2) { ... }\`. \`fscanf\` marche comme \`scanf\`, avec le fichier en premier argument, et renvoie le **nombre de valeurs lues** : on continue tant qu'elle en lit **2**. À la fin du fichier, elle renvoie \`EOF\` ; sur une ligne mal formée, moins de 2.`,
    points: ['fscanf(f, "%d %lf", &id, &note)', '%lf pour un double', 'boucle tant que le retour vaut 2', 'EOF à la fin du fichier']
  },
  {
    id: 'o-files-upper', ch: 'fichiers', skills: ['files.io', 'str.char'], level: 2,
    q: 'Comment écrire un programme `maj` qui recopie son entrée en mettant les lettres en majuscules ? Comment l\'utiliser sur un fichier ?',
    answer: `\`int c; while ((c = getchar()) != EOF) putchar(toupper(c));\` (avec \`<ctype.h>\`), ou \`c - 'a' + 'A'\` pour les minuscules. Avec les redirections, sans changer le programme : \`./maj < texte.txt > MAJ.txt\` lit \`texte.txt\` et écrit le résultat dans \`MAJ.txt\`.`,
    points: ['boucle de getchar jusqu\'à EOF', 'toupper ou calcul ASCII', 'putchar pour écrire', 'redirections < et >']
  }
]);

})(typeof globalThis !== 'undefined' ? globalThis : this);
