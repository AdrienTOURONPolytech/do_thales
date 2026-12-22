/* Révisions Prog Système : chapitre 12 — processus légers (threads) et mutex (cours, partie 7). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'threads');
ch.intro = 'Plusieurs fils d\'exécution **dans le même processus** : plus légers qu\'un `fork`, et toute la mémoire est partagée. Pratique… à condition de bien synchroniser.';
const INC = '#include <pthread.h>\n#include <stdio.h>\n';
const INCU = '#include <pthread.h>\n#include <unistd.h>\n#include <stdio.h>\n';
const PREMIER = INC + String.raw`
typedef struct
{
    int a;
    int b;
} args_t;

void *additionner(void *args)
{
    args_t *val = args;
    printf("%d + %d = %d\n", val->a, val->b, val->a + val->b);
    return NULL;
}

int main()
{
    args_t val = {1, 2};
    pthread_t thread;
    pthread_create(&thread, NULL, additionner, &val);
    pthread_join(thread, NULL);
    return 0;
}
`;
const COMPTEUR = (m) => INC + `
int total = 0;
${m ? 'pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;\n' : ''}
void *compter(void *arg)
{
    for (int n = 0; n < 500; n++)
${m ? `    {
        pthread_mutex_lock(&mutex);
        total = total + 1;
        pthread_mutex_unlock(&mutex);
    }
` : `        total = total + 1;
`}    return NULL;
}

int main()
{
    pthread_t t1, t2;
    pthread_create(&t1, NULL, compter, NULL);
    pthread_create(&t2, NULL, compter, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("total = %d\\n", total);
    return 0;
}
`;
const threads = (n) => (r) => { const k = r.kevents.filter((e) => e.type === 'thread').length; return k === n || `Il faut créer ${n} thread${n > 1 ? 's' : ''} ; ton programme en crée ${k}.`; };

ch.items = [
  {
    id: 'thr-lecon-vs', type: 'lesson', title: 'Thread ou processus ?', skills: ['thr.vs'],
    body: `## Un fil d'exécution de plus

Un **processus léger** (*thread*) est un fil d'exécution à l'intérieur d'un processus. Un programme ordinaire n'en a qu'un : celui qui exécute \`main\`.

| | \`fork()\` | \`pthread_create()\` |
|---|---|---|
| Ce qu'on crée | un nouveau **processus** | un fil de plus dans le **même** processus |
| Mémoire | **copiée** | **partagée** |
| Où ça commence | juste après le \`fork\` | au début d'une **fonction** |
| Attendre la fin | \`wait\` | \`pthread_join\` |
| Récupérer un résultat | code de 0 à 255, tube, mémoire partagée | un pointeur, ou une variable commune |
| Vitesse, mémoire | plus lourd | plus léger |
| Si l'un plante | l'autre continue | **tout** le processus meurt |

## Ce qui est partagé, ce qui ne l'est pas

- **Partagé** : les variables globales, le tas (\`malloc\`), les fichiers ouverts.
- **Propre à chaque thread** : son identifiant, ses registres, son compteur ordinal, \`errno\`, et **sa pile** : donc les variables **locales** de sa fonction.

Un thread peut quand même lire une variable locale d'un autre s'il en connaît l'**adresse** : c'est la même mémoire.

> [!retenir] Pas de zombie ni d'orphelin
> Il n'y a qu'**un** processus. Quand \`main\` se termine (ou que n'importe qui appelle \`exit\`), tous les threads meurent avec lui.

> [!astuce] Threads utilisateur ou noyau
> Le cours distingue les threads gérés par une **bibliothèque** (portables, on utilise ici \`pthread\`) et ceux gérés directement par le **système** (vus comme des processus par l'ordonnanceur).`
  },
  {
    id: 'thr-qcm-partage', type: 'qcm', title: 'Partagée ou pas ?', skills: ['thr.vs'],
    q: 'Deux threads exécutent `routine` en même temps. Combien y a-t-il d\'exemplaires de `a`, de `b` et du tableau alloué par `main` (`t`) ?',
    code: String.raw`int a = 0;
int *t;

void *routine(void *arg)
{
    int b = 0;
    a++; b++; t[0]++;
    return NULL;
}`,
    choices: [
      { t: '`a` : 1, `b` : 2, `t[0]` : 1', ok: true, why: '`a` est globale et `t[0]` est dans le tas : communs. `b` est locale : chaque thread a la sienne, dans sa pile.' },
      { t: 'Un seul de chaque', why: '`b` est une variable locale : chaque appel de `routine` a la sienne.' },
      { t: 'Deux de chaque', why: 'Ce serait le cas avec un `fork`, qui copie tout.' },
      { t: '`a` : 1, `b` : 2, `t[0]` : 2', why: 'Le tas est partagé entre les threads.' }
    ],
    expl: 'Donc `a++` et `t[0]++` sont des sections critiques ; `b++` ne pose aucun problème.'
  },
  {
    id: 'thr-lecon-create', type: 'lesson', title: 'Créer et attendre un thread', skills: ['thr.basics'],
    body: `## Une fonction d'une forme précise

Un thread exécute une fonction qui **reçoit** un \`void *\` et **renvoie** un \`void *\` :

\`\`\`c
void *routine(void *args)
\`\`\`

\`void *\` veut dire « une adresse, je ne dis pas de quoi ». On peut donc lui passer ce qu'on veut : \`NULL\` s'il n'y a rien, l'adresse d'une variable, ou celle d'une **structure** s'il y a plusieurs valeurs.

## L'exemple du cours`,
    annot: [
      { code: '#include <pthread.h>', expl: 'La bibliothèque. À la compilation : `gcc prog.c -o prog -pthread`.' },
      { code: '', expl: '' },
      { code: 'typedef struct', expl: 'Deux valeurs à transmettre : une structure.' },
      { code: '{', expl: '' },
      { code: '    int a;', expl: '' },
      { code: '    int b;', expl: '' },
      { code: '} args_t;', expl: '' },
      { code: '', expl: '' },
      { code: 'void *additionner(void *args)', expl: 'Reçoit une adresse « de quelque chose ».' },
      { code: '{', expl: '' },
      { code: '    args_t *val = args;', expl: 'On redonne à l\'adresse son vrai type.' },
      { code: '    printf("%d + %d = %d\\n", val->a, val->b, val->a + val->b);', expl: '' },
      { code: '    return NULL;', expl: 'Rien à renvoyer. (Le cours écrit `return 0;` : c\'est pareil.)' },
      { code: '}', expl: '' },
      { code: '', expl: '' },
      { code: 'int main()', expl: '' },
      { code: '{', expl: '' },
      { code: '    args_t val = {1, 2};', expl: '' },
      { code: '    pthread_t thread;', expl: 'Contiendra l\'identifiant du thread.' },
      { code: '    pthread_create(&thread, NULL, additionner, &val);', expl: 'Lance le thread.', words: [['&thread', 'Où ranger son identifiant.'], ['NULL', 'Les réglages par défaut.'], ['additionner', 'La fonction à exécuter : son **nom**, sans parenthèses.'], ['&val', 'Ce que recevra `args`.']] },
      { code: '    pthread_join(thread, NULL);', expl: 'Attend la fin du thread, comme `waitpid`. Le second paramètre sert à récupérer ce qu\'il renvoie.' },
      { code: '    return 0;', expl: '' },
      { code: '}', expl: '' }
    ],
    after: `> [!attention] Sans pthread_join
> \`main\` se terminerait tout de suite, et le thread avec lui : souvent, rien ne s'affiche.

> [!astuce] Les erreurs
> Les fonctions \`pthread_…\` ne renvoient pas -1 : elles renvoient **0** si tout va bien, sinon directement le **code d'erreur**, sans toucher à \`errno\`.`,
    tryCode: PREMIER
  },
  {
    id: 'thr-lines', type: 'lines', title: 'Ton premier thread', skills: ['thr.basics'],
    intro: 'Un thread qui affiche le double d\'un nombre donné par `main`.',
    pre: INC,
    steps: [
      { ask: 'La première ligne de la fonction `doubler`, qui reçoit `args`.', expect: ['void *doubler(void *args)'], show: 'void *doubler(void *args)\n{', mistakes: [['^void\\s+doubler', 'Elle doit renvoyer une adresse : `void *`.'], ['int', 'La forme est imposée : `void *doubler(void *args)`.']], expl: '' },
      { ask: 'Récupère l\'adresse de l\'entier dans un pointeur `n`.', expect: ['int *n = args;', 'int *n = (int *)args;', 'int *n = (int*) args;'], indent: '    ', mistakes: [['int\\s+n\\s*=', '`args` est une adresse : `n` doit être un pointeur.']], expl: '' },
      { ask: 'Affiche le double, suivi d\'un retour à la ligne.', expect: ['printf("%d\\n", *n * 2);', 'printf("%d\\n", 2 * *n);', 'printf("%d\\n", 2 * (*n));', 'printf("%d\\n", (*n) * 2);'], indent: '    ', expl: '' },
      { ask: 'Rien à renvoyer.', expect: ['return NULL;', 'return 0;', 'pthread_exit(NULL);'], indent: '    ', show: 'return NULL;\n}\n\nint main()\n{\n    int x = 21;', expl: '' },
      { ask: 'Dans `main`, où `x` vaut 21 : déclare un identifiant de thread `t`.', expect: ['pthread_t t;'], indent: '    ', expl: '' },
      { ask: 'Lance `doubler` dans un nouveau thread, en lui passant l\'adresse de `x`.', expect: ['pthread_create(&t, NULL, doubler, &x);', 'pthread_create(&t, NULL, doubler, (void *)&x);'], indent: '    ', mistakes: [['create\\s*\\(\\s*t\\s*,', 'Il faut l\'**adresse** de `t` : `&t`.'], ['doubler\\s*\\(', 'Donne le **nom** de la fonction, sans l\'appeler.'], [',\\s*x\\s*\\)', 'Le dernier paramètre est une adresse : `&x`.']], expl: '' },
      { ask: 'Attends sa fin.', expect: ['pthread_join(t, NULL);'], indent: '    ', mistakes: [['join\\s*\\(\\s*&', 'Ici, `t` sans `&`.'], ['wait', '`wait` attend un **processus**. Pour un thread : `pthread_join`.']], expl: '' }
    ],
    post: '    return 0;\n}',
    final: 'Affiche 42. Retiens la différence : `&t` pour `pthread_create` (il la remplit), `t` pour `pthread_join` (il la lit).'
  },
  {
    id: 'thr-predict-vs', type: 'predict', title: 'fork contre thread', skills: ['thr.vs', 'fork.copy'],
    q: 'Qu\'affiche ce programme ?',
    code: '#include <pthread.h>\n#include <sys/wait.h>\n#include <unistd.h>\n#include <stdio.h>\n' + String.raw`
int x = 1;

void *routine(void *arg)
{
    x = x + 10;
    return NULL;
}

int main()
{
    if (fork() == 0)
    {
        x = x + 100;
        return 0;
    }
    wait(NULL);
    printf("%d\n", x);
    pthread_t t;
    pthread_create(&t, NULL, routine, NULL);
    pthread_join(t, NULL);
    printf("%d\n", x);
    return 0;
}
`, rows: 3,
    expl: 'Le fils a modifié **sa** copie : le père voit toujours 1. Le thread, lui, modifie la seule `x` du processus : 11.'
  },
  {
    id: 'thr-lecon-args', type: 'lesson', title: 'Passer et récupérer des valeurs', skills: ['thr.basics'],
    body: `## Le piège de la boucle

On veut lancer trois threads, numérotés 0, 1 et 2 :

\`\`\`c
for (int i = 0; i < 3; i++)
    pthread_create(&t[i], NULL, routine, &i);      // FAUX
\`\`\`

Les trois reçoivent la **même** adresse, celle de \`i\`, qui change pendant ce temps. Quand un thread la lit, elle vaut peut-être déjà 1, 2 ou 3.

La solution : une case **par thread**, qui ne bouge plus.

\`\`\`c
int num[3];
for (int i = 0; i < 3; i++)
{
    num[i] = i;
    pthread_create(&t[i], NULL, routine, &num[i]);
}
\`\`\`

## Récupérer un résultat

**1. Dans la structure des arguments.** Le plus simple : on ajoute un champ \`resultat\`, que le thread remplit et que \`main\` lit **après** le \`pthread_join\`.

**2. Par la valeur de retour.** Le thread renvoie une **adresse**, que \`pthread_join\` range dans un pointeur :

\`\`\`c
void *creer(void *arg)
{
    int *tab = malloc(10 * sizeof(int));
    …
    return tab;                         // ou : pthread_exit(tab);
}

int *res;
pthread_join(thread, (void **)&res);    // res reçoit l'adresse
free(res);
\`\`\`

> [!attention] Jamais l'adresse d'une variable locale
> \`int r = 5; return &r;\` est faux : la pile du thread disparaît avec lui. Il faut un \`malloc\` (le tas est partagé).

> [!astuce] L'entourloupe du cours
> Pour un seul entier, on peut le faire passer pour une adresse : \`return (void *)(long)somme;\`. À la réception, il faut un \`long\` : \`long res; pthread_join(thread, (void **)&res);\`. (Le diaporama utilise un \`int res\` : \`pthread_join\` y écrit 8 octets alors qu'il n'y en a que 4.)

## Finir

- \`return\` ou \`pthread_exit(valeur)\` : termine **ce** thread.
- \`exit(0)\` : termine **tout le processus**, avec tous les threads.`
  },
  {
    id: 'thr-bug-i', type: 'bug', title: 'Des numéros en double', skills: ['thr.basics'],
    q: 'On attend `thread 0`, `thread 1` et `thread 2`, dans n\'importe quel ordre. Selon les exécutions, des numéros manquent ou se répètent. Corrige le programme.',
    starter: INC + String.raw`
void *routine(void *arg)
{
    int *n = arg;
    printf("thread %d\n", *n);
    return NULL;
}

int main()
{
    pthread_t t[3];
    for (int i = 0; i < 3; i++)
        pthread_create(&t[i], NULL, routine, &i);
    for (int i = 0; i < 3; i++)
        pthread_join(t[i], NULL);
    return 0;
}
`,
    tests: [{ name: 'trois numéros différents', unordered: true, out: 'thread 0\nthread 1\nthread 2\n', scheds: ['pere', 'hasard', 'fils'], check: threads(3) }],
    noWarnings: true,
    hints: ['Combien de variables `i` y a-t-il ? Qui la modifie pendant que les threads la lisent ?', 'Un tableau `int num[3];`, une case par thread.', 'Attention : faire `pthread_join` dans la première boucle marcherait, mais les threads ne tourneraient plus en parallèle.'],
    must: [['!pthread_create[^;]*;\\s*pthread_join', 'Ne mets pas `pthread_join` juste après chaque `pthread_create` : les threads doivent tourner en même temps.']],
    solution: INC + String.raw`
void *routine(void *arg)
{
    int *n = arg;
    printf("thread %d\n", *n);
    return NULL;
}

int main()
{
    pthread_t t[3];
    int num[3];
    for (int i = 0; i < 3; i++)
    {
        num[i] = i;
        pthread_create(&t[i], NULL, routine, &num[i]);
    }
    for (int i = 0; i < 3; i++)
        pthread_join(t[i], NULL);
    return 0;
}
`,
    solExpl: 'Avec `fork`, chaque fils avait sa **copie** de `i` : pas de problème. Avec des threads, il n\'y a qu\'un `i` pour tout le monde.'
  },
  {
    id: 'thr-code-somme', type: 'code', title: 'Une somme à trois threads', skills: ['thr.basics'],
    q: `Trois threads se partagent un tableau de 12 cases : chacun additionne **4** cases et range son résultat dans le champ \`somme\` de sa structure. \`main\` attend les trois, puis affiche le total :

\`\`\`text
Somme : 78
\`\`\``,
    starter: INC + String.raw`
#define N 12
#define T 3

typedef struct
{
    int *tab;      /* le tableau entier */
    int debut;     /* première case à additionner */
    int fin;       /* s'arrêter avant cette case */
    int somme;     /* le résultat du thread */
} args_t;

