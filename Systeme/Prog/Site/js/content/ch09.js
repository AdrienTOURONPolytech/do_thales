/* Révisions Prog Système : chapitre 9 — les files de messages (cours, partie 4). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'mq');
ch.intro = 'Comme un tube nommé, mais chaque message garde sa taille et a une **priorité**. Le cours dit lui-même que « l\'utilité est assez limitée » : un chapitre court, à garder pour après le TD.';
const INC = '#include <mqueue.h>\n#include <fcntl.h>\n#include <sys/stat.h>\n#include <sys/wait.h>\n#include <unistd.h>\n#include <string.h>\n#include <stdio.h>\n';
const INCM = '#include <mqueue.h>\n#include <fcntl.h>\n#include <sys/stat.h>\n#include <stdlib.h>\n#include <string.h>\n#include <stdio.h>\n';
const COURS = INC + String.raw`
int main()
{
    struct mq_attr attr = {0, 10, 128, 0};
    if (fork() == 0)
    {
        mqd_t file = mq_open("/file", O_WRONLY | O_CREAT, 0644, &attr);
        char *message = "Salut papa !";
        mq_send(file, message, strlen(message)+1, 10);
        mq_close(file);
    }
    else
    {
        mqd_t file = mq_open("/file", O_RDONLY | O_CREAT, 0644, &attr);
        char message[128];
        mq_receive(file, message, 128, NULL);
        printf("Message recu : %s\n", message);
        mq_close(file);
        wait(NULL);
        mq_unlink("/file");
    }
    return 0;
}
`;
const DEUX = {
  'envoyer.c': INCM + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 3)
    {
        printf("Usage : %s priorite message\n", argv[0]);
        return 1;
    }
    struct mq_attr attr = {0, 10, 128, 0};
    mqd_t file = mq_open("/file", O_WRONLY | O_CREAT, 0644, &attr);
    mq_send(file, argv[2], strlen(argv[2])+1, atoi(argv[1]));
    mq_close(file);
    return 0;
}
`,
  'recevoir.c': INCM + String.raw`
int main()
{
    struct mq_attr attr = {0, 10, 128, 0};
    mqd_t file = mq_open("/file", O_RDONLY | O_CREAT, 0644, &attr);
    char message[128];
    unsigned int prio;
    while (1)
    {
        mq_receive(file, message, 128, &prio);
        if (strcmp(message, "fin") == 0)
            break;
        printf("(%u) %s\n", prio, message);
    }
    mq_close(file);
    mq_unlink("/file");
    return 0;
}
`
};
ch.items = [
  {
    id: 'mq-lecon', type: 'lesson', title: 'Des messages entiers', skills: ['mq.api', 'mq.prio'],
    body: `## Ce qui change par rapport à un tube

Dans un tube, les octets se suivent sans séparation : deux messages peuvent se **coller**. Une **file de messages** garde chaque message **entier** : un \`mq_receive\` reçoit exactement ce qu'un \`mq_send\` a envoyé.

| | Tube nommé | File de messages |
|---|---|---|
| Nom | un chemin : \`/tmp/tube\` | un nom qui commence par \`/\` : \`/file\` |
| Contenu | une suite d'octets | des messages **séparés** |
| Ordre | premier écrit, premier lu | le plus **prioritaire** d'abord |
| \`open\` | attend l'autre | n'attend pas |
| Lire quand c'est vide | bloque | bloque |

## Les caractéristiques de la file

À la création, on décrit la file avec une structure :

\`\`\`c
struct mq_attr attr = {0, 10, 128, 0};
\`\`\`

Dans l'ordre : les drapeaux (0), le **nombre maximal de messages** (10), la **taille maximale** d'un message en octets (128), le nombre de messages présents (0, rempli par le système).

## L'exemple du cours

Le fils envoie, le père reçoit :`,
    annot: [
      { code: 'struct mq_attr attr = {0, 10, 128, 0};', expl: '10 messages au plus, de 128 octets au plus.' },
      { code: 'if (fork() == 0)', expl: '' },
      { code: '{', expl: '' },
      { code: '    mqd_t file = mq_open("/file", O_WRONLY | O_CREAT, 0644, &attr);', expl: 'Le fils ouvre la file en écriture.', words: [['mqd_t', 'Le type du descripteur d\'une file.'], ['O_CREAT', 'La crée si elle n\'existe pas : chacun peut arriver le premier.'], ['&attr', 'Ne sert que si on la crée.']] },
      { code: '    char *message = "Salut papa !";', expl: '' },
      { code: '    mq_send(file, message, strlen(message)+1, 10);', expl: 'Envoie le message, avec son `\\0`.', words: [['10', 'La **priorité** : plus le nombre est grand, plus le message passe devant.']] },
      { code: '    mq_close(file);', expl: '' },
      { code: '}', expl: '' },
      { code: 'else', expl: '' },
      { code: '{', expl: '' },
      { code: '    mqd_t file = mq_open("/file", O_RDONLY | O_CREAT, 0644, &attr);', expl: '' },
      { code: '    char message[128];', expl: 'Au moins aussi grand que la **taille maximale** de la file.' },
      { code: '    mq_receive(file, message, 128, NULL);', expl: 'Attend un message.', words: [['NULL', 'On peut y mettre l\'adresse d\'un `unsigned int` pour récupérer la priorité.']] },
      { code: '    printf("Message recu : %s\\n", message);', expl: '' },
      { code: '    mq_close(file);', expl: '' },
      { code: '    wait(NULL);', expl: '' },
      { code: '    mq_unlink("/file");', expl: 'Supprime la file, une seule fois, quand **tout le monde** a fini.' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] mq_unlink trop tôt
> Le cours le rappelle : il faut que tous les processus aient **rejoint** la file avant de la supprimer. Sinon, celui qui arrive en retard en crée une nouvelle, vide, et attend un message qui ne viendra jamais. C'est pour ça que la suppression est ici réservée au père, après le \`wait\`.

> [!astuce] Et les sockets ?
> Le cours les cite seulement : elles permettent de communiquer entre deux **machines**. C'est l'affaire du cours de réseau.`,
    tryCode: COURS
  },
  {
    id: 'mq-lines', type: 'lines', title: 'Envoyer un message', skills: ['mq.api'],
    intro: 'Écris un programme qui dépose `Bonjour` dans la file `/file`, avec la priorité 3.',
    pre: INC.replace('#include <sys/wait.h>\n#include <unistd.h>\n', '') + '\nint main()\n{',
    steps: [
      { ask: 'Décris la file dans `attr` : 5 messages au plus, de 64 octets au plus.', expect: ['struct mq_attr attr = {0, 5, 64, 0};'], indent: '    ', mistakes: [['\\{\\s*5', 'Le premier champ est celui des **drapeaux** : `{0, 5, 64, 0}`.'], ['64\\s*,\\s*5', 'D\'abord le nombre de messages, ensuite la taille.']], expl: '' },
      { ask: 'Ouvre la file en écriture, en la créant si besoin, avec les droits `0644`. Descripteur : `file`.', expect: ['mqd_t file = mq_open("/file", O_WRONLY | O_CREAT, 0644, &attr);', 'mqd_t file = mq_open("/file", O_CREAT | O_WRONLY, 0644, &attr);'], indent: '    ', mistakes: [['"file"', 'Le nom doit commencer par `/`.'], ['O_CREAT\\s*,\\s*0644\\s*\\)', 'Avec `O_CREAT`, il faut les droits **et** l\'adresse des attributs.'], [',\\s*attr\\s*\\)', 'On passe l\'**adresse** : `&attr`.']], expl: '' },
      { ask: 'Mets le texte dans un pointeur `message`.', expect: ['char *message = "Bonjour";', 'char message[] = "Bonjour";'], indent: '    ', expl: '' },
      { ask: 'Envoie-le avec son `\\0`, priorité 3.', expect: ['mq_send(file, message, strlen(message)+1, 3);'], indent: '    ', mistakes: [['strlen\\s*\\(\\s*message\\s*\\)\\s*,', 'Il manque le `\\0` : `strlen(message)+1`.']], expl: '' },
      { ask: 'Ferme la file (sans la supprimer : quelqu\'un doit encore la lire).', expect: ['mq_close(file);'], indent: '    ', mistakes: [['unlink', '`mq_unlink` supprime la file : le message serait perdu.']], expl: '' }
    ],
    post: '    return 0;\n}',
    final: 'Le programme se termine sans attendre de lecteur : le message reste dans la file. Un tube nommé, lui, aurait bloqué dès l\'`open`.'
  },
  {
    id: 'mq-predict-prio', type: 'predict', title: 'Qui sort en premier ?', skills: ['mq.prio'],
    q: 'Quatre messages sont envoyés, puis lus. Qu\'affiche ce programme ?',
    code: INC.replace('#include <sys/wait.h>\n#include <unistd.h>\n', '') + String.raw`
int main()
{
    struct mq_attr attr = {0, 10, 32, 0};
    mqd_t file = mq_open("/courrier", O_RDWR | O_CREAT, 0644, &attr);
    mq_send(file, "facture", 8, 2);
    mq_send(file, "urgence", 8, 9);
    mq_send(file, "pub", 4, 0);
    mq_send(file, "loyer", 6, 2);
    for (int i = 0; i < 4; i++)
    {
        char message[32];
        unsigned int prio;
        mq_receive(file, message, 32, &prio);
        printf("%u %s\n", prio, message);
    }
    mq_close(file);
    mq_unlink("/courrier");
    return 0;
}
`, rows: 5,
    expl: 'La priorité **la plus grande** sort en premier. À priorité égale (`facture` et `loyer`), c\'est l\'ordre d\'envoi.'
  },
  {
    id: 'mq-code-urgences', type: 'code', title: 'Trier les alertes', skills: ['mq.api', 'mq.prio'],
    q: `Un fils envoie des alertes à son père par la file \`/alertes\` : \`Cafe\` (priorité 1), \`Incendie\` (priorité 9), \`Reunion\` (priorité 4).

Le père attend la **fin** du fils, puis lit les trois messages et affiche chacun avec sa priorité. Résultat attendu :

\`\`\`text
[9] Incendie
[4] Reunion
[1] Cafe
\`\`\``,
    starter: INC + String.raw`
int main()
{
    struct mq_attr attr = {0, 10, 128, 0};
    mqd_t file = mq_open("/alertes", O_RDWR | O_CREAT, 0644, &attr);
    if (fork() == 0)
    {
        /* envoie les trois alertes */

        return 0;
    }
    /* attends le fils, puis lis et affiche */

    return 0;
}
`,
    tests: [{ name: 'trois alertes', out: '[9] Incendie\n[4] Reunion\n[1] Cafe\n' }],
    must: [['mq_send', 'Le fils doit envoyer avec `mq_send`.'], ['mq_receive', 'Le père doit lire avec `mq_receive`.'], ['mq_unlink', 'Le père doit supprimer la file à la fin avec `mq_unlink`.']],
    noWarnings: true,
    hints: ['`mq_send(file, "Cafe", strlen("Cafe")+1, 1);`', 'Côté père : `unsigned int prio;` puis `mq_receive(file, message, 128, &prio);`', 'Pas besoin de trier : la file s\'en charge.'],
    solution: INC + String.raw`
