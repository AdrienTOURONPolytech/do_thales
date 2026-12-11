/* Chapitre 13 (bonus) : entrées, sorties et fichiers.
   Hors des annales : valeur de retour de scanf, EOF, redirections < et >, puis FILE *, fopen, fprintf, fscanf, fgets, fclose. */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'fichiers');
if (!ch) return;

const out = (ev) => (ev.type === 'run' && ev.result ? ev.result.stdout || '' : '');
const lastCmd = (ctx) => { for (let i = ctx.history.length - 1; i >= 0; i--) if (ctx.history[i].type === 'cmd') return ctx.history[i]; return null; };

const SOMME = String.raw`#include <stdio.h>

int main(void) {
    int x, n = 0;
    long somme = 0;
    while (scanf("%d", &x) == 1) {
        somme += x;
        n++;
    }
    if (n == 0) {
        printf("aucun nombre\n");
        return 1;
    }
    printf("%d nombres, somme = %ld, moyenne = %.2f\n", n, somme, (double)somme / n);
    return 0;
}
`;

const CARRES = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    FILE *f = fopen("carres.txt", "w");
    if (f == NULL) {
        perror("carres.txt");
        return EXIT_FAILURE;
    }
    for (int i = 1; i <= 5; i++)
        fprintf(f, "%d %d\n", i, i * i);
    fclose(f);

    f = fopen("carres.txt", "r");
    if (f == NULL) {
        perror("carres.txt");
        return EXIT_FAILURE;
    }
    int n, c, total = 0;
    while (fscanf(f, "%d %d", &n, &c) == 2)
        total += c;
    fclose(f);
    printf("somme des carres : %d\n", total);
    return EXIT_SUCCESS;
}
`;
// la même chose, sans le second fclose (pour valgrind)
const CARRES_BUG = CARRES.replace('        total += c;\n    fclose(f);\n', '        total += c;\n');

const COMPTER = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[]) {
    if (argc != 2) {
        fprintf(stderr, "Usage: %s <fichier>\n", argv[0]);
        return EXIT_FAILURE;
    }
    FILE *f = fopen(argv[1], "r");
    if (f == NULL) {
        perror(argv[1]);
        return EXIT_FAILURE;
    }
    int c, lignes = 0, mots = 0, car = 0, dans_mot = 0;
    while ((c = fgetc(f)) != EOF) {
        car++;
        if (c == '\n')
            lignes++;
        if (c == ' ' || c == '\t' || c == '\n')
            dans_mot = 0;
        else if (!dans_mot) {
            dans_mot = 1;
            mots++;
        }
    }
    fclose(f);
    printf("%d lignes, %d mots, %d caracteres\n", lignes, mots, car);
    return EXIT_SUCCESS;
}
`;

const MAJ = String.raw`#include <stdio.h>

int main(void) {
    int c, lignes = 0;
    while ((c = getchar()) != EOF) {
        if (c >= 'a' && c <= 'z')
            c = c - 'a' + 'A';
        putchar(c);
        if (c == '\n')
            lignes++;
    }
    printf("-- %d lignes\n", lignes);
    return 0;
}
`;

ch.intro = `Chapitre **bonus** : les fichiers (\`fopen\`…) n'apparaissent ni dans le cours ni dans les annales. Mais deux choses servent partout, y compris à l'examen : la **valeur de retour de scanf** (pour lire « jusqu'à la fin ») et les **redirections** \`< fichier\` et \`> fichier\` du terminal, déjà croisées au chapitre 6. La seconde partie montre comment un programme lit et écrit lui-même des fichiers, avec un \`FILE *\`.`;

