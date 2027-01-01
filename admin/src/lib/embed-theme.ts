type EmbedTheme = "light" | "dark";

/** Figma Embed Kit 2.0 exposes an explicit theme for its viewer interface. */
export function themedFigmaUrl(source: string, theme: EmbedTheme): string | undefined {
  let url: URL;
  try { url = new URL(source); } catch { return; }
  if (url.protocol !== "https:" || url.hostname !== "embed.figma.com") return;
  url.searchParams.set("theme", theme);
  return url.href;
}

export function syncFigmaEmbeds(container: ParentNode = document) {
  const theme = document.documentElement.dataset.theme === "light" ? "light" : "dark";
  for (const frame of container.querySelectorAll<HTMLIFrameElement>('iframe[src]')) {
    const source = frame.getAttribute("src");
    const themed = source && themedFigmaUrl(source, theme);
    if (themed && themed !== frame.src) frame.src = themed;
  }
}
