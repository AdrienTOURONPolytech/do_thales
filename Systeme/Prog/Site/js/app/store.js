/* Révisions Prog Système : sauvegarde de la progression (navigateur + base de l'artifact) et calcul de la maîtrise. */
(function (G) {
'use strict';
const UI = G.UI;
const KEY = 'revisions-progsys-progression';
const DAY = 86400000;

const Store = UI.Store = {
  state: null,
  listeners: [],
  db: null, uid: null, remoteReady: false, writing: false, dirty: false, timer: null,
  syncStatus: 'local',

  blank() {
    return { v: 1, created: Date.now(), updated: 0, examDate: null, ex: {}, skills: {}, chapters: {}, activity: {}, sandbox: null, settings: {} };
  },
  load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    this.state = s && s.v === 1 ? Object.assign(this.blank(), s) : this.blank();
    this.connect();
    // page fermée, rechargée ou mise en arrière-plan : on enregistre tout de suite ce qui vient d'être tapé
    const bye = () => { this.flush(); if (this.dirty) this.flushRemote(); };
    window.addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); });
    return this.state;
  },
  on(fn) { this.listeners.push(fn); },
  // pendant la frappe : une seule écriture, un peu après la dernière touche
  soon() { clearTimeout(this.soonTimer); this.soonTimer = setTimeout(() => this.flush(), 1200); },
  flush() { if (this.soonTimer) this.changed(); },
  changed() {
    clearTimeout(this.soonTimer); this.soonTimer = null;
    this.state.updated = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* stockage plein ou interdit */ }
    for (const f of this.listeners) { try { f(this.state); } catch (e) { console.error(e); } }
    this.scheduleRemote();
  },
  /* ---------- base de données de l'artifact (si le site tourne dans Claude) ---------- */
  async connect() {
    // dans Claude, « window.claude » peut apparaître un peu après le chargement : on l'attend quelques secondes
    for (let k = 0; k < 25 && !(G.claude && typeof G.claude.use === 'function'); k++) await new Promise((r) => setTimeout(r, 200));
    if (!G.claude || typeof G.claude.use !== 'function') return;
    try {
      const db = await G.claude.use('db');
      const user = await G.claude.use('user');
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      this.db = db; this.uid = id;
      this.syncStatus = 'sync';
      this.emitStatus();
      const ref = this.ref();
      let done = false;
      const timer = setTimeout(() => { if (!done) { this.syncStatus = 'local'; this.emitStatus(); } }, 10000);
      const snap = await ref.get();
      done = true; clearTimeout(timer);
      if (snap.exists) {
        const remote = snap.data();
        const data = remote && remote.json ? JSON.parse(remote.json) : null;
        if (data && data.v === 1 && (data.updated || 0) > (this.state.updated || 0)) {
          this.state = Object.assign(this.blank(), data);
          try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* ignoré */ }
          for (const f of this.listeners) { try { f(this.state, 'remote'); } catch (e) { console.error(e); } }
        } else if ((this.state.updated || 0) > ((data && data.updated) || 0)) this.dirty = true;
      } else if (this.state.updated) this.dirty = true;
      this.remoteReady = true;
      this.syncStatus = 'ok';
      this.emitStatus();
      if (this.dirty) this.scheduleRemote();
    } catch (e) {
      console.warn('Sauvegarde en ligne indisponible', e);
      this.syncStatus = 'local';
      this.emitStatus();
    }
  },
  ref() { return this.db.collection('data/users/' + this.uid).doc('progression'); },
  scheduleRemote() {
    if (!this.db) return;
    this.dirty = true;
    if (!this.remoteReady) return; // jamais d'écriture avant d'avoir lu
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flushRemote(), 2500);
  },
  async flushRemote() {
    if (!this.db || !this.remoteReady || this.writing || !this.dirty) return;
    this.writing = true; this.dirty = false;
    this.syncStatus = 'sync'; this.emitStatus();
    try {
      await this.ref().set({ json: JSON.stringify(this.state), updated: this.state.updated });
      this.syncStatus = 'ok';
    } catch (e) {
      console.warn(e);
      this.syncStatus = 'err';
      this.dirty = true;
    }
    this.writing = false;
    this.emitStatus();
    if (this.dirty) this.scheduleRemote();
  },
  statusListeners: [],
  emitStatus() { for (const f of this.statusListeners) f(this.syncStatus); },

  /* ---------- export / import (fichier JSON à garder) ---------- */
  exportText() { return JSON.stringify(this.state); },
  importText(t) {
    const d = JSON.parse(t);
    if (!d || d.v !== 1) throw new Error('Ce texte n\'est pas une sauvegarde du site.');
    this.state = Object.assign(this.blank(), d);
    this.changed();
  },
  reset() { this.state = this.blank(); this.changed(); },

  /* ---------- enregistrement d'un résultat d'exercice ---------- */
  // score entre 0 et 1 ; skills : [id] ; opts : {hints, code, kind}
  record(exId, score, skills, opts) {
    opts = opts || {};
    const s = this.state;
    const now = Date.now();
    const e = s.ex[exId] || (s.ex[exId] = { tries: 0, best: 0, hints: 0, t: 0 });
    e.tries++;
    e.t = now;
    e.last = score;
    if (opts.hints != null) e.hints = Math.max(e.hints || 0, opts.hints);
    if (opts.code != null) e.code = String(opts.code).slice(0, 6000);
    if (score > e.best) e.best = score;
    // opts.validated : exercice réussi même si le score n'est pas parfait (programme écrit jusqu'au bout)
    if (opts.validated) e.validated = true;
    if ((score >= 0.999 || opts.validated) && !e.firstOk) e.firstOk = now;
    e.status = e.best >= 0.999 || e.validated ? 'done' : e.best > 0 ? 'partial' : 'tried';
    for (const id of skills || []) {
      const k = s.skills[id] || (s.skills[id] = { hist: [], half: 3, last: 0, okEx: [] });
      // une révision réussie espacée allonge la durée de mémorisation, un échec la raccourcit
      const days = k.last ? (now - k.last) / DAY : 0;
      if (score >= 0.8) { if (k.last && days >= k.half * 0.5) k.half = Math.min(120, k.half * 2); }
      else if (score < 0.5) k.half = Math.max(1, k.half / 2);
      k.hist.push({ t: now, s: Math.round(score * 100) / 100, ex: exId });
      if (k.hist.length > 30) k.hist.splice(0, k.hist.length - 30);
      if (score >= 0.8) { k.last = now; if (!k.okEx.includes(exId)) k.okEx.push(exId); }
      else if (!k.last) k.last = now;
    }
    const day = new Date().toISOString().slice(0, 10);
    s.activity[day] = (s.activity[day] || 0) + 1;
    this.changed();
  },
  /* ---------- réponse à l'oral : compte moins qu'un exercice ----------
     poids 0,5 dans la réussite, pas de couverture (okEx), la mémorisation n'est rafraîchie qu'à moitié,
     et une erreur raccourcit moins la durée de mémorisation. Seules les notions déjà travaillées comptent. */
  recordOral(qid, score, skills) {
    const s = this.state;
    const now = Date.now();
    for (const id of skills || []) {
      const k = s.skills[id];
      if (!k || !k.hist || !k.hist.length) continue;
      const days = k.last ? (now - k.last) / DAY : 0;
      if (score >= 0.8) {
        if (k.last && days >= k.half * 0.5) k.half = Math.min(120, k.half * 1.5);
        k.last = k.last ? now - (now - k.last) / 2 : now;
      } else if (score < 0.5) k.half = Math.max(1, k.half / 1.5);
      k.hist.push({ t: now, s: Math.round(score * 100) / 100, ex: 'oral:' + qid, w: 0.5 });
      if (k.hist.length > 30) k.hist.splice(0, k.hist.length - 30);
    }
    const day = new Date().toISOString().slice(0, 10);
    s.activity[day] = (s.activity[day] || 0) + 1;
    this.changed();
  },
  saveFile(exId, name, text) {
    const e = this.state.ex[exId] || (this.state.ex[exId] = { tries: 0, best: 0, hints: 0, t: 0 });
    e.files = e.files || {};
    e.files[name] = String(text).slice(0, 6000);
    this.soon();
  },
  saveCode(exId, code) {
    const e = this.state.ex[exId] || (this.state.ex[exId] = { tries: 0, best: 0, hints: 0, t: 0 });
    e.code = String(code).slice(0, 6000);
    this.soon();
  },

  /* ---------- maîtrise ---------- */
  // maîtrise d'une compétence = précision × couverture × (0,6 + 0,4 × rétention)
  skill(id) {
    const k = this.state.skills[id];
    if (!k || !k.hist.length) return { mastery: 0, accuracy: 0, coverage: 0, retention: 0, due: false, seen: false };
    // les derniers essais comptent plus ; une réponse à l'oral pèse moitié moins qu'un exercice (w : 0,5)
    let num = 0, den = 0, w = 1;
    for (let i = k.hist.length - 1; i >= 0 && i >= k.hist.length - 10; i--) { const wi = w * (k.hist[i].w || 1); num += wi * k.hist[i].s; den += wi; w *= 0.75; }
    const accuracy = den ? num / den : 0;
    const avail = (UI.Content ? UI.Content.exercisesForSkill(id).length : 3) || 1;
    const target = Math.max(1, Math.min(3, avail));
    const coverage = Math.min(1, (k.okEx || []).length / target);
    const days = k.last ? (Date.now() - k.last) / DAY : 99;
    const retention = Math.pow(2, -days / (k.half || 3));
    const mastery = accuracy * coverage * (0.6 + 0.4 * retention);
    return { mastery, accuracy, coverage, retention, due: (k.okEx || []).length > 0 && retention < 0.55, seen: true, half: k.half, last: k.last };
  },
  // maîtrise d'une partie (moyenne des notions, pondérée) ; sans partie : les deux TD comptent autant
  global(part) {
    const C = UI.Content;
    if (!C) return 0;
    if (!part) return C.parts.reduce((s, p) => s + this.global(p.id), 0) / C.parts.length;
    let num = 0, den = 0;
    for (const s of C.skills) if (C.ch(s.ch).part === part) { num += s.w * this.skill(s.id).mastery; den += s.w; }
    return den ? num / den : 0;
  },
  chapterProgress(ch) {
    const list = ch.items.filter((x) => x.type !== 'lesson' || x.counts);
    if (!list.length) return 0;
    let done = 0;
    for (const x of list) { const e = this.state.ex[x.id]; if (e && e.status === 'done') done++; else if (e && e.status === 'partial') done += 0.5; }
    return done / list.length;
  },
  exStatus(id) { const e = this.state.ex[id]; return e ? e.status : null; }
};

})(typeof globalThis !== 'undefined' ? globalThis : this);
