/* Révisions Systèmes : les questions des deux TD, dans l'ordre des sujets, et les exercices du site qui y répondent. */
(function (G) {
'use strict';
G.CONTENT_TD = [
  { part: 'prog', title: '1. Création de processus', qs: [
    { t: 'Deux `fork()` puis un `printf` : combien de `Bonjour` ? Et avec un `fork` de plus ?', ex: ['fork-predict-bonjour', 'fork-qcm-trois'] },
    { t: 'Quel est le risque de multiplier les appels à `fork` ?', ex: ['fork-qcm-risque'] },
    { t: '`ulimit -u` : exécuter la commande et interpréter le résultat.', ex: ['fork-shell-ulimit'] },
    { t: 'Écrire un programme qui réalise une forkbomb.', ex: ['fork-code-bombe'] },
    { t: '`if (fork() == 0) sleep(100);` : que se passe-t-il ? Le voir avec `pstree`.', ex: ['wait-shell-orphelin'] },
    { t: 'Modifier le programme pour résoudre le problème.', ex: ['wait-code-orphelin'] },
    { t: 'Créer 100 processus orphelins.', ex: ['wait-code-cent'] },
    { t: '`if (fork() != 0) sleep(100);` : que se passe-t-il ? Le voir avec `pstree`.', ex: ['wait-shell-zombie'] },
    { t: 'Modifier le programme pour résoudre le problème.', ex: ['wait-code-zombie'] },
    { t: 'Le père et son fils affichent leur pid.', ex: ['fork-code-pid'] },
    { t: 'Le père et ses cinq fils affichent leur pid.', ex: ['fork-code-cinq'] },
    { t: 'Le père crée deux fils et attend le deuxième avant le premier.', ex: ['wait-code-deux'] },
    { t: 'Les deux fils renvoient un code retour différent, le père les affiche.', ex: ['wait-code-codes'] },
    { t: 'Un fils liste le contenu du répertoire utilisateur.', ex: ['exec-code-ls'] },
    { t: 'Un fils crée un répertoire ; afficher l\'erreur exacte en cas d\'échec.', ex: ['exec-code-mkdir'] },
    { t: 'Un programme et ses paramètres donnés en argument sont exécutés dans un fils (`./a.out ls -al`).', ex: ['exec-code-args'] },
    { t: 'La même chose avec une liste de programmes (`./a.out 2 ls -al 1 pstree`).', ex: ['exec-code-liste'] }
  ] },
  { part: 'prog', title: '2.1 Signaux', qs: [
    { t: 'Terminer les processus avec `kill` et `SIGKILL` (en récupérant le pid avec `ps` ou `top`).', ex: ['proc-shell-tp', 'sig-shell-kill'] },
    { t: 'Le père attend un fils qui dort, et signale s\'il meurt d\'un signal.', ex: ['sig-code-tue'] },
    { t: 'Le père additionne sans fin, mais intercepte `SIGCHLD` avec `sigaction` quand son fils meurt.', ex: ['sig-code-sigchld'] },
    { t: 'Intercepter `SIGUSR1` et afficher un message personnalisé.', ex: ['sig-code-usr1'] },
    { t: 'Le faire tourner indéfiniment et lui envoyer le signal avec `kill`.', ex: ['sig-shell-usr1'] },
    { t: 'Le programme crée un fils et lui envoie ce signal ; le fils le gère.', ex: ['sig-code-fils'] },
    { t: 'Le fils gère ce signal différemment du père.', ex: ['sig-code-diff'] }
  ] },
  { part: 'prog', title: '2.2 Tubes anonymes et nommés', qs: [
    { t: 'Père et fils : communiquer une unique chaîne de caractères.', ex: ['pipe-code-une'] },
    { t: 'Adapter pour envoyer une infinité de chaînes.', ex: ['pipe-code-infini'] },
    { t: 'Communiquer dans les deux sens avec un double-tube.', ex: ['pipe-code-double'] },
    { t: 'Adapter la première question à deux programmes différents, `alice.c` et `bob.c`.', ex: ['fifo-code-alice'] },
    { t: 'Alice et Bob lisent et écrivent une infinité de messages.', ex: ['fifo-code-infini'] },
    { t: 'Dans les deux sens avec un unique tube : quelle limite ?', ex: ['fifo-code-unique', 'fifo-qcm-unique'] },
    { t: 'Messagerie instantanée à tour de rôle, avec un double-tube et `read`/`write` sur l\'entrée et la sortie standard.', ex: ['fifo-code-chat'] },
    { t: 'Vraie messagerie instantanée, sans alterner lecture et écriture (`O_NONBLOCK`).', ex: ['fifo-code-nonbloc'] }
  ] }
];
})(typeof globalThis !== 'undefined' ? globalThis : this);
