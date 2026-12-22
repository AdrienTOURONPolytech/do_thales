/* Révisions Prog Système : chapitre 10 — la mémoire partagée (cours, partie 5). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'shm');
ch.intro = 'Après un `fork`, chacun a **sa** copie des variables. Avec `mmap`, on crée une zone vue par plusieurs processus : le fils écrit, le père lit, sans tube.';
const INC = '#include <sys/mman.h>\n#include <sys/wait.h>\n#include <unistd.h>\n#include <stdio.h>\n';
const INCF = '#include <sys/mman.h>\n#include <sys/stat.h>\n#include <sys/wait.h>\n#include <fcntl.h>\n#include <unistd.h>\n#include <string.h>\n#include <stdio.h>\n';
const INCD = '#include <sys/mman.h>\n#include <sys/stat.h>\n#include <fcntl.h>\n#include <unistd.h>\n#include <string.h>\n#include <stdio.h>\n';
const NOMME = INCF + String.raw`
int main()
{
    if (fork() == 0)
    {
        char *test = "Salut !";
        int fd = shm_open("/partage", O_CREAT | O_RDWR, 0644);
        ftruncate(fd, strlen(test)+1);
        void *addr = mmap(NULL, strlen(test)+1, PROT_WRITE, MAP_SHARED, fd, 0);
        close(fd);
        memcpy(addr, test, strlen(test)+1);
        munmap(addr, strlen(test)+1);
    }
    else
    {
        wait(NULL);
        int fd = shm_open("/partage", O_RDONLY, 0);
        struct stat sb;
        fstat(fd, &sb);
        char *addr = mmap(NULL, sb.st_size, PROT_READ, MAP_SHARED, fd, 0);
        close(fd);
        printf("Message recu : %s\n", addr);
        munmap(addr, sb.st_size);
        shm_unlink("/partage");
    }
    return 0;
}
`;
const FICHIER = INCF + String.raw`
int main()
{
    char *test = "Salut !";
    int taille = strlen(test)+1;
    int fd = open("/tmp/partage", O_RDWR | O_CREAT, 0644);
    ftruncate(fd, taille);
    close(fd);
    if (fork() == 0)
    {
        int fd = open("/tmp/partage", O_RDWR);
        void *addr = mmap(NULL, taille, PROT_WRITE, MAP_SHARED, fd, 0);
        close(fd);
        memcpy(addr, test, taille);
        munmap(addr, taille);
    }
    else
    {
        wait(NULL);
        int fd = open("/tmp/partage", O_RDONLY);
        char *addr = mmap(NULL, taille, PROT_READ, MAP_SHARED, fd, 0);
        close(fd);
        printf("Message recu : %s\n", addr);
        munmap(addr, taille);
    }
    return 0;
}
`;
const STRUCT = String.raw`
typedef struct
{
    int pret;
    char message[128];
} Partage;
`;
const DEUX = {
  'ecrire.c': INCD + STRUCT + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 2)
        return 1;
    int fd = shm_open("/partage", O_CREAT | O_RDWR, 0644);
    ftruncate(fd, sizeof(Partage));
    Partage *p = mmap(NULL, sizeof(Partage), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    close(fd);
    strcpy(p->message, argv[1]);
    p->pret = 1;
    munmap(p, sizeof(Partage));
    return 0;
}
`,
  'lire.c': INCD + STRUCT + String.raw`
int main()
{
    int fd = shm_open("/partage", O_CREAT | O_RDWR, 0644);
    ftruncate(fd, sizeof(Partage));
    Partage *p = mmap(NULL, sizeof(Partage), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    close(fd);
    while (p->pret == 0)
        usleep(100000);
    printf("%s\n", p->message);
    munmap(p, sizeof(Partage));
    shm_unlink("/partage");
    return 0;
}
`
};
const forks = (n) => (r) => { const k = r.kevents.filter((e) => e.type === 'fork').length; return k === n || `Il faut créer ${n} fils ; ton programme en crée ${k}.`; };

ch.items = [
  {
    id: 'shm-lecon-anon', type: 'lesson', title: 'Partager une variable avec son fils', skills: ['shm.anon'],
    body: `## Rappel : fork copie tout

\`\`\`c
int n = 0;
if (fork() == 0)
{
    n = 42;          // modifie la copie du fils
    return 0;
}
wait(NULL);
printf("%d\\n", n);  // 0 : celle du père n'a pas bougé
\`\`\`

## mmap : une zone commune

\`mmap\` demande au système une zone de mémoire. Avec \`MAP_SHARED\`, elle n'est **pas** copiée par \`fork\` : le père et le fils voient la même.

\`\`\`c
#include <sys/mman.h>

int *n = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE,
              MAP_SHARED | MAP_ANONYMOUS, -1, 0);
\`\`\`

| Paramètre | Ici | Rôle |
|---|---|---|
| adresse | \`NULL\` | le système choisit où |
| taille | \`sizeof(int)\` | en octets |
| protection | \`PROT_READ \\| PROT_WRITE\` | on veut lire **et** écrire |
| drapeaux | \`MAP_SHARED \\| MAP_ANONYMOUS\` | partagée ; pas de fichier derrière |
| descripteur | \`-1\` | pas de fichier |
| début | \`0\` | |

\`mmap\` renvoie l'**adresse** de la zone, à utiliser comme celle d'un \`malloc\`. La zone est remplie de **zéros**. En cas d'erreur : \`MAP_FAILED\` (pas \`NULL\` !).`,
    annot: [
      { code: 'int *n = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);', expl: '**Avant** le `fork`, comme un `pipe` : c\'est par héritage que le fils connaît la zone.' },
      { code: 'if (fork() == 0)', expl: '' },
      { code: '{', expl: '' },
      { code: '    *n = 42;', expl: '`n` est un pointeur : on écrit **dans** la zone avec `*n`.' },
      { code: '    return 0;', expl: '' },
      { code: '}', expl: '' },
      { code: 'wait(NULL);', expl: 'Attend que le fils ait écrit. Sans lui, le père lirait peut-être 0.' },
      { code: 'printf("%d\\n", *n);', expl: 'Affiche **42**.' },
      { code: 'munmap(n, sizeof(int));', expl: 'Libère la zone (l\'équivalent du `free`), avec sa taille.' }
    ],
    after: `On peut y mettre ce qu'on veut : un entier, un tableau (\`10 * sizeof(int)\`), une chaîne, une structure.

> [!retenir] Tube ou mémoire partagée ?
> Un tube **transporte** des données, et \`read\` attend tout seul qu'il y en ait. La mémoire partagée est plus directe, mais rien ne dit au lecteur que les données sont prêtes : c'est à toi de **synchroniser** (\`wait\`, ou un sémaphore : chapitre suivant).`,
    tryCode: INC + String.raw`
int main()
{
    int copie = 0;
    int *n = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (fork() == 0)
    {
        copie = 42;
        *n = 42;
        return 0;
    }
    wait(NULL);
    printf("copie : %d, partagee : %d\n", copie, *n);
    munmap(n, sizeof(int));
    return 0;
}
`
  },
  {
    id: 'shm-predict', type: 'predict', title: 'Copie ou partage ?', skills: ['shm.anon', 'fork.copy'],
    q: 'Qu\'affiche ce programme ?',
    code: INC + String.raw`
int main()
{
    int a = 1;
    int *b = mmap(NULL, 2 * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    b[0] = 1;
    if (fork() == 0)
    {
        a = a + 10;
        b[0] = b[0] + 10;
        b[1] = a;
        return 0;
    }
    wait(NULL);
    printf("%d %d %d\n", a, b[0], b[1]);
    return 0;
}
`, rows: 2,
    expl: '`a` est copiée : elle reste à 1 chez le père. `b[0]` est partagée : 11. Et `b[1]` contient le `a` **du fils** : 11 aussi.'
  },
  {
    id: 'shm-lines', type: 'lines', title: 'Le fils calcule, le père affiche', skills: ['shm.anon'],
    intro: 'Le fils calcule 6 × 7 et range le résultat dans une zone partagée ; le père l\'affiche.',
    pre: INC + '\nint main()\n{',
    steps: [
      { ask: 'Crée la zone partagée pour **un** entier, dans un pointeur `r`. (Lecture et écriture, sans fichier.)', expect: ['int *r = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);', 'int *r = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_ANONYMOUS | MAP_SHARED, -1, 0);'], indent: '    ', mistakes: [['MAP_PRIVATE', 'Avec `MAP_PRIVATE`, chacun a sa copie : il faut `MAP_SHARED`.'], ['0\\s*,\\s*-1\\s*\\)', 'Le descripteur d\'abord (`-1`), puis le début (`0`).'], ['^(?!.*MAP_ANONYMOUS).*MAP_SHARED', 'Il manque `MAP_ANONYMOUS` : sans fichier, il faut le dire.'], ['sizeof\\s*\\(\\s*int\\s*\\*', 'On veut la place d\'un entier : `sizeof(int)`.']], expl: '' },
      { ask: 'Crée un fils, et entre dans sa partie.', expect: ['if (fork() == 0)'], indent: '    ', show: 'if (fork() == 0)\n    {', expl: '' },
      { ask: 'Le fils range `6 * 7` dans la zone.', expect: ['*r = 6 * 7;', '*r = 42;', 'r[0] = 6 * 7;'], indent: '        ', mistakes: [['^\\s*r\\s*=', '`r` est l\'adresse de la zone. Pour écrire dedans : `*r`.']], expl: '' },
      { ask: 'Le fils se termine.', expect: ['return 0;', 'exit(0);'], indent: '        ', show: 'return 0;\n    }', expl: '' },
      { ask: 'Le père attend que le résultat soit prêt.', expect: ['wait(NULL);'], indent: '    ', mistakes: [['sleep', '`sleep` parie sur une durée ; `wait` est sûr.']], expl: '' },
      { ask: 'Il l\'affiche, suivi d\'un retour à la ligne.', expect: ['printf("%d\\n", *r);', 'printf("%d\\n", r[0]);'], indent: '    ', mistakes: [[',\\s*r\\s*\\)', '`r` est une adresse : affiche `*r`.']], expl: '' },
      { ask: 'Libère la zone.', expect: ['munmap(r, sizeof(int));'], indent: '    ', mistakes: [['free', '`free` va avec `malloc`. Ici : `munmap`, avec la taille.']], expl: '' }
    ],
    post: '    return 0;\n}',
    final: 'Avec un code de retour et `WEXITSTATUS`, on ne pouvait renvoyer qu\'un nombre entre 0 et 255. Ici, pas de limite.'
  },
  {
    id: 'shm-qcm-prive', type: 'qcm', title: 'Un seul mot change', skills: ['shm.anon'],
    q: 'On remplace `MAP_SHARED` par `MAP_PRIVATE`. Le fils fait `*n = 42;`, le père fait `wait(NULL);` puis affiche `*n`. Résultat ?',
    choices: [
      { t: '42', why: 'Il faudrait que la zone soit partagée.' },
      { t: '0', ok: true, why: '`MAP_PRIVATE` : la zone est copiée au `fork`, comme une variable ordinaire. Le père garde son 0.' },
      { t: 'Erreur de segmentation', why: 'La zone existe bien dans les deux processus : chacun a la sienne.' },
      { t: '`mmap` renvoie `MAP_FAILED`', why: '`MAP_PRIVATE | MAP_ANONYMOUS` est valable : c\'est même ce que `malloc` utilise pour les grandes tailles.' }
    ]
  },
  {
    id: 'shm-bug-apres', type: 'bug', title: 'Le père voit toujours 0', skills: ['shm.anon'],
    q: 'Le père devrait afficher `Resultat : 42`. La zone est pourtant bien partagée… Corrige le programme.',
    starter: INC + String.raw`
int main()
{
    pid_t fils = fork();
    int *n = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (fils == 0)
    {
        *n = 42;
        return 0;
    }
    wait(NULL);
    printf("Resultat : %d\n", *n);
    munmap(n, sizeof(int));
    return 0;
}
`,
    tests: [{ name: 'le résultat arrive', out: 'Resultat : 42\n' }],
    must: [['mmap', 'Garde la mémoire partagée.']],
    noWarnings: true,
    hints: ['Combien de fois `mmap` est-il exécuté ?', 'C\'est la même erreur qu\'un `pipe` placé après le `fork`.'],
    solution: INC + String.raw`
int main()
{
    int *n = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    pid_t fils = fork();
    if (fils == 0)
    {
        *n = 42;
        return 0;
    }
    wait(NULL);
    printf("Resultat : %d\n", *n);
    munmap(n, sizeof(int));
    return 0;
}
`,
    solExpl: 'Après le `fork`, `mmap` est exécuté **deux fois** : deux zones différentes. Il faut une seule zone, créée avant.'
  },
  {
    id: 'shm-code-somme', type: 'code', title: 'Une somme à deux', skills: ['shm.anon', 'fork.ret'],
    q: `Le père et son fils se partagent le travail : le **fils** additionne la première moitié du tableau, le **père** la seconde. Le père affiche ensuite la somme totale :

\`\`\`text
Somme : 31
\`\`\`

Pour éviter que les deux écrivent au même endroit, crée une zone partagée de **deux** entiers : une case chacun.`,
    starter: INC + String.raw`
#define N 8

int main()
{
    int t[N] = {3, 1, 4, 1, 5, 9, 2, 6};

    return 0;
}
`,
    tests: [{ name: 'le tableau de l\'énoncé', out: 'Somme : 31\n', check: forks(1) }],
    must: [['mmap\\s*\\(', 'Utilise une zone partagée : `mmap`.'], ['munmap\\s*\\(', 'Libère la zone à la fin avec `munmap`.']],
    noWarnings: true,
    hints: ['`int *somme = mmap(NULL, 2 * sizeof(int), …);` puis `somme[0]` pour le fils, `somme[1]` pour le père.', 'La zone est remplie de zéros : pas besoin d\'initialiser.', 'Le père calcule sa moitié **pendant** que le fils travaille, puis fait `wait(NULL)` avant d\'additionner.'],
    solution: INC + String.raw`
#define N 8

int main()
{
    int t[N] = {3, 1, 4, 1, 5, 9, 2, 6};
    int *somme = mmap(NULL, 2 * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (fork() == 0)
    {
        for (int i = 0; i < N / 2; i++)
            somme[0] = somme[0] + t[i];
        return 0;
    }
    for (int i = N / 2; i < N; i++)
        somme[1] = somme[1] + t[i];
    wait(NULL);
    printf("Somme : %d\n", somme[0] + somme[1]);
    munmap(somme, 2 * sizeof(int));
    return 0;
}
`,
    solExpl: 'Le `wait` est placé **après** le calcul du père : avant, les deux moitiés seraient calculées l\'une après l\'autre, et le `fork` ne servirait à rien.'
  },
  {
    id: 'shm-code-stats', type: 'code', title: 'Trois fils, une structure', skills: ['shm.anon', 'fork.loop'],
    q: `Trois fils analysent le même tableau en parallèle : le premier cherche le **minimum**, le deuxième le **maximum**, le troisième calcule la **somme**. Chacun range son résultat dans une structure \`Stats\` **partagée**. Le père attend les trois, puis affiche :

\`\`\`text
min 1, max 9, somme 31
\`\`\``,
    starter: INC + String.raw`
#define N 8

typedef struct
{
    int min;
    int max;
    int somme;
} Stats;

int main()
{
    int t[N] = {3, 1, 4, 1, 5, 9, 2, 6};

    return 0;
}
`,
    tests: [{ name: 'trois résultats', out: 'min 1, max 9, somme 31\n', check: forks(3) }],
    must: [['mmap\\s*\\(', 'Utilise une zone partagée : `mmap`.'], ['sizeof\\s*\\(\\s*Stats\\s*\\)', 'La taille de la zone : `sizeof(Stats)`.']],
    noWarnings: true,
    hints: ['`Stats *s = mmap(NULL, sizeof(Stats), …);` puis `s->min`, `s->max`, `s->somme`.', 'Le minimum et le maximum commencent à `t[0]`, pas à 0 (la zone est remplie de zéros !).', 'Trois `if (fork() == 0) { … return 0; }` à la suite, puis trois `wait(NULL)`.'],
    solution: INC + String.raw`
#define N 8

typedef struct
{
    int min;
    int max;
    int somme;
} Stats;

int main()
{
    int t[N] = {3, 1, 4, 1, 5, 9, 2, 6};
    Stats *s = mmap(NULL, sizeof(Stats), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (fork() == 0)
    {
        s->min = t[0];
        for (int i = 1; i < N; i++)
            if (t[i] < s->min)
                s->min = t[i];
        return 0;
    }
    if (fork() == 0)
    {
        s->max = t[0];
        for (int i = 1; i < N; i++)
            if (t[i] > s->max)
                s->max = t[i];
        return 0;
    }
    if (fork() == 0)
    {
        for (int i = 0; i < N; i++)
            s->somme = s->somme + t[i];
        return 0;
    }
    for (int i = 0; i < 3; i++)
        wait(NULL);
    printf("min %d, max %d, somme %d\n", s->min, s->max, s->somme);
    munmap(s, sizeof(Stats));
    return 0;
}
`,
    solExpl: 'Chaque fils n\'écrit que dans **son** champ : pas de conflit. Le `return 0` de chaque fils est essentiel, sinon il créerait à son tour les fils suivants.'
  },
  {
    id: 'shm-lecon-nomme', type: 'lesson', title: 'Partager entre deux programmes', skills: ['shm.named'],
    body: `## Donner un nom à la zone

Une zone anonyme ne sert qu'entre un père et ses fils. Pour deux programmes indépendants, il faut un **nom**. Deux possibilités, qui ne diffèrent que par la première ligne :

| | Ouvrir | Supprimer |
|---|---|---|
| **Fichier** ordinaire | \`open("/tmp/partage", O_RDWR \\| O_CREAT, 0644)\` | \`unlink("/tmp/partage")\` |
| **Partage nommé** (en mémoire) | \`shm_open("/partage", O_RDWR \\| O_CREAT, 0644)\` | \`shm_unlink("/partage")\` |

La suite est la même :

1. \`ftruncate(fd, taille)\` : donne sa taille à la zone. Un partage tout neuf fait **0 octet** !
2. \`mmap(…, MAP_SHARED, fd, 0)\` : plus de \`MAP_ANONYMOUS\`, et le vrai descripteur à la place de \`-1\`.
3. \`close(fd)\` : une fois la zone projetée, le descripteur ne sert plus.

## L'exemple du cours (partage nommé)

Le fils crée et remplit la zone ; le père la retrouve par son nom.`,
    annot: [
      { code: 'if (fork() == 0)', expl: '' },
      { code: '{', expl: '' },
      { code: '    char *test = "Salut !";', expl: '' },
      { code: '    int fd = shm_open("/partage", O_CREAT | O_RDWR, 0644);', expl: 'Crée le partage. Il apparaît dans `/dev/shm`.' },
      { code: '    ftruncate(fd, strlen(test)+1);', expl: 'Lui donne sa taille. Sans ça : 0 octet, et le programme est tué dès qu\'on écrit dedans.' },
      { code: '    void *addr = mmap(NULL, strlen(test)+1, PROT_WRITE, MAP_SHARED, fd, 0);', expl: 'Projette le partage en mémoire.' },
      { code: '    close(fd);', expl: 'La projection reste valable.' },
      { code: '    memcpy(addr, test, strlen(test)+1);', expl: 'Copie le message dans la zone.' },
      { code: '    munmap(addr, strlen(test)+1);', expl: '' },
      { code: '}', expl: '' },
      { code: 'else', expl: '' },
      { code: '{', expl: '' },
      { code: '    wait(NULL);', expl: 'Le cours met un `sleep(2)` : il faut que le partage **existe** avant de l\'ouvrir. Avec un fils, `wait` est plus sûr.' },
      { code: '    int fd = shm_open("/partage", O_RDONLY, 0);', expl: 'Pas de `O_CREAT` : il doit déjà exister.' },
      { code: '    struct stat sb;', expl: '' },
      { code: '    fstat(fd, &sb);', expl: 'Récupère les informations du partage, dont sa taille : `sb.st_size`.' },
      { code: '    char *addr = mmap(NULL, sb.st_size, PROT_READ, MAP_SHARED, fd, 0);', expl: 'En lecture seule.' },
      { code: '    close(fd);', expl: '' },
      { code: '    printf("Message recu : %s\\n", addr);', expl: '' },
      { code: '    munmap(addr, sb.st_size);', expl: '' },
      { code: '    shm_unlink("/partage");', expl: 'Supprime le partage : un seul processus s\'en charge, à la fin.' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] Une erreur dans l'exemple du cours avec un fichier
> Le diaporama ouvre le fichier avec \`O_WRONLY\` puis fait \`mmap(…, PROT_WRITE, MAP_SHARED, …)\`. Sous Linux, ça échoue (« Permission denied ») : pour écrire dans une projection partagée, il faut ouvrir en **\`O_RDWR\`**. L'exercice suivant te le fait vérifier.

> [!retenir] Vérifier mmap
> \`if (addr == MAP_FAILED) perror("mmap");\` : la valeur d'erreur n'est **pas** \`NULL\`.`,
    tryCode: NOMME
  },
  {
    id: 'shm-bug-fichier', type: 'bug', title: 'L\'exemple du cours plante', skills: ['shm.named', 'exec.err'],
    q: `C'est l'exemple du cours « partage à l'aide d'un fichier ». Le père n'affiche pas le message : le fils est tué par une erreur de segmentation, sans explication.

1. Ajoute un test après le \`mmap\` du fils pour afficher la raison avec \`perror\`.
2. Corrige l'erreur.`,
    starter: FICHIER.replace('int fd = open("/tmp/partage", O_RDWR);', 'int fd = open("/tmp/partage", O_WRONLY);'),
    tests: [{ name: 'le message arrive', out: 'Message recu : Salut !\n' }],
    must: [['MAP_FAILED', 'Ajoute le test `if (addr == MAP_FAILED)` après le `mmap` du fils.']],
    noWarnings: true,
    hints: ['`if (addr == MAP_FAILED)` puis `perror("mmap");` et `return 1;`', '`mmap: Permission denied` : le descripteur n\'a pas les bons droits.', 'Même pour une zone où l\'on ne fait qu\'écrire, `mmap` exige un fichier ouvert en lecture **et** écriture.'],
    solution: FICHIER.replace('PROT_WRITE, MAP_SHARED, fd, 0);\n', 'PROT_WRITE, MAP_SHARED, fd, 0);\n        if (addr == MAP_FAILED)\n        {\n            perror("mmap");\n            return 1;\n        }\n'),
    solExpl: '`mmap` échouait et renvoyait `MAP_FAILED` ; `memcpy` écrivait donc à une adresse invalide. Avec `O_RDWR`, tout marche.'
  },
  {
    id: 'shm-bug-taille', type: 'bug', title: 'Tué par SIGBUS', skills: ['shm.named'],
    q: 'Ce programme est tué par un signal peu courant : `SIGBUS` (« Bus error »). Il manque une ligne. Laquelle ?',
    starter: INCD + String.raw`
int main()
{
    int fd = shm_open("/score", O_CREAT | O_RDWR, 0644);
    int *score = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    close(fd);
    *score = 100;
    printf("Score : %d\n", *score);
    munmap(score, sizeof(int));
    shm_unlink("/score");
    return 0;
}
`,
    tests: [{ name: 'le score s\'affiche', out: 'Score : 100\n' }],
    must: [['shm_open', 'Garde le partage nommé.']],
    noWarnings: true,
    hints: ['Quelle est la taille d\'un partage qui vient d\'être créé ?', '`ftruncate(fd, sizeof(int));`, avant le `mmap`.'],
    solution: INCD + String.raw`
int main()
{
    int fd = shm_open("/score", O_CREAT | O_RDWR, 0644);
    ftruncate(fd, sizeof(int));
    int *score = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
    close(fd);
    *score = 100;
    printf("Score : %d\n", *score);
    munmap(score, sizeof(int));
    shm_unlink("/score");
    return 0;
}
`,
    solExpl: 'Le partage faisait **0 octet** : `mmap` réussit quand même, mais il n\'y a rien derrière l\'adresse. Dès qu\'on y touche : `SIGBUS`.'
  },
  {
    id: 'shm-code-deux', type: 'code', title: 'Deux programmes, une zone', skills: ['shm.named', 'exec.args'],
    multi: ['ecrire.c', 'lire.c'], terms: ['Écrire', 'Lire'],
    q: `Deux programmes partagent la zone nommée \`/partage\`, qui contient une structure \`Partage\` : un entier \`pret\` et un \`message\`.

- \`./ecrire "Bonjour"\` copie son argument dans la zone, puis met \`pret\` à 1.
- \`./lire\` attend que \`pret\` vaille 1 (en dormant un peu entre deux vérifications), affiche le message, puis supprime le partage.

On doit pouvoir lancer l'un ou l'autre en premier.`,
    starter: { 'ecrire.c': INCD + STRUCT + '\nint main(int argc, char *argv[])\n{\n    if (argc != 2)\n        return 1;\n\n    return 0;\n}\n', 'lire.c': INCD + STRUCT + '\nint main()\n{\n\n    return 0;\n}\n' },
    tests: [
      { name: 'lire d\'abord, écrire une seconde après', main: 'lire.c', peers: [{ file: 'ecrire.c', args: ['Bonjour'], delay: 1 }], out: 'Bonjour\n' },
      { name: 'écrire d\'abord', main: 'ecrire.c', args: ['Coucou'], out: '', peers: [{ file: 'lire.c', delay: 1 }], peerOut: { 'lire.c': 'Coucou\n' }, want: '`lire` affiche `Coucou`' }
    ],
    must: [['shm_open', 'Utilise un partage nommé : `shm_open`.'], ['shm_unlink', '`lire` doit supprimer le partage avec `shm_unlink`.']],
    noWarnings: true,
    hints: ['Dans les **deux** programmes : `shm_open` avec `O_CREAT | O_RDWR`, `ftruncate(fd, sizeof(Partage))`, puis `mmap`. Refaire `ftruncate` avec la même taille n\'efface rien.', '`Partage *p = mmap(…);` puis `p->pret` et `strcpy(p->message, argv[1]);`', 'Attendre : `while (p->pret == 0) usleep(100000);`'],
    solution: DEUX,
    solExpl: 'L\'ordre des deux écritures compte : le message **d\'abord**, `pret` **ensuite**. Dans l\'autre sens, `lire` pourrait afficher un message pas encore copié. Attendre dans une boucle, c\'est de l\'**attente active** : le chapitre suivant fait mieux, avec un sémaphore.'
  },
  {
    id: 'shm-qcm-pointeur', type: 'qcm', title: 'Un pointeur dans la zone partagée', skills: ['shm.anon', 'shm.named'],
    q: '`p` pointe vers une zone partagée. Que se passe-t-il quand le père affiche `p->nom` ?',
    code: String.raw`typedef struct { char *nom; } Partage;
Partage *p = mmap(NULL, sizeof(Partage), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
if (fork() == 0)
{
    p->nom = malloc(10);
    strcpy(p->nom, "Bob");
    return 0;
}
wait(NULL);
printf("%s\n", p->nom);`,
    choices: [
      { t: 'Il affiche `Bob`', why: 'Le pointeur est partagé, mais pas les caractères : ils sont dans le tas **du fils**.' },
      { t: 'N\'importe quoi, ou une erreur de segmentation', ok: true, why: 'L\'adresse n\'a de sens que dans la mémoire du fils. Il faut mettre les caractères eux-mêmes dans la structure : `char nom[10];`.' },
      { t: 'Ça ne compile pas', why: 'Le compilateur ne peut pas le deviner : aucun avertissement.' },
      { t: 'Il affiche `(null)`', why: 'Le pointeur a bien été écrit par le fils : il ne vaut pas `NULL`.' }
    ]
  },
  {
    id: 'shm-qcm-sync', type: 'qcm', title: 'Ce qui manque', skills: ['shm.anon', 'sync.race'],
    q: 'Dans le cours, le père fait `sleep(1);` avant de lire la zone partagée. Pourquoi est-ce une mauvaise synchronisation ?',
    choices: [
      { t: '`sleep` vide la zone partagée', why: '`sleep` ne touche pas à la mémoire.' },
      { t: 'Rien ne garantit que le fils a fini en 1 seconde, et s\'il finit en 1 ms, on perd du temps', ok: true, why: 'On parie sur une durée. Il faut attendre un **événement** : la fin du fils (`wait`) ou un sémaphore.' },
      { t: '`sleep` bloque aussi le fils', why: 'Il n\'endort que le processus qui l\'appelle.' },
      { t: 'Le père ne peut pas lire une zone créée avant le `fork`', why: 'Au contraire, c\'est obligatoire pour une zone anonyme.' }
    ]
  }
];
G.CONTENT_FICHES.shm = `### Entre père et fils (anonyme)
\`\`\`c
#include <sys/mman.h>

int *n = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE,
              MAP_SHARED | MAP_ANONYMOUS, -1, 0);   // AVANT le fork
*n = 42;
munmap(n, sizeof(int));
\`\`\`
Remplie de zéros. Erreur : \`MAP_FAILED\`.

### Entre deux programmes (nommé)
\`\`\`c
int fd = shm_open("/partage", O_CREAT | O_RDWR, 0644);
ftruncate(fd, taille);          // sinon 0 octet → SIGBUS
void *p = mmap(NULL, taille, PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0);
close(fd);
…
munmap(p, taille);
shm_unlink("/partage");         // un seul processus, à la fin
\`\`\`
Avec un fichier : \`open("/tmp/partage", O_RDWR | O_CREAT, 0644)\`, le reste est pareil. Retrouver la taille : \`struct stat sb; fstat(fd, &sb);\` puis \`sb.st_size\`.

### Pièges
- \`mmap\` après le \`fork\` : deux zones différentes.
- \`MAP_PRIVATE\` : pas partagé.
- Ouvrir en \`O_RDWR\`, même pour seulement écrire.
- Pas de pointeur dans la zone : son adresse n'a de sens que chez celui qui l'a écrite.
- Rien ne prévient le lecteur : \`wait\` ou sémaphore, pas \`sleep\`.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
