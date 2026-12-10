/* Révisions C : chapitre 7 — Pointeurs (TP, partie 5 : exercices 22 à 25 et 27 ;
   annale exam_C_1 : swap, sizeof d'un tableau en paramètre, crypter avec l'arithmétique des pointeurs, lecture de code). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'pointeurs');

const HX = '(0x[0-9a-f]+)';
const MAYBE_RE = '^a: -?\\d+, b: -?\\d+, c: -?\\d+\\n&a: ' + HX + ', &b: ' + HX + ', &c: ' + HX + '\\n' +
  'a: 42, b: 2077, c: 2029\\n&a: \\1, &b: \\2, &c: \\3\\n' +
  'a: 42, b: 2077, c: 2029\\n&a: \\1, &b: \\2, &c: \\3\\n?$';

const CRYPT_FNS = String.raw`int position_char(char c, char *s) {
    for (int i = 0; s[i] != '\0'; i++) {
        if (s[i] == c) {
            return i;
        }
    }
    return -1;
}

char crypter_char(char c, char *ref, char *melange) {
    int pos = position_char(c, ref);
    if (pos == -1) {
        return c;
    }
    return melange[pos];
}
`;
const CRYPT_MAIN = String.raw`int main() {
    char message[] = { 'b', 'o', 'n', 'j', 'o', 'u', 'r', '\0' };
    char *alphabet_ref = "abcdefghijklmnopqrstuvwxyz";
    char *alphabet_melange = "qwertyuiopasdfghjklzxcvbnm";

    crypter(message, alphabet_ref, alphabet_melange);
    printf("Message crypté : %s\n", message);

    char phrase[] = "il fait beau";
    crypter(phrase, alphabet_ref, alphabet_melange);
    printf("Phrase cryptée : %s\n", phrase);
    return EXIT_SUCCESS;
}
`;
const subst = (s) => s.replace(/[a-z]/g, (c) => 'qwertyuiopasdfghjklzxcvbnm'[c.charCodeAt(0) - 97]);

const MEMCPY_MAIN = String.raw`int main(void) {
    int a[4] = {1, 2, 3, 4};
    int b[4];
    my_memcpy(b, a, sizeof(a));
    printf("%d %d %d %d\n", b[0], b[1], b[2], b[3]);

    char res[100];
    concat(res, "hello ", "world!");
    printf("%s\n", res);
    concat(res, "", "abc");
    printf("%s (%zu)\n", res, strlen(res));
    concat(res, "Poly", "tech");
    printf("%s (%zu)\n", res, strlen(res));
    return 0;
}
`;

ch.intro = `Un **pointeur** est une variable qui contient une **adresse** : celle d'une autre variable. C'est LA notion centrale du C (et la plus présente à l'examen) : elle permet à une fonction de **modifier les variables de l'appelant** (\`swap\`, \`scanf\`), explique pourquoi un tableau passé à une fonction n'est pas copié, et sera indispensable pour l'allocation dynamique (\`malloc\`). TP partie 5 : exercices 22 à 25 et 27. L'onglet **Mémoire pas à pas** est ton meilleur allié dans ce chapitre.`;

ch.items = [
  {
    id: 'ptr-intro', type: 'lesson', title: 'Adresse, &, * : un pointeur mot par mot', skills: ['ptr.basics'],
    body: `Chaque variable occupe des octets en mémoire, à une certaine **adresse** (un numéro d'octet, affiché en hexadécimal : \`0x7ffd5e2c1a4c\`). L'opérateur \`&\` donne l'adresse d'une variable ; un **pointeur** est une variable faite pour **stocker** une adresse ; l'opérateur \`*\` permet d'aller lire ou écrire **à** cette adresse.`,
    annot: [
      { code: 'int x = 5;', expl: 'Une variable ordinaire : 4 octets quelque part sur la pile, qui contiennent 5.' },
      { code: 'int *p = &x;', expl: 'Déclare un pointeur `p` et y range l\'adresse de `x`. On dit que « p **pointe sur** x ».',
        words: [['int *', 'Le type de `p` : « pointeur sur `int` », c\'est-à-dire « adresse d\'un `int` ». L\'étoile dans une **déclaration** fait partie du type. Un pointeur occupe **8 octets** (sur un système 64 bits), quel que soit le type pointé.'], ['p', 'Le nom du pointeur.'], ['&x', '« adresse de x ». `&` est l\'opérateur **adresse-de** : c\'est lui qu\'on utilise depuis le chapitre 3 dans `scanf("%d", &x)`.']] },
      { code: 'printf("%p %p\\n", (void *) &x, (void *) p);', expl: 'Affiche deux fois **la même adresse** : `p` contient l\'adresse de `x`.',
        words: [['%p', 'Format pour afficher une adresse (en hexadécimal, avec `0x`).'], ['(void *)', 'Conversion en « pointeur générique », le type qu\'attend `%p`. gcc l\'exige seulement avec `-Wpedantic`, mais c\'est la forme correcte.']] },
      { code: 'printf("%d\\n", *p);', expl: 'Affiche 5.',
        words: [['*p', '« la valeur **pointée** par p », c\'est-à-dire la variable qui se trouve à l\'adresse contenue dans `p` : ici, `x` elle-même. `*` dans une **expression** est l\'opérateur de **déréférencement** (ou d\'indirection).']] },
      { code: '*p = 8;', expl: 'Écrit 8 **à l\'adresse** contenue dans `p`, donc dans `x` : `x` vaut maintenant 8, sans qu\'on ait écrit `x` !' },
      { code: 'printf("%d %zu\\n", x, sizeof(p));', expl: 'Affiche `8 8` : x a bien été modifié, et un pointeur fait 8 octets.' }
    ],
    after: `## Les deux sens de l'étoile

| Où ? | Exemple | Signification |
|---|---|---|
| dans une **déclaration** | \`int *p;\` | \`p\` est un pointeur sur int |
| dans une **expression** | \`*p = 3;\`, \`y = *p + 1;\` | la variable pointée par \`p\` |

Et \`&\` est l'inverse de \`*\` : \`*&x\` c'est \`x\`, et si \`p = &x\`, alors \`*p\` c'est \`x\`.

> [!attention]
> \`int *p, q;\` déclare **un** pointeur \`p\` et un **int** \`q\` : l'étoile s'applique au nom qui la suit. Pour deux pointeurs : \`int *p, *q;\`.

> [!attention]
> Un pointeur non initialisé contient une adresse **au hasard**. \`int *p; *p = 10;\` écrit n'importe où : en général « Segmentation fault » (accès à une zone mémoire interdite). Un pointeur qui ne pointe sur rien doit valoir \`NULL\` (adresse 0, défini dans \`<stdlib.h>\` et \`<stdio.h>\`), et on teste \`if (p != NULL)\` avant de faire \`*p\`.

> [!examen]
> À l'examen, une consigne précise souvent d'afficher les adresses avec **%p**. Elles changent **à chaque exécution** (exercice 22 juste après).`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int x = 5;
    int *p = &x;
    printf("%p %p\n", (void *) &x, (void *) p);
    printf("%d\n", *p);
    *p = 8;
    printf("%d %zu\n", x, sizeof(p));
    return 0;
}
`
  },
  {
    id: 'ptr-qcm-notation', type: 'qcm', title: 'Lire les notations', skills: ['ptr.basics'],
    q: 'On a exécuté `int x = 5; int *p = &x;`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`p` contient la valeur 5.', why: 'Non : `p` contient une **adresse**, celle de `x`. C\'est `*p` qui vaut 5.' },
      { t: '`*p` vaut 5.', ok: true, why: '`*p` désigne la variable pointée, `x`.' },
      { t: '`*p = 7;` modifie `x`.', ok: true, why: 'On écrit à l\'adresse de `x` : x vaut 7.' },
      { t: '`p = 7;` modifie `x`.', why: 'Cela essaie de mettre l\'**adresse** 7 dans `p` (gcc avertit : « assignment to ‘int *’ from ‘int’ makes pointer from integer without a cast »). `x` n\'est pas touché, et `*p` planterait ensuite.' },
      { t: '`&p` est l\'adresse de `x`.', why: '`&p` est l\'adresse **du pointeur lui-même** (lui aussi est une variable, rangée quelque part). Son type est `int **` (pointeur sur pointeur).' },
      { t: '`*&x` est la même chose que `x`.', ok: true, why: '`&x` donne l\'adresse de x, et `*` va lire à cette adresse : on retombe sur x.' }
    ]
  },
  {
    id: 'ptr-predict-basics', type: 'predict', title: 'Prédire : qui pointe sur qui ?', skills: ['ptr.basics'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int a = 10, b = 20;
    int *p = &a;
    int *q = &b;
    *p = *p + 5;
    p = q;
    *p = *p * 2;
    printf("%d %d %d %d\n", a, b, *p, *q);
    q = &a;
    *q = 0;
    printf("%d %d %d\n", a, *p, *q);
    return 0;
}
`,
    rows: 2,
    expl: '`*p = *p + 5` : p pointe sur a → a = 15. `p = q` copie l\'**adresse** : p pointe maintenant sur b (comme q). `*p = *p * 2` → b = 40. D\'où `15 40 40 40`. Ensuite q pointe sur a et `*q = 0` met a à 0 ; p pointe toujours sur b. D\'où `0 40 0`. Astuce : dessine les variables comme des cases et les pointeurs comme des flèches.'
  },
  {
    id: 'ptr-tp-ex22', type: 'code', title: 'TP exercice 22 : les adresses de maybe_init', skills: ['ptr.basics', 'fn.scope'],
    q: `**Exercice 22 du TP.** Reprendre l'exercice 10 (\`maybe_init\`, fourni ci-contre) et compléter la fonction avec l'affichage des **adresses** de \`a\`, \`b\` et \`c\`, sur une deuxième ligne, au format :

\`\`\`
&a: 0x7ffc8d0d6a4c, &b: 0x7ffc8d0d6a50, &c: 0x7ffc8d0d6a54
\`\`\`

Compiler une seule fois, mais **exécuter plusieurs fois** le programme (tape \`./main\` plusieurs fois dans le terminal après une première exécution). Que conclure sur la tentative de réutilisation d'une adresse affichée lors d'une exécution précédente du programme ?`,
    starter: String.raw`#include <stdio.h>

void maybe_init(int init) {
    int a, b, c;
    if (init) {
        a = 42;
        b = 2077;
        c = 2029;
    }
    printf("a: %d, b: %d, c: %d\n", a, b, c);
}

int main()
{
    maybe_init(0);
    maybe_init(1);
    maybe_init(0);
    return 0;
}
`,
    tests: [{ name: 'trois appels', outRe: MAYBE_RE }],
    hints: ['Une ligne de plus dans `maybe_init`, après le premier printf : `printf("&a: %p, &b: %p, &c: %p\\n", (void *) &a, (void *) &b, (void *) &c);`'],
    solution: String.raw`#include <stdio.h>

void maybe_init(int init) {
    int a, b, c;
    if (init) {
        a = 42;
        b = 2077;
        c = 2029;
    }
    printf("a: %d, b: %d, c: %d\n", a, b, c);
    printf("&a: %p, &b: %p, &c: %p\n", (void *) &a, (void *) &b, (void *) &c);
}

int main()
{
    maybe_init(0);
    maybe_init(1);
    maybe_init(0);
    return 0;
}
`,
    after: `**Ce qu'on observe.** Dans **une même exécution**, les trois appels affichent les **mêmes adresses** : chaque appel réutilise la même zone de la pile (c'est pour ça que le 3e appel retrouve 42, 2077, 2029). Mais d'une exécution à l'autre, les adresses **changent**.

**Conclusion du prof (solution 21) :** même si l'agencement du processus ne change pas forcément d'un appel à l'autre, la plage d'adresses qui lui est assignée change d'un lancement à l'autre (c'est l'**ASLR**, *Address Space Layout Randomization*, une protection du système). On ne peut donc **pas** réutiliser des adresses spécifiques d'une exécution à l'autre.

> [!retenir]
> Une adresse n'a de sens que **pendant** l'exécution qui l'a produite. Ne jamais l'écrire « en dur » dans le code (\`int *p = (int *) 0x7ffc8d0d6a4c;\`) ni la sauvegarder dans un fichier pour la relire plus tard.`
  },
  {
    id: 'ptr-params', type: 'lesson', title: 'Passage par adresse : modifier les variables de l\'appelant', skills: ['ptr.params', 'fn.functions'],
    body: `En C, les arguments sont toujours passés **par valeur** : la fonction reçoit une **copie**. Modifier un paramètre ne change donc pas la variable de l'appelant. Pour qu'une fonction puisse modifier une variable, on lui passe son **adresse** : la fonction reçoit (une copie de) l'adresse, et peut écrire **à** cette adresse avec \`*\`.`,
    annot: [
      { code: 'void swap(int *a, int *b) {', expl: 'Les paramètres sont des **pointeurs** : la fonction recevra les adresses de deux `int`.' },
      { code: '    int tmp = *a;', expl: 'Sauvegarde la valeur pointée par `a` (la variable de l\'appelant).' },
      { code: '    *a = *b;', expl: 'Écrit dans la variable pointée par `a` la valeur pointée par `b`.' },
      { code: '    *b = tmp;', expl: 'Et l\'ancienne valeur de `*a` dans la variable pointée par `b`.' },
      { code: '}', expl: '' },
      { code: 'swap(&x, &y);', expl: 'À l\'appel, on passe les **adresses** de x et y, avec `&`. Après l\'appel, x et y sont échangés.',
        words: [['&x', 'L\'adresse de `x` : c\'est elle qui est copiée dans le paramètre `a`. Exactement comme dans `scanf("%d", &x)` : scanf a besoin de l\'adresse pour **écrire** dans x.']] }
    ],
    after: `## Pourquoi la version sans pointeurs ne marche pas

\`\`\`c
void swap_faux(int a, int b) { int tmp = a; a = b; b = tmp; }
swap_faux(x, y);    /* échange les COPIES a et b, puis elles disparaissent : x et y inchangés */
\`\`\`

## Renvoyer plusieurs résultats

\`return\` ne renvoie qu'**une** valeur. Pour en produire plusieurs, on passe des adresses où la fonction **range** ses résultats :

\`\`\`c
void division(int a, int b, int *quotient, int *reste) {
    *quotient = a / b;
    *reste = a % b;
}

int q, r;
division(17, 5, &q, &r);     /* q = 3, r = 2 */
\`\`\`

> [!retenir]
> Dans l'appelant : \`&variable\`. Dans la fonction : \`type *param\` dans l'en-tête, et \`*param\` pour lire ou écrire. Les tableaux font exception : leur nom est **déjà** une adresse (\`f(tab)\`, sans \`&\`).

> [!examen]
> « À vous de trouver s'il faut utiliser des pointeurs » (consigne de l'examen) : il en faut dès que la fonction doit **modifier** une variable de l'appelant (ou une structure, chapitre 8).`,
    tryCode: String.raw`#include <stdio.h>

void swap_faux(int a, int b) {
    int tmp = a;
    a = b;
    b = tmp;
}

void swap(int *a, int *b) {
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void)
{
    int x = 1, y = 2;
    swap_faux(x, y);
    printf("après swap_faux : x = %d, y = %d\n", x, y);
    swap(&x, &y);
    printf("après swap      : x = %d, y = %d\n", x, y);
    return 0;
}
`
  },
  {
    id: 'ptr-predict-params', type: 'predict', title: 'Prédire : valeur ou adresse ?', skills: ['ptr.params'],
    code: String.raw`#include <stdio.h>

void f(int a, int *b) {
    a = a + 1;
    *b = *b + 1;
    b = &a;
    *b = 100;
}

int main(void)
{
    int x = 1, y = 1;
    f(x, &y);
    printf("%d %d\n", x, y);
    f(y, &x);
    printf("%d %d\n", x, y);
    return 0;
}
`,
    rows: 2,
    expl: 'Premier appel : `a` est une copie de x (1 → 2, sans effet sur x) ; `*b` est y : y passe à 2. Puis `b = &a` fait pointer `b` sur la copie locale `a` : `*b = 100` modifie `a`, **pas** y. D\'où `1 2`. Second appel `f(y, &x)` : cette fois c\'est x qui est incrémenté (1 → 2), y reste 2. D\'où `2 2`.'
  },
  {
    id: 'ptr-lines-swap', type: 'lines', title: 'TP exercice 24 (et annale) : swap, ligne par ligne', skills: ['ptr.params'],
    intro: '**Exercice 24 du TP**, aussi tombé à l\'examen : écrire une fonction `swap` qui échange les valeurs de deux entiers en utilisant des pointeurs, puis un `main` qui affiche les variables avant et après l\'appel. Résultat attendu : `a: 42, b: 12` puis `a: 12, b: 42`.',
    steps: [
      { ask: 'Ligne 1 : l\'include pour printf.', expect: ['#include <stdio.h>'], expl: '' },
      { ask: 'Ligne 2 : l\'en-tête de `swap` : elle ne renvoie rien et reçoit deux **pointeurs sur int**, `a` et `b`.', expect: ['void swap(int *a, int *b) {', 'void swap(int* a, int* b) {', 'void swap(int * a, int * b) {'], show: 'void swap(int *a, int *b) {',
        mistakes: [['int\\s+a\\s*,\\s*int\\s+b', 'Avec `int a, int b`, la fonction reçoit des **copies** : impossible de modifier les variables de main. Il faut des pointeurs : `int *a, int *b`.'], ['int\\s*\\*\\s*a\\s*,\\s*b\\s*\\)', 'Chaque paramètre a son propre type : `int *a, int *b`.'], ['&', 'Dans l\'en-tête, on déclare des **pointeurs** avec `*` (le `&` sera à l\'appel).']],
        expl: '' },
      { ask: 'Ligne 3 : sauvegarde la valeur pointée par `a` dans une variable `tmp`.', expect: ['int tmp = *a;'], indent: '    ',
        mistakes: [['int\\s+tmp\\s*=\\s*a\\s*;', '`a` est une **adresse** : la valeur pointée s\'écrit `*a`. (gcc avertirait : « initialization of ‘int’ from ‘int *’ makes integer from pointer ».)'], ['int\\s*\\*\\s*tmp', '`tmp` doit garder une **valeur** entière, pas une adresse : `int tmp = *a;`.']],
        expl: '' },
      { ask: 'Ligne 4 : mets dans la variable pointée par `a` la valeur pointée par `b`.', expect: ['*a = *b;'], indent: '    ',
        mistakes: [['^a\\s*=\\s*b', '`a = b;` copie l\'**adresse** dans le paramètre local `a` : les variables de main ne bougent pas. Il faut travailler sur les valeurs pointées : `*a = *b;`.']], expl: '' },
      { ask: 'Ligne 5 : mets `tmp` dans la variable pointée par `b`.', expect: ['*b = tmp;'], indent: '    ', expl: '' },
      { ask: 'Ligne 6 : ferme la fonction.', expect: ['}'], expl: '' },
      { ask: 'Ligne 7 : début de `main`.', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', expl: '' },
      { ask: 'Ligne 8 : déclare `a` valant 42 et `b` valant 12 (sur une seule ligne).', expect: ['int a = 42, b = 12;'], indent: '    ', expl: 'Ces `a` et `b` sont des variables de `main`, sans rapport avec les paramètres de `swap` qui portent le même nom.' },
      { ask: 'Ligne 9 : affiche `a: 42, b: 12` (avec les variables).', expect: ['printf("a: %d, b: %d\\n", a, b);'], indent: '    ', expl: '' },
      { ask: 'Ligne 10 : appelle `swap` pour échanger `a` et `b`.', expect: ['swap(&a, &b);'], indent: '    ',
        mistakes: [['swap\\s*\\(\\s*a\\s*,', 'La fonction attend des **adresses** : `swap(&a, &b);` (gcc avertirait : « passing argument 1 of ‘swap’ makes pointer from integer without a cast »).'], ['\\*', 'À l\'appel, on prend l\'adresse avec `&`, pas `*`.']],
        expl: '' },
      { ask: 'Ligne 11 : affiche à nouveau `a` et `b`, même format.', expect: ['printf("a: %d, b: %d\\n", a, b);'], indent: '    ', expl: '' },
      { ask: 'Ligne 12 : `return 0;`', expect: ['return 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 13 : ferme `main`.', expect: ['}'], expl: '' }
    ],
    final: 'C\'est la solution du prof (solution 23). Ouvre-la dans le bac à sable avec l\'onglet **Mémoire pas à pas** : pendant `swap`, les paramètres `a` et `b` contiennent les adresses des variables de `main`.'
  },
  {
    id: 'ptr-bug-ordonner', type: 'bug', title: 'Chasse au bug : la fonction qui ne change rien', skills: ['ptr.params'],
    q: `La fonction \`ordonner\` doit faire en sorte que son premier argument soit le plus petit des deux : après \`ordonner(x, y)\` avec x = 9 et y = 4, on attend \`4 9\`. Le programme compile sans avertissement mais affiche \`9 4\`. Corrige la fonction **et** l'appel.`,
    starter: String.raw`#include <stdio.h>

void ordonner(int a, int b) {
    if (a > b) {
        int tmp = a;
        a = b;
        b = tmp;
    }
}

int main(void)
{
    int x, y;
    scanf("%d %d", &x, &y);
    ordonner(x, y);
    printf("%d %d\n", x, y);
    return 0;
}
`,
    tests: [{ name: '9 4', stdin: '9 4\n', out: '4 9\n' }, { name: '2 7', stdin: '2 7\n', out: '2 7\n' }, { name: '-3 -8', stdin: '-3 -8\n', out: '-8 -3\n' }],
    noWarnings: true,
    hints: ['`a` et `b` sont des **copies** de x et y : les échanger ne change rien dans `main`.', 'Passe les adresses : `void ordonner(int *a, int *b)`, compare `*a > *b`, échange `*a` et `*b`, et appelle `ordonner(&x, &y);`.'],
    solution: String.raw`#include <stdio.h>

void ordonner(int *a, int *b) {
    if (*a > *b) {
        int tmp = *a;
        *a = *b;
        *b = tmp;
    }
}

int main(void)
{
    int x, y;
    scanf("%d %d", &x, &y);
    ordonner(&x, &y);
    printf("%d %d\n", x, y);
    return 0;
}
`
  },
  {
    id: 'ptr-bug-nonInit', type: 'bug', title: 'Chasse au bug : des pointeurs vers nulle part', skills: ['ptr.params', 'ptr.basics'],
    q: `\`division\` calcule le quotient et le reste de deux entiers et les « renvoie » par pointeurs. Pour \`17 5\`, le programme doit afficher \`17 = 5 * 3 + 2\`. Il plante (Segmentation fault) et gcc affiche des avertissements : lis-les et corrige \`main\` (la fonction \`division\` est correcte).`,
    starter: String.raw`#include <stdio.h>

void division(int a, int b, int *q, int *r) {
    *q = a / b;
    *r = a % b;
}

int main(void)
{
    int a, b;
    int *q, *r;
    scanf("%d %d", &a, &b);
    division(a, b, q, r);
    printf("%d = %d * %d + %d\n", a, b, *q, *r);
    return 0;
}
`,
    tests: [{ name: '17 5', stdin: '17 5\n', out: '17 = 5 * 3 + 2\n' }, { name: '42 6', stdin: '42 6\n', out: '42 = 6 * 7 + 0\n' }, { name: '3 10', stdin: '3 10\n', out: '3 = 10 * 0 + 3\n' }],
    noWarnings: true,
    hints: ['gcc dit que `q` et `r` sont « used uninitialized » : ce sont des pointeurs qui ne pointent sur **rien** de valide. `division` écrit donc à une adresse au hasard.', 'Il faut de vraies variables `int` pour recevoir les résultats, et passer leurs **adresses** : `int q, r;` puis `division(a, b, &q, &r);` et `printf(…, q, r);`.'],
    solution: String.raw`#include <stdio.h>

void division(int a, int b, int *q, int *r) {
    *q = a / b;
    *r = a % b;
}

int main(void)
{
    int a, b;
    int q, r;
    scanf("%d %d", &a, &b);
    division(a, b, &q, &r);
    printf("%d = %d * %d + %d\n", a, b, q, r);
    return 0;
}
`,
    after: `> [!retenir]
> Déclarer un pointeur ne crée **pas** de place pour un \`int\` : seulement 8 octets pour une adresse… qui reste à remplir. Pour « recevoir » un résultat, on déclare la variable elle-même (\`int q;\`) et on donne son adresse (\`&q\`).`
  },
  {
    id: 'ptr-qcm-exam10', type: 'qcm', title: 'Annale : « une erreur à la ligne 6 »', skills: ['ptr.basics'],
    q: `**Exercice 10 de l'examen.** « La légende raconte que ce code peut déclencher une erreur à la ligne 6. Pourquoi ? »

\`\`\`c
1  #include <stdio.h>
2
3  int main()
4  {
5      int *ptr;
6      *ptr = 10;
7      printf("%d", *ptr);
8      return 0;
9  }
\`\`\``,
    choices: [
      { t: 'Parce que `ptr` n\'est pas initialisé : il contient une adresse indéterminée, et `*ptr = 10` écrit à cette adresse au hasard (Segmentation fault si elle est interdite).', ok: true, why: 'C\'est la bonne réponse. Il faudrait le faire pointer sur une variable existante (`int x; ptr = &x;`) ou sur une zone allouée (`ptr = malloc(sizeof(int));`).' },
      { t: 'Parce qu\'il faut écrire `ptr = 10;`.', why: 'Cela mettrait l\'**adresse** 10 dans ptr : `*ptr` planterait à la ligne 7.' },
      { t: 'Parce que `*ptr` ne peut pas recevoir un entier.', why: '`*ptr` est de type `int` : l\'affectation est correcte… si `ptr` pointait sur une vraie variable.' },
      { t: 'Parce que `printf("%d", *ptr)` doit utiliser `%p`.', why: '`*ptr` est un `int` : `%d` est le bon format. `%p` serait pour afficher `ptr` lui-même (l\'adresse).' }
    ]
  },
  {
    id: 'ptr-arith', type: 'lesson', title: 'Pointeurs et tableaux, arithmétique des pointeurs', skills: ['ptr.arith', 'arr.basics'],
    body: `Le nom d'un tableau, utilisé dans une expression, se transforme en l'**adresse de sa première case** : \`t\` vaut \`&t[0]\`. C'est pour ça qu'on écrit \`scanf("%s", mot)\` sans \`&\`, et qu'un tableau passé à une fonction n'est pas copié : la fonction reçoit cette adresse.

## Ajouter un entier à un pointeur

Si \`p\` pointe sur une case d'un tableau, \`p + 1\` pointe sur la case **suivante** : l'adresse augmente de \`sizeof(*p)\` octets (4 pour un \`int\`, 8 pour un \`double\`, 1 pour un \`char\`), pas de 1.

\`\`\`c
int t[5] = {10, 20, 30, 40, 50};
int *p = t;          /* p = &t[0]                                 */
*(p + 3)             /* t[3] = 40 : 3 cases plus loin             */
p[3]                 /* exactement la même chose                  */
p = p + 2;           /* p pointe maintenant sur t[2]              */
p++;                 /* sur t[3]                                  */
p - t                /* 3 : nombre de CASES entre les deux (%td)  */
\`\`\`

| Écriture « tableau » | Écriture « pointeur » |
|---|---|
| \`t[i]\` | \`*(t + i)\` |
| \`&t[i]\` | \`t + i\` |
| \`void f(int t[])\` | \`void f(int *t)\` (identiques !) |

## Parcourir avec un pointeur

\`\`\`c
int *fin = t + 5;                  /* adresse JUSTE APRÈS la dernière case */
for (int *q = t; q < fin; q++) {
    printf("%d ", *q);
}

for (char *c = mot; *c != '\\0'; c++) {   /* parcours d'une chaîne */
    ...
}
\`\`\`

> [!attention]
> Dans une fonction, un paramètre « tableau » est en réalité un **pointeur** : \`sizeof(t)\` y vaut **8** (la taille d'une adresse), pas la taille du tableau. gcc avertit : « 'sizeof' on array function parameter 't' will return size of 'int *' ». D'où le paramètre de taille.

> [!attention]
> \`char *s = "hello";\` fait pointer \`s\` sur une chaîne **constante** (rangée dans une zone en lecture seule) : \`s[0] = 'H';\` provoque une Segmentation fault. Avec \`char s[] = "hello";\`, \`s\` est un **tableau** (une copie modifiable) : \`s[0] = 'H';\` est permis.

> [!examen]
> « Utiliser l'arithmétique des pointeurs » (TP ex. 25, examen) veut dire : parcourir avec \`p++\` / \`*p\` (ou \`*(p + i)\`), **sans** la notation \`t[i]\`.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int t[5] = {10, 20, 30, 40, 50};
    int *p = t;
    printf("%p %p\n", (void *) t, (void *) &t[0]);
    printf("%d %d\n", *(p + 3), p[3]);
    printf("%p -> %p (+%zu octets)\n", (void *) p, (void *) (p + 1), sizeof(*p));
    p = p + 2;
    p++;
    printf("%d %td\n", *p, p - t);
    for (int *q = t; q < t + 5; q++) {
        printf("%d ", *q);
    }
    printf("\n");
    return 0;
}
`
  },
  {
    id: 'ptr-predict-arith', type: 'predict', title: 'Prédire : se déplacer dans un tableau', skills: ['ptr.arith'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int t[5] = {10, 20, 30, 40, 50};
    int *p = t;
    printf("%d %d\n", *p, *(p + 3));
    p = p + 2;
    printf("%d %d %d\n", *p, p[1], p[-1]);
    p++;
    *p = 0;
    printf("%td %d\n", p - t, *p + 1);
    for (int *q = t; q < t + 5; q += 2) {
        printf("%d ", *q);
    }
    printf("\n");
    return 0;
}
`,
    rows: 4,
    expl: '`*p` = t[0] = 10, `*(p + 3)` = t[3] = 40. Après `p = p + 2`, p pointe sur t[2] : `*p` = 30, `p[1]` = `*(p + 1)` = t[3] = 40, `p[-1]` = t[1] = 20 (un indice négatif est permis tant qu\'on reste dans le tableau). `p++` → t[3], mis à 0 ; `p - t` = 3 cases, `*p + 1` = 1 (`*p` d\'abord, puis + 1). La boucle avance de 2 cases : t[0], t[2], t[4] = `10 30 50`.'
  },
  {
    id: 'ptr-qcm-sizeof', type: 'qcm', title: 'Annale : sizeof d\'un tableau en paramètre', skills: ['ptr.arith', 'arr.basics'],
    q: `**Exercice 4 de l'examen.**

\`\`\`c
int my_tab[4] = {8, -5, 12, 7};

void modifie(int tab[]) {
    tab[1] = 42;
    printf("%zu\\n", sizeof(tab));
}

modifie(my_tab);
\`\`\`

Quelle est la valeur affichée par la fonction, et pourquoi ? (sur un PC 64 bits)`,
    choices: [
      { t: '16, car le tableau a 4 cases de 4 octets.', why: 'Ce serait vrai pour `sizeof(my_tab)` **dans la fonction où il est déclaré**. Dans `modifie`, `tab` n\'est pas un tableau.' },
      { t: '4, car il y a 4 cases.', why: '`sizeof` donne une taille en **octets**, jamais un nombre de cases.' },
      { t: '8, car `tab` est en fait un pointeur (l\'adresse de la première case) : sizeof donne la taille d\'une adresse.', ok: true, why: 'Un tableau passé en argument « se dégrade » en pointeur : `int tab[]` dans un paramètre signifie `int *tab`. La réponse attendue tient en une phrase comme celle-ci. (Et `my_tab[1]` vaut bien 42 après l\'appel : pas de copie.)' },
      { t: 'Ça ne compile pas.', why: 'Ça compile, avec seulement un avertissement (-Wsizeof-array-argument).' }
    ]
  },
  {
    id: 'ptr-tp-ex25', type: 'code', title: 'TP exercice 25 : doubler un tableau avec des pointeurs', skills: ['ptr.arith'],
    q: `**Exercice 25 du TP.** Écrire une fonction \`void double_tab(int *tab, int len)\` qui multiplie par 2 chaque élément d'un tableau d'entiers **en utilisant l'arithmétique des pointeurs** (pas de \`tab[i]\` dans la fonction).

Le \`main\` est fourni.`,
    starter: String.raw`#include <stdio.h>

void double_tab(int *tab, int len) {
    // À compléter
}

int main()
{
    int tab[] = {42, 12, 5};
    double_tab(tab, 3);
    for (int i = 0; i < 3; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");

    int t2[6] = {1, -2, 3, -4, 5, 100};
    double_tab(t2, 6);
    double_tab(t2 + 4, 2);
    for (int i = 0; i < 6; i++) {
        printf("%d ", t2[i]);
    }
    printf("\n");
    return 0;
}
`,
    tests: [{ name: 'main', out: '84 24 10 \n2 -4 6 -8 20 400 \n' }],
    noWarnings: true,
    must: [['double_tab\\s*\\([^)]*\\)\\s*\\{[^\\[\\]]*\\n\\}', 'Dans `double_tab`, n\'utilise pas la notation `tab[i]` : parcours le tableau avec un pointeur (`*p`, `p++`).']],
    hints: ['Calcule l\'adresse de fin : `int *end = tab + len;` (juste après la dernière case).', 'Puis `for ( ; tab < end; tab++) { *tab *= 2; }` : `tab` est une copie locale de l\'adresse, on peut l\'avancer sans risque.'],
    solution: String.raw`#include <stdio.h>

void double_tab(int *tab, int len) {
    int *end = tab + len;
    for ( ; tab < end; tab++) {
        *tab *= 2;
    }
}

int main()
{
    int tab[] = {42, 12, 5};
    double_tab(tab, 3);
    for (int i = 0; i < 3; i++) {
        printf("%d ", tab[i]);
    }
    printf("\n");

    int t2[6] = {1, -2, 3, -4, 5, 100};
    double_tab(t2, 6);
    double_tab(t2 + 4, 2);
    for (int i = 0; i < 6; i++) {
        printf("%d ", t2[i]);
    }
    printf("\n");
    return 0;
}
`,
    solExpl: 'C\'est la solution du prof (solution 24). Remarque l\'appel `double_tab(t2 + 4, 2)` : on passe l\'adresse de la case 4, la fonction voit alors un « tableau » de 2 cases qui commence là. Les deux dernières valeurs sont donc doublées deux fois : 5 → 10 → 20 et 100 → 200 → 400.'
  },
  {
    id: 'ptr-predict-chaine', type: 'predict', title: 'Prédire : pointeurs dans une chaîne', skills: ['ptr.arith', 'str.basics'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    char s[] = "Polytech";
    char *p = s + 4;
    printf("%s %c\n", p, *p);
    *p = '\0';
    printf("%s %s\n", s, p + 1);
    int n = 0;
    for (char *c = s; *c != '\0'; c++) {
        n++;
    }
    printf("%d %zu %zu\n", n, sizeof(s), sizeof(p));
    return 0;
}
`,
    rows: 3,
    expl: '`p = s + 4` pointe sur le `t` : `printf("%s", p)` affiche à partir de là, `tech`, et `*p` est `t`. On remplace ce `t` par `\'\\0\'` : `s` s\'arrête maintenant après `Poly`, et `p + 1` pointe sur `ech`. La boucle compte les caractères de `s` jusqu\'au `\'\\0\'` : 4. `sizeof(s)` = 9 (le tableau : 8 lettres + `\'\\0\'`, il n\'a pas changé de taille), `sizeof(p)` = 8 (un pointeur).'
  },
  {
    id: 'ptr-exam-crypter', type: 'code', title: 'Annale : crypter avec l\'arithmétique des pointeurs', skills: ['ptr.arith', 'str.basics'],
    q: `**Exercice 7 de l'examen** (sujet « crypter », vu au chapitre 6 avec des indices). Écrire la fonction \`crypter\` qui prend en argument une chaîne de caractères (le message à crypter), l'alphabet de référence et l'alphabet mélangé, et **modifie le message** afin qu'il soit crypté.

**Contrainte :** votre fonction doit utiliser l'**arithmétique des pointeurs** pour parcourir et modifier chaque caractère du message (pas de \`message[i]\`).

\`position_char\` et \`crypter_char\` sont fournies.`,
    example: `Message crypté : ${subst('bonjour')}\nPhrase cryptée : ${subst('il fait beau')}`,
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

` + CRYPT_FNS + String.raw`
// votre fonction "crypter"

` + CRYPT_MAIN,
    tests: [{ name: 'main du sujet', out: `Message crypté : ${subst('bonjour')}\nPhrase cryptée : ${subst('il fait beau')}\n` }],
    noWarnings: true,
    must: [['void\\s+crypter\\s*\\([^)]*\\)\\s*\\{[^\\[\\]]*\\n\\}', 'Dans `crypter`, parcours le message avec un pointeur (`*p`, `p++`), sans la notation `message[i]`.']],
    hints: ['En-tête : `void crypter(char *message, char *ref, char *melange)`.', 'Boucle : `for (char *p = message; *p != \'\\0\'; p++)` : `p` avance de caractère en caractère jusqu\'au `\'\\0\'`.', 'Dans la boucle : `*p = crypter_char(*p, ref, melange);`'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

` + CRYPT_FNS + String.raw`
void crypter(char *message, char *ref, char *melange) {
    for (char *p = message; *p != '\0'; p++) {
        *p = crypter_char(*p, ref, melange);
    }
}

` + CRYPT_MAIN,
    after: `> [!retenir]
> On aurait aussi pu avancer directement le paramètre : \`while (*message != '\\0') { *message = crypter_char(*message, ref, melange); message++; }\`. C'est une **copie** de l'adresse : la déplacer ne change rien pour l'appelant, qui garde son tableau intact (mais crypté).`
  },
  {
    id: 'ptr-tp-ex23', type: 'code', title: 'TP exercice 23 : memcpy et concat', skills: ['ptr.arith', 'str.lib'],
    q: `**Exercice 23 du TP.** Recoder la fonction \`memcpy\` : \`void my_memcpy(void *dst, void *src, size_t len)\` copie \`len\` **octets** de l'adresse \`src\` vers l'adresse \`dst\`.

Puis utiliser \`my_memcpy\` pour créer une fonction \`void concat(char *res, char *s1, char *s2)\` qui met dans \`res\` (un grand tableau) la chaîne \`s1\` suivie de la chaîne \`s2\`. Attention aux conditions nécessaires et aux cas d'erreur : n'oublie pas le \`'\\0'\` final.

*Un \`void *\` est une adresse « sans type » : on ne peut pas faire \`*dst\` ni \`dst + 1\` dessus. Il faut d'abord la ranger dans un \`char *\` (un \`char\` = un octet).*`,
    starter: String.raw`#include <stdio.h>
#include <string.h>

void my_memcpy(void *dst, void *src, size_t len) {
    // À compléter
}

void concat(char *res, char *s1, char *s2) {
    // À compléter (avec my_memcpy)
}

` + MEMCPY_MAIN,
    tests: [{ name: 'main', out: '1 2 3 4\nhello world!\nabc (3)\nPolytech (8)\n' }],
    noWarnings: true,
    must: [['(?<![\\s\\S])(?![\\s\\S]*[^_\\w]memcpy\\s*\\()', 'Ne pas utiliser la vraie fonction `memcpy` : c\'est elle qu\'on recode.'], ['concat\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*?my_memcpy\\s*\\(', '`concat` doit utiliser `my_memcpy`.']],
    hints: ['`my_memcpy` : `char *d = dst; char *s = src;` puis copie `len` octets : `for (size_t i = 0; i < len; i++) d[i] = s[i];` (ou avec `d++`, `s++`).', '`concat` : copie d\'abord `strlen(s1)` octets de `s1` au début de `res`, puis la chaîne `s2` **à partir de** `res + strlen(s1)`.', 'Pour la deuxième copie, copie `strlen(s2) + 1` octets : le `+ 1` emporte le `\'\\0\'` de `s2`.'],
    solution: String.raw`#include <stdio.h>
#include <string.h>

void my_memcpy(void *dst, void *src, size_t len) {
    char *d = dst, *s = src;
    char *end = d + len;
    for ( ; d < end; d++, s++) {
        *d = *s;
    }
}

void concat(char *res, char *s1, char *s2) {
    size_t l1 = strlen(s1);
    my_memcpy(res, s1, l1);
    my_memcpy(res + l1, s2, strlen(s2) + 1);
}

` + MEMCPY_MAIN,
    solExpl: `\`my_memcpy\` est celle du prof (solution 22). Dans sa fonction \`f2\`, il copie \`strlen(s2)\` octets **sans** le \`'\\0'\`, dans un tableau \`arr[30]\` non initialisé : l'affichage ne marche que si la case suivante contient 0 par chance. Le \`+ 1\` règle ça.

« Conditions nécessaires » : \`res\` doit avoir au moins \`strlen(s1) + strlen(s2) + 1\` octets, et les zones ne doivent pas se chevaucher (pour ça, il existe \`memmove\`).`
  },
  {
    id: 'ptr-pp', type: 'lesson', title: 'Pointeur sur pointeur (int **)', skills: ['ptr.basics', 'ptr.params'],
    body: `Un pointeur est une variable comme une autre : il a une adresse, qu'on peut ranger dans un… pointeur sur pointeur. On en a besoin pour la même raison que d'habitude : pour qu'une fonction puisse **modifier un pointeur** de l'appelant (le faire pointer ailleurs), il faut lui passer **l'adresse de ce pointeur**.

\`\`\`c
int x = 1;
int *p = &x;      /* p  : adresse de x                    */
int **pp = &p;    /* pp : adresse de p                    */
**pp = 5;         /* *pp c'est p, **pp c'est *p, donc x   */
\`\`\`

| Expression | Type | Valeur |
|---|---|---|
| \`pp\` | \`int **\` | adresse de p |
| \`*pp\` | \`int *\` | contenu de p = adresse de x |
| \`**pp\` | \`int\` | x |

## La règle générale

| Pour qu'une fonction modifie… | on lui passe… | paramètre |
|---|---|---|
| un \`int\` | \`&x\` | \`int *\` |
| un \`int *\` | \`&p\` | \`int **\` |
| une structure | \`&s\` | \`struct … *\` (chapitre 8) |

On retrouvera \`int **\` (ou \`struct maillon **\`) pour les listes chaînées : une fonction qui ajoute un élément en tête doit modifier le pointeur de tête de l'appelant.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int x = 1;
    int *p = &x;
    int **pp = &p;
    printf("&x = %p, p = %p, *pp = %p\n", (void *) &x, (void *) p, (void *) *pp);
    printf("&p = %p, pp = %p\n", (void *) &p, (void *) pp);
    **pp = 5;
    printf("x = %d\n", x);
    return 0;
}
`
  },
  {
    id: 'ptr-tp-ex27', type: 'code', title: 'TP exercice 27 : échanger deux pointeurs', skills: ['ptr.basics', 'ptr.params'],
    q: `**Exercice 27 du TP.** Écrire une fonction qui échange deux pointeurs vers des entiers, en utilisant des pointeurs de pointeurs.

- Dans la fonction \`main\` :
  - déclarez deux variables entières \`sensor1\` et \`sensor2\` valant **42** et **100** ;
  - déclarez deux pointeurs \`ptr1\` et \`ptr2\` qui pointent respectivement vers \`sensor1\` et \`sensor2\` ;
  - affichez les adresses contenues dans \`ptr1\` et \`ptr2\`, ainsi que les valeurs pointées, avant l'échange.
- Écrivez une fonction \`swap_pointers\` qui prend en paramètre deux pointeurs de pointeurs (\`int **\`) et échange les pointeurs qu'ils contiennent.
- Utilisez cette fonction dans le \`main\` pour échanger le contenu de \`ptr1\` et \`ptr2\`.
- Affichez à nouveau les adresses et valeurs pointées par \`ptr1\` et \`ptr2\`.

Format d'affichage (une ligne par pointeur, avant puis après) :

\`\`\`
ptr1 = 0x7ffd3c2a1b58 -> 42
ptr2 = 0x7ffd3c2a1b5c -> 100
ptr1 = 0x7ffd3c2a1b5c -> 100
ptr2 = 0x7ffd3c2a1b58 -> 42
\`\`\``,
    starter: String.raw`#include <stdio.h>

int main()
{

    return 0;
}
`,
    tests: [{ name: 'échange', outRe: '^ptr1 = ' + HX + ' -> 42\\nptr2 = ' + HX + ' -> 100\\nptr1 = \\2 -> 100\\nptr2 = \\1 -> 42\\n?$' }],
    noWarnings: true,
    must: [['swap_pointers\\s*\\(\\s*int\\s*\\*\\s*\\*\\s*\\w+\\s*,\\s*int\\s*\\*\\s*\\*\\s*\\w+\\s*\\)', 'Écris `void swap_pointers(int **a, int **b)`.'], ['swap_pointers\\s*\\(\\s*&\\s*ptr1\\s*,\\s*&\\s*ptr2\\s*\\)', 'Appelle `swap_pointers(&ptr1, &ptr2);` : on passe les **adresses des pointeurs**.']],
    hints: ['C\'est `swap` en remplaçant `int` par `int *` : `void swap_pointers(int **a, int **b) { int *tmp = *a; *a = *b; *b = tmp; }`.', 'Affichage : `printf("ptr1 = %p -> %d\\n", (void *) ptr1, *ptr1);` (idem pour ptr2), avant et après `swap_pointers(&ptr1, &ptr2);`.', 'Seuls les pointeurs sont échangés : `sensor1` vaut toujours 42 et `sensor2` toujours 100.'],
    solution: String.raw`#include <stdio.h>

void swap_pointers(int **a, int **b) {
    int *tmp = *a;
    *a = *b;
    *b = tmp;
}

int main()
{
    int sensor1 = 42;
    int sensor2 = 100;
    int *ptr1 = &sensor1;
    int *ptr2 = &sensor2;

    printf("ptr1 = %p -> %d\n", (void *) ptr1, *ptr1);
    printf("ptr2 = %p -> %d\n", (void *) ptr2, *ptr2);
    swap_pointers(&ptr1, &ptr2);
    printf("ptr1 = %p -> %d\n", (void *) ptr1, *ptr1);
    printf("ptr2 = %p -> %d\n", (void *) ptr2, *ptr2);
    return 0;
}
`,
    solExpl: 'Même principe que la solution 26 du prof (qui appelle sa fonction `swap` et affiche tout sur une ligne). `tmp` est un `int *` : on échange des **adresses**, pas des entiers.'
  },
  {
    id: 'ptr-qcm-local', type: 'qcm', title: 'Renvoyer l\'adresse d\'une variable locale', skills: ['ptr.basics', 'fn.scope'],
    q: `Que penser de cette fonction ?

\`\`\`c
int *somme(int a, int b) {
    int s = a + b;
    return &s;
}
\`\`\``,
    choices: [
      { t: 'Elle est correcte : l\'appelant récupère l\'adresse de la somme.', why: '`s` est une variable **locale** : elle disparaît quand la fonction se termine (sa place sur la pile sera réutilisée par le prochain appel). L\'adresse renvoyée ne désigne plus rien de valide.' },
      { t: 'gcc avertit « function returns address of local variable », et utiliser le résultat est un comportement indéfini.', ok: true, why: 'gcc va même plus loin : il remplace l\'adresse renvoyée par NULL, et `*somme(1, 2)` provoque une Segmentation fault. Essaie-le dans le bac à sable.' },
      { t: 'Il suffit de renvoyer `s` en déclarant la fonction `int somme(...)`.', ok: true, why: 'La valeur est **copiée** vers l\'appelant : aucun problème. Pour renvoyer un tableau ou une zone qui doit survivre à la fonction, on utilisera `malloc` (chapitre 10).' },
      { t: 'Il faut écrire `return *s;`.', why: '`s` est un `int`, pas un pointeur : `*s` ne compile pas.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.pointeurs = `## Les bases

\`\`\`c
int x = 5;
int *p = &x;        /* p : adresse de x (8 octets en 64 bits)       */
*p = 8;             /* écrit dans x                                  */
printf("%p", (void *) p);   /* afficher une adresse                 */
int *q = NULL;      /* ne pointe sur rien ; tester avant *q          */
int *a, *b;         /* une étoile PAR pointeur                       */
\`\`\`

- Déclaration : \`*\` = « pointeur sur ». Expression : \`*p\` = « la variable pointée ». \`&x\` = « adresse de x ».
- Pointeur non initialisé → \`*p\` écrit au hasard → Segmentation fault.
- Adresses différentes à chaque exécution (ASLR) : ne jamais les réutiliser.

## Passage par adresse

\`\`\`c
void swap(int *a, int *b) { int tmp = *a; *a = *b; *b = tmp; }
swap(&x, &y);

void division(int a, int b, int *q, int *r) { *q = a / b; *r = a % b; }
int q, r;  division(17, 5, &q, &r);       /* PAS int *q, *r; */
\`\`\`

Modifier un \`T\` → passer \`&x\`, paramètre \`T *\`. Modifier un \`int *\` → \`&p\`, paramètre \`int **\`.

## Pointeurs et tableaux

\`\`\`c
t   ≡ &t[0]          t[i] ≡ *(t + i)          &t[i] ≡ t + i
p + 1                /* case suivante : + sizeof(*p) octets */
p - q                /* nombre de cases entre les deux (%td) */
void f(int t[]) ≡ void f(int *t)    /* sizeof(t) = 8 dans f ! */

int *end = t + n;
for (int *p = t; p < end; p++) *p *= 2;          /* parcours tableau */
for (char *c = s; *c != '\\0'; c++) { ... }       /* parcours chaîne  */
\`\`\`

## Pièges

- \`char *s = "abc";\` → chaîne **constante** (s[0] = 'x' plante). \`char s[] = "abc";\` → tableau modifiable.
- Ne jamais renvoyer l'adresse d'une variable locale (\`return &s;\`).
- \`void *\` : adresse sans type, à convertir (\`char *d = dst;\`) avant \`*\` ou \`+\`.

## int **

\`\`\`c
void swap_pointers(int **a, int **b) { int *tmp = *a; *a = *b; *b = tmp; }
swap_pointers(&ptr1, &ptr2);
\`\`\``;

})(typeof globalThis !== 'undefined' ? globalThis : this);
