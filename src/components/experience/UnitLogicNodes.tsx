import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {
  generateUpbgeNodesImportPython,
  nodeHeaderColor,
  normalizeLogicNodes,
  parseUpbgeLogicNodesJson,
  socketColor,
  socketLayout,
  socketWidget,
  type LogicNodeItem,
  type LogicNodeSocket,
  type LogicNodeTreeData,
} from '../../../shared/upbge-logic-nodes'

type Noodle = {
  key: string
  fromNode: string
  toNode: string
  d: string
  fromColor: string
  toColor: string
}

function formatSocketValue(sock: LogicNodeSocket): string {
  if (sock.useOwner) return 'Owner'
  if (typeof sock.value === 'boolean') return sock.value ? 'True' : 'False'
  return String(sock.value ?? '')
}

function PreviewInput({nodeId, sock, linked}: {nodeId: string; sock: LogicNodeSocket; linked: boolean}) {
  const widget = socketWidget(sock)
  const layout = socketLayout(sock)
  const text = formatSocketValue(sock)
  const field = linked || widget === 'none' ? null : widget === 'object' ? (
    <div className="upbge-node-field upbge-node-field--object">
      <span className="upbge-node-field-icon" aria-hidden="true">▣</span>
      <span>{text || 'Object'}</span>
      <span className="upbge-node-field-icon" aria-hidden="true">⌖</span>
    </div>
  ) : widget === 'xyz' ? (
    <div className="upbge-node-xyz">
      {['X', 'Y', 'Z'].map((axis, i) => (
        <span key={axis} className={/true|1/i.test(text.split(',')[i]?.trim() ?? '') ? 'is-on' : ''}>{axis}</span>
      ))}
    </div>
  ) : widget === 'bool' ? (
    <span className={`upbge-node-check${sock.value ? ' is-on' : ''}`} />
  ) : text !== '' || widget === 'property' || widget === 'string' ? (
    <div className="upbge-node-field">{text}</div>
  ) : null

  const socket = (
    <span
      className="upbge-node-socket upbge-node-socket--in"
      data-ln-in={`${nodeId}:${sock.id}`}
      style={{background: socketColor(sock)}}
    />
  )

  if (layout === 'stacked') {
    return (
      <div className="upbge-node-stack">
        <div className="upbge-node-row upbge-node-row--in">
          {socket}
          <span>{sock.name}</span>
          {widget === 'object' ? <span className="upbge-node-owner" aria-hidden="true">☺</span> : null}
        </div>
        {field}
      </div>
    )
  }

  return (
    <div className="upbge-node-row upbge-node-row--in">
      {socket}
      <span>{sock.name}</span>
      {field}
    </div>
  )
}

function readTree(value?: Record<string, unknown>): LogicNodeTreeData {
  if (typeof value?.data === 'string' && value.data.trim()) {
    const parsed = parseUpbgeLogicNodesJson(value.data)
    if (parsed) {
      return {
        ...parsed,
        title: typeof value.title === 'string' && value.title ? value.title : parsed.title,
        treeName: typeof value.treeName === 'string' && value.treeName ? value.treeName : parsed.treeName,
        caption: typeof value.caption === 'string' && value.caption ? value.caption : parsed.caption,
      }
    }
  }
  return normalizeLogicNodes(value ?? {})
}

function computeFit(nodes: LogicNodeItem[], width: number, height: number) {
  if (!nodes.length || !width || !height) return {tx: 24, ty: 24, zoom: 1}
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const n of nodes) {
    const nw = n.width ?? 180
    const stacked = n.inputs.filter((s) => socketLayout(s) === 'stacked').length
    const nh = n.collapsed ? 28 : 32 + (n.inputs.length + n.outputs.length) * 22 + stacked * 24 + (n.props?.length ?? 0) * 26 + 16
    minX = Math.min(minX, n.x)
    minY = Math.min(minY, n.y)
    maxX = Math.max(maxX, n.x + nw)
    maxY = Math.max(maxY, n.y + nh)
  }
  const pad = 28
  const cw = Math.max(140, maxX - minX)
  const ch = Math.max(120, maxY - minY)
  const zoom = Math.min(1, Math.max(0.25, Math.min((width - pad * 2) / cw, (height - pad * 2) / ch)))
  return {
    tx: Math.round((width - cw * zoom) / 2 - minX * zoom),
    ty: Math.round((height - ch * zoom) / 2 - minY * zoom),
    zoom: Number(zoom.toFixed(2)),
  }
}

