/* Examens blancs : les deux annales du dépôt (C/Annales/exam_C_1.pdf et exam_C_2.pdf), en conditions réelles.
   Une question « code » est corrigée par des tests ; une question « text » est auto-évaluée avec une grille.
   mode 'program' : la copie est un programme complet ; mode 'functions' : la copie ne contient que des fonctions,
   compilée avec l'énoncé (prelude) et, à la suite, le main de chaque test. */
(function (G) {
'use strict';

const nums = (s) => (String(s).match(/-?\d+/g) || []).map(Number);
const lastLine = (s) => { const l = String(s).replace(/\s+$/, '').split('\n'); return l[l.length - 1].trim(); };

/* ================= Examen 1 ================= */
const E1_INC = '#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n';
const ALPHA = '"abcdefghijklmnopqrstuvwxyz"';
const MELANGE = '"qwertyuiopasdfghjklzxcvbnm"';

const E1_POS = String.raw`int position_char(char c, char *chaine) {
    for (int i = 0; chaine[i] != '\0'; i++) {
        if (chaine[i] == c) {
            return i;
        }
    }
    return -1;
}
`;
const E1_CC = String.raw`char crypter_char(char c, char *alphabet_ref, char *alphabet_melange) {
    int pos = position_char(c, alphabet_ref);
    if (pos == -1) {
        return c;              /* absent de l'alphabet : inchangé */
    }
    return alphabet_melange[pos];
}
`;
const E1_CRYPT = String.raw`void crypter(char *message, char *alphabet_ref, char *alphabet_melange) {
    for (char *p = message; *p != '\0'; p++) {
        *p = crypter_char(*p, alphabet_ref, alphabet_melange);
    }
}
`;

const posMain = (c, s) => `int main(void) {\n    printf("%d\\n", position_char(${c}, ${s}));\n    return 0;\n}\n`;
const ccMain = (c) => `int main(void) {\n    printf("[%c]\\n", crypter_char(${c}, ${ALPHA}, ${MELANGE}));\n    return 0;\n}\n`;
const crMain = (fn, msg, extra) => `int main(void) {\n    char message[] = ${JSON.stringify(msg)};\n    ${fn}(message, ${extra || ALPHA + ', ' + MELANGE});\n    printf("[%s]\\n", message);\n    return 0;\n}\n`;

const EXAM1 = {
  id: 'exam1', title: 'Examen 1 : bases, chiffrement, lecture de code', duration: 90, source: 'C/Annales/exam_C_1.pdf',
  summary: 'Boucles, structures, swap, tableaux et sizeof ; chaînes de caractères et arithmétique des pointeurs (chiffrement par alphabet mélangé) ; lecture de code.',
  consignes: `Lorsqu'une consigne demande d'afficher un résultat ou un message, utilise \`printf\` (\`%d\` pour les entiers, \`%f\` pour les réels, \`%c\` pour les caractères, \`%s\` pour les chaînes et \`%p\` pour les adresses).`,
  protos: {
    position_char: 'int position_char(char c, char *chaine);',
    crypter_char: 'char crypter_char(char c, char *alphabet_ref, char *alphabet_melange);',
    crypter: 'void crypter(char *message, char *alphabet_ref, char *alphabet_melange);'
  },
  parts: [
    { title: 'Partie 1 : échauffement', questions: [
      { id: 'q1', num: '1', pts: 2, kind: 'code', mode: 'program', skills: ['loops.for'],
        q: 'Directement dans une fonction `main`, écrire un code qui affiche les entiers **pairs** entre 0 et 100 (inclus). Essayer d\'écrire ceci **sans utiliser de `if`**.',
        starter: '#include <stdio.h>\n\nint main(void) {\n\n}\n',
        tests: [{ name: 'les nombres affichés sont 0, 2, 4, …, 100', check: (out) => { const n = nums(out); return n.length === 51 && n.every((x, i) => x === 2 * i); } }],
        crit: [{ re: '\\bif\\s*\\(', not: true, w: 0.5, label: 'Sans `if` (une boucle qui avance de 2 en 2)' }],
        solution: '#include <stdio.h>\n\nint main(void) {\n    for (int i = 0; i <= 100; i += 2) {\n        printf("%d\\n", i);\n    }\n    return 0;\n}\n',
        solExpl: 'La boucle avance **de 2 en 2** (`i += 2`) : pas besoin de tester la parité. Attention au `<= 100` (100 inclus). Avec un `if (i % 2 == 0)` dans une boucle de 1 en 1, c\'est juste mais ça ne répond pas au « sans if ».' },
      { id: 'q2', num: '2', pts: 2, kind: 'code', mode: 'program', skills: ['struct.basics', 'struct.fn'],
        q: 'Créer une structure `demo` comportant 2 membres, un entier (`int`) et un caractère. Créer une première fonction `init` qui initialise les champs de cette structure à `42` et `\'a\'`. Créer une deuxième fonction pour afficher cette structure.\n\nÉcrire une fonction `main` avec une structure de type `demo` et faire un appel à la fonction d\'initialisation, puis à la fonction d\'affichage.',
        starter: '#include <stdio.h>\n\n',
        tests: [{ name: 'le programme affiche 42 et a', check: (out) => /\b42\b/.test(out) && /(^|[^A-Za-z])a([^A-Za-z]|$)/m.test(out) }],
        crit: [{ re: 'struct\\s+demo\\s*\\{', w: 0.5, label: 'La structure `struct demo { … };`' }, { re: '\\binit\\s*\\(\\s*struct\\s+demo\\s*\\*', w: 0.5, label: '`init` reçoit l\'**adresse** de la structure (`struct demo *`), sinon elle initialiserait une copie' }],
        solution: String.raw`#include <stdio.h>

struct demo {
    int n;
    char c;
};

void init(struct demo *d) {
    d->n = 42;
    d->c = 'a';
}

void afficher(struct demo d) {
    printf("n = %d, c = %c\n", d.n, d.c);
}

int main(void) {
    struct demo d;
    init(&d);
    afficher(d);
    return 0;
}
`,
        solExpl: '`init` doit **modifier** la structure du main : elle reçoit son adresse (`struct demo *d`) et utilise la flèche `d->n` (abréviation de `(*d).n`). L\'affichage peut recevoir une copie (`struct demo d`), elle ne modifie rien. (Variante acceptée : `struct demo init(void)` qui **renvoie** une structure remplie, et `d = init();` dans le main.)' },
      { id: 'q3', num: '3', pts: 2, kind: 'code', mode: 'program', skills: ['ptr.params'],
        q: 'Écrire une fonction `swap` qui échange les valeurs de deux entiers en utilisant des pointeurs. Écrire une fonction `main` utilisant votre fonction `swap` et afficher le contenu des variables avant et après l\'appel de la fonction `swap`.',
        starter: '#include <stdio.h>\n\n',
        tests: [
          { name: 'swap(&a, &b) avec a = 3 et b = 7 (main de test)', renameMain: true, main: 'int main(void) {\n    int a = 3, b = 7;\n    swap(&a, &b);\n    printf("%d %d\\n", a, b);\n    return 0;\n}\n', out: '7 3\n' },
          { name: 'ton main affiche avant et après (au moins deux lignes)', check: (out) => String(out).trim().split('\n').length >= 2 }
        ],
        solution: String.raw`#include <stdio.h>

void swap(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void) {
    int x = 3, y = 7;
    printf("avant : x = %d, y = %d\n", x, y);
    swap(&x, &y);
    printf("apres : x = %d, y = %d\n", x, y);
    return 0;
}
`,
        solExpl: 'Les paramètres sont des **adresses** (`int *a`), on passe `&x` et `&y`, et on échange les valeurs **pointées** (`*a`, `*b`) avec une variable temporaire. Échanger `a` et `b` eux-mêmes n\'échangerait que les copies des adresses.' },
      { id: 'q4', num: '4', pts: 2, kind: 'code', mode: 'program', skills: ['arr.basics', 'ptr.arith'],
        q: `- Écrire l'instruction de code créant une variable \`my_tab\`, un tableau de 4 entiers contenant les valeurs : 8, -5, 12 et 7 (une seule ligne de code attendue).
- Écrire une fonction prenant en argument un tableau d'entiers et modifiant le 2e élément par 42. Cette fonction affiche ensuite \`sizeof\` du tableau. *(Pour la correction automatique, appelle-la \`modifier\`.)*
- Écrire une instruction faisant appel à cette fonction avec comme argument \`my_tab\`.

Écris le tout dans un petit programme (la déclaration et l'appel dans le \`main\`). La question « quelle valeur est affichée ? » est la suivante.`,
        starter: '#include <stdio.h>\n\n',
        tests: [
          { name: 'modifier(t) change le 2e élément (main de test)', renameMain: true, main: 'int main(void) {\n    int t[4] = {8, -5, 12, 7};\n    modifier(t);\n    printf("%d %d %d %d\\n", t[0], t[1], t[2], t[3]);\n    return 0;\n}\n', check: (out) => lastLine(out) === '8 42 12 7' },
          { name: 'ton programme affiche sizeof : 8', check: (out) => /\b8\b/.test(out) }
        ],
        crit: [{ re: 'int\\s+my_tab\\s*\\[\\s*4?\\s*\\]\\s*=\\s*\\{\\s*8\\s*,\\s*-\\s*5\\s*,\\s*12\\s*,\\s*7\\s*\\}\\s*;', w: 1, label: 'La déclaration en une ligne : `int my_tab[] = {8, -5, 12, 7};`' }, { re: '\\bmodifier\\s*\\(\\s*my_tab\\s*\\)', w: 0.5, label: 'L\'appel `modifier(my_tab);`' }],
        solution: String.raw`#include <stdio.h>

void modifier(int tab[]) {
    tab[1] = 42;                       /* le 2e élément est à l'indice 1 */
    printf("%zu\n", sizeof(tab));      /* 8 : tab est un pointeur */
}

int main(void) {
    int my_tab[] = {8, -5, 12, 7};
    modifier(my_tab);
    return 0;
}
`,
        solExpl: 'Le 2e élément est `tab[1]`. gcc avertit d\'ailleurs : « *\'sizeof\' on array function parameter \'tab\' will return size of \'int *\'* » : dans la fonction, `tab` n\'est qu\'un pointeur.' },
      { id: 'q4b', num: '4 (suite)', pts: 1, kind: 'text', skills: ['ptr.arith', 'types.sizes'],
        q: 'Quelle est la valeur affichée par la fonction de la question précédente ? Justifiez en une phrase.',
        answer: 'Elle affiche **8** (sur une machine 64 bits) : un tableau passé à une fonction est converti en **pointeur** vers sa première case ; dans la fonction, `sizeof(tab)` donne donc la taille d\'une adresse (8 octets), et non celle du tableau (4 × 4 = 16 octets).',
        rubric: ['La valeur : 8 (la taille d\'un pointeur sur une machine 64 bits), pas 16', 'La raison : le tableau n\'est pas copié, la fonction reçoit l\'adresse de sa première case (un `int *`)'] }
    ] },
    { title: 'Partie 2 : crypter des messages', intro: `Dans cette partie, on manipule des chaînes de caractères et des tableaux pour crypter des messages en utilisant un alphabet mélangé. L'alphabet de référence est l'alphabet sans lettres accentuées : \`"abcdefghijklmnopqrstuvwxyz"\`.

Un alphabet mélangé est une permutation de cet alphabet de référence, par exemple \`"qwertyuiopasdfghjklzxcvbnm"\`. Pour crypter un message, chaque lettre du message original est remplacée par la lettre correspondante dans l'alphabet mélangé. Pour décrypter, on fait l'opération inverse.

**Important :** ne perds pas de temps à réécrire la fonction \`main\`. Chaque exercice consiste à écrire **une fonction** (les \`#include\` sont fournis).`,
      prelude: E1_INC, questions: [
      { id: 'q5', num: '5', pts: 2, kind: 'code', mode: 'functions', defs: ['position_char'], skills: ['str.basics', 'fn.functions'],
        q: `Écrire une fonction \`position_char\` qui prend en argument un caractère et une chaîne de caractères. La fonction doit retourner la position de ce caractère dans la chaîne. Si le caractère n'est pas trouvé, la fonction doit retourner -1.

\`\`\`c
int main() {
    char *alphabet_ref = "abcdefghijklmnopqrstuvwxyz";
    char c = 'f';
    int pos = position_char(c, alphabet_ref);
    if (pos != -1) {
        printf("La position de '%c' est %d.\\n", c, pos);
    } else {
        printf("%c n'est pas dans l'alphabet.\\n", c);
    }
    return EXIT_SUCCESS;
}
\`\`\`

Ce programme afficherait « La position de 'f' est 5. ».`,
        starter: '/* ta fonction position_char */\n',
        tests: [
          { name: '\'f\' dans l\'alphabet : 5', main: posMain("'f'", ALPHA), out: '5\n' },
          { name: 'première lettre : 0', main: posMain("'a'", ALPHA), out: '0\n' },
          { name: 'dernière lettre : 25', main: posMain("'z'", ALPHA), out: '25\n' },
          { name: 'absent : -1', main: posMain("'!'", ALPHA), out: '-1\n' },
          { name: 'chaîne vide : -1', main: posMain("'a'", '""'), out: '-1\n' }
        ],
        solution: E1_POS,
        solExpl: 'On parcourt la chaîne jusqu\'au `\'\\0\'` final et on renvoie l\'indice **dès** qu\'on trouve le caractère. Le `return -1` est **après** la boucle : on n\'y arrive que si aucun caractère ne correspond. Erreur classique : un `else return -1;` dans la boucle, qui abandonne dès le premier caractère différent.' },
      { id: 'q6', num: '6', pts: 2, kind: 'code', mode: 'functions', defs: ['crypter_char'], deps: ['q5'], skills: ['str.basics', 'fn.functions'],
        q: `Écrire une fonction \`crypter_char\` qui prend en argument un caractère à crypter, une chaîne de caractères représentant l'alphabet de référence et une autre chaîne de caractères (l'alphabet mélangé). La fonction doit retourner l'équivalent crypté du caractère d'entrée.

Une manière simple de procéder consiste à utiliser la fonction \`position_char\` pour déterminer la position du caractère dans l'alphabet de référence, puis retourner le caractère à cette même position dans l'alphabet mélangé. Si le caractère à crypter n'est pas présent dans l'alphabet de référence, alors il est retourné tel quel.

\`\`\`c
char *alphabet_ref = "abcdefghijklmnopqrstuvwxyz";
char *alphabet_melange = "qwertyuiopasdfghjklzxcvbnm";
char c = 'f';
char c_crypte = crypter_char(c, alphabet_ref, alphabet_melange);
printf("L'équivalent crypté de '%c' est : '%c'\\n", c, c_crypte);
\`\`\`

Ce programme afficherait « L'équivalent crypté de 'f' est : 'y' ». *(Ta fonction \`position_char\` de la question 5 est disponible ; si elle était fausse, c'est celle du corrigé qui est utilisée.)*`,
        starter: '/* ta fonction crypter_char */\n',
        tests: [
          { name: '\'f\' → \'y\'', main: ccMain("'f'"), out: '[y]\n' },
          { name: '\'a\' → \'q\'', main: ccMain("'a'"), out: '[q]\n' },
          { name: '\'z\' → \'m\'', main: ccMain("'z'"), out: '[m]\n' },
          { name: 'un espace reste un espace', main: ccMain("' '"), out: '[ ]\n' },
          { name: 'une majuscule reste inchangée', main: ccMain("'A'"), out: '[A]\n' }
        ],
        crit: [{ re: '\\bposition_char\\s*\\(', w: 0.5, label: 'Réutilise `position_char`' }],
        solution: E1_CC,
        solExpl: 'Les deux alphabets sont **alignés** : la lettre d\'indice `pos` de l\'alphabet de référence se crypte en la lettre d\'indice `pos` de l\'alphabet mélangé. Ne pas oublier le cas `-1` (sinon `alphabet_melange[-1]` lit **avant** le début de la chaîne).' },
      { id: 'q7', num: '7', pts: 2.5, kind: 'code', mode: 'functions', defs: ['crypter'], deps: ['q5', 'q6'], skills: ['ptr.arith', 'str.basics'],
        q: `Écrire une fonction \`crypter\` qui prend en argument une chaîne de caractères (le message à crypter), une chaîne de caractères représentant l'alphabet de référence et une autre chaîne de caractères (l'alphabet mélangé). La fonction doit modifier le message en argument afin qu'il soit crypté.

**Contrainte :** ta fonction doit utiliser **l'arithmétique des pointeurs** pour parcourir et modifier chaque caractère du message à crypter.

\`\`\`c
char message[] = {'b', 'o', 'n', 'j', 'o', 'u', 'r', '\\0'};
crypter(message, alphabet_ref, alphabet_melange);
printf("Message crypté : %s\\n", message);
\`\`\`

Ce programme afficherait « Message crypté : wgfpgxk ».`,
        starter: '/* ta fonction crypter */\n',
        tests: [
          { name: '"bonjour" → "wgfpgxk"', main: crMain('crypter', 'bonjour'), out: '[wgfpgxk]\n' },
          { name: 'espaces et ponctuation inchangés', main: crMain('crypter', 'le c, c\'est top !'), outSol: true },
          { name: 'message vide', main: crMain('crypter', ''), out: '[]\n' }
        ],
        crit: [{ re: '\\*\\s*([a-zA-Z_]\\w*)\\b[\\s\\S]*\\b\\1\\s*(\\+\\+|\\+=)|\\b([a-zA-Z_]\\w*)\\s*(\\+\\+|\\+=)[\\s\\S]*\\*\\s*\\3\\b|\\*\\s*\\(\\s*[a-zA-Z_]\\w*\\s*\\+', w: 0.75, label: 'Arithmétique des pointeurs : un pointeur qui avance (`p++`) et qu\'on déréférence (`*p`)' }],
        solution: E1_CRYPT,
        solExpl: '`p` part du début du message et avance d\'un caractère à chaque tour (`p++`) ; `*p` est le caractère courant, qu\'on remplace sur place. On s\'arrête sur le `\'\\0\'`, qu\'on ne crypte pas. (`while (*message != \'\\0\') { *message = …; message++; }` est la même idée, sans variable supplémentaire.)' },
      { id: 'q8', num: '8 (bonus)', pts: 1, bonus: true, kind: 'code', mode: 'functions', defs: ['decrypter'], deps: ['q5', 'q6', 'q7'], skills: ['fn.functions'],
        q: '**Question bonus :** écrire une fonction `decrypter` qui décrypte un message en utilisant la fonction `crypter`. La fonction `decrypter` prendra les mêmes arguments que `crypter`.',
        starter: '/* ta fonction decrypter */\n',
        tests: [
          { name: '"wgfpgxk" → "bonjour"', main: crMain('decrypter', 'wgfpgxk'), out: '[bonjour]\n' },
          { name: 'crypter puis decrypter redonne le message', main: `int main(void) {\n    char message[] = "un message, avec 3 mots";\n    crypter(message, ${ALPHA}, ${MELANGE});\n    decrypter(message, ${ALPHA}, ${MELANGE});\n    printf("[%s]\\n", message);\n    return 0;\n}\n`, out: '[un message, avec 3 mots]\n' }
        ],
        crit: [{ re: '\\bcrypter\\s*\\(', w: 0.5, label: 'Utilise `crypter`' }],
        solution: 'void decrypter(char *message, char *alphabet_ref, char *alphabet_melange) {\n    crypter(message, alphabet_melange, alphabet_ref);   /* alphabets échangés */\n}\n',
        solExpl: 'Décrypter, c\'est crypter avec les **rôles des deux alphabets échangés** : chaque lettre est cherchée dans l\'alphabet mélangé et remplacée par la lettre de même position dans l\'alphabet de référence.' },
      { id: 'q9', num: '9 (bonus)', pts: 1, bonus: true, kind: 'code', mode: 'functions', defs: ['crypter_simple_a_z'], skills: ['str.char', 'ptr.arith'],
        q: '**Question bonus :** on souhaite optimiser la fonction pour le cas où l\'alphabet de référence est `"abcdefghijklmnopqrstuvwxyz"`. Sachant que `\'a\' - 97` vaut 0, et que les lettres minuscules sont, dans la table ASCII, les unes à la suite des autres dans l\'ordre alphabétique, écrire une fonction `crypter_simple_a_z`, qui ne prend plus d\'alphabet de référence en argument (seulement le message et l\'alphabet mélangé). Cette fonction ne fait pas appel à `crypter_char` ou `position_char`.',
        starter: '/* ta fonction crypter_simple_a_z */\n',
        tests: [
          { name: '"bonjour" → "wgfpgxk"', main: crMain('crypter_simple_a_z', 'bonjour', MELANGE), out: '[wgfpgxk]\n' },
          { name: 'les autres caractères sont inchangés', main: crMain('crypter_simple_a_z', 'Salut, le C !', MELANGE), outSol: true }
        ],
        crit: [{ re: '\\b(crypter_char|position_char)\\s*\\(', not: true, w: 0.5, label: 'N\'appelle ni `crypter_char` ni `position_char`' }],
        solution: String.raw`void crypter_simple_a_z(char *message, char *alphabet_melange) {
    for (char *p = message; *p != '\0'; p++) {
        if (*p >= 'a' && *p <= 'z') {
            *p = alphabet_melange[*p - 'a'];    /* 'a' -> 0, 'b' -> 1, ... */
        }
    }
}
`,
        solExpl: 'La position d\'une minuscule dans l\'alphabet se **calcule** : `*p - \'a\'` (soit `*p - 97`). Plus besoin de chercher dans l\'alphabet de référence. Les caractères hors de `\'a\'`…`\'z\'` sont laissés tels quels.' }
    ] },
    { title: 'Partie 3 : lecture de code', questions: [
      { id: 'q10', num: '10', pts: 1.5, kind: 'text', skills: ['ptr.basics', 'alloc.errors'],
        q: 'La légende raconte que ce code peut déclencher une erreur à la ligne 6. Pourquoi ?\n\n```c\n#include <stdio.h>\n\nint main()\n{\n    int *ptr;\n    *ptr = 10;\n    printf("%d", *ptr);\n    return 0;\n}\n```',
        answer: '`ptr` n\'est **pas initialisé** : il contient une adresse quelconque (ce qui traînait en mémoire). `*ptr = 10` écrit à cette adresse inconnue : c\'est un comportement indéfini, qui se termine souvent par une **erreur de segmentation** (*Segmentation fault*). Il faut d\'abord faire pointer `ptr` vers une zone valide : `int x; ptr = &x;` ou `ptr = malloc(sizeof(int));`.',
        rubric: ['`ptr` n\'est pas initialisé : il contient une adresse au hasard', 'Écrire `*ptr = 10` écrit à cette adresse inconnue : comportement indéfini, souvent une erreur de segmentation', 'Correction : faire pointer `ptr` vers une variable (`&x`) ou une zone allouée (`malloc`)'] },
      { id: 'q11', num: '11', pts: 3, kind: 'code', mode: 'functions', defs: ['fonction_mystere'], skills: ['struct.basics', 'struct.fn', 'ptr.params'], prelude: '#include <stdio.h>\n#include <stdlib.h>\n',
        q: 'Compléter le code suivant en remplaçant les blocs `???`. *(Pour la correction automatique : les paramètres de `fonction_mystere` dans l\'ordre où ils apparaissent dans le corps, `s1`, `counter`, `s2`.)*',
        starter: String.raw`??? struct1 {
    ???
    ???
    ???
};

??? struct2 {
    ???
    ???
};

??? fonction_mystere(???, ???, ???) {
    printf("s1.a = %ld, s1.name = %s\n", s1.a, s1.name);
    printf("counter = %ld\n", *counter);
    *counter += s1.b;
    s2->c = s1.a - 3;
    s2->d = 'k';
    return EXIT_SUCCESS;
}
`,
        tests: [{ name: 'appel avec s1 = {a = 10, name = "toto", b = 5} et counter = 3', main: 'int main(void) {\n    struct struct1 s1 = { .a = 10, .name = "toto", .b = 5 };\n    long counter = 3;\n    struct struct2 s2;\n    int r = fonction_mystere(s1, &counter, &s2);\n    printf("%ld %ld %c %d\\n", counter, (long) s2.c, s2.d, r);\n    return 0;\n}\n', out: 's1.a = 10, s1.name = toto\ncounter = 3\n8 7 k 0\n' }],
        crit: [{ re: 'long\\s+a\\s*;', w: 0.5, label: '`a` est un `long` (affiché avec `%ld`)' }, { re: 'long\\s*\\*\\s*counter', w: 0.5, label: '`counter` est un `long *` (on écrit `*counter`, affiché avec `%ld`)' }, { re: 'struct\\s+struct2\\s*\\*\\s*s2', w: 0.5, label: '`s2` est un pointeur (`s2->c`) : `struct struct2 *s2`' }],
        solution: String.raw`struct struct1 {
    long a;
    char *name;
    long b;
};

struct struct2 {
    long c;
    char d;
};

int fonction_mystere(struct struct1 s1, long *counter, struct struct2 *s2) {
    printf("s1.a = %ld, s1.name = %s\n", s1.a, s1.name);
    printf("counter = %ld\n", *counter);
    *counter += s1.b;
    s2->c = s1.a - 3;
    s2->d = 'k';
    return EXIT_SUCCESS;
}
`,
        solExpl: 'On déduit chaque type de son usage : `%ld` → `long` (pour `a` et `*counter`) ; `%s` → une chaîne (`char *name` ou `char name[20]`) ; `s1.a` avec un **point** → `s1` est une structure ; `s2->c` avec une **flèche** → `s2` est un pointeur vers structure ; `*counter` → `counter` est un pointeur ; `\'k\'` → `char d` ; `return EXIT_SUCCESS` → la fonction renvoie un `int`. `b` peut être un `int` ou un `long`, `c` aussi.' }
    ] }
  ]
};

/* ================= Examen 2 ================= */
const LL_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>

// Element of a LinkedList
struct E {
    float val;
    struct E *next;
};

// LinkedList
struct LL {
    struct E *first;
    int length;
};
`;
const LL_MAIN = String.raw`
void ll_print(struct LL *list) {
    for (struct E *e = list->first; e != NULL; e = e->next) {
        printf("%.2f ", e->val);
    }
    printf("(length %d)\n", list->length);
}

void ll_free(struct LL *list) {
    struct E *e = list->first;
    while (e != NULL) {
        struct E *next = e->next;
        free(e);
        e = next;
    }
}

int main(void) {
    struct LL list;
    ll_init(&list);
    ll_print(&list);
    float val;
    int pos;
    while (scanf("%f %d", &val, &pos) == 2) {
        ll_insert(&list, val, pos);
        printf("insert(%.2f, %d) -> ", val, pos);
        ll_print(&list);
    }
    ll_free(&list);
    return 0;
}
`;
const MYREALLOC_MAIN = String.raw`int main(void) {
    int *t = malloc(3 * sizeof(int));
    if (t == NULL) {
        return EXIT_FAILURE;
    }
    for (int i = 0; i < 3; i++) {
        t[i] = i + 1;
    }
    my_realloc(&t, 6);
    if (t == NULL) {
        printf("echec\n");
        return EXIT_FAILURE;
    }
    for (int i = 3; i < 6; i++) {
        t[i] = 10 * (i + 1);
    }
    for (int i = 0; i < 6; i++) {
        printf("%d ", t[i]);
    }
    printf("\n");
    free(t);
    return EXIT_SUCCESS;
}
`;
const HISTO_DATA = String.raw`#include <stdio.h>
#include <stdlib.h>

#define STEP 4

struct day {
    int *measures;
    int capacity;
    int length;
    int sum_measures;
};
typedef struct day Day;

struct histo {
    Day *days;
    int capacity;
    int length;
    int sum_measures;
    int max_height;
};
typedef struct histo Histo;
`;
const H = {
  init_day: String.raw`void init_day(Day *day) {
    day->measures = malloc(STEP * sizeof(int));
    day->capacity = STEP;
    day->length = 0;
    day->sum_measures = 0;
}
`,
  add_measure: String.raw`void add_measure(Day *day, int measure) {
    if (day->length == day->capacity) {
        day->capacity += STEP;
        day->measures = realloc(day->measures, day->capacity * sizeof(int));
    }
    day->measures[day->length] = measure;
    day->length++;
    day->sum_measures += measure;
}
`,
  init_histo: String.raw`void init_histo(Histo *histo) {
    histo->days = malloc(STEP * sizeof(Day));
    histo->capacity = STEP;
    histo->length = 0;
    histo->sum_measures = 0;
    histo->max_height = 0;
}
`,
  add_day: String.raw`void add_day(Histo *histo, Day day) {
    if (histo->length == histo->capacity) {
        histo->capacity += STEP;
        histo->days = realloc(histo->days, histo->capacity * sizeof(Day));
    }
    histo->days[histo->length] = day;      /* copie de la structure */
    histo->length++;
    histo->sum_measures += day.sum_measures;
    if (day.length > histo->max_height) {
        histo->max_height = day.length;
    }
}
`,
  add_measure_to_day: String.raw`void add_measure_to_day(Histo *histo, int index, int measure) {
    Day *day = &histo->days[index];        /* le Day DANS l'histogramme */
    add_measure(day, measure);
    histo->sum_measures += measure;
    if (day->length > histo->max_height) {
        histo->max_height = day->length;
    }
}
`,
  remove_day: String.raw`void remove_day(Histo *histo, int index) {
    histo->sum_measures -= histo->days[index].sum_measures;
    free(histo->days[index].measures);
    for (int i = index; i < histo->length - 1; i++) {
        histo->days[i] = histo->days[i + 1];   /* décalage vers la gauche */
    }
    histo->length--;
    histo->max_height = 0;                   /* la plus haute colonne a peut-être disparu */
    for (int i = 0; i < histo->length; i++) {
        if (histo->days[i].length > histo->max_height) {
            histo->max_height = histo->days[i].length;
        }
    }
}
`,
  free_histo: String.raw`void free_histo(Histo *histo) {
    for (int i = 0; i < histo->length; i++) {
        free(histo->days[i].measures);
    }
    free(histo->days);
    histo->days = NULL;
    histo->capacity = 0;
    histo->length = 0;
    histo->sum_measures = 0;
    histo->max_height = 0;
}
`,
  print: String.raw`void print(Histo *histo) {
    /* 1. les colonnes, de la ligne du haut (max_height) à celle du bas (1) */
    for (int h = histo->max_height; h >= 1; h--) {
        for (int i = 0; i < histo->length; i++) {
            if (histo->days[i].length >= h) {
                printf(" %3d", histo->days[i].measures[h - 1]);
            } else {
                printf("    ");
            }
        }
        printf("\n");
    }
    /* 2. les tirets : 4 par colonne */
    for (int i = 0; i < histo->length; i++) {
        printf("----");
    }
    printf("\n");
    /* 3. la somme de chaque jour */
    for (int i = 0; i < histo->length; i++) {
        printf(" %3d", histo->days[i].sum_measures);
    }
    printf("\n");
    /* 4. total et moyenne (déjà tenus à jour : aucun calcul à refaire) */
    printf("Total: %d, Moyenne: %.3f\n", histo->sum_measures, (double) histo->sum_measures / histo->length);
}
`
};
const PROTOS2 = {
  init_day: 'void init_day(Day *day);', add_measure: 'void add_measure(Day *day, int measure);', init_histo: 'void init_histo(Histo *histo);',
  add_day: 'void add_day(Histo *histo, Day day);', add_measure_to_day: 'void add_measure_to_day(Histo *histo, int index, int measure);',
  remove_day: 'void remove_day(Histo *histo, int index);', free_histo: 'void free_histo(Histo *histo);', print: 'void print(Histo *histo);'
};
// fonctions de test (préfixe t_ : jamais en conflit avec la copie)
const HT = String.raw`
static Day t_day(int n, const int *v) {
    Day d;
    init_day(&d);
    for (int i = 0; i < n; i++) {
        add_measure(&d, v[i]);
    }
    return d;
}

static void t_show_day(Day d) {
    printf("length=%d sum=%d cap=%d :", d.length, d.sum_measures, d.capacity);
    for (int i = 0; i < d.length; i++) {
        printf(" %d", d.measures[i]);
    }
    printf("\n");
}

static void t_show(Histo *h) {
    printf("length=%d sum=%d max=%d cap=%d\n", h->length, h->sum_measures, h->max_height, h->capacity);
    for (int i = 0; i < h->length; i++) {
        printf("  ");
        t_show_day(h->days[i]);
    }
}

static void t_free(Histo *h) {
    for (int i = 0; i < h->length; i++) {
        free(h->days[i].measures);
    }
    free(h->days);
}
`;
// l'exemple de l'énoncé : 8 jours, la mesure du bas en premier
const DAYS8 = String.raw`    int d1[] = {1, 3, 2, 5}, d2[] = {4, 2, 7, 6, 3}, d3[] = {2, 8, 1, 11}, d4[] = {123, 234, 382, 111};
    int d5[] = {6, 5, 4, 3, 2, 1}, d6[] = {1, 2, 3, 4, 5, 6, 7, 13}, d7[] = {8, 1, 9}, d8[] = {3, 4, 5, 6, 7, 8, 9, 10, 15};
    const int *v[] = {d1, d2, d3, d4, d5, d6, d7, d8};
    int n[] = {4, 5, 4, 4, 6, 8, 3, 9};
`;
const DAYS3 = String.raw`    int a[] = {48, 12}, b[] = {4, 35, 93, 75, 48}, c[] = {34, 13, 42};
`;
const hm = (body) => HT + '\nint main(void) {\n' + body + '    return 0;\n}\n';

const EXAM2 = {
  id: 'exam2', title: 'Examen 2 : allocation dynamique, listes, histogramme', duration: 90, source: 'C/Annales/exam_C_2.pdf',
  summary: 'malloc, realloc et free avec gestion des erreurs ; tableau de structures ; my_realloc (pointeur de pointeur) ; liste chaînée ; un problème complet : l\'histogramme (tableaux dynamiques dans des structures).',
  consignes: 'Pour toutes les questions : à toi de trouver s\'il faut utiliser des pointeurs.',
  protos: Object.assign({ ll_init: 'void ll_init(struct LL *list);', ll_insert: 'void ll_insert(struct LL *list, float val, int pos);' }, PROTOS2),
  parts: [
    { title: 'Partie 1 : cours', questions: [
      { id: 'q1', num: '1', pts: 1.5, kind: 'code', mode: 'program', skills: ['alloc.malloc', 'alloc.errors'], mem: true,
        q: `Écrire une fonction \`main\` dans laquelle vous :

- créerez une variable locale \`tab\` initialisée avec une allocation dynamique de 4 nombres réels (de type \`double\`) et traiterez le cas d'erreur en retournant \`EXIT_FAILURE\`,
- puis vous doublerez la taille de cette allocation dynamique à l'aide de \`realloc\` et traiterez les cas d'erreur de la même façon.

Attention à bien libérer la mémoire avant de quitter la fonction \`main\`.`,
        starter: '#include <stdlib.h>\n\nint main(void) {\n\n}\n',
        tests: [{ name: 'tout se passe bien : code 0, aucune fuite', code: 0 }, { name: 'malloc échoue : EXIT_FAILURE', failAlloc: 1, code: 1 }, { name: 'realloc échoue : EXIT_FAILURE, sans fuite', failAlloc: 2, code: 1 }],
        crit: [{ re: 'realloc\\s*\\([^;]*(8|2\\s*\\*|\\*\\s*2)', w: 0.5, label: 'Doubler : 8 doubles, soit `8 * sizeof(double)` octets' }],
        solution: '#include <stdlib.h>\n\nint main(void) {\n    double *tab = malloc(4 * sizeof(double));\n    if (tab == NULL) {\n        return EXIT_FAILURE;\n    }\n    double *tmp = realloc(tab, 8 * sizeof(double));\n    if (tmp == NULL) {\n        free(tab);              /* sinon le premier bloc est perdu */\n        return EXIT_FAILURE;\n    }\n    tab = tmp;\n    free(tab);\n    return EXIT_SUCCESS;\n}\n',
        solExpl: 'Les points notés : la taille **en octets**, le test après chaque allocation, le **pointeur temporaire** pour `realloc` (si on écrit `tab = realloc(tab, …)` et que realloc échoue, l\'ancien bloc est perdu), le `free(tab)` dans le cas d\'erreur de realloc, et le `free` final.' },
      { id: 'q2', num: '2', pts: 1.5, kind: 'code', mode: 'program', skills: ['alloc.malloc', 'struct.basics'], mem: true,
        q: `Pas de gestion des erreurs pour cet exercice.

- déclarer une structure \`dummy\` composée de deux champs : \`a\` de type \`int\` et \`b\` de type \`float\` ;
- écrire une fonction \`main\` qui alloue dynamiquement un tableau \`tab\` de 5 éléments de type \`struct dummy\` ;
- écrire les instructions nécessaires afin d'assigner une valeur de type \`dummy\` (a = 5 et b = 3.14) à la dernière position de \`tab\`.

Attention à bien libérer la mémoire avant de quitter la fonction \`main\`.`,
        starter: '#include <stdlib.h>\n\n',
        tests: [{ name: 'le programme tourne sans erreur mémoire ni fuite', code: 0 }],
        crit: [{ re: 'struct\\s+dummy\\s*\\{[^}]*\\bint\\s+a\\s*;[^}]*\\bfloat\\s+b\\s*;', w: 0.5, label: 'La structure : `struct dummy { int a; float b; };`' }, { re: '5\\s*\\*\\s*sizeof\\s*\\(\\s*(struct\\s+dummy|\\*\\s*tab)\\s*\\)|sizeof\\s*\\(\\s*(struct\\s+dummy|\\*\\s*tab)\\s*\\)\\s*\\*\\s*5', w: 0.5, label: 'L\'allocation : `malloc(5 * sizeof(struct dummy))`' }, { re: 'tab\\s*\\[\\s*4\\s*\\]|tab\\s*\\+\\s*4', w: 0.5, label: 'La dernière position est l\'indice 4' }, { re: '3\\.14', w: 0.25, label: 'Les valeurs 5 et 3.14' }],
        solution: '#include <stdlib.h>\n\nstruct dummy {\n    int a;\n    float b;\n};\n\nint main(void) {\n    struct dummy *tab = malloc(5 * sizeof(struct dummy));\n    struct dummy d = {5, 3.14};\n    tab[4] = d;\n    free(tab);\n    return 0;\n}\n',
        solExpl: '`sizeof(struct dummy)` (pas une somme écrite à la main : il peut y avoir du remplissage), l\'indice **4** pour la dernière des 5 cases, une valeur de type `struct dummy` (ou `tab[4].a = 5; tab[4].b = 3.14;`), et le `free`.' },
      { id: 'q3', num: '3', pts: 2, kind: 'code', mode: 'functions', defs: ['my_realloc'], prelude: '#include <stdio.h>\n#include <stdlib.h>\n', skills: ['alloc.malloc', 'ptr.params'], mem: true,
        q: `Écrire une fonction \`my_realloc\` wrappant \`realloc\` qui permet d'étendre la zone mémoire pointée par une adresse donnée en argument. On souhaite gérer les cas d'erreur d'allocation (incl. fuites mémoire). L'adresse doit valoir \`NULL\` en sortie de fonction en cas d'erreur. Le type de retour de la fonction est \`void\`. Le type pointé peut être \`int\`, et la nouvelle taille est aussi un argument.

*(Pour la correction automatique : la nouvelle taille est un nombre d'\`int\`, \`my_realloc(&t, 6)\` → 6 int.)*`,
        starter: '/* ta fonction my_realloc */\n',
        tests: [{ name: 'agrandir de 3 à 6 int', main: MYREALLOC_MAIN, out: '1 2 3 40 50 60 \n' }, { name: 'realloc échoue : NULL, sans fuite', main: MYREALLOC_MAIN, failAlloc: 2, out: 'echec\n', code: 1 }],
        solution: 'void my_realloc(int **ptr, int new_size) {\n    int *tmp = realloc(*ptr, new_size * sizeof(int));\n    if (tmp == NULL) {\n        free(*ptr);        /* sinon l\'ancien bloc serait perdu */\n        *ptr = NULL;\n        return;\n    }\n    *ptr = tmp;\n}\n',
        solExpl: 'Pour **modifier le pointeur de l\'appelant**, la fonction reçoit son adresse : un `int **`. En cas d\'échec : `free` de l\'ancien bloc (sinon fuite, l\'appelant ne pourra plus le libérer) puis `*ptr = NULL`.' },
      { id: 'q4', num: '4', pts: 2.5, kind: 'code', mode: 'functions', defs: ['ll_init', 'll_insert'], prelude: LL_HEAD, skills: ['list.linked', 'list.double'], mem: true,
        q: `\`\`\`c
// Element of a LinkedList
struct E {
    float val;
    struct E *next;
};

// LinkedList
struct LL {
    struct E *first;
    int length;
};
\`\`\`

*Note : afin de simplifier l'écriture du code, vous ne traiterez pas les cas d'erreur.*

Les structures ci-dessus permettent de représenter des listes chaînées (LL) composées de maillons (E). Écrire les fonctions suivantes en respectant les noms de fonctions et les arguments indiqués :

- la fonction \`ll_init\` qui prend en argument une liste « list » de type \`struct LL\`, et l'initialise dans un état de liste vide ;
- la fonction \`ll_insert\` qui prend en argument une liste « list », une valeur « val » et une position « pos » ; cette fonction est responsable de créer un nouveau maillon avec la valeur indiquée, et de l'insérer à la bonne position dans la liste. Une position 0 correspondra à la première position, et une position supérieure ou égale à la taille de la liste correspondra à la dernière position.

*(Pour la correction automatique : \`void ll_init(struct LL *list)\` et \`void ll_insert(struct LL *list, float val, int pos)\`.)*`,
        starter: '/* tes fonctions ll_init et ll_insert */\n',
        tests: [
          { name: 'en tête, en fin, au milieu', main: LL_MAIN, stdin: '1.5 0\n2.5 5\n0.5 0\n9 1\n', out: '(length 0)\ninsert(1.50, 0) -> 1.50 (length 1)\ninsert(2.50, 5) -> 1.50 2.50 (length 2)\ninsert(0.50, 0) -> 0.50 1.50 2.50 (length 3)\ninsert(9.00, 1) -> 0.50 9.00 1.50 2.50 (length 4)\n' },
          { name: 'position égale à la taille : à la fin', main: LL_MAIN, stdin: '1 0\n2 1\n3 2\n', out: '(length 0)\ninsert(1.00, 0) -> 1.00 (length 1)\ninsert(2.00, 1) -> 1.00 2.00 (length 2)\ninsert(3.00, 2) -> 1.00 2.00 3.00 (length 3)\n' },
          { name: 'avant-dernière position', main: LL_MAIN, stdin: '1 0\n3 1\n2 1\n4 3\n3.5 3\n', out: '(length 0)\ninsert(1.00, 0) -> 1.00 (length 1)\ninsert(3.00, 1) -> 1.00 3.00 (length 2)\ninsert(2.00, 1) -> 1.00 2.00 3.00 (length 3)\ninsert(4.00, 3) -> 1.00 2.00 3.00 4.00 (length 4)\ninsert(3.50, 3) -> 1.00 2.00 3.00 3.50 4.00 (length 5)\n' },
          { name: 'grande position sur une liste vide', main: LL_MAIN, stdin: '7.25 3\n', out: '(length 0)\ninsert(7.25, 3) -> 7.25 (length 1)\n' }
        ],
        solution: String.raw`void ll_init(struct LL *list) {
    list->first = NULL;
    list->length = 0;
}

void ll_insert(struct LL *list, float val, int pos) {
    struct E *e = malloc(sizeof(struct E));
    e->val = val;
    if (pos <= 0 || list->first == NULL) {
        e->next = list->first;            /* en tête */
        list->first = e;
    } else {
        struct E *prev = list->first;     /* le maillon d'avant */
        for (int i = 1; i < pos && prev->next != NULL; i++) {
            prev = prev->next;
        }
        e->next = prev->next;
        prev->next = e;
    }
    list->length++;
}
`,
        solExpl: '`ll_init` reçoit la liste **par adresse** (sinon elle initialise une copie). Dans `ll_insert` : le cas « en tête » (position 0 ou liste vide) change `first` ; sinon on s\'arrête sur le maillon **précédent** sans dépasser le dernier (ce qui réalise « position ≥ taille → à la fin »), puis on branche le nouveau maillon dans cet ordre : `e->next = prev->next;` puis `prev->next = e;`. Et `length++`.' }
    ] },
    { title: 'Partie 2 : histogramme', prelude: HISTO_DATA,
      intro: `**Objectif.** Chaque jour, un chercheur collecte un nombre variable de mesures. Il les affiche sous forme d'un « histogramme riche » (*stacked chart*), avec une colonne par jour contenant les mesures de la journée, la première mesure en bas :

\`\`\`term
                              15
                      13      10
                       7       9
                   1   6       8
       3           2   5       7
   5   6  11 111   3   4       6
   2   7   1 382   4   3   9   5
   3   2   8 234   5   2   1   4
   1   4   2 123   6   1   8   3
--------------------------------
  11  22  22 850  21  41  18  67
Total: 1052, Moyenne: 131.500
\`\`\`

En fonction des conditions météo, il peut vouloir ignorer un jour en particulier pour ne pas fausser ses moyennes. Ici, il supprime le 4e jour :

\`\`\`term
                          15
                  13      10
                   7       9
               1   6       8
       3       2   5       7
   5   6  11   3   4       6
   2   7   1   4   3   9   5
   3   2   8   5   2   1   4
   1   4   2   6   1   8   3
----------------------------
  11  22  22  21  41  18  67
Total: 202, Moyenne: 28.857
\`\`\`

**Comprendre l'affichage.** Après suppression, le jour 1 compte les mesures 1, 3, 2 et 5, pour une somme de 11. Sur la période, la somme des mesures vaut 202 et la moyenne par jour 28,857. La hauteur de l'histogramme (\`max_height\`) est 9, car la plus haute colonne compte 9 mesures (jour 7).

**Données.**

\`\`\`c
#define STEP 4

struct day {
    int *measures;
    int capacity;
    int length;
    int sum_measures;
};
typedef struct day Day;

struct histo {
    Day *days;
    int capacity;
    int length;
    int sum_measures;
    int max_height;
};
typedef struct histo Histo;
\`\`\`

L'allocation dynamique se fait par 4 éléments, et la réallocation devra permettre d'ajouter 4 éléments supplémentaires (utilise \`STEP\`). Il faut maintenir la **cohérence des données**.

**Programmation.** Sur cette machine, \`malloc(0)\` renvoie \`NULL\`. On suppose que la mémoire ne sera pas un problème : il n'est **pas** nécessaire de gérer les cas d'erreur d'allocation. On souhaite par contre éviter les fuites mémoire (question dédiée). Chaque question demande d'écrire une fonction particulière avec des arguments particuliers : ne pas changer le nom de fonction, ne pas ajouter ou supprimer d'arguments.

*Pour la correction automatique, les prototypes sont imposés :*

\`\`\`c
void init_day(Day *day);
void add_measure(Day *day, int measure);
void init_histo(Histo *histo);
void add_day(Histo *histo, Day day);
void add_measure_to_day(Histo *histo, int index, int measure);
void remove_day(Histo *histo, int index);
void free_histo(Histo *histo);
void print(Histo *histo);
\`\`\`

*Chaque fonction peut utiliser celles des questions précédentes : les tiennes si elles sont justes, sinon celles du corrigé.*`,
      questions: [
      { id: 'q5', num: '5', pts: 1, kind: 'code', mode: 'functions', defs: ['init_day'], skills: ['alloc.malloc', 'struct.fn'], mem: true,
        q: 'Écrire une fonction `init_day` permettant d\'initialiser un `Day` passé en argument.',
        starter: '/* ta fonction init_day */\n',
        tests: [{ name: 'un Day vide, cohérent', main: 'int main(void) {\n    Day d;\n    init_day(&d);\n    printf("length=%d sum=%d\\n", d.length, d.sum_measures);\n    printf("capacite %s\\n", (d.capacity == 0 && d.measures == NULL) || (d.capacity == STEP && d.measures != NULL) ? "ok" : "incoherente");\n    free(d.measures);\n    return 0;\n}\n', out: 'length=0 sum=0\ncapacite ok\n' }],
        solution: H.init_day,
        solExpl: 'Tous les champs doivent être initialisés. Deux choix cohérents : réserver tout de suite `STEP` cases (comme ici), ou partir de `measures = NULL` et `capacity = 0` (le premier ajout fera l\'allocation : `realloc(NULL, …)` se comporte comme `malloc`). Le `Day` est passé **par adresse**, sinon on initialiserait une copie.' },
      { id: 'q6', num: '6', pts: 1.5, kind: 'code', mode: 'functions', defs: ['add_measure'], deps: ['q5'], skills: ['alloc.malloc', 'struct.fn'], mem: true,
        q: 'Écrire une fonction `add_measure` permettant d\'ajouter une mesure (`int`) dans la liste des mesures d\'un `Day` passé en argument. Penser à maintenir la cohérence des données, y compris la somme des mesures (`sum_measures`).',
        starter: '/* ta fonction add_measure */\n',
        tests: [
          { name: '5 mesures (une réallocation)', main: hm(`    int v[] = {4, 35, 93, 75, 48};\n    Day d = t_day(5, v);\n    t_show_day(d);\n    free(d.measures);\n`), out: 'length=5 sum=255 cap=8 : 4 35 93 75 48\n' },
          { name: '1 mesure', main: hm(`    int v[] = {7};\n    Day d = t_day(1, v);\n    t_show_day(d);\n    free(d.measures);\n`), out: 'length=1 sum=7 cap=4 : 7\n' },
          { name: '9 mesures (deux réallocations)', main: hm(`    int v[] = {3, 4, 5, 6, 7, 8, 9, 10, 15};\n    Day d = t_day(9, v);\n    t_show_day(d);\n    free(d.measures);\n`), out: 'length=9 sum=67 cap=12 : 3 4 5 6 7 8 9 10 15\n' }
        ],
        solution: H.add_measure,
        solExpl: 'Quand le tableau est plein (`length == capacity`), on l\'agrandit de `STEP` cases avec `realloc` (taille **en octets**), puis on range la mesure à l\'indice `length`. La cohérence : `length` et `sum_measures` mis à jour à chaque ajout.' },
      { id: 'q7', num: '7', pts: 1, kind: 'code', mode: 'functions', defs: ['init_histo'], skills: ['alloc.malloc', 'struct.fn'], mem: true,
        q: 'Écrire une fonction `init_histo` permettant d\'initialiser les membres d\'un `Histo` passé en argument.',
        starter: '/* ta fonction init_histo */\n',
        tests: [{ name: 'un Histo vide, cohérent', main: 'int main(void) {\n    Histo h;\n    init_histo(&h);\n    printf("length=%d sum=%d max=%d\\n", h.length, h.sum_measures, h.max_height);\n    printf("capacite %s\\n", (h.capacity == 0 && h.days == NULL) || (h.capacity == STEP && h.days != NULL) ? "ok" : "incoherente");\n    free(h.days);\n    return 0;\n}\n', out: 'length=0 sum=0 max=0\ncapacite ok\n' }],
        solution: H.init_histo,
        solExpl: 'Les cinq membres, y compris `sum_measures` et `max_height` à 0. Le tableau de jours se réserve par `STEP` éléments de taille `sizeof(Day)`.' },
      { id: 'q8', num: '8', pts: 1.5, kind: 'code', mode: 'functions', defs: ['add_day'], deps: ['q5', 'q6', 'q7'], skills: ['alloc.malloc', 'struct.fn'], mem: true,
        q: 'Écrire une fonction `add_day` permettant d\'ajouter un `Day` passé en argument à la liste des jours d\'un `Histo` passé en argument. Penser à maintenir la cohérence des données, y compris la hauteur (`max_height`) et la somme des mesures (`sum_measures`) de l\'histogramme.',
        starter: '/* ta fonction add_day */\n',
        tests: [
          { name: 'les 3 jours du schéma de l\'énoncé', main: hm(DAYS3 + `    Histo h;\n    init_histo(&h);\n    add_day(&h, t_day(2, a));\n    add_day(&h, t_day(5, b));\n    add_day(&h, t_day(3, c));\n    t_show(&h);\n    t_free(&h);\n`), outSol: true },
          { name: '8 jours (une réallocation du tableau de jours)', main: hm(DAYS8 + `    Histo h;\n    init_histo(&h);\n    for (int i = 0; i < 8; i++) {\n        add_day(&h, t_day(n[i], v[i]));\n    }\n    t_show(&h);\n    t_free(&h);\n`), outSol: true }
        ],
        solution: H.add_day,
        solExpl: 'Même schéma que `add_measure` : agrandir par `STEP` si plein, ranger le jour à l\'indice `length` (la structure est **copiée**, y compris le pointeur `measures` : les deux copies partagent le même tableau), puis la cohérence : `length`, `sum_measures` et `max_height`.' },
      { id: 'q9', num: '9', pts: 1, kind: 'text', skills: ['struct.fn', 'alloc.malloc'],
        q: 'On peut remarquer que l\'appel à la fonction `add_measure` peut poser problème si le `Day` en question fait déjà partie de l\'histogramme. Expliquer pourquoi avec une phrase maximum.',
        answer: '`add_day` range une **copie** du `Day` dans l\'histogramme : ajouter une mesure au `Day` d\'origine met à jour sa longueur et sa somme, mais pas celles de la copie (ni la somme et la hauteur de l\'histogramme) ; pire, si `realloc` déplace le tableau `measures`, la copie garde l\'**ancienne adresse**, libérée.',
        rubric: ['L\'histogramme contient une **copie** du Day (copie de la structure) : les compteurs de la copie (`length`, `sum_measures`) ne bougent pas, ni ceux de l\'histogramme', 'Le tableau `measures` est partagé : si `realloc` le déplace, la copie pointe vers une zone libérée'] },
      { id: 'q10', num: '10', pts: 1.5, kind: 'code', mode: 'functions', defs: ['add_measure_to_day'], deps: ['q5', 'q6', 'q7', 'q8'], skills: ['struct.fn', 'ptr.basics'], mem: true,
        q: 'Écrire une fonction `add_measure_to_day` permettant d\'ajouter une mesure passée en argument (`int`) à un `Histo` passé en argument, à un jour de l\'histogramme désigné par un index (`int`) passé en argument. Maintenir la cohérence des données. Les entrées (par exemple l\'index) sont valides.',
        starter: '/* ta fonction add_measure_to_day */\n',
        tests: [
          { name: 'le jour 0 devient la plus haute colonne', main: hm(DAYS3 + `    Histo h;\n    init_histo(&h);\n    add_day(&h, t_day(2, a));\n    add_day(&h, t_day(5, b));\n    add_day(&h, t_day(3, c));\n    for (int i = 1; i <= 4; i++) {\n        add_measure_to_day(&h, 0, 10 * i);\n    }\n    t_show(&h);\n    t_free(&h);\n`), outSol: true },
          { name: 'une mesure au dernier jour, sans changer la hauteur', main: hm(DAYS3 + `    Histo h;\n    init_histo(&h);\n    add_day(&h, t_day(2, a));\n    add_day(&h, t_day(5, b));\n    add_day(&h, t_day(3, c));\n    add_measure_to_day(&h, 2, 7);\n    t_show(&h);\n    t_free(&h);\n`), outSol: true }
        ],
        solution: H.add_measure_to_day,
        solExpl: 'On travaille sur le `Day` **qui est dans** l\'histogramme : `&histo->days[index]` (son adresse, pour que `add_measure` le modifie lui, pas une copie). Puis la cohérence de l\'histogramme : sa somme, et sa hauteur si cette colonne dépasse.' },
      { id: 'q11', num: '11', pts: 2, kind: 'code', mode: 'functions', defs: ['remove_day'], deps: ['q5', 'q6', 'q7', 'q8'], skills: ['arr.basics', 'alloc.malloc', 'struct.fn'], mem: true,
        q: 'Écrire une fonction `remove_day` permettant de supprimer d\'un `Histo` passé en argument la colonne du jour à l\'index (`int`) passé en argument. Maintenir la cohérence des données.',
        starter: '/* ta fonction remove_day */\n',
        tests: [
          { name: 'l\'exemple de l\'énoncé : supprimer le 4e jour', main: hm(DAYS8 + `    Histo h;\n    init_histo(&h);\n    for (int i = 0; i < 8; i++) {\n        add_day(&h, t_day(n[i], v[i]));\n    }\n    remove_day(&h, 3);\n    t_show(&h);\n    t_free(&h);\n`), outSol: true },
          { name: 'supprimer la plus haute colonne (la hauteur change)', main: hm(DAYS8 + `    Histo h;\n    init_histo(&h);\n    for (int i = 0; i < 8; i++) {\n        add_day(&h, t_day(n[i], v[i]));\n    }\n    remove_day(&h, 7);\n    remove_day(&h, 0);\n    t_show(&h);\n    t_free(&h);\n`), outSol: true }
        ],
        solution: H.remove_day,
        solExpl: 'Dans l\'ordre : retirer la somme du jour, **libérer** son tableau de mesures (sinon fuite), **décaler** les jours suivants d\'une case vers la gauche, `length--`, puis **recalculer** `max_height` (si on a supprimé la plus haute colonne, la hauteur baisse : il faut reparcourir les jours restants).' },
      { id: 'q12', num: '12', pts: 1, kind: 'code', mode: 'functions', defs: ['free_histo'], deps: ['q5', 'q6', 'q7', 'q8'], skills: ['alloc.malloc', 'alloc.errors'], mem: true,
        q: 'Écrire une fonction `free_histo` pour éviter les fuites mémoire.',
        starter: '/* ta fonction free_histo */\n',
        tests: [
          { name: '8 jours : tout est libéré (valgrind)', main: hm(DAYS8 + `    Histo h;\n    init_histo(&h);\n    for (int i = 0; i < 8; i++) {\n        add_day(&h, t_day(n[i], v[i]));\n    }\n    free_histo(&h);\n    printf("ok\\n");\n`), out: 'ok\n' },
          { name: 'un histogramme vide', main: hm(`    Histo h;\n    init_histo(&h);\n    free_histo(&h);\n    printf("ok\\n");\n`), out: 'ok\n' }
        ],
        solution: H.free_histo,
        solExpl: 'D\'abord le tableau de mesures de **chaque** jour, **puis** le tableau de jours (dans l\'autre ordre, on lirait `days[i]` dans un bloc déjà libéré). Remettre les champs à zéro n\'est pas obligatoire, mais laisse l\'histogramme dans un état cohérent.' },
      { id: 'q13', num: '13', pts: 2, kind: 'code', mode: 'functions', defs: ['print'], deps: ['q5', 'q6', 'q7', 'q8'], skills: ['loops.nested', 'types.printf'], mem: true,
        q: `Écrire une fonction \`print\` pour afficher un \`Histo\` passé en argument (comme vu plus haut). L'affichage d'une colonne se fait sur 4 caractères en largeur, l'affichage d'un élément est possible avec ce format :

\`\`\`c
printf(" %3d", ???);
\`\`\`

Cette question est légèrement plus algorithmique : on fera bien attention aux bornes des tableaux, et on se rappellera que l'affichage se fait **ligne par ligne**. On évitera aussi les calculs inutiles pour l'affichage des deux lignes du bas (sous la ligne de tirets). Il est conseillé de considérer l'histogramme, les tirets de séparation, et les deux lignes du bas comme 4 éléments d'affichage indépendants (au sein d'une unique fonction).`,
        starter: '/* ta fonction print */\n',
        tests: [
          { name: 'l\'exemple de l\'énoncé (8 jours)', main: hm(DAYS8 + `    Histo h;\n    init_histo(&h);\n    for (int i = 0; i < 8; i++) {\n        add_day(&h, t_day(n[i], v[i]));\n    }\n    print(&h);\n    t_free(&h);\n`), out: '                              15\n                      13      10\n                       7       9\n                   1   6       8\n       3           2   5       7\n   5   6  11 111   3   4       6\n   2   7   1 382   4   3   9   5\n   3   2   8 234   5   2   1   4\n   1   4   2 123   6   1   8   3\n--------------------------------\n  11  22  22 850  21  41  18  67\nTotal: 1052, Moyenne: 131.500\n' },
          { name: 'un seul jour', main: hm(`    int v[] = {5, 6};\n    Histo h;\n    init_histo(&h);\n    add_day(&h, t_day(2, v));\n    print(&h);\n    t_free(&h);\n`), out: '   6\n   5\n----\n  11\nTotal: 11, Moyenne: 11.000\n' }
        ],
        solution: H.print,
        solExpl: 'La clé : on affiche **ligne par ligne**, du haut (`h = max_height`) vers le bas (`h = 1`). Sur la ligne de hauteur `h`, un jour affiche sa mesure d\'indice `h - 1` s\'il en a au moins `h`, sinon 4 espaces (pour garder les colonnes alignées). Les deux lignes du bas utilisent les sommes **déjà tenues à jour** (`sum_measures`) : aucun calcul à refaire. La moyenne est une division **réelle** : `(double) histo->sum_measures / histo->length`.' }
    ] }
  ]
};

G.CONTENT_EXAMS = [EXAM1, EXAM2];

})(typeof globalThis !== 'undefined' ? globalThis : this);
