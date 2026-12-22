/* Révisions Prog Système : chapitre 7 — les tubes nommés et la messagerie (cours, partie 4 ; TD, partie 2.2). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'fifo');
ch.intro = 'Deux programmes différents, `alice.c` et `bob.c`, qui se parlent. La fin du TD : du simple message jusqu\'à la « vraie messagerie instantanée » non bloquante. Ici tu écris **deux** fichiers, chacun lancé dans son terminal.';
const INC = '#include <unistd.h>\n#include <fcntl.h>\n#include <sys/stat.h>\n#include <stdio.h>\n#include <string.h>\n';
const INCM = '#include <unistd.h>\n#include <fcntl.h>\n#include <sys/stat.h>\n#include <string.h>\n';
const CC = G.CC;
const clean = (s) => (s || '').replace(/\0/g, '');
// taper une ligne dans le terminal du programme n (0 : le programme principal, 1 : le premier autre)
const type = (n, txt) => (k, p, peers) => { const q = n ? peers[n - 1].p : p; if (q && q.tty) q.tty.feed(CC.strBytes(txt)); };

const UN = {
  'alice.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_RDONLY);
    char message[128];
    read(fd, message, 128);
    printf("%s\n", message);
    close(fd);
    return 0;
}
`,
  'bob.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    char *message = "Salut Alice !";
    write(fd, message, strlen(message)+1);
    close(fd);
    return 0;
}
`
};
const INFINI = {
  'alice.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_RDONLY);
    while (1)
    {
        char message[128];
        read(fd, message, 128);
        printf("%s\n", message);
    }
    close(fd);
    return 0;
}
`,
  'bob.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    while (1)
    {
        char message[128] = "Salut Alice !";
        write(fd, message, 128);
    }
    close(fd);
    return 0;
}
`
};
const UNIQUE = {
  'alice.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_RDWR);
    while (1)
    {
        char message[128];
        read(fd, message, 128);
        printf("%s\n", message);
        char *msg = "Salut Bob !";
        write(fd, msg, strlen(msg)+1);
    }
    close(fd);
    return 0;
}
`,
  'bob.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_RDWR);
    while (1)
    {
        char *message = "Salut Alice !";
        write(fd, message, strlen(message)+1);
        char msg[128];
        read(fd, msg, 128);
        printf("%s\n", msg);
    }
    close(fd);
    return 0;
}
`
};
const CHAT = {
  'alice.c': INCM + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_RDONLY);
    int fd1 = open("/tmp/tube1", O_WRONLY);
    char *bob = "Bob : ";
    while (1)
    {
        char message[128];
        int taille = read(fd, message, sizeof(message));
        write(STDOUT_FILENO, bob, strlen(bob));
        write(STDOUT_FILENO, message, taille);
        taille = read(STDIN_FILENO, message, sizeof(message));
        write(fd1, message, taille);
    }
    close(fd);
    close(fd1);
    return 0;
}
`,
  'bob.c': INCM + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    int fd1 = open("/tmp/tube1", O_RDONLY);
    char *alice = "Alice : ";
    while (1)
    {
        char message[128];
        int taille = read(STDIN_FILENO, message, sizeof(message));
        write(fd, message, taille);
        taille = read(fd1, message, sizeof(message));
        write(STDOUT_FILENO, alice, strlen(alice));
        write(STDOUT_FILENO, message, taille);
    }
    close(fd);
    close(fd1);
    return 0;
}
`
};
const NONBLOC = {
  'alice.c': INCM + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_RDONLY | O_NONBLOCK);
    int fd1 = open("/tmp/tube1", O_WRONLY);
    char *bob = "Bob : ";
    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
    while (1)
    {
        char message[128];
        int taille = read(fd, message, sizeof(message));
        if (taille > 0)
        {
            write(STDOUT_FILENO, bob, strlen(bob));
            write(STDOUT_FILENO, message, taille);
        }
        taille = read(STDIN_FILENO, message, sizeof(message));
        if (taille > 0)
            write(fd1, message, taille);
    }
    close(fd);
    close(fd1);
    return 0;
}
`,
  'bob.c': INCM + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    int fd1 = open("/tmp/tube1", O_RDONLY | O_NONBLOCK);
    char *alice = "Alice : ";
    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
    while (1)
    {
        char message[128];
        int taille = read(STDIN_FILENO, message, sizeof(message));
        if (taille > 0)
            write(fd, message, taille);
        taille = read(fd1, message, sizeof(message));
        if (taille > 0)
        {
            write(STDOUT_FILENO, alice, strlen(alice));
            write(STDOUT_FILENO, message, taille);
        }
    }
    close(fd);
    close(fd1);
    return 0;
}
`
};

ch.items = [
  {
    id: 'fifo-lecon', type: 'lesson', title: 'Un tube avec un nom', skills: ['fifo.basics'],
    body: `## Le problème du tube anonyme

Pour utiliser un tube anonyme, il faut en avoir **hérité** par un \`fork\`. Deux programmes lancés séparément, dans deux terminaux, ne peuvent pas : aucun ne connaît les descripteurs de l'autre.

Un **tube nommé** (ou *fifo*) est un tube qui a un **nom de fichier**, par exemple \`/tmp/tube\`. N'importe quel programme qui connaît ce nom peut l'ouvrir.

\`\`\`c
#include <sys/stat.h>
#include <fcntl.h>

mkfifo("/tmp/tube", 0644);                // le créer (0644 : droits d'accès)
int fd = open("/tmp/tube", O_RDONLY);     // l'ouvrir en lecture
int fd = open("/tmp/tube", O_WRONLY);     // … ou en écriture
\`\`\`

Ensuite, \`read\`, \`write\` et \`close\` s'utilisent **exactement** comme avant, sauf qu'il n'y a plus qu'**un** descripteur par programme.

> [!retenir] open attend l'autre
> \`open\` sur un tube nommé est **bloquant** : le lecteur attend qu'un écrivain ouvre aussi le tube, et inversement. Les deux programmes se retrouvent donc automatiquement au rendez-vous.

## La question du TD

« Adapter la première question pour que la communication ait lieu entre deux programmes différents, \`alice.c\` et \`bob.c\`. » Voici \`alice.c\`, qui lit :`,
    annot: [
      { code: '#include <fcntl.h>', expl: 'Pour `open` et les constantes `O_…`. **Oublié dans le corrigé** : sans lui, `O_RDONLY` est inconnu et ça ne compile pas.' },
      { code: '#include <sys/stat.h>', expl: 'Pour `mkfifo`. Oublié aussi dans plusieurs versions du corrigé.' },
      { code: '', expl: '' },
      { code: 'mkfifo("/tmp/tube", 0644);', expl: 'Crée le tube. S\'il existe déjà, `mkfifo` échoue (« File exists »), et ce n\'est **pas grave** : on n\'a pas besoin de tester son retour.', words: [['"/tmp/tube"', 'Dans `/tmp`, tout le monde a le droit de créer un fichier.'], ['0644', 'En octal (le 0 devant compte) : le propriétaire lit et écrit, les autres lisent.']] },
      { code: 'int fd = open("/tmp/tube", O_RDONLY);', expl: 'Bloque ici jusqu\'à ce que Bob ouvre le tube en écriture.', words: [['O_RDONLY', '*Read only* : lecture seule.']] },
      { code: 'char message[128];', expl: '' },
      { code: 'read(fd, message, 128);', expl: 'Comme avec un tube anonyme.' },
      { code: 'printf("%s\\n", message);', expl: '' },
      { code: 'close(fd);', expl: '' }
    ],
    after: `Et \`bob.c\`, qui écrit : les deux mêmes premières lignes, avec \`O_WRONLY\`, puis \`write(fd, message, strlen(message)+1);\`.

> [!examen] Pourquoi mkfifo dans les deux programmes ?
> « L'un des deux va échouer, mais cela permet de pouvoir lancer Alice ou Bob en premier indifféremment. »

Le fichier \`/tmp/tube\` **reste** après la fin des programmes. On peut le réutiliser, ou le supprimer avec \`unlink("/tmp/tube")\` (en C) ou \`rm /tmp/tube\`.`,
    tryCode: UN
  },
  {
    id: 'fifo-shell', type: 'shell', title: 'Un tube nommé dans le terminal', skills: ['fifo.basics', 'proc.shell'],
    files: {}, noEditor: true, terms: ['Lecteur', 'Écrivain'],
    q: 'Avant d\'écrire du C, joue avec un tube nommé en ligne de commande. Tu as deux terminaux : utilise les onglets pour passer de l\'un à l\'autre.',
    goals: [
      { id: 'mk', text: 'Crée le tube `/tmp/tube` avec la commande `mkfifo`', check: (ev, ctx) => { const n = ctx.ws.world.k.vfs.get('/tmp/tube'); return !!n && n.type === 'fifo'; } },
      { id: 'ls', text: 'Regarde-le avec `ls -l /tmp` : quelle est la première lettre de la ligne ?', after: 'mk', check: (ev) => ev.type === 'done' && /^ls\s+-l/.test(ev.line) && /^p.*tube/m.test(ev.out), expl: '`p` comme *pipe*. (`d` : dossier, `-` : fichier ordinaire.)' },
      { id: 'cat', text: 'Lis le tube avec `cat /tmp/tube` : la commande reste bloquée', after: 'mk', check: (ev) => ev.type === 'cmd' && /^cat\s+(<\s*)?\/tmp\/tube/.test(ev.line), expl: '`cat` est bloqué dans son `open` : il attend un écrivain.' },
      { id: 'echo', text: 'Dans l\'**autre** terminal, écris dedans : `echo "Salut" > /tmp/tube`', after: 'cat', check: (ev) => ev.type === 'done' && /^cat/.test(ev.line) && ev.out.trim().length > 0, expl: 'Le message est arrivé, et `cat` s\'est terminé : quand `echo` a fermé le tube, `read` a renvoyé 0.' },
      { id: 'rm', text: 'Supprime le tube avec `rm`', after: 'echo', check: (ev, ctx) => ev.type === 'done' && /^rm\s/.test(ev.line) && !ctx.ws.world.k.vfs.get('/tmp/tube') }
    ],
    hints: ['`mkfifo /tmp/tube`', '`cat /tmp/tube` dans le premier terminal, puis clique sur l\'onglet « Écrivain ».', '`rm /tmp/tube`'],
    sol: ['mkfifo /tmp/tube', 'ls -l /tmp', 'cat /tmp/tube', '@2', 'echo "Salut" > /tmp/tube', 'rm /tmp/tube']
  },
  {
    id: 'fifo-qcm-open', type: 'qcm', title: 'Alice est seule', skills: ['fifo.basics'],
    q: 'On lance `./alice` (celle qui lit). Bob n\'est pas encore lancé. Que fait Alice ?',
    code: String.raw`mkfifo("/tmp/tube", 0644);
int fd = open("/tmp/tube", O_RDONLY);
char message[128];
read(fd, message, 128);
printf("%s\n", message);`,
    choices: [
      { t: 'Elle est bloquée dans `open`', ok: true, why: 'Pas d\'écrivain : l\'`open` en lecture attend. Elle n\'est pas encore arrivée au `read`.' },
      { t: 'Elle est bloquée dans `read`', why: 'Elle n\'y arrive pas : c\'est déjà l\'`open` qui bloque.' },
      { t: '`open` échoue et renvoie -1', why: 'L\'absence d\'écrivain n\'est pas une erreur : elle attend.' },
      { t: '`read` renvoie 0 et elle affiche n\'importe quoi', why: '0 est renvoyé quand l\'écrivain est **parti** après être venu. Ici, il n\'est jamais venu.' }
    ]
  },
  {
    id: 'fifo-lines-bob', type: 'lines', title: 'bob.c, ligne par ligne', skills: ['fifo.basics'],
    intro: 'Écris le contenu de `main` pour `bob.c` : il envoie `Salut Alice !` dans `/tmp/tube`.',
    pre: INC + '\nint main()\n{', runnable: false,
    steps: [
      { ask: 'Crée le tube nommé, avec les droits `0644`.', expect: ['mkfifo("/tmp/tube", 0644);'], indent: '    ', mistakes: [['[^0]644', 'Il faut le 0 devant : `0644` (nombre en octal).'], ['pipe', 'Un tube **nommé** se crée avec `mkfifo`.']], expl: '' },
      { ask: 'Ouvre-le en **écriture**, et garde le descripteur dans `fd`.', expect: ['int fd = open("/tmp/tube", O_WRONLY);'], indent: '    ', mistakes: [['O_RDONLY', 'Bob écrit : `O_WRONLY`.'], ['O_RDWR', 'Il ne fait qu\'écrire : `O_WRONLY`.'], ['fopen', '`fopen` donne un `FILE *`. Ici on travaille avec des descripteurs : `open`.']], expl: '' },
      { ask: 'Si l\'ouverture a échoué…', expect: ['if (fd < 0)', 'if (fd == -1)'], indent: '    ', expl: 'L\'énoncé du TD rappelle de « vérifier le retour de chacun des appels systèmes ».' },
      { ask: '… affiche l\'erreur exacte (avec le texte `open`).', expect: ['perror("open");'], indent: '        ', expl: '' },
      { ask: 'Le texte `Salut Alice !`, dans un pointeur `message`.', expect: ['char *message = "Salut Alice !";', 'char message[] = "Salut Alice !";'], indent: '    ', expl: '' },
      { ask: 'Envoie-le, avec son `\\0`.', expect: ['write(fd, message, strlen(message)+1);'], indent: '    ', mistakes: [['fd\\s*\\[', 'Avec un tube nommé, `fd` est un simple entier, pas un tableau.'], ['strlen\\s*\\(\\s*message\\s*\\)\\s*\\)', 'Il manque le `\\0`.']], expl: '' },
      { ask: 'Ferme le tube.', expect: ['close(fd);'], indent: '    ', expl: '' }
    ],
    post: '    return 0;\n}',
    final: 'Pour `alice.c`, il suffit de remplacer `O_WRONLY` par `O_RDONLY` et le `write` par un `read` et un `printf`.'
  },
  {
    id: 'fifo-code-alice', type: 'code', title: 'TD : alice.c et bob.c', skills: ['fifo.basics'], prof: true,
    multi: ['alice.c', 'bob.c'],
    q: `**Exercice du TD** : adapte la communication à **deux programmes différents**. \`bob.c\` envoie \`Salut Alice !\` ; \`alice.c\` le reçoit et l'affiche. Utilise le tube nommé \`/tmp/tube\`.

On doit pouvoir lancer Alice **ou** Bob en premier. Change de fichier avec les onglets de l'éditeur.`,
    starter: { 'alice.c': '', 'bob.c': '' },
    tests: [
      { name: 'Alice d\'abord, Bob une seconde après', main: 'alice.c', peers: [{ file: 'bob.c', delay: 1 }], out: 'Salut Alice !\n', peerOut: { 'bob.c': '' } },
      { name: 'Bob d\'abord, Alice une seconde après', main: 'bob.c', peers: [{ file: 'alice.c', delay: 1 }], out: '', peerOut: { 'alice.c': 'Salut Alice !\n' }, want: 'Alice affiche `Salut Alice !`' }
    ],
    must: [['mkfifo\\s*\\(', 'Il faut un tube **nommé** : `mkfifo`.']],
    noWarnings: true,
    hints: ['Le même `mkfifo("/tmp/tube", 0644);` au début des **deux** programmes.', 'Alice : `open("/tmp/tube", O_RDONLY)`. Bob : `open("/tmp/tube", O_WRONLY)`.', 'Includes : `<unistd.h>`, `<fcntl.h>`, `<sys/stat.h>`, `<stdio.h>`, `<string.h>`.'],
    solution: UN,
    solExpl: 'Le corrigé, avec `<fcntl.h>` et `<sys/stat.h>` en plus : sans `<fcntl.h>`, gcc refuse de compiler (`O_RDONLY` inconnu).'
  },
  {
    id: 'fifo-code-infini', type: 'code', title: 'TD : une infinité de messages', skills: ['fifo.basics', 'pipe.close'], prof: true,
    multi: ['alice.c', 'bob.c'],
    q: '**Exercice du TD** : fais en sorte que Bob puisse écrire une infinité de fois `Salut Alice !`, et qu\'Alice les lise et les affiche tous. Comme pour les tubes anonymes, une taille fixe (128 octets) évite que les messages se collent.',
    starter: UN,
    tests: [{ name: 'sans s\'arrêter', main: 'alice.c', peers: [{ file: 'bob.c' }], until: 0.4, endless: true, want: 'Des dizaines de `Salut Alice !`', check: (r) => { const l = r.stdout.split('\n'), n = l.filter((x) => x === 'Salut Alice !').length; if (n < 15) return `Le message n'est affiché que ${n} fois.`; if (r.alive.length < 2) return 'Un des deux programmes s\'est arrêté.'; return l.slice(0, -1).every((x) => 'Salut Alice !'.endsWith(x)) || 'Alice affiche autre chose que le message.'; } }],
    noWarnings: true,
    hints: ['Une boucle infinie dans chaque programme, **après** l\'`open`.', 'L\'`open` ne se fait qu\'une fois.'],
    solution: INFINI,
    solExpl: 'Le corrigé : « on ajoute juste une boucle infinie pour réaliser cela ». Remarque : si Bob est arrêté (`Ctrl+C`), le `read` d\'Alice renvoie 0 sans bloquer, et elle réaffiche le dernier message sans fin. Pour l\'éviter : `while (read(fd, message, 128) > 0)`.'
  },
  {
    id: 'fifo-qcm-depart', type: 'qcm', title: 'Bob s\'en va', skills: ['fifo.basics', 'pipe.close'],
    q: 'Alice lit en boucle avec `while (1) { read(fd, message, 128); printf("%s\\n", message); }`. On arrête Bob avec `Ctrl+C`. Que fait Alice ?',
    choices: [
      { t: 'Elle attend un nouveau message', why: 'Pour attendre, il faudrait qu\'un écrivain ait encore le tube ouvert.' },
      { t: 'Elle réaffiche le dernier message sans fin', ok: true, why: 'Plus d\'écrivain : `read` renvoie **0** immédiatement, à chaque tour. `message` n\'est pas modifié : elle affiche l\'ancien contenu, à toute vitesse.' },
      { t: 'Elle est tuée par `SIGPIPE`', why: '`SIGPIPE` concerne celui qui **écrit** sans lecteur.' },
      { t: 'Elle s\'arrête toute seule', why: '`while (1)` ne regarde pas le retour de `read`.' }
    ]
  },
  {
    id: 'fifo-unique', type: 'lesson', title: 'Les deux sens avec un seul tube', skills: ['fifo.chat', 'fifo.basics'],
    body: `## La question piège du TD

« Faire en sorte que la communication puisse se faire dans les deux sens mais cette fois-ci avec un **unique** tube. Quelle limite y a-t-il à utiliser un unique tube ? »

Techniquement c'est possible : chacun ouvre le tube en lecture **et** écriture, avec \`O_RDWR\`.

\`\`\`c
int fd = open("/tmp/tube", O_RDWR);
\`\`\`

- Alice : lit, affiche, puis écrit \`Salut Bob !\`.
- Bob : écrit \`Salut Alice !\`, puis lit et affiche.

> [!attention] La limite
> Un tube ne sait pas **à qui** un message est destiné : le premier qui lit le prend. Bob vient d'écrire \`Salut Alice !\` ; s'il fait son \`read\` avant qu'Alice ait eu le temps de lire, il récupère **son propre message**. Tout dépend de l'ordonnancement.

> [!examen] La réponse du corrigé
> « Il est possible qu'en fonction de l'ordonnancement et de la rapidité d'exécution, Alice ou Bob lise son propre message. Il est donc préférable d'avoir un double-tube. »

Autre différence : avec \`O_RDWR\`, l'\`open\` **ne bloque plus** (chacun est à la fois lecteur et écrivain, donc personne n'attend personne), et \`read\` ne renvoie jamais 0.`
  },
  {
    id: 'fifo-code-unique', type: 'code', title: 'TD : les deux sens, un seul tube', skills: ['fifo.chat', 'fifo.basics'], prof: true,
    multi: ['alice.c', 'bob.c'],
    q: `**Exercice du TD** : une communication dans les deux sens avec un **unique** tube \`/tmp/tube\`, en boucle infinie.

- Bob écrit \`Salut Alice !\`, puis lit une réponse et l'affiche.
- Alice lit un message, l'affiche, puis répond \`Salut Bob !\`.

Regarde bien ce que chacun affiche dans son terminal : qui lit les messages de qui ?`,
    starter: { 'alice.c': INC + '\nint main()\n{\n    mkfifo("/tmp/tube", 0644);\n\n    return 0;\n}\n', 'bob.c': INC + '\nint main()\n{\n    mkfifo("/tmp/tube", 0644);\n\n    return 0;\n}\n' },
    tests: [{ name: 'quelques instants', main: 'alice.c', peers: [{ file: 'bob.c' }], until: 0.3, endless: true, want: 'Des messages dans les deux terminaux… parfois lus par celui qui les a écrits', check: (r, codes, outs) => { const a = clean(outs['alice.c']), b = clean(outs['bob.c']); if (!/Salut/.test(a + b)) return 'Aucun message n\'est affiché.'; if (!/O_RDWR/.test(codes['alice.c']) || !/O_RDWR/.test(codes['bob.c'])) return 'Chacun doit ouvrir le tube en lecture et écriture : O_RDWR.'; if (r.alive.length < 2) return 'Un des deux programmes s\'est arrêté.'; return /Salut (Alice|Bob) !/.test(a) && /Salut (Alice|Bob) !/.test(b) || 'Un des deux n\'affiche rien.'; } }],
    noWarnings: true,
    hints: ['`open("/tmp/tube", O_RDWR)` des deux côtés.', 'Dans la boucle de Bob : `write` puis `read`. Dans celle d\'Alice : `read` puis `write`.'],
    solution: UNIQUE,
    solExpl: 'Dans le terminal de Bob, tu as sûrement vu `Salut Alice !` : il a lu son propre message. C\'est la limite demandée par la question.'
  },
  {
    id: 'fifo-qcm-unique', type: 'qcm', title: 'TD : quelle limite ?', skills: ['fifo.chat'],
    q: 'Quelle limite y a-t-il à utiliser un unique tube pour communiquer dans les deux sens ?',
    choices: [
      { t: 'Un tube ne peut pas être ouvert en `O_RDWR`', why: 'Si, sous Linux, un tube nommé s\'ouvre en lecture et écriture.' },
      { t: 'Un programme peut lire son propre message au lieu de celui de l\'autre', ok: true, why: 'Le tube ne sait pas à qui est destiné un message. Selon l\'ordonnancement, celui qui vient d\'écrire peut lire en premier.' },
      { t: 'Le tube est détruit après le premier message', why: 'Un tube nommé reste, même après la fin des programmes.' },
      { t: 'On ne peut envoyer que 128 octets', why: '128 est la taille du tableau choisi, pas une limite du tube.' }
    ]
  },
  {
    id: 'fifo-double', type: 'lesson', title: 'La messagerie, à tour de rôle', skills: ['fifo.chat'],
    body: `## Un tube par sens, et le clavier

« Créer une messagerie instantanée entre deux programmes qui liront et écriront à tour de rôle des entrées utilisateurs. On utilisera un double-tube. »

| Tube | Bob | Alice |
|---|---|---|
| \`/tmp/tube\` | écrit | lit |
| \`/tmp/tube1\` | lit | écrit |

L'énoncé demande d'utiliser \`read\` et \`write\` aussi pour le clavier et l'écran, avec deux descripteurs toujours ouverts : \`STDIN_FILENO\` (0) et \`STDOUT_FILENO\` (1).

\`\`\`c
int taille = read(STDIN_FILENO, message, sizeof(message));   // ce que l'utilisateur tape
write(STDOUT_FILENO, message, taille);                       // l'afficher
\`\`\`

> [!retenir] Garder la taille
> \`read\` au clavier renvoie le nombre de caractères tapés, **y compris le \`\\n\`** de la touche Entrée, mais **sans \`\\0\`**. Pas de \`strlen\` ni de \`printf("%s")\` : on renvoie exactement \`taille\` octets.

> [!attention] Ouvrir dans le même ordre !
> \`open\` bloque jusqu'à ce que l'autre ouvre **le même** tube. Si Alice commence par \`/tmp/tube\` et Bob par \`/tmp/tube1\`, chacun attend l'autre : interblocage. Les deux doivent ouvrir \`/tmp/tube\` **d'abord**, puis \`/tmp/tube1\`.

Voici \`alice.c\` :`,
    annot: [
      { code: 'mkfifo("/tmp/tube", 0644);', expl: '' },
      { code: 'mkfifo("/tmp/tube1", 0644);', expl: '' },
      { code: 'int fd = open("/tmp/tube", O_RDONLY);', expl: 'Premier tube : Alice **lit**. (Chez Bob : `/tmp/tube` aussi en premier, avec `O_WRONLY`.)' },
      { code: 'int fd1 = open("/tmp/tube1", O_WRONLY);', expl: 'Deuxième tube : Alice **écrit**. (Chez Bob : `O_RDONLY`.)' },
      { code: 'char *bob = "Bob : ";', expl: 'Pour afficher qui parle.' },
      { code: 'while (1)', expl: '' },
      { code: '{', expl: '' },
      { code: '    char message[128];', expl: '' },
      { code: '    int taille = read(fd, message, sizeof(message));', expl: 'Attend un message de Bob.', words: [['sizeof(message)', '128 : ici `message` est un vrai tableau, donc `sizeof` donne sa taille.']] },
      { code: '    write(STDOUT_FILENO, bob, strlen(bob));', expl: 'Affiche `Bob : `. (Le corrigé écrit `strlen(bob)+1` : ça envoie aussi un `\\0`, invisible à l\'écran.)' },
      { code: '    write(STDOUT_FILENO, message, taille);', expl: 'Puis le message, `\\n` compris.' },
      { code: '    taille = read(STDIN_FILENO, message, sizeof(message));', expl: 'Attend qu\'Alice tape sa réponse.' },
      { code: '    write(fd1, message, taille);', expl: 'L\'envoie à Bob.' },
      { code: '}', expl: '' }
    ],
    after: 'Bob fait la même chose dans l\'ordre inverse : clavier → `/tmp/tube`, puis `/tmp/tube1` → écran. C\'est donc Bob qui parle en premier.',
    tryCode: CHAT
  },
  {
    id: 'fifo-qcm-ordre', type: 'qcm', title: 'L\'ordre des open', skills: ['fifo.chat', 'fifo.basics'],
    q: 'Quel programme `bob.c` reste bloqué avec cette Alice ?',
    code: String.raw`/* alice.c */
