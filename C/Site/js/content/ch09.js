/* Révisions C : chapitre 9 — Exercice de mi-parcours : le Puissance 4 (TP partie 6, exercice 30, corrigé « Solution 29 »). */
(function (G) {
'use strict';
const ch = G.CONTENT_CHAPTERS.find((c) => c.id === 'miparcours');

/* ---------- le corrigé du prof, découpé en morceaux réutilisables ---------- */
const P4_HEAD = String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define ROWS 6
#define COLS 7
#define EMPTY ' '

// Structure pour representer un joueur
struct Player {
    char name[20];
    char symbol;
    int score;
};

// Structure pour representer le plateau de jeu
struct Board {
    char board[ROWS][COLS];
    int current_player; // 1 ou 2
};
`;

const F_INIT = String.raw`// Initialise le plateau de jeu
void initialize_board(struct Board *board, int starting_player) {
    for (int r = 0; r < ROWS; r++) {
        for (int c = 0; c < COLS; c++) {
            board->board[r][c] = EMPTY;
        }
    }
    board->current_player = starting_player;
}
`;

const F_PRINT = String.raw`// Affiche le plateau de jeu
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

const F_WIN = String.raw`// Verifie si un coup est gagnant
int check_win(struct Board *board, int row, int col) {
    char target = board->board[row][col];
    int directions[4][2] = {{1, 0}, {0, 1}, {1, 1}, {1, -1}};

    for (int i = 0; i < 4; i++) {
        int count = 1;
        int dx = directions[i][0];
        int dy = directions[i][1];

        // Verifie dans une direction
        for (int step = 1; step < 4; step++) {
            int nx = col + step * dx;
            int ny = row + step * dy;
            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target) {
                count++;
            } else {
                break;
            }
        }

        // Verifie dans la direction opposee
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

const F_MOVE = String.raw`// Place un jeton dans la colonne choisie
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

const F_SWITCH = String.raw`// Change de joueur courant
void switch_player(struct Board *board) {
    board->current_player = (board->current_player % 2) + 1;
}
`;

const F_FULL = String.raw`// Verifie si le plateau est plein
int is_board_full(struct Board *board) {
    for (int c = 0; c < COLS; c++) {
        if (board->board[0][c] == EMPTY) {
            return 0;
        }
    }
    return 1;
}
`;

const F_VIDER = String.raw`// Vide le reste de la ligne tapee (jusqu'au '\n' compris)
void vider_ligne(void) {
    int c;
    do {
        c = getchar();
    } while (c != '\n' && c != EOF);
}
`;

// play_game du corrigé, avec une seule différence : vider_ligne() quand la saisie n'est pas un nombre
const F_PLAY = String.raw`// Boucle principale du jeu
void play_game(struct Player *player1, struct Player *player2, int starting_player) {
    struct Board board;
    initialize_board(&board, starting_player);

    while (1) {
        struct Player *current = (board.current_player == 1) ? player1 : player2;
        print_board(&board);
        printf("%s (%c), choisissez une colonne (1-7): ", current->name, current->symbol);

        int col;
        if (scanf("%d", &col) != 1) {
            vider_ligne();
            printf("Entree invalide. Veuillez entrer un nombre entre 1 et 7.\n");
            continue;
        }
        col--; // Convertit en indice 0-based

        int row = make_move(&board, col, current->symbol);
        if (row == -1) {
            printf("Colonne invalide ou pleine. Reessayez.\n");
            continue;
        }

        if (check_win(&board, row, col)) {
            print_board(&board);
            printf("%s (%c) a gagne !\n", current->name, current->symbol);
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

const P4_MAIN = String.raw`int main() {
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

        // Alterne le joueur demarrant la partie suivante
        starting_player = (starting_player % 2) + 1;
    }

    return EXIT_SUCCESS;
}
`;

// version finale pour le terminal : on s'arrête proprement si l'entrée se termine (Ctrl+D ou fin du fichier redirigé)
const P4_FINAL = (P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + F_WIN + '\n' + F_MOVE + '\n' + F_SWITCH + '\n' + F_FULL + '\n' + F_VIDER + '\n' + F_PLAY + '\n' + P4_MAIN)
  .replace(String.raw`        int col;
        if (scanf("%d", &col) != 1) {`, String.raw`        int col;
        int lu = scanf("%d", &col);
        if (lu == EOF) { // plus rien a lire (Ctrl+D) : on arrete le programme
            printf("\nFin de la saisie.\n");
            exit(EXIT_SUCCESS);
        }
        if (lu != 1) {`)
  .replace(String.raw`        char choice;`, String.raw`        char choice = 'n';`);

// une partie nulle : 42 coups sans jamais aligner 4 jetons (colonnes de 1 à 7)
const DRAW_MOVES = '7 7 3 5 3 6 2 1 3 3 5 5 6 4 3 2 1 1 5 7 6 1 6 4 5 6 5 6 1 4 2 7 7 1 7 2 2 2 4 4 4 3';

/* ---------- mains de test ---------- */
const INIT_MAIN = String.raw`int main(void)
{
    struct Board b;
    int start, n;
    scanf("%d %d", &start, &n);
    initialize_board(&b, start);
    for (int i = 0; i < n; i++) {
        int r, c;
        char s;
        scanf("%d %d %c", &r, &c, &s);
        b.board[r][c] = s;
    }
    print_board(&b);
    printf("joueur courant : %d\n", b.current_player);
    return 0;
}
`;

const MOVE_MAIN = String.raw`int main(void)
{
    struct Board b;
    initialize_board(&b, 1);
    int col;
    char symbol;
    while (scanf("%d %c", &col, &symbol) == 2) {
        int row = make_move(&b, col, symbol);
        printf("colonne %d -> ligne %d\n", col, row);
    }
    print_board(&b);
    return 0;
}
`;

const WIN_MAIN = String.raw`int main(void)
{
    struct Board b;
    initialize_board(&b, 1);
    int n;
    scanf("%d", &n);
    int row = 0, col = 0;
    for (int i = 0; i < n; i++) {
        char symbol;
        scanf("%d %c", &col, &symbol);
        row = make_move(&b, col, symbol);
    }
    print_board(&b);
    printf("dernier coup : ligne %d, colonne %d\n", row, col);
    printf("gagne : %d\n", check_win(&b, row, col));
    return 0;
}
`;

const SWITCH_MAIN = String.raw`int main(void)
{
    struct Board b;
    initialize_board(&b, 2);
    printf("joueur %d\n", b.current_player);
    switch_player(&b);
    printf("joueur %d\n", b.current_player);
    switch_player(&b);
    printf("joueur %d\n", b.current_player);
    int n;
    scanf("%d", &n);
    for (int i = 0; i < n; i++) {
        int col;
        scanf("%d", &col);
        make_move(&b, col, 'X');
    }
    printf("plein : %d\n", is_board_full(&b));
    return 0;
}
`;

// exemple d'exécution : ce qui est tapé, puis ce qui est affiché
const ex = (stdin, out) => stdin + out;

const fill = (cols) => cols.map((c) => (c + ' ').repeat(6)).join('');

/* ---------- lire une colonne en toute sécurité ---------- */
const LIRE_MAIN = String.raw`int main(void)
{
    int c = lire_colonne();
    printf("\ncolonne choisie : %d\n", c);
    return 0;
}
`;

ch.intro = `Le grand exercice du milieu de semestre : un **Puissance 4** complet pour deux joueurs, dans le terminal. Il mobilise tout ce qui précède : tableaux à deux dimensions, structures, pointeurs vers des structures, boucles imbriquées, \`scanf\` et la lecture d'une ligne avec \`fgets\`. On le construit **fonction par fonction**, en suivant le corrigé du prof, puis on joue une vraie partie dans le terminal. TP : exercice 30.`;

ch.items = [
  {
    id: 'p4-intro', type: 'lesson', title: 'Le projet : règles, plan et structures', skills: ['mid.project', 'struct.basics', 'arr.2d'],
    body: `**Exercice 30 du TP (mi-parcours).** Implémenter une version complète du jeu **Puissance 4** pour deux joueurs en mode terminal : affichage du plateau, tours de jeu, détection des victoires et entrées de l'utilisateur.

**Règles.** Plateau de **6 lignes × 7 colonnes**. Chacun son tour, un joueur choisit une colonne : son jeton **tombe** jusqu'à la case libre la plus basse. Le premier qui aligne **4 jetons** (horizontalement, verticalement ou en diagonale) gagne. Si le plateau est plein sans gagnant : **match nul**. Le premier joueur **alterne** à chaque partie, les scores s'accumulent, et une nouvelle partie est proposée à la fin.

Exemple d'exécution donné dans l'énoncé :

\`\`\`term
Puissance 4 - Joueur 1 (X) vs Joueur 2 (O)

 1 2 3 4 5 6 7
| | | | | | | |
| | | | | | | |
| | | | | | | |
| | | | | | | |
| | | | | | | |
| | | | | | | |

Joueur 1 (X), choisissez une colonne (1-7): 4
\`\`\`

**Le plan imposé** (une fonction = une tâche, avec un commentaire au-dessus de chacune) :

| Fonction | Rôle |
|---|---|
| \`initialize_board\` | remplit le plateau de cases vides, fixe le joueur qui commence |
| \`print_board\` | affiche le plateau avec la numérotation des colonnes |
| \`make_move\` | fait tomber un jeton dans une colonne (et refuse les coups impossibles) |
| \`check_win\` | dit si le dernier coup est gagnant |
| \`switch_player\` | passe la main à l'autre joueur |
| \`is_board_full\` | dit si le plateau est plein (match nul) |
| \`play_game\` | boucle principale d'une partie |

Contraintes : utiliser les structures, gérer les entrées invalides (colonne pleine, numéro hors limites, texte au lieu d'un nombre), **pas d'allocation dynamique** (un tableau fixe). Voici les fondations du corrigé : les constantes et les deux structures.`,
    annot: [
      { code: '#include <stdlib.h>', expl: 'Pour `EXIT_SUCCESS` (la valeur 0, renvoyée à la fin de main) et `exit()`.' },
      { code: '#include <string.h>', expl: 'Pour `strcspn`, qui servira à nettoyer le nom tapé au clavier.' },
      { code: '#define ROWS 6', expl: 'Une **constante du préprocesseur** : avant la compilation, chaque `ROWS` du code est remplacé par `6`. Pas de `=`, pas de `;`. Si on veut un plateau plus grand, on ne change qu\'**une** ligne.', words: [['#define', 'Directive du préprocesseur : « remplace ce nom par ce texte » dans toute la suite du fichier.'], ['ROWS', 'Le nom, en MAJUSCULES par convention pour une constante.']] },
      { code: '#define COLS 7', expl: 'Le nombre de colonnes.' },
      { code: "#define EMPTY ' '", expl: 'Une case vide contient le caractère **espace**. Ainsi, afficher le plateau avec `%c` montre un blanc entre les barres.' },
      { code: 'struct Player {', expl: 'Un joueur : son nom, son symbole et son score.' },
      { code: '    char name[20];', expl: 'Le nom : une chaîne de **19 caractères au plus** (+ le `\'\\0\'`).' },
      { code: '    char symbol;', expl: '`\'X\'` ou `\'O\'`.' },
      { code: '    int score;', expl: 'Nombre de parties gagnées. Il doit **survivre d\'une partie à l\'autre** : les joueurs seront créés dans `main` et passés **par adresse** à `play_game`.' },
      { code: 'struct Board {', expl: 'Le plateau.' },
      { code: '    char board[ROWS][COLS];', expl: 'Un tableau à **deux dimensions** de `char` : 6 lignes de 7 cases (42 octets). `board[r][c]` est la case de la ligne `r`, colonne `c`.' },
      { code: '    int current_player; // 1 ou 2', expl: 'À qui le tour : 1 (joueur 1, X) ou 2 (joueur 2, O).' }
    ],
    after: `**Repérer une case.** Dans le corrigé, \`r\` = ligne (0 en **haut**, 5 en **bas**) et \`c\` = colonne (0 à gauche, 6 à droite) :

\`\`\`term
         c = 0 1 2 3 4 5 6
r = 0      | | | | | | | |    ← haut
r = 1      | | | | | | | |
r = 2      | | | | | | | |
r = 3      | | | | | | | |
r = 4      | | | | | | | |
r = 5      | | | | | | | |    ← bas : le premier jeton d'une colonne arrive ici
\`\`\`

> [!attention]
> L'utilisateur tape une colonne de **1 à 7**, mais les indices vont de **0 à 6** : le corrigé fait \`col--\` juste après la saisie. Oublier ce décalage, c'est jouer une colonne trop à droite… et déborder du tableau avec 7.

> [!pourquoi]
> Pourquoi une structure \`Board\` plutôt qu'un simple tableau ? Pour **regrouper** le plateau et l'information « à qui le tour » : les fonctions reçoivent un seul paramètre, \`struct Board *board\`, et accèdent à tout avec la flèche (\`board->board[r][c]\`, \`board->current_player\`).`,
    tryCode: P4_HEAD + String.raw`
int main(void)
{
    struct Board b;
    printf("sizeof(struct Board) = %zu\n", sizeof(struct Board));
    printf("sizeof(struct Player) = %zu\n", sizeof(struct Player));
    printf("sizeof(b.board) = %zu, sizeof(b.board[0]) = %zu\n", sizeof(b.board), sizeof(b.board[0]));
    return 0;
}
`
  },
  {
    id: 'p4-qcm-plateau', type: 'qcm', title: 'Le plateau en mémoire', skills: ['arr.2d', 'mid.project'],
    q: 'Avec `struct Board b;` (plateau `char board[ROWS][COLS]`, ROWS = 6, COLS = 7, ligne 0 en haut), quelles affirmations sont vraies ?',
    choices: [
      { t: '`b.board[ROWS - 1][3]` est la case du **bas** de la 4e colonne.', ok: true, why: 'Ligne 5 = la plus basse ; colonne d\'indice 3 = la 4e (celle que l\'utilisateur appelle « 4 »).' },
      { t: '`b.board[6][0]` est la case en bas à gauche.', why: 'Les lignes vont de 0 à 5 : `board[6]` est **hors du tableau** (comportement indéfini). En bas à gauche, c\'est `board[5][0]`.' },
      { t: '`sizeof(b.board)` vaut 42.', ok: true, why: '6 × 7 cases d\'un octet (des `char`).' },
      { t: '`sizeof(struct Board)` vaut 46 (42 + 4).', why: 'C\'est **48** : `current_player` est un `int`, aligné sur une adresse multiple de 4. Après les 42 octets du plateau, 2 octets de remplissage (padding), puis l\'int : 42 + 2 + 4.' },
      { t: 'Dans une fonction qui reçoit `struct Board *board`, la case (r, c) s\'écrit `board->board[r][c]`.', ok: true, why: '`board` est un pointeur → la flèche ; le membre `board` est un tableau 2D → deux paires de crochets. Le corrigé a choisi le même nom pour le paramètre et le membre, ce qui donne cet étrange `board->board`.' },
      { t: 'Le plateau d\'une partie terminée est conservé pour la partie suivante.', why: 'Dans le corrigé, `struct Board board;` est une variable **locale** de `play_game` : chaque appel crée (sur la pile) un nouveau plateau, réinitialisé par `initialize_board`.' }
    ]
  },
  {
    id: 'p4-code-init', type: 'code', title: 'Étape 1 : initialiser et afficher le plateau', skills: ['mid.project', 'arr.2d', 'struct.fn', 'loops.nested'],
    q: `Écris les deux premières fonctions du Puissance 4 :

1. \`void initialize_board(struct Board *board, int starting_player)\` : met \`EMPTY\` dans **toutes** les cases et range \`starting_player\` dans \`current_player\` ;
2. \`void print_board(struct Board *board)\` : affiche la ligne de numéros \` 1 2 3 4 5 6 7\` (un espace avant chaque chiffre), puis chaque ligne du plateau sous la forme \`|a|b|c|d|e|f|g|\` : une barre, puis pour chaque case son caractère **suivi** d'une barre.

Le \`main\` fourni lit le joueur qui commence, puis quelques jetons posés directement dans le tableau (ligne, colonne, symbole), et affiche le plateau.`,
    example: ex('2 3\n5 3 X\n4 3 O\n5 0 O\n', ' 1 2 3 4 5 6 7\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | |O| | | |\n|O| | |X| | | |\njoueur courant : 2\n'),
    starter: P4_HEAD + '\n// A completer : initialize_board et print_board\n\n' + INIT_MAIN,
    tests: [
      { name: 'Plateau vide', stdin: '1 0\n', outSol: true },
      { name: 'Trois jetons, le joueur 2 commence', stdin: '2 3\n5 3 X\n4 3 O\n5 0 O\n', outSol: true },
      { name: 'Les coins du haut', stdin: '1 2\n0 0 X\n0 6 O\n', outSol: true }
    ],
    must: [['for\\s*\\(', 'Parcours le plateau avec deux boucles `for` imbriquées (lignes, puis colonnes).']],
    noWarnings: true,
    hints: [
      'initialize_board : deux boucles imbriquées, `for (int r = 0; r < ROWS; r++)` puis `for (int c = 0; c < COLS; c++)`, et dedans `board->board[r][c] = EMPTY;`. Après les boucles : `board->current_player = starting_player;`.',
      'print_board : `printf(" 1 2 3 4 5 6 7\\n");` puis, pour chaque ligne : `printf("|");`, une boucle sur les colonnes avec `printf("%c|", board->board[r][c]);`, et `printf("\\n");`.',
      'Utilise `ROWS`, `COLS` et `EMPTY` plutôt que 6, 7 et \' \' : c\'est tout l\'intérêt des `#define`.'
    ],
    solution: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + INIT_MAIN,
    solExpl: 'C\'est exactement le corrigé. Note le motif d\'affichage : une barre **avant** la boucle, puis « caractère + barre » pour chaque case. Avec 7 cases, on obtient bien 8 barres.'
  },
  {
    id: 'p4-predict-tomber', type: 'predict', title: 'Prédire : où tombe le jeton ?', skills: ['mid.project', 'loops.for'],
    code: P4_HEAD + '\n' + F_INIT + '\n' + F_MOVE + String.raw`
int main(void)
{
    struct Board b;
    initialize_board(&b, 1);
    printf("%d ", make_move(&b, 3, 'X'));
    printf("%d ", make_move(&b, 3, 'O'));
    printf("%d ", make_move(&b, 0, 'X'));
    printf("%d ", make_move(&b, 7, 'O'));
    printf("%d\n", make_move(&b, 3, 'X'));
    printf("[%c][%c][%c]\n", b.board[5][3], b.board[4][3], b.board[2][3]);
    return 0;
}
`,
    rows: 2,
    expl: '`make_move` parcourt la colonne **du bas vers le haut** (r = 5, 4, …) et s\'arrête à la première case vide. Colonne 3 : le 1er jeton tombe en ligne 5, le 2e en ligne 4, le 3e en ligne 3. Colonne 0 : ligne 5. Colonne 7 : n\'existe pas (indices 0 à 6) → -1, et rien n\'est posé. Ligne 2 de la colonne 3 : toujours vide, donc un espace. D\'où `5 4 5 -1 3` puis `[X][O][ ]`.'
  },
  {
    id: 'p4-code-move', type: 'code', title: 'Étape 2 : faire tomber un jeton (make_move)', skills: ['mid.project', 'struct.fn', 'loops.for'],
    q: `Écris \`int make_move(struct Board *board, int col, char symbol)\` :

- \`col\` est un **indice** de colonne (0 à 6) ; s'il est en dehors, la fonction renvoie \`-1\` sans rien modifier ;
- sinon, le jeton **tombe** : on cherche la case vide (\`EMPTY\`) la plus **basse** de la colonne, on y place \`symbol\` et on renvoie le numéro de sa **ligne** ;
- si la colonne est pleine, on renvoie \`-1\`.

\`initialize_board\` et \`print_board\` sont fournis. Le \`main\` lit des coups « colonne symbole » jusqu'à la fin de l'entrée et affiche la ligne renvoyée pour chacun, puis le plateau.`,
    example: ex('3 X\n3 O\n', 'colonne 3 -> ligne 5\ncolonne 3 -> ligne 4\n 1 2 3 4 5 6 7\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | |O| | | |\n| | | |X| | | |\n'),
    starter: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n// A completer : make_move\n\n' + MOVE_MAIN,
    tests: [
      { name: 'Empiler dans une colonne', stdin: '3 X\n3 O\n3 X\n', outSol: true },
      { name: 'Plusieurs colonnes', stdin: '0 X\n6 O\n0 O\n5 X\n', outSol: true },
      { name: 'Colonne pleine', stdin: '2 X\n2 O\n2 X\n2 O\n2 X\n2 O\n2 X\n', outSol: true },
      { name: 'Colonnes invalides', stdin: '-1 X\n7 O\n100 X\n3 O\n', outSol: true }
    ],
    noWarnings: true,
    hints: [
      'Commence par le cas d\'erreur : `if (col < 0 || col >= COLS) { return -1; }`. Sans ce test, `board->board[r][7]` déborderait.',
      'Parcours les lignes **du bas vers le haut** : `for (int r = ROWS - 1; r >= 0; r--)`.',
      'Dès que `board->board[r][col] == EMPTY` : place le jeton et `return r;`. Si la boucle se termine sans trouver de case vide, la colonne est pleine : `return -1;` après la boucle.'
    ],
    solution: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + F_MOVE + '\n' + MOVE_MAIN,
    solExpl: 'Le `return r;` **à l\'intérieur** de la boucle arrête tout dès la première case vide trouvée en partant du bas : c\'est la « gravité ». Le `return -1;` après la boucle n\'est atteint que si aucune case n\'était vide. Renvoyer la ligne est essentiel : `play_game` en a besoin pour demander à `check_win` si **ce** jeton est gagnant.'
  },
  {
    id: 'p4-win-lesson', type: 'lesson', title: 'Détecter une victoire : la méthode des directions', skills: ['mid.project', 'arr.2d', 'loops.nested'],
    body: `**L'idée du corrigé.** Inutile de scanner tout le plateau : un nouvel alignement de 4 contient forcément **le jeton qu'on vient de poser**. On part donc de ce jeton (ligne \`row\`, colonne \`col\`) et, pour chacune des **4 directions** (horizontale, verticale, deux diagonales), on compte les jetons identiques qui se suivent **dans les deux sens**.

Une direction se décrit par un déplacement \`(dx, dy)\` : \`dx\` sur les colonnes, \`dy\` sur les lignes (vers le **bas**, puisque la ligne 0 est en haut).

| \`(dx, dy)\` | direction | sens opposé \`(-dx, -dy)\` |
|---|---|---|
| \`(1, 0)\` | horizontale → | ← |
| \`(0, 1)\` | verticale ↓ | ↑ |
| \`(1, 1)\` | diagonale ↘ | ↖ |
| \`(1, -1)\` | diagonale ↗ | ↙ |

Pour une direction : \`count\` commence à **1** (le jeton posé), on avance de 1, 2, 3 cases dans le sens \`(dx, dy)\` tant que la case existe et contient le même symbole, puis pareil dans le sens opposé. Si \`count >= 4\` : gagné.`,
    annot: [
      { code: 'int check_win(struct Board *board, int row, int col) {', expl: 'Reçoit la position du **dernier** jeton posé (renvoyée par make_move). Renvoie 1 si ce coup est gagnant, 0 sinon.' },
      { code: '    char target = board->board[row][col];', expl: 'Le symbole à chercher : celui du jeton qui vient d\'être posé.' },
      { code: '    int directions[4][2] = {{1, 0}, {0, 1}, {1, 1}, {1, -1}};', expl: 'Un tableau 2D de 4 lignes × 2 colonnes : chaque ligne est un couple `(dx, dy)`. `directions[i][0]` = dx, `directions[i][1]` = dy.' },
      { code: '    for (int i = 0; i < 4; i++) {', expl: 'On essaie les 4 directions l\'une après l\'autre.' },
      { code: '        int count = 1;', expl: 'Le jeton posé compte déjà pour 1.' },
      { code: '        for (int step = 1; step < 4; step++) {', expl: 'On regarde 1, 2 puis 3 cases plus loin : avec le jeton posé, 1 + 3 = 4 suffit.' },
      { code: '            int nx = col + step * dx;', expl: 'Colonne de la case examinée : on avance de `step` fois `dx`.' },
      { code: '            int ny = row + step * dy;', expl: 'Sa ligne.' },
      { code: '            if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target) {', expl: 'D\'abord vérifier que la case **existe**, puis seulement la lire. L\'ordre est crucial : `&&` s\'arrête au premier faux (**évaluation paresseuse**), donc on ne lit jamais `board[ny][nx]` hors du tableau.', words: [['ny', 'Attention à l\'ordre des indices : `board[ligne][colonne]`, donc `board[ny][nx]`.']] },
      { code: '                count++;', expl: 'Même symbole : l\'alignement s\'allonge.' },
      { code: '            } else {', expl: 'Case hors du plateau, vide ou adverse…' },
      { code: '                break;', expl: '…l\'alignement s\'arrête : on sort de cette boucle `step` (seulement de celle-là).' },
      { code: '        // Verifie dans la direction opposee', expl: 'La même boucle avec `col - step * dx` et `row - step * dy`.' },
      { code: '        if (count >= 4) {', expl: 'Au moins 4 alignés dans cette direction : gagné. (`>=` car on peut en aligner 5, 6 ou 7 en comblant un trou.)' },
      { code: '            return 1;', expl: 'On s\'arrête tout de suite.' },
      { code: '    return 0;', expl: 'Aucune des 4 directions ne donne 4 : coup non gagnant.' }
    ],
    after: `**Pourquoi compter dans les deux sens ?** Avec \`X X _ X\` sur une ligne, jouer dans le trou crée un alignement de 4 dont le nouveau jeton est **au milieu** : vers la droite on trouve 1 X, vers la gauche 2, total 1 + 2 + 1 = 4.

> [!retenir]
> Le schéma « partir d'une case et avancer de \`(dx, dy)\` en vérifiant les bornes **avant** de lire » sert dans beaucoup d'exercices sur les grilles (morpion, démineur, labyrinthe…).

Dans l'exercice suivant, tu vas écrire ce comptage dans une petite fonction à part, \`compter\` : \`check_win\` devient alors très court.`
  },
  {
    id: 'p4-lines-compter', type: 'lines', title: 'Compter les jetons dans une direction, ligne par ligne', skills: ['mid.project', 'arr.2d', 'loops.for'],
    intro: 'Écris la fonction `int compter(struct Board *board, int row, int col, int dx, int dy)` : elle renvoie le nombre de jetons **identiques** à celui de la case (row, col) qui se suivent juste après elle dans la direction (dx, dy), sans compter la case de départ (au plus 3). Le début du programme (constantes, structure, initialize_board) et le main qui la teste sont fournis.',
    pre: String.raw`#include <stdio.h>

#define ROWS 6
#define COLS 7
#define EMPTY ' '

struct Board {
    char board[ROWS][COLS];
    int current_player;
};

void initialize_board(struct Board *board, int starting_player) {
    for (int r = 0; r < ROWS; r++) {
        for (int c = 0; c < COLS; c++) {
            board->board[r][c] = EMPTY;
        }
    }
    board->current_player = starting_player;
}

`,
    post: String.raw`
int main(void)
{
    struct Board b;
    initialize_board(&b, 1);
    b.board[5][0] = 'X';
    b.board[5][1] = 'X';
    b.board[5][2] = 'X';
    b.board[5][3] = 'X';
    b.board[4][1] = 'X';
    b.board[3][2] = 'O';
    printf("droite : %d\n", compter(&b, 5, 0, 1, 0));
    printf("gauche : %d\n", compter(&b, 5, 0, -1, 0));
    printf("haut : %d\n", compter(&b, 5, 0, 0, -1));
    printf("diagonale haut-droite : %d\n", compter(&b, 5, 0, 1, -1));
    return 0;
}
`,
    steps: [
      { ask: 'Ligne 1 : l\'en-tête de la fonction `compter` (5 paramètres : le plateau par adresse, row, col, dx, dy), avec l\'accolade ouvrante.', expect: ['int compter(struct Board *board, int row, int col, int dx, int dy) {'], show: 'int compter(struct Board *board, int row, int col, int dx, int dy) {',
        mistakes: [['struct Board board', 'Passe le plateau **par adresse** (`struct Board *board`) : sinon on copierait les 48 octets à chaque appel.'], ['\\)\\s*;\\s*$', 'Pas de `;` ici : c\'est une définition, on ouvre une accolade `{`.']], hint: 'int compter(struct Board *board, int row, int col, int dx, int dy) {', expl: 'Le plateau est passé par adresse : la fonction le lit sans le copier.' },
      { ask: 'Ligne 2 : une variable `target` (un `char`) qui contient le symbole de la case de départ.', expect: ['char target = board->board[row][col];'], indent: '    ',
        mistakes: [['board\\.board', '`board` est un **pointeur** : on écrit `board->board[row][col]`.'], ['\\[col\\]\\s*\\[row\\]', 'L\'ordre des indices est `[ligne][colonne]` : `board->board[row][col]`.']], expl: 'C\'est le symbole qu\'on va chercher dans les cases suivantes.' },
      { ask: 'Ligne 3 : un compteur `count` initialisé à 0 (la case de départ n\'est pas comptée ici).', expect: ['int count = 0;'], indent: '    ', expl: '' },
      { ask: 'Ligne 4 : une boucle `for` avec `step` qui prend les valeurs 1, 2, 3.', expect: ['for (int step = 1; step < 4; step++) {', 'for (int step = 1; step <= 3; step++) {', 'for (int step = 1; step < 4; ++step) {', 'for (int step = 1; step <= 3; ++step) {'], show: 'for (int step = 1; step < 4; step++) {', indent: '    ',
        mistakes: [['step\\s*=\\s*0', 'Commence à 1 : `step = 0` désignerait la case de départ elle-même.']], expl: 'Trois cases au plus : avec le jeton de départ, cela fait 4.' },
      { ask: 'Ligne 5 : `nx`, la colonne de la case examinée.', expect: ['int nx = col + step * dx;', 'int nx = col + dx * step;'], show: 'int nx = col + step * dx;', indent: '        ', expl: 'On avance de `step` fois `dx` colonnes.' },
      { ask: 'Ligne 6 : `ny`, sa ligne.', expect: ['int ny = row + step * dy;', 'int ny = row + dy * step;'], show: 'int ny = row + step * dy;', indent: '        ',
        mistakes: [['col', 'La ligne se calcule à partir de `row` et de `dy`.']], expl: '' },
      { ask: 'Ligne 7 : si la case (ny, nx) est **en dehors** du plateau… (écris la condition avec quatre tests reliés par `||`, et ouvre une accolade).', expect: ['if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {', 'if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS){', 'if (ny < 0 || ny >= ROWS || nx < 0 || nx >= COLS) {'], show: 'if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {', indent: '        ',
        mistakes: [['&&', 'Une case est dehors si **l\'une** des quatre conditions est vraie : on les relie par `||` (ou).'], ['nx\\s*>\\s*COLS', '`nx > COLS` laisserait passer `nx == COLS` (7), qui est déjà dehors : il faut `nx >= COLS`.'], ['ny\\s*>\\s*ROWS', '`ny >= ROWS` : la ligne 6 n\'existe pas.']],
        hint: 'if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {', expl: 'Les indices valides vont de 0 à COLS - 1 et de 0 à ROWS - 1.' },
      { ask: 'Ligne 8 : on arrête de compter (sortie de la boucle).', expect: ['break;'], indent: '            ', expl: '`break` sort de la boucle `for` : plus rien à compter dans cette direction.' },
      { ask: 'Ligne 9 : ferme le `if`.', expect: ['}'], indent: '        ', expl: '' },
      { ask: 'Ligne 10 : si la case contient un autre symbole que `target`… (avec l\'accolade)', expect: ['if (board->board[ny][nx] != target) {'], indent: '        ',
        mistakes: [['\\[nx\\]\\s*\\[ny\\]', 'Toujours `[ligne][colonne]` : `board->board[ny][nx]`.'], ['==', 'On veut la condition d\'**arrêt** : symbole différent, `!=`.']], expl: 'Une case vide (`\' \'`) est aussi « différente » : l\'alignement s\'arrête.' },
      { ask: 'Ligne 11 : on arrête aussi.', expect: ['break;'], indent: '            ', expl: '' },
      { ask: 'Ligne 12 : ferme ce `if`.', expect: ['}'], indent: '        ', expl: '' },
      { ask: 'Ligne 13 : la case existe et contient le même symbole : augmente le compteur.', expect: ['count++;', 'count += 1;', '++count;', 'count = count + 1;'], show: 'count++;', indent: '        ', expl: 'On n\'arrive ici que si aucun `break` n\'a été exécuté.' },
      { ask: 'Ligne 14 : ferme la boucle.', expect: ['}'], indent: '    ', expl: '' },
      { ask: 'Ligne 15 : renvoie le compteur.', expect: ['return count;'], indent: '    ', expl: '' },
      { ask: 'Ligne 16 : ferme la fonction.', expect: ['}'], expl: '' }
    ],
    final: 'Depuis (5, 0) : vers la droite on trouve 3 X ; vers la gauche, la colonne -1 n\'existe pas → 0 ; vers le haut, la case (4, 0) est vide → 0 ; en diagonale haut-droite, (4, 1) est un X puis (3, 2) un O → 1. Avec cette fonction, `check_win` se résume à : pour chaque direction, `1 + compter(dx, dy) + compter(-dx, -dy) >= 4`.'
  },
  {
    id: 'p4-code-win', type: 'code', title: 'Étape 3 : le coup est-il gagnant ? (check_win)', skills: ['mid.project', 'arr.2d', 'loops.nested'],
    q: `Écris \`int check_win(struct Board *board, int row, int col)\` : elle renvoie \`1\` si le jeton de la case \`(row, col)\` fait partie d'un alignement d'**au moins 4** jetons identiques (horizontal, vertical ou diagonal), \`0\` sinon.

Tu peux suivre le corrigé (tableau \`directions\` et deux boucles par direction) ou réutiliser la fonction \`compter\` de l'exercice précédent. Le reste est fourni ; le \`main\` joue une suite de coups (« colonne symbole », colonnes de 0 à 6) et teste le **dernier**.`,
    example: ex('7\n0 X\n0 O\n1 X\n1 O\n2 X\n2 O\n3 X\n', ' 1 2 3 4 5 6 7\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n|O|O|O| | | | |\n|X|X|X|X| | | |\ndernier coup : ligne 5, colonne 3\ngagne : 1\n'),
    starter: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + F_MOVE + '\n// A completer : check_win\n\n' + WIN_MAIN,
    tests: [
      { name: 'Horizontale, coup au bout', stdin: '7\n0 X\n0 O\n1 X\n1 O\n2 X\n2 O\n3 X\n', outSol: true },
      { name: 'Horizontale, coup au milieu (X X _ X)', stdin: '7\n0 X\n0 O\n1 X\n1 O\n3 X\n3 O\n2 X\n', outSol: true },
      { name: 'Verticale', stdin: '7\n4 X\n5 O\n4 X\n5 O\n4 X\n5 O\n4 X\n', outSol: true },
      { name: 'Diagonale montante ↗', stdin: '10\n0 X\n1 O\n1 X\n2 O\n2 O\n2 X\n3 O\n3 O\n3 O\n3 X\n', outSol: true },
      { name: 'Diagonale descendante ↘', stdin: '10\n6 X\n5 O\n5 X\n4 O\n4 O\n4 X\n3 O\n3 O\n3 O\n3 X\n', outSol: true },
      { name: 'Trois seulement : pas gagné', stdin: '4\n3 O\n0 X\n1 X\n2 X\n', outSol: true },
      { name: 'Verticale au bord droit', stdin: '6\n6 O\n6 O\n6 X\n6 X\n6 X\n6 X\n', outSol: true },
      { name: 'Couleurs mélangées', stdin: '8\n0 X\n1 O\n2 X\n3 X\n0 O\n1 X\n2 O\n4 X\n', outSol: true }
    ],
    noWarnings: true,
    hints: [
      'Récupère d\'abord le symbole : `char target = board->board[row][col];`.',
      'Pour une direction (dx, dy) : `int count = 1;` puis une boucle `for (int step = 1; step < 4; step++)` qui calcule `nx = col + step * dx` et `ny = row + step * dy`, vérifie les bornes **puis** le symbole, et fait `count++` ou `break`. Recommence avec `col - step * dx` et `row - step * dy`.',
      'Les 4 directions : `int directions[4][2] = {{1, 0}, {0, 1}, {1, 1}, {1, -1}};` et une boucle `for (int i = 0; i < 4; i++)` avec `dx = directions[i][0]`, `dy = directions[i][1]`. Dès que `count >= 4` : `return 1;`. Après la boucle : `return 0;`.'
    ],
    solution: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + F_WIN + '\n' + F_MOVE + '\n' + WIN_MAIN,
    solExpl: 'Le corrigé du prof. Variante plus courte avec la fonction `compter` de l\'exercice précédent :\n\n```c\nfor (int i = 0; i < 4; i++) {\n    int dx = directions[i][0], dy = directions[i][1];\n    if (1 + compter(board, row, col, dx, dy) + compter(board, row, col, -dx, -dy) >= 4) {\n        return 1;\n    }\n}\nreturn 0;\n```\n\nLe test « X X _ X » vérifie qu\'on compte bien **dans les deux sens** ; « Trois seulement » vérifie qu\'on ne déclare pas victoire trop tôt.'
  },
  {
    id: 'p4-qcm-win', type: 'qcm', title: 'check_win : comprendre les choix du corrigé', skills: ['mid.project', 'fn.ops'],
    q: 'À propos du `check_win` du corrigé, quelles affirmations sont vraies ?',
    choices: [
      { t: '`count` commence à 1 parce que le jeton qui vient d\'être posé fait partie de l\'alignement.', ok: true, why: 'On compte ensuite seulement les **voisins** dans les deux sens.' },
      { t: '4 directions suffisent (et pas 8) parce qu\'on compte à chaque fois dans les deux sens.', ok: true, why: 'Horizontale = → et ←, verticale = ↓ et ↑, etc. 4 directions × 2 sens = les 8 voisins.' },
      { t: 'On pourrait compter dans un seul sens : un coup gagnant est toujours au bout de l\'alignement.', why: 'Faux : avec `X X _ X`, jouer dans le trou crée un alignement dont le nouveau jeton est **au milieu**.' },
      { t: 'Dans `nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && board->board[ny][nx] == target`, l\'ordre des tests évite de lire en dehors du tableau.', ok: true, why: '`&&` est évalué de gauche à droite et s\'arrête au premier faux : si `nx` vaut -1, la lecture de `board[ny][nx]` n\'a jamais lieu.' },
      { t: '`check_win` parcourt tout le plateau à la recherche de 4 jetons alignés.', why: 'Elle ne regarde qu\'autour du **dernier coup** : c\'est suffisant, puisqu\'un nouvel alignement contient forcément ce jeton (sinon il existait déjà au coup d\'avant et la partie serait finie).' },
      { t: 'Si `row` et `col` sont inversés à l\'appel (`check_win(&board, col, row)`), le compilateur signale une erreur.', why: 'Les deux sont des `int` : gcc ne peut pas deviner. Le programme compile… et teste la mauvaise case. Bien respecter l\'ordre des paramètres.' }
    ]
  },
  {
    id: 'p4-code-switch', type: 'code', title: 'Étape 4 : changer de joueur et détecter le match nul', skills: ['mid.project', 'fn.ops', 'struct.fn'],
    q: `Écris les deux petites fonctions qui manquent :

1. \`void switch_player(struct Board *board)\` : \`current_player\` passe de 1 à 2, ou de 2 à 1 ;
2. \`int is_board_full(struct Board *board)\` : renvoie \`1\` si le plateau est plein, \`0\` sinon.

Indice pour la seconde : les jetons tombent… Le \`main\` fourni teste \`switch_player\`, puis remplit des colonnes avec \`make_move\` (lues au clavier) et appelle \`is_board_full\`.`,
    example: ex('0\n', 'joueur 2\njoueur 1\njoueur 2\nplein : 0\n'),
    starter: P4_HEAD + '\n' + F_INIT + '\n' + F_MOVE + '\n// A completer : switch_player et is_board_full\n\n' + SWITCH_MAIN,
    tests: [
      { name: 'Plateau vide', stdin: '0\n', out: 'joueur 2\njoueur 1\njoueur 2\nplein : 0\n' },
      { name: 'Une seule colonne pleine', stdin: '6\n3 3 3 3 3 3\n', out: 'joueur 2\njoueur 1\njoueur 2\nplein : 0\n' },
      { name: 'Il manque un jeton', stdin: '41\n' + fill([0, 1, 2, 3, 4, 5]) + '6 6 6 6 6\n', out: 'joueur 2\njoueur 1\njoueur 2\nplein : 0\n' },
      { name: 'Plateau plein', stdin: '42\n' + fill([0, 1, 2, 3, 4, 5, 6]) + '\n', out: 'joueur 2\njoueur 1\njoueur 2\nplein : 1\n' }
    ],
    noWarnings: true,
    hints: [
      'switch_player : avec un if/else (`if (board->current_player == 1) … else …`), ou en une ligne comme le corrigé : `board->current_player = (board->current_player % 2) + 1;` (1 % 2 + 1 = 2, 2 % 2 + 1 = 1).',
      'is_board_full : comme les jetons tombent, le plateau est plein exactement quand la **ligne du haut** (ligne 0) est pleine. Il suffit de regarder ses 7 cases.',
      'Dès qu\'une case de la ligne 0 est `EMPTY` : `return 0;`. Le `return 1;` vient **après** la boucle (toutes les cases ont été vérifiées).'
    ],
    solution: P4_HEAD + '\n' + F_INIT + '\n' + F_MOVE + '\n' + F_SWITCH + '\n' + F_FULL + '\n' + SWITCH_MAIN,
    solExpl: 'Le piège classique de `is_board_full` : écrire `else return 1;` **dans** la boucle, ce qui répond après avoir regardé une seule case. Le test « Une seule colonne pleine » l\'attrape. Le `% 2 + 1` est une astuce courante pour alterner entre 1 et 2 ; un if/else est tout aussi correct (et plus lisible).'
  },
  {
    id: 'p4-predict-alterne', type: 'predict', title: 'Prédire : alterner, choisir le joueur courant', skills: ['fn.ops', 'ptr.basics'],
    code: String.raw`#include <stdio.h>

int main(void)
{
    int p = 1;
    for (int i = 0; i < 5; i++) {
        printf("%d ", p);
        p = (p % 2) + 1;
    }
    printf("\n");

    int start = 2;
    for (int partie = 1; partie <= 3; partie++) {
        printf("partie %d : joueur %d commence\n", partie, start);
        start = (start % 2) + 1;
    }

    int a = 10, b = 20;
    int *q = (start == 1) ? &a : &b;
    *q += 5;
    printf("%d %d\n", a, b);
    return 0;
}
`,
    rows: 5,
    expl: '`(p % 2) + 1` : 1 % 2 + 1 = 2 et 2 % 2 + 1 = 1, donc p alterne `1 2 1 2 1`. Même mécanique pour le joueur qui commence (comme dans le main du corrigé) : 2, 1, 2 ; après la 3e partie, `start` vaut 1. L\'opérateur ternaire `condition ? x : y` choisit alors `&a` : q pointe vers a, et `*q += 5` modifie **a** → `15 20`. C\'est exactement ce que fait `struct Player *current = (board.current_player == 1) ? player1 : player2;` dans play_game : un pointeur vers le **vrai** joueur, dont on peut augmenter le score.'
  },
  {
    id: 'p4-saisie', type: 'lesson', title: 'Saisie sécurisée : scanf, fgets et le tampon d\'entrée', skills: ['fn.scanf', 'str.lib'],
    body: `L'énoncé demande une **saisie sécurisée**. Pour la réussir, il faut savoir ce que fait vraiment \`scanf\`.

**Le tampon d'entrée.** Ce que tu tapes (y compris le \`\\n\` de la touche Entrée) s'accumule dans un tampon. \`scanf\` y **consomme** les caractères qui correspondent au format et laisse le reste pour la lecture suivante.

**La valeur renvoyée par scanf** = le nombre de valeurs lues avec succès :

| \`scanf("%d", &col)\` renvoie… | quand… | et le tampon… |
|---|---|---|
| \`1\` | on a tapé \`4⏎\` | il reste \`⏎\` |
| \`0\` | on a tapé \`abc⏎\` | **rien n'est consommé** : \`abc⏎\` reste |
| \`EOF\` (-1) | plus rien à lire (Ctrl+D, ou fin du fichier redirigé avec \`<\`) | vide |

> [!attention]
> Avec \`0\`, les lettres restent dans le tampon. Si on fait \`continue\` pour redemander, \`scanf\` retombe sur les **mêmes** lettres, échoue encore… **boucle infinie** qui affiche « Entree invalide » sans fin. Il faut **vider la ligne** avant de redemander :

\`\`\`c
void vider_ligne(void) {
    int c;
    do {
        c = getchar();          /* lit un caractère du tampon */
    } while (c != '\\n' && c != EOF);   /* jusqu'à la fin de la ligne (ou de l'entrée) */
}
\`\`\`

(\`c\` est un \`int\` et pas un \`char\` : \`getchar\` renvoie \`EOF\`, qui n'est pas un caractère.)

**Lire un nom avec des espaces.** \`scanf("%s", …)\` s'arrête au premier espace : « Jean Pierre » donnerait « Jean », et « Pierre » resterait dans le tampon pour la lecture suivante ! Le corrigé utilise \`fgets\`, qui lit **toute la ligne**. Voici son \`main\`, ligne par ligne.`,
    annot: [
      { code: '    printf("Nom du Joueur 1 (X): ");', expl: 'Le message, sans `\\n` : la saisie se fait sur la même ligne.' },
      { code: '    fgets(player1.name, sizeof(player1.name), stdin);', expl: 'Lit une ligne entière (espaces compris) dans `name`, **au plus** `sizeof(name) - 1` = 19 caractères, puis ajoute le `\'\\0\'`. Si le `\\n` tient dans le tableau, il est **gardé**.', words: [['fgets', 'file get string : lit une ligne d\'un flux.'], ['sizeof(player1.name)', '20 : la taille du tableau. fgets ne débordera jamais (contrairement à un scanf("%s") sans limite).'], ['stdin', 'Le flux de l\'entrée standard (le clavier, ou un fichier redirigé avec <).']] },
      { code: '    player1.name[strcspn(player1.name, "\\n")] = \'\\0\';', expl: '`strcspn(s, "\\n")` renvoie la longueur du début de `s` qui ne contient **aucun** `\\n`, c\'est-à-dire l\'**indice du `\\n`** (ou de `\'\\0\'` s\'il n\'y en a pas). On écrit `\'\\0\'` à cet endroit : le `\\n` disparaît, la chaîne se termine juste avant.', words: [['strcspn', 'string complement span (string.h) : nombre de caractères du début de s qui ne sont pas dans la liste.']] },
      { code: '    player1.symbol = \'X\';', expl: 'Le joueur 1 joue les X.' },
      { code: '    int starting_player = 1;', expl: 'Le joueur 1 commence la première partie.' },
      { code: '        play_game(&player1, &player2, starting_player);', expl: 'On passe les **adresses** des joueurs : play_game pourra augmenter leur score, et ce score restera dans main pour la partie suivante.' },
      { code: '        scanf(" %c", &choice);', expl: 'L\'**espace avant %c** saute tous les blancs, en particulier le `\\n` laissé par le dernier `scanf("%d")`. Sans lui, `%c` lirait ce `\\n` et la partie s\'arrêterait sans attendre ta réponse.' },
      { code: '        if (choice != \'o\' && choice != \'O\') {', expl: 'Tout ce qui n\'est pas « o » ou « O » arrête le programme.' },
      { code: '        starting_player = (starting_player % 2) + 1;', expl: 'Le premier joueur alterne d\'une partie à l\'autre.' }
    ],
    after: `> [!retenir]
> - \`scanf\` renvoie le nombre de valeurs lues : **toujours** le tester quand l'utilisateur peut se tromper.
> - En cas d'échec, **vider la ligne** avant de redemander.
> - \`fgets(t, sizeof(t), stdin)\` lit une ligne (avec les espaces, sans débordement) et garde le \`\\n\` ; \`t[strcspn(t, "\\n")] = '\\0';\` l'enlève.
> - \`" %c"\` (avec un espace) pour lire un caractère après un nombre.`,
    tryCode: String.raw`#include <stdio.h>

int main(void)
{
    int x = 0;
    int r = scanf("%d", &x);
    printf("scanf a renvoye %d, x = %d\n", r, x);
    int c = getchar();
    printf("caractere suivant dans le tampon : '%c' (code %d)\n", c, c);
    return 0;
}
`
  },
  {
    id: 'p4-bug-saisie', type: 'bug', title: 'Chasse au bug : la saisie qui boucle à l\'infini', skills: ['fn.scanf', 'loops.for'],
    q: `Cette fonction demande une colonne jusqu'à obtenir une réponse valide (même logique que \`play_game\` dans le corrigé). Tape un nombre : tout va bien. Tape une **lettre** : le programme affiche « Entree invalide » **sans fin**.

Corrige \`lire_colonne\` pour que :
- après une entrée qui n'est pas un nombre, le reste de la ligne soit **ignoré** avant de redemander ;
- si l'entrée est **terminée** (\`scanf\` renvoie \`EOF\`), la fonction renvoie \`-1\`.

Les messages ne changent pas.`,
    starter: String.raw`#include <stdio.h>

// Demande une colonne (1 a 7) jusqu'a obtenir une reponse valide
int lire_colonne(void) {
    int col;
    while (1) {
        printf("Colonne (1-7) : ");
        if (scanf("%d", &col) != 1) {
            printf("Entree invalide. Veuillez entrer un nombre entre 1 et 7.\n");
            continue;
        }
        if (col < 1 || col > 7) {
            printf("Colonne invalide. Reessayez.\n");
            continue;
        }
        return col;
    }
}

` + LIRE_MAIN,
    tests: [
      { name: 'Un nombre valide', stdin: '4\n', outSol: true },
      { name: 'Hors limites puis valide', stdin: '9\n0\n3\n', outSol: true },
      { name: 'Une lettre', stdin: 'a\n5\n', outSol: true },
      { name: 'Un mot puis un nombre', stdin: 'abc def\n6\n', outSol: true },
      { name: 'Une lettre puis plus rien (Ctrl+D)', stdin: 'x\n', outSol: true }
    ],
    noWarnings: true,
    hints: [
      'Que reste-t-il dans le tampon quand `scanf("%d")` échoue sur « a » ? Le « a » et le `\\n` : le tour suivant, scanf retombe dessus.',
      'Ajoute une fonction `vider_ligne` qui lit avec `getchar()` jusqu\'au `\'\\n\'` (ou `EOF`), et appelle-la avant le `continue`.',
      'Pour EOF : garde le résultat, `int lu = scanf("%d", &col);`, puis `if (lu == EOF) return -1;` avant le test `lu != 1`.'
    ],
    solution: String.raw`#include <stdio.h>

` + F_VIDER + String.raw`
// Demande une colonne (1 a 7) jusqu'a obtenir une reponse valide
int lire_colonne(void) {
    int col;
    while (1) {
        printf("Colonne (1-7) : ");
        int lu = scanf("%d", &col);
        if (lu == EOF) {
            return -1;
        }
        if (lu != 1) {
            vider_ligne();
            printf("Entree invalide. Veuillez entrer un nombre entre 1 et 7.\n");
            continue;
        }
        if (col < 1 || col > 7) {
            printf("Colonne invalide. Reessayez.\n");
            continue;
        }
        return col;
    }
}

` + LIRE_MAIN,
    solExpl: 'Quand `scanf("%d")` échoue, il ne consomme **rien** : sans `vider_ligne()`, chaque tour relit la même lettre. Et sans le test `EOF`, si l\'entrée se termine, `scanf` renvoie -1 à chaque tour : encore une boucle infinie. Dans le corrigé du prof, `play_game` a ce défaut ; la version utilisée dans les exercices suivants appelle `vider_ligne()`.'
  },
  {
    id: 'p4-qcm-saisie', type: 'qcm', title: 'fgets, strcspn et compagnie', skills: ['fn.scanf', 'str.lib'],
    q: 'L\'utilisateur tape `Jean Pierre` puis Entrée. Le programme exécute `char name[20]; fgets(name, sizeof(name), stdin);`. Quelles affirmations sont vraies ?',
    choices: [
      { t: '`name` contient `"Jean Pierre\\n"` (suivi de `\'\\0\'`).', ok: true, why: 'fgets garde le `\\n` quand il tient dans le tableau : 11 lettres + `\\n` + `\\0` = 13 octets ≤ 20.' },
      { t: '`strcspn(name, "\\n")` vaut 11.', ok: true, why: 'Le `\\n` est à l\'indice 11 (J=0 … e=10). `name[11] = \'\\0\'` le remplace : il reste `"Jean Pierre"`.' },
      { t: 'Avec `scanf("%19s", name)` on obtiendrait le même résultat, sans le `\\n`.', why: '`%s` s\'arrête au premier **espace** : name vaudrait `"Jean"`, et ` Pierre\\n` resterait dans le tampon pour la prochaine lecture.' },
      { t: 'Si l\'utilisateur tape un nom de 30 lettres, fgets déborde du tableau.', why: 'Non : fgets lit **au plus** `sizeof(name) - 1` = 19 caractères et ajoute `\'\\0\'`. Le reste de la ligne reste dans le tampon (pas de `\\n` dans name dans ce cas, d\'où l\'intérêt de strcspn qui renvoie alors 19 : on réécrit le `\'\\0\'` déjà présent).' },
      { t: 'Sans l\'espace dans `scanf(" %c", &choice)`, `choice` risque de recevoir le `\\n` laissé par la saisie précédente.', ok: true, why: 'C\'est pourquoi le corrigé écrit `" %c"`.' }
    ]
  },
  {
    id: 'p4-code-play', type: 'code', title: 'Étape 5 : la boucle de jeu (play_game)', skills: ['mid.project', 'struct.fn', 'fn.scanf'],
    q: `Toutes les fonctions sont prêtes (ainsi que \`vider_ligne\` et le \`main\` du corrigé). Écris \`void play_game(struct Player *player1, struct Player *player2, int starting_player)\` qui joue **une** partie :

1. crée un plateau (variable locale \`struct Board board;\`) et l'initialise avec \`starting_player\` ;
2. répète :
   - \`current\` = pointeur vers le joueur dont c'est le tour ;
   - affiche le plateau puis \`NOM (S), choisissez une colonne (1-7): \` (sans retour à la ligne) ;
   - lit la colonne ; si ce n'est pas un nombre : \`vider_ligne()\`, affiche \`Entree invalide. Veuillez entrer un nombre entre 1 et 7.\` et redemande ;
   - convertit en indice (1–7 → 0–6) et joue ; si \`make_move\` renvoie -1 : \`Colonne invalide ou pleine. Reessayez.\` et redemande (même joueur) ;
   - si le coup gagne : affiche le plateau, puis \`NOM (S) a gagne !\`, augmente le score du joueur et termine la partie ;
   - sinon si le plateau est plein : affiche le plateau puis \`Match nul !\` et termine ;
   - sinon, change de joueur.

Chaque message se termine par \`\\n\` sauf la question.`,
    example: 'Nom du Joueur 1 (X): Alice\nNom du Joueur 2 (O): Bob\n 1 2 3 4 5 6 7\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\n| | | | | | | |\nAlice (X), choisissez une colonne (1-7): 9\nColonne invalide ou pleine. Reessayez.\n 1 2 3 4 5 6 7\n(…)\nAlice (X), choisissez une colonne (1-7): 1\n 1 2 3 4 5 6 7\n(…)\n|X| | | | | | |\nBob (O), choisissez une colonne (1-7): (…)\n(…)\nAlice (X) a gagne !\nScores - Alice: 1, Bob: 0\nVoulez-vous rejouer ? (o/n): n',
    starter: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + F_WIN + '\n' + F_MOVE + '\n' + F_SWITCH + '\n' + F_FULL + '\n' + F_VIDER + '\n// A completer : play_game\n\n' + P4_MAIN,
    tests: [
      { name: 'Victoire verticale du joueur 1', stdin: 'Alice\nBob\n1\n2\n1\n2\n1\n2\n1\nn\n', outSol: true },
      { name: 'Coups invalides puis victoire', stdin: 'Alice\nBob\n0\n8\nx\n4\n4\n4\n4\n4\n4\n4\n1\n2\n1\n2\n1\n2\n1\nn\n', outSol: true },
      { name: 'Deux parties : le premier joueur alterne', stdin: 'Alice\nBob\n1\n2\n1\n2\n1\n2\n1\no\n1\n2\n1\n2\n1\n2\n1\nn\n', outSol: true },
      { name: 'Match nul', stdin: 'Jean Pierre\nMarie\n' + DRAW_MOVES.split(' ').join('\n') + '\nn\n', outSol: true }
    ],
    must: [['make_move\\s*\\(', 'Utilise `make_move` pour jouer le coup.'], ['check_win\\s*\\(', 'Utilise `check_win` pour savoir si le coup est gagnant.'], ['is_board_full\\s*\\(', 'Utilise `is_board_full` pour détecter le match nul.']],
    noWarnings: true,
    hints: [
      'Squelette : `struct Board board; initialize_board(&board, starting_player); while (1) { … }`. On sort de la boucle avec `break` (victoire ou match nul).',
      'Le joueur courant : `struct Player *current = (board.current_player == 1) ? player1 : player2;` — un **pointeur**, pour que `current->score++` modifie le vrai joueur.',
      'La saisie : `int col; if (scanf("%d", &col) != 1) { vider_ligne(); printf("Entree invalide. …\\n"); continue; } col--;`',
      'Le coup : `int row = make_move(&board, col, current->symbol);` ; si `row == -1` → message et `continue` (sans changer de joueur). Puis `check_win(&board, row, col)`, puis `is_board_full(&board)`, et enfin `switch_player(&board);`.'
    ],
    solution: P4_HEAD + '\n' + F_INIT + '\n' + F_PRINT + '\n' + F_WIN + '\n' + F_MOVE + '\n' + F_SWITCH + '\n' + F_FULL + '\n' + F_VIDER + '\n' + F_PLAY + '\n' + P4_MAIN,
    solExpl: 'C\'est le `play_game` du corrigé, avec `vider_ligne()` en plus. Remarque les deux `continue` : un coup refusé **ne change pas** de joueur, puisque `switch_player` est à la fin de la boucle. Et `board` est une variable locale : chaque partie repart d\'un plateau neuf, alors que les joueurs (et leurs scores) vivent dans `main`.'
  },
  {
    id: 'p4-shell-jouer', type: 'shell', title: 'Jouer pour de vrai dans le terminal', skills: ['mid.project', 'env.compile', 'env.run'],
    files: { 'puissance4.c': P4_FINAL, 'partie.txt': 'Alice\nBob\n4\n4\n5\n5\n3\n3\n6\nn\n' },
    edit: 'puissance4.c', noRunButton: true,
    q: `Le programme complet est dans \`puissance4.c\` (le corrigé, avec la saisie sécurisée, et un arrêt propre si l'entrée se termine). À toi de jouer, dans le terminal ci-dessous.

Le programme attend des saisies : tape ta réponse puis Entrée. \`Ctrl+D\` signale la fin de l'entrée, \`Ctrl+C\` arrête le programme.`,
    goals: [
      { id: 'c', text: 'Compile avec les avertissements : `gcc -Wall -Wextra -o puissance4 puissance4.c`', check: (ev) => ev.type === 'gcc' && ev.ok && ev.args.includes('-Wall') && ev.args.includes('puissance4.c'), expl: 'Aucun avertissement : le code est propre.' },
      { id: 'p', after: 'c', text: 'Lance `./puissance4`, entre deux noms et joue une partie jusqu\'au bout (victoire ou match nul). Essaie au passage une lettre et la colonne 9 !', check: (ev) => ev.type === 'run' && ev.result && /a gagne|Match nul/.test(ev.result.stdout), expl: 'Bravo. Remarque que les coups refusés n\'ont pas fait changer de joueur.' },
      { id: 'cat', after: 'p', text: 'Regarde le contenu du fichier `partie.txt` avec `cat partie.txt`.', check: (ev) => ev.type === 'cmd' && ev.name === 'cat' && ev.args.includes('partie.txt'), expl: 'Ce sont exactement les réponses qu\'un joueur taperait : deux noms, des colonnes, puis « n ».' },
      { id: 'r', after: 'cat', text: 'Rejoue cette partie automatiquement en redirigeant l\'entrée : `./puissance4 < partie.txt`', check: (ev, ctx) => {
        if (ev.type !== 'run' || !ev.result || !/a gagne/.test(ev.result.stdout)) return false;
        const c = [...ctx.history].reverse().find((e) => e.type === 'cmd');
        return !!c && /<\s*partie\.txt/.test(c.line);
      }, expl: 'Avec `<`, `scanf` et `fgets` lisent le fichier au lieu du clavier : le programme ne fait pas la différence. C\'est comme ça que les tests automatiques de ce site (et ceux des profs) vérifient vos programmes.' }
    ],
    after: `**Pour aller plus loin** (idées d'améliorations, à faire dans le bac à sable) :
- afficher le numéro du coup ou le nombre de cases restantes ;
- refuser un nom vide (si l'utilisateur tape juste Entrée) ;
- surligner l'alignement gagnant (par exemple en remplaçant ses jetons par des minuscules).

> [!examen]
> À l'écrit, on ne te demandera pas tout le jeu, mais ses **briques** : parcourir un tableau 2D, écrire une fonction qui modifie une structure reçue par adresse, tester la valeur de retour de \`scanf\`, compter dans une direction en vérifiant les bornes.`
  },
  {
    id: 'p4-qcm-conception', type: 'qcm', title: 'Les choix de conception du corrigé', skills: ['mid.project', 'struct.fn', 'ptr.params'],
    q: 'Quelles affirmations sur l\'organisation du corrigé sont vraies ?',
    choices: [
      { t: '`print_board` reçoit `struct Board *` : on évite de copier les 48 octets du plateau à chaque affichage.', ok: true, why: 'Même si print_board ne modifie rien, passer l\'adresse est plus économique.' },
      { t: '`make_move` renvoie la ligne où le jeton est tombé parce que `check_win` a besoin de la position exacte du dernier jeton.', ok: true, why: '`int row = make_move(…); … check_win(&board, row, col)`.' },
      { t: '`struct Player *current = (…) ? player1 : player2;` fait une copie du joueur courant.', why: '`current` est un **pointeur** vers le joueur de main : `current->score++` modifie bien player1 ou player2.' },
      { t: 'Si `play_game` recevait `struct Player player1` (par valeur), les scores affichés par main resteraient à 0.', ok: true, why: 'La fonction augmenterait le score d\'une **copie**, détruite à la fin de l\'appel.' },
      { t: 'Grâce aux `#define`, on peut passer à un plateau 8 × 9 en modifiant deux lignes… à condition aussi de changer la ligne de numéros dans `print_board`.', ok: true, why: '`" 1 2 3 4 5 6 7\\n"` est écrit en dur, tout comme `(1-7)` dans les messages : pour un code parfaitement adaptable, il faudrait les générer avec une boucle sur COLS.' },
      { t: '`struct Board board;` dans `play_game` est une variable globale.', why: 'Elle est déclarée **dans** la fonction : c\'est une variable locale, sur la pile, recréée à chaque partie.' }
    ]
  }
];

G.CONTENT_FICHES = G.CONTENT_FICHES || {};
G.CONTENT_FICHES.miparcours = `## Le plan du Puissance 4

\`\`\`c
#define ROWS 6
#define COLS 7
#define EMPTY ' '
struct Player { char name[20]; char symbol; int score; };
struct Board { char board[ROWS][COLS]; int current_player; };   /* board[ligne][colonne], ligne 0 en haut */
\`\`\`

| Fonction | À retenir |
|---|---|
| \`initialize_board(b, start)\` | 2 boucles imbriquées, \`b->board[r][c] = EMPTY\` |
| \`print_board(b)\` | \`" 1 2 3 4 5 6 7"\`, puis \`"|"\` et \`"%c|"\` par case |
| \`make_move(b, col, s)\` | \`col\` hors de [0, COLS-1] → -1 ; du **bas** (\`ROWS-1\`) vers le haut, 1re case vide → \`return r\` ; colonne pleine → -1 |
| \`check_win(b, row, col)\` | 4 directions \`{1,0},{0,1},{1,1},{1,-1}\`, compter dans les **deux sens**, \`count\` part de 1, gagné si ≥ 4 |
| \`switch_player(b)\` | \`p = (p % 2) + 1\` |
| \`is_board_full(b)\` | il suffit de tester la **ligne 0** ; \`return 1\` **après** la boucle |
| \`play_game(p1, p2, start)\` | plateau local ; joueurs par **adresse** (les scores survivent) |

## Parcourir une grille dans une direction

\`\`\`c
int nx = col + step * dx, ny = row + step * dy;
if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && b->board[ny][nx] == target)  /* bornes AVANT la lecture */
\`\`\`

## Saisie sécurisée

\`\`\`c
int lu = scanf("%d", &col);     /* 1 = ok, 0 = pas un nombre (rien consommé), EOF = fin */
if (lu == EOF) { … }
if (lu != 1) { vider_ligne(); continue; }   /* sinon : boucle infinie */
void vider_ligne(void) { int c; do { c = getchar(); } while (c != '\\n' && c != EOF); }

fgets(nom, sizeof(nom), stdin);          /* toute la ligne, espaces compris, garde le \\n */
nom[strcspn(nom, "\\n")] = '\\0';         /* enlève le \\n */
scanf(" %c", &rep);                      /* l'espace saute le \\n restant */
\`\`\`

## Pièges

- Colonnes tapées de 1 à 7, indices de 0 à 6 : \`col--\`.
- \`board[ligne][colonne]\` : \`board[ny][nx]\`, pas \`board[nx][ny]\`.
- Un coup refusé ne doit pas changer de joueur (\`continue\` avant \`switch_player\`).`;

})(typeof globalThis !== 'undefined' ? globalThis : this);
