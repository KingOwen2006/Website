import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {
  createStarterLogicBricks,
  defaultPropsFor,
  findSpec,
  generateUpbgeImportPython,
  normalizeLogicBricks,
  parseUpbgeLogicJson,
  UPBGE_ACTUATORS,
  UPBGE_CONTROLLERS,
  UPBGE_EXPORT_PYTHON_SCRIPT,
  UPBGE_SENSORS,
  type BrickPropValue,
  type LogicActuator,
  type LogicBricksData,
  type LogicController,
  type LogicFieldSpec,
  type LogicSensor,
} from '../../../../shared/upbge-logic-bricks'

type PendingWire = {
  fromKind: 'sensor' | 'controller'
  fromId: string
}

type WirePath = {
  key: string
  fromKind: 'sensor' | 'controller'
  fromId: string
  toKind: 'controller' | 'actuator'
  toId: string
  d: string
}

type Props = {
  title?: string
  objectName?: string
  caption?: string
  data?: string
  onChange: (patch: Record<string, unknown>) => void
}

function nextId(prefix: string, items: {id: string}[]) {
  let n = items.length + 1
  const used = new Set(items.map((item) => item.id))
  while (used.has(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: LogicFieldSpec
  value: BrickPropValue | undefined
  onChange: (next: BrickPropValue) => void
}) {
  const current = value ?? field.defaultValue
  if (field.type === 'boolean') {
    return (
      <label className="lb-field lb-field--check">
        <input
          type="checkbox"
          checked={Boolean(current)}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{field.label}</span>
      </label>
    )
  }
  if (field.type === 'select' && field.options) {
    return (
      <label className="lb-field">
        <span>{field.label}</span>
        <select value={String(current)} onChange={(event) => onChange(event.target.value)}>
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </label>
    )
  }
  if (field.type === 'number') {
    return (
      <label className="lb-field">
        <span>{field.label}</span>
        <input
          type="number"
          step="any"
          value={typeof current === 'number' ? current : Number(current) || 0}
          onChange={(event) => onChange(Number(event.target.value) || 0)}
        />
      </label>
    )
  }
  return (
    <label className="lb-field">
      <span>{field.label}</span>
      <input
        type="text"
        value={String(current)}
        placeholder={field.placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

export function LogicBricksEditor({title, objectName, caption, data: rawData, onChange}: Props) {
  const parsed = useMemo<LogicBricksData>(() => {
    if (typeof rawData === 'string' && rawData.trim()) {
      const fromJson = parseUpbgeLogicJson(rawData)
      if (fromJson) {
        return {
          ...fromJson,
          title: title ?? fromJson.title,
          objectName: objectName ?? fromJson.objectName,
          caption: caption ?? fromJson.caption,
        }
      }
    }
    return {
      ...createStarterLogicBricks(),
      ...(title !== undefined ? {title} : {}),
      ...(objectName !== undefined ? {objectName} : {}),
      ...(caption !== undefined ? {caption} : {}),
    }
  }, [rawData, title, objectName, caption])

  const [pendingWire, setPendingWire] = useState<PendingWire | null>(null)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [notice, setNotice] = useState('')
  const [wires, setWires] = useState<WirePath[]>([])
  const canvasRef = useRef<HTMLDivElement>(null)

  const commit = useCallback((next: LogicBricksData) => {
    const clean = normalizeLogicBricks(next)
    onChange({
      title: clean.title ?? '',
      objectName: clean.objectName ?? '',
      caption: clean.caption ?? '',
      data: JSON.stringify(clean),
    })
  }, [onChange])

  const flash = useCallback((msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice((prev) => (prev === msg ? '' : prev)), 2600)
  }, [])

  const recomputeWires = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const base = canvas.getBoundingClientRect()
    if (!base.width || !base.height) return
    const next: WirePath[] = []
    for (const link of parsed.links) {
      const outEl = canvas.querySelector<HTMLElement>(`[data-lb-out="${link.fromKind}:${CSS.escape(link.fromId)}"]`)
      const inEl = canvas.querySelector<HTMLElement>(`[data-lb-in="${link.toKind}:${CSS.escape(link.toId)}"]`)
      if (!outEl || !inEl) continue
      const a = outEl.getBoundingClientRect()
      const b = inEl.getBoundingClientRect()
      const x1 = a.left + a.width / 2 - base.left
      const y1 = a.top + a.height / 2 - base.top
      const x2 = b.left + b.width / 2 - base.left
      const y2 = b.top + b.height / 2 - base.top
      const dx = Math.max(26, Math.abs(x2 - x1) * 0.45)
      next.push({
        key: `${link.fromKind}:${link.fromId}->${link.toKind}:${link.toId}`,
        ...link,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
      })
    }
    setWires(next)
  }, [parsed])

  useLayoutEffect(() => {
    recomputeWires()
  }, [recomputeWires])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(recomputeWires)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [recomputeWires])

  const addSensor = (type: string) => {
    if (!type) return
    const spec = findSpec('sensor', type)
    const id = nextId('s', parsed.sensors)
    const sensor: LogicSensor = {
      id,
      name: spec?.label ?? type,
      type,
      expanded: true,
      pulseTrue: type === 'ALWAYS' || type === 'KEYBOARD',
      props: defaultPropsFor('sensor', type),
    }
    commit({...parsed, sensors: [...parsed.sensors, sensor]})
  }

  const addController = (type: string) => {
    if (!type) return
    const spec = findSpec('controller', type)
    const id = nextId('c', parsed.controllers)
    const controller: LogicController = {
      id,
      name: spec?.label ?? type,
      type,
      expanded: type === 'EXPRESSION' || type === 'PYTHON',
      state: 1,
      priority: false,
      props: defaultPropsFor('controller', type),
    }
    commit({...parsed, controllers: [...parsed.controllers, controller]})
  }

  const addActuator = (type: string) => {
    if (!type) return
    const spec = findSpec('actuator', type)
    const id = nextId('a', parsed.actuators)
    const actuator: LogicActuator = {
      id,
      name: spec?.label ?? type,
      type,
      expanded: true,
      props: defaultPropsFor('actuator', type),
    }
    commit({...parsed, actuators: [...parsed.actuators, actuator]})
  }

  const toggleWire = (fromKind: 'sensor' | 'controller', fromId: string, toKind: 'controller' | 'actuator', toId: string) => {
    const exists = parsed.links.some(
      (l) => l.fromKind === fromKind && l.fromId === fromId && l.toKind === toKind && l.toId === toId,
    )
    const links = exists
      ? parsed.links.filter((l) => !(l.fromKind === fromKind && l.fromId === fromId && l.toKind === toKind && l.toId === toId))
      : [...parsed.links, {fromKind, fromId, toKind, toId}]
    commit({...parsed, links})
    setPendingWire(null)
  }

  const handleOutputClick = (fromKind: 'sensor' | 'controller', fromId: string) => {
    if (pendingWire?.fromKind === fromKind && pendingWire.fromId === fromId) {
      setPendingWire(null)
      return
    }
    setPendingWire({fromKind, fromId})
  }

  const handleInputClick = (toKind: 'controller' | 'actuator', toId: string) => {
    if (!pendingWire) return
    if (pendingWire.fromKind === 'sensor' && toKind === 'controller') {
      toggleWire('sensor', pendingWire.fromId, 'controller', toId)
    } else if (pendingWire.fromKind === 'controller' && toKind === 'actuator') {
      toggleWire('controller', pendingWire.fromId, 'actuator', toId)
    }
  }

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      flash(label)
    } catch {
      flash('Could not access clipboard — check browser permissions.')
    }
  }

  const applyPastedJson = (raw: string) => {
    const imported = parseUpbgeLogicJson(raw)
    if (!imported) {
      flash('Invalid UPBGE Logic Bricks JSON. Run the exporter script in UPBGE first.')
      return
    }
    commit(imported)
    setPasteOpen(false)
    setPasteText('')
    flash(`Imported ${imported.sensors.length}S / ${imported.controllers.length}C / ${imported.actuators.length}A from UPBGE!`)
  }

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        const imported = parseUpbgeLogicJson(text)
        if (imported) {
          commit(imported)
          flash(`Pasted ${imported.sensors.length}S / ${imported.controllers.length}C / ${imported.actuators.length}A directly!`)
          return
        }
      }
      setPasteOpen(true)
      setPasteText(text)
    } catch {
      setPasteOpen((v) => !v)
    }
  }

  return (
    <div className="lb-editor" contentEditable={false}>
      <div className="lb-toolbar">
        <div className="lb-meta-inputs">
          <input
            className="lb-title-input"
            placeholder="Logic bricks title"
            value={parsed.title ?? ''}
            onChange={(event) => commit({...parsed, title: event.target.value})}
          />
          <input
            className="lb-object-input"
            placeholder="UPBGE Object (e.g. Player)"
            value={parsed.objectName ?? ''}
            onChange={(event) => commit({...parsed, objectName: event.target.value})}
          />
        </div>
        <div className="lb-actions">
          <button
            type="button"
            className="wp-button secondary"
            title="Copy a Python script to run inside UPBGE Scripting tab to copy your selected object's logic bricks"
            onClick={() => void copyText(UPBGE_EXPORT_PYTHON_SCRIPT, 'Copied UPBGE exporter Python script — run it in UPBGE!')}
          >
            Copy UPBGE Exporter
          </button>
          <button
            type="button"
            className="wp-button secondary"
            onClick={() => void pasteFromClipboard()}
          >
            Paste from UPBGE
          </button>
          <button
            type="button"
            className="wp-button secondary"
            onClick={() => void copyText(JSON.stringify(parsed, null, 2), 'Copied Logic Bricks JSON.')}
          >
            Copy JSON
          </button>
          <button
            type="button"
            className="wp-button secondary"
            onClick={() => void copyText(generateUpbgeImportPython(parsed), 'Copied UPBGE Python import script.')}
          >
            Copy Python
          </button>
        </div>
      </div>

      {notice ? <p className="lb-notice" role="status">{notice}</p> : null}

      {pasteOpen ? (
        <div className="lb-paste-drawer">
          <p>
            Run <strong>Copy UPBGE Exporter</strong> inside UPBGE’s Scripting tab with your object selected, then paste the copied JSON here:
          </p>
          <textarea
            rows={6}
            placeholder='{"title":"Player Logic Bricks","sensors":[...],"controllers":[...],"actuators":[...],"links":[...]}'
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            spellCheck={false}
          />
          <div className="lb-paste-actions">
            <button type="button" className="wp-button" onClick={() => applyPastedJson(pasteText)}>
              Import bricks
            </button>
            <button type="button" className="wp-button secondary" onClick={() => setPasteOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {pendingWire ? (
        <p className="lb-wire-hint" role="status">
          Click a {pendingWire.fromKind === 'sensor' ? 'Controller' : 'Actuator'} left socket (●) to connect or disconnect wire ·{' '}
          <button type="button" onClick={() => setPendingWire(null)}>Cancel</button>
        </p>
      ) : (
        <p className="lb-wire-hint">
          Click a right socket (●) then a left socket (●) to connect wires, or click any wire to remove it.
        </p>
      )}

      <div className="lb-canvas" ref={canvasRef}>
        <svg className="lb-wires">
          {wires.map((wire) => (
            <path
              key={wire.key}
              className="lb-wire"
              d={wire.d}
              onClick={() => toggleWire(wire.fromKind, wire.fromId, wire.toKind, wire.toId)}
            >
              <title>Click to disconnect wire</title>
            </path>
          ))}
        </svg>

        {/* SENSORS COLUMN */}
        <div className="lb-col">
          <div className="lb-col-head lb-col-head--sensor">
            <span>Sensors ({parsed.sensors.length})</span>
            <select
              aria-label="Add Sensor"
              value=""
              onChange={(event) => { addSensor(event.target.value); event.target.value = '' }}
            >
              <option value="">+ Add Sensor</option>
              {UPBGE_SENSORS.map((spec) => (
                <option key={spec.type} value={spec.type}>{spec.label}</option>
              ))}
            </select>
          </div>
          <div className="lb-col-list">
            {parsed.sensors.map((sensor) => {
              const spec = findSpec('sensor', sensor.type)
              const activeOut = pendingWire?.fromKind === 'sensor' && pendingWire.fromId === sensor.id
              return (
                <div key={sensor.id} className="lb-brick lb-brick--sensor">
                  <div className="lb-brick-head">
                    <button
                      type="button"
                      className="lb-collapse"
                      aria-label={sensor.expanded ? 'Collapse sensor' : 'Expand sensor'}
                      onClick={() => commit({
                        ...parsed,
                        sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, expanded: !s.expanded} : s)),
                      })}
                    >
                      {sensor.expanded ? '▾' : '▸'}
                    </button>
                    <span className="lb-brick-type">{spec?.label ?? sensor.type}</span>
                    <input
                      className="lb-brick-name"
                      aria-label="Sensor name"
                      value={sensor.name}
                      onChange={(event) => commit({
                        ...parsed,
                        sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, name: event.target.value} : s)),
                      })}
                    />
                    <button
                      type="button"
                      className="lb-delete"
                      aria-label={`Remove ${sensor.name}`}
                      onClick={() => commit({
                        ...parsed,
                        sensors: parsed.sensors.filter((s) => s.id !== sensor.id),
                        links: parsed.links.filter((l) => !(l.fromKind === 'sensor' && l.fromId === sensor.id)),
                      })}
                    >
                      ×
                    </button>
                    <button
                      type="button"
                      className={`lb-socket lb-socket--out${activeOut ? ' is-selected' : ''}`}
                      data-lb-out={`sensor:${sensor.id}`}
                      aria-label={`Connect wire from ${sensor.name}`}
                      onClick={() => handleOutputClick('sensor', sensor.id)}
                    />
                  </div>
                  {sensor.expanded ? (
                    <div className="lb-brick-body">
                      <div className="lb-sensor-flags">
                        <button
                          type="button"
                          className={sensor.pulseTrue ? 'is-on' : ''}
                          title="Activate TRUE level triggering (pulse mode)"
                          onClick={() => commit({
                            ...parsed,
                            sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, pulseTrue: !s.pulseTrue} : s)),
                          })}
                        >
                          ′′′
                        </button>
                        <button
                          type="button"
                          className={sensor.pulseFalse ? 'is-on' : ''}
                          title="Activate FALSE level triggering"
                          onClick={() => commit({
                            ...parsed,
                            sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, pulseFalse: !s.pulseFalse} : s)),
                          })}
                        >
                          ...
                        </button>
                        <label className="lb-skip" title="Skipped ticks between pulses">
                          Skip
                          <input
                            type="number"
                            min={0}
                            value={sensor.tickSkip ?? 0}
                            onChange={(event) => commit({
                              ...parsed,
                              sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, tickSkip: Math.max(0, Number(event.target.value) || 0)} : s)),
                            })}
                          />
                        </label>
                        <button
                          type="button"
                          className={sensor.level ? 'is-on' : ''}
                          onClick={() => commit({
                            ...parsed,
                            sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, level: !s.level} : s)),
                          })}
                        >
                          Lvl
                        </button>
                        <button
                          type="button"
                          className={sensor.tap ? 'is-on' : ''}
                          onClick={() => commit({
                            ...parsed,
                            sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, tap: !s.tap} : s)),
                          })}
                        >
                          Tap
                        </button>
                        <button
                          type="button"
                          className={sensor.invert ? 'is-on' : ''}
                          onClick={() => commit({
                            ...parsed,
                            sensors: parsed.sensors.map((s) => (s.id === sensor.id ? {...s, invert: !s.invert} : s)),
                          })}
                        >
                          Inv
                        </button>
                      </div>
                      {(spec?.fields ?? []).map((field) => (
                        <FieldInput
                          key={field.key}
                          field={field}
                          value={sensor.props?.[field.key]}
                          onChange={(val) => commit({
                            ...parsed,
                            sensors: parsed.sensors.map((s) =>
                              s.id === sensor.id ? {...s, props: {...(s.props ?? {}), [field.key]: val}} : s,
                            ),
                          })}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>

        {/* CONTROLLERS COLUMN */}
        <div className="lb-col">
          <div className="lb-col-head lb-col-head--controller">
            <span>Controllers ({parsed.controllers.length})</span>
            <select
              aria-label="Add Controller"
              value=""
              onChange={(event) => { addController(event.target.value); event.target.value = '' }}
            >
              <option value="">+ Add Controller</option>
              {UPBGE_CONTROLLERS.map((spec) => (
                <option key={spec.type} value={spec.type}>{spec.label}</option>
              ))}
            </select>
          </div>
          <div className="lb-col-list">
            {parsed.controllers.map((ctrl) => {
              const spec = findSpec('controller', ctrl.type)
              const canReceive = pendingWire?.fromKind === 'sensor'
              const activeOut = pendingWire?.fromKind === 'controller' && pendingWire.fromId === ctrl.id
              return (
                <div key={ctrl.id} className="lb-brick lb-brick--controller">
                  <div className="lb-brick-head">
                    <button
                      type="button"
                      className={`lb-socket lb-socket--in${canReceive ? ' is-target' : ''}`}
                      data-lb-in={`controller:${ctrl.id}`}
                      aria-label={`Connect wire to ${ctrl.name}`}
                      onClick={() => handleInputClick('controller', ctrl.id)}
                    />
                    {(spec?.fields.length ?? 0) > 0 ? (
                      <button
                        type="button"
                        className="lb-collapse"
                        aria-label={ctrl.expanded ? 'Collapse controller' : 'Expand controller'}
                        onClick={() => commit({
                          ...parsed,
                          controllers: parsed.controllers.map((c) => (c.id === ctrl.id ? {...c, expanded: !c.expanded} : c)),
                        })}
                      >
                        {ctrl.expanded ? '▾' : '▸'}
                      </button>
                    ) : null}
                    <span className="lb-brick-type">{spec?.shortLabel ?? spec?.label ?? ctrl.type}</span>
                    <input
                      className="lb-brick-name"
                      aria-label="Controller name"
                      value={ctrl.name}
                      onChange={(event) => commit({
                        ...parsed,
                        controllers: parsed.controllers.map((c) => (c.id === ctrl.id ? {...c, name: event.target.value} : c)),
                      })}
                    />
                    <button
                      type="button"
                      className={`lb-star${ctrl.priority ? ' is-on' : ''}`}
                      title="Mark controller for priority execution"
                      onClick={() => commit({
                        ...parsed,
                        controllers: parsed.controllers.map((c) => (c.id === ctrl.id ? {...c, priority: !c.priority} : c)),
                      })}
                    >
                      ★
                    </button>
                    <button
                      type="button"
                      className="lb-delete"
                      aria-label={`Remove ${ctrl.name}`}
                      onClick={() => commit({
                        ...parsed,
                        controllers: parsed.controllers.filter((c) => c.id !== ctrl.id),
                        links: parsed.links.filter(
                          (l) => !(l.fromKind === 'controller' && l.fromId === ctrl.id) && !(l.toKind === 'controller' && l.toId === ctrl.id),
                        ),
                      })}
                    >
                      ×
                    </button>
                    <button
                      type="button"
                      className={`lb-socket lb-socket--out${activeOut ? ' is-selected' : ''}`}
                      data-lb-out={`controller:${ctrl.id}`}
                      aria-label={`Connect wire from ${ctrl.name}`}
                      onClick={() => handleOutputClick('controller', ctrl.id)}
                    />
                  </div>
                  {ctrl.expanded && (spec?.fields.length ?? 0) > 0 ? (
                    <div className="lb-brick-body">
                      {(spec?.fields ?? []).map((field) => (
                        <FieldInput
                          key={field.key}
                          field={field}
                          value={ctrl.props?.[field.key]}
                          onChange={(val) => commit({
                            ...parsed,
                            controllers: parsed.controllers.map((c) =>
                              c.id === ctrl.id ? {...c, props: {...(c.props ?? {}), [field.key]: val}} : c,
                            ),
                          })}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>

        {/* ACTUATORS COLUMN */}
        <div className="lb-col">
          <div className="lb-col-head lb-col-head--actuator">
            <span>Actuators ({parsed.actuators.length})</span>
            <select
              aria-label="Add Actuator"
              value=""
              onChange={(event) => { addActuator(event.target.value); event.target.value = '' }}
            >
              <option value="">+ Add Actuator</option>
              {UPBGE_ACTUATORS.map((spec) => (
                <option key={spec.type} value={spec.type}>{spec.label}</option>
              ))}
            </select>
          </div>
          <div className="lb-col-list">
            {parsed.actuators.map((act) => {
              const spec = findSpec('actuator', act.type)
              const canReceive = pendingWire?.fromKind === 'controller'
              return (
                <div key={act.id} className="lb-brick lb-brick--actuator">
                  <div className="lb-brick-head">
                    <button
                      type="button"
                      className={`lb-socket lb-socket--in${canReceive ? ' is-target' : ''}`}
                      data-lb-in={`actuator:${act.id}`}
                      aria-label={`Connect wire to ${act.name}`}
                      onClick={() => handleInputClick('actuator', act.id)}
                    />
                    <button
                      type="button"
                      className="lb-collapse"
                      aria-label={act.expanded ? 'Collapse actuator' : 'Expand actuator'}
                      onClick={() => commit({
                        ...parsed,
                        actuators: parsed.actuators.map((a) => (a.id === act.id ? {...a, expanded: !a.expanded} : a)),
                      })}
                    >
                      {act.expanded ? '▾' : '▸'}
                    </button>
                    <span className="lb-brick-type">{spec?.label ?? act.type}</span>
                    <input
                      className="lb-brick-name"
                      aria-label="Actuator name"
                      value={act.name}
                      onChange={(event) => commit({
                        ...parsed,
                        actuators: parsed.actuators.map((a) => (a.id === act.id ? {...a, name: event.target.value} : a)),
                      })}
                    />
                    <button
                      type="button"
                      className="lb-delete"
                      aria-label={`Remove ${act.name}`}
                      onClick={() => commit({
                        ...parsed,
                        actuators: parsed.actuators.filter((a) => a.id !== act.id),
                        links: parsed.links.filter((l) => !(l.toKind === 'actuator' && l.toId === act.id)),
                      })}
                    >
                      ×
                    </button>
                  </div>
                  {act.expanded ? (
                    <div className="lb-brick-body">
                      {(spec?.fields ?? []).map((field) => (
                        <FieldInput
                          key={field.key}
                          field={field}
                          value={act.props?.[field.key]}
                          onChange={(val) => commit({
                            ...parsed,
                            actuators: parsed.actuators.map((a) =>
                              a.id === act.id ? {...a, props: {...(a.props ?? {}), [field.key]: val}} : a,
                            ),
                          })}
                        />
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <input
        className="lb-caption-input"
        placeholder="Optional caption explaining this UPBGE logic setup"
        value={parsed.caption ?? ''}
        onChange={(event) => commit({...parsed, caption: event.target.value})}
      />
    </div>
  )
}
