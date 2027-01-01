/**
 * Authentic UPBGE Logic Nodes (bge_netlogic / BGELogicTree) model, socket palette,
 * node catalog, and bidirectional UPBGE Python exporter/importer.
 *
 * Socket colors match UPBGE/UPBGE-logicnodes (editor/sockets/*.py).
 */

export type LogicSocketType =
  | 'CONDITION'
  | 'FLOAT'
  | 'INTEGER'
  | 'BOOLEAN'
  | 'STRING'
  | 'VECTOR'
  | 'ROTATION'
  | 'COLOR'
  | 'OBJECT'
  | 'MATERIAL'
  | 'MESH'
  | 'COLLECTION'
  | 'SCENE'
  | 'LIST'
  | 'DICTIONARY'
  | 'PYTHON'
  | 'TEXT'
  | 'GEOTREE'
  | 'UI'
  | 'SOUND'
  | 'GENERIC'

export type LogicNodeCategory =
  | 'events'
  | 'input'
  | 'conditions'
  | 'values'
  | 'transform'
  | 'physics'
  | 'animation'
  | 'objects'
  | 'sound_ui'
  | 'python'
  | 'custom'

export type LogicSocketValue = string | number | boolean

export type LogicNodeSocket = {
  id: string
  name: string
  type: LogicSocketType
  /** Optional raw UPBGE socket bl_idname (e.g. NLConditionSocket) preserved from exports */
  bl_idname?: string
  /** Optional custom hex color preserved from UPBGE exports */
  color?: string
  value?: LogicSocketValue
  options?: string[]
  hidden?: boolean
  /** UPBGE object sockets can target the tree owner instead of a named object */
  useOwner?: boolean
}

export type LogicNodeProp = {
  key: string
  label: string
  value: LogicSocketValue
  kind: 'enum' | 'bool' | 'string' | 'number'
  options?: string[]
}

export type LogicNodeItem = {
  id: string
  bl_idname: string
  label: string
  category: LogicNodeCategory
  x: number
  y: number
  width?: number
  color?: string
  collapsed?: boolean
  inputs: LogicNodeSocket[]
  outputs: LogicNodeSocket[]
  /** Node buttons drawn by UPBGE `draw_buttons` (mode, operator, value_type, clamp, …) */
  props?: LogicNodeProp[]
}

export type LogicSocketWidget = 'object' | 'property' | 'xyz' | 'float' | 'bool' | 'string' | 'vector' | 'color' | 'enum' | 'none'

export type LogicNodeLink = {
  fromNode: string
  fromSocket: string
  toNode: string
  toSocket: string
}

export type LogicNodeTreeData = {
  version: 1
  title?: string
  treeName?: string
  caption?: string
  nodes: LogicNodeItem[]
  links: LogicNodeLink[]
}

export type LogicNodeTemplate = {
  bl_idname: string
  label: string
  category: LogicNodeCategory
  width?: number
  inputs: Omit<LogicNodeSocket, 'id'>[]
  outputs: Omit<LogicNodeSocket, 'id'>[]
}

/** Exact official UPBGE bge_netlogic socket colors (RGB -> hex) */
export const UPBGE_SOCKET_COLORS: Record<LogicSocketType, string> = {
  CONDITION: '#e64d4d',
  GENERIC: '#a1a1a1',
  FLOAT: '#a1a1a1',
  BOOLEAN: '#cca6d6',
  INTEGER: '#598c5c',
  COLOR: '#c7c729',
  LIST: '#bda67a',
  DICTIONARY: '#947abd',
  OBJECT: '#ed9e5c',
  MATERIAL: '#eb7582',
  GEOTREE: '#73cc94',
  TEXT: '#633863',
  MESH: '#00d6a3',
  UI: '#00d6a3',
  COLLECTION: '#f5f5f5',
  SCENE: '#808099',
  VECTOR: '#6363c7',
  ROTATION: '#a663c7',
  PYTHON: '#33b3ff',
  STRING: '#70b2ff',
  SOUND: '#5cc4b8',
}

export const LOGIC_NODE_CATEGORIES: Record<LogicNodeCategory, {label: string; color: string}> = {
  events: {label: 'Events', color: '#8f2d32'},
  input: {label: 'Input', color: '#8c3b56'},
  conditions: {label: 'Conditions', color: '#7d4a26'},
  values: {label: 'Values & Math', color: '#2b5f73'},
  transform: {label: 'Transform', color: '#2a6347'},
  physics: {label: 'Physics', color: '#3b537a'},
  animation: {label: 'Animation', color: '#5f3b7d'},
  objects: {label: 'Scene & Objects', color: '#6e5623'},
  sound_ui: {label: 'Sound & UI', color: '#24666b'},
  python: {label: 'Python & Flow', color: '#294c7a'},
  custom: {label: 'Custom UPBGE', color: '#4c515c'},
}

