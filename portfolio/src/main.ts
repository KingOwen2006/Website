import "./styles.css";
import { figmaMark, installPortraitGaze, portrait } from "./artwork";
import { installCarousel } from "./carousel";
import { categories, projects, type Artwork, type Card } from "./content";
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
const dialogBody = element("#detail-content");
const closeDialogButton = element<HTMLButtonElement>(".dialog-close");
const refreshProjects = installCarousel(projectTrack, dialog);
const refreshFeed = installCarousel(feedTrack, dialog);
let dialogReturnTarget: HTMLElement | undefined;
let dialogReturnHash = "#home";

closeDialogButton.innerHTML = icon("close");

function artwork(kind: Artwork) {
  switch (kind) {
    case "car": return toolImage("image2.webp", 960, 536);
    case "portrait": return portrait();
    case "print": return toolImage("image9.png", 192, 192);
    case "website": return toolImage("frame16.webp", 1600, 900);
    case "twidget": return toolImage("twidget-cover.webp", 1024, 500);
  }
}

function cardMarkup(card: Card) {
  const contribution = card.contribution;
  const detail = `#project/${card.id}`;
  const title = contribution ? `<a class="card-action project-title-link" href="${detail}">${card.title}</a>` : card.title;
  const actions = contribution ? `<div class="project-link-group">${contribution.actions.map((action) =>
    `<a class="icon-button card-action" href="${action.href}" target="_blank" rel="noopener noreferrer" aria-label="${action.label}"><img src="/assets/${action.icon}" alt="" width="24" height="24"></a>`,
  ).join("")}</div>` : `<a class="icon-button card-action" href="${detail}" aria-label="Open ${card.title}">${icon("open")}</a>`;
  return `<article class="card artwork-${card.artwork}">
    <div class="card-art" aria-hidden="true">${artwork(card.artwork)}</div>
    <span class="card-category">${contribution ? "Contributed" : categories[card.category]}</span>
    <div class="card-caption">
      ${contribution ? `<img class="project-app-icon" src="/assets/${contribution.icon}" alt="" width="80" height="80" loading="lazy">` : ""}
      <div><h3>${title}</h3><p>${card.summary}</p></div>
      ${actions}
    </div>
  </article>`;
}

projectTrack.innerHTML = projects.map(cardMarkup).join("");
refreshProjects();
const feedPreviewLoading = element("#feed-preview-loading");
void loadFeed(feedTrack, element("#feed-status"), refreshFeed).finally(() => feedPreviewLoading.remove());

const sections = [...document.querySelectorAll<HTMLElement>("main > section")];

function showDetails() {
  const hash = location.hash;
  if (hash === "#education") {
    location.replace("/education/");
    return;
  }
  const [section, id] = hash.slice(1).split("/");
  const card = section === "project" ? projects.find((entry) => entry.id === id) : undefined;
  if (hash !== "#shop" && !card) {
    if (dialog.open) dialog.close();
    return;
  }

  dialogBody.innerHTML = card ? `
    <div class="dialog-art artwork-${card.artwork}" aria-hidden="true">${artwork(card.artwork)}</div>
    <div class="detail-copy">
      <h2 id="detail-title">${card.title}</h2>
      <p>${card.description}</p>
      ${card.link ? `<a class="detail-link" href="${card.link.href}">${card.link.label}</a>` : ""}
    </div>
  ` : `
    <div class="detail-copy shop-copy">
      <h2 id="detail-title">Shop</h2>
      <p>No products are listed yet.</p>
      <a class="detail-link" href="#project/3d-printing">Explore 3D printing</a>
    </div>
  `;

  if (!dialog.open) dialog.showModal();
  closeDialogButton.focus();
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  if (link.hash === "#shop" || link.hash.startsWith("#project/")) {
    if (!dialog.open) {
      const copy = link.closest("[data-carousel-copy]");
      const originals = copy?.parentElement?.querySelectorAll<HTMLAnchorElement>(".card:not([data-carousel-copy]) .card-action");
      dialogReturnTarget = originals ? [...originals].find((item) => item.hash === link.hash) : link;
      const section = sections.find((item) => item.getBoundingClientRect().bottom > window.innerHeight / 2);
      dialogReturnHash = `#${section?.id ?? "feed"}`;
    }
    if (location.hash === link.hash) showDetails();
  }
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => {
  if (location.hash === "#shop" || location.hash.startsWith("#project/")) {
    history.replaceState(null, "", dialogReturnHash);
    dialogReturnTarget?.focus();
  }
  dialogReturnTarget = undefined;
});

window.addEventListener("hashchange", showDetails);
showDetails();
