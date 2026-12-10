/* Révisions C : chapitre 12 — Fichiers et arguments de main
   (suite de la note du TP sur argc/argv ; redirections ; FILE *, fopen, fprintf, fscanf, fgets, fclose). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'fichiers');

const NOTES = 'Ada 15\nBob 9\nZoe 18\nLinus 12\n';
const POEME = 'Le C est un langage\nde bas niveau\n\net il est rapide\n';

ch.intro = `Un programme reçoit des informations de trois façons : les **arguments** de la ligne de commande (\`./prog fichier.txt 10\`), l'**entrée standard** (le clavier, ou un fichier avec \`< fichier\`), et les **fichiers** qu'il ouvre lui-même avec \`fopen\`. Ce chapitre complète la note du TP sur \`argc\`/\`argv\` (vue au chapitre 6) et présente la lecture et l'écriture de fichiers texte.`;

ch.items = [
  {
    id: 'argv-detail', type: 'lesson', title: 'argc, argv et le code de retour', skills: ['files.argv'],
    body: `\`int main(int argc, char *argv[])\` : \`argc\` est le nombre de mots de la ligne de commande (nom du programme compris), \`argv\` un tableau de \`argc\` chaînes (suivi d'un pointeur NULL : \`argv[argc] == NULL\`).

\`\`\`
$ ./somme 3 40 -2
argc = 4      argv[0] = "./somme"   argv[1] = "3"   argv[2] = "40"   argv[3] = "-2"
\`\`\`

## Convertir un argument en nombre

Les arguments sont **toujours des chaînes**. Pour obtenir un nombre :

| Fonction (\`<stdlib.h>\`) | Exemple | Remarque |
|---|---|---|
| \`atoi(s)\` | \`atoi("40")\` → 40 | renvoie 0 si ce n'est pas un nombre : impossible de distinguer une erreur de "0" |
| \`strtol(s, &fin, 10)\` | \`strtol("40", &fin, 10)\` → 40 | \`fin\` pointe sur le premier caractère non converti : la conversion est complète si \`*fin == '\\0'\` |
| \`atof(s)\`, \`strtod(s, &fin)\` | \`atof("2.5")\` → 2.5 | pour les réels |

\`\`\`c
char *fin;
long n = strtol(argv[1], &fin, 10);
if (*fin != '\\0' || fin == argv[1]) {      /* "12abc" ou "" : pas un nombre valide */
    fprintf(stderr, "%s n'est pas un entier\\n", argv[1]);
    return EXIT_FAILURE;
}
\`\`\`

## Le code de retour

La valeur renvoyée par \`main\` (ou passée à \`exit(…)\`, n'importe où dans le programme) est le **code de retour**, lu par le shell avec \`echo $?\` : 0 (\`EXIT_SUCCESS\`) si tout s'est bien passé, autre chose (\`EXIT_FAILURE\` = 1) en cas d'erreur. Les scripts (bash, Makefile) s'en servent pour savoir si une commande a réussi.

> [!retenir]
> Toujours vérifier \`argc\` **avant** d'accéder à \`argv[i]\`, et afficher un message d'usage (\`Usage: %s <fichier>\`, avec \`argv[0]\`) sur la **sortie d'erreur** (\`stderr\`), puis renvoyer \`EXIT_FAILURE\`.`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    printf("argc = %d\n", argc);
    for (int i = 0; i < argc; i++) {
        printf("argv[%d] = \"%s\"\n", i, argv[i]);
    }
    if (argc > 1) {
        char *fin;
        long n = strtol(argv[1], &fin, 10);
        printf("strtol : %ld, reste : \"%s\"\n", n, fin);
    }
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'argv-predict', type: 'predict', title: 'Prédire : parcourir les arguments', skills: ['files.argv', 'str.basics'],
    args: ['un', '22', 'trois', '-4'],
    code: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(int argc, char *argv[])
{
    printf("%d\n", argc);
    int somme = 0;
    for (int i = 1; i < argc; i++) {
        somme += atoi(argv[i]);
    }
    printf("%d\n", somme);
    for (int i = argc - 1; i > 0; i--) {
        printf("%c", argv[i][0]);
    }
    printf("\n%zu %s\n", strlen(argv[0]), argv[argc - 2]);
    return 0;
}
`,
    rows: 4,
    expl: '4 arguments + le nom du programme : `argc` = 5. `atoi("un")` et `atoi("trois")` valent 0 (pas un nombre), donc la somme est 22 + (−4) = 18. La boucle à l\'envers affiche la première lettre de chaque argument, du dernier au premier : `-t2u`. Enfin `argv[0]` = `"./main"` (6 caractères) et `argv[argc - 2]` = `argv[3]` = `trois`.'
  },
  {
    id: 'argv-code-somme', type: 'code', title: 'La somme des arguments', skills: ['files.argv', 'loops.for'],
    q: `Écris un programme \`somme\` qui affiche la somme de tous ses arguments (des entiers) : \`./somme 3 40 -2\` affiche \`41\`.

- Sans argument, il affiche \`Usage: ./somme <entier>...\` sur la **sortie d'erreur** (\`fprintf(stderr, …)\` avec \`argv[0]\`) et renvoie \`EXIT_FAILURE\`.
- Si un argument n'est pas un entier valide (utilise \`strtol\`), il affiche \`Erreur : <argument> n'est pas un entier\` sur la sortie d'erreur et renvoie \`EXIT_FAILURE\`, sans rien afficher d'autre.

Le bouton **Exécuter** lance \`./somme 3 40 -2\` ; essaie d'autres arguments dans le terminal, puis \`echo $?\`.`,
    file: 'somme.c',
    run: './somme 3 40 -2',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{

    return EXIT_SUCCESS;
}
`,
    tests: [{ name: './somme 3 40 -2', args: ['3', '40', '-2'], out: '41\n', code: 0 }, { name: './somme 7', args: ['7'], out: '7\n', code: 0 }, { name: './somme (sans argument)', args: [], out: '', code: 1 }, { name: './somme 1 2x 3', args: ['1', '2x', '3'], out: '', code: 1 }, { name: './somme 1000000 -1000000 5', args: ['1000000', '-1000000', '5'], out: '5\n', code: 0 }],
    noWarnings: true,
    must: [['stderr', 'Les messages d\'erreur vont sur la sortie d\'erreur : `fprintf(stderr, …)`.'], ['strtol', 'Utilise `strtol` pour détecter les arguments invalides.']],
    hints: ['`if (argc < 2) { fprintf(stderr, "Usage: %s <entier>...\\n", argv[0]); return EXIT_FAILURE; }`', 'Une boucle `for (int i = 1; i < argc; i++)` : `char *fin; long n = strtol(argv[i], &fin, 10);`.', 'Argument invalide si `*fin != \'\\0\'` (il reste des caractères) : message sur stderr et `return EXIT_FAILURE;`. Sinon `somme += n;`. Affiche la somme **après** la boucle (pour ne rien afficher en cas d\'erreur).'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <entier>...\n", argv[0]);
        return EXIT_FAILURE;
    }
    long somme = 0;
    for (int i = 1; i < argc; i++) {
        char *fin;
        long n = strtol(argv[i], &fin, 10);
        if (*fin != '\0' || fin == argv[i]) {
            fprintf(stderr, "Erreur : %s n'est pas un entier\n", argv[i]);
            return EXIT_FAILURE;
        }
        somme += n;
    }
    printf("%ld\n", somme);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'io-redir', type: 'lesson', title: 'Entrée, sortie, erreur et redirections', skills: ['files.io', 'files.argv'],
    body: `Tout programme démarre avec trois « fichiers » déjà ouverts, de type \`FILE *\` (\`<stdio.h>\`) :

| Nom | Par défaut | Fonctions |
|---|---|---|
| \`stdin\` (entrée standard) | le clavier | \`scanf\`, \`getchar\`, \`fgets(…, stdin)\` |
| \`stdout\` (sortie standard) | le terminal | \`printf\`, \`putchar\`, \`puts\` |
| \`stderr\` (sortie d'erreur) | le terminal | \`fprintf(stderr, …)\`, \`perror\` |

## Les redirections du shell

\`\`\`
./prog < entree.txt          stdin lit le fichier entree.txt au lieu du clavier
./prog > sortie.txt          stdout écrit dans sortie.txt (créé ou écrasé)
./prog < in.txt > out.txt    les deux
\`\`\`

Le programme n'en sait rien : il continue d'appeler \`scanf\` et \`printf\`. C'est ce que faisait \`./simple_words < simple_words.in\` (chapitre 6).

## Pourquoi stderr ?

Avec \`./prog > resultat.txt\`, seuls les affichages de \`stdout\` vont dans le fichier : les messages d'erreur écrits sur \`stderr\` restent visibles à l'écran (et ne polluent pas le résultat). D'où la règle : **résultats sur stdout, messages d'erreur et d'usage sur stderr**.

\`\`\`c
fprintf(stderr, "Erreur : fichier introuvable\\n");
perror("notes.txt");     /* affiche « notes.txt: No such file or directory » : la cause de la dernière erreur système */
\`\`\`

> [!attention]
> \`stdout\` est mis en **tampon** : quand il est redirigé vers un fichier, ce qui est « affiché » n'est réellement écrit qu'à la fin du programme (ou quand le tampon est plein). Si le programme plante avant, ces affichages sont **perdus** (on l'a vu avec « Segmentation fault » dans les tests). \`stderr\`, lui, n'a pas de tampon.`
  },
  {
    id: 'io-files', type: 'lesson', title: 'Lire et écrire un fichier : fopen, fprintf, fscanf, fgets, fclose', skills: ['files.io'],
    body: `On manipule un fichier à travers un pointeur \`FILE *\`, obtenu avec \`fopen\`.`,
    annot: [
      { code: 'FILE *f = fopen("notes.txt", "r");', expl: 'Ouvre le fichier `notes.txt` (dans le dossier courant) en **lecture**.',
        words: [['FILE *', 'Un pointeur vers une structure de la bibliothèque qui décrit le fichier ouvert (position, tampon…). On ne regarde jamais à l\'intérieur.'], ['"r"', 'Le **mode** : `"r"` lecture (le fichier doit exister), `"w"` écriture (crée le fichier ou l\'**écrase**), `"a"` ajout à la fin (*append*).']] },
      { code: 'if (f == NULL) {', expl: '`fopen` renvoie **NULL** en cas d\'échec (fichier absent, droits insuffisants…). Il faut **toujours** le tester.' },
      { code: '    perror("notes.txt");', expl: 'Affiche sur stderr le nom donné et la raison : `notes.txt: No such file or directory`.' },
      { code: '    return EXIT_FAILURE;', expl: '' },
      { code: '}', expl: '' },
      { code: 'char nom[50];  int note;', expl: '' },
      { code: 'while (fscanf(f, "%49s %d", nom, &note) == 2) {', expl: '`fscanf` = `scanf` qui lit dans un fichier. Il renvoie le nombre de valeurs lues : on continue **tant qu\'il en lit 2** (à la fin du fichier, il renvoie `EOF`).' },
      { code: '    printf("%s a %d\\n", nom, note);', expl: '' },
      { code: '}', expl: '' },
      { code: 'fclose(f);', expl: '**Ferme** le fichier : vide le tampon (pour un fichier en écriture, c\'est là que les données sont vraiment écrites) et libère la structure `FILE` (sinon : fuite, comme un malloc sans free).' }
    ],
    after: `## Les fonctions (comme pour le clavier/l'écran, avec un f devant)

| Lecture | Écriture |
|---|---|
| \`fscanf(f, "%d", &x)\` → nombre de valeurs lues, ou \`EOF\` | \`fprintf(f, "%d\\n", x)\` |
| \`fgets(ligne, taille, f)\` → \`ligne\`, ou \`NULL\` à la fin | \`fputs("texte\\n", f)\` |
| \`fgetc(f)\` → un caractère (\`int\`), ou \`EOF\` | \`fputc('a', f)\` |

\`printf(…)\` ≡ \`fprintf(stdout, …)\` et \`scanf(…)\` ≡ \`fscanf(stdin, …)\`.

## Les deux boucles de lecture à connaître

\`\`\`c
char ligne[256];
while (fgets(ligne, sizeof(ligne), f) != NULL) {   /* ligne par ligne */
    ...
}

int c;                                             /* caractère par caractère : c est un INT */
while ((c = fgetc(f)) != EOF) {
    ...
}
\`\`\`

> [!attention]
> \`while (!feof(f)) { fscanf(…); … }\` est une erreur classique : \`feof\` ne devient vrai qu'**après** une lecture qui a échoué, donc la dernière donnée est traitée deux fois. Teste le **résultat de la lecture** elle-même (voir la chasse au bug).`,
    tryCode: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    FILE *f = fopen("notes.txt", "w");
    if (f == NULL) {
        perror("notes.txt");
        return EXIT_FAILURE;
    }
    fprintf(f, "Ada 15\nBob 9\n");
    fclose(f);

    f = fopen("notes.txt", "r");
    if (f == NULL) {
        perror("notes.txt");
        return EXIT_FAILURE;
    }
    char nom[50];
    int note;
    while (fscanf(f, "%49s %d", nom, &note) == 2) {
        printf("%s a %d\n", nom, note);
    }
    fclose(f);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'io-qcm-modes', type: 'qcm', title: 'Ouvrir un fichier', skills: ['files.io'],
    q: 'Quelles affirmations sur `fopen` sont vraies ?',
    choices: [
      { t: '`fopen("log.txt", "w")` sur un fichier existant ajoute à la fin.', why: '`"w"` **vide** le fichier existant. Pour ajouter à la fin : `"a"`.' },
      { t: '`fopen("absent.txt", "r")` renvoie NULL si le fichier n\'existe pas.', ok: true, why: 'D\'où le test `if (f == NULL)` obligatoire, avant tout `fscanf`/`fgets` (sinon : Segmentation fault).' },
      { t: '`fopen("nouveau.txt", "w")` crée le fichier s\'il n\'existe pas.', ok: true, why: '`"w"` et `"a"` créent le fichier au besoin.' },
      { t: 'Oublier `fclose` n\'a aucune conséquence.', why: 'Le système ferme les fichiers à la fin du programme, mais en attendant les données écrites peuvent rester dans le tampon (perdues si le programme plante), et le nombre de fichiers ouverts simultanément est limité. valgrind signale aussi la structure `FILE` non libérée.' },
      { t: '`fgetc` renvoie un `int` pour pouvoir distinguer `EOF` (−1) de tous les caractères.', ok: true, why: 'Avec `char c = fgetc(f)`, l\'octet 255 et EOF se confondent. Toujours `int c`.' }
    ]
  },
  {
    id: 'io-predict', type: 'predict', title: 'Prédire : écrire puis relire', skills: ['files.io'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    FILE *f = fopen("data.txt", "w");
    for (int i = 1; i <= 3; i++) {
        fprintf(f, "%d %d\n", i, i * i);
    }
    fclose(f);

    f = fopen("data.txt", "a");
    fputs("10 100\n", f);
    fclose(f);

    f = fopen("data.txt", "r");
    int a, b, total = 0, n = 0;
    while (fscanf(f, "%d %d", &a, &b) == 2) {
        total += b;
        n++;
    }
    fclose(f);
    printf("%d lignes, total %d\n", n, total);

    f = fopen("data.txt", "w");
    fclose(f);
    f = fopen("data.txt", "r");
    printf("%d\n", fgetc(f) == EOF);
    fclose(f);
    return 0;
}
`,
    rows: 2,
    expl: 'Le fichier contient d\'abord `1 1`, `2 4`, `3 9`, puis le mode `"a"` **ajoute** `10 100` à la fin : 4 lignes, total 1 + 4 + 9 + 100 = 114. Ensuite, `fopen(…, "w")` **vide** le fichier : la première lecture renvoie directement `EOF`, d\'où 1.'
  },
  {
    id: 'io-code-moyenne', type: 'code', title: 'Bilan de notes : lire un fichier, en écrire un autre', skills: ['files.io', 'files.argv'],
    q: `Le fichier \`notes.txt\` contient une ligne par élève : un nom (sans espace) et une note entière. Écris un programme qui :

1. lit le nom du fichier en **argument** (\`./bilan notes.txt\`) ; sans argument : \`Usage: ./bilan <fichier>\` sur stderr et \`EXIT_FAILURE\` ;
2. l'ouvre (en cas d'échec : \`perror\` avec le nom du fichier, et \`EXIT_FAILURE\`) ;
3. écrit dans un fichier **\`bilan.txt\`** : une ligne \`<nom> : <note>/20\` par élève, puis une ligne \`moyenne : <moyenne avec 2 décimales>\` ;
4. affiche à l'écran \`<n> notes, bilan écrit dans bilan.txt\`.

Le bouton **Exécuter** lance \`./bilan notes.txt\` ; tape ensuite \`cat bilan.txt\` pour voir le fichier produit.`,
    file: 'bilan.c',
    files: { 'notes.txt': NOTES },
    run: './bilan notes.txt',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{

    return EXIT_SUCCESS;
}
`,
    tests: [
      { name: './bilan notes.txt', args: ['notes.txt'], files: { 'notes.txt': NOTES }, out: '4 notes, bilan écrit dans bilan.txt\n', code: 0, outFiles: { 'bilan.txt': 'Ada : 15/20\nBob : 9/20\nZoe : 18/20\nLinus : 12/20\nmoyenne : 13.50\n' } },
      { name: './bilan classe.txt', args: ['classe.txt'], files: { 'classe.txt': 'Margaret 20\nAlan 17\n' }, out: '2 notes, bilan écrit dans bilan.txt\n', code: 0, outFiles: { 'bilan.txt': 'Margaret : 20/20\nAlan : 17/20\nmoyenne : 18.50\n' } },
      { name: './bilan absent.txt', args: ['absent.txt'], out: '', code: 1 },
      { name: './bilan (sans argument)', args: [], out: '', code: 1 }
    ],
    noWarnings: true, memcheck: true,
    hints: ['Deux fichiers : `FILE *in = fopen(argv[1], "r");` (tester NULL) et `FILE *out = fopen("bilan.txt", "w");` (tester NULL aussi : penser à fermer `in` dans ce cas).', 'La boucle : `while (fscanf(in, "%49s %d", nom, &note) == 2) { fprintf(out, "%s : %d/20\\n", nom, note); somme += note; n++; }`.', 'Après la boucle : `fprintf(out, "moyenne : %.2f\\n", (double) somme / n);`, les deux `fclose`, puis le `printf` final.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <fichier>\n", argv[0]);
        return EXIT_FAILURE;
    }
    FILE *in = fopen(argv[1], "r");
    if (in == NULL) {
        perror(argv[1]);
        return EXIT_FAILURE;
    }
    FILE *out = fopen("bilan.txt", "w");
    if (out == NULL) {
        perror("bilan.txt");
        fclose(in);
        return EXIT_FAILURE;
    }

    char nom[50];
    int note, somme = 0, n = 0;
    while (fscanf(in, "%49s %d", nom, &note) == 2) {
        fprintf(out, "%s : %d/20\n", nom, note);
        somme += note;
        n++;
    }
    if (n > 0) {
        fprintf(out, "moyenne : %.2f\n", (double) somme / n);
    }
    fclose(in);
    fclose(out);
    printf("%d notes, bilan écrit dans bilan.txt\n", n);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'io-code-wc', type: 'code', title: 'Un mini wc : lignes, mots, caractères', skills: ['files.io', 'files.argv', 'str.basics'],
    q: `La commande Linux \`wc\` compte les lignes, les mots et les caractères d'un fichier. Écris un programme \`wc\` qui reçoit un nom de fichier en argument et affiche \`<lignes> <mots> <caractères> <fichier>\`, par exemple \`4 12 52 poeme.txt\`.

- Une **ligne** = un caractère \`'\\n'\`.
- Un **mot** = une suite de caractères qui ne sont pas des espaces (au sens de \`isspace\` : espace, tabulation, saut de ligne).
- Les **caractères** = tous les octets du fichier.

Erreurs : sans argument ou si le fichier ne s'ouvre pas, message sur stderr et \`EXIT_FAILURE\`.`,
    file: 'wc.c',
    files: { 'poeme.txt': POEME },
    run: './wc poeme.txt',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <ctype.h>

int main(int argc, char *argv[])
{

    return EXIT_SUCCESS;
}
`,
    tests: [
      { name: './wc poeme.txt', args: ['poeme.txt'], files: { 'poeme.txt': POEME }, out: '4 12 52 poeme.txt\n', code: 0 },
      { name: 'espaces multiples, sans \\n final', args: ['t.txt'], files: { 't.txt': '  un   deux\ttrois  \n\n quatre' }, out: '2 4 28 t.txt\n', code: 0 },
      { name: 'fichier vide', args: ['vide.txt'], files: { 'vide.txt': '' }, out: '0 0 0 vide.txt\n', code: 0 },
      { name: 'fichier absent', args: ['absent.txt'], out: '', code: 1 }
    ],
    noWarnings: true, memcheck: true,
    hints: ['Lis caractère par caractère : `int c; while ((c = fgetc(f)) != EOF) { … }`. Chaque tour : `caracteres++`, et `if (c == \'\\n\') lignes++;`.', 'Pour les mots, garde une variable `dans_mot` (0 ou 1) : un mot **commence** quand on lit un caractère non-espace alors que `dans_mot` vaut 0 → `mots++` et `dans_mot = 1`. Un espace remet `dans_mot` à 0.', 'Ne pas oublier `fclose(f);` avant le `printf` final.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <ctype.h>

int main(int argc, char *argv[])
{
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <fichier>\n", argv[0]);
        return EXIT_FAILURE;
    }
    FILE *f = fopen(argv[1], "r");
    if (f == NULL) {
        perror(argv[1]);
        return EXIT_FAILURE;
    }
    int lignes = 0, mots = 0, caracteres = 0;
    int dans_mot = 0;
    int c;
    while ((c = fgetc(f)) != EOF) {
        caracteres++;
        if (c == '\n') {
            lignes++;
        }
        if (isspace(c)) {
            dans_mot = 0;
        } else if (!dans_mot) {
            dans_mot = 1;
            mots++;
        }
    }
    fclose(f);
    printf("%d %d %d %s\n", lignes, mots, caracteres, argv[1]);
    return EXIT_SUCCESS;
}
`
  },
  {
    id: 'io-bug-feof', type: 'bug', title: 'Chasse au bug : la dernière ligne comptée deux fois', skills: ['files.io'],
    q: `Ce programme additionne les nombres du fichier \`nombres.txt\` (\`10\`, \`20\`, \`30\` : la somme vaut 60). Il affiche pourtant \`somme = 90\` et \`4 nombres\`, et avec un fichier vide \`1 nombres\` ! Trouve pourquoi et corrige la boucle.`,
    files: { 'nombres.txt': '10\n20\n30\n' },
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    FILE *f = fopen("nombres.txt", "r");
    if (f == NULL) {
        perror("nombres.txt");
        return EXIT_FAILURE;
    }
    int x, somme = 0, n = 0;
    while (!feof(f)) {
        fscanf(f, "%d", &x);
        somme += x;
        n++;
    }
    fclose(f);
    printf("somme = %d\n%d nombres\n", somme, n);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: 'nombres.txt', files: { 'nombres.txt': '10\n20\n30\n' }, out: 'somme = 60\n3 nombres\n' }, { name: 'sans saut de ligne final', files: { 'nombres.txt': '5 -2 7' }, out: 'somme = 10\n3 nombres\n' }, { name: 'fichier vide', files: { 'nombres.txt': '' }, out: 'somme = 0\n0 nombres\n' }],
    noWarnings: true,
    hints: ['Après avoir lu `30`, le curseur est juste avant le dernier `\'\\n\'` : la fin de fichier n\'est pas encore « atteinte », `feof` renvoie 0. Le tour suivant, `fscanf` échoue… mais on ajoute quand même `x` (qui vaut encore 30).', 'Teste le résultat de la lecture elle-même : `while (fscanf(f, "%d", &x) == 1) { somme += x; n++; }`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void)
{
    FILE *f = fopen("nombres.txt", "r");
    if (f == NULL) {
        perror("nombres.txt");
        return EXIT_FAILURE;
    }
    int x, somme = 0, n = 0;
    while (fscanf(f, "%d", &x) == 1) {
        somme += x;
        n++;
    }
    fclose(f);
    printf("somme = %d\n%d nombres\n", somme, n);
    return EXIT_SUCCESS;
}
`,
    after: `> [!retenir]
> \`feof(f)\` répond à la question « la **dernière** lecture a-t-elle échoué à cause de la fin du fichier ? », pas « reste-t-il quelque chose à lire ? ». On ne l'utilise donc qu'**après** une boucle, pour savoir pourquoi elle s'est arrêtée (fin de fichier ou donnée invalide).`
  },
  {
    id: 'io-bug-null', type: 'bug', title: 'Chasse au bug : le fichier qui n\'existe pas', skills: ['files.io', 'files.argv'],
    q: `Ce programme affiche le contenu d'un fichier donné en argument, en numérotant les lignes. Avec un fichier existant, tout va bien. Avec un nom de fichier inexistant (\`./numeroter absent.txt\`), il plante : \`Segmentation fault\`. Corrige-le : dans ce cas, il doit afficher l'erreur avec \`perror\` (sur stderr) et renvoyer \`EXIT_FAILURE\`.`,
    file: 'numeroter.c',
    files: { 'poeme.txt': POEME },
    run: './numeroter absent.txt',
    starter: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <fichier>\n", argv[0]);
        return EXIT_FAILURE;
    }
    FILE *f = fopen(argv[1], "r");
    char ligne[256];
    int n = 1;
    while (fgets(ligne, sizeof(ligne), f) != NULL) {
        printf("%3d  %s", n, ligne);
        n++;
    }
    fclose(f);
    return EXIT_SUCCESS;
}
`,
    tests: [{ name: './numeroter poeme.txt', args: ['poeme.txt'], files: { 'poeme.txt': POEME }, out: '  1  Le C est un langage\n  2  de bas niveau\n  3  \n  4  et il est rapide\n', code: 0 }, { name: './numeroter absent.txt', args: ['absent.txt'], out: '', code: 1 }],
    noWarnings: true,
    must: [['perror\\s*\\(', 'Affiche la cause de l\'erreur avec `perror(argv[1]);`.']],
    hints: ['Que renvoie `fopen` quand le fichier n\'existe pas ? Que fait alors `fgets(…, f)` ?', 'Juste après le `fopen` : `if (f == NULL) { perror(argv[1]); return EXIT_FAILURE; }`.'],
    solution: String.raw`#include <stdio.h>
