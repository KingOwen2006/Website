import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {parseUpbgeBlendNodes} from '../../../../shared/upbge-blend-parser'
import {
  LOGIC_NODE_CATEGORIES,
  UPBGE_NODE_TEMPLATES,
  createStarterLogicNodes,
  generateUpbgeNodesImportPython,
  instantiateNodeFromTemplate,
  nodeHeaderColor,
  normalizeLogicNodes,
  parseUpbgeLogicNodesInput,
  socketColor,
  socketLayout,
  socketWidget,
  type LogicNodeCategory,
  type LogicNodeItem,
  type LogicNodeLink,
  type LogicNodeSocket,
  type LogicNodeTreeData,
  type LogicSocketValue,
} from '../../../../shared/upbge-logic-nodes'

type LogicNodesEditorProps = {
  title?: string
  treeName?: string
  caption?: string
  data?: string
  onChange: (patch: {title?: string; treeName?: string; caption?: string; data?: string}) => void
}

type PendingWire = {fromNode: string; fromSocket: string; color: string}
type NoodlePath = {
  key: string
  link: LogicNodeLink
  d: string
  fromColor: string
  toColor: string
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`
}

function parseInitial(props: LogicNodesEditorProps): LogicNodeTreeData {
  if (props.data) {
    const parsed = parseUpbgeLogicNodesInput(props.data)
    if (parsed) {
      return {
        ...parsed,
        title: props.title ?? parsed.title ?? '',
        treeName: props.treeName ?? parsed.treeName ?? '',
        caption: props.caption ?? parsed.caption ?? '',
      }
    }
  }
  const starter = createStarterLogicNodes()
  return {
    ...starter,
    title: props.title ?? starter.title,
    treeName: props.treeName ?? starter.treeName,
    caption: props.caption ?? starter.caption,
  }
}

function fitTransform(nodes: LogicNodeItem[], width: number, height: number) {
  if (!nodes.length || !width || !height) return {tx: 24, ty: 24, zoom: 1}
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const n of nodes) {
    const nw = n.width ?? 180
    const stacked = n.inputs.filter((s) => socketLayout(s) === 'stacked').length
    const nh = n.collapsed ? 28 : 32 + (n.inputs.length + n.outputs.length) * 22 + stacked * 24 + (n.props?.length ?? 0) * 26 + 18
    minX = Math.min(minX, n.x)
    minY = Math.min(minY, n.y)
    maxX = Math.max(maxX, n.x + nw)
    maxY = Math.max(maxY, n.y + nh)
  }
  const pad = 44
  const contentW = Math.max(120, maxX - minX)
  const contentH = Math.max(120, maxY - minY)
  const zoom = Math.min(1, Math.max(0.25, Math.min((width - pad * 2) / contentW, (height - pad * 2) / contentH)))
  const tx = Math.round((width - contentW * zoom) / 2 - minX * zoom)
  const ty = Math.round((height - contentH * zoom) / 2 - minY * zoom)
  return {tx, ty, zoom: Number(zoom.toFixed(2))}
}

export function LogicNodesEditor(props: LogicNodesEditorProps) {
  const [tree, setTree] = useState<LogicNodeTreeData>(() => parseInitial(props))
  const [pending, setPending] = useState<PendingWire | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [addSearch, setAddSearch] = useState('')
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [status, setStatus] = useState('')
  const [view, setView] = useState({tx: 24, ty: 44, zoom: 1})
  const [noodles, setNoodles] = useState<NoodlePath[]>([])

  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const treeRef = useRef<LogicNodeTreeData>(tree)
  treeRef.current = tree
  const dragRef = useRef<
    | {kind: 'node'; nodeId: string; startClientX: number; startClientY: number; origX: number; origY: number; moved: boolean}
    | {kind: 'pan'; startClientX: number; startClientY: number; origTx: number; origTy: number}
    | null
  >(null)

  const commit = useCallback(
    (next: LogicNodeTreeData) => {
      setTree(next)
      props.onChange({
        title: next.title ?? '',
        treeName: next.treeName ?? '',
        caption: next.caption ?? '',
        data: JSON.stringify(next),
      })
    },
    [props],
  )

  const flash = useCallback((msg: string) => {
    setStatus(msg)
    window.setTimeout(() => setStatus((cur) => (cur === msg ? '' : cur)), 3400)
  }, [])

  const recomputeNoodles = useCallback(() => {
    const world = worldRef.current
    if (!world) return
    const worldRect = world.getBoundingClientRect()
    const zoom = view.zoom || 1
    const nodeMap = new Map(tree.nodes.map((n) => [n.id, n]))
    const paths: NoodlePath[] = []

    for (const link of tree.links) {
      const fromEl = world.querySelector<HTMLElement>(
        `[data-node-out="${CSS.escape(link.fromNode)}:${CSS.escape(link.fromSocket)}"]`,
      )
      const toEl = world.querySelector<HTMLElement>(
        `[data-node-in="${CSS.escape(link.toNode)}:${CSS.escape(link.toSocket)}"]`,
      )
      const srcNode = nodeMap.get(link.fromNode)
      const dstNode = nodeMap.get(link.toNode)
      if (!srcNode || !dstNode) continue
      const srcSock = srcNode.outputs.find((s) => s.id === link.fromSocket)
      const dstSock = dstNode.inputs.find((s) => s.id === link.toSocket)

      let x1 = srcNode.x + (srcNode.width ?? 200)
      let y1 = srcNode.y + 44
      let x2 = dstNode.x
      let y2 = dstNode.y + 44
      if (fromEl && toEl && (worldRect.width || worldRect.height)) {
        const a = fromEl.getBoundingClientRect()
        const b = toEl.getBoundingClientRect()
        x1 = (a.left + a.width / 2 - worldRect.left) / zoom
        y1 = (a.top + a.height / 2 - worldRect.top) / zoom
        x2 = (b.left + b.width / 2 - worldRect.left) / zoom
        y2 = (b.top + b.height / 2 - worldRect.top) / zoom
      }
      const dx = Math.max(42, Math.abs(x2 - x1) * 0.48)
      paths.push({
        key: `${link.fromNode}:${link.fromSocket}->${link.toNode}:${link.toSocket}`,
        link,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
        fromColor: srcSock ? socketColor(srcSock) : '#a1a1a1',
        toColor: dstSock ? socketColor(dstSock) : '#a1a1a1',
      })
    }
    setNoodles(paths)
  }, [tree.links, tree.nodes, view.zoom])

  useLayoutEffect(() => {
    recomputeNoodles()
  }, [recomputeNoodles])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    if (tree.nodes.length) {
      setView(fitTransform(tree.nodes, stage.clientWidth, stage.clientHeight))
    }
    const obs = new ResizeObserver(() => recomputeNoodles())
    obs.observe(stage)
    return () => obs.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const connectedInputs = useMemo(() => {
    const set = new Set<string>()
    for (const l of tree.links) set.add(`${l.toNode}:${l.toSocket}`)
    return set
  }, [tree.links])

  const filteredTemplates = useMemo(() => {
    const q = addSearch.trim().toLowerCase()
    const list = q
      ? UPBGE_NODE_TEMPLATES.filter(
          (t) =>
            t.label.toLowerCase().includes(q) ||
            t.bl_idname.toLowerCase().includes(q) ||
            LOGIC_NODE_CATEGORIES[t.category].label.toLowerCase().includes(q),
        )
      : UPBGE_NODE_TEMPLATES
    const grouped = new Map<LogicNodeCategory, typeof UPBGE_NODE_TEMPLATES>()
    for (const tpl of list) {
      const arr = grouped.get(tpl.category)
      if (arr) arr.push(tpl)
      else grouped.set(tpl.category, [tpl])
    }
    return [...grouped.entries()]
  }, [addSearch])

  const addNode = (blIdname: string) => {
    const tpl = UPBGE_NODE_TEMPLATES.find((t) => t.bl_idname === blIdname)
    if (!tpl) return
    const stage = stageRef.current
    const centerX = stage ? (stage.clientWidth * 0.35 - view.tx) / view.zoom : 80
    const centerY = stage ? (stage.clientHeight * 0.25 - view.ty) / view.zoom : 80
    const jitter = (tree.nodes.length % 5) * 26
    const node = instantiateNodeFromTemplate(tpl, makeId('n'), Math.max(20, centerX + jitter), Math.max(20, centerY + jitter))
    commit({...tree, nodes: [...tree.nodes, node]})
    setSelectedNodeId(node.id)
    setAddMenuOpen(false)
    setAddSearch('')
    flash(`Added ${tpl.label}`)
  }

  const removeNode = (nodeId: string) => {
    commit({
      ...tree,
      nodes: tree.nodes.filter((n) => n.id !== nodeId),
      links: tree.links.filter((l) => l.fromNode !== nodeId && l.toNode !== nodeId),
    })
    if (selectedNodeId === nodeId) setSelectedNodeId(null)
    if (pending?.fromNode === nodeId) setPending(null)
  }

  const updateNode = (nodeId: string, patch: Partial<LogicNodeItem>) => {
    commit({
      ...tree,
      nodes: tree.nodes.map((n) => (n.id === nodeId ? {...n, ...patch} : n)),
    })
  }

  const updateInputValue = (nodeId: string, socketId: string, value: LogicSocketValue) => {
    commit({
      ...tree,
      nodes: tree.nodes.map((n) =>
        n.id === nodeId
          ? {...n, inputs: n.inputs.map((s) => (s.id === socketId ? {...s, value} : s))}
          : n,
      ),
    })
  }

  const toggleLink = (fromNode: string, fromSocket: string, toNode: string, toSocket: string) => {
    if (fromNode === toNode) {
      setPending(null)
      return
    }
    const exists = tree.links.some(
      (l) => l.fromNode === fromNode && l.fromSocket === fromSocket && l.toNode === toNode && l.toSocket === toSocket,
    )
    if (exists) {
      commit({
        ...tree,
        links: tree.links.filter(
          (l) => !(l.fromNode === fromNode && l.fromSocket === fromSocket && l.toNode === toNode && l.toSocket === toSocket),
        ),
      })
      flash('Link removed')
    } else {
      const filtered = tree.links.filter((l) => !(l.toNode === toNode && l.toSocket === toSocket))
      commit({...tree, links: [...filtered, {fromNode, fromSocket, toNode, toSocket}]})
      flash('Linked sockets')
    }
    setPending(null)
  }

  const removeLink = (link: LogicNodeLink) => {
    commit({
      ...tree,
      links: tree.links.filter(
        (l) =>
          !(
            l.fromNode === link.fromNode &&
            l.fromSocket === link.fromSocket &&
            l.toNode === link.toNode &&
            l.toSocket === link.toSocket
          ),
      ),
    })
    flash('Disconnected noodle')
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    if (drag.kind === 'pan') {
      const dx = e.clientX - drag.startClientX
      const dy = e.clientY - drag.startClientY
      setView((v) => ({...v, tx: Math.round(drag.origTx + dx), ty: Math.round(drag.origTy + dy)}))
      return
    }
    const dx = (e.clientX - drag.startClientX) / (view.zoom || 1)
    const dy = (e.clientY - drag.startClientY) / (view.zoom || 1)
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) drag.moved = true
    const nx = Math.round((drag.origX + dx) / 4) * 4
    const ny = Math.round((drag.origY + dy) / 4) * 4
    setTree((prev) => {
      const next: LogicNodeTreeData = {
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === drag.nodeId ? {...n, x: nx, y: ny} : n)),
      }
      treeRef.current = next
      return next
    })
  }

  const handlePointerUp = () => {
    const drag = dragRef.current
    if (!drag) return
    dragRef.current = null
    if (drag.kind === 'node' && drag.moved) {
      const latest = treeRef.current
      props.onChange({
        title: latest.title ?? '',
        treeName: latest.treeName ?? '',
        caption: latest.caption ?? '',
        data: JSON.stringify(latest),
      })
      flash('Saved node layout')
    }
  }

  const fitView = () => {
    const stage = stageRef.current
    if (!stage) return
    setView(fitTransform(tree.nodes, stage.clientWidth, stage.clientHeight))
  }

  const copyText = (text: string, label: string) => {
    if (!navigator.clipboard?.writeText) {
      flash('Clipboard unavailable in this browser')
      return
    }
    void navigator.clipboard.writeText(text).then(
      () => flash(label),
      () => flash('Could not access clipboard'),
    )
  }

  const loadImportedTree = useCallback(
    (imported: LogicNodeTreeData, sourceLabel: string) => {
      const merged = normalizeLogicNodes({
        ...imported,
        title: imported.title || tree.title || '',
        treeName: imported.treeName || tree.treeName || '',
        caption: imported.caption ?? tree.caption ?? '',
      })
      commit(merged)
      setPasteOpen(false)
      setPasteText('')
      requestAnimationFrame(() => {
        const stage = stageRef.current
        if (stage) setView(fitTransform(merged.nodes, stage.clientWidth, stage.clientHeight))
      })
      flash(`Pasted ${merged.nodes.length} nodes & ${merged.links.length} links from ${sourceLabel}`)
    },
    [commit, flash, tree.caption, tree.title, tree.treeName],
  )

  const importFromUpbgeClipboard = useCallback(async () => {
    try {
      const res = await fetch('/api/upbge-clipboard', {cache: 'no-store'})
      const body = (await res.json()) as {ok?: boolean; tree?: LogicNodeTreeData; error?: string}
      if (res.ok && body.ok && body.tree && body.tree.nodes.length > 0) {
        loadImportedTree(body.tree, body.tree.treeName || 'UPBGE')
        return true
      }
      flash(body.error || 'Select nodes in UPBGE and press Ctrl+C first.')
      return false
    } catch {
      return false
    }
  }, [flash, loadImportedTree])

  const applyPastedInput = useCallback(
    async (raw: string) => {
      const parsed = parseUpbgeLogicNodesInput(raw)
      if (parsed && parsed.nodes.length) {
        loadImportedTree(parsed, parsed.treeName || 'clipboard')
        return true
      }
      // Standard UPBGE Ctrl+C writes %TEMP%/copybuffer_nodes.blend (not plain text).
      if (await importFromUpbgeClipboard()) return true
      setPasteOpen(true)
      return false
    },
    [importFromUpbgeClipboard, loadImportedTree],
  )

  const pasteFromUpbge = async () => {
    // 1) Try UPBGE's live copybuffer_nodes.blend directly first (Ctrl+C in UPBGE!)
    if (await importFromUpbgeClipboard()) return
    // 2) Fallback: check text clipboard for JSON or nl_*.py
    if (navigator.clipboard?.readText) {
      try {
        const text = await navigator.clipboard.readText()
        if (text.trim()) {
          const parsed = parseUpbgeLogicNodesInput(text)
          if (parsed && parsed.nodes.length) {
            loadImportedTree(parsed, parsed.treeName || 'clipboard')
            return
          }
        }
      } catch {
        // Fallback to manual paste overlay
      }
    }
    setPasteOpen(true)
  }

  const updateNodeProp = (nodeId: string, key: string, value: LogicSocketValue) => {
    commit({
      ...tree,
      nodes: tree.nodes.map((n) =>
        n.id === nodeId
          ? {...n, props: (n.props ?? []).map((p) => (p.key === key ? {...p, value} : p))}
          : n,
      ),
    })
  }

  const renderSocketControl = (node: LogicNodeItem, sock: LogicNodeSocket) => {
    const isLinked = connectedInputs.has(`${node.id}:${sock.id}`)
    const widget = socketWidget(sock)
    if (isLinked || widget === 'none') return null
    if (widget === 'xyz') {
      const parts = String(sock.value ?? 'True, True, True').split(',').map((p) => p.trim())
      return (
        <div className="unode-xyz" onPointerDown={(e) => e.stopPropagation()}>
          {['X', 'Y', 'Z'].map((axis, i) => {
            const on = /true|1/i.test(parts[i] ?? '')
            return (
              <button
                key={axis}
                type="button"
                className={on ? 'is-on' : ''}
                onClick={() => {
                  const next = ['X', 'Y', 'Z'].map((_, idx) => {
                    const current = /true|1/i.test(parts[idx] ?? '')
                    return (idx === i ? !current : current) ? 'True' : 'False'
                  })
                  updateInputValue(node.id, sock.id, next.join(', '))
                }}
              >
                {axis}
              </button>
            )
          })}
        </div>
      )
    }
    if (widget === 'bool' || typeof sock.value === 'boolean') {
      return (
        <label className="unode-bool" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={Boolean(sock.value)}
            onChange={(e) => updateInputValue(node.id, sock.id, e.target.checked)}
          />
        </label>
      )
    }
    if (sock.options?.length) {
      return (
        <select
          className="unode-input"
          value={String(sock.value ?? '')}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => updateInputValue(node.id, sock.id, e.target.value)}
        >
          {sock.options.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      )
    }
    if (widget === 'float' || typeof sock.value === 'number') {
      return (
        <input
          className="unode-input unode-input--num"
          type="number"
          step="any"
          value={typeof sock.value === 'number' ? sock.value : Number(sock.value) || 0}
          onPointerDown={(e) => e.stopPropagation()}
          onChange={(e) => updateInputValue(node.id, sock.id, Number(e.target.value) || 0)}
        />
      )
    }
    return (
      <input
        className={`unode-input${widget === 'object' ? ' unode-input--object' : ''}`}
        type="text"
        placeholder={widget === 'object' ? 'Object' : ''}
        value={sock.useOwner ? 'Owner' : String(sock.value ?? '')}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => updateInputValue(node.id, sock.id, e.target.value)}
      />
    )
  }

  return (
    <div
      className="unode-editor"
      contentEditable={false}
      onPaste={(e) => {
        if ((e.target as HTMLElement).closest('input, textarea, select')) return
        e.preventDefault()
        e.stopPropagation()
        const text = e.clipboardData?.getData('text/plain') ?? ''
        void applyPastedInput(text)
      }}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest('input, textarea, select')) return
        if (e.shiftKey && e.key.toLowerCase() === 'a') {
          e.preventDefault()
          setAddMenuOpen((v) => !v)
        } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedNodeId) {
          e.preventDefault()
          removeNode(selectedNodeId)
        } else if (e.key === 'Escape') {
          setPending(null)
          setAddMenuOpen(false)
          setPasteOpen(false)
        }
      }}
    >
      <div
        ref={stageRef}
        tabIndex={0}
        className={`unode-stage${pending ? ' is-wiring' : ''}`}
        aria-label="UPBGE Logic Node Editor canvas (press Shift+A to add nodes or Ctrl+V to paste from UPBGE)"
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            e.dataTransfer.dropEffect = 'copy'
          }
        }}
        onDrop={(e) => {
          const file = e.dataTransfer.files?.[0]
          if (!file) return
          e.preventDefault()
          e.stopPropagation()
          if (file.name.toLowerCase().endsWith('.blend')) {
            void file.arrayBuffer().then((buf) => {
              try {
                loadImportedTree(parseUpbgeBlendNodes(buf), file.name)
              } catch (err) {
                flash(err instanceof Error ? err.message : 'Could not parse .blend file')
              }
            })
            return
          }
          void file.text().then((text) => void applyPastedInput(text))
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('.unode-card, .unode-hud, .unode-overlay')) return
          e.currentTarget.focus()
          if (pending) setPending(null)
          setSelectedNodeId(null)
          dragRef.current = {
            kind: 'pan',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origTx: view.tx,
            origTy: view.ty,
          }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Minimal Blender-style floating HUD inside canvas */}
        <div className="unode-hud unode-hud--top">
          <button
            type="button"
            className="unode-hud-btn is-accent"
            title="Add UPBGE node (Shift+A)"
            onClick={() => { setPasteOpen(false); setAddMenuOpen((v) => !v) }}
          >
            + Add
          </button>
          <button
            type="button"
            className="unode-hud-btn is-primary"
            title="Paste nodes copied with Ctrl+C directly from UPBGE"
            onClick={() => { setAddMenuOpen(false); void pasteFromUpbge() }}
          >
            Paste from UPBGE
          </button>
          <button
            type="button"
            className="unode-hud-btn"
            title="Copy Python script to recreate this BGELogicTree inside UPBGE"
            onClick={() => copyText(generateUpbgeNodesImportPython(tree), 'Copied UPBGE Python importer')}
          >
            Copy Python
          </button>
        </div>

        <div className="unode-hud unode-hud--bottom">
          <span className="unode-hud-status">
            {pending
              ? 'Click an input socket to connect…'
              : status || `${tree.nodes.length} nodes · ${tree.links.length} links · Ctrl+C in UPBGE → Ctrl+V here`}
          </span>
          <div className="unode-zoom">
            <button
              type="button"
              title="Zoom out"
              onClick={() => setView((v) => ({...v, zoom: Math.max(0.25, Number((v.zoom - 0.15).toFixed(2)))}))}
            >
              −
            </button>
            <span>{Math.round(view.zoom * 100)}%</span>
            <button
              type="button"
              title="Zoom in"
              onClick={() => setView((v) => ({...v, zoom: Math.min(1.6, Number((v.zoom + 0.15).toFixed(2)))}))}
            >
              +
            </button>
            <button type="button" onClick={fitView}>Fit</button>
          </div>
        </div>

        {addMenuOpen ? (
          <div className="unode-overlay unode-add-panel" onPointerDown={(e) => e.stopPropagation()}>
            <div className="unode-add-head">
              <input
                type="search"
                placeholder="Search UPBGE nodes (Key Down, Translate, Raycast, Play Action…)"
                value={addSearch}
                onChange={(e) => setAddSearch(e.target.value)}
                autoFocus
              />
              <button type="button" className="unode-hud-btn" onClick={() => setAddMenuOpen(false)}>×</button>
            </div>
            <div className="unode-add-grid">
              {filteredTemplates.map(([cat, items]) => (
                <div key={cat} className="unode-add-group">
                  <div className="unode-add-group-head" style={{borderColor: LOGIC_NODE_CATEGORIES[cat].color}}>
                    <span className="unode-cat-dot" style={{background: LOGIC_NODE_CATEGORIES[cat].color}} />
                    {LOGIC_NODE_CATEGORIES[cat].label}
                  </div>
                  <div className="unode-add-list">
                    {items.map((tpl) => (
                      <button key={tpl.bl_idname} type="button" className="unode-add-item" onClick={() => addNode(tpl.bl_idname)}>
                        <strong>{tpl.label}</strong>
                        <span>{tpl.bl_idname}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {pasteOpen ? (
          <div className="unode-overlay unode-paste-box" onPointerDown={(e) => e.stopPropagation()}>
            <p>
              Select your nodes in <strong>UPBGE</strong> and press <strong>Ctrl+C</strong>, then click <strong>Paste from UPBGE</strong> (or drop a <code>.blend</code> file / paste JSON or <code>nl_*.py</code> below):
            </p>
            <textarea
              rows={4}
              autoFocus
              placeholder='Paste JSON or UPBGE nl_*.py here, or drag & drop copybuffer_nodes.blend…'
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <div className="unode-paste-actions">
              <button type="button" className="unode-hud-btn is-primary" onClick={() => void importFromUpbgeClipboard()}>
                Read UPBGE Ctrl+C Buffer
              </button>
              <button type="button" className="unode-hud-btn is-accent" onClick={() => void applyPastedInput(pasteText)}>
                Import Text
              </button>
              <button type="button" className="unode-hud-btn" onClick={() => setPasteOpen(false)}>Close</button>
            </div>
          </div>
        ) : null}

        <div
          ref={worldRef}
          className="unode-world"
          style={{transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.zoom})`}}
        >
          <svg className="unode-wires" width="10000" height="8000" viewBox="0 0 10000 8000">
            <defs>
              {noodles.map((n, idx) => (
                <linearGradient key={n.key} id={`unode-grad-${idx}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={n.fromColor} />
                  <stop offset="100%" stopColor={n.toColor} />
                </linearGradient>
              ))}
            </defs>
            {noodles.map((n, idx) => (
              <g key={n.key} className="unode-noodle-group" onClick={() => removeLink(n.link)}>
                <path d={n.d} className="unode-noodle-hit" />
                <path d={n.d} className="unode-noodle-shadow" />
                <path d={n.d} className="unode-noodle" stroke={`url(#unode-grad-${idx})`} />
              </g>
            ))}
          </svg>

          {tree.nodes.map((node) => {
            const headerBg = nodeHeaderColor(node)
            const isSelected = selectedNodeId === node.id
            return (
              <div
                key={node.id}
                className={`unode-card${isSelected ? ' is-selected' : ''}${node.collapsed ? ' is-collapsed' : ''}`}
                style={{left: node.x, top: node.y, width: node.width ?? 200}}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  setSelectedNodeId(node.id)
                  if ((e.target as HTMLElement).closest('button, input, select, label')) return
                  dragRef.current = {
                    kind: 'node',
                    nodeId: node.id,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: node.x,
                    origY: node.y,
                    moved: false,
                  }
                  stageRef.current?.setPointerCapture(e.pointerId)
                }}
              >
                <div
                  className="unode-header"
                  style={{background: headerBg}}
                >
                  <button
                    type="button"
                    className="unode-collapse"
                    title={node.collapsed ? 'Expand node' : 'Collapse node'}
                    onClick={() => updateNode(node.id, {collapsed: !node.collapsed})}
                  >
                    {node.collapsed ? '▸' : '▾'}
                  </button>
                  <input
                    className="unode-label-input"
                    value={node.label}
                    title={node.bl_idname}
                    onChange={(e) => updateNode(node.id, {label: e.target.value})}
                  />
                  <button
                    type="button"
                    className="unode-icon-btn is-del"
                    title="Delete node"
                    onClick={() => removeNode(node.id)}
                  >
                    ×
                  </button>
                </div>

                {!node.collapsed ? (
                  <div className="unode-body">
                    {node.outputs.length ? (
                      <div className="unode-sockets unode-sockets--out">
                        {node.outputs.map((sock) => {
                          const col = socketColor(sock)
                          const isPending = pending?.fromNode === node.id && pending?.fromSocket === sock.id
                          return (
                            <div key={sock.id} className="unode-row unode-row--out">
                              <span className="unode-sock-label">{sock.name}</span>
                              <button
                                type="button"
                                className={`unode-socket unode-socket--out${isPending ? ' is-pending' : ''}`}
                                data-node-out={`${node.id}:${sock.id}`}
                                style={{background: col}}
                                title={`Output: ${sock.name} (${sock.type}) — click to wire`}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setPending(isPending ? null : {fromNode: node.id, fromSocket: sock.id, color: col})
                                }}
                              />
                            </div>
                          )
                        })}
                      </div>
                    ) : null}

                    {(node.props ?? []).map((prop) => (
                      prop.kind === 'bool' ? (
                        <label key={prop.key} className="unode-prop" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={Boolean(prop.value)}
                            onChange={(e) => updateNodeProp(node.id, prop.key, e.target.checked)}
                          />
                          <span>{prop.label}</span>
                        </label>
                      ) : (
                        <select
                          key={prop.key}
                          className="unode-dropdown"
                          value={String(prop.value)}
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateNodeProp(node.id, prop.key, e.target.value)}
                        >
                          {(prop.options?.length ? prop.options : [String(prop.value)]).map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      )
                    ))}

                    {node.inputs.length ? (
                      <div className="unode-sockets unode-sockets--in">
                        {node.inputs.map((sock) => {
                          const col = socketColor(sock)
                          const linked = connectedInputs.has(`${node.id}:${sock.id}`)
                          const layout = socketLayout(sock)
                          const widget = socketWidget(sock)
                          const socketBtn = (
                            <button
                              type="button"
                              className={`unode-socket unode-socket--in${pending ? ' is-target' : ''}`}
                              data-node-in={`${node.id}:${sock.id}`}
                              style={{background: col}}
                              title={`Input: ${sock.name || sock.type} (${sock.type})${pending ? ' — click to connect' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                if (pending) {
                                  toggleLink(pending.fromNode, pending.fromSocket, node.id, sock.id)
                                } else if (linked) {
                                  commit({
                                    ...tree,
                                    links: tree.links.filter((l) => !(l.toNode === node.id && l.toSocket === sock.id)),
                                  })
                                  flash(`Unplugged ${sock.name || sock.type}`)
                                }
                              }}
                            />
                          )
                          if (layout === 'stacked') {
                            return (
                              <div key={sock.id} className={`unode-stack${linked ? ' is-linked' : ''}`}>
                                <div className="unode-row unode-row--in">
                                  {socketBtn}
                                  <span className="unode-sock-label">{sock.name}</span>
                                  {widget === 'object' ? <span className="unode-owner" title="Use Owner">☺</span> : null}
                                </div>
                                {!linked ? renderSocketControl(node, sock) : null}
                              </div>
                            )
                          }
                          return (
                            <div key={sock.id} className={`unode-row unode-row--in${linked ? ' is-linked' : ''}`}>
                              {socketBtn}
                              <span className="unode-sock-label">{sock.name}</span>
                              {renderSocketControl(node, sock)}
                            </div>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
