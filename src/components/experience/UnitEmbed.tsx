import { embedExternalHref, resolveEmbedValue, isChatGPTShareUrl } from '../../lib/embeds'
import { isYoutubeEmbed } from '../../lib/unitImages'
import GlbViewer from './GlbViewer'

export type UnitEmbedValue = {
  embedType?: 'model' | 'figma' | 'embed' | 'audio' | 'chatgpt' | 'sketchfab'
  src?: string
  href?: string
  linkText?: string
}

type UnitEmbedProps = {
  value: UnitEmbedValue
}

export default function UnitEmbed({ value }: UnitEmbedProps) {
  const resolved = resolveEmbedValue(value)
  const src = resolved.src ?? ''
  const href = resolved.href || embedExternalHref(src)
  const linkText = resolved.linkText ?? 'Open'
  const embedType = resolved.embedType ?? 'embed'

  if (!src) return null
  if (embedType === 'sketchfab') {
    return <div className="figma-wrapper unit-embed-video">
      <iframe src={src} title={linkText} loading="lazy" allow="autoplay; fullscreen; xr-spatial-tracking" allowFullScreen
        style={{width: '100%', aspectRatio: '16 / 9', border: 0, borderRadius: 16}} />
      <a href={href} target="_blank" rel="noopener noreferrer">{linkText}</a>
    </div>
  }
  if (embedType === 'chatgpt') {
    if (!isChatGPTShareUrl(src)) return <p>Enter a valid ChatGPT shared conversation link.</p>
    return <p><a href={src} target="_blank" rel="noopener noreferrer">{linkText}</a></p>
  }

  if (embedType === 'audio') {
    return (
      <div className="figma-wrapper" data-ko-embed="audio">
        <audio controls preload="metadata" src={src} className="unit-embed-audio" />
        <a href={src} target="_blank" rel="noopener noreferrer" download className="embed-mobile-link">
          {linkText}
        </a>
      </div>
    )
  }

  if (embedType === 'model') {
    return (
      <div className="figma-wrapper model-viewer-wrapper" data-ko-embed="model">
        <GlbViewer src={src} />
        <a href={src} target="_blank" rel="noopener noreferrer" download className="embed-mobile-link">
          {linkText}
        </a>
      </div>
    )
  }

  return (
    <div className={`figma-wrapper${isYoutubeEmbed(src) ? ' unit-embed-video' : ''}`}>
      <iframe src={src} title={linkText} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
      <a href={href} target="_blank" rel="noopener noreferrer" className="embed-mobile-link">
        {linkText}
      </a>
    </div>
  )
}
