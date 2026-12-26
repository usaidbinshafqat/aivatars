// Gets the JSON out of a model's answer, even when copying it from a chat has damaged it.
const named = { nbsp: ' ', quot: '"', apos: "'", lt: '<', gt: '>', amp: '&', lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']' };
const entities = (s) => { for (let i = 0; i < 3 && /&(#|[a-z]+;)/i.test(s); i++) s = s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (m, h, d, n) => { if (n) return named[n.toLowerCase()] ?? m; const c = parseInt(h ?? d, h ? 16 : 10); return c <= 0x10ffff ? String.fromCodePoint(c) : m; }); return s; };
// Runs f over everything outside quotes, so names and descriptions are left alone
const outside = (s, f) => s.replace(/"(?:\\[\s\S]|[^"\\])*"|[^"]+/g, (m) => (m[0] === '"' ? m : f(m)));
// Each step is tried only if the ones before were not enough
const STEPS = [
  (s) => s,
  (s) => entities(s).replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ') // stray HTML and invisible characters
    .replace(/\\+[ \t]*(?=\r?\n|$)/g, '').replace(/\\(?=\s)/g, '').replace(/\\([^"\\/bfnrtu\s])/g, '$1').replace(/^[ \t]*>[ \t]?/gm, '').replace(/^[ \t]*```.*$/gm, ''), // Markdown line breaks, escapes, quotes and fences
  (s) => s.replace(/[\u201c\u201d\u201e\u201f\u2033]/g, '"').replace(/[\u2212\u2013](?=\d)/g, '-'), // curly quotes, long minus signs
  (s) => outside(s, (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), // comments
  (s) => outside(s, (t) => t.replace(/([:[,]\s*)\+(?=[\d.])/g, '$1').replace(/([:[,]\s*-?)\.(?=\d)/g, '$10.').replace(/(\d)\.(?=\s*[,\]}])/g, '$1').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null').replace(/([{,]\s*)([A-Za-z_]\w*)(?=\s*:)/g, '$1"$2"')).replace(/,(\s*[}\]])/g, '$1'), // loose spelling
  (s) => s.replace(/\\"/g, '"'), // the whole answer was quoted
];
// The text from every { that is not inside another one, up to where it closes. Prose with a { in it does not get in the way.
function blocks(s) {
  const out = []; let open = false;
  for (let i = s.indexOf('{'); i >= 0; ) { let depth = 0, quoted = false, end = -1; for (let k = i; k < s.length; k++) { const c = s[k]; if (quoted) { if (c === '\\') k++; else if (c === '"') quoted = false; } else if (c === '"') quoted = true; else if (c === '{' || c === '[') depth++; else if ((c === '}' || c === ']') && --depth === 0) { end = k; break; } } if (end < 0) { open = true; i = s.indexOf('{', i + 1); if (out.length > 40) break; out.push(null); } else { out.push(s.slice(i, end + 1)); i = s.indexOf('{', end + 1); } }
  return { found: out.filter(Boolean).sort((a, b) => b.length - a.length), open, whole: out[0] !== null };
}
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function readJSON(answer) {
  if (typeof answer !== 'string') return answer; if (!answer.includes('{')) throw new SyntaxError('there is no JSON object in it');
  let s = answer, last;
  for (const step of STEPS) { s = step(s); const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (b > a) try { const v = JSON.parse(s.slice(a, b + 1)); if (plain(v)) return v; } catch (e) { last = e; }
    const B = blocks(s); for (const t of B.whole || B.found[0]?.length > s.length / 2 ? B.found.slice(0, 3) : []) try { const v = JSON.parse(t); if (plain(v) && Object.keys(v).length) return v; } catch (e) { last = e; } }
  const B = blocks(s); if (B.open && !B.whole) throw Object.assign(new SyntaxError('it stops before the end, so part of it is missing'), { cut: true }); throw new SyntaxError(last?.message ?? 'there is no complete JSON object in it');
}
