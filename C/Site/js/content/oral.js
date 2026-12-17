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
  }
]);

/* ---------- chapitre 11 : listes chaînées ---------- */
add([
  {
    id: 'o-list-node', ch: 'listes', skills: ['list.linked'], level: 1,
    q: 'Écris la structure d\'un maillon de liste chaînée d\'entiers et explique ses champs.',
    answer: `\`\`\`c
typedef struct maillon {
    int val;
    struct maillon *suiv;
} Maillon;
\`\`\`
\`val\` est la donnée ; \`suiv\` est l'**adresse du maillon suivant**, \`NULL\` pour le dernier. À l'intérieur, on écrit \`struct maillon *\` car le nom \`Maillon\` n'existe pas encore.`,
    points: ['un champ pour la valeur', 'un pointeur vers le maillon suivant', 'NULL pour le dernier maillon', 'struct maillon * à l\'intérieur de la définition']
  },
  {
    id: 'o-list-walk', ch: 'listes', skills: ['list.linked'], level: 1,
    q: 'Comment parcourt-on une liste chaînée pour afficher toutes ses valeurs ?',
    answer: `On part de la tête et on suit les \`suiv\` jusqu'à \`NULL\` :
\`\`\`c
for (Maillon *m = tete; m != NULL; m = m->suiv)
    printf("%d\\n", m->val);
\`\`\``,
    points: ['partir de la tête', 'avancer avec m = m->suiv', 's\'arrêter quand m vaut NULL']
  },
  {
    id: 'o-list-head', ch: 'listes', skills: ['list.linked'], level: 2,
    q: 'Décris les étapes pour insérer une valeur en tête d\'une liste chaînée.',
    answer: `1. Allouer un maillon avec \`malloc\` (et tester \`NULL\`) ;
2. remplir sa valeur ;
3. \`nouveau->suiv = tete;\` : il pointe sur l'ancienne tête ;
4. \`tete = nouveau;\`.

L'ordre compte. Comme la tête change, la fonction doit **renvoyer** la nouvelle tête, ou recevoir l'adresse de la tête (\`Maillon **\`).`,
    points: ['allouer un maillon avec malloc', 'nouveau->suiv = ancienne tête', 'la tête devient le nouveau maillon', 'renvoyer la nouvelle tête ou passer un pointeur de pointeur']
  },
  {
    id: 'o-list-free', ch: 'listes', skills: ['list.free', 'alloc.errors'], level: 2,
    q: 'Pourquoi ce code est-il faux ? Comment libérer toute la liste correctement ?',
    code: String.raw`for (m = tete; m != NULL; m = m->suiv)
    free(m);`,
    answer: `Après \`free(m)\`, l'incrément lit \`m->suiv\` dans un maillon **déjà libéré** : utilisation après libération. Il faut **sauvegarder le suivant avant** de libérer :
\`\`\`c
while (tete != NULL) {
    Maillon *suiv = tete->suiv;
    free(tete);
    tete = suiv;
}
\`\`\``,
    points: ['m->suiv est lu après free(m)', 'sauvegarder le suivant avant le free', 'boucler jusqu\'à NULL']
  },
  {
    id: 'o-list-pp', ch: 'listes', skills: ['list.stack', 'ptr.params'], level: 3,
    q: 'Pourquoi une fonction qui ajoute en tête de liste prend-elle parfois un paramètre `Maillon **tete` ?',
    answer: `Elle doit **modifier le pointeur de tête de l'appelant**. Pour modifier un \`int\`, on passe un \`int *\` ; pour modifier un \`Maillon *\`, on passe un \`Maillon **\`. Dans la fonction : \`nouveau->suiv = *tete; *tete = nouveau;\`, et l'appel s'écrit \`ajouter(&liste, 5);\`. L'autre solution est de renvoyer la nouvelle tête.`,
    points: ['la fonction modifie la variable tête de l\'appelant', 'il faut donc son adresse', '*tete = nouveau dans la fonction', 'appel avec &liste']
  },
  {
    id: 'o-list-struct', ch: 'listes', skills: ['list.double'], level: 2,
    q: 'Quel est l\'intérêt d\'une structure liste avec `first`, `last` et `length`, et d\'un double chaînage ?',
    answer: `\`last\` permet d'**ajouter en fin sans parcourir** la liste ; \`length\` donne la **taille sans compter**. Le double chaînage (un pointeur \`prev\` en plus de \`next\`) permet de **parcourir à l'envers** et de **retirer un maillon** dont on connaît seulement l'adresse. En échange, il y a plus de pointeurs à mettre à jour à chaque opération.`,
    points: ['last : ajout en fin rapide', 'length : taille directe', 'prev : parcours à l\'envers, suppression facile', 'plus de pointeurs à maintenir']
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
  }
]);

})(typeof globalThis !== 'undefined' ? globalThis : this);
