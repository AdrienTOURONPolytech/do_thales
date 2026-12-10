/* Révisions C : chapitre 9 — Exercice de mi-parcours (TP exercice 30 : Puissance 4).
   Le projet est découpé en étapes ; chaque étape reprend le code de la précédente.
   Le code de référence est la solution du prof (solution 29). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'miparcours');

// ---------- code du prof, découpé par fonction ----------
const HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define ROWS 6
#define COLS 7
#define EMPTY ' '

// Structure pour représenter un joueur
struct Player {
    char name[20];
    char symbol;
    int score;
};

// Structure pour représenter le plateau de jeu
struct Board {
    char board[ROWS][COLS];
    int current_player; // 1 ou 2
};

`;
const INIT = String.raw`// Initialise le plateau de jeu
void initialize_board(struct Board *board, int starting_player) {
    for (int r = 0; r < ROWS; r++) {
        for (int c = 0; c < COLS; c++) {
            board->board[r][c] = EMPTY;
        }
    }
    board->current_player = starting_player;
}

`;
const PRINT = String.raw`// Affiche le plateau de jeu
void print_board(struct Board *board) {
    printf(" 1 2 3 4 5 6 7\n");
    for (int r = 0; r < ROWS; r++) {
        printf("|");
        for (int c = 0; c < COLS; c++) {
            printf("%c|", board->board[r][c]);
        }
        printf("\n");
    }
}

`;
const MOVE = String.raw`// Place un jeton dans la colonne choisie : renvoie la ligne, ou -1 si impossible
int make_move(struct Board *board, int col, char symbol) {
    if (col < 0 || col >= COLS) {
        return -1;
    }
    for (int r = ROWS - 1; r >= 0; r--) {
        if (board->board[r][col] == EMPTY) {
            board->board[r][col] = symbol;
            return r;
        }
    }
    return -1;
}

`;
const WIN = String.raw`// Vérifie si le coup joué en (row, col) est gagnant
int check_win(struct Board *board, int row, int col) {
    char target = board->board[row][col];
    int directions[4][2] = {{1, 0}, {0, 1}, {1, 1}, {1, -1}};

    for (int i = 0; i < 4; i++) {
        int count = 1;
        int dx = directions[i][0];
        int dy = directions[i][1];

        // Vérifie dans une direction
        for (int step = 1; step < 4; step++) {
            int nx = col + step * dx;
            int ny = row + step * dy;
            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target) {
                count++;
            } else {
                break;
            }
        }

        // Vérifie dans la direction opposée
        for (int step = 1; step < 4; step++) {
            int nx = col - step * dx;
            int ny = row - step * dy;
            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target) {
                count++;
            } else {
                break;
            }
        }

        if (count >= 4) {
            return 1;
        }
    }
    return 0;
}

`;
const SWITCH = String.raw`// Change de joueur courant
void switch_player(struct Board *board) {
    board->current_player = (board->current_player % 2) + 1;
}

`;
const FULL = String.raw`// Vérifie si le plateau est plein
int is_board_full(struct Board *board) {
    for (int c = 0; c < COLS; c++) {
        if (board->board[0][c] == EMPTY) {
            return 0;
        }
    }
    return 1;
}

`;
const PLAY = String.raw`// Boucle principale du jeu
void play_game(struct Player *player1, struct Player *player2, int starting_player) {
    struct Board board;
    initialize_board(&board, starting_player);

    while (1) {
        struct Player *current = (board.current_player == 1) ? player1 : player2;
        print_board(&board);
        printf("%s (%c), choisissez une colonne (1-7): ", current->name, current->symbol);

        int col;
        if (scanf("%d", &col) != 1) {
            printf("Entrée invalide. Veuillez entrer un nombre entre 1 et 7.\n");
            continue;
        }
        col--; // Convertit en indice 0-based

        int row = make_move(&board, col, current->symbol);
        if (row == -1) {
            printf("Colonne invalide ou pleine. Réessayez.\n");
            continue;
        }

        if (check_win(&board, row, col)) {
            print_board(&board);
            printf("%s (%c) a gagné !\n", current->name, current->symbol);
            current->score++;
            break;
        }

        if (is_board_full(&board)) {
            print_board(&board);
            printf("Match nul !\n");
            break;
        }

        switch_player(&board);
    }
}

`;
const MAIN = String.raw`int main() {
    struct Player player1, player2;

    printf("Nom du Joueur 1 (X): ");
    fgets(player1.name, sizeof(player1.name), stdin);
    player1.name[strcspn(player1.name, "\n")] = '\0';
    player1.symbol = 'X';
    player1.score = 0;

    printf("Nom du Joueur 2 (O): ");
    fgets(player2.name, sizeof(player2.name), stdin);
    player2.name[strcspn(player2.name, "\n")] = '\0';
    player2.symbol = 'O';
    player2.score = 0;

    int starting_player = 1;
    while (1) {
        play_game(&player1, &player2, starting_player);
        printf("Scores - %s: %d, %s: %d\n", player1.name, player1.score, player2.name, player2.score);

        char choice;
        printf("Voulez-vous rejouer ? (o/n): ");
        scanf(" %c", &choice);

        if (choice != 'o' && choice != 'O') {
            break;
        }

        // Alterne le joueur démarrant la partie suivante
        starting_player = (starting_player % 2) + 1;
    }

    return EXIT_SUCCESS;
}
`;

// ---------- squelettes à compléter ----------
const STUB_INIT = String.raw`// Initialise le plateau de jeu : toutes les cases à EMPTY, et le joueur courant
void initialize_board(struct Board *board, int starting_player) {
    // À compléter
}

`;
const STUB_PRINT = String.raw`// Affiche le plateau de jeu (numéros de colonnes, puis une ligne de texte par ligne du plateau)
void print_board(struct Board *board) {
    // À compléter
}

`;
const STUB_MOVE = String.raw`// Place un jeton dans la colonne choisie (0 à COLS - 1) : il « tombe » dans la case
// vide la plus basse. Renvoie la ligne où il s'est arrêté, ou -1 si c'est impossible
// (colonne inexistante ou pleine).
int make_move(struct Board *board, int col, char symbol) {
    // À compléter
    return -1;
}

`;
const STUB_WIN = String.raw`// Vérifie si le coup qui vient d'être joué en (row, col) est gagnant :
// 4 jetons identiques alignés (horizontale, verticale ou diagonale). Renvoie 1 ou 0.
int check_win(struct Board *board, int row, int col) {
    // À compléter
    return 0;
}

`;
const STUB_REST = String.raw`// Change de joueur courant (1 -> 2, 2 -> 1)
void switch_player(struct Board *board) {
    // À compléter
}

// Vérifie si le plateau est plein : renvoie 1 ou 0
int is_board_full(struct Board *board) {
    // À compléter
    return 0;
}

// Boucle principale d'une partie
void play_game(struct Player *player1, struct Player *player2, int starting_player) {
    // À compléter
}

`;

// ---------- programmes de test des étapes ----------
const TEST1 = String.raw`/* ----- programme de test (ne pas modifier) ----- */
int main(void) {
    struct Board b;
    initialize_board(&b, 2);
    printf("joueur courant : %d\n", b.current_player);
    print_board(&b);
    b.board[5][0] = 'X';
    b.board[5][3] = 'O';
    b.board[4][3] = 'X';
    b.board[0][6] = 'O';
    print_board(&b);
    return 0;
}
`;
const TEST2 = String.raw`/* ----- programme de test (ne pas modifier) ----- */
int main(void) {
    struct Board b;
    initialize_board(&b, 1);
    printf("%d ", make_move(&b, 3, 'X'));
    printf("%d ", make_move(&b, 3, 'O'));
    printf("%d ", make_move(&b, 0, 'X'));
    printf("%d ", make_move(&b, 7, 'O'));
    printf("%d\n", make_move(&b, -1, 'O'));
    for (int i = 0; i < 6; i++) {
        make_move(&b, 6, i % 2 ? 'O' : 'X');
    }
    printf("colonne 7 pleine : %d\n", make_move(&b, 6, 'X'));
    print_board(&b);
    return 0;
}
`;
const TEST3 = String.raw`/* ----- programme de test (ne pas modifier) ----- */
/* Joue une suite de colonnes (numérotées de 1 à 7), X et O en alternance,
   puis renvoie check_win pour le dernier coup joué. */
