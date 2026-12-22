/* Révisions Systèmes : les schémas du cours d'Intro, en SVG. Dans un texte, « @fig nom » sur une ligne affiche le schéma. */
(function (G) {
'use strict';
const F = G.CONTENT_FIGS = G.CONTENT_FIGS || {};
const T = (x, y, t, o) => `<text x="${x}" y="${y}" text-anchor="${(o && o.a) || 'middle'}" font-size="${(o && o.s) || 12}"${o && o.b ? ' font-weight="600"' : ''}${o && o.m ? ' font-family="var(--mono)"' : ''} fill="${(o && o.c) || 'currentColor'}">${t}</text>`;
const BOX = (x, y, w, h, c, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c ? `color-mix(in srgb, ${c} 22%, transparent)` : 'none'}" stroke="${c || 'currentColor'}"${o && o.d ? ' stroke-dasharray="4 3"' : ''}/>`;
let k = 0;
// une flèche : both = double sens
const ARROW = (x1, y1, x2, y2, both) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="currentColor" fill="none" marker-end="url(#a${k})"${both ? ` marker-start="url(#b${k})"` : ''}/>`;
const fig = (w, h, label, body, cap) => {
  const defs = `<defs><marker id="a${k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="currentColor"/></marker><marker id="b${k}" viewBox="0 0 8 8" refX="1" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M8 0L0 4L8 8z" fill="currentColor"/></marker></defs>`;
  return `<figure><svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${defs}${body}</svg><figcaption>${cap}</figcaption></figure>`;
};
const C = { a: 'var(--accent)', g: 'var(--ok)', y: 'var(--warn)', r: 'var(--ko)' };

/* ---------- les 32 bits d'un flottant simple précision ---------- */
k++;
F.ieee = (() => {
  const bits = '01000011001101101000000000000000', w = 19;
  let b = '';
  [...bits].forEach((c, i) => { const col = i === 0 ? C.r : i < 9 ? C.a : C.g; b += `<rect x="${6 + i * w}" y="30" width="${w - 1}" height="26" fill="color-mix(in srgb, ${col} 24%, transparent)" stroke="${col}"/>` + T(6 + i * w + (w - 1) / 2, 48, c, { s: 13, m: 1 }); });
  b += T(6 + 9, 20, 'signe', { s: 11, a: 'start' }).replace('x="15"', 'x="4"') + T(6 + w * 5, 20, 'exposant biaisé', { s: 12 }) + T(6 + w * 20.5, 20, 'mantisse', { s: 12 });
  b += T(6 + 9, 74, '1 bit', { s: 11 }) + T(6 + w * 5, 74, '8 bits', { s: 11 }) + T(6 + w * 20.5, 74, '23 bits (le 1 devant la virgule n\'est pas écrit)', { s: 11 });
  return fig(620, 84, 'Les 32 bits d\'un flottant : 1 bit de signe, 8 bits d\'exposant biaisé, 23 bits de mantisse', b, '182,5 en simple précision : <code>0 10000110 01101101000000000000000</code>.');
})();

/* ---------- plan mémoire d'un processus, de bas en haut comme dans le cours ---------- */
k++;
F.memoire = (() => {
  const x = 120, w = 150;
  const rows = [
    ['Pile', 'variables locales, paramètres, appels de fonction', C.a, 8, 44],
    ['', '', null, 52, 46],
    ['Tas', 'ce que malloc alloue', C.a, 98, 40],
    ['.bss', 'globales et static sans valeur, ou à 0', C.g, 146, 34],
    ['.data', 'globales et static avec une valeur de départ', C.g, 180, 34],
    ['.rodata', 'données en lecture seule : const, chaînes', C.y, 214, 34],
    ['.text', 'instructions du programme', C.y, 248, 34]
  ];
  let b = '';
  for (const [n, d, c, y, hh] of rows) {
    if (!n) { b += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="none" stroke="currentColor" stroke-dasharray="4 3" opacity="0.5"/>` + T(x + w / 2, y + 28, 'libre', { s: 11 }); continue; }
    b += BOX(x, y, w, hh, c) + T(x + w / 2, y + hh / 2 + 5, n, { s: 13, b: 1, m: n[0] === '.' }) + T(x + w + 14, y + hh / 2 + 4, d, { s: 12, a: 'start' });
  }
  b += ARROW(x + 24, 54, x + 24, 72) + ARROW(x + 24, 96, x + 24, 80);
  b += T(108, 26, 'adresses hautes', { s: 11, a: 'end' }) + T(108, 40, '0x7ff…', { s: 11, a: 'end', m: 1 }) + T(108, 262, 'adresses basses', { s: 11, a: 'end' }) + T(108, 276, '0x55…', { s: 11, a: 'end', m: 1 });
  return fig(620, 292, 'Plan de la mémoire d\'un processus, de bas en haut : text, rodata, data, bss, tas, puis la pile tout en haut', b, 'De bas en haut : <code>.text</code>, <code>.rodata</code>, <code>.data</code>, <code>.bss</code>, le tas, et la pile tout en haut. Le tas grandit vers le haut, la pile vers le bas.');
})();

