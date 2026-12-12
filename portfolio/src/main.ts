import "./styles.css";
import { figmaMark, installPortraitGaze, portrait } from "./artwork";
import { installCarousel } from "./carousel";
import { projectCard } from "./project-cards";
import { fallbackProjects, loadProjects, selectProjects } from "./projects-data";
import "./projects.css";
import { loadFeed } from "./feed";
import { element, icon, mountNavigation } from "./navigation";
import { accents } from "./preferences";

mountNavigation("home");

const heroCar = element<HTMLImageElement>(".hero-car img");
const root = document.documentElement;
let carAccent = "blue";
function syncHeroCar() {
  const accent = accents.find((value) => value === root.dataset.accent) ?? "blue";
  if (carAccent === accent) return;
  carAccent = accent;
  const prefix = accent === "blue" ? "/assets/bmw-e30-hero" : `/assets/bmw-e30-hero-${accent}`;
  heroCar.srcset = `${prefix}-1440.webp 1440w, ${prefix}-2880.webp 2880w`;
  heroCar.src = `${prefix}-1440.webp`;
  const colour = accent === "mono" ? "Monochrome" : accent[0].toUpperCase() + accent.slice(1);
  heroCar.alt = `${colour} BMW E30 M3 model shown from the front and side`;
}
syncHeroCar();
new MutationObserver(syncHeroCar).observe(root, { attributes: true, attributeFilter: ["data-accent"] });

element("#about-portrait").innerHTML = portrait("Illustrated portrait of Owen Moore");
installPortraitGaze(element("#about-portrait .portrait"));

function tool(name: string, style: string, artwork: string, compactName = name) {
  return `<div class="tool tool-${style}" tabindex="0" role="img" aria-label="${name}">
    <div class="tool-art" aria-hidden="true">${artwork}</div>
    <span class="tool-label" aria-hidden="true">${name}</span>
    <span class="tool-compact-label" aria-hidden="true">${compactName}</span>
  </div>`;
}

function toolImage(file: string, width?: number, height?: number) {
  const dimensions = width && height ? ` width="${width}" height="${height}"` : "";
  return `<img src="/assets/${file}"${dimensions} alt="" loading="lazy">`;
}

const toolsPanel = element("#tools");
toolsPanel.innerHTML = `
  <span class="tools-heading" aria-hidden="true">Tools I use</span>
  ${tool("Bambu Lab", "bambu", toolImage("image9.png", 192, 192))}
  ${tool("Blender", "blender", toolImage("image6.png", 1080, 894))}
  ${tool("Unreal Engine", "unreal", toolImage("image7-vectorized.svg"), "Unreal")}
  <div class="tool-grid">
    ${tool("UPBGE", "upbge", toolImage("image5.png", 778, 778))}
    ${tool("Figma", "figma", figmaMark())}
    ${tool("Visual Studio Code", "vscode", toolImage("image21.png", 1080, 1080), "VS Code")}
    ${tool("X / Twitter", "x", toolImage("xlogo-svg.svg"), "X")}
  </div>
`;

const projectTrack = element("#project-cards");
const feedTrack = element("#feed-cards");
const dialog = element<HTMLDialogElement>(".detail-dialog");


const refreshProjects = installCarousel(projectTrack, dialog);
const refreshFeed = installCarousel(feedTrack, dialog);
let collection = {projects: fallbackProjects, education: [] as import('./projects-data').Project[]};
function renderProjectPreview() {
  projectTrack.innerHTML = selectProjects(collection, root.dataset.educationVisible === 'true', 8).map(projectCard).join('');
  refreshProjects();
}
renderProjectPreview();
void loadProjects().then(result => { collection = result; renderProjectPreview(); }).catch(() => {});
new MutationObserver(renderProjectPreview).observe(root, {attributes: true, attributeFilter: ['data-education-visible']});
const browseProjects = document.createElement('a');
browseProjects.className = 'projects-browse';
browseProjects.href = '/projects/';
browseProjects.textContent = 'All projects';
element('#projects .showcase-content').append(browseProjects);
const feedPreviewLoading = element("#feed-preview-loading");
void loadFeed(feedTrack, element("#feed-status"), () => {feedPreviewLoading.remove(); refreshFeed();}).finally(() => feedPreviewLoading.remove());

function openLegacyProject() {
  if (location.hash.startsWith('#project/')) location.replace(`/projects/?project=${encodeURIComponent(location.hash.slice(9))}`);
  else if (location.hash === '#shop') location.replace('/shop/');
  else if (location.hash === '#education') location.replace('/education/');
}
window.addEventListener('hashchange', openLegacyProject);
openLegacyProject();
