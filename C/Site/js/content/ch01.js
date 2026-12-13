/* Révisions C : chapitre 1 — Premier programme : écrire, compiler, exécuter (TP, partie 1 : exercices 1 à 3). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'env');

const WELCOME = String.raw`#include <stdio.h>
#include <stdlib.h>

int main(void) {
    printf("Welcome to the C Programming Course\n");
    return EXIT_SUCCESS;
}
`;

// dernier événement « exécution » avant l'événement courant
const lastRun = (ctx) => { for (let i = ctx.history.length - 2; i >= 0; i--) { const e = ctx.history[i]; if (e.type === 'run') return e; if (e.type === 'gcc') return null; } return null; };

ch.intro = `Dans ce premier chapitre, on repart vraiment de zéro : ce qu'est un programme C, à quoi sert chaque mot du tout premier programme du TP, comment le **compiler** avec \`gcc\` et l'**exécuter** dans un terminal. C'est la partie 1 du TP (exercices 1 à 3).`;

ch.items = [
  {
    id: 'env-intro', type: 'lesson', title: 'Du texte au programme : le chemin complet', skills: [],
    body: `## Un programme C, c'est d'abord un fichier texte

Quand tu écris un programme en C, tu écris un **fichier texte** ordinaire, dont le nom se termine par \`.c\` (par exemple \`welcome.c\`). Ce fichier s'appelle le **code source**. Il est lisible par un humain… mais pas par l'ordinateur : le processeur ne comprend que des instructions binaires (des suites de 0 et de 1).

Il faut donc **traduire** le code source en un fichier que le processeur sait exécuter. C'est le rôle du **compilateur**. En TP (et sous Linux en général), le compilateur s'appelle \`gcc\`.

\`\`\`term
welcome.c  ──(gcc)──>  a.out  ──(./a.out)──>  le programme s'exécute
code source            exécutable
(texte)                (binaire)
\`\`\`

Les trois étapes, à chaque fois :

1. **Écrire** (ou modifier) le code source \`welcome.c\` dans un éditeur (VS Code en TP).
2. **Compiler** : dans le terminal, \`gcc welcome.c\` fabrique un fichier exécutable nommé \`a.out\`.
3. **Exécuter** : dans le terminal, \`./a.out\` lance le programme ; ce qu'il affiche apparaît dans le terminal.

> [!attention]
> Si tu modifies le code source, l'exécutable **ne change pas tout seul** : il faut **recompiler** avant de relancer. Oublier de recompiler est l'erreur numéro 1 en TP (« j'ai corrigé mais rien ne change ! »).

## Le terminal

Le **terminal** est une fenêtre où l'on tape des commandes au clavier. Il affiche une invite (le *prompt*), par exemple :

\`\`\`term
etudiant@polytech:~/tp$
\`\`\`

- \`etudiant\` est ton nom d'utilisateur, \`polytech\` le nom de la machine ;
- \`~/tp\` est le dossier dans lequel tu te trouves (\`~\` veut dire « ton dossier personnel ») ;
- \`$\` signifie « j'attends ta commande ».

Tu tapes une commande, tu appuies sur Entrée, et le résultat s'affiche en dessous. Sur ce site, le terminal est **simulé** : il comprend \`gcc\`, \`./programme\`, \`ls\`, \`cat\`, \`echo\` et quelques autres, et ton programme C est réellement exécuté (dans un simulateur qui reproduit le comportement de gcc sous Linux, jusqu'aux adresses mémoire).

> [!examen]
> L'examen est **sur papier** : pas de compilateur pour t'aider. Il faut donc savoir écrire du code qui compile du premier coup, et prévoir ce qu'il affiche. C'est pour ça qu'on va s'entraîner à lire les messages de gcc et à prédire les sorties.`
  },
  {
    id: 'env-welcome-annot', type: 'lesson', title: 'Le premier programme, mot par mot', skills: ['env.structure', 'env.printf'],
    body: `Voici le programme du **Listing 1** du TP. Il fait une seule chose : afficher une phrase. Mais chaque mot compte. Clique sur chaque ligne pour voir son rôle et l'explication de **chaque mot**.`,
    annot: [
      { code: '#include <stdio.h>', expl: `Cette ligne dit : « avant de compiler, recopie ici les **déclarations** de la bibliothèque d'**entrées-sorties standard** ». On en a besoin parce qu'on utilise \`printf\`, qui est déclarée dans \`stdio.h\`. Sans cette ligne, gcc ne sait pas ce qu'est \`printf\` et affiche un avertissement.`,
        words: [['#', 'Le **dièse** marque une directive du **préprocesseur** : une étape qui transforme le texte du programme *avant* la vraie compilation. Toutes les lignes qui commencent par \`#\` sont traitées à ce moment-là.'],
          ['include', '« inclure » : copier-coller le contenu d\'un autre fichier à cet endroit.'],
          ['<stdio.h>', '**std**andard **i**nput/**o**utput (entrées-sorties standard). Le \`.h\` signifie *header* (fichier d\'en-tête) : un fichier qui contient des déclarations (les noms et les types des fonctions), pas leur code. Les chevrons \`< >\` indiquent un fichier du système (dans \`/usr/include\`). Pour tes propres fichiers \`.h\`, on utilise des guillemets : \`#include "monfichier.h"\`.'],
          ['(pas de ;)', 'Une directive du préprocesseur **ne se termine pas** par un point-virgule : elle s\'arrête à la fin de la ligne.']] },
      { code: '#include <stdlib.h>', expl: 'Même principe, pour la **bibliothèque standard** (\`stdlib.h\`, *standard library*). Ici on en a besoin pour la constante \`EXIT_SUCCESS\` utilisée plus bas. Elle contient aussi \`malloc\`, \`free\`, \`rand\`, \`exit\`, \`atoi\`… que tu verras plus tard.',
        words: [['<stdlib.h>', '**std**andard **lib**rary. Déclare \`EXIT_SUCCESS\` (qui vaut 0), \`EXIT_FAILURE\` (qui vaut 1), et de nombreuses fonctions utiles.']] },
      { code: '', expl: 'Une ligne vide : elle ne sert qu\'à aérer. En C, les espaces, tabulations et lignes vides entre les mots sont ignorés par le compilateur (sauf à l\'intérieur des guillemets).' },
      { code: 'int main(void) {', expl: `Le début de la **fonction main**. Tout programme C doit avoir **exactement une** fonction qui s'appelle \`main\` : c'est par elle que l'exécution commence. Quand on lance \`./a.out\`, le système appelle \`main\`, exécute ses instructions dans l'ordre, et le programme s'arrête quand \`main\` se termine.`,
        words: [['int', 'Le **type de la valeur renvoyée** par la fonction : \`int\` = nombre entier (*integer*). \`main\` renvoie un entier au système : le **code de retour** du programme (0 = tout s\'est bien passé). On le verra avec \`echo $?\`.'],
          ['main', 'Le **nom** de la fonction. Ce nom est obligatoire et réservé : c\'est le point d\'entrée du programme.'],
          ['(void)', 'Entre parenthèses : les **paramètres** que reçoit la fonction. \`void\` veut dire « rien » : \`main\` ne prend ici aucun paramètre. (On verra plus tard \`int main(int argc, char *argv[])\` pour récupérer les arguments de la ligne de commande.) On trouve aussi \`int main()\` : quasiment équivalent, mais \`(void)\` est plus précis.'],
          ['{', 'L\'**accolade ouvrante** commence le **corps** de la fonction : le bloc d\'instructions exécutées quand on l\'appelle. Elle peut être sur la même ligne (comme ici) ou sur la ligne suivante : c\'est une question de style.']] },
      { code: '    printf("Welcome to the C Programming Course\\n");', expl: `L'instruction qui **affiche** la phrase dans le terminal. C'est un **appel de fonction** : on demande à la fonction \`printf\` (écrite dans la bibliothèque standard) de faire son travail, en lui donnant le texte à afficher.`,
        words: [['(4 espaces)', 'L\'**indentation** : le décalage montre visuellement que la ligne est *dans* le bloc de \`main\`. Le compilateur s\'en moque, mais ton correcteur non : à l\'examen, un code bien indenté se lit (et se corrige) beaucoup mieux.'],
          ['printf', '*print formatted* : « afficher avec mise en forme ». Elle affiche du texte et, on le verra au chapitre 2, des valeurs de variables (\`%d\`, \`%f\`…).'],
          ['( … )', 'Les **parenthèses** entourent les **arguments** donnés à la fonction. Ici, un seul argument : la chaîne de caractères.'],
          ['"…"', 'Une **chaîne de caractères** (du texte) s\'écrit entre **guillemets doubles**. (Les apostrophes \`\'a\'\` servent pour UN seul caractère : c\'est différent.)'],
          ['\\n', 'Le **saut de ligne** (*newline*). On ne peut pas taper « Entrée » au milieu d\'une chaîne, alors on écrit \`\\n\` : un antislash suivi de n, qui compte pour **un seul caractère**. Sans lui, le prochain affichage (ou l\'invite du terminal) se colle à la fin de la phrase.'],
          [';', 'Le **point-virgule** termine l\'instruction. En C, **chaque instruction se termine par ;**. L\'oublier provoque l\'erreur la plus fréquente : \`expected \';\' before …\`.']] },
      { code: '    return EXIT_SUCCESS;', expl: '**Termine** la fonction \`main\` et donc le programme, en renvoyant au système le code \`EXIT_SUCCESS\` (qui vaut 0) : « tout s\'est bien passé ». Écrire \`return 0;\` revient exactement au même.',
        words: [['return', '« renvoyer » : arrête la fonction immédiatement et renvoie la valeur qui suit à celui qui l\'a appelée. Pour \`main\`, c\'est le système (le terminal) qui reçoit cette valeur.'],
          ['EXIT_SUCCESS', 'Une **constante** définie dans \`stdlib.h\`, qui vaut 0. Son nom rend le code plus lisible que \`0\`. Son contraire, \`EXIT_FAILURE\`, vaut 1.'],
          [';', 'Encore un point-virgule : \`return\` est une instruction.']] },
      { code: '}', expl: 'L\'**accolade fermante** termine le corps de \`main\`. Chaque \`{\` doit avoir son \`}\`. Si on l\'oublie, gcc affiche \`expected declaration or statement at end of input\` (« le fichier se termine alors que j\'attendais encore quelque chose »).' }
    ],
    after: `> [!retenir]
> - \`#include <stdio.h>\` pour utiliser \`printf\` ; \`#include <stdlib.h>\` pour \`EXIT_SUCCESS\`, \`malloc\`…
> - Tout programme a une fonction \`int main(void) { … }\` : l'exécution commence là.
> - Chaque instruction se termine par \`;\` ; les directives \`#include\` non.
> - \`\\n\` = saut de ligne dans une chaîne.
> - \`return 0;\` (ou \`EXIT_SUCCESS\`) termine le programme avec le code « succès ».`
  },
  {
    id: 'env-qcm-include', type: 'qcm', title: 'À quoi sert #include ?', skills: ['env.structure'],
    q: 'Dans le programme précédent, pourquoi écrit-on `#include <stdio.h>` ?',
    choices: [
      { t: 'Pour pouvoir utiliser `printf`, qui est déclarée dans `stdio.h`.', ok: true, why: 'Exactement : `stdio.h` contient la déclaration de `printf` (son nom, ses paramètres, son type de retour). Sans elle, gcc ne connaît pas `printf`.' },
      { t: 'Pour indiquer où commence le programme.', why: 'Non : c\'est le rôle de la fonction `main`.' },
      { t: 'Pour que le programme puisse lire au clavier uniquement.', why: 'Lire au clavier (`scanf`) est bien dans `stdio.h`, mais ici on l\'utilise pour **afficher** avec `printf`.' },
      { t: 'C\'est une instruction exécutée au lancement du programme.', why: 'Non : `#include` est traité **avant** la compilation, par le préprocesseur. Il n\'existe plus au moment de l\'exécution.' }
    ]
  },
  {
    id: 'env-qcm-n', type: 'qcm', title: 'Le rôle de \\n', skills: ['env.printf'],
    q: 'Que se passe-t-il si on retire le `\\n` de `printf("Welcome to the C Programming Course\\n");` ?',
    choices: [
      { t: 'Le programme ne compile plus.', why: 'Si : `\\n` est un caractère comme un autre dans la chaîne, le retirer ne cause aucune erreur.' },
      { t: 'La phrase s\'affiche, mais le curseur reste à la fin de la ligne : l\'invite du terminal se colle juste après « Course ».', ok: true, why: 'Oui : on obtient `Welcome to the C Programming Courseetudiant@polytech:~/tp$`. Le `\\n` sert à passer à la ligne.' },
      { t: 'Rien ne s\'affiche du tout.', why: 'Le texte s\'affiche bien (à la fin du programme). Attention cependant : sans `\\n`, l\'affichage peut être **retardé** (le texte attend dans un tampon) ; si le programme plante avant la fin, il peut même ne jamais apparaître. On le verra plus tard.' },
      { t: 'La phrase s\'affiche avec les caractères `\\n` à la fin.', why: 'Non : `\\n` n\'est jamais affiché tel quel, c\'est le code du saut de ligne.' }
    ]
  },
  {
    id: 'env-write-welcome', type: 'lines', title: 'Écris le programme, ligne par ligne', skills: ['env.structure', 'env.printf'],
    intro: `À toi : tu vas réécrire le programme du Listing 1 **de mémoire**, une ligne à la fois. Après chaque ligne correcte, une explication te rappelle son rôle. Les espaces n'ont pas d'importance (sauf dans le texte entre guillemets).`,
    steps: [
      { ask: 'Ligne 1 : inclus la bibliothèque d\'**entrées-sorties standard**, celle qui déclare `printf`.', expect: ['#include <stdio.h>'], hint: 'Une directive du préprocesseur commence par `#`, puis le mot `include`, puis le nom du fichier entre chevrons.',
        mistakes: [['^\\s*include', 'Il manque le dièse `#` au début : toutes les directives du préprocesseur commencent par `#`.'], ['"stdio', 'Pour un fichier d\'en-tête du système, on écrit son nom entre chevrons `< >`. Les guillemets sont réservés à tes propres fichiers `.h`.'], [';\\s*$', 'Pas de point-virgule après une directive `#include` : elle se termine avec la ligne.'], ['studio', 'Attention à l\'orthographe : c\'est `stdio` (*standard input/output*), pas « studio » ! Erreur très classique.']],
        expl: '`#include <stdio.h>` : le préprocesseur recopie ici les déclarations de la bibliothèque d\'entrées-sorties, dont `printf`.' },
      { ask: 'Ligne 2 : inclus la **bibliothèque standard** (celle qui définit `EXIT_SUCCESS`).', expect: ['#include <stdlib.h>'], hint: 'Même forme que la ligne 1, avec `stdlib.h` (*standard library*).',
        mistakes: [['^\\s*include', 'Il manque le `#` au début.'], [';\\s*$', 'Pas de `;` après un `#include`.']],
        expl: '`stdlib.h` définit `EXIT_SUCCESS` et `EXIT_FAILURE`, et déclare `malloc`, `free`, `exit`, `rand`…' },
      { ask: 'Ligne 3 : commence la fonction principale. Elle renvoie un entier, s\'appelle `main`, ne prend aucun paramètre (`void`), et son corps commence par une accolade (sur la même ligne).', expect: ['int main(void) {', 'int main() {'], show: 'int main(void) {', hint: 'Type de retour, nom, parenthèses avec `void`, accolade ouvrante : `int main(…) {`',
        mistakes: [['^\\s*void\\s+main', '`main` doit renvoyer un `int` (le code de retour du programme), pas `void`.'], ['^\\s*int\\s+main\\s*\\([^)]*\\)\\s*$', 'Il manque l\'accolade ouvrante `{` qui commence le corps de la fonction.'], ['\\)\\s*;', 'Pas de `;` ici : on ne termine pas une instruction, on commence la définition de la fonction.'], ['Main', 'Le C distingue majuscules et minuscules : c\'est `main`, tout en minuscules.']],
        expl: '`int main(void) {` : début de la fonction `main`, point d\'entrée du programme. `int` = elle renvoie un entier ; `(void)` = sans paramètre ; `{` ouvre le corps.' },
      { ask: 'Ligne 4 (indentée dans `main`) : affiche exactement `Welcome to the C Programming Course`, suivi d\'un **saut de ligne**.', expect: ['printf("Welcome to the C Programming Course\\n");'], indent: '    ', hint: 'Appelle `printf` avec la chaîne entre guillemets doubles ; le saut de ligne s\'écrit `\\n` à la fin de la chaîne ; termine par `;`.',
        mistakes: [['Course"\\s*\\)', 'Le texte est bon, mais il manque le saut de ligne `\\n` à la fin de la chaîne (avant le guillemet fermant).'], ['/n', 'Le saut de ligne s\'écrit avec un **anti**slash : `\\n`, pas `/n`.'], ["printf\\s*\\(\\s*'", 'Une chaîne de caractères s\'écrit entre guillemets **doubles** `"…"`. Les apostrophes sont pour un seul caractère.'], ['Printf|PRINTF', 'C\'est `printf` en minuscules : le C distingue les majuscules.'], ['print\\s*\\(', 'La fonction s\'appelle `printf` (avec un f, pour *formatted*), pas `print`.']],
        expl: '`printf("…\\n");` affiche le texte puis passe à la ligne. Le `;` termine l\'instruction.' },
      { ask: 'Ligne 5 (indentée) : termine le programme en renvoyant le code de succès, avec la constante de `stdlib.h`.', expect: ['return EXIT_SUCCESS;', 'return 0;'], indent: '    ', show: 'return EXIT_SUCCESS;', hint: '`return` suivi de la constante `EXIT_SUCCESS`, puis `;`.',
        mistakes: [['return\\s*\\(', 'Les parenthèses ne sont pas nécessaires avec `return` (ce n\'est pas une fonction) : `return EXIT_SUCCESS;`.'], ['exit_success', 'La constante s\'écrit en majuscules : `EXIT_SUCCESS`.']],
        expl: '`return EXIT_SUCCESS;` termine `main` : le programme s\'arrête et renvoie 0 (« succès ») au système. `return 0;` est équivalent.' },
      { ask: 'Ligne 6 : ferme le corps de la fonction `main`.', expect: ['}'], hint: 'Un seul caractère : l\'accolade fermante.', expl: 'Chaque `{` doit avoir son `}`.' }
    ],
    final: 'Tu viens d\'écrire ton premier programme C complet, de mémoire. Garde cette structure en tête : on la réutilisera dans **tous** les exercices.'
  },
  {
    id: 'env-tp-ex1', type: 'shell', title: 'TP exercice 1 : compiler et exécuter', skills: ['env.compile', 'env.run'],
    files: { 'welcome.c': WELCOME }, edit: 'welcome.c', noRunButton: true,
    q: `C'est l'**exercice 1 du TP**. Le fichier \`welcome.c\` contient le Listing 1 (tu le vois dans l'éditeur). Il reste à le **compiler** puis à l'**exécuter**, en tapant les commandes dans le terminal (en bas à droite : clique dedans pour écrire).

Les commandes à connaître :

\`\`\`term
gcc welcome.c
\`\`\`

- \`gcc\` : le **compilateur** (*GNU Compiler Collection*).
- \`welcome.c\` : le fichier **source** à compiler.

Si tout va bien, gcc n'affiche **rien** (en informatique, « pas de nouvelles, bonnes nouvelles ») et crée l'exécutable \`a.out\` (le nom par défaut, hérité de l'histoire d'Unix : *assembler output*).

\`\`\`term
./a.out
\`\`\`

- \`.\` désigne le **dossier courant** et \`/\` sépare le dossier du nom du fichier : \`./a.out\` veut dire « le programme a.out qui est **ici** ». Sans \`./\`, le terminal cherche le programme dans les dossiers du système et répond \`command not found\`.`,
    goals: [
      { id: 'ls', text: 'Tape `ls` pour **lister** les fichiers du dossier : tu dois voir `welcome.c`.', check: (ev) => ev.type === 'cmd' && ev.name === 'ls', expl: '`ls` (*list*) affiche le contenu du dossier courant.' },
      { id: 'gcc', text: 'Compile avec `gcc welcome.c`.', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'a.out' && ev.args.includes('welcome.c'), expl: 'gcc n\'a rien affiché : la compilation a réussi. Un fichier `a.out` vient d\'apparaître (vérifie avec `ls`).' },
      { id: 'run', after: 'gcc', text: 'Exécute le programme avec `./a.out`.', check: (ev) => ev.type === 'run' && ev.name === './a.out' && ev.result && /Welcome/.test(ev.result.stdout), expl: 'Le programme a affiché sa phrase, puis s\'est terminé : l\'invite `$` réapparaît.' }
    ],
    after: `> [!retenir]
> \`gcc fichier.c\` compile (et crée \`a.out\`) ; \`./a.out\` exécute. Après **chaque** modification du code source : recompiler, puis relancer.`
  },
  {
    id: 'env-gcc-options', type: 'lesson', title: 'Les options de gcc : -o, -Wall, -Wextra', skills: ['env.compile'],
    body: `## Une option change le comportement d'une commande

Une **option** est un mot qui commence par un tiret \`-\` et qui modifie ce que fait la commande. Les options les plus utiles de gcc :

\`\`\`term
gcc -Wall -Wextra welcome.c -o welcome
\`\`\`

- \`-o welcome\` : *output* — le nom du fichier exécutable à créer. Ici \`welcome\` au lieu de \`a.out\`. **Le nom qui suit \`-o\` est celui du fichier produit** : attention à ne jamais écrire \`-o welcome.c\`, gcc **écraserait ton code source** par le programme compilé !
- \`-Wall\` : *Warnings all* — active la plupart des **avertissements**. Un avertissement (*warning*) n'empêche pas la compilation, mais signale un code suspect qui cache très souvent un bug (variable non initialisée, format de printf faux, \`=\` au lieu de \`==\`…).
- \`-Wextra\` : encore plus d'avertissements.

L'ordre des options n'a pas d'importance : \`gcc welcome.c -o welcome -Wall\` fait la même chose.

> [!astuce]
> Compile **toujours** avec \`-Wall -Wextra\` et lis tous les avertissements : c'est gratuit, et ça t'évite des heures de débogage. Sur ce site, le bouton « Exécuter » compile avec ces options.

## Erreur ou avertissement ?

- \`error\` : le code n'est pas du C valide. **Aucun exécutable n'est créé** (et si un ancien \`a.out\` existe, c'est l'ancienne version qui se lancera !).
- \`warning\` : le code compile, l'exécutable est créé, mais gcc a repéré quelque chose de louche.

Un message de gcc se lit ainsi :

\`\`\`term
welcome.c:5:5: error: expected ';' before 'return'
\`\`\`

\`fichier:ligne:colonne: type: message\`. Ici : dans \`welcome.c\`, ligne 5, colonne 5, une **erreur** : « point-virgule attendu avant \`return\` ». L'erreur est souvent signalée **au début de la ligne suivante** : c'est là que gcc s'aperçoit qu'il manque quelque chose.`
  },
  {
    id: 'env-tp-ex2', type: 'shell', title: 'TP exercice 2 : nommer l\'exécutable', skills: ['env.compile', 'env.run'],
    files: { 'welcome.c': WELCOME }, edit: 'welcome.c', noRunButton: true,
    q: `**Exercice 2 du TP** : changer les options de gcc pour que le programme généré s'appelle \`welcome\` au lieu de \`a.out\`. Puis l'exécuter.`,
    goals: [
      { id: 'gcc', text: 'Compile `welcome.c` en un exécutable nommé `welcome` (option `-o`).', check: (ev) => ev.type === 'gcc' && ev.ok && ev.out === 'welcome', expl: '`-o welcome` : le fichier produit s\'appelle `welcome`.' },
      { id: 'run', after: 'gcc', text: 'Exécute `welcome`.', check: (ev) => ev.type === 'run' && ev.name === './welcome', expl: 'Comme pour `a.out`, il faut `./` devant le nom.' }
    ]
  },
  {
    id: 'env-exit-code', type: 'lesson', title: 'Le code de retour et echo $?', skills: ['env.exit'],
    body: `Quand un programme se termine, il renvoie au terminal un **code de retour** (un entier) : c'est la valeur du \`return\` de \`main\`. Par convention :

- **0** signifie « tout s'est bien passé » (\`EXIT_SUCCESS\`) ;
- toute autre valeur signale une erreur (\`EXIT_FAILURE\` vaut 1).

Le terminal garde ce code dans une variable spéciale, \`$?\`. Pour l'afficher :

\`\`\`term
echo $?
\`\`\`

- \`echo\` affiche ce qu'on lui donne ;
- \`$?\` est remplacé par le code de retour de la **dernière** commande exécutée.

> [!attention]
> \`$?\` change après **chaque** commande : si tu tapes \`ls\` entre \`./welcome\` et \`echo $?\`, tu obtiens le code de retour de \`ls\` (0), pas celui de ton programme.

Le code de retour est un nombre de **0 à 255** (un octet) : \`return 256;\` donne 0, \`return 300;\` donne 44 (300 − 256), \`return -1;\` donne 255. Si le programme plante (par exemple une erreur de segmentation), le terminal indique 128 + le numéro du signal : 139 pour « Segmentation fault ».`
  },
  {
    id: 'env-tp-ex3', type: 'shell', title: 'TP exercice 3 : observer le code de retour', skills: ['env.exit', 'env.compile', 'env.run'],
    files: { 'welcome.c': WELCOME }, edit: 'welcome.c', noRunButton: true,
    q: `**Exercice 3 du TP**, depuis le terminal :

1. Compile \`welcome.c\` en \`welcome\`, exécute \`./welcome\`, puis \`echo $?\` : note la valeur.
2. Dans l'éditeur, remplace \`EXIT_SUCCESS\` par \`23\`.
3. Recompile, exécute, puis \`echo $?\` : note la nouvelle valeur.

> [!astuce]
> Dans le terminal, la flèche **↑** rappelle les commandes précédentes : pratique pour recompiler sans tout retaper.
> La touche **Tab** complète ce que tu tapes : \`gcc wel\` puis **Tab** donne \`gcc welcome.c\`. S'il y a plusieurs possibilités, appuie deux fois sur **Tab** pour les voir.`,
    goals: [
      { id: 'zero', text: 'Après `./welcome`, `echo $?` affiche **0**.', check: (ev, ctx) => { if (ev.type !== 'echo' || ev.text !== '0') return false; const r = lastRun(ctx); return !!(r && r.name === './welcome'); }, expl: '0 = `EXIT_SUCCESS` : le programme signale qu\'il s\'est bien terminé.' },
      { id: 'edit', after: 'zero', text: 'Remplace `EXIT_SUCCESS` par `23` dans le code, puis **recompile**.', check: (ev, ctx, ws) => ev.type === 'gcc' && ev.ok && /return\s+23\s*;/.test(ws.code), expl: 'Le code a changé, l\'exécutable a été refabriqué.' },
      { id: 'v23', after: 'edit', text: 'Exécute et vérifie que `echo $?` affiche **23**.', check: (ev, ctx) => { if (ev.type !== 'echo' || ev.text !== '23') return false; const r = lastRun(ctx); return !!r; }, expl: 'La valeur du `return` de `main` est bien le code de retour du programme.' }
    ],
    after: 'Si tu avais oublié de recompiler à l\'étape 3, `echo $?` aurait encore affiché 0 : l\'ancien exécutable ne connaît pas ta modification.'
  },
  {
    id: 'env-qcm-300', type: 'qcm', title: 'Code de retour : piège', skills: ['env.exit'],
    q: 'Un programme se termine par `return 300;`. Qu\'affiche `echo $?` juste après l\'avoir exécuté ?',
    choices: [
      { t: '`300`', why: 'Le code de retour tient sur un octet (0 à 255) : 300 ne rentre pas.' },
      { t: '`44`', ok: true, why: 'Seuls les 8 bits de poids faible sont gardés : 300 − 256 = 44 (autrement dit 300 modulo 256).' },
      { t: '`255`', why: '255 serait le résultat de `return -1;`.' },
      { t: '`0`', why: '0 seulement pour 0, 256, 512…' }
    ]
  },
  {
    id: 'env-predict-1', type: 'predict', title: 'Prédire l\'affichage : les sauts de ligne', skills: ['env.printf'],
    q: 'Qu\'affiche exactement ce programme ? Écris-le ligne par ligne (une ligne vide compte !).',
    code: String.raw`#include <stdio.h>

int main(void)
{
    printf("Bonjour");
    printf("tout le monde\n");
    printf("Au revoir\n\n");
    printf("Fin\n");
    return 0;
}
`,
    rows: 5,
    expl: 'Chaque `printf` affiche son texte **à la suite** du précédent : seul `\\n` fait passer à la ligne. Donc « Bonjour » et « tout le monde » sont collés, et `\\n\\n` produit une ligne vide.'
  },
  {
    id: 'env-predict-2', type: 'predict', title: 'Prédire l\'affichage : un seul printf', skills: ['env.printf'],
    q: 'Et celui-ci ?',
    code: String.raw`#include <stdio.h>

int main(void)
{
    printf("Ligne 1\nLigne 2\n");
    printf("A\tB\n");
    return 0;
}
`,
    rows: 3,
    expl: 'Un seul `printf` peut afficher plusieurs lignes : chaque `\\n` passe à la ligne. `\\t` est une **tabulation** (un grand espace qui aligne le texte sur une colonne multiple de 8) : « A », puis des espaces jusqu\'à la colonne 9, puis « B ».'
  },
  {
    id: 'env-bug-semicolon', type: 'bug', title: 'Chasse au bug : il manque quelque chose', skills: ['env.errors', 'env.structure'],
    q: `Ce programme ne compile pas. Clique sur **Exécuter**, **lis le message de gcc** dans le terminal (fichier, ligne, colonne, message), puis corrige le code. Quand il fonctionne, clique sur **Vérifier**.

Résultat attendu : le programme affiche \`Il manque quelque chose...\` puis passe à la ligne.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    printf("Il manque quelque chose...\n")
    return 0;
}
`,
    tests: [{ name: 'affichage', out: 'Il manque quelque chose...\n' }],
    hints: ['Le message dit `expected \';\' before \'return\'` : gcc attendait un `;` **avant** le mot `return`.', 'L\'instruction `printf(…)` de la ligne 5 ne se termine pas par `;`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    printf("Il manque quelque chose...\n");
    return 0;
}
`,
    after: 'Remarque : gcc signale l\'erreur ligne 6 (devant `return`), alors que l\'oubli est à la fin de la ligne 5. C\'est très fréquent : regarde toujours **aussi la ligne au-dessus** de celle indiquée.'
  },
  {
    id: 'env-bug-include', type: 'bug', title: 'Chasse au bug : un avertissement à ne pas ignorer', skills: ['env.errors', 'env.structure'],
    q: `Ce programme **compile et fonctionne**… mais gcc affiche un **avertissement** (*warning*). Exécute-le, lis l'avertissement, et corrige le code pour qu'il n'y ait **plus aucun avertissement**.`,
    starter: String.raw`int main(void)
{
    printf("Sans include ?\n");
    return 0;
}
`,
    tests: [{ name: 'affichage', out: 'Sans include ?\n' }],
    noWarnings: true,
    hints: ['L\'avertissement dit `implicit declaration of function \'printf\'` : gcc ne connaît pas `printf`, il « devine » ce qu\'elle est.', 'gcc te donne même la solution dans la note qui suit : `include \'<stdio.h>\'`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    printf("Sans include ?\n");
    return 0;
}
`,
    after: '« Implicit declaration » veut dire que gcc a deviné la forme de la fonction. Pour `printf` sa devinette tombe juste, mais pour d\'autres fonctions (qui renvoient un `double` ou un pointeur), le résultat est faux et le programme se comporte n\'importe comment. Les versions récentes de gcc (14 et plus) en font même une **erreur**.'
  },
  {
    id: 'env-bug-print', type: 'bug', title: 'Chasse au bug : erreur à l\'édition de liens', skills: ['env.errors'],
    q: `Cette fois, le message est différent : il ne vient pas du compilateur proprement dit mais de l'**éditeur de liens** (\`ld\`), la dernière étape de gcc qui assemble ton code avec celui de la bibliothèque. Exécute, lis, corrige.

Résultat attendu : \`Bonjour\` puis un saut de ligne.`,
    starter: String.raw`#include <stdio.h>

int main(void)
{
    print("Bonjour\n");
    return 0;
}
`,
    tests: [{ name: 'affichage', out: 'Bonjour\n' }],
    noWarnings: true,
    hints: ['`undefined reference to \'print\'` : l\'éditeur de liens cherche une fonction nommée `print`… qui n\'existe nulle part.', 'La fonction d\'affichage s\'appelle `printf`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    printf("Bonjour\n");
    return 0;
}
`,
    after: '`undefined reference to …` = tu appelles une fonction qui n\'existe pas (faute de frappe, ou fonction jamais écrite, ou bibliothèque oubliée comme `-lm` pour les maths). `collect2: error: ld returned 1 exit status` est juste la conclusion : « l\'édition de liens a échoué ».'
  },
  {
    id: 'env-bug-brace', type: 'bug', title: 'Chasse au bug : la fin du fichier', skills: ['env.errors', 'env.structure'],
    q: 'Encore une erreur de compilation. Le programme doit afficher `Presque !` puis un saut de ligne.',
    starter: String.raw`#include <stdio.h>

int main(void)
{
    printf("Presque !\n");
    return 0;
`,
    tests: [{ name: 'affichage', out: 'Presque !\n' }],
    hints: ['`expected declaration or statement at end of input` : gcc arrive à la fin du fichier alors qu\'il attend encore la suite.', 'Compte les accolades : chaque `{` doit avoir son `}`.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    printf("Presque !\n");
    return 0;
}
`
  },
  {
    id: 'env-code-stars', type: 'code', title: 'Ton premier programme sans modèle', skills: ['env.printf', 'env.structure'],
    q: `Écris **entièrement** un programme qui affiche exactement ce dessin :

\`\`\`term
*****
* C *
*****
\`\`\`

(5 étoiles ; puis étoile, espace, C, espace, étoile ; puis 5 étoiles.) Pense aux \`#include\`, à \`main\`, aux \`\\n\` et au \`return\`.`,
    starter: '',
    tests: [{ name: 'dessin', out: '*****\n* C *\n*****\n' }],
    noWarnings: true,
    hints: ['Commence par la structure : `#include <stdio.h>`, puis `int main(void) {` … `}`.', 'Tu peux faire un `printf` par ligne : `printf("*****\\n");`', 'N\'oublie pas `return 0;` avant l\'accolade fermante.'],
    solution: String.raw`#include <stdio.h>

int main(void)
{
    printf("*****\n");
    printf("* C *\n");
    printf("*****\n");
    return 0;
}
`
  },
  {
    id: 'env-qcm-recompile', type: 'qcm', title: 'Le piège de la recompilation', skills: ['env.compile', 'env.run'],
    q: 'Tu modifies `welcome.c` pour afficher « Salut », tu enregistres, puis tu tapes directement `./a.out`. Que se passe-t-il ?',
    choices: [
      { t: 'Le programme affiche « Salut ».', why: 'Non : `a.out` est l\'ancien exécutable, fabriqué avant ta modification.' },
      { t: 'Le programme affiche l\'ancien texte.', ok: true, why: 'Oui : il faut recompiler (`gcc welcome.c`) pour que l\'exécutable prenne en compte la modification.' },
      { t: 'Le terminal recompile automatiquement.', why: 'Non, jamais : c\'est à toi de relancer gcc (plus tard, `make` le fera pour toi).' },
      { t: 'Une erreur : le fichier a changé.', why: 'Aucune erreur : l\'exécutable ne sait même pas que le source a changé.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.env = `## Structure minimale d'un programme

\`\`\`c
#include <stdio.h>     /* printf, scanf…            */
#include <stdlib.h>    /* EXIT_SUCCESS, malloc…     */

