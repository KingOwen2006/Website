import { projects, categories, type Artwork } from './content';
import { projectQuery } from './project-query';
import { sessionCache } from './session-cache';

export type Project = {
  id: string; slug: string; title: string; summary: string; description?: string;
  category: string; publishedAt?: string; poster?: string; model?: string;
  artwork?: Artwork; educationHref?: string;
  actions: {label: string; href: string; icon?: string}[];
};
type Collection = {projects: Project[]; education: Project[]};
export function mergeProjectSources(existing: Project[], published: Project[]): Project[] {
  const merged = new Map(existing.map(project => [project.slug, project]));
  for (const project of published) merged.set(project.slug, project);
  return [...merged.values()];
}
export const fallbackProjects: Project[] = projects.map(project => ({
  id: project.id, slug: project.id, title: project.title, summary: project.summary,
  description: project.description, category: project.contribution ? 'Contributed' : categories[project.category],
  artwork: project.artwork, model: project.id === 'bmw-e30' ? '/models/bmw-e30.glb' : undefined,
  actions: project.contribution?.actions.map(action => ({...action, label: action.label.replace(`${project.title} on `, ''), icon: `/assets/${action.icon}`})) ??
    (project.link && !project.link.href.startsWith('#') ? [project.link] : []),
}));

export function selectProjects(collection: Collection, educationEnabled: boolean, limit?: number): Project[] {
  const unique = new Map<string, Project>();
  for (const project of [...collection.projects, ...(educationEnabled ? collection.education : [])]) unique.set(project.id, project);
  return [...unique.values()].sort((a, b) =>
    (Date.parse(b.publishedAt ?? '') || 0) - (Date.parse(a.publishedAt ?? '') || 0))
    .slice(0, limit);
}

export function safeProjectUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  if (/^\/(?!\/)[^\s\\]*$/.test(value)) return value;
  try { const url = new URL(value); if (url.protocol === 'https:') return url.href; } catch { /* Invalid CMS link. */ }
}

let pending: Promise<Collection> | undefined;
export function loadProjects(): Promise<Collection> {
  const cache = sessionCache<Collection>('portfolio-projects:v2', 120000,
    (value): value is Collection => !!value && typeof value === 'object' &&
      Array.isArray((value as Collection).projects) && Array.isArray((value as Collection).education));
  const saved = cache.get('listing');
  if (saved) return Promise.resolve(saved);
  if (pending) return pending;
  const dataset = import.meta.env.VITE_SANITY_DATASET || 'production';
  const version = (import.meta.env.VITE_SANITY_API_VERSION || '2025-01-01').replace(/^v/, '');
  const endpoint = new URL(`/api/sanity-public/v${version}/data/query/${encodeURIComponent(dataset)}`, location.origin);
  // Use the same public, cached gateway as Education; never expose an admin token.
  endpoint.searchParams.set('query', projectQuery);
  endpoint.searchParams.set('perspective', 'published');
  pending = fetch(endpoint, {credentials: 'omit', signal: AbortSignal.timeout(10000)})
    .then(async response => {
      if (!response.ok) throw new Error('Projects unavailable');
      const payload = await response.json() as {result: Collection};
      const normalize = (items: Project[]) => items.filter(item => item && typeof item.id === 'string' &&
        typeof item.slug === 'string' && typeof item.title === 'string').map(item => ({
          ...item, summary: (item.summary || '').slice(0, 220), category: item.category || 'Project',
          actions: (Array.isArray(item.actions) ? item.actions : []).filter(action => typeof action.label === 'string' && safeProjectUrl(action.href)),
        }));
      const result = {projects: normalize(payload.result.projects), education: normalize(payload.result.education)};
      // Existing portfolio entries remain available as new CMS projects arrive.
      // A matching slug lets the CMS replace the bundled entry without duplicates.
      result.projects = mergeProjectSources(fallbackProjects, result.projects);
      cache.set('listing', result);
      return result;
    }).finally(() => { pending = undefined; });
  return pending;
}
