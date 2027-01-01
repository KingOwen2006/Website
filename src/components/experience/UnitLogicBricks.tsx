import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {
  findSpec,
  generateUpbgeImportPython,
  normalizeLogicBricks,
  parseUpbgeLogicJson,
  type BrickPropValue,
  type LogicBricksData,
} from '../../../shared/upbge-logic-bricks'

type Wire = {key: string; from: string; to: string; d: string}

function readData(value?: Record<string, unknown>): LogicBricksData {
  if (typeof value?.data === 'string' && value.data.trim()) {
    const parsed = parseUpbgeLogicJson(value.data)
    if (parsed) {
      return {
        ...parsed,
        title: typeof value.title === 'string' && value.title ? value.title : parsed.title,
        objectName: typeof value.objectName === 'string' && value.objectName ? value.objectName : parsed.objectName,
        caption: typeof value.caption === 'string' && value.caption ? value.caption : parsed.caption,
      }
    }
  }
  return normalizeLogicBricks(value ?? {})
}

function formatVal(val: BrickPropValue, options?: readonly {value: string; label: string}[]) {
  if (typeof val === 'boolean') return val ? 'On' : 'Off'
  if (options) {
    const found = options.find((opt) => opt.value === String(val))
    if (found) return found.label
  }
  return String(val)
}

function PropRows({column, type, props}: {column: 'sensor' | 'controller' | 'actuator'; type: string; props?: Record<string, BrickPropValue>}) {
  if (!props) return null
  const spec = findSpec(column, type)
  const fields = new Map((spec?.fields ?? []).map((f) => [f.key, f]))
  const entries = Object.entries(props).filter(([, v]) => v !== '' && v !== false && v !== '0, 0, 0')
  if (!entries.length) return null
  return (
    <div className="upbge-preview-props">
      {entries.map(([key, val]) => {
        const field = fields.get(key)
        return (
          <div key={key} className="upbge-preview-prop">
            <span>{field?.label ?? key.replace(/_/g, ' ')}</span>
            <code>{formatVal(val, field?.options)}</code>
          </div>
        )
      })}
    </div>
  )
}

