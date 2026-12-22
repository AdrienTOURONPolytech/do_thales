/* Révisions Systèmes : l'aide-mémoire d'Intro (conversions, IEEE 754, ASCII et UTF-8, bits en C, sections, RISC-V). */
(function (G) {
'use strict';
const nib = (n) => n.toString(2).padStart(4, '0');
// table ASCII : une colonne par moitié gauche de l'octet, une ligne par moitié droite
const ascii = () => {
  const cell = (c) => (c === 32 ? 'espace' : c === 127 ? '' : c === 96 ? '`` ` ``' : '`' + String.fromCharCode(c).replace('|', '\\|') + '`');
  const hi = [2, 3, 4, 5, 6, 7];
  return `| | ${hi.map((h) => '`' + nib(h) + '`').join(' | ')} |\n|${'---|'.repeat(7)}\n` +
    Array.from({ length: 16 }, (_, l) => `| \`${nib(l)}\` | ${hi.map((h) => cell(h * 16 + l)).join(' | ')} |`).join('\n');
};
const hexa = () => '| Hexa | Binaire | Hexa | Binaire |\n|---|---|---|---|\n' +
  Array.from({ length: 8 }, (_, i) => `| **${i}** | \`${nib(i)}\` | **${(i + 8).toString(16).toUpperCase()}**${i > 1 ? ` (${i + 8})` : ''} | \`${nib(i + 8)}\` |`).join('\n');

G.CONTENT_MEMO.unshift(
  { id: 'ent', for: ['ent', 'impl'], lang: 'text', title: 'Binaire et complément à deux', rows: [
    ['décimal → binaire', 'Diviser par 2 jusqu\'à obtenir 0, puis lire les restes **de bas en haut**.'],
    ['binaire → décimal', 'Additionner les poids des bits à 1 : 1, 2, 4, 8… en partant de la droite.'],
    ['−n → binaire signé', 'Valeur absolue en binaire, **un 0 devant**, inverser tous les bits, ajouter 1.'],
    ['binaire signé → décimal', 'Commence par 0 : positif, lecture normale. Commence par 1 : enlever 1, inverser, lire, puis mettre le signe moins.'],
    ['additionner deux binaires signés', 'Même largeur d\'abord : recopier le **premier bit** à gauche. La retenue qui sort à la fin est abandonnée.'],
    ['valeurs possibles sur n bits', 'Non signé : 0 à 2^{n} − 1. Signé : −2^{n−1} à 2^{n−1} − 1.']
  ], note: `| 2^{3} | 2^{4} | 2^{5} | 2^{6} | 2^{7} | 2^{8} | 2^{9} | 2^{10} |
|---|---|---|---|---|---|---|---|
| 8 | 16 | 32 | 64 | 128 | 256 | 512 | 1024 |

2^{15} = 32 768 · 2^{16} = 65 536 · 2^{31} = 2 147 483 648 · 2^{32} = 4 294 967 296` },
  { id: 'flt', for: ['flt', 'impl'], lang: 'text', title: 'Flottants IEEE 754', rows: [
    ['signe (1 bit)  exposant biaisé (8)  mantisse (23)', 'Valeur = ± 1,mantisse × 2^{exposant biaisé − 127}. Le 1 devant la virgule n\'est pas écrit.'],
    ['décimal → IEEE 754', 'Partie entière en binaire. Partie après la virgule : multiplier par 2, garder le chiffre devant la virgule, recommencer ; lire **de haut en bas**. Écrire 1,… × 2^{e}. Exposant biaisé = e + 127. Compléter la mantisse à 23 bits avec des 0.'],
    ['IEEE 754 → décimal', 'e = exposant biaisé − 127. Remettre le « 1, » devant la mantisse, déplacer la virgule de e rangs, convertir.'],
    ['additionner', 'Ramener au **plus grand** exposant, additionner les mantisses (avec leur 1), remettre sous la forme 1,… puis recoder.']
  ], note: `| Exposant biaisé | Mantisse | Valeur |
|---|---|---|
| \`00000000\` | que des 0 | 0 (ou −0) |
| \`11111111\` | que des 0 | ± infini |
| \`11111111\` | autre chose | NaN |

2^{−1} = 0,5 · 2^{−2} = 0,25 · 2^{−3} = 0,125 · 2^{−4} = 0,0625 · 2^{−5} = 0,03125

\`double\` : 1 + 11 + 52 bits, biais 1023.` },
  { id: 'car', for: ['car', 'impl'], lang: 'text', title: 'ASCII et UTF-8', rows: [
    ['repères ASCII', '`0` = 48 · `A` = 65 · `a` = 97 · espace = 32. Les lettres et les chiffres se suivent : `C` = 65 + 2 = 67.'],
    ['du texte au binaire', 'Colonne (4 bits de gauche), puis ligne (4 bits de droite) : `B` = `0100 0010`.']
  ], note: `${ascii()}

| UTF-8 | Octets |
|---|---|
| 1 octet (0 à 127, comme ASCII) | \`0xxxxxxx\` |
| 2 octets (jusqu'à 2047) | \`110xxxxx 10xxxxxx\` |
| 3 octets (jusqu'à 65 535) | \`1110xxxx 10xxxxxx 10xxxxxx\` |
| 4 octets | \`11110xxx 10xxxxxx 10xxxxxx 10xxxxxx\` |

Un octet qui commence par \`10\` est toujours la **suite** d'un caractère.` },
  { id: 'hex', for: ['car', 'impl', 'sys'], lang: 'text', title: 'Hexadécimal', rows: [
    ['hexa ↔ binaire', 'Un chiffre = **4 bits**. Pour aller vers l\'hexa, faire les groupes en partant de la **droite**.'],
    ['hexa → décimal', 'Poids 1, 16, 256, 4096 de droite à gauche : `1F` = 1 × 16 + 15 = 31.'],
    ['décimal → hexa', 'Diviser par 16, lire les restes de bas en haut. Ou passer par le binaire.']
  ], note: hexa() },
  { id: 'impl', for: ['impl', 'sys'], title: 'Manipuler les bits en C', inc: ['stdio.h', 'string.h'], rows: [
    ['(x >> n) & 1', 'Le bit numéro n de x (0 : celui de droite). Pour afficher de gauche à droite : `(x >> (taille - 1 - i)) & 1`.'],
    ['x << n', 'Décale à gauche : multiplie par 2^{n}. `x >> n` divise par 2^{n} (un `int` négatif garde son signe).'],
    ['x & masque', 'Garde les bits où le masque vaut 1. `x | (1 << n)` met le bit n à 1, `x ^ (1 << n)` l\'inverse, `x & ~(1 << n)` le met à 0.'],
    ['sizeof(int) * 8', 'Nombre de bits : `sizeof` compte en **octets**. S\'affiche avec `%zu`.'],
    ['void *memcpy(void *dest, const void *src, size_t n);', 'Copie n octets. Pour lire les bits d\'un `float` : `int x; memcpy(&x, &f, sizeof(float));`']
  ], note: `| Type | Octets | Valeurs |
|---|---|---|
| \`char\` | 1 | −128 à 127 |
| \`short\` | 2 | −32 768 à 32 767 |
| \`int\` | 4 | −2^{31} à 2^{31} − 1 |
| \`unsigned int\` | 4 | 0 à 2^{32} − 1 |
| \`long\` | 8 | −2^{63} à 2^{63} − 1 |
| \`float\`, \`double\` | 4, 8 | |` },
  { id: 'mem', for: ['mem', 'archi'], lang: 'text', title: 'Sections, size et gcc', rows: [
    ['size a.out', 'Tailles : `text` (.text + .rodata), `data`, `bss`, puis le total en décimal et en hexadécimal.'],
    ['ls -l a.out', 'Taille du fichier en octets ; `ls -lh` en K ou en M.'],
    ['gcc -S main.c', 'Crée `main.s`, le programme en assembleur. Avec `-O2` : la version optimisée.'],
    ['printf("%p\\n", (void *)&w);', 'Affiche l\'adresse de `w`.']
  ], note: `| De bas en haut | Contient |
|---|---|
| \`.text\` | les instructions |
| \`.rodata\` | \`const\` globales, texte entre guillemets |
| \`.data\` | globales et \`static\` avec une valeur non nulle |
| \`.bss\` | globales et \`static\` sans valeur, ou à 0 |
| tas ↑ | \`malloc\` |
| pile ↓ | locales, paramètres |` },
  { id: 'rv', for: ['rv', 'sys'], lang: 'asm', title: 'RISC-V : instructions', rows: [
    ['li t0, 7', 't0 = 7 : charge une **constante**.'],
    ['mv t1, t0', 't1 = t0.'],
    ['la t0, nom', 't0 = l\'**adresse** de `nom`.'],
    ['lw t1, 0(t0)', 'Lit l\'entier rangé à l\'adresse t0. `lb` : un octet.'],
    ['sw t1, 0(t0)', 'Range t1 à l\'adresse t0. `sb` : un octet.'],
    ['add t2, t0, t1', 't2 = t0 + t1. Pareil : `sub`, `mul`, `div`, `rem`, `and`, `or`, `xor`, `sll`, `srl`, `sra`.'],
    ['addi t0, t0, -1', 'Avec une constante. Pareil : `andi`, `ori`, `xori`, `slli`, `srli`, `srai`. Il n\'y a pas de `subi`.'],
    ['j boucle', 'Saute au label, sans retour.'],
    ['call f', 'Appelle la fonction `f` ; elle se termine par `ret`. Arguments dans `a0`, `a1`… et résultat dans `a0`.'],
    ['beq t0, t1, fin', 'Saute si t0 = t1. `bne` ≠, `blt` <, `ble` ≤, `bgt` >, `bge` ≥. Pour comparer à 0 : le registre `zero`.'],
    ['msg: .string "Bonjour "', 'Un texte, dans `.rodata` ou `.data`.'],
    ['n: .int 12', 'Un entier de 4 octets. `place: .zero 50` : 50 octets à 0.']
  ] },
  { id: 'ecall', for: ['rv'], lang: 'asm', title: 'RISC-V : les services (ecall)', rows: [
    ['li a0, 1\nmv a1, t0\necall', 'Toujours la même forme : numéro dans `a0`, argument dans `a1`, puis `ecall`.']
  ], note: `| \`a0\` | Service | Arguments et résultat |
|---|---|---|
| 1 | afficher un entier | \`a1\` : la **valeur** |
| 4 | afficher une chaîne | \`a1\` : l'**adresse** |
| 5 | lire un entier | résultat dans \`a0\` |
| 8 | lire une chaîne | \`a1\` : adresse, \`a2\` : taille |
| 10 | terminer | |
| 11 | afficher un caractère | \`a1\` : son code |

Numéros de Jupiter, le simulateur du TD.` },
  { id: 'archi', for: ['archi', 'sys'], lang: 'text', title: 'Processeur, mémoires, noyau', rows: [
    ['CO, RI', 'Compteur ordinal : l\'**adresse** de l\'instruction. Registre instruction : l\'**instruction**.'],
    ['fetch, decode, execute, repeat', 'Lire l\'instruction, la comprendre, la faire, recommencer.'],
    ['registres, cache, RAM, masse', 'Du plus rapide au plus grand. La RAM est volatile, la mémoire de masse non.'],
    ['word, dword, qword', '16, 32 et 64 bits. Mot machine : la taille du bus.'],
    ['MMU, tables de pagination', 'La MMU traduit les adresses virtuelles ; le noyau remplit les tables.'],
    ['lexicale, syntaxique, sémantique', 'Les mots, la phrase, le sens (types et portée).'],
    ['CISC, RISC', 'x86-64 : instructions complexes. RISC-V, ARM : instructions simples, de même taille.']
  ] }
);
})(typeof globalThis !== 'undefined' ? globalThis : this);
