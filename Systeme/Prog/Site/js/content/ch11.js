/* Révisions Prog Système : chapitre 11 — synchronisation et sémaphores (cours, partie 6). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'sync');
ch.intro = 'Deux processus qui touchent à la même mémoire en même temps : le résultat dépend de la chance. Les sémaphores remettent de l\'ordre. Le plus riche des chapitres hors TD : si tu n\'en travailles qu\'un, prends celui-ci.';
const INC = '#include <semaphore.h>\n#include <sys/mman.h>\n#include <sys/wait.h>\n#include <unistd.h>\n#include <stdio.h>\n';
const INCN = '#include <semaphore.h>\n#include <fcntl.h>\n#include <stdlib.h>\n#include <stdio.h>\n';
// donné dans les énoncés à plusieurs sémaphores
const CREER = String.raw`
/* un sémaphore partagé entre le père et ses fils */
sem_t *creer_sem(int valeur)
{
    sem_t *sem = mmap(NULL, sizeof(sem_t), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_init(sem, 1, valeur);
    return sem;
}
`;
const COMPTEUR = (sem) => INC + String.raw`
int main()
{
    int *i = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
` + (sem ? `    sem_t *sem = mmap(NULL, sizeof(sem_t), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_init(sem, 1, 1);
` : '') + `    if (fork() == 0)
    {
        for (int n = 0; n < 500; n++)
${sem ? `        {
            sem_wait(sem);
            *i = *i + 1;
            sem_post(sem);
        }
` : `            *i = *i + 1;
`}        return 0;
    }
    for (int n = 0; n < 500; n++)
${sem ? `    {
        sem_wait(sem);
        *i = *i + 1;
        sem_post(sem);
    }
` : `        *i = *i + 1;
`}    wait(NULL);
    printf("i = %d\\n", *i);
${sem ? '    sem_destroy(sem);\n    munmap(sem, sizeof(sem_t));\n' : ''}    munmap(i, sizeof(int));
    return 0;
}
`;
const lines = (r) => r.stdout.split('\n').filter((l) => l !== '');

ch.items = [
  {
    id: 'sync-lecon-race', type: 'lesson', title: 'i = 3, 4 ou 5 ?', skills: ['sync.race'],
    body: `## Le problème

\`i\` est dans une zone partagée et vaut 4. Au même moment, P1 fait \`i = i + 1;\` et P2 fait \`i = i - 1;\`. Combien vaut \`i\` à la fin ?

On a envie de répondre 4. En réalité : **3, 4 ou 5**.

## Pourquoi

Une instruction comme \`i = i + 1;\` se fait en **trois** temps :

1. **lire** \`i\` en mémoire ;
2. **calculer** \`i + 1\` ;
3. **écrire** le résultat dans \`i\`.

L'ordonnanceur peut changer de processus **entre** deux de ces étapes :

| Temps | P1 (\`i + 1\`) | P2 (\`i - 1\`) | \`i\` |
|---|---|---|---|
| 1 | lit 4 | | 4 |
| 2 | | lit 4 | 4 |
| 3 | écrit 5 | | 5 |
| 4 | | écrit 3 | **3** |

P2 a travaillé avec une valeur **périmée** : la modification de P1 est perdue. Si P1 écrit en dernier, c'est 5. Si l'un fait ses trois étapes avant l'autre, c'est 4.

> [!retenir] Le vocabulaire
> - **Section critique** : les instructions qu'un seul processus à la fois doit exécuter (ici \`i = i + 1;\`).
> - **Exclusion mutuelle** (*mutex*) : le mécanisme qui le garantit.

## Le voir pour de vrai

Dans le programme ci-dessous, le père et le fils ajoutent chacun 500 fois 1. On devrait obtenir 1000. Lance-le plusieurs fois.`,
    after: `Des additions se perdent, et jamais le même nombre. C'est ce qui rend ces bugs pénibles : le programme peut marcher cent fois, puis se tromper.

> [!astuce] Sur ta machine
> Remplace 500 par 1000000 : avec 500 tours, un vrai processeur a fini avant que l'autre processus démarre, et l'erreur ne se voit presque jamais. Elle est là quand même.

> [!attention] printf n'y est pour rien
> Le \`wait(NULL)\` est bien là, et la mémoire est bien partagée. Le problème est uniquement que les deux écrivent **en même temps**.`,
    showCode: true,
    tryCode: COMPTEUR(false)
  },
  {
    id: 'sync-qcm-valeurs', type: 'qcm', title: 'Toutes les valeurs possibles', skills: ['sync.race'],
    q: '`i` vaut 4, en mémoire partagée. P1 exécute `i = i + 1;`, P2 exécute `i = i * 2;` en même temps. Quelles sont les valeurs finales possibles ?',
    choices: [
      { t: 'Seulement 10', why: 'C\'est le cas où P1 passe entièrement en premier : (4 + 1) × 2.' },
      { t: '9 ou 10', why: 'Ce sont les deux cas où l\'un passe entièrement avant l\'autre. Il y a aussi ceux où ils se mélangent.' },
      { t: '5, 8, 9 ou 10', ok: true, why: 'L\'un après l\'autre : 10 (P1 d\'abord) ou 9 (P2 d\'abord : 4 × 2 + 1). Mélangés, les deux lisent 4 : la valeur finale est celle du dernier qui écrit, 5 ou 8.' },
      { t: 'N\'importe quelle valeur', why: 'Il n\'y a que quelques entrelacements possibles : on peut les énumérer.' }
    ],
    expl: 'La méthode : d\'abord les ordres « l\'un après l\'autre », puis le cas où les deux ont lu la même valeur de départ.'
  },
  {
    id: 'sync-lecon-algo', type: 'lesson', title: 'Sans sémaphore : quatre idées', skills: ['sync.algo'],
    body: `## Solution 1 : chacun son tour

Une variable partagée \`p\` dit à qui c'est.

\`\`\`text
p = 0
Début Pi
    Tant que (p != i) on boucle
    Section critique
    p = 1 - i
\`\`\`

Exclusion garantie. **Mais** l'alternance est forcée : si P1 n'a rien à faire, P0 ne peut pas entrer deux fois de suite.

## Solution 2 : lever la main

Deux drapeaux : \`b[i]\` vaut vrai quand Pi veut entrer.

\`\`\`text
b[0] = b[1] = faux
Début Pi
    b[i] = vrai
    Tant que (b[1 - i] == vrai) on boucle
    Section critique
    b[i] = faux
\`\`\`

On entre dès qu'on est seul. **Mais** si les deux lèvent la main en même temps, chacun attend l'autre : **interblocage**.

## Solution 3 : Dekker, puis Peterson

On combine les deux : un drapeau **et** un tour, pour départager. La version de **Peterson** est la plus courte :

\`\`\`text
b[0] = b[1] = faux
p = 0
Début Pi
    b[i] = vrai                                     je veux entrer
    p = 1 - i                                       mais je te laisse passer
    Tant que (b[1 - i] == vrai et p != i) on boucle
    Section critique
    b[i] = faux
\`\`\`

J'attends seulement si l'autre veut entrer **et** que c'est son tour. Comme \`p\` ne peut avoir qu'une valeur, l'un des deux passe forcément. (Dekker, historiquement la première solution : si l'autre veut entrer et que ce n'est pas mon tour, je **baisse** mon drapeau, j'attends mon tour, et je le relève.)

## Solution 4 : le boulanger (Lamport)

Pour plus de deux processus : chacun prend un **ticket**, comme dans une boulangerie : le plus grand numéro déjà distribué, plus 1. Le plus petit numéro passe. À égalité (deux tickets pris en même temps), c'est le plus petit numéro de **processus**.

> [!attention] Comparer deux tickets
> On compare des couples (numéro du ticket, numéro du processus) : (a, b) passe avant (c, d) si a < c, **ou** si a = c et b < d. (La formule du diaporama est un raccourci qui ne marche pas toujours.)

> [!retenir] Leur défaut commun
> L'**attente active** : « on boucle » consomme du processeur pour rien. C'est pour ça qu'on utilise des **sémaphores**, qui endorment le processus.`
  },
  {
    id: 'sync-qcm-tour', type: 'qcm', title: 'Chacun son tour', skills: ['sync.algo'],
    q: 'Avec la solution 1 (« chacun son tour »), P0 vient de sortir de sa section critique et veut y retourner. P1 est occupé à un long calcul et n\'en a pas besoin. Que se passe-t-il ?',
    choices: [
      { t: 'P0 entre tout de suite, la place est libre', why: 'La place est libre, mais `p` vaut 1 : l\'algorithme ne regarde que `p`.' },
      { t: 'P0 attend que P1 soit passé, même si la place est libre', ok: true, why: 'En sortant, P0 a mis `p` à 1. Seul P1 peut le remettre à 0, en passant à son tour.' },
      { t: 'Interblocage définitif', why: 'P1 finira peut-être par entrer, ce qui débloquera P0. C\'est une attente inutile, pas forcément définitive.' },
      { t: 'Les deux sont en section critique', why: 'Impossible : `p` n\'a qu\'une valeur.' }
    ]
  },
  {
    id: 'sync-qcm-peterson', type: 'qcm', title: 'Dérouler Peterson', skills: ['sync.algo'],
    q: 'P0 et P1 exécutent l\'algorithme de Peterson, dans cet ordre. Qui entre en premier dans la section critique ?',
    code: `1.  P0 : b[0] = vrai
2.  P1 : b[1] = vrai
3.  P1 : p = 0
4.  P0 : p = 1
5.  P0 et P1 arrivent au « Tant que (b[1 - i] == vrai et p != i) »`,
    choices: [
      { t: 'P0', why: 'Pour P0 (i = 0) : `b[1]` est vrai **et** `p` (1) est différent de 0 → il boucle.' },
      { t: 'P1', ok: true, why: 'Pour P1 (i = 1) : `b[0]` est vrai, mais `p` vaut 1, donc `p != 1` est faux → il passe. P0 entrera quand P1 mettra `b[1]` à faux.' },
      { t: 'Les deux', why: '`p` vaut 1 pour tout le monde : la condition ne peut pas être fausse pour les deux à la fois.' },
      { t: 'Aucun : interblocage', why: 'C\'est le défaut de la solution 2 ; ici la variable `p` départage.' }
    ],
    expl: 'Le **dernier** à écrire dans `p` a dit « je te laisse passer » : c\'est lui qui attend.'
  },
  {
    id: 'sync-qcm-boulanger', type: 'qcm', title: 'À la boulangerie', skills: ['sync.algo'],
    q: 'Avec l\'algorithme du boulanger, les tickets sont : P0 → 3, P1 → 2, P2 → 2, P3 → 0 (P3 ne demande rien). Dans quel ordre passent-ils ?',
    choices: [
      { t: 'P3, P1, P2, P0', why: 'Un ticket à 0 veut dire « je ne demande pas à entrer » : P3 est ignoré.' },
      { t: 'P0, P1, P2', why: 'C\'est le plus **petit** ticket qui passe.' },
      { t: 'P1, P2, P0', ok: true, why: 'P1 et P2 ont le même ticket : le plus petit numéro de processus passe d\'abord. Puis P0.' },
      { t: 'P1 et P2 ensemble, puis P0', why: 'Il faut les départager, sinon il n\'y a plus d\'exclusion mutuelle.' }
    ]
  },
  {
    id: 'sync-lecon-sem', type: 'lesson', title: 'Les sémaphores', skills: ['sync.sem', 'sync.race'],
    body: `## L'idée

Un sémaphore (Dijkstra, 1965), c'est un **nombre** et une **file d'attente**. Imagine une boîte de **jetons** :

| | Nom du cours | En C | Effet |
|---|---|---|---|
| Prendre un jeton | **P** (Prise, *Wait*) | \`sem_wait(sem)\` | s'il n'y en a plus, on **s'endort** jusqu'à ce qu'il y en ait un |
| Rendre un jeton | **V** (Validation, *Signal*) | \`sem_post(sem)\` | si quelqu'un dormait, il est **réveillé** |

Contrairement à \`while (…);\`, un processus endormi ne consomme rien.

## L'exclusion mutuelle

Un seul jeton :

\`\`\`text
Semaphore s(1)
Début Pi
    P(s)
    Section critique
    V(s)
\`\`\`

## En C, entre un père et son fils

Le sémaphore doit être vu par les deux : il faut le mettre **en mémoire partagée**. C'est l'exemple du cours :`,
    annot: [
      { code: 'sem_t *sem = mmap(NULL, sizeof(sem_t), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);', expl: 'De la place partagée pour un sémaphore, avant le `fork`.', words: [['sem_t', 'Le type d\'un sémaphore, dans `<semaphore.h>`.']] },
      { code: 'int *i = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);', expl: 'Et la variable partagée.' },
      { code: '*i = 4;', expl: '' },
      { code: 'sem_init(sem, 1, 1);', expl: 'Prépare le sémaphore.', words: [['1, 1', 'Le premier 1 : partagé entre **processus** (0 : entre threads). Le second : la valeur de départ, donc **un** jeton.']] },
      { code: 'if (fork() == 0)', expl: '' },
      { code: '{', expl: '' },
      { code: '    sem_wait(sem);', expl: 'Prend le jeton, ou s\'endort.' },
      { code: '    *i = *i + 1;', expl: 'La section critique : personne d\'autre ne peut y être.' },
      { code: '    sem_post(sem);', expl: 'Rend le jeton.' },
      { code: '    return 0;', expl: '' },
      { code: '}', expl: '' },
      { code: 'sem_wait(sem);', expl: 'Le père utilise **le même** sémaphore.' },
      { code: '*i = *i - 1;', expl: '' },
      { code: 'sem_post(sem);', expl: '' },
      { code: 'wait(NULL);', expl: '' },
      { code: 'sem_destroy(sem);', expl: 'Détruit le sémaphore : un seul processus, quand plus personne ne s\'en sert.' },
      { code: 'munmap(sem, sizeof(sem_t));', expl: 'Le cours écrit `sizeof(sem)`, qui est la taille d\'un **pointeur** (8). La bonne taille est `sizeof(sem_t)`.' },
      { code: 'munmap(i, sizeof(int));', expl: '' }
    ],
    after: `Maintenant, \`i\` vaut **toujours** 4 à la fin.

> [!attention] Négatif ou pas ?
> Dans la théorie, P enlève 1 puis s'endort si le résultat est **négatif** ; V ajoute 1 et réveille quelqu'un si le résultat est **≤ 0**. Sous Linux, la valeur s'arrête à 0. Le comportement est le même : avec **0** jeton, \`sem_wait\` bloque. (Le diaporama dit « ≥ 0 on continue » : il faut lire **> 0**.)

Autres fonctions :

- \`sem_trywait(sem)\` : essaie sans bloquer ; renvoie -1 s'il n'y a plus de jeton.
- \`sem_timedwait(sem, &date)\` : attend, mais pas au-delà d'une date.
- \`sem_getvalue(sem, &n)\` : met la valeur actuelle dans \`n\`.

Toutes renvoient 0 si tout va bien, -1 sinon (avec \`errno\`).`,
    tryCode: COMPTEUR(true)
  },
  {
    id: 'sync-predict-sem', type: 'predict', title: 'Combien de jetons ?', skills: ['sync.sem'],
    q: 'Un seul processus manipule ce sémaphore. Qu\'affiche-t-il ?',
    code: '#include <semaphore.h>\n#include <stdio.h>\n' + String.raw`
int main()
{
    sem_t sem;
    int n;
    sem_init(&sem, 0, 2);
    sem_wait(&sem);
    sem_post(&sem);
    sem_post(&sem);
    sem_getvalue(&sem, &n);
    printf("%d\n", n);
    for (int i = 0; i < 4; i++)
        printf("%d ", sem_trywait(&sem));
    printf("\n");
    sem_getvalue(&sem, &n);
    printf("%d\n", n);
    return 0;
}
`, rows: 4,
    expl: '2 − 1 + 1 + 1 = **3** jetons. Les trois premiers `sem_trywait` réussissent (0), le quatrième échoue (-1) sans bloquer. Il reste 0. Rien n\'empêche un sémaphore de dépasser sa valeur de départ.'
  },
  {
    id: 'sync-code-mutex', type: 'code', title: 'Protéger le compteur', skills: ['sync.race', 'sync.sem'],
    q: 'Le père et le fils ajoutent chacun 500 fois 1 à `i`, mais on n\'obtient pas 1000. Ajoute un sémaphore pour que le résultat soit **toujours** `i = 1000`.',
    starter: COMPTEUR(false),
    tests: [{ name: 'toujours 1000', out: 'i = 1000\n', scheds: ['hasard', 'pere', 'fils'] }],
    must: [['sem_init\\s*\\(', 'Initialise le sémaphore avec `sem_init`.'], ['sem_wait\\s*\\(', 'Prends le jeton avec `sem_wait`.'], ['sem_post\\s*\\(', 'Rends-le avec `sem_post`.']],
    noWarnings: true,
    hints: ['Le sémaphore doit être dans une zone `mmap` partagée, créée avant le `fork`.', '`sem_init(sem, 1, 1);` : partagé entre processus, un jeton.', '`sem_wait` et `sem_post` entourent `*i = *i + 1;` dans les **deux** boucles.'],
    solution: COMPTEUR(true),
    solExpl: 'On pourrait aussi mettre `sem_wait` avant la boucle et `sem_post` après : le résultat serait juste, mais le père attendrait que le fils ait **tout** fini. Une section critique doit être la plus courte possible.'
  },
  {
    id: 'sync-bug-prive', type: 'bug', title: 'Un sémaphore qui ne sert à rien', skills: ['sync.sem', 'fork.copy'],
    q: 'Les `sem_wait` et `sem_post` sont bien placés, et pourtant le total n\'est pas toujours 1000. Trouve pourquoi.',
    starter: COMPTEUR(true).replace('    sem_t *sem = mmap(NULL, sizeof(sem_t), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);\n    sem_init(sem, 1, 1);\n', '    sem_t sem;\n    sem_init(&sem, 1, 1);\n').replace(/sem_(wait|post|destroy)\(sem\)/g, 'sem_$1(&sem)').replace('    munmap(sem, sizeof(sem_t));\n', ''),
    tests: [{ name: 'toujours 1000', out: 'i = 1000\n', scheds: ['hasard', 'pere', 'fils'] }],
    must: [['sem_wait\\s*\\(', 'Garde le sémaphore.']],
    noWarnings: true,
    hints: ['Où est rangé le sémaphore ? Que devient une variable ordinaire après un `fork` ?', 'Le 1 de `sem_init(&sem, 1, 1)` ne suffit pas : « il faut que le sémaphore soit en mémoire partagée » (cours).', '`sem_t *sem = mmap(NULL, sizeof(sem_t), …);`'],
    solution: COMPTEUR(true),
    solExpl: '`sem` était une variable locale : après le `fork`, chacun avait **le sien**, avec son propre jeton. Personne n\'attendait personne.'
  },
  {
    id: 'sync-lecon-patterns', type: 'lesson', title: 'Une valeur de départ, un usage', skills: ['sync.patterns'],
    body: `## Tout est dans la valeur de départ

| Problème | Départ | Schéma |
|---|---|---|
| **Exclusion mutuelle** : un seul à la fois | 1 | P, section critique, V |
| **Cohorte** : au plus \`n\` à la fois (un parking) | n | P, action, V |
| **Passage de témoin** : B attend que A ait fini | 0 | A : action, V — B : P, action |
| **Rendez-vous** : A et B s'attendent | 0 et 0 | A : V(sa), P(sb) — B : V(sb), P(sa) |
| **Producteur / consommateur** | n et 0 | voir plus loin |

## Le passage de témoin

C'est le plus utile : il remplace tous les \`sleep\` douteux. Le sémaphore démarre à **0** : \`sem_wait\` bloque donc tout de suite, jusqu'à ce que l'autre fasse \`sem_post\`.

\`\`\`c
sem_t *pret = creer_sem(0);
if (fork() == 0)
{
    sem_wait(pret);                 // attend le signal du père
    printf("Recu : %d\\n", *valeur);
    return 0;
}
*valeur = 42;
sem_post(pret);                     // c'est prêt !
wait(NULL);
\`\`\`

Peu importe qui arrive en premier : si le père est plus rapide, le jeton **attend** le fils.

> [!retenir] Celui qui prend n'est pas celui qui rend
> Dans l'exclusion mutuelle, le même processus fait P puis V. Dans le passage de témoin, l'un fait V, **l'autre** fait P.

## Une petite fonction pour gagner du temps

Avec plusieurs sémaphores, on répète le même \`mmap\`. Autant l'écrire une fois (elle sera donnée dans les exercices) :

\`\`\`c${CREER}\`\`\``
  },
  {
    id: 'sync-qcm-init', type: 'qcm', title: 'Quelle valeur de départ ?', skills: ['sync.patterns'],
    q: 'Une imprimerie a 3 imprimantes et 10 processus qui veulent imprimer. Quel sémaphore utiliser ?',
    choices: [
      { t: 'Un sémaphore à 0', why: 'Tout le monde serait bloqué dès le départ : 0 sert à attendre un **événement**.' },
      { t: 'Un sémaphore à 1', why: 'Une seule imprimante serait utilisée à la fois.' },
      { t: 'Un sémaphore à 3', ok: true, why: 'Un jeton par imprimante : c\'est le problème de la **cohorte**. Le quatrième attend qu\'une se libère.' },
      { t: 'Un sémaphore à 10', why: 'Les 10 passeraient en même temps, pour 3 imprimantes.' }
    ]
  },
  {
    id: 'sync-code-temoin', type: 'code', title: 'Passer le témoin', skills: ['sync.patterns', 'sync.sem'],
    q: `Le père calcule une valeur (ça lui prend une seconde), le fils doit l'afficher. Pour l'instant, le fils n'attend pas et affiche \`Recu : 0\`.

Synchronise-les avec un sémaphore pour afficher \`Recu : 42\`. Sans \`sleep\` dans le fils, et sans boucle d'attente.`,
    starter: INC + CREER + String.raw`
int main()
{
    int *valeur = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (fork() == 0)
    {
        printf("Recu : %d\n", *valeur);
        return 0;
    }
    sleep(1);
    *valeur = 42;
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'le fils attend la valeur', out: 'Recu : 42\n', check: (r, code) => (code.match(/\bsleep\s*\(/g) || []).length <= 1 || 'Pas de `sleep` en plus : c\'est le sémaphore qui doit faire attendre le fils.' }],
    must: [['sem_wait\\s*\\(', 'Le fils doit attendre avec `sem_wait`.'], ['sem_post\\s*\\(', 'Le père doit prévenir avec `sem_post`.']],
    noWarnings: true,
    hints: ['Quelle valeur de départ pour que `sem_wait` bloque tout de suite ?', '`sem_t *pret = creer_sem(0);`, **avant** le `fork`.', 'Fils : `sem_wait(pret);` avant le `printf`. Père : `sem_post(pret);` **après** `*valeur = 42;`.'],
    solution: INC + CREER + String.raw`
int main()
{
    int *valeur = mmap(NULL, sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_t *pret = creer_sem(0);
    if (fork() == 0)
    {
        sem_wait(pret);
        printf("Recu : %d\n", *valeur);
        return 0;
    }
    sleep(1);
    *valeur = 42;
    sem_post(pret);
    wait(NULL);
    return 0;
}
`
  },
  {
    id: 'sync-code-chaine', type: 'code', title: 'Trois fils dans l\'ordre', skills: ['sync.patterns', 'fork.loop'],
    q: `Le père crée trois fils en même temps. Le fils 1 met du temps à démarrer, et pourtant on veut **toujours** cet affichage :

\`\`\`text
fils 1
fils 2
fils 3
\`\`\`

Ajoute des sémaphores : le fils 2 attend que le fils 1 ait affiché, le fils 3 attend le fils 2. Ne touche pas aux \`sleep\`.`,
    starter: INC + CREER + String.raw`
int main()
{
    if (fork() == 0)
    {
        sleep(2);
        printf("fils 1\n");
        return 0;
    }
    if (fork() == 0)
    {
        sleep(1);
        printf("fils 2\n");
        return 0;
    }
    if (fork() == 0)
    {
        printf("fils 3\n");
        return 0;
    }
    for (int i = 0; i < 3; i++)
        wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'dans l\'ordre', out: 'fils 1\nfils 2\nfils 3\n', check: (r) => r.kevents.filter((e) => e.type === 'fork').length === 3 || 'Il faut garder les trois fils.' }],
    must: [['sem_wait\\s*\\(', 'Utilise `sem_wait`.'], ['sem_post\\s*\\(', 'Utilise `sem_post`.'], ['sleep\\s*\\(\\s*2\\s*\\)', 'Garde le `sleep(2)` du fils 1.']],
    noWarnings: true,
    hints: ['Deux passages de témoin : 1 → 2, et 2 → 3. Donc deux sémaphores à 0.', 'Fils 1 : `sem_post(s1);` après son `printf`. Fils 2 : `sem_wait(s1);`, `printf`, `sem_post(s2);`. Fils 3 : `sem_wait(s2);`.'],
    solution: INC + CREER + String.raw`
int main()
{
    sem_t *s1 = creer_sem(0);
    sem_t *s2 = creer_sem(0);
    if (fork() == 0)
    {
        sleep(2);
        printf("fils 1\n");
        sem_post(s1);
        return 0;
    }
    if (fork() == 0)
    {
        sleep(1);
        sem_wait(s1);
        printf("fils 2\n");
        sem_post(s2);
        return 0;
    }
    if (fork() == 0)
    {
        sem_wait(s2);
        printf("fils 3\n");
        return 0;
    }
    for (int i = 0; i < 3; i++)
        wait(NULL);
    return 0;
}
`,
    solExpl: 'Au TD, on imposait un ordre avec `waitpid` : le père attendait la **fin** de chaque fils. Ici, les fils s\'attendent entre eux, sans avoir besoin de se terminer.'
  },
  {
    id: 'sync-code-rdv', type: 'code', title: 'Le rendez-vous', skills: ['sync.patterns'],
    q: `Le père et le fils font chacun deux étapes. Aucun ne doit commencer l'étape 2 avant que **les deux** aient fini l'étape 1. L'ordre à l'intérieur d'une étape n'a pas d'importance.

\`\`\`text
pere : etape 1
fils : etape 1
pere : etape 2
fils : etape 2
\`\`\`

Ajoute ce qu'il faut entre les deux étapes.`,
    starter: INC + CREER + String.raw`
int main()
{
    if (fork() == 0)
    {
        sleep(1);
        printf("fils : etape 1\n");

        printf("fils : etape 2\n");
        return 0;
    }
    printf("pere : etape 1\n");

    printf("pere : etape 2\n");
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'personne ne prend d\'avance', outRe: '^(pere|fils) : etape 1\\n(pere|fils) : etape 1\\n(pere|fils) : etape 2\\n(pere|fils) : etape 2\\n$', want: 'Les deux « etape 1 », puis les deux « etape 2 »', check: (r) => new Set(lines(r)).size === 4 || 'Chaque ligne doit apparaître une fois.' }],
    must: [['sem_wait\\s*\\(', 'Utilise `sem_wait`.'], ['sem_post\\s*\\(', 'Utilise `sem_post`.'], ['sleep\\s*\\(\\s*1\\s*\\)', 'Garde le `sleep(1)` du fils.']],
    noWarnings: true,
    hints: ['Deux sémaphores à 0 : « le père est arrivé », « le fils est arrivé ».', 'Chacun annonce d\'abord **son** arrivée (`sem_post`), puis attend celle de l\'autre (`sem_wait`).', 'Si les deux font `sem_wait` en premier : interblocage.'],
    solution: INC + CREER + String.raw`
int main()
{
    sem_t *pere_arrive = creer_sem(0);
    sem_t *fils_arrive = creer_sem(0);
    if (fork() == 0)
    {
        sleep(1);
        printf("fils : etape 1\n");
        sem_post(fils_arrive);
        sem_wait(pere_arrive);
        printf("fils : etape 2\n");
        return 0;
    }
    printf("pere : etape 1\n");
    sem_post(pere_arrive);
    sem_wait(fils_arrive);
    printf("pere : etape 2\n");
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Le schéma du cours : P0 fait `P(s1)` puis `V(s2)`, P1 fait `V(s1)` puis `P(s2)`. Annoncer avant d\'attendre, des deux côtés, marche aussi et est plus symétrique.'
  },
  {
    id: 'sync-code-alternance', type: 'code', title: 'Ping-pong', skills: ['sync.patterns', 'sync.sem'],
    q: `Le père affiche les nombres **impairs**, le fils les nombres **pairs**. Synchronise-les pour obtenir 1, 2, 3… jusqu'à 10, dans l'ordre, un nombre par ligne.`,
    starter: INC + CREER + String.raw`
int main()
{
    if (fork() == 0)
    {
        for (int i = 2; i <= 10; i = i + 2)
        {
            printf("%d\n", i);
        }
        return 0;
    }
    for (int i = 1; i <= 9; i = i + 2)
    {
        printf("%d\n", i);
    }
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'de 1 à 10', out: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n', scheds: ['hasard', 'pere', 'fils'], check: (r) => { const by = {}; for (const c of r.out) if (c.fd === 1) for (const l of G.CC.decodeUtf8(c.bytes).split('\n')) if (l) by[l] = c.pid; return (by[1] === r.pid && by[2] !== undefined && by[2] !== r.pid) || 'Le père doit afficher les impairs, et le fils les pairs.'; } }],
    must: [['sem_wait\\s*\\(', 'Utilise `sem_wait`.'], ['sem_post\\s*\\(', 'Utilise `sem_post`.']],
    noWarnings: true,
    hints: ['Un seul sémaphore ne suffit pas : après son `sem_post`, le père pourrait reprendre le jeton lui-même.', 'Deux sémaphores : `tour_pere` (départ à 1, car le père commence) et `tour_fils` (départ à 0).', 'Chacun attend **son** tour, affiche, puis donne le tour à **l\'autre**.'],
    solution: INC + CREER + String.raw`
int main()
{
    sem_t *tour_pere = creer_sem(1);
    sem_t *tour_fils = creer_sem(0);
    if (fork() == 0)
    {
        for (int i = 2; i <= 10; i = i + 2)
        {
            sem_wait(tour_fils);
            printf("%d\n", i);
            sem_post(tour_pere);
        }
        return 0;
    }
    for (int i = 1; i <= 9; i = i + 2)
    {
        sem_wait(tour_pere);
        printf("%d\n", i);
        sem_post(tour_fils);
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: 'C\'est la solution 1 du cours (« chacun son tour ») sans attente active : la variable `p` est remplacée par deux sémaphores, dont un seul contient un jeton à la fois.'
  },
  {
    id: 'sync-code-parking', type: 'code', title: 'Le parking', skills: ['sync.patterns', 'fork.loop'],
    q: `Un parking a **2 places**. Cinq voitures (cinq fils) arrivent en même temps. Chaque fils \`n\` affiche \`n entre\`, reste une seconde, puis affiche \`n sort\`.

Il ne doit jamais y avoir plus de 2 voitures à la fois, mais les 2 places doivent être utilisées. Le père attend tout le monde, puis affiche \`Parking vide\`.`,
    starter: INC + CREER + String.raw`
int main()
{
    for (int n = 1; n <= 5; n++)
    {
        if (fork() == 0)
        {
            printf("%d entre\n", n);
            sleep(1);
            printf("%d sort\n", n);
            return 0;
        }
    }

    return 0;
}
`,
    tests: [{ name: 'cinq voitures, deux places', outRe: 'Parking vide\\n$', want: 'Jamais plus de 2 voitures, puis `Parking vide`', check: (r) => { let n = 0, max = 0, tot = 0; for (const l of lines(r)) { if (/^\d entre$/.test(l)) { n++; tot++; } else if (/^\d sort$/.test(l)) n--; max = Math.max(max, n); } if (tot !== 5) return `${tot} voitures sont entrées au lieu de 5.`; if (max > 2) return `Il y a eu ${max} voitures en même temps.`; if (max < 2) return 'Une seule voiture à la fois : les 2 places doivent servir.'; return n === 0 || 'Toutes les voitures doivent sortir.'; } }],
    must: [['sem_wait\\s*\\(', 'Utilise `sem_wait`.'], ['sem_post\\s*\\(', 'Utilise `sem_post`.']],
    noWarnings: true,
    hints: ['Un jeton par place : quelle valeur de départ ?', '`sem_wait(places)` avant d\'entrer, `sem_post(places)` après être sorti.', 'Le père : cinq `wait(NULL)`, puis `Parking vide`.'],
    solution: INC + CREER + String.raw`
int main()
{
    sem_t *places = creer_sem(2);
    for (int n = 1; n <= 5; n++)
    {
        if (fork() == 0)
        {
            sem_wait(places);
            printf("%d entre\n", n);
            sleep(1);
            printf("%d sort\n", n);
            sem_post(places);
            return 0;
        }
    }
    for (int n = 1; n <= 5; n++)
        wait(NULL);
    printf("Parking vide\n");
    return 0;
}
`,
    solExpl: 'Le même code qu\'une exclusion mutuelle : seule la valeur de départ change.'
  },
  {
    id: 'sync-lecon-prodcons', type: 'lesson', title: 'Producteur et consommateur', skills: ['sync.patterns'],
    body: `## Le problème

Un **producteur** dépose des données dans un tableau partagé de \`N\` cases ; un **consommateur** les récupère.

- Le producteur doit attendre si le tableau est **plein**.
- Le consommateur doit attendre s'il est **vide**.
- Le consommateur ne doit pas lire une case en cours d'écriture.

## La solution : compter les deux

| Sémaphore | Départ | Il compte | Qui le prend | Qui le rend |
|---|---|---|---|---|
| \`libres\` (\`s1\` dans le cours) | N | les cases libres | producteur | consommateur |
| \`pleines\` (\`s2\`) | 0 | les cases remplies | consommateur | producteur |

\`\`\`text
Producteur, en boucle          Consommateur, en boucle
    P(libres)                      P(pleines)
    ajouter une donnée             récupérer une donnée
    V(pleines)                     V(libres)
\`\`\`

## Le tableau circulaire

Arrivé au bout, on revient au début : la case numéro \`i\` est \`tampon[i % N]\`. Le producteur et le consommateur ont chacun **leur** indice.

\`\`\`c
sem_wait(libres);
tampon[i % N] = valeur;
sem_post(pleines);
\`\`\`

> [!astuce] Et avec plusieurs producteurs ?
> Deux producteurs pourraient écrire dans la même case. On ajoute un troisième sémaphore, \`mutex\` (départ à 1), autour de l'accès au tableau, et on partage l'indice. Attention à l'ordre : d'abord \`P(libres)\`, **ensuite** \`P(mutex)\`.

> [!pourquoi] C'est ce que fait un tube
> \`write\` bloque quand le tube est plein, \`read\` quand il est vide : un tube est un producteur/consommateur déjà programmé par le système.`
  },
  {
    id: 'sync-code-prodcons', type: 'code', title: 'Producteur / consommateur', skills: ['sync.patterns', 'shm.anon'],
    q: `Le **fils** produit les carrés de 0 à 9 dans un tableau partagé de 3 cases. Le **père** les récupère et les affiche dans l'ordre :

\`\`\`text
recu 0
recu 1
recu 4
…
recu 81
\`\`\`

Ajoute la synchronisation avec deux sémaphores.`,
    starter: INC + String.raw`
#define N 3
#define TOTAL 10
` + CREER + String.raw`
int main()
{
    int *tampon = mmap(NULL, N * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    if (fork() == 0)
    {
        for (int i = 0; i < TOTAL; i++)
        {
            tampon[i % N] = i * i;
        }
        return 0;
    }
    for (int i = 0; i < TOTAL; i++)
    {
        printf("recu %d\n", tampon[i % N]);
    }
    wait(NULL);
    return 0;
}
`,
    tests: [{ name: 'dix valeurs dans l\'ordre', out: [...Array(10)].map((_, i) => `recu ${i * i}\n`).join(''), scheds: ['hasard', 'pere', 'fils'] }],
    must: [['sem_wait\\s*\\(', 'Utilise `sem_wait`.'], ['sem_post\\s*\\(', 'Utilise `sem_post`.'], ['define\\s+N\\s+3\\b', 'Le tableau doit garder 3 cases.']],
    noWarnings: true,
    hints: ['`libres = creer_sem(N)` et `pleines = creer_sem(0)`.', 'Producteur : `sem_wait(libres)`, écrire, `sem_post(pleines)`.', 'Consommateur : `sem_wait(pleines)`, lire, `sem_post(libres)`.'],
    solution: INC + String.raw`
#define N 3
#define TOTAL 10
` + CREER + String.raw`
int main()
{
    int *tampon = mmap(NULL, N * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_t *libres = creer_sem(N);
    sem_t *pleines = creer_sem(0);
    if (fork() == 0)
    {
        for (int i = 0; i < TOTAL; i++)
        {
            sem_wait(libres);
            tampon[i % N] = i * i;
            sem_post(pleines);
        }
        return 0;
    }
    for (int i = 0; i < TOTAL; i++)
    {
        sem_wait(pleines);
        printf("recu %d\n", tampon[i % N]);
        sem_post(libres);
    }
    wait(NULL);
    return 0;
}
`,
    solExpl: 'Sans `libres`, un producteur rapide écraserait des cases pas encore lues. Sans `pleines`, un consommateur rapide lirait des cases pas encore écrites.'
  },
  {
    id: 'sync-lecon-dead', type: 'lesson', title: 'L\'interblocage', skills: ['sync.dead'],
    body: `## Chacun attend l'autre

**Interblocage** (*deadlock*) : plusieurs processus s'attendent mutuellement, pour toujours. Aucun message d'erreur : le programme s'arrête simplement d'avancer.

Tu en as déjà rencontré :

- deux \`read\` face à face sur deux tubes : chacun attend que l'autre écrive ;
- deux tubes nommés ouverts dans un ordre différent ;
- la solution 2 : les deux drapeaux levés en même temps.

## Avec deux sémaphores

\`\`\`text
P1                    P2
P(a)                  P(b)
P(b)   ← attend P2    P(a)   ← attend P1
…                     …
\`\`\`

Chacun tient un jeton et attend celui de l'autre. La cause : ils ne les prennent pas **dans le même ordre**.

> [!retenir] Trois règles
> 1. Prendre les sémaphores **toujours dans le même ordre**, dans tous les processus.
> 2. À chaque \`sem_wait\` doit correspondre un \`sem_post\`, **sur tous les chemins** : y compris avant un \`return\` ou un \`continue\`.
> 3. Ne pas attendre un événement en gardant un jeton dont l'autre a besoin pour le produire.`
  },
  {
    id: 'sync-bug-croise', type: 'bug', title: 'Deux comptes, deux virements', skills: ['sync.dead'],
    q: `Deux virements ont lieu en même temps : 10 € du compte A vers B, et 30 € de B vers A. Chaque compte a son sémaphore. Le programme se bloque.

Corrige-le pour afficher \`A : 120, B : 80\`. Ne touche pas aux \`sleep\`.`,
    starter: INC + CREER + String.raw`
int main()
{
    int *solde = mmap(NULL, 2 * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_t *a = creer_sem(1);
    sem_t *b = creer_sem(1);
    solde[0] = 100;
    solde[1] = 100;
    if (fork() == 0)
    {
        sem_wait(a);
        sleep(1);
        sem_wait(b);
        solde[0] = solde[0] - 10;
        solde[1] = solde[1] + 10;
        sem_post(b);
        sem_post(a);
        return 0;
    }
    sem_wait(b);
    sleep(1);
    sem_wait(a);
    solde[1] = solde[1] - 30;
    solde[0] = solde[0] + 30;
    sem_post(a);
    sem_post(b);
    wait(NULL);
    printf("A : %d, B : %d\n", solde[0], solde[1]);
    return 0;
}
`,
    tests: [{ name: 'les deux virements', out: 'A : 120, B : 80\n' }],
    must: [['(sem_wait[\\s\\S]*){4}', 'Garde les deux sémaphores dans les deux processus.'], ['(sleep\\s*\\(\\s*1\\s*\\)[\\s\\S]*){2}', 'Garde les deux `sleep(1)`.']],
    noWarnings: true,
    hints: ['Quel jeton tient chacun au bout d\'une seconde ? Lequel attend-il ?', 'Fais prendre les deux sémaphores dans le même ordre par le père et le fils.'],
    solution: INC + CREER + String.raw`
int main()
{
    int *solde = mmap(NULL, 2 * sizeof(int), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_t *a = creer_sem(1);
    sem_t *b = creer_sem(1);
    solde[0] = 100;
    solde[1] = 100;
    if (fork() == 0)
    {
        sem_wait(a);
        sleep(1);
        sem_wait(b);
        solde[0] = solde[0] - 10;
        solde[1] = solde[1] + 10;
        sem_post(b);
        sem_post(a);
        return 0;
    }
    sem_wait(a);
    sleep(1);
    sem_wait(b);
    solde[1] = solde[1] - 30;
    solde[0] = solde[0] + 30;
    sem_post(b);
    sem_post(a);
    wait(NULL);
    printf("A : %d, B : %d\n", solde[0], solde[1]);
    return 0;
}
`,
    solExpl: 'Les deux prennent `a` puis `b` : celui qui arrive en second attend sans rien tenir. L\'ordre des `sem_post`, lui, n\'a pas d\'importance.'
  },
  {
    id: 'sync-bug-oubli', type: 'bug', title: 'Le distributeur', skills: ['sync.dead', 'sync.sem'],
    q: `Quatre fils veulent chacun retirer 40 € d'un compte qui contient 100 €. On attend deux \`Accorde\`, deux \`Refuse\` et \`Solde : 20\`. Mais le programme se bloque. Trouve pourquoi et corrige.`,
    starter: INC + String.raw`
typedef struct
{
    sem_t mutex;
    int solde;
} Compte;

int retirer(Compte *c, int montant)
{
    sem_wait(&c->mutex);
    if (c->solde < montant)
        return 0;
    c->solde = c->solde - montant;
    sem_post(&c->mutex);
    return 1;
}

int main()
{
    Compte *c = mmap(NULL, sizeof(Compte), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_init(&c->mutex, 1, 1);
    c->solde = 100;
    for (int i = 0; i < 4; i++)
    {
        if (fork() == 0)
        {
            if (retirer(c, 40) == 1)
                printf("Accorde\n");
            else
                printf("Refuse\n");
            return 0;
        }
    }
    for (int i = 0; i < 4; i++)
        wait(NULL);
    printf("Solde : %d\n", c->solde);
    return 0;
}
`,
    tests: [{ name: 'quatre retraits', unordered: true, out: 'Accorde\nAccorde\nRefuse\nRefuse\nSolde : 20\n' }],
    must: [['sem_wait\\s*\\(', 'Garde le sémaphore.']],
    noWarnings: true,
    hints: ['Suis le premier fils à qui on refuse : que fait-il du jeton ?', 'Il manque un `sem_post` sur l\'un des deux chemins de `retirer`.'],
    solution: INC + String.raw`
typedef struct
{
    sem_t mutex;
    int solde;
} Compte;

int retirer(Compte *c, int montant)
{
    sem_wait(&c->mutex);
    if (c->solde < montant)
    {
        sem_post(&c->mutex);
        return 0;
    }
    c->solde = c->solde - montant;
    sem_post(&c->mutex);
    return 1;
}

int main()
{
    Compte *c = mmap(NULL, sizeof(Compte), PROT_READ | PROT_WRITE, MAP_SHARED | MAP_ANONYMOUS, -1, 0);
    sem_init(&c->mutex, 1, 1);
    c->solde = 100;
    for (int i = 0; i < 4; i++)
    {
        if (fork() == 0)
        {
            if (retirer(c, 40) == 1)
                printf("Accorde\n");
            else
                printf("Refuse\n");
            return 0;
        }
    }
    for (int i = 0; i < 4; i++)
        wait(NULL);
    printf("Solde : %d\n", c->solde);
    return 0;
}
`,
    solExpl: 'Le `return 0` partait avec le jeton : tous les suivants attendaient pour toujours. Au passage, une astuce : mettre le sémaphore **dans** la structure partagée, à côté de la donnée qu\'il protège. Un seul `mmap` suffit.'
  },
  {
    id: 'sync-qcm-ordre', type: 'qcm', title: 'Un ordre dangereux', skills: ['sync.dead', 'sync.patterns'],
    q: 'Voici un producteur avec trois sémaphores : `libres` (N), `pleines` (0) et `mutex` (1). Le consommateur, lui, prend `mutex` pour lire. Que se passe-t-il quand le tableau est **plein** ?',
    code: String.raw`sem_wait(mutex);
sem_wait(libres);
tampon[i % N] = valeur;
sem_post(mutex);
sem_post(pleines);`,
    choices: [
      { t: 'Le producteur attend une case libre, puis continue', why: 'Pour libérer une case, le consommateur a besoin de `mutex`… que le producteur garde en dormant.' },
      { t: 'Interblocage : le producteur dort en gardant `mutex`', ok: true, why: 'Il attend une case libre, que seul le consommateur peut libérer ; et le consommateur attend `mutex`. Il faut prendre `libres` **avant** `mutex`.' },
      { t: 'Une case est écrasée', why: '`sem_wait(libres)` empêche bien d\'écrire quand c\'est plein.' },
      { t: 'Le producteur reçoit une erreur', why: '`sem_wait` attend, il ne renvoie pas d\'erreur.' }
    ]
  },
  {
    id: 'sync-lecon-nomme', type: 'lesson', title: 'Un sémaphore entre deux programmes', skills: ['sync.sem', 'shm.named'],
    body: `## sem_open

Pour deux programmes indépendants, le sémaphore a un **nom**, comme un tube nommé ou un partage. Plus besoin de \`mmap\` : \`sem_open\` s'occupe de tout.

\`\`\`c
#include <semaphore.h>
#include <fcntl.h>

sem_t *sem = sem_open("/semaphore", O_CREAT | O_RDWR, 0644, 1);
…                                 // sem_wait(sem), sem_post(sem) : pareil
sem_close(sem);                   // je ne m'en sers plus
sem_unlink("/semaphore");         // le supprimer : un seul processus, à la fin
\`\`\`

- Le dernier paramètre est la valeur de départ. Elle ne sert que si le sémaphore est **créé** ; s'il existe déjà, il garde sa valeur.
- En cas d'erreur, \`sem_open\` renvoie \`SEM_FAILED\`.

> [!attention] Deux détails du diaporama
> - Un exemple appelle \`sem_init\` **après** \`sem_open\` : c'est inutile (la valeur est déjà donnée) et risqué, car ça remet le compteur à zéro si d'autres s'en servent.
> - \`sem_close\` et \`sem_unlink\` renvoient un **\`int\`** (0 ou -1), pas un \`sem_t *\`.

> [!astuce] S'il reste un vieux sémaphore
> Un sémaphore nommé survit au programme. Si une exécution a planté, il peut rester avec une drôle de valeur. On le voit dans \`/dev/shm\` (fichier \`sem.semaphore\`) et on peut le supprimer.

## Tout combiner

| | Entre père et fils | Entre programmes |
|---|---|---|
| Transmettre | \`pipe\` | \`mkfifo\`, \`mq_open\` |
| Partager la mémoire | \`mmap\` + \`MAP_ANONYMOUS\` | \`shm_open\` + \`ftruncate\` + \`mmap\` |
| Synchroniser | \`sem_init\` dans un \`mmap\` | \`sem_open\` |`
  },
  {
    id: 'sync-code-depart', type: 'code', title: 'Le départ de la course', skills: ['sync.sem', 'sync.patterns', 'exec.args'],
    multi: ['coureur.c', 'arbitre.c'], terms: ['Coureur', 'Arbitre'],
    q: `Deux programmes indépendants, reliés par le sémaphore nommé \`/depart\` (valeur de départ : 0).

- \`./coureur Alice\` affiche \`Alice : prete\`, attend le départ, puis affiche \`Alice : partie\`.
- \`./arbitre 2\` affiche \`Partez !\`, libère 2 coureurs, puis supprime le sémaphore.`,
    starter: { 'coureur.c': INCN + '\nint main(int argc, char *argv[])\n{\n    if (argc != 2)\n        return 1;\n\n    return 0;\n}\n', 'arbitre.c': INCN + '\nint main(int argc, char *argv[])\n{\n    if (argc != 2)\n        return 1;\n\n    return 0;\n}\n' },
    tests: [
      { name: 'une coureuse', main: 'coureur.c', args: ['Alice'], peers: [{ file: 'arbitre.c', args: ['1'], delay: 1 }], out: 'Alice : prete\nAlice : partie\n', peerOut: { 'arbitre.c': 'Partez !\n' } },
      { name: 'deux coureuses, un seul arbitre', main: 'arbitre.c', args: ['2'], peers: [{ file: 'coureur.c', args: ['Bea'], delay: 0 }, { file: 'coureur.c', args: ['Chloe'], delay: 0 }], check: (r) => { const o = r.peers.map((p) => p.stdout); return o[0] === 'Bea : prete\nBea : partie\n' && o[1] === 'Chloe : prete\nChloe : partie\n' || 'Les deux coureuses doivent partir. Obtenu : ' + JSON.stringify(o); }, out: 'Partez !\n', want: 'Les deux coureuses partent' }
    ],
    must: [['sem_open\\s*\\(', 'Utilise un sémaphore nommé : `sem_open`.'], ['sem_unlink\\s*\\(', 'L\'arbitre supprime le sémaphore : `sem_unlink`.']],
    noWarnings: true,
    hints: ['Les deux programmes commencent par `sem_t *depart = sem_open("/depart", O_CREAT | O_RDWR, 0644, 0);`', 'L\'arbitre fait un `sem_post` **par coureur** : une boucle de `atoi(argv[1])` tours.', 'Le coureur : `sem_wait(depart);` entre ses deux `printf`.'],
    solution: {
      'coureur.c': INCN + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 2)
        return 1;
    sem_t *depart = sem_open("/depart", O_CREAT | O_RDWR, 0644, 0);
    printf("%s : prete\n", argv[1]);
    sem_wait(depart);
    printf("%s : partie\n", argv[1]);
    sem_close(depart);
    return 0;
}
`,
      'arbitre.c': INCN + String.raw`
int main(int argc, char *argv[])
{
    if (argc != 2)
        return 1;
    sem_t *depart = sem_open("/depart", O_CREAT | O_RDWR, 0644, 0);
    printf("Partez !\n");
    for (int i = 0; i < atoi(argv[1]); i++)
        sem_post(depart);
    sem_close(depart);
    sem_unlink("/depart");
    return 0;
}
`
    },
    solExpl: 'Un passage de témoin (départ à 0) entre programmes. Un `sem_post` ne réveille qu\'**un** processus : il en faut autant que de coureurs.'
  }
];
G.CONTENT_FICHES.sync = `### Le problème
\`i = i + 1;\` : lire, calculer, écrire. Deux processus qui le font en même temps peuvent perdre une modification. **Section critique** : un seul processus à la fois.

### Sémaphore entre père et fils
\`\`\`c
#include <semaphore.h>

sem_t *sem = mmap(NULL, sizeof(sem_t), PROT_READ | PROT_WRITE,
                  MAP_SHARED | MAP_ANONYMOUS, -1, 0);  // avant le fork
sem_init(sem, 1, 1);     // 1 : entre processus ; 1 jeton
sem_wait(sem);           // P : prend, ou s'endort
*i = *i + 1;             // section critique
sem_post(sem);           // V : rend, réveille
sem_destroy(sem);
\`\`\`
Nommé : \`sem_open("/s", O_CREAT | O_RDWR, 0644, 1)\`, \`sem_close(sem)\`, \`sem_unlink("/s")\`.

### Valeur de départ
| Usage | Départ |
|---|---|
| Exclusion mutuelle | 1 |
| Au plus n à la fois (cohorte) | n |
| Attendre que l'autre ait fini (témoin) | 0 |
| Rendez-vous | 0 et 0 |
| Producteur / consommateur | \`libres\` = N, \`pleines\` = 0 |

### Sans sémaphore (attente active)
1. Chacun son tour : alternance forcée.
2. Drapeaux : interblocage possible.
3. Dekker, **Peterson** : drapeaux + tour.
4. Boulanger : tickets, pour plus de deux.

### Interblocage
Toujours prendre les sémaphores dans le même ordre ; un \`sem_post\` sur **tous** les chemins ; \`P(libres)\` avant \`P(mutex)\`.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
