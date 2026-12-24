// The content check has a small per-minute token limit, and most of a work is layout and arithmetic.
// Pick out what a person can read: text on the page, quoted strings, comments and any line with Hangul.
// When the markup is broken or unusual, more is kept rather than less.
const layout =
  /\s(?:class|id|style|d|points|viewBox|fill|stroke[\w-]*|transform|xmlns(?::\w+)?|width|height|c?[xy]\d?|r[xy]?)\s*=\s*(?:"[^"]*"|'[^']*')/gi;
const quoted =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|<!--[\s\S]*?-->|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\[\s\S])*`/g;
const letters = /[가-힣ㄱ-ㅎㅏ-ㅣ]|[a-z]{3}/i;
const hangul = /[가-힣ㄱ-ㅎㅏ-ㅣ]/;
export function wording(source) {
  const lines = new Set();
  const keep = (text) => {
    for (const line of text.split('\n')) {
      const words = line.replace(/\s+/g, ' ').trim();
      if (letters.test(words)) lines.add(words);
    }
  };
  // Only a properly closed block counts as code. Anything else stays with the page text.
  const page = source.replace(/<(script|style)\b[^>]{0,300}>([\s\S]*?)<\/\1\s*>/gi, (_, tag, body) => {
    for (const line of body.split('\n')) if (hangul.test(line)) keep(line);
    // An escaped word would hide from the check, so a block that uses escapes is kept whole.
    if (/\\(?:u[\da-f{]|x[\da-f]|[\da-f]{2,6})|fromCharCode|fromCodePoint|atob/i.test(body)) keep(body);
    else for (const [text] of body.matchAll(quoted)) keep(text);
    return '\n';
  });
  keep(page.replace(layout, ' ').replace(/<\/?[a-z][\w-]*|\/?>/gi, '\n'));
  return [...lines];
}
