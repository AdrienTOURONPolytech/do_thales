/* Révisions Prog Système : examens blancs. Il n'y a pas d'annale dans le dépôt : ces sujets sont inventés, à partir des deux
   TD, du corrigé du prof et du cours. Une question « code » est corrigée par des tests ; une question « text » est
   auto-évaluée avec une grille. mode 'program' : programme complet ; mode 'functions' : seulement des fonctions, compilées
   avec l'énoncé (prelude), les fonctions des questions précédentes (deps) et le main de chaque test. */
(function (G) {
'use strict';
const CC = G.CC;

const H = '#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <stdio.h>\n#include <stdlib.h>\n';
const HS = '#include <unistd.h>\n#include <sys/types.h>\n#include <sys/wait.h>\n#include <signal.h>\n#include <stdio.h>\n#include <stdlib.h>\n';
const HP = '#include <unistd.h>\n#include <sys/wait.h>\n#include <stdio.h>\n#include <string.h>\n';
const HF = '#include <fcntl.h>\n#include <sys/stat.h>\n#include <unistd.h>\n#include <stdio.h>\n#include <string.h>\n';

/* aides pour les tests */
const nForks = (r) => r.kevents.filter((e) => e.type === 'fork').length;
const forks = (n) => (r) => { const k = nForks(r); return k === n || `Il faut créer ${n} fils ; ton programme en crée ${k}.`; };
const toSon = (s) => (k) => { const f = k.events.filter((e) => e.type === 'fork')[0]; if (f) k.kill(k.term, f.child, CC.SIGNUM[s]); };
// taper une ligne au clavier du programme (n = 0) ou d'un autre terminal (n = 1…) à une date donnée
const type = (n, txt) => (k, p, peers) => { const q = n ? peers[n - 1].p : p; if (q && q.tty) q.tty.feed(CC.strBytes(txt)); };
// l'autre programme démarre d'abord : celui de la copie est gelé pendant la première seconde
const APRES = [[0, 'SIGSTOP'], [1, 'SIGCONT']];
const net = (s) => String(s || '').replace(/\0/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n');
const ENTETES = 'Les `#include` sont fournis. Sauf indication contraire, ni zombie, ni orphelin. Respecte exactement les affichages demandés.';

/* ==================================================================================================
   Sujet 1 : le TD, du fork à la messagerie
   ================================================================================================== */
const BOB1 = HF + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    char message[128];
    for (int i = 1; i <= 3; i++)
    {
        sprintf(message, "Message %d", i);
        write(fd, message, strlen(message)+1);
        sleep(1);
    }
    close(fd);
    return 0;
}
`;
const BOB1b = BOB1.replace('i <= 3', 'i <= 5');
const SUJET1 = {
  id: 'td1', title: 'Sujet 1 : tout le TD', duration: 90, source: 'inventé',
  summary: 'Un exercice sur chaque partie du TD : fork et arbre de processus, wait et codes de sortie, exec, signaux, tubes, tubes nommés, lecture non bloquante. Le plus proche de ce qui est attendu à l\'examen.',
  consignes: ENTETES,
  parts: [
    { title: 'Partie 1 : processus', questions: [
      { id: 'q1', num: '1', pts: 1.5, kind: 'text', skills: ['fork.tree', 'wait.zombie'],
        q: `Voici un programme :

\`\`\`c
int main()
{
    fork();
    if (fork() == 0)
        fork();
    printf("Bonjour\\n");
    return 0;
}
\`\`\`

1. Combien de \`Bonjour\` s'affichent ? Justifie en décrivant l'arbre des processus (dessine-le d'abord sur une feuille).
2. Ce programme peut-il laisser des orphelins ? Que faut-il ajouter, et où ?`,
        answer: `**1. Six.** Au départ, un processus P.

- Premier \`fork\` : P crée F1. Ils sont **2**.
- Deuxième \`fork\` (celui du \`if\`) : P crée F2, F1 crée F11. Ils sont **4**.
- Troisième \`fork\` : seulement pour ceux qui ont reçu 0, donc F2 et F11, les deux derniers nés. Ils créent chacun un fils : **6**.

\`\`\`text
P ─┬─ F1 ─── F11 ─── F111
   └─ F2 ─── F21
\`\`\`

**2.** Oui : personne n'attend ses fils, donc un père peut se terminer avant eux. Il faut attendre avant le \`return 0;\`. Tous n'ont pas le même nombre de fils, le plus simple est \`while (wait(NULL) > 0);\` : on attend jusqu'à ce qu'il n'y en ait plus.`,
        rubric: ['Six `Bonjour`', 'La justification : 2 processus, puis 4, puis seuls les deux derniers nés (ceux qui ont reçu 0) refont un `fork`', 'Orphelins possibles, et `wait(NULL)` avant le `return 0;` pour chaque fils'] },
      { id: 'q2', num: '2', pts: 2.5, kind: 'code', mode: 'program', skills: ['fork.loop', 'wait.status', 'wait.wait'],
        q: `Écris un programme où le père crée **4 fils**. Le fils numéro \`i\` (de 1 à 4) affiche \`Fils i\` et se termine avec le code de retour \`i\`.

Le père attend tous ses fils, puis affiche la somme de leurs codes de retour :

\`\`\`text
Fils 1
Fils 2
Fils 3
Fils 4
Total : 10
\`\`\`

L'ordre des quatre premières lignes peut varier.`,
        starter: H + '\n',
        tests: [{ name: 'quatre fils et le total', w: 1.5, want: 'Les quatre lignes `Fils 1` à `Fils 4`, dans un ordre quelconque, puis `Total : 10`', check: (r) => {
          const l = r.stdout.trim().split('\n').map((x) => x.trim());
          if (nForks(r) !== 4) return `Il faut 4 fils ; ton programme en crée ${nForks(r)}. (Un fils qui ne se termine pas continue la boucle et crée des fils à son tour.)`;
          if (l[l.length - 1] !== 'Total : 10') return 'La dernière ligne doit être `Total : 10`.'.replace(/`/g, '');
          return l.slice(0, -1).sort().join() === 'Fils 1,Fils 2,Fils 3,Fils 4' || 'Il faut une ligne par fils, de Fils 1 à Fils 4.'; } }],
        crit: [
          { re: 'exit\\s*\\(\\s*i\\b|return\\s+\\(?i\\b', w: 0.5, alone: true, label: 'Chaque fils se termine avec son numéro : `exit(i)`' },
          { re: 'WEXITSTATUS\\s*\\(', w: 0.5, alone: true, label: 'Le code est lu avec `WEXITSTATUS` (l\'entier rempli par `wait` n\'est pas le code)' }
        ],
        solution: H + String.raw`
int main()
{
    for (int i = 1; i <= 4; i++)
    {
        if (fork() == 0)
        {
            printf("Fils %d\n", i);
            exit(i);
        }
    }
    int total = 0;
    for (int i = 0; i < 4; i++)
    {
        int ret;
        wait(&ret);
        if (WIFEXITED(ret))
            total = total + WEXITSTATUS(ret);
    }
    printf("Total : %d\n", total);
    return 0;
}
`,
        solExpl: 'Le `exit(i)` est indispensable : sans lui, chaque fils continuerait la boucle et créerait ses propres fils. Deux boucles séparées : on crée tout le monde, **puis** on attend tout le monde.' },
      { id: 'q3', num: '3', pts: 2, kind: 'code', mode: 'program', skills: ['exec.args', 'exec.family', 'wait.status'],
        q: `Voici le programme du TD qui exécute la commande donnée en argument (\`./main ls -al\`). **Modifie-le** pour que le père affiche, une fois la commande terminée :

- \`Reussi\` si elle a rendu le code 0 ;
- \`Echec, code N\` sinon, avec le vrai code.

Si la commande n'existe pas, le fils doit se terminer avec le code **127**, comme dans un shell.`,
        starter: H + String.raw`
int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    if (fork() == 0)
    {
        execvp(argv[1], argv+1);
        perror(argv[1]);
    }
    wait(NULL);
    return 0;
}
`,
        tests: [
          { name: './main echo Bonjour', args: ['echo', 'Bonjour'], out: 'Bonjour\nReussi\n', w: 0.6 },
          { name: './main ls /inexistant', args: ['ls', '/inexistant'], out: 'Echec, code 2\n', w: 0.7 },
          { name: './main commande_inconnue', args: ['commande_inconnue'], out: 'Echec, code 127\n', w: 0.7 }
        ],
        solution: H + String.raw`
int main(int argc, char *argv[])
{
    if (argc < 2)
        return 0;
    if (fork() == 0)
    {
        execvp(argv[1], argv+1);
        perror(argv[1]);
        exit(127);
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret) && WEXITSTATUS(ret) == 0)
        printf("Reussi\n");
    else if (WIFEXITED(ret))
        printf("Echec, code %d\n", WEXITSTATUS(ret));
    return 0;
}
`,
        solExpl: 'Trois changements : `exit(127)` après le `perror` (sinon le fils continue et exécute le code du père), une adresse donnée à `wait`, et la lecture du code avec les macros.' }
    ] },
    { title: 'Partie 2 : signaux', questions: [
      { id: 'q4', num: '4', pts: 3, kind: 'code', mode: 'program', skills: ['sig.action', 'sig.basics', 'fork.ret', 'wait.status'],
        q: `Écris un programme où :

- le **fils** affiche \`tic\` toutes les secondes, sans jamais s'arrêter de lui-même ;
- au bout de **4 secondes**, le **père** lui envoie le signal \`SIGUSR1\` ;
- à la réception du signal, le fils affiche \`Stop recu\` et se termine avec le code **5** ;
- le père affiche alors \`Code : 5\` (le code réellement rendu par le fils).`,
        starter: HS + '\n',
        tests: [{ name: 'quatre secondes de tic', w: 1.5, want: 'Des lignes `tic` (une par seconde), puis `Stop recu`, puis `Code : 5`', check: (r) => {
          const s = net(r.stdout);
          if (!/tic/.test(s)) return 'Aucun « tic ».';
          if (!/Stop recu/.test(s)) return 'Le fils n\'affiche pas « Stop recu » : la routine est-elle bien associée à SIGUSR1 dans le fils ?';
          if (!/^(tic\n){3,5}Stop recu\n/.test(s)) return 'On attend environ 4 lignes « tic », puis « Stop recu ».';
          return /^(tic\n){3,5}Stop recu\nCode : 5\n?$/.test(s) || 'La fin doit être « Stop recu » puis « Code : 5 », et rien d\'autre.'; } }],
        crit: [
          { re: 'sigaction\\s*\\(\\s*SIGUSR1', w: 0.5, alone: true, label: 'La routine est installée avec `sigaction`' },
          { re: 'kill\\s*\\(\\s*\\w+\\s*,\\s*SIGUSR1', w: 0.5, alone: true, label: 'Le père envoie le signal : `kill(fils, SIGUSR1)`' },
          { re: 'WEXITSTATUS\\s*\\(', w: 0.5, alone: true, label: 'Le code est lu avec `WEXITSTATUS`' }
        ],
        solution: HS + String.raw`
void routine(int code)
{
    printf("Stop recu\n");
    exit(5);
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGUSR1, &sig, NULL);

    pid_t fils = fork();
    if (fils == 0)
    {
        while (1)
        {
            printf("tic\n");
            sleep(1);
        }
    }
    sleep(4);
    kill(fils, SIGUSR1);
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        printf("Code : %d\n", WEXITSTATUS(ret));
    return 0;
}
`,
        solExpl: 'La routine est installée **avant** le `fork` : le fils en hérite, il est donc prêt dès sa naissance. Le `exit(5)` est dans la routine. Variante correcte : la routine met une variable globale à 1, et la boucle du fils s\'arrête quand elle change.' },
      { id: 'q5', num: '5', pts: 1.5, kind: 'text', skills: ['sig.basics', 'sig.action', 'proc.shell'],
        q: `Le programme suivant tourne dans un terminal :

\`\`\`c
void routine(int code)
{
    printf("Non !\\n");
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGINT, &sig, NULL);
    sigaction(SIGKILL, &sig, NULL);
    while (1)
        sleep(10);
    return 0;
}
\`\`\`

1. Que se passe-t-il quand on tape \`Ctrl+C\` ?
2. À quoi sert la ligne \`sigaction(SIGKILL, &sig, NULL);\` ?
3. Donne les commandes à taper dans un autre terminal pour arrêter ce programme.`,
        answer: `**1.** \`Ctrl+C\` envoie \`SIGINT\`. La routine s'exécute : \`Non !\` s'affiche, et le programme **continue**.

**2.** À rien : \`SIGKILL\` ne peut être ni intercepté, ni ignoré. \`sigaction\` échoue et renvoie -1 (on le verrait en testant son retour).

**3.** On cherche le PID, puis on envoie un signal que le programme n'intercepte pas :

\`\`\`text
ps -e
kill -SIGKILL 4242
\`\`\`

(où 4242 est le PID trouvé). \`kill 4242\`, qui envoie \`SIGTERM\`, marche aussi ici : seul \`SIGINT\` est intercepté.`,
        rubric: ['`Ctrl+C` affiche `Non !` et n\'arrête pas le programme', '`SIGKILL` ne peut pas être intercepté : la ligne échoue', 'Trouver le PID (`ps`, `top`, `pgrep`…) puis `kill -SIGKILL pid` (ou `kill -9 pid`, ou `kill pid`)'] }
    ] },
    { title: 'Partie 3 : tubes', questions: [
      { id: 'q6', num: '6', pts: 3, kind: 'code', mode: 'program', skills: ['pipe.double', 'pipe.close', 'pipe.basics'],
        q: `Écris un programme avec un **double tube** entre un père et son fils :

- le père lit un mot au clavier (\`scanf("%s", mot)\`, 100 caractères au plus) et l'envoie au fils ;
- le fils renvoie ce mot **à l'envers** ;
- le père affiche le résultat, par exemple \`Reponse : ruojnob\`.

Chaque processus ferme les extrémités dont il ne se sert pas.`,
        starter: HP + '\n',
        tests: [
          { name: 'on tape bonjour', stdin: 'bonjour\n', out: 'Reponse : ruojnob\n', w: 1.25, check: forks(1) },
          { name: 'on tape Linux', stdin: 'Linux\n', out: 'Reponse : xuniL\n', w: 0.5 }
        ],
        crit: [
          { re: '(\\bpipe\\s*\\([\\s\\S]*){2}fork', w: 0.5, alone: true, label: 'Deux tubes, créés avant le `fork`' },
          { re: '(\\bclose\\s*\\([\\s\\S]*){4}', w: 0.75, alone: true, label: 'Les 4 extrémités inutiles sont fermées (2 dans chaque processus)' }
        ],
        solution: HP + String.raw`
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

        char mot[128];
        read(fd[0], mot, 128);

        char envers[128];
        int n = strlen(mot);
        for (int i = 0; i < n; i++)
            envers[i] = mot[n - 1 - i];
        envers[n] = '\0';
        write(fd1[1], envers, n + 1);

        close(fd[0]);
        close(fd1[1]);
        return 0;
    }
    close(fd[0]);
    close(fd1[1]);

    char mot[128];
    scanf("%s", mot);
    write(fd[1], mot, strlen(mot) + 1);

    char reponse[128];
    read(fd1[0], reponse, 128);
    printf("Reponse : %s\n", reponse);

    close(fd[1]);
    close(fd1[0]);
    wait(NULL);
    return 0;
}
`,
        solExpl: 'Les deux `pipe` viennent **avant** le `fork`. Le père écrit puis lit, le fils lit puis écrit : si les deux commençaient par lire, ils se bloqueraient. Le `\\0` voyage avec le mot (`strlen(mot) + 1`).' },
      { id: 'q7', num: '7', pts: 3, kind: 'code', mode: 'program', skills: ['fifo.basics', 'pipe.close'],
        q: `Le programme \`bob.c\` est donné :

\`\`\`c
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    char message[128];
    for (int i = 1; i <= 3; i++)
    {
        sprintf(message, "Message %d", i);
        write(fd, message, strlen(message)+1);
        sleep(1);
    }
    close(fd);
    return 0;
}
\`\`\`

Écris \`alice.c\` : elle affiche chaque message reçu de Bob, puis, **quand il a fini**, elle affiche \`Bob est parti\` et se termine. Le nombre de messages n'est pas connu à l'avance.

\`\`\`text
Message 1
Message 2
Message 3
Bob est parti
\`\`\`

On doit pouvoir lancer Alice ou Bob en premier.`,
        starter: HF + '\n',
        tests: [
          { name: 'Alice démarre en premier', w: 1.5, peers: [{ name: './bob', src: BOB1, delay: 1 }], out: 'Message 1\nMessage 2\nMessage 3\nBob est parti\n' },
          { name: 'Bob démarre en premier, et envoie 5 messages', w: 1, at: APRES, peers: [{ name: './bob', src: BOB1b, delay: 0.2 }], out: 'Message 1\nMessage 2\nMessage 3\nMessage 4\nMessage 5\nBob est parti\n' }
        ],
        crit: [{ re: 'mkfifo\\s*\\([\\s\\S]*open\\s*\\([^;]*O_RDONLY', w: 0.5, alone: true, label: '`mkfifo`, puis `open` en lecture' }],
        solution: HF + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    int fd = open("/tmp/tube", O_RDONLY);

    char message[128];
    while (read(fd, message, 128) > 0)
        printf("%s\n", message);
    printf("Bob est parti\n");

    close(fd);
    return 0;
}
`,
        solExpl: 'Quand Bob ferme le tube, il n\'y a plus d\'écrivain : `read` renvoie **0**. C\'est ce qui arrête la boucle. Le `mkfifo` est dans les deux programmes : l\'un des deux échoue, sans conséquence.' },
      { id: 'q8', num: '8', pts: 1.5, kind: 'text', skills: ['fifo.chat', 'fifo.basics'],
        q: `Alice et Bob discutent avec deux tubes nommés.

- Alice ouvre \`/tmp/tube\` en lecture, puis \`/tmp/tube1\` en écriture.
- Bob ouvre \`/tmp/tube1\` en lecture, puis \`/tmp/tube\` en écriture.

1. Que se passe-t-il quand on les lance ? Pourquoi ?
2. Comment corriger ?
3. Pourquoi utiliser deux tubes, et pas un seul ouvert en \`O_RDWR\` des deux côtés ?`,
        answer: `**1.** Les deux programmes restent **bloqués** sur leur premier \`open\`. Alice attend que quelqu'un ouvre \`/tmp/tube\` en écriture, mais Bob ne le fera qu'après son premier \`open\`, qui attend un écrivain sur \`/tmp/tube1\`… c'est-à-dire Alice.

**2.** Ouvrir les tubes **dans le même ordre** des deux côtés : Bob ouvre d'abord \`/tmp/tube\` en écriture, puis \`/tmp/tube1\` en lecture.

**3.** Avec un seul tube, celui qui écrit peut **relire son propre message** : tout dépend de qui lit en premier, donc de l'ordonnancement.`,
        rubric: ['Blocage : chacun attend dans son premier `open` que l\'autre ouvre le même tube', 'Ouvrir les deux tubes dans le même ordre', 'Avec un seul tube, on peut lire son propre message'] },
      { id: 'q9', num: '9', pts: 2, kind: 'code', mode: 'program', skills: ['fifo.nonblock'],
        q: `Complète ce programme : on a **5 secondes** pour taper son nom.

- Dès que quelque chose a été tapé, le programme affiche \`Bonjour Alice\` (avec le bon nom) et se termine.
- Sinon, il affiche \`Trop tard\` au bout de 5 secondes.`,
        starter: HF + String.raw`
int main()
{
    char nom[128];
    printf("Ton nom ? (5 secondes)\n");

    /* à compléter : le clavier ne doit plus bloquer */


    for (int i = 0; i < 5; i++)
    {
        /* à compléter */


        sleep(1);
    }
    printf("Trop tard\n");
    return 0;
}
`,
        tests: [
          { name: 'on tape Alice au bout de 2,5 secondes', w: 1, stdinOpen: true, at: [[2.5, type(0, 'Alice\n')]], want: '`Ton nom ? (5 secondes)` puis `Bonjour Alice`', check: (r) => { const s = net(r.stdout).trim(); return s === 'Ton nom ? (5 secondes)\nBonjour Alice' || (/Trop tard/.test(s) ? 'Le programme affiche « Trop tard » alors que le nom a été tapé.' : 'Ce n\'est pas l\'affichage attendu.'); } },
          { name: 'on ne tape rien', w: 0.5, stdinOpen: true, out: 'Ton nom ? (5 secondes)\nTrop tard\n' }
        ],
        crit: [{ re: 'fcntl\\s*\\([\\s\\S]*O_NONBLOCK', w: 0.5, alone: true, label: 'Le clavier est rendu non bloquant avec `fcntl`' }],
        solution: HF + String.raw`
int main()
{
    char nom[128];
    printf("Ton nom ? (5 secondes)\n");

    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);

    for (int i = 0; i < 5; i++)
    {
        int taille = read(STDIN_FILENO, nom, 127);
        if (taille > 0)
        {
            nom[taille] = '\0';
            printf("Bonjour %s", nom);
            return 0;
        }
        sleep(1);
    }
    printf("Trop tard\n");
    return 0;
}
`,
        solExpl: '`read` renvoie maintenant -1 quand rien n\'a été tapé : tout se joue sur `if (taille > 0)`. Le nom contient déjà le retour à la ligne tapé par l\'utilisateur, mais pas de `\\0` : on l\'ajoute avant `printf`.' }
    ] }
  ]
};

/* ==================================================================================================
   Sujet 2 : un petit shell
   ================================================================================================== */
const PROTO_SHELL = { lancer: 'int lancer(char *args[]);' };
const argsMain = (list) => `int main()\n{\n${list.map((a, i) => `    char *args${i + 1}[] = {${a.map((x) => JSON.stringify(x)).join(', ')}, NULL};\n    printf("resultat : %d\\n", lancer(args${i + 1}));\n`).join('')}    return 0;\n}\n`;
const SUJET2 = {
  id: 'shell', title: 'Sujet 2 : construire un petit shell', duration: 90, source: 'inventé',
  summary: 'Lecture de code, puis un interpréteur de commandes construit pas à pas (fork, exec, wait), une limite de temps avec les signaux, et des tubes entre plusieurs fils.',
  consignes: ENTETES,
  protos: PROTO_SHELL,
  parts: [
    { title: 'Partie 1 : lire et comprendre', questions: [
      { id: 'q1', num: '1', pts: 2, kind: 'text', skills: ['fork.copy', 'fork.ret', 'wait.wait'],
        q: `Qu'affiche ce programme, exactement et dans l'ordre ? Explique d'où vient chaque valeur, et pourquoi l'ordre est toujours le même.

\`\`\`c
int main()
{
    int x = 10;
    if (fork() == 0)
    {
        x = x * 2;
        if (fork() == 0)
        {
            x = x + 1;
            printf("A : %d\\n", x);
            return 0;
        }
        wait(NULL);
        printf("B : %d\\n", x);
        return 0;
    }
    wait(NULL);
    printf("C : %d\\n", x);
    return 0;
}
\`\`\``,
        answer: `\`\`\`text
A : 21
B : 20
C : 10
\`\`\`

Chaque \`fork\` **copie** la mémoire : chaque processus a son propre \`x\`.

- Le fils double sa copie : 20. Le petit-fils naît avec 20 et passe la sienne à 21 : **A : 21**.
- Le fils n'est pas touché par ce \`+ 1\` : **B : 20**.
- Le père n'est touché par rien : **C : 10**.

L'ordre est fixé par les \`wait\` : le fils attend le petit-fils avant d'afficher, et le père attend le fils.`,
        rubric: ['Les trois valeurs : A 21, B 20, C 10', 'L\'ordre : A, puis B, puis C', 'Chaque processus a sa **copie** de `x`, faite au moment du `fork`', 'Les `wait` obligent chaque père à afficher après son fils'] },
      { id: 'q2', num: '2', pts: 1.5, kind: 'text', skills: ['wait.zombie', 'proc.shell', 'sig.basics'],
        q: `Voici ce qu'affiche \`ps\` à un moment donné :

\`\`\`text
  PID  PPID STAT COMMAND
 4100  3900 S    ./main
 4101  4100 Z    [main] <defunct>
 4102     1 S    ./autre
\`\`\`

1. Dans quel état est 4101 ? Qu'est-ce qui a été oublié, et dans quel processus ?
2. Que s'est-il passé pour 4102 ?
3. On tape \`kill -SIGKILL 4101\`, et rien ne change. Pourquoi ? Que faut-il faire pour que 4101 disparaisse ?`,
        answer: `**1.** C'est un **zombie** (\`Z\`) : il est terminé, mais son père, 4100, n'a pas fait \`wait\`. Le système garde donc sa fiche.

**2.** C'est un **orphelin** : son père s'est terminé avant lui, et il a été adopté par le processus 1.

**3.** On ne peut pas tuer un processus déjà mort. Il faut que son père fasse \`wait\`, ou que le père se termine (\`kill 4100\`) : 4101 est alors adopté par le processus 1, qui, lui, fait \`wait\`.`,
        rubric: ['4101 est un zombie : son père 4100 n\'a pas fait `wait`', '4102 est un orphelin, adopté par le processus 1', 'Il est déjà mort : c\'est le père qui doit faire `wait`, ou se terminer'] }
    ] },
    { title: 'Partie 2 : le shell', intro: 'On construit un petit interpréteur de commandes. Chaque question peut utiliser la fonction des précédentes, même si tu ne l\'as pas écrite.', prelude: HS + '#include <string.h>\n', questions: [
      { id: 'q3', num: '3', pts: 3, kind: 'code', mode: 'functions', defs: ['lancer'], skills: ['exec.family', 'exec.err', 'wait.status', 'sig.status'],
        q: `Écris la fonction

\`\`\`c
int lancer(char *args[]);
\`\`\`

qui exécute **dans un fils** le programme \`args[0]\` avec les arguments du tableau \`args\` (il se termine par \`NULL\`), attend sa fin, et renvoie :

- le **code de retour** du programme s'il s'est terminé normalement ;
- **127** s'il n'existe pas (et l'erreur est affichée) ;
- **-1** s'il a été tué par un signal.

Exemple d'utilisation : \`char *args[] = {"ls", "-l", NULL}; int code = lancer(args);\``,
        starter: 'int lancer(char *args[])\n{\n\n}\n',
        tests: [
          { name: 'echo, puis false', w: 1, main: argsMain([['echo', 'un', 'deux'], ['false']]), out: 'un deux\nresultat : 0\nresultat : 1\n' },
          { name: 'un programme qui n\'existe pas', w: 1, main: argsMain([['nexistepas'], ['true']]), out: 'resultat : 127\nresultat : 0\n' },
          { name: 'un programme tué par un signal', w: 1, main: argsMain([['sleep', '50']]), at: [[1, toSon('SIGKILL')]], out: 'resultat : -1\n' }
        ],
        solution: String.raw`int lancer(char *args[])
{
    if (fork() == 0)
    {
        execvp(args[0], args);
        perror(args[0]);
        exit(127);
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        return WEXITSTATUS(ret);
    return -1;
}
`,
        solExpl: '`execvp`, parce que les arguments sont dans un tableau. `args[0]` est à la fois le programme à chercher et le fameux premier argument « fantôme ». Sans le `exit(127)`, le fils sortirait de la fonction et continuerait le programme en double.' },
      { id: 'q4', num: '4', pts: 3, kind: 'code', mode: 'functions', defs: ['main'], deps: ['q3'], skills: ['exec.args', 'exec.family'],
        q: `Écris la fonction \`main\` du shell. Elle lit des commandes d'**un seul mot** au clavier (avec \`scanf\`) et les exécute avec \`lancer\`, l'une après l'autre. Quand une commande renvoie autre chose que 0, elle affiche \`Code N\`.

Le shell s'arrête quand on tape \`quit\`, ou quand il n'y a plus rien à lire.`,
        starter: 'int main()\n{\n\n}\n',
        tests: [
          { name: 'whoami, false, quit', w: 1.5, stdin: 'whoami\nfalse\nquit\npwd\n', main: '', out: 'etudiant\nCode 1\n' },
          { name: 'une commande inconnue', w: 0.75, stdin: 'inconnue\ntrue\nquit\n', main: '', out: 'Code 127\n' },
          { name: 'fin de l\'entrée (Ctrl+D) sans quit', w: 0.75, stdin: 'true\nwhoami\n', main: '', out: 'etudiant\n' }
        ],
        solution: String.raw`int main()
{
    char mot[100];
    while (scanf("%s", mot) == 1 && strcmp(mot, "quit") != 0)
    {
        char *args[] = {mot, NULL};
        int code = lancer(args);
        if (code != 0)
            printf("Code %d\n", code);
    }
    return 0;
}
`,
        solExpl: 'Le tableau d\'arguments d\'une commande sans option a deux cases : le nom, puis `NULL`. `scanf` renvoie le nombre de valeurs lues : 1 tant qu\'il y a un mot. Les chaînes se comparent avec `strcmp`, jamais avec `==`.' },
      { id: 'q5', num: '5', pts: 1, kind: 'text', skills: ['fork.copy', 'exec.family'],
        q: 'On voudrait que notre shell comprenne `cd /tmp`. Exécuter `cd` dans un fils ne changerait rien pour le shell. Pourquoi ?',
        answer: 'Le fils est une **copie** du shell : il a son propre répertoire courant, comme il a sa propre mémoire. S\'il en change, seul le fils est concerné, et il se termine juste après. Le shell doit donc changer de répertoire **lui-même**, sans `fork` (avec la fonction `chdir`). C\'est pour ça que `cd` est une commande interne du shell, et pas un programme.',
        rubric: ['Le fils est une copie : ce qu\'il modifie (ici son répertoire courant) ne change rien pour le père', 'Il faut que le shell le fasse lui-même, sans `fork`'] }
    ] },
    { title: 'Partie 3 : limiter la durée d\'une commande', questions: [
      { id: 'q6', num: '6', pts: 3.5, kind: 'code', mode: 'program', skills: ['wait.waitpid', 'sig.basics', 'exec.args'],
        q: `Écris un programme qui exécute une commande, mais pas plus longtemps qu'une durée donnée en secondes. Exemple : \`./main 3 sleep 10\` exécute \`sleep 10\` pendant 3 secondes au plus.

- Si la commande se termine à temps, le père affiche \`Terminee a temps\`, sans attendre la fin du délai (à une seconde près).
- Sinon, il la tue avec \`SIGKILL\` et affiche \`Trop long, arretee\`.

Rappel : \`waitpid(fils, NULL, WNOHANG)\` ne bloque pas ; elle renvoie 0 tant que le fils n'est pas terminé.`,
        starter: HS + '\n',
        tests: [
          { name: './main 3 sleep 10', w: 1.25, args: ['3', 'sleep', '10'], out: 'Trop long, arretee\n', check: (r) => (r.clock < 6e6 ? true : 'Le programme aurait dû s\'arrêter au bout de 3 secondes.') },
          { name: './main 8 sleep 2', w: 1, args: ['8', 'sleep', '2'], out: 'Terminee a temps\n', check: (r) => (r.clock < 5e6 ? true : 'Le père attend la fin du délai alors que la commande est terminée.') },
          { name: './main 4 echo Salut', w: 0.5, args: ['4', 'echo', 'Salut'], out: 'Salut\nTerminee a temps\n' }
        ],
        crit: [
          { re: 'execvp\\s*\\(\\s*argv\\s*\\[\\s*2\\s*\\]\\s*,\\s*(argv\\s*\\+\\s*2|&\\s*argv\\s*\\[\\s*2)', w: 0.4, alone: true, label: '`execvp(argv[2], argv+2)`' },
          { re: 'kill\\s*\\(\\s*\\w+\\s*,\\s*(SIGKILL|9)[\\s\\S]*wait', w: 0.35, alone: true, label: 'Après le `kill`, le père attend quand même son fils' }
        ],
        solution: HS + String.raw`
int main(int argc, char *argv[])
{
    if (argc < 3)
        return 1;
    int duree = atoi(argv[1]);
    pid_t fils = fork();
    if (fils == 0)
    {
        execvp(argv[2], argv+2);
        perror(argv[2]);
        exit(127);
    }
    for (int i = 0; i < duree; i++)
    {
        sleep(1);
        if (waitpid(fils, NULL, WNOHANG) == fils)
        {
            printf("Terminee a temps\n");
            return 0;
        }
    }
    kill(fils, SIGKILL);
    waitpid(fils, NULL, 0);
    printf("Trop long, arretee\n");
    return 0;
}
`,
        solExpl: 'La commande commence à `argv[2]`, donc le tableau à donner à `execvp` est `argv+2`. Même après l\'avoir tué, il faut attendre le fils, sinon il reste zombie. Autre solution : `alarm(duree)`, et une routine sur `SIGALRM` qui tue le fils.' }
    ] },
    { title: 'Partie 4 : tubes', questions: [
      { id: 'q7', num: '7', pts: 3.5, kind: 'code', mode: 'program', skills: ['pipe.basics', 'pipe.close', 'fork.loop', 'wait.wait'],
        q: `On cherche le plus grand élément d'un tableau à deux. Complète le programme : le père crée **deux fils**, chacun cherche le maximum de **sa moitié** et l'envoie au père par un tube. Le père affiche le maximum du tableau :

\`\`\`text
Maximum : 97
\`\`\`

Un entier \`n\` s'envoie directement, sans le transformer en texte : \`write(fd[1], &n, sizeof(int));\``,
        starter: HP + String.raw`
int main()
{
    int tab[10] = {12, 45, 7, 23, 56, 97, 3, 31, 88, 64};

    return 0;
}
`,
        tests: [{ name: 'deux fils', w: 2.25, out: 'Maximum : 97\n', check: (r) => {
          if (nForks(r) !== 2) return `Il faut 2 fils ; ton programme en crée ${nForks(r)}.`;
          return true; } }],
        crit: [
          { re: '\\bpipe\\s*\\([\\s\\S]*fork', w: 0.4, alone: true, label: 'Le tube est créé avant les `fork`' },
          { re: 'write\\s*\\([^;]*&', w: 0.4, alone: true, label: 'Chaque fils envoie un `int` : `write(fd[1], &max, sizeof(int))`' },
          { re: '\\bread\\s*\\(', w: 0.45, alone: true, label: 'Le père lit les résultats dans le tube avec `read`' }
        ],
        solution: HP + String.raw`
int main()
{
    int tab[10] = {12, 45, 7, 23, 56, 97, 3, 31, 88, 64};
    int fd[2];
    pipe(fd);
    for (int f = 0; f < 2; f++)
    {
        if (fork() == 0)
        {
            close(fd[0]);
            int max = tab[f * 5];
            for (int i = f * 5; i < f * 5 + 5; i++)
                if (tab[i] > max)
                    max = tab[i];
            write(fd[1], &max, sizeof(int));
            close(fd[1]);
            return 0;
        }
    }
    close(fd[1]);

    int a, b;
    read(fd[0], &a, sizeof(int));
    read(fd[0], &b, sizeof(int));
    close(fd[0]);
    wait(NULL);
    wait(NULL);

    if (b > a)
        a = b;
    printf("Maximum : %d\n", a);
    return 0;
}
`,
        solExpl: 'Un seul tube suffit : peu importe qui répond en premier. Le fils numéro `f` traite les cases de `f * 5` à `f * 5 + 4`. On ne pouvait pas compter sur le code de retour dans tous les cas : il est limité à 255.' },
      { id: 'q8', num: '8', pts: 2.5, kind: 'code', mode: 'program', skills: ['pipe.close', 'pipe.basics'],
        q: 'Ce programme devrait afficher `7 caracteres recus`, mais il reste **bloqué** pour toujours. Corrige-le.',
        starter: HP + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        char c;
        int n = 0;
        while (read(fd[0], &c, 1) > 0)
            n++;
        printf("%d caracteres recus\n", n);
        return 0;
    }
    char *message = "Systeme";
    write(fd[1], message, strlen(message));
    wait(NULL);
    return 0;
}
`,
        tests: [{ name: 'le programme se termine', w: 1, out: '7 caracteres recus\n', check: forks(1) }],
        crit: [
          { re: 'write\\s*\\([\\s\\S]*close\\s*\\(\\s*fd\\s*\\[\\s*1\\s*\\]\\s*\\)[\\s\\S]*wait', w: 0.75, alone: true, label: 'Le père ferme `fd[1]` après son `write`, et avant le `wait`' },
          { re: 'fork[\\s\\S]*close\\s*\\(\\s*fd\\s*\\[\\s*1\\s*\\]\\s*\\)[\\s\\S]*read', w: 0.75, alone: true, label: 'Le fils ferme `fd[1]` avant de lire' }
        ],
        solution: HP + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        char c;
        int n = 0;
        while (read(fd[0], &c, 1) > 0)
            n++;
        printf("%d caracteres recus\n", n);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    char *message = "Systeme";
    write(fd[1], message, strlen(message));
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
        solExpl: '`read` ne renvoie 0 que lorsqu\'il n\'y a **plus aucun écrivain**. Ici il en restait deux : le père (à fermer après le `write`, et **avant** le `wait`) et… le fils lui-même, qui a hérité de `fd[1]`. Il faut les deux `close`.' }
    ] }
  ]
};

/* ==================================================================================================
   Sujet 3 : le TD et le reste du cours
   ================================================================================================== */
const CLIENT = HF + String.raw`
int main()
{
    int fd = open("/tmp/question", O_WRONLY);
    int fd1 = open("/tmp/reponse", O_RDONLY);
    int n, carre;
    while (scanf("%d", &n) == 1)
    {
        write(fd, &n, sizeof(int));
        read(fd1, &carre, sizeof(int));
        printf("%d au carre = %d\n", n, carre);
    }
    close(fd);
    close(fd1);
    return 0;
}
`;
const HM = '#include <sys/mman.h>\n#include <semaphore.h>\n#include <sys/wait.h>\n#include <unistd.h>\n#include <stdio.h>\n';
const SUJET3 = {
  id: 'cours', title: 'Sujet 3 : TD et reste du cours', duration: 90, source: 'inventé',
  summary: 'La moitié sur le TD (exec, SIGCHLD, tubes nommés), l\'autre sur ce qui n\'a été vu qu\'en cours : ordonnancement, mémoire partagée, sémaphores, threads, choix du bon outil de communication.',
  consignes: ENTETES,
  parts: [
    { title: 'Partie 1 : processus, signaux, tubes', questions: [
      { id: 'q1', num: '1', pts: 1.5, kind: 'text', skills: ['exec.family', 'wait.wait'],
        q: `\`\`\`c
int main()
{
    printf("Debut\\n");
    execlp("echo", "", "Milieu", NULL);
    printf("Fin\\n");
    return 0;
}
\`\`\`

1. Qu'affiche ce programme ? Pourquoi ?
2. Dans quel cas \`Fin\` s'afficherait-il ?
3. Que faut-il ajouter pour voir les trois lignes, dans l'ordre ?`,
        answer: `**1.** \`Debut\`, puis \`Milieu\`. \`execlp\` **remplace** le programme du processus par \`echo\` : le \`printf("Fin\\n")\` n'existe plus.

**2.** Seulement si \`execlp\` échoue (programme introuvable, par exemple) : alors le programme d'origine continue.

**3.** Exécuter \`echo\` dans un **fils**, et l'attendre :

\`\`\`c
if (fork() == 0)
{
    execlp("echo", "", "Milieu", NULL);
    perror("echo");
    exit(1);
}
wait(NULL);
printf("Fin\\n");
\`\`\``,
        rubric: ['`Debut` puis `Milieu` : `exec` remplace le programme, la suite n\'est jamais exécutée', '`Fin` s\'affiche seulement si `execlp` échoue', 'Un `fork` avant le `exec` (dans le fils), et un `wait` dans le père'] },
      { id: 'q2', num: '2', pts: 3, kind: 'code', mode: 'program', skills: ['sig.chld', 'sig.action', 'wait.status'],
        q: `Écris un programme où :

- un fils dort **3 secondes**, puis se termine avec le code **7** ;
- pendant ce temps, le père affiche \`Je travaille\` toutes les secondes, **6 fois** en tout ;
- dès que le fils meurt, le père affiche \`Fils termine, code 7\` grâce au signal \`SIGCHLD\`, puis il reprend son travail.

Le fils ne doit pas rester zombie.`,
        starter: HS + '\n',
        tests: [{ name: 'le père travaille et surveille', w: 1.75, want: 'Six lignes `Je travaille`, et `Fils termine, code 7` au milieu (vers la troisième seconde)', check: (r) => {
          const l = r.stdout.trim().split('\n').map((x) => x.trim());
          const t = l.filter((x) => x === 'Je travaille').length, i = l.indexOf('Fils termine, code 7');
          if (t !== 6) return `« Je travaille » doit s'afficher 6 fois, et pas ${t}.`;
          if (i < 0) return 'Il manque la ligne « Fils termine, code 7 ».';
          if (l.length !== 7) return 'Il y a des lignes en trop.';
          return (i >= 2 && i <= 5) || 'Le message doit apparaître dès la mort du fils (vers la troisième seconde), pas au début ni à la fin.'; } }],
        crit: [
          { re: 'sigaction\\s*\\(\\s*SIGCHLD', w: 0.5, alone: true, label: '`sigaction` sur `SIGCHLD`, dans le père' },
          { re: 'void\\s+\\w+\\s*\\(\\s*int[^)]*\\)\\s*\\{[^}]*wait', w: 0.5, alone: true, label: 'La routine fait le `wait`' },
          { re: 'WEXITSTATUS\\s*\\(', w: 0.25, alone: true, label: 'Le code est lu avec `WEXITSTATUS`' }
        ],
        solution: HS + String.raw`
void routine(int code)
{
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        printf("Fils termine, code %d\n", WEXITSTATUS(ret));
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGCHLD, &sig, NULL);

    if (fork() == 0)
    {
        sleep(3);
        exit(7);
    }
    for (int i = 0; i < 6; i++)
    {
        printf("Je travaille\n");
        sleep(1);
    }
    return 0;
}
`,
        solExpl: 'La routine est installée avant le `fork` : même si le fils mourait tout de suite, on ne le raterait pas. Le `wait` ne bloque jamais ici, puisque `SIGCHLD` annonce qu\'un fils vient de se terminer. Au passage, le signal interrompt le `sleep(1)` en cours.' },
      { id: 'q3', num: '3', pts: 3.5, kind: 'code', mode: 'program', skills: ['fifo.basics', 'fifo.chat', 'pipe.close'],
        q: `Le programme \`client.c\` est donné. Il lit des nombres au clavier et demande leur carré à un serveur :

\`\`\`c
int main()
{
    int fd = open("/tmp/question", O_WRONLY);
    int fd1 = open("/tmp/reponse", O_RDONLY);
    int n, carre;
    while (scanf("%d", &n) == 1)
    {
        write(fd, &n, sizeof(int));
        read(fd1, &carre, sizeof(int));
        printf("%d au carre = %d\\n", n, carre);
    }
    close(fd);
    close(fd1);
    return 0;
}
\`\`\`

Écris \`serveur.c\`, qu'on lance **avant** le client :

- il crée les deux tubes nommés ;
- il répond à chaque nombre reçu par son carré ;
- quand le client est parti, il affiche le nombre de réponses envoyées (\`2 calculs faits\`), supprime les deux tubes avec \`unlink\`, et se termine.`,
        starter: HF + '\n',
        tests: [
          { name: 'le client demande 3 puis 12', w: 2, peers: [{ name: './client', src: CLIENT, stdin: '3\n12\n', delay: 1 }], out: '2 calculs faits\n', want: 'Chez le client : `3 au carre = 9` et `12 au carre = 144`', check: (r) => { const t = r.peers[0].text.trim(); return t === '3 au carre = 9\n12 au carre = 144' || 'Le client n\'a pas reçu les bonnes réponses.'; } },
          { name: 'les tubes sont supprimés', w: 0.5, peers: [{ name: './client', src: CLIENT, stdin: '5\n', delay: 1 }], out: '1 calculs faits\n', check: (r) => (!r.files.get('/tmp/question') && !r.files.get('/tmp/reponse')) || 'Les tubes existent encore : il manque unlink.' }
        ],
        crit: [
          { re: '(mkfifo\\s*\\([\\s\\S]*){2}open', w: 0.5, alone: true, label: 'Les deux `mkfifo`, avant les `open`' },
          { re: 'open\\s*\\(\\s*"/tmp/question"\\s*,\\s*O_RDONLY[\\s\\S]*open\\s*\\(\\s*"/tmp/reponse"\\s*,\\s*O_WRONLY', w: 0.5, alone: true, label: 'Les tubes sont ouverts dans le même ordre que le client, avec les bons modes' }
        ],
        solution: HF + String.raw`
int main()
{
    mkfifo("/tmp/question", 0644);
    mkfifo("/tmp/reponse", 0644);
    int fd = open("/tmp/question", O_RDONLY);
    int fd1 = open("/tmp/reponse", O_WRONLY);

    int n;
    int calculs = 0;
    while (read(fd, &n, sizeof(int)) > 0)
    {
        int carre = n * n;
        write(fd1, &carre, sizeof(int));
        calculs++;
    }
    printf("%d calculs faits\n", calculs);

    close(fd);
    close(fd1);
    unlink("/tmp/question");
    unlink("/tmp/reponse");
    return 0;
}
`,
        solExpl: 'L\'ordre des `open` doit être celui du client : d\'abord `question`, puis `reponse`. `read` renvoie 0 quand le client ferme son tube : c\'est la fin du service.' }
    ] },
    { title: 'Partie 2 : ordonnancement', questions: [
      { id: 'q4', num: '4', pts: 3, kind: 'text', skills: ['ordo.np', 'ordo.p'],
        q: `Quatre processus arrivent sur un processeur :

| Processus | Arrivée | Durée |
|---|---|---|
| P1 | 0 | 6 |
| P2 | 1 | 3 |
| P3 | 3 | 1 |
| P4 | 5 | 2 |

Pour chacun des trois algorithmes suivants, donne l'ordre d'exécution (qui a le processeur, de quand à quand) et le **temps d'attente moyen**. Dessine d'abord les diagrammes de Gantt sur une feuille.

1. FCFS
2. SRT
3. Tourniquet, avec un quantum de 2`,
        answer: `Temps d'attente = date de fin − date d'arrivée − durée.

**1. FCFS** : attente moyenne **4**.

\`\`\`text
        0  1  2  3  4  5  6  7  8  9 10 11
P1      ■  ■  ■  ■  ■  ■  ·  ·  ·  ·  ·  ·
P2      ·  ·  ·  ·  ·  ·  ■  ■  ■  ·  ·  ·
P3      ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ·  ·
P4      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ■
\`\`\`

Attentes : 0, 5, 6, 5.

**2. SRT** : attente moyenne **1,75**.

\`\`\`text
        0  1  2  3  4  5  6  7  8  9 10 11
P1      ■  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■  ■
P2      ·  ■  ■  ■  ·  ·  ·  ·  ·  ·  ·  ·
P3      ·  ·  ·  ·  ■  ·  ·  ·  ·  ·  ·  ·
P4      ·  ·  ·  ·  ·  ■  ■  ·  ·  ·  ·  ·
\`\`\`

Attentes : 6, 0, 1, 0. À t = 1, P2 (3) est plus court que ce qui reste à P1 (5) : il le préempte. À t = 3, P3 dure 1, mais il ne reste aussi que 1 à P2 : il garde le processeur.

**3. Tourniquet, quantum 2** : attente moyenne **4**.

\`\`\`text
        0  1  2  3  4  5  6  7  8  9 10 11
P1      ■  ■  ·  ·  ■  ■  ·  ·  ·  ·  ■  ■
P2      ·  ·  ■  ■  ·  ·  ·  ■  ·  ·  ·  ·
P3      ·  ·  ·  ·  ·  ·  ■  ·  ·  ·  ·  ·
P4      ·  ·  ·  ·  ·  ·  ·  ·  ■  ■  ·  ·
\`\`\`

Attentes : 6, 4, 3, 3. À t = 4, la file contient P1, P3, P2.`,
        rubric: ['FCFS : P1, P2, P3, P4 dans l\'ordre d\'arrivée', 'FCFS : attente moyenne de 4', 'SRT : P1 est préempté par P2 à t = 1, puis P3, P4, et P1 finit', 'SRT : attente moyenne de 1,75', 'Tourniquet : P1, P2, P1, P3, P2, P4, P1', 'Tourniquet : attente moyenne de 4'] }
    ] },
    { title: 'Partie 3 : mémoire partagée, synchronisation, threads', questions: [
      { id: 'q5', num: '5', pts: 3, kind: 'code', mode: 'program', skills: ['shm.anon', 'sync.sem', 'sync.race'],
        q: `Ce programme affiche \`total = 0\`, alors que les deux fils ajoutent chacun 300. Modifie-le pour qu'il affiche **toujours** \`total = 600\`.

Rappels : \`mmap(NULL, taille, PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0)\` et \`sem_init(sem, 1, valeur)\`.`,
        starter: HM + String.raw`
int main()
{
    int total = 0;
    for (int i = 0; i < 2; i++)
    {
        if (fork() == 0)
        {
            for (int n = 0; n < 300; n++)
                total = total + 1;
            return 0;
        }
    }
    wait(NULL);
    wait(NULL);
    printf("total = %d\n", total);
    return 0;
}
`,
        tests: [
          { name: 'première exécution', w: 0.75, out: 'total = 600\n', check: forks(2) },
          { name: 'dix autres exécutions, pour attraper la concurrence', w: 1, seed: 3, out: 'total = 600\n' }
        ],
        crit: [
          { re: 'int\\s*\\*\\s*\\w+\\s*=\\s*(\\(\\s*int\\s*\\*\\s*\\)\\s*)?mmap\\s*\\([\\s\\S]*fork', w: 0.75, alone: true, label: 'Le total est dans une mémoire partagée (`mmap`), créée **avant** le `fork`' },
          { re: 'sem_wait\\s*\\([\\s\\S]*sem_post\\s*\\(', w: 0.5, alone: true, label: 'L\'addition est protégée par `sem_wait` / `sem_post`' }
        ],
        solution: HM + String.raw`
int main()
{
    int *total = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_t *sem = mmap(NULL, sizeof(sem_t), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    *total = 0;
    sem_init(sem, 1, 1);
    for (int i = 0; i < 2; i++)
    {
        if (fork() == 0)
        {
            for (int n = 0; n < 300; n++)
            {
                sem_wait(sem);
                *total = *total + 1;
                sem_post(sem);
            }
            return 0;
        }
    }
    wait(NULL);
    wait(NULL);
    printf("total = %d\n", *total);
    sem_destroy(sem);
    return 0;
}
`,
        solExpl: 'Deux problèmes, pas un seul. D\'abord, `total` est copié par le `fork` : il faut une mémoire partagée. Ensuite, deux processus qui font `*total = *total + 1` en même temps peuvent perdre des additions : il faut un sémaphore, lui aussi en mémoire partagée.' },
      { id: 'q6', num: '6', pts: 1.5, kind: 'text', skills: ['sync.dead', 'sync.sem'],
        q: `Deux processus utilisent deux sémaphores partagés, \`a\` et \`b\`, initialisés à 1.

\`\`\`text
Processus 1             Processus 2
sem_wait(a);            sem_wait(b);
sem_wait(b);            sem_wait(a);
/* travail */           /* travail */
sem_post(b);            sem_post(a);
sem_post(a);            sem_post(b);
\`\`\`

1. Donne un déroulement où les deux processus se bloquent pour toujours. Comment s'appelle cette situation ?
2. Le programme se bloque-t-il à chaque exécution ?
3. Que faut-il changer ?`,
        answer: `**1.** Un **interblocage** : le processus 1 prend \`a\`. Le processus 2 prend \`b\`. Le processus 1 attend \`b\`, le processus 2 attend \`a\` : chacun attend ce que l'autre garde.

**2.** Non : si l'un des deux a le temps de prendre \`a\` **et** \`b\` avant que l'autre commence, tout se passe bien. Cela dépend de l'ordonnancement, c'est ce qui rend ce bug difficile à trouver.

**3.** Prendre les sémaphores **dans le même ordre** partout : \`sem_wait(a)\` puis \`sem_wait(b)\` dans les deux processus.`,
        rubric: ['Le déroulement : 1 prend `a`, 2 prend `b`, puis chacun attend l\'autre. C\'est un interblocage', 'Non, cela dépend de l\'ordre d\'exécution', 'Prendre les sémaphores dans le même ordre des deux côtés'] },
      { id: 'q7', num: '7', pts: 2.5, kind: 'code', mode: 'program', skills: ['thr.basics', 'thr.vs'],
        q: `Calcule la somme des entiers de 1 à 100 avec **deux threads** : le premier additionne les entiers de 1 à 50, le second ceux de 51 à 100. La fonction principale affiche le résultat :

\`\`\`text
Somme : 5050
\`\`\`

Complète le programme.`,
        starter: '#include <pthread.h>\n#include <stdio.h>\n' + String.raw`
typedef struct
{
    int debut;
    int fin;
    int somme;
} args_t;

void *additionner(void *args)
{

}

int main()
{
    args_t a = {1, 50, 0};
    args_t b = {51, 100, 0};

    return 0;
}
`,
        tests: [{ name: 'deux threads', w: 1.5, out: 'Somme : 5050\n', check: (r) => { const n = r.kevents.filter((e) => e.type === 'thread').length; return n === 2 || `Il faut 2 threads ; ton programme en crée ${n}.`; } }],
        crit: [
          { re: '(pthread_create\\s*\\([\\s\\S]*){2}pthread_join', w: 0.5, alone: true, label: 'Les deux threads sont lancés avant le premier `pthread_join` (sinon ils ne travaillent pas en même temps)' },
          { re: '(pthread_join\\s*\\([\\s\\S]*){2}printf|for[\\s\\S]*pthread_join[\\s\\S]*printf', w: 0.5, alone: true, label: 'On attend les deux threads avant d\'afficher' }
        ],
        solution: '#include <pthread.h>\n#include <stdio.h>\n' + String.raw`
typedef struct
{
    int debut;
    int fin;
    int somme;
} args_t;

void *additionner(void *args)
{
    args_t *val = args;
    for (int i = val->debut; i <= val->fin; i++)
        val->somme = val->somme + i;
    return NULL;
}

int main()
{
    args_t a = {1, 50, 0};
    args_t b = {51, 100, 0};
    pthread_t t1, t2;
    pthread_create(&t1, NULL, additionner, &a);
    pthread_create(&t2, NULL, additionner, &b);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("Somme : %d\n", a.somme + b.somme);
    return 0;
}
`,
        solExpl: 'Pas besoin de mutex : chaque thread n\'écrit que dans sa propre structure, et la fonction principale ne lit les sommes qu\'après les deux `pthread_join`.' },
      { id: 'q8', num: '8', pts: 2, kind: 'text', skills: ['mq.api', 'shm.anon', 'pipe.basics', 'fifo.basics'],
        q: `Pour chaque situation, quel moyen de communication choisis-tu ? Justifie en une phrase.

1. Un père envoie une suite de caractères à son fils.
2. Deux programmes lancés séparément, dans deux terminaux, s'échangent du texte.
3. Plusieurs programmes envoient des messages bien séparés à un autre, et certains sont urgents.
4. Quatre processus modifient sans arrêt le même grand tableau.`,
        answer: `**1.** Un **tube anonyme** (\`pipe\`) : le fils hérite des descripteurs, c'est le plus simple.

**2.** Un **tube nommé** (\`mkfifo\`), ou deux pour discuter dans les deux sens : ces programmes n'ont pas de père commun qui aurait créé un \`pipe\`, il leur faut un nom à ouvrir.

**3.** Une **file de messages** : les messages restent séparés (un tube, lui, est un flux où tout se colle), et chacun a une **priorité**.

**4.** Une **mémoire partagée**, avec un **sémaphore** pour protéger les modifications : pas de copie à chaque échange, mais il faut gérer la concurrence.`,
        rubric: ['Tube anonyme, car les deux processus sont père et fils', 'Tube nommé, car les programmes sont indépendants', 'File de messages : messages séparés, avec des priorités', 'Mémoire partagée **et** un sémaphore pour la concurrence'] }
    ] }
  ]
};