int fd  = open("/tmp/tube",  O_RDONLY);
int fd1 = open("/tmp/tube1", O_WRONLY);`,
    choices: [
      { t: '`open("/tmp/tube", O_WRONLY)` puis `open("/tmp/tube1", O_RDONLY)`', why: 'Même ordre qu\'Alice : ils se retrouvent sur `/tmp/tube`, puis sur `/tmp/tube1`.' },
      { t: '`open("/tmp/tube1", O_RDONLY)` puis `open("/tmp/tube", O_WRONLY)`', ok: true, why: 'Alice attend un écrivain sur `tube`, Bob attend un écrivain sur `tube1` : chacun est bloqué dans son premier `open`.' },
      { t: 'Les deux fonctionnent', why: 'L\'ordre d\'ouverture compte, parce que chaque `open` est bloquant.' },
      { t: 'Les deux bloquent', why: 'Celui qui ouvre dans le même ordre qu\'Alice fonctionne.' }
    ]
  },
  {
    id: 'fifo-code-chat', type: 'code', title: 'TD : messagerie à tour de rôle', skills: ['fifo.chat'], prof: true,
    multi: ['alice.c', 'bob.c'],
    q: `**Exercice du TD** : une messagerie instantanée entre deux programmes, à tour de rôle, avec deux tubes (\`/tmp/tube\` et \`/tmp/tube1\`). **Bob parle en premier.** On utilise \`read\` et \`write\` avec \`STDIN_FILENO\` et \`STDOUT_FILENO\`.

Quand Alice reçoit un message, son terminal affiche \`Bob : \` suivi du message ; chez Bob, \`Alice : \`. Chaque programme boucle sans fin.

Essaie-la pour de vrai : lance les deux, et tape dans chaque terminal.`,
    starter: { 'alice.c': INCM + '\nint main()\n{\n    return 0;\n}\n', 'bob.c': INCM + '\nint main()\n{\n    return 0;\n}\n' },
    tests: [{ name: 'deux échanges', main: 'alice.c', peers: [{ file: 'bob.c', stdinOpen: true }], stdinOpen: true, until: 6, endless: true, at: [[1, type(1, 'Salut Alice\n')], [2, type(0, 'Salut Bob\n')], [3, type(1, 'Ca va ?\n')], [4, type(0, 'Oui\n')]], want: 'Chez Alice : `Bob : Salut Alice`, `Bob : Ca va ?`. Chez Bob : `Alice : Salut Bob`, `Alice : Oui`', check: (r, c, outs) => { const a = clean(outs['alice.c']), b = clean(outs['bob.c']); if (a !== 'Bob : Salut Alice\nBob : Ca va ?\n') return `Terminal d'Alice : ${JSON.stringify(a)}`; return b === 'Alice : Salut Bob\nAlice : Oui\n' || `Terminal de Bob : ${JSON.stringify(b)}`; } }],
    must: [['STDIN_FILENO', 'Lis le clavier avec `read(STDIN_FILENO, …)`.'], ['STDOUT_FILENO', 'Affiche avec `write(STDOUT_FILENO, …)`.']],
    noWarnings: true,
    hints: ['Les deux programmes ouvrent `/tmp/tube` **puis** `/tmp/tube1`.', 'Bob : clavier → tube, puis tube1 → écran. Alice : tube → écran, puis clavier → tube1.', 'Garde le retour de `read` dans `taille`, et donne-le à `write`.'],
    solution: CHAT
  },
  {
    id: 'fifo-nonbloc', type: 'lesson', title: 'La vraie messagerie : ne plus bloquer', skills: ['fifo.nonblock'],
    body: `## Pourquoi alterner ?

Dans la version précédente, si Bob veut envoyer deux messages de suite, il ne peut pas : son programme est bloqué dans le \`read\` du tube, à attendre Alice. Il faudrait surveiller **deux** choses à la fois : le clavier et le tube.

**L'idée du TD** : rendre les \`read\` **non bloquants**. S'il n'y a rien à lire, \`read\` revient tout de suite avec **-1**, et on va voir de l'autre côté. On tourne en boucle : tube, clavier, tube, clavier…

## Comment rendre read non bloquant ?

**Pour le tube** : ajouter \`O_NONBLOCK\` à l'ouverture.

\`\`\`c
int fd = open("/tmp/tube", O_RDONLY | O_NONBLOCK);
\`\`\`

**Pour le clavier**, déjà ouvert : ajouter le drapeau avec \`fcntl\` (la ligne est donnée dans l'énoncé).

\`\`\`c
fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
\`\`\`

De l'intérieur vers l'extérieur : \`F_GETFL\` **lit** les drapeaux actuels, \`| O_NONBLOCK\` en **ajoute** un, \`F_SETFL\` **enregistre** le tout.

> [!retenir] Trois retours possibles
> | \`taille\` | Signification | Que faire ? |
> |---|---|---|
> | > 0 | un message ! | le traiter |
> | 0 | l'autre a fermé le tube (ou \`Ctrl+D\` au clavier) | rien (ou quitter) |
> | -1 | rien à lire pour l'instant (\`EAGAIN\`) | rien, on repassera |

D'où le \`if (taille > 0)\` avant **chaque** \`write\`. Sans lui, on appellerait \`write\` avec une taille de -1.`,
    annot: [
      { code: 'int fd = open("/tmp/tube", O_RDONLY | O_NONBLOCK);', expl: 'Cet `open` **ne bloque plus** : il revient même si Bob n\'est pas là.' },
      { code: 'int fd1 = open("/tmp/tube1", O_WRONLY);', expl: 'Celui-ci bloque toujours, jusqu\'à ce que Bob ouvre `/tmp/tube1` en lecture. Pas de `O_NONBLOCK` ici : l\'écriture ne bloque que si le tube est plein.' },
      { code: 'fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);', expl: 'Le clavier devient non bloquant.' },
      { code: 'while (1)', expl: '' },
      { code: '{', expl: '' },
      { code: '    char message[128];', expl: '' },
      { code: '    int taille = read(fd, message, sizeof(message));', expl: 'Un message de Bob ? Si non : -1, tout de suite.' },
      { code: '    if (taille > 0)', expl: '**Le test qui change tout.**' },
      { code: '    {', expl: '' },
      { code: '        write(STDOUT_FILENO, bob, strlen(bob));', expl: '' },
      { code: '        write(STDOUT_FILENO, message, taille);', expl: '' },
      { code: '    }', expl: '' },
      { code: '    taille = read(STDIN_FILENO, message, sizeof(message));', expl: 'Alice a tapé quelque chose ?' },
      { code: '    if (taille > 0)', expl: '' },
      { code: '        write(fd1, message, taille);', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] « Rendre non bloquant ouvre la voie à de multiples erreurs »
> L'énoncé insiste : « il faut bien vérifier le retour de read et gérer les multiples cas d'erreur ». C'est **le** point noté.

> [!astuce] Économiser le processeur
> Cette boucle tourne à toute vitesse, même quand il ne se passe rien : le processeur est à 100 %. Un \`usleep(10000);\` à la fin de la boucle (10 ms de pause) règle ça sans que l'utilisateur s'en aperçoive.`,
    tryCode: NONBLOC
  },
  {
    id: 'fifo-qcm-retour', type: 'qcm', title: 'Que renvoie read ?', skills: ['fifo.nonblock'],
    q: '`fd` a été ouvert avec `O_RDONLY | O_NONBLOCK`. Bob a le tube ouvert en écriture, mais il n\'a encore rien envoyé. Que fait `read(fd, message, 128)` ?',
    choices: [
      { t: 'Il attend un message', why: 'C\'est le comportement normal, sans `O_NONBLOCK`.' },
      { t: 'Il renvoie 0', why: '0 voudrait dire que plus personne n\'a le tube ouvert en écriture. Or Bob est là.' },
      { t: 'Il renvoie -1 tout de suite', ok: true, why: 'Rien à lire pour l\'instant : `errno` vaut `EAGAIN` (« Resource temporarily unavailable »).' },
      { t: 'Il renvoie 128 avec un tableau vide', why: '`read` renvoie le nombre d\'octets **vraiment** lus.' }
    ]
  },
  {
    id: 'fifo-code-clavier', type: 'code', title: 'Surveiller le clavier sans attendre', skills: ['fifo.nonblock'],
    q: `Échauffement avant la vraie messagerie, avec un seul programme. Il rend le clavier **non bloquant**, puis, **une fois par seconde** :

- si l'utilisateur a tapé une ligne, il affiche \`Recu : \` suivi de la ligne, et se termine ;
- sinon, il affiche \`Rien\`.`,
    starter: INC + '\nint main()\n{\n\n    return 0;\n}\n',
    terms: ['Terminal'],
    tests: [
      { name: 'une ligne tapée après 2,5 s', stdinOpen: true, at: [[2.5, type(0, 'coucou\n')]], out: 'Rien\nRien\nRien\nRecu : coucou\n', want: 'Trois fois `Rien`, puis `Recu : coucou`', check: (r) => r.clock < 4.5e6 || 'Le programme devait s\'arrêter après avoir reçu la ligne.' }
    ],
    must: [['fcntl\\s*\\(', 'Rends le clavier non bloquant avec `fcntl`.'], ['O_NONBLOCK', 'Le drapeau à ajouter est `O_NONBLOCK`.']],
    noWarnings: true,
    hints: ['`fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);`', '`int taille = read(STDIN_FILENO, message, 128); if (taille > 0) …`', 'Pour afficher les `taille` octets reçus : `write(STDOUT_FILENO, message, taille);`. Si tu mélanges avec `printf`, termine le `printf` par `\\n` ou utilise `write` partout.'],
    solution: INC + String.raw`
int main()
{
    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
    while (1)
    {
        char message[128];
        int taille = read(STDIN_FILENO, message, sizeof(message));
        if (taille > 0)
        {
            write(STDOUT_FILENO, "Recu : ", 7);
            write(STDOUT_FILENO, message, taille);
            return 0;
        }
        write(STDOUT_FILENO, "Rien\n", 5);
        sleep(1);
    }
}
`
  },
  {
    id: 'fifo-code-nonbloc', type: 'code', title: 'TD : la vraie messagerie instantanée', skills: ['fifo.nonblock', 'fifo.chat'], prof: true,
    multi: ['alice.c', 'bob.c'],
    q: `**Exercice du TD** (le dernier !) : modifie la messagerie de façon à créer une vraie messagerie instantanée, **sans avoir besoin d'alterner** entre lecture et écriture.

- Tubes : \`/tmp/tube\` (Bob → Alice) et \`/tmp/tube1\` (Alice → Bob).
- Affichage : \`Bob : \` ou \`Alice : \` devant chaque message reçu.
- Rien ne doit être affiché quand il n'y a pas de message.`,
    starter: CHAT,
    tests: [
      { name: 'Bob écrit deux fois de suite, Alice une fois', main: 'alice.c', peers: [{ file: 'bob.c', stdinOpen: true }], stdinOpen: true, until: 1.2, endless: true, at: [[0.3, type(1, 'Coucou\n')], [0.5, type(1, 'Tu es la ?\n')], [0.7, type(0, 'Oui !\n')]], want: 'Chez Alice : `Bob : Coucou`, `Bob : Tu es la ?`. Chez Bob : `Alice : Oui !`', check: (r, c, outs) => { const a = clean(outs['alice.c']), b = clean(outs['bob.c']); if (a !== 'Bob : Coucou\nBob : Tu es la ?\n') return `Terminal d'Alice : ${JSON.stringify(a.slice(0, 200))}`; return b === 'Alice : Oui !\n' || `Terminal de Bob : ${JSON.stringify(b.slice(0, 200))}`; } },
      { name: 'Alice écrit en premier', main: 'bob.c', peers: [{ file: 'alice.c', stdinOpen: true }], stdinOpen: true, until: 1, endless: true, at: [[0.3, type(1, 'Il y a quelqu\'un ?\n')], [0.5, type(1, 'Bob ?\n')]], want: 'Chez Bob : `Alice : Il y a quelqu\'un ?`, `Alice : Bob ?`', check: (r, c, outs) => { const b = clean(outs['bob.c']); return b === 'Alice : Il y a quelqu\'un ?\nAlice : Bob ?\n' || `Terminal de Bob : ${JSON.stringify(b.slice(0, 200))}`; } }
    ],
    must: [['O_NONBLOCK[\\s\\S]*O_NONBLOCK', 'Le clavier **et** le tube de lecture doivent être non bloquants.'], ['fcntl\\s*\\(', 'Pour le clavier, déjà ouvert, il faut `fcntl`.']],
    noWarnings: true,
    hints: ['Ajoute `O_NONBLOCK` à l\'`open` du tube **de lecture** de chaque programme.', 'La ligne `fcntl(…)` de l\'énoncé, avant la boucle, dans les deux programmes.', 'Un `if (taille > 0)` devant chaque utilisation d\'un message.'],
    solution: NONBLOC
  },
  {
    id: 'fifo-bug-taille', type: 'bug', title: 'Il affiche sans arrêt', skills: ['fifo.nonblock'],
    q: 'Ce programme lit le clavier en non bloquant et doit répéter chaque ligne tapée, une seule fois. Il affiche n\'importe quoi en continu. Corrige-le.',
    starter: INC + String.raw`
int main()
{
    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
    char message[128] = "";
    for (int i = 0; i < 50; i++)
    {
        read(STDIN_FILENO, message, 128);
        printf("Echo : %s\n", message);
        usleep(100000);
    }
    return 0;
}
`,
    tests: [{ name: 'deux lignes tapées', stdinOpen: true, at: [[1, type(0, 'un\n')], [2, type(0, 'deux\n')]], want: '`Echo : un` et `Echo : deux`, une seule fois chacun', check: (r) => { const s = clean(r.stdout).replace(/\n+/g, '\n'); return s === 'Echo : un\nEcho : deux\n' || (/Echo : \n|(Echo : un\n){2}/.test(s) ? 'Le message est affiché même quand rien n\'a été tapé.' : /deux/.test(s) && !/Echo : deux\n/.test(s) ? 'La fin de l\'ancien message reste dans le tableau.' : 'Ce n\'est pas l\'affichage attendu.'); } }],
    hints: ['Que renvoie `read` quand rien n\'a été tapé ?', '`int taille = read(…); if (taille > 0) …`', '`read` n\'ajoute pas de `\\0` : affiche avec `write(STDOUT_FILENO, message, taille)`, ou mets `message[taille] = \'\\0\';` (en lisant 127 octets au plus).'],
    solution: INC + String.raw`
int main()
{
    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
    char message[128] = "";
    for (int i = 0; i < 50; i++)
    {
        int taille = read(STDIN_FILENO, message, 127);
        if (taille > 0)
        {
            message[taille] = '\0';
            printf("Echo : %s", message);
        }
        usleep(100000);
    }
    return 0;
}
`
  },
  {
    id: 'fifo-code-serveur', type: 'code', title: 'Un serveur et ses clients', skills: ['fifo.basics', 'exec.args'],
    multi: ['serveur.c', 'client.c'],
    q: `Variante : plusieurs programmes écrivent dans le **même** tube nommé \`/tmp/serveur\`.

- \`./client texte\` envoie son argument au serveur (un seul mot), puis se termine.
- \`./serveur\` affiche \`Recu : texte\` pour chaque message, et s'arrête quand il reçoit \`stop\` (après avoir supprimé le tube avec \`unlink\`).

Les messages font tous **128 octets**. Le serveur ne doit pas s'arrêter (ni boucler dans le vide) quand un client s'en va.`,
    starter: { 'serveur.c': INC + '\nint main()\n{\n    return 0;\n}\n', 'client.c': INC + '\nint main(int argc, char *argv[])\n{\n    return 0;\n}\n' },
    terms: ['Serveur', 'Client'],
    tests: [{ name: 'trois clients', main: 'serveur.c', peers: [{ file: 'client.c', args: ['bonjour'], delay: 1 }, { file: 'client.c', args: ['salut'], delay: 2 }, { file: 'client.c', args: ['stop'], delay: 3 }], until: 10, out: 'Recu : bonjour\nRecu : salut\n', check: (r) => { if (r.clock > 5e6) return 'Le serveur ne s\'est pas arrêté.'; return !r.files.get('/tmp/serveur') || 'Le tube /tmp/serveur n\'a pas été supprimé (unlink).'; } }],
    noWarnings: true,
    hints: ['Quand le dernier client ferme le tube, `read` renvoie 0. Astuce : le serveur ouvre le tube en `O_RDWR`, il est ainsi lui-même écrivain, et `read` ne renvoie jamais 0.', 'Client : `char message[128] = ""; strncpy(message, argv[1], 127); write(fd, message, 128);`', '`strcmp(message, "stop") == 0` pour reconnaître la fin.'],
    solution: {
      'serveur.c': INC + String.raw`
int main()
{
    mkfifo("/tmp/serveur", 0644);
    int fd = open("/tmp/serveur", O_RDWR);
    char message[128];
    while (read(fd, message, 128) > 0)
    {
        if (strcmp(message, "stop") == 0)
            break;
        printf("Recu : %s\n", message);
    }
    close(fd);
    unlink("/tmp/serveur");
    return 0;
}
`,
      'client.c': INC + String.raw`
int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    mkfifo("/tmp/serveur", 0644);
    int fd = open("/tmp/serveur", O_WRONLY);
    char message[128] = "";
    strncpy(message, argv[1], 127);
    write(fd, message, 128);
    close(fd);
    return 0;
}
`
    },
    solExpl: 'Autre solution pour le serveur : rouvrir le tube quand `read` renvoie 0. Avec `O_RDWR`, le tube a toujours au moins un écrivain, le serveur lui-même.'
  }
];