export const UPBGE_NODE_TEMPLATES: LogicNodeTemplate[] = [
  // Events
  {
    bl_idname: 'NLActionOnUpdate',
    label: 'On Update',
    category: 'events',
    width: 170,
    inputs: [],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionOnInit',
    label: 'On Init',
    category: 'events',
    width: 170,
    inputs: [],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLConditionTimeElapsed',
    label: 'Delay / Timer',
    category: 'events',
    width: 195,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Duration', type: 'FLOAT', value: 1.0},
      {name: 'Repeat', type: 'BOOLEAN', value: false},
    ],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },

  // Input
  {
    bl_idname: 'NLConditionKeyDown',
    label: 'Key Down',
    category: 'input',
    width: 185,
    inputs: [
      {name: 'Key', type: 'STRING', value: 'W'},
      {name: 'Pulse', type: 'BOOLEAN', value: true},
    ],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLConditionKeyPressed',
    label: 'Key Pressed',
    category: 'input',
    width: 185,
    inputs: [{name: 'Key', type: 'STRING', value: 'SPACE'}],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLConditionMousePressed',
    label: 'Mouse Button',
    category: 'input',
    width: 195,
    inputs: [
      {name: 'Button', type: 'STRING', value: 'LEFTMOUSE', options: ['LEFTMOUSE', 'RIGHTMOUSE', 'MIDDLEMOUSE']},
      {name: 'Pulse', type: 'BOOLEAN', value: false},
    ],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLParameterMouseData',
    label: 'Mouse Data',
    category: 'input',
    width: 180,
    inputs: [],
    outputs: [
      {name: 'Position', type: 'VECTOR'},
      {name: 'Movement', type: 'VECTOR'},
      {name: 'Wheel', type: 'INTEGER'},
    ],
  },

  // Conditions
  {
    bl_idname: 'NLConditionAnd',
    label: 'And',
    category: 'conditions',
    width: 160,
    inputs: [
      {name: 'Condition A', type: 'CONDITION'},
      {name: 'Condition B', type: 'CONDITION'},
    ],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLConditionOr',
    label: 'Or',
    category: 'conditions',
    width: 160,
    inputs: [
      {name: 'Condition A', type: 'CONDITION'},
      {name: 'Condition B', type: 'CONDITION'},
    ],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLConditionNot',
    label: 'Not',
    category: 'conditions',
    width: 155,
    inputs: [{name: 'Condition', type: 'CONDITION'}],
    outputs: [{name: 'Out', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLConditionCompare',
    label: 'Compare',
    category: 'conditions',
    width: 205,
    inputs: [
      {name: 'Operator', type: 'STRING', value: 'GREATER', options: ['EQUAL', 'NOT_EQUAL', 'GREATER', 'LESS', 'GREATER_EQUAL', 'LESS_EQUAL']},
      {name: 'A', type: 'FLOAT', value: 0},
      {name: 'B', type: 'FLOAT', value: 0},
    ],
    outputs: [
      {name: 'True', type: 'CONDITION'},
      {name: 'False', type: 'CONDITION'},
    ],
  },
  {
    bl_idname: 'NLConditionCollision',
    label: 'On Collision',
    category: 'conditions',
    width: 205,
    inputs: [
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Property', type: 'STRING', value: 'Ground'},
    ],
    outputs: [
      {name: 'Out', type: 'CONDITION'},
      {name: 'Target', type: 'OBJECT'},
      {name: 'Hit Point', type: 'VECTOR'},
      {name: 'Normal', type: 'VECTOR'},
    ],
  },

  // Values & Math
  {
    bl_idname: 'NLParameterOwner',
    label: 'Owner Object',
    category: 'values',
    width: 170,
    inputs: [],
    outputs: [{name: 'Owner', type: 'OBJECT'}],
  },
  {
    bl_idname: 'NLParameterSimpleValue',
    label: 'Value',
    category: 'values',
    width: 175,
    inputs: [{name: 'Float', type: 'FLOAT', value: 0.1}],
    outputs: [{name: 'Out', type: 'FLOAT'}],
  },
  {
    bl_idname: 'NLParameterVector3Simple',
    label: 'Vector XYZ',
    category: 'values',
    width: 190,
    inputs: [
      {name: 'X', type: 'FLOAT', value: 0},
      {name: 'Y', type: 'FLOAT', value: 0.12},
      {name: 'Z', type: 'FLOAT', value: 0},
    ],
    outputs: [{name: 'Vector', type: 'VECTOR'}],
  },
  {
    bl_idname: 'NLParameterMath',
    label: 'Math',
    category: 'values',
    width: 195,
    inputs: [
      {name: 'Op', type: 'STRING', value: 'ADD', options: ['ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'MODULO', 'POWER']},
      {name: 'A', type: 'FLOAT', value: 0},
      {name: 'B', type: 'FLOAT', value: 1},
    ],
    outputs: [{name: 'Result', type: 'FLOAT'}],
  },
  {
    bl_idname: 'NLParameterObjectProperty',
    label: 'Get Property',
    category: 'values',
    width: 195,
    inputs: [
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Property', type: 'STRING', value: 'health'},
    ],
    outputs: [{name: 'Value', type: 'GENERIC'}],
  },
  {
    bl_idname: 'NLParameterGetVariable',
    label: 'Get Variable',
    category: 'values',
    width: 185,
    inputs: [{name: 'Name', type: 'STRING', value: 'score'}],
    outputs: [{name: 'Value', type: 'GENERIC'}],
  },

  // Transform & Motion
  {
    bl_idname: 'NLActionTranslateObject',
    label: 'Translate Object',
    category: 'transform',
    width: 215,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Vector', type: 'VECTOR', value: '0, 0.12, 0'},
      {name: 'Local', type: 'BOOLEAN', value: true},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionRotateObject',
    label: 'Rotate Object',
    category: 'transform',
    width: 215,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Rotation', type: 'ROTATION', value: '0, 0, 0.05'},
      {name: 'Local', type: 'BOOLEAN', value: true},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionMouseLook',
    label: 'Mouse Look',
    category: 'transform',
    width: 210,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Body', type: 'OBJECT', value: 'Player'},
      {name: 'Head', type: 'OBJECT', value: 'Camera'},
      {name: 'Sensitivity', type: 'FLOAT', value: 1.0},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },

  // Physics
  {
    bl_idname: 'NLActionApplyForce',
    label: 'Apply Force',
    category: 'physics',
    width: 210,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Force', type: 'VECTOR', value: '0, 0, 300'},
      {name: 'Local', type: 'BOOLEAN', value: true},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionSetObjectVelocity',
    label: 'Set Velocity',
    category: 'physics',
    width: 210,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Velocity', type: 'VECTOR', value: '0, 6, 0'},
      {name: 'Local', type: 'BOOLEAN', value: true},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionCharacterJump',
    label: 'Character Jump',
    category: 'physics',
    width: 205,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLParameterRaycast',
    label: 'Raycast',
    category: 'physics',
    width: 215,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Origin', type: 'VECTOR', value: '0, 0, 0'},
      {name: 'Aim', type: 'VECTOR', value: '0, 10, 0'},
      {name: 'Property', type: 'STRING', value: ''},
      {name: 'Distance', type: 'FLOAT', value: 10},
    ],
    outputs: [
      {name: 'Hit', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT'},
      {name: 'Point', type: 'VECTOR'},
      {name: 'Normal', type: 'VECTOR'},
    ],
  },

  // Animation
  {
    bl_idname: 'NLActionPlayAction',
    label: 'Play Action',
    category: 'animation',
    width: 220,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Armature'},
      {name: 'Action', type: 'STRING', value: 'Walk'},
      {name: 'Start', type: 'FLOAT', value: 1},
      {name: 'End', type: 'FLOAT', value: 24},
      {name: 'Mode', type: 'STRING', value: 'LOOP', options: ['PLAY', 'LOOP', 'PINGPONG']},
    ],
    outputs: [
      {name: 'Running', type: 'CONDITION'},
      {name: 'Finished', type: 'CONDITION'},
    ],
  },

  // Scene & Objects
  {
    bl_idname: 'NLActionSetObjectProperty',
    label: 'Set Property',
    category: 'objects',
    width: 215,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
      {name: 'Property', type: 'STRING', value: 'health'},
      {name: 'Value', type: 'GENERIC', value: 100},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionAddObject',
    label: 'Add Object',
    category: 'objects',
    width: 215,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Projectile'},
      {name: 'Spawner', type: 'OBJECT', value: 'Owner'},
      {name: 'Life', type: 'FLOAT', value: 5},
    ],
    outputs: [
      {name: 'Done', type: 'CONDITION'},
      {name: 'Spawned', type: 'OBJECT'},
    ],
  },
  {
    bl_idname: 'NLActionEndObject',
    label: 'End Object',
    category: 'objects',
    width: 190,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Object', type: 'OBJECT', value: 'Owner'},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionSetScene',
    label: 'Set Scene',
    category: 'objects',
    width: 195,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Scene', type: 'SCENE', value: 'Level_01'},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },

  // Sound & UI
  {
    bl_idname: 'NLActionPlaySound',
    label: 'Play Sound',
    category: 'sound_ui',
    width: 210,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Sound', type: 'SOUND', value: 'Footstep.wav'},
      {name: 'Volume', type: 'FLOAT', value: 0.8},
      {name: 'Loop', type: 'BOOLEAN', value: false},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionSetCamera',
    label: 'Set Camera',
    category: 'sound_ui',
    width: 195,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Camera', type: 'OBJECT', value: 'PlayerCamera'},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },

  // Python & Flow
  {
    bl_idname: 'NLActionSetVariable',
    label: 'Set Variable',
    category: 'python',
    width: 205,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Name', type: 'STRING', value: 'score'},
      {name: 'Value', type: 'GENERIC', value: 1},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
  {
    bl_idname: 'NLActionRunPython',
    label: 'Run Python',
    category: 'python',
    width: 215,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Module', type: 'PYTHON', value: 'player.main'},
      {name: 'Arg', type: 'GENERIC', value: ''},
    ],
    outputs: [
      {name: 'Done', type: 'CONDITION'},
      {name: 'Return', type: 'GENERIC'},
    ],
  },
  {
    bl_idname: 'NLActionPrint',
    label: 'Print',
    category: 'python',
    width: 185,
    inputs: [
      {name: 'Condition', type: 'CONDITION'},
      {name: 'Value', type: 'GENERIC', value: 'Hello UPBGE'},
    ],
    outputs: [{name: 'Done', type: 'CONDITION'}],
  },
]

const VALID_SOCKET_TYPES = new Set<string>(Object.keys(UPBGE_SOCKET_COLORS))
const VALID_CATEGORIES = new Set<string>(Object.keys(LOGIC_NODE_CATEGORIES))

export function findNodeTemplate(blIdname: string): LogicNodeTemplate | undefined {
  return UPBGE_NODE_TEMPLATES.find((t) => t.bl_idname === blIdname)
}

/** Official UPBGE Logic Node header colour from the current Logic Node Editor theme. */
export const UPBGE_NODE_HEADER = '#6f3036'

const UPBGE_SOCKET_ID_TYPES: Record<string, LogicSocketType> = {
  NLConditionSocket: 'CONDITION',
  NLGameObjectSocket: 'OBJECT',
  NLGamePropertySocket: 'STRING',
  NLQuotedStringFieldSocket: 'STRING',
  NodeSocketLogicString: 'STRING',
  NLParameterSocket: 'GENERIC',
  NLFloatFieldSocket: 'FLOAT',
  NLSocketAlphaFloat: 'FLOAT',
  NLIntegerFieldSocket: 'INTEGER',
  NLBooleanSocket: 'BOOLEAN',
  NLVec3FieldSocket: 'VECTOR',
  NLVectorFieldSocket: 'VECTOR',
  NLRot3FieldSocket: 'ROTATION',
  NLColorSocket: 'COLOR',
  NLColorAlphaSocket: 'COLOR',
  NLXYZSocket: 'BOOLEAN',
  NLMaterialSocket: 'MATERIAL',
  NLCollectionSocket: 'COLLECTION',
  NLSceneSocket: 'SCENE',
}

export function socketColor(socket: Pick<LogicNodeSocket, 'type' | 'color'>): string {
  if (socket.color && /^#[0-9a-f]{3,8}$/i.test(socket.color)) return socket.color
  return UPBGE_SOCKET_COLORS[socket.type] ?? UPBGE_SOCKET_COLORS.GENERIC
}

export function nodeHeaderColor(node: Pick<LogicNodeItem, 'category' | 'color'>): string {
  if (node.color && /^#[0-9a-f]{3,8}$/i.test(node.color)) return node.color
  return UPBGE_NODE_HEADER
}

export function inferSocketType(rawType: unknown, blIdname?: string): LogicSocketType {
  const id = String(blIdname ?? '').trim()
  if (id && UPBGE_SOCKET_ID_TYPES[id]) return UPBGE_SOCKET_ID_TYPES[id]
  const upper = String(rawType ?? '').trim().toUpperCase()
  if (VALID_SOCKET_TYPES.has(upper) && upper !== 'VALUE') return upper as LogicSocketType
  const src = `${upper} ${id.toUpperCase()}`
  if (src.includes('CONDITION')) return 'CONDITION'
  if (src.includes('BOOL')) return 'BOOLEAN'
  if (src.includes('INT')) return 'INTEGER'
  if (src.includes('ROTAT')) return 'ROTATION'
  if (src.includes('VECTOR') || src.includes('VEC2') || src.includes('VEC3') || src.includes('VEC4')) return 'VECTOR'
  if (src.includes('COLOR') || src.includes('RGBA')) return 'COLOR'
  if (src.includes('GAMEOBJECT') || src.includes('NAVMESH') || src.includes('OBJECT')) return 'OBJECT'
  if (src.includes('MATERIAL')) return 'MATERIAL'
  if (src.includes('MESH')) return 'MESH'
  if (src.includes('COLLECTION')) return 'COLLECTION'
  if (src.includes('SCENE')) return 'SCENE'
  if (src.includes('LIST')) return 'LIST'
  if (src.includes('DICT')) return 'DICTIONARY'
  if (src.includes('PYTHON')) return 'PYTHON'
  if (src.includes('SOUND')) return 'SOUND'
  if (src.includes('GEOTREE') || src.includes('GEOMETRY')) return 'GEOTREE'
  if (src.includes('UI')) return 'UI'
  if (src.includes('TEXT') || src.includes('DATABLOCK')) return 'TEXT'
  if (src.includes('STRING') || src.includes('KEY') || src.includes('ACTION') || src.includes('ENUM') || src.includes('PROPERTY')) return 'STRING'
  if (src.includes('FLOAT') || src.includes('NUMBER')) return 'FLOAT'
  if (src.includes('VALUE')) return 'GENERIC'
  return 'GENERIC'
}

export function socketWidget(socket: Pick<LogicNodeSocket, 'type' | 'bl_idname' | 'options'>): LogicSocketWidget {
  const id = socket.bl_idname ?? ''
  if (id === 'NLGameObjectSocket' || socket.type === 'OBJECT') return 'object'
  if (id === 'NLGamePropertySocket') return 'property'
  if (id === 'NLXYZSocket') return 'xyz'
  if (socket.options?.length) return 'enum'
  if (socket.type === 'BOOLEAN') return 'bool'
  if (socket.type === 'FLOAT' || socket.type === 'INTEGER') return 'float'
  if (socket.type === 'VECTOR' || socket.type === 'ROTATION') return 'vector'
  if (socket.type === 'COLOR') return 'color'
  if (socket.type === 'CONDITION' || socket.type === 'GENERIC') return 'none'
  return 'string'
}

export function socketLayout(socket: Pick<LogicNodeSocket, 'type' | 'bl_idname' | 'name'>): 'inline' | 'stacked' {
  const widget = socketWidget(socket)
  if (widget === 'object' || widget === 'property') return 'stacked'
  if (widget === 'string' && socket.name) return 'stacked'
  return 'inline'
}

const OBJECT_PROPERTY_MODES = ['Game Property', 'Attribute']
const MATH_OPERATORS = [
  'Add', 'Subtract', 'Multiply', 'Divide', 'Multiply Add', 'Modulo', 'Floor Divide', 'Power',
  'Logarithm', 'Square Root', 'Inverse Square Root', 'Absolute', 'Exponent', 'Minimum', 'Maximum',
  'Less Than', 'Greater Than', 'Sign', 'Compare', 'Smooth Minimum', 'Smooth Maximum', 'Round',
  'Floor', 'Ceil', 'Truncate', 'Fraction', 'Truncated Modulo', 'Floored Modulo', 'Wrap', 'Snap',
  'Ping-Pong', 'Sine', 'Cosine', 'Tangent', 'Arcsine', 'Arccosine', 'Arctangent', 'Arctan2',
  'Hyperbolic Sine', 'Hyperbolic Cosine', 'Hyperbolic Tangent', 'To Radians', 'To Degrees', 'Interpolate',
]
const SET_ATTRIBUTE_TYPES = [
  'Set World Position', 'Set World Orientation', 'Set World Linear Velocity', 'Set World Angular Velocity',
  'Set World Transform', 'Set Local Position', 'Set Local Orientation', 'Set Local Linear Velocity',
  'Set Local Angular Velocity', 'Set Local Transform', 'Set Scale', 'Set Color',
]
const SET_ATTRIBUTE_KEYS = [
  'worldPosition', 'worldOrientation', 'worldLinearVelocity', 'worldAngularVelocity', 'worldTransform',
  'localPosition', 'localOrietation', 'localLinearVelocity', 'localAngularVelocity', 'localTransform',
  'worldScale', 'color',
]

function enumLabel(options: string[], raw: LogicSocketValue | undefined, fallbackIndex = 0): string {
  if (typeof raw === 'string' && options.includes(raw)) return raw
  const idx = typeof raw === 'number' ? raw : Number(raw)
  if (Number.isInteger(idx) && options[idx]) return options[idx]
  if (typeof raw === 'string' && raw.trim()) return raw
  return options[fallbackIndex] ?? ''
}

export function buildNodeProps(
  blIdname: string,
  raw: Record<string, LogicSocketValue>,
): LogicNodeProp[] {
  const props: LogicNodeProp[] = []
  const nlLabel = typeof raw.nl_label === 'string' ? raw.nl_label : ''

  if (blIdname === 'NLGameObjectPropertyParameterNode' || 'mode' in raw) {
    if (blIdname === 'NLGameObjectPropertyParameterNode' || blIdname.includes('Property')) {
      props.push({
        key: 'mode',
        label: 'Mode',
        value: enumLabel(OBJECT_PROPERTY_MODES, raw.mode, 0),
        kind: 'enum',
        options: OBJECT_PROPERTY_MODES,
      })
    }
  }

  if (blIdname === 'LogicNodeMath' || 'operator' in raw) {
    if (blIdname === 'LogicNodeMath' || 'operator' in raw) {
      const mapped = enumLabel(MATH_OPERATORS, raw.operator, 0)
      const value = nlLabel || mapped
      props.push({
        key: 'operator',
        label: 'Operation',
        value,
        kind: 'enum',
        options: MATH_OPERATORS.includes(value) ? MATH_OPERATORS : [value, ...MATH_OPERATORS],
      })
      if ('clamp' in raw || blIdname === 'LogicNodeMath') {
        props.push({
          key: 'clamp',
          label: 'Clamp',
          value: raw.clamp === true || raw.clamp === 1,
          kind: 'bool',
        })
      }
    }
  }

  if (blIdname === 'NLSetObjectAttributeActionNode' || 'value_type' in raw) {
    const keyIdx = typeof raw.value_type === 'string'
      ? SET_ATTRIBUTE_KEYS.indexOf(raw.value_type)
      : Number(raw.value_type)
    const mapped = SET_ATTRIBUTE_TYPES[Number.isInteger(keyIdx) ? keyIdx : 0] ?? SET_ATTRIBUTE_TYPES[0]
    const value = nlLabel || mapped
    props.push({
      key: 'value_type',
      label: 'Set Attribute',
      value,
      kind: 'enum',
      options: SET_ATTRIBUTE_TYPES.includes(value) ? SET_ATTRIBUTE_TYPES : [value, ...SET_ATTRIBUTE_TYPES],
    })
  }

  for (const [key, value] of Object.entries(raw)) {
    if (['ready', 'nl_label', 'initialized', 'tree_name', 'mode', 'operator', 'clamp', 'value_type'].includes(key)) continue
    if (key.startsWith('_')) continue
    if (props.some((p) => p.key === key)) continue
    props.push({
      key,
      label: key.replace(/_/g, ' '),
      value,
      kind: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? 'number' : 'string',
    })
  }
  return props
}

export function nodeDisplayLabel(label: string, nlLabel: string, name: string, idname: string, fallback: string): string {
  if (label.trim()) return label.trim()
  if (nlLabel.trim()) return nlLabel.trim()
  if (name.trim() && name !== idname) return name.replace(/\.\d{3}$/, '').trim()
  return fallback
}

export function inferNodeCategory(blIdname: string, rawCategory?: unknown): LogicNodeCategory {
  const cat = String(rawCategory ?? '').trim().toLowerCase()
  if (VALID_CATEGORIES.has(cat)) return cat as LogicNodeCategory
  const tpl = findNodeTemplate(blIdname)
  if (tpl) return tpl.category
  const upper = blIdname.toUpperCase()
  if (upper.includes('ONUPDATE') || upper.includes('ONINIT') || upper.includes('EVENT') || upper.includes('TIME')) return 'events'
  if (upper.includes('KEY') || upper.includes('MOUSE') || upper.includes('GAMEPAD') || upper.includes('INPUT')) return 'input'
  if (upper.includes('CONDITION') || upper.includes('COMPARE') || upper.includes('COLLISION')) return 'conditions'
  if (upper.includes('TRANSLATE') || upper.includes('ROTATE') || upper.includes('SCALE') || upper.includes('TRANSFORM') || upper.includes('LOOK')) return 'transform'
  if (upper.includes('FORCE') || upper.includes('VELOCITY') || upper.includes('PHYSICS') || upper.includes('CHARACTER') || upper.includes('RAYCAST')) return 'physics'
  if (upper.includes('PLAYACTION') || upper.includes('ANIM')) return 'animation'
  if (upper.includes('SOUND') || upper.includes('AUDIO') || upper.includes('CAMERA') || upper.includes('UI')) return 'sound_ui'
  if (upper.includes('PYTHON') || upper.includes('VARIABLE') || upper.includes('PRINT')) return 'python'
  if (upper.includes('PARAMETER') || upper.includes('MATH') || upper.includes('VECTOR') || upper.includes('VALUE')) return 'values'
  if (upper.includes('OBJECT') || upper.includes('SCENE') || upper.includes('PROPERTY')) return 'objects'
  return 'custom'
}

export function instantiateNodeFromTemplate(template: LogicNodeTemplate, id: string, x: number, y: number): LogicNodeItem {
  return {
    id,
    bl_idname: template.bl_idname,
    label: template.label,
    category: template.category,
    x: Math.round(x),
    y: Math.round(y),
    width: template.width ?? 200,
    inputs: template.inputs.map((s, i) => ({...s, id: `in_${i}`})),
    outputs: template.outputs.map((s, i) => ({...s, id: `out_${i}`})),
  }
}

export function createStarterLogicNodes(): LogicNodeTreeData {
  return {
    version: 1,
    title: 'UPBGE Logic Node Tree',
    treeName: 'NL_PlayerMovement',
    caption: '',
    nodes: [
      {
        id: 'n1',
        bl_idname: 'NLConditionKeyDown',
        label: 'Key Down',
        category: 'input',
        x: 36,
        y: 44,
        width: 185,
        inputs: [
          {id: 'in_0', name: 'Key', type: 'STRING', value: 'W'},
          {id: 'in_1', name: 'Pulse', type: 'BOOLEAN', value: true},
        ],
        outputs: [{id: 'out_0', name: 'Out', type: 'CONDITION'}],
      },
      {
        id: 'n2',
        bl_idname: 'NLParameterOwner',
        label: 'Owner Object',
        category: 'values',
        x: 36,
        y: 196,
        width: 175,
        inputs: [],
        outputs: [{id: 'out_0', name: 'Owner', type: 'OBJECT'}],
      },
      {
        id: 'n3',
        bl_idname: 'NLParameterVector3Simple',
        label: 'Vector XYZ',
        category: 'values',
        x: 36,
        y: 288,
        width: 185,
        inputs: [
          {id: 'in_0', name: 'X', type: 'FLOAT', value: 0},
          {id: 'in_1', name: 'Y', type: 'FLOAT', value: 0.14},
          {id: 'in_2', name: 'Z', type: 'FLOAT', value: 0},
        ],
        outputs: [{id: 'out_0', name: 'Vector', type: 'VECTOR'}],
      },
      {
        id: 'n4',
        bl_idname: 'NLActionTranslateObject',
        label: 'Translate Object',
        category: 'transform',
        x: 320,
        y: 112,
        width: 220,
        inputs: [
          {id: 'in_0', name: 'Condition', type: 'CONDITION'},
          {id: 'in_1', name: 'Object', type: 'OBJECT', value: 'Owner'},
          {id: 'in_2', name: 'Vector', type: 'VECTOR', value: '0, 0.14, 0'},
          {id: 'in_3', name: 'Local', type: 'BOOLEAN', value: true},
        ],
        outputs: [{id: 'out_0', name: 'Done', type: 'CONDITION'}],
      },
    ],
    links: [
      {fromNode: 'n1', fromSocket: 'out_0', toNode: 'n4', toSocket: 'in_0'},
      {fromNode: 'n2', fromSocket: 'out_0', toNode: 'n4', toSocket: 'in_1'},
      {fromNode: 'n3', fromSocket: 'out_0', toNode: 'n4', toSocket: 'in_2'},
    ],
  }
}

function cleanSocketValue(val: unknown): LogicSocketValue | undefined {
  if (typeof val === 'boolean') return val
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string') return val.slice(0, 200)
  if (Array.isArray(val)) return val.map((v) => (typeof v === 'number' ? Number(v.toFixed(3)) : String(v))).join(', ').slice(0, 200)
  return undefined
}

function cleanSockets(raw: unknown, prefix: 'in' | 'out'): LogicNodeSocket[] {
  if (!Array.isArray(raw)) return []
  const used = new Set<string>()
  const result: LogicNodeSocket[] = []
  raw.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return
    const obj = entry as Record<string, unknown>
    let id = String(obj.id ?? `${prefix}_${idx}`).trim() || `${prefix}_${idx}`
    if (used.has(id)) id = `${id}_${idx}`
    used.add(id)
    const blIdname = typeof obj.bl_idname === 'string' && obj.bl_idname ? obj.bl_idname.slice(0, 120) : undefined
    const type = inferSocketType(obj.type, blIdname)
    const color = typeof obj.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(obj.color) ? obj.color : undefined
    const options = Array.isArray(obj.options)
      ? obj.options.filter((o): o is string => typeof o === 'string').slice(0, 32)
      : undefined
    const rawName = typeof obj.name === 'string' ? obj.name.trim().slice(0, 64) : `Socket ${idx + 1}`
    result.push({
      id,
      name: rawName,
      type,
      bl_idname: blIdname,
      color,
      value: cleanSocketValue(obj.value),
      options: options?.length ? options : undefined,
      hidden: Boolean(obj.hidden) || undefined,
      useOwner: Boolean(obj.useOwner) || undefined,
    })
  })
  return result
}

export function normalizeLogicNodes(raw: unknown): LogicNodeTreeData {
  if (!raw || typeof raw !== 'object') return createStarterLogicNodes()
  const obj = raw as Record<string, unknown>
  const rawNodes = Array.isArray(obj.nodes) ? obj.nodes : []
  const nodeIds = new Set<string>()
  const nodes: LogicNodeItem[] = []

  rawNodes.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return
    const item = entry as Record<string, unknown>
    let id = String(item.id ?? `n${idx + 1}`).trim() || `n${idx + 1}`
    if (nodeIds.has(id)) id = `${id}_${idx + 1}`
    nodeIds.add(id)
    const blIdname = String(item.bl_idname ?? item.type ?? 'NLNodeCustom').trim().slice(0, 120) || 'NLNodeCustom'
    const tpl = findNodeTemplate(blIdname)
    const label = String(item.label ?? item.name ?? tpl?.label ?? blIdname).trim().slice(0, 80) || blIdname
    const x = typeof item.x === 'number' && Number.isFinite(item.x) ? Math.round(item.x) : 40 + (idx % 3) * 260
    const y = typeof item.y === 'number' && Number.isFinite(item.y) ? Math.round(item.y) : 40 + Math.floor(idx / 3) * 180
    const width = typeof item.width === 'number' && Number.isFinite(item.width)
      ? Math.max(120, Math.min(420, Math.round(item.width)))
      : (tpl?.width ?? 200)
    const color = typeof item.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(item.color) ? item.color : undefined
    const rawProps = item.props
    const props = Array.isArray(rawProps)
      ? rawProps.flatMap((entry) => {
          if (!entry || typeof entry !== 'object') return []
          const prop = entry as Record<string, unknown>
          const key = String(prop.key ?? '').trim()
          if (!key) return []
          const value = cleanSocketValue(prop.value)
          if (value === undefined) return []
          const kind = prop.kind === 'enum' || prop.kind === 'bool' || prop.kind === 'number' || prop.kind === 'string'
            ? prop.kind
            : typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? 'number' : 'string'
          const options = Array.isArray(prop.options)
            ? prop.options.filter((o): o is string => typeof o === 'string').slice(0, 64)
            : undefined
          return [{
            key,
            label: String(prop.label ?? key).slice(0, 64),
            value,
            kind,
            options: options?.length ? options : undefined,
          } satisfies LogicNodeProp]
        })
      : undefined
    nodes.push({
      id,
      bl_idname: blIdname,
      label,
      category: inferNodeCategory(blIdname, item.category),
      x,
      y,
      width,
      color,
      collapsed: Boolean(item.collapsed) || undefined,
      inputs: cleanSockets(item.inputs, 'in'),
      outputs: cleanSockets(item.outputs, 'out'),
      props: props?.length ? props : undefined,
    })
  })

  const nodeMap = new Map(nodes.map((n) => [n.id, n]))
  const seenLinks = new Set<string>()
  const links: LogicNodeLink[] = []
  if (Array.isArray(obj.links)) {
    for (const entry of obj.links) {
      if (!entry || typeof entry !== 'object') continue
      const link = entry as Record<string, unknown>
      const fromNode = String(link.fromNode ?? '').trim()
      const fromSocket = String(link.fromSocket ?? '').trim()
      const toNode = String(link.toNode ?? '').trim()
      const toSocket = String(link.toSocket ?? '').trim()
      if (!fromNode || !toNode || fromNode === toNode) continue
      const src = nodeMap.get(fromNode)
      const dst = nodeMap.get(toNode)
      if (!src || !dst) continue
      const srcSock = src.outputs.find((s) => s.id === fromSocket || s.name === fromSocket)
      const dstSock = dst.inputs.find((s) => s.id === toSocket || s.name === toSocket)
      if (!srcSock || !dstSock) continue
      const key = `${src.id}:${srcSock.id}->${dst.id}:${dstSock.id}`
      if (seenLinks.has(key)) continue
      seenLinks.add(key)
      links.push({fromNode: src.id, fromSocket: srcSock.id, toNode: dst.id, toSocket: dstSock.id})
    }
  }

  return {
    version: 1,
    title: typeof obj.title === 'string' ? obj.title.slice(0, 140) : undefined,
    treeName: typeof obj.treeName === 'string' ? obj.treeName.slice(0, 80) : undefined,
    caption: typeof obj.caption === 'string' ? obj.caption.slice(0, 320) : undefined,
    nodes,
    links,
  }
}

export function parseUpbgeLogicNodesJson(raw: string): LogicNodeTreeData | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const obj = parsed as Record<string, unknown>
    if (Array.isArray(obj.nodes)) {
      return normalizeLogicNodes(obj)
    }
    // Also accept UPBGE Logic Bricks JSON ({sensors, controllers, actuators, links}) and convert to nodes!
    if (Array.isArray(obj.sensors) || Array.isArray(obj.controllers) || Array.isArray(obj.actuators)) {
      return convertBricksJsonToNodes(obj)
    }
    return null
  } catch {
    return null
  }
}

