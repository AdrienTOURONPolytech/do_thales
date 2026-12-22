/* Révisions Systèmes : les 40 questions du TD d'Introduction Système, dans l'ordre du sujet, et les exercices du site qui y répondent. */
(function (G) {
'use strict';
const SANS = 'Le corrigé du dépôt s\'arrête à la partie 1. Ici, les réponses viennent du cours, d\'un vrai gcc et du simulateur RISC-V du site.';
G.CONTENT_TD.unshift(
  { part: 'intro', title: '1.1 Entiers', note: 'La partie 1 a un corrigé : le site suit sa méthode et donne les mêmes résultats.', qs: [
    { t: 'Convertir (10)_{10}, (45)_{10} et (127)_{10} en binaire non signé.', ex: ['ent-td-dec2bin'] },
    { t: 'Convertir (10011)_{2}, (1001011)_{2} et (11101010)_{2}, binaires non signés, en décimal.', ex: ['ent-td-bin2dec'] },
    { t: 'Convertir (−12)_{10}, (−65)_{10} et (−234)_{10} en binaire signé.', ex: ['ent-td-neg'] },
    { t: 'Convertir (101001001)_{2}, (1001110011)_{2} et (0001110011)_{2}, binaires signés, en décimal.', ex: ['ent-td-lire'] },
    { t: 'Additionner (101001001)_{2} avec (1001110011)_{2}, en binaire signé, et vérifier en décimal.', ex: ['ent-td-add'] }
  ] },
  { part: 'intro', title: '1.2 Flottants', qs: [
    { t: 'Convertir (182,5)_{10} en flottant IEEE 754 simple précision.', ex: ['flt-td-enc'] },
    { t: 'Convertir (0 10000101 10001000101100110011010)_{2} en décimal.', ex: ['flt-td-lire'] },
    { t: 'Essayer de convertir (34,2)_{10}. Que se passe-t-il ?', ex: ['flt-td-boucle'] },
    { t: 'Additionner deux flottants, et vérifier en décimal.', ex: ['flt-td-add'] }
  ] },
  { part: 'intro', title: '1.3 Caractères', qs: [
    { t: 'Convertir sept octets en texte avec la table ASCII.', ex: ['car-td-lire'] },
    { t: 'Convertir « Bienvenue » en binaire avec la table ASCII.', ex: ['car-td-ecrire'] },
    { t: 'δ est codé par (11001110 10110100)_{2} : comment savoir qu\'il s\'agit d\'un seul caractère sur 16 bits, et non de deux ?', ex: ['car-td-delta'] }
  ] },
  { part: 'intro', title: '1.4 Hexadécimal', qs: [
    { t: 'Convertir 1FF3 en binaire.', ex: ['car-td-hex'] },
    { t: 'Convertir EE44 en décimal.', ex: ['car-td-hex'] },
    { t: 'Convertir (11101001)_{2} en hexadécimal.', ex: ['car-td-hex'] },
    { t: 'Convertir (145)_{10} en hexadécimal.', ex: ['car-td-hex'] }
  ] },
  { part: 'intro', title: '1.5 Implémentation', qs: [
    { t: '`printf("%d\\n", (x >> 4) & 1);` avec x = 120 : qu\'affiche ce programme ? Modifier le décalage pour voir ce qui se passe.', ex: ['impl-predict-decalage', 'impl-calc-decalages'] },
    { t: 'Afficher `sizeof(int)`. Sur combien de bits est stocké un entier ? Quel intervalle de valeurs pour un `int` ? Un `unsigned int` ?', ex: ['impl-code-sizeof', 'impl-calc-bornes'] },
    { t: 'Coder `printIntBinary`, qui affiche le binaire d\'un entier.', ex: ['impl-lines-int', 'impl-code-int'] },
    { t: 'Réaliser l\'addition d\'entiers signés de l\'exercice précédent, afficher le résultat et son binaire.', ex: ['impl-code-add'] },
    { t: 'Coder `printFloatBinary`, qui affiche le binaire d\'un flottant simple précision.', ex: ['impl-code-float'] },
    { t: 'Créer un `float` qui vaut 34,2. Constater son binaire.', ex: ['impl-predict-342'] },
    { t: 'Réaliser l\'addition de flottants de l\'exercice précédent, afficher le résultat et son binaire.', ex: ['impl-code-fadd'] },
    { t: 'Coder `printCharBinary`, qui affiche le binaire d\'un caractère.', ex: ['impl-code-char'] },
    { t: 'Afficher le binaire d\'une chaîne de caractères.', ex: ['impl-code-chaine'] }
  ] },
  { part: 'intro', title: '2.1 Structure mémoire', note: SANS, qs: [
    { t: 'Dans quelle section de la mémoire est stockée chacune des variables `w`, `x`, `y`, `z`, `a` et `b` ?', ex: ['mem-td-sections'] },
    { t: 'Compiler ce code et utiliser la commande `size` sur l\'exécutable.', ex: ['mem-shell-size'] },
    { t: 'Afficher l\'adresse mémoire de chacune de ces variables, et faire le lien avec la disposition des sections.', ex: ['mem-code-adresses', 'mem-calc-adresses'] },
    { t: 'Quelles seront les tailles de `.text`, `.data` et `.bss` avec `int w = 1;` ? Vérifier avec `size`.', ex: ['mem-shell-size', 'mem-calc-size'] },
    { t: '`int x[1000000] = {1};` : que contient le tableau ? Regarder la taille des sections et celle de l\'exécutable.', ex: ['mem-predict-tableau', 'mem-shell-tableaux'] },
    { t: 'Mêmes questions avec `{0}`. Pourquoi cette taille ?', ex: ['mem-shell-tableaux', 'mem-qcm-bss'] },
    { t: 'Et avec `int x[1000000];`, que contient le tableau ?', ex: ['mem-shell-tableaux'] }
  ] },
  { part: 'intro', title: '2.2 Compilation', qs: [
    { t: 'Compiler le premier code avec `-S`. Que représente le fichier `.s` ? Identifier les sections.', ex: ['mem-shell-s', 'mem-calc-s'] },
    { t: 'Que fait le code `add` ? Regarder son assembleur, puis ajouter `-O2` : qu\'a fait le compilateur ?', ex: ['mem-predict-add', 'mem-shell-o2', 'mem-qcm-o2'] }
  ] },
  { part: 'intro', title: '3. Assembleur RISC-V', note: SANS, qs: [
    { t: 'Prendre en main le simulateur avec le code exemple du cours.', ex: ['rv-lecon-base', 'rv-bug-coucou'] },
    { t: 'Modifier le code pour réaliser une soustraction au lieu d\'une addition.', ex: ['rv-td-soustraction'] },
    { t: 'Écrire un programme qui demande un prénom et affiche « Bonjour » suivi du prénom.', ex: ['rv-lines-prenom', 'rv-td-prenom'] }
  ] },
  { part: 'intro', title: '3.1 Fonctions et boucles', qs: [
    { t: 'Le code avec `call label` : que fait-il ? Écrire un code équivalent en C.', ex: ['rv-td-call', 'rv-code-call'] },
    { t: 'Le code avec `bgt a1, t0, label2` : que fait-il ? Écrire un code équivalent en C.', ex: ['rv-td-boucle', 'rv-code-boucle'] },
    { t: 'Modifier ce code pour que la sortie soit affichée dans l\'autre sens.', ex: ['rv-td-envers'] }
  ] }
);
})(typeof globalThis !== 'undefined' ? globalThis : this);
