/* Révisions Prog Système : ordonnancement à la main. On remplit le diagramme de Gantt case par case (une unité de temps
   par colonne), puis les temps de rotation et d'attente ; la correction explique la première décision fausse. */
(function (G) {
'use strict';
const UI = G.UI;
const h = UI.h;

/* procs : [{n:'P1', at: arrivée, d: durée, pr: priorité}] ; algo : FCFS | SJF | SRT | RR | PRIO (préemptif, petit nombre = prioritaire) ;
   renvoie {slots: [nom par unité], why: [raison], end: {nom: fin}} */
UI.schedule = function (procs, algo, q) {
  const ps = procs.map((p, i) => ({ n: p.n, at: p.at || 0, left: p.d, d: p.d, pr: p.pr || 0, i }));
  const slots = [], why = [], end = {};
  let ready = [], cur = null, used = 0, t = 0;
  const total = ps.reduce((s, p) => s + p.d, 0) + Math.max(...ps.map((p) => p.at));
  const arrive = () => { for (const p of ps) if (p.at === t) ready.push(p); };
  const min = (l, f) => l.reduce((a, b) => (f(b) < f(a) ? b : a));
  while (Object.keys(end).length < ps.length && t <= total + 5) {
    arrive();
    let reason = '';
    if (algo === 'RR' && cur && used === q) { if (ready.length) { ready.push(cur); cur = null; reason = `quantum de ${q} écoulé`; } else used = 0; }
    if (algo === 'SRT' && cur && ready.length) { const b = min(ready, (p) => p.left); if (b.left < cur.left) { ready.push(cur); ready = ready.filter((p) => p !== b); reason = `${b.n} (reste ${b.left}) est plus court que ${cur.n} (reste ${cur.left}) : préemption`; cur = b; used = 0; } }
    if (algo === 'PRIO' && cur && ready.length) { const b = min(ready, (p) => p.pr); if (b.pr < cur.pr) { ready.push(cur); ready = ready.filter((p) => p !== b); reason = `${b.n} est plus prioritaire que ${cur.n} : préemption`; cur = b; used = 0; } }
    if (!cur && ready.length) {
      const f = { FCFS: null, RR: null, SJF: (p) => p.d, SRT: (p) => p.left, PRIO: (p) => p.pr }[algo];
      const b = f ? min(ready, f) : ready[0];
      const others = ready.filter((p) => p !== b).map((p) => p.n + (algo === 'SJF' ? ` (${p.d})` : algo === 'SRT' ? ` (reste ${p.left})` : algo === 'PRIO' ? ` (priorité ${p.pr})` : ''));
      reason = (reason ? reason + ', puis ' : '') + { FCFS: `${b.n} est le premier arrivé parmi les prêts`, RR: `${b.n} est en tête de file`, SJF: `${b.n} (${b.d}) est le plus court des prêts`, SRT: `${b.n} (reste ${b.left}) a le plus court temps restant`, PRIO: `${b.n} (priorité ${b.pr}) est le plus prioritaire` }[algo] + (others.length ? ` ; en attente : ${others.join(', ')}` : '');
      ready = ready.filter((p) => p !== b); cur = b; used = 0;
    }
    if (!cur) { slots.push(''); why.push('aucun processus n\'est arrivé : le processeur est inoccupé'); t++; continue; }
    slots.push(cur.n); why.push(reason || `${cur.n} continue`);
    cur.left--; used++; t++;
    if (!cur.left) { end[cur.n] = t; cur = null; }
  }
  return { slots, why, end };
};
const ALGO = { FCFS: 'FCFS (premier arrivé, premier servi)', SJF: 'SJF (le plus court d\'abord, non préemptif)', SRT: 'SRT (le plus court temps restant, préemptif)', RR: 'Round Robin (tourniquet)', PRIO: 'priorités, préemptif' };
UI.ganttTable = function (procs, slots) {
  return h('div.gantt', h('div.g-row.g-head', h('span.g-n', ''), slots.map((_, i) => h('span.g-c', String(i)))), procs.map((p, k) => h('div.g-row', h('span.g-n', p.n), slots.map((s) => h('span.g-c' + (s === p.n ? '.on.pc-' + (k % 7) : ''))))));
};

UI.Ex.gantt = function (ex, done) {
  const el = h('div.ex-gantt');
  const sol = UI.schedule(ex.procs, ex.algo, ex.q0);
  const n = sol.slots.length;
  const pick = new Array(n).fill(null);
  el.appendChild(h('div.md', { html: UI.md(ex.q || 'Remplis le diagramme de Gantt : pour chaque unité de temps, clique sur la case du processus qui a le processeur.') }));
  const pr = ex.procs.some((p) => p.pr !== undefined);
  el.appendChild(h('div.md-table', h('table', h('tr', h('th', 'Processus'), h('th', 'Arrivée'), h('th', 'Durée'), pr ? h('th', 'Priorité') : ''), ex.procs.map((p) => h('tr', h('td', p.n), h('td', String(p.at || 0)), h('td', String(p.d)), pr ? h('td', String(p.pr)) : '')))));
  el.appendChild(h('p', 'Algorithme : ', h('strong', ALGO[ex.algo] + (ex.algo === 'RR' ? `, quantum ${ex.q0}` : ''))));
  if (ex.algo === 'RR') el.appendChild(h('p.muted', 'Convention : si un processus arrive au moment où un quantum se termine, il entre dans la file avant celui qui vient de perdre le processeur.'));
  if (ex.algo === 'PRIO') el.appendChild(h('p.muted', 'Convention : plus le nombre est petit, plus le processus est prioritaire.'));
  const cells = [];
  let drag = null;
  const set = (t, name) => { pick[t] = name; cells[t].forEach((c, k) => { c.className = 'g-c' + (pick[t] === ex.procs[k].n ? ' on pc-' + (k % 7) : ''); c.setAttribute('aria-pressed', pick[t] === ex.procs[k].n); }); };
  const grid = h('div.gantt.g-edit', h('div.g-row.g-head', h('span.g-n', 'temps'), pick.map((_, i) => h('span.g-c', String(i)))));
  for (let t = 0; t < n; t++) cells.push([]);
  ex.procs.forEach((p, k) => {
    const row = h('div.g-row', h('span.g-n', p.n));
    for (let t = 0; t < n; t++) {
      const c = h('button.g-c', { type: 'button', 'aria-label': `${p.n}, instant ${t}`, onpointerdown: (e) => { drag = pick[t] === p.n ? '' : p.n; if (c.releasePointerCapture && e.pointerId != null) try { c.releasePointerCapture(e.pointerId); } catch (x) { /* rien */ } set(t, drag || null); }, onpointerenter: () => { if (drag !== null) set(t, drag || null); }, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(t, pick[t] === p.n ? null : p.n); } } });
      cells[t][k] = c; row.appendChild(c);
    }
    grid.appendChild(row);
  });
  window.addEventListener('pointerup', () => { drag = null; });
  el.appendChild(h('div.g-scroll', grid));
  el.appendChild(h('p.muted', 'Chaque colonne est une unité de temps : la colonne 0 va de l\'instant 0 à l\'instant 1. Tu peux glisser pour remplir plusieurs cases.'));
  // moyennes à calculer
  const asks = (ex.ask || ['rotation', 'attente']).map((a) => { const inp = h('input.g-in', { type: 'text', inputmode: 'decimal', 'aria-label': a }); return { a, inp }; });
  const L = { rotation: 'Temps de rotation moyen (fin − arrivée)', attente: 'Temps d\'attente moyen (rotation − durée)' };
  for (const x of asks) el.appendChild(h('label.g-ask', L[x.a] + ' : ', x.inp));
  const fb = h('div.ex-feedback');
  const mean = { rotation: ex.procs.reduce((s, p) => s + sol.end[p.n] - (p.at || 0), 0) / ex.procs.length, attente: ex.procs.reduce((s, p) => s + sol.end[p.n] - (p.at || 0) - p.d, 0) / ex.procs.length };
  const num = (s) => { const m = /^\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+))?\s*$/.exec(s); return m ? parseFloat(m[1].replace(',', '.')) / (m[2] ? +m[2] : 1) : NaN; };
  const fmt = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  const check = () => {
    UI.clear(fb);
    const bad = sol.slots.findIndex((s, i) => (pick[i] || '') !== s);
    const okG = bad < 0;
    const r = asks.map((x) => Math.abs(num(x.inp.value) - mean[x.a]) < 0.02);
    const same = sol.slots.filter((s, i) => (pick[i] || '') === s).length;
    const score = (okG ? 0.7 : 0.4 * same / n) + 0.3 * r.filter(Boolean).length / Math.max(1, r.length);
    const ok = okG && r.every(Boolean);
    if (okG) fb.appendChild(h('div.fb-ok', 'Le diagramme est juste !'));
    else {
      cells[bad].forEach((c) => c.classList.add('g-bad'));
      fb.appendChild(h('div.fb-ko', `Première erreur à l'instant ${bad} : ${pick[bad] ? 'tu as choisi ' + pick[bad] : 'case vide'}, il faut ${sol.slots[bad] || 'laisser le processeur inoccupé'}. ${sol.why[bad][0].toUpperCase() + sol.why[bad].slice(1)}.`));
    }
    asks.forEach((x, i) => fb.appendChild(h('div.fb-' + (r[i] ? 'ok' : 'ko'), `${L[x.a]} : ${r[i] ? 'juste' : 'ce n\'est pas ça'}${r[i] || okG ? ' (' + fmt(mean[x.a]) + ')' : ''}.`)));
    const showSol = () => {
      const d = [];
      sol.slots.forEach((s, i) => { if (i === 0 || s !== sol.slots[i - 1] || /préemption|quantum/.test(sol.why[i])) d.push(h('li', `t = ${i} : ${sol.why[i]}.`)); });
      return h('div', UI.ganttTable(ex.procs, sol.slots), h('ul.plain', d), h('div.md-table', h('table', h('tr', ['Processus', 'Fin', 'Rotation', 'Attente'].map((t) => h('th', t))), ex.procs.map((p) => h('tr', h('td', p.n), h('td', String(sol.end[p.n])), h('td', `${sol.end[p.n]} − ${p.at || 0} = ${sol.end[p.n] - (p.at || 0)}`), h('td', `${sol.end[p.n] - (p.at || 0)} − ${p.d} = ${sol.end[p.n] - (p.at || 0) - p.d}`))), h('tr', h('td', 'Moyenne'), h('td', ''), h('td', fmt(mean.rotation)), h('td', fmt(mean.attente))))));
    };
    if (ok) fb.appendChild(showSol()); else fb.appendChild(h('details.solution', h('summary', 'Voir le diagramme corrigé, décision par décision'), showSol()));
    if (ex.expl && ok) fb.appendChild(h('div.md', { html: UI.md(ex.expl) }));
    UI.Store.record(ex.id, ok ? 1 : score, ex.skills || [], { kind: 'gantt', validated: ok });
    fb.appendChild(h('div.ex-foot', h('button.btn', { onclick: () => done(false, true) }, UI.icon('reset'), 'Recommencer'), h('button.btn.btn-primary', { onclick: () => done(ok) }, 'Continuer', UI.icon('next'))));
  };
  el.appendChild(h('div.ex-foot', h('button.btn.btn-primary', { onclick: check }, 'Vérifier')));
  el.appendChild(fb);
  return el;
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
