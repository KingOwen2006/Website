import {createHighlighterCore} from 'shiki/core';
import {createOnigurumaEngine} from 'shiki/engine/oniguruma';
import darkPlus from '@shikijs/themes/dark-plus';
import lightPlus from '@shikijs/themes/light-plus';

const grammars = {
  cpp: () => import('@shikijs/langs/cpp'), c: () => import('@shikijs/langs/c'),
  python: () => import('@shikijs/langs/python'), kotlin: () => import('@shikijs/langs/kotlin'),
  swift: () => import('@shikijs/langs/swift'), csharp: () => import('@shikijs/langs/csharp'),
  javascript: () => import('@shikijs/langs/javascript'), typescript: () => import('@shikijs/langs/typescript'),
  jsx: () => import('@shikijs/langs/jsx'), tsx: () => import('@shikijs/langs/tsx'),
  html: () => import('@shikijs/langs/html'), css: () => import('@shikijs/langs/css'),
  json: () => import('@shikijs/langs/json'), shell: () => import('@shikijs/langs/shellscript'),
};
const highlighter = createHighlighterCore({themes: [darkPlus, lightPlus], langs: [], engine: createOnigurumaEngine(import('shiki/wasm'))});
const loaded = new Map<string, Promise<void>>();

export async function highlightSource(code: string, language: keyof typeof grammars) {
  const instance = await highlighter;
  let loading = loaded.get(language);
  if (!loading) {
    loading = instance.loadLanguage(grammars[language]());
    loaded.set(language, loading);
  }
  await loading;
  return instance.codeToHtml(code, {lang: language === 'shell' ? 'shellscript' : language,
    themes: {dark: 'dark-plus', light: 'light-plus'}, defaultColor: 'dark'});
}

export async function highlightCodeBlocks(container: HTMLElement) {
  await Promise.all([...container.querySelectorAll<HTMLElement>('.unit-code')].map(async block => {
    if (block.dataset.highlighted) return;
    const language = block.dataset.language as keyof typeof grammars;
    if (!grammars[language]) return;
    const content = block.querySelector<HTMLElement>('.unit-code-content');
    const code = content?.querySelector('code')?.textContent;
    if (!content || code === undefined || code.length > 200000) return;
    try {
      const html = await highlightSource(code, language);
      if (!block.isConnected) return;
      const label = content.querySelector('pre')?.getAttribute('aria-label') ?? 'Code';
      content.innerHTML = html;
      const pre = content.querySelector('pre')!;
      pre.tabIndex = 0; pre.setAttribute('aria-label', label);
      block.dataset.highlighted = 'true';
    } catch { /* Preserve readable, escaped source if a grammar cannot load. */ }
  }));
}
