/* Révisions Prog Système : chapitre 6 — les tubes anonymes (cours, partie 4 ; TD, partie 2.2). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'pipe');
ch.intro = 'Faire passer du texte entre un père et son fils. Les trois premières questions de la partie 2.2 du TD : une chaîne, une infinité de chaînes, puis un dialogue dans les deux sens. Le piège de tout le chapitre : **fermer** les bonnes extrémités.';
const INC = '#include <unistd.h>\n#include <sys/wait.h>\n#include <stdio.h>\n#include <string.h>\n';

const UNE = INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        char message[128];
        read(fd[0], message, 128);
        printf("%s\n", message);
        close(fd[0]);
    }
    else
    {
        close(fd[0]);
        char *message = "Salut mon fils !";
        write(fd[1], message, strlen(message)+1);
        close(fd[1]);
    }
    wait(NULL);
    return 0;
}
`;
const DOUBLE = INC + String.raw`
int main()
{
    int fd[2];
    int fd1[2];
    pipe(fd);
    pipe(fd1);
    if (fork() == 0)
    {
        close(fd[1]);
        close(fd1[0]);

        char message[128];
        read(fd[0], message, 128);
        printf("%s\n", message);

        char *msg = "Salut papa !";
        write(fd1[1], msg, strlen(msg)+1);

        close(fd[0]);
        close(fd1[1]);
    }
    else
    {
        close(fd[0]);
        close(fd1[1]);

        char *message = "Salut mon fils !";
        write(fd[1], message, strlen(message)+1);

        char msg[128];
        read(fd1[0], msg, 128);
        printf("%s\n", msg);

        close(fd[1]);
        close(fd1[0]);
    }
    wait(NULL);
    return 0;
}
`;
// qui a affiché quoi : [[pid, texte], …]
const who = (r) => { const m = []; for (const c of r.out) if (c.fd === 1) { const t = String.fromCharCode(...c.bytes); if (m.length && m[m.length - 1][0] === c.pid) m[m.length - 1][1] += t; else m.push([c.pid, t]); } return m; };
const pipes = (r) => r.kevents.filter((e) => e.type === 'pipe').length;

ch.items = [
  {
    id: 'pipe-lecon', type: 'lesson', title: 'Un tuyau entre père et fils', skills: ['pipe.basics'],
    body: `## Pourquoi un tube ?

Après un \`fork\`, chacun a sa propre mémoire : le père ne peut pas donner un texte à son fils avec une variable. Un signal n'est qu'un numéro. Un **tube** (*pipe*) est un tuyau géré par le noyau : ce que l'un écrit d'un côté, l'autre le lit de l'autre, **dans l'ordre**.

\`\`\`c
int fd[2];
pipe(fd);       // 0, ou -1 si erreur
\`\`\`

\`pipe\` remplit le tableau avec deux **descripteurs** (des numéros de fichiers ouverts) :

| | Sert à | Comme… |
|---|---|---|
| \`fd[0]\` | **lire** | l'entrée standard, descripteur 0 |
| \`fd[1]\` | **écrire** | la sortie standard, descripteur 1 |

> [!astuce] Pour ne jamais se tromper
> 0 = on lit (comme le clavier, \`STDIN_FILENO\` = 0). 1 = on écrit (comme l'écran, \`STDOUT_FILENO\` = 1).

## pipe avant fork

Un tube **anonyme** n'a pas de nom : la seule façon de le partager est d'en **hériter**. Il faut donc créer le tube **avant** le \`fork\` : le fils reçoit une copie des deux descripteurs, qui mènent au **même** tube.

Après le \`fork\`, il y a quatre extrémités ouvertes : deux chez le père, deux chez le fils. Chacun **ferme celle dont il ne se sert pas**.

## La première question du TD

« Créer une communication entre père et fils qui permet de communiquer une unique chaîne de caractères. »`,
    annot: [
      { code: 'int fd[2];', expl: 'De la place pour deux descripteurs.' },
      { code: 'pipe(fd);', expl: 'Crée le tube et remplit `fd`. **Avant** le `fork`.' },
      { code: 'if (fork() == 0)', expl: 'Le fils : c\'est lui qui **lit**.' },
      { code: '{', expl: '' },
      { code: '    close(fd[1]);', expl: 'Il n\'écrira pas : il ferme l\'extrémité d\'écriture.' },
      { code: '    char message[128];', expl: 'La place pour recevoir le texte. 128 est arbitraire.' },
      { code: '    read(fd[0], message, 128);', expl: 'Lit **au plus** 128 octets et les range dans `message`. Si le tube est vide, `read` **attend** : le fils peut donc démarrer avant le père sans problème.', words: [['fd[0]', 'D\'où on lit.'], ['message', 'Où on range : un tableau, donc pas de `&`.'], ['128', 'La taille maximale, pour ne pas déborder du tableau.']] },
      { code: '    printf("%s\\n", message);', expl: 'Possible parce que le `\\0` de fin a été envoyé aussi.' },
      { code: '    close(fd[0]);', expl: 'Fini de lire.' },
      { code: '}', expl: '' },
      { code: 'else', expl: 'Le père : c\'est lui qui **écrit**.' },
      { code: '{', expl: '' },
      { code: '    close(fd[0]);', expl: 'Il ne lira pas.' },
      { code: '    char *message = "Salut mon fils !";', expl: '' },
      { code: '    write(fd[1], message, strlen(message)+1);', expl: 'Envoie le texte.', words: [['strlen(message)+1', '`strlen` ne compte pas le `\\0`. Le `+1` l\'envoie aussi : sans lui, le fils ne saurait pas où la chaîne s\'arrête.']] },
      { code: '    close(fd[1]);', expl: '' },
      { code: '}', expl: '' },
      { code: 'wait(NULL);', expl: 'Exécuté par les deux, utile au père.' }
    ],
    after: 'Dans le « Pas à pas », tu vois le contenu du tube et les descripteurs ouverts de chaque processus.',
    tryCode: UNE
  },
  {
    id: 'pipe-qcm-sens', type: 'qcm', title: 'Quel descripteur ?', skills: ['pipe.basics'],
    q: 'Le **fils écrit**, le **père lit** (l\'exemple du cours). Quelles extrémités faut-il fermer juste après le `fork` ?',
    choices: [
      { t: 'Le fils ferme `fd[0]`, le père ferme `fd[1]`', ok: true, why: 'Le fils écrit : il garde `fd[1]` et ferme `fd[0]`. Le père lit : il garde `fd[0]` et ferme `fd[1]`.' },
      { t: 'Le fils ferme `fd[1]`, le père ferme `fd[0]`', why: 'C\'est l\'inverse : là, c\'est le père qui écrirait.' },
      { t: 'Chacun ferme les deux', why: 'Plus personne ne pourrait se servir du tube.' },
      { t: 'Une seule fermeture suffit, dans le père', why: 'Le fils a ses propres copies des descripteurs : fermer chez le père ne ferme rien chez le fils.' }
    ]
  },
  {
    id: 'pipe-lines-une', type: 'lines', title: 'TD : une unique chaîne, ligne par ligne', skills: ['pipe.basics', 'pipe.close'],
    intro: 'Le programme du TD : le père envoie `Salut mon fils !`, le fils l\'affiche.',
    pre: INC + '\nint main()\n{',
    steps: [
      { ask: 'Déclare le tableau des deux descripteurs, `fd`.', expect: ['int fd[2];'], indent: '    ', expl: '' },
      { ask: 'Crée le tube.', expect: ['pipe(fd);'], indent: '    ', mistakes: [['pipe\\s*\\(\\s*&', 'Un tableau est déjà une adresse : pas de `&`.'], ['fork', 'Le tube d\'abord, le `fork` ensuite : sinon le fils n\'en hérite pas.']], expl: '' },
      { ask: 'Crée un fils et teste si on est dedans.', expect: ['if (fork() == 0)'], indent: '    ', expl: '' },
      { ask: 'Accolade ouvrante.', expect: ['{'], indent: '    ', expl: '' },
      { ask: 'Le fils **lit** : il ferme l\'extrémité inutile.', expect: ['close(fd[1]);'], indent: '        ', mistakes: [['fd\\[0\\]', '`fd[0]` sert à lire : le fils en a besoin.']], expl: '' },
      { ask: 'Un tableau `message` de 128 caractères.', expect: ['char message[128];'], indent: '        ', expl: '' },
      { ask: 'Lis dans le tube (128 octets au plus).', expect: ['read(fd[0], message, 128);', 'read(fd[0], message, sizeof(message));'], indent: '        ', mistakes: [['fd\\[1\\]', 'On lit avec `fd[0]`.'], ['&message', '`message` est un tableau : pas de `&`.']], expl: '' },
      { ask: 'Affiche le message et un saut de ligne.', expect: ['printf("%s\\n", message);'], indent: '        ', expl: '' },
      { ask: 'Ferme l\'extrémité utilisée.', expect: ['close(fd[0]);'], indent: '        ', expl: '' },
      { ask: 'Accolade fermante.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Le cas du père.', expect: ['else'], indent: '    ', expl: '' },
      { ask: 'Accolade ouvrante.', expect: ['{'], indent: '    ', expl: '' },
      { ask: 'Le père **écrit** : il ferme l\'extrémité inutile.', expect: ['close(fd[0]);'], indent: '        ', expl: '' },
      { ask: 'Le texte à envoyer, `Salut mon fils !`, dans un pointeur `message`.', expect: ['char *message = "Salut mon fils !";', 'char message[] = "Salut mon fils !";'], indent: '        ', expl: '' },
      { ask: 'Écris-le dans le tube, avec son `\\0`.', expect: ['write(fd[1], message, strlen(message)+1);'], indent: '        ', mistakes: [['strlen\\s*\\(\\s*message\\s*\\)\\s*\\)', 'Et le `\\0` ? `strlen` ne le compte pas.'], ['sizeof\\s*\\(?\\s*message', '`message` est un pointeur : `sizeof` donnerait 8, pas la longueur du texte.'], ['fd\\[0\\]', 'On écrit avec `fd[1]`.']], expl: '' },
      { ask: 'Ferme l\'extrémité d\'écriture.', expect: ['close(fd[1]);'], indent: '        ', expl: '' },
      { ask: 'Accolade fermante.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Pas de zombie.', expect: ['wait(NULL);'], indent: '    ', expl: '' }
    ],
    post: '    return 0;\n}',
    final: 'C\'est le programme de base des tubes. Tous les autres en sont des variantes : sache le refaire d\'une traite.'
  },
  {
    id: 'pipe-code-une', type: 'code', title: 'TD : une unique chaîne, sans filet', skills: ['pipe.basics', 'pipe.close'], prof: true,
    q: '**Exercice du TD** : crée une communication entre père et fils qui permet de communiquer une unique chaîne de caractères. Le père envoie `Salut mon fils !`, le fils l\'affiche.',
    starter: '',
    tests: [{ name: 'le fils affiche le message', out: 'Salut mon fils !\n', check: (r) => { if (!pipes(r)) return 'Il faut un tube (pipe).'; if (!r.kevents.some((e) => e.type === 'fork')) return 'Il faut un fils.'; const w = who(r); return w.every((x) => x[0] !== r.pid) || 'C\'est le père qui affiche le message : il devait l\'envoyer au fils.'; } }],
    must: [['\\bwrite\\s*\\(', 'Écris dans le tube avec `write`.'], ['\\bread\\s*\\(', 'Lis dans le tube avec `read`.'], ['close\\s*\\([\\s\\S]*close\\s*\\(', 'Chaque processus doit fermer l\'extrémité dont il ne se sert pas.']],
    noWarnings: true,
    hints: ['`int fd[2]; pipe(fd);` **avant** le `fork`.', 'Fils : ferme `fd[1]`, lit dans `fd[0]`. Père : ferme `fd[0]`, écrit dans `fd[1]`.', '`write(fd[1], message, strlen(message)+1);`'],
    solution: UNE
  },
  {
    id: 'pipe-bug-ordre', type: 'bug', title: 'Rien n\'arrive', skills: ['pipe.basics'],
    q: 'Le fils devrait afficher `Bonjour`, mais rien ne s\'affiche. Trouve l\'erreur.',
    starter: INC + String.raw`
int main()
{
    int fd[2];
    pid_t fils = fork();
    pipe(fd);
    if (fils == 0)
    {
        close(fd[1]);
        char message[128];
        if (read(fd[0], message, 128) > 0)
            printf("%s\n", message);
        close(fd[0]);
        return 0;
    }
    write(fd[1], "Bonjour", 8);
    close(fd[0]);
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'Bonjour', out: 'Bonjour\n', check: (r) => pipes(r) === 1 || `${pipes(r)} tubes ont été créés : un seul doit être partagé par les deux.` }],
    hints: ['Combien de tubes sont créés ? Par qui ?', 'Après le `fork`, chacun exécute `pipe` : ils ont chacun **leur** tube.'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    pid_t fils = fork();
    if (fils == 0)
    {
        close(fd[1]);
        char message[128];
        if (read(fd[0], message, 128) > 0)
            printf("%s\n", message);
        close(fd[0]);
        return 0;
    }
    write(fd[1], "Bonjour", 8);
    close(fd[0]);
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Avec le `pipe` après le `fork`, le père écrivait dans son propre tube, que personne d\'autre ne connaît. Chez le fils, `read` renvoyait 0 : son tube n\'avait plus d\'écrivain.'
  },
  {
    id: 'pipe-read', type: 'lesson', title: 'Ce que renvoient read et write', skills: ['pipe.basics', 'pipe.close'],
    body: `## read

\`\`\`c
int taille = read(fd[0], message, 128);
\`\`\`

| Valeur | Signification |
|---|---|
| **> 0** | nombre d'octets **vraiment** lus (de 1 à 128) |
| **0** | le tube est vide **et il n'y a plus d'écrivain** : c'est fini |
| **-1** | erreur (ou rien à lire, si la lecture est non bloquante) |

Si le tube est vide mais qu'il reste un écrivain, \`read\` **bloque** : il attend.

## write

\`\`\`c
write(fd[1], message, taille);
\`\`\`

- Tube **plein** (64 Ko sous Linux) : \`write\` **bloque** jusqu'à ce que quelqu'un lise.
- **Plus aucun lecteur** : le processus reçoit le signal \`SIGPIPE\` et meurt (« Broken pipe »).

## Le tube ne connaît que des octets

\`read\` et \`write\` ne savent pas ce qu'est une chaîne. Ils ne cherchent pas de \`\\0\` et n'en ajoutent pas. C'est à toi de choisir :

- envoyer le \`\\0\` (\`strlen(message)+1\`), et afficher avec \`printf("%s")\` ;
- ou utiliser la taille renvoyée par \`read\` : \`write(STDOUT_FILENO, message, taille)\`.

> [!retenir] Lire jusqu'à la fin
> La boucle à connaître :
>
> \`\`\`c
> int taille;
> while ((taille = read(fd[0], message, 128)) > 0)
>     write(STDOUT_FILENO, message, taille);
> \`\`\`
>
> Elle s'arrête quand \`read\` renvoie 0, c'est-à-dire quand **tous** les écrivains ont fermé leur extrémité.`
  },
  {
    id: 'pipe-predict-taille', type: 'predict', title: 'Combien d\'octets ?', skills: ['pipe.basics'],
    code: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    write(fd[1], "Salut", 6);
    write(fd[1], "Toi", 4);
    close(fd[1]);
    char m[128];
    int n = read(fd[0], m, 128);
    printf("%d\n", n);
    printf("%s\n", m);
    printf("%s\n", m + 6);
    n = read(fd[0], m, 128);
    printf("%d\n", n);
    close(fd[0]);
    return 0;
}
`,
    rows: 5,
    expl: 'Les deux messages sont **collés** dans le tube : `read` prend tout ce qu\'il trouve, 6 + 4 = 10 octets. `printf("%s", m)` s\'arrête au premier `\\0` : `Salut`. Le deuxième message est 6 octets plus loin. Au deuxième `read`, le tube est vide et l\'écrivain a fermé : 0.'
  },
  {
    id: 'pipe-fermer', type: 'lesson', title: 'Pourquoi fermer les extrémités ?', skills: ['pipe.close'],
    body: `## Le noyau compte les écrivains et les lecteurs

Pour savoir si « plus personne n'écrira », le noyau compte **tous** les descripteurs d'écriture encore ouverts, chez **tous** les processus.

| Oubli | Conséquence |
|---|---|
| Le **lecteur** n'a pas fermé \`fd[1]\` | il compte comme écrivain : son \`read\` ne renvoie **jamais 0**, il attend pour toujours un message que lui seul pourrait envoyer |
| L'**écrivain** n'a pas fermé \`fd[0]\` | il compte comme lecteur : s'il est seul, il n'aura jamais \`SIGPIPE\` et finira bloqué quand le tube sera plein |
| L'écrivain n'a pas fermé \`fd[1]\` **quand il a fini** | le lecteur attend la suite, qui ne viendra pas |

> [!examen] La phrase du corrigé
> « Pour éviter des soucis (lecture infinie, tube cassé non détecté), on ferme le descripteur qui ne sert pas : si le père écrit, on ferme le descripteur lecture et on ferme celui de l'écriture côté fils, ou inversement. »

La fin d'un processus ferme automatiquement tous ses descripteurs. C'est pour ça qu'un oubli ne se voit pas toujours : avec un **seul** message, ça marche quand même. Dès qu'on lit **en boucle**, ça se bloque.

> [!attention] wait avant close
> \`\`\`c
> write(fd[1], message, strlen(message)+1);
> wait(NULL);          // le fils attend la fin du tube…
> close(fd[1]);        // …qui n'arrive qu'après sa mort !
> \`\`\`
> Le père attend le fils, le fils attend le père : **interblocage**. Toujours \`close\` avant \`wait\`.`
  },
  {
    id: 'pipe-qcm-bloque', type: 'qcm', title: 'Bloqué pour toujours', skills: ['pipe.close'],
    q: 'Le père a écrit deux messages, fermé `fd[0]` et `fd[1]`, et attend dans `wait`. Le fils exécute ce code. Que se passe-t-il ?',
    code: String.raw`char m[128];
int taille;
while ((taille = read(fd[0], m, 128)) > 0)
    write(STDOUT_FILENO, m, taille);
printf("Fini\n");
return 0;`,
    choices: [
      { t: 'Il affiche les messages puis `Fini`', why: 'Pour ça, il faudrait que `read` renvoie 0. Or il reste un écrivain…' },
      { t: 'Il affiche les messages, puis reste bloqué dans `read`', ok: true, why: 'Il n\'a pas fermé **son** `fd[1]` : le noyau voit encore un écrivain possible (lui-même), donc `read` attend. Le père attend le fils : interblocage.' },
      { t: 'Il est tué par `SIGPIPE`', why: '`SIGPIPE`, c\'est pour celui qui **écrit** sans lecteur.' },
      { t: 'Il n\'affiche rien', why: 'Les messages sont bien dans le tube, il les lit.' }
    ]
  },
  {
    id: 'pipe-bug-fermer', type: 'bug', title: 'Il ne s\'arrête jamais', skills: ['pipe.close'],
    q: 'Le père envoie trois nombres, le fils les additionne et affiche le total, 60. Mais le programme se bloque. Il y a **deux** oublis du même genre.',
    starter: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        int n, total = 0;
        while (read(fd[0], &n, sizeof(int)) > 0)
            total = total + n;
        printf("Total : %d\n", total);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    for (int i = 10; i <= 30; i = i + 10)
        write(fd[1], &i, sizeof(int));
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'Total : 60', out: 'Total : 60\n' }],
    hints: ['Qui a encore une extrémité d\'écriture ouverte quand le fils attend ?', 'Il y a deux responsables : le fils lui-même, et le père.', 'Chez le père, `close(fd[1])` doit être **avant** `wait`.'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        int n, total = 0;
        while (read(fd[0], &n, sizeof(int)) > 0)
            total = total + n;
        printf("Total : %d\n", total);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    for (int i = 10; i <= 30; i = i + 10)
        write(fd[1], &i, sizeof(int));
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Remarque aussi qu\'on peut envoyer un `int` : `write` envoie des octets, peu importe ce qu\'ils représentent. On donne l\'adresse et `sizeof(int)`.'
  },
  {
    id: 'pipe-predict-sigpipe', type: 'predict', title: 'Écrire sans lecteur', skills: ['pipe.close', 'sig.status'],
    code: INC + '#include <signal.h>\n' + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[0]);
        sleep(1);
        write(fd[1], "Coucou", 7);
        printf("Message envoye\n");
        return 0;
    }
    close(fd[0]);
    close(fd[1]);
    int ret;
    wait(&ret);
    if (WIFSIGNALED(ret) && WTERMSIG(ret) == SIGPIPE)
        printf("Tube casse\n");
    if (WIFEXITED(ret))
        printf("Fin normale\n");
    return 0;
}
`,
    rows: 3,
    expl: 'Au bout d\'une seconde, tout le monde a fermé `fd[0]` : il n\'y a plus de lecteur. Le `write` déclenche `SIGPIPE`, qui **tue** le fils avant son `printf`. Le père le constate avec `WIFSIGNALED`.'
  },
  {
    id: 'pipe-infini', type: 'lesson', title: 'Une infinité de messages', skills: ['pipe.basics', 'pipe.close'],
    body: `## La deuxième question du TD

« Adapter de façon à ce qu'on puisse envoyer une infinité de chaînes de caractères. » Il suffit de mettre le \`read\` et le \`write\` dans des boucles :

\`\`\`c
/* fils */                                 /* père */
close(fd[1]);                              close(fd[0]);
while (1)                                  while (1)
{                                          {
    char message[128];                         char *message = "Salut mon fils !";
    read(fd[0], message, 128);                 write(fd[1], message, strlen(message)+1);
    printf("%s\\n", message);               }
}
\`\`\`

> [!examen] Ce que dit le corrigé
> « On peut lire et écrire en boucle tant que nos descripteurs sont correctement ouverts. Si on écrit plus vite qu'on ne lit et que le tube devient plein, write devient bloquant. »

## Ce que le corrigé ne dit pas : les messages se collent

Lance ce programme : le fils affiche \`Salut mon fils !\`, mais aussi \` fils !\` ou \`alut mon fils !\`. Pourquoi ?

Le père écrit très vite. Quand le fils lit 128 octets, le tube contient déjà plusieurs messages à la suite (17 octets chacun). \`read\` en prend 7 et demi d'un coup, \`printf("%s")\` n'affiche que le premier, et la lecture suivante commence **au milieu** d'un message.

**Solution : des messages de taille fixe.** Le père envoie toujours 128 octets, le fils lit toujours 128 octets :

\`\`\`c
char message[128] = "Salut mon fils !";
write(fd[1], message, 128);
\`\`\`

## Une vraie fin

\`while (1)\` ne s'arrête jamais, même si l'autre est parti. Côté lecteur, mieux vaut tester le retour de \`read\` :

\`\`\`c
while (read(fd[0], message, 128) > 0)
    printf("%s\\n", message);
\`\`\`

Quand le père ferme le tube (ou meurt), \`read\` renvoie 0 et le fils sort de la boucle.`,
    tryCode: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        while (1)
        {
            char message[128];
            read(fd[0], message, 128);
            printf("%s\n", message);
            sleep(1);
        }
        close(fd[0]);
    }
    else
    {
        close(fd[0]);
        while (1)
        {
            char *message = "Salut mon fils !";
            write(fd[1], message, strlen(message)+1);
        }
        close(fd[1]);
    }
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'pipe-code-infini', type: 'code', title: 'TD : une infinité de chaînes', skills: ['pipe.basics', 'pipe.close'], prof: true,
    q: `**Exercice du TD** : adapte le programme pour que le père envoie une infinité de fois \`Salut mon fils !\` et que le fils les affiche.

Pour que les messages ne se mélangent pas, envoie et lis des messages de **taille fixe** (128 octets). La version du corrigé, qui ne le fait pas, est acceptée aussi. Le test regarde le programme un court instant.`,
    starter: UNE,
    tests: [{ name: 'sans s\'arrêter', until: 0.5, endless: true, maxOut: 60000, want: 'Des dizaines de `Salut mon fils !`, affichés par le fils', check: (r) => { const l = r.stdout.split('\n'), n = l.filter((x) => x === 'Salut mon fils !').length; if (n < 20) return `Le message n'est affiché que ${n} fois.`; if (who(r).some((x) => x[0] === r.pid)) return 'Le père affiche lui-même des messages.'; if (!r.alive.some((p) => p.pid === r.pid)) return 'Le père s\'est arrêté.'; return l.slice(0, -1).every((x) => x === '' || 'Salut mon fils !'.endsWith(x)) || 'Des lignes ne correspondent pas au message.'; } }],
    noWarnings: true,
    hints: ['Mets le `read` et le `printf` dans un `while (1)`, et le `write` dans un autre.', 'Taille fixe : `char message[128] = "Salut mon fils !";` puis `write(fd[1], message, 128);`.'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        while (1)
        {
            char message[128];
            read(fd[0], message, 128);
            printf("%s\n", message);
        }
        close(fd[0]);
    }
    else
    {
        close(fd[0]);
        while (1)
        {
            char message[128] = "Salut mon fils !";
            write(fd[1], message, 128);
        }
        close(fd[1]);
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Le corrigé garde `char *message` et `strlen(message)+1`. Avec la taille fixe, chaque `read` reçoit exactement un message.'
  },
  {
    id: 'pipe-code-fin', type: 'code', title: 'Lire jusqu\'à la fin', skills: ['pipe.close', 'pipe.basics'],
    q: `Variante qui s'arrête proprement. Le père envoie les messages \`Message 1\`, \`Message 2\`… \`Message 5\` (taille fixe : 128 octets), puis ferme le tube. Le fils affiche **tout ce qu'il reçoit**, sans savoir à l'avance combien il y en a, puis affiche \`Termine\`.`,
    starter: '',
    tests: [{ name: '5 messages', out: 'Message 1\nMessage 2\nMessage 3\nMessage 4\nMessage 5\nTermine\n', check: (r, c) => { const w = who(r); if (w.some((x) => x[0] === r.pid)) return 'C\'est le fils qui doit afficher.'; return !/for\s*\([^)]*\)\s*\{?[^{}]*\bread\s*\(/.test(c) || 'Le fils ne connaît pas le nombre de messages : utilise le retour de read, pas une boucle for.'; } }],
    noWarnings: true,
    hints: ['Pour fabriquer le texte : `sprintf(message, "Message %d", i);`', 'Le fils : `while (read(fd[0], message, 128) > 0)`.', 'S\'il se bloque : qui a encore `fd[1]` ouvert ?'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        char message[128];
        while (read(fd[0], message, 128) > 0)
            printf("%s\n", message);
        printf("Termine\n");
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    for (int i = 1; i <= 5; i++)
    {
        char message[128];
        sprintf(message, "Message %d", i);
        write(fd[1], message, 128);
    }
    close(fd[1]);
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'pipe-double', type: 'lesson', title: 'Dans les deux sens : le double-tube', skills: ['pipe.double', 'pipe.close'],
    body: `## Pourquoi deux tubes ?

Un tube va dans **un seul sens**. Si le père et le fils écrivent et lisent tous les deux dans le même, chacun risque de relire **son propre message**. La solution du TD : un tube par sens.

| Tube | Sens | Le père | Le fils |
|---|---|---|---|
| \`fd\` | père → fils | écrit : garde \`fd[1]\`, ferme \`fd[0]\` | lit : garde \`fd[0]\`, ferme \`fd[1]\` |
| \`fd1\` | fils → père | lit : garde \`fd1[0]\`, ferme \`fd1[1]\` | écrit : garde \`fd1[1]\`, ferme \`fd1[0]\` |

> [!astuce] Vérifie tes fermetures
> Chaque processus ferme **deux** descripteurs au début (un par tube), et ceux qu'il ferme sont exactement ceux que l'autre garde.`,
    annot: [
      { code: 'int fd[2];', expl: 'Père vers fils.' },
      { code: 'int fd1[2];', expl: 'Fils vers père.' },
      { code: 'pipe(fd);', expl: '' },
      { code: 'pipe(fd1);', expl: 'Les deux tubes **avant** le `fork`.' },
      { code: 'if (fork() == 0)', expl: '' },
      { code: '{', expl: '' },
      { code: '    close(fd[1]);', expl: 'Le fils n\'écrit pas dans `fd`…' },
      { code: '    close(fd1[0]);', expl: '…et ne lit pas dans `fd1`.' },
      { code: '    char message[128];', expl: '' },
      { code: '    read(fd[0], message, 128);', expl: 'Le fils commence par **lire**.' },
      { code: '    printf("%s\\n", message);', expl: '' },
      { code: '    char *msg = "Salut papa !";', expl: '' },
      { code: '    write(fd1[1], msg, strlen(msg)+1);', expl: 'Puis il répond, dans l\'autre tube.' },
      { code: '    close(fd[0]);', expl: '' },
      { code: '    close(fd1[1]);', expl: '' },
      { code: '}', expl: '' },
      { code: 'else', expl: 'Le père fait le contraire : il **écrit** d\'abord, puis lit la réponse.' },
      { code: '{', expl: '' },
      { code: '    close(fd[0]);', expl: '' },
      { code: '    close(fd1[1]);', expl: '' },
      { code: '    char *message = "Salut mon fils !";', expl: '' },
      { code: '    write(fd[1], message, strlen(message)+1);', expl: '' },
      { code: '    char msg[128];', expl: '' },
      { code: '    read(fd1[0], msg, 128);', expl: 'Attend la réponse.' },
      { code: '    printf("%s\\n", msg);', expl: '' },
      { code: '    close(fd[1]);', expl: '' },
      { code: '    close(fd1[0]);', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!examen] L'interblocage
> Le corrigé : « il faut bien faire attention à ce qu'au moins un écrive avant de lire, sinon les deux processus seront bloqués ». Si le père **et** le fils commencent par \`read\`, chacun attend l'autre, pour toujours.`,
    tryCode: DOUBLE
  },
  {
    id: 'pipe-qcm-double', type: 'qcm', title: 'Les fermetures du double-tube', skills: ['pipe.double', 'pipe.close'],
    q: 'Tube `a` : du père vers le fils. Tube `b` : du fils vers le père. Que doit fermer le **père** au début ?',
    choices: [
      { t: '`a[1]` et `b[0]`', why: 'Ce sont justement les deux qu\'il utilise : écrire dans `a`, lire dans `b`.' },
      { t: '`a[0]` et `b[1]`', ok: true, why: 'Il ne lit pas dans `a` et n\'écrit pas dans `b`.' },
      { t: '`a[0]` et `b[0]`', why: 'Il a besoin de `b[0]` pour lire la réponse.' },
      { t: 'Rien, le fils ferme tout', why: 'Chacun a ses propres copies des descripteurs.' }
    ]
  },
  {
    id: 'pipe-code-double', type: 'code', title: 'TD : le double-tube', skills: ['pipe.double', 'pipe.close'], prof: true,
    q: `**Exercice du TD** : crée une communication dans les deux sens entre père et fils à l'aide d'un double-tube.

Le père écrit \`Salut mon fils !\` via le premier tube ; le fils l'affiche puis répond \`Salut papa !\` via le deuxième ; le père affiche la réponse.`,
    starter: '',
    tests: [{ name: 'dialogue', out: 'Salut mon fils !\nSalut papa !\n', check: (r) => { if (pipes(r) !== 2) return `Il faut deux tubes (il y en a ${pipes(r)}).`; const w = who(r).map((x) => [x[0] === r.pid ? 'père' : 'fils', x[1].trim()]); return (w.length === 2 && w[0][0] === 'fils' && w[1][0] === 'père') || 'Le fils doit afficher le premier message, et le père la réponse.'; } }],
    noWarnings: true,
    hints: ['`int fd[2]; int fd1[2];`, puis deux `pipe`, puis le `fork`.', 'Fils : ferme `fd[1]` et `fd1[0]`. Père : ferme `fd[0]` et `fd1[1]`.', 'Le père écrit d\'abord ; le fils lit d\'abord.'],
    solution: DOUBLE
  },
  {
    id: 'pipe-bug-interblocage', type: 'bug', title: 'Chacun attend l\'autre', skills: ['pipe.double'],
    q: 'Le père et le fils ne disent rien et ne s\'arrêtent jamais. Corrige avec le moins de changements possible. On doit obtenir `Fils : Bonjour` puis `Pere : Merci`.',
    starter: INC + String.raw`
int main()
{
    int aller[2], retour[2];
    pipe(aller);
    pipe(retour);
    if (fork() == 0)
    {
        close(aller[1]);
        close(retour[0]);
        char m[128];
        read(aller[0], m, 128);
        printf("Fils : %s\n", m);
        write(retour[1], "Merci", 6);
        return 0;
    }
    close(aller[0]);
    close(retour[1]);
    char m[128];
    read(retour[0], m, 128);
    printf("Pere : %s\n", m);
    write(aller[1], "Bonjour", 8);
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'dialogue', out: 'Fils : Bonjour\nPere : Merci\n' }],
    hints: ['Qui écrit en premier ? Personne…', 'Déplace une ligne du père.'],
    solution: INC + String.raw`
int main()
{
    int aller[2], retour[2];
    pipe(aller);
    pipe(retour);
    if (fork() == 0)
    {
        close(aller[1]);
        close(retour[0]);
        char m[128];
        read(aller[0], m, 128);
        printf("Fils : %s\n", m);
        write(retour[1], "Merci", 6);
        return 0;
    }
    close(aller[0]);
    close(retour[1]);
    char m[128];
    write(aller[1], "Bonjour", 8);
    read(retour[0], m, 128);
    printf("Pere : %s\n", m);
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'pipe-code-carre', type: 'code', title: 'Le fils calculateur', skills: ['pipe.double', 'pipe.close', 'pipe.basics'],
    q: `Variante du double-tube avec des **entiers**. Le père envoie à son fils les nombres de 1 à 5, un par un. Pour chaque nombre reçu, le fils renvoie son carré. Le père affiche chaque réponse :

\`\`\`term
1 au carre : 1
2 au carre : 4
3 au carre : 9
4 au carre : 16
5 au carre : 25
\`\`\`

Le fils ne connaît pas à l'avance le nombre de calculs : il s'arrête quand le père ferme le tube.`,
    starter: '',
    tests: [{ name: 'cinq carrés', out: '1 au carre : 1\n2 au carre : 4\n3 au carre : 9\n4 au carre : 16\n5 au carre : 25\n', check: (r) => { if (pipes(r) !== 2) return 'Il faut deux tubes.'; if (who(r).some((x) => x[0] !== r.pid)) return 'C\'est le père qui affiche.'; return r.kevents.filter((e) => e.type === 'fork').length === 1 || 'Un seul fils suffit.'; } }],
    noWarnings: true,
    hints: ['Un entier s\'envoie avec son adresse et sa taille : `write(fd[1], &i, sizeof(int));`', 'Fils : `while (read(fd[0], &n, sizeof(int)) > 0) { n = n * n; write(fd1[1], &n, sizeof(int)); }`', 'Père : dans la boucle, écrire **puis** lire. Fermer `fd[1]` avant le `wait`.'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    int fd1[2];
    pipe(fd);
    pipe(fd1);
    if (fork() == 0)
    {
        close(fd[1]);
        close(fd1[0]);
        int n;
        while (read(fd[0], &n, sizeof(int)) > 0)
        {
            n = n * n;
            write(fd1[1], &n, sizeof(int));
        }
        close(fd[0]);
        close(fd1[1]);
        return 0;
    }
    close(fd[0]);
    close(fd1[1]);
    for (int i = 1; i <= 5; i++)
    {
        int carre;
        write(fd[1], &i, sizeof(int));
        read(fd1[0], &carre, sizeof(int));
        printf("%d au carre : %d\n", i, carre);
    }
    close(fd[1]);
    close(fd1[0]);
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'pipe-code-freres', type: 'code', title: 'Deux frères et un tube', skills: ['pipe.basics', 'pipe.close', 'fork.loop'],
    q: `Cette fois, ce sont **deux fils** du même père qui communiquent : le premier fils écrit \`Salut frere !\` dans le tube, le deuxième le lit et l'affiche. Le père ne fait que créer le tube et les fils, puis les attendre.

Le deuxième fils lit **en boucle** jusqu'à la fin du tube.`,
    starter: '',
    tests: [{ name: 'entre frères', out: 'Salut frere !\n', check: (r) => { const f = r.kevents.filter((e) => e.type === 'fork'); if (f.length !== 2 || f.some((e) => e.pid !== r.pid)) return 'Il faut deux fils, créés tous les deux par le père.'; const w = who(r); return (w.length === 1 && w[0][0] === f[1].child) || 'C\'est le deuxième fils qui doit afficher le message.'; } }],
    must: [['while\\s*\\([^;]*read\\s*\\(', 'Le deuxième fils doit lire en boucle : `while (read(…) > 0)`.']],
    noWarnings: true,
    hints: ['Un `pipe`, puis deux `if (fork() == 0) { … return 0; }`.', 'Le père possède lui aussi les deux extrémités : il doit **tout** fermer avant d\'attendre, sinon le lecteur ne voit jamais la fin.'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[0]);
        char *message = "Salut frere !";
        write(fd[1], message, strlen(message)+1);
        close(fd[1]);
        return 0;
    }
    if (fork() == 0)
    {
        close(fd[1]);
        char message[128];
        while (read(fd[0], message, 128) > 0)
            printf("%s\n", message);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    close(fd[1]);
    wait(NULL);
    wait(NULL);
    return 0;
}
`,
    solExpl: 'C\'est exactement la situation d\'une commande comme `ls -al | grep main` : le shell est le père, `ls` et `grep` sont les deux fils.'
  },
  {
    id: 'pipe-dup', type: 'lesson', title: 'Pour aller plus loin : ls | grep avec dup2', skills: ['pipe.dup'],
    body: `## Ce que fait le « | » du shell

Le cours le dit : le tube anonyme « est utilisé en arrière-plan lorsque vous utilisez le pipe dans un terminal shell entre deux commandes (\`ls -al | grep fichier\`) ». Mais \`ls\` écrit sur sa **sortie standard**, pas dans \`fd[1]\` ! Il faut donc brancher sa sortie standard sur le tube, **avant** l'\`exec\`.

\`\`\`c
int dup2(int ancien, int nouveau);
\`\`\`

\`dup2(fd[1], STDOUT_FILENO)\` : « le descripteur 1 devient une copie de \`fd[1]\` ». Tout ce que le processus affiche part maintenant dans le tube.

> [!astuce] Le sens des paramètres
> \`dup2(source, destination)\` : on lit « **branche** \`fd[1]\` **à la place de** la sortie standard ».

Comme \`exec\` garde les descripteurs ouverts, \`ls\` hérite de ce branchement sans le savoir.`,
    annot: [
      { code: 'if (fork() == 0)', expl: 'Premier fils : `ls -al`.' },
      { code: '{', expl: '' },
      { code: '    dup2(fd[1], STDOUT_FILENO);', expl: 'Sa sortie standard devient l\'entrée du tube.' },
      { code: '    close(fd[0]);', expl: 'Les deux originaux ne servent plus : la copie (descripteur 1) suffit.' },
      { code: '    close(fd[1]);', expl: '' },
      { code: '    execlp("ls", "ls", "-al", NULL);', expl: '`ls` écrit sur son descripteur 1… donc dans le tube.' },
      { code: '    perror("ls");', expl: '' },
      { code: '    return 1;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: 'Le deuxième fils fait la même chose avec `dup2(fd[0], STDIN_FILENO);` et `execlp("grep", …)`. Le TD ne le demande pas, mais c\'est une question classique qui assemble `fork`, `pipe` et `exec`.'
  },
  {
    id: 'pipe-code-dup', type: 'code', title: 'Refaire ls | grep', skills: ['pipe.dup', 'exec.family', 'pipe.close'],
    q: 'Écris un programme qui fait la même chose que la commande `ls /home/etudiant | grep txt`, avec deux fils et un tube.',
    starter: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);

    return 0;
}
`,
    tests: [{ name: 'ls /home/etudiant | grep txt', out: 'notes.txt\n', check: (r) => { const e = r.kevents.filter((x) => x.type === 'exec').map((x) => x.comm).sort().join(); if (e !== 'grep,ls') return `Il faut lancer ls et grep (lancés : ${e || 'aucun'}).`; return r.kevents.filter((x) => x.type === 'fork').length === 2 || 'Il faut deux fils.'; } }],
    must: [['dup2\\s*\\([\\s\\S]*dup2\\s*\\(', 'Il faut deux redirections : la sortie de `ls`, l\'entrée de `grep`.']],
    noWarnings: true,
    hints: ['Premier fils : `dup2(fd[1], STDOUT_FILENO);`, fermer `fd[0]` et `fd[1]`, puis `execlp("ls", "ls", "/home/etudiant", NULL);`.', 'Deuxième fils : `dup2(fd[0], STDIN_FILENO);`, fermer les deux, puis `execlp("grep", "grep", "txt", NULL);`.', 'Le père ferme **les deux** extrémités, puis attend deux fois. S\'il oublie `fd[1]`, `grep` attend pour toujours.'],
    solution: INC + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        dup2(fd[1], STDOUT_FILENO);
        close(fd[0]);
        close(fd[1]);
        execlp("ls", "ls", "/home/etudiant", NULL);
        perror("ls");
        return 1;
    }
    if (fork() == 0)
    {
        dup2(fd[0], STDIN_FILENO);
        close(fd[0]);
        close(fd[1]);
        execlp("grep", "grep", "txt", NULL);
        perror("grep");
        return 1;
    }
    close(fd[0]);
    close(fd[1]);
    wait(NULL);
    wait(NULL);
    return 0;
}
`
  }
];

G.CONTENT_FICHES.pipe = `### Le modèle
\`\`\`c
int fd[2];
pipe(fd);                 // avant le fork
if (fork() == 0)
{
    close(fd[1]);         // le fils lit
    char message[128];
    read(fd[0], message, 128);
    printf("%s\\n", message);
    close(fd[0]);
}
else
{
    close(fd[0]);         // le père écrit
    char *message = "Salut mon fils !";
    write(fd[1], message, strlen(message)+1);
    close(fd[1]);
}
wait(NULL);
\`\`\`
\`fd[0]\` : lire. \`fd[1]\` : écrire.

### read et write
| | Bloque si… | Cas particulier |
|---|---|---|
| \`read\` | tube vide | renvoie **0** s'il n'y a plus d'écrivain |
| \`write\` | tube plein (64 Ko) | **SIGPIPE** s'il n'y a plus de lecteur |

### Fermer
- Chacun ferme l'extrémité inutile, tout de suite.
- Lecteur qui garde \`fd[1]\` : son \`read\` ne renvoie jamais 0, il reste bloqué.
- \`close(fd[1])\` **avant** \`wait\`.

### Boucles
- Infini : \`while (1)\` des deux côtés ; les messages se collent si la taille n'est pas fixe.
- Jusqu'à la fin : \`while (read(fd[0], message, 128) > 0)\`.

### Double-tube
Un tube par sens. Au moins un des deux doit **écrire avant de lire**, sinon interblocage. Chacun ferme deux descripteurs.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
