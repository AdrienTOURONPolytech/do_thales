/* Révisions C : chapitre 6 — Chaînes de caractères (TP, partie 4 : exercices 15, 16, 18 à 21 ;
   annale exam_C_1 : position_char, crypter_char, crypter). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'chaines');

// ---------- TP exercice 15 : fichiers simple_words.c et simple_words.in (Moodle, recréés) ----------
const WORDS_IN = 'bonjour\nelephant\ninformatique\nabricot\nexercice\nlangage\nmaison\npipeline\n';
const WORDS = WORDS_IN.trim().split('\n');
const count = (w, c) => w.split('').filter((x) => x === c).length;
const WORDS_OUT_E = WORDS.map((w) => `input: ${w}\nLetters: ${w.length} -- including ${count(w, 'e')} 'e'\n`).join('');
const WORDS_OUT_AI = WORDS.map((w) => `input: ${w}\nLetters: ${w.length} -- including ${count(w, 'a')} 'a' and ${count(w, 'i')} 'i'\n`).join('');
const WORDS_STARTER = String.raw`#include <stdio.h>
#include <stdlib.h>

int main() {
    char input[128];

    while (scanf("%s", input) > 0) {
        printf("input: %s\n", input);
    }

    return EXIT_SUCCESS;
}
`;
const WORDS_SOL_E = String.raw`#include <stdio.h>
#include <stdlib.h>

int count_letters(char word[128]) {
    for (int i = 0; i < 128; ++i) {
        if (word[i] == '\0') {
            return i;
        }
    }

    return -1;
}

int count_letter_e(char word[128]) {
    int count = 0;

    for (int i = 0; (i < 128) && (word[i] != '\0'); ++i) {
        if (word[i] == 'e') {
            ++count;
        }
    }

    return count;
}

int main() {
    char input[128];

    while (scanf("%s", input) > 0) {
        printf("input: %s\n", input);
        printf("Letters: %d -- including %d 'e'\n", count_letters(input), count_letter_e(input));
    }

    return EXIT_SUCCESS;
}
`;
const WORDS_SOL_AI = String.raw`#include <stdio.h>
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
        printf("Letters: %d -- including %d 'a' and %d 'i'\n", count_letters(input),
               count_letter(input, 'a'), count_letter(input, 'i'));
    }

    return EXIT_SUCCESS;
}
`;

// ---------- TP exercice 16 : table ASCII ----------
let ASCII_OUT = '';
for (let c = 0; c < 128; c++) {
  ASCII_OUT += (c < 32 || c === 127) ? '0x' + c.toString(16).padStart(2, '0') + ' ' : '   ' + String.fromCharCode(c) + ' ';
  if ((c + 1) % 16 === 0) ASCII_OUT += '\n';
}

// ---------- TP exercices 18 à 21 : programmes lancés avec un argument ----------
const ATOI_MAIN = String.raw`int main(int argc, char *argv[]) {
    if (argc != 2) {
        printf("usage: %s <nombre>\n", argv[0]);
        return EXIT_FAILURE;
    }
    printf("%s -> %d\n", argv[1], myatoi(argv[1]));
    return EXIT_SUCCESS;
}
`;
const ATOI_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

`;

const STR_MAIN = String.raw`int main(void) {
    char s1[] = "Bonjour";
    char vide[] = "";
    char tab[100];

    printf("my_strlen(\"%s\") = %d\n", s1, my_strlen(s1));
    printf("my_strlen(\"%s\") = %d\n", vide, my_strlen(vide));

    my_strcpy(tab, s1);
    printf("copie : %s (%d lettres)\n", tab, my_strlen(tab));
    my_strcpy(tab, "C");
    printf("copie : %s (%d lettres)\n", tab, my_strlen(tab));

    printf("egales : %d\n", my_strcmp("abc", "abc") == 0);
    printf("abc < abd : %d\n", my_strcmp("abc", "abd") < 0);
    printf("b > abc : %d\n", my_strcmp("b", "abc") > 0);
    printf("ab < abc : %d\n", my_strcmp("ab", "abc") < 0);
    printf("Zoo < abeille : %d\n", my_strcmp("Zoo", "abeille") < 0);
    return 0;
}
`;
const STR_OUT = 'my_strlen("Bonjour") = 7\nmy_strlen("") = 0\ncopie : Bonjour (7 lettres)\ncopie : C (1 lettres)\negales : 1\nabc < abd : 1\nb > abc : 1\nab < abc : 1\nZoo < abeille : 1\n';

const REV_MAIN = String.raw`int main(int argc, char *argv[]) {
    if (argc < 2) {
        printf("Usage: %s <str>\n", argv[0]);
        return EXIT_FAILURE;
    }

    reverse(argv[1]);
    printf("renversee : %s\n", argv[1]);

    return EXIT_SUCCESS;
}
`;
const REV_FN = String.raw`void reverse(char s[]) {
    int i = 0;
    int j = strlen(s) - 1;
    while (i < j) {
        char tmp = s[i];
        s[i] = s[j];
        s[j] = tmp;
        i++;
        j--;
    }
}
`;
const HEAD3 = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

`;

const PAL_MAIN = String.raw`int main(int argc, char *argv[]) {
    if (argc < 2) {
        printf("Usage: %s <str>\n", argv[0]);
        return EXIT_FAILURE;
    }

    if (palindrome(argv[1])) {
        printf("%s : palindrome\n", argv[1]);
    } else {
        printf("%s : pas un palindrome\n", argv[1]);
    }

    return EXIT_SUCCESS;
}
`;
const PAL_TESTS = [['kayak', true], ['radar', true], ['bonjour', false], ['abba', true], ['abca', false], ['a', true], ['ab', false]]
  .map(([w, p]) => ({ name: w, args: [w], out: `${w} : ${p ? '' : 'pas un '}palindrome\n` }));

// ---------- annale exam_C_1 : chiffrement par substitution ----------
const CRYPT_MAIN1 = String.raw`int main() {
    char *alphabet_ref = "abcdefghijklmnopqrstuvwxyz";
    char *alphabet_melange = "qwertyuiopasdfghjklzxcvbnm";
    char essais[] = "faz!";

    for (int i = 0; essais[i] != '\0'; i++) {
        char c = essais[i];
        int pos = position_char(c, alphabet_ref);

        if (pos != -1) {
            printf("La position de '%c' est %d.\n", c, pos);
        } else {
            printf("%c n'est pas dans l'alphabet.\n", c);
        }
        printf("L'équivalent crypté de '%c' est : '%c'\n", c, crypter_char(c, alphabet_ref, alphabet_melange));
    }
    return EXIT_SUCCESS;
}
`;
const CRYPT_OUT1 = `La position de 'f' est 5.
L'équivalent crypté de 'f' est : 'y'
La position de 'a' est 0.
L'équivalent crypté de 'a' est : 'q'
La position de 'z' est 25.
L'équivalent crypté de 'z' est : 'm'
! n'est pas dans l'alphabet.
L'équivalent crypté de '!' est : '!'
`;
const CRYPT_FNS = String.raw`int position_char(char c, char s[]) {
    for (int i = 0; s[i] != '\0'; i++) {
        if (s[i] == c) {
            return i;
        }
    }
    return -1;
}

char crypter_char(char c, char ref[], char melange[]) {
    int pos = position_char(c, ref);
    if (pos == -1) {
        return c;
    }
    return melange[pos];
}
`;
const CRYPT_MAIN2 = String.raw`int main() {
    char message[] = { 'b', 'o', 'n', 'j', 'o', 'u', 'r', '\0' };
    char *alphabet_ref = "abcdefghijklmnopqrstuvwxyz";
    char *alphabet_melange = "qwertyuiopasdfghjklzxcvbnm";

    crypter(message, alphabet_ref, alphabet_melange);
    printf("Message crypté : %s\n", message);

    decrypter(message, alphabet_ref, alphabet_melange);
    printf("Message décrypté : %s\n", message);

    char phrase[] = "rendez-vous a midi";
    crypter(phrase, alphabet_ref, alphabet_melange);
    printf("Phrase cryptée : %s\n", phrase);
    return EXIT_SUCCESS;
}
`;
const CRYPT_FNS2 = String.raw`void crypter(char message[], char ref[], char melange[]) {
    for (int i = 0; message[i] != '\0'; i++) {
        message[i] = crypter_char(message[i], ref, melange);
    }
}

void decrypter(char message[], char ref[], char melange[]) {
    crypter(message, melange, ref);
}
`;
const subst = (s) => s.replace(/[a-z]/g, (c) => 'qwertyuiopasdfghjklzxcvbnm'[c.charCodeAt(0) - 97]);
const CRYPT_OUT2 = `Message crypté : ${subst('bonjour')}\nMessage décrypté : bonjour\nPhrase cryptée : ${subst('rendez-vous a midi')}\n`;

ch.intro = `En C, il n'y a pas de type « texte » : une **chaîne de caractères** est un simple **tableau de \`char\`** dont la fin est marquée par un caractère spécial, \`'\\0'\`. Tout ce qu'on a vu sur les tableaux s'applique donc, plus quelques pièges propres aux chaînes (le \`'\\0'\` oublié, la taille du tableau, \`==\` qui ne compare pas le texte). On verra aussi les fonctions de \`<string.h>\` et on les **reprogrammera**, comme dans le TP (exercices 15, 16, 18 à 21) et à l'examen (sujet « crypter un message »).`;

ch.items = [
  {
    id: 'str-char', type: 'lesson', title: 'Un caractère est un petit nombre', skills: ['str.basics', 'types.printf'],
    body: `Avant les chaînes, le type \`char\` : il occupe **1 octet** et contient un **nombre** entre −128 et 127. Ce nombre est le **code ASCII** d'un caractère : \`'A'\` vaut 65, \`'a'\` vaut 97, \`'0'\` vaut 48, l'espace vaut 32, le saut de ligne \`'\\n'\` vaut 10.`,
    annot: [
      { code: "char c = 'A';", expl: 'Range le code de la lettre A (65) dans `c`.',
        words: [['char', 'Type « caractère » : **1 octet**, un entier de −128 à 127.'], ["'A'", 'Un caractère entre **apostrophes simples** : c\'est un **nombre** (le code ASCII, ici 65). Ne pas confondre avec `"A"` entre guillemets, qui est une **chaîne** (deux octets : `\'A\'` puis `\'\\0\'`).']] },
      { code: 'printf("%c %d\\n", c, c);', expl: 'Affiche `A 65` : la **même valeur**, montrée comme un caractère (`%c`) ou comme un nombre (`%d`).' },
      { code: 'c = c + 2;', expl: 'On peut calculer avec un `char` comme avec un `int` : 65 + 2 = 67, le code de `\'C\'`. Les lettres se suivent dans la table ASCII.' },
      { code: "int chiffre = '7' - '0';", expl: 'Le caractère `\'7\'` (code 55) moins `\'0\'` (code 48) donne le **nombre** 7. C\'est l\'astuce pour convertir un chiffre écrit en sa valeur (exercice `atoi` plus loin).' },
      { code: "char maj = 'm' - 'a' + 'A';", expl: '`\'m\' - \'a\'` = 12 (position de m dans l\'alphabet), + `\'A\'` = la 12e lettre majuscule : `\'M\'`. (La bibliothèque `<ctype.h>` fournit `toupper` pour ça.)' }
    ],
    after: `## Les codes à connaître

| Caractères | Codes | À retenir |
|---|---|---|
| \`'\\0'\` | 0 | marque la fin d'une chaîne |
| \`'\\n'\` | 10 | saut de ligne |
| \`' '\` | 32 | espace (0 à 31 : codes de contrôle, non affichables) |
| \`'0'\` … \`'9'\` | 48 … 57 | chiffres consécutifs : \`c - '0'\` donne la valeur |
| \`'A'\` … \`'Z'\` | 65 … 90 | majuscules consécutives |
| \`'a'\` … \`'z'\` | 97 … 122 | minuscules : \`'a' - 'A'\` = 32 |

> [!astuce]
> Inutile d'apprendre les codes par cœur : écris \`'0'\`, \`'a'\`, \`'A'\` dans ton code plutôt que 48, 97, 65. C'est plus lisible et c'est exactement la même chose. \`if (c >= 'a' && c <= 'z')\` teste « c est une minuscule ».

> [!attention]
> \`'0'\` (le caractère zéro, code 48) n'est **pas** \`'\\0'\` (le caractère nul, code 0) ni le nombre \`0\`… sauf que \`'\\0'\` et \`0\` sont la même valeur.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    char c = 'A';
    printf("%c %d\n", c, c);
    c = c + 2;
    printf("%c %d\n", c, c);
    int chiffre = '7' - '0';
    printf("%d\n", chiffre);
    char maj = 'm' - 'a' + 'A';
    printf("%c\n", maj);
    return 0;
}
`
  },
  {
    id: 'str-predict-char', type: 'predict', title: 'Prédire : calculs sur des caractères', skills: ['str.basics', 'types.printf'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    char c = 'a';
    printf("%c%c%c\n", c, c + 1, c + 25);
    printf("%d\n", 'D' - 'A');
    char x = '5';
    int n = (x - '0') * 2;
    printf("%d %c\n", n, x + 2);
    printf("%d\n", 'b' > 'Z');
    return 0;
}
`,
    rows: 4,
    expl: '`c + 1` = 98 = `\'b\'`, `c + 25` = 122 = `\'z\'` → `abz`. `\'D\' - \'A\'` = 68 − 65 = 3. `x - \'0\'` = 53 − 48 = 5, × 2 = 10 ; `x + 2` = 55 = `\'7\'` (affiché en caractère avec `%c`). Enfin `\'b\'` (98) > `\'Z\'` (90) est **vrai** → 1 : les minuscules viennent **après** les majuscules dans la table ASCII.'
  },
  {
    id: 'str-tp-ex16', type: 'code', title: 'TP exercice 16 : la table ASCII', skills: ['str.basics', 'types.printf', 'loops.for'],
    q: `**Exercice 16 du TP.** Écrire un programme qui affiche le contenu de la table ASCII (128 éléments) sur **8 lignes** (donc 16 éléments par ligne) en alignant correctement les colonnes.

Les 32 premiers éléments (codes 0 à 31) ainsi que le dernier (127) sont des codes spéciaux qui ne sont pas affichables sous forme de caractère : on affichera leur valeur hexadécimale (par exemple \`0x0a\`) grâce au format \`"0x%02x "\`. Pour les autres, on affichera leur forme lisible avec le format \`"   %c "\` (3 espaces, le caractère, 1 espace) : chaque colonne fait ainsi 5 caractères.

**Bon à savoir :** la valeur décimale d'une variable de type \`char\` correspond à son code ASCII et on peut effectuer des opérations mathématiques sur \`char\` comme sur n'importe quel nombre.`,
    example: '0x00 0x01 0x02 0x03 0x04 0x05 0x06 0x07 0x08 0x09 0x0a 0x0b 0x0c 0x0d 0x0e 0x0f\n…\n   p    q    r    s    t    u    v    w    x    y    z    {    |    }    ~ 0x7f',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main() {

    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'les 8 lignes', out: ASCII_OUT }],
    noWarnings: true,
    hints: ['Une seule boucle de 0 à 127. Dans la boucle : un `if` pour choisir entre `printf("0x%02x ", c)` (si `c < 32 || c == 127`) et `printf("   %c ", c)`.', 'Pour aller à la ligne tous les 16 éléments : après l\'affichage, `if ((c + 1) % 16 == 0) printf("\\n");` (après 15, 31, 47…).', 'Piège : si tu écris `for (char c = 0; c < 128; c++)`, la boucle ne s\'arrête **jamais** : un `char` va jusqu\'à 127, puis `c++` le fait repasser à −128, toujours < 128. Utilise un `int` ou un `unsigned char`.'],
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
    solExpl: 'C\'est la solution du prof. Il prévient : `char` étant signé, ses valeurs vont de −128 à 127. Avec `char c` le test `c < 128` est **toujours vrai** (gcc l\'indique avec -Wextra : « comparison is always true due to limited range of data type ») et la boucle est infinie. D\'où `unsigned char` (0 à 255), ou tout simplement `int`.'
  },
  {
    id: 'str-intro', type: 'lesson', title: 'Une chaîne, c\'est un tableau de char terminé par \'\\0\'', skills: ['str.basics'],
    body: `Une **chaîne de caractères** (*string*) est un tableau de \`char\` qui contient les codes des lettres, **suivis d'un octet nul** \`'\\0'\`. C'est ce \`'\\0'\` qui indique où le texte s'arrête : \`printf\`, \`strlen\` et toutes les fonctions sur les chaînes avancent case par case **jusqu'à le rencontrer**.`,
    annot: [
      { code: 'char mot[] = "chat";', expl: 'Crée un tableau de **5** cases : `\'c\'`, `\'h\'`, `\'a\'`, `\'t\'` et `\'\\0\'`.',
        words: [['char mot[]', 'Un tableau de `char`. La taille est déduite de l\'initialisation.'], ['"chat"', 'Une chaîne entre **guillemets doubles**. Le compilateur ajoute **automatiquement** le `\'\\0\'` final : 4 lettres → 5 octets. C\'est un raccourci pour `{\'c\', \'h\', \'a\', \'t\', \'\\0\'}`.']] },
      { code: 'char nom[20] = "Lea";', expl: 'Un tableau de 20 cases dont seules les 4 premières sont utilisées (`L`, `e`, `a`, `\'\\0\'`) ; les autres sont mises à 0. Il reste de la place pour une chaîne plus longue (jusqu\'à **19** lettres + le `\'\\0\'`).' },
      { code: 'printf("%s %zu %zu\\n", mot, sizeof(mot), strlen(mot));', expl: 'Affiche `chat 5 4`.',
        words: [['%s', 'Format pour une chaîne : printf affiche les caractères à partir de la case 0 **jusqu\'au `\'\\0\'`** (non compris). On passe le nom du tableau, sans `&` ni `[]`.'], ['sizeof(mot)', 'Taille du **tableau** en octets : 5 (le `\'\\0\'` compte).'], ['strlen(mot)', 'Longueur de la **chaîne** : le nombre de caractères **avant** le `\'\\0\'`, ici 4. Fonction de `<string.h>`, renvoie un `size_t` (format `%zu`).']] },
      { code: "mot[0] = 'p';", expl: 'Une case se modifie comme dans tout tableau : `mot` devient `"phat"`.' },
      { code: "mot[2] = '\\0';", expl: 'On place un `\'\\0\'` au milieu : la chaîne s\'arrête là. `printf("%s", mot)` affiche maintenant `ph`, et `strlen(mot)` vaut 2 (le tableau, lui, fait toujours 5 octets).' }
    ],
    after: `## En mémoire

\`char mot[] = "chat";\` occupe 5 octets consécutifs :

| Indice | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Caractère | \`'c'\` | \`'h'\` | \`'a'\` | \`'t'\` | \`'\\0'\` |
| Valeur | 99 | 104 | 97 | 116 | 0 |

> [!retenir]
> Pour stocker une chaîne de **n** lettres, il faut un tableau d'au moins **n + 1** cases. \`char s[4] = "chat";\` compile (sans avertissement !) mais le \`'\\0'\` n'a pas de place : \`s\` n'est alors **pas** une chaîne, et \`printf("%s", s)\` continue à lire la mémoire au-delà.

> [!attention]
> \`'a'\` (apostrophes) est **un** caractère, un nombre. \`"a"\` (guillemets) est une **chaîne** de 2 octets. \`char c = "a";\` est une erreur (gcc : « initialization of 'char' from 'char *' makes integer from pointer without a cast »).

> [!examen]
> On ne peut **pas** affecter une chaîne avec \`=\` après la déclaration : \`mot = "chien";\` est une erreur de compilation (comme pour tout tableau). On utilise \`strcpy(mot, "chien");\`, à condition que \`mot\` soit assez grand.`,
    tryCode: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char mot[] = "chat";
    char nom[20] = "Lea";
    printf("%s %zu %zu\n", mot, sizeof(mot), strlen(mot));
    printf("%s %zu %zu\n", nom, sizeof(nom), strlen(nom));
    mot[0] = 'p';
    printf("%s\n", mot);
    mot[2] = '\0';
    printf("%s %zu %zu\n", mot, sizeof(mot), strlen(mot));
    return 0;
}
`
  },
  {
    id: 'str-qcm-taille', type: 'qcm', title: 'Taille et longueur', skills: ['str.basics'],
    q: 'On déclare `char s[] = "Bonjour";`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`sizeof(s)` vaut 7.', why: 'Non : 7 lettres + le `\'\\0\'` ajouté automatiquement = **8** octets.' },
      { t: '`sizeof(s)` vaut 8.', ok: true, why: 'Le tableau contient les 7 lettres et le `\'\\0\'`.' },
      { t: '`strlen(s)` vaut 7.', ok: true, why: '`strlen` compte les caractères **avant** le `\'\\0\'`.' },
      { t: '`s[7]` vaut `\'\\0\'`.', ok: true, why: 'Les lettres occupent les indices 0 à 6 ; l\'indice 7 (le dernier) contient le caractère nul.' },
      { t: 'On peut ensuite écrire `s = "Salut";`', why: 'Non : on n\'affecte pas un tableau avec `=`. Il faut `strcpy(s, "Salut");` (5 + 1 = 6 octets, ça rentre dans les 8).' }
    ]
  },
  {
    id: 'str-predict-zero', type: 'predict', title: 'Prédire : où s\'arrête la chaîne ?', skills: ['str.basics'],
    code: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char s[10] = "chat";
    printf("%s %zu %zu\n", s, sizeof(s), strlen(s));
    s[1] = '\0';
    printf("%s %zu\n", s, strlen(s));
    s[1] = 'o';
    printf("%s\n", s);
    s[4] = 's';
    printf("%s %zu\n", s, strlen(s));
    return 0;
}
`,
    rows: 4,
    expl: 'Au départ, `s` contient `c h a t \\0 \\0 \\0 \\0 \\0 \\0` (les cases non initialisées explicitement sont mises à 0). `sizeof(s)` = 10 (le tableau), `strlen(s)` = 4 (la chaîne). Après `s[1] = \'\\0\'`, la chaîne s\'arrête après le `c` : `c 1`. On remet un `\'o\'` à la place : `coat`. Enfin `s[4] = \'s\'` écrase l\'ancien `\'\\0\'`, mais la case 5 contient encore un 0 : la chaîne devient `coats`, de longueur 5.'
  },
  {
    id: 'str-parcours', type: 'lesson', title: 'Parcourir une chaîne, lire au clavier', skills: ['str.basics', 'fn.scanf'],
    body: `## Parcourir : on s'arrête sur le '\\0'

Pour un tableau d'entiers, on avait besoin de sa taille. Pour une chaîne, **pas besoin** : on avance tant que la case courante n'est pas \`'\\0'\`.

\`\`\`c
/* compter les 'e' d'une chaîne */
int nb = 0;
for (int i = 0; s[i] != '\\0'; i++) {
    if (s[i] == 'e') {
        nb++;
    }
}
\`\`\`

Une fonction qui reçoit une chaîne n'a donc besoin que du tableau : \`int compter(char s[], char c)\`. Comme pour tout tableau, la chaîne n'est **pas copiée** : la fonction peut la modifier.

## Lire un mot : scanf("%s", …)

\`\`\`c
char prenom[50];
scanf("%s", prenom);      /* PAS de & : prenom est déjà une adresse (celle de la case 0) */
\`\`\`

- \`%s\` saute les espaces au début, puis lit **jusqu'au prochain espace ou saut de ligne** : avec \`Jean Dupont\`, \`prenom\` reçoit \`"Jean"\` ; \`Dupont\` reste à lire pour le prochain \`scanf\`.
- scanf ajoute le \`'\\0'\` final, mais **ne connaît pas la taille du tableau** : si l'utilisateur tape un mot plus long, il écrit au-delà (débordement). Pour l'éviter, on précise le maximum : \`scanf("%49s", prenom);\` (49 lettres + \`'\\0'\` = 50).
- \`scanf\` renvoie le nombre de valeurs lues, et une valeur ≤ 0 en fin d'entrée : \`while (scanf("%s", mot) > 0)\` lit tous les mots d'un fichier (\`./prog < fichier.txt\`).

## Lire une ligne entière : fgets

\`\`\`c
char ligne[100];
fgets(ligne, 100, stdin);  /* lit au plus 99 caractères, espaces compris, et ajoute '\\0' */
\`\`\`

\`fgets\` respecte la taille donnée (pas de débordement) et garde le \`'\\n'\` de fin de ligne s'il y a la place : \`"Jean Dupont\\n"\`.

> [!attention]
> Pas de \`&\` devant un tableau dans \`scanf\` : \`scanf("%s", &prenom)\` « marche » mais gcc avertit (« expects argument of type 'char *', but argument 2 has type 'char (*)[50]' »). Par contre, pour **un** caractère : \`char c; scanf(" %c", &c);\` (avec le \`&\`, et l'espace avant \`%c\` pour sauter le saut de ligne précédent).`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    char prenom[50];
    char ligne[100];
    printf("Prénom et nom : ");
    scanf("%49s", prenom);
    printf("Bonjour %s !\n", prenom);
    fgets(ligne, 100, stdin);
    printf("Reste de la ligne : [%s]\n", ligne);
    return 0;
}
`
  },
  {
    id: 'str-predict-scanf', type: 'predict', title: 'Prédire : scanf et %s', skills: ['str.basics', 'fn.scanf'],
    q: 'Qu\'affiche ce programme ? Écris exactement ce qui apparaît dans le terminal (seulement ce qu\'affiche printf : ce que tape l\'utilisateur n\'est pas demandé).',
    stdin: 'Ada Lovelace 1815\n',
    code: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char a[20], b[20];
    int n;
    scanf("%s", a);
    scanf("%s %d", b, &n);
    printf("%s/%s/%d\n", b, a, n);
    printf("%zu\n", strlen(a) + strlen(b));
    printf("%c%c\n", a[0], b[strlen(b) - 1]);
    return 0;
}
`,
    rows: 3,
    expl: 'Le premier `scanf("%s")` lit `Ada` et s\'arrête à l\'espace. Le second saute l\'espace, lit `Lovelace` dans `b` puis l\'entier 1815. `strlen` : 3 + 8 = 11. `a[0]` = `\'A\'` et `b[strlen(b) - 1]` est la **dernière** lettre de `b` (indice 7) : `\'e\'`.'
  },
  {
    id: 'str-lines-longueur', type: 'lines', title: 'Écrire sa propre longueur de chaîne, ligne par ligne', skills: ['str.basics', 'fn.functions'],
    intro: 'Écris une fonction `longueur` qui renvoie le nombre de caractères d\'une chaîne **sans utiliser `strlen`**, puis un `main` qui l\'utilise sur le mot `"bonjour"` (le programme doit afficher `7`).',
    steps: [
      { ask: 'Ligne 1 : l\'include pour printf.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : l\'en-tête de la fonction `longueur` : elle reçoit une chaîne `s` et renvoie un `int`.', expect: ['int longueur(char s[]) {', 'int longueur(char *s) {', 'int longueur(char* s) {'], show: 'int longueur(char s[]) {',
        mistakes: [['char\\s+s\\s*\\)', 'Le paramètre est une **chaîne**, donc un tableau de `char` : `char s[]` (et non `char s`, qui serait un seul caractère).'], ['^void', 'La fonction **renvoie** la longueur : son type de retour est `int`.'], ['char\\s+s\\s*\\[\\s*\\d+', 'Pas besoin de taille entre les crochets : `char s[]` accepte une chaîne de n\'importe quelle longueur.']],
        expl: 'Comme pour un tableau d\'entiers, mais **sans** paramètre de taille : la fin est marquée par le `\'\\0\'`.' },
      { ask: 'Ligne 3 : un compteur `n` initialisé à 0.', expect: ['int n = 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 4 : une boucle `while` qui continue tant que la case `s[n]` n\'est **pas** le caractère nul.', expect: ["while (s[n] != '\\0') {", 'while (s[n] != 0) {', 'while (s[n]) {'], show: "while (s[n] != '\\0') {", indent: '    ',
        mistakes: [["'0'", 'Attention : `\'0\'` est le **chiffre** zéro (code 48). Le caractère de fin de chaîne s\'écrit `\'\\0\'` (code 0).'], ['"\\\\0"', 'Des **apostrophes** pour un caractère : `\'\\0\'`. Avec des guillemets, `"\\0"` serait une chaîne.'], ['==', 'On continue **tant que** ce n\'est pas la fin : `!=`.']],
        hint: 'La condition est `s[n] != \'\\0\'`.',
        expl: 'Les écritures `s[n] != 0` et même `while (s[n])` sont équivalentes : `\'\\0\'` vaut 0, donc « faux ».' },
      { ask: 'Ligne 5 : avance d\'une case.', expect: ['n++;', '++n;', 'n = n + 1;', 'n += 1;'], show: 'n++;', indent: '        ', expl: '' },
      { ask: 'Ligne 6 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 7 : renvoie la longueur.', expect: ['return n;'], indent: '    ', expl: 'Quand la boucle s\'arrête, `s[n]` est le `\'\\0\'` : `n` est le nombre de cases **avant** lui, c\'est-à-dire la longueur.' },
      { ask: 'Ligne 8 : ferme la fonction.', expect: ['}'], expl: '' },
      { ask: 'Ligne 9 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 10 : déclare la chaîne `mot` initialisée avec `"bonjour"` (taille déduite).', expect: ['char mot[] = "bonjour";', 'char mot[8] = "bonjour";'], show: 'char mot[] = "bonjour";', indent: '    ',
        mistakes: [['char\\s+mot\\s*\\[\\s*7\\s*\\]', '7 cases ne suffisent pas : 7 lettres + le `\'\\0\'` = 8. Le plus sûr : `char mot[] = "bonjour";`, la taille est calculée par le compilateur.'], ['char\\s+mot\\s*=', 'Il faut des crochets : `mot` est un **tableau** de `char`.'], ["'bonjour'", 'Des **guillemets doubles** pour une chaîne.']],
        expl: '' },
      { ask: 'Ligne 11 : affiche le résultat de `longueur(mot)` avec un saut de ligne.', expect: ['printf("%d\\n", longueur(mot));'], indent: '    ',
        mistakes: [['longueur\\s*\\(\\s*&', 'Pas de `&` : on passe le tableau par son nom.'], ['mot\\s*\\[\\s*\\]', 'À l\'appel, on écrit juste le nom : `longueur(mot)`.'], ['%s', 'La fonction renvoie un **entier** : `%d`.']],
        expl: '' },
      { ask: 'Ligne 12 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 13 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'C\'est exactement ce que fait `strlen` : elle parcourt la chaîne jusqu\'au `\'\\0\'`. Conséquence : sur un tableau de `char` **sans** `\'\\0\'`, elle ne s\'arrête pas au bout du tableau et continue à lire la mémoire voisine.'
  },
  {
    id: 'str-tp-ex15', type: 'code', title: 'TP exercice 15 : compter les lettres des mots', skills: ['str.basics', 'fn.functions', 'fn.scanf'],
    q: `**Exercice 15 du TP**, questions 1 et 2. Les fichiers \`simple_words.c\` et \`simple_words.in\` (sur Moodle, recréés ici) sont fournis : le programme lit les mots un par un sur l'entrée standard et les affiche. Le bouton **Exécuter** lance \`./simple_words < simple_words.in\` (le fichier remplace le clavier).

1. Écrire une fonction \`int count_letters(char word[128])\` qui retourne le nombre de lettres dans la variable \`word\`, **sans utiliser \`strlen\`**.
2. Écrire une fonction \`int count_letter_e(char word[128])\` qui retourne le nombre d'occurrences de la lettre \`'e'\` dans \`word\`.

Dans la boucle principale de \`main\`, après la ligne \`input: …\`, afficher pour chaque mot une ligne de la forme :

\`\`\`
Letters: 8 -- including 2 'e'
\`\`\``,
    example: 'input: bonjour\nLetters: 7 -- including 0 \'e\'\ninput: elephant\nLetters: 8 -- including 2 \'e\'\n…',
    starter: WORDS_STARTER,
    file: 'simple_words.c',
    files: { 'simple_words.in': WORDS_IN },
    run: './simple_words < simple_words.in',
    tests: [{ name: 'simple_words.in', stdin: WORDS_IN, out: WORDS_OUT_E }, { name: 'trois mots', stdin: 'eee x C\n', out: "input: eee\nLetters: 3 -- including 3 'e'\ninput: x\nLetters: 1 -- including 0 'e'\ninput: C\nLetters: 1 -- including 0 'e'\n" }],
    noWarnings: true,
    must: [['\\bcount_letters\\s*\\(\\s*char\\s+\\w+\\s*\\[', 'Écris la fonction `int count_letters(char word[128])`.'], ['\\bcount_letter_e\\s*\\(\\s*char\\s+\\w+\\s*\\[', 'Écris la fonction `int count_letter_e(char word[128])`.']],
    hints: ['`count_letters` : parcours `word` avec un indice `i` jusqu\'à trouver `\'\\0\'` ; la longueur est l\'indice du `\'\\0\'`.', '`count_letter_e` : un compteur à 0, une boucle `for (int i = 0; word[i] != \'\\0\'; i++)` et un `if (word[i] == \'e\') count++;`.', 'Dans la boucle de `main`, ajoute : `printf("Letters: %d -- including %d \'e\'\\n", count_letters(input), count_letter_e(input));`'],
    solution: WORDS_SOL_E,
    solExpl: 'Solution du prof. Sa version de `count_letters` s\'arrête aussi à 128 cases (la taille du tableau) et renvoie −1 si aucun `\'\\0\'` n\'a été trouvé : une précaution contre un tableau qui ne contiendrait pas de chaîne valide.'
  },
  {
    id: 'str-tp-ex15b', type: 'code', title: 'TP exercice 15 (question 3) : n\'importe quelle lettre', skills: ['str.basics', 'fn.functions'],
    q: `**Exercice 15, question 3.** Modifier la fonction \`count_letter_e\` en ajoutant un **second argument** afin de compter n'importe quelle lettre (appelle-la \`count_letter\`). Grâce à cette variante, afficher le nombre de \`'a'\` et de \`'i'\` pour chaque mot, sous la forme :

\`\`\`
Letters: 12 -- including 1 'a' and 2 'i'
\`\`\``,
    example: 'input: bonjour\nLetters: 7 -- including 0 \'a\' and 0 \'i\'\n…\ninput: informatique\nLetters: 12 -- including 1 \'a\' and 2 \'i\'\n…',
    starter: WORDS_SOL_E,
    file: 'simple_words.c',
    files: { 'simple_words.in': WORDS_IN },
    run: './simple_words < simple_words.in',
    tests: [{ name: 'simple_words.in', stdin: WORDS_IN, out: WORDS_OUT_AI }],
    noWarnings: true,
    must: [['\\bcount_letter\\s*\\(\\s*char\\s+\\w+\\s*\\[[^\\]]*\\]\\s*,\\s*char\\s+\\w+\\s*\\)', 'La fonction doit s\'appeler `count_letter` et recevoir le mot **et** la lettre : `int count_letter(char word[128], char c)`.']],
    hints: ['Remplace `\'e\'` dans le test par un paramètre : `int count_letter(char word[128], char c)` et `if (word[i] == c)`.', 'Dans `main` : `count_letter(input, \'a\')` et `count_letter(input, \'i\')`.'],
    solution: WORDS_SOL_AI,
    solExpl: 'Solution du prof (adaptée au format demandé). Un seul paramètre en plus et la fonction sert pour toutes les lettres : c\'est tout l\'intérêt des paramètres.'
  },
  {
    id: 'str-bug-zero', type: 'bug', title: 'Chasse au bug : le \'\\0\' oublié', skills: ['str.basics'],
    q: `La fonction \`majuscules\` doit recopier \`src\` dans \`dst\` en mettant les lettres en majuscules (\`toupper\` vient de \`<ctype.h>\`). Pour \`Lea\`, le programme doit afficher \`Bonjour LEA !\`. Il compile sans avertissement, mais affiche des caractères bizarres après le nom. Exécute-le, regarde le contenu de \`res\` dans l'onglet **Mémoire pas à pas**, puis corrige.`,
    starter: String.raw`#include <stdio.h>
#include <ctype.h>

void majuscules(char dst[], char src[])
{
    int i = 0;
    while (src[i] != '\0') {
        dst[i] = toupper(src[i]);
        i++;
    }
}

int main(void)
{
    char prenom[50];
    char res[50];
    scanf("%49s", prenom);
    majuscules(res, prenom);
    printf("Bonjour %s !\n", res);
    return 0;
}
`,
    tests: [{ name: 'Lea', stdin: 'Lea\n', out: 'Bonjour LEA !\n' }, { name: 'Ada', stdin: 'Ada\n', out: 'Bonjour ADA !\n' }, { name: 'Maximilien', stdin: 'Maximilien\n', out: 'Bonjour MAXIMILIEN !\n' }],
    noWarnings: true,
    hints: ['La boucle s\'arrête **sur** le `\'\\0\'` de `src`, sans le recopier. Qu\'y a-t-il dans `res` juste après le dernier caractère copié ?', '`res` n\'est pas initialisé : après `L`, `E`, `A`, il contient ce qui traînait sur la pile. Ajoute après la boucle : `dst[i] = \'\\0\';`'],
    solution: String.raw`#include <stdio.h>
#include <ctype.h>

void majuscules(char dst[], char src[])
{
    int i = 0;
    while (src[i] != '\0') {
        dst[i] = toupper(src[i]);
        i++;
    }
    dst[i] = '\0';
}

int main(void)
{
    char prenom[50];
    char res[50];
    scanf("%49s", prenom);
    majuscules(res, prenom);
    printf("Bonjour %s !\n", res);
    return 0;
}
`,
    after: `> [!retenir]
> Toute fonction qui **fabrique** une chaîne (copie, transformation, concaténation) doit écrire le \`'\\0'\` final. Sans lui, \`printf("%s")\` continue d'afficher ce qui suit en mémoire jusqu'à tomber par hasard sur un octet nul. Ici, avec \`char res[50] = "";\` le bug serait **caché** (le tableau serait rempli de zéros) : le programme marcherait par chance.`
  },
  {
    id: 'str-bug-debordement', type: 'bug', title: 'Chasse au bug : un prénom trop long', skills: ['str.basics', 'fn.scanf'],
    q: `Ce programme doit demander un prénom et dire bonjour. Avec \`Lea\`, tout va bien. Avec \`Marie-Antoinette\`, il s'arrête brutalement avec \`*** stack smashing detected ***\` (« écrasement de pile détecté »). Exécute-le avec ce prénom, comprends pourquoi, puis corrige-le pour qu'il accepte des prénoms jusqu'à **49 lettres** sans jamais déborder.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    char prenom[8];
    printf("Ton prénom : ");
    scanf("%s", prenom);
    printf("Bonjour %s !\n", prenom);
    return 0;
}
`,
    tests: [{ name: 'Lea', stdin: 'Lea\n', out: 'Ton prénom : Bonjour Lea !\n' }, { name: 'Marie-Antoinette', stdin: 'Marie-Antoinette\n', out: 'Ton prénom : Bonjour Marie-Antoinette !\n' }, { name: '49 lettres', stdin: 'A'.repeat(49) + '\n', out: 'Ton prénom : Bonjour ' + 'A'.repeat(49) + ' !\n' }],
    must: [['scanf\\s*\\(\\s*"%\\d+s"', 'Pour ne **jamais** déborder, indique à scanf le nombre maximum de caractères : `scanf("%49s", prenom);` avec un tableau de 50 cases.']],
    hints: ['Combien de caractères faut-il pour stocker `Marie-Antoinette` ? Combien de cases a `prenom` ?', '16 lettres + `\'\\0\'` = 17 octets dans un tableau de 8 : scanf écrit au-delà du tableau, sur la pile (jusqu\'au « canari » que gcc a placé pour détecter ça). Agrandis le tableau : `char prenom[50];`', 'Et limite la lecture : `scanf("%49s", prenom);` lit au plus 49 caractères, plus le `\'\\0\'`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    char prenom[50];
    printf("Ton prénom : ");
    scanf("%49s", prenom);
    printf("Bonjour %s !\n", prenom);
    return 0;
}
`,
    after: `> [!attention]
> \`scanf("%s", …)\` sans taille maximale est une faille classique : l'utilisateur choisit combien d'octets sont écrits dans ton tableau. Le chiffre dans \`%49s\` est la taille du tableau **moins 1** (la place du \`'\\0'\`). \`fgets(prenom, 50, stdin)\` a le même effet et lit aussi les espaces.`
  },
  {
    id: 'str-lib', type: 'lesson', title: 'Les fonctions de <string.h>', skills: ['str.lib'],
    body: `Comme une chaîne est un tableau, les opérateurs \`=\` et \`==\` ne marchent pas sur le **texte**. La bibliothèque \`<string.h>\` fournit les fonctions à utiliser à la place.

| Fonction | Rôle | Remarque |
|---|---|---|
| \`strlen(s)\` | longueur (sans le \`'\\0'\`) | renvoie un \`size_t\` : \`%zu\` |
| \`strcpy(dst, src)\` | copie \`src\` dans \`dst\` (\`'\\0'\` compris) | \`dst\` doit être **assez grand** |
| \`strcat(dst, src)\` | ajoute \`src\` à la fin de \`dst\` | \`dst\` doit avoir la place pour les deux |
| \`strcmp(s1, s2)\` | compare : **0** si égales, **< 0** si s1 avant s2, **> 0** sinon | ordre des codes ASCII |
| \`strncpy(dst, src, n)\` | copie au plus n caractères | n'ajoute **pas** le \`'\\0'\` si src est trop longue |
| \`strchr(s, c)\` | cherche le caractère c | renvoie un pointeur (chapitre 7), ou NULL |

\`\`\`c
char nom[30];
strcpy(nom, "Ada");          /* nom = "Ada"                       */
strcat(nom, " Lovelace");    /* nom = "Ada Lovelace"              */
if (strcmp(nom, "Ada Lovelace") == 0) {   /* textes identiques ?  */
    printf("%zu\\n", strlen(nom));         /* 12                   */
}
\`\`\`

## Comment strcmp compare

\`strcmp\` avance tant que les caractères sont égaux, puis renvoie la **différence** des deux premiers caractères différents (sous glibc, seul le **signe** est garanti). C'est l'ordre du dictionnaire… selon la table ASCII : \`"Zoo" < "abeille"\` (car \`'Z'\` = 90 < \`'a'\` = 97) et \`"ab" < "abc"\` (le \`'\\0'\` de \`"ab"\`, qui vaut 0, est plus petit que \`'c'\`).

## Et <ctype.h>

\`isdigit(c)\`, \`isalpha(c)\`, \`isupper(c)\`, \`islower(c)\`, \`isspace(c)\` testent un caractère (vrai = non nul) ; \`toupper(c)\` et \`tolower(c)\` renvoient la majuscule / minuscule (ou \`c\` tel quel si ce n'est pas une lettre).

> [!attention]
> \`if (rep == "oui")\` compile, mais compare les **adresses** du tableau \`rep\` et de la chaîne \`"oui"\` : c'est toujours faux. gcc avertit : « comparison with string literal results in unspecified behavior ». Pour comparer le **texte** : \`strcmp(rep, "oui") == 0\`.

> [!examen]
> Piège classique : \`if (strcmp(a, b))\` est vrai quand les chaînes sont **différentes** (strcmp renvoie 0 si elles sont égales, et 0 = faux). Écris toujours \`== 0\` explicitement.`,
    tryCode: String.raw`#include <stdio.h>
#include <string.h>
#include <ctype.h>

int main(void)
{
    char nom[30];
    strcpy(nom, "Ada");
    strcat(nom, " Lovelace");
    printf("%s (%zu)\n", nom, strlen(nom));
    printf("%d\n", strcmp(nom, "Ada Lovelace"));
    printf("%d %d\n", strcmp("Zoo", "abeille") < 0, strcmp("ab", "abc") < 0);
    printf("%c %d\n", toupper('q'), isdigit('7') != 0);
    return 0;
}
`
  },
  {
    id: 'str-qcm-compare', type: 'qcm', title: 'Comparer et copier des chaînes', skills: ['str.lib'],
    q: 'On a `char a[20] = "pomme";` et `char b[20] = "pomme";`. Quelles instructions sont correctes et font ce qu\'on attend ?',
    choices: [
      { t: '`if (a == b) printf("pareil");`', why: 'Compare les **adresses** des deux tableaux, qui sont différentes : jamais vrai, même si le texte est identique.' },
      { t: '`if (strcmp(a, b) == 0) printf("pareil");`', ok: true, why: '`strcmp` compare le texte caractère par caractère et renvoie 0 quand les chaînes sont égales.' },
      { t: '`a = "poire";`', why: 'Erreur de compilation : on n\'affecte pas un tableau. Il faut `strcpy(a, "poire");`.' },
      { t: '`strcpy(a, "poire");`', ok: true, why: 'Copie les 6 octets de `"poire"` (avec le `\'\\0\'`) dans `a`, qui en a 20.' },
      { t: '`strcat(a, b);` puis `printf("%s", a);` affiche `pommepomme`.', ok: true, why: '`strcat` ajoute `b` à la fin de `a` : 10 lettres + `\'\\0\'`, ça tient dans les 20 cases.' }
    ]
  },
  {
    id: 'str-predict-lib', type: 'predict', title: 'Prédire : strcpy, strcat, strcmp', skills: ['str.lib'],
    code: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char a[20] = "pomme";
    char b[] = "poire";
    printf("%d\n", strcmp(a, b) > 0);
    strcat(a, "s");
    printf("%s %zu\n", a, strlen(a));
    strcpy(a, b);
    printf("%s %d\n", a, strcmp(a, b));
    printf("%d %d\n", strcmp("Zoo", "abeille") < 0, strcmp("chat", "chaton") < 0);
    return 0;
}
`,
    rows: 4,
    expl: '`"pomme"` et `"poire"` diffèrent au 3e caractère : `\'m\'` (109) > `\'i\'` (105), donc `strcmp > 0` → 1. `strcat` ajoute un `s` : `pommes`, longueur 6. `strcpy` remplace tout le contenu de `a` par `"poire"` : les deux chaînes sont alors égales, `strcmp` renvoie 0. Enfin `\'Z\'` (90) < `\'a\'` (97) → 1, et `"chat"` est un **préfixe** de `"chaton"` : son `\'\\0\'` (0) est plus petit que `\'o\'` → 1.'
  },
  {
    id: 'str-bug-egal', type: 'bug', title: 'Chasse au bug : le mot de passe jamais accepté', skills: ['str.lib'],
    q: `Ce programme demande un mot de passe et doit afficher \`Accès autorisé\` si c'est \`sesame\`, \`Accès refusé\` sinon. Même avec le bon mot de passe, il refuse toujours. gcc affiche un avertissement : lis-le, puis corrige le programme.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    char mdp[30];
    printf("Mot de passe : ");
    scanf("%29s", mdp);
    if (mdp == "sesame") {
        printf("Accès autorisé\n");
    } else {
        printf("Accès refusé\n");
    }
    return 0;
}
`,
    tests: [{ name: 'sesame', stdin: 'sesame\n', out: 'Mot de passe : Accès autorisé\n' }, { name: 'Sesame', stdin: 'Sesame\n', out: 'Mot de passe : Accès refusé\n' }, { name: 'sesam', stdin: 'sesam\n', out: 'Mot de passe : Accès refusé\n' }, { name: 'sesame2', stdin: 'sesame2\n', out: 'Mot de passe : Accès refusé\n' }],
    noWarnings: true,
    hints: ['L\'avertissement dit « comparison with string literal results in unspecified behavior » : `==` sur des chaînes compare des **adresses**, pas des textes.', 'Inclus `<string.h>` et remplace la condition par `strcmp(mdp, "sesame") == 0`.'],
    solution: String.raw`#include <stdio.h>
#include <string.h>

int main(void)
{
    char mdp[30];
    printf("Mot de passe : ");
    scanf("%29s", mdp);
    if (strcmp(mdp, "sesame") == 0) {
        printf("Accès autorisé\n");
    } else {
        printf("Accès refusé\n");
    }
    return 0;
}
`
  },
  {
    id: 'str-tp-ex19', type: 'code', title: 'TP exercice 19 : reprogrammer strlen, strcpy, strcmp', skills: ['str.lib', 'str.basics', 'fn.functions'],
    q: `**Exercice 19 du TP.** Reprogrammer les fonctions \`strlen\`, \`strcpy\` et \`strcmp\`, **sans** utiliser \`<string.h>\` :

- \`int my_strlen(char s[])\` renvoie la longueur de \`s\` ;
- \`void my_strcpy(char dst[], char src[])\` copie \`src\` dans \`dst\` (sans oublier le \`'\\0'\`) ;
- \`int my_strcmp(char s1[], char s2[])\` renvoie 0 si les chaînes sont égales, un nombre négatif si \`s1\` vient avant \`s2\` (ordre des codes ASCII), positif sinon.

Le \`main\` fourni teste les trois fonctions : ne le modifie pas.`,
    starter: String.raw`#include <stdio.h>

int my_strlen(char s[]) {
    // À compléter
    return 0;
}

void my_strcpy(char dst[], char src[]) {
    // À compléter
}

int my_strcmp(char s1[], char s2[]) {
    // À compléter
    return 0;
}

` + STR_MAIN,
    tests: [{ name: 'tests du main', out: STR_OUT }],
    noWarnings: true,
    hints: ['`my_strlen` : c\'est la fonction `longueur` de l\'exercice ligne par ligne.', '`my_strcpy` : copie case par case **tant que** `src[i] != \'\\0\'`, puis écris `dst[i] = \'\\0\';` après la boucle.', '`my_strcmp` : avance avec `i` tant que `s1[i] == s2[i]` et que `s1[i] != \'\\0\'` ; puis renvoie `s1[i] - s2[i]` (0 si on s\'est arrêté sur deux `\'\\0\'`).'],
    solution: String.raw`#include <stdio.h>

int my_strlen(char s[]) {
    int i;
    for (i = 0; s[i] != '\0'; i++);
    return i;
}

void my_strcpy(char dst[], char src[]) {
    int i;
    for (i = 0; src[i] != '\0'; i++) {
        dst[i] = src[i];
    }
    dst[i] = '\0';
}

int my_strcmp(char s1[], char s2[]) {
    int i = 0;
    while (s1[i] == s2[i]) {
        if (s1[i] == '\0') {
            return 0;
        }
        i++;
    }
    return s1[i] - s2[i];
}

` + STR_MAIN,
    solExpl: `La solution du prof utilise des pointeurs (\`*src != '\\0'; src++, dst++\`), qu'on verra au chapitre 7 ; elle fait exactement la même chose que cette version avec indices. Remarques :

- \`for (i = 0; s[i] != '\\0'; i++);\` : le \`;\` juste après le \`for\` est une boucle **à corps vide**, tout le travail est dans l'en-tête. À l'examen, préfère des accolades vides \`{ }\`, plus lisibles.
- Dans \`my_strcmp\`, si \`s1[i] == s2[i]\` et que \`s1[i]\` est \`'\\0'\`, les deux chaînes se terminent en même temps : elles sont égales. Si l'une est le début de l'autre (\`"ab"\` et \`"abc"\`), la boucle s'arrête sur \`'\\0'\` contre \`'c'\` : 0 − 99 < 0.`
  },
  {
    id: 'str-argv', type: 'lesson', title: 'Aperçu : passer un mot au programme (argc, argv)', skills: ['str.basics', 'files.argv'],
    body: `Les exercices 18 à 21 du TP lisent la chaîne à traiter sur la **ligne de commande** : \`./reverse bonjour\` lance le programme \`reverse\` avec l'**argument** \`bonjour\`. Pour les récupérer, \`main\` s'écrit avec deux paramètres (on y reviendra en détail au chapitre 12) :`,
    annot: [
      { code: 'int main(int argc, char *argv[])', expl: 'La forme de `main` qui reçoit les arguments.',
        words: [['argc', '*argument count* : le **nombre** d\'arguments, en comptant le nom du programme. `./reverse bonjour` → `argc` vaut 2. Il est toujours ≥ 1.'], ['char *argv[]', '*argument vector* : un tableau de chaînes. `argv[0]` est le nom utilisé pour lancer le programme (`"./reverse"`), `argv[1]` le premier argument (`"bonjour"`), etc. (`char *` se lit « adresse d\'un char » : chapitre 7. Pour l\'instant, utilise `argv[1]` comme une chaîne ordinaire.)']] },
      { code: 'if (argc < 2) {', expl: 'Si l\'utilisateur n\'a donné **aucun** argument, `argv[1]` n\'existe pas : il faut le vérifier **avant** de l\'utiliser.' },
      { code: '    printf("Usage: %s <str>\\n", argv[0]);', expl: 'Le message d\'usage habituel, qui rappelle comment lancer le programme.' },
      { code: '    return EXIT_FAILURE;', expl: 'On s\'arrête avec un code d\'erreur (1, défini dans `<stdlib.h>`). Visible avec `echo $?` dans le terminal.' },
      { code: '}', expl: '' },
      { code: 'printf("Working with: %s\\n", argv[1]);', expl: '`argv[1]` est une chaîne terminée par `\'\\0\'`, qu\'on peut lire, parcourir et même **modifier** (sans dépasser sa longueur).' }
    ],
    after: `Dans les exercices suivants, le bouton **Exécuter** lance le programme avec un argument (affiché dans l'infobulle), et tu peux taper d'autres commandes dans le terminal, par exemple \`./reverse kayak\`.

> [!attention]
> Les arguments sont **toujours** des chaînes : \`./prog 42\` donne la chaîne \`"42"\`, pas l'entier 42. Pour obtenir le nombre, il faut la convertir : c'est l'exercice 18 (\`atoi\`).`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    if (argc < 2) {
        printf("Usage: %s <str>\n", argv[0]);
        return EXIT_FAILURE;
    }
    printf("argc = %d\n", argc);
    for (int i = 0; i < argc; i++) {
        printf("argv[%d] = %s\n", i, argv[i]);
    }
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'str-tp-ex18', type: 'code', title: 'TP exercice 18 : reprogrammer atoi', skills: ['str.basics', 'loops.for', 'files.argv'],
    q: `**Exercice 18 du TP.** Reprogrammer la fonction \`atoi\` (*ASCII to integer*) : elle prend une chaîne de caractères (arbitrairement longue) représentant un entier positif et renvoie sa valeur numérique. Exemple : elle donne l'entier \`42\` pour la chaîne \`"42"\`.

Si la chaîne contient un caractère qui n'est pas un chiffre, la fonction affiche \`Erreur\` (sur sa ligne) et renvoie \`-1\`.

Le \`main\` est fourni : \`./atoi 42\` affiche \`42 -> 42\`.`,
    example: '$ ./atoi 2026\n2026 -> 2026\n$ ./atoi 4x2\nErreur\n4x2 -> -1',
    starter: ATOI_HEAD + String.raw`int myatoi(char s[]) {
    // À compléter
    return 0;
}

` + ATOI_MAIN,
    file: 'atoi.c',
    run: './atoi 42',
    tests: [{ name: './atoi 42', args: ['42'], out: '42 -> 42\n' }, { name: './atoi 2026', args: ['2026'], out: '2026 -> 2026\n' }, { name: './atoi 0', args: ['0'], out: '0 -> 0\n' }, { name: './atoi 007', args: ['007'], out: '007 -> 7\n' }, { name: './atoi 4x2', args: ['4x2'], out: 'Erreur\n4x2 -> -1\n' }, { name: './atoi 123456789', args: ['123456789'], out: '123456789 -> 123456789\n' }],
    noWarnings: true,
    hints: ['Le principe pour `"2026"` : on part de `res = 0`, puis pour chaque chiffre on fait `res = res * 10 + valeur du chiffre` : 0 → 2 → 20 → 202 → 2026.', 'La valeur d\'un caractère chiffre : `s[i] - \'0\'` (`\'7\' - \'0\'` = 7).', 'Pour détecter un non-chiffre : `if (s[i] < \'0\' || s[i] > \'9\') { printf("Erreur\\n"); return -1; }`'],
    solution: ATOI_HEAD + String.raw`int myatoi(char s[]) {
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

` + ATOI_MAIN,
    solExpl: 'C\'est la solution du prof, qui écrit `48` et `57` au lieu de `\'0\'` et `\'9\'` (c\'est la même chose, mais moins lisible). Remarque : `Erreur` s\'affiche **avant** `4x2 -> -1`, car les arguments de `printf` (dont l\'appel à `myatoi`) sont évalués **avant** que printf affiche quoi que ce soit.'
  },
  {
    id: 'str-tp-ex20', type: 'code', title: 'TP exercice 20 : renverser une chaîne', skills: ['str.basics', 'arr.algo', 'files.argv'],
    q: `**Exercice 20 du TP.** Écrire une fonction \`void reverse(char s[])\` permettant de renverser une chaîne de caractères **sur place** (en modifiant la chaîne reçue).

Le \`main\` est fourni : \`./reverse bonjour\` affiche \`renversee : ruojnob\`.`,
    example: '$ ./reverse bonjour\nrenversee : ruojnob',
    starter: HEAD3 + String.raw`void reverse(char s[]) {
    // À compléter
}

` + REV_MAIN,
    file: 'reverse.c',
    run: './reverse bonjour',
    tests: [{ name: './reverse bonjour', args: ['bonjour'], out: 'renversee : ruojnob\n' }, { name: './reverse abcd (longueur paire)', args: ['abcd'], out: 'renversee : dcba\n' }, { name: './reverse kayak', args: ['kayak'], out: 'renversee : kayak\n' }, { name: './reverse x', args: ['x'], out: 'renversee : x\n' }, { name: './reverse Polytech', args: ['Polytech'], out: 'renversee : hcetyloP\n' }],
    noWarnings: true,
    hints: ['C\'est l\'algorithme d\'inversion de tableau du chapitre 5 : on échange la première et la dernière case, puis la 2e et l\'avant-dernière, etc.', 'Deux indices : `i = 0` et `j = strlen(s) - 1`. Tant que `i < j` : on échange `s[i]` et `s[j]` (avec une variable `tmp`), puis `i++` et `j--`.', 'Attention : la dernière lettre est à l\'indice `strlen(s) - 1`. À l\'indice `strlen(s)`, il y a le `\'\\0\'` : si on l\'échange avec la première lettre, la chaîne devient vide !'],
    solution: HEAD3 + REV_FN + '\n' + REV_MAIN,
    solExpl: `La solution du prof fait la même chose avec deux **pointeurs** \`start\` et \`end\` (chapitre 7) :

\`\`\`c
char *end = start + len - 1;
for ( ; start < end ; start++, end--) { tmp = *start; *start = *end; *end = tmp; }
\`\`\`

Dans son \`main\`, le cas \`argc < 2\` affiche l'usage mais **oublie le \`return\`** : le programme continue alors avec \`argv[1]\`, qui vaut NULL → plantage (Segmentation fault). D'où le \`return EXIT_FAILURE;\` ajouté ici.`
  },
  {
    id: 'str-tp-ex21', type: 'code', title: 'TP exercice 21 : palindrome (avec reverse)', skills: ['str.lib', 'str.basics', 'files.argv'],
    q: `**Exercice 21 du TP**, première version. Écrire une fonction \`int palindrome(char s[])\` qui renvoie 1 si la chaîne est un **palindrome** (elle se lit pareil dans les deux sens : \`kayak\`, \`radar\`), 0 sinon.

Cette première version **utilise la fonction \`reverse\`** (fournie). **Attention** : \`reverse\` modifie la chaîne en place, il faut donc d'abord en faire une **copie** (dans un tableau de 100 \`char\`), renverser la copie, puis comparer.`,
    example: '$ ./palindrome kayak\nkayak : palindrome\n$ ./palindrome bonjour\nbonjour : pas un palindrome',
    starter: HEAD3 + REV_FN + String.raw`
int palindrome(char s[]) {
    // À compléter : utiliser reverse sur une copie de s
    return 0;
}

` + PAL_MAIN,
    file: 'palindrome.c',
    run: './palindrome kayak',
    tests: PAL_TESTS,
    noWarnings: true,
    must: [['palindrome\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*\\breverse\\s*\\(', 'Cette version doit appeler `reverse` (sur une copie).'], ['\\bstrcpy\\s*\\(', 'Copie la chaîne avec `strcpy` avant de la renverser.']],
    hints: ['`char copie[100];` puis `strcpy(copie, s);` et `reverse(copie);`.', 'Il reste à comparer : `if (strcmp(copie, s) == 0) return 1;` puis `return 0;`.', 'Si tu renverses `s` directement, `s` et sa version renversée sont… la même chaîne : `strcmp` renvoie toujours 0 (et en plus le `main` affiche le mot à l\'envers).'],
    solution: HEAD3 + REV_FN + String.raw`
int palindrome(char s[]) {
    char tab[100];
    strcpy(tab, s);
    reverse(tab);
    if (strcmp(tab, s) == 0) {
        return 1;
    }
    return 0;
}

` + PAL_MAIN,
    solExpl: 'C\'est la fonction `palindrome_reverse` du prof. Défaut : `tab` fait 100 cases, un argument plus long déborderait. Et la chaîne est parcourue plusieurs fois (copie, longueur, renversement, comparaison). La version suivante fait mieux.'
  },
  {
    id: 'str-tp-ex21b', type: 'code', title: 'TP exercice 21 : palindrome (version efficace)', skills: ['str.basics', 'arr.algo', 'files.argv'],
    q: `**Exercice 21, deuxième version :** « Trouvez une version plus efficace. »

Réécris \`int palindrome(char s[])\` **sans copie et sans appeler \`reverse\`** : compare directement la première lettre avec la dernière, la deuxième avec l'avant-dernière, etc. Dès qu'une paire diffère, ce n'est pas un palindrome.`,
    example: '$ ./palindrome radar\nradar : palindrome',
    starter: HEAD3 + String.raw`int palindrome(char s[]) {
    // À compléter : deux indices qui se rapprochent
    return 0;
}

` + PAL_MAIN,
    file: 'palindrome.c',
    run: './palindrome radar',
    tests: PAL_TESTS,
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\b(?:reverse|strcpy)\\s*\\()', 'Cette version ne doit ni copier la chaîne (`strcpy`) ni appeler `reverse`.']],
    hints: ['Mêmes indices que pour `reverse` : `i = 0`, `j = strlen(s) - 1`, et une boucle `while (i < j)`.', 'Dans la boucle : `if (s[i] != s[j]) return 0;` puis `i++; j--;`. Après la boucle (toutes les paires sont égales) : `return 1;`.'],
    solution: HEAD3 + String.raw`int palindrome(char s[]) {
    int i = 0;
    int j = strlen(s) - 1;
    while (i < j) {
        if (s[i] != s[j]) {
            return 0;
        }
        i++;
        j--;
    }
    return 1;
}

` + PAL_MAIN,
    solExpl: 'C\'est la fonction `palindrome` du prof, écrite avec des indices au lieu des pointeurs `start` et `end`. Elle ne modifie pas la chaîne, n\'utilise pas de tableau supplémentaire (donc aucune limite de longueur) et s\'arrête dès la première différence : au plus n/2 comparaisons.'
  },
  {
    id: 'str-exam-position', type: 'code', title: 'Annale : position_char et crypter_char', skills: ['str.basics', 'fn.functions', 'arr.algo'],
    q: `**Sujet d'examen (exam_C_1, exercices 5 et 6).** On veut crypter un message par **substitution** : chaque lettre de l'alphabet de référence \`"abcdefghijklmnopqrstuvwxyz"\` est remplacée par la lettre de **même position** dans un alphabet mélangé, par exemple \`"qwertyuiopasdfghjklzxcvbnm"\` (\`a\` → \`q\`, \`b\` → \`w\`…).

1. Écrire une fonction \`position_char\` qui prend en argument un caractère et une chaîne de caractères, et retourne la **position** de ce caractère dans la chaîne. Si le caractère n'est pas trouvé, elle retourne **-1**.
2. Écrire une fonction \`crypter_char\` qui prend en argument un caractère à crypter, la chaîne de l'alphabet de référence et celle de l'alphabet mélangé, et retourne l'équivalent crypté du caractère. Une manière simple : utiliser \`position_char\` pour trouver la position du caractère dans l'alphabet de référence, puis retourner le caractère à cette même position dans l'alphabet mélangé. Si le caractère n'est pas dans l'alphabet de référence, il est retourné **tel quel**.

Le \`main\` (repris du sujet, un peu étendu) est fourni. \`char *alphabet_ref = "…";\` y déclare une chaîne constante : tu peux la passer à un paramètre \`char ref[]\` comme n'importe quelle chaîne.

*Rappel : le jour de l'examen, ne perds pas de temps à réécrire \`main\` : chaque exercice consiste à écrire une fonction.*`,
    example: "La position de 'f' est 5.\nL'équivalent crypté de 'f' est : 'y'\n…",
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

// votre fonction "position_char"

// votre fonction "crypter_char"

` + CRYPT_MAIN1,
    tests: [{ name: 'main du sujet', out: CRYPT_OUT1 }],
    noWarnings: true,
    hints: ['`int position_char(char c, char s[])` : parcours `s` jusqu\'au `\'\\0\'` ; si `s[i] == c`, `return i;`. Après la boucle : `return -1;`.', '`char crypter_char(char c, char ref[], char melange[])` : `int pos = position_char(c, ref);` ; si `pos == -1`, renvoie `c` ; sinon renvoie `melange[pos]`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

` + CRYPT_FNS + '\n' + CRYPT_MAIN1,
    after: `> [!examen]
> Sur papier, soigne les cas particuliers demandés par l'énoncé : ici le **−1** si le caractère est absent, et le caractère renvoyé **tel quel** s'il n'est pas dans l'alphabet. Ce sont eux qui font la différence dans le barème.`
  },
  {
    id: 'str-exam-crypter', type: 'code', title: 'Annale : crypter et décrypter un message', skills: ['str.basics', 'fn.functions'],
    q: `**Suite du sujet (exercices 7 et 8).**

1. Écrire une fonction \`crypter\` qui prend en argument une chaîne (le message à crypter), l'alphabet de référence et l'alphabet mélangé, et **modifie le message** pour qu'il soit crypté (chaque caractère est remplacé par son équivalent crypté).
2. *(bonus)* Écrire une fonction \`decrypter\` qui décrypte un message **en utilisant la fonction \`crypter\`**. Elle prend les mêmes arguments que \`crypter\`.

Les fonctions \`position_char\` et \`crypter_char\` de l'exercice précédent sont fournies.

*À l'examen, la fonction \`crypter\` devait parcourir le message avec l'**arithmétique des pointeurs** : on la réécrira ainsi au chapitre 7. Ici, utilise des indices.*`,
    example: 'Message crypté : wgfpgxk\nMessage décrypté : bonjour\n…',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

` + CRYPT_FNS + String.raw`
// votre fonction "crypter"

// votre fonction "decrypter"

` + CRYPT_MAIN2,
    tests: [{ name: 'main du sujet', out: CRYPT_OUT2 }],
    noWarnings: true,
    must: [['\\bdecrypter\\s*\\([^)]*\\)\\s*\\{[^}]*\\bcrypter\\s*\\(', '`decrypter` doit utiliser la fonction `crypter`.']],
    hints: ['`crypter` : une boucle sur le message jusqu\'au `\'\\0\'`, et `message[i] = crypter_char(message[i], ref, melange);`.', '`decrypter` : décrypter, c\'est crypter « dans l\'autre sens » : la lettre de l\'alphabet mélangé redevient celle de même position dans l\'alphabet de référence.', 'Il suffit donc d\'**échanger les deux alphabets** : `crypter(message, melange, ref);`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

` + CRYPT_FNS + '\n' + CRYPT_FNS2 + '\n' + CRYPT_MAIN2,
    after: `> [!retenir]
> Le message est un tableau (\`char message[] = …\`) : la fonction le reçoit **sans copie** et peut donc le modifier. Par contre, \`char *alphabet_ref = "abc…"\` désigne une chaîne **constante** : essayer de la modifier (\`alphabet_ref[0] = 'z'\`) fait planter le programme (Segmentation fault). On en reparle au chapitre 7.`
  },
  {
    id: 'str-code-az', type: 'code', title: 'Annale (bonus) : crypter sans alphabet de référence', skills: ['str.basics', 'types.conv'],
    q: `**Exercice 9 du sujet (bonus).** On optimise pour le cas où l'alphabet de référence est \`"abcdefghijklmnopqrstuvwxyz"\`. Sachant que \`'a' - 97\` vaut 0 et que les lettres minuscules se suivent dans la table ASCII, écrire une fonction \`crypter_simple_a_z(char message[], char melange[])\` qui ne prend plus d'alphabet de référence et **n'appelle pas** \`crypter_char\` ni \`position_char\`.

Les caractères qui ne sont pas des lettres minuscules restent inchangés.`,
    example: 'wgfpgxk\nktfrtb-cgxl q dorp !',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

// votre fonction "crypter_simple_a_z"

int main() {
    char *alphabet_melange = "qwertyuiopasdfghjklzxcvbnm";
    char m1[] = "bonjour";
    char m2[] = "rendez-vous a midi !";

    crypter_simple_a_z(m1, alphabet_melange);
    crypter_simple_a_z(m2, alphabet_melange);
    printf("%s\n%s\n", m1, m2);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'main', out: `${subst('bonjour')}\n${subst('rendez-vous a midi !')}\n` }],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*\\b(?:crypter_char|position_char)\\s*\\()', 'Cette version ne doit pas utiliser `crypter_char` ni `position_char`.']],
    hints: ['La position de la lettre `c` dans l\'alphabet est simplement `c - \'a\'` (0 pour a, 25 pour z) : plus besoin de la chercher.', 'Pour chaque case : `if (message[i] >= \'a\' && message[i] <= \'z\') message[i] = melange[message[i] - \'a\'];`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

void crypter_simple_a_z(char message[], char melange[]) {
    for (int i = 0; message[i] != '\0'; i++) {
        if (message[i] >= 'a' && message[i] <= 'z') {
            message[i] = melange[message[i] - 'a'];
        }
    }
}

int main() {
    char *alphabet_melange = "qwertyuiopasdfghjklzxcvbnm";
    char m1[] = "bonjour";
    char m2[] = "rendez-vous a midi !";

    crypter_simple_a_z(m1, alphabet_melange);
    crypter_simple_a_z(m2, alphabet_melange);
    printf("%s\n%s\n", m1, m2);
    return EXIT_SUCCESS;
}
`,
    solExpl: '`message[i] - \'a\'` sert directement d\'indice dans l\'alphabet mélangé : une seule opération au lieu d\'une recherche de position (jusqu\'à 26 comparaisons) pour chaque lettre. `\'a\'` et `97` sont la même valeur, mais `\'a\'` est bien plus lisible.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.chaines = `## Caractères

\`\`\`c
char c = 'A';            /* 1 octet, un NOMBRE : le code ASCII (65) */
printf("%c %d", c, c);   /* A 65 */
c - '0'                  /* valeur d'un chiffre : '7' - '0' = 7 */
c - 'a'                  /* position d'une minuscule : 0 à 25 */
c >= 'a' && c <= 'z'     /* c est une minuscule */
\`\`\`

'0' = 48, 'A' = 65, 'a' = 97, ' ' = 32, '\\n' = 10, '\\0' = 0. \`'a'\` = un caractère ; \`"a"\` = une chaîne (2 octets).
\`<ctype.h>\` : \`isdigit isalpha isupper islower isspace toupper tolower\`.

## Chaîne = tableau de char terminé par '\\0'

\`\`\`c
char s[] = "chat";       /* 5 octets : c h a t \\0 */
char t[20] = "Lea";      /* place pour 19 lettres + '\\0' */
printf("%s", s);         /* affiche jusqu'au '\\0' */
for (i = 0; s[i] != '\\0'; i++) { ... }   /* parcours : pas besoin de la taille */
\`\`\`

- n lettres → **n + 1** cases. \`sizeof(s)\` = taille du tableau ; \`strlen(s)\` = lettres avant \`'\\0'\`.
- Toute fonction qui fabrique une chaîne écrit le \`'\\0'\` final.
- \`s = "…"\` interdit (sauf à la déclaration) → \`strcpy\`. \`s1 == s2\` compare des adresses → \`strcmp\`.
- Paramètre : \`void f(char s[])\` (pas de taille à passer). Modifiable par la fonction.

## Lire

\`\`\`c
scanf("%49s", mot);          /* un mot (s'arrête à l'espace), PAS de & ; 49 = taille - 1 */
fgets(ligne, 100, stdin);    /* une ligne, espaces et '\\n' compris */
while (scanf("%s", mot) > 0) /* tous les mots jusqu'à la fin (./prog < fichier) */
\`\`\`

## <string.h>

| Fonction | Rôle |
|---|---|
| \`strlen(s)\` | longueur (\`size_t\`, \`%zu\`) |
| \`strcpy(d, s)\` | copie (d assez grand !) |
| \`strcat(d, s)\` | ajoute s à la fin de d |
| \`strcmp(a, b)\` | 0 si égales, < 0 si a avant b, > 0 sinon |

\`if (strcmp(a, b) == 0)\` ← toujours écrire \`== 0\`.

## À savoir réécrire

\`\`\`c
int my_strlen(char s[]) { int i = 0; while (s[i] != '\\0') i++; return i; }
void my_strcpy(char d[], char s[]) { int i; for (i = 0; s[i]; i++) d[i] = s[i]; d[i] = '\\0'; }
int my_strcmp(char a[], char b[]) { int i = 0; while (a[i] == b[i]) { if (a[i] == '\\0') return 0; i++; } return a[i] - b[i]; }
int my_atoi(char s[]) { int r = 0; for (int i = 0; s[i]; i++) r = r * 10 + (s[i] - '0'); return r; }
\`\`\`

Renverser / palindrome : \`i = 0\`, \`j = strlen(s) - 1\`, \`while (i < j) { … i++; j--; }\`.

## argc, argv

\`int main(int argc, char *argv[])\` : \`argv[0]\` = nom du programme, \`argv[1]\` = 1er argument (une **chaîne**). Vérifier \`argc\` avant d'utiliser \`argv[1]\`.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