function convertBricksJsonToNodes(obj: Record<string, unknown>): LogicNodeTreeData {
  const nodes: LogicNodeItem[] = []
  const links: LogicNodeLink[] = []
  const idMap = new Map<string, string>()

  const sensors = Array.isArray(obj.sensors) ? obj.sensors : []
  sensors.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return
    const s = raw as Record<string, unknown>
    const nid = `s_${idx}`
    idMap.set(`sensor:${String(s.id ?? idx)}`, nid)
    const props = (s.props && typeof s.props === 'object') ? (s.props as Record<string, unknown>) : {}
    nodes.push({
      id: nid,
      bl_idname: `NLCondition${String(s.type ?? 'Sensor')}`,
      label: String(s.name ?? s.type ?? 'Sensor'),
      category: 'input',
      x: 40,
      y: 40 + idx * 140,
      width: 195,
      inputs: Object.entries(props).slice(0, 4).map(([k, v], i) => ({
        id: `in_${i}`,
        name: k.replace(/_/g, ' '),
        type: typeof v === 'boolean' ? 'BOOLEAN' : typeof v === 'number' ? 'FLOAT' : 'STRING',
        value: typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string' ? v : String(v ?? ''),
      })),
      outputs: [{id: 'out_0', name: 'Out', type: 'CONDITION'}],
    })
  })

  const controllers = Array.isArray(obj.controllers) ? obj.controllers : []
  controllers.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return
    const c = raw as Record<string, unknown>
    const nid = `c_${idx}`
    idMap.set(`controller:${String(c.id ?? idx)}`, nid)
    nodes.push({
      id: nid,
      bl_idname: `NLCondition${String(c.type ?? 'And')}`,
      label: String(c.name ?? c.type ?? 'And'),
      category: 'conditions',
      x: 310,
      y: 40 + idx * 140,
      width: 175,
      inputs: [{id: 'in_0', name: 'Condition', type: 'CONDITION'}],
      outputs: [{id: 'out_0', name: 'Out', type: 'CONDITION'}],
    })
  })

  const actuators = Array.isArray(obj.actuators) ? obj.actuators : []
  actuators.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return
    const a = raw as Record<string, unknown>
    const nid = `a_${idx}`
    idMap.set(`actuator:${String(a.id ?? idx)}`, nid)
    const props = (a.props && typeof a.props === 'object') ? (a.props as Record<string, unknown>) : {}
    nodes.push({
      id: nid,
      bl_idname: `NLAction${String(a.type ?? 'Actuator')}`,
      label: String(a.name ?? a.type ?? 'Actuator'),
      category: 'transform',
      x: 560,
      y: 40 + idx * 140,
      width: 215,
      inputs: [
        {id: 'in_0', name: 'Condition', type: 'CONDITION'},
        ...Object.entries(props).slice(0, 4).map(([k, v], i) => ({
          id: `in_${i + 1}`,
          name: k.replace(/_/g, ' '),
          type: (typeof v === 'boolean' ? 'BOOLEAN' : typeof v === 'number' ? 'FLOAT' : 'STRING') as LogicSocketType,
          value: typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string' ? v : String(v ?? ''),
        })),
      ],
      outputs: [{id: 'out_0', name: 'Done', type: 'CONDITION'}],
    })
  })

  const rawLinks = Array.isArray(obj.links) ? obj.links : []
  for (const raw of rawLinks) {
    if (!raw || typeof raw !== 'object') continue
    const l = raw as Record<string, unknown>
    const fromNode = idMap.get(`${String(l.fromKind ?? '')}:${String(l.fromId ?? '')}`)
    const toNode = idMap.get(`${String(l.toKind ?? '')}:${String(l.toId ?? '')}`)
    if (fromNode && toNode) {
      links.push({fromNode, fromSocket: 'out_0', toNode, toSocket: 'in_0'})
    }
  }

  return normalizeLogicNodes({
    version: 1,
    title: typeof obj.title === 'string' ? obj.title : undefined,
    treeName: typeof obj.objectName === 'string' ? obj.objectName : undefined,
    caption: typeof obj.caption === 'string' ? obj.caption : undefined,
    nodes,
    links,
  })
}