ch.items = [
  {
    id: 'io-eof-lesson', type: 'lesson', title: 'Lire jusqu\'à la fin : valeur de retour de scanf, EOF et redirections', skills: ['files.io', 'fn.scanf'],
    body: `## scanf renvoie quelque chose

Jusqu'ici, on ignorait ce que renvoie \`scanf\`. C'est pourtant une information précieuse : le **nombre de variables remplies**.

| Ce que l'utilisateur tape | \`scanf("%d %d", &a, &b)\` renvoie |
|---|---|
| \`3 4\` | **2** : a et b sont remplis |
| \`3 abc\` | **1** : a = 3, puis \`abc\` n'est pas un entier ; b n'est pas touché, et \`abc\` **reste** dans l'entrée |
| \`abc\` | **0** : rien n'a pu être lu |
| (fin de l'entrée) | **\`EOF\`** (une constante de stdio.h qui vaut **-1**) : il n'y a plus rien à lire |

D'où la boucle classique « lire des nombres tant qu'il y en a » :

\`\`\`c
while (scanf("%d", &x) == 1) {   /* tant qu'un entier a bien été lu */
    ...
}
\`\`\`

> [!attention]
> Teste \`== 1\` (le nombre de variables attendues), pas \`!= EOF\` : si l'utilisateur tape un mot, scanf renvoie 0 sans rien consommer, et la boucle \`!= EOF\` tourne **à l'infini** sur le même mot.

## La fin de l'entrée

- Au clavier, on signale « c'est fini » avec **Ctrl+D** (en début de ligne), sous Linux et macOS.
- Quand l'entrée vient d'un fichier, la fin du fichier est la fin de l'entrée.

## getchar : caractère par caractère

\`getchar()\` lit **un** caractère et renvoie son code, ou \`EOF\` à la fin. Le résultat se range dans un **int**, pas un char : il faut pouvoir distinguer les 256 caractères possibles **et** EOF.

\`\`\`c
int c;                                /* int, pas char ! */
while ((c = getchar()) != EOF) {      /* lire, ranger dans c, puis comparer */
    putchar(c);                       /* recopie le caractère */
}
\`\`\`

## Les redirections du terminal

Le terminal (pas le programme !) peut brancher l'entrée ou la sortie d'un programme sur un fichier :

| Commande | Effet |
|---|---|
| \`./somme < nombres.txt\` | l'entrée (ce que lit scanf) vient du fichier, au lieu du clavier |
| \`./somme > resultat.txt\` | la sortie (ce qu'écrit printf) va dans le fichier (créé, ou **écrasé**), au lieu de l'écran |
| \`./somme < nombres.txt > resultat.txt\` | les deux à la fois |

Le programme ne sait même pas qu'il lit un fichier : pour lui, c'est toujours l'« entrée standard » (\`stdin\`). Les messages d'erreur, eux, s'écrivent sur la **sortie d'erreur** (\`stderr\`) avec \`fprintf(stderr, …)\` ou \`perror\` : ils restent à l'écran même avec \`>\`.`,
    after: `> [!retenir]
> \`scanf\` renvoie le nombre de variables remplies, ou \`EOF\` (-1) à la fin de l'entrée : \`while (scanf("%d", &x) == 1)\`. \`getchar\` renvoie un **int** (un caractère ou EOF). Ctrl+D termine l'entrée au clavier ; \`< fichier\` et \`> fichier\` branchent l'entrée et la sortie sur des fichiers.`,
    tryCode: SOMME
  },
  {
    id: 'io-predict-scanf', type: 'predict', title: 'Prédire : ce que renvoie scanf', skills: ['files.io', 'fn.scanf'],
    q: 'L\'utilisateur tape `12 abc` puis Entrée, puis la fin de l\'entrée (Ctrl+D). Qu\'affiche le programme ?',
    stdin: '12 abc\n',
    code: String.raw`#include <stdio.h>

int main(void) {
    int a = 0, b = 0;
    int r = scanf("%d %d", &a, &b);
    printf("r = %d, a = %d, b = %d\n", r, a, b);
    r = scanf("%d", &a);
    printf("r = %d, a = %d\n", r, a);
    char mot[20];
    r = scanf("%19s", mot);
    printf("r = %d, mot = %s\n", r, mot);
    r = scanf("%d", &a);
    printf("r = %d\n", r);
    return 0;
}
`,
    rows: 4,
    expl: 'Premier scanf : `12` va dans a, puis `abc` n\'est pas un entier : il s\'arrête, **1** variable remplie (b garde 0). Deuxième scanf : `abc` est toujours là, toujours pas un entier : **0**, a garde 12. Troisième : `%19s` lit un mot, `abc` : **1**. Quatrième : il ne reste que le saut de ligne, puis la fin de l\'entrée : **EOF**, c\'est-à-dire **-1**.'
  },
  {
    id: 'io-qcm-loop', type: 'qcm', title: 'La boucle de lecture qui ne s\'arrête jamais', skills: ['files.io', 'fn.scanf', 'loops.for'],
    q: 'On lance ce programme et on tape `5 7 x 2`, puis Entrée. Que se passe-t-il ?',
    code: String.raw`int x, somme = 0;
while (scanf("%d", &x) != EOF) {
    somme += x;
}
printf("%d\n", somme);
`,
    choices: [
      { t: 'Le programme boucle à l\'infini', ok: true, why: 'Après 5 et 7, scanf tombe sur `x` : il renvoie **0** (et pas EOF), sans consommer le `x`. Au tour suivant, il retombe sur le même `x`… indéfiniment, en ajoutant à chaque fois l\'ancienne valeur de x. Avec `while (scanf("%d", &x) == 1)`, la boucle s\'arrête proprement au `x`.' },
      { t: 'Il affiche 14 (5 + 7 + 2, le x est ignoré)', why: 'scanf ne « saute » pas ce qu\'il ne sait pas lire : le `x` reste dans l\'entrée, et le `2` n\'est jamais atteint.' },
      { t: 'Il affiche 12 (5 + 7), puis s\'arrête', why: 'Il s\'arrêterait seulement si la condition était `== 1`. Ici, 0 est bien différent de EOF (-1) : la boucle continue.' },
      { t: 'Il attend que l\'utilisateur tape Ctrl+D, puis affiche 12', why: 'Il n\'attend rien : le `x` est déjà là, et scanf le refuse à chaque tour, sans fin.' }
    ]
  },
  {
    id: 'io-shell-redir', type: 'shell', title: 'Le terminal : Ctrl+D et les redirections < et >', skills: ['files.io', 'env.run'],
    files: { 'somme.c': SOMME, 'nombres.txt': '12\n8\n15\n10\n17\n', 'vide.txt': '' }, edit: 'somme.c', noRunButton: true,
    q: `Le programme \`somme.c\` lit des entiers jusqu'à la fin de l'entrée, puis affiche leur nombre, leur somme et leur moyenne. Le dossier contient aussi \`nombres.txt\` (cinq nombres, un par ligne) et \`vide.txt\` (un fichier vide).`,
    goals: [
      { id: 'c', text: 'Compile : `gcc -Wall -Wextra somme.c -o somme`', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'somme' },
      { id: 'k', after: 'c', text: 'Lance `./somme`, tape quelques nombres (sur une ou plusieurs lignes), puis termine l\'entrée avec **Ctrl+D**.', check: (ev, ctx) => / nombres, somme = /.test(out(ev)) && !/</.test((lastCmd(ctx) || {}).line || ''),
        expl: 'Tant que tu tapes des nombres, scanf renvoie 1 et la boucle continue. Ctrl+D signale la fin : scanf renvoie EOF, la boucle s\'arrête.' },
      { id: 'r', after: 'k', text: 'Fais lire le fichier au programme : `./somme < nombres.txt`', check: (ev) => /5 nombres, somme = 62, moyenne = 12\.40/.test(out(ev)),
        expl: 'Le même programme, sans aucune modification : son entrée vient maintenant du fichier. La fin du fichier joue le rôle du Ctrl+D.' },
      { id: 'o', after: 'r', text: 'Envoie aussi la sortie dans un fichier : `./somme < nombres.txt > resultat.txt`, puis affiche ce fichier avec `cat resultat.txt`.', check: (ev, ctx, ws) => ev.type === 'cmd' && ev.name === 'cat' && ws.fs.get('resultat.txt') && /somme = 62/.test(ws.fs.get('resultat.txt').text),
        expl: 'Avec `>`, rien ne s\'affiche à l\'écran : printf écrit dans resultat.txt (créé, ou écrasé s\'il existait).' },
      { id: 'v', after: 'o', text: 'Dernier cas : `./somme < vide.txt`, puis `echo $?` pour voir le code de retour.', check: (ev, ctx) => ev.type === 'echo' && ev.text === '1' && ctx.history.some((e) => /aucun nombre/.test(out(e))),
        expl: 'Le premier scanf renvoie déjà EOF : n = 0, le programme le signale et renvoie 1 (un échec), ce que montre `echo $?`.' }
    ],
    after: `> [!retenir]
> Un programme qui lit « jusqu'à la fin » marche aussi bien au clavier (Ctrl+D) qu'avec \`< fichier\`. C'est pratique pour tester : on écrit les entrées une fois pour toutes dans un fichier.`
  },
  {
    id: 'io-qcm-getchar', type: 'qcm', title: 'Pourquoi int c et pas char c ?', skills: ['files.io', 'str.char'],
    q: 'Dans `while ((c = getchar()) != EOF)`, pourquoi déclare-t-on `int c` plutôt que `char c` ?',
    choices: [
      { t: 'getchar peut renvoyer 257 valeurs différentes (les 256 octets possibles, plus EOF) : un char n\'en contient que 256', ok: true, why: 'Avec `char c`, EOF (-1) serait confondu avec l\'octet 255 (ou, si char est non signé, ne serait jamais égal à EOF : boucle infinie).' },
      { t: 'Parce que les caractères accentués ne tiennent pas dans un char', why: 'Un char contient un octet ; un caractère accentué en UTF-8 en occupe plusieurs, et getchar les lit un par un. Ce n\'est pas la raison du `int`.' },
      { t: 'Par habitude : char c marcherait tout aussi bien', why: 'Non : c\'est un vrai bug classique, il faut distinguer EOF de tous les caractères.' },
      { t: 'Parce que putchar n\'accepte qu\'un int', why: 'putchar accepte bien un int, mais on pourrait lui passer un char (converti automatiquement). La vraie raison est EOF.' }
    ]
  },
  {
    id: 'io-code-maj', type: 'code', title: 'Un filtre : tout en majuscules', skills: ['files.io', 'str.char', 'loops.for'],
    q: `Écris un programme qui recopie **tout** ce qu'il lit (avec \`getchar\`, jusqu'à EOF) en mettant les lettres minuscules non accentuées en majuscules, puis affiche à la fin \`-- N lignes\` (N = nombre de sauts de ligne lus). Ce genre de programme s'appelle un **filtre** : on l'utilise avec des redirections (\`./maj < texte.txt > TEXTE.txt\`).`,
    example: '$ ./maj\nBonjour, le C !\nBONJOUR, LE C !\nfin\nFIN\n(Ctrl+D)\n-- 2 lignes',
    file: 'maj.c',
    starter: '#include <stdio.h>\n\nint main(void) {\n    \n    return 0;\n}\n',
    tests: [
      { name: 'deux lignes', stdin: 'Bonjour, le C !\nfin\n', out: 'BONJOUR, LE C !\nFIN\n-- 2 lignes\n' },
      { name: 'entrée vide', stdin: '', out: '-- 0 lignes\n' },
      { name: 'chiffres et ponctuation inchangés', stdin: 'x = 3 * y;\n\nzZ9\n', out: 'X = 3 * Y;\n\nZZ9\n-- 3 lignes\n' },
      { name: 'dernière ligne sans saut de ligne', stdin: 'abc\ndef', out: 'ABC\nDEF-- 1 lignes\n' }
    ],
    must: [['\\bgetchar\\s*\\(', 'Lis l\'entrée avec `getchar()`.'],
      ['(?<![\\s\\S])(?![\\s\\S]*\\bchar\\s+(\\w+)\\s*=\\s*getchar)(?![\\s\\S]*\\bchar\\s+(\\w+)\\b[\\s\\S]*\\b\\2\\s*=\\s*getchar)', 'Range le résultat de getchar dans un `int`, pas dans un `char` : sinon EOF peut être confondu avec un vrai caractère.']],
    noWarnings: true,
    hints: ['La boucle : `int c; while ((c = getchar()) != EOF) { … }`. Les parenthèses autour de `c = getchar()` sont indispensables : `!=` est prioritaire sur `=`.', 'Dans la boucle : si `c` est entre `\'a\'` et `\'z\'`, `c = c - \'a\' + \'A\';` ; puis `putchar(c);` ; et si `c == \'\\n\'`, on compte une ligne.', 'Après la boucle : `printf("-- %d lignes\\n", lignes);`'],
    solution: MAJ,
    solExpl: '`(c = getchar()) != EOF` lit un caractère, le range dans c, puis compare. Sans les parenthèses, `c = getchar() != EOF` rangerait dans c le **résultat de la comparaison** (0 ou 1). Remarque le dernier test : une dernière ligne sans `\\n` n\'est pas comptée (c\'est aussi ce que fait la commande `wc -l`).'
  },
  {
    id: 'io-file-lesson', type: 'lesson', title: 'Lire et écrire un fichier : FILE *, fopen, fprintf, fscanf, fclose', skills: ['files.io'],
    body: `Les redirections, c'est le terminal qui les fait. Mais un programme peut aussi ouvrir **lui-même** des fichiers (plusieurs à la fois, en lecture ou en écriture). Tout passe par un pointeur \`FILE *\` (défini dans stdio.h) :

| Fonction | Rôle |
|---|---|
| \`FILE *f = fopen("nom.txt", "r");\` | ouvre un fichier ; renvoie **NULL** en cas d'échec (fichier absent, droits…) |
| \`fprintf(f, "%d\\n", x);\` | comme printf, mais dans le fichier |
| \`fscanf(f, "%d", &x);\` | comme scanf, mais depuis le fichier (renvoie aussi le nombre de variables remplies, ou EOF) |
| \`fgets(ligne, taille, f);\` | lit une ligne (au plus taille − 1 caractères) ; renvoie NULL à la fin |
| \`fgetc(f)\` / \`fputc(c, f)\` | un caractère (comme getchar / putchar) |
| \`fclose(f);\` | ferme le fichier (et écrit ce qui reste en attente) |
| \`perror("nom.txt");\` | affiche sur stderr la raison du dernier échec : \`nom.txt: No such file or directory\` |

Les **modes** d'ouverture :

| Mode | Si le fichier existe | S'il n'existe pas |
|---|---|---|
| \`"r"\` (*read*) | lecture depuis le début | **échec** : NULL |
| \`"w"\` (*write*) | il est **vidé**, puis on écrit | il est créé |
| \`"a"\` (*append*) | on écrit **à la fin** | il est créé |

\`stdin\`, \`stdout\` et \`stderr\` sont eux-mêmes des \`FILE *\` déjà ouverts : \`printf(…)\` revient à \`fprintf(stdout, …)\`.

> [!attention]
> Comme pour malloc : **toujours** tester le retour de fopen, et **toujours** fermer avec fclose. fopen alloue sur le tas une structure FILE de 472 octets : un fichier jamais fermé apparaît dans valgrind en « still reachable: 472 bytes in 1 blocks ».

Le programme \`carres.c\`, ligne par ligne :`,
    annot: [
      { code: '#include <stdio.h>', expl: 'FILE, fopen, fprintf, fscanf, fclose, perror : tout est dans stdio.h.' },
      { code: '#include <stdlib.h>', expl: 'Pour EXIT_FAILURE et EXIT_SUCCESS.' },
      { code: '' },
      { code: 'int main(void) {' },
      { code: '    FILE *f = fopen("carres.txt", "w");', expl: 'Ouvre (ou crée) carres.txt **en écriture**. S\'il existait, il est vidé.',
        words: [['FILE *', 'un pointeur vers la structure qui décrit le fichier ouvert (position, tampon…). On ne regarde jamais dedans : on la passe aux fonctions.'], ['"w"', 'le mode : écriture.']] },
      { code: '    if (f == NULL) {', expl: 'fopen peut échouer (dossier protégé, disque plein, nom invalide…).' },
      { code: '        perror("carres.txt");', expl: 'Affiche le nom donné, puis la raison de l\'échec, sur la sortie d\'erreur.' },
      { code: '        return EXIT_FAILURE;' },
      { code: '    }' },
      { code: '    for (int i = 1; i <= 5; i++)' },
      { code: '        fprintf(f, "%d %d\\n", i, i * i);', expl: 'Comme printf, avec en premier argument le fichier. Le fichier contiendra `1 1`, `2 4`, `3 9`, `4 16`, `5 25`, une paire par ligne.' },
      { code: '    fclose(f);', expl: 'Ferme le fichier : ce qui était encore en attente dans le tampon est écrit, et la structure FILE est libérée.' },
      { code: '' },
      { code: '    f = fopen("carres.txt", "r");', expl: 'On rouvre le même fichier, en **lecture** cette fois. La variable f est réutilisée (l\'ancien FILE a été fermé).' },
      { code: '    if (f == NULL) {' },
      { code: '        perror("carres.txt");' },
      { code: '        return EXIT_FAILURE;' },
      { code: '    }' },
      { code: '    int n, c, total = 0;' },
      { code: '    while (fscanf(f, "%d %d", &n, &c) == 2)', expl: 'Lit les paires une à une. fscanf renvoie 2 tant qu\'il remplit les deux variables, puis EOF à la fin du fichier.' },
      { code: '        total += c;', expl: '1 + 4 + 9 + 16 + 25.' },
      { code: '    fclose(f);', expl: 'Sans ce fclose, valgrind signalerait 472 octets « still reachable ».' },
      { code: '    printf("somme des carres : %d\\n", total);', expl: 'Affiche `somme des carres : 55`.' },
      { code: '    return EXIT_SUCCESS;' },
      { code: '}' }
    ],
    after: `> [!retenir]
> \`FILE *f = fopen(nom, mode)\` → tester NULL (et \`perror\`) → \`fprintf\` / \`fscanf\` / \`fgets\` → \`fclose(f)\`. \`"w"\` vide le fichier, \`"a"\` écrit à la fin, \`"r"\` échoue si le fichier n'existe pas.`,
    tryCode: CARRES
  },
  {
    id: 'io-qcm-modes', type: 'qcm', title: 'Les modes de fopen', skills: ['files.io'],
    q: 'Le fichier `journal.txt` contient déjà 100 lignes. Un programme fait `FILE *f = fopen("journal.txt", "w");`, écrit une ligne avec fprintf, puis ferme le fichier. Que contient journal.txt ensuite ?',
    choices: [
      { t: 'Une seule ligne : la nouvelle', ok: true, why: 'Le mode `"w"` **vide** le fichier à l\'ouverture. Pour ajouter à la fin sans rien effacer, c\'est le mode `"a"` (*append*).' },
      { t: 'Les 100 lignes, puis la nouvelle', why: 'Ce serait le cas avec `"a"`.' },
      { t: 'La nouvelle ligne, puis les 100 anciennes', why: 'Aucun mode de fopen n\'insère au début.' },
      { t: 'Rien : fopen renvoie NULL car le fichier existe déjà', why: '`"w"` accepte un fichier existant (il le vide). C\'est `"r"` qui échoue… quand le fichier n\'existe **pas**.' }
    ]
  },
  {
    id: 'io-lines-ecrire', type: 'lines', title: 'Écrire, ligne par ligne : enregistrer des notes dans un fichier', skills: ['files.io'],
    intro: 'Le programme doit écrire les notes du tableau dans le fichier `notes.txt`, une par ligne. Le début (le tableau) et la fin (le message) sont fournis.',
    pre: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int notes[] = {12, 8, 15, 10};
    int n = 4;
`,
    post: String.raw`    printf("%d notes enregistrees dans notes.txt\n", n);
    return EXIT_SUCCESS;
}
`,
    steps: [
      { ask: 'Ligne 1 : déclare `f`, un pointeur de fichier, et ouvre `notes.txt` en **écriture**.', indent: '    ', expect: ['FILE *f = fopen("notes.txt", "w");', 'FILE* f = fopen("notes.txt", "w");', 'FILE *f = fopen("notes.txt", "a");'], show: 'FILE *f = fopen("notes.txt", "w");',
        mistakes: [['"r"', '`"r"` ouvre en **lecture** : on veut écrire.'], ['^FILE\\s+f\\b', 'fopen renvoie un **pointeur** : `FILE *f`.'], ['fopen\\s*\\(\\s*notes', 'Le nom du fichier est une chaîne : entre guillemets, `"notes.txt"`.'], ["'w'", 'Le mode est une **chaîne** : `"w"` avec des guillemets doubles.']],
        expl: '`"w"` crée le fichier, ou le vide s\'il existe déjà.' },
      { ask: 'Ligne 2 : teste l\'échec de l\'ouverture (ouvre l\'accolade).', indent: '    ', expect: ['if (f == NULL) {', 'if (NULL == f) {', 'if (!f) {'], mistakes: [['f\\s*=\\s*NULL', '`=` affecte ! Pour comparer : `==`.']] },
      { ask: 'Ligne 3 : affiche la raison de l\'échec avec `perror`, en lui donnant le nom du fichier.', indent: '        ', expect: ['perror("notes.txt");'], mistakes: [['printf', 'perror fait mieux que printf : il ajoute la **raison** de l\'échec (« Permission denied »…), et écrit sur la sortie d\'erreur.']],
        expl: 'Par exemple : `notes.txt: Permission denied`.' },
      { ask: 'Ligne 4 : quitte main avec le code d\'échec de stdlib.h.', indent: '        ', expect: ['return EXIT_FAILURE;', 'return 1;'], show: 'return EXIT_FAILURE;' },
      { ask: 'Ligne 5 : ferme le if.', indent: '    ', expect: ['}'] },
      { ask: 'Ligne 6 : une boucle `for` sur les indices `i` de 0 à n − 1 (ouvre l\'accolade).', indent: '    ', expect: ['for (int i = 0; i < n; i++) {', 'for (int i = 0; i < n; ++i) {', 'for (int i = 0; i <= n - 1; i++) {'], show: 'for (int i = 0; i < n; i++) {',
        mistakes: [['i\\s*<=\\s*n\\s*;', '`i <= n` irait une case trop loin : les indices vont de 0 à n − 1.']] },
      { ask: 'Ligne 7 : écris la note `notes[i]` dans le fichier, suivie d\'un saut de ligne.', indent: '        ', expect: ['fprintf(f, "%d\\n", notes[i]);'],
        mistakes: [['^printf', 'printf écrirait à l\'écran : c\'est `fprintf`, avec le fichier en premier argument.'], ['fprintf\\s*\\(\\s*"', 'Le premier argument de fprintf est le fichier : `fprintf(f, "%d\\n", notes[i]);`.']],
        expl: 'fprintf = printf + un premier argument : le fichier où écrire.' },
      { ask: 'Ligne 8 : ferme la boucle.', indent: '    ', expect: ['}'] },
      { ask: 'Ligne 9 : ferme le fichier.', indent: '    ', expect: ['fclose(f);'], mistakes: [['free\\s*\\(', 'Un fichier se ferme avec `fclose` (qui libère aussi la structure FILE) : jamais `free`.']],
        expl: 'fclose écrit ce qui reste dans le tampon et libère la structure FILE (472 octets).' }
    ],
    final: 'Le fichier `notes.txt` contient maintenant `12`, `8`, `15` et `10`, une note par ligne. Dans le terminal, `cat notes.txt` l\'afficherait.'
  },
  {
    id: 'io-shell-fichier', type: 'shell', title: 'Le terminal : un fichier jamais fermé (valgrind)', skills: ['files.io', 'alloc.errors'],
    files: { 'carres.c': CARRES_BUG }, edit: 'carres.c', noRunButton: true,
    q: `\`carres.c\` écrit les carrés de 1 à 5 dans \`carres.txt\`, puis relit ce fichier pour en faire la somme. Il marche… mais il oublie quelque chose.`,
    goals: [
      { id: 'c', text: 'Compile (`gcc -Wall -Wextra -g carres.c -o carres`), lance `./carres`, puis regarde le fichier créé : `ls`, puis `cat carres.txt`.', check: (ev, ctx, ws) => ev.type === 'cmd' && ev.name === 'cat' && ev.args.includes('carres.txt') && ws.fs.has('carres.txt'),
        expl: 'Le programme a créé carres.txt (`ls` le montre), avec une paire `i i*i` par ligne.' },
      { id: 'v', after: 'c', text: 'Lance `valgrind ./carres`. Que dit le LEAK SUMMARY ?', check: (ev) => ev.type === 'run' && ev.valgrind && ev.result && ev.result.leaks && ev.result.leaks.blocks.some((b) => b.cat === 'reachable' && b.size === 472),
        expl: '« still reachable: 472 bytes in 1 blocks » : la structure FILE du second fopen n\'a jamais été libérée. *Still reachable* : le programme avait encore son adresse (dans f) à la fin, mais ne l\'a jamais rendue.' },
      { id: 'f', after: 'v', text: 'Corrige carres.c, recompile, et relance `valgrind ./carres` jusqu\'à « All heap blocks were freed ».', check: (ev) => ev.type === 'run' && ev.valgrind && ev.vgErrors === 0 && ev.result && ev.result.leaks && ev.result.leaks.inUseBlocks === 0 && /55/.test(out(ev)),
        expl: 'Il manquait `fclose(f);` après la boucle de lecture. Chaque fopen doit avoir son fclose, comme chaque malloc son free.' }
    ],
    after: `> [!retenir]
> fopen alloue, fclose libère : un fichier non fermé est une fuite (« still reachable: 472 bytes »), et en écriture, des données peuvent rester dans le tampon sans jamais arriver dans le fichier.`
  },
  {
    id: 'io-code-compter', type: 'code', title: 'Compter les lignes, les mots et les caractères d\'un fichier', skills: ['files.io', 'str.argv'],
    q: `Écris \`compter.c\` : le nom du fichier est donné en argument (\`./compter texte.txt\`). Le programme affiche \`L lignes, M mots, C caracteres\`, où :
- C est le nombre total de caractères lus (sauts de ligne compris) ;
- L le nombre de \`'\\n'\` ;
- M le nombre de mots : un mot est une suite de caractères qui ne sont ni des espaces \`' '\`, ni des tabulations \`'\\t'\`, ni des sauts de ligne.

Erreurs : sans argument (ou avec trop d'arguments), afficher sur **stderr** \`Usage: ./compter <fichier>\` et renvoyer \`EXIT_FAILURE\` ; si le fichier ne s'ouvre pas, utiliser \`perror\` et renvoyer \`EXIT_FAILURE\`.`,
    example: '$ ./compter texte.txt\n2 lignes, 10 mots, 51 caracteres\n$ ./compter absent.txt\nabsent.txt: No such file or directory',
    file: 'compter.c',
    run: './compter texte.txt',
    files: { 'texte.txt': 'Le C, langage compile.\n\tUn  mot   apres l autre\nfin' },
    starter: '#include <stdio.h>\n#include <stdlib.h>\n\nint main(int argc, char *argv[]) {\n    \n    return EXIT_SUCCESS;\n}\n',
    tests: [
      { name: 'un texte', args: ['texte.txt'], files: { 'texte.txt': 'Le C, langage compile.\n\tUn  mot   apres l autre\nfin' }, out: '2 lignes, 10 mots, 51 caracteres\n', code: 0 },
      { name: 'fichier vide', args: ['vide.txt'], files: { 'vide.txt': '' }, out: '0 lignes, 0 mots, 0 caracteres\n', code: 0 },
      { name: 'espaces seulement', args: ['blanc.txt'], files: { 'blanc.txt': '   \n\t\n  \n' }, out: '3 lignes, 0 mots, 9 caracteres\n', code: 0 },
      { name: 'fichier absent', args: ['absent.txt'], out: '', code: 1 },
      { name: 'sans argument', args: [], out: '', code: 1 }
    ],
    must: [['\\bfclose\\s*\\(', 'Pense à fermer le fichier avec `fclose`.'], ['\\bperror\\s*\\(', 'Utilise `perror` quand fopen échoue.']],
    mem: true,
    noWarnings: true,
    hints: ['Commence par vérifier `argc != 2`, puis `FILE *f = fopen(argv[1], "r");` et le test de NULL.', 'Lis caractère par caractère : `int c; while ((c = fgetc(f)) != EOF) { … }`.', 'Pour les mots, garde une variable `dans_mot` (0 ou 1) : un mot **commence** quand on lit un caractère qui n\'est pas un blanc alors que `dans_mot` vaut 0. Un blanc remet `dans_mot` à 0.'],
    solution: COMPTER,
    solExpl: 'Le compte des mots repose sur l\'**état** `dans_mot` : on ne compte un mot qu\'à la transition « blanc → non-blanc ». C\'est la méthode de la commande Unix `wc` (*word count*). Les tests passent sous valgrind : le fclose rend bien les 472 octets du FILE.'
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.fichiers = `## Lire jusqu'à la fin

\`scanf\` renvoie le nombre de variables remplies (0 si l'entrée ne correspond pas, et ce qui ne correspond pas **reste** dans l'entrée), ou \`EOF\` (-1) à la fin de l'entrée.

\`\`\`c
/* == 1 et pas != EOF : un mot ferait boucler à l'infini */
while (scanf("%d", &x) == 1) { … }

int c;      /* int : 256 caractères + EOF */
while ((c = getchar()) != EOF) putchar(c);
\`\`\`

Fin de l'entrée au clavier : **Ctrl+D** (en début de ligne).

## Redirections (faites par le terminal)

| Commande ou fonction | Effet |
|---|---|
| \`./prog < in.txt\` | stdin vient du fichier |
| \`./prog > out.txt\` | stdout va dans le fichier (créé ou écrasé) |
| \`fprintf(stderr, …)\`, \`perror\` | sortie d'erreur : reste à l'écran |

## Fichiers

\`\`\`c
/* modes : "r" lire, "w" vider puis écrire, "a" ajouter à la fin */
FILE *f = fopen("nom.txt", "r");
if (f == NULL) {
    perror("nom.txt");            /* nom.txt: No such file or directory */
    return EXIT_FAILURE;
}
fprintf(f, "%d\\n", x);            /* écrire (ouvert en "w" ou "a") */
fscanf(f, "%d", &x);              /* lire : nombre lu ou EOF */
fgets(ligne, sizeof(ligne), f);   /* une ligne ; NULL à la fin */
c = fgetc(f);                     /* un caractère ; EOF à la fin */
fclose(f);                        /* toujours (sinon 472 octets non libérés) */
\`\`\``;

})(typeof globalThis !== 'undefined' ? globalThis : this);
