/* Révisions Prog Système : banque de questions pour le mode Oral.
   Chaque question : id, ch (chapitre), skills (notions), level (1 : base, 2 : compréhension, 3 : piège),
   q (texte affiché, lu à voix haute), code (facultatif, lu entièrement à voix haute),
   answer (réponse de référence), points (ce qu'une bonne réponse doit contenir).
   out : sert seulement aux tests (le code, placé dans un main si besoin, doit afficher « out » ; unordered : dans n'importe quel ordre). */
(function (G) {
'use strict';
const Q = G.CONTENT_ORAL = G.CONTENT_ORAL || [];
const add = (list) => { for (const x of list) if (!Q.find((y) => y.id === x.id)) Q.push(x); };

/* ---------- chapitre 1 : processus ---------- */
add([
  {
    id: 'o-proc-def', ch: 'proc', skills: ['proc.def'], level: 1,
    q: "Quelle est la différence entre un programme et un processus ?",
    answer: "Un **programme** est un fichier sur le disque : des instructions, qui ne font rien toutes seules. Un **processus** est un programme **en cours d'exécution** : il a un numéro (PID), sa mémoire, ses fichiers ouverts, un état. Un même programme peut être lancé plusieurs fois : cela fait autant de processus.",
    points: ["un programme est un fichier, passif", "un processus est un programme en cours d'exécution", "un même programme peut donner plusieurs processus"]
  },
  {
    id: 'o-proc-bloque', ch: 'proc', skills: ['proc.states'], level: 2,
    q: "Un processus exécute `sleep(5)`. Dans quel état est-il pendant ces 5 secondes ? Et ensuite, reprend-il tout de suite ?",
    answer: "Pendant le `sleep`, il est **bloqué** : il attend un événement et n'utilise pas le processeur. À la fin du délai, il devient **prêt** : il pourrait tourner, mais il doit attendre que l'**ordonnanceur** lui donne le processeur. C'est seulement à ce moment-là qu'il est **élu**.",
    points: ["bloqué pendant le sleep, sans utiliser le processeur", "puis prêt", "élu quand l'ordonnanceur le choisit"]
  },
  {
    id: 'o-proc-transition', ch: 'proc', skills: ['proc.states'], level: 2,
    q: "Un processus peut-il passer directement de bloqué à élu ? Et de prêt à bloqué ?",
    answer: "Non, dans les deux cas. De **bloqué**, on repasse toujours par **prêt**. Et un processus **prêt** ne fait rien, puisqu'il n'a pas le processeur : il ne peut pas se mettre à attendre quelque chose. Seul un processus **élu** peut se bloquer.",
    points: ["bloqué vers élu : non, il passe par prêt", "prêt vers bloqué : non, il faut être élu pour se bloquer"]
  },
  {
    id: 'o-proc-pcb', ch: 'proc', skills: ['proc.def'], level: 2,
    q: "À quoi sert le PCB, le bloc de contrôle d'un processus, quand le processeur change de processus ?",
    answer: "Le système y **sauvegarde** tout ce qu'il faut pour reprendre plus tard : le compteur ordinal, les registres, l'état, la mémoire, les fichiers ouverts. Lors d'une **commutation de contexte**, il range le contexte du processus qui s'arrête dans son PCB, puis recharge celui du suivant. Le processus ne se rend compte de rien.",
    points: ["il contient l'état du processus : registres, compteur ordinal, mémoire, fichiers", "à la commutation, on sauvegarde l'ancien et on recharge le nouveau", "le processus reprend exactement où il s'était arrêté"]
  },
  {
    id: 'o-proc-shell', ch: 'proc', skills: ['proc.shell'], level: 1,
    q: "Ton programme tourne dans un terminal. Comment trouver son PID et celui de son père depuis un autre terminal ?",
    answer: "Avec `ps -ef` : la colonne `PID` donne son numéro, la colonne `PPID` celui de son père. On peut aussi utiliser `top`, ou `pstree -p`, qui dessine l'arbre des processus. Dans le programme lui-même : `getpid()` et `getppid()`.",
    points: ["ps ou top pour trouver le PID", "la colonne PPID, ou pstree, pour le père"]
  }
]);

/* ---------- chapitre 2 : fork ---------- */
add([
  {
    id: 'o-fork-retour', ch: 'fork', skills: ['fork.ret'], level: 1,
    q: "Que renvoie `fork` ? Pourquoi est-ce utile ?",
    answer: "Dans le **fils**, `fork` renvoie **0**. Dans le **père**, elle renvoie le **PID du fils**. En cas d'erreur, elle renvoie **-1**, et aucun fils n'est créé. C'est le seul moyen de savoir **qui on est** après le `fork`, puisque les deux processus exécutent le même code. Le père garde aussi le PID pour attendre son fils ou lui envoyer un signal.",
    points: ["0 dans le fils", "le PID du fils dans le père", "-1 en cas d'erreur", "sert à distinguer le père et le fils"]
  },
  {
    id: 'o-fork-deux', ch: 'fork', skills: ['fork.tree'], level: 1,
    q: "Combien de `Bonjour` s'affichent ? Et avec un `fork` de plus ?",
    code: String.raw`fork();
fork();
printf("Bonjour\n");`,
    out: 'Bonjour\nBonjour\nBonjour\nBonjour\n',
    answer: "**4**. Chaque `fork` exécuté par tout le monde **double** le nombre de processus : 1, 2, 4. Avec un troisième : **8**. En général, 2 puissance n pour n `fork` à la suite.",
    points: ["4 Bonjour", "8 avec un fork de plus", "chaque fork double le nombre de processus"]
  },
  {
    id: 'o-fork-if', ch: 'fork', skills: ['fork.ret', 'fork.tree'], level: 2,
    q: "Combien de `A` et combien de `B` s'affichent ?",
    code: String.raw`if (fork() == 0)
    printf("A\n");
printf("B\n");`,
    out: 'A\nB\nB\n', unordered: true,
    answer: "Un seul `A`, affiché par le fils, et **deux** `B`. Après le `if`, le fils **continue** le programme : rien ne l'arrête, donc il affiche aussi `B`. Pour l'éviter, il faudrait un `return 0;` ou un `exit(0);` dans le `if`.",
    points: ["un A, par le fils", "deux B, car le fils continue après le if", "il faut un return ou un exit pour l'arrêter"]
  },
  {
    id: 'o-fork-copie', ch: 'fork', skills: ['fork.copy'], level: 2,
    q: "Qu'affiche le père, et pourquoi ?",
    code: String.raw`int x = 5;
if (fork() == 0)
{
    x = 100;
    exit(0);
}
wait(NULL);
printf("%d\n", x);`,
    out: '5\n',
    answer: "**5**. Le `fork` **copie** la mémoire : le fils a son propre `x`. Le mettre à 100 ne change rien chez le père. Pour échanger une valeur, il faut un moyen de communication : le code de retour, un tube, une mémoire partagée.",
    points: ["5", "la mémoire est copiée par le fork", "le fils modifie sa propre copie"]
  },
  {
    id: 'o-fork-ordre', ch: 'fork', skills: ['fork.ret', 'wait.wait'], level: 2,
    q: "Juste après un `fork`, qui s'exécute en premier, le père ou le fils ? Comment imposer un ordre ?",
    answer: "On **ne peut pas savoir** : c'est l'ordonnanceur qui décide, et cela peut changer d'une exécution à l'autre. Pour imposer un ordre, il faut se synchroniser : `wait` pour que le père passe après son fils, ou un tube, un signal, un sémaphore. Un `sleep` n'est pas une garantie.",
    points: ["l'ordre n'est pas garanti, c'est l'ordonnanceur qui décide", "wait oblige le père à attendre", "sleep ne garantit rien"]
  },
  {
    id: 'o-fork-boucle', ch: 'fork', skills: ['fork.loop', 'fork.tree'], level: 2,
    q: "On veut 3 fils et on écrit ce code. Combien de processus y a-t-il à la fin ? Comment corriger ?",
    code: String.raw`for (int i = 0; i < 3; i++)
    fork();`,
    answer: "**8** processus, car chaque fils continue la boucle et crée lui aussi des fils : 1, 2, 4, 8. Il faut que le fils **sorte** : `if (fork() == 0) { … exit(0); }`, ou un `break`. Ainsi, seul le père continue la boucle.",
    points: ["8 processus au total", "chaque fils continue la boucle et fait des fork à son tour", "le fils doit sortir avec exit, return ou break"]
  },
  {
    id: 'o-fork-ou', ch: 'fork', skills: ['fork.ret', 'fork.tree'], level: 3,
    q: "Combien de fois `X` s'affiche-t-il ? Attention, le « ou » s'arrête dès que la réponse est connue.",
    code: String.raw`if (fork() || fork())
    printf("X\n");`,
    out: 'X\nX\n',
    answer: "**2** fois. Le père reçoit un PID, donc vrai : il n'exécute **pas** le second `fork` et affiche `X`. Le fils reçoit 0 : il exécute le second `fork`, reçoit un PID, et affiche `X`. Le petit-fils reçoit 0 deux fois : il n'affiche rien. Il y a donc 3 processus.",
    points: ["2 fois", "le père ne fait pas le second fork", "le petit-fils n'affiche rien", "3 processus en tout"]
  },
  {
    id: 'o-fork-tampon', ch: 'fork', skills: ['fork.copy'], level: 3,
    q: "`Salut` est écrit une seule fois dans le programme, avant le `fork`. Pourquoi s'affiche-t-il deux fois ?",
    code: String.raw`printf("Salut ");
fork();
printf("fin\n");`,
    out: 'Salut fin\nSalut fin\n',
    answer: "`printf` ne l'affiche pas tout de suite : sans retour à la ligne, le texte attend dans un **tampon**, en mémoire. Le `fork` **copie** la mémoire, donc aussi ce tampon. Chaque processus affiche ensuite sa copie. Avec un `\\n` ou un `fflush(stdout)` avant le `fork`, il ne s'afficherait qu'une fois dans le terminal.",
    points: ["le texte est encore dans le tampon de printf", "le fork copie la mémoire, donc le tampon", "un \\n ou fflush avant le fork règle le problème"]
  },
  {
    id: 'o-fork-bombe', ch: 'fork', skills: ['fork.tree'], level: 2,
    q: "Que fait `while (1) fork();` ? Qu'est-ce qui limite les dégâts ?",
    answer: "C'est une **forkbomb** : chaque processus crée des processus sans arrêt, leur nombre double à chaque tour, et la machine devient vite inutilisable. Le système limite le nombre de processus par utilisateur : on voit cette limite avec `ulimit -u`. Quand elle est atteinte, `fork` renvoie **-1**.",
    points: ["une forkbomb : le nombre de processus explose", "la limite par utilisateur, ulimit -u", "fork renvoie alors -1"]
  }
]);

/* ---------- chapitre 3 : wait ---------- */
add([
  {
    id: 'o-wait-zombie', ch: 'wait', skills: ['wait.zombie'], level: 1,
    q: "Qu'est-ce qu'un processus zombie ? Comment l'éviter ?",
    answer: "C'est un fils **terminé** dont le père **n'a pas encore fait `wait`**. Il ne tourne plus, mais le système garde sa fiche, avec son code de retour, au cas où le père voudrait le lire. Pour l'éviter : le père fait un `wait` pour chaque fils, à la fin, ou dans une routine sur `SIGCHLD`.",
    points: ["un fils terminé", "que son père n'a pas attendu avec wait", "on l'évite avec un wait par fils"]
  },
  {
    id: 'o-wait-orphelin', ch: 'wait', skills: ['wait.zombie'], level: 1,
    q: "Qu'est-ce qu'un processus orphelin ? Que devient-il ?",
    answer: "C'est un processus **encore vivant** dont le père s'est **terminé avant lui**. Il est adopté par un processus système (le processus 1, `systemd` ou `init`), qui fera le `wait` à sa mort : il ne restera pas zombie. Pour ne pas en créer, le père attend ses fils avant de se terminer.",
    points: ["le père est mort avant son fils", "il est adopté par un processus système (PID 1)", "le père doit attendre ses fils avant de se terminer"]
  },
  {
    id: 'o-wait-lequel', ch: 'wait', skills: ['wait.zombie', 'fork.ret'], level: 2,
    q: "Ce programme crée-t-il un zombie ou un orphelin ? Et si on remplace `== 0` par `!= 0` ?",
    code: String.raw`if (fork() == 0)
    sleep(100);
return 0;`,
    answer: "Avec `== 0`, c'est le **fils** qui dort. Le père se termine tout de suite : le fils devient **orphelin**. Avec `!= 0`, c'est le **père** qui dort. Le fils se termine tout de suite sans être attendu : il reste **zombie** pendant 100 secondes. La solution est la même dans les deux cas : un `wait(NULL);` dans le père.",
    points: ["== 0 : le fils dort, il devient orphelin", "!= 0 : le père dort, le fils devient zombie", "wait(NULL) règle les deux cas"]
  },
  {
    id: 'o-wait-kill', ch: 'wait', skills: ['wait.zombie', 'sig.basics'], level: 3,
    q: "On essaie de supprimer un zombie avec `kill -9`. Est-ce que ça marche ? Que faut-il faire ?",
    answer: "Non : il est **déjà mort**, il ne peut plus recevoir de signal. C'est son **père** qui doit faire `wait`. Si on ne peut pas modifier le père, on le termine : le zombie est alors adopté par le processus 1, qui fait le `wait` et le fait disparaître.",
    points: ["non, il est déjà mort", "c'est au père de faire wait", "ou terminer le père : le processus 1 s'en occupe"]
  },
  {
    id: 'o-wait-combien', ch: 'wait', skills: ['wait.wait', 'fork.loop'], level: 2,
    q: "Un père a créé 5 fils. Combien de fois doit-il appeler `wait` ? Que se passe-t-il s'il l'appelle une sixième fois ?",
    answer: "**5 fois** : un appel n'attend qu'**un** fils, le premier qui se termine. La sixième fois, il n'a plus de fils : `wait` renvoie **-1** tout de suite, sans bloquer. D'où une boucle pratique quand on ne sait pas combien il y en a : `while (wait(NULL) > 0);`.",
    points: ["5 fois, un wait par fils", "wait attend n'importe quel fils", "une fois de trop : renvoie -1 sans bloquer"]
  },
  {
    id: 'o-wait-waitpid', ch: 'wait', skills: ['wait.waitpid'], level: 2,
    q: "Le père a deux fils, `fils1` et `fils2`. Comment attendre d'abord le second ? Pourquoi `wait` ne suffit-il pas ?",
    answer: "`waitpid(fils2, NULL, 0);` puis `waitpid(fils1, NULL, 0);`. `wait` attend **n'importe quel** fils, le premier qui se termine : on ne choisit pas. `waitpid` prend en premier paramètre le PID de celui qu'on veut, qu'il faut donc avoir gardé au moment du `fork`.",
    points: ["waitpid avec le PID du second, puis du premier", "wait attend n'importe lequel", "il faut avoir gardé les PID renvoyés par fork"]
  },
  {
    id: 'o-wait-768', ch: 'wait', skills: ['wait.status'], level: 2,
    q: "Le fils fait `exit(3)`, et pourtant ce code affiche 768. Pourquoi ? Que faut-il écrire ?",
    code: String.raw`int ret;
wait(&ret);
printf("%d\n", ret);`,
    answer: "L'entier rempli par `wait` n'est **pas** le code de retour : il contient aussi la façon dont le fils s'est terminé. Il faut l'analyser avec les macros : `if (WIFEXITED(ret))`, pour vérifier que la fin est normale, puis `WEXITSTATUS(ret)`, qui donne 3.",
    points: ["ret mélange plusieurs informations", "WIFEXITED pour vérifier la fin normale", "WEXITSTATUS pour obtenir le code"]
  },
  {
    id: 'o-wait-nohang', ch: 'wait', skills: ['wait.waitpid'], level: 2,
    q: "À quoi sert l'option `WNOHANG` de `waitpid` ? Que renvoie alors la fonction ?",
    answer: "Elle rend `waitpid` **non bloquante** : le père vérifie si un fils est terminé, et continue son travail sinon. Elle renvoie le **PID** du fils s'il est terminé, **0** s'il tourne encore, et **-1** s'il n'y a plus de fils.",
    points: ["waitpid ne bloque plus", "0 si le fils tourne encore", "le PID du fils s'il est terminé"]
  },
  {
    id: 'o-wait-300', ch: 'wait', skills: ['wait.status'], level: 3,
    q: "Un fils calcule 300 et fait `exit(300)` pour le donner à son père. Pourquoi est-ce une mauvaise idée ?",
    answer: "Le code de retour tient sur **8 bits**, de 0 à 255. Le père reçoit 300 modulo 256, c'est-à-dire **44**. Le code de retour sert à dire si tout s'est bien passé, pas à transmettre des données. Pour ça, il y a les tubes ou la mémoire partagée.",
    points: ["le code de retour va de 0 à 255", "le père recevrait 44", "utiliser un tube ou une mémoire partagée"]
  }
]);

/* ---------- chapitre 4 : exec ---------- */
add([
  {
    id: 'o-exec-role', ch: 'exec', skills: ['exec.family'], level: 1,
    q: "Que fait une fonction de la famille `exec` ? Crée-t-elle un nouveau processus ?",
    answer: "Non. Elle **remplace** le programme du processus actuel par un autre : même processus, même PID, mais un nouveau code et une nouvelle mémoire. C'est pour ça qu'on fait d'abord un `fork` : on remplace le programme du **fils**, et le père continue le sien.",
    points: ["elle remplace le programme du processus", "elle ne crée pas de processus, le PID reste le même", "d'où le fork avant"]
  },
  {
    id: 'o-exec-apres', ch: 'exec', skills: ['exec.err', 'exec.family'], level: 2,
    q: "Il n'y a pas de `if` autour de `perror`. Est-ce une erreur ? Quand le message s'affiche-t-il ?",
    code: String.raw`execlp("ls", "ls", "-l", NULL);
perror("ls");`,
    answer: "Ce n'est pas une erreur. Si `execlp` **réussit**, le programme est remplacé par `ls` : la ligne suivante n'existe plus. Si elle **échoue**, elle revient, et le programme continue : on arrive donc au `perror` seulement en cas d'erreur.",
    points: ["si exec réussit, la suite n'est jamais exécutée", "on n'arrive au perror qu'en cas d'échec", "donc pas besoin de if"]
  },
  {
    id: 'o-exec-fantome', ch: 'exec', skills: ['exec.family'], level: 2,
    q: "`execlp(\"ls\", \"-l\", NULL)` affiche la liste sans les détails, comme si `-l` n'avait pas été donné. Pourquoi ?",
    answer: "Le premier argument après le nom du programme est `argv[0]`, l'argument **fantôme** : par convention, le nom du programme lui-même. Ici, `ls` croit s'appeler `-l` et ne voit aucune option. Il faut écrire `execlp(\"ls\", \"ls\", \"-l\", NULL)`. Le prof met une chaîne vide à la place, ça marche aussi.",
    points: ["le premier argument est argv[0], le nom du programme", "ls ne le lit pas comme une option", "il faut ajouter un argument devant"]
  },
  {
    id: 'o-exec-lettres', ch: 'exec', skills: ['exec.family'], level: 2,
    q: "Quelle est la différence entre `execlp` et `execvp` ? Quand choisir l'une ou l'autre ?",
    answer: "La lettre **l** veut dire **liste** : les arguments sont écrits un par un dans l'appel, puis `NULL`. La lettre **v** veut dire **vecteur** : ils sont dans un **tableau** terminé par `NULL`. Le **p** veut dire que le programme est cherché dans le `PATH`. On prend `execlp` quand on connaît la commande en écrivant le programme, et `execvp` quand elle vient d'un tableau, comme `argv`.",
    points: ["l : arguments en liste", "v : arguments dans un tableau", "p : cherche dans le PATH", "execvp quand la commande vient d'argv"]
  },
  {
    id: 'o-exec-null', ch: 'exec', skills: ['exec.args', 'exec.family'], level: 2,
    q: "Pourquoi faut-il toujours terminer les arguments d'un `exec` par `NULL` ?",
    answer: "Ni la liste, ni le tableau ne donnent leur **taille** : le `NULL` marque la **fin**. Sans lui, la fonction continue à lire la mémoire et prend n'importe quoi pour des arguments : l'appel échoue ou plante. `argv` se termine déjà par `NULL`, c'est garanti par le C : on peut donc le donner directement.",
    points: ["NULL marque la fin, car la taille n'est pas donnée", "sans lui, on lit n'importe quoi en mémoire", "argv se termine déjà par NULL"]
  },
  {
    id: 'o-exec-argv', ch: 'exec', skills: ['exec.args'], level: 2,
    q: "On lance `./main ls -al /tmp`. Combien vaut `argc` ? Que désigne `argv+1`, et pourquoi le donne-t-on à `execvp` ?",
    answer: "`argc` vaut **4** : le nom du programme compte. `argv+1` est l'adresse de la deuxième case : c'est le tableau `ls`, `-al`, `/tmp`, `NULL`. C'est exactement la commande à exécuter, déjà terminée par `NULL`. D'où `execvp(argv[1], argv+1);`.",
    points: ["argc vaut 4", "argv+1 est le tableau à partir de ls", "il est déjà terminé par NULL"]
  },
  {
    id: 'o-exec-sortie', ch: 'exec', skills: ['exec.err', 'fork.ret'], level: 3,
    q: "Dans ce fils, il n'y a rien après le `perror`. Que se passe-t-il si la commande n'existe pas ?",
    code: String.raw`if (fork() == 0)
{
    execvp(argv[1], argv+1);
    perror(argv[1]);
}
wait(NULL);`,
    answer: "`execvp` échoue, le message d'erreur s'affiche, et le fils **continue** : il sort du `if` et exécute la suite du code, qui était prévue pour le père. On a alors deux processus qui font la même chose. Il faut terminer le fils après le `perror`, avec `exit(1)` ou `exit(127)`.",
    points: ["le fils continue et exécute le code du père", "il faut un exit ou un return après le perror"]
  },
  {
    id: 'o-exec-perror', ch: 'exec', skills: ['exec.err'], level: 1,
    q: "Que fait `perror` ? D'où vient la raison qu'elle affiche ?",
    answer: "Elle affiche le texte qu'on lui donne, puis la **raison de la dernière erreur** en toutes lettres, par exemple `ls: No such file or directory`, sur la **sortie d'erreur**. La raison vient de la variable globale `errno`, remplie par l'appel système qui a échoué. Il faut donc l'appeler tout de suite après l'échec.",
    points: ["affiche la raison de la dernière erreur", "d'après errno", "sur la sortie d'erreur, juste après l'échec"]
  }
]);

/* ---------- chapitre 5 : signaux ---------- */
add([
  {
    id: 'o-sig-def', ch: 'sig', skills: ['sig.basics'], level: 1,
    q: "Qu'est-ce qu'un signal ? Donne trois exemples, et dis d'où ils viennent.",
    answer: "C'est un **message très court**, juste un numéro, envoyé à un processus pour le prévenir d'un événement. Il **interrompt** ce que le processus était en train de faire. Exemples : `SIGINT`, envoyé par `Ctrl+C` ; `SIGCHLD`, envoyé au père quand un fils se termine ; `SIGSEGV`, envoyé par le système en cas d'accès mémoire interdit ; `SIGKILL` et `SIGUSR1`, envoyés avec `kill`.",
    points: ["une notification envoyée à un processus, juste un numéro", "elle interrompt le processus", "trois exemples corrects avec leur origine"]
  },
  {
    id: 'o-sig-usr1', ch: 'sig', skills: ['sig.basics'], level: 1,
    q: "Que fait la commande `kill -SIGUSR1 1234` ? Et si le programme 1234 n'a rien prévu pour ce signal ?",
    answer: "Elle **envoie** le signal `SIGUSR1` au processus 1234. Malgré son nom, `kill` sert à envoyer n'importe quel signal. Si le programme a installé une routine, elle s'exécute. S'il n'a rien prévu, l'action par défaut de `SIGUSR1` est de **terminer** le processus.",
    points: ["envoie SIGUSR1 au processus 1234", "la routine s'exécute s'il y en a une", "sinon le processus est tué, c'est l'action par défaut"]
  },
  {
    id: 'o-sig-impossible', ch: 'sig', skills: ['sig.basics', 'sig.action'], level: 2,
    q: "Quels sont les deux signaux qu'un programme ne peut ni intercepter, ni ignorer ? Pourquoi est-ce voulu ?",
    answer: "`SIGKILL`, qui tue, et `SIGSTOP`, qui met en pause. C'est voulu : le système et l'utilisateur gardent toujours un moyen d'arrêter un programme bloqué ou malveillant. `sigaction` sur ces signaux échoue et renvoie -1.",
    points: ["SIGKILL", "SIGSTOP", "pour toujours pouvoir arrêter un programme"]
  },
  {
    id: 'o-sig-action', ch: 'sig', skills: ['sig.action'], level: 1,
    q: "Explique ce que fait chaque ligne.",
    code: String.raw`struct sigaction sig = {0};
sig.sa_handler = routine;
sigaction(SIGUSR1, &sig, NULL);`,
    answer: "La première ligne crée une structure de réglages, avec tous ses champs à **zéro**. La deuxième y range la **fonction** à exécuter, sans parenthèses, puisqu'on ne l'appelle pas. La troisième **installe** ces réglages pour `SIGUSR1` : à partir de là, ce signal déclenche `routine` au lieu de tuer le programme. Le `NULL` dit qu'on ne veut pas récupérer l'ancien réglage.",
    points: ["une structure de réglages, mise à zéro", "sa_handler reçoit la fonction, sans parenthèses", "sigaction associe la routine au signal"]
  },
  {
    id: 'o-sig-apres', ch: 'sig', skills: ['sig.action'], level: 2,
    q: "Un programme fait un long calcul et reçoit un signal qu'il intercepte. Que se passe-t-il pendant et après la routine ?",
    answer: "Le calcul est **suspendu**, la routine s'exécute, puis le calcul **reprend exactement où il en était**. La routine n'arrête le programme que si elle appelle `exit`. C'est comme répondre au téléphone au milieu d'une tâche.",
    points: ["le programme est interrompu", "la routine s'exécute", "puis il reprend où il en était"]
  },
  {
    id: 'o-sig-heritage', ch: 'sig', skills: ['sig.action', 'fork.copy'], level: 2,
    q: "Un père installe une routine pour `SIGUSR1`, puis fait un `fork`. Le fils réagit-il à ce signal ? Comment faire pour qu'il réagisse autrement ?",
    answer: "Oui, le fils **hérite** des routines installées avant le `fork`. Pour qu'il réagisse autrement, il appelle lui-même `sigaction` avec une autre routine, dans son bloc `if (fils == 0)`. Mais pendant un court instant, avant cet appel, il a encore la routine du père.",
    points: ["le fils hérite de la routine", "il peut en installer une autre avec sigaction", "pendant un court instant, il garde celle du père"]
  },
  {
    id: 'o-sig-course', ch: 'sig', skills: ['sig.action', 'fork.ret'], level: 3,
    q: "Le fils commence par installer sa routine. Le père lui envoie `SIGUSR1` juste après le `fork`. Pourquoi ce programme marche-t-il seulement de temps en temps ?",
    answer: "C'est une **course** : si le père est plus rapide, le signal arrive **avant** que le fils ait installé sa routine. L'action par défaut s'applique, et le fils est **tué**. La bonne solution : installer la routine **avant** le `fork`, le fils en hérite et il est prêt dès sa naissance.",
    points: ["le signal peut arriver avant l'installation de la routine", "le fils est alors tué, action par défaut", "installer la routine avant le fork"]
  },
  {
    id: 'o-sig-chld', ch: 'sig', skills: ['sig.chld'], level: 2,
    q: "Le père fait un calcul sans fin et ne veut pas laisser de zombie. Pourquoi un simple `wait` ne convient-il pas ? Que faire ?",
    answer: "`wait` **bloque** : le père ne pourrait plus calculer. La solution : intercepter `SIGCHLD`, que le système envoie au père à la mort d'un fils, et faire le `wait(NULL)` **dans la routine**. À ce moment-là, le fils est déjà mort : `wait` revient tout de suite, et le père reprend son calcul.",
    points: ["wait bloquerait le père", "SIGCHLD prévient le père de la mort d'un fils", "le wait se fait dans la routine"]
  },
  {
    id: 'o-sig-chld3', ch: 'sig', skills: ['sig.chld', 'wait.waitpid'], level: 3,
    q: "Trois fils se terminent au même instant. La routine de `SIGCHLD` fait un seul `wait(NULL)`. Pourquoi peut-il rester des zombies ?",
    answer: "Les signaux **ne sont pas comptés** : si plusieurs `SIGCHLD` arrivent pendant que la routine tourne, ils sont **fusionnés** en un seul. La routine peut donc s'exécuter une ou deux fois pour trois morts. Il faut ramasser **tous** les fils terminés à chaque fois : `while (waitpid(-1, NULL, WNOHANG) > 0);`.",
    points: ["plusieurs signaux identiques en attente n'en font qu'un", "la routine s'exécute moins de fois qu'il n'y a de morts", "boucle avec waitpid et WNOHANG"]
  },
  {
    id: 'o-sig-tue', ch: 'sig', skills: ['sig.status'], level: 2,
    q: "Comment un père sait-il que son fils a été tué par un signal, et par lequel ?",
    answer: "Il donne l'adresse d'un entier à `wait`, puis il teste `WIFSIGNALED(ret)` : vrai si le fils a été tué par un signal. `WTERMSIG(ret)` donne alors son numéro, par exemple 9 pour `SIGKILL`. Si le fils s'est terminé normalement, c'est `WIFEXITED(ret)` qui est vrai.",
    points: ["wait avec l'adresse d'un entier", "WIFSIGNALED", "WTERMSIG donne le numéro du signal"]
  },
  {
    id: 'o-sig-sleep', ch: 'sig', skills: ['sig.action', 'sig.mask'], level: 3,
    q: "Un programme est au milieu d'un `sleep(100)` et reçoit un signal qu'il intercepte. Dort-il encore après la routine ?",
    answer: "Non : le `sleep` est **interrompu**. Il se termine tout de suite et renvoie le nombre de secondes qui restaient. Le programme passe donc à la ligne suivante. Pour attendre vraiment, on met le `sleep` ou `pause` dans une **boucle**.",
    points: ["le sleep est interrompu", "il renvoie les secondes restantes", "le programme passe à la suite"]
  },
  {
    id: 'o-sig-zero', ch: 'sig', skills: ['sig.basics', 'fork.ret'], level: 3,
    q: "Que fait cette ligne si c'est le fils qui l'exécute ?",
    code: String.raw`pid_t fils = fork();
kill(fils, SIGTERM);`,
    answer: "Dans le fils, la variable `fils` vaut **0**. Et `kill(0, …)` envoie le signal à **tout le groupe** de processus : le fils, mais aussi le père ! Il faut donc bien mettre le `kill` dans la partie du père, avec un `if (fils != 0)` ou un `else`.",
    points: ["dans le fils, la variable vaut 0", "kill avec 0 vise tout le groupe, y compris le père", "le kill doit être dans la partie du père"]
  },
  {
    id: 'o-sig-stop', ch: 'sig', skills: ['sig.status', 'sig.basics'], level: 2,
    q: "Un père met son fils en pause avec `SIGSTOP`, puis fait `waitpid(fils, &ret, 0)`. Que se passe-t-il ?",
    answer: "Il **reste bloqué** : un fils en pause n'est pas terminé, et personne ne va le relancer. Pour être prévenu d'une pause, il faut l'option `WUNTRACED`, puis tester `WIFSTOPPED(ret)`. Le père relance son fils avec `kill(fils, SIGCONT)`.",
    points: ["bloqué : une pause n'est pas une fin", "WUNTRACED pour être prévenu d'un arrêt", "SIGCONT relance le fils"]
  }
]);

/* ---------- chapitre 6 : tubes anonymes ---------- */
add([
  {
    id: 'o-pipe-def', ch: 'pipe', skills: ['pipe.basics'], level: 1,
    q: "Après `int fd[2]; pipe(fd);`, à quoi servent `fd[0]` et `fd[1]` ?",
    answer: "`fd[0]` sert à **lire** dans le tube, `fd[1]` à **écrire**. Astuce : comme 0 pour l'entrée standard et 1 pour la sortie standard. Le tube est à sens unique : ce qui entre par `fd[1]` ressort par `fd[0]`, dans le même ordre.",
    points: ["fd[0] pour lire", "fd[1] pour écrire", "sens unique, dans l'ordre d'écriture"]
  },
  {
    id: 'o-pipe-avant', ch: 'pipe', skills: ['pipe.basics'], level: 2,
    q: "Pourquoi faut-il appeler `pipe` avant `fork`, et pas après ?",
    answer: "Le fils **hérite** des descripteurs déjà ouverts : si le tube existe avant le `fork`, père et fils partagent le **même** tube. Si on appelle `pipe` après, chacun crée **son propre** tube : ils ne communiquent pas, et le lecteur attend pour rien.",
    points: ["le fils hérite des descripteurs ouverts avant le fork", "après, chacun aurait son propre tube"]
  },
  {
    id: 'o-pipe-fermer', ch: 'pipe', skills: ['pipe.close'], level: 2,
    q: "Pourquoi ferme-t-on les extrémités dont on ne se sert pas ? Que risque-t-on sinon ?",
    answer: "`read` ne signale la fin, en renvoyant 0, que lorsqu'il n'y a **plus aucun écrivain**. Si un processus garde `fd[1]` ouvert pour rien, même le lecteur lui-même, `read` **bloque pour toujours**. Dans l'autre sens, un écrivain n'est prévenu que le tube est cassé que si tous les `fd[0]` sont fermés.",
    points: ["read ne renvoie 0 que s'il n'y a plus aucun écrivain", "sinon le lecteur reste bloqué", "le lecteur doit aussi fermer son propre fd[1]"]
  },
  {
    id: 'o-pipe-retour', ch: 'pipe', skills: ['pipe.close', 'pipe.basics'], level: 2,
    q: "Que peut renvoyer `read` sur un tube, et que veut dire chaque cas ?",
    answer: "Un nombre **positif** : le nombre d'octets lus, qui peut être plus petit que ce qu'on a demandé. **0** : le tube est vide et il n'y a plus d'écrivain, c'est la fin. **-1** : une erreur. Et si le tube est vide mais qu'il reste un écrivain, `read` ne renvoie rien : elle **attend**.",
    points: ["positif : nombre d'octets lus", "0 : plus d'écrivain, c'est la fin", "-1 : erreur", "tube vide avec un écrivain : elle bloque"]
  },
  {
    id: 'o-pipe-strlen', ch: 'pipe', skills: ['pipe.basics'], level: 2,
    q: "Pourquoi écrit-on `strlen(message)+1` octets, et pas `strlen(message)` ?",
    code: String.raw`write(fd[1], message, strlen(message)+1);`,
    answer: "`strlen` ne compte pas le caractère nul `\\0` qui termine la chaîne. Le `+1` l'**envoie aussi**. Sans lui, le lecteur reçoit des caractères sans fin de chaîne, et `printf(\"%s\")` continue à afficher ce qui traîne dans la mémoire.",
    points: ["strlen ne compte pas le \\0", "+1 envoie aussi le \\0", "sinon printf affiche n'importe quoi après"]
  },
  {
    id: 'o-pipe-colle', ch: 'pipe', skills: ['pipe.basics'], level: 3,
    q: "Le père écrit trois messages d'affilée. Le fils fait un `read` de 128 octets, et n'affiche que le premier. Où sont passés les autres ?",
    answer: "Un tube est un **flux d'octets** : il ne garde pas la séparation entre les `write`. Le premier `read` a récupéré les **trois messages d'un coup**, collés, et `printf` s'est arrêté au premier `\\0`. Solutions : des messages **tous de la même taille**, ou lire caractère par caractère jusqu'au `\\0`.",
    points: ["un tube ne sépare pas les messages", "un seul read a tout récupéré", "printf s'arrête au premier \\0", "envoyer des messages de taille fixe"]
  },
  {
    id: 'o-pipe-plein', ch: 'pipe', skills: ['pipe.basics', 'pipe.close'], level: 2,
    q: "Que se passe-t-il si on lit dans un tube vide ? Et si on écrit dans un tube plein ?",
    answer: "Dans les deux cas, le processus est **bloqué**. `read` attend qu'un écrivain envoie quelque chose. `write` attend qu'un lecteur fasse de la place : un tube a une taille limitée, 64 kilo-octets en général sous Linux. C'est ce qui synchronise naturellement les deux processus.",
    points: ["tube vide : read bloque", "tube plein : write bloque", "un tube a une capacité limitée"]
  },
  {
    id: 'o-pipe-sigpipe', ch: 'pipe', skills: ['pipe.close', 'sig.basics'], level: 3,
    q: "Un processus écrit dans un tube que plus personne ne peut lire. Que se passe-t-il ?",
    answer: "Le système lui envoie le signal `SIGPIPE`, qui par défaut le **tue** : le tube est cassé. S'il intercepte ou ignore ce signal, `write` renvoie -1. C'est utile : dans `yes | head -3`, le premier programme s'arrête quand le second a fini.",
    points: ["il reçoit SIGPIPE", "par défaut, il est tué", "si le signal est ignoré, write renvoie -1"]
  },
  {
    id: 'o-pipe-double', ch: 'pipe', skills: ['pipe.double'], level: 2,
    q: "Pourquoi faut-il deux tubes pour que le père et le fils se répondent ? Combien d'extrémités chacun ferme-t-il au départ ?",
    answer: "Avec un seul tube, celui qui écrit puis lit pourrait **relire son propre message**. On prend donc un tube par sens. Chacun ferme **deux** extrémités au départ : l'écriture du tube où il lit, et la lecture du tube où il écrit.",
    points: ["sinon on peut relire son propre message", "un tube par sens", "deux extrémités fermées par chacun"]
  },
  {
    id: 'o-pipe-blocage', ch: 'pipe', skills: ['pipe.double', 'sync.dead'], level: 3,
    q: "Avec un double-tube, le père et le fils commencent tous les deux par un `read`. Que se passe-t-il ?",
    answer: "Ils sont **bloqués pour toujours** : chacun attend un message que l'autre n'enverra qu'après avoir lu. C'est un **interblocage**. Il faut qu'au moins un des deux **écrive avant de lire**.",
    points: ["les deux sont bloqués", "chacun attend l'autre : interblocage", "l'un des deux doit écrire d'abord"]
  },
  {
    id: 'o-pipe-dup', ch: 'pipe', skills: ['pipe.dup', 'exec.family'], level: 3,
    q: "Comment un programme peut-il refaire `ls | wc -l` ? Quelle fonction relie `ls` au tube ?",
    answer: "Un `pipe`, puis deux fils. Dans le premier, `dup2(fd[1], STDOUT_FILENO)` : sa sortie standard devient l'entrée du tube, puis `execlp` lance `ls`. Dans le second, `dup2(fd[0], STDIN_FILENO)`, puis `execlp` lance `wc -l`. Il faut fermer `fd[0]` et `fd[1]` **partout**, sinon `wc` n'aura jamais la fin.",
    points: ["un pipe et deux fils", "dup2 remplace la sortie du premier et l'entrée du second", "puis exec dans chaque fils", "fermer toutes les extrémités inutiles"]
  }
]);

/* ---------- chapitre 7 : tubes nommés ---------- */
add([
  {
    id: 'o-fifo-diff', ch: 'fifo', skills: ['fifo.basics'], level: 1,
    q: "Quelle est la différence entre un tube anonyme et un tube nommé ? Quand a-t-on besoin d'un tube nommé ?",
    answer: "Un tube **anonyme** n'existe que dans les descripteurs, transmis par le `fork` : il faut un lien de parenté. Un tube **nommé** est un fichier spécial, avec un **chemin** : n'importe quel programme peut l'ouvrir. On en a besoin entre deux programmes **indépendants**, comme `alice` et `bob`, lancés dans deux terminaux.",
    points: ["anonyme : entre processus parents, par héritage", "nommé : un chemin dans le système de fichiers", "nommé pour des programmes indépendants"]
  },
  {
    id: 'o-fifo-open', ch: 'fifo', skills: ['fifo.basics'], level: 2,
    q: "On lance Alice toute seule. Elle affiche « début », puis reste bloquée sans rien faire. À quelle ligne, et pourquoi ?",
    code: String.raw`printf("debut\n");
mkfifo("/tmp/tube", 0644);
int fd = open("/tmp/tube", O_RDONLY);
read(fd, message, 128);`,
    answer: "Sur le `open`. Ouvrir un tube nommé **bloque** jusqu'à ce que l'autre extrémité soit ouverte aussi : Alice ouvre en lecture, elle attend qu'un programme ouvre en écriture. Dès que Bob fait son `open`, les deux sont débloqués en même temps.",
    points: ["sur le open, pas sur le read", "open attend que l'autre côté soit ouvert", "débloqué quand Bob ouvre en écriture"]
  },
  {
    id: 'o-fifo-mkfifo', ch: 'fifo', skills: ['fifo.basics'], level: 2,
    q: "Alice et Bob appellent tous les deux `mkfifo` avec le même chemin. L'un des deux appels échoue. Est-ce un problème ?",
    answer: "Non : le second appel échoue parce que le tube **existe déjà**, et c'est exactement ce qu'on veut. On met le `mkfifo` dans les deux programmes pour pouvoir lancer **n'importe lequel en premier**. Il ne faut donc pas arrêter le programme quand `mkfifo` renvoie -1.",
    points: ["le tube existe déjà, ce n'est pas grave", "permet de lancer Alice ou Bob en premier"]
  },
  {
    id: 'o-fifo-ordre', ch: 'fifo', skills: ['fifo.chat', 'sync.dead'], level: 3,
    q: "Alice ouvre `tube` en lecture, puis `tube1` en écriture. Dans quel ordre Bob doit-il ouvrir les siens ? Que se passe-t-il sinon ?",
    answer: "Dans le **même ordre** : d'abord `tube`, en écriture, puis `tube1`, en lecture. Sinon, Alice attend Bob sur `tube`, pendant que Bob attend Alice sur `tube1` : les deux restent bloqués sur leur **premier** `open`, pour toujours.",
    points: ["le même ordre : tube puis tube1", "sinon chacun attend l'autre dans son premier open"]
  },
  {
    id: 'o-fifo-unique', ch: 'fifo', skills: ['fifo.chat'], level: 2,
    q: "On peut faire discuter Alice et Bob avec un seul tube nommé, ouvert en lecture et écriture. Quel est le problème ?",
    answer: "Un message écrit dans le tube est pris par le **premier qui lit**. Alice peut donc **relire son propre message** au lieu de laisser Bob le recevoir : tout dépend de l'ordonnancement. C'est pour ça qu'on préfère **deux tubes**, un par sens.",
    points: ["on peut relire son propre message", "cela dépend de l'ordonnancement", "mieux : un tube par sens"]
  },
  {
    id: 'o-fifo-nonblock', ch: 'fifo', skills: ['fifo.nonblock'], level: 2,
    q: "Pourquoi la messagerie du TD a-t-elle besoin de lectures non bloquantes ?",
    answer: "Chaque programme surveille **deux choses** : le clavier et le tube. Une lecture bloquante sur l'un empêche de voir ce qui arrive sur l'autre : on doit alors parler **chacun son tour**. Avec `O_NONBLOCK`, `read` revient tout de suite, même s'il n'y a rien, et la boucle peut vérifier les deux en permanence.",
    points: ["il faut surveiller le clavier et le tube", "une lecture bloquante empêche de voir l'autre", "avec O_NONBLOCK, read revient tout de suite"]
  },
  {
    id: 'o-fifo-taille', ch: 'fifo', skills: ['fifo.nonblock'], level: 2,
    q: "En non bloquant, pourquoi faut-il écrire `if (taille > 0)` après chaque `read` ?",
    answer: "Quand il n'y a rien à lire, `read` renvoie maintenant **-1**, ou 0 si l'autre n'est pas là. Le tableau n'a pas été rempli : il contient l'ancien message, ou n'importe quoi. Sans ce test, on l'afficherait en boucle, et `write` avec une taille de -1 poserait problème.",
    points: ["read renvoie -1 quand il n'y a rien, ou 0 sans écrivain", "le tableau n'est pas rempli dans ce cas", "sinon on affiche n'importe quoi en boucle"]
  },
  {
    id: 'o-fifo-fcntl', ch: 'fifo', skills: ['fifo.nonblock'], level: 3,
    q: "Explique cette ligne. Pourquoi deux appels à `fcntl`, et pas `O_NONBLOCK` dans un `open` ?",
    code: String.raw`fcntl(STDIN_FILENO, F_SETFL, fcntl(STDIN_FILENO, F_GETFL, 0) | O_NONBLOCK);`,
    answer: "Le clavier est **déjà ouvert** quand le programme démarre : on ne passe pas par `open`, il faut donc modifier un descripteur existant. L'appel intérieur, avec `F_GETFL`, **lit** les drapeaux actuels. La barre ajoute `O_NONBLOCK` **sans perdre les autres**. L'appel extérieur, avec `F_SETFL`, **enregistre** le tout.",
    points: ["le clavier est déjà ouvert", "F_GETFL lit les drapeaux actuels", "on ajoute O_NONBLOCK sans perdre les autres", "F_SETFL enregistre"]
  },
  {
    id: 'o-fifo-write', ch: 'fifo', skills: ['fifo.chat'], level: 3,
    q: "Pour afficher un message lu au clavier avec `read`, pourquoi utiliser `write` avec la taille plutôt que `printf` avec `%s` ?",
    answer: "`read` copie seulement les octets tapés : elle **n'ajoute pas de `\\0`**. `printf` avec `%s` ne saurait pas où s'arrêter et afficherait la suite du tableau. `write(STDOUT_FILENO, message, taille)` affiche exactement les octets reçus. Sinon, on ajoute soi-même `message[taille] = '\\0'`.",
    points: ["read n'ajoute pas de \\0", "printf afficherait trop de caractères", "write avec la taille affiche exactement ce qui a été lu"]
  },
  {
    id: 'o-fifo-reste', ch: 'fifo', skills: ['fifo.basics'], level: 1,
    q: "Une fois Alice et Bob terminés, que reste-t-il de `/tmp/tube` ? Comment le supprimer ?",
    answer: "Le **fichier spécial** reste sur le disque, mais il est vide : les données d'un tube ne sont jamais écrites sur le disque. On le supprime avec `rm /tmp/tube` dans le terminal, ou `unlink(\"/tmp/tube\")` dans le programme.",
    points: ["le fichier reste, mais vide", "rm dans le terminal ou unlink dans le programme"]
  }
]);

/* ---------- chapitre 8 : ordonnancement ---------- */
add([
  {
    id: 'o-ordo-preemptif', ch: 'ordo', skills: ['ordo.levels'], level: 1,
    q: "Que veut dire qu'un ordonnancement est préemptif ? Donne un algorithme préemptif et un qui ne l'est pas.",
    answer: "**Préemptif** : le système peut **retirer** le processeur à un processus avant qu'il ait fini, par exemple pour un plus prioritaire. SRT et le tourniquet sont préemptifs. FCFS et SJF ne le sont pas : un processus garde le processeur jusqu'à ce qu'il se termine ou se bloque.",
    points: ["on peut retirer le processeur à un processus en cours", "préemptif : SRT ou tourniquet", "non préemptif : FCFS ou SJF"]
  },
  {
    id: 'o-ordo-fcfs', ch: 'ordo', skills: ['ordo.np'], level: 2,
    q: "Un processus de 100 secondes arrive juste avant dix processus d'une seconde. Que donne FCFS ? Quel algorithme serait mieux ?",
    answer: "Avec FCFS, le premier arrivé passe en premier : les dix petits attendent **100 secondes** et plus, l'attente moyenne est énorme. SJF n'aide pas si le long a déjà commencé, car il n'est pas préemptif. **SRT**, lui, interrompt le long pour faire passer les courts ; le **tourniquet** laisse aussi tout le monde avancer.",
    points: ["les petits attendent la fin du long", "attente moyenne très mauvaise", "SRT ou tourniquet feraient mieux, car préemptifs"]
  },
  {
    id: 'o-ordo-attente', ch: 'ordo', skills: ['ordo.np', 'ordo.p'], level: 1,
    q: "Un processus arrive à la date 2, dure 3, et se termine à la date 9. Quel est son temps de rotation ? Son temps d'attente ?",
    answer: "Temps de **rotation** : fin moins arrivée, 9 moins 2, donc **7**. Temps d'**attente** : rotation moins durée, 7 moins 3, donc **4** : pendant 4 unités, il était prêt mais n'avait pas le processeur.",
    points: ["rotation : 7, fin moins arrivée", "attente : 4, rotation moins durée"]
  },
  {
    id: 'o-ordo-sjf', ch: 'ordo', skills: ['ordo.np', 'ordo.p'], level: 2,
    q: "Quelle est la différence entre SJF et SRT ? Quel défaut ont-ils en commun ?",
    answer: "Les deux choisissent le plus court. **SJF** choisit seulement quand le processeur est libre. **SRT** réexamine à chaque arrivée : si le nouveau est plus court que ce qui **reste** à faire, il prend la place. Défaut commun : il faut connaître la durée à l'avance, et un long processus peut attendre indéfiniment : c'est la **famine**.",
    points: ["SRT est la version préemptive de SJF", "SRT compare avec le temps restant à chaque arrivée", "il faut connaître les durées", "risque de famine pour les longs"]
  },
  {
    id: 'o-ordo-quantum', ch: 'ordo', skills: ['ordo.p'], level: 2,
    q: "Dans un tourniquet, que se passe-t-il si le quantum est très grand ? Et s'il est minuscule ?",
    answer: "Très **grand** : chaque processus finit avant la fin de son quantum, on retrouve **FCFS**. **Minuscule** : on passe son temps à changer de processus, et ces commutations coûtent du temps sans rien produire. Il faut un compromis : un peu plus long que la plupart des petits calculs.",
    points: ["trop grand : équivalent à FCFS", "trop petit : trop de commutations de contexte", "il faut un compromis"]
  },
  {
    id: 'o-ordo-famine', ch: 'ordo', skills: ['ordo.ml'], level: 2,
    q: "Avec un ordonnancement par priorités, qu'est-ce que la famine ? Comment l'éviter ?",
    answer: "Un processus peu prioritaire peut attendre **indéfiniment** si des processus plus prioritaires arrivent sans arrêt. Solution : augmenter peu à peu la priorité de ceux qui attendent depuis longtemps, c'est le **vieillissement**. C'est l'idée des files multi-niveaux avec retour, où un processus peut changer de file.",
    points: ["un processus peu prioritaire n'est jamais élu", "faire monter la priorité avec le temps d'attente"]
  }
]);

/* ---------- chapitre 9 : files de messages ---------- */
add([
  {
    id: 'o-mq-diff', ch: 'mq', skills: ['mq.api', 'mq.prio'], level: 2,
    q: "Qu'est-ce qu'une file de messages apporte de plus qu'un tube nommé ?",
    answer: "Les messages restent **séparés** : un `mq_receive` donne exactement un message, alors que dans un tube tout se colle. Chaque message a une **priorité** : le plus urgent sort en premier. Et on peut envoyer même si personne n'est encore là pour lire : la file garde les messages.",
    points: ["les messages restent séparés", "chaque message a une priorité", "les messages attendent dans la file"]
  },
  {
    id: 'o-mq-ordre', ch: 'mq', skills: ['mq.prio'], level: 2,
    q: "On envoie A avec la priorité 1, B avec la priorité 5, puis C avec la priorité 5. Dans quel ordre sont-ils reçus ?",
    answer: "**B, C, A**. La plus grande priorité sort en premier. À priorité égale, c'est l'ordre d'arrivée : B avant C.",
    points: ["B, puis C, puis A", "la plus grande priorité d'abord", "à égalité, l'ordre d'arrivée"]
  },
  {
    id: 'o-mq-bloque', ch: 'mq', skills: ['mq.api'], level: 2,
    q: "Que se passe-t-il si on fait `mq_receive` sur une file vide ? Et `mq_send` sur une file pleine ?",
    answer: "Les deux **bloquent**, comme pour un tube : `mq_receive` attend un message, `mq_send` attend une place. Avec le drapeau `O_NONBLOCK` à l'ouverture, elles renvoient -1 au lieu d'attendre.",
    points: ["file vide : mq_receive bloque", "file pleine : mq_send bloque", "O_NONBLOCK pour ne pas attendre"]
  }
]);

/* ---------- chapitre 10 : mémoire partagée ---------- */
add([
  {
    id: 'o-shm-interet', ch: 'shm', skills: ['shm.anon'], level: 1,
    q: "Quel est l'avantage de la mémoire partagée par rapport à un tube ? Et son inconvénient ?",
    answer: "**Avantage** : pas de copie à chaque échange, les processus lisent et écrivent directement dans la même zone, c'est le plus rapide. **Inconvénient** : rien n'est synchronisé. Deux processus peuvent modifier la même case en même temps, ou lire une valeur pas encore prête : il faut ajouter un **sémaphore**.",
    points: ["rapide, pas de copie", "tous voient la même zone", "aucune synchronisation, il faut un sémaphore"]
  },
  {
    id: 'o-shm-anon', ch: 'shm', skills: ['shm.anon'], level: 2,
    q: "Pour partager un entier entre un père et son fils avec `mmap`, quels sont les deux drapeaux importants ? Et où placer l'appel ?",
    answer: "`MAP_SHARED`, pour que les modifications soient vues par les deux, et `MAP_ANONYMOUS`, car il n'y a pas de fichier derrière. L'appel se fait **avant le `fork`**, pour que le fils hérite de la même zone. Avec `MAP_PRIVATE`, chacun aurait sa copie, comme pour une variable ordinaire.",
    points: ["MAP_SHARED pour partager", "MAP_ANONYMOUS, sans fichier", "avant le fork"]
  },
  {
    id: 'o-shm-malloc', ch: 'shm', skills: ['shm.anon', 'fork.copy'], level: 3,
    q: "Un père fait `int *p = malloc(sizeof(int));` puis `fork`. L'adresse `p` est la même des deux côtés. La mémoire est-elle partagée ?",
    answer: "Non ! `fork` **copie** toute la mémoire, y compris ce qui vient de `malloc`. L'adresse affichée est la même, mais c'est une adresse **virtuelle** : chaque processus a ses propres données derrière. Il faut `mmap` avec `MAP_SHARED`.",
    points: ["non, elle est copiée", "même adresse virtuelle, mais données différentes", "il faut mmap avec MAP_SHARED"]
  },
  {
    id: 'o-shm-nommee', ch: 'shm', skills: ['shm.named'], level: 2,
    q: "Deux programmes indépendants veulent partager une zone de mémoire. Quelles sont les trois étapes ? Que se passe-t-il si on oublie la deuxième ?",
    answer: "`shm_open` crée ou ouvre un objet qui a un **nom**, comme `/zone`. `ftruncate` fixe sa **taille**. `mmap` le rend accessible dans la mémoire du programme. Sans `ftruncate`, l'objet fait **0 octet** : le premier accès provoque un plantage, `SIGBUS`.",
    points: ["shm_open avec un nom", "ftruncate pour la taille", "mmap pour y accéder", "sans ftruncate : taille nulle, plantage"]
  }
]);

/* ---------- chapitre 11 : synchronisation ---------- */
add([
  {
    id: 'o-sync-race', ch: 'sync', skills: ['sync.race'], level: 2,
    q: "Deux processus font `i = i + 1` sur la même variable partagée, qui vaut 5. Pourquoi peut-elle finir à 6 au lieu de 7 ?",
    answer: "Cette ligne fait **trois opérations** : lire `i`, ajouter 1, écrire le résultat. Si les deux processus lisent 5 avant que l'autre ait écrit, ils calculent tous les deux 6 et écrivent 6 : une addition est **perdue**. C'est une concurrence critique. Il faut protéger cette section critique, par exemple avec un sémaphore.",
    points: ["trois étapes : lire, ajouter, écrire", "les deux peuvent lire la même valeur", "une addition est perdue", "il faut une exclusion mutuelle"]
  },
  {
    id: 'o-sync-sem', ch: 'sync', skills: ['sync.sem'], level: 1,
    q: "Que font exactement `sem_wait` et `sem_post` ?",
    answer: "Un sémaphore est un compteur. `sem_wait` : s'il est plus grand que 0, elle le **diminue** de 1 et continue ; s'il vaut 0, elle **attend**. `sem_post` l'**augmente** de 1, et réveille un processus qui attendait. Ces opérations ne peuvent pas être coupées en deux. Dans le cours, elles s'appellent aussi P et V.",
    points: ["sem_wait diminue, ou bloque si la valeur est 0", "sem_post augmente et réveille un processus en attente", "opérations indivisibles"]
  },
  {
    id: 'o-sync-init', ch: 'sync', skills: ['sync.sem', 'sync.patterns'], level: 2,
    q: "Quelle valeur initiale donner à un sémaphore pour protéger une variable ? Pour attendre qu'un autre processus ait fini ? Pour un parking de 10 places ?",
    answer: "**1** pour protéger une variable : un seul entre à la fois. **0** pour attendre un événement : `sem_wait` bloque jusqu'à ce que l'autre fasse `sem_post`. **10** pour le parking : dix entrent, le onzième attend.",
    points: ["1 : un seul à la fois", "0 : attendre un événement", "10 : le nombre de places"]
  },
  {
    id: 'o-sync-partage', ch: 'sync', skills: ['sync.sem', 'shm.anon'], level: 3,
    q: "On déclare `sem_t sem;` dans `main`, on l'initialise, puis on fait `fork`. Pourquoi ne protège-t-il rien ?",
    answer: "Le `fork` **copie** le sémaphore : père et fils ont chacun **le leur**, à 1. Personne n'attend jamais personne. Il faut le placer dans une **mémoire partagée**, avec `mmap`, et mettre le deuxième paramètre de `sem_init` à 1, pour dire qu'il est partagé entre processus. Autre solution : un sémaphore nommé, avec `sem_open`.",
    points: ["chaque processus a sa copie du sémaphore", "le mettre en mémoire partagée", "deuxième paramètre de sem_init à 1", "ou un sémaphore nommé"]
  },
  {
    id: 'o-sync-active', ch: 'sync', skills: ['sync.algo'], level: 2,
    q: "Qu'est-ce que l'attente active ? Pourquoi préfère-t-on un sémaphore ?",
    answer: "C'est une boucle qui vérifie sans arrêt une condition, comme `while (occupe);` : elle **utilise le processeur pour rien**. Avec un sémaphore, le processus qui attend est **bloqué** : il ne consomme rien, et le système le réveille au bon moment.",
    points: ["une boucle qui teste sans arrêt", "gaspille le processeur", "avec un sémaphore, le processus est bloqué sans consommer"]
  },
  {
    id: 'o-sync-interblocage', ch: 'sync', skills: ['sync.dead'], level: 2,
    q: "Un processus prend le sémaphore A puis B. Un autre prend B puis A. Que peut-il arriver ? Comment l'éviter ?",
    answer: "Un **interblocage** : le premier tient A et attend B, le second tient B et attend A. Aucun n'avance plus. Cela n'arrive pas à chaque fois : tout dépend de l'ordonnancement. Pour l'éviter : prendre les sémaphores **dans le même ordre** partout.",
    points: ["interblocage : chacun attend ce que l'autre tient", "cela dépend de l'ordonnancement", "prendre les ressources dans le même ordre"]
  },
  {
    id: 'o-sync-prodcons', ch: 'sync', skills: ['sync.patterns'], level: 3,
    q: "Dans le producteur-consommateur avec un tampon de 5 cases, à quoi servent les trois sémaphores, et comment les initialiser ?",
    answer: "`vide` compte les cases **libres** : 5 au départ. Le producteur fait `sem_wait` dessus, il attend si le tampon est plein. `plein` compte les cases **remplies** : 0 au départ. Le consommateur attend dessus si le tampon est vide. `mutex`, à 1, protège le tampon lui-même. On prend toujours `vide` ou `plein` **avant** le `mutex`, sinon interblocage.",
    points: ["cases libres, à 5", "cases remplies, à 0", "un mutex, à 1", "prendre le compteur avant le mutex"]
  }
]);

/* ---------- chapitre 12 : threads ---------- */
add([
  {
    id: 'o-thr-vs', ch: 'threads', skills: ['thr.vs'], level: 1,
    q: "Quelles sont les différences entre créer un thread et faire un `fork` ?",
    answer: "Un `fork` crée un **nouveau processus**, avec une **copie** de la mémoire, qui continue juste après le `fork`. Un thread est un fil d'exécution de plus **dans le même processus** : il **partage** la mémoire, et il commence dans une **fonction** donnée. Il est plus rapide à créer, mais si l'un plante, tout le processus s'arrête.",
    points: ["fork : nouveau processus, mémoire copiée", "thread : même processus, mémoire partagée", "le thread démarre dans une fonction", "plus léger"]
  },
  {
    id: 'o-thr-partage', ch: 'threads', skills: ['thr.vs'], level: 2,
    q: "Deux threads exécutent la même fonction. Partagent-ils ses variables locales ? Et les variables globales ?",
    answer: "Chaque thread a **sa propre pile**, donc ses propres variables **locales**. Les variables **globales** et ce qui vient de `malloc` sont **partagés** : il faut les protéger avec un mutex si plusieurs threads les modifient.",
    points: ["les locales sont propres à chaque thread", "les globales et le tas sont partagés", "à protéger avec un mutex"]
  },
  {
    id: 'o-thr-join', ch: 'threads', skills: ['thr.basics'], level: 2,
    q: "On crée un thread, puis `main` fait tout de suite `return 0`. Souvent, rien ne s'affiche. Pourquoi ?",
    answer: "La fin de `main` termine **tout le processus**, donc aussi le thread, qui n'a peut-être même pas commencé. Il faut l'attendre avec `pthread_join(thread, NULL);`, l'équivalent de `waitpid` pour les threads.",
    points: ["la fin de main tue tous les threads", "il faut pthread_join avant le return"]
  },
  {
    id: 'o-thr-args', ch: 'threads', skills: ['thr.basics'], level: 3,
    q: "On veut donner un numéro à chaque thread. Quel est le problème de cette boucle ?",
    code: String.raw`for (int i = 0; i < 3; i++)
    pthread_create(&t[i], NULL, routine, &i);`,
    answer: "Tous les threads reçoivent l'adresse de la **même** variable `i`, qui change pendant ce temps. Un thread peut lire 1, 2, ou même 3, et deux threads peuvent avoir le même numéro. Il faut **une case par thread** : un tableau `num`, avec `num[i] = i`, et passer `&num[i]`.",
    points: ["tous reçoivent la même adresse", "i change avant d'être lu", "une case de tableau par thread"]
  },
  {
    id: 'o-thr-mutex', ch: 'threads', skills: ['thr.mutex'], level: 2,
    q: "Quelle est la différence entre un mutex et un sémaphore initialisé à 1 ?",
    answer: "Les deux laissent entrer un seul thread à la fois. Mais un **mutex** ne peut être déverrouillé que par **celui qui l'a verrouillé**, alors que n'importe qui peut faire `sem_post`. Un sémaphore peut donc aussi servir à prévenir quelqu'un d'autre, et compter plus loin que 1. Un mutex sert **seulement** à l'exclusion mutuelle.",
    points: ["les deux assurent l'exclusion mutuelle", "le mutex est rendu par celui qui l'a pris", "un sémaphore peut être libéré par un autre"]
  },
  {
    id: 'o-thr-exit', ch: 'threads', skills: ['thr.basics'], level: 2,
    q: "Dans un thread, quelle est la différence entre `return NULL`, `pthread_exit(NULL)` et `exit(0)` ?",
    answer: "`return NULL` et `pthread_exit(NULL)` terminent **seulement ce thread**. `exit(0)` termine **tout le processus** : `main` et tous les autres threads.",
    points: ["return et pthread_exit : seulement ce thread", "exit : tout le processus"]
  }
]);
/* ---------- lire un code, prévoir ce qui se passe ---------- */
add([
  {
    id: 'o-proc-ctrlz', ch: 'proc', skills: ['proc.shell', 'proc.states'], level: 2,
    q: "Dans un terminal, quelle est la différence entre `Ctrl+C` et `Ctrl+Z` ? Comment relancer un programme après `Ctrl+Z` ?",
    answer: "`Ctrl+C` envoie `SIGINT` : par défaut, le programme se **termine**. `Ctrl+Z` envoie `SIGTSTP` : il est mis en **pause**, il existe toujours. On le relance avec `fg`, au premier plan, ou `bg`, en arrière-plan. Un `kill -SIGCONT` avec son PID marche aussi.",
    points: ["Ctrl+C termine le programme, avec SIGINT", "Ctrl+Z le met en pause", "fg, bg ou SIGCONT pour le relancer"]
  },
  {
    id: 'o-proc-esperluette', ch: 'proc', skills: ['proc.shell'], level: 1,
    q: "Que change le `&` à la fin de `./main &` ? Que fait le shell différemment ?",
    answer: "Le programme tourne en **arrière-plan** : le shell rend la main **tout de suite**, on peut taper une autre commande. Sans le `&`, le shell fait un `fork`, un `exec`, puis **attend** la fin de son fils avec `waitpid`. Avec le `&`, il ne l'attend pas.",
    points: ["le programme est lancé en arrière-plan", "le shell n'attend pas sa fin", "sans &, il fait un wait"]
  },
  {
    id: 'o-fork-exit', ch: 'fork', skills: ['fork.loop'], level: 2,
    q: "Combien de lignes `Fils` et combien de lignes `Fin` s'affichent ? Et si on enlève le `exit` ?",
    code: String.raw`for (int i = 0; i < 3; i++)
{
    if (fork() == 0)
    {
        printf("Fils\n");
        exit(0);
    }
}
printf("Fin\n");`,
    out: 'Fils\nFils\nFils\nFin\n', unordered: true,
    answer: "**3** lignes `Fils` et **une** ligne `Fin`. Chaque fils s'arrête avec `exit(0)`, seul le père continue la boucle, puis affiche `Fin`. Sans le `exit`, les fils continueraient la boucle : il y aurait 8 processus, donc 8 fois `Fin`, et 7 fois `Fils`.",
    points: ["3 Fils et 1 Fin", "exit empêche les fils de continuer la boucle", "sans exit : 8 processus, donc 8 Fin et 7 Fils"]
  },
  {
    id: 'o-fork-valeur', ch: 'fork', skills: ['fork.ret', 'fork.copy'], level: 2,
    q: "Qu'affichent le père et le fils ?",
    code: String.raw`int x = 1;
if (fork() == 0)
    x = x + 1;
else
    x = x - 1;
printf("%d\n", x);`,
    out: '0\n2\n', unordered: true,
    answer: "Le fils affiche **2**, le père affiche **0**. Chacun modifie **sa copie** de `x`, qui valait 1 au moment du `fork`. L'ordre des deux lignes n'est pas garanti.",
    points: ["le fils affiche 2", "le père affiche 0", "chacun a sa copie", "l'ordre n'est pas garanti"]
  },
  {
    id: 'o-wait-ordre', ch: 'wait', skills: ['wait.wait', 'fork.ret'], level: 2,
    q: "Dans quel ordre s'affichent les trois lignes ? Est-ce garanti ?",
    code: String.raw`if (fork() == 0)
{
    printf("Fils\n");
    exit(0);
}
printf("Pere\n");
wait(NULL);
printf("Fin\n");`,
    answer: "`Fin` est toujours **en dernier** : le `wait` attend la mort du fils, donc `Fils` est déjà affiché. En revanche, `Fils` et `Pere` peuvent sortir **dans n'importe quel ordre**, puisque le `wait` est après. Pour avoir `Fils` en premier à coup sûr, il faut mettre le `wait` avant le `printf` du père.",
    points: ["Fin est toujours en dernier", "Fils et Pere : ordre non garanti", "mettre le wait plus tôt pour imposer l'ordre"]
  },
  {
    id: 'o-wait-somme', ch: 'wait', skills: ['wait.status', 'fork.loop'], level: 3,
    q: "Que vaut `total` à la fin ? Pourquoi le résultat ne dépend-il pas de l'ordre dans lequel les fils se terminent ?",
    code: String.raw`int ret, total = 0;
for (int i = 1; i <= 3; i++)
    if (fork() == 0)
        exit(i * 10);
for (int i = 1; i <= 3; i++)
{
    wait(&ret);
    total += WEXITSTATUS(ret);
}
printf("%d\n", total);`,
    out: '60\n',
    answer: "**60** : les fils renvoient 10, 20 et 30. Le père fait trois `wait` : il récupère les trois codes, dans l'ordre où les fils se terminent. Mais une **addition** donne le même résultat dans tous les ordres. Si on voulait savoir **quel** fils a renvoyé quoi, il faudrait garder le PID renvoyé par `wait`, ou utiliser `waitpid`.",
    points: ["60", "les fils renvoient 10, 20 et 30", "wait les récupère dans un ordre quelconque, mais la somme est la même"]
  },
  {
    id: 'o-exec-boucle', ch: 'exec', skills: ['exec.family', 'fork.ret'], level: 2,
    q: "On veut lancer `date` trois fois. Pourquoi ce programme ne l'affiche-t-il qu'une fois ? Comment corriger ?",
    code: String.raw`for (int i = 0; i < 3; i++)
    execlp("date", "date", NULL);`,
    answer: "Au premier tour, `execlp` **remplace** le programme par `date` : la boucle n'existe plus. Quand `date` se termine, le processus se termine aussi. Il faut un `fork` à chaque tour, l'`exec` dans le fils, et un `wait` dans le père.",
    points: ["exec remplace tout le programme, la boucle disparaît", "un fork à chaque tour", "exec dans le fils, wait dans le père"]
  },
  {
    id: 'o-exec-printf', ch: 'exec', skills: ['exec.family', 'exec.err'], level: 2,
    q: "Quels messages s'affichent si la commande existe ? Et si elle n'existe pas ?",
    code: String.raw`if (fork() == 0)
{
    execlp("ls", "ls", NULL);
    printf("A\n");
    exit(1);
}
wait(NULL);
printf("B\n");`,
    answer: "Si `ls` existe : la liste des fichiers, puis `B`. Le `A` ne s'affiche **jamais**, puisque le programme du fils a été remplacé. Si elle n'existait pas : `A`, puis `B`. Le `B` s'affiche dans les deux cas : c'est le père, et lui n'a pas été remplacé.",
    points: ["si elle existe : la liste puis B", "si elle n'existe pas : A puis B", "le père n'est pas remplacé"]
  },
  {
    id: 'o-sig-ctrlc', ch: 'sig', skills: ['sig.action', 'sig.basics'], level: 2,
    q: "On lance ce programme et on tape `Ctrl+C` trois fois. Que se passe-t-il ? Comment l'arrêter ensuite ?",
    code: String.raw`void routine(int sig)
{
    printf("Non !\n");
}

int main()
{
    struct sigaction s = {0};
    s.sa_handler = routine;
    sigaction(SIGINT, &s, NULL);
    while (1) pause();
}`,
    answer: "`Non !` s'affiche **trois fois**, et le programme continue : la routine remplace l'action par défaut et ne contient pas d'`exit`. Pour l'arrêter : `kill -SIGKILL` avec son PID depuis un autre terminal, car ce signal ne peut pas être intercepté. `Ctrl+\\`, qui envoie `SIGQUIT`, marche aussi.",
    points: ["Non ! trois fois, le programme continue", "la routine ne fait pas exit", "SIGKILL depuis un autre terminal"]
  },
  {
    id: 'o-sig-param', ch: 'sig', skills: ['sig.action'], level: 2,
    q: "La même routine est installée pour `SIGUSR1` et `SIGUSR2`. Comment sait-elle lequel est arrivé ?",
    answer: "Par son **paramètre** : le système lui donne le numéro du signal reçu. C'est pour ça qu'une routine s'écrit toujours `void routine(int sig)`. On compare : `if (sig == SIGUSR1)`. Il faut deux appels à `sigaction`, un par signal, mais une seule structure suffit.",
    points: ["le paramètre de la routine contient le numéro du signal", "if (sig == SIGUSR1)", "un sigaction par signal"]
  },
  {
    id: 'o-sig-ign', ch: 'sig', skills: ['sig.action'], level: 2,
    q: "Que font `SIG_IGN` et `SIG_DFL` quand on les met dans `sa_handler` ?",
    answer: "`SIG_IGN` : le signal est **ignoré**, il ne se passe rien. `SIG_DFL` : on remet l'action **par défaut**, souvent terminer le programme. C'est pratique pour ignorer `Ctrl+C` pendant une opération importante, puis le réactiver. Aucun des deux ne marche pour `SIGKILL` et `SIGSTOP`.",
    points: ["SIG_IGN ignore le signal", "SIG_DFL remet l'action par défaut"]
  },
  {
    id: 'o-sig-mask', ch: 'sig', skills: ['sig.mask'], level: 3,
    q: "Quelle est la différence entre bloquer un signal avec `sigprocmask` et l'ignorer avec `SIG_IGN` ?",
    answer: "Un signal **bloqué** est mis **en attente** : il sera traité dès qu'on le débloque. Un signal **ignoré** est **perdu**. Et s'il est arrivé plusieurs fois pendant le blocage, il n'est livré qu'**une seule fois**.",
    points: ["bloqué : en attente, livré plus tard", "ignoré : perdu", "plusieurs exemplaires en attente n'en font qu'un"]
  },
  {
    id: 'o-pipe-entier', ch: 'pipe', skills: ['pipe.basics'], level: 2,
    q: "Le fils a calculé un entier `x`. Comment l'envoie-t-il au père par un tube, et comment le père le lit-il ?",
    answer: "Le fils : `write(fd[1], &x, sizeof(int));`. Le père : `read(fd[0], &x, sizeof(int));`. `write` et `read` transportent des **octets** : on donne une **adresse** et une **taille**. Pas besoin de transformer le nombre en texte, ni d'ajouter 1 : il n'y a pas de `\\0` à la fin d'un entier.",
    points: ["write avec &x et sizeof(int)", "read avec &x et sizeof(int)", "le tube transporte des octets, pas besoin de texte"]
  },
  {
    id: 'o-pipe-attente', ch: 'pipe', skills: ['pipe.close', 'pipe.basics'], level: 3,
    q: "Le fils lit tout ce que le père envoie. Pourquoi ce programme ne se termine-t-il jamais ?",
    code: String.raw`int fd[2];
char c;
pipe(fd);
if (fork() == 0)
{
    while (read(fd[0], &c, 1) > 0)
        write(STDOUT_FILENO, &c, 1);
    exit(0);
}
write(fd[1], "Salut\n", 6);
close(fd[1]);
wait(NULL);`,
    answer: "Le fils a **hérité** de `fd[1]` et ne l'a jamais fermé : il y a donc encore un écrivain possible, **lui-même**. Une fois `Salut` lu, `read` attend au lieu de renvoyer 0. Le père attend le fils avec `wait` : tout est bloqué. Il manque `close(fd[1]);` au début du fils.",
    points: ["le fils garde fd[1] ouvert", "read attend, car il reste un écrivain", "il faut close(fd[1]) dans le fils"]
  },
  {
    id: 'o-pipe-ferme', ch: 'pipe', skills: ['pipe.close'], level: 2,
    q: "Le père fait `close(fd[1])` après le `fork`. Le fils peut-il encore écrire dans le tube ?",
    answer: "Oui. Chaque processus a **sa propre table** de descripteurs : fermer celui du père ne ferme pas celui du fils. Le tube lui-même ne disparaît que lorsque **tous** les descripteurs, dans tous les processus, sont fermés.",
    points: ["oui, chaque processus a ses propres descripteurs", "le tube reste tant qu'il reste un descripteur ouvert"]
  },
  {
    id: 'o-fifo-terminal', ch: 'fifo', skills: ['fifo.basics'], level: 2,
    q: "Dans un premier terminal, on tape `mkfifo t` puis `cat t`. Que se passe-t-il ? Et quand on tape `echo salut > t` dans un second ?",
    answer: "`cat` reste **bloqué** : il ouvre le tube en lecture et attend un écrivain. Dès que `echo` l'ouvre en écriture, les deux se débloquent : `salut` s'affiche **dans le premier terminal**. Puis `echo` se termine : il n'y a plus d'écrivain, `cat` lit la fin et se termine aussi.",
    points: ["cat est bloqué tant que personne n'écrit", "salut s'affiche dans le premier terminal", "cat se termine quand il n'y a plus d'écrivain"]
  },
  {
    id: 'o-fifo-droits', ch: 'fifo', skills: ['fifo.basics'], level: 2,
    q: "Que veut dire `0644` dans `mkfifo(\"/tmp/tube\", 0644)` ?",
    answer: "Ce sont les **droits** du fichier, en octal, comme pour `chmod`. Le premier 0 dit au C que le nombre est en octal. 6 pour le propriétaire : lecture et écriture. 4 pour le groupe et 4 pour les autres : lecture seulement.",
    points: ["les droits, en octal", "6 : lecture et écriture pour le propriétaire", "4 : lecture seule pour le groupe et les autres"]
  },
  {
    id: 'o-fifo-fin', ch: 'fifo', skills: ['fifo.chat', 'fifo.basics'], level: 3,
    q: "Alice lit dans le tube en boucle avec `while (1)`. Bob se termine. Alice affiche alors sans arrêt le dernier message. Pourquoi ? Comment corriger ?",
    answer: "Il n'y a plus d'écrivain : `read` ne bloque plus, elle renvoie **0** tout de suite, à chaque tour. Comme Alice ne regarde pas la valeur renvoyée, elle réaffiche l'ancien contenu du tableau. Il faut écrire `while (read(…) > 0)`, ou un `if` avec un `break` quand `read` renvoie 0.",
    points: ["plus d'écrivain : read renvoie 0 immédiatement", "le tableau contient encore l'ancien message", "tester la valeur renvoyée par read"]
  },
  {
    id: 'o-ordo-niveaux', ch: 'ordo', skills: ['ordo.levels'], level: 2,
    q: "Qu'est-ce qui différencie l'ordonnanceur à court terme de l'ordonnanceur à long terme ?",
    answer: "Le **court terme** choisit, parmi les processus **prêts**, celui qui reçoit le processeur. Il travaille très souvent, il doit donc être très rapide. Le **long terme** décide quels nouveaux processus sont **admis** en mémoire : il agit bien plus rarement. Entre les deux, le moyen terme peut mettre un processus de côté sur le disque quand la mémoire manque.",
    points: ["court terme : choisit parmi les prêts, très souvent", "long terme : admet les nouveaux processus, rarement"]
  },
  {
    id: 'o-ordo-mlfq', ch: 'ordo', skills: ['ordo.ml'], level: 3,
    q: "Dans des files multi-niveaux avec retour, pourquoi fait-on descendre un processus qui utilise tout son quantum ?",
    answer: "S'il utilise tout son quantum, c'est sûrement un **long calcul** : il peut attendre un peu. Un processus qui rend la main avant la fin fait surtout des entrées-sorties, comme un éditeur de texte : il reste prioritaire, et l'ordinateur paraît **réactif**. Le système devine ainsi le type de processus sans connaître sa durée.",
    points: ["il s'agit sans doute d'un long calcul", "ceux qui rendent vite la main restent prioritaires", "pas besoin de connaître les durées à l'avance"]
  },
  {
    id: 'o-sync-peterson', ch: 'sync', skills: ['sync.algo'], level: 3,
    q: "Pour protéger une section critique, on utilise un simple drapeau `occupe` : on attend qu'il soit à 0, puis on le met à 1. Pourquoi est-ce que ça ne marche pas ?",
    answer: "Tester et modifier sont **deux opérations séparées**. Les deux processus peuvent voir 0 **en même temps**, puis mettre tous les deux 1, et entrer tous les deux. Peterson règle le problème avec un drapeau par processus et un tour ; un sémaphore le règle avec l'aide du système, dans une opération **indivisible**.",
    points: ["tester puis modifier : deux opérations séparées", "les deux peuvent passer en même temps", "il faut une opération indivisible, ou Peterson"]
  },
  {
    id: 'o-thr-cond', ch: 'threads', skills: ['thr.cond', 'thr.mutex'], level: 3,
    q: "Pourquoi écrit-on `while (!pret)` et pas `if (!pret)` autour de `pthread_cond_wait` ? Et que devient le mutex pendant l'attente ?",
    answer: "Le thread peut être réveillé **sans que la condition soit vraie** : réveil sans raison, ou un autre thread est passé avant. Il faut donc la **revérifier**. Pendant l'attente, `pthread_cond_wait` **libère** le mutex, sinon personne ne pourrait changer `pret` ; elle le **reprend** avant de revenir.",
    points: ["la condition peut être fausse au réveil, il faut la revérifier", "le mutex est libéré pendant l'attente", "il est repris avant de continuer"]
  },
  {
    id: 'o-thr-barriere', ch: 'threads', skills: ['thr.cond'], level: 2,
    q: "À quoi sert une barrière entre threads ? Donne un exemple.",
    answer: "C'est un **point de rendez-vous** : chaque thread qui y arrive attend, et quand **tous** sont là, ils repartent ensemble. Exemple : un calcul en deux étapes, où la seconde a besoin des résultats de tous les threads de la première. On utilise `pthread_barrier_init`, avec le nombre de threads, puis `pthread_barrier_wait`.",
    points: ["un point de rendez-vous", "personne ne passe avant que tous soient arrivés", "un exemple, comme un calcul en étapes"]
  }
]);
})(typeof globalThis !== 'undefined' ? globalThis : this);
