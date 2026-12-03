/** Only model pages and model iframe URLs on Sketchfab are embeddable. */
export function sketchfabEmbedUrl(value: string): string | undefined {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !['sketchfab.com', 'www.sketchfab.com'].includes(url.hostname)) return
    const id = url.pathname.match(/^\/models\/([a-f0-9]{32})(?:\/embed)?\/?$/i)?.[1] ??
      url.pathname.match(/^\/3d-models\/[^/]+-([a-f0-9]{32})\/?$/i)?.[1]
    if (!id) return
    const embed = new URL(`https://sketchfab.com/models/${id.toLowerCase()}/embed`)
    for (const [key, setting] of url.searchParams) {
      if (/^(?:ui_[a-z_]+|autostart|autospin|preload|camera|transparent|annotations_visible|annotation)$/.test(key))
        embed.searchParams.set(key, setting)
    }
    return embed.href
  } catch { return }
}
