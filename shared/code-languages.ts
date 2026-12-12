export const codeLanguages = [
  ['text', 'Plain text'], ['cpp', 'C++ / Header (.cpp, .h)'], ['c', 'C'],
  ['python', 'Python'], ['kotlin', 'Kotlin'], ['swift', 'Swift'],
  ['csharp', 'C#'], ['javascript', 'JavaScript'], ['typescript', 'TypeScript'],
  ['jsx', 'JSX'], ['tsx', 'TSX'], ['html', 'HTML'], ['css', 'CSS'], ['json', 'JSON'], ['shell', 'Shell'],
] as const;
export type CodeLanguage = typeof codeLanguages[number][0];

export function codeLanguage(value?: string, filename?: string): CodeLanguage {
  const aliases: Record<string, CodeLanguage> = {h: 'cpp', hpp: 'cpp', cc: 'cpp', cxx: 'cpp', py: 'python', kt: 'kotlin', kts: 'kotlin', cs: 'csharp', js: 'javascript', ts: 'typescript', sh: 'shell', bash: 'shell', plaintext: 'text', 'c++': 'cpp', 'c#': 'csharp'};
  const language = value?.trim().toLowerCase();
  if (language === 'text' || language === 'plaintext') return 'text';
  if (language && language !== 'text') {
    if (aliases[language]) return aliases[language];
    if (codeLanguages.some(([name]) => name === language)) return language as CodeLanguage;
  }
  const extension = filename?.split('.').at(-1)?.toLowerCase();
  if (extension) {
    if (aliases[extension]) return aliases[extension];
    if (codeLanguages.some(([name]) => name === extension)) return extension as CodeLanguage;
  }
  return 'text';
}


