import { escapeHTML } from '@portabletext/to-html';

/** Format cited extracts without rewriting their wording or surrounding analysis. */
export function renderScripture(html: string, text: string): string | undefined {
  const bible = /^(?:Psalm(?:s)?|(?:[12]\s+)?Thessalonians|Luke)\s+\d+:\d+(?:[–-]\d+)?$/i;
  const reference = text.split('\n')[0].trim();
  const lineBreak = html.match(/<br\s*\/?\s*>/i);
  if (bible.test(reference) && lineBreak?.index !== undefined) {
    const passage = html.slice(lineBreak.index + lineBreak[0].length);
    return `<figure class="scripture-extract"><figcaption><cite>${escapeHTML(reference)}</cite></figcaption><blockquote>${passage}</blockquote></figure>`;
  }
  const citation = /\s*[—–-]\s*(Qur[’']an\s+\d+:\d+(?:[–-]\d+)?)\s*$/i;
  const quran = text.trim().match(citation);
  const htmlCitation = html.match(citation);
  if (/^[“"]/.test(text.trim()) && quran && htmlCitation?.index !== undefined) {
    return `<figure class="scripture-extract"><figcaption><cite>${escapeHTML(quran[1])}</cite></figcaption><blockquote>${html.slice(0, htmlCitation.index)}</blockquote></figure>`;
  }
  if (/^(?:Qur[’']an\s+18:29\s+describes|The Qur[’']an also describes restraints)/i.test(text.trim())) {
    return `<aside class="scripture-extract scripture-summary" aria-label="Scripture research summary"><p>${html}</p></aside>`;
  }
}