int main()
{
    struct mq_attr attr = {0, 10, 128, 0};
    mqd_t file = mq_open("/alertes", O_RDWR | O_CREAT, 0644, &attr);
    if (fork() == 0)
    {
        mq_send(file, "Cafe", strlen("Cafe")+1, 1);
        mq_send(file, "Incendie", strlen("Incendie")+1, 9);
        mq_send(file, "Reunion", strlen("Reunion")+1, 4);
        mq_close(file);
        return 0;
    }
    wait(NULL);
    for (int i = 0; i < 3; i++)
    {
        char message[128];
        unsigned int prio;
        mq_receive(file, message, 128, &prio);
        printf("[%u] %s\n", prio, message);
    }
    mq_close(file);
    mq_unlink("/alertes");
    return 0;
}
`,
    solExpl: 'Le `wait` avant de lire est important : sans lui, le père pourrait lire `Cafe` avant que `Incendie` soit arrivé.'
  },
  {
    id: 'mq-bug-taille', type: 'bug', title: 'Un message illisible', skills: ['mq.api'],
    q: 'Le père devrait afficher `Message recu : Salut papa !`, mais il affiche n\'importe quoi. Le retour de `mq_receive` n\'est pas vérifié… Trouve l\'erreur et corrige-la.',
    starter: COURS.replace('char message[128];\n        mq_receive(file, message, 128, NULL);', 'char message[50];\n        mq_receive(file, message, 50, NULL);'),
    tests: [{ name: 'le message arrive', out: 'Message recu : Salut papa !\n' }],
    noWarnings: true,
    hints: ['Affiche la raison : `if (mq_receive(…) < 0) perror("mq_receive");`', '`Message too long` : la taille donnée à `mq_receive` est comparée à la taille **maximale** de la file, pas à celle du message.'],
    solution: COURS,
    solExpl: 'La file accepte des messages de 128 octets : `mq_receive` exige un tableau d\'au moins **128** octets, même si le message reçu est court. Sinon il renvoie -1 et ne touche pas au tableau.'
  },
  {
    id: 'mq-bug-unlink', type: 'bug', title: 'Bloqué une fois sur deux', skills: ['mq.api'],
    q: 'Ce programme suit l\'exemple du cours. Il marche… sauf quand le fils est le plus rapide : le père reste alors bloqué pour toujours. Corrige-le pour qu\'il marche dans tous les cas.',
    starter: INC + String.raw`