/**
 * Parses UPBGE's auto-generated Logic Nodes Python script (`nl_*.py`), e.g.:
 *   CON0000 = logic_nodes.conditions.KeyDown()
 *   ACT0000 = logic_nodes.actions.TranslateObject()
 *   ACT0000.condition = CON0000
 */
export function parseUpbgeCompiledPython(raw: string): LogicNodeTreeData | null {
  const varNodes = new Map<string, {
    id: string
    varName: string
    bl_idname: string
    label: string
    category: LogicNodeCategory
    inputs: LogicNodeSocket[]
    outputs: LogicNodeSocket[]
  }>()
  const rawLinks: Array<{fromVar: string; fromOut?: string; toVar: string; toAttr: string}> = []

  const ctorRe = /^\s*([A-Z]{2,4}\d{2,6}|[a-zA-Z_]\w*)\s*=\s*(?:uplogic\.nodes\.|logic_nodes\.|bge_netlogic\.basicnodes\.)?([a-zA-Z0-9_.]+)\((.*)\)\s*$/
  const assignRe = /^\s*([A-Z]{2,4}\d{2,6}|[a-zA-Z_]\w*)\.([a-zA-Z_]\w*)\s*=\s*(.+?)\s*$/

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const ctor = trimmed.match(ctorRe)
    if (ctor) {
      const [, varName, fullClass] = ctor
      const cls = fullClass.split('.').pop() ?? fullClass
      if (!/(^NL|^CON|^ACT|^PAR|^EVN|nodes\.|conditions\.|actions\.|parameters\.)/i.test(`${varName} ${fullClass}`)) {
        continue
      }
      const niceLabel = cls
        .replace(/^NL(Action|Condition|Parameter|Node)?/, '')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .trim() || cls
      const isCond = fullClass.includes('condition') || varName.startsWith('CON')
      const isParam = fullClass.includes('parameter') || varName.startsWith('PAR')
      const outType: LogicSocketType = isCond ? 'CONDITION' : isParam ? 'GENERIC' : 'CONDITION'
      varNodes.set(varName, {
        id: `n_${varNodes.size + 1}`,
        varName,
        bl_idname: cls.startsWith('NL') ? cls : `NL${cls}`,
        label: niceLabel,
        category: inferNodeCategory(cls, isCond ? 'conditions' : isParam ? 'values' : 'transform'),
        inputs: [],
        outputs: [{id: 'out_0', name: isCond ? 'Out' : isParam ? 'Value' : 'Done', type: outType}],
      })
      continue
    }

    const assign = trimmed.match(assignRe)
    if (assign) {
      const [, targetVar, attr, rhsRaw] = assign
      const node = varNodes.get(targetVar)
      if (!node || attr === 'network' || attr === 'owner' || attr === 'tree') continue
      const rhs = rhsRaw.replace(/#.*$/, '').trim()
      const refMatch = rhs.match(/^([A-Z]{2,4}\d{2,6}|[a-zA-Z_]\w*)(?:\.([A-Z0-9_]+))?$/)
      if (refMatch && varNodes.has(refMatch[1])) {
        const fromVar = refMatch[1]
        const fromOut = refMatch[2]
        const fromNode = varNodes.get(fromVar)!
        if (fromOut && !fromNode.outputs.some((o) => o.name === fromOut)) {
          fromNode.outputs.push({id: `out_${fromNode.outputs.length}`, name: fromOut, type: inferSocketType(fromOut)})
        }
        if (!node.inputs.some((i) => i.name === attr)) {
          node.inputs.push({id: `in_${node.inputs.length}`, name: attr.replace(/_/g, ' '), type: inferSocketType(attr)})
        }
        rawLinks.push({fromVar, fromOut, toVar: targetVar, toAttr: attr.replace(/_/g, ' ')})
      } else {
        const cleanVal: LogicSocketValue =
          rhs === 'True' ? true : rhs === 'False' ? false :
          /^-?\d+(?:\.\d+)?$/.test(rhs) ? Number(rhs) :
          rhs.replace(/^['"]|['"]$/g, '').slice(0, 80)
        const existing = node.inputs.find((i) => i.name === attr.replace(/_/g, ' '))
        if (existing) existing.value = cleanVal
        else {
          node.inputs.push({
            id: `in_${node.inputs.length}`,
            name: attr.replace(/_/g, ' '),
            type: typeof cleanVal === 'boolean' ? 'BOOLEAN' : typeof cleanVal === 'number' ? 'FLOAT' : inferSocketType(attr),
            value: cleanVal,
          })
        }
      }
    }
  }

  if (varNodes.size === 0) return null

  // Topological column layout from left to right
  const depth = new Map<string, number>()
  for (const key of varNodes.keys()) depth.set(key, 0)
  for (let pass = 0; pass < varNodes.size; pass += 1) {
    for (const l of rawLinks) {
      const next = (depth.get(l.fromVar) ?? 0) + 1
      if (next > (depth.get(l.toVar) ?? 0)) depth.set(l.toVar, next)
    }
  }
  const colRows = new Map<number, number>()
  const nodes: LogicNodeItem[] = []
  for (const n of varNodes.values()) {
    const col = depth.get(n.varName) ?? 0
    const row = colRows.get(col) ?? 0
    colRows.set(col, row + 1)
    nodes.push({
      id: n.id,
      bl_idname: n.bl_idname,
      label: n.label,
      category: n.category,
      x: 40 + col * 270,
      y: 40 + row * 165,
      width: 210,
      inputs: n.inputs,
      outputs: n.outputs,
    })
  }

  const links: LogicNodeLink[] = []
  for (const l of rawLinks) {
    const src = varNodes.get(l.fromVar)
    const dst = varNodes.get(l.toVar)
    if (!src || !dst) continue
    const outSock = (l.fromOut ? src.outputs.find((o) => o.name === l.fromOut) : src.outputs[0]) ?? src.outputs[0]
    const inSock = dst.inputs.find((i) => i.name === l.toAttr)
    if (outSock && inSock) {
      links.push({fromNode: src.id, fromSocket: outSock.id, toNode: dst.id, toSocket: inSock.id})
    }
  }

  return normalizeLogicNodes({version: 1, title: 'Imported UPBGE Logic Nodes', nodes, links})
}

/**
 * Smart multi-format parser for pasting from UPBGE:
 * 1) UPBGE Node Exporter JSON
 * 2) UPBGE Logic Bricks JSON
 * 3) UPBGE compiled `nl_*.py` Python script
 */
export function parseUpbgeLogicNodesInput(raw: string): LogicNodeTreeData | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.startsWith('{')) {
    const fromJson = parseUpbgeLogicNodesJson(trimmed)
    if (fromJson) return fromJson
  }
  // Extract JSON block if user copied console output surrounding JSON
  const firstBrace = trimmed.indexOf('{')
  const lastBrace = trimmed.lastIndexOf('}')
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const fromSlice = parseUpbgeLogicNodesJson(trimmed.slice(firstBrace, lastBrace + 1))
    if (fromSlice) return fromSlice
  }
  return parseUpbgeCompiledPython(trimmed)
}

