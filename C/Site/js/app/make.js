/* Révisions C : « make » simulé (GNU Make 4.3) pour le terminal.
   Lit le Makefile du dossier, reconstruit les cibles dont un prérequis est plus récent (dates de
   modification des fichiers du terminal), affiche les commandes puis les exécute dans le terminal.
   Gère : variables (=, :=, ?=, +=, $(VAR), $(VAR:.c=.o)), $@ $< $^ $? $*, règles à motif %.o: %.c,
   règles implicites de make (.c → .o, .c → exécutable), .PHONY, préfixes @ et -, make -n, make -f. */
(function (G) {
'use strict';
const UI = G.UI;

class MakeStop extends Error {}

// valeurs par défaut des variables de make (make -p)
const BUILTIN_VARS = {
  CC: 'cc', CFLAGS: '', CPPFLAGS: '', LDFLAGS: '', LDLIBS: '', LOADLIBES: '', TARGET_ARCH: '',
  OUTPUT_OPTION: '-o $@', RM: 'rm -f', MAKE: 'make', SHELL: '/bin/sh',
  'COMPILE.c': '$(CC) $(CFLAGS) $(CPPFLAGS) $(TARGET_ARCH) -c',
  'LINK.c': '$(CC) $(CFLAGS) $(CPPFLAGS) $(LDFLAGS) $(TARGET_ARCH)',
  'LINK.o': '$(CC) $(LDFLAGS) $(TARGET_ARCH)'
};
// règles implicites de make utiles ici
const BUILTIN_RULES = [
  { target: '%.o', prereqs: ['%.c'], recipe: [{ text: '$(COMPILE.c) $(OUTPUT_OPTION) $<', line: 0 }], builtin: true },
  { target: '%', prereqs: ['%.o'], recipe: [{ text: '$(LINK.o) $^ $(LOADLIBES) $(LDLIBS) -o $@', line: 0 }], builtin: true },
  { target: '%', prereqs: ['%.c'], recipe: [{ text: '$(LINK.c) $^ $(LOADLIBES) $(LDLIBS) -o $@', line: 0 }], builtin: true }
];

class Make {
  constructor(shell, fileName, text) {
    this.sh = shell;
    this.mf = fileName;
    this.vars = new Map();  // nom → {raw, simple}
    this.rules = new Map(); // cible → {prereqs:[], recipe:[], line}
    this.patterns = [];
    this.phony = new Set();
    this.goal = null;
    this.done = new Map();
    this.ran = 0;
    if (text != null) this.parse(text);
  }
  stop(msg) { throw new MakeStop(msg); }

  /* ---------- lecture du Makefile ---------- */
  parse(text) {
    const raw = text.replace(/\r/g, '').split('\n');
    let rule = null;
    for (let i = 0; i < raw.length; i++) {
      const ln = i + 1;
      let line = raw[i];
      while (/\\$/.test(line) && i + 1 < raw.length) { line = line.slice(0, -1) + ' ' + raw[++i].replace(/^\s+/, ''); }
      if (line.startsWith('\t')) {
        const cmd = line.slice(1);
        if (!rule) { if (!cmd.trim() || cmd.trim().startsWith('#')) continue; this.stop(`${this.mf}:${ln}: *** recipe commences before first target.  Stop.`); }
        if (cmd.trim()) {
          rule.recipe.push({ text: cmd, line: ln });
          // la recette appartient à toutes les cibles de la ligne de règle (une nouvelle recette remplace l'ancienne)
          for (const r of rule.rs) if (r.recipe !== rule.recipe) { r.recipe = rule.recipe; r.line = rule.line; }
        }
        continue;
      }
      const noComment = line.replace(/(^|[^\\])#.*$/, '$1');
      if (!noComment.trim()) continue;
      const asg = /^\s*([^\s:#=+?]+)\s*(:=|::=|\?=|\+=|=)\s*(.*)$/.exec(noComment);
      if (asg) {
        rule = null;
        const [, name, op, val] = asg;
        const v = val.replace(/\s+$/, '');
        const old = this.vars.get(name);
        if (op === '?=') { if (!old && !(name in BUILTIN_VARS)) this.vars.set(name, { raw: v, simple: false }); }
        else if (op === '+=') {
          if (old) this.vars.set(name, { raw: old.raw + (old.raw ? ' ' : '') + (old.simple ? this.expand(v) : v), simple: old.simple });
          else this.vars.set(name, { raw: (BUILTIN_VARS[name] ? BUILTIN_VARS[name] + ' ' : '') + v, simple: false });
        } else if (op === ':=' || op === '::=') this.vars.set(name, { raw: this.expand(v), simple: true });
        else this.vars.set(name, { raw: v, simple: false });
        continue;
      }
      const m = /^([^:]*?)\s*::?(?!=)\s*(.*)$/.exec(noComment);
      if (m && m[1].trim()) {
        let rest = m[2], inline = null;
        const semi = rest.indexOf(';');
        if (semi >= 0) { inline = rest.slice(semi + 1).trim(); rest = rest.slice(0, semi); }
        const targets = this.expand(m[1]).split(/\s+/).filter(Boolean);
        const prereqs = this.expand(rest).split(/\s+/).filter(Boolean);
        const recipe = [];
        if (inline) recipe.push({ text: inline, line: ln });
        if (targets.length === 1 && targets[0] === '.PHONY') { for (const p of prereqs) this.phony.add(p); rule = null; continue; }
        if (targets.some((t) => t.startsWith('.')) && targets.every((t) => /^\.[A-Z_]+$/.test(t))) { rule = null; continue; }
        // plusieurs cibles sur une ligne = une règle par cible, avec la même recette
        rule = { recipe, rs: [], line: ln };
        for (const t of targets) {
          if (t.includes('%')) { this.patterns.push({ target: t, prereqs, recipe, line: ln }); continue; }
          const r = this.rules.get(t) || { prereqs: [], recipe: null, line: ln };
          r.prereqs.push(...prereqs);
          if (recipe.length) { r.recipe = recipe; r.line = ln; }
          rule.rs.push(r);
          this.rules.set(t, r);
          if (!this.goal && !t.startsWith('.')) this.goal = t;
        }
        continue;
      }
      // ligne incompréhensible : souvent des espaces au lieu d'une tabulation devant une commande
      if (/^ {8}/.test(line)) this.stop(`${this.mf}:${ln}: *** missing separator (did you mean TAB instead of 8 spaces?).  Stop.`);
      this.stop(`${this.mf}:${ln}: *** missing separator.  Stop.`);
    }
  }

  /* ---------- variables ---------- */
  value(name, auto) {
    if (auto && Object.prototype.hasOwnProperty.call(auto, name)) return auto[name];
    const v = this.vars.get(name);
    if (v) return v.simple ? v.raw : this.expand(v.raw, auto, name);
    if (name in BUILTIN_VARS) return this.expand(BUILTIN_VARS[name], auto, name);
    return '';
  }
  expand(s, auto, from, depth) {
    depth = depth || 0;
    if (depth > 30) this.stop(`${this.mf}: *** Recursive variable '${from}' references itself (eventually).  Stop.`);
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c !== '$') { out += c; continue; }
      const n = s[i + 1];
      if (n === undefined) break;
      if (n === '$') { out += '$'; i++; continue; }
      if (n === '(' || n === '{') {
        const close = n === '(' ? ')' : '}';
        let d = 1, j = i + 2;
        for (; j < s.length; j++) { if (s[j] === n) d++; else if (s[j] === close && --d === 0) break; }
        const inner = s.slice(i + 2, j);
        i = j;
        out += this.ref(inner, auto, depth);
        continue;
      }
      out += this.value(n, auto);
      i++;
    }
    return out;
  }
  ref(inner, auto, depth) {
    const fm = /^(wildcard|patsubst|subst|notdir|basename|addprefix|addsuffix|shell)\s+([\s\S]*)$/.exec(inner);
    if (fm) {
      const args = this.splitFnArgs(fm[2]).map((a) => this.expand(a, auto, null, depth + 1));
      const words = (x) => x.split(/\s+/).filter(Boolean);
      switch (fm[1]) {
        case 'wildcard': {
          const names = [...this.sh.fs.keys()];
          return words(args[0]).flatMap((p) => {
            const re = new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
            return names.filter((x) => re.test(x)).sort();
          }).join(' ');
        }
        case 'patsubst': return words(args[2] || '').map((w) => patsubst(args[0].trim(), args[1].trim(), w)).join(' ');
        case 'subst': return (args[2] || '').split(args[0]).join(args[1]);
        case 'notdir': return words(args[0]).map((w) => w.replace(/^.*\//, '')).join(' ');
        case 'basename': return words(args[0]).map((w) => w.replace(/\.[^./]*$/, '')).join(' ');
        case 'addprefix': return words(args[1] || '').map((w) => args[0] + w).join(' ');
        case 'addsuffix': return words(args[1] || '').map((w) => w + args[0]).join(' ');
        case 'shell': return '';
      }
    }
    // référence avec substitution : $(SRC:.c=.o)
    const sm = /^([^:=]+):([^=]*)=(.*)$/.exec(inner);
    if (sm) {
      const val = this.value(this.expand(sm[1], auto, null, depth + 1), auto);
      const a = sm[2].includes('%') ? sm[2] : '%' + sm[2], b = sm[3].includes('%') ? sm[3] : '%' + sm[3];
      return val.split(/\s+/).filter(Boolean).map((w) => patsubst(a, b, w)).join(' ');
    }
    return this.value(this.expand(inner, auto, null, depth + 1), auto);
  }
  splitFnArgs(s) {
    const out = [];
    let d = 0, cur = '';
    for (const c of s) {
      if (c === '(' || c === '{') d++;
      else if (c === ')' || c === '}') d--;
      if (c === ',' && d === 0) { out.push(cur); cur = ''; continue; }
      cur += c;
    }
    out.push(cur);
    return out;
  }

  /* ---------- fichiers ---------- */
  exists(f) { return this.sh.fs.has(f); }
  mtime(f) { const x = this.sh.fs.get(f); return x ? (x.mtime || 0) : -1; }
  canMake(f) { return this.rules.has(f) || this.exists(f); }

  // règle à motif applicable à la cible t
  findPattern(t, list) {
    for (const p of list) {
      const st = matchPattern(p.target, t);
      if (st === null) continue;
      if (p.builtin && p.target === '%' && /\.(c|h|o)$/.test(t)) continue;
      const pre = p.prereqs.map((x) => x.replace('%', st));
      if (pre.every((x) => this.canMake(x))) return { rule: p, stem: st, prereqs: pre };
    }
    return null;
  }

  /* ---------- mise à jour d'une cible ---------- */
  update(t, parent) {
    if (this.done.has(t)) return this.done.get(t);
    if (this.inProgress && this.inProgress.has(t)) { this.sh.print(`make: Circular ${t} <- ${parent} dependency dropped.`, 'term-err'); return { changed: false }; }
    (this.inProgress || (this.inProgress = new Set())).add(t);
    const r = this.rules.get(t);
    let prereqs = r ? r.prereqs.slice() : [];
    let recipe = r && r.recipe && r.recipe.length ? r.recipe : null;
    let stem = '';
    if (!recipe) {
      const pm = this.findPattern(t, this.patterns) || this.findPattern(t, BUILTIN_RULES);
      if (pm) { recipe = pm.rule.recipe; stem = pm.stem; prereqs = pm.prereqs.concat(prereqs.filter((x) => !pm.prereqs.includes(x))); }
    }
    if (!r && !recipe) {
      if (this.exists(t)) { const res = { changed: false, hasRecipe: false }; this.done.set(t, res); return res; }
      this.stop(parent ? `make: *** No rule to make target '${t}', needed by '${parent}'.  Stop.` : `make: *** No rule to make target '${t}'.  Stop.`);
    }
    let newer = false;
    const newerList = [];
    const tm = this.mtime(t);
    for (const p of prereqs) {
      const pr = this.update(p, t);
      if (pr.changed && !this.exists(p)) newer = true;
      if (this.phony.has(p) || !this.exists(p)) { newer = true; newerList.push(p); continue; }
      if (this.mtime(p) > tm) { newer = true; newerList.push(p); }
    }
    const must = this.phony.has(t) || !this.exists(t) || newer;
    let changed = false;
    if (must && recipe) {
      const auto = { '@': t, '<': prereqs[0] || '', '^': [...new Set(prereqs)].join(' '), '?': newerList.join(' '), '*': stem };
      for (const step of recipe) {
        let cmd = this.expand(step.text, auto).trim();
        let silent = false, ignore = false;
        for (;;) {
          if (cmd[0] === '@') { silent = true; cmd = cmd.slice(1).trim(); } else if (cmd[0] === '-') { ignore = true; cmd = cmd.slice(1).trim(); } else if (cmd[0] === '+') cmd = cmd.slice(1).trim(); else break;
        }
        if (!silent || this.dry) this.sh.print(cmd, 'term-make');
        this.ran++;
        if (this.dry) continue;
        const st = this.sh.runLine(cmd);
        if (this.sh.prog) this.stop(null); // un programme attend une saisie : make s'arrête là
        if (st !== 0) {
          const where = step.line ? `${this.mf}:${step.line}: ${t}` : t;
          if (ignore) { this.sh.print(`make: [${where}] Error ${st} (ignored)`, 'term-err'); continue; }
          this.stop(`make: *** [${where}] Error ${st}`);
        }
      }
      changed = true;
    } else if (must && !recipe && newer) changed = true;
    const res = { changed, hasRecipe: !!recipe };
    this.inProgress.delete(t);
    this.done.set(t, res);
    return res;
  }

  /* ---------- point d'entrée : make [-n] [-f fichier] [cibles] ---------- */
  // lance make ; les erreurs qui arrêtent make avant toute règle (Makefile illisible…) sont aussi signalées
  static run(sh, args) {
    const r = Make.run0(sh, args);
    if (typeof r === 'number') { sh.emit({ type: 'make', status: r, goals: args.filter((a) => !a.startsWith('-') && !a.includes('=')), ran: 0, dry: false, stopped: true }); return r; }
    return r.st;
  }
  static run0(sh, args) {
    let mf = null, dry = false;
    const goals = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-f') mf = args[++i];
      else if (a === '-n' || a === '--dry-run' || a === '--just-print') dry = true;
      else if (a === '-B' || a === '-s' || a === '-k' || /^-j\d*$/.test(a)) { /* sans effet ici */ }
      else if (/^[A-Za-z_]\w*=/.test(a)) goals.push({ asg: a });
      else if (a.startsWith('-')) { sh.print(`make: invalid option -- '${a.replace(/^-+/, '')}'`, 'term-err'); return 2; }
      else goals.push(a);
    }
    if (!mf) mf = ['GNUmakefile', 'makefile', 'Makefile'].find((n) => sh.fs.has(n)) || null;
    else if (!sh.fs.has(mf)) { sh.print(`make: ${mf}: Aucun fichier ou dossier de ce nom\nmake: *** No rule to make target '${mf}'.  Stop.`, 'term-err'); return 2; }
    const targets = goals.filter((g) => typeof g === 'string');
    if (!mf && !targets.length) { sh.print('make: *** No targets specified and no makefile found.  Stop.', 'term-err'); return 2; }
    let mk;
    try {
      const f = mf ? sh.fs.get(mf) : null;
      if (f && (f.exe || f.obj)) { sh.print(`${mf}:1: *** missing separator.  Stop.`, 'term-err'); return 2; }
      mk = new Make(sh, mf || 'Makefile', f ? f.text : '');
      // variables passées sur la ligne de commande : elles l'emportent sur le Makefile
      for (const g of goals) if (g.asg) { const k = g.asg.indexOf('='); mk.vars.set(g.asg.slice(0, k), { raw: g.asg.slice(k + 1), simple: true }); }
    } catch (e) {
      if (e instanceof MakeStop) { sh.print(e.message, 'term-err'); return 2; }
      throw e;
    }
    mk.dry = dry;
    const list = targets.length ? targets : [mk.goal];
    if (!list[0]) { sh.print('make: *** No targets.  Stop.', 'term-err'); return 2; }
    let st = 0;
    try {
      for (const g of list) {
        const before = mk.ran;
        const r = mk.update(g, null);
        if (mk.ran === before) {
          if (r.hasRecipe && !mk.phony.has(g)) sh.print(`make: '${g}' is up to date.`, 'term-make');
          else sh.print(`make: Nothing to be done for '${g}'.`, 'term-make');
        }
      }
    } catch (e) {
      if (!(e instanceof MakeStop)) throw e;
      if (e.message && e.message !== 'null') sh.print(e.message, 'term-err');
      st = sh.prog ? 0 : 2;
    }
    sh.emit({ type: 'make', status: st, goals: list, ran: mk.ran, dry });
    return { st };
  }
}

function matchPattern(pat, t) {
  const k = pat.indexOf('%');
  if (k < 0) return pat === t ? '' : null;
  const pre = pat.slice(0, k), suf = pat.slice(k + 1);
  if (t.length < pre.length + suf.length || !t.startsWith(pre) || !t.endsWith(suf)) return null;
  return t.slice(pre.length, t.length - suf.length);
}
function patsubst(a, b, w) {
  const st = matchPattern(a, w);
  if (st === null) return w;
  return b.includes('%') ? b.replace('%', st) : b;
}

UI.Make = Make;

})(typeof globalThis !== 'undefined' ? globalThis : this);