/* ---------- architecture d'un ordinateur ---------- */
const L2 = (x, y, a, b, o) => T(x, y - 2, a, Object.assign({ s: 13, b: 1 }, o)) + T(x, y + 14, b, { s: 11 });
k++;
F.harvard = (() => {
  let b = BOX(225, 8, 170, 40, C.a) + T(310, 33, 'UAL (calculs)', { s: 13, b: 1 });
  b += BOX(225, 88, 170, 44, C.a) + T(310, 115, 'Unité de contrôle', { s: 13, b: 1 });
  b += BOX(8, 84, 160, 52, C.y) + L2(88, 108, 'Mémoire', 'des instructions');
  b += BOX(452, 84, 160, 52, C.g) + L2(532, 108, 'Mémoire', 'des données');
  b += BOX(225, 172, 170, 40) + T(310, 197, 'Entrées / sorties', { s: 13, b: 1 });
  b += ARROW(310, 50, 310, 86, 1) + ARROW(170, 110, 223, 110, 1) + ARROW(397, 110, 450, 110, 1) + ARROW(310, 134, 310, 170, 1);
  return fig(620, 220, 'Architecture d\'Harvard : l\'unité de contrôle est reliée à l\'UAL, aux entrées/sorties et à deux mémoires séparées, une pour les instructions, une pour les données', b, 'Harvard : <strong>deux</strong> mémoires, une pour les instructions, une pour les données.');
})();
k++;
F.vonneumann = (() => {
  let b = BOX(150, 8, 320, 48, C.y) + L2(310, 32, 'Mémoire', 'instructions et données ensemble');
  b += BOX(90, 104, 180, 44, C.a) + T(180, 131, 'Unité de contrôle', { s: 13, b: 1 });
  b += BOX(350, 104, 180, 44, C.a) + T(440, 131, 'UAL (calculs)', { s: 13, b: 1 });
  b += BOX(350, 188, 180, 40) + T(440, 213, 'Entrées / sorties', { s: 13, b: 1 });
  b += ARROW(200, 58, 200, 102, 1) + ARROW(420, 58, 420, 102, 1) + ARROW(272, 126, 348, 126, 1) + ARROW(440, 150, 440, 186, 1);
  return fig(620, 236, 'Architecture de Von Neumann : une seule mémoire, reliée à l\'unité de contrôle et à l\'UAL, et des entrées/sorties', b, 'Von Neumann : <strong>une seule</strong> mémoire pour les instructions et les données.');
})();
k++;
F.moderne = (() => {
  let b = BOX(8, 8, 220, 178) + T(118, 28, 'Processeur (CPU, ou UCT)', { s: 13, b: 1 });
  for (const [i, y] of [[1, 40], [2, 112]]) {
    b += BOX(18, y, 200, 64, C.a, { d: 1 }) + T(118, y + 16, `cœur ${i}`, { s: 11 });
    b += BOX(26, y + 24, 56, 32, C.a) + T(54, y + 45, 'UC', { s: 13, b: 1 }) + BOX(90, y + 24, 56, 32, C.a) + T(118, y + 45, 'UAL', { s: 13, b: 1 }) + BOX(154, y + 24, 56, 32, C.a) + T(182, y + 44, 'registres', { s: 11 });
  }
  b += BOX(280, 62, 130, 70, C.y) + L2(345, 97, 'Mémoire centrale', '(mémoire vive, RAM)', { s: 12 });
  b += BOX(462, 62, 150, 70) + L2(537, 97, 'Contrôleur', 'd\'entrées/sorties');
  b += BOX(462, 164, 150, 58) + L2(537, 190, 'Périphériques', 'disque, clavier, écran…', { s: 12 });
  b += ARROW(230, 97, 278, 97, 1) + ARROW(412, 97, 460, 97, 1) + ARROW(537, 134, 537, 162, 1);
  return fig(620, 230, 'Von Neumann actualisée : un processeur à plusieurs cœurs, chacun avec une unité de contrôle, une UAL et des registres ; la mémoire centrale au milieu ; un contrôleur d\'entrées/sorties relié aux périphériques', b, 'La version actualisée : plusieurs cœurs, une mémoire <strong>centrale</strong>, et un contrôleur entre les périphériques et le reste.');
})();
k++;
F.cycle = (() => {
  const st = [['1. Fetch', 'lire l\'instruction', 'à l\'adresse CO'], ['2. Decode', 'quelle opération,', 'quels opérandes ?'], ['3. Execute', 'l\'UAL fait', 'le travail'], ['4. Repeat', 'on passe à', 'la suivante']];
  let b = '';
  st.forEach(([t, l1, l2], i) => { const x = 8 + i * 156; b += BOX(x, 8, 136, 70, i === 3 ? null : C.a) + T(x + 68, 29, t, { s: 13, b: 1 }) + T(x + 68, 49, l1, { s: 11.5 }) + T(x + 68, 65, l2, { s: 11.5 }); if (i < 3) b += ARROW(x + 137, 43, x + 155, 43); });
  b += `<path d="M544 80V104H76V80" stroke="currentColor" fill="none" marker-end="url(#a${k})"/>` + T(310, 121, 'des milliards de fois par seconde', { s: 11 });
  return fig(620, 130, 'Cycle d\'instruction : fetch, decode, execute, puis on recommence avec l\'instruction suivante', b, 'Le cycle d\'instruction, ou <em>fetch–decode–execute cycle</em>.');
})();
k++;
F.hierarchie = (() => {
  const rows = [['Registres', 'dans le processeur', C.r, 140], ['Mémoire cache', 'copie des données souvent utilisées', C.y, 240], ['Mémoire vive (RAM)', 'programmes en cours d\'exécution', C.g, 330], ['Mémoire de masse', 'disque dur, SSD, clé USB', C.a, 420]];
  let b = '';
  rows.forEach(([n, d, c, w], i) => { const y = 8 + i * 48; b += BOX(310 - w / 2, y, w, 42, c) + T(310, y + 18, n, { s: 13, b: 1 }) + T(310, y + 34, d.length > 24 && w < 200 ? d.slice(0, 24) : d, { s: 10.5 }); });
  b += ARROW(50, 192, 50, 24) + ARROW(570, 16, 570, 184);
  b += T(8, 210, 'plus rapide, plus chère', { s: 11, a: 'start' }) + T(612, 210, 'plus grande, moins chère', { s: 11, a: 'end' });
  return fig(620, 218, 'Hiérarchie de la mémoire, de la plus rapide à la plus grande : registres, cache, mémoire vive, mémoire de masse', b, 'Plus on descend, plus c\'est grand et bon marché, et plus c\'est lent.');
})();

