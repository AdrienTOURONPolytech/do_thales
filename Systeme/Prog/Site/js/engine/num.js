/* Révisions Systèmes : représentation des données. Conversions exactes, corrections détaillées (texte enrichi, voir UI.md),
   énoncés tout faits ou tirés au hasard, et vérification d'une réponse avec repérage des erreurs classiques.
   Les étapes sont celles du corrigé du TD. */
(function (G) {
'use strict';
const N = G.NUM = {};

/* ---------- outils ---------- */
const bin = N.bin = (n, w) => n.toString(2).padStart(w || 1, '0');
const inv = N.inv = (b) => b.replace(/[01]/g, (c) => (c === '0' ? '1' : '0'));
const inc = N.inc = (b) => bin((parseInt(b, 2) + 1) % 2 ** b.length, b.length); // + 1, sans changer le nombre de bits
const fr = N.fr = (x) => String(x).replace('.', ',').replace(/^-/, '−');
const uns = (b) => parseInt(b, 2);
const sig = N.fromTc = (b) => uns(b) - (b[0] === '1' ? 2 ** b.length : 0); // complément à deux → entier
N.tc = (n, w) => bin(n < 0 ? n + 2 ** w : n, w);
// le binaire signé obtenu par la méthode du TD : valeur absolue, bit de signe 0, inversion, + 1
const tdNeg = N.tdNeg = (n) => (n >= 0 ? '0' + bin(n) : inc(inv('0' + bin(-n))));
const grp = N.grp = (b, k) => b.replace(new RegExp(`\\B(?=(?:.{${k || 4}})+$)`, 'g'), ' ');
const p2 = (k, b) => `${b || 2}^{${fr(k)}}`;
const list = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1]);
// m × 2^e écrit exactement en décimal (m : grand entier)
const dy = N.dy = (m, e) => {
  const neg = m < 0n; if (neg) m = -m;
  if (e >= 0) return (neg ? '−' : '') + (m << BigInt(e));
  const k = -e, s = String(m * 5n ** BigInt(k)).padStart(k + 1, '0'), f = s.slice(-k).replace(/0+$/, '');
  return (neg ? '−' : '') + s.slice(0, -k) + (f ? ',' + f : '');
};
/* flottant simple précision : [signe, exposant, mantisse] en chaînes de bits */
const f32 = N.f32 = (x) => { const d = new DataView(new ArrayBuffer(4)); d.setFloat32(0, x); const b = bin(d.getUint32(0), 32); return [b[0], b.slice(1, 9), b.slice(9)]; };
const f32val = N.f32val = ([s, e, m]) => {
  const E = uns(e), neg = s === '1';
  if (E === 255) return /1/.test(m) ? 'NaN' : (neg ? '−' : '+') + '∞';
  const M = BigInt('0b' + (E ? '1' : '0') + m);
  return M === 0n ? (neg ? '−0' : '0') : dy(neg ? -M : M, (E || 1) - 150);
};
const num = N.num = (s) => { s = String(s).trim().replace(/\s/g, '').replace(/[−–]/g, '-').replace(',', '.'); return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN; };
const asBits = (t) => t.join(' ');

