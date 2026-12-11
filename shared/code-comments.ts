/** Remove C/C++ line comments while retaining strings, raw strings and block comments. */
export function stripCppLineComments(source: string): string {
  let result = '';
  let index = 0;
  while (index < source.length) {
    const raw = source.slice(index).match(/^R"([^\s()\\]{0,16})\(/);
    if (raw) {
      const end = source.indexOf(`)${raw[1]}"`, index + raw[0].length);
      const next = end < 0 ? source.length : end + raw[1].length + 2;
      result += source.slice(index, next); index = next; continue;
    }
    if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      const next = end < 0 ? source.length : end + 2;
      result += source.slice(index, next); index = next; continue;
    }
    const quote = source[index];
    if (quote === '"' || quote === "'") {
      result += quote; index++;
      while (index < source.length) {
        const character = source[index++]; result += character;
        if (character === '\\' && index < source.length) result += source[index++];
        else if (character === quote) break;
      }
      continue;
    }
    if (source.startsWith('//', index)) {
      result = result.replace(/[\t ]+$/, '');
      const newline = source.indexOf('\n', index);
      index = newline < 0 ? source.length : newline;
      continue;
    }
    result += source[index++];
  }
  return result.replace(/(?:\r?\n){3,}/g, '\n\n').trim() + '\n';
}