int partie(char *coups) {
    struct Board b;
    initialize_board(&b, 1);
    int row = -1, col = -1;
    for (int i = 0; coups[i] != '\0'; i++) {
        col = coups[i] - '1';
        row = make_move(&b, col, i % 2 == 0 ? 'X' : 'O');
    }
    return check_win(&b, row, col);
}

int main(void) {
    printf("horizontale : %d\n", partie("1122334"));
    printf("horizontale par le milieu : %d\n", partie("1122443"));
    printf("verticale : %d\n", partie("1212121"));
    printf("verticale au bord : %d\n", partie("7676767"));
    printf("diagonale montante : %d\n", partie("12234334544"));
    printf("diagonale descendante : %d\n", partie("76654554344"));
    printf("trois seulement : %d\n", partie("112233"));
    printf("trou dans la ligne : %d\n", partie("1122335"));
    printf("rien : %d\n", partie("2345566"));
    return 0;
}
`;

// ---------- sortie attendue d'une session complète (même logique que le programme du prof) ----------
function p4Output(stdin) {
  const lines = stdin.split('\n');
  const n1 = lines[0], n2 = lines[1];
  const toks = lines.slice(2).join(' ').split(/\s+/).filter(Boolean);
  let out = 'Nom du Joueur 1 (X): Nom du Joueur 2 (O): ';
  const P = [null, { name: n1, sym: 'X', score: 0 }, { name: n2, sym: 'O', score: 0 }];
  const win = (b, r, c) => {
    const t = b[r][c];
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      let n = 1;
      for (const s of [1, -1]) for (let k = 1; k < 4; k++) { const x = c + s * k * dx, y = r + s * k * dy; if (x >= 0 && x < 7 && y >= 0 && y < 6 && b[y][x] === t) n++; else break; }
      if (n >= 4) return true;
    }
    return false;
  };
  let start = 1, k = 0;
  for (;;) {
    const b = Array.from({ length: 6 }, () => Array(7).fill(' '));
    const pb = () => { out += ' 1 2 3 4 5 6 7\n' + b.map((r) => '|' + r.map((x) => x + '|').join('') + '\n').join(''); };
    let cur = start;
    for (;;) {
      const p = P[cur];
      pb();
      out += `${p.name} (${p.sym}), choisissez une colonne (1-7): `;
      const t = toks[k++];
      if (t === undefined) return out;
      if (!/^[-+]?\d+$/.test(t)) { out += 'Entrée invalide. Veuillez entrer un nombre entre 1 et 7.\n'; continue; }
      const col = parseInt(t, 10) - 1;
      let row = -1;
      if (col >= 0 && col < 7) for (let r = 5; r >= 0; r--) if (b[r][col] === ' ') { b[r][col] = p.sym; row = r; break; }
      if (row === -1) { out += 'Colonne invalide ou pleine. Réessayez.\n'; continue; }
      if (win(b, row, col)) { pb(); out += `${p.name} (${p.sym}) a gagné !\n`; p.score++; break; }
      if (b[0].every((x) => x !== ' ')) { pb(); out += 'Match nul !\n'; break; }
      cur = cur % 2 + 1;
    }
    out += `Scores - ${n1}: ${P[1].score}, ${n2}: ${P[2].score}\nVoulez-vous rejouer ? (o/n): `;
    const c = toks[k++];
    if (c !== 'o' && c !== 'O') break;
    start = start % 2 + 1;
  }
  return out;
}
const IN_VERT = 'Alice\nBob\n1\n2\n1\n2\n1\n2\n1\nn\n';
const IN_REPLAY = 'Alice\nBob\n9\n0\n1\n1\n1\n1\n1\n1\n1\n2\n3\n2\n3\n2\n3\n2\no\n4\n5\n4\n5\n4\n5\n4\nn\n';
const IN_DRAW = 'Ada\nLinus\n' + '3 4 2 3 3 1 5 1 1 1 7 1 4 2 7 4 7 7 6 1 3 7 2 3 4 4 3 6 6 5 7 5 5 6 5 2 5 6 2 6 2 4'.split(' ').join('\n') + '\nn\n';
const IN_BAD = 'Alice\nBob\nabc\n1\n2\ndeux\n1\n2\n1\n2\n1\nn\n';
const GAME_TESTS = [
  { name: 'victoire verticale d\'Alice', stdin: IN_VERT, out: p4Output(IN_VERT) },
  { name: 'coups invalides, puis une 2e partie (Bob commence)', stdin: IN_REPLAY, out: p4Output(IN_REPLAY) },
  { name: 'match nul (42 coups)', stdin: IN_DRAW, out: p4Output(IN_DRAW) }
];

const BEFORE = (n) => HEAD + '\n' + [INIT, PRINT, MOVE, WIN].slice(0, n).join('');
const PLAY_FIXED = PLAY.replace(/(            printf\("Entrée invalide[^\n]*\n)/, '$1            int c;\n            while ((c = getchar()) != \'\\n\' && c != EOF) {\n                // vide le reste de la ligne\n            }\n            if (c == EOF) {\n                return;\n            }\n');

ch.intro = `L'**exercice 30** du TP : programmer un **Puissance 4** complet pour deux joueurs dans le terminal. C'est l'occasion de tout combiner : structures, tableau 2D, pointeurs sur structures, boucles imbriquées, saisie au clavier. Le projet est découpé en **étapes** (une fonction ou deux à la fois), chacune vérifiée par un programme de test ; à la fin, tu auras le jeu complet, que tu pourras lancer et jouer dans le terminal.`;