/* ---------- étapes détaillées ---------- */
const st = N.st = {};
const table = (head, rows) => `| ${head.join(' | ')} |\n| ${head.map(() => '---').join(' | ')} |\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`;
const HEX = '0123456789ABCDEF';
st.div = (n, b) => {
  b = b || 2;
  const rows = []; let x = n;
  do { const r = x % b, q = (x - r) / b; rows.push([`${x} ÷ ${b}`, q, `**${b === 16 ? HEX[r] : r}**` + (r > 9 ? ` (${r})` : '')]); x = q; } while (x);
  return `On divise par ${b} jusqu'à obtenir 0, en gardant les restes :\n\n${table(['Division', 'Quotient', 'Reste'], rows)}\nOn lit les restes **de bas en haut** : \`${n.toString(b).toUpperCase()}\`.`;
};
const powers = (b) => [...b].map((c, i) => (c === '1' ? b.length - 1 - i : -1)).filter((x) => x >= 0);
const sumP = (b) => { const p = powers(b); return p.length ? (p.length > 1 ? `${p.map((k) => p2(k)).join(' + ')} = ${p.map((k) => 2 ** k).join(' + ')}` : p2(p[0])) + ` = **${uns(b)}**` : '**0**'; };
st.weights = (b) => `Chaque bit a un poids, une puissance de 2 : le bit tout à droite vaut ${p2(0)}, le suivant ${p2(1)}, et ainsi de suite vers la gauche. On additionne les poids des bits à 1 :\n\n\`${b}\` = ${sumP(b)}.`;
st.neg = (n) => {
  const a = -n, p = '0' + bin(a), c1 = inv(p);
  return `1. La valeur absolue en binaire : ${a} = \`${bin(a)}\`. On ajoute le bit de signe 0 devant : \`${p}\`.\n2. Complément à un (on inverse tous les bits) : \`${c1}\`.\n3. Complément à deux (on ajoute 1) : \`${inc(c1)}\`.\n\nDonc ${fr(n)} s'écrit \`${tdNeg(n)}\` sur ${p.length} bits. Sur plus de bits, on recopie le bit de signe à gauche : \`1${tdNeg(n)}\` vaut aussi ${fr(n)}.`;
};
st.unneg = (b) => {
  if (b[0] === '0') return `Le premier bit est 0 : le nombre est **positif**, il se lit comme un binaire non signé.\n\n\`${b}\` = ${sumP(b)}.`;
  const m1 = bin(uns(b) - 1, b.length), i = inv(m1);
  return `Le premier bit est 1 : le nombre est **négatif**. On défait les étapes dans l'autre sens :\n\n1. On enlève 1 (complément à deux) : \`${b}\` → \`${m1}\`.\n2. On inverse tous les bits (complément à un) : \`${i}\`.\n3. On lit la valeur : ${sumP(i)}.\n4. On remet le signe : **${fr(sig(b))}**.\n\nVérification rapide : le premier bit pèse −${p2(b.length - 1)} = −${2 ** (b.length - 1)}, et les autres comptent normalement : −${2 ** (b.length - 1)} + ${uns(b.slice(1))} = ${fr(sig(b))}.`;
};
// addition posée : les deux nombres étendus à la même taille ; renvoie le bloc de texte et le résultat
const posed = N.posed = (a, b, notes) => {
  const w = a.length; let c = 0, r = '';
  const cs = new Array(w + 1).fill(0);
  for (let i = w - 1; i >= 0; i--) { const s = +a[i] + +b[i] + c; r = (s & 1) + r; c = s >> 1; cs[i] = c; }
  const car = cs.slice(1, w + 1).map((x) => (x ? '1' : ' ')).join(' ').replace(/ +$/, '');
  const sp = (s) => [...s].join(' ');
  notes = notes || [];
  return { r, out: c, text: '```text\n' + (car.trim() ? `  ${car.padEnd(2 * w - 1)}   retenues\n` : '') + `  ${sp(a)}${notes[0] ? '   ' + notes[0] : ''}\n+ ${sp(b)}${notes[1] ? '   ' + notes[1] : ''}\n${'-'.repeat(2 * w + 1)}\n  ${sp(r)}${notes[2] ? '   ' + notes[2] : ''}\n\`\`\`\n` };
};
st.sadd = (a, b) => {
  const w = Math.max(a.length, b.length) + 1, ext = (x) => x[0].repeat(w - x.length) + x, A = ext(a), B = ext(b), v = sig(a) + sig(b);
  const p = posed(A, B, [`(${fr(sig(a))})`, `(${fr(sig(b))})`, `(${fr(v)})`]);
  return `1. Il faut le **même nombre de bits**. On recopie le bit de signe à gauche, et on garde un bit de plus que le plus long, pour que le résultat ait la place : \`${a}\` → \`${A}\` et \`${b}\` → \`${B}\`.\n2. On additionne colonne par colonne, de droite à gauche (1 + 1 = 10 : on pose 0 et on retient 1) :\n\n${p.text}\n${p.out ? 'Une dernière retenue sort à gauche : on l\'ignore, puisqu\'on travaille sur ' + w + ' bits.\n\n' : ''}3. Vérification : \`${p.r}\` commence par ${p.r[0]}, il est ${p.r[0] === '1' ? 'négatif' : 'positif'} et vaut **${fr(v)}**. C'est bien ${fr(sig(a))} ${sig(b) < 0 ? '− ' + -sig(b) : '+ ' + sig(b)}.`;
};
/* partie fractionnaire : multiplications successives par 2, en décimal exact. digits : les chiffres après la virgule */
const fracSteps = N.frac = (digits, max) => {
  const den = 10n ** BigInt(digits.length); let n = BigInt(digits || '0');
  const rows = [], seen = new Map(); let bits = '', loop = -1;
  const w = (x) => fr((x / den) + '.' + String(x % den).padStart(digits.length, '0')).replace(/0+$/, '').replace(/,$/, '');
  while (n > 0n && rows.length < (max || 30)) {
    const k = String(n); if (seen.has(k)) { loop = seen.get(k); break; }
    seen.set(k, rows.length);
    const t = n * 2n, b = t >= den ? 1 : 0;
    rows.push([w(n), w(t), b]); bits += b; n = t - (b ? den : 0n);
  }
  return { rows, bits, loop, more: n > 0n && loop < 0 };
};
st.frac = (digits) => {
  const f = fracSteps(digits);
  return `On multiplie la partie après la virgule par 2, encore et encore. À chaque fois, le chiffre **devant** la virgule est le bit suivant, et on continue avec ce qui reste :\n\n${table(['Multiplication', 'Résultat', 'Bit'], f.rows.map((r) => [`${r[0]} × 2`, r[1], `**${r[2]}**`]))}\nOn lit les bits **de haut en bas** : \`0,${f.bits}${f.loop >= 0 ? '…' : ''}\`.` + (f.loop >= 0 ? `\n\n> [!attention] Ça boucle\n> On retombe sur ${f.rows[f.loop][0]} : les bits \`${f.bits.slice(f.loop)}\` se répètent à l'infini. Ce nombre n'a pas d'écriture exacte en binaire : on ne pourra en stocker qu'une valeur approchée.` : f.more ? '\n\nLe calcul continue : on ne garde que les bits utiles.' : '');
};
const bfVal = N.bfVal = (s) => { const [i, f = ''] = s.split(','); return dy(BigInt('0b' + (i + f || '0')), -f.length); };
st.bfrac = (s) => {
  const [i, f = ''] = s.split(','), pi = powers(i), pf = [...f].map((c, k) => (c === '1' ? -(k + 1) : 0)).filter((x) => x);
  const all = pi.concat(pf);
  return `Devant la virgule, les poids sont ${p2(0)}, ${p2(1)}, ${p2(2)} et ainsi de suite vers la gauche. Derrière, ils continuent vers la droite avec des puissances négatives : ${p2(-1)} = 0,5, ${p2(-2)} = 0,25, ${p2(-3)} = 0,125.\n\n\`${s}\` = ${all.map((k) => p2(k)).join(' + ')} = ${all.map((k) => (k >= 0 ? 2 ** k : dy(1n, k))).join(' + ')} = **${bfVal(s)}**.`;
};
// met « ip,fp » (bits) sous la forme 1,m × 2^e
const norm = N.normalize = (ip, fp) => { const all = ip + fp, k = all.indexOf('1'); return { e: ip.length - 1 - k, m: all.slice(k + 1) }; };
st.enc = (s) => {
  const neg = /^[-−]/.test(s), [ip, fp = ''] = s.replace(/^[-−]/, '').split(','), I = parseInt(ip, 10), f = fracSteps(fp, 40), [S, E, M] = f32(num(s));
  let fb = f.bits; if (f.loop >= 0) while (fb.length < 60) fb += f.bits.slice(f.loop);
  const nb = norm(bin(I), fb), inf = f.loop >= 0 || nb.m.replace(/0+$/, '').length > 23, shown = inf ? nb.m.slice(0, 26) + '…' : nb.m.replace(/0+$/, '') || '0';
  let t = `1. **Signe** : le nombre est ${neg ? 'négatif, bit 1' : 'positif, bit 0'}.\n2. **Partie entière** : ${I} = \`${bin(I)}\`.\n`;
  t += fp ? `3. **Partie après la virgule**, en multipliant par 2 : ${f.rows.slice(0, 8).map((r) => `${r[0]} × 2 = ${r[1]} → **${r[2]}**`).join(' ; ')}${f.rows.length > 8 ? ' ; et ainsi de suite' : ''}${f.loop >= 0 ? ` ; puis ça recommence à ${f.rows[f.loop][0]}, sans fin` : ''}. Donc ${fr(s.replace(/^[-−]/, ''))} = \`${bin(I)},${inf ? fb.slice(0, 16) + '…' : f.bits}\`.\n` : '3. Pas de partie après la virgule.\n';
  t += `4. **On normalise** (un seul 1 devant la virgule) : \`1,${shown}\` × ${p2(nb.e)}.\n5. **Exposant biaisé** : ${fr(nb.e)} + 127 = ${nb.e + 127} = \`${E}\`.\n6. **Mantisse** : les bits après la virgule, sans le 1 de devant, sur 23 bits${inf ? '. Il y en a trop : on arrondit au plus proche' + (nb.m[23] === '1' ? ' (le 24e bit est un 1, donc on arrondit au-dessus)' : ' (le 24e bit est un 0, donc on coupe)') : ', complétés par des 0 à droite'} : \`${M}\`.\n\nRésultat : \`${S} ${E} ${M}\`.`;
  if (inf) t += `\n\nLa valeur réellement stockée est ${f32val([S, E, M])}, et pas exactement ${fr(s)}.`;
  return t;
};
st.dec = (b) => {
  const [s, e, m] = b, E = uns(e), k = E - 127, mt = m.replace(/0+$/, '');
  let ip, fp; if (k >= 0) { const all = '1' + m.padEnd(k, '0'); ip = all.slice(0, k + 1); fp = all.slice(k + 1).replace(/0+$/, ''); } else { ip = '0'; fp = '0'.repeat(-k - 1) + '1' + mt; }
  const pi = powers(ip), pf = [...fp].map((c, i) => (c === '1' ? -(i + 1) : 0)).filter((x) => x), all = pi.concat(pf);
  return `1. **Signe** : ${s}, donc ${s === '1' ? 'négatif' : 'positif'}.\n2. **Exposant** : \`${e}\` = ${E}. On enlève le biais : ${E} − 127 = **${fr(k)}**.\n3. **Mantisse** : on remet le « 1, » caché devant : \`1,${mt || '0'}\` × ${p2(k)}.\n4. **On décale la virgule** de ${Math.abs(k)} rang${Math.abs(k) > 1 ? 's' : ''} vers la ${k >= 0 ? 'droite' : 'gauche'} : \`${ip}${fp ? ',' + fp : ''}\`.\n5. **On lit la valeur** : ${all.map((x) => p2(x)).join(' + ')} = **${f32val(b).replace(/^−/, '')}**.${s === '1' ? `\n6. Avec le signe : **${f32val(b)}**.` : ''}`;
};
N.fsum = (A, B) => f32(Number(num(f32val(A))) + Number(num(f32val(B))));
st.fadd = (A, B) => {
  const ea = uns(A[1]) - 127, eb = uns(B[1]) - 127, e = Math.max(ea, eb), d = Math.abs(ea - eb), R = N.fsum(A, B), er = uns(R[1]) - 127;
  const tr = (m) => m.replace(/0+$/, '');
  // le plus petit est décalé ; on garde 23 bits après la virgule
  const L = Math.max(1, Math.min(23, Math.max(tr(A[2]).length + (ea < eb ? d : 0), tr(B[2]).length + (eb < ea ? d : 0))));
  const al = (X, ex) => ('1' + X[2]).padStart(24 + (e - ex), '0').slice(0, L + 1), cut = (X, ex) => /1/.test(('1' + X[2]).padStart(24 + (e - ex), '0').slice(L + 1));
  const a = al(A, ea), b = al(B, eb), v = (x) => x[0] + ',' + (x.slice(1) || '0'), p = posed('0' + a, '0' + b), sum = p.r.replace(/^0/, ''), sv = sum.slice(0, sum.length - L) + ',' + sum.slice(sum.length - L);
  // addition posée avec la virgule
  const w = Math.max(v(a).length, sv.length), lo = ea < eb ? 'premier' : 'second';
  const block = '```text\n  ' + v(a).padStart(w) + '\n+ ' + v(b).padStart(w) + '\n' + '-'.repeat(w + 2) + '\n  ' + sv.padStart(w) + '\n```\n';
  return `1. **Exposants sans le biais** : \`${A[1]}\` = ${ea + 127}, donc ${ea + 127} − 127 = ${fr(ea)} ; \`${B[1]}\` = ${eb + 127}, donc ${eb + 127} − 127 = ${fr(eb)}.\n2. **Mantisses avec le 1 caché** : \`1,${tr(A[2]) || '0'}\` × ${p2(ea)} et \`1,${tr(B[2]) || '0'}\` × ${p2(eb)}.\n` +
    (d ? `3. **Même exposant pour les deux** : on ramène le plus petit à ${p2(e)}. Le ${lo} est décalé de ${d} rang${d > 1 ? 's' : ''} vers la droite : \`${v(ea < eb ? a : b)}\` × ${p2(e)}.${cut(A, ea) || cut(B, eb) ? ` Les ${d} derniers bits sortent des 23 bits de mantisse : ils sont perdus.` : ''}\n` : '3. Les exposants sont déjà égaux : rien à décaler.\n') +
    `4. **On additionne les mantisses** :\n\n${block}\n` +
    (er !== e ? `5. Le résultat n'est plus de la forme « 1,… » : on décale la virgule de ${er - e} rang vers la gauche, et l'exposant augmente de ${er - e} : ${p2(er)}.\n` : `5. Le résultat est bien de la forme « 1,… » : l'exposant reste ${fr(e)}.\n`) +
    `6. **On recompose** : exposant ${fr(er)} + 127 = ${er + 127} = \`${R[1]}\`, mantisse sur 23 bits.\n\nRésultat : \`${asBits(R)}\`. Vérification : ${f32val(A)} + ${f32val(B)} ${N.f32val(R) === dySum(A, B) ? '=' : '≈'} ${f32val(R)}.`;
};
const mant = (X) => [BigInt('0b1' + X[2]) * (X[0] === '1' ? -1n : 1n), uns(X[1]) - 150];
const dySum = (A, B) => { const [a, i] = mant(A), [b, j] = mant(B), k = Math.min(i, j); return dy((a << BigInt(i - k)) + (b << BigInt(j - k)), k); };
const nib = (c) => bin(parseInt(c, 16), 4);
st.hexbin = (x) => `Chaque chiffre hexadécimal vaut exactement **4 bits** : ${[...x].map((c) => `${c}${/[A-F]/.test(c) ? ` (${parseInt(c, 16)})` : ''} = \`${nib(c)}\``).join(', ')}.\n\nOn met les groupes bout à bout : \`${[...x].map(nib).join(' ')}\`.`;
const pad4 = (b) => b.padStart(Math.ceil(b.length / 4) * 4, '0');
st.binhex = (b) => { const g = pad4(b).match(/.{4}/g); return `On découpe en groupes de 4 bits **en partant de la droite**${b.length % 4 ? ' (on complète à gauche avec des 0)' : ''} : \`${g.join(' ')}\`.\n\n${g.map((x) => `\`${x}\` = ${uns(x)}${uns(x) > 9 ? ` = **${HEX[uns(x)]}**` : ''}`).join(', ')}. Donc \`${g.map((x) => HEX[uns(x)]).join('')}\`.`; };
st.hexdec = (x) => { const c = [...x], k = c.length - 1; return `Comme en binaire, mais avec des puissances de 16${/[A-F]/.test(x) ? ` (${list([...new Set(c.filter((d) => /[A-F]/.test(d)))].map((d) => `${d} = ${parseInt(d, 16)}`))})` : ''} :\n\n\`${x}\` = ${c.map((d, i) => `${parseInt(d, 16)} × ${p2(k - i, 16)}`).join(' + ')} = ${c.map((d, i) => parseInt(d, 16) * 16 ** (k - i)).join(' + ')} = **${parseInt(x, 16)}**.`; };
st.dechex = (n) => `${st.div(n, 16)}\n\nAutre façon : passer par le binaire. ${n} = \`${pad4(bin(n)).match(/.{4}/g).join(' ')}\`, et chaque groupe de 4 bits donne un chiffre.`;
st.ascii = (t) => table(['Caractère', 'Code', 'Binaire'], [...t].map((c) => [c === ' ' ? 'espace' : c, c.charCodeAt(0), '`' + bin(c.charCodeAt(0), 8) + '`']));
/* UTF-8 */
const u8 = N.u8 = (s) => [...new TextEncoder().encode(s)];
const LEAD = ['0', '110', '1110', '11110'];
const u8n = (b) => (b < 128 ? 1 : b < 192 ? 0 : b < 224 ? 2 : b < 240 ? 3 : 4);
const cpHex = (cp) => 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
st.u8enc = (ch) => {
  const cp = ch.codePointAt(0), by = u8(ch), k = by.length;
  if (k === 1) return `${cp} est plus petit que 128 : c'est un caractère ASCII, **un seul octet** : \`${bin(cp, 8)}\`.`;
  const free = k === 2 ? 11 : k === 3 ? 16 : 21, b = bin(cp, free), parts = by.map((x, i) => bin(x, 8).slice(i ? 2 : LEAD[k - 1].length));
  return `Le numéro du caractère est ${cp} (${cpHex(cp)}). ${cp} est ${k === 2 ? 'entre 128 et 2047' : k === 3 ? 'entre 2048 et 65 535' : 'au-dessus de 65 535'} : il faut **${k} octets**, de la forme \`${LEAD[k - 1]}${'x'.repeat(8 - LEAD[k - 1].length)}${' 10xxxxxx'.repeat(k - 1)}\`, soit ${free} bits à remplir.\n\n1. ${cp} sur ${free} bits : \`${b}\`.\n2. On le découpe dans les cases libres : \`${parts.join(' ')}\`.\n3. On ajoute les débuts fixes : \`${by.map((x) => bin(x, 8)).join(' ')}\`, soit \`${by.map((x) => x.toString(16).toUpperCase()).join(' ')}\` en hexadécimal.`;
};
st.u8dec = (by) => {
  const k = by.length, ch = new TextDecoder().decode(Uint8Array.from(by)), cp = ch.codePointAt(0), b = by.map((x) => bin(x, 8));
  return `1. Le premier octet commence par \`${LEAD[k - 1]}\` : le caractère occupe **${k} octet${k > 1 ? 's' : ''}**.${k > 2 ? ' Les suivants commencent bien par `10`.' : k > 1 ? ' Le suivant commence bien par `10`.' : ''}\n2. On garde les autres bits : \`${b.map((x, i) => x.slice(i ? 2 : LEAD[k - 1].length)).join(' ')}\`.\n3. Mis bout à bout : \`${b.map((x, i) => x.slice(i ? 2 : LEAD[k - 1].length)).join('').replace(/^0+/, '')}\` = **${cp}** (${cpHex(cp)}), le caractère « ${ch} ».`;
};
const OPS = {
  '&': ['ET', 'le bit vaut 1 seulement si **les deux** bits valent 1', (a, b) => a & b],
  '|': ['OU', 'le bit vaut 1 si **au moins un** des deux bits vaut 1', (a, b) => a | b],
  '^': ['OU exclusif', 'le bit vaut 1 si les deux bits sont **différents**', (a, b) => a ^ b]
};
st.op = (o, a, b) => { const r = bin(OPS[o][2](uns(a), uns(b)), a.length), s = (x) => [...x].join(' '); return `\`${o}\` est le ${OPS[o][0]}, bit par bit : ${OPS[o][1]}.\n\n\`\`\`text\n  ${s(a)}\n${o} ${s(b)}\n${'-'.repeat(2 * a.length + 1)}\n  ${s(r)}\n\`\`\``; };

