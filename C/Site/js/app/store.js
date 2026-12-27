/* Révisions C : sauvegarde de la progression (navigateur + base de l'artifact) et calcul de la maîtrise. */
(function (G) {
'use strict';
const UI = G.UI;
const KEY = 'revisions-c-progression';
const SEANCE_KEY = 'revisions-c-seance';
const DAY = 86400000;
const PAUSE = 3 * 3600000; // trois heures sans exercice : la prochaine visite est une nouvelle séance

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
    return this.state;
  },
  on(fn) { this.listeners.push(fn); },
  changed() {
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
      await this.loadReglages();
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
  /* Le réglage « chapitres déjà maîtrisés » est aussi gardé dans un document à part : une page restée
     ouverte avec une ancienne copie de la progression la réécrit en entier, mais ne touche pas à celui-ci. */
  reglagesRef() { return this.db.collection('data/users/' + this.uid).doc('reglages'); },
  async loadReglages() {
    if (this.acqTouched) { this.saveReglages(); return; } // choisi sur cette page avant la connexion : c'est lui qui compte
    try {
      const rs = await this.reglagesRef().get();
      if (!rs.exists || this.acqTouched) return;
      const n = +((rs.data() || {}).acquired) || 0;
      const st = this.state.settings = this.state.settings || {};
      if (n === (+st.acquired || 0)) return;
      st.acquired = n;
      this.state.updated = Date.now();
      try { localStorage.removeItem(SEANCE_KEY); localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* ignoré */ }
      this.dirty = true;
      for (const f of this.listeners) { try { f(this.state, 'remote'); } catch (e) { console.error(e); } }
    } catch (e) { console.warn('Réglages en ligne illisibles', e); }
  },
  saveReglages() {
    if (!this.db || !this.uid) return;
    this.reglagesRef().set({ acquired: +((this.state.settings || {}).acquired) || 0, updated: Date.now() }).catch((e) => console.warn('Réglages non sauvegardés', e));
  },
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
    clearTimeout(this.codeTimer);
    this.codeTimer = setTimeout(() => this.changed(), 1200);
  },
  saveCode(exId, code) {
    const e = this.state.ex[exId] || (this.state.ex[exId] = { tries: 0, best: 0, hints: 0, t: 0 });
    e.code = String(code).slice(0, 6000);
    clearTimeout(this.codeTimer);
    this.codeTimer = setTimeout(() => this.changed(), 1200);
  },

  /* ---------- maîtrise ---------- */
  // maîtrise d'une compétence = précision × couverture × (0,6 + 0,4 × rétention) ; at : instant du calcul (maintenant par défaut)
  skill(id, at) {
    // chapitre indiqué comme déjà maîtrisé (Réglages) : notion acquise, sans oubli ni révision ; real : le calcul habituel
    if (this.acquired(id)) return { mastery: 1, potential: 1, accuracy: 1, coverage: 1, retention: 1, due: false, seen: true, acquired: true, half: 120, last: 0, real: this.skillReal(id, at) };
    return this.skillReal(id, at);
  },
  skillReal(id, at) {
    const k = this.state.skills[id];
    if (!k || !k.hist.length) return { mastery: 0, potential: 0, accuracy: 0, coverage: 0, retention: 0, due: false, seen: false };
    // les derniers essais comptent plus ; une réponse à l'oral pèse moitié moins qu'un exercice (w : 0,5)
    let num = 0, den = 0, w = 1;
    for (let i = k.hist.length - 1; i >= 0 && i >= k.hist.length - 10; i--) { const wi = w * (k.hist[i].w || 1); num += wi * k.hist[i].s; den += wi; w *= 0.75; }
    const accuracy = den ? num / den : 0;
    const avail = (UI.Content ? UI.Content.exercisesForSkill(id).length : 3) || 1;
    const target = Math.max(1, Math.min(3, avail));
    const coverage = Math.min(1, (k.okEx || []).length / target);
    const days = k.last ? ((at || Date.now()) - k.last) / DAY : 99;
    const retention = Math.pow(2, -days / (k.half || 3));
    const mastery = accuracy * coverage * (0.6 + 0.4 * retention);
    // potential : la maîtrise si la notion venait d'être revue avec succès (plus d'oubli)
    return { mastery, potential: accuracy * coverage, accuracy, coverage, retention, due: (k.okEx || []).length > 0 && retention < 0.55, seen: true, half: k.half || 3, last: k.last };
  },
  /* chapitres 1 à N indiqués comme déjà maîtrisés (réglage « acquired », 0 : aucun) */
  acquired(id) {
    const n = +((this.state.settings || {}).acquired) || 0;
    if (!n || !UI.Content) return false;
    const sk = UI.Content.skill(id);
    const ch = sk && UI.Content.ch(sk.ch);
    return !!ch && ch.num <= n;
  },
  setAcquired(n) {
    this.state.settings.acquired = n || 0;
    this.acqTouched = true;
    // la séance notée a été calculée avec l'ancien réglage : on repart de zéro
    try { localStorage.removeItem(SEANCE_KEY); } catch (e) { /* ignoré */ }
    this.saveReglages();
    this.changed();
  },
  global(at) { return this.average((id) => this.skill(id, at).mastery); },
  /* la maîtrise si tu revoyais maintenant tout ce qui s'efface */
  potential() { return this.average((id) => this.skill(id).potential); },
  /* ce que rapporterait à la maîtrise globale la révision d'une notion */
  gain(id) { const m = this.skill(id); return this.average((x) => (x === id ? m.potential - m.mastery : 0)); },
  average(f) {
    const skills = UI.Content ? UI.Content.skills : [];
    let num = 0, den = 0;
    for (const s of skills) { num += s.w * f(s.id); den += s.w; }
    return den ? num / den : 0;
  },
  /* instant de ton dernier exercice (ou réponse à l'oral) */
  lastActivity() {
    let t = 0;
    for (const k of Object.values(this.state.skills)) for (const x of k.hist || []) if (x.t > t) t = x.t;
    return t;
  },
  /* ---------- la séance en cours : où tu en étais en partant, et ce que l'oubli a pris pendant ton absence ----------
     gardé dans ce navigateur seulement (jamais dans la sauvegarde en ligne : elle ne doit pas paraître plus récente) */
  seance() {
    const last = this.lastActivity();
    if (!last) return null;
    const now = Date.now();
    let v = null;
    try { v = JSON.parse(localStorage.getItem(SEANCE_KEY) || 'null'); } catch (e) { v = null; }
    if (now - last >= PAUSE && (!v || v.from !== last)) {
      // tu reviens après une pause : valeur à ton départ, valeur à ton arrivée
      v = { from: last, left: this.global(last + 1000), t: now, arrived: this.global(now) };
      try { localStorage.setItem(SEANCE_KEY, JSON.stringify(v)); } catch (e) { /* ignoré */ }
    }
    if (!v || !(v.from < v.t) || now - v.t > 16 * 3600000) return null;
    // la séance notée doit suivre ton dernier exercice d'avant (sinon tu as travaillé ailleurs entre-temps)
    for (const k of Object.values(this.state.skills)) for (const x of k.hist || []) if (x.t > v.from && x.t < v.t) return null;
    return { from: v.from, left: v.left, t: v.t, arrived: v.arrived, now: this.global(now) };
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