export default function UnitLogicNodes({value}: {value?: Record<string, unknown>}) {
  const data = useMemo(() => readTree(value), [value])
  const [nodes, setNodes] = useState<LogicNodeItem[]>(() => data.nodes)
  const [dragged, setDragged] = useState(false)
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const worldRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<
    | {kind: 'pan'; startX: number; startY: number; origTx: number; origTy: number}
    | {kind: 'node'; nodeId: string; startX: number; startY: number; origX: number; origY: number}
    | null
  >(null)
  const [view, setView] = useState({tx: 16, ty: 16, zoom: 1})
  const [noodles, setNoodles] = useState<Noodle[]>([])
  const [hoveredNode, setHoveredNode] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const gradPrefix = useMemo(() => `uln-${Math.random().toString(36).slice(2, 7)}`, [])

  useEffect(() => {
    setNodes(data.nodes)
    setDragged(false)
  }, [data])

  const connectedInputs = useMemo(() => {
    const set = new Set<string>()
    for (const l of data.links) set.add(`${l.toNode}:${l.toSocket}`)
    return set
  }, [data.links])

  const fit = useCallback(
    (targetNodes: LogicNodeItem[] = nodes) => {
      const stage = stageRef.current
      if (!stage) return
      setView(computeFit(targetNodes, stage.clientWidth, stage.clientHeight))
    },
    [nodes],
  )

  useEffect(() => {
    fit(data.nodes)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const recompute = useCallback(() => {
    const world = worldRef.current
    if (!world) return
    const base = world.getBoundingClientRect()
    const zoom = view.zoom || 1
    const nodeMap = new Map(nodes.map((n) => [n.id, n]))
    const next: Noodle[] = []
    for (const l of data.links) {
      const aEl = world.querySelector<HTMLElement>(`[data-ln-out="${CSS.escape(l.fromNode)}:${CSS.escape(l.fromSocket)}"]`)
      const bEl = world.querySelector<HTMLElement>(`[data-ln-in="${CSS.escape(l.toNode)}:${CSS.escape(l.toSocket)}"]`)
      const src = nodeMap.get(l.fromNode)
      const dst = nodeMap.get(l.toNode)
      if (!src || !dst) continue
      const srcSock = src.outputs.find((s) => s.id === l.fromSocket)
      const dstSock = dst.inputs.find((s) => s.id === l.toSocket)
      let x1 = src.x + (src.width ?? 200)
      let y1 = src.y + 44
      let x2 = dst.x
      let y2 = dst.y + 44
      if (aEl && bEl && (base.width || base.height)) {
        const a = aEl.getBoundingClientRect()
        const b = bEl.getBoundingClientRect()
        x1 = (a.left + a.width / 2 - base.left) / zoom
        y1 = (a.top + a.height / 2 - base.top) / zoom
        x2 = (b.left + b.width / 2 - base.left) / zoom
        y2 = (b.top + b.height / 2 - base.top) / zoom
      }
      const dx = Math.max(40, Math.abs(x2 - x1) * 0.48)
      next.push({
        key: `${l.fromNode}:${l.fromSocket}->${l.toNode}:${l.toSocket}`,
        fromNode: l.fromNode,
        toNode: l.toNode,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
        fromColor: srcSock ? socketColor(srcSock) : '#a1a1a1',
        toColor: dstSock ? socketColor(dstSock) : '#a1a1a1',
      })
    }
    setNoodles(next)
  }, [data.links, nodes, view.zoom])

  useLayoutEffect(() => {
    recompute()
  }, [recompute])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const obs = new ResizeObserver(() => recompute())
    obs.observe(stage)
    return () => obs.disconnect()
  }, [recompute])

  if (!nodes.length) return null

  const heading = data.title || (data.treeName ? `${data.treeName} · Logic Nodes` : 'UPBGE Logic Nodes')

  const copy = (mode: 'json' | 'python') => {
    const text = mode === 'python' ? generateUpbgeNodesImportPython(data) : JSON.stringify(data, null, 2)
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(mode)
      window.setTimeout(() => setCopied((cur) => (cur === mode ? null : cur)), 1800)
    })
  }

  return (
    <figure className="upbge-nodes-board" onMouseLeave={() => setHoveredNode(null)}>
      <figcaption className="upbge-nodes-bar">
        <div className="upbge-nodes-title">
          <span className="upbge-nodes-badge">UPBGE NODES</span>
          <strong>{heading}</strong>
          {data.treeName && data.treeName !== heading ? <span className="upbge-nodes-chip">{data.treeName}</span> : null}
        </div>
        <div className="upbge-nodes-actions">
          <div className="upbge-nodes-zoom">
            <button type="button" onClick={() => setView((v) => ({...v, zoom: Math.max(0.25, Number((v.zoom - 0.15).toFixed(2)))}))}>−</button>
            <span>{Math.round(view.zoom * 100)}%</span>
            <button type="button" onClick={() => setView((v) => ({...v, zoom: Math.min(1.5, Number((v.zoom + 0.15).toFixed(2)))}))}>+</button>
            <button type="button" onClick={() => fit()}>Fit</button>
            {dragged ? (
              <button
                type="button"
                title="Reset nodes back to saved positions"
                onClick={() => {
                  setNodes(data.nodes)
                  setDragged(false)
                  fit(data.nodes)
                }}
              >
                Reset
              </button>
            ) : null}
          </div>
          <button type="button" className="upbge-nodes-btn" onClick={() => copy('json')}>
            {copied === 'json' ? 'Copied JSON ✓' : 'Copy JSON'}
          </button>
          <button type="button" className="upbge-nodes-btn" onClick={() => copy('python')}>
            {copied === 'python' ? 'Copied Python ✓' : 'Copy UPBGE Python'}
          </button>
        </div>
      </figcaption>

      <div
        ref={stageRef}
        className="upbge-nodes-stage"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('.upbge-node')) return
          dragRef.current = {kind: 'pan', startX: e.clientX, startY: e.clientY, origTx: view.tx, origTy: view.ty}
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const drag = dragRef.current
          if (!drag) return
          if (drag.kind === 'pan') {
            setView((v) => ({
              ...v,
              tx: Math.round(drag.origTx + (e.clientX - drag.startX)),
              ty: Math.round(drag.origTy + (e.clientY - drag.startY)),
            }))
            return
          }
          const dx = (e.clientX - drag.startX) / (view.zoom || 1)
          const dy = (e.clientY - drag.startY) / (view.zoom || 1)
          const nx = Math.round(drag.origX + dx)
          const ny = Math.round(drag.origY + dy)
          setDragged(true)
          setNodes((prev) => prev.map((n) => (n.id === drag.nodeId ? {...n, x: nx, y: ny} : n)))
        }}
        onPointerUp={() => {
          dragRef.current = null
          setActiveNodeId(null)
        }}
      >
        <div
          ref={worldRef}
          className="upbge-nodes-world"
          style={{transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.zoom})`}}
        >
          <svg className="upbge-nodes-wires" width="10000" height="8000" viewBox="0 0 10000 8000" aria-hidden="true">
            <defs>
              {noodles.map((n, idx) => (
                <linearGradient key={n.key} id={`${gradPrefix}-${idx}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={n.fromColor} />
                  <stop offset="100%" stopColor={n.toColor} />
                </linearGradient>
              ))}
            </defs>
            {noodles.map((n, idx) => {
              const active = hoveredNode !== null && (n.fromNode === hoveredNode || n.toNode === hoveredNode)
              const dim = hoveredNode !== null && !active
              return (
                <g key={n.key} className={`upbge-nodes-noodle-g${active ? ' is-active' : ''}${dim ? ' is-dim' : ''}`}>
                  <path d={n.d} className="upbge-nodes-noodle-shadow" />
                  <path d={n.d} className="upbge-nodes-noodle" stroke={`url(#${gradPrefix}-${idx})`} />
                </g>
              )
            })}
          </svg>

          {nodes.map((node) => (
            <div
              key={node.id}
              className={`upbge-node${node.collapsed ? ' is-collapsed' : ''}${activeNodeId === node.id ? ' is-dragging' : ''}`}
              style={{left: node.x, top: node.y, width: node.width ?? 200}}
              onMouseEnter={() => setHoveredNode(node.id)}
              onPointerDown={(e) => {
                e.stopPropagation()
                setActiveNodeId(node.id)
                dragRef.current = {
                  kind: 'node',
                  nodeId: node.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: node.x,
                  origY: node.y,
                }
                stageRef.current?.setPointerCapture(e.pointerId)
              }}
            >
              <div className="upbge-node-head" style={{background: nodeHeaderColor(node)}} title={node.bl_idname}>
                <span className="upbge-node-caret">{node.collapsed ? '▸' : '▾'}</span>
                <span>{node.label}</span>
              </div>
              {!node.collapsed ? (
                <div className="upbge-node-body">
                  {node.outputs.map((sock) => (
                    <div key={sock.id} className="upbge-node-row upbge-node-row--out">
                      <span>{sock.name}</span>
                      <span
                        className="upbge-node-socket upbge-node-socket--out"
                        data-ln-out={`${node.id}:${sock.id}`}
                        style={{background: socketColor(sock)}}
                      />
                    </div>
                  ))}
                  {(node.props ?? []).map((prop) => (
                    prop.kind === 'bool' ? (
                      <div key={prop.key} className="upbge-node-prop">
                        <span className={`upbge-node-check${prop.value ? ' is-on' : ''}`} />
                        <span>{prop.label}</span>
                      </div>
                    ) : (
                      <div key={prop.key} className="upbge-node-dropdown">
                        {String(prop.value)}
                        <span>▾</span>
                      </div>
                    )
                  ))}
                  {node.inputs.map((sock) => {
                    const linked = connectedInputs.has(`${node.id}:${sock.id}`)
                    return (
                      <PreviewInput
                        key={sock.id}
                        nodeId={node.id}
                        sock={sock}
                        linked={linked}
                      />
                    )
                  })}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {data.caption ? <p className="upbge-nodes-caption">{data.caption}</p> : null}
    </figure>
  )
}