ch.items = [
  {
    id: 'p4-intro', type: 'lesson', title: 'Le sujet et l\'organisation du code', skills: ['mid.project', 'struct.basics', 'arr.2d'],
    body: `## Le sujet (résumé)

- **Structures** : \`Board\` (un tableau 2D 6 × 7 de \`char\` + le joueur courant, 1 ou 2) et \`Player\` (un nom de 20 caractères max, un symbole \`'X'\` ou \`'O'\`, un score).
- **Fonctions** : \`initialize_board\`, \`print_board\`, \`make_move\` (avec gestion des erreurs), \`check_win\` (horizontale, verticale, diagonales), \`switch_player\`, \`play_game\` (boucle d'une partie).
- **Règles** : les jetons « tombent » dans la colonne choisie ; 4 alignés = victoire ; plateau plein = match nul ; le premier joueur alterne à chaque partie.
- **Interface** : noms des joueurs au début, numéros de colonnes 1 à 7, saisie sécurisée, scores et nouvelle partie à la fin de chaque partie.
- **Contraintes** : pas d'allocation dynamique, code modulaire, un commentaire par fonction.

## Les choix de représentation

\`\`\`c
#define ROWS 6
#define COLS 7
#define EMPTY ' '                 /* une case vide contient un espace */

struct Board {
    char board[ROWS][COLS];       /* board[r][c] : ligne r (0 = en HAUT), colonne c */
    int current_player;           /* 1 ou 2 */
};
\`\`\`

- La ligne 0 est **en haut** (c'est l'ordre d'affichage), la ligne \`ROWS - 1\` = 5 **en bas** : un jeton qui tombe s'arrête sur la plus grande ligne libre.
- Les colonnes sont numérotées **1 à 7 pour le joueur**, mais **0 à 6 dans le tableau** : on fait \`col - 1\` après la saisie.
- Les fonctions reçoivent un **pointeur** \`struct Board *board\` : elles modifient le plateau de l'appelant (et évitent de copier 46 octets à chaque appel). On accède donc aux cases par \`board->board[r][c]\`.

## L'affichage attendu

\`\`\`
 1 2 3 4 5 6 7
| | | | | | | |
| | | | | | | |
| | | | | | | |
| | | |X| | | |
| | | |O| | | |
|X| |O|X| | | |
Alice (X), choisissez une colonne (1-7):
\`\`\`

> [!astuce]
> À l'examen comme ici : définis d'abord les données (\`#define\`, structures), puis écris et **teste** les fonctions une par une, des plus simples aux plus compliquées. On ne lance jamais le jeu complet en espérant que tout marche du premier coup.`
  },
  {
    id: 'p4-qcm', type: 'qcm', title: 'Les bons réflexes pour le Puissance 4', skills: ['mid.project', 'arr.2d', 'struct.basics'],
    q: 'Avec `struct Board *board`, `ROWS` = 6 (ligne 0 en haut) et `COLS` = 7, quelles affirmations sont vraies ?',
    choices: [
      { t: 'La case en bas à gauche est `board->board[5][0]`.', ok: true, why: 'Dernière ligne (ROWS − 1 = 5), première colonne (0).' },
      { t: 'La case en bas à gauche est `board->board[0][5]`.', why: 'Le premier indice est la **ligne**, le second la **colonne** : `[0][5]` est en haut, 6e colonne.' },
      { t: '`board->current_player = (board->current_player % 2) + 1;` fait passer de 1 à 2 et de 2 à 1.', ok: true, why: '1 % 2 + 1 = 2 et 2 % 2 + 1 = 1. On peut aussi écrire `3 - board->current_player`, ou un `if`.' },
      { t: 'Le plateau est plein si toutes les cases de la ligne 0 (en haut) sont occupées.', ok: true, why: 'Les jetons tombent : une colonne est pleine dès que sa case du haut est prise. Inutile de parcourir les 42 cases.' },
      { t: 'Si le joueur tape 7, on joue dans `board->board[r][7]`.', why: 'Il n\'y a pas de colonne 7 dans le tableau (0 à 6) : il faut convertir `col - 1`. Sinon, on déborde dans la ligne suivante du tableau 2D (ou après le tableau).' }
    ]
  },
  {
    id: 'p4-step1', type: 'code', title: 'Étape 1 : initialiser et afficher le plateau', skills: ['mid.project', 'arr.2d', 'loops.nested', 'struct.basics'],
    q: `Les constantes et les structures sont fournies. Écris :

1. \`void initialize_board(struct Board *board, int starting_player)\` : met **toutes** les cases à \`EMPTY\` et le joueur courant à \`starting_player\` ;
2. \`void print_board(struct Board *board)\` : affiche la ligne \` 1 2 3 4 5 6 7\` (un espace avant chaque chiffre), puis chaque ligne du plateau sous la forme \`|X| |O| | | | |\` : une barre, puis pour chaque case son caractère suivi d'une barre.

Un programme de test est à la fin du fichier (ne le modifie pas).`,
    example: 'joueur courant : 2\n 1 2 3 4 5 6 7\n| | | | | | | |\n…\n 1 2 3 4 5 6 7\n| | | | | | |O|\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | |X| | | |\n|X| | |O| | | |',
    file: 'puissance4.c',
    starter: HEAD + '\n' + STUB_INIT + STUB_PRINT + TEST1,
    tests: [{ name: 'programme de test', out: 'joueur courant : 2\n 1 2 3 4 5 6 7\n' + '| | | | | | | |\n'.repeat(6) + ' 1 2 3 4 5 6 7\n| | | | | | |O|\n' + '| | | | | | | |\n'.repeat(3) + '| | | |X| | | |\n|X| | |O| | | |\n' }],
    noWarnings: true,
    hints: ['`initialize_board` : deux boucles imbriquées, `for (int r = 0; r < ROWS; r++)` et `for (int c = 0; c < COLS; c++)`, avec `board->board[r][c] = EMPTY;`. Puis `board->current_player = starting_player;` (après les boucles).', '`print_board` : `printf(" 1 2 3 4 5 6 7\\n");` puis, pour chaque ligne : `printf("|");`, pour chaque case `printf("%c|", board->board[r][c]);`, et `printf("\\n");` à la fin de la ligne.'],
    solution: HEAD + '\n' + INIT + PRINT + TEST1,
    solExpl: 'Code du prof (solution 29).'
  },
  {
    id: 'p4-step2', type: 'code', title: 'Étape 2 : faire tomber un jeton (make_move)', skills: ['mid.project', 'arr.2d', 'fn.functions'],
    q: `Écris \`int make_move(struct Board *board, int col, char symbol)\` :

- \`col\` est un indice de colonne **du tableau** (0 à 6) ; s'il est hors limites, la fonction renvoie **-1** sans rien modifier ;
- sinon, le jeton tombe : on cherche, en partant du **bas** de la colonne, la première case vide ; on y place \`symbol\` et on renvoie le numéro de cette **ligne** ;
- si la colonne est pleine, on renvoie **-1**.

(La ligne renvoyée servira à \`check_win\`, pour savoir où le dernier jeton s'est arrêté.)`,
    example: '5 4 5 -1 -1\ncolonne 7 pleine : -1\n 1 2 3 4 5 6 7\n| | | | | | |O|\n…',
    file: 'puissance4.c',
    starter: BEFORE(2) + STUB_MOVE + TEST2,
    tests: [{ name: 'programme de test', out: '5 4 5 -1 -1\ncolonne 7 pleine : -1\n 1 2 3 4 5 6 7\n| | | | | | |O|\n| | | | | | |X|\n| | | | | | |O|\n| | | | | | |X|\n| | | |O| | |O|\n|X| | |X| | |X|\n' }],
    noWarnings: true,
    hints: ['Commence par le cas d\'erreur : `if (col < 0 || col >= COLS) return -1;`', 'Puis une boucle qui **descend** les indices de ligne en partant du bas : `for (int r = ROWS - 1; r >= 0; r--)`. Dès que `board->board[r][col] == EMPTY`, place le jeton et `return r;`.', 'Si la boucle se termine sans trouver de case vide, la colonne est pleine : `return -1;` après la boucle.'],
    solution: BEFORE(2) + MOVE + TEST2,
    solExpl: 'Code du prof. Tester `col` **avant** d\'accéder au tableau est indispensable : `board->board[r][7]` ne provoque aucune erreur en C, il écrit dans la case `[r + 1][0]` (les lignes sont rangées les unes après les autres en mémoire).'
  },
  {
    id: 'p4-win', type: 'lesson', title: 'Détecter 4 jetons alignés', skills: ['mid.project', 'arr.2d', 'loops.nested'],
    body: `Inutile de parcourir tout le plateau : seul le **dernier coup** peut créer un alignement, et cet alignement passe forcément par la case \`(row, col)\` où il est tombé.

## Compter dans une direction… et dans la direction opposée

Une direction est un déplacement \`(dx, dy)\` : \`(1, 0)\` horizontal, \`(0, 1)\` vertical, \`(1, 1)\` diagonale « \\ », \`(1, -1)\` diagonale « / ». Pour chacune :

\`\`\`c
int count = 1;                          /* le jeton qu'on vient de poser */
/* vers (dx, dy) : on avance tant que la case existe et contient le même symbole */
for (int step = 1; step < 4; step++) {
    int nx = col + step * dx;
    int ny = row + step * dy;
    if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target) {
        count++;
    } else {
        break;                          /* une case vide, adverse ou hors du plateau : on s'arrête */
    }
}
/* puis la même chose vers (-dx, -dy), avec col - step * dx et row - step * dy */
if (count >= 4) {
    return 1;
}
\`\`\`

Compter **des deux côtés** est indispensable : avec \`X X _ X\` puis un X dans le trou, le dernier jeton est **au milieu** de l'alignement.

## Stocker les 4 directions dans un tableau

\`\`\`c
int directions[4][2] = {{1, 0}, {0, 1}, {1, 1}, {1, -1}};
for (int i = 0; i < 4; i++) {
    int dx = directions[i][0];
    int dy = directions[i][1];
    ...
}
\`\`\`

> [!attention]
> Le test des limites (\`nx >= 0 && nx < COLS && …\`) doit venir **avant** \`board->board[ny][nx]\` : grâce à l'évaluation paresseuse de \`&&\`, la case n'est lue que si elle existe.`
  },
  {
    id: 'p4-step3', type: 'code', title: 'Étape 3 : le coup est-il gagnant ? (check_win)', skills: ['mid.project', 'arr.2d', 'loops.nested'],
    q: `Écris \`int check_win(struct Board *board, int row, int col)\` qui renvoie 1 si le jeton situé en \`(row, col)\` fait partie d'un alignement d'**au moins 4** jetons identiques (horizontal, vertical ou diagonal), 0 sinon.

Le programme de test joue des parties courtes et affiche le résultat de \`check_win\` pour le dernier coup.`,
    example: 'horizontale : 1\nhorizontale par le milieu : 1\nverticale : 1\n…\ntrois seulement : 0',
    file: 'puissance4.c',
    starter: BEFORE(3) + STUB_WIN + TEST3,
    tests: [{ name: 'programme de test', out: 'horizontale : 1\nhorizontale par le milieu : 1\nverticale : 1\nverticale au bord : 1\ndiagonale montante : 1\ndiagonale descendante : 1\ntrois seulement : 0\ntrou dans la ligne : 0\nrien : 0\n' }],
    noWarnings: true,
    hints: ['`char target = board->board[row][col];` puis, pour chacune des 4 directions, compte les jetons identiques des deux côtés (voir la leçon précédente).', 'Pour chaque direction, `count` repart à 1. Dès qu\'une direction donne `count >= 4`, `return 1;`. Après les 4 directions : `return 0;`.', 'Le cas « horizontale par le milieu » échoue ? Tu ne comptes sans doute que dans un sens : ajoute la boucle avec `col - step * dx` et `row - step * dy`.'],
    solution: BEFORE(3) + WIN + TEST3,
    solExpl: 'Code du prof. Une version sans tableau de directions (4 blocs presque identiques) est aussi correcte, mais plus longue et plus propice aux erreurs de copier-coller.'
  },
  {
    id: 'p4-step4', type: 'code', title: 'Étape 4 : la partie complète (play_game)', skills: ['mid.project', 'struct.basics', 'ptr.params', 'fn.scanf'],
    q: `Il reste à écrire :

1. \`void switch_player(struct Board *board)\` : 1 → 2, 2 → 1 ;
2. \`int is_board_full(struct Board *board)\` : 1 si le plateau est plein ;
3. \`void play_game(struct Player *player1, struct Player *player2, int starting_player)\` : une partie complète. Tant que la partie n'est pas finie :
   - afficher le plateau, puis \`Alice (X), choisissez une colonne (1-7): \` (nom et symbole du joueur courant) ;
   - lire un entier ; si la lecture échoue : \`Entrée invalide. Veuillez entrer un nombre entre 1 et 7.\` et recommencer le tour ;
   - jouer dans la colonne (\`col - 1\`) ; si c'est impossible : \`Colonne invalide ou pleine. Réessayez.\` et recommencer le tour ;
   - si le coup est gagnant : afficher le plateau, \`Alice (X) a gagné !\`, augmenter le score du joueur, et terminer ;
   - si le plateau est plein : afficher le plateau, \`Match nul !\`, et terminer ;
   - sinon, changer de joueur.

Le \`main\` (celui du prof) est fourni : il lit les noms, enchaîne les parties, affiche les scores, propose de rejouer et alterne le premier joueur. Le bouton **Exécuter** lance le jeu : tu peux y jouer dans le terminal !`,
    file: 'puissance4.c',
    starter: BEFORE(4) + STUB_REST + MAIN,
    tests: GAME_TESTS,
    noWarnings: true,
    hints: ['`switch_player` : `board->current_player = (board->current_player % 2) + 1;`. `is_board_full` : regarde seulement la ligne 0.', '`play_game` : `struct Board board; initialize_board(&board, starting_player);` puis `while (1) { … }`. Le joueur courant : `struct Player *current = (board.current_player == 1) ? player1 : player2;`.', 'Dans la boucle : `if (scanf("%d", &col) != 1) { printf(…); continue; }`, `col--;`, `int row = make_move(&board, col, current->symbol);`, `if (row == -1) { …; continue; }`, puis `check_win(&board, row, col)` (→ `current->score++; break;`), `is_board_full(&board)` (→ `break;`), et enfin `switch_player(&board);`.'],
    solution: BEFORE(4) + SWITCH + FULL + PLAY + MAIN,
    solExpl: `Code complet du prof (solution 29). Quelques détails à remarquer :

- \`board\` est une variable **locale** de \`play_game\` (une structure, pas un pointeur) : on utilise donc \`board.current_player\` et on passe \`&board\` aux fonctions.
- \`current\` est un **pointeur** vers \`player1\` ou \`player2\` (eux-mêmes des pointeurs vers les joueurs de \`main\`) : \`current->score++\` modifie bien le score du \`main\`.
- \`fgets\` lit le nom avec son \`'\\n'\` ; \`strcspn(name, "\\n")\` donne l'indice de ce \`'\\n'\`, remplacé par \`'\\0'\`.
- L'opérateur \`condition ? a : b\` vaut \`a\` si la condition est vraie, \`b\` sinon.`
  },
  {
    id: 'p4-bug-saisie', type: 'bug', title: 'Saisie sécurisée : le jeu qui s\'emballe', skills: ['mid.project', 'fn.scanf'],
    q: `Le programme du prof a un défaut : si un joueur tape autre chose qu'un nombre (par exemple \`abc\`), le message \`Entrée invalide…\` s'affiche **en boucle, sans fin**. Exécute-le et tape \`abc\` au premier coup pour le voir (le simulateur l'arrête).

Corrige \`play_game\` pour que l'entrée invalide soit **ignorée** (tout le reste de la ligne) et que le joueur puisse rejouer normalement. Le sujet demandait justement une « saisie sécurisée ».`,
    file: 'puissance4.c',
    starter: BEFORE(4) + SWITCH + FULL + PLAY + MAIN,
    tests: [{ name: 'avec « abc » et « deux »', stdin: IN_BAD, out: p4Output(IN_BAD) }, GAME_TESTS[0]],
    noWarnings: true,
    hints: ['Quand `scanf("%d", …)` échoue, il **laisse** les caractères `abc` dans l\'entrée : le tour suivant les relit, échoue encore, et ainsi de suite.', 'Après le message d\'erreur, il faut **consommer** le reste de la ligne : `int c; while ((c = getchar()) != \'\\n\' && c != EOF) { }`.', 'Si `c == EOF` (l\'entrée est terminée, Ctrl+D), plus rien ne pourra être lu : quitte la partie avec `return;` au lieu de boucler.'],
    solution: BEFORE(4) + SWITCH + FULL + PLAY_FIXED + MAIN,
    after: `> [!retenir]
> \`scanf\` ne consomme que ce qu'il arrive à convertir. Après un échec, la saisie fautive reste en attente : il faut la **vider** (boucle \`getchar\` jusqu'au \`'\\n'\`). Et toujours tester la valeur renvoyée par \`scanf\` : c'est le nombre de valeurs lues (0 si échec, \`EOF\` en fin d'entrée).`
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.miparcours = `## Méthode pour un programme complet

1. Les données d'abord : \`#define\` pour les tailles, structures, conventions (ligne 0 en haut ? indices 0 ou 1 ?).
2. Une fonction = une tâche, avec un commentaire. Les fonctions qui modifient une structure reçoivent un **pointeur**.
3. Tester chaque fonction seule avant d'écrire la boucle principale.

## Puissance 4 : les morceaux à savoir réécrire

\`\`\`c
/* tomber */
if (col < 0 || col >= COLS) return -1;
for (int r = ROWS - 1; r >= 0; r--)
    if (b->board[r][col] == EMPTY) { b->board[r][col] = symbol; return r; }
return -1;

/* alterner */
b->current_player = (b->current_player % 2) + 1;

/* compter dans une direction (dx, dy), puis dans la direction opposée */
for (int step = 1; step < 4; step++) {
    int nx = col + step * dx, ny = row + step * dy;
    if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && b->board[ny][nx] == target) count++;
    else break;
}
\`\`\`

## Saisie

\`\`\`c
if (scanf("%d", &col) != 1) {                     /* pas un nombre */
    int c;
    while ((c = getchar()) != '\\n' && c != EOF) { } /* vider la ligne */
}
fgets(nom, sizeof(nom), stdin);                   /* une ligne entière (garde le '\\n') */
nom[strcspn(nom, "\\n")] = '\\0';                   /* enlever le '\\n' */
scanf(" %c", &choix);                             /* l'espace saute les '\\n' en attente */
\`\`\`

\`condition ? a : b\` : vaut a si la condition est vraie, sinon b.`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