int main(void)
{
    printf("Bonjour\\n");
    return 0;          /* ou EXIT_SUCCESS */
}
\`\`\`

- Les lignes \`#…\` sont des directives du **préprocesseur** : pas de \`;\`.
- **Chaque instruction** se termine par \`;\`. Chaque \`{\` a son \`}\`.
- Le C distingue **majuscules et minuscules** : \`main\`, \`printf\`, \`return\`.
- \`\\n\` = saut de ligne, \`\\t\` = tabulation. Sans \`\\n\`, les affichages se collent.

## Compiler et exécuter

\`\`\`term
gcc -Wall -Wextra fichier.c -o prog     # compiler
./prog                                  # exécuter
echo $?                                 # code de retour du dernier programme
\`\`\`

- Sans \`-o\`, l'exécutable s'appelle \`a.out\`.
- \`./\` = « dans le dossier courant ».
- **Recompiler après chaque modification.**
- Jamais \`-o fichier.c\` : ça écrase le code source.

## Lire gcc

- \`fichier.c:5:5: error: …\` → fichier, ligne, colonne. Pas d'exécutable créé.
- \`warning: …\` → l'exécutable est créé, mais le code est suspect : corrige quand même.
- Regarde aussi **la ligne au-dessus** (un \`;\` oublié est signalé sur la ligne suivante).
- \`implicit declaration of function\` → \`#include\` oublié (ou faute de frappe).
- \`undefined reference to\` → fonction inexistante (faute de frappe, \`-lm\` oublié…).
- \`expected declaration or statement at end of input\` → accolade \`}\` manquante.

## Code de retour

- \`return n;\` dans \`main\` → \`echo $?\` affiche \`n\` modulo 256.
- 0 = succès (\`EXIT_SUCCESS\`), 1 = échec (\`EXIT_FAILURE\`), 139 = Segmentation fault.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