/* ---------- mémoire virtuelle ---------- */
k++;
F.virtuelle = (() => {
  let b = T(88, 18, 'Processus A', { s: 13, b: 1 }) + T(532, 18, 'Processus B', { s: 13, b: 1 }) + T(310, 18, 'Mémoire vive', { s: 13, b: 1 });
  const row = (x, y, t, c) => BOX(x, y, 120, 26, c, c ? null : { d: 1 }) + T(x + 60, y + 17, t, { s: 11.5 });
  ['page 0', 'page 1', 'page 2'].forEach((t, i) => { b += row(28, 30 + i * 32, t, C.a) + (i === 1 ? row(472, 62, 'page 1 : inutilisée') : row(472, 30 + i * 32, t, C.g)); });
  [['A, page 1', C.a], ['B, page 0', C.g], ['A, page 0', C.a], ['B, page 2', C.g]].forEach(([t, c], i) => { b += row(250, 30 + i * 32, `cadre ${i} : ${t}`, c); });
  b += row(250, 176, 'disque : A, page 2', C.a);
  b += ARROW(150, 43, 248, 107) + ARROW(150, 75, 248, 43) + ARROW(150, 107, 248, 186) + ARROW(470, 43, 372, 75) + ARROW(470, 107, 372, 139);
  return fig(620, 212, 'Mémoire virtuelle : les pages des processus A et B sont rangées dans des cadres différents de la mémoire vive, et une page de A est sur le disque', b, 'Chaque processus croit avoir toute la mémoire pour lui. Ses pages sont en réalité dispersées en mémoire vive, ou même sur le disque.');
})();
})(typeof globalThis !== 'undefined' ? globalThis : this);
