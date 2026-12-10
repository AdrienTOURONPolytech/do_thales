/* Révisions C : examens blancs, repris des annales du dépôt (C/Annales/exam_C_1.pdf et exam_C_2.pdf).
   Une question est soit définie ici, soit reprise d'un exercice des chapitres (ref), avec son barème.
   Le barème est indicatif : les sujets n'en donnent pas. */
(function (G) {
'use strict';

const EVENS = [];
for (let i = 0; i <= 100; i += 2) EVENS.push(i);

G.CONTENT_EXAMS = [
  {
    id: 'exam1', title: 'Sujet 1 — échauffement, crypter des messages, lecture de code', source: 'exam_C_1', duration: 90,
    intro: `Durée **1 h 30**, sur « papier » : pendant l'épreuve, pas de compilation ni de tests (l'éditeur n'a même pas de coloration). Lorsqu'une consigne demande d'afficher un résultat, utilise \`printf\` (\`%d\` entiers, \`%f\` réels, \`%c\` caractères, \`%s\` chaînes, \`%p\` adresses).`,
    parts: [
      { title: 'Partie 1 : Échauffement', questions: [
        { id: 'e1q1', label: 'Exercice 1', pts: 2, type: 'code', title: 'Les entiers pairs, sans if',
          q: `Directement dans une fonction \`main\`, écrire un code qui affiche les entiers **pairs** entre 0 et 100 (inclus). Essayer d'écrire ceci **sans utiliser de \`if\`**.

*(Un nombre par ligne ou séparés par des espaces : les deux sont acceptés.)*`,
          starter: '#include <stdio.h>\n#include <stdlib.h>\n\n',
          tests: [{ name: 'affichage', outRe: '^\\s*' + EVENS.join('\\s+') + '\\s*$' }],
          must: [['(?<![\\s\\S])(?![\\s\\S]*\\bif\\s*\\()', 'Sans `if` : une boucle qui avance de 2 en 2 (`i += 2`).']],
          solution: '#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    for (int i = 0; i <= 100; i += 2) {\n        printf("%d\\n", i);\n    }\n    return EXIT_SUCCESS;\n}\n' },
        { id: 'e1q2', label: 'Exercice 2', pts: 2, ref: 'struct-exam-demo' },
        { id: 'e1q3', label: 'Exercice 3', pts: 2, type: 'code', title: 'swap',
          q: `Écrire une fonction \`swap\` qui échange les valeurs de deux entiers en utilisant des pointeurs. Écrire une fonction \`main\` utilisant votre fonction \`swap\` et afficher le contenu des variables **avant et après** l'appel de la fonction \`swap\`.

*(Pour la correction automatique : utilise deux variables valant **3** et **7**, et affiche-les sur une ligne avant l'appel, puis sur une ligne après.)*`,
          starter: '#include <stdio.h>\n#include <stdlib.h>\n\n',
          tests: [{ name: 'avant / après', outRe: '^[^\\n]*\\b3\\b\\D*\\b7\\b[^\\n]*\\n[^\\n]*\\b7\\b\\D*\\b3\\b[^\\n]*\\n?$' }],
          must: [['swap\\s*\\(\\s*int\\s*\\*\\s*\\w+\\s*,\\s*int\\s*\\*\\s*\\w+\\s*\\)', '`swap` doit recevoir deux **pointeurs** : `void swap(int *a, int *b)`.']],
          solution: '#include <stdio.h>\n#include <stdlib.h>\n\nvoid swap(int *a, int *b) {\n    int tmp = *a;\n    *a = *b;\n    *b = tmp;\n}\n\nint main(void) {\n    int a = 3, b = 7;\n    printf("a = %d, b = %d\\n", a, b);\n    swap(&a, &b);\n    printf("a = %d, b = %d\\n", a, b);\n    return EXIT_SUCCESS;\n}\n' },
        { id: 'e1q4', label: 'Exercice 4', pts: 2, type: 'code', title: 'my_tab et sizeof',
          q: `- Écrire l'instruction créant une variable \`my_tab\`, un tableau de 4 entiers contenant les valeurs : 8, -5, 12 et 7 (une seule ligne de code attendue).
- Écrire une fonction \`modifie\` prenant en argument un tableau d'entiers et modifiant le **2e élément** par 42. Cette fonction affiche ensuite \`sizeof\` du tableau (format \`%zu\`).
- Écrire une instruction faisant appel à cette fonction avec comme argument \`my_tab\`.

*(Pour la correction automatique : le tout dans \`main\`, et après l'appel, affiche \`my_tab[1]\`. La question « quelle est la valeur affichée ? Justifiez » est la suivante.)*`,
          starter: '#include <stdio.h>\n#include <stdlib.h>\n\n',
          tests: [{ name: 'affichage (sizeof puis my_tab[1])', outRe: '^\\s*8\\s+42\\s*$' }],
          must: [['int\\s+my_tab\\s*\\[\\s*4?\\s*\\]\\s*=\\s*\\{\\s*8\\s*,\\s*-5\\s*,\\s*12\\s*,\\s*7\\s*\\}', 'Une seule ligne : `int my_tab[4] = {8, -5, 12, 7};`.']],
          solution: '#include <stdio.h>\n#include <stdlib.h>\n\nvoid modifie(int tab[]) {\n    tab[1] = 42;\n    printf("%zu\\n", sizeof(tab));\n}\n\nint main(void) {\n    int my_tab[4] = {8, -5, 12, 7};\n    modifie(my_tab);\n    printf("%d\\n", my_tab[1]);\n    return EXIT_SUCCESS;\n}\n',
          solExpl: 'gcc avertit (« sizeof on array function parameter will return size of int * ») : c\'est justement l\'objet de la question suivante.' },
        { id: 'e1q4b', label: 'Exercice 4 (suite)', pts: 1, ref: 'ptr-qcm-sizeof' }
      ] },
      { title: 'Partie 2 : Crypter des messages', intro: `L'alphabet de référence est \`"abcdefghijklmnopqrstuvwxyz"\`. Un alphabet mélangé en est une permutation, par exemple \`"qwertyuiopasdfghjklzxcvbnm"\` : pour crypter, chaque lettre est remplacée par la lettre de même position dans l'alphabet mélangé. **Ne perdez pas de temps à réécrire la fonction \`main\` : chaque exercice consiste à écrire une fonction.**`, questions: [
        { id: 'e1q5', label: 'Exercices 5 et 6', pts: 3, ref: 'str-exam-position' },
        { id: 'e1q7', label: 'Exercice 7', pts: 3, ref: 'ptr-exam-crypter' },
        { id: 'e1q8', label: 'Exercice 8 (bonus)', pts: 1, bonus: true, ref: 'str-exam-crypter' },
        { id: 'e1q9', label: 'Exercice 9 (bonus)', pts: 1, bonus: true, ref: 'str-code-az' }
      ] },
      { title: 'Partie 3 : Lecture de code', questions: [
        { id: 'e1q10', label: 'Exercice 10', pts: 2, ref: 'ptr-qcm-exam10' },
        { id: 'e1q11', label: 'Exercice 11', pts: 3, ref: 'struct-exam-mystere' }
      ] }
    ]
  },
  {
    id: 'exam2', title: 'Sujet 2 — allocation dynamique, liste chaînée, histogramme', source: 'exam_C_2', duration: 90,
    intro: `Durée **1 h 30**, sur « papier ». Pour toutes les questions de la partie 1 : à vous de trouver s'il faut utiliser des pointeurs. Dans la partie 2, il n'est **pas** nécessaire de gérer les erreurs d'allocation, mais il faut éviter les fuites mémoire (la correction automatique les détecte, comme valgrind).`,
    parts: [
      { title: 'Partie 1 : Cours', questions: [
        { id: 'e2q1', label: 'Exercice 1', pts: 2, ref: 'alloc-exam-ex1' },
        { id: 'e2q2', label: 'Exercice 2', pts: 1.5, ref: 'alloc-exam-ex2' },
        { id: 'e2q3', label: 'Exercice 3', pts: 2, ref: 'alloc-exam-ex3' },
        { id: 'e2q4', label: 'Exercice 4', pts: 3, ref: 'list-exam-ll' }
      ] },
      { title: 'Partie 2 : Histogramme', intro: 'Les données, l\'exemple d\'affichage et les consignes sont rappelés dans la première question. Chaque question reprend le code des précédentes (déjà écrit pour toi) : seules les fonctions demandées sont à compléter.', questions: [
        { id: 'e2q5', label: 'Exercices 5 à 8', pts: 4, ref: 'histo-a', pre: 'histo-intro' },
        { id: 'e2q9', label: 'Exercice 9', pts: 1, ref: 'histo-qcm-ex9' },
        { id: 'e2q10', label: 'Exercices 10 à 12', pts: 4, ref: 'histo-b' },
        { id: 'e2q13', label: 'Exercice 13', pts: 2.5, ref: 'histo-c' }
      ] }
    ]
  }
];

})(typeof globalThis !== 'undefined' ? globalThis : this);