/**
 * Paste this Python script inside UPBGE's Scripting workspace and click Run.
 * Automatically finds your active/populated UPBGE Logic Node Tree (BGELogicTree / LogicNodeTreeType),
 * converts positions, sockets, official RGB colors, values, and links, and copies JSON to your clipboard.
 */
export const UPBGE_NODES_EXPORT_PYTHON_SCRIPT = `import bpy, json

def _is_logic_tree(ng):
    if not ng:
        return False
    idn = getattr(ng, 'bl_idname', '') or ''
    return idn in ('BGELogicTree', 'LogicNodeTreeType') or 'logic' in idn.lower()

def _find_logic_tree():
    # 1) Prefer an open Logic Node Editor with nodes
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == 'NODE_EDITOR':
                space = area.spaces.active
                nt = getattr(space, 'edit_tree', None) or getattr(space, 'node_tree', None)
                if nt and _is_logic_tree(nt) and len(nt.nodes) > 0:
                    return nt
    # 2) Otherwise pick the populated UPBGE logic node group with the most nodes
    logic_groups = [ng for ng in bpy.data.node_groups if _is_logic_tree(ng)]
    if logic_groups:
        logic_groups.sort(key=lambda g: len(g.nodes), reverse=True)
        if len(logic_groups[0].nodes) > 0:
            return logic_groups[0]
    # 3) Fallback: any open Node Editor tree with nodes
    for win in bpy.context.window_manager.windows:
        for area in win.screen.areas:
            if area.type == 'NODE_EDITOR':
                nt = getattr(area.spaces.active, 'node_tree', None)
                if nt and len(nt.nodes) > 0:
                    return nt
    return logic_groups[0] if logic_groups else None

def _rgb_hex(col):
    if not col or len(col) < 3:
        return None
    r, g, b = (max(0, min(255, int(round(c * 255)))) for c in col[:3])
    return f"#{r:02x}{g:02x}{b:02x}"

def _sock_val(sock):
    if not hasattr(sock, 'default_value'):
        return None
    v = sock.default_value
    if v is None:
        return None
    if isinstance(v, (bool, int, float, str)):
        return v
    if hasattr(v, 'name'):
        return v.name
    try:
        return ", ".join(str(round(float(x), 3)) for x in v)
    except Exception:
        return str(v)

tree = _find_logic_tree()
assert tree is not None, "Open a UPBGE Logic Node Tree first."

nodes_raw = list(tree.nodes)
min_x = min((n.location.x for n in nodes_raw), default=0.0)
max_y = max((n.location.y for n in nodes_raw), default=0.0)

node_ids = {}
nodes = []
for idx, n in enumerate(nodes_raw):
    nid = f"n{idx + 1}"
    node_ids[n.name] = nid
    ins = []
    for si, s in enumerate(n.inputs):
        if getattr(s, 'hide', False) and not s.is_linked:
            continue
        col = None
        try:
            col = _rgb_hex(s.draw_color_simple())
        except Exception:
            pass
        ins.append({
            "id": f"in_{si}",
            "name": s.name or s.identifier,
            "type": s.type,
            "bl_idname": s.bl_idname,
            "color": col,
            "value": _sock_val(s),
        })
    outs = []
    for si, s in enumerate(n.outputs):
        if getattr(s, 'hide', False) and not s.is_linked:
            continue
        col = None
        try:
            col = _rgb_hex(s.draw_color_simple())
        except Exception:
            pass
        outs.append({
            "id": f"out_{si}",
            "name": s.name or s.identifier,
            "type": s.type,
            "bl_idname": s.bl_idname,
            "color": col,
        })
    nodes.append({
        "id": nid,
        "bl_idname": n.bl_idname,
        "label": n.label or n.name,
        "x": round(n.location.x - min_x + 40),
        "y": round(max_y - n.location.y + 40),
        "width": round(n.width) if n.width else 200,
        "color": _rgb_hex(n.color) if getattr(n, 'use_custom_color', False) else None,
        "collapsed": bool(getattr(n, 'hide', False)),
        "inputs": ins,
        "outputs": outs,
    })

links = []
for l in tree.links:
    if not l.from_node or not l.to_node:
        continue
    fn = node_ids.get(l.from_node.name)
    tn = node_ids.get(l.to_node.name)
    if not fn or not tn:
        continue
    fi = next((f"out_{i}" for i, s in enumerate(l.from_node.outputs) if s == l.from_socket), l.from_socket.name)
    ti = next((f"in_{i}" for i, s in enumerate(l.to_node.inputs) if s == l.to_socket), l.to_socket.name)
    links.append({"fromNode": fn, "fromSocket": fi, "toNode": tn, "toSocket": ti})

payload = {
    "version": 1,
    "title": tree.name,
    "treeName": tree.name,
    "nodes": nodes,
    "links": links,
}
bpy.context.window_manager.clipboard = json.dumps(payload, indent=2)
print(f"Copied UPBGE Logic Node Tree '{tree.name}' ({len(nodes)} nodes, {len(links)} links) to clipboard!")
`

