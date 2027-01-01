import {PortableText, type PortableTextComponents} from '@portabletext/react'
import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react'
import {countWords, splitSections, type BodyBlock} from '../lib/education-sections'
import {themedFigmaUrl} from '../lib/embed-theme'
import {imageUrl} from '../lib/image'
import {codeLanguage, codeLanguages} from '../../../shared/code-languages'
import {stripCppLineComments} from '../../../shared/code-comments'
import {sketchfabEmbedUrl} from '../../../shared/sketchfab'
import UnitLogicBricks from '@site/components/experience/UnitLogicBricks'
import UnitLogicNodes from '@site/components/experience/UnitLogicNodes'

export type BetaPreviewUnit = {
  title?: string
  summary?: string
  body?: unknown[]
  chapter?: {title?: string; slug?: string} | null
  thumbnail?: {asset?: {_id?: string; url?: string}; alt?: string} | null
}

type GallerySlide = {fullSrc: string; thumbSrc: string; alt: string; caption: string}
type TocEntry = {id: string; text: string; sub: boolean; heading: HTMLHeadingElement}

const numberFormat = new Intl.NumberFormat('en-GB')
const bibleRefRe = /^(?:Psalm(?:s)?|(?:[12]\s+)?Thessalonians|Luke)\s+\d+:\d+(?:[–-]\d+)?$/i
const quranCitationRe = /\s*[—–-]\s*(Qur[’']an\s+\d+:\d+(?:[–-]\d+)?)\s*$/i
const quranSummaryRe = /^(?:Qur[’']an\s+18:29\s+describes|The Qur[’']an also describes restraints)/i

function parseHttpsUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string' || !value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

function sanityDims(url: string | undefined): {width: number; height: number} | undefined {
  if (!url) return undefined
  const m = url.match(/-(\d+)x(\d+)\.[a-z0-9]+(?:[?#]|$)/i)
  if (!m) return undefined
  const width = Number(m[1])
  const height = Number(m[2])
  return width > 0 && height > 0 ? {width, height} : undefined
}

function resolveImg(value: unknown, width: number): string | undefined {
  if (!value || typeof value !== 'object') return undefined
  const obj = value as {url?: string; asset?: {_id?: string; _ref?: string; url?: string}}
  if (typeof obj.url === 'string' && obj.url) return obj.url
  return imageUrl(obj as never, width) ?? undefined
}

function BetaCodeBlock({value}: {value?: {code?: unknown; language?: unknown; filename?: unknown}}) {
  const [copied, setCopied] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const source = typeof value?.code === 'string' ? value.code : ''
  const filename = typeof value?.filename === 'string' ? value.filename : ''
  const language = codeLanguage(typeof value?.language === 'string' ? value.language : undefined, filename)
  const code = language === 'cpp' || language === 'c' ? stripCppLineComments(source) : source
  const label = codeLanguages.find(([name]) => name === language)?.[1] ?? 'Text'
  const title = filename || label

  const copyCode = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1200)
    })
  }

  const block = (isModal: boolean) => (
    <figure className="unit-code" data-language={language} data-copied={copied ? 'true' : undefined}>
      <figcaption className="unit-code-toolbar">
        <span className="unit-code-name">{title}</span>
        <div className="unit-code-actions">
          <button
            type="button"
            aria-label={isModal ? 'Close code viewer' : `Open ${title} fullscreen`}
            title={isModal ? 'Close' : 'Fullscreen'}
            onClick={() => setFullscreen(!isModal)}
          >
            <img className="ui-icon" src={`/icons/${isModal ? 'close' : 'fullscreen'}.svg`} width={24} height={24} alt="" />
          </button>
          <button type="button" aria-label={`Copy ${title} code`} title="Copy code" onClick={copyCode}>
            <img className="ui-icon" src="/icons/clipboard.svg" width={24} height={24} alt="" />
          </button>
        </div>
      </figcaption>
      <div className="unit-code-content">
        <pre tabIndex={0} aria-label={`${title} code`}><code>{code}</code></pre>
      </div>
    </figure>
  )

  return (
    <>
      {block(false)}
      {fullscreen ? (
        <dialog
          className="unit-code-dialog"
          open
          aria-label={`${title} code viewer`}
          onClick={(e) => { if (e.target === e.currentTarget) setFullscreen(false) }}
        >
          {block(true)}
        </dialog>
      ) : null}
    </>
  )
}

function BetaImageCompare({value}: {value?: {before?: unknown; after?: unknown; caption?: string}}) {
  const [pos, setPos] = useState(50)
  const before = resolveImg(value?.before, 1400)
  const after = resolveImg(value?.after, 1400)
  if (!before || !after) return null
  return (
    <figure className="unit-compare">
      <div className="unit-compare-viewport" style={{'--compare-position': `${pos}%`} as React.CSSProperties}>
        <img src={before} alt="Before" loading="lazy" />
        <img src={after} alt="After" loading="lazy" />
        <span className="unit-compare-handle" aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          aria-label="Before and after image comparison"
          onChange={(e) => setPos(e.target.valueAsNumber)}
        />
      </div>
      {value?.caption ? <figcaption className="unit-caption">{value.caption}</figcaption> : null}
    </figure>
  )
}

function BetaImageGroup({
  images,
  kind,
  cols = 2,
  onZoom,
}: {
  images?: Array<{alt?: string; caption?: string; url?: string; asset?: unknown}>
  kind: 'row' | 'grid' | 'slider'
  cols?: number
  onZoom: (src: string) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const items = (images ?? []).filter((item) => Boolean(resolveImg(item, 900)))
  if (!items.length) return null
  const isSlider = kind === 'slider' || (kind === 'grid' && items.length >= 3)

  const scrollTo = (target: number) => {
    const track = trackRef.current
    const slide = track?.children.item(target) as HTMLElement | null
    if (track && slide) {
      track.scrollTo({left: slide.offsetLeft, behavior: 'smooth'})
      setIndex(target)
    }
  }

  const renderTile = (item: typeof items[number], idx: number, className: string) => {
    const src = resolveImg(item, isSlider ? 1200 : 900)!
    const full = resolveImg(item, 2000) ?? src
    const dims = sanityDims(src)
    return (
      <figure key={idx}>
        <button
          className={className}
          type="button"
          data-unit-zoom
          data-full-src={full}
          data-thumb-src={resolveImg(item, 200) ?? src}
          data-caption={item.caption ?? ''}
          aria-label={item.alt ? `View image: ${item.alt}` : 'View image'}
          onClick={() => onZoom(full)}
        >
          <img src={src} width={dims?.width} height={dims?.height} alt={item.alt ?? ''} loading="lazy" />
        </button>
        {item.caption ? <figcaption className="unit-caption">{item.caption}</figcaption> : null}
      </figure>
    )
  }

  if (!isSlider) {
    return (
      <div className={`unit-image-grid unit-image-grid--${kind}${kind === 'grid' && cols === 3 ? ' unit-image-grid--three' : ''}`}>
        {items.map((item, idx) => renderTile(item, idx, 'unit-gallery-image'))}
      </div>
    )
  }

  return (
    <div className="unit-gallery" aria-label="Image gallery" role="group">
      <div
        ref={trackRef}
        className="unit-gallery-track"
        tabIndex={0}
        onScroll={(e) => {
          const track = e.currentTarget
          const first = track.firstElementChild as HTMLElement | null
          const second = first?.nextElementSibling as HTMLElement | null
          const step = first && second ? second.offsetLeft - first.offsetLeft : 0
          if (step) setIndex(Math.round(track.scrollLeft / step))
        }}
      >
        {items.map((item, idx) => renderTile(item, idx, 'unit-gallery-image'))}
      </div>
      <div className="unit-gallery-controls">
        <button type="button" disabled={index <= 0} onClick={() => scrollTo(index - 1)}>Previous</button>
        <div className="unit-gallery-dots" aria-label="Slide navigation">
          {items.map((_, i) => (
            <button
              key={i}
              type="button"
              className="unit-gallery-dot"
              aria-label={`Go to image ${i + 1}`}
              aria-current={i === index ? 'true' : 'false'}
              onClick={() => scrollTo(i)}
            />
          ))}
        </div>
        <span aria-live="polite">{index + 1} / {items.length}</span>
        <button type="button" disabled={index >= items.length - 1} onClick={() => scrollTo(index + 1)}>Next</button>
      </div>
    </div>
  )
}

function BetaEmbed({value}: {value?: {src?: string; href?: string; linkText?: string; embedType?: string}}) {
  const sketchfab = sketchfabEmbedUrl(value?.src ?? '')
  if (sketchfab) {
    const label = value?.linkText || 'View model on Sketchfab'
    return (
      <div className="unit-embed unit-embed--video">
        <iframe src={sketchfab} title={label} loading="lazy" allow="autoplay; fullscreen; xr-spatial-tracking" allowFullScreen />
        <a href={sketchfab.split('/embed')[0]} target="_blank" rel="noopener noreferrer">{label}</a>
      </div>
    )
  }
  const chatUrl = parseHttpsUrl(value?.src)
  if (chatUrl && ['chatgpt.com', 'chat.openai.com'].includes(chatUrl.hostname) && /^\/share\/[a-f0-9-]{36}\/?$/i.test(chatUrl.pathname)) {
    chatUrl.search = ''
    chatUrl.hash = ''
    return <p><a href={chatUrl.href} target="_blank" rel="noopener noreferrer">{value?.linkText || 'View original conversation on ChatGPT'}</a></p>
  }
  const label = value?.linkText || 'Open embedded media'
  const rawSource = value?.src === '/mp3/[Insert Name Here] Ep1 FINAL.mp3' ? '/mp3/[Insert Name Here] Ep1 FINAL.mp3' : parseHttpsUrl(value?.src)?.href
  const theme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  const src = rawSource ? (themedFigmaUrl(rawSource, theme) ?? rawSource) : ''
  const href = parseHttpsUrl(value?.href)?.href ?? rawSource
  if (!href) return null
  if (src && value?.embedType === 'audio') {
    return (
      <div className="unit-embed unit-embed--audio">
        <audio src={src} controls preload="metadata" />
        <a href={href} target="_blank" rel="noopener noreferrer">{label}</a>
      </div>
    )
  }
  const url = parseHttpsUrl(rawSource)
  const video = url?.hostname === 'www.youtube.com' && url.pathname.startsWith('/embed/')
  if (!src || (!video && !['embed.figma.com', 'forms.cloud.microsoft.com', 'docs.google.com', 'archive.org'].includes(url?.hostname ?? ''))) {
    return <p><a href={href} target="_blank" rel="noopener noreferrer">{label}</a></p>
  }
  return (
    <div className={`unit-embed${video ? ' unit-embed--video' : ''}`}>
      <iframe src={src} title={label} loading="lazy" allowFullScreen />
      <a href={href} target="_blank" rel="noopener noreferrer">{label}</a>
    </div>
  )
}

function renderNormalBlock(value: {children?: Array<{text?: string}>}, children: ReactNode) {
  const text = (value.children ?? []).map((child) => (typeof child.text === 'string' ? child.text : '')).join('')
  const lines = text.split('\n')
  const firstLine = lines[0]?.trim() ?? ''
  if (bibleRefRe.test(firstLine) && lines.length > 1) {
    const rest = lines.slice(1).join('\n')
    return (
      <figure className="scripture-extract">
        <figcaption><cite>{firstLine}</cite></figcaption>
        <blockquote>
          {rest.split('\n').map((line, i, arr) => (
            <span key={i}>{line}{i < arr.length - 1 ? <br /> : null}</span>
          ))}
        </blockquote>
      </figure>
    )
  }
  const quran = text.trim().match(quranCitationRe)
  if (/^[“"]/.test(text.trim()) && quran && quran.index !== undefined) {
    return (
      <figure className="scripture-extract">
        <figcaption><cite>{quran[1]}</cite></figcaption>
        <blockquote>{text.trim().slice(0, quran.index)}</blockquote>
      </figure>
    )
  }
  if (quranSummaryRe.test(text.trim())) {
    return <aside className="scripture-extract scripture-summary" aria-label="Scripture research summary"><p>{children}</p></aside>
  }
  return <p>{children}</p>
}

export function BetaArticlePreview({unit, forceFull = false}: {unit: BetaPreviewUnit; forceFull?: boolean}) {
  const blocks = useMemo(() => (Array.isArray(unit.body) ? (unit.body as BodyBlock[]) : []), [unit.body])
  const sections = useMemo(() => (forceFull ? [] : splitSections(blocks)), [blocks, forceFull])
  const [activeSlug, setActiveSlug] = useState<string | undefined>(forceFull ? 'full' : undefined)
  const contentRef = useRef<HTMLDivElement>(null)
  const [toc, setToc] = useState<TocEntry[]>([])
  const [activeTocIndex, setActiveTocIndex] = useState(0)

  const [lightboxSlides, setLightboxSlides] = useState<GallerySlide[]>([])
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const selectedIndex = sections.findIndex((s) => s.slug === activeSlug)
  const activeSection = selectedIndex >= 0 ? sections[selectedIndex] : undefined
  const showOverview = !forceFull && sections.length > 0 && !activeSlug
  const visibleBlocks = activeSection?.blocks ?? blocks

  const totalWords = useMemo(() => countWords(visibleBlocks, Boolean(activeSection)), [visibleBlocks, activeSection])
  const readMins = Math.max(1, Math.round(totalWords / 220))

  const openLightbox = (targetFullSrc: string) => {
    const host = contentRef.current
    if (!host) return
    const btns = [...host.querySelectorAll<HTMLButtonElement>('[data-unit-zoom]')]
    const slides = btns.map((btn) => {
      const img = btn.querySelector('img')
      const figCaption = btn.closest('figure')?.querySelector('figcaption')?.textContent?.trim() ?? ''
      return {
        fullSrc: btn.dataset.fullSrc || img?.currentSrc || img?.src || '',
        thumbSrc: btn.dataset.thumbSrc || img?.currentSrc || img?.src || '',
        alt: img?.alt ?? '',
        caption: btn.dataset.caption || figCaption,
      }
    }).filter((s) => Boolean(s.fullSrc))
    if (!slides.length) return
    const idx = Math.max(0, slides.findIndex((s) => s.fullSrc === targetFullSrc))
    setLightboxSlides(slides)
    setLightboxIndex(idx)
  }

  const components: PortableTextComponents = useMemo(() => ({
    block: {
      normal: ({value, children}) => renderNormalBlock(value as {children?: Array<{text?: string}>}, children),
      h1: ({children}) => <h2>{children}</h2>,
      h2: ({children}) => <h2>{children}</h2>,
      h3: ({children}) => <h3>{children}</h3>,
      h4: ({children}) => <h4>{children}</h4>,
      blockquote: ({children}) => <blockquote>{children}</blockquote>,
    },
    marks: {
      underline: ({children}) => <u>{children}</u>,
      'strike-through': ({children}) => <s>{children}</s>,
      code: ({children}) => <code>{children}</code>,
      link: ({value, children}) => {
        const href = typeof value?.href === 'string' ? value.href : ''
        if (!href) return <>{children}</>
        const external = href.startsWith('https://') || href.startsWith('http://')
        return <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined}>{children}</a>
      },
    },
    types: {
      image: ({value}) => {
        const src = resolveImg(value, 1200)
        if (!src) return null
        const full = resolveImg(value, 2000) ?? src
        const dims = sanityDims(src)
        const align = ['left', 'right', 'center'].includes(value?.align) ? ` unit-figure--${value.align}` : ''
        const size = value?.size === 'narrow' ? ' unit-figure--narrow' : value?.size === 'wide' ? ' unit-figure--wide' : ''
        return (
          <figure className={`unit-figure${align}${size}`}>
            <button
              className="unit-image-frame"
              type="button"
              data-unit-zoom
              data-full-src={full}
              data-thumb-src={resolveImg(value, 200) ?? src}
              data-caption={value?.caption ?? ''}
              aria-label={value?.alt ? `View image: ${value.alt}` : 'View image'}
              onClick={() => openLightbox(full)}
            >
              <img src={src} width={dims?.width} height={dims?.height} alt={value?.alt ?? ''} loading="lazy" />
            </button>
            {value?.caption ? <figcaption className="unit-caption">{value.caption}</figcaption> : null}
          </figure>
        )
      },
      imageRow: ({value}) => <BetaImageGroup images={value?.images} kind="row" onZoom={openLightbox} />,
      imageGallery: ({value}) => (
        <BetaImageGroup images={value?.images} kind={value?.layout === 'slider' ? 'slider' : 'grid'} cols={value?.columns} onZoom={openLightbox} />
      ),
      imageCompare: ({value}) => <BetaImageCompare value={value} />,
      layoutRow: ({value}) => (
        <div className="unit-layout-row">
          {(value?.items ?? []).map((item: {_key?: string; body?: unknown[]}, idx: number) => (
            <div key={item._key ?? idx} className="unit-layout-cell">
              <PortableText value={(item.body ?? []) as never} components={components} />
            </div>
          ))}
        </div>
      ),
      columns: ({value}) => (
        <div className="education-media-grid">
          {(value?.items ?? []).map((item: {_key?: string; text?: string}, idx: number) => (
            <p key={item._key ?? idx}>{item.text ?? ''}</p>
          ))}
        </div>
      ),
      codeBlock: ({value}) => <BetaCodeBlock value={value} />,
      logicBricks: ({value}) => <UnitLogicBricks value={value} />,
      logicNodes: ({value}) => <UnitLogicNodes value={value} />,
      separator: () => <hr />,
      spacer: ({value}) => <div style={{height: value?.height ?? 40}} />,
      buttonBlock: ({value}) => (
        value?.href ? <p><a href={value.href} target="_blank" rel="noopener noreferrer">{value.label || 'Open link'}</a></p> : null
      ),
      unitEmbed: ({value}) => <BetaEmbed value={value} />,
    },
  }), [])

  useEffect(() => {
    const host = contentRef.current
    if (!host || showOverview) {
      setToc([])
      return
    }
    const headings = [...host.querySelectorAll<HTMLHeadingElement>('h2, h3')].filter((h) => h.textContent?.trim())
    if (headings.length < 2) {
      setToc([])
      return
    }
    const used = new Set<string>()
    const entries = headings.map((heading, idx) => {
      const text = heading.textContent!.trim()
      const base = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `section-${idx + 1}`
      let id = `preview-toc-${base}`
      let n = 2
      while (used.has(id)) id = `preview-toc-${base}-${n++}`
      used.add(id)
      heading.id = id
      return {id, text, sub: heading.tagName === 'H3', heading}
    })
    setToc(entries)
    setActiveTocIndex(0)

    const observer = new IntersectionObserver(
      (observed) => {
        const visible = observed.filter((e) => e.isIntersecting)
        if (!visible.length) return
        const topMost = visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        const idx = entries.findIndex((item) => item.heading === topMost.target)
        if (idx >= 0) setActiveTocIndex(idx)
      },
      {rootMargin: '-10% 0px -70% 0px', threshold: 0},
    )
    entries.forEach((item) => observer.observe(item.heading))
    return () => observer.disconnect()
  }, [visibleBlocks, showOverview])

  useEffect(() => {
    if (lightboxIndex === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null)
      else if (e.key === 'ArrowLeft' && lightboxSlides.length > 1) setLightboxIndex((i) => ((i ?? 0) - 1 + lightboxSlides.length) % lightboxSlides.length)
      else if (e.key === 'ArrowRight' && lightboxSlides.length > 1) setLightboxIndex((i) => ((i ?? 0) + 1) % lightboxSlides.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIndex, lightboxSlides.length])

  const hasToc = !showOverview && toc.length >= 2
  const thumb = unit.thumbnail?.asset?.url || '/assets/bpc-logo.png'
  const currentSlide = lightboxIndex !== null ? lightboxSlides[lightboxIndex] : undefined

  return (
    <div className="beta-preview-stage">
      <section className={`education-article${hasToc ? ' has-toc' : ''}`} aria-label={unit.title ?? 'Beta preview'}>
        {unit.title ? (
          <header className="education-unit-header">
            <img src={thumb} alt={unit.thumbnail?.alt ?? ''} width={88} height={88} />
            <div>
              {unit.chapter?.title ? <p className="education-unit-course">{unit.chapter.title}</p> : null}
              <h1 className="education-unit-title">{unit.title}</h1>
            </div>
          </header>
        ) : null}

        {visibleBlocks.length > 0 ? (
          <p className="education-word-count">{numberFormat.format(totalWords)} words · ~{readMins} min read</p>
        ) : null}

        <div className={`beta-article-body${hasToc ? ' has-toc' : ''}`}>
          {showOverview ? (
            <>
              <div className="education-section-grid">
                {sections.map((sec) => (
                  <button
                    key={sec.slug}
                    type="button"
                    className="education-section-card"
                    onClick={() => setActiveSlug(sec.slug)}
                  >
                    <h2>{sec.title}</h2>
                    {sec.excerpt ? <p>{sec.excerpt}</p> : null}
                  </button>
                ))}
              </div>
              <div className="education-read-all">
                <button type="button" className="education-article-action" onClick={() => setActiveSlug('full')}>
                  Read all
                </button>
              </div>
            </>
          ) : (
            <>
              <div ref={contentRef} className="education-body-content">
                <PortableText value={visibleBlocks as never} components={components} />
              </div>
              {hasToc ? (
                <aside className="education-toc-rail" aria-label="Table of contents">
                  <div className="education-toc-ticks" aria-hidden="true">
                    {toc.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        tabIndex={-1}
                        className={`education-toc-tick${item.sub ? ' education-toc-tick--sub' : ''}`}
                        title={item.text}
                        aria-current={idx === activeTocIndex ? 'location' : 'false'}
                        onClick={() => {
                          setActiveTocIndex(idx)
                          item.heading.scrollIntoView({behavior: 'smooth', block: 'start'})
                        }}
                      />
                    ))}
                  </div>
                  <div className="education-toc-popover">
                    <div className="education-toc-popover-head">
                      <span>Contents</span>
                      <span className="education-toc-count">{toc.length}</span>
                    </div>
                    <ol className="education-toc-list">
                      {toc.map((item, idx) => (
                        <li key={item.id} className={item.sub ? 'education-toc-item--sub' : undefined}>
                          <button
                            type="button"
                            className="education-toc-link"
                            aria-current={idx === activeTocIndex ? 'location' : 'false'}
                            onClick={() => {
                              setActiveTocIndex(idx)
                              item.heading.scrollIntoView({behavior: 'smooth', block: 'start'})
                            }}
                          >
                            {item.text}
                          </button>
                        </li>
                      ))}
                    </ol>
                  </div>
                </aside>
              ) : null}
              {!forceFull && sections.length > 0 ? (
                <nav className="education-section-nav" aria-label="Post sections">
                  {selectedIndex > 0 ? (
                    <button type="button" className="education-article-action" onClick={() => setActiveSlug(sections[selectedIndex - 1].slug)}>
                      Previous section
                    </button>
                  ) : null}
                  <button type="button" className="education-article-action" onClick={() => setActiveSlug(undefined)}>
                    All sections
                  </button>
                  {activeSection && sections[selectedIndex + 1] ? (
                    <button type="button" className="education-article-action" onClick={() => setActiveSlug(sections[selectedIndex + 1].slug)}>
                      Next section
                    </button>
                  ) : null}
                </nav>
              ) : null}
            </>
          )}
        </div>
      </section>

      {currentSlide && lightboxIndex !== null ? (
        <dialog
          className="unit-lightbox"
          open
          aria-label="Image gallery"
          onClick={(e) => { if (e.target === e.currentTarget) setLightboxIndex(null) }}
        >
          <div className="unit-lightbox-shell">
            <div className="unit-lightbox-top">
              <span className="unit-lightbox-counter">
                {lightboxSlides.length > 1 ? `${lightboxIndex + 1} / ${lightboxSlides.length}` : 'Image'}
              </span>
              <button type="button" className="unit-lightbox-close" aria-label="Close gallery" onClick={() => setLightboxIndex(null)}>×</button>
            </div>
            <div className="unit-lightbox-stage">
              {lightboxSlides.length > 1 ? (
                <button
                  type="button"
                  className="unit-lightbox-nav unit-lightbox-prev"
                  aria-label="Previous image"
                  onClick={() => setLightboxIndex((lightboxIndex - 1 + lightboxSlides.length) % lightboxSlides.length)}
                >
                  ‹
                </button>
              ) : null}
              <img src={currentSlide.fullSrc} alt={currentSlide.alt} />
              {lightboxSlides.length > 1 ? (
                <button
                  type="button"
                  className="unit-lightbox-nav unit-lightbox-next"
                  aria-label="Next image"
                  onClick={() => setLightboxIndex((lightboxIndex + 1) % lightboxSlides.length)}
                >
                  ›
                </button>
              ) : null}
            </div>
            {(currentSlide.caption || currentSlide.alt) ? (
              <p className="unit-lightbox-caption">{currentSlide.caption || currentSlide.alt}</p>
            ) : null}
            {lightboxSlides.length > 1 ? (
              <div className="unit-lightbox-strip" role="group" aria-label="Article images">
                {lightboxSlides.map((slide, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="unit-lightbox-thumb"
                    aria-label={`View image ${idx + 1} of ${lightboxSlides.length}`}
                    aria-current={idx === lightboxIndex ? 'true' : 'false'}
                    onClick={() => setLightboxIndex(idx)}
                  >
                    <img src={slide.thumbSrc} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </dialog>
      ) : null}
    </div>
  )
}
