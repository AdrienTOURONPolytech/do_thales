/* Révisions Systèmes : exercices de calcul (conversions, complément à deux, flottants, UTF-8, hexadécimal, opérateurs sur les bits).
   On répond comme sur papier, chaque réponse est vérifiée tout de suite (avec une piste si l'erreur est classique),
   et la correction montre toutes les étapes. Les énoncés viennent de js/engine/num.js, tout faits ou tirés au hasard. */
(function (G) {
'use strict';
const UI = G.UI, NUM = G.NUM;
const h = UI.h;
const inline = (t) => UI.md(t).replace(/^<p>|<\/p>\n?$/g, '');

/* ---------- champ de réponse d'une question ----------
   renvoie {el, value, focus(), mark('ok' | 'ko' | ''), lock()} ; value : texte, ou [signe, exposant, mantisse] */
const HOLD = { bin: 'en binaire', sbin: 'en binaire signé', bfrac: 'en binaire, avec une virgule', dec: 'en décimal', hex: 'en hexadécimal', ints: 'des nombres séparés par des espaces', bytes: 'des octets séparés par des espaces', text: 'ta réponse' };
UI.calcField = function (x, o) {
  o = o || {};
  const on = () => { if (o.onInput) o.onInput(F.value); };
  const key = (e) => { if (e.key === 'Enter' && o.onEnter) { e.preventDefault(); o.onEnter(); } };
  const input = (attrs, cls) => h('input.cx-in' + (cls || ''), Object.assign({ type: 'text', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', oninput: on, onkeydown: key }, attrs));
  let F;
  if (x.kind === 'ieee') {
    const N = [1, 8, 23], v0 = o.value || ['', '', ''], NAMES = ['Signe', 'Exposant', 'Mantisse'];
    const ins = N.map((n, i) => input({ inputmode: 'numeric', 'aria-label': `${NAMES[i]} (${n} bit${n > 1 ? 's' : ''})`, value: v0[i] || '', maxlength: 60, style: { width: `calc(${n}ch + 22px)` } }));
    const cnt = N.map(() => h('span.cx-n'));
    const upd = () => ins.forEach((e, i) => { const k = e.value.replace(/\s/g, '').length; cnt[i].textContent = `${k}/${N[i]}`; cnt[i].classList.toggle('over', k > N[i]); });
    ins.forEach((e, i) => e.addEventListener('input', () => {
      // les 32 bits collés d'un coup dans la première case : on les répartit
      const all = e.value.replace(/\s/g, '');
      if (i === 0 && all.length > 9 && /^[01]+$/.test(all)) { ins[0].value = all[0]; ins[1].value = all.slice(1, 9); ins[2].value = all.slice(9); on(); }
      upd();
    }));
    upd();
    F = { el: h('div.cx-ieee', ins.map((e, i) => h('label.cx-f', h('span.cx-fl', NAMES[i], ' ', cnt[i]), e))), get value() { return ins.map((e) => e.value.trim()); }, focus: () => ins[0].focus({ preventScroll: true }), lock: () => ins.forEach((e) => { e.readOnly = true; }) };
  } else if (x.kind === 'choice') {
    let cur = o.value || '', locked = false;
    const bs = x.opts.map((t) => h('button.btn.cx-opt', { type: 'button', 'aria-pressed': t === cur, onclick: () => { if (locked) return; cur = t; bs.forEach((b, i) => { b.setAttribute('aria-pressed', x.opts[i] === t); b.classList.toggle('on', x.opts[i] === t); }); on(); if (o.onPick) o.onPick(); } }, h('span', { html: inline(t) })));
    bs.forEach((b, i) => b.classList.toggle('on', x.opts[i] === cur));
    F = { el: h('div.cx-opts', bs), get value() { return cur; }, focus() {}, lock: () => { locked = true; bs.forEach((b) => { b.disabled = true; }); } };
  } else {
    const bits = x.kind === 'bin' || x.kind === 'sbin';
    const e = input({ placeholder: x.hold || HOLD[x.kind], 'aria-label': 'Réponse ' + (x.hold || HOLD[x.kind]), value: o.value || '', inputmode: bits || x.kind === 'bytes' ? 'numeric' : x.kind === 'bfrac' ? 'decimal' : null });
    const n = h('span.cx-n'), upd = () => { const k = e.value.replace(/^0b|\s/gi, '').length; n.textContent = k ? `${k}${x.bits ? '/' + x.bits : ''} bit${k > 1 ? 's' : ''}` : ''; };
    if (bits) { e.addEventListener('input', upd); upd(); }
    F = { el: h('div.cx-one', e, bits ? n : ''), get value() { return e.value; }, focus: () => e.focus({ preventScroll: true }), lock: () => { e.readOnly = true; } };
  }
  F.mark = (c) => { F.el.classList.remove('ok', 'ko'); if (c) F.el.classList.add(c); };
  return F;
};
const isEmpty = (v) => (Array.isArray(v) ? !v.some((s) => s) : !String(v == null ? '' : v).trim());
UI.calcEmpty = isEmpty;
UI.calcShow = (v) => (Array.isArray(v) ? v.join(' ') : String(v == null ? '' : v));

/* la correction d'une question : réponse attendue et étapes */
UI.calcSteps = (x) => h('div.cx-steps', h('div.md', { html: UI.md(`**Réponse :** ${x.kind === 'text' || x.kind === 'choice' ? NUM.answer(x) : '`' + NUM.answer(x) + '`'}`) }), x.steps ? h('div.md', { html: UI.md(x.steps) }) : '');

// les questions d'un exercice : tout faites, ou tirées au hasard sans répéter deux fois la même
function draw(ex) {
  if (ex.items) return ex.items;
  const out = [], seen = new Set(), g = [].concat(ex.gen), n = ex.n || g.length;
  for (let i = 0; i < n; i++) {
    let x = null;
    for (let k = 0; k < 20; k++) { const y = NUM.gens[g[i % g.length]](); if (!x || !seen.has(y.ask)) x = y; if (!seen.has(y.ask)) break; }
    seen.add(x.ask); out.push(x);
  }
  return out;
}
UI.calcDraw = draw;

/* ---------- l'exercice ----------
   ex : {q, items: [énoncés] | gen: [familles], n, after} ; juste du premier coup : 1 point, au deuxième essai 0,7, ensuite 0,5 ;
   0 si la correction a été lue avant. Exercice validé quand tout est juste sans avoir ouvert de correction. */
UI.Ex.calc = function (ex, done, ctx) {
  const el = h('div.ex-calc');
  if (ex.q) el.appendChild(h('div.md', { html: UI.md(ex.q) }));
  const items = draw(ex), fin = h('div'), st = items.map(() => ({ tries: 0, ok: false, seen: false, score: 0 }));
  const fields = [];
  const end = () => {
    if (!st.every((s) => s.ok || s.seen)) return;
    const score = st.reduce((s, x) => s + x.score, 0) / st.length, all = st.every((s) => s.ok);
    UI.Store.record(ex.id, all && score > 0.999 ? 1 : Math.min(score, 0.99), ex.skills || [], { kind: 'calc', validated: all });
    const good = st.filter((s) => s.ok).length;
    UI.clear(fin);
    fin.appendChild(h('div.fb-' + (all ? 'ok' : 'ko'), all ? (score > 0.999 ? 'Tout est juste, du premier coup !' : 'Tout est juste : exercice validé !') : `${good} réponse${good > 1 ? 's' : ''} juste${good > 1 ? 's' : ''} sur ${st.length}. Relis les corrections, puis ${ex.gen ? 'demande un nouvel énoncé' : 'recommence'}.`));
    if (ex.after) fin.appendChild(h('div.md', { html: UI.md(ex.after) }));
    fin.appendChild(h('div.ex-foot', h('button.btn' + (all ? '' : '.btn-primary'), { onclick: () => done(false, true) }, UI.icon('reset'), ex.gen ? 'Nouvel énoncé' : 'Recommencer'), h('button.btn' + (all ? '.btn-primary' : ''), { onclick: () => done(all) }, 'Continuer', UI.icon('next'))));
  };
  items.forEach((x, i) => {
    const s = st[i], fb = h('div.cx-fb', { 'aria-live': 'polite' });
    const next = () => { const k = st.findIndex((y, j) => j > i && !y.ok && !y.seen); if (k >= 0) fields[k].focus(); };
    const close = () => { f.lock(); btns.remove(); fb.appendChild(h('details.solution', s.ok ? null : { open: true }, h('summary', s.ok ? 'Voir le calcul détaillé' : 'La correction, étape par étape'), UI.calcSteps(x))); end(); };
    const check = () => {
      if (s.ok || s.seen) return;
      const v = f.value;
      if (isEmpty(v)) { f.focus(); return; }
      const r = NUM.check(x, v);
      UI.clear(fb);
      s.tries++;
      f.mark(r.ok ? 'ok' : 'ko');
      if (r.ok) {
        s.ok = true; s.score = s.tries === 1 ? 1 : s.tries === 2 ? 0.7 : 0.5;
        fb.appendChild(h('div.fb-ok.md', { html: UI.md(r.note || 'Juste !') }));
        close(); next();
        return;
      }
      fb.appendChild(h('div.fb-ko.md', { html: UI.md('Pas encore. ' + (r.msg || 'Relis l\'énoncé et vérifie ton calcul.')) }));
      if (s.tries >= 2 || ctx && ctx.noHints) help.hidden = false;
    };
    const help = h('button.btn', { type: 'button', hidden: true, onclick: () => { if (s.ok) return; s.seen = true; close(); } }, UI.icon('bulb'), 'Voir la correction');
    const f = UI.calcField(x, { onInput: () => f.mark(''), onEnter: check, onPick: () => { if (x.kind === 'choice') check(); } });
    fields.push(f);
    const btns = h('div.cx-btns', x.kind === 'choice' ? '' : h('button.btn.btn-primary', { type: 'button', onclick: check }, 'Vérifier'), help);
    el.appendChild(h('div.cx-item', h('span.cx-num', String(i + 1)), h('div.cx-body', h('div.md.cx-ask', { html: UI.md(x.ask) }), h('div.cx-row', f.el, btns), fb)));
  });
  el.appendChild(fin);
  return el;
};

/* ---------- entraînement libre : une famille d'énoncés, autant de fois qu'on veut (bac à sable) ---------- */
const FAMS = [
  ['Entiers', [['dec2bin', 'décimal → binaire'], ['bin2dec', 'binaire → décimal'], ['neg2bin', 'négatif → binaire signé'], ['sbin2dec', 'binaire signé → décimal'], ['sadd', 'addition signée']]],
  ['Flottants', [['bfrac2dec', 'binaire à virgule → décimal'], ['dec2bfrac', 'décimal → binaire à virgule'], ['enc', 'décimal → IEEE 754'], ['decf', 'IEEE 754 → décimal'], ['fadd', 'addition de flottants']]],
  ['Caractères et hexadécimal', [['bin2txt', 'binaire → texte'], ['txt2bin', 'texte → binaire'], ['u8enc', 'numéro → UTF-8'], ['u8dec', 'UTF-8 → numéro'], ['u8count', 'compter les caractères'], ['hex2bin', 'hexa → binaire'], ['bin2hex', 'binaire → hexa'], ['hex2dec', 'hexa → décimal'], ['dec2hex', 'décimal → hexa']]],
  ['Opérateurs du C', [['op', '& | ^'], ['not', '~'], ['shift', '<< et >>'], ['bit', '(x >> n) & 1']]]
];
const fam = { on: null, ok: 0, n: 0 };
UI.calcTrain = function () {
  const box = h('div.cx-train'), work = h('div'), score = h('span.muted');
  if (!fam.on) fam.on = new Set(['dec2bin', 'neg2bin', 'sadd', 'enc', 'fadd']);
  const next = () => {
    UI.clear(work);
    score.textContent = fam.n ? `${fam.ok} juste${fam.ok > 1 ? 's' : ''} du premier coup sur ${fam.n}` : '';
    const l = [...fam.on];
    if (!l.length) { work.appendChild(h('p.muted', 'Choisis au moins une famille d\'énoncés.')); return; }
    const x = NUM.gens[l[Math.floor(Math.random() * l.length)]](), fb = h('div.cx-fb', { 'aria-live': 'polite' });
    let tries = 0, over = false;
    const finish = (ok) => {
      over = true; f.lock(); fam.n++; if (ok && tries === 1) fam.ok++;
      UI.clear(btns).appendChild(h('button.btn.btn-primary', { type: 'button', onclick: next }, 'Nouvel énoncé', UI.icon('next')));
      btns.firstChild.focus({ preventScroll: true });
      fb.appendChild(h('details.solution', ok ? null : { open: true }, h('summary', 'La correction, étape par étape'), UI.calcSteps(x)));
    };
    const check = () => {
      if (over) return;
      if (isEmpty(f.value)) { f.focus(); return; }
      const r = NUM.check(x, f.value); tries++;
      UI.clear(fb); f.mark(r.ok ? 'ok' : 'ko');
      fb.appendChild(h('div.md.fb-' + (r.ok ? 'ok' : 'ko'), { html: UI.md(r.ok ? r.note || 'Juste !' : 'Pas encore. ' + (r.msg || '')) }));
      if (r.ok) finish(true);
    };
    const f = UI.calcField(x, { onInput: () => f.mark(''), onEnter: () => (over ? next() : check()) });
    const btns = h('div.cx-btns', h('button.btn.btn-primary', { type: 'button', onclick: check }, 'Vérifier'), h('button.btn', { type: 'button', onclick: () => { UI.clear(fb); finish(false); } }, UI.icon('bulb'), 'Voir la correction'));
    work.appendChild(h('div.cx-item', h('div.cx-body', h('div.md.cx-ask', { html: UI.md(x.ask) }), h('div.cx-row', f.el, btns), fb)));
    f.focus();
  };
  for (const [t, l] of FAMS) box.appendChild(h('div.cx-fam', h('div.cx-famt', t), h('div.row', l.map(([id, name]) => { const b = h('button.btn.btn-small' + (fam.on.has(id) ? '.on' : ''), { type: 'button', 'aria-pressed': fam.on.has(id), onclick: () => { if (fam.on.has(id)) fam.on.delete(id); else fam.on.add(id); b.classList.toggle('on', fam.on.has(id)); b.setAttribute('aria-pressed', fam.on.has(id)); next(); } }, name); return b; }))));
  box.appendChild(work);
  box.appendChild(score);
  next();
  return box;
};
})(typeof globalThis !== 'undefined' ? globalThis : this);
