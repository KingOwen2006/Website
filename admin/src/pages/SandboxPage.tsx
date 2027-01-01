import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {WordCount} from '@site/components/experience/WordCount'
import {BodyEditor} from '../editor/BodyEditor'
import {BetaArticlePreview} from '../components/BetaArticlePreview'

const STORAGE_KEY = 'ko-admin-sandbox-doc:v4'

type ViewMode = 'edit' | 'preview'

type SandboxDoc = {
  title: string
  body: unknown[]
}

function createBlankDoc(): SandboxDoc {
  return {
    title: '',
    body: [
      {
        _type: 'block',
        _key: `empty-${Date.now()}`,
        style: 'normal',
        markDefs: [],
        children: [{_type: 'span', _key: 's0', text: '', marks: []}],
      },
    ],
  }
}

function loadSavedSandbox(): SandboxDoc {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SandboxDoc>
      if (Array.isArray(parsed?.body) && parsed.body.length) {
        return {
          title: typeof parsed.title === 'string' ? parsed.title : '',
          body: parsed.body,
        }
      }
    }
  } catch { /* ignore storage errors */ }
  return createBlankDoc()
}

export function SandboxPage() {
  const [doc, setDoc] = useState<SandboxDoc>(loadSavedSandbox)
  const [editorKey, setEditorKey] = useState(0)
  const [view, setView] = useState<ViewMode>('edit')
  const [inserterOpen, setInserterOpen] = useState(false)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(doc)) } catch { /* local-only */ }
  }, [doc])

  const clearCanvas = () => {
    setDoc(createBlankDoc())
    setEditorKey((k) => k + 1)
  }

  return (
    <div className="editor-layout sidebar-collapsed">
      <div className="editor-canvas">
        <div className="editor-topbar">
          <Link className="editor-topbar-back" to="/posts">
            ← Posts
          </Link>
          <div className="editor-pill-group">
            <button
              type="button"
              className="editor-pill"
              onClick={() => setInserterOpen((v) => !v)}
              aria-label="Open block library"
            >
              +
            </button>
            <button
              type="button"
              className={`editor-pill${view === 'edit' ? ' is-active' : ''}`}
              onClick={() => setView('edit')}
            >
              Edit
            </button>
            <button
              type="button"
              className={`editor-pill${view === 'preview' ? ' is-active' : ''}`}
              onClick={() => setView('preview')}
            >
              Preview
            </button>
          </div>
          <span className="save-status">Admin only · Local draft</span>
          <span className="topbar-spacer" />
          <div className="editor-pill-group">
            <button type="button" className="editor-pill" onClick={clearCanvas}>
              Clear
            </button>
          </div>
        </div>

        {view === 'preview' ? (
          <div className="sandbox-preview-surface">
            <BetaArticlePreview
              forceFull
              unit={{
                title: doc.title || 'Untitled Sandbox',
                chapter: {title: 'Admin Sandbox · Private'},
                thumbnail: {asset: {url: '/img/BPC.png'}, alt: ''},
                body: doc.body,
              }}
            />
          </div>
        ) : (
          <section className="unit-page editor-live-page" aria-label="Sandbox post editor">
            <div className="unit-page-header">
              <div className="unit-page-hero">
                <img className="unit-page-thumbnail" src="/img/BPC.png" alt="" />
                <div className="unit-page-copy">
                  <p className="chapter-hero-kicker">ADMIN SANDBOX · CANNOT BE PUBLISHED</p>
                  <input
                    className="editor-title chapter-hero-title"
                    lang="en-GB"
                    spellCheck
                    value={doc.title}
                    placeholder="Add title"
                    onChange={(e) => setDoc((prev) => ({...prev, title: e.target.value}))}
                  />
                </div>
              </div>
              <WordCount body={doc.body as never} />
              <BodyEditor
                key={editorKey}
                value={doc.body}
                onChange={(body) => setDoc((prev) => ({...prev, body}))}
                inserterOpen={inserterOpen}
                onInserterClose={() => setInserterOpen(false)}
              />
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