/* ==================================================================================================
   Sujet 4 : modifier, compléter, déboguer
   ================================================================================================== */
const BOB4 = HF + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    int fd1 = open("/tmp/tube1", O_RDONLY);
    char *question = "Comment vas-tu ?";
    write(fd, question, strlen(question)+1);
    char message[128];
    read(fd1, message, 128);
    printf("Alice : %s\n", message);
    close(fd);
    close(fd1);
    return 0;
}
`;
const BOBCHAT = HF + String.raw`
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
        usleep(10000);
    }
}
`;
const chatAlice = (nb) => HF + `
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);

    int fd = open("/tmp/tube", O_RDONLY${nb ? ' | O_NONBLOCK' : ''});
    int fd1 = open("/tmp/tube1", O_WRONLY);
    char *bob = "Bob : ";
${nb ? '    fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);\n' : ''}    while (1)
    {
        char message[128];

        int taille = read(fd, message, sizeof(message));
${nb ? `        if (taille > 0)
        {
            write(STDOUT_FILENO, bob, strlen(bob));
            write(STDOUT_FILENO, message, taille);
        }
` : `        write(STDOUT_FILENO, bob, strlen(bob));
        write(STDOUT_FILENO, message, taille);
`}
        taille = read(STDIN_FILENO, message, sizeof(message));
${nb ? '        if (taille > 0)\n            write(fd1, message, taille);' : '        write(fd1, message, taille);'}
    }
    return 0;
}
`;
const SUJET4 = {
  id: 'debug', title: 'Sujet 4 : modifier, compléter, déboguer', duration: 90, source: 'inventé',
  summary: 'Huit programmes du même genre que ceux du TD, tous donnés : à toi de les corriger, de les compléter ou de les transformer. Rien à réciter, tout à manipuler.',
  consignes: ENTETES + ' Réécris seulement ce qui change : le reste du programme est déjà dans la zone de réponse.',
  parts: [
    { title: 'Partie 1 : processus et exec', questions: [
      { id: 'q1', num: '1', pts: 2.5, kind: 'code', mode: 'program', skills: ['fork.tree', 'fork.loop', 'wait.wait'],
        q: `Ce programme crée trois fils du **même** père. Transforme-le pour créer une **chaîne** : le père (numéro 0) crée le fils 1, qui crée le 2, qui crée le 3.

