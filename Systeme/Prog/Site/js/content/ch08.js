/* Révisions Prog Système : chapitre 8 — l'ordonnancement (cours, partie 2). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'ordo');
ch.intro = 'Qui a le processeur, et pendant combien de temps ? Vu en cours, absent du TD. On s\'entraîne à **dérouler les algorithmes à la main**, avec un diagramme de Gantt : c\'est la forme que prendrait une question sur papier.';
const A = [{ n: 'P1', at: 0, d: 7 }, { n: 'P2', at: 2, d: 4 }, { n: 'P3', at: 4, d: 1 }, { n: 'P4', at: 5, d: 4 }];
const B = [{ n: 'A', at: 0, d: 5 }, { n: 'B', at: 1, d: 3 }, { n: 'C', at: 2, d: 1 }, { n: 'D', at: 3, d: 2 }];
const C = [{ n: 'A', at: 0, d: 6 }, { n: 'B', at: 1, d: 4 }, { n: 'C', at: 3, d: 2 }, { n: 'D', at: 5, d: 1 }];

ch.items = [
  {
    id: 'ordo-lecon', type: 'lesson', title: 'Trois ordonnanceurs', skills: ['ordo.levels'],
    body: `## Le problème

Il y a des centaines de processus et seulement quelques cœurs. L'**ordonnanceur** décide qui a le processeur, et pour combien de temps. Il cherche à :

- partager le temps **équitablement** ;
- **répondre vite** à l'utilisateur ;
- ne pas laisser le processeur **inoccupé**.

## Trois niveaux de décision

| Ordonnanceur | Il décide… | Transition |
|---|---|---|
| **long terme** | quels programmes deviennent des processus | créé → en attente |
| **moyen terme** (*swapper*) | quels processus sont en mémoire vive ou mis de côté sur le disque | en attente / bloqué ↔ les mêmes, « swap » |
| **court terme** (*dispatcher*) | qui prend le processeur **maintenant**, et combien de temps | en attente ↔ en cours d'exécution |

> [!astuce] Retenir par la fréquence
> Long terme : rarement. Moyen terme : de temps en temps. Court terme : des centaines de fois par seconde.

Un **ordonnanceur à deux niveaux** combine les deux derniers : il choisit en même temps quels processus ramener du disque et lequel exécuter parmi ceux déjà en mémoire.

## Préemptif ou non ?

- **Non préemptif** : un processus garde le processeur jusqu'à ce qu'il se termine ou se bloque (entrée/sortie). Exemples : FCFS, SJF.
- **Préemptif** : l'ordonnanceur peut lui **reprendre** le processeur. Exemples : SRT, tourniquet (*Round Robin*).

> [!retenir] Famine
> Situation où un processus n'obtient **jamais** le processeur, parce que d'autres passent toujours avant lui.`
  },
  {
    id: 'ordo-qcm-niveaux', type: 'qcm', title: 'Qui décide ?', skills: ['ordo.levels'],
    q: 'La mémoire vive est pleine. Un processus bloqué depuis longtemps est copié sur le disque pour libérer de la place. Quel ordonnanceur a décidé ça ?',
    choices: [
      { t: 'Court terme', why: 'Lui choisit qui prend le processeur parmi les processus prêts.' },
      { t: 'Moyen terme', ok: true, why: 'Le *swapper* : il permute les processus entre la mémoire vive et le disque.' },
      { t: 'Long terme', why: 'Lui choisit les programmes qui deviennent des processus.' },
      { t: 'Le processus lui-même', why: 'Un processus ne choisit pas : c\'est le système.' }
    ]
  },
  {
    id: 'ordo-np', type: 'lesson', title: 'Sans préemption : FCFS et SJF', skills: ['ordo.np'],
    body: `## L'exemple qui servira pour tout le chapitre

| Processus | Arrivée | Durée |
|---|---|---|
| P1 | 0 | 7 |
| P2 | 2 | 4 |
| P3 | 4 | 1 |
| P4 | 5 | 4 |

## FCFS : premier arrivé, premier servi

*First-come, first-served*. On les prend dans l'ordre d'arrivée, chacun jusqu'au bout.

\`\`\`text
temps   0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15
P1      ■  ■  ■  ■  ■  ■  ■  ·  ·  ·  ·  ·  ·  ·  ·  ·
P2      ·  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■  ·  ·  ·  ·  ·
P3      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ·  ·  ·  ·
P4      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■
\`\`\`

P3 n'a besoin que d'une unité de temps, mais il attend 7 unités derrière les autres.

**Défaut** : favorise les longs calculs au détriment des processus interactifs. Si un processus ne se termine et ne se bloque jamais : **famine**.

## SJF : le plus court d'abord

*Shortest job first*. Quand le processeur se libère, on prend, parmi ceux **déjà arrivés**, celui dont la durée (estimée, le *burst time*) est la plus courte. À égalité : le premier arrivé.

\`\`\`text
temps   0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15
P1      ■  ■  ■  ■  ■  ■  ■  ·  ·  ·  ·  ·  ·  ·  ·  ·
P2      ·  ·  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■  ·  ·  ·  ·
P3      ·  ·  ·  ·  ·  ·  ·  ■  ·  ·  ·  ·  ·  ·  ·  ·
P4      ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■
\`\`\`

> [!attention] P1 passe quand même en premier
> À l'instant 0, il est **seul**. Et SJF n'est pas préemptif : une fois lancé, P1 va au bout, même quand P3 arrive.

**Défaut** : si des processus courts arrivent sans cesse, un long n'est jamais choisi : **famine**.

## Mesurer

- **Temps de rotation** = fin − arrivée. (Combien de temps entre la demande et le résultat.)
- **Temps d'attente** = rotation − durée. (Combien de temps passé à attendre.)

Pour P3 avec FCFS : rotation = 12 − 4 = 8, attente = 8 − 1 = 7. Avec SJF : 8 − 4 = 4, attente 3.`
  },
  {
    id: 'ordo-gantt-fcfs', type: 'gantt', title: 'FCFS à la main', skills: ['ordo.np'],
    procs: B, algo: 'FCFS', ask: ['rotation', 'attente'],
    expl: 'C ne dure qu\'une unité et attend 6 unités : c\'est tout le défaut de FCFS.'
  },
  {
    id: 'ordo-gantt-sjf', type: 'gantt', title: 'SJF à la main', skills: ['ordo.np'],
    procs: B, algo: 'SJF', ask: ['rotation', 'attente'],
    expl: 'Mêmes processus que l\'exercice précédent : l\'attente moyenne passe de 4 à 3,25. Mais B, arrivé bien avant C et D, est passé en dernier.'
  },
  {
    id: 'ordo-qcm-famine', type: 'qcm', title: 'Famine', skills: ['ordo.np', 'ordo.levels'],
    q: 'Avec SJF, un processus de 100 unités attend. Toutes les 2 unités de temps, un nouveau processus de 3 unités arrive. Que devient le long ?',
    choices: [
      { t: 'Il passe quand le premier court est terminé', why: 'À ce moment-là, il y a déjà d\'autres processus courts prêts, qui passent avant lui.' },
      { t: 'Il n\'est jamais exécuté : c\'est une famine', ok: true, why: 'Il y a toujours un processus plus court dans la file.' },
      { t: 'Il est exécuté par petits morceaux', why: 'SJF n\'est pas préemptif : pas de morceaux.' },
      { t: 'Sa priorité augmente avec le temps', why: 'Ça, c\'est le **vieillissement**, une solution qu\'il faut ajouter : SJF ne le fait pas.' }
    ]
  },
  {
    id: 'ordo-p', type: 'lesson', title: 'Avec préemption : SRT et tourniquet', skills: ['ordo.p'],
    body: `## SRT : le plus court temps restant

*Shortest remaining time* : la version **préemptive** de SJF. À chaque **arrivée**, on compare la durée du nouveau avec le temps qui **reste** au processus en cours. Si le nouveau est plus court, il prend la place.

\`\`\`text
temps   0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15
P1      ■  ■  ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■  ■
P2      ·  ·  ■  ■  ·  ■  ■  ·  ·  ·  ·  ·  ·  ·  ·  ·
P3      ·  ·  ·  ·  ■  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·
P4      ·  ·  ·  ·  ·  ·  ·  ■  ■  ■  ■  ·  ·  ·  ·  ·
\`\`\`

- t = 2 : P2 arrive (4) ; il reste 5 à P1 → P2 prend la place.
- t = 4 : P3 arrive (1) ; il reste 2 à P2 → P3 prend la place.
- t = 5 : P4 arrive (4) ; restes : P1 5, P2 2 → P2 reprend.

L'attente moyenne tombe à 3 (contre 4,75 pour FCFS). **Défaut** : famine possible, et il faut savoir **estimer** les durées.

## RR : le tourniquet

*Round Robin*. Une file d'attente. Le premier de la file reçoit le processeur pendant une durée fixe, le **quantum**. S'il n'a pas fini, il retourne **en queue** de file.

Avec un quantum de 2 :

\`\`\`text
temps   0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15
P1      ■  ■  ·  ·  ■  ■  ·  ·  ·  ·  ·  ■  ■  ·  ·  ■
P2      ·  ·  ■  ■  ·  ·  ·  ■  ■  ·  ·  ·  ·  ·  ·  ·
P3      ·  ·  ·  ·  ·  ·  ■  ·  ·  ·  ·  ·  ·  ·  ·  ·
P4      ·  ·  ·  ·  ·  ·  ·  ·  ·  ■  ■  ·  ·  ■  ■  ·
\`\`\`

> [!astuce] La méthode : écrire la file
> À chaque fin de quantum, note la file : d'abord les nouveaux arrivés, puis celui qui vient de perdre le processeur. À t = 4 : la file contient P1 (qui attend depuis t = 2), P3 (qui vient d'arriver), puis P2.

Pas de famine : tout le monde passe à son tour.

## Choisir le quantum

| Quantum | Problème |
|---|---|
| trop **petit** | on passe son temps à **commuter** (changer de contexte) au lieu de travailler |
| trop **grand** | mauvaise **réactivité** : chacun attend longtemps son tour ; à la limite, c'est FCFS |`
  },
  {
    id: 'ordo-gantt-srt', type: 'gantt', title: 'SRT à la main', skills: ['ordo.p'],
    procs: C, algo: 'SRT', ask: ['rotation', 'attente'],
    expl: 'Le piège est à t = 3 : C (2) arrive, mais il reste aussi 2 à B. Pas **plus court**, donc pas de préemption.'
  },
  {
    id: 'ordo-gantt-rr', type: 'gantt', title: 'Tourniquet, quantum 2', skills: ['ordo.p'],
    procs: B, algo: 'RR', q0: 2, ask: ['rotation', 'attente'],
    expl: 'C se termine avant la fin de son quantum : le suivant prend la main tout de suite, avec un quantum **entier**.'
  },
  {
    id: 'ordo-gantt-rr3', type: 'gantt', title: 'Tourniquet, quantum 3', skills: ['ordo.p'],
    procs: C, algo: 'RR', q0: 3, ask: ['attente'],
    expl: 'L\'attente moyenne est de 5,5. Avec un quantum de 2 sur les mêmes processus, elle serait de 5 : ce n\'est pas le point fort du tourniquet. Son point fort, c\'est que tout le monde obtient vite un premier passage.'
  },
  {
    id: 'ordo-qcm-quantum', type: 'qcm', title: 'Le quantum', skills: ['ordo.p'],
    q: 'On fait passer le quantum d\'un tourniquet de 10 ms à 10 secondes. Que se passe-t-il ?',
    choices: [
      { t: 'On perd plus de temps en changements de contexte', why: 'Au contraire : il y en a beaucoup moins.' },
      { t: 'Les programmes interactifs réagissent mal, et on se rapproche de FCFS', ok: true, why: 'Presque tous les processus se terminent avant la fin de leur quantum : c\'est comme s\'il n\'y avait plus de préemption.' },
      { t: 'Certains processus ne passent jamais', why: 'Le tourniquet reste une file : chacun a son tour, même s\'il est long à venir.' },
      { t: 'Rien', why: 'Le quantum est le réglage principal du tourniquet.' }
    ]
  },
  {
    id: 'ordo-ml', type: 'lesson', title: 'Priorités : MLQ et MLFQ', skills: ['ordo.ml'],
    body: `## MLQ : une file par priorité

*Multilevel queue*. Chaque processus a une priorité, et chaque priorité a sa **propre file**, avec son propre algorithme (FCFS, tourniquet…). L'ordonnanceur prend toujours la tête de la file la plus prioritaire non vide.

**Problème** : tant qu'il y a des processus prioritaires, les autres n'ont rien : famine. Deux remèdes :

- le **vieillissement** : la priorité d'un processus **baisse** au fur et à mesure qu'il s'exécute (ou monte quand il attend) ;
- donner à chaque file un **pourcentage** du temps processeur.

## MLFQ : on peut changer de file

*Multilevel feedback queue*. Les processus **se déplacent** entre les files selon leur comportement. Plus une file est prioritaire, plus son quantum est **court**.

| Ce que fait le processus | Conséquence |
|---|---|
| il **épuise** son quantum sans finir (gros calcul) | **rétrogradé** : file moins prioritaire, mais quantum plus long |
| il se **bloque** avant la fin (interactif : clavier, réseau) | **promu** : file plus prioritaire |

Résultat : les programmes interactifs répondent vite, et les gros calculs avancent par longues tranches quand la place est libre.

> [!retenir] Les 4 paramètres d'un MLFQ
> 1. Le **nombre** de files.
> 2. L'**algorithme** de chaque file.
> 3. Quand faire **monter ou descendre** un processus.
> 4. Dans quelle file **placer** un processus qui arrive.`
  },
  {
    id: 'ordo-gantt-prio', type: 'gantt', title: 'Avec des priorités', skills: ['ordo.ml', 'ordo.p'],
    procs: [{ n: 'A', at: 0, d: 4, pr: 3 }, { n: 'B', at: 1, d: 3, pr: 1 }, { n: 'C', at: 2, d: 2, pr: 2 }, { n: 'D', at: 6, d: 2, pr: 1 }], algo: 'PRIO', ask: ['attente'],
    expl: 'A commence, puis ne retrouve le processeur qu\'à t = 8, quand il n\'y a plus personne de plus prioritaire. Si des processus de priorité 1 continuaient d\'arriver, ce serait une famine.'
  },
  {
    id: 'ordo-qcm-mlfq', type: 'qcm', title: 'Monter ou descendre', skills: ['ordo.ml'],
    q: 'Dans un MLFQ, un éditeur de texte passe son temps à attendre le clavier, et un programme calcule des décimales de π. Où finissent-ils ?',
    choices: [
      { t: 'L\'éditeur dans une file prioritaire, le calcul dans une file peu prioritaire', ok: true, why: 'L\'éditeur se bloque avant la fin de son quantum : il monte. Le calcul épuise toujours le sien : il descend.' },
      { t: 'Le calcul dans une file prioritaire, car il a besoin de plus de temps', why: 'Il a besoin de temps, mais pas de réactivité : il reçoit un quantum long, avec une priorité basse.' },
      { t: 'Les deux dans la même file', why: 'Leur comportement les sépare : c\'est tout l\'intérêt du *feedback*.' },
      { t: 'Ça dépend uniquement de leur ordre d\'arrivée', why: 'Ça, c\'est FCFS.' }
    ]
  }
];

G.CONTENT_FICHES.ordo = `### Trois niveaux
- **Long terme** : quels programmes deviennent des processus.
- **Moyen terme** (*swapper*) : mémoire vive ↔ disque.
- **Court terme** (*dispatcher*) : qui a le processeur, combien de temps.

### Les algorithmes
| | Préemptif ? | Règle | Défaut |
|---|---|---|---|
| **FCFS** | non | ordre d'arrivée | les courts attendent derrière les longs |
| **SJF** | non | le plus court parmi les arrivés | famine des longs, durée à estimer |
| **SRT** | oui | le plus court temps **restant**, à chaque arrivée | famine, durée à estimer |
| **RR** | oui | chacun son **quantum**, puis queue de file | quantum trop petit : commutations ; trop grand : peu réactif |
| **MLQ** | — | une file par priorité | famine → vieillissement, % de temps |
| **MLFQ** | — | on change de file : quantum épuisé ↓, bloqué avant ↑ | 4 paramètres à régler |

### Calculs
- Rotation = fin − arrivée.
- Attente = rotation − durée.

### Méthode
- SRT : ne comparer qu'aux **arrivées** ; à égalité, on ne change pas.
- RR : écrire la file à chaque changement (nouveaux arrivés, puis celui qui sort).`;
})(typeof globalThis !== 'undefined' ? globalThis : this);