/* ---------- énoncés : {ask, kind, ans, show, steps, …} ---------- */
const it = N.item = {};
it.dec2bin = (n) => ({ ask: `${n} en binaire`, kind: 'bin', ans: bin(n), steps: st.div(n), slip: (v) => (v === [...bin(n)].reverse().join('') ? 'Tu as lu les restes de haut en bas : il faut les lire **de bas en haut**.' : `\`${v}\` vaut ${uns(v)}.`) });
it.bin2dec = (b) => ({ ask: `\`${b}\` (non signé) en décimal`, kind: 'dec', ans: uns(b), steps: st.weights(b), slip: (v) => (b[0] === '1' && v === sig(b) ? 'Tu l\'as lu comme un nombre signé : ici, il est **non signé**.' : v === uns([...b].reverse().join('')) ? 'Les poids se comptent **de droite à gauche** : le bit de droite vaut 1.' : `Relis les poids des bits à 1 : ${list(powers(b).map((k) => p2(k)))}.`) });
it.neg2bin = (n) => ({ ask: `${fr(n)} en binaire signé`, kind: 'sbin', ans: n, show: tdNeg(n), steps: st.neg(n), slip: (v) => {
  const a = -n, x = v.replace(/^1+(?=1)/, '');
  if (sig(v) === n - 1) return 'C\'est le **complément à un** : tu as bien inversé les bits, il reste à **ajouter 1**.';
  if (sig(v) === a || (v[0] === '1' && uns(v) === a)) return `C'est ${a}, sans le signe. Il faut le bit de signe 0, puis inverser, puis ajouter 1.`;
  if (v === '1' + bin(a) || x === '1' + bin(a)) return 'Mettre un 1 devant la valeur absolue ne suffit pas : ce n\'est pas du complément à deux. Il faut inverser tous les bits, puis ajouter 1.';
  if (sig(v) === n + 1) return 'Presque : tu as un de trop. Reprends l\'addition du 1.';
  if ('1' + v === tdNeg(n)) return 'Il manque le bit de signe : ajoute un 0 devant **avant** d\'inverser.';
  return `En binaire signé, \`${v}\` vaut ${fr(sig(v))}.`;
} });
it.sbin2dec = (b) => ({ ask: `\`${b}\` (signé) en décimal`, kind: 'dec', ans: sig(b), steps: st.unneg(b), slip: (v) => {
  const n = sig(b);
  if (b[0] === '1') {
    if (v === uns(b)) return 'Tu l\'as lu comme un nombre non signé. Il commence par 1 : il est **négatif**.';
    if (v === -n) return 'La valeur est bonne, mais il manque le signe : il commence par 1, il est **négatif**.';
    if (v === n + 1) return 'Tu as inversé les bits, mais oublié d\'enlever 1 avant (ou d\'ajouter 1 après).';
    if (v === n - 1) return 'Tu as un de trop : on enlève 1 **une seule fois**, puis on inverse.';
    if (v === -uns(b.slice(1))) return 'Le premier bit n\'est pas juste un signe moins : en complément à deux, il faut enlever 1 puis inverser tous les bits.';
  } else if (v < 0) return 'Le premier bit est 0 : le nombre est **positif**, il se lit normalement.';
  return 'Regarde d\'abord le bit de signe (le premier), puis suis les étapes.';
} });
it.sext = (b, w) => ({ ask: `\`${b}\` (signé) sur ${w} bits`, kind: 'bin', bits: w, ans: b[0].repeat(w - b.length) + b, steps: `On recopie le **bit de signe** (${b[0]}) à gauche autant de fois qu'il faut : \`${b[0].repeat(w - b.length) + b}\`. La valeur ne change pas : ${fr(sig(b))}.`, slip: (v) => (b[0] === '1' && v === b.padStart(w, '0') ? `Tu as complété avec des 0 : \`${v}\` est positif et vaut ${sig(v)}. Il faut recopier le bit de signe.` : 'On recopie le bit de signe à gauche, sans toucher aux autres bits.') });
it.sadd = (a, b) => ({ ask: `\`${a}\` + \`${b}\` (signés), en binaire`, kind: 'sbin', ans: sig(a) + sig(b), show: N.tc(sig(a) + sig(b), Math.max(a.length, b.length) + 1), steps: st.sadd(a, b), slip: (v) => {
  const s = sig(a) + sig(b);
  if (a.length !== b.length && uns(v) === uns(a) + uns(b) && sig(v) !== s) return 'Les deux nombres n\'ont pas le même nombre de bits : recopie le bit de signe du plus court **avant** d\'additionner.';
  if (sig('0' + v) === s || sig('1' + v) === s) return `Sur ${v.length} bits, \`${v}\` vaut ${fr(sig(v))} : il manque un bit à gauche, le résultat n'a pas la place.`;
  return `\`${v}\` vaut ${fr(sig(v))} en binaire signé. Reprends les retenues.`;
} });
it.saddDec = (a, b) => ({ ask: 'Le même résultat, en décimal', kind: 'dec', ans: sig(a) + sig(b), steps: `\`${a}\` = ${fr(sig(a))} et \`${b}\` = ${fr(sig(b))} : la somme vaut **${fr(sig(a) + sig(b))}**.`, slip: () => 'Convertis d\'abord les deux nombres, chacun avec son signe.' });
it.bfrac2dec = (s) => ({ ask: `\`${s}\` en décimal`, kind: 'dec', ans: num(bfVal(s)), show: bfVal(s), steps: st.bfrac(s), slip: () => 'Après la virgule, les poids sont 0,5, puis 0,25, puis 0,125 (on divise par 2 à chaque fois).' });
it.dec2bfrac = (s) => { const [i, f = ''] = s.split(','), a = bin(+i) + (f ? ',' + fracSteps(f).bits : ''); return { ask: `${s} en binaire (virgule fixe)`, kind: 'bfrac', ans: a, steps: `Partie entière : ${i} = \`${bin(+i)}\`.\n\n${st.frac(f)}\n\nDonc ${s} = \`${a}\`.`, slip: (v) => { const w = v.split(','); return w[0] === bin(+i) && w[1] === [...a.split(',')[1]].reverse().join('') ? 'Après la virgule, les bits se lisent **de haut en bas** (c\'est l\'inverse des divisions).' : `\`${v}\` vaut ${bfVal(v)}.`; } }; };
it.enc = (s) => ({ ask: `${fr(s)} en IEEE 754 simple précision`, kind: 'ieee', ans: f32(num(s)), steps: st.enc(s) });
it.decf = (b) => ({ ask: `\`${asBits(b)}\` en décimal`, kind: 'dec', ans: num(f32val(b)), show: f32val(b), tol: 0.001, steps: st.dec(b), slip: (v) => { const x = num(f32val(b)); return v === -x ? 'Attention au bit de signe (le tout premier).' : Math.abs(v - (x / 2 ** (uns(b[1]) - 127) - Math.sign(x)) * 2 ** (uns(b[1]) - 127)) < 1e-6 * Math.abs(x) ? 'Tu as oublié le **1 caché** : la mantisse est « 1, » suivi des 23 bits.' : 'Reprends dans l\'ordre : exposant moins 127, « 1, » devant la mantisse, puis décale la virgule.'; } });
it.fadd = (A, B) => ({ ask: `\`${asBits(A)}\` + \`${asBits(B)}\``, kind: 'ieee', ans: N.fsum(A, B), steps: st.fadd(A, B) });
it.hex2bin = (x) => ({ ask: `\`${x}\` (hexadécimal) en binaire`, kind: 'bin', ans: [...x].map(nib).join('').replace(/^0+(?=.)/, ''), show: [...x].map(nib).join(' '), steps: st.hexbin(x), slip: () => 'Un chiffre hexadécimal = 4 bits, toujours : 3 s\'écrit `0011`, pas `11`.' });
it.bin2hex = (b) => ({ ask: `\`${b}\` en hexadécimal`, kind: 'hex', ans: uns(b).toString(16).toUpperCase(), steps: st.binhex(b), slip: (v) => (b.length % 4 && v === (b.padEnd(Math.ceil(b.length / 4) * 4, '0').match(/.{4}/g).map((g) => HEX[uns(g)]).join('')) ? 'Les groupes de 4 se font **en partant de la droite** : on complète avec des 0 à gauche.' : `\`${v}\` vaut ${parseInt(v, 16)}, alors que \`${b}\` vaut ${uns(b)}.`) });
it.hex2dec = (x) => ({ ask: `\`${x}\` (hexadécimal) en décimal`, kind: 'dec', ans: parseInt(x, 16), steps: st.hexdec(x), slip: () => 'Chaque chiffre est multiplié par une puissance de 16 : 1, 16, 256, 4096, de droite à gauche.' });
it.dec2hex = (n) => ({ ask: `${n} en hexadécimal`, kind: 'hex', ans: n.toString(16).toUpperCase(), steps: st.dechex(n), slip: (v) => (v === [...n.toString(16).toUpperCase()].reverse().join('') ? 'Les restes se lisent **de bas en haut**.' : `\`${v}\` vaut ${parseInt(v, 16)}.`) });
it.txt2dec = (t) => ({ ask: `« ${t} » : les codes ASCII en décimal`, kind: 'ints', ans: [...t].map((c) => c.charCodeAt(0)), steps: `On cherche chaque lettre dans la table ASCII :\n\n${st.ascii(t)}`, slip: () => 'Repères : `A` = 65, `a` = 97, `0` = 48. Les lettres se suivent.' });
it.txt2bin = (t) => ({ ask: `« ${t} » en binaire, un octet par caractère`, kind: 'bytes', ans: [...t].map((c) => bin(c.charCodeAt(0), 8)), steps: `Code ASCII de chaque caractère, puis binaire sur 8 bits :\n\n${st.ascii(t)}`, slip: () => 'Un octet = 8 bits par caractère, avec un 0 devant pour l\'ASCII. Repères : `A` = 65, `a` = 97.' });
it.bin2txt = (t) => ({ ask: `\`${[...t].map((c) => bin(c.charCodeAt(0), 8)).join(' ')}\` en texte (ASCII)`, kind: 'text', ans: t, steps: `Chaque octet donne un nombre, puis un caractère :\n\n${st.ascii(t)}`, slip: (v) => (v.toLowerCase() === t.toLowerCase() ? 'Attention aux majuscules : `A` = 65, `a` = 97.' : 'Convertis chaque octet en décimal, puis cherche-le dans la table (`A` = 65, `a` = 97).') });
it.u8enc = (c) => ({ ask: `« ${c} » (numéro ${c.codePointAt(0)}) en UTF-8, en binaire`, kind: 'bytes', ans: u8(c).map((x) => bin(x, 8)), steps: st.u8enc(c), slip: () => 'Choisis d\'abord le nombre d\'octets, puis remplis les cases libres de droite à gauche : `110xxxxx 10xxxxxx` pour 2 octets.' });
it.u8dec = (c) => ({ ask: `\`${u8(c).map((x) => bin(x, 8)).join(' ')}\` : quel est le numéro Unicode du caractère (en décimal) ?`, kind: 'dec', ans: c.codePointAt(0), steps: st.u8dec(u8(c)), slip: () => 'Enlève les débuts fixes (`110` ou `1110` au premier octet, `10` aux suivants), puis lis les bits restants.' });
it.u8count = (s) => ({ ask: `\`${u8(s).map((x) => bin(x, 8)).join(' ')}\` : combien de caractères en UTF-8 ?`, kind: 'dec', ans: [...s].length, steps: `On compte les octets qui **commencent** un caractère, c'est-à-dire ceux qui ne commencent pas par \`10\` :\n\n${table(['Octet', 'Rôle'], u8(s).map((x) => ['`' + bin(x, 8) + '`', u8n(x) ? `début d'un caractère de ${u8n(x)} octet${u8n(x) > 1 ? 's' : ''}` : 'suite']))}\nCela fait **${[...s].length}** caractère${[...s].length > 1 ? 's' : ''} : « ${s} ».`, slip: (v) => (v === u8(s).length ? 'Tu as compté les octets. Un octet qui commence par `10` est la **suite** du précédent, pas un nouveau caractère.' : 'Compte les octets qui ne commencent pas par `10`.') });
it.op = (o, a, b) => ({ ask: `\`${a} ${o} ${b}\``, kind: 'bin', bits: a.length, ans: bin(OPS[o][2](uns(a), uns(b)), a.length), steps: st.op(o, a, b), slip: (v) => { const k = Object.keys(OPS).find((x) => x !== o && v === bin(OPS[x][2](uns(a), uns(b)), a.length)); return k ? `Ça, c'est le résultat de \`${k}\` (${OPS[k][0]}). \`${o}\` : ${OPS[o][1]}.` : `Compare bit par bit : ${OPS[o][1]}.`; } });
it.not = (a) => ({ ask: `\`~${a}\` (sur ${a.length} bits)`, kind: 'bin', bits: a.length, ans: inv(a), steps: `\`~\` inverse chaque bit : \`${a}\` → \`${inv(a)}\`.`, slip: () => '`~` inverse **chaque** bit : 0 devient 1, 1 devient 0, sans rien ajouter.' });
it.shl = (a, k) => ({ ask: `\`${a} << ${k}\` (sur ${a.length} bits)`, kind: 'bin', bits: a.length, ans: (a + '0'.repeat(k)).slice(-a.length), steps: `On décale tous les bits de ${k} rang${k > 1 ? 's' : ''} vers la **gauche** : ${k > 1 ? `${k} zéros entrent` : 'un zéro entre'} à droite, et les bits qui débordent à gauche sont perdus. \`${a}\` → \`${(a + '0'.repeat(k)).slice(-a.length)}\`. Tant que rien ne déborde, décaler de ${k} revient à multiplier par ${2 ** k}.`, slip: (v) => (v === ('0'.repeat(k) + a).slice(0, a.length) ? 'Tu as décalé vers la droite : `<<` décale vers la **gauche**.' : 'Les bits partent vers la gauche, des 0 entrent à droite, et le nombre de bits ne change pas.') });
it.shr = (a, k) => ({ ask: `\`${a} >> ${k}\` (non signé, sur ${a.length} bits)`, kind: 'bin', bits: a.length, ans: ('0'.repeat(k) + a).slice(0, a.length), steps: `On décale tous les bits de ${k} rang${k > 1 ? 's' : ''} vers la **droite** : les ${k > 1 ? k + ' derniers sont perdus' : 'derniers bits sortent'}, des 0 entrent à gauche. \`${a}\` → \`${('0'.repeat(k) + a).slice(0, a.length)}\`. C'est la division entière par ${2 ** k} : ${uns(a)} ÷ ${2 ** k} = ${Math.floor(uns(a) / 2 ** k)}.`, slip: (v) => (v === (a + '0'.repeat(k)).slice(-a.length) ? 'Tu as décalé vers la gauche : `>>` décale vers la **droite**.' : 'Les bits partent vers la droite, des 0 entrent à gauche, et le nombre de bits ne change pas.') });
it.bit = (x, k) => ({ ask: `\`(${x} >> ${k}) & 1\``, kind: 'dec', ans: (x >> k) & 1, steps: `${x} = \`${bin(x)}\`. \`>> ${k}\` enlève les ${k} bits de droite : \`${bin(x >> k)}\`. \`& 1\` ne garde que le dernier bit : **${(x >> k) & 1}**. C'est donc le bit de rang ${k} de ${x} (en comptant à partir de 0, de droite à gauche).`, slip: () => 'Écris le nombre en binaire, enlève les bits de droite, puis regarde le dernier qui reste. Le résultat est 0 ou 1.' });
it.choice = (ask, opts, ans, steps, slip) => ({ ask, kind: 'choice', opts, ans, steps, slip: slip ? () => slip : null });
it.dec = (ask, ans, steps, slip, tol) => ({ ask, kind: 'dec', ans, steps, tol, slip: slip ? () => slip : null });
it.text = (ask, ans, steps, slip) => ({ ask, kind: 'text', ans, steps, slip: slip ? () => slip : null });
it.bin = (ask, ans, steps, bits, slip) => ({ ask, kind: 'bin', ans, steps, bits, slip: slip ? () => slip : null });

/* ---------- énoncés au hasard ---------- */
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = (l) => l[R(0, l.length - 1)];
const rbits = (w) => '1' + Array.from({ length: w - 1 }, () => R(0, 1)).join('');
const WORDS = ['Salut', 'Linux', 'Noyau', 'Octet', 'Hello', 'Tube', 'Mot', 'Bit', 'Code', 'RISC', 'Pile', 'Tas', 'Merci', 'Exam', 'Zero'];
const EXT = [...'éèàçùêîôüñßøåœλπΣΩЖя€…→≤✓♥中語😀🚀'];
const rf = () => { const e = R(1, 5), m = Array.from({ length: R(2, 4) }, () => R(0, 1)).join('') + '1'; return ['0', bin(e + 127, 8), m.padEnd(23, '0')]; };
N.gens = {
  dec2bin: () => it.dec2bin(R(9, 255)), bin2dec: () => it.bin2dec(rbits(R(5, 8))),
  neg2bin: () => it.neg2bin(-R(3, 250)), sbin2dec: () => it.sbin2dec((R(0, 3) ? '1' : '0') + rbits(R(4, 8)).replace(/^1/, () => String(R(0, 1)))),
  sadd: () => { const x = () => { let n = 0; while (Math.abs(n) < 3) n = R(-60, 60); return n; }, a = x(), b = x(); return it.sadd(tdNeg(a), tdNeg(b)); },
  dec2bfrac: () => it.dec2bfrac(`${R(1, 40)},${pick(['5', '25', '75', '125', '375', '625', '875', '0625', '1875', '3125', '4375'])}`),
  bfrac2dec: () => it.bfrac2dec(rbits(R(2, 6)) + ',' + Array.from({ length: R(1, 3) }, () => R(0, 1)).join('') + '1'),
  enc: () => it.enc(`${R(0, 2) ? '' : '−'}${R(1, 200)},${pick(['0', '5', '25', '75', '125', '375', '625', '875'])}`.replace(',0', '')),
  decf: () => { const e = R(-2, 7), m = (Array.from({ length: R(2, 7) }, () => R(0, 1)).join('') + '1').padEnd(23, '0'); return it.decf([R(0, 2) ? '0' : '1', bin(e + 127, 8), m]); },
  fadd: () => it.fadd(rf(), rf()),
  hex2bin: () => it.hex2bin(R(256, 65535).toString(16).toUpperCase()), bin2hex: () => it.bin2hex(rbits(R(7, 16))),
  hex2dec: () => it.hex2dec(R(17, 4095).toString(16).toUpperCase()), dec2hex: () => it.dec2hex(R(17, 1023)),
  bin2txt: () => it.bin2txt(pick(WORDS)), txt2bin: () => it.txt2bin(pick(WORDS.filter((w) => w.length < 5))),
  u8enc: () => it.u8enc(pick(EXT.filter((c) => c.codePointAt(0) < 65536))), u8dec: () => it.u8dec(pick(EXT)),
  u8count: () => it.u8count(Array.from({ length: R(2, 3) }, () => pick(R(0, 1) ? EXT : [...'abcXYZ019'])).join('')),
  op: () => it.op(pick(['&', '|', '^']), rbits(8), rbits(8)), not: () => it.not(rbits(8)),
  shift: () => (R(0, 1) ? it.shl(rbits(8), R(1, 4)) : it.shr(rbits(8), R(1, 4))), bit: () => it.bit(R(20, 200), R(0, 7))
};

/* ---------- vérification d'une réponse ----------
   renvoie {ok, note (réponse acceptée avec une remarque), msg (piste, si c'est faux)} */
const cleanBits = (s) => String(s).trim().replace(/^0b/i, '').replace(/[\s_]/g, '');
N.check = function (x, v) {
  const bad = (msg) => ({ ok: false, msg });
  if (x.kind === 'ieee') return checkIeee(x, v);
  v = String(v == null ? '' : v).trim();
  if (!v) return bad('Pas encore de réponse.');
  const slip = (a) => (x.slip ? x.slip(a) : '');
  switch (x.kind) {
    case 'bin': {
      const b = cleanBits(v);
      if (!/^[01]+$/.test(b)) return bad('Une réponse en binaire ne contient que des 0 et des 1.');
      const same = b.replace(/^0+(?=.)/, '') === x.ans.replace(/^0+(?=.)/, '');
      if (x.bits && b.length !== x.bits) return bad(same ? `La valeur est bonne, mais il faut l'écrire sur ${x.bits} bits (tu en as ${b.length}).` : `Il faut ${x.bits} bits (tu en as ${b.length}). ${slip(b)}`);
      return same ? { ok: true } : bad(slip(b.replace(/^0+(?=.)/, '')) || slip(b));
    }
    case 'sbin': {
      const b = cleanBits(v);
      if (!/^[01]+$/.test(b)) return bad('Une réponse en binaire ne contient que des 0 et des 1.');
      return sig(b) === x.ans && b.length > 1 ? { ok: true, note: b.length !== x.show.length ? `C'est juste. Sur ${x.show.length} bits, on écrirait \`${x.show}\` : on peut toujours recopier le bit de signe à gauche.` : '' } : bad(slip(b));
    }
    case 'bfrac': {
      const n = (s) => { const [i, f = ''] = s.split(','); return (i.replace(/^0+(?=.)/, '') || '0') + ',' + f.replace(/0+$/, ''); };
      const b = cleanBits(v).replace('.', ',');
      if (!/^[01]*(,[01]*)?$/.test(b)) return bad('Une réponse en binaire ne contient que des 0, des 1 et une virgule.');
      return n(b) === n(x.ans) ? { ok: true } : bad(slip(b));
    }
    case 'dec': {
      const n = num(v);
      if (Number.isNaN(n)) return bad('Écris un nombre décimal (avec une virgule si besoin).');
      const d = Math.abs(n - x.ans);
      if (d <= (x.tol || 0) || d <= 1e-9 * Math.abs(x.ans)) return { ok: true, note: d > 1e-9 * Math.abs(x.ans) ? `C'est juste. La valeur exacte est ${x.show || fr(x.ans)}.` : '' };
      return bad(slip(n));
    }
    case 'hex': {
      const b = v.replace(/^0x/i, '').replace(/[\s_h]/g, '').toUpperCase().replace(/^0+(?=.)/, '');
      if (!/^[0-9A-F]+$/.test(b)) return bad('En hexadécimal, les chiffres vont de 0 à 9 puis de A à F.');
      return b === x.ans ? { ok: true } : bad(slip(b));
    }
    case 'ints': {
      const l = (v.match(/-?\d+/g) || []).map(Number);
      if (l.length !== x.ans.length) return bad(`Il faut ${x.ans.length} nombres (tu en as ${l.length}). ${slip(l)}`);
      const k = l.findIndex((n, i) => n !== x.ans[i]);
      return k < 0 ? { ok: true } : bad(`Le ${k + 1}${k ? 'e' : 'er'} nombre n'est pas le bon. ${slip(l)}`);
    }
    case 'bytes': {
      const g = v.trim().split(/\s+/), l = g.length > 1 ? g : cleanBits(v).match(/.{1,8}/g) || [];
      if (!/^[01\s]+$/.test(v)) return bad('Une réponse en binaire ne contient que des 0 et des 1.');
      if (g.length > 1 && g.some((b) => b.length !== 8) && g.join('').length !== 8 * x.ans.length) return bad(`Chaque octet fait 8 bits : ${list(g.filter((b) => b.length !== 8).slice(0, 2).map((b) => `\`${b}\` en a ${b.length}`))}.`);
      const j = l.join(''), w = x.ans.join('');
      if (j === w) return { ok: true };
      if (j.length !== w.length) return bad(`Il faut ${x.ans.length} octet${x.ans.length > 1 ? 's' : ''}, soit ${w.length} bits (tu en as ${j.length}). ${slip(j)}`);
      const k = x.ans.findIndex((b, i) => j.slice(8 * i, 8 * i + 8) !== b);
      return bad(`Le ${k + 1}${k ? 'e' : 'er'} octet n'est pas le bon. ${slip(j)}`);
    }
    case 'text': {
      const n = (s) => String(s).normalize('NFC').replace(/[«»"]/g, '').replace(/[’]/g, '\'').replace(/\s+/g, ' ').trim();
      return [x.ans].concat(x.alt || []).some((a) => (x.loose ? n(a).toLowerCase() === n(v).toLowerCase() : n(a) === n(v))) ? { ok: true } : bad(slip(n(v)));
    }
    case 'choice': return v === x.ans ? { ok: true } : bad(slip(v));
  }
  return bad('');
};
function checkIeee(x, v) {
  const [s = '', e = '', m = ''] = (Array.isArray(v) ? v : cleanBits(v).replace(/^(.)(.{8})(.*)$/, '$1 $2 $3').split(' ')).map(cleanBits), [S, E, M] = x.ans, msg = [];
  if (!s && !e && !m) return { ok: false, msg: 'Pas encore de réponse.' };
  if ([s, e, m].some((b) => b && !/^[01]+$/.test(b))) return { ok: false, msg: 'Une réponse en binaire ne contient que des 0 et des 1.' };
  if (s !== S) msg.push(`Signe : ${S === '1' ? 'le nombre est négatif, le bit vaut 1' : 'le nombre est positif, le bit vaut 0'}.`);
  if (e.padStart(8, '0') !== E || e.length > 8) {
    const k = uns(E) - 127;
    msg.push('Exposant : ' + (e && uns(e) === Math.abs(k) ? 'il manque le **biais** : on code l\'exposant + 127.' : e.length !== 8 ? `il s'écrit sur 8 bits (tu en as ${e.length}).` : `\`${e}\` vaut ${uns(e)}, donc un exposant de ${fr(uns(e) - 127)}. Combien de rangs as-tu décalé la virgule ?`));
  }
  const pad = m.padEnd(23, '0'), up = inc(M), down = bin(Math.max(0, uns(M) - 1), 23);
  let note = '';
  if (pad === M && m.length <= 23) { if (m.length !== 23) note = `C'est juste, mais la mantisse s'écrit sur **23 bits** : complète avec des 0 à droite (tu en as écrit ${m.length}).`; } else if (m.length === 23 && (m === down || m === up) && /1$/.test(M + '') && M.replace(/0+$/, '').length === 23) note = `Accepté : la seule différence est l'**arrondi** du dernier bit. La machine arrondit au plus proche : \`${M}\`.`;
  else msg.push('Mantisse : ' + (m === ('1' + M).slice(0, m.length) && m.length > 3 ? 'le 1 devant la virgule est **caché**, on ne l\'écrit pas.' : m.padStart(23, '0') === M.replace(/0+$/, '').padStart(23, '0') && m.length === 23 ? 'les 0 de complément se mettent **à droite**, pas à gauche.' : m.length > 23 ? `elle fait 23 bits (tu en as ${m.length}).` : 'ce sont les bits qui suivent la virgule quand le nombre est écrit « 1,… × 2^{e} ».'));
  return msg.length ? { ok: false, msg: msg.join(' ') } : { ok: true, note };
}
// la bonne réponse, écrite comme on l'attend
N.answer = (x) => (x.kind === 'ieee' ? asBits(x.ans) : x.show || (x.kind === 'ints' || x.kind === 'bytes' ? x.ans.join(' ') : x.kind === 'dec' ? fr(x.ans) : x.bits || x.kind !== 'bin' ? String(x.ans) : x.ans));
})(typeof globalThis !== 'undefined' ? globalThis : this);
if (typeof module !== 'undefined') module.exports = globalThis.NUM;
