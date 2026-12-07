import {educationQuery, educationUnitQuery} from './education-queries';
import type {BodyBlock} from './education-sections';
import {sessionCache} from './session-cache';

export type Unit = {
  title: string; slug: string; summary: string | null; gradeSlugs: string[];
  thumbnail: {url: string | null; alt: string | null} | null;
};
export type Chapter = {
  title: string; slug: string; subtitle: string | null; summary: string | null;
  dateRange: string | null; units: Unit[];
};
export const chapterCacheMaxAge = 2 * 60 * 1000;

export function createEducationData(options: {
  endpoint: string; cacheKey: string; fetcher?: typeof fetch;
}) {
  const fetcher = options.fetcher ?? fetch;
  const units = sessionCache<BodyBlock[]>(`${options.cacheKey}:units`, chapterCacheMaxAge,
    (value): value is BodyBlock[] => Array.isArray(value) && value.every(block =>
      block && typeof block === 'object' && typeof block._type === 'string'));
  const pending = new Map<string, Promise<BodyBlock[]>>();
  let listingRequest: Promise<Chapter[]> | undefined;
  let listingMemory: {savedAt: number; chapters: Chapter[]} | undefined;

  async function query<T>(query: string, params: Record<string, string>): Promise<T> {
    const url = new URL(options.endpoint);
    url.searchParams.set('query', query);
    url.searchParams.set('perspective', 'published');
    url.searchParams.set('returnQuery', 'false');
    for (const [name, value] of Object.entries(params)) url.searchParams.set(`$${name}`, JSON.stringify(value));
    const response = await fetcher(url, {credentials: 'omit', signal: AbortSignal.timeout(12000)});
    if (!response.ok) throw new Error(`Education request failed (${response.status})`);
    const payload: {result: T} = await response.json();
    return payload.result;
  }

  function readListing() {
    try {
      const saved = listingMemory ?? JSON.parse(sessionStorage.getItem(options.cacheKey) ?? 'null');
      if (saved && Number.isFinite(saved.savedAt) && saved.savedAt <= Date.now() && Array.isArray(saved.chapters) &&
        saved.chapters.every((chapter: Chapter) => typeof chapter?.slug === 'string' && Array.isArray(chapter.units) &&
          chapter.units.every(unit => typeof unit?.slug === 'string' && typeof unit.title === 'string' && Array.isArray(unit.gradeSlugs))))
        return saved as {savedAt: number; chapters: Chapter[]};
    } catch { /* Browser storage is optional. */ }
  }

  function listing(): Promise<Chapter[]> {
    const cached = readListing();
    if (cached && Date.now() - cached.savedAt < chapterCacheMaxAge) return Promise.resolve(cached.chapters);
    if (listingRequest) return listingRequest;
    listingRequest = query<Chapter[]>(educationQuery, {}).then(chapters => {
      if (!Array.isArray(chapters)) throw new Error('Invalid Education listing');
      listingMemory = {savedAt: Date.now(), chapters};
      try { sessionStorage.setItem(options.cacheKey, JSON.stringify(listingMemory)); } catch { /* Memory cache remains available. */ }
      return chapters;
    }).finally(() => { listingRequest = undefined; });
    return listingRequest;
  }

  function unit(chapterSlug: string, unitSlug: string): Promise<BodyBlock[]> {
    const key = `${chapterSlug}/${unitSlug}`;
    const cached = units.get(key);
    if (cached) return Promise.resolve(cached);
    const existing = pending.get(key);
    if (existing) return existing;
    const request = query<{body: BodyBlock[] | null} | null>(educationUnitQuery, {chapterSlug, unitSlug})
      .then(result => {
        if (!result) throw new Error('Education post unavailable');
        const body = result.body ?? [];
        if (!Array.isArray(body)) throw new Error('Invalid Education post');
        units.set(key, body);
        return body;
      }).finally(() => { pending.delete(key); });
    pending.set(key, request);
    return request;
  }

  function preloadRoute(hash: string) {
    if (typeof navigator !== 'undefined' && 'connection' in navigator &&
      (navigator.connection as {saveData?: boolean})?.saveData) return;
    const [kind, chapter, post] = hash.replace(/^#/, '').split('/');
    if (kind !== 'post' || !/^[a-z0-9][a-z0-9_-]{0,149}$/i.test(chapter ?? '') ||
      !/^[a-z0-9][a-z0-9_-]{0,149}$/i.test(post ?? '')) return;
    void unit(chapter, post).catch(() => { /* Opening the link will retry and show a useful error. */ });
  }
  return {listing, readListing, unit, preloadRoute};
}

let shared: ReturnType<typeof createEducationData> | undefined;
export function educationData() {
  if (shared) return shared;
  const project = import.meta.env?.VITE_SANITY_PROJECT_ID || 'bxr88bn5';
  const dataset = import.meta.env?.VITE_SANITY_DATASET || 'production';
  const version = (import.meta.env?.VITE_SANITY_API_VERSION || '2025-01-01').replace(/^v/, '');
  const sameOrigin = import.meta.env?.VITE_EDUCATION_SAME_ORIGIN === 'true' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const host = sameOrigin ? `${location.origin}/api/sanity-public` : `https://${project}.apicdn.sanity.io`;
  shared = createEducationData({endpoint: `${host}/v${version}/data/query/${encodeURIComponent(dataset)}`,
    cacheKey: `portfolio-education:${project}:${dataset}:${version}:v2`});
  return shared;
}