int main()
{
    struct mq_attr attr = {0, 10, 128, 0};
    pid_t fils = fork();
    if (fils == 0)
    {
        mqd_t file = mq_open("/file", O_WRONLY | O_CREAT, 0644, &attr);
        char *message = "Salut papa !";
        mq_send(file, message, strlen(message)+1, 10);
        mq_close(file);
    }
    else
    {
        mqd_t file = mq_open("/file", O_RDONLY | O_CREAT, 0644, &attr);
        char message[128];
        mq_receive(file, message, 128, NULL);
        printf("Message recu : %s\n", message);
        mq_close(file);
    }
    waitpid(fils, NULL, 0);
    mq_unlink("/file");
    return 0;
}
`,
    tests: [{ name: 'quel que soit le plus rapide', out: 'Message recu : Salut papa !\n', scheds: ['fils', 'pere', 'hasard'] }],
    must: [['mq_unlink', 'La file doit quand même être supprimée à la fin.']],
    noWarnings: true,
    hints: ['Qui exécute les lignes après le `if`/`else` ? Le père… et aussi le fils.', 'Si le fils est rapide, il envoie, puis **supprime la file** avant que le père l\'ait ouverte.', 'Déplace la suppression dans la partie du père.'],
    solution: COURS,
    solExpl: 'Le fils exécutait aussi `mq_unlink`. S\'il le fait avant l\'ouverture du père, celui-ci crée une **nouvelle** file, vide, et attend pour toujours. Une ressource partagée se supprime une seule fois, par un seul processus, quand tout le monde a fini.'
  },
  {
    id: 'mq-code-deux', type: 'code', title: 'Deux programmes', skills: ['mq.api', 'mq.prio', 'exec.args'],
    multi: ['envoyer.c', 'recevoir.c'], terms: ['Envoyer', 'Recevoir'],
    q: `Écris deux programmes indépendants reliés par la file \`/file\` (10 messages de 128 octets).

- \`./envoyer 5 "Au secours"\` dépose un message avec sa priorité, puis se termine. S'il n'y a pas exactement 2 arguments : afficher \`Usage : ./envoyer priorite message\` et renvoyer 1.
- \`./recevoir\` affiche chaque message sous la forme \`(5) Au secours\`, sans s'arrêter, jusqu'à recevoir le message \`fin\`. Il ferme alors la file et la supprime.`,
    starter: { 'envoyer.c': INCM + '\nint main(int argc, char *argv[])\n{\n\n    return 0;\n}\n', 'recevoir.c': INCM + '\nint main()\n{\n\n    return 0;\n}\n' },
    tests: [
      { name: 'recevoir attend, on envoie deux messages', main: 'recevoir.c', peers: [{ file: 'envoyer.c', args: ['5', 'Au secours'], delay: 0.5 }, { file: 'envoyer.c', args: ['1', 'fin'], delay: 1 }], out: '(5) Au secours\n' },
      { name: 'les messages attendent recevoir', main: 'envoyer.c', args: ['2', 'petit'], out: '', peers: [{ file: 'envoyer.c', args: ['8', 'grand'], delay: 0.3 }, { file: 'envoyer.c', args: ['0', 'fin'], delay: 0.6 }, { file: 'recevoir.c', delay: 1 }], peerOut: { 'recevoir.c': '(8) grand\n(2) petit\n' }, want: '`(8) grand` puis `(2) petit`' },
      { name: './envoyer sans argument', main: 'envoyer.c', args: [], out: 'Usage : ./envoyer priorite message\n', check: (r) => r.exitCode === 1 || 'Il faut renvoyer 1 quand les arguments sont mauvais.' }
    ],
    noWarnings: true,
    hints: ['Le nombre d\'arguments : `argc != 3` (le nom du programme compte).', 'La priorité est une chaîne : `atoi(argv[1])`.', 'Comparer deux chaînes : `strcmp(message, "fin") == 0`.'],
    solution: DEUX,
    solExpl: 'Le nom du programme est dans `argv[0]` : c\'est lui qu\'on affiche dans `Usage`. Remarque : `recevoir` peut être lancé **après** les envois, les messages l\'attendent dans la file.'
  },
  {
    id: 'mq-qcm-choix', type: 'qcm', title: 'Tube nommé ou file ?', skills: ['mq.prio', 'mq.api'],
    q: 'Un serveur reçoit des demandes de longueurs différentes, envoyées par plusieurs programmes. Certaines doivent passer devant les autres. Que choisir ?',
    choices: [
      { t: 'Une file de messages', ok: true, why: 'Les messages restent séparés, même avec plusieurs émetteurs, et la priorité est gérée par le système.' },
      { t: 'Un tube nommé', why: 'Il faudrait découper soi-même les octets en messages, et l\'ordre est toujours celui d\'arrivée.' },
      { t: 'Un tube anonyme', why: 'Il ne marche qu\'entre un père et ses fils.' },
      { t: 'Un signal par demande', why: 'Un signal ne transporte pas de texte, et deux signaux identiques peuvent n\'en faire qu\'un.' }
    ]
  }
];
G.CONTENT_FICHES.mq = `### L'essentiel
\`\`\`c
#include <mqueue.h>
#include <fcntl.h>

struct mq_attr attr = {0, 10, 128, 0};  // 10 messages, 128 octets max
mqd_t file = mq_open("/file", O_RDWR | O_CREAT, 0644, &attr);
mq_send(file, message, strlen(message)+1, 5);     // priorité 5
mq_receive(file, message, 128, &prio);            // &prio ou NULL
mq_close(file);
mq_unlink("/file");                               // une seule fois
\`\`\`

- Un message envoyé = un message reçu : rien ne se colle.
- La plus **grande** priorité sort d'abord ; à égalité, l'ordre d'envoi.
- \`mq_receive\` bloque si la file est vide, \`mq_send\` si elle est pleine.

### Pièges
- Le nom commence par \`/\`.
- Le tableau de réception fait au moins la taille **maximale** de la file.
- \`mq_unlink\` : par un seul processus, quand tous ont fini.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
