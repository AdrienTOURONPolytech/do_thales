/* Révisions C : plan du cours (chapitres dans l'ordre des TP du prof) et notions évaluées.
   Le poids « w » d'une notion reflète son importance à l'examen (sujets des annales). */
(function (G) {
'use strict';
G.CONTENT_CHAPTERS = G.CONTENT_CHAPTERS || [];
const ch = (id, num, title) => { if (!G.CONTENT_CHAPTERS.find((c) => c.id === id)) G.CONTENT_CHAPTERS.push({ id, num, title, items: [], intro: '' }); };
ch('env', 1, 'Premier programme : écrire, compiler, exécuter');
ch('types', 2, 'Variables, types, mémoire et printf');
ch('fonctions', 3, 'Opérateurs, conditions et fonctions');
ch('boucles', 4, 'Boucles');
ch('tableaux', 5, 'Tableaux');
ch('chaines', 6, 'Chaînes de caractères');
ch('pointeurs', 7, 'Pointeurs');
ch('structures', 8, 'Structures');
ch('miparcours', 9, 'Exercice de mi-parcours');
ch('allocation', 10, 'Allocation dynamique (malloc, free)');
ch('listes', 11, 'Listes chaînées et structures dynamiques');
ch('modules', 12, 'Préprocesseur, compilation séparée et Makefile');
ch('fichiers', 13, 'Bonus : entrées, sorties et fichiers');

G.CONTENT_SKILLS = [
  { id: 'env.structure', ch: 'env', name: 'Structure d\'un programme (#include, main, return)', w: 2 },
  { id: 'env.compile', ch: 'env', name: 'Compiler avec gcc (-o, -Wall)', w: 2 },
  { id: 'env.run', ch: 'env', name: 'Exécuter un programme (./)', w: 1 },
  { id: 'env.printf', ch: 'env', name: 'Afficher du texte (printf, \\n)', w: 2 },
  { id: 'env.exit', ch: 'env', name: 'Code de retour (return, echo $?)', w: 1 },
  { id: 'env.errors', ch: 'env', name: 'Lire les erreurs et avertissements de gcc', w: 2 },
  { id: 'types.vars', ch: 'types', name: 'Déclarer et initialiser des variables', w: 3 },
  { id: 'types.sizes', ch: 'types', name: 'Types et tailles (sizeof, -m32)', w: 2 },
  { id: 'types.printf', ch: 'types', name: 'Formats de printf (%d, %f, %c, %x, largeur, précision)', w: 3 },
  { id: 'types.conv', ch: 'types', name: 'Conversions et division entière', w: 2 },
  { id: 'fn.ops', ch: 'fonctions', name: 'Opérateurs (arithmétiques, logiques, priorités)', w: 2 },
  { id: 'fn.if', ch: 'fonctions', name: 'Conditions (if, else, switch)', w: 3 },
  { id: 'fn.scanf', ch: 'fonctions', name: 'Lire au clavier (scanf)', w: 2 },
  { id: 'fn.functions', ch: 'fonctions', name: 'Écrire et appeler des fonctions', w: 4 },
  { id: 'fn.scope', ch: 'fonctions', name: 'Portée et variables non initialisées', w: 2 },
  { id: 'loops.for', ch: 'boucles', name: 'Boucles for, while, do…while', w: 4 },
  { id: 'loops.nested', ch: 'boucles', name: 'Boucles imbriquées', w: 2 },
  { id: 'arr.basics', ch: 'tableaux', name: 'Tableaux : déclarer, parcourir, indices', w: 4 },
  { id: 'arr.algo', ch: 'tableaux', name: 'Algorithmes sur tableaux (min, max, tri, recherche)', w: 3 },
  { id: 'arr.2d', ch: 'tableaux', name: 'Tableaux à deux dimensions', w: 2 },
  { id: 'str.char', ch: 'chaines', name: 'Caractères et code ASCII', w: 2 },
  { id: 'str.basics', ch: 'chaines', name: 'Chaînes : \'\\0\', parcours, longueur', w: 4 },
  { id: 'str.lib', ch: 'chaines', name: 'Fonctions de string.h', w: 3 },
  { id: 'str.argv', ch: 'chaines', name: 'Arguments de la ligne de commande (argc, argv)', w: 2 },
  { id: 'ptr.basics', ch: 'pointeurs', name: 'Pointeurs : &, *, adresses', w: 5 },
  { id: 'ptr.params', ch: 'pointeurs', name: 'Passage par adresse (modifier une variable)', w: 4 },
  { id: 'ptr.arith', ch: 'pointeurs', name: 'Pointeurs et tableaux, arithmétique', w: 4 },
  { id: 'struct.basics', ch: 'structures', name: 'Structures : définir, initialiser, accéder', w: 4 },
  { id: 'struct.fn', ch: 'structures', name: 'Structures et fonctions (copie, adresse, ->)', w: 3 },
  { id: 'struct.typedef', ch: 'structures', name: 'typedef et tableaux de structures', w: 2 },
  { id: 'mid.project', ch: 'miparcours', name: 'Programme complet de mi-parcours', w: 3 },
  { id: 'alloc.malloc', ch: 'allocation', name: 'malloc, calloc, realloc, free', w: 5 },
  { id: 'alloc.errors', ch: 'allocation', name: 'Erreurs mémoire (fuites, double free, débordements)', w: 4 },
  { id: 'list.linked', ch: 'listes', name: 'Listes chaînées : maillons, parcours, insertion', w: 4 },
  { id: 'list.free', ch: 'listes', name: 'Retirer et libérer des maillons sans fuite', w: 3 },
  { id: 'list.stack', ch: 'listes', name: 'Pile et pointeur de pointeur (modifier la tête)', w: 2 },
  { id: 'list.double', ch: 'listes', name: 'Structure liste (first, last, length) et double chaînage', w: 3 },
  { id: 'mod.pp', ch: 'modules', name: 'Préprocesseur (#define, macros, -D, #ifndef)', w: 2 },
  { id: 'mod.proto', ch: 'modules', name: 'Prototypes, étapes de compilation, bibliothèques (-lm)', w: 2 },
  { id: 'mod.separate', ch: 'modules', name: 'Compilation séparée (.h, gcc -c, édition de liens)', w: 2 },
  { id: 'mod.make', ch: 'modules', name: 'Makefile (règles, variables, make)', w: 2 },
  { id: 'files.io', ch: 'fichiers', name: 'Entrées, sorties et fichiers (EOF, redirections, fopen)', w: 1 }
];

})(typeof globalThis !== 'undefined' ? globalThis : this);