Chaque processus attend son fils avant d'afficher son message. On doit donc obtenir, toujours dans cet ordre :

\`\`\`text
Processus 3 termine
Processus 2 termine
Processus 1 termine
Processus 0 termine
\`\`\``,
        starter: H + String.raw`
int main()
{
    for (int i = 1; i <= 3; i++)
    {
        if (fork() == 0)
        {
            printf("Processus %d termine\n", i);
            return 0;
        }
    }
    for (int i = 0; i < 3; i++)
        wait(NULL);
    printf("Processus 0 termine\n");
    return 0;
}
`,
        tests: [
          { name: 'les processus forment une chaîne', w: 1.25, clean: false, want: 'Chaque nouveau processus est créé par le précédent', check: (r) => {
            const f = r.kevents.filter((e) => e.type === 'fork');
            if (f.length !== 3) return `Il faut 3 fork en tout ; ton programme en fait ${f.length}.`;
            return f.every((e, i) => i === 0 || e.pid === f[i - 1].child) || 'Les fils ne forment pas une chaîne : chaque processus doit être créé par le précédent.'; } },
          { name: 'les messages, dans l\'ordre', w: 1.25, out: 'Processus 3 termine\nProcessus 2 termine\nProcessus 1 termine\nProcessus 0 termine\n', check: (r) => new Set(r.kevents.filter((e) => e.type === 'fork').map((e) => e.pid)).size === 3 || 'Un même processus a plusieurs fils : ce n\'est pas une chaîne.' }
        ],
        solution: H + String.raw`
int main()
{
    int numero = 0;
    for (int i = 1; i <= 3; i++)
    {
        if (fork() != 0)
            break;
        numero = i;
    }
    wait(NULL);
    printf("Processus %d termine\n", numero);
    return 0;
}
`,
        solExpl: 'Dans une chaîne, c\'est le **père** qui sort de la boucle, et le **fils** qui continue : `if (fork() != 0) break;`. Le dernier fils n\'a pas d\'enfant : son `wait` renvoie -1 tout de suite.' },
      { id: 'q2', num: '2', pts: 2.5, kind: 'code', mode: 'program', skills: ['exec.family', 'exec.err', 'wait.status'],
        q: `\`./main commande argument\` doit exécuter la commande avec **son** argument, puis afficher son code de retour. Exemple : \`./main ls /inexistant\` doit afficher \`Code : 2\`. Si la commande n'existe pas, le code affiché doit être \`127\`.

Ce programme contient **trois erreurs**. Corrige-les.`,
        starter: H + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 3)
        return 0;
    if (fork() == 0)
    {
        execlp(argv[1], argv[2], NULL);
        perror(argv[1]);
    }
    int ret;
    wait(&ret);
    printf("Code : %d\n", ret);
    return 0;
}
`,
        tests: [
          { name: './main echo Bonjour', w: 0.5, args: ['echo', 'Bonjour'], out: 'Bonjour\nCode : 0\n' },
          { name: './main ls /inexistant', w: 0.5, args: ['ls', '/inexistant'], out: 'Code : 2\n' },
          { name: './main nexistepas x', w: 0.5, args: ['nexistepas', 'x'], out: 'Code : 127\n' }
        ],
        crit: [
          { re: 'execlp\\s*\\(\\s*argv\\s*\\[\\s*1\\s*\\]\\s*,\\s*[^,]+,\\s*argv\\s*\\[\\s*2\\s*\\]\\s*,\\s*NULL|execvp\\s*\\(\\s*argv\\s*\\[\\s*1\\s*\\]\\s*,\\s*(argv\\s*\\+\\s*1|&\\s*argv\\s*\\[\\s*1\\s*\\])', w: 0.35, alone: true, label: 'Le premier argument « fantôme » (le nom du programme) avant le vrai argument' },
          { re: 'perror\\s*\\([^;]*;\\s*(exit|return)', w: 0.3, alone: true, label: 'Le fils se termine après le `perror`' },
          { re: 'WEXITSTATUS\\s*\\(', w: 0.35, alone: true, label: 'Le code est extrait avec `WEXITSTATUS`' }
        ],
        solution: H + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 3)
        return 0;
    if (fork() == 0)
    {
        execlp(argv[1], argv[1], argv[2], NULL);
        perror(argv[1]);
        exit(127);
    }
    int ret;
    wait(&ret);
    if (WIFEXITED(ret))
        printf("Code : %d\n", WEXITSTATUS(ret));
    return 0;
}
`,
        solExpl: '`execlp(argv[1], argv[2], NULL)` donne `argv[2]` comme argument **fantôme** : la commande ne le voit pas. Sans `exit`, le fils continuait et affichait lui aussi un code. Et l\'entier rempli par `wait` contient plusieurs informations mélangées (512 pour un code 2) : il faut `WEXITSTATUS`.' }
    ] },
    { title: 'Partie 2 : signaux', questions: [
      { id: 'q3', num: '3', pts: 2.5, kind: 'code', mode: 'program', skills: ['sig.action', 'sig.basics'],
        q: `Complète ce programme : il tourne sans fin, et il faut appuyer **trois fois** sur \`Ctrl+C\` pour l'arrêter. Il affiche, dans l'ordre :

\`\`\`text
Encore 2 fois
Encore 1 fois
Au revoir
\`\`\`

Au troisième \`Ctrl+C\`, il se termine normalement, avec le code 0.`,
        starter: HS + String.raw`
int n = 0;

void routine(int code)
{
    /* à compléter */

}

int main()
{
    /* à compléter */


    while (1)
        sleep(1);
    return 0;
}
`,
        tests: [
          { name: 'trois Ctrl+C', w: 1.25, at: [[1, 'SIGINT'], [2, 'SIGINT'], [3, 'SIGINT']], out: 'Encore 2 fois\nEncore 1 fois\nAu revoir\n', code: 0 },
          { name: 'deux Ctrl+C : il tourne toujours', w: 0.5, at: [[1, 'SIGINT'], [2, 'SIGINT']], until: 5, endless: true, out: 'Encore 2 fois\nEncore 1 fois\n', check: (r) => r.alive.length > 0 || 'Le programme s\'est arrêté trop tôt.' }
        ],
        crit: [
          { re: 'sigaction\\s*\\(\\s*SIGINT', w: 0.5, alone: true, label: '`sigaction` sur `SIGINT`' },
          { re: 'exit\\s*\\(\\s*0\\s*\\)|while\\s*\\(\\s*n\\s*<\\s*3', w: 0.25, alone: true, label: 'Le programme se termine avec le code 0' }
        ],
        solution: HS + String.raw`
int n = 0;

void routine(int code)
{
    n = n + 1;
    if (n == 3)
    {
        printf("Au revoir\n");
        exit(0);
    }
    printf("Encore %d fois\n", 3 - n);
}

int main()
{
    struct sigaction sig = {0};
    sig.sa_handler = routine;
    sigaction(SIGINT, &sig, NULL);
    while (1)
        sleep(1);
    return 0;
}
`,
        solExpl: '`Ctrl+C` envoie `SIGINT`. Le compteur doit être une variable **globale** : une variable locale de la routine recommencerait à zéro à chaque signal.' },
      { id: 'q4', num: '4', pts: 2.5, kind: 'code', mode: 'program', skills: ['sig.basics', 'sig.status', 'wait.wait'],
        q: `Le fils affiche un \`tic\` toutes les 2 secondes. Complète le code du père pour :

- mettre son fils **en pause** au bout de 3 secondes, et afficher \`Pause\` ;
- 5 secondes plus tard, afficher \`Reprise\` et **relancer** son fils ;
- l'attendre, puis afficher \`Fini\`.

\`\`\`text
tic 1
tic 2
Pause
Reprise
tic 3
tic 4
Fini
\`\`\``,
        starter: HS + String.raw`
int main()
{
    pid_t fils = fork();
    if (fils == 0)
    {
        for (int i = 1; i <= 4; i++)
        {
            printf("tic %d\n", i);
            sleep(2);
        }
        return 0;
    }

    /* à compléter */


    return 0;
}
`,
        tests: [{ name: 'pause puis reprise', w: 1.5, out: 'tic 1\ntic 2\nPause\nReprise\ntic 3\ntic 4\nFini\n' }],
        crit: [
          { re: 'kill\\s*\\(\\s*fils\\s*,\\s*SIGSTOP', w: 0.35, alone: true, label: '`kill(fils, SIGSTOP)`' },
          { re: 'kill\\s*\\(\\s*fils\\s*,\\s*SIGCONT', w: 0.35, alone: true, label: '`kill(fils, SIGCONT)`' },
          { re: 'wait(pid)?\\s*\\([\\s\\S]*Fini', w: 0.3, alone: true, label: '`wait` avant `Fini`' }
        ],
        solution: HS + String.raw`
int main()
{
    pid_t fils = fork();
    if (fils == 0)
    {
        for (int i = 1; i <= 4; i++)
        {
            printf("tic %d\n", i);
            sleep(2);
        }
        return 0;
    }

    sleep(3);
    kill(fils, SIGSTOP);
    printf("Pause\n");
    sleep(5);
    printf("Reprise\n");
    kill(fils, SIGCONT);
    wait(NULL);
    printf("Fini\n");
    return 0;
}
`,
        solExpl: '`SIGSTOP` met en pause (il ne peut pas être intercepté), `SIGCONT` relance. `wait(NULL)` n\'est pas débloqué par une pause : il attend la vraie fin du fils.' }
    ] },
    { title: 'Partie 3 : tubes anonymes', questions: [
      { id: 'q5', num: '5', pts: 2.5, kind: 'code', mode: 'program', skills: ['pipe.basics', 'pipe.close'],
        q: `Le père envoie trois mots, et le fils devrait afficher :

\`\`\`text
Recu : un
Recu : deux
Recu : trois
\`\`\`

Mais souvent, seul \`Recu : un\` s'affiche. Trouve pourquoi et corrige le programme, **sans ajouter de \`sleep\`**.`,
        starter: HP + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        char message[128];
        while (read(fd[0], message, 128) > 0)
            printf("Recu : %s\n", message);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    char *mots[] = {"un", "deux", "trois"};
    for (int i = 0; i < 3; i++)
        write(fd[1], mots[i], strlen(mots[i])+1);
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
        tests: [{ name: 'les trois mots', w: 2, out: 'Recu : un\nRecu : deux\nRecu : trois\n', check: forks(1) }],
        crit: [{ re: '\\bu?sleep\\s*\\(', not: true, w: 0.5, label: 'Sans `sleep`' }],
        solution: HP + String.raw`
int main()
{
    int fd[2];
    pipe(fd);
    if (fork() == 0)
    {
        close(fd[1]);
        char message[128];
        while (read(fd[0], message, 128) > 0)
            printf("Recu : %s\n", message);
        close(fd[0]);
        return 0;
    }
    close(fd[0]);
    char *mots[] = {"un", "deux", "trois"};
    for (int i = 0; i < 3; i++)
    {
        char message[128] = "";
        strcpy(message, mots[i]);
        write(fd[1], message, 128);
    }
    close(fd[1]);
    wait(NULL);
    return 0;
}
`,
        solExpl: 'Un tube est un **flux** : il ne garde pas la séparation entre deux `write`. Un seul `read` peut donc recevoir `un\\0deux\\0trois\\0` d\'un coup, et `printf` s\'arrête au premier `\\0`. La solution la plus simple : des messages **tous de la même taille**, des deux côtés. Autre solution : lire caractère par caractère jusqu\'au `\\0`.' },
      { id: 'q6', num: '6', pts: 2.5, kind: 'code', mode: 'program', skills: ['pipe.double', 'pipe.close'],
        q: `Voici le programme du TD : le père envoie une chaîne à son fils. Ajoute un **second tube** pour que le fils réponde en envoyant la **longueur** du message (un \`int\`), et que le père l'affiche :

\`\`\`text
Salut mon fils !
Mon fils a compte 16 caracteres
\`\`\``,
        starter: HP + String.raw`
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
`,
        tests: [{ name: 'message et réponse', w: 1.5, out: 'Salut mon fils !\nMon fils a compte 16 caracteres\n', check: forks(1) }],
        crit: [
          { re: '(\\bpipe\\s*\\([\\s\\S]*){2}fork', w: 0.4, alone: true, label: 'Les deux `pipe` avant le `fork`' },
          { re: 'write\\s*\\(\\s*\\w+\\s*\\[\\s*1\\s*\\]\\s*,\\s*&\\s*\\w+\\s*,\\s*sizeof', w: 0.3, alone: true, label: 'L\'entier est envoyé directement : `write(fd1[1], &n, sizeof(int))`' },
          { re: '(\\bclose\\s*\\([\\s\\S]*){6}', w: 0.3, alone: true, label: 'Les extrémités inutiles des **deux** tubes sont fermées' }
        ],
        solution: HP + String.raw`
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
        int n = strlen(message);
        write(fd1[1], &n, sizeof(int));
        close(fd[0]);
        close(fd1[1]);
    }
    else
    {
        close(fd[0]);
        close(fd1[1]);
        char *message = "Salut mon fils !";
        write(fd[1], message, strlen(message)+1);
        int n;
        read(fd1[0], &n, sizeof(int));
        printf("Mon fils a compte %d caracteres\n", n);
        close(fd[1]);
        close(fd1[0]);
    }
    wait(NULL);
    return 0;
}
`,
        solExpl: 'Le père écrit **puis** lit ; le fils lit **puis** écrit. L\'ordre des affichages est garanti : le père ne peut afficher la longueur qu\'après l\'avoir reçue, donc après l\'affichage du fils.' }
    ] },
    { title: 'Partie 4 : tubes nommés', questions: [
      { id: 'q7', num: '7', pts: 2.5, kind: 'code', mode: 'program', skills: ['fifo.basics', 'fifo.chat'],
        q: `\`bob.c\` est correct :

\`\`\`c
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_WRONLY);
    int fd1 = open("/tmp/tube1", O_RDONLY);
    char *question = "Comment vas-tu ?";
    write(fd, question, strlen(question)+1);
    char message[128];
    read(fd1, message, 128);
    printf("Alice : %s\\n", message);
    close(fd);
    close(fd1);
    return 0;
}
\`\`\`

\`alice.c\`, ci-dessous, contient **deux erreurs**. Lancée avec Bob, elle reste bloquée ; et une fois ce problème réglé, Bob ne reçoit toujours pas sa réponse. Corrige-la.

Alice doit afficher \`Bob : Comment vas-tu ?\`, et Bob \`Alice : Tres bien !\`.`,
        starter: HF + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd1 = open("/tmp/tube1", O_WRONLY);
    int fd = open("/tmp/tube", O_RDONLY);
    char message[128];
    read(fd, message, 128);
    printf("Bob : %s\n", message);
    char *reponse = "Tres bien !";
    write(fd, reponse, strlen(reponse)+1);
    close(fd);
    close(fd1);
    return 0;
}
`,
        tests: [
          { name: 'Alice démarre en premier', w: 0.9, peers: [{ name: './bob', src: BOB4, delay: 1 }], out: 'Bob : Comment vas-tu ?\n', want: 'Chez Bob : `Alice : Tres bien !`', check: (r) => r.peers[0].text.trim() === 'Alice : Tres bien !' || 'Bob n\'a pas reçu la réponse d\'Alice.' },
          { name: 'Bob démarre en premier', w: 0.9, at: APRES, peers: [{ name: './bob', src: BOB4, delay: 0.2 }], out: 'Bob : Comment vas-tu ?\n', check: (r) => r.peers[0].text.trim() === 'Alice : Tres bien !' || 'Bob n\'a pas reçu la réponse d\'Alice.' }
        ],
        crit: [
          { re: 'open\\s*\\(\\s*"/tmp/tube"[\\s\\S]*open\\s*\\(\\s*"/tmp/tube1"', w: 0.35, alone: true, label: 'Les tubes sont ouverts dans le même ordre que Bob' },
          { re: 'write\\s*\\(\\s*fd1', w: 0.35, alone: true, label: 'La réponse part dans le tube que Bob lit' }
        ],
        solution: HF + String.raw`
int main()
{
    mkfifo("/tmp/tube", 0644);
    mkfifo("/tmp/tube1", 0644);
    int fd = open("/tmp/tube", O_RDONLY);
    int fd1 = open("/tmp/tube1", O_WRONLY);
    char message[128];
    read(fd, message, 128);
    printf("Bob : %s\n", message);
    char *reponse = "Tres bien !";
    write(fd1, reponse, strlen(reponse)+1);
    close(fd);
    close(fd1);
    return 0;
}
`,
        solExpl: '`open` attend que l\'autre côté ouvre le **même** tube. Bob commence par `/tmp/tube` : Alice doit commencer par lui aussi. Ensuite, la réponse partait dans `fd`, ouvert en lecture seule : `write` échouait, et Bob voyait Alice partir sans rien lui dire. Il faut écrire dans `fd1`.' },
      { id: 'q8', num: '8', pts: 2.5, kind: 'code', mode: 'program', skills: ['fifo.nonblock', 'fifo.chat'],
        q: `Avec ce programme, Alice et Bob doivent parler **chacun leur tour**. Modifie \`alice.c\` pour en faire une vraie messagerie instantanée : Alice peut recevoir plusieurs messages de suite, ou en envoyer, à tout moment. \`bob.c\` a déjà été modifié.

La ligne utile, donnée dans le TD :

\`\`\`c
fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);
\`\`\``,
        starter: chatAlice(false),
        tests: [
          { name: 'Bob écrit deux fois de suite, Alice ne tape rien', w: 0.75, stdinOpen: true, until: 0.9, endless: true, clean: false, peers: [{ name: './bob', src: BOBCHAT, stdinClosed: false }],
            at: [[0.3, type(1, 'Coucou\n')], [0.5, type(1, 'Tu es la ?\n')]], want: 'Chez Alice : `Bob : Coucou` puis `Bob : Tu es la ?`',
            check: (r) => { const a = net(r.stdout).trim(); return a === 'Bob : Coucou\nBob : Tu es la ?' || (/(Bob : ){3}/.test(a) ? 'Alice affiche « Bob : » même quand elle n\'a rien reçu.' : !a || a === 'Bob : Coucou' ? `Alice n'affiche ${a ? 'que le premier message' : 'rien'} : elle attend que quelqu'un tape au clavier.` : 'Alice n\'affiche pas les deux messages de Bob.'); } },
          { name: 'Alice écrit deux fois de suite, Bob ne tape rien', w: 0.75, stdinOpen: true, until: 0.9, endless: true, clean: false, peers: [{ name: './bob', src: BOBCHAT, stdinClosed: false }],
            at: [[0.3, type(0, 'Bonjour\n')], [0.5, type(0, 'Bob ?\n')]], want: 'Chez Bob : `Alice : Bonjour` puis `Alice : Bob ?`',
            check: (r) => { const b = net(r.peers[0].stdout).trim(); return b === 'Alice : Bonjour\nAlice : Bob ?' || (b ? 'Bob ne reçoit pas exactement les deux messages d\'Alice.' : 'Bob ne reçoit rien : Alice attend un message avant de pouvoir écrire.'); } }
        ],
        crit: [
          { re: 'open\\s*\\([^;]*O_RDONLY\\s*\\|\\s*O_NONBLOCK', w: 0.35, alone: true, label: 'Le tube de lecture est ouvert avec `O_NONBLOCK`' },
          { re: 'fcntl\\s*\\(\\s*STDIN_FILENO', w: 0.3, alone: true, label: 'Le clavier est rendu non bloquant avec `fcntl`' },
          { re: '(if\\s*\\(\\s*taille\\s*>\\s*0[\\s\\S]*){2}', w: 0.35, alone: true, label: 'On n\'écrit que si `read` a lu quelque chose, pour le tube **et** pour le clavier' }
        ],
        solution: chatAlice(true),
        solExpl: 'Trois modifications : `O_NONBLOCK` à l\'ouverture du tube de lecture, `fcntl` pour le clavier (déjà ouvert), et un `if (taille > 0)` après chaque `read`, car `read` renvoie maintenant -1 quand il n\'y a rien (ou 0 si Bob n\'est pas encore là).' }
    ] }
  ]
};

G.CONTENT_EXAMS = [SUJET1, SUJET2, SUJET3, SUJET4];
})(typeof globalThis !== 'undefined' ? globalThis : this);