int main()
{
    int tab[N] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12};

    return 0;
}
`,
    tests: [{ name: 'trois threads', out: 'Somme : 78\n', check: threads(3) }],
    must: [['pthread_join\\s*\\(', 'Attends les threads avec `pthread_join`.']],
    noWarnings: true,
    hints: ['Un tableau de structures : `args_t a[T];`, une par thread. Et `pthread_t t[T];`.', 'Pour le thread `k` : `debut = 4 * k` et `fin = 4 * k + 4`.', 'Deux boucles séparées : la première lance les trois threads, la seconde les attend et additionne `a[k].somme`.'],
    solution: INC + String.raw`
#define N 12
#define T 3

typedef struct
{
    int *tab;      /* le tableau entier */
    int debut;     /* première case à additionner */
    int fin;       /* s'arrêter avant cette case */
    int somme;     /* le résultat du thread */
} args_t;

void *additionner(void *args)
{
    args_t *a = args;
    a->somme = 0;
    for (int i = a->debut; i < a->fin; i++)
        a->somme = a->somme + a->tab[i];
    return NULL;
}

int main()
{
    int tab[N] = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12};
    pthread_t t[T];
    args_t a[T];
    for (int k = 0; k < T; k++)
    {
        a[k].tab = tab;
        a[k].debut = k * N / T;
        a[k].fin = (k + 1) * N / T;
        pthread_create(&t[k], NULL, additionner, &a[k]);
    }
    int total = 0;
    for (int k = 0; k < T; k++)
    {
        pthread_join(t[k], NULL);
        total = total + a[k].somme;
    }
    printf("Somme : %d\n", total);
    return 0;
}
`,
    solExpl: 'Aucun mutex : chaque thread n\'écrit que dans **sa** structure, et `main` ne lit qu\'après le `pthread_join`. C\'est la façon la plus sûre de faire travailler des threads.'
  },
  {
    id: 'thr-code-retour', type: 'code', title: 'Renvoyer un tableau', skills: ['thr.basics'],
    q: `Écris la fonction \`carres\`, exécutée par un thread. Elle reçoit l'adresse d'un entier \`n\`, crée un tableau des \`n\` premiers carrés (0, 1, 4…) et le **renvoie**. \`main\` le récupère avec \`pthread_join\`, l'affiche sur une ligne et le libère.

\`\`\`text
0 1 4 9 16
\`\`\``,
    starter: '#include <pthread.h>\n#include <stdlib.h>\n#include <stdio.h>\n' + String.raw`
int main()
{
    int n = 5;
    pthread_t thread;

    return 0;
}
`,
    tests: [{ name: 'n = 5', outRe: '^0 1 4 9 16 ?\\n$', want: '0 1 4 9 16', check: threads(1) }],
    must: [['malloc\\s*\\(', 'Le tableau doit être alloué avec `malloc`.'], ['free\\s*\\(', 'Libère le tableau dans `main`.']],
    noWarnings: true,
    hints: ['`void *carres(void *arg)`, et `int n = *(int *)arg;` pour récupérer la valeur.', '`return t;` : une adresse `int *` se convertit toute seule en `void *`.', 'Dans `main` : `int *res;` puis `pthread_join(thread, (void **)&res);`'],
    solution: '#include <pthread.h>\n#include <stdlib.h>\n#include <stdio.h>\n' + String.raw`
void *carres(void *arg)
{
    int n = *(int *)arg;
    int *t = malloc(n * sizeof(int));
    for (int i = 0; i < n; i++)
        t[i] = i * i;
    return t;
}

int main()
{
    int n = 5;
    pthread_t thread;
    pthread_create(&thread, NULL, carres, &n);
    int *res;
    pthread_join(thread, (void **)&res);
    for (int i = 0; i < n; i++)
        printf("%d ", res[i]);
    printf("\n");
    free(res);
    return 0;
}
`
  },
  {
    id: 'thr-qcm-exit', type: 'qcm', title: 'Qui s\'arrête ?', skills: ['thr.basics', 'thr.vs'],
    q: 'Un programme a lancé 4 threads. L\'un d\'eux appelle `exit(0);`. Que se passe-t-il ?',
    choices: [
      { t: 'Seul ce thread s\'arrête', why: 'Pour ça, il fallait `pthread_exit(NULL)` ou `return NULL`.' },
      { t: 'Tout le processus s\'arrête : `main` et les 4 threads', ok: true, why: '`exit` termine le **processus**, et il n\'y en a qu\'un.' },
      { t: 'Le thread devient un zombie jusqu\'au `wait`', why: 'Un thread n\'est pas un processus fils : pas de `wait`, pas de zombie.' },
      { t: 'Les autres deviennent orphelins', why: 'Il n\'y a pas de relation père-fils entre les threads.' }
    ]
  },
  {
    id: 'thr-lecon-mutex', type: 'lesson', title: 'Le mutex', skills: ['thr.mutex', 'sync.race'],
    body: `## Même problème, outil dédié

Les variables globales sont partagées : \`total = total + 1;\` est une **section critique**, comme au chapitre précédent. On peut utiliser un sémaphore (une simple variable globale suffit, pas besoin de \`mmap\`), mais \`pthread\` fournit un outil fait pour ça : le **mutex**.

\`\`\`c
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;   // variable globale

pthread_mutex_lock(&mutex);       // verrouille, ou attend
total = total + 1;
pthread_mutex_unlock(&mutex);     // déverrouille
\`\`\`

| | Sémaphore à 1 | Mutex |
|---|---|---|
| Entrer / sortir | \`sem_wait\` / \`sem_post\` | \`pthread_mutex_lock\` / \`unlock\` |
| Qui peut rendre ? | n'importe qui | **seulement celui qui a verrouillé** |
| Valeur | 0, 1, 2… | verrouillé ou non |

## Le reste

- \`pthread_mutex_init(&mutex, NULL)\` puis \`pthread_mutex_destroy(&mutex)\` : l'initialisation dynamique, si on veut des réglages particuliers.
- \`pthread_mutex_trylock(&mutex)\` : essaie sans attendre ; renvoie \`EBUSY\` si c'est déjà pris.

> [!attention] Verrouiller deux fois
> Un thread qui verrouille un mutex qu'il tient **déjà** se bloque lui-même pour toujours. Deux variantes l'évitent : le mutex **récursif** (il compte, et il faut autant d'\`unlock\` que de \`lock\`) et **errorcheck** (renvoie l'erreur \`EDEADLK\`).`,
    tryCode: COMPTEUR(true)
  },
  {
    id: 'thr-code-mutex', type: 'code', title: 'Protéger le total', skills: ['thr.mutex'],
    q: 'Deux threads ajoutent chacun 500 fois 1 à la variable globale `total`. Ajoute un **mutex** pour afficher toujours `total = 1000`.',
    starter: COMPTEUR(false),
    tests: [{ name: 'toujours 1000', out: 'total = 1000\n', scheds: ['hasard', 'pere', 'fils'], check: threads(2) }],
    must: [['pthread_mutex_lock\\s*\\(', 'Verrouille avec `pthread_mutex_lock`.'], ['pthread_mutex_unlock\\s*\\(', 'Déverrouille avec `pthread_mutex_unlock`.']],
    noWarnings: true,
    hints: ['Le mutex est une variable **globale** : tous les threads doivent voir le même.', '`pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;`', '`lock` avant `total = total + 1;`, `unlock` juste après.'],
    solution: COMPTEUR(true)
  },
  {
    id: 'thr-bug-double', type: 'bug', title: 'Bloqué par lui-même', skills: ['thr.mutex', 'sync.dead'],
    q: 'Le programme devrait afficher `Total : 10` puis `Total : 15`, mais il n\'affiche rien et ne se termine jamais. Il n\'y a pourtant jamais deux threads en même temps. Corrige-le, en gardant les accès à `total` protégés.',
    starter: INC + String.raw`
int total = 0;
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;

void afficher()
{
    pthread_mutex_lock(&mutex);
    printf("Total : %d\n", total);
    pthread_mutex_unlock(&mutex);
}

void *ajouter(void *arg)
{
    int *n = arg;
    pthread_mutex_lock(&mutex);
    total = total + *n;
    afficher();
    pthread_mutex_unlock(&mutex);
    return NULL;
}

int main()
{
    int a = 10, b = 5;
    pthread_t t;
    pthread_create(&t, NULL, ajouter, &a);
    pthread_join(t, NULL);
    pthread_create(&t, NULL, ajouter, &b);
    pthread_join(t, NULL);
    return 0;
}
`,
    tests: [{ name: 'deux ajouts', out: 'Total : 10\nTotal : 15\n' }],
    must: [['(pthread_mutex_lock[\\s\\S]*){2}', 'Garde les deux accès à `total` protégés.']],
    noWarnings: true,
    hints: ['Suis le mutex : qui le tient au moment où `afficher` est appelée ?', 'Déverrouille **avant** d\'appeler `afficher()`.'],
    solution: INC + String.raw`
int total = 0;
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;

void afficher()
{
    pthread_mutex_lock(&mutex);
    printf("Total : %d\n", total);
    pthread_mutex_unlock(&mutex);
}

void *ajouter(void *arg)
{
    int *n = arg;
    pthread_mutex_lock(&mutex);
    total = total + *n;
    pthread_mutex_unlock(&mutex);
    afficher();
    return NULL;
}

int main()
{
    int a = 10, b = 5;
    pthread_t t;
    pthread_create(&t, NULL, ajouter, &a);
    pthread_join(t, NULL);
    pthread_create(&t, NULL, ajouter, &b);
    pthread_join(t, NULL);
    return 0;
}
`,
    solExpl: '`ajouter` tenait le mutex, puis appelait `afficher`, qui l\'attendait. Règle pratique : garder un mutex le moins longtemps possible, et ne pas appeler d\'autre fonction pendant ce temps.'
  },
  {
    id: 'thr-qcm-sem', type: 'qcm', title: 'Mutex ou sémaphore ?', skills: ['thr.mutex', 'sync.patterns'],
    q: 'Le thread A prépare des données. Le thread B doit attendre qu\'elles soient prêtes. Quel outil convient ?',
    choices: [
      { t: 'Un mutex : B le verrouille, A le déverrouille quand c\'est prêt', why: 'Seul le thread qui a verrouillé un mutex a le droit de le déverrouiller.' },
      { t: 'Un sémaphore à 0 : B fait `sem_wait`, A fait `sem_post`', ok: true, why: 'Le passage de témoin : avec un sémaphore, celui qui rend peut être différent de celui qui prend.' },
      { t: 'Un sémaphore à 1', why: 'B passerait tout de suite, sans attendre A.' },
      { t: '`sleep(1)` dans B', why: 'Rien ne garantit que A ait fini.' }
    ],
    expl: 'Une **condition** (leçon suivante) convient aussi.'
  },
  {
    id: 'thr-lecon-cond', type: 'lesson', title: 'Conditions, barrières et le reste', skills: ['thr.cond'],
    body: `Le cours cite ces outils sans les détailler. À savoir **reconnaître**, et utiliser avec l'aide-mémoire.

## Attendre une condition

« Attends que \`pret\` vaille 1 », sans attente active :

\`\`\`c
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t cond = PTHREAD_COND_INITIALIZER;
int pret = 0;

// celui qui attend                    // celui qui prévient
pthread_mutex_lock(&mutex);            pthread_mutex_lock(&mutex);
while (pret == 0)                      pret = 1;
    pthread_cond_wait(&cond, &mutex);  pthread_cond_signal(&cond);
…                                      pthread_mutex_unlock(&mutex);
pthread_mutex_unlock(&mutex);
\`\`\`

\`pthread_cond_wait\` **rend** le mutex, s'endort, et le **reprend** au réveil. C'est pour ça qu'on le lui donne.

> [!retenir] Toujours un while
> Au réveil, on revérifie : la condition a pu redevenir fausse, et un réveil sans raison est possible. \`pthread_cond_signal\` réveille un thread, \`pthread_cond_broadcast\` les réveille tous.

## La barrière : un rendez-vous à n

\`\`\`c
pthread_barrier_t b;
pthread_barrier_init(&b, NULL, 3);   // attend 3 threads
pthread_barrier_wait(&b);            // chacun s'arrête ici jusqu'au troisième
\`\`\`

## Détacher un thread

Normalement, il faut un \`pthread_join\` par thread (il libère aussi sa mémoire). \`pthread_detach(thread)\` dit « je ne l'attendrai pas » : il se nettoie tout seul en finissant.

> [!attention] Détaché ne veut pas dire immortel
> Quand \`main\` se termine avec \`return\` ou \`exit\`, **tout** s'arrête, y compris les threads détachés. Pour les laisser finir, \`main\` doit se terminer par \`pthread_exit(NULL)\`. (Le diaporama laisse penser le contraire.)

## Et aussi

- \`pthread_cancel(t)\` : demande à un thread de s'arrêter.
- \`pthread_kill(t, SIGUSR1)\` : envoie un signal à un thread précis ; \`sigwait\` : attend un signal.
- \`pthread_cleanup_push\` : une routine de nettoyage, appelée si le thread est arrêté.
- Une fonction **thread-safe** peut être appelée par plusieurs threads à la fois. Le \`man\` l'indique (section ATTRIBUTES).`
  },
  {
    id: 'thr-code-cond', type: 'code', title: 'Attendre que ce soit prêt', skills: ['thr.cond', 'thr.mutex'],
    q: `Le thread \`afficher\` doit attendre que \`main\` ait mis \`valeur\` à 42. Pour l'instant, il affiche \`Valeur : 0\`.

Utilise une **condition** pour obtenir \`Valeur : 42\`. La boucle d'attente ne doit pas consommer de processeur.`,
    starter: INCU + String.raw`
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t cond = PTHREAD_COND_INITIALIZER;
int pret = 0;
int valeur = 0;

void *afficher(void *arg)
{
    printf("Valeur : %d\n", valeur);
    return NULL;
}

int main()
{
    pthread_t t;
    pthread_create(&t, NULL, afficher, NULL);
    sleep(1);
    valeur = 42;
    pret = 1;
    pthread_join(t, NULL);
    return 0;
}
`,
    tests: [{ name: 'le thread attend', out: 'Valeur : 42\n', scheds: ['pere', 'fils', 'hasard'] }],
    must: [['pthread_cond_wait\\s*\\(', 'Attends avec `pthread_cond_wait`.'], ['pthread_cond_(signal|broadcast)\\s*\\(', 'Préviens avec `pthread_cond_signal`.'], ['while\\s*\\([^)]*pret', 'Mets `pthread_cond_wait` dans une boucle `while` sur `pret`.']],
    noWarnings: true,
    hints: ['Dans le thread : `lock`, puis `while (pret == 0) pthread_cond_wait(&cond, &mutex);`, puis l\'affichage, puis `unlock`.', 'Dans `main` : `lock`, les deux affectations, `pthread_cond_signal(&cond);`, `unlock`.'],
    solution: INCU + String.raw`
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;
pthread_cond_t cond = PTHREAD_COND_INITIALIZER;
int pret = 0;
int valeur = 0;

void *afficher(void *arg)
{
    pthread_mutex_lock(&mutex);
    while (pret == 0)
        pthread_cond_wait(&cond, &mutex);
    printf("Valeur : %d\n", valeur);
    pthread_mutex_unlock(&mutex);
    return NULL;
}

int main()
{
    pthread_t t;
    pthread_create(&t, NULL, afficher, NULL);
    sleep(1);
    pthread_mutex_lock(&mutex);
    valeur = 42;
    pret = 1;
    pthread_cond_signal(&cond);
    pthread_mutex_unlock(&mutex);
    pthread_join(t, NULL);
    return 0;
}
`,
    solExpl: 'La variable `pret` est indispensable : si `main` prévient **avant** que le thread attende, le signal est perdu, mais `pret` vaut déjà 1 et le thread ne s\'endort pas.'
  },
  {
    id: 'thr-qcm-detach', type: 'qcm', title: 'main s\'en va', skills: ['thr.cond', 'thr.basics'],
    q: '`main` crée un thread qui compte jusqu\'à 10 en dormant une seconde à chaque fois, le détache avec `pthread_detach`, puis fait `return 0;`. Combien de nombres s\'affichent ?',
    choices: [
      { t: '10 : il est détaché, donc indépendant', why: 'Détaché veut seulement dire « personne ne l\'attendra ». Il fait toujours partie du processus.' },
      { t: '0 ou 1 : le processus se termine avec `main`', ok: true, why: '`return` dans `main` termine le processus, et tous ses threads.' },
      { t: '10, mais `main` attend la fin', why: '`return` n\'attend pas les threads.' },
      { t: 'Erreur : on ne peut pas détacher un thread', why: '`pthread_detach` existe pour ça.' }
    ],
    expl: 'Avec `pthread_exit(NULL);` à la place de `return 0;`, le processus attendrait le dernier thread : on verrait les 10 nombres.'
  }
];
G.CONTENT_FICHES.threads = `### Créer, attendre
\`\`\`c
#include <pthread.h>              // gcc prog.c -o prog -pthread

void *routine(void *args)
{
    args_t *val = args;           // redonner son type à l'adresse
    …
    return NULL;                  // ou une adresse (malloc), ou pthread_exit(…)
}

pthread_t t;
pthread_create(&t, NULL, routine, &val);
pthread_join(t, NULL);            // ou (void **)&res
\`\`\`
Renvoient 0, ou directement le code d'erreur.

### Thread ou processus ?
- Partagé : globales, tas, fichiers ouverts. Propre à chacun : pile (variables locales), registres, \`errno\`.
- Pas de zombie ni d'orphelin. \`exit\` ou la fin de \`main\` arrêtent **tous** les threads.

### Mutex
\`\`\`c
pthread_mutex_t mutex = PTHREAD_MUTEX_INITIALIZER;   // globale
pthread_mutex_lock(&mutex);
total = total + 1;
pthread_mutex_unlock(&mutex);     // seulement par celui qui a verrouillé
\`\`\`

### Pièges
- \`&i\` dans une boucle : tous les threads lisent le même \`i\`. Une case par thread.
- Renvoyer l'adresse d'une variable locale.
- Verrouiller deux fois le même mutex : bloqué par soi-même.
- \`pthread_cond_wait(&cond, &mutex)\` : dans un \`while\`, mutex verrouillé.`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
