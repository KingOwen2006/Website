import { escapeHTML } from '@portabletext/to-html';
import { portrait } from './artwork';
import { safeProjectUrl, type Project } from './projects-data';

export function projectArtwork(project: Project): string {
  let poster = safeProjectUrl(project.poster);
  if (poster?.startsWith('https://cdn.sanity.io/images/')) {
    const image = new URL(poster);
    image.searchParams.set('w', '800'); image.searchParams.set('h', '500');
    image.searchParams.set('fit', 'max'); image.searchParams.set('auto', 'format');
    poster = image.href;
  }
  const files = {car: 'image2.webp', print: 'image9.png', website: 'frame16.webp', twidget: 'twidget-cover.webp'};
  if (poster) return `<img src="${escapeHTML(poster)}" alt="" loading="lazy" decoding="async">`;
  if (project.artwork === 'portrait') return portrait();
  const file = project.artwork ? files[project.artwork] : undefined;
  return file ? `<img src="/assets/${file}" alt="" loading="lazy" decoding="async">` :
    `<img class="project-placeholder" src="/icons/${project.educationHref ? 'education' : 'apps'}.svg" alt="" loading="lazy">`;
}

export function projectHref(project: Project) {
  return safeProjectUrl(project.educationHref) ??
    (!project.model && project.actions.length ? safeProjectUrl(project.actions[0].href) : undefined) ??
    `/projects/?project=${encodeURIComponent(project.slug)}`;
}

export function projectCard(project: Project): string {
  const href = projectHref(project);
  const external = href.startsWith('https://');
  const links = project.actions.map(action => {
    const target = safeProjectUrl(action.href);
    if (!target) return '';
    const image = safeProjectUrl(action.icon);
    return `<a class="project-action card-action" href="${escapeHTML(target)}" ${target.startsWith('https://') ? 'target="_blank" rel="noopener noreferrer"' : ''}>
      ${image ? `<img src="${escapeHTML(image)}" alt="" width="18" height="18">` : ''}${escapeHTML(action.label)}</a>`;
  }).join('');
  return `<article class="card project-card">
    <a class="project-main card-action" href="${escapeHTML(href)}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ''}>
      <div class="project-cover project-cover--${project.artwork ?? 'image'}" aria-hidden="true">${projectArtwork(project)}
        ${project.model ? '<span class="project-model-badge">3D preview</span>' : ''}</div>
      <div class="project-copy"><span class="project-category">${escapeHTML(project.category)}</span>
        <h3>${escapeHTML(project.title)}</h3><p>${escapeHTML(project.summary)}</p></div>
    </a>
    <div class="project-actions">${links || `<span>${project.model ? 'Orbit & zoom' : project.educationHref ? 'Read project' : 'View project'} <span aria-hidden="true">↗</span></span>`}</div>
  </article>`;
}
