/* Révisions C : chapitre 6 — Caractères et chaînes de caractères, argc/argv
   (TP, parties 4 et 5 : exercices 15, 16, 18, 19, 20, 21). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'chaines');

const ASCII_OUT = (() => {
  let s = '';
  for (let c = 0; c < 128; c++) {
    s += (c < 32 || c === 127) ? '0x' + c.toString(16).padStart(2, '0') + ' ' : '   ' + String.fromCharCode(c) + ' ';
    if ((c + 1) % 16 === 0) s += '\n';
  }
  return s;
})();

// fichiers simple_words.c et simple_words.in du TP (recréés)
const SW_IN = 'Le langage C est un langage imperatif\ncree par Dennis Ritchie\npour ecrire le systeme Unix\n';
const SW_C = String.raw`#include <stdio.h>
#include <stdlib.h>

int main() {
    char input[128];

    while (scanf("%s", input) > 0) {
        printf("input: %s\n", input);
    }

    return EXIT_SUCCESS;
}
`;
const words = SW_IN.split(/\s+/).filter(Boolean);
const cnt = (w, c) => w.split('').filter((x) => x === c).length;
const SW_OUT0 = words.map((w) => `input: ${w}\n`).join('');
const SW_OUT1 = words.map((w) => `input: ${w}\nLetters: ${w.length} -- 'e': ${cnt(w, 'e')}\n`).join('');
const SW_OUT2 = words.map((w) => `input: ${w}\nLetters: ${w.length} -- 'a': ${cnt(w, 'a')} -- 'i': ${cnt(w, 'i')}\n`).join('');

const ARGS_C = String.raw`#include <stdio.h>
#include <stdlib.h>


int main(int argc, char *argv[])
{
    char * str;
    if (argc < 2) {
        printf("Usage: $ %s <some_arg>\n", argv[0]);
        return EXIT_FAILURE;
    } else {
        printf("Working with: %s\n", argv[1]);
        str = argv[1];
    }
    // Work here with str
    printf("La chaine \"%s\" commence par '%c'\n", str, str[0]);

    return EXIT_SUCCESS;
}
`;

const STR19_MAIN = String.raw`int main(void)
{
    char s1[100], s2[100];
    char copie[100];
    scanf("%99s %99s", s1, s2);

    printf("my_strlen(%s) = %d\n", s1, my_strlen(s1));
    my_strcpy(copie, s1);
    printf("copie : %s (%d lettres)\n", copie, my_strlen(copie));
    int c = my_strcmp(s1, s2);
    if (c < 0) {
        printf("my_strcmp(%s, %s) < 0\n", s1, s2);
    } else if (c == 0) {
        printf("my_strcmp(%s, %s) = 0\n", s1, s2);
    } else {
        printf("my_strcmp(%s, %s) > 0\n", s1, s2);
    }
    return 0;
}
`;
const STR19_STARTER = String.raw`#include <stdio.h>

int my_strlen(char *s) {
    // À compléter : nombre de caractères avant le '\0'
}

void my_strcpy(char *dst, char *src) {
    // À compléter : copie src dans dst, '\0' compris
}

int my_strcmp(char *s1, char *s2) {
    // À compléter : < 0, 0 ou > 0
}

` + STR19_MAIN;
const STR19_SOL = String.raw`#include <stdio.h>

int my_strlen(char *s) {
    int i = 0;
    while (s[i] != '\0') {
        i++;
    }
    return i;
}

void my_strcpy(char *dst, char *src) {
    int i = 0;
    while (src[i] != '\0') {
        dst[i] = src[i];
        i++;
    }
    dst[i] = '\0';
}

int my_strcmp(char *s1, char *s2) {
    int i = 0;
    while (s1[i] == s2[i]) {
        if (s1[i] == '\0') {
            return 0;
        }
        i++;
    }
    return s1[i] - s2[i];
}

` + STR19_MAIN;

const REV_FN = String.raw`void reverse(char *s) {
    int len = strlen(s);
    for (int i = 0; i < len / 2; i++) {
        char tmp = s[i];
        s[i] = s[len - 1 - i];
        s[len - 1 - i] = tmp;
    }
}
`;
const REV_MAIN = String.raw`int main(int argc, char *argv[])
{
    if (argc < 2) {
        printf("Usage: %s <str>\n", argv[0]);
        return EXIT_FAILURE;
    }

    reverse(argv[1]);
    printf("renversee : %s\n", argv[1]);

    return EXIT_SUCCESS;
}
`;
const PAL_MAIN = String.raw`int main(int argc, char *argv[])
{
    if (argc < 2) {
        printf("Usage: %s <str>\n", argv[0]);
        return EXIT_FAILURE;
    }

    printf("palindrome (avec reverse) ? : %d\n", palindrome_reverse(argv[1]));
    printf("palindrome ? : %d\n", palindrome(argv[1]));
    return EXIT_SUCCESS;
}
`;
const isPal = (w) => w === w.split('').reverse().join('');
const palOut = (w) => `palindrome (avec reverse) ? : ${isPal(w) ? 1 : 0}\npalindrome ? : ${isPal(w) ? 1 : 0}\n`;

ch.intro = `En C, un caractère est un petit **nombre** (son code ASCII), et une chaîne de caractères est un simple **tableau de char** terminé par le caractère spécial \`'\\0'\`. Tout ce que tu sais sur les tableaux s'applique… plus ce \`'\\0'\` qu'il ne faut jamais oublier. On verra aussi \`<string.h>\` et comment un programme reçoit des **arguments** tapés dans le terminal (\`argc\`, \`argv\`). TP : exercices 15, 16 et 18 à 21.`;

ch.items = [
  {
    id: 'str-char', type: 'lesson', title: 'Un caractère est un nombre', skills: ['str.char'],
    body: `## Le code ASCII

Un \`char\` occupe **1 octet** et contient un **nombre** entre −128 et 127. Pour représenter du texte, on utilise une table de correspondance, le code **ASCII** : chaque caractère a un numéro.

| Caractère | Code (décimal) | Code (hexadécimal) |
|---|---|---|
| \`'\\0'\` (caractère nul) | 0 | 0x00 |
| \`'\\n'\` (saut de ligne) | 10 | 0x0a |
| \`' '\` (espace) | 32 | 0x20 |
| \`'0'\` … \`'9'\` | 48 … 57 | 0x30 … 0x39 |
| \`'A'\` … \`'Z'\` | 65 … 90 | 0x41 … 0x5a |
| \`'a'\` … \`'z'\` | 97 … 122 | 0x61 … 0x7a |

Les 32 premiers codes (0 à 31) et le dernier (127) sont des **codes de contrôle**, pas des caractères affichables.

## Écrire un caractère

Entre **apostrophes** : \`'A'\` est exactement le nombre 65. \`char c = 'A';\` et \`char c = 65;\` font la même chose. Les guillemets \`"A"\` désignent une **chaîne** (2 octets : \`'A'\` puis \`'\\0'\`), ce n'est pas la même chose !

\`\`\`c
char c = 'A';
printf("%c %d\\n", c, c);     /* A 65 : même valeur, deux affichages */
printf("%c\\n", c + 2);       /* C : on peut calculer avec un char */
\`\`\`

## Les calculs classiques

Les lettres et les chiffres sont **consécutifs** dans la table, ce qui permet :

\`\`\`c
int v = c - '0';                       /* '7' → 7 (valeur d'un chiffre) */
if (c >= 'a' && c <= 'z') { ... }      /* c est une minuscule ? */
char maj = c - 'a' + 'A';              /* 'e' → 'E' (rang de la lettre + 'A') */
int rang = c - 'a';                    /* 'a' → 0, 'b' → 1, … */
\`\`\`

> [!attention]
> \`'0'\` (le caractère zéro, code 48) n'est **pas** \`0\` (le nombre zéro, qui est aussi \`'\\0'\`). C'est une source d'erreur classique en examen.

> [!astuce]
> \`<ctype.h>\` fournit \`isdigit(c)\`, \`isalpha(c)\`, \`isupper(c)\`, \`toupper(c)\`, \`tolower(c)\`… Mais en examen, on te demande souvent de les réécrire avec ces calculs.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    char c = 'A';
    printf("%c %d\n", c, c);
    printf("%c\n", c + 2);
    char chiffre = '7';
    printf("valeur : %d\n", chiffre - '0');
    char e = 'e';
    printf("majuscule : %c\n", e - 'a' + 'A');
    return 0;
}
`
  },
  {
    id: 'str-predict-char', type: 'predict', title: 'Prédire : calculs sur des char', skills: ['str.char', 'types.printf'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    char a = 'a';
    char z = a + 25;
    printf("%c %d\n", z, z - a);
    printf("%d\n", '9' - '0' + 1);
    printf("%c%c%c\n", 'B' + 1, 'h' - 'a' + 'A', '0' + 4);
    printf("%d %d\n", 'A' < 'a', '5' == 5);
    return 0;
}
`,
    rows: 4,
    expl: '`a + 25` donne la 26e lettre : `z`, et `z - a` vaut 25. `\'9\' - \'0\'` vaut 9, plus 1 : 10. `\'B\' + 1` = `C` ; `\'h\' - \'a\' + \'A\'` = `H` (majuscule) ; `\'0\' + 4` = `4` (le caractère). Enfin `\'A\'` (65) est plus petit que `\'a\'` (97) : 1 ; et `\'5\'` vaut 53, pas 5 : 0.'
  },
  {
    id: 'str-tp-ex16', type: 'code', title: 'TP exercice 16 : la table ASCII', skills: ['str.char', 'types.printf', 'loops.for'],
    q: `**Exercice 16 du TP.** Écrire un programme qui affiche le contenu de la table ASCII (128 éléments) sur **8 lignes** (16 éléments par ligne) en alignant correctement les colonnes.

Les 32 premiers éléments ainsi que le dernier élément sont des codes spéciaux qui ne sont pas affichables sous forme de caractère. On affichera leur valeur hexadécimale (par exemple \`0x0a\`) grâce au format printf \`"0x%02x "\`. Pour les autres, on affichera leur forme lisible avec le format \`"   %c "\` (trois espaces, le caractère, un espace), pour que chaque élément occupe 5 caractères.

*Bon à savoir* : la valeur décimale d'une variable de type \`char\` correspond à son code ASCII et on peut effectuer des opérations mathématiques sur \`char\` comme sur n'importe quel nombre.`,
    example: '0x00 0x01 0x02 0x03 0x04 0x05 0x06 0x07 0x08 0x09 0x0a 0x0b 0x0c 0x0d 0x0e 0x0f\n…\n   0    1    2    3    4    5    6    7    8    9    :    ;    <    =    >    ?\n…\n   p    q    r    s    t    u    v    w    x    y    z    {    |    }    ~ 0x7f',
    starter: '',
    tests: [{ name: 'table complète', out: ASCII_OUT }],
    noWarnings: true,
    hints: ['Une boucle sur les codes de 0 à 127. Attention au type du compteur : avec un `char`, `c < 128` est **toujours vrai** (un char ne dépasse pas 127) et la boucle ne s\'arrête jamais. Prends un `int` (ou un `unsigned char`).', 'Dans la boucle : `if (c < 32 || c == 127)` → `printf("0x%02x ", c);` sinon `printf("   %c ", c);`.', 'Saut de ligne tous les 16 éléments : `if ((c + 1) % 16 == 0) printf("\\n");`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main() {
    for (unsigned char c = 0; c < 128; ++c) {
        if (c < 32 || c == 127) {
            printf("0x%02x ", c);
        } else {
            printf("   %c ", c);
        }

        if ((c + 1) % 16 == 0) {
            printf("\n");
        }
    }

    return EXIT_SUCCESS;
}
`,
    solExpl: 'C\'est la solution du prof. Comme il le souligne : `char` étant signé, ses valeurs vont de −128 à 127 ; en cherchant à afficher toute la table ASCII, on atteint les limites de représentation du type `char` et on peut facilement introduire une erreur (boucle infinie). D\'où le `unsigned char` (0 à 255), ou plus simplement un `int`.'
  },
  {
    id: 'str-bug-char', type: 'bug', title: 'Chasse au bug : la boucle qui ne s\'arrête pas', skills: ['str.char', 'types.sizes'],
    q: `Ce programme doit afficher toutes les lettres et chiffres de la table ASCII (les codes de 0 à 127 pour lesquels le caractère est une lettre ou un chiffre), puis \`fin\`. Il ne se termine jamais. Lis l'avertissement de gcc (avec \`-Wextra\`) et corrige.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    for (char c = 0; c < 128; c++) {
        if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) {
            printf("%c", c);
        }
    }
    printf("\nfin\n");
    return 0;
}
`,
    tests: [{ name: 'lettres et chiffres', out: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz\nfin\n' }],
    noWarnings: true,
    hints: ['gcc dit « comparison is always true due to limited range of data type » : quelle est la plus grande valeur qu\'un `char` peut contenir ?', 'Un `char` va de −128 à 127 : après 127, `c++` le fait repasser à −128, donc `c < 128` reste vrai pour toujours. Déclare le compteur en `int`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    for (int c = 0; c < 128; c++) {
        if ((c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')) {
            printf("%c", c);
        }
    }
    printf("\nfin\n");
    return 0;
}
`
  },
  {
    id: 'str-intro', type: 'lesson', title: 'Une chaîne = un tableau de char + \'\\0\'', skills: ['str.basics'],
    body: `Il n'y a pas de type « texte » en C. Une **chaîne de caractères** est un **tableau de \`char\`** dont la fin est marquée par le caractère nul \`'\\0'\` (le code 0). Toutes les fonctions qui manipulent des chaînes (\`printf("%s")\`, \`strlen\`, \`strcpy\`…) avancent case par case **jusqu'à ce \`'\\0'\`**.`,
    annot: [
      { code: 'char mot[10] = "chat";', expl: 'Un tableau de 10 `char`, initialisé avec la chaîne "chat".',
        words: [['char mot[10]', 'Un tableau de 10 cases d\'un octet : la chaîne pourra contenir **au plus 9 caractères** (il faut garder une case pour le `\'\\0\'`).'], ['"chat"', 'Une chaîne **littérale** entre guillemets. Elle occupe 5 octets : `\'c\' \'h\' \'a\' \'t\' \'\\0\'` — le `\'\\0\'` est ajouté automatiquement. Les cases 5 à 9 sont mises à 0.']] },
      { code: 'printf("%s\\n", mot);', expl: '`%s` affiche les caractères à partir de l\'adresse donnée, **jusqu\'au `\'\\0\'`** (non compris) : `chat`.', words: [['%s', 'Le format des chaînes. On passe le **nom du tableau**, sans `&` ni crochets.']] },
      { code: 'mot[0] = \'C\';', expl: 'Chaque case se modifie comme dans tout tableau : maintenant `Chat`. Apostrophes pour UN caractère.' },
      { code: 'mot[2] = \'\\0\';', expl: 'On place un `\'\\0\'` en case 2 : pour printf, la chaîne s\'arrête maintenant là. `printf("%s", mot)` affiche `Ch` (les cases suivantes existent toujours, mais sont ignorées).' },
      { code: 'char s[] = "salut";', expl: 'Taille déduite : 6 cases (5 lettres + `\'\\0\'`). `sizeof(s)` vaut 6, alors que la **longueur** de la chaîne (`strlen(s)`) vaut 5.' },
      { code: 'scanf("%9s", mot);', expl: 'Lire un **mot** au clavier.',
        words: [['%9s', 'Lit un mot (s\'arrête au premier espace ou saut de ligne) et ajoute le `\'\\0\'`. Le 9 limite la lecture à 9 caractères, pour ne pas déborder des 10 cases (`%s` seul n\'a aucune limite).'], ['mot', '**Pas de `&`** : le nom d\'un tableau est déjà une adresse (celle de sa première case).']] }
    ],
    after: `## Parcourir une chaîne

On ne passe pas la longueur : on s'arrête sur le \`'\\0'\`.

\`\`\`c
for (int i = 0; s[i] != '\\0'; i++) {
    /* traiter s[i] */
}
\`\`\`

> [!attention]
> - Taille du tableau ≥ longueur + 1, **toujours**. \`char s[4] = "chat";\` ne laisse pas de place au \`'\\0'\` : la chaîne n'est pas terminée et printf lit au-delà.
> - Une chaîne s'initialise avec \`=\` **seulement à la déclaration**. Ensuite, \`mot = "chien";\` est une erreur : il faut \`strcpy(mot, "chien");\`.
> - \`char *p = "chat";\` (avec une étoile) crée un pointeur vers une chaîne **constante**, rangée dans une zone en lecture seule : \`p[0] = 'C';\` fait planter le programme (*Segmentation fault*). Le cours appelle ça une chaîne « statique ». Avec \`char p[] = "chat";\`, on a une copie modifiable dans la pile.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    char mot[10] = "chat";
    printf("%s\n", mot);
    mot[0] = 'C';
    printf("%s\n", mot);
    mot[2] = '\0';
    printf("%s\n", mot);
    char s[] = "salut";
    printf("%zu\n", sizeof(s));
    return 0;
}
`
  },
  {
    id: 'str-qcm-taille', type: 'qcm', title: 'Taille et longueur', skills: ['str.basics'],
    q: 'On déclare `char ville[] = "Paris";`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`sizeof(ville)` vaut 6.', ok: true, why: '5 lettres + le `\'\\0\'` ajouté automatiquement = 6 octets.' },
      { t: '`strlen(ville)` vaut 6.', why: '`strlen` compte les caractères **avant** le `\'\\0\'` : 5.' },
      { t: '`ville[5]` vaut `\'\\0\'`.', ok: true, why: 'Les lettres sont en cases 0 à 4, le `\'\\0\'` en case 5.' },
      { t: 'On peut ensuite écrire `ville = "Lyon";`.', why: 'Un tableau ne s\'affecte pas : `strcpy(ville, "Lyon");` (Lyon tient dans les 6 cases).' },
      { t: '`printf("%c", ville[0]);` affiche `P`.', ok: true, why: 'Une case de la chaîne est un `char` : format `%c`.' }
    ]
  },
  {
    id: 'str-predict-zero', type: 'predict', title: 'Prédire : où s\'arrête la chaîne ?', skills: ['str.basics'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    char s[20] = "bonjour";
    printf("%s\n", s);
    s[3] = '\0';
    printf("%s\n", s);
    s[3] = 's';
    s[4] = '\0';
    printf("%s\n", s);
    printf("%s\n", s + 5);
    int n = 0;
    while (s[n] != '\0') {
        n++;
    }
    printf("%d\n", n);
    return 0;
}
`,
    rows: 5,
    expl: 'Au départ `bonjour`. Avec `\'\\0\'` en case 3 : `bon`. Puis case 3 = `s`, case 4 = `\'\\0\'` : `bons`. `s + 5` est l\'adresse de la case 5 : la chaîne qui commence là est `ur` (les cases 5 et 6 contiennent toujours `u` et `r`, puis le `\'\\0\'` d\'origine en case 7). Enfin la boucle compte les caractères avant le premier `\'\\0\'` : 4.'
  },
  {
    id: 'str-lines-longueur', type: 'lines', title: 'Longueur d\'un mot, ligne par ligne', skills: ['str.basics', 'loops.for'],
    intro: 'Écris un programme qui lit un mot au clavier et affiche sa longueur, **sans utiliser strlen**. Pour l\'essai : `bonjour` doit afficher `bonjour a 7 lettres`.',
    stdin: 'bonjour\n',
    steps: [
      { ask: 'Ligne 1 : l\'include.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 3 : déclare un tableau `mot` de 50 `char`.', expect: ['char mot[50];'], indent: '    ', mistakes: [['char\\s+mot\\s*;', 'Un seul `char` ne contient qu\'un caractère : il faut un **tableau**, `char mot[50];`'], ['char\\s*\\*', 'Un pointeur seul ne réserve pas de place pour les lettres : déclare un tableau.']], expl: 'De quoi ranger un mot de 49 lettres au plus (+ le `\'\\0\'`).' },
      { ask: 'Ligne 4 : lis un mot dans `mot`, en limitant la lecture à 49 caractères.', expect: ['scanf("%49s", mot);'], indent: '    ', hint: '`scanf("%49s", mot);` — sans `&`.',
        mistakes: [['&\\s*mot', 'Pas de `&` devant un tableau : `mot` est déjà l\'adresse de la première case. (gcc avertirait : « format \'%s\' expects argument of type \'char *\', but argument 2 has type \'char (*)[50]\' ».)'], ['"%s"', 'Ça marche, mais sans limite : un mot de plus de 49 lettres déborderait du tableau. Écris `%49s`.']],
        expl: 'scanf range les lettres puis ajoute le `\'\\0\'`.' },
      { ask: 'Ligne 5 : déclare un compteur `n` qui vaut 0.', expect: ['int n = 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 6 : une boucle `while` qui continue **tant que la case `mot[n]` n\'est pas le caractère nul**.', expect: ["while (mot[n] != '\\0') {", 'while (mot[n] != 0) {', 'while (mot[n]) {'], show: "while (mot[n] != '\\0') {", indent: '    ',
        mistakes: [["'0'", '`\'0\'` est le caractère « zéro » (code 48) ! La fin de chaîne est `\'\\0\'` (code 0), avec une barre oblique inverse.'], ['"\\\\0"', 'Des apostrophes pour un caractère : `\'\\0\'`. Les guillemets désignent une chaîne.'], ['\\)\\s*;', 'Pas de `;` après la parenthèse du while.']],
        hint: "`while (mot[n] != '\\0') {`",
        expl: 'On avance tant qu\'on n\'a pas atteint la fin de la chaîne.' },
      { ask: 'Ligne 7 : dans la boucle, passe à la case suivante.', expect: ['n++;', 'n = n + 1;', 'n += 1;', '++n;'], show: 'n++;', indent: '        ', expl: 'À la sortie, n est l\'indice du `\'\\0\'`, c\'est-à-dire le nombre de caractères avant lui.' },
      { ask: 'Ligne 8 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 9 : affiche `bonjour a 7 lettres` (le mot, puis n).', expect: ['printf("%s a %d lettres\\n", mot, n);'], indent: '    ', mistakes: [['&\\s*mot', 'Pas de `&` pour afficher une chaîne : on passe le nom du tableau.']], expl: '' },
      { ask: 'Ligne 10 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 11 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'Tu viens de réécrire `strlen` : c\'est exactement ce qu\'elle fait, et c\'est une question d\'examen classique.'
  },
  {
    id: 'str-tp-ex15-shell', type: 'shell', title: 'TP exercice 15 : simple_words et la redirection <', skills: ['str.basics', 'env.run'],
    files: { 'simple_words.c': SW_C, 'simple_words.in': SW_IN }, edit: 'simple_words.c', noRunButton: true,
    q: `**Exercice 15 du TP** (début). Les fichiers \`simple_words.c\` et \`simple_words.in\` (sur Moodle, recréés ici) sont dans le dossier.

1. Compiler avec \`gcc simple_words.c -o simple_words\`.
2. Exécuter \`./simple_words < simple_words.in\`. Le programme devrait afficher une liste de mots.

Le symbole \`<\` est une **redirection** : au lieu de lire le clavier, le programme lit le contenu du fichier \`simple_words.in\` sur son **entrée standard**. Tape \`cat simple_words.in\` pour voir ce fichier.

Lis aussi le code : \`scanf("%s", input)\` renvoie le nombre de valeurs lues (1), ou une valeur négative (\`EOF\`) quand il n'y a plus rien à lire. La boucle \`while (scanf(...) > 0)\` lit donc **tous les mots**, jusqu'à la fin du fichier.`,
    goals: [
      { id: 'g', text: 'Compile `simple_words.c` en `simple_words`.', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'simple_words', expl: '' },
      { id: 'r', after: 'g', text: 'Exécute-le avec la redirection `< simple_words.in`.', check: (ev) => ev.type === 'run' && ev.result && /input: langage/.test(ev.result.stdout), expl: 'Chaque mot du fichier est lu par un appel à scanf, puis affiché. Les espaces et sauts de ligne ne font que séparer les mots.' }
    ],
    after: `> [!retenir]
> \`./prog < fichier\` envoie le contenu du fichier sur l'entrée standard (ce que lit scanf), et \`./prog > fichier\` envoie l'affichage dans un fichier au lieu de l'écran. C'est très pratique pour tester un programme sans retaper les entrées.`
  },
  {
    id: 'str-tp-ex15a', type: 'code', title: 'TP exercice 15 (1 et 2) : compter les lettres', skills: ['str.basics', 'fn.functions'],
    q: `**Exercice 15, questions 1 et 2.** Dans \`simple_words.c\` :

1. Écrire une fonction \`int count_letters(char word[128])\` qui retourne le nombre de lettres dans la variable \`word\`, **sans utiliser \`strlen\`**.
2. Écrire une fonction \`int count_letter_e(char word[128])\` qui retourne le nombre d'occurrences de la lettre \`'e'\` dans \`word\`.

Dans la boucle principale de \`main\`, après la ligne \`input: …\`, afficher pour chaque mot une ligne de la forme :

\`\`\`term
Letters: 7 -- 'e': 0
\`\`\`

« Exécuter » lance \`./simple_words < simple_words.in\`.`,
    file: 'simple_words.c',
    files: { 'simple_words.in': SW_IN },
    run: './simple_words < simple_words.in',
    starter: SW_C,
    tests: [{ name: 'simple_words.in', stdin: SW_IN, out: SW_OUT1 }, { name: 'autres mots', stdin: 'ete\nelephant zzz\n', out: "input: ete\nLetters: 3 -- 'e': 2\ninput: elephant\nLetters: 8 -- 'e': 2\ninput: zzz\nLetters: 3 -- 'e': 0\n" }],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\bstrlen\\b)', 'Sans `strlen` !'], ['count_letters\\s*\\(\\s*char', 'Écris la fonction `count_letters`.'], ['count_letter_e\\s*\\(\\s*char', 'Écris la fonction `count_letter_e`.']],
    hints: ['`count_letters` : un compteur i qui avance tant que `word[i] != \'\\0\'` ; on renvoie i.', '`count_letter_e` : on parcourt jusqu\'au `\'\\0\'`, et on incrémente un compteur quand `word[i] == \'e\'`.', 'Dans la boucle de main : `printf("Letters: %d -- \'e\': %d\\n", count_letters(input), count_letter_e(input));`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int count_letters(char word[128]) {
    int i = 0;
    while (word[i] != '\0') {
        i++;
    }
    return i;
}

int count_letter_e(char word[128]) {
    int count = 0;
    for (int i = 0; word[i] != '\0'; i++) {
        if (word[i] == 'e') {
            count++;
        }
    }
    return count;
}

int main() {
    char input[128];

    while (scanf("%s", input) > 0) {
        printf("input: %s\n", input);
        printf("Letters: %d -- 'e': %d\n", count_letters(input), count_letter_e(input));
    }

    return EXIT_SUCCESS;
}
`,
    solExpl: 'Le prof écrit `count_letters` avec une boucle `for (int i = 0; i < 128; ++i)` qui renvoie i dès qu\'elle trouve le `\'\\0\'` (et -1 si elle n\'en trouve pas dans les 128 cases) : c\'est plus prudent si le tableau pouvait ne pas contenir de `\'\\0\'`.'
  },
  {
    id: 'str-tp-ex15b', type: 'code', title: 'TP exercice 15 (3) : n\'importe quelle lettre', skills: ['str.basics', 'fn.functions'],
    q: `**Exercice 15, question 3.** Modifier la fonction \`count_letter_e\` en ajoutant un second argument afin de compter **n'importe quelle lettre** : \`int count_letter(char word[128], char c)\`.

Grâce à cette variante, afficher pour chaque mot le nombre de \`'a'\` et de \`'i'\`, sous la forme :

\`\`\`term
Letters: 7 -- 'a': 2 -- 'i': 1
\`\`\``,
    file: 'simple_words.c',
    files: { 'simple_words.in': SW_IN },
    run: './simple_words < simple_words.in',
    starter: SW_C,
    tests: [{ name: 'simple_words.in', stdin: SW_IN, out: SW_OUT2 }, { name: 'autres mots', stdin: 'aria\nmississippi\n', out: "input: aria\nLetters: 4 -- 'a': 2 -- 'i': 1\ninput: mississippi\nLetters: 11 -- 'a': 0 -- 'i': 4\n" }],
    noWarnings: true,
    must: [['count_letter\\s*\\(\\s*char\\s+\\w+\\s*\\[[^\\]]*\\]\\s*,\\s*char\\s+\\w+\\s*\\)|count_letter\\s*\\(\\s*char\\s*\\*\\s*\\w+\\s*,\\s*char\\s+\\w+\\s*\\)', 'Écris `int count_letter(char word[128], char c)` (le caractère à compter en second argument).']],
    hints: ['Reprends `count_letter_e` et remplace `\'e\'` par le paramètre `c`.', 'Dans main : `count_letter(input, \'a\')` et `count_letter(input, \'i\')`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int count_letters(char word[128]) {
    for (int i = 0; i < 128; ++i) {
        if (word[i] == '\0') {
            return i;
        }
    }

    return -1;
}

int count_letter(char word[128], char c) {
    int count = 0;

    for (int i = 0; (i < 128) && (word[i] != '\0'); ++i) {
        if (word[i] == c) {
            ++count;
        }
    }

    return count;
}

int main() {
    char input[128];

    while (scanf("%s", input) > 0) {
        printf("input: %s\n", input);
        printf("Letters: %d -- 'a': %d -- 'i': %d\n", count_letters(input),
               count_letter(input, 'a'), count_letter(input, 'i'));
    }

    return EXIT_SUCCESS;
}
`,
    solExpl: 'Les fonctions sont celles du corrigé du prof. Remarque la condition `(i < 128) && (word[i] != \'\\0\')` : grâce à l\'évaluation paresseuse de `&&`, on ne lit jamais `word[128]`.'
  },
  {
    id: 'str-lib', type: 'lesson', title: 'Les fonctions de <string.h>', skills: ['str.lib'],
    body: `\`#include <string.h>\` donne les fonctions de base sur les chaînes. Toutes s'appuient sur le \`'\\0'\` final.

| Fonction | Rôle | Exemple |
|---|---|---|
| \`strlen(s)\` | longueur (sans le \`'\\0'\`), de type \`size_t\` | \`strlen("chat")\` → 4 |
| \`strcpy(dst, src)\` | copie \`src\` dans \`dst\` (\`'\\0'\` compris) | \`strcpy(mot, "chien");\` |
| \`strcat(dst, src)\` | ajoute \`src\` à la fin de \`dst\` | \`strcat(mot, "s");\` |
| \`strcmp(s1, s2)\` | compare dans l'ordre alphabétique (ASCII) | < 0, 0 ou > 0 |
| \`strncpy\`, \`strncat\`, \`strncmp\` | versions limitées à n caractères | |
| \`strchr(s, c)\` | adresse du premier \`c\` dans \`s\` (ou \`NULL\`) | |

## strcmp en détail

\`strcmp\` compare caractère par caractère jusqu'à la première différence (ou la fin des deux chaînes) et renvoie **la différence des codes** à cet endroit :

- **0** si les chaînes sont identiques ;
- un nombre **négatif** si \`s1\` vient avant \`s2\` (\`strcmp("abc", "abd")\` : \`'c' - 'd'\` < 0) ;
- un nombre **positif** sinon. Un préfixe vient avant : \`strcmp("ab", "abc")\` < 0 (\`'\\0'\` est plus petit que tout).

\`\`\`c
if (strcmp(reponse, "oui") == 0) { ... }    /* égalité de deux chaînes */
\`\`\`

> [!attention]
> \`if (reponse == "oui")\` compile (avec un avertissement) mais compare des **adresses**, pas des textes : c'est toujours faux. Pour comparer deux chaînes : \`strcmp(...) == 0\`.

> [!attention]
> \`strcpy\` et \`strcat\` ne vérifient **rien** : c'est à toi de t'assurer que \`dst\` est assez grand (longueur finale + 1 pour le \`'\\0'\`). Sinon, débordement de tableau.

> [!examen]
> Réécrire \`strlen\`, \`strcpy\`, \`strcmp\` (exercice 19) ou \`strcat\` fait partie des questions de cours typiques.`,
    tryCode: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char mot[20] = "chat";
    printf("%zu\n", strlen(mot));
    strcpy(mot, "chien");
    strcat(mot, "s");
    printf("%s (%zu)\n", mot, strlen(mot));
    printf("%d %d %d\n", strcmp("abc", "abd") < 0, strcmp("ab", "ab"), strcmp("b", "a") > 0);
    return 0;
}
`
  },
  {
    id: 'str-qcm-cmp', type: 'qcm', title: 'Comparer et copier des chaînes', skills: ['str.lib'],
    q: 'On a `char a[20] = "ours";` et `char b[20] = "ours";`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`a == b` vaut 1.', why: '`a` et `b` sont deux tableaux différents, à deux adresses différentes : `a == b` compare les adresses et vaut 0.' },
      { t: '`strcmp(a, b) == 0` est vrai.', ok: true, why: 'Même contenu caractère par caractère.' },
      { t: '`strcmp(a, "oursin")` est négatif.', ok: true, why: '"ours" est un préfixe de "oursin" : à la case 4, `\'\\0\'` (0) < `\'i\'`.' },
      { t: '`b = "loup";` remplace le contenu de b.', why: 'Erreur de compilation : un tableau ne s\'affecte pas. `strcpy(b, "loup");`' },
      { t: 'Après `strcat(a, b);`, `a` contient "oursours" et `strlen(a)` vaut 8.', ok: true, why: 'strcat recopie b à la place du `\'\\0\'` de a, puis remet un `\'\\0\'`. Il faut 9 cases : a en a 20, ça tient.' }
    ]
  },
  {
    id: 'str-predict-lib', type: 'predict', title: 'Prédire : strcpy, strcat, strlen', skills: ['str.lib'],
    code: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char s[30] = "info";
    char t[30];
    strcpy(t, s);
    strcat(s, "rmatique");
    printf("%s %s\n", s, t);
    printf("%zu %zu\n", strlen(s), sizeof(s));
    t[2] = '\0';
    strcat(t, "x");
    printf("%s\n", t);
    printf("%d\n", strcmp(t, "inx") == 0);
    return 0;
}
`,
    rows: 4,
    expl: '`t` reçoit une copie de "info" ; `s` devient "informatique". Longueur 12, mais le tableau fait toujours 30 octets (`sizeof` donne la taille du tableau, pas de la chaîne). Puis `t` est coupé en "in", et `strcat` ajoute "x" : "inx", égal à "inx" donc 1.'
  },
  {
    id: 'str-bug-zero', type: 'bug', title: 'Chasse au bug : le \'\\0\' oublié', skills: ['str.basics'],
    q: `La fonction \`copier\` doit faire comme \`strcpy\`. Le programme doit afficher \`bonjour\` puis \`salut\`, mais la deuxième ligne est fausse. Exécute-le et corrige la fonction.`,
    starter: String.raw`#include <stdio.h>

void copier(char dst[], char src[]) {
    int i = 0;
    while (src[i] != '\0') {
        dst[i] = src[i];
        i++;
    }
}

int main(void)
{
    char buf[20];
    copier(buf, "bonjour");
    printf("%s\n", buf);
    copier(buf, "salut");
    printf("%s\n", buf);
    return 0;
}
`,
    tests: [{ name: 'deux copies', out: 'bonjour\nsalut\n' }],
    hints: ['Que contient `buf` après la deuxième copie ? Les 5 lettres de "salut" écrasent le début de "bonjour"… et la suite ?', 'La boucle s\'arrête **avant** de copier le `\'\\0\'`. Après la boucle, ajoute `dst[i] = \'\\0\';`'],
    solution: String.raw`#include <stdio.h>

void copier(char dst[], char src[]) {
    int i = 0;
    while (src[i] != '\0') {
        dst[i] = src[i];
        i++;
    }
    dst[i] = '\0';
}

int main(void)
{
    char buf[20];
    copier(buf, "bonjour");
    printf("%s\n", buf);
    copier(buf, "salut");
    printf("%s\n", buf);
    return 0;
}
`,
    after: `> [!retenir]
> Le premier \`printf\` affichait peut-être correctement \`bonjour\`… **par chance** : les cases suivantes du tableau contenaient un 0. Sans \`'\\0'\`, une chaîne n'a pas de fin et printf lit tout ce qui suit en mémoire. Toute fonction qui **fabrique** une chaîne doit écrire le \`'\\0'\` final.`
  },
  {
    id: 'str-tp-ex19', type: 'code', title: 'TP exercice 19 : strlen, strcpy, strcmp', skills: ['str.lib', 'str.basics', 'fn.functions'],
    q: `**Exercice 19 du TP.** Reprogrammer les fonctions \`strlen\`, \`strcpy\` et \`strcmp\`, sous les noms \`my_strlen\`, \`my_strcpy\`, \`my_strcmp\` (sans utiliser \`<string.h>\`). On peut omettre le mot-clé \`const\` et renvoyer un \`int\` pour la longueur.

- \`my_strlen(s)\` : nombre de caractères avant le \`'\\0'\` ;
- \`my_strcpy(dst, src)\` : copie \`src\` dans \`dst\`, \`'\\0'\` compris ;
- \`my_strcmp(s1, s2)\` : 0 si les chaînes sont égales, un nombre négatif si \`s1\` est avant \`s2\` dans l'ordre ASCII, positif sinon.

Le \`main\` fourni lit deux mots et teste tes fonctions.`,
    starter: STR19_STARTER,
    tests: [
      { name: 'bonjour bonsoir', stdin: 'bonjour bonsoir\n', out: 'my_strlen(bonjour) = 7\ncopie : bonjour (7 lettres)\nmy_strcmp(bonjour, bonsoir) < 0\n' },
      { name: 'égales', stdin: 'abc abc\n', out: 'my_strlen(abc) = 3\ncopie : abc (3 lettres)\nmy_strcmp(abc, abc) = 0\n' },
      { name: 'plus grand', stdin: 'zebre abeille\n', out: 'my_strlen(zebre) = 5\ncopie : zebre (5 lettres)\nmy_strcmp(zebre, abeille) > 0\n' },
      { name: 'préfixe', stdin: 'ab abc\n', out: 'my_strlen(ab) = 2\ncopie : ab (2 lettres)\nmy_strcmp(ab, abc) < 0\n' },
      { name: 'plus long', stdin: 'abc ab\n', out: 'my_strlen(abc) = 3\ncopie : abc (3 lettres)\nmy_strcmp(abc, ab) > 0\n' },
      { name: 'majuscule', stdin: 'Zoo arbre\n', out: 'my_strlen(Zoo) = 3\ncopie : Zoo (3 lettres)\nmy_strcmp(Zoo, arbre) < 0\n' }
    ],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*(?:<string\\.h>|\\bstrlen\\s*\\(|\\bstrcpy\\s*\\(|\\bstrcmp\\s*\\())', 'Sans `<string.h>` : écris les fonctions toi-même.']],
    hints: ['`my_strlen` : `int i = 0; while (s[i] != \'\\0\') i++; return i;`', '`my_strcpy` : copie case par case tant que `src[i] != \'\\0\'`, puis **après la boucle** `dst[i] = \'\\0\';`.', '`my_strcmp` : avance tant que `s1[i] == s2[i]` ; si on tombe sur `\'\\0\'` dans les deux, elles sont égales (`return 0;`). À la première différence : `return s1[i] - s2[i];`.'],
    solution: STR19_SOL,
    solExpl: `Le corrigé du prof écrit la même chose avec des pointeurs (chapitre suivant) :

\`\`\`c
size_t my_strlen(char *s) {
    size_t i;
    for (i = 0; s[i] != '\\0'; i++);
    return i;
}

void my_strcpy(char *dst, char *src) {
    for ( ; *src != '\\0'; src++, dst++) {
        *dst = *src;
    }
    *dst = '\\0';
}

int my_strcmp(char *s1, char *s2) {
    while (*s1 == *s2) {
        if (*s1 == '\\0') {
            return 0;
        }
        s1++;
        s2++;
    }
    return *s1 - *s2;
}
\`\`\`

Remarque le \`;\` juste après le \`for\` de \`my_strlen\` : ici c'est **voulu** (la boucle ne fait qu'avancer i).`
  },
  {
    id: 'str-code-maj', type: 'code', title: 'Mettre en majuscules', skills: ['str.char', 'str.basics', 'fn.functions'],
    q: `Écris la fonction \`void majuscules(char s[])\` qui transforme **sur place** toutes les lettres minuscules de \`s\` en majuscules (les autres caractères ne changent pas), **sans utiliser \`toupper\`** ni \`<ctype.h>\`.

Le \`main\` fourni lit un mot, appelle la fonction et affiche le résultat.`,
    starter: String.raw`#include <stdio.h>

void majuscules(char s[]) {
    // À compléter
}

int main(void)
{
    char mot[100];
    scanf("%99s", mot);
    majuscules(mot);
    printf("%s\n", mot);
    return 0;
}
`,
    tests: [
      { name: 'bonjour', stdin: 'bonjour\n', out: 'BONJOUR\n' },
      { name: 'mélange', stdin: 'C3po-et-R2d2!\n', out: 'C3PO-ET-R2D2!\n' },
      { name: 'déjà en majuscules', stdin: 'ABC\n', out: 'ABC\n' },
      { name: 'bornes', stdin: 'az{`AZ\n', out: 'AZ{`AZ\n' }
    ],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\btoupper\\b)', 'Sans `toupper` : utilise le code ASCII.']],
    hints: ['Parcours la chaîne jusqu\'au `\'\\0\'`. Pour chaque case : est-ce une minuscule ? `s[i] >= \'a\' && s[i] <= \'z\'`', 'Si oui : `s[i] = s[i] - \'a\' + \'A\';` (ou `s[i] = s[i] - 32;` : l\'écart entre minuscules et majuscules est 32).'],
    solution: String.raw`#include <stdio.h>

void majuscules(char s[]) {
    for (int i = 0; s[i] != '\0'; i++) {
        if (s[i] >= 'a' && s[i] <= 'z') {
            s[i] = s[i] - 'a' + 'A';
        }
    }
}

int main(void)
{
    char mot[100];
    scanf("%99s", mot);
    majuscules(mot);
    printf("%s\n", mot);
    return 0;
}
`,
    solExpl: 'Le test « bornes » vérifie qu\'on n\'a pas écrit `s[i] >= \'a\' || s[i] <= \'z\'` (toujours vrai) ni oublié une borne : `{` (123) et `` ` `` (96) sont juste à côté des lettres dans la table ASCII.'
  },
  {
    id: 'str-argv', type: 'lesson', title: 'Les arguments du programme : argc et argv', skills: ['str.argv'],
    body: `Un programme peut recevoir des **arguments** tapés après son nom dans le terminal : \`./mon_programme califourchon\` démarre \`mon_programme\` avec l'argument \`califourchon\`. Pour les lire, \`main\` doit avoir deux paramètres. Voici le programme d'exemple du TP.`,
    annot: [
      { code: 'int main(int argc, char *argv[])', expl: 'La forme de `main` qui reçoit les arguments. Les noms `argc` et `argv` sont une convention universelle.',
        words: [['int argc', '*argument count* : le **nombre** d\'arguments, **en comptant le nom du programme**. Il vaut donc toujours au moins 1.'], ['char *argv[]', '*argument vector* : un **tableau de chaînes**. `argv[0]` est le chemin utilisé pour lancer le programme (par exemple `"./mon_programme"`), `argv[1]` le premier argument, …, `argv[argc - 1]` le dernier. (Le `*` sera expliqué au chapitre Pointeurs : `char *` est le type d\'une chaîne.)']] },
      { code: '{', expl: '' },
      { code: '    char * str;', expl: 'Une variable qui désignera l\'argument (une chaîne).' },
      { code: '    if (argc < 2) {', expl: 'On vérifie **toujours** que l\'utilisateur a donné assez d\'arguments. Sans argument, `argc` vaut 1 et `argv[1]` n\'existe pas.' },
      { code: '        printf("Usage: $ %s <some_arg>\\n", argv[0]);', expl: 'Message d\'aide classique (« usage ») : on rappelle comment lancer le programme. `argv[0]` contient le nom tel qu\'il a été tapé.' },
      { code: '        return EXIT_FAILURE;', expl: '`EXIT_FAILURE` (de `<stdlib.h>`, vaut 1) : le programme signale un échec. `echo $?` affichera 1.' },
      { code: '    } else {', expl: '' },
      { code: '        printf("Working with: %s\\n", argv[1]);', expl: 'Le premier argument est une chaîne : format `%s`.' },
      { code: '        str = argv[1];', expl: '`str` désigne maintenant la même chaîne que `argv[1]`.' },
      { code: '    }', expl: '' },
      { code: '    return EXIT_SUCCESS;', expl: '`EXIT_SUCCESS` vaut 0 : tout s\'est bien passé.' },
      { code: '}', expl: '' }
    ],
    after: `## Ce que reçoit le programme

Pour \`./prog 42 "bonjour le monde" -v\` :

| | Valeur |
|---|---|
| \`argc\` | 4 |
| \`argv[0]\` | \`"./prog"\` |
| \`argv[1]\` | \`"42"\` (une **chaîne**, pas un nombre !) |
| \`argv[2]\` | \`"bonjour le monde"\` (les guillemets du terminal regroupent les mots) |
| \`argv[3]\` | \`"-v"\` |

> [!attention]
> Les arguments sont **toujours des chaînes**. Pour obtenir le nombre 42 à partir de \`"42"\`, il faut le convertir : \`atoi(argv[1])\` (de \`<stdlib.h>\`), que tu vas réécrire à l'exercice 18.`
  },
  {
    id: 'str-argv-shell', type: 'shell', title: 'Lancer un programme avec des arguments', skills: ['str.argv', 'env.exit'],
    files: { 'args.c': ARGS_C }, edit: 'args.c', noRunButton: true,
    q: `Le fichier \`args.c\` contient le programme d'exemple du TP (avec une ligne de plus qui affiche la première lettre de l'argument).

1. Compile-le en \`args\`.
2. Lance-le **sans argument**, puis vérifie son code de retour avec \`echo $?\`.
3. Lance-le avec un argument, par exemple \`./args califourchon\`.
4. Lance-le avec un argument contenant des espaces, entre guillemets : \`./args "bonjour le monde"\`.`,
    goals: [
      { id: 'g', text: 'Compile `args.c` en `args`.', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'args', expl: '' },
      { id: 'r0', after: 'g', text: 'Lance `./args` sans argument.', check: (ev) => ev.type === 'run' && ev.result && ev.args.length === 0 && /Usage/.test(ev.result.stdout), expl: '`argc` vaut 1 : le programme affiche son mode d\'emploi et s\'arrête avec `EXIT_FAILURE`.' },
      { id: 'e', after: 'r0', text: 'Affiche son code de retour : `echo $?`.', check: (ev) => ev.type === 'echo' && ev.text.trim() === '1', expl: '1 = `EXIT_FAILURE` : un script pourrait savoir que le programme a échoué.' },
      { id: 'r1', after: 'e', text: 'Lance-le avec un argument.', check: (ev) => ev.type === 'run' && ev.result && ev.args.length >= 1 && /Working with: /.test(ev.result.stdout), expl: '`argv[1]` contient l\'argument tapé.' },
      { id: 'r2', after: 'r1', text: 'Lance-le avec un argument entre guillemets contenant des espaces.', check: (ev) => ev.type === 'run' && ev.result && ev.args.length >= 1 && / /.test(ev.args[0]), expl: 'Grâce aux guillemets, tout le texte arrive dans `argv[1]` (sans les guillemets). Sans eux, chaque mot serait un argument séparé (`argc` vaudrait 4).' }
    ]
  },
  {
    id: 'str-tp-ex18', type: 'code', title: 'TP exercice 18 : réécrire atoi', skills: ['str.argv', 'str.char', 'str.basics'],
    q: `**Exercice 18 du TP.** Reprogrammer la fonction \`atoi\`. Elle prend une chaîne de caractères en argument (arbitrairement longue) représentant un entier positif, et renvoie sa valeur numérique. Exemple : elle donnerait l'entier 42 pour la chaîne \`"42"\`.

Le programme reçoit la chaîne en **argument** (\`./main 1234\`) :

- s'il n'y a pas exactement un argument, afficher \`usage: ./main <nombre>\` (avec \`argv[0]\`) et renvoyer \`EXIT_FAILURE\` ;
- sinon afficher \`1234 -> 1234\` (la chaîne, puis la valeur calculée par ta fonction \`myatoi\`).

Si la chaîne contient un caractère qui n'est pas un chiffre, \`myatoi\` affiche \`Erreur\` et renvoie -1.

« Exécuter » lance \`./main 1234\` ; tu peux taper d'autres commandes dans le terminal (\`./main 42\`, \`./main\`, \`./main 12a\`).`,
    run: './main 1234',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int myatoi(char *s) {
    // À compléter
}

int main(int argc, char *argv[]) {
    // À compléter
    return EXIT_SUCCESS;
}
`,
    tests: [
      { name: './main 1234', args: ['1234'], out: '1234 -> 1234\n', code: 0 },
      { name: './main 42', args: ['42'], out: '42 -> 42\n', code: 0 },
      { name: './main 0', args: ['0'], out: '0 -> 0\n', code: 0 },
      { name: './main 2147483647', args: ['2147483647'], out: '2147483647 -> 2147483647\n', code: 0 },
      { name: './main 12a', args: ['12a'], out: 'Erreur\n12a -> -1\n', code: 0 },
      { name: './main (sans argument)', args: [], out: 'usage: ./main <nombre>\n', code: 1 },
      { name: './main 1 2 (trop d\'arguments)', args: ['1', '2'], out: 'usage: ./main <nombre>\n', code: 1 }
    ],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\b(?:atoi|strtol|sscanf)\\s*\\()', 'Sans `atoi`, `strtol` ni `sscanf` : c\'est le but de l\'exercice !']],
    hints: ['Principe : pour "123", on part de res = 0, puis pour chaque chiffre : `res = res * 10 + (chiffre)`. 0 → 1 → 12 → 123.', 'La valeur d\'un caractère chiffre : `s[i] - \'0\'`. Un caractère est un chiffre si `s[i] >= \'0\' && s[i] <= \'9\'`.', 'Dans main : `if (argc != 2) { printf("usage: %s <nombre>\\n", argv[0]); return EXIT_FAILURE; }` puis `printf("%s -> %d\\n", argv[1], myatoi(argv[1]));`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int myatoi(char *s) {
    int res = 0;
    int idx = 0;
    while (s[idx] != '\0') {
        if (s[idx] < '0' || s[idx] > '9') {
            printf("Erreur\n");
            return -1;
        }
        res = res * 10;
        res += s[idx] - '0';
        idx++;
    }
    return res;
}

int main(int argc, char *argv[]) {
    if (argc != 2) {
        printf("usage: %s <nombre>\n", argv[0]);
        return EXIT_FAILURE;
    }
    printf("%s -> %d\n", argv[1], myatoi(argv[1]));
    return EXIT_SUCCESS;
}
`,
    solExpl: 'Le corrigé du prof écrit `s[idx] < 48 || s[idx] > 57` et `s[idx] - 48` : c\'est la même chose (48 est le code de `\'0\'`, 57 celui de `\'9\'`), mais `\'0\'` et `\'9\'` sont plus lisibles. Remarque : dans `printf("%s -> %d\\n", argv[1], myatoi(argv[1]))`, myatoi est appelée **avant** printf (les arguments sont évalués d\'abord), c\'est pourquoi `Erreur` s\'affiche sur la ligne précédente.'
  },
  {
    id: 'str-tp-ex20', type: 'code', title: 'TP exercice 20 : renverser une chaîne', skills: ['str.basics', 'arr.algo', 'str.argv'],
    q: `**Exercice 20 du TP.** Écrire une fonction \`void reverse(char *s)\` permettant de renverser une chaîne de caractères **sur place**.

Le \`main\` (fourni) renverse l'argument du programme et l'affiche : \`./main bonjour\` affiche \`renversee : ruojnob\`.`,
    run: './main bonjour',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void reverse(char *s) {
    // À compléter
}

` + REV_MAIN,
    tests: [
      { name: 'bonjour', args: ['bonjour'], out: 'renversee : ruojnob\n' },
      { name: 'pair', args: ['abcd'], out: 'renversee : dcba\n' },
      { name: 'une lettre', args: ['x'], out: 'renversee : x\n' },
      { name: 'avec espaces', args: ['le C'], out: 'renversee : C el\n' }
    ],
    noWarnings: true,
    hints: ['C\'est l\'inversion de tableau du chapitre 5, avec n = `strlen(s)` (le `\'\\0\'` reste à sa place, à la fin).', '`int len = strlen(s); for (int i = 0; i < len / 2; i++) { char tmp = s[i]; s[i] = s[len - 1 - i]; s[len - 1 - i] = tmp; }`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

` + REV_FN + '\n' + REV_MAIN,
    solExpl: `Le corrigé du prof utilise deux pointeurs qui se rapprochent (chapitre suivant) :

\`\`\`c
void reverse(char * start) {
    size_t len = strlen(start);
    char *end = start + len - 1;
    char tmp;
    for ( ; start < end ; start++, end--) {
        tmp = *start;
        *start = *end;
        *end = tmp;
    }
}
\`\`\`

Attention : dans son \`main\`, s'il n'y a pas d'argument, il affiche l'usage mais **ne quitte pas** : il appelle ensuite \`reverse(argv[1])\` avec \`argv[1]\` qui vaut \`NULL\` → plantage. D'où le \`return EXIT_FAILURE;\` ajouté ici.`
  },
  {
    id: 'str-tp-ex21', type: 'code', title: 'TP exercice 21 : palindrome', skills: ['str.basics', 'str.lib', 'fn.functions'],
    q: `**Exercice 21 du TP.** Écrire une fonction qui vérifie si une chaîne de caractères est un **palindrome** (elle se lit pareil dans les deux sens, comme « kayak »). Elle renvoie 1 si oui, 0 sinon.

- Une première version \`int palindrome_reverse(char *s)\` utilise la fonction \`reverse\` (fournie). **Attention** : \`reverse\` modifie la chaîne en place, copiez-la avant (dans un tableau de 100 \`char\`, avec \`strcpy\`) !
- Trouvez une version plus efficace \`int palindrome(char *s)\`, sans copie : comparer directement le premier et le dernier caractère, puis le deuxième et l'avant-dernier, etc.`,
    run: './main kayak',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

` + REV_FN + String.raw`
int palindrome_reverse(char *s) {
    // À compléter (avec une copie et reverse)
}

int palindrome(char *s) {
    // À compléter (sans copie)
}

` + PAL_MAIN,
    tests: [
      { name: 'kayak', args: ['kayak'], out: palOut('kayak') },
      { name: 'bonjour', args: ['bonjour'], out: palOut('bonjour') },
      { name: 'abba (pair)', args: ['abba'], out: palOut('abba') },
      { name: 'abca', args: ['abca'], out: palOut('abca') },
      { name: 'a', args: ['a'], out: palOut('a') },
      { name: 'ab', args: ['ab'], out: palOut('ab') }
    ],
    noWarnings: true,
    must: [['palindrome_reverse[\\s\\S]*\\breverse\\s*\\(', '`palindrome_reverse` doit utiliser `reverse`.'], ['strcpy\\s*\\(', 'Copie la chaîne avec `strcpy` avant de la renverser.']],
    hints: ['`palindrome_reverse` : `char tab[100]; strcpy(tab, s); reverse(tab);` puis `return strcmp(tab, s) == 0;`', '`palindrome` : `int len = strlen(s);` puis pour i de 0 à len/2 − 1 : si `s[i] != s[len - 1 - i]`, ce n\'est pas un palindrome (`return 0;`). Si la boucle se termine, `return 1;`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

` + REV_FN + String.raw`
int palindrome_reverse(char *s) {
    char tab[100];
    strcpy(tab, s);
    reverse(tab);
    if (strcmp(tab, s) == 0) {
        return 1;
    }
    return 0;
}

int palindrome(char *s) {
    int len = strlen(s);
    for (int i = 0; i < len / 2; i++) {
        if (s[i] != s[len - 1 - i]) {
            return 0;
        }
    }
    return 1;
}

` + PAL_MAIN,
    solExpl: 'La version sans copie est « plus efficace » : elle ne parcourt que la moitié de la chaîne et s\'arrête à la première différence, sans tableau supplémentaire. Le prof l\'écrit avec deux pointeurs `start` et `end` qui avancent l\'un vers l\'autre jusqu\'au milieu `mid = start + len / 2`.'
  },
  {
    id: 'str-qcm-scanf', type: 'qcm', title: 'Lire une chaîne', skills: ['str.basics', 'fn.scanf'],
    q: 'On déclare `char nom[20];` et l\'utilisateur tape `Jean Dupont` puis Entrée. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`scanf("%19s", nom);` range "Jean Dupont" dans nom.', why: '`%s` s\'arrête au premier **espace** : nom contient "Jean". " Dupont" reste à lire.' },
      { t: '`scanf("%19s", nom);` range "Jean" dans nom.', ok: true, why: 'Un mot seulement. Pour lire toute une ligne, on utilise `fgets(nom, 20, stdin);` (chapitre Fichiers).' },
      { t: '`scanf("%19s", &nom);` est la bonne écriture.', why: 'Le nom du tableau est déjà une adresse. Avec `&nom`, gcc avertit : « expects argument of type \'char *\', but argument 2 has type \'char (*)[20]\' ».' },
      { t: 'Le 19 de `%19s` évite de déborder du tableau.', ok: true, why: 'Au plus 19 caractères + le `\'\\0\'` = 20 cases.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.chaines = `## Caractères

- \`char\` = 1 octet = un nombre (code ASCII). \`'A'\` = 65, \`'a'\` = 97, \`'0'\` = 48, \`'\\0'\` = 0, \`'\\n'\` = 10, \`' '\` = 32.
- Valeur d'un chiffre : \`c - '0'\`. Majuscule : \`c - 'a' + 'A'\`. Test : \`c >= 'a' && c <= 'z'\`.
- \`'x'\` (un char) ≠ \`"x"\` (une chaîne de 2 octets).
- Compteur de boucle jusqu'à 127 ou plus : un \`int\`, pas un \`char\` (\`c < 128\` toujours vrai).

## Chaînes

\`\`\`c
char s[10] = "chat";     /* c h a t \\0 + 5 cases à 0 */
char t[] = "salut";      /* 6 cases ; sizeof = 6, strlen = 5 */
scanf("%9s", s);         /* un mot, sans & ; 9 = taille − 1 */
printf("%s\\n", s);
for (i = 0; s[i] != '\\0'; i++) ...
\`\`\`

- Taille ≥ longueur + 1. Toute fonction qui fabrique une chaîne écrit le \`'\\0'\`.
- \`char *p = "chat";\` : chaîne constante (lecture seule, modifier → segfault).
- Pas de \`=\` après la déclaration (\`strcpy\`), pas de \`==\` (\`strcmp\`).

## <string.h>

| | |
|---|---|
| \`strlen(s)\` | longueur (size_t, \`%zu\`) |
| \`strcpy(d, s)\` | copie (d assez grand !) |
| \`strcat(d, s)\` | concatène |
| \`strcmp(a, b)\` | < 0, 0, > 0 (différence au 1er écart) |

\`\`\`c
int my_strlen(char *s) { int i = 0; while (s[i] != '\\0') i++; return i; }
void my_strcpy(char *d, char *s) { int i = 0; while (s[i] != '\\0') { d[i] = s[i]; i++; } d[i] = '\\0'; }
int my_strcmp(char *a, char *b) { int i = 0; while (a[i] == b[i]) { if (a[i] == '\\0') return 0; i++; } return a[i] - b[i]; }
\`\`\`

## argc / argv

\`\`\`c
int main(int argc, char *argv[])   /* ./prog 42 → argc = 2, argv[0] = "./prog", argv[1] = "42" */
if (argc < 2) { printf("Usage: %s <arg>\\n", argv[0]); return EXIT_FAILURE; }
int n = atoi(argv[1]);             /* les arguments sont des chaînes */
\`\`\`

atoi à la main : \`res = res * 10 + (s[i] - '0')\` pour chaque chiffre.

Redirections : \`./prog < entree.txt\`, \`./prog > sortie.txt\`.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
