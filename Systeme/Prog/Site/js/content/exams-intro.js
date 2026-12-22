/* Révisions Systèmes : examens blancs avec Introduction Système (un sujet d'Intro, deux sujets qui mélangent les deux matières).
   Sujets inventés, à partir des deux TD et du cours. Même format que exams.js, avec en plus : kind 'calc' (conversions,
   sections : une réponse par ligne) et kind 'asm' (programme RISC-V exécuté et testé). */
(function (G) {
'use strict';
const CC = G.CC, I = G.NUM.item;

const SEC = ['.text', '.rodata', '.data', '.bss', 'pile', 'tas'];
const S = (ask, a, s) => I.choice(ask, SEC, a, s, 'Reprends les quatre questions : malloc ? locale sans `static` ? `const` ? valeur de départ non nulle ?');
const IO = '#include <stdio.h>\n';
const HW = '#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <stdio.h>\n#include <stdlib.h>\n';
const HS = '#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <signal.h>\n#include <stdio.h>\n#include <stdlib.h>\n';
const HP = '#include <unistd.h>\n#include <sys/wait.h>\n#include <stdio.h>\n#include <string.h>\n';
const D = '.globl __start\n\n';
const FIN = '\n    li a0, 10\n    ecall\n';
const B32 = (n) => (n >>> 0).toString(2).padStart(32, '0');
const B8 = (n) => (n & 255).toString(2).padStart(8, '0');
const G4 = (n) => B32(n).match(/.{4}/g).join(' ');
const nForks = (r) => r.kevents.filter((e) => e.type === 'fork').length;
const forks = (n) => (r) => { const k = nForks(r); return k === n || `Il faut créer ${n} fils ; ton programme en crée ${k}.`; };
const sig = (s) => (k, p) => k.kill(k.term, p.pid, CC.SIGNUM[s]);
const DETAIL = 'À l\'examen, écris aussi les étapes : elles rapportent des points même si le résultat final est faux.';
const ENTETES = 'Les `#include` sont fournis. Pas de calculatrice. ' + DETAIL;

/* ==================================================================================================
   Intro : tout le TD
   ================================================================================================== */
const PGROUPES = String.raw`void printGroupes(int x)
{
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);
        if (i % 4 == 3)
            printf(" ");
    }
    printf("\n");
}
`;
const FACT = D + String.raw`.text
__start:
    li a0, 5
    ecall
    mv t0, a0
    li t1, 1

boucle:
    ble t0, zero, fin
    mul t1, t1, t0
    addi t0, t0, -1
    j boucle

fin:
    li a0, 1
    mv a1, t1
    ecall
` + FIN;
const INTRO = {
  id: 'intro1', scope: 'intro', title: 'Intro : tout le TD', duration: 90, source: 'inventé',
  summary: 'Toutes les parties du TD d\'Introduction Système : entiers signés, IEEE 754, caractères, hexadécimal, binaire en C, sections de la mémoire, compilation et RISC-V.',
  consignes: ENTETES,
  parts: [
    { title: 'Partie 1 : représentation des données', questions: [
      { id: 'q1', num: '1', pts: 2, kind: 'calc', skills: ['ent.sign', 'ent.add'],
        q: 'Entiers **signés**, en complément à deux. Pour l\'addition, donne le résultat en binaire puis vérifie-le en décimal.',
        items: [I.neg2bin(-90), I.sbin2dec('11010110'), I.sadd('11010110', '101101'), I.saddDec('11010110', '101101')] },
      { id: 'q2', num: '2', pts: 3, kind: 'calc', skills: ['flt.enc', 'flt.dec', 'flt.add'],
        q: 'Flottants IEEE 754 **simple précision** (1 bit de signe, 8 bits d\'exposant, 23 bits de mantisse).',
        items: [I.enc('−26,75'), I.decf(['0', '10000001', '01101000000000000000000']), I.fadd(['0', '10000001', '01101000000000000000000'], ['0', '10000010', '00100000000000000000000'])] },
      { id: 'q3', num: '3', pts: 2.5, kind: 'calc', skills: ['car.ascii', 'car.utf8', 'car.hex'],
        q: 'Caractères et hexadécimal. La table ASCII : `A` = 65, `a` = 97, `0` = 48, espace = 32, et les autres suivent dans l\'ordre.',
        items: [I.bin2txt('Pile'), I.txt2bin('Tas'), I.u8count('ça va'), I.hex2bin('3A7'), I.hex2dec('3A7')] }
    ] },
    { title: 'Partie 2 : en C', questions: [
      { id: 'q4', num: '4', pts: 3, kind: 'code', mode: 'functions', defs: ['printGroupes'], prelude: IO, skills: ['impl.int', 'impl.ops'],
        q: `Écris la fonction \`void printGroupes(int x)\`, qui affiche le binaire d'un entier sur 32 bits, **par groupes de 4 bits séparés par une espace**, puis passe à la ligne. Pour x = 120 :

\`\`\`text
${G4(120)}
\`\`\``,
        starter: 'void printGroupes(int x)\n{\n\n}\n',
        tests: [120, -1, 1023].map((n, i) => ({ name: `x = ${n}`, w: [1, 0.5, 0.5][i], main: `int main()\n{\n    printGroupes(${n});\n    return 0;\n}\n`, out: G4(n) + '\n' })),
        crit: [
          { re: '>>', w: 0.5, alone: true, label: 'Un décalage à droite amène le bit voulu tout à droite' },
          { re: '&\\s*1\\b', w: 0.5, alone: true, label: '`& 1` ne garde que ce bit' }
        ],
        solution: PGROUPES,
        solExpl: 'C\'est `printIntBinary` du TD, avec une espace tous les 4 bits : quand `i` vaut 3, 7, 11… donc `i % 4 == 3`. Chaque groupe correspond à un chiffre hexadécimal : 120 = `78`.' },
      { id: 'q5', num: '5', pts: 1, kind: 'calc', skills: ['impl.ops'],
        q: '`int x = 90;` Que valent ces expressions, en décimal ?',
        items: [Object.assign(I.bit(90, 3), { ask: '`(x >> 3) & 1`' }), I.dec('`x & 15`', 10, '90 = `1011010`. `& 1111` garde les 4 derniers bits : `1010` = **10**.', '15 = `1111` : le masque garde les 4 bits de droite.'), I.dec('`x >> 2`', 22, '`1011010` décalé de 2 rangs vers la droite : `10110` = **22**.', 'Deux bits disparaissent à droite.')] }
    ] },
    { title: 'Partie 3 : mémoire et compilation', questions: [
      { id: 'q6', num: '6', pts: 2.5, kind: 'calc', skills: ['mem.sect', 'mem.size'],
        q: `Dans quelle section de la mémoire est rangé chaque élément ?

\`\`\`c
int total;
int prix = 5;
const int tva = 20;

int ajouter(int n)
{
    static int appels = 0;
    int somme = total + n * prix;
    appels = appels + 1;
    return somme;
}

int main()
{
    total = ajouter(3);
    return 0;
}
\`\`\``,
        items: [
          S('`total`', '.bss', 'Globale sans valeur de départ : `.bss`.'),
          S('`prix`', '.data', 'Globale avec une valeur non nulle : `.data`.'),
          S('`tva`', '.rodata', 'Globale `const` : `.rodata`.'),
          S('`n`', 'pile', 'Un paramètre : la pile.'),
          S('`appels`', '.bss', '`static`, mais initialisée à **0** : `.bss`, comme si elle n\'avait pas de valeur.'),
          S('`somme`', 'pile', 'Locale sans `static` : la pile.'),
          I.choice('On remplace `int total;` par `int total = 100;`. Que donne `size` ?', ['data + 4, bss − 4', 'data + 4, bss inchangé', 'text + 4, bss − 4'], 'data + 4, bss − 4', '`total` quitte `.bss` pour `.data`. Un `int` occupe 4 octets.', '`total` change de section : l\'une grandit, l\'autre diminue.')
        ] },
      { id: 'q7', num: '7', pts: 2, kind: 'text', skills: ['mem.size', 'mem.sect'],
        q: `On compile deux programmes qui ne diffèrent que par une ligne :

\`\`\`c
int t[250000] = {1};    // programme A
int t[250000] = {0};    // programme B
\`\`\`

1. Que contient le tableau dans chaque cas ?
2. Dans quelle section se trouve-t-il dans chaque cas ?
3. Quel fichier exécutable est le plus gros, d'environ combien, et pourquoi ?`,
        answer: `**1.** Programme A : un 1 dans la première case, puis **des 0** partout. Programme B : que des 0.

**2.** A : \`.data\`, parce qu'au moins une valeur est non nulle. B : \`.bss\`.

**3.** A est plus gros d'environ 250 000 × 4 = **1 000 000 octets** (1 Mo). Le contenu de \`.data\` est enregistré dans le fichier, y compris les 249 999 zéros. Pour \`.bss\`, le fichier note seulement la taille à réserver : le système remplit la zone de zéros au lancement.`,
        rubric: ['A contient un seul 1, puis des 0 (et non des 1 partout) ; B que des 0', 'A dans `.data`, B dans `.bss`', 'A est plus gros d\'environ 1 Mo (250 000 × 4 octets)', '`.data` est enregistrée dans le fichier, alors que pour `.bss` seule la taille l\'est'] }
    ] },
    { title: 'Partie 4 : assembleur RISC-V', intro: 'Services : 1 affiche l\'entier `a1`, 4 affiche la chaîne d\'adresse `a1`, 5 lit un entier dans `a0`, 10 termine.', questions: [
      { id: 'q8', num: '8', pts: 1.5, kind: 'code', mode: 'program', skills: ['rv.toc', 'rv.branch'],
        q: `Que calcule ce programme ? Écris un programme **C** équivalent.

\`\`\`asm
${FACT}\`\`\``,
        starter: IO + '\n',
        tests: [{ name: 'on tape 5', stdin: '5\n', out: '120', w: 0.5 }, { name: 'on tape 1', stdin: '1\n', out: '1', w: 0.25 }, { name: 'on tape 0', stdin: '0\n', out: '1', w: 0.25 }],
        crit: [{ re: '\\b(while|for)\\s*\\(', w: 0.5, alone: true, label: 'Le saut en arrière (`j boucle`) est traduit par une boucle' }],
        solution: IO + String.raw`
int main()
{
    int n;
    scanf("%d", &n);
    int f = 1;
    while (n > 0)
    {
        f = f * n;
        n = n - 1;
    }
    printf("%d", f);
    return 0;
}
`,
        solExpl: 'Il calcule la **factorielle** de n. On sort quand t0 ≤ 0 (`ble t0, zero, fin`), donc on continue tant que n > 0. Pour n = 0, on n\'entre pas dans la boucle et on affiche 1.' },
      { id: 'q9', num: '9', pts: 2.5, kind: 'asm', skills: ['rv.branch', 'rv.base'],
        q: 'Écris un programme **RISC-V** qui lit deux entiers au clavier, puis affiche le plus grand des deux.',
        starter: '',
        tests: [{ name: '3 puis 8', stdin: '3\n8\n', out: '8', w: 0.5 }, { name: '9 puis -2', stdin: '9\n-2\n', out: '9', w: 0.5 }, { name: '-5 puis -7', stdin: '-5\n-7\n', out: '-5', w: 0.5 }],
        crit: [
          { re: '^\\s*(bgt|bge|blt|ble)\\b', w: 0.5, alone: true, label: 'Un branchement compare les deux registres' },
          { re: 'li\\s+a0\\s*,\\s*10\\s*\\n\\s*ecall\\s*$', w: 0.5, alone: true, label: 'Le programme se termine avec le service 10' }
        ],
        solution: D + String.raw`.text
__start:
    li a0, 5
    ecall
    mv t0, a0

    li a0, 5
    ecall
    mv a1, a0

    bge a1, t0, affiche
    mv a1, t0

affiche:
    li a0, 1
    ecall
` + FIN,
        solExpl: 'Le premier entier est mis à l\'abri dans `t0` : le second `ecall` va écraser `a0`. On suppose que le second est le plus grand, et on corrige seulement si c\'est faux.' }
    ] }
  ]
};

/* ==================================================================================================
   Mixte 1 : les deux TD
   ================================================================================================== */
const PCHAR = String.raw`void printCharBinary(char c)
{
    for (int i = 0; i < sizeof(char) * 8; i++)
    {
        printf("%d", (c >> ((sizeof(char) * 8) - 1 - i)) & 1);
    }
}
`;
const MIXTE1 = {
  id: 'mixte1', scope: 'mix', title: 'Mixte 1 : les deux TD', duration: 90, source: 'inventé',
  summary: 'La moitié des points sur Introduction Système, l\'autre sur Programmation Système. C\'est le format le plus probable si le contrôle porte sur les deux TD.',
  consignes: ENTETES + ' Ni zombie, ni orphelin. Respecte exactement les affichages demandés.',
  parts: [
    { title: 'Partie 1 : Introduction Système', questions: [
      { id: 'q1', num: '1', pts: 3, kind: 'calc', skills: ['ent.sign', 'ent.add', 'flt.enc', 'flt.dec', 'car.hex'],
        q: 'Conversions. Les entiers sont signés, en complément à deux ; les flottants sont en IEEE 754 simple précision.',
        items: [I.neg2bin(-54), I.sadd('1001010', '0110101'), I.enc('11,625'), I.decf(['1', '10000001', '11000000000000000000000']), I.hex2bin('D4'), I.dec2hex(300)] },
      { id: 'q2', num: '2', pts: 2.5, kind: 'code', mode: 'functions', defs: ['printCharBinary', 'printStringBinary'], prelude: IO, skills: ['impl.str', 'impl.ops'],
        q: `Écris les deux fonctions :

- \`void printCharBinary(char c)\` affiche les 8 bits d'un caractère, sans passer à la ligne ;
- \`void printStringBinary(char *s)\` affiche une chaîne en binaire, en appelant la première, avec **une espace après chaque octet**, puis passe à la ligne.

Pour la chaîne \`Ab\` :

\`\`\`text
${B8(65)} ${B8(98)}
\`\`\``,
        starter: 'void printCharBinary(char c)\n{\n\n}\n\nvoid printStringBinary(char *s)\n{\n\n}\n',
        tests: [
          { name: 'printCharBinary(\'A\')', w: 0.75, main: 'int main()\n{\n    printCharBinary(\'A\');\n    return 0;\n}\n', out: B8(65) },
          { name: 'printStringBinary("Ab")', w: 0.5, main: 'int main()\n{\n    printStringBinary("Ab");\n    return 0;\n}\n', out: B8(65) + ' ' + B8(98) + '\n' },
          { name: 'printStringBinary("Tube 1")', w: 0.5, main: 'int main()\n{\n    printStringBinary("Tube 1");\n    return 0;\n}\n', out: [...'Tube 1'].map((c) => B8(c.charCodeAt(0))).join(' ') + '\n' }
        ],
        crit: [
          { re: '(>>[\\s\\S]*&\\s*1\\b|<<)', w: 0.25, alone: true, label: 'Un décalage et un masque isolent chaque bit' },
          { re: '\\w\\s*\\[\\s*\\w+\\s*\\]\\s*(!=\\s*(0|\'\\\\0\')|\\))|strlen\\s*\\(|\\*\\s*\\w+\\s*(!=|\\))', w: 0.5, alone: true, label: 'La boucle s\'arrête au `\\0` de fin de chaîne' }
        ],
        solution: PCHAR + String.raw`
void printStringBinary(char *s)
{
    int i = 0;
    while (s[i] != 0)
    {
        printCharBinary(s[i]);
        printf(" ");
        i++;
    }
    printf("\n");
}
`,
        solExpl: 'Les deux fonctions du TD, avec un affichage un peu différent. `sizeof(char) * 8` vaut 8 : on décale de 7, puis 6, jusqu\'à 0.' },
      { id: 'q3', num: '3', pts: 2, kind: 'calc', skills: ['mem.sect'],
        q: `Voici le début d'un programme qui utilise un tube. Dans quelle section est rangé chaque élément ?

\`\`\`c
int compteur;
const char message[] = "Bonjour";

int main()
{
    static int essais = 3;
    int fd[2];
    char *copie = malloc(8);
    pipe(fd);
    // …
}
\`\`\``,
        items: [
          S('`compteur`', '.bss', 'Globale sans valeur : `.bss`.'),
          S('`message`', '.rodata', 'Tableau global `const` : `.rodata`.'),
          S('`essais`', '.data', '`static` avec une valeur non nulle : `.data`.'),
          S('`fd`', 'pile', 'Tableau local : la pile.'),
          S('`copie` (le pointeur)', 'pile', 'La variable est locale : elle est sur la pile, et contient une adresse du tas.'),
          S('`copie[0]`', 'tas', 'La zone obtenue avec `malloc` : le tas.')
        ] },
      { id: 'q4', num: '4', pts: 2.5, kind: 'asm', skills: ['rv.branch', 'rv.base'],
        q: `Traduis ce programme en assembleur **RISC-V**. Services : 1 affiche l'entier \`a1\`, 4 affiche la chaîne d'adresse \`a1\`, 10 termine, 11 affiche le caractère de code \`a1\` (l'espace a le code 32).

\`\`\`c
int main()
{
    for (int i = 10; i > 0; i = i - 2)
        printf("%d ", i);
    return 0;
}
\`\`\``,
        starter: '',
        tests: [{ name: 'de 10 à 2', out: '10 8 6 4 2 ', w: 1.5 }],
        crit: [
          { re: '^\\s*b(gt|ge|lt|le|eq|ne)\\w*\\b', w: 0.5, alone: true, label: 'Un branchement conditionnel pour sortir de la boucle (ou y rester)' },
          { re: 'addi\\s+\\w+\\s*,\\s*\\w+\\s*,\\s*-2|\\bsub\\b', w: 0.25, alone: true, label: 'Le compteur diminue de 2 (`addi …, -2`, pas de `subi`)' },
          { re: 'li\\s+a0\\s*,\\s*10\\s*\\n\\s*ecall', w: 0.25, alone: true, label: 'Le programme se termine avec le service 10' }
        ],
        solution: D + String.raw`.text
__start:
    li t0, 10

boucle:
    ble t0, zero, fin

    li a0, 1
    mv a1, t0
    ecall

    li a0, 11
    li a1, 32
    ecall

    addi t0, t0, -2
    j boucle

fin:` + FIN,
        solExpl: 'On reste tant que i > 0, donc on **sort** si i ≤ 0 : `ble t0, zero, fin`. Le compteur est dans `t0`, car `a0` et `a1` servent aux affichages.' }
    ] },
    { title: 'Partie 2 : Programmation Système', questions: [
      { id: 'q5', num: '5', pts: 1.5, kind: 'text', skills: ['fork.tree', 'wait.zombie', 'fork.ret'],
        q: `Voici un programme :

\`\`\`c
int main()
{
    fork();
    fork();
    if (fork() == 0)
    {
        printf("B\\n");
        exit(0);
    }
    printf("C\\n");
    while (wait(NULL) > 0);
    return 0;
}
\`\`\`

1. Combien de \`B\` et combien de \`C\` s'affichent ? Justifie.
2. Même question si on enlève la ligne \`exit(0);\`.
3. À quoi sert la dernière boucle ?`,
        answer: `**1. Quatre \`B\` et quatre \`C\`.** Après les deux premiers \`fork\`, il y a 2 × 2 = 4 processus. Chacun crée un fils : les 4 fils affichent \`B\` et se terminent, les 4 autres affichent \`C\`. Il y a eu 8 processus en tout.

**2. Quatre \`B\` et huit \`C\`.** Sans \`exit\`, chaque fils sort du \`if\` et continue : il affiche aussi \`C\`.

**3.** \`wait\` renvoie -1 quand il n'y a plus de fils. La boucle attend donc **tous** ses fils, quel que soit leur nombre : ni zombie, ni orphelin.`,
        rubric: ['4 `B` et 4 `C`, avec la justification (4 processus après deux `fork`, puis un fils chacun)', 'Sans `exit` : 4 `B` et 8 `C`, car les fils continuent le programme', 'La boucle attend tous les fils : pas de zombie, pas d\'orphelin'] },
      { id: 'q6', num: '6', pts: 3, kind: 'code', mode: 'program', skills: ['exec.family', 'exec.err', 'wait.status'],
        q: `Écris un programme où un **fils** exécute la commande \`mkdir /tmp/copies\`. Le père attend la fin, puis affiche :

- \`Dossier cree\` si la commande a réussi (code de retour 0) ;
- \`Echec, code N\` sinon, avec le vrai code de retour.

Si \`mkdir\` ne peut pas être lancé, le fils affiche l'erreur exacte et se termine avec le code 127.`,
        starter: HW + '\n',
        tests: [
          { name: 'le dossier n\'existe pas encore', w: 1, out: 'Dossier cree\n', check: forks(1) },
          { name: 'le dossier existe déjà', w: 0.5, files: { '/tmp/copies/vide.txt': '' }, out: 'Echec, code 1\n' }
        ],
        crit: [
          { re: 'exec(lp|vp|l|v)\\s*\\([\\s\\S]*?perror', w: 0.5, alone: true, label: '`perror` juste après `exec` : on n\'y arrive que si `exec` a échoué' },
          { re: 'exit\\s*\\(\\s*127|return\\s+127', w: 0.5, alone: true, label: 'Le fils se termine avec le code 127 dans ce cas' },
          { re: 'WEXITSTATUS\\s*\\(', w: 0.5, alone: true, label: 'Le code est lu avec `WEXITSTATUS`' }
        ],
        solution: HW + String.raw`
int main()
{
    if (fork() == 0)
    {
        execlp("mkdir", "", "/tmp/copies", NULL);
        perror("mkdir");
        exit(127);
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
    {
        if (WEXITSTATUS(ret) == 0)
            printf("Dossier cree\n");
        else
            printf("Echec, code %d\n", WEXITSTATUS(ret));
    }
    return 0;
}
`,
        solExpl: 'Si `exec` réussit, le fils devient `mkdir` et ne revient jamais : c\'est le code de `mkdir` que le père reçoit. Le `perror` ne s\'exécute que si le lancement a échoué.' },
      { id: 'q7', num: '7', pts: 3, kind: 'code', mode: 'program', skills: ['pipe.basics', 'pipe.close', 'impl.int'],
        q: `Le père lit un entier au clavier et l'envoie à son fils par un **tube**. Le fils l'affiche en binaire, avec la fonction \`printIntBinary\`, déjà écrite. Complète le programme.

On envoie directement les 4 octets de l'entier : l'adresse de la variable et \`sizeof(int)\`.`,
        starter: HP + String.raw`
void printIntBinary(int x)
{
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);
    }
    printf("\n");
}

int main()
{

}
`,
        tests: [
          { name: 'on tape 45', stdin: '45\n', out: B32(45) + '\n', w: 1.25, check: forks(1) },
          { name: 'on tape -580', stdin: '-580\n', out: B32(-580) + '\n', w: 0.5 }
        ],
        crit: [
          { re: '\\bpipe\\s*\\([\\s\\S]*\\bfork\\s*\\(', w: 0.25, alone: true, label: 'Le tube est créé avant le `fork`' },
          { re: '(\\bclose\\s*\\([\\s\\S]*){2}', w: 0.5, alone: true, label: 'Chaque processus ferme l\'extrémité dont il ne se sert pas' },
          { re: 'wait\\s*\\(|waitpid\\s*\\(', w: 0.5, alone: true, label: 'Le père attend son fils' }
        ],
        solution: HP + String.raw`
void printIntBinary(int x)
{
    for (int i = 0; i < sizeof(int) * 8; i++)
    {
        printf("%d", (x >> ((sizeof(int) * 8) - 1 - i)) & 1);
    }
    printf("\n");
}

int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        int recu;
        read(fd[0], &recu, sizeof(int));
        printIntBinary(recu);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    int n;
    scanf("%d", &n);
    write(fd[1], &n, sizeof(int));
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
        solExpl: 'Un tube transporte des octets, pas seulement du texte : `write(fd[1], &n, sizeof(int))` envoie les 4 octets de l\'entier tels qu\'ils sont en mémoire.' },
      { id: 'q8', num: '8', pts: 2.5, kind: 'code', mode: 'program', skills: ['sig.action', 'sig.basics', 'mem.sect'],
        q: `Écris un programme qui compte les signaux \`SIGUSR1\` qu'il reçoit : à chaque signal, il affiche \`Signal numero 1\`, puis \`Signal numero 2\`… Au **troisième**, il affiche sa ligne puis \`Fini\`, et se termine avec le code 0. Entre deux signaux, il attend sans utiliser le processeur.

Le compteur doit être une variable \`static\` de la routine, et non une variable globale.`,
        starter: HS + '\n',
        tests: [{ name: 'trois signaux', w: 1.5, at: [[1, sig('SIGUSR1')], [2, sig('SIGUSR1')], [3, sig('SIGUSR1')]], out: 'Signal numero 1\nSignal numero 2\nSignal numero 3\nFini\n', code: 0 }],
        crit: [
          { re: 'sigaction\\s*\\(\\s*SIGUSR1', w: 0.25, alone: true, label: 'La routine est installée avec `sigaction`' },
          { re: '\\bstatic\\s+int\\b', w: 0.5, alone: true, label: 'Le compteur est `static` : il garde sa valeur d\'un appel à l\'autre' },
          { re: 'pause\\s*\\(|sleep\\s*\\(|sigsuspend\\s*\\(', w: 0.25, alone: true, label: 'L\'attente ne consomme pas le processeur (`pause` ou `sleep`)' }
        ],
        solution: HS + String.raw`
void routine(int code)
{
    static int n = 0;
    n = n + 1;
    printf("Signal numero %d\n", n);
    if (n == 3)
    {
        printf("Fini\n");
        exit(0);
    }
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);
    while (1)
        pause();
    return 0;
}
`,
        solExpl: 'Une locale ordinaire serait recréée à chaque signal et vaudrait toujours 1. Avec `static`, `n` est dans `.bss` : elle existe pendant tout le programme.' }
    ] }
  ]
};

/* ==================================================================================================
   Mixte 2 : un message secret
   ================================================================================================== */
const CHIFFRE = String.raw`void chiffrer(char *s, char cle)
{
    int i = 0;
    while (s[i] != 0)
    {
        s[i] = s[i] ^ cle;
        i++;
    }
}
`;
const xor = (t, k) => [...t].map((c) => String.fromCharCode(c.charCodeAt(0) ^ k)).join('');
const mainCh = (t, k) => `int main()\n{\n    char m[] = "${t}";\n    chiffrer(m, ${k});\n    printf("%s\\n", m);\n    chiffrer(m, ${k});\n    printf("%s\\n", m);\n    return 0;\n}\n`;
const MIXTE2 = {
  id: 'mixte2', scope: 'mix', title: 'Mixte 2 : un message secret', duration: 90, source: 'inventé',
  summary: 'Un seul fil rouge, du bit au processus : chiffrer un message avec un XOR, à la main, en C, à travers un tube, puis en assembleur.',
  consignes: ENTETES + ' Ni zombie, ni orphelin. Respecte exactement les affichages demandés.',
  parts: [
    { title: 'Partie 1 : à la main', intro: 'Pour chiffrer un message, on applique un **OU exclusif** (XOR, `^`) entre chaque caractère et une même **clé**.', questions: [
      { id: 'q1', num: '1', pts: 1.5, kind: 'calc', skills: ['impl.ops', 'car.ascii'],
        q: 'La lettre `S` a le code 83, soit `01010011`. La clé est `00000111`.',
        items: [I.op('^', '01010011', '00000111'), I.text('Quel caractère obtient-on ? (`A` = 65)', 'T', '`01010100` = 64 + 16 + 4 = 84. `A` = 65, donc 84 est la 20e lettre : **T**.', 'Convertis le résultat en décimal, puis compte à partir de `A` = 65.'), I.op('^', '01010100', '00000111')] },
      { id: 'q2', num: '2', pts: 2, kind: 'calc', skills: ['ent.sign', 'car.hex'],
        q: 'La clé est rangée dans un `char`, donc sur 8 bits **signés**. On en essaie une autre : `11110111`.',
        items: [I.sbin2dec('11110111'), I.bin2hex('11110111'), I.neg2bin(-30), I.hex2dec('2F')] },
      { id: 'q3', num: '3', pts: 1.5, kind: 'text', skills: ['impl.ops'],
        q: 'À l\'exercice 1, appliquer deux fois la clé redonne la lettre de départ. Explique pourquoi c\'est toujours vrai, à partir de la table de vérité du XOR.',
        answer: `Un bit de la clé vaut 0 ou 1 :

- s'il vaut **0**, le XOR ne change rien : a ^ 0 = a ;
- s'il vaut **1**, le XOR inverse le bit : a ^ 1 = ~a.

Appliquer deux fois la clé, c'est donc ne rien changer deux fois, ou inverser deux fois : on retombe sur le bit de départ. Autrement dit, k ^ k = 0, et (a ^ k) ^ k = a ^ 0 = a.`,
        rubric: ['Un bit de clé à 0 ne change rien', 'Un bit de clé à 1 inverse le bit', 'Deux inversions redonnent le bit de départ (ou k ^ k = 0)'] }
    ] },
    { title: 'Partie 2 : en C', questions: [
      { id: 'q4', num: '4', pts: 2.5, kind: 'code', mode: 'functions', defs: ['chiffrer'], prelude: IO, skills: ['impl.ops', 'impl.str'],
        q: `Écris la fonction \`void chiffrer(char *s, char cle)\`, qui remplace chaque caractère de la chaîne \`s\` par son XOR avec \`cle\`. La chaîne est modifiée **sur place**. Avec la clé 1 :

\`\`\`text
Bonjour  →  ${xor('Bonjour', 1)}
\`\`\`

On suppose que la clé n'est jamais égale à un caractère du message.`,
        starter: 'void chiffrer(char *s, char cle)\n{\n\n}\n',
        tests: [
          { name: 'Bonjour, clé 1, puis encore une fois', w: 1, main: mainCh('Bonjour', 1), out: xor('Bonjour', 1) + '\nBonjour\n' },
          { name: 'Rendez-vous a midi, clé 2', w: 0.75, main: mainCh('Rendez-vous a midi', 2), out: xor('Rendez-vous a midi', 2) + '\nRendez-vous a midi\n' }
        ],
        crit: [
          { re: '\\^', w: 0.25, alone: true, label: 'L\'opérateur `^`' },
          { re: '\\w\\s*\\[\\s*\\w+\\s*\\]\\s*(!=\\s*(0|\'\\\\0\')|\\))|strlen\\s*\\(|\\*\\s*\\w+\\s*(!=|\\))', w: 0.5, alone: true, label: 'La boucle s\'arrête au `\\0` de fin de chaîne' }
        ],
        solution: CHIFFRE,
        solExpl: 'La même boucle que `printStringBinary`. Si la clé était égale à un caractère, le résultat vaudrait 0 et couperait la chaîne : c\'est pour ça que l\'énoncé l\'exclut.' },
      { id: 'q5', num: '5', pts: 1.5, kind: 'text', skills: ['mem.sect'],
        q: `Ce programme se compile, mais s'arrête avec *Segmentation fault* :

\`\`\`c
int main()
{
    char *m = "Bonjour";
    chiffrer(m, 1);
    printf("%s\\n", m);
    return 0;
}
\`\`\`

1. Où sont rangés \`m\` et le texte \`Bonjour\` ?
2. Pourquoi le programme s'arrête-t-il ?
3. Corrige-le en changeant une seule ligne.`,
        answer: `**1.** \`m\` est une locale : elle est sur la **pile**, et contient seulement une adresse. Le texte est dans **\`.rodata\`**.

**2.** \`.rodata\` est en lecture seule. \`chiffrer\` essaie d'y écrire : le système arrête le programme (signal \`SIGSEGV\`).

**3.** \`char m[] = "Bonjour";\` : un tableau local. Le texte est alors **copié** sur la pile, où l'on a le droit d'écrire.`,
        rubric: ['`m` sur la pile, le texte dans `.rodata`', 'On écrit dans une zone en lecture seule', '`char m[] = "Bonjour";`, une copie modifiable sur la pile'] },
      { id: 'q6', num: '6', pts: 1.5, kind: 'calc', skills: ['mem.comp', 'mem.size'],
        q: 'On compile le programme avec `gcc -S main.c`, puis avec `gcc main.c`.',
        items: [
          I.choice('Que contient `main.s` ?', ['le programme en assembleur', 'le langage machine, prêt à être exécuté', 'le code C sans les commentaires'], 'le programme en assembleur', '`-S` s\'arrête à l\'assembleur, encore lisible.', '`-S` s\'arrête avant l\'étape finale.'),
          I.choice('Avec quelle option le compilateur a-t-il le droit de remplacer une boucle par son résultat ?', ['`-S`', '`-O2`', '`-Wall`'], '`-O2`', '`-O2` active les optimisations. `-Wall` affiche les avertissements.', 'Il s\'agit d\'optimiser.'),
          I.choice('On ajoute la globale `int cles[10];`. Où sont rangés ses octets, et combien y en a-t-il ?', ['`.bss`, 40 octets', '`.data`, 40 octets', '`.bss`, 10 octets'], '`.bss`, 40 octets', 'Pas de valeur de départ : `.bss`. Et 10 × `sizeof(int)` = **40** octets.', 'Un `int` fait 4 octets. A-t-elle une valeur de départ ?')
        ] }
    ] },
    { title: 'Partie 3 : deux processus', questions: [
      { id: 'q7', num: '7', pts: 4, kind: 'code', mode: 'program', skills: ['pipe.basics', 'pipe.close', 'wait.wait', 'impl.ops'],
        q: `Le **père** lit un mot au clavier (99 caractères au plus), le chiffre avec la clé 1 et l'envoie dans un **tube**. Le **fils** le reçoit, l'affiche tel quel, le déchiffre et l'affiche à nouveau. Pour \`Bonjour\` :

\`\`\`text
Recu : ${xor('Bonjour', 1)}
Dechiffre : Bonjour
\`\`\`

La fonction \`chiffrer\` est fournie. Complète le programme.`,
        starter: HP + '\n' + CHIFFRE + '\nint main()\n{\n\n}\n',
        tests: [
          { name: 'on tape Bonjour', stdin: 'Bonjour\n', out: `Recu : ${xor('Bonjour', 1)}\nDechiffre : Bonjour\n`, w: 1.75, check: forks(1) },
          { name: 'on tape Secret', stdin: 'Secret\n', out: `Recu : ${xor('Secret', 1)}\nDechiffre : Secret\n`, w: 0.75 }
        ],
        crit: [
          { re: '\\bpipe\\s*\\([\\s\\S]*\\bfork\\s*\\(', w: 0.25, alone: true, label: 'Le tube est créé avant le `fork`' },
          { re: 'strlen\\s*\\([^)]*\\)\\s*\\+\\s*1', w: 0.25, alone: true, label: 'On envoie aussi le `\\0` : `strlen(mot) + 1`' },
          { re: '(\\bclose\\s*\\([\\s\\S]*){2}', w: 0.5, alone: true, label: 'Chaque processus ferme l\'extrémité dont il ne se sert pas' },
          { re: 'wait\\s*\\(|waitpid\\s*\\(', w: 0.5, alone: true, label: 'Le père attend son fils' }
        ],
        solution: HP + '\n' + CHIFFRE + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        char recu[100];
        read(fd[0], recu, 100);
        printf("Recu : %s\n", recu);
        chiffrer(recu, 1);
        printf("Dechiffre : %s\n", recu);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    char mot[100];
    scanf("%99s", mot);
    chiffrer(mot, 1);
    write(fd[1], mot, strlen(mot)+1);
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
        solExpl: 'Déchiffrer, c\'est chiffrer une deuxième fois (exercice 3). Le `\\0` doit voyager avec le mot : sans lui, le fils ne saurait pas où s\'arrête la chaîne.' },
      { id: 'q8', num: '8', pts: 2.5, kind: 'code', mode: 'program', skills: ['sig.status', 'wait.status', 'fork.ret'],
        q: `On veut voir l'erreur de l'exercice 5 depuis le père. Le **fils** exécute la fonction \`fautive\`, fournie, qui essaie de modifier un texte en lecture seule. Le **père** attend et affiche :

- \`Fils tue par le signal N\` s'il a été tué par un signal, avec son numéro ;
- \`Fils termine, code N\` s'il s'est terminé normalement.`,
        starter: HW + String.raw`
void fautive()
{
    char *m = "Bonjour";
    m[0] = 'b';
}

int main()
{

}
`,
        tests: [{ name: 'le fils est tué par SIGSEGV', w: 1.25, out: 'Fils tue par le signal 11\n', check: forks(1) }],
        crit: [
          { re: 'WIFSIGNALED\\s*\\([\\s\\S]*WTERMSIG\\s*\\(', w: 0.75, alone: true, label: '`WIFSIGNALED` puis `WTERMSIG` pour le signal' },
          { re: 'WIFEXITED\\s*\\([\\s\\S]*WEXITSTATUS\\s*\\(', w: 0.5, alone: true, label: '`WIFEXITED` puis `WEXITSTATUS` pour le code' }
        ],
        solution: HW + String.raw`
void fautive()
{
    char *m = "Bonjour";
    m[0] = 'b';
}

int main()
{
    if (fork() == 0)
    {
        fautive();
        exit(0);
    }
    int ret;
    wait(&ret);
    if (WIFSIGNALED(ret))
        printf("Fils tue par le signal %d\n", WTERMSIG(ret));
    else if (WIFEXITED(ret))
        printf("Fils termine, code %d\n", WEXITSTATUS(ret));
    return 0;
}
`,
        solExpl: 'Le signal 11 est `SIGSEGV`. Le père, lui, continue normalement : une erreur de mémoire n\'arrête que le processus qui l\'a faite.' }
    ] },
    { title: 'Partie 4 : en assembleur', questions: [
      { id: 'q9', num: '9', pts: 3, kind: 'asm', skills: ['rv.branch', 'rv.mem', 'rv.base'],
        q: `Écris en **RISC-V** le programme qui déchiffre \`msg\` sur place avec la clé 1, puis l'affiche. Le début est donné.

\`lb t1, 0(t0)\` lit l'octet rangé à l'adresse \`t0\`, \`sb t1, 0(t0)\` l'écrit, et \`xori t1, t1, 1\` applique la clé. Services : 4 affiche la chaîne d'adresse \`a1\`, 10 termine.`,
        starter: D + `.data\n    msg: .string "${xor('Bravo', 1)}"\n\n.text\n__start:\n    la t0, msg\n\n`,
        tests: [{ name: 'le message déchiffré', out: 'Bravo', w: 1.5 }],
        crit: [
          { re: '^\\s*beq\\s+\\w+\\s*,\\s*(zero|x0)\\b|^\\s*beqz\\b|^\\s*bnez?\\b', w: 0.5, alone: true, label: 'La boucle s\'arrête sur l\'octet 0 de fin de chaîne' },
          { re: 'addi\\s+t0\\s*,\\s*t0\\s*,\\s*1\\b', w: 0.5, alone: true, label: 'L\'adresse avance d\'un octet à chaque tour' },
          { re: 'li\\s+a0\\s*,\\s*4\\s*\\n\\s*la\\s+a1\\s*,\\s*msg', w: 0.5, alone: true, label: 'Affichage : service 4, avec l\'adresse du début de `msg`' }
        ],
        solution: D + `.data\n    msg: .string "${xor('Bravo', 1)}"\n\n` + String.raw`.text
__start:
    la t0, msg

boucle:
    lb t1, 0(t0)
    beq t1, zero, fin
    xori t1, t1, 1
    sb t1, 0(t0)
    addi t0, t0, 1
    j boucle

fin:
    li a0, 4
    la a1, msg
    ecall
` + FIN,
        solExpl: 'C\'est la fonction `chiffrer`, ligne par ligne : lire `s[i]`, comparer à 0, XOR, réécrire, avancer. À la fin, `t0` pointe sur le `\\0` : pour afficher, il faut reprendre l\'adresse de départ. `msg` est dans `.data`, pas dans `.rodata`, puisqu\'on la modifie.' }
    ] }
  ]
};

G.CONTENT_EXAMS.unshift(MIXTE1, MIXTE2, INTRO);
})(typeof globalThis !== 'undefined' ? globalThis : this);