G.CONTENT_FICHES.fifo = `### Le modèle
\`\`\`c
#include <fcntl.h>
#include <sys/stat.h>

mkfifo("/tmp/tube", 0644);              // dans les deux programmes
int fd = open("/tmp/tube", O_RDONLY);   // Alice lit ; Bob : O_WRONLY
read(fd, message, 128);                 // puis comme un tube ordinaire
close(fd);
\`\`\`
- \`mkfifo\` échoue si le tube existe : sans gravité.
- \`open\` **bloque** jusqu'à ce que l'autre côté ouvre.
- Le tube reste après l'exécution : \`unlink("/tmp/tube")\` ou \`rm\`.

### Un seul tube pour les deux sens
\`O_RDWR\` ; limite : on peut lire **son propre message**. → double-tube.

### Messagerie (double-tube)
- Les deux ouvrent les tubes **dans le même ordre**, sinon interblocage.
- \`int taille = read(STDIN_FILENO, message, sizeof(message)); write(fd, message, taille);\`

### Non bloquant
\`\`\`c
int fd = open("/tmp/tube", O_RDONLY | O_NONBLOCK);
fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
\`\`\`
\`read\` : > 0 un message, 0 l'autre est parti, **-1 rien pour l'instant**. Toujours \`if (taille > 0)\` avant de s'en servir.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
