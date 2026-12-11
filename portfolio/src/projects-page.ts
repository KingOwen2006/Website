import './styles.css';
import './projects.css';
import { escapeHTML } from '@portabletext/to-html';
import { element, mountNavigation } from './navigation';
import { fallbackProjects, loadProjects, safeProjectUrl, selectProjects, type Project } from './projects-data';
import { projectArtwork, projectCard } from './project-cards';
import type { ModelViewerElement } from '@google/model-viewer';

mountNavigation('projects');
const listing = element('#project-listing');
const detail = element<HTMLElement>('#project-detail');
const grid = element('#project-grid');
const search = element<HTMLInputElement>('#projects-search');
const category = element<HTMLSelectElement>('#projects-category');
const status = element('#projects-status');
let collection = {projects: fallbackProjects, education: [] as Project[]};

async function loadModel(project: Project) {
  const source = safeProjectUrl(project.model);
  if (!source) return;
  const mount = element('#project-model');
  const message = element('#project-model-status');
  try {
    await import('@google/model-viewer');
    if (!mount.isConnected) return;
    const viewer = document.createElement('model-viewer') as ModelViewerElement;
    viewer.setAttribute('src', source);
    viewer.setAttribute('alt', `${project.title}, interactive 3D model. Drag or use arrow keys to rotate, pinch or scroll to zoom.`);
    viewer.setAttribute('camera-controls', '');
    viewer.setAttribute('touch-action', 'pan-y');
    viewer.setAttribute('camera-orbit', '35deg 75deg 75%');
    viewer.setAttribute('shadow-intensity', '.5');
    viewer.setAttribute('interaction-prompt', 'none');
    viewer.setAttribute('environment-image', 'neutral');
    viewer.addEventListener('load', () => { message.textContent = 'Drag to rotate · Pinch or scroll to zoom · Arrow keys to orbit'; });
    viewer.addEventListener('error', () => { message.textContent = 'The 3D model could not load. Please reload to try again.'; });
    mount.replaceChildren(viewer);
    element('#project-reset').addEventListener('click', () => {
      viewer.cameraOrbit = '35deg 75deg 75%'; viewer.cameraTarget = 'auto auto auto'; viewer.fieldOfView = 'auto';
    });
    const fullscreen = element<HTMLButtonElement>('#project-fullscreen');
    fullscreen.hidden = !document.fullscreenEnabled;
    fullscreen.addEventListener('click', () => {
      void element('.project-viewer').requestFullscreen().catch(() => { message.textContent = 'Fullscreen is unavailable in this browser.'; });
    });
  } catch { message.textContent = 'The 3D viewer could not load. Please reload to try again.'; }
}

function showProject(project: Project) {
  if (detail.dataset.projectId === project.id) return;
  detail.dataset.projectId = project.id;
  document.title = `${project.title} | King Owen`;
  const model = safeProjectUrl(project.model);
  detail.innerHTML = `<a href="/projects/">← All projects</a>
    <header><span class="project-category">${escapeHTML(project.category)}</span><h1>${escapeHTML(project.title)}</h1><p>${escapeHTML(project.summary)}</p></header>
    <div class="project-viewer">${model ? `<div id="project-model"></div><p class="project-viewer-status" id="project-model-status" role="status">Loading 3D preview…</p>
      <div class="project-viewer-controls"><span>Interactive model</span><div><button type="button" id="project-reset">Reset view</button> <button type="button" id="project-fullscreen">Fullscreen</button></div></div>` :
      `<div class="project-cover project-cover--${project.artwork ?? 'image'}">${projectArtwork(project)}</div>`}</div>
    <p class="project-detail-description">${escapeHTML(project.description ?? '')}</p>
    <div class="project-actions">${project.actions.map(action => {
      const href = safeProjectUrl(action.href);
      return href ? `<a class="project-action" href="${escapeHTML(href)}" ${href.startsWith('https://') ? 'target="_blank" rel="noopener noreferrer"' : ''}>${escapeHTML(action.label)} ↗</a>` : '';
    }).join('')}</div>`;
  if (model) void loadModel(project);
}

function render() {
  const all = selectProjects(collection, false);
  const slug = new URLSearchParams(location.search).get('project');
  const project = slug ? all.find(item => item.slug === slug) : undefined;
  listing.hidden = !!project;
  detail.hidden = !project;
  if (project) { showProject(project); return; }
  document.title = 'Projects | King Owen';
  const previous = category.value;
  category.innerHTML = '<option value="">All projects</option>' + [...new Set(all.map(item => item.category))].map(value =>
    `<option value="${escapeHTML(value)}">${escapeHTML(value)}</option>`).join('');
  category.value = previous;
  const query = search.value.trim().toLocaleLowerCase();
  const filtered = all.filter(item => (!category.value || item.category === category.value) &&
    `${item.title} ${item.summary} ${item.category}`.toLocaleLowerCase().includes(query));
  grid.innerHTML = filtered.map(projectCard).join('');
  status.textContent = slug ? 'That project is unavailable. Browse the collection below.' :
    filtered.length ? '' : 'No projects match your search.';
}
render();
void loadProjects().then(result => { collection = result; render(); }).catch(() => {
  if (!detail.hidden) return;
  status.textContent = 'Showing the saved portfolio. New projects are temporarily unavailable.';
});
search.addEventListener('input', render);
category.addEventListener('change', render);