export default function UnitLogicBricks({value}: {value?: Record<string, unknown>}) {
  const data = useMemo(() => readData(value), [value])
  const canvasRef = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<Wire[]>([])
  const [hovered, setHovered] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  const recompute = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const base = canvas.getBoundingClientRect()
    if (!base.width || !base.height) return
    const next: Wire[] = []
    for (const link of data.links) {
      const outEl = canvas.querySelector<HTMLElement>(`[data-pv-out="${link.fromKind}:${CSS.escape(link.fromId)}"]`)
      const inEl = canvas.querySelector<HTMLElement>(`[data-pv-in="${link.toKind}:${CSS.escape(link.toId)}"]`)
      if (!outEl || !inEl) continue
      const a = outEl.getBoundingClientRect()
      const b = inEl.getBoundingClientRect()
      const x1 = a.left + a.width / 2 - base.left
      const y1 = a.top + a.height / 2 - base.top
      const x2 = b.left + b.width / 2 - base.left
      const y2 = b.top + b.height / 2 - base.top
      const dx = Math.max(24, Math.abs(x2 - x1) * 0.45)
      next.push({
        key: `${link.fromKind}:${link.fromId}->${link.toKind}:${link.toId}`,
        from: `${link.fromKind}:${link.fromId}`,
        to: `${link.toKind}:${link.toId}`,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
      })
    }
    setWires(next)
  }, [data])

  useLayoutEffect(() => { recompute() }, [recompute])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(recompute)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [recompute])

  if (!data.sensors.length && !data.controllers.length && !data.actuators.length) return null

  const heading = data.title || (data.objectName ? `${data.objectName} · Logic Bricks` : 'UPBGE Logic Bricks')

  const copy = (mode: 'json' | 'python') => {
    const text = mode === 'python' ? generateUpbgeImportPython(data) : JSON.stringify(data, null, 2)
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(mode)
      window.setTimeout(() => setCopied((cur) => (cur === mode ? null : cur)), 1800)
    })
  }

  return (
    <figure className="upbge-preview-board" onMouseLeave={() => setHovered(null)}>
      <figcaption className="upbge-preview-bar">
        <div className="upbge-preview-title">
          <span className="upbge-preview-badge">UPBGE</span>
          <strong>{heading}</strong>
          {data.objectName ? <span className="upbge-preview-chip">{data.objectName}</span> : null}
        </div>
        <div className="upbge-preview-actions">
          <button type="button" onClick={() => copy('json')}>{copied === 'json' ? 'Copied JSON ✓' : 'Copy JSON'}</button>
          <button type="button" onClick={() => copy('python')}>{copied === 'python' ? 'Copied Python ✓' : 'Copy UPBGE Python'}</button>
        </div>
      </figcaption>
      <div className="upbge-preview-canvas" ref={canvasRef}>
        <svg className="upbge-preview-wires" aria-hidden="true">
          {wires.map((w) => {
            const active = hovered !== null && (w.from === hovered || w.to === hovered)
            const dim = hovered !== null && !active
            return <path key={w.key} d={w.d} className={`upbge-preview-wire${active ? ' is-active' : ''}${dim ? ' is-dim' : ''}`} />
          })}
        </svg>

        <div className="upbge-preview-col">
          <div className="upbge-preview-col-head is-sensor">Sensors <span>{data.sensors.length}</span></div>
          {data.sensors.map((s) => (
            <div key={s.id} className="upbge-preview-brick is-sensor" onMouseEnter={() => setHovered(`sensor:${s.id}`)}>
              <div className="upbge-preview-head">
                <span className="upbge-preview-type">{findSpec('sensor', s.type)?.label ?? s.type}</span>
                <strong>{s.name}</strong>
                <span className="upbge-preview-socket is-out" data-pv-out={`sensor:${s.id}`} />
              </div>
              <div className="upbge-preview-flags">
                {s.pulseTrue ? <span>′′′</span> : null}
                {s.pulseFalse ? <span>...</span> : null}
                {s.tickSkip ? <span>Skip:{s.tickSkip}</span> : null}
                {s.level ? <span>Lvl</span> : null}
                {s.tap ? <span>Tap</span> : null}
                {s.invert ? <span>Inv</span> : null}
              </div>
              <PropRows column="sensor" type={s.type} props={s.props} />
            </div>
          ))}
        </div>

        <div className="upbge-preview-col">
          <div className="upbge-preview-col-head is-controller">Controllers <span>{data.controllers.length}</span></div>
          {data.controllers.map((c) => (
            <div key={c.id} className="upbge-preview-brick is-controller" onMouseEnter={() => setHovered(`controller:${c.id}`)}>
              <div className="upbge-preview-head">
                <span className="upbge-preview-socket is-in" data-pv-in={`controller:${c.id}`} />
                <span className="upbge-preview-type">{findSpec('controller', c.type)?.shortLabel ?? c.type}</span>
                <strong>{c.name}</strong>
                {c.priority ? <span className="upbge-preview-star">★</span> : null}
                <span className="upbge-preview-socket is-out" data-pv-out={`controller:${c.id}`} />
              </div>
              <PropRows column="controller" type={c.type} props={c.props} />
            </div>
          ))}
        </div>

        <div className="upbge-preview-col">
          <div className="upbge-preview-col-head is-actuator">Actuators <span>{data.actuators.length}</span></div>
          {data.actuators.map((a) => (
            <div key={a.id} className="upbge-preview-brick is-actuator" onMouseEnter={() => setHovered(`actuator:${a.id}`)}>
              <div className="upbge-preview-head">
                <span className="upbge-preview-socket is-in" data-pv-in={`actuator:${a.id}`} />
                <span className="upbge-preview-type">{findSpec('actuator', a.type)?.label ?? a.type}</span>
                <strong>{a.name}</strong>
              </div>
              <PropRows column="actuator" type={a.type} props={a.props} />
            </div>
          ))}
        </div>
      </div>
      {data.caption ? <p className="upbge-preview-caption">{data.caption}</p> : null}
    </figure>
  )
}