#include <stdlib.h>

int main(int argc, char *argv[])
{
    if (argc < 2) {
        fprintf(stderr, "Usage: %s <fichier>\n", argv[0]);
        return EXIT_FAILURE;
    }
    FILE *f = fopen(argv[1], "r");
    if (f == NULL) {
        perror(argv[1]);
        return EXIT_FAILURE;
    }
    char ligne[256];
    int n = 1;
    while (fgets(ligne, sizeof(ligne), f) != NULL) {
        printf("%3d  %s", n, ligne);
        n++;
    }
    fclose(f);
    return EXIT_SUCCESS;
}
`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.fichiers = `## argc, argv

\`\`\`c
int main(int argc, char *argv[])     /* argv[0] = nom du programme, argv[argc] = NULL */
if (argc < 2) { fprintf(stderr, "Usage: %s <fichier>\\n", argv[0]); return EXIT_FAILURE; }
int n = atoi(argv[1]);               /* 0 si invalide */
char *fin; long v = strtol(argv[1], &fin, 10);  if (*fin != '\\0') { /* invalide */ }
\`\`\`

Code de retour : \`return\` de main ou \`exit(code)\` ; \`echo $?\` ; 0 = succès.

## Flux standard

\`stdin\` (scanf, < fichier) · \`stdout\` (printf, > fichier) · \`stderr\` (fprintf(stderr, …), perror) : erreurs sur stderr.

## Fichiers

\`\`\`c
FILE *f = fopen("nom.txt", "r");     /* "r" lire, "w" écrire (écrase), "a" ajouter */
if (f == NULL) { perror("nom.txt"); return EXIT_FAILURE; }
fprintf(f, "%d\\n", x);    fputs("txt\\n", f);    fputc('a', f);
while (fscanf(f, "%49s %d", nom, &n) == 2) { ... }
while (fgets(ligne, sizeof(ligne), f) != NULL) { ... }
int c;  while ((c = fgetc(f)) != EOF) { ... }      /* int, pas char */
fclose(f);
\`\`\`

- Tester le **résultat de la lecture**, jamais \`while (!feof(f))\`.
- Toujours tester \`fopen\` ; toujours \`fclose\` (comme malloc/free).`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