function pyStr(value: string): string {
  return JSON.stringify(value)
}

/**
 * Generates a UPBGE Python script that reconstructs this BGELogicTree inside UPBGE.
 */
export function generateUpbgeNodesImportPython(data: LogicNodeTreeData): string {
  const treeName = data.treeName || data.title || 'NL_ImportedTree'
  const lines: string[] = [
    '# Paste into UPBGE Scripting workspace and click Run to recreate this Logic Node Tree',
    'import bpy',
    '',
    `tree = bpy.data.node_groups.new(name=${pyStr(treeName)}, type='BGELogicTree')`,
    'nodes = {}',
    '',
  ]

  for (const node of data.nodes) {
    lines.push(`try:`)
    lines.push(`    n = tree.nodes.new(${pyStr(node.bl_idname)})`)
    lines.push(`    n.label = ${pyStr(node.label)}`)
    lines.push(`    n.location = (${Math.round(node.x)}, ${Math.round(-node.y)})`)
    if (node.width) lines.push(`    n.width = ${Math.round(node.width)}`)
    if (node.collapsed) lines.push(`    n.hide = True`)
    for (let i = 0; i < node.inputs.length; i += 1) {
      const sock = node.inputs[i]
      if (sock.value === undefined || sock.value === '') continue
      const valExpr = typeof sock.value === 'boolean'
        ? (sock.value ? 'True' : 'False')
        : typeof sock.value === 'number'
          ? String(sock.value)
          : pyStr(sock.value)
      lines.push(`    if ${i} < len(n.inputs) and hasattr(n.inputs[${i}], 'default_value'):`)
      lines.push(`        try: n.inputs[${i}].default_value = ${valExpr}`)
      lines.push(`        except Exception: pass`)
    }
    lines.push(`    nodes[${pyStr(node.id)}] = n`)
    lines.push(`except Exception as err:`)
    lines.push(`    print("Skipped node", ${pyStr(node.bl_idname)}, err)`)
    lines.push('')
  }

  for (const link of data.links) {
    const srcNode = data.nodes.find((n) => n.id === link.fromNode)
    const dstNode = data.nodes.find((n) => n.id === link.toNode)
    if (!srcNode || !dstNode) continue
    const outIdx = Math.max(0, srcNode.outputs.findIndex((s) => s.id === link.fromSocket))
    const inIdx = Math.max(0, dstNode.inputs.findIndex((s) => s.id === link.toSocket))
    lines.push(`if ${pyStr(link.fromNode)} in nodes and ${pyStr(link.toNode)} in nodes:`)
    lines.push(`    try: tree.links.new(nodes[${pyStr(link.fromNode)}].outputs[${outIdx}], nodes[${pyStr(link.toNode)}].inputs[${inIdx}])`)
    lines.push(`    except Exception: pass`)
  }

  lines.push('')
  lines.push(`print(f"Created UPBGE Logic Node Tree '{tree.name}' with {len(nodes)} nodes!")`)
  return lines.join('\n')
}
