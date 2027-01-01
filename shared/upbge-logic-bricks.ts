/**
 * Canonical UPBGE Logic Bricks catalog, schema helpers, and bidirectional
 * UPBGE <-> Admin clipboard/Python converters.
 *
 * Brick types and property names match UPBGE's Blender RNA definitions:
 *   - source/blender/makesrna/intern/rna_sensor.cc
 *   - source/blender/makesrna/intern/rna_controller.cc
 *   - source/blender/makesrna/intern/rna_actuator.cc
 */

export type LogicFieldType = 'text' | 'number' | 'boolean' | 'select'

export type LogicFieldSpec = {
  key: string
  label: string
  type: LogicFieldType
  defaultValue: string | number | boolean
  options?: readonly {value: string; label: string}[]
  placeholder?: string
}

export type LogicBrickSpec = {
  type: string
  label: string
  shortLabel?: string
  fields: readonly LogicFieldSpec[]
}

export const UPBGE_SENSORS: readonly LogicBrickSpec[] = [
  {type: 'ALWAYS', label: 'Always', fields: []},
  {
    type: 'KEYBOARD',
    label: 'Keyboard',
    fields: [
      {key: 'key', label: 'Key', type: 'text', defaultValue: 'W', placeholder: 'W, SPACE, LEFT_SHIFT'},
      {key: 'modifier_key_1', label: 'First Modifier', type: 'text', defaultValue: '', placeholder: 'NONE'},
      {key: 'use_all_keys', label: 'All Keys', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'MOUSE',
    label: 'Mouse',
    fields: [
      {
        key: 'mouse_event',
        label: 'Mouse Event',
        type: 'select',
        defaultValue: 'LEFTCLICK',
        options: [
          {value: 'LEFTCLICK', label: 'Left Button'},
          {value: 'MIDDLECLICK', label: 'Middle Button'},
          {value: 'RIGHTCLICK', label: 'Right Button'},
          {value: 'WHEELUP', label: 'Wheel Up'},
          {value: 'WHEELDOWN', label: 'Wheel Down'},
          {value: 'MOVEMENT', label: 'Movement'},
          {value: 'MOUSEOVER', label: 'Mouse Over'},
          {value: 'MOUSEOVERANY', label: 'Mouse Over Any'},
        ],
      },
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'Optional filter'},
      {key: 'use_pulse', label: 'Pulse', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'COLLISION',
    label: 'Collision',
    fields: [
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'e.g. Ground'},
      {key: 'material', label: 'Material', type: 'text', defaultValue: '', placeholder: 'Optional material'},
      {key: 'use_pulse', label: 'Pulse', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'PROPERTY',
    label: 'Property',
    fields: [
      {
        key: 'evaluation_type',
        label: 'Evaluation',
        type: 'select',
        defaultValue: 'PROPEQUAL',
        options: [
          {value: 'PROPEQUAL', label: 'Equal'},
          {value: 'PROPNEQUAL', label: 'Not Equal'},
          {value: 'PROPINTERVAL', label: 'Interval'},
          {value: 'PROPCHANGED', label: 'Changed'},
          {value: 'PROPLESSTHAN', label: 'Less Than'},
          {value: 'PROPGREATERTHAN', label: 'Greater Than'},
        ],
      },
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'e.g. Health'},
      {key: 'value', label: 'Value', type: 'text', defaultValue: '', placeholder: 'e.g. 0'},
      {key: 'value_max', label: 'Max', type: 'text', defaultValue: '', placeholder: 'Interval max'},
    ],
  },
  {
    type: 'DELAY',
    label: 'Delay',
    fields: [
      {key: 'delay', label: 'Delay', type: 'number', defaultValue: 0},
      {key: 'duration', label: 'Duration', type: 'number', defaultValue: 0},
      {key: 'use_repeat', label: 'Repeat', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'RAY',
    label: 'Ray',
    fields: [
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'Filter property'},
      {
        key: 'axis',
        label: 'Axis',
        type: 'select',
        defaultValue: 'YAXIS',
        options: [
          {value: 'XAXIS', label: '+X Axis'},
          {value: 'YAXIS', label: '+Y Axis'},
          {value: 'ZAXIS', label: '+Z Axis'},
          {value: 'NEGXAXIS', label: '-X Axis'},
          {value: 'NEGYAXIS', label: '-Y Axis'},
          {value: 'NEGZAXIS', label: '-Z Axis'},
        ],
      },
      {key: 'range', label: 'Range', type: 'number', defaultValue: 10},
      {key: 'use_x_ray', label: 'X-Ray', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'NEAR',
    label: 'Near',
    fields: [
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'Filter property'},
      {key: 'distance', label: 'Distance', type: 'number', defaultValue: 1},
      {key: 'reset_distance', label: 'Reset Distance', type: 'number', defaultValue: 1},
    ],
  },
  {
    type: 'RADAR',
    label: 'Radar',
    fields: [
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'Filter property'},
      {
        key: 'axis',
        label: 'Axis',
        type: 'select',
        defaultValue: 'YAXIS',
        options: [
          {value: 'XAXIS', label: '+X Axis'},
          {value: 'YAXIS', label: '+Y Axis'},
          {value: 'ZAXIS', label: '+Z Axis'},
          {value: 'NEGXAXIS', label: '-X Axis'},
          {value: 'NEGYAXIS', label: '-Y Axis'},
          {value: 'NEGZAXIS', label: '-Z Axis'},
        ],
      },
      {key: 'angle', label: 'Angle', type: 'number', defaultValue: 45},
      {key: 'distance', label: 'Distance', type: 'number', defaultValue: 10},
    ],
  },
  {
    type: 'MESSAGE',
    label: 'Message',
    fields: [
      {key: 'subject', label: 'Subject', type: 'text', defaultValue: '', placeholder: 'Message subject'},
    ],
  },
  {
    type: 'ACTUATOR',
    label: 'Actuator',
    fields: [
      {key: 'actuator', label: 'Actuator', type: 'text', defaultValue: '', placeholder: 'Actuator name'},
    ],
  },
  {
    type: 'MOVEMENT',
    label: 'Movement',
    fields: [
      {
        key: 'axis',
        label: 'Axis',
        type: 'select',
        defaultValue: 'ALLAXIS',
        options: [
          {value: 'ALLAXIS', label: 'All Axis'},
          {value: 'XAXIS', label: '+X Axis'},
          {value: 'YAXIS', label: '+Y Axis'},
          {value: 'ZAXIS', label: '+Z Axis'},
          {value: 'NEGXAXIS', label: '-X Axis'},
          {value: 'NEGYAXIS', label: '-Y Axis'},
          {value: 'NEGZAXIS', label: '-Z Axis'},
        ],
      },
      {key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 0.01},
    ],
  },
  {
    type: 'RANDOM',
    label: 'Random',
    fields: [
      {key: 'seed', label: 'Seed', type: 'number', defaultValue: 1},
    ],
  },
  {
    type: 'JOYSTICK',
    label: 'Joystick',
    fields: [
      {
        key: 'event_type',
        label: 'Event Type',
        type: 'select',
        defaultValue: 'BUTTON',
        options: [
          {value: 'BUTTON', label: 'Button'},
          {value: 'AXIS', label: 'Stick Directions'},
          {value: 'AXIS_SINGLE', label: 'Single Axis'},
          {value: 'SHOULDER_TRIGGERS', label: 'Shoulder Triggers'},
        ],
      },
      {key: 'joystick_index', label: 'Index', type: 'number', defaultValue: 0},
      {key: 'use_all_events', label: 'All Events', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'ARMATURE',
    label: 'Armature',
    fields: [
      {
        key: 'test_type',
        label: 'Test',
        type: 'select',
        defaultValue: 'STATECHG',
        options: [
          {value: 'STATECHG', label: 'State Changed'},
          {value: 'LINERRORBELOW', label: 'Lin Error Below'},
          {value: 'LINERRORABOVE', label: 'Lin Error Above'},
          {value: 'ROTERRORBELOW', label: 'Rot Error Below'},
          {value: 'ROTERRORABOVE', label: 'Rot Error Above'},
        ],
      },
      {key: 'bone', label: 'Bone', type: 'text', defaultValue: ''},
      {key: 'constraint', label: 'Constraint', type: 'text', defaultValue: ''},
      {key: 'value', label: 'Value', type: 'number', defaultValue: 0},
    ],
  },
] as const

export const UPBGE_CONTROLLERS: readonly LogicBrickSpec[] = [
  {type: 'LOGIC_AND', label: 'And', shortLabel: 'AND', fields: []},
  {type: 'LOGIC_OR', label: 'Or', shortLabel: 'OR', fields: []},
  {type: 'LOGIC_NAND', label: 'Nand', shortLabel: 'NAND', fields: []},
  {type: 'LOGIC_NOR', label: 'Nor', shortLabel: 'NOR', fields: []},
  {type: 'LOGIC_XOR', label: 'Xor', shortLabel: 'XOR', fields: []},
  {type: 'LOGIC_XNOR', label: 'Xnor', shortLabel: 'XNOR', fields: []},
  {
    type: 'EXPRESSION',
    label: 'Expression',
    shortLabel: 'EXP',
    fields: [
      {key: 'expression', label: 'Expression', type: 'text', defaultValue: '', placeholder: 'e.g. Health > 0 AND KeyW'},
    ],
  },
  {
    type: 'PYTHON',
    label: 'Python',
    shortLabel: 'PY',
    fields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'SCRIPT',
        options: [
          {value: 'SCRIPT', label: 'Script'},
          {value: 'MODULE', label: 'Module'},
        ],
      },
      {key: 'text', label: 'Script', type: 'text', defaultValue: '', placeholder: 'player.py'},
      {key: 'module', label: 'Module', type: 'text', defaultValue: '', placeholder: 'player.main'},
      {key: 'use_debug', label: 'Debug', type: 'boolean', defaultValue: false},
    ],
  },
] as const

export const UPBGE_ACTUATORS: readonly LogicBrickSpec[] = [
  {
    type: 'MOTION',
    label: 'Motion',
    fields: [
      {
        key: 'mode',
        label: 'Motion Type',
        type: 'select',
        defaultValue: 'OBJECT_NORMAL',
        options: [
          {value: 'OBJECT_NORMAL', label: 'Simple Motion'},
          {value: 'OBJECT_SERVO', label: 'Servo Control'},
          {value: 'OBJECT_CHARACTER', label: 'Character Motion'},
        ],
      },
      {key: 'offset_location', label: 'Loc (X, Y, Z)', type: 'text', defaultValue: '0, 0, 0', placeholder: '0, 0.1, 0'},
      {key: 'offset_rotation', label: 'Rot (X, Y, Z)', type: 'text', defaultValue: '0, 0, 0', placeholder: '0, 0, 0'},
      {key: 'linear_velocity', label: 'LinV (X, Y, Z)', type: 'text', defaultValue: '0, 0, 0', placeholder: '0, 5, 0'},
      {key: 'use_local_location', label: 'Local', type: 'boolean', defaultValue: true},
      {key: 'use_character_jump', label: 'Jump', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'ACTION',
    label: 'Action',
    fields: [
      {
        key: 'play_mode',
        label: 'Play Mode',
        type: 'select',
        defaultValue: 'PLAY',
        options: [
          {value: 'PLAY', label: 'Play'},
          {value: 'PINGPONG', label: 'Ping Pong'},
          {value: 'FLIPPER', label: 'Flipper'},
          {value: 'LOOPSTOP', label: 'Loop Stop'},
          {value: 'LOOPEND', label: 'Loop End'},
          {value: 'PROPERTY', label: 'Property'},
        ],
      },
      {key: 'action', label: 'Action', type: 'text', defaultValue: '', placeholder: 'WalkCycle'},
      {key: 'frame_start', label: 'Start Frame', type: 'number', defaultValue: 1},
      {key: 'frame_end', label: 'End Frame', type: 'number', defaultValue: 30},
      {key: 'layer', label: 'Layer', type: 'number', defaultValue: 0},
    ],
  },
  {
    type: 'PROPERTY',
    label: 'Property',
    fields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'ASSIGN',
        options: [
          {value: 'ASSIGN', label: 'Assign'},
          {value: 'ADD', label: 'Add'},
          {value: 'COPY', label: 'Copy'},
          {value: 'TOGGLE', label: 'Toggle'},
          {value: 'LEVEL', label: 'Level'},
        ],
      },
      {key: 'property', label: 'Property', type: 'text', defaultValue: '', placeholder: 'Health'},
      {key: 'value', label: 'Value', type: 'text', defaultValue: '', placeholder: '-10'},
    ],
  },
  {
    type: 'EDIT_OBJECT',
    label: 'Edit Object',
    fields: [
      {
        key: 'mode',
        label: 'Edit Object',
        type: 'select',
        defaultValue: 'ADDOBJECT',
        options: [
          {value: 'ADDOBJECT', label: 'Add Object'},
          {value: 'ENDOBJECT', label: 'End Object'},
          {value: 'REPLACEMESH', label: 'Replace Mesh'},
          {value: 'TRACKTO', label: 'Track To'},
          {value: 'DYNAMICS', label: 'Dynamics'},
        ],
      },
      {key: 'object', label: 'Object', type: 'text', defaultValue: '', placeholder: 'Bullet'},
      {key: 'time', label: 'Time', type: 'number', defaultValue: 0},
    ],
  },
  {
    type: 'SOUND',
    label: 'Sound',
    fields: [
      {key: 'sound', label: 'Sound', type: 'text', defaultValue: '', placeholder: 'footstep.wav'},
      {
        key: 'mode',
        label: 'Play Mode',
        type: 'select',
        defaultValue: 'PLAYSTOP',
        options: [
          {value: 'PLAYSTOP', label: 'Play Stop'},
          {value: 'PLAYEND', label: 'Play End'},
          {value: 'LOOPSTOP', label: 'Loop Stop'},
          {value: 'LOOPEND', label: 'Loop End'},
          {value: 'LOOPBIDIRECTIONAL', label: 'Loop Bidirectional'},
        ],
      },
      {key: 'volume', label: 'Volume', type: 'number', defaultValue: 1},
      {key: 'pitch', label: 'Pitch', type: 'number', defaultValue: 0},
    ],
  },
  {
    type: 'SCENE',
    label: 'Scene',
    fields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'SET',
        options: [
          {value: 'RESTART', label: 'Restart'},
          {value: 'SET', label: 'Set Scene'},
          {value: 'CAMERA', label: 'Set Camera'},
        ],
      },
      {key: 'scene', label: 'Scene', type: 'text', defaultValue: ''},
      {key: 'camera', label: 'Camera', type: 'text', defaultValue: ''},
    ],
  },
  {
    type: 'MESSAGE',
    label: 'Message',
    fields: [
      {key: 'to_property', label: 'To', type: 'text', defaultValue: '', placeholder: 'Object name'},
      {key: 'subject', label: 'Subject', type: 'text', defaultValue: '', placeholder: 'Damage'},
      {
        key: 'body_type',
        label: 'Body Type',
        type: 'select',
        defaultValue: 'TEXT',
        options: [
          {value: 'TEXT', label: 'Text'},
          {value: 'PROPERTY', label: 'Property'},
        ],
      },
      {key: 'body_message', label: 'Body', type: 'text', defaultValue: ''},
    ],
  },
  {
    type: 'STATE',
    label: 'State',
    fields: [
      {
        key: 'operation',
        label: 'Operation',
        type: 'select',
        defaultValue: 'SET',
        options: [
          {value: 'SET', label: 'Set State'},
          {value: 'ADD', label: 'Add State'},
          {value: 'REMOVE', label: 'Remove State'},
          {value: 'CHANGE', label: 'Change State'},
        ],
      },
      {key: 'states', label: 'States', type: 'number', defaultValue: 1},
    ],
  },
  {
    type: 'VISIBILITY',
    label: 'Visibility',
    fields: [
      {key: 'use_visible', label: 'Visible', type: 'boolean', defaultValue: true},
      {key: 'use_occlusion', label: 'Occlusion', type: 'boolean', defaultValue: false},
      {key: 'apply_to_children', label: 'Children', type: 'boolean', defaultValue: false},
    ],
  },
  {
    type: 'MOUSE',
    label: 'Mouse',
    fields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'LOOK',
        options: [
          {value: 'VISIBILITY', label: 'Visibility'},
          {value: 'LOOK', label: 'Look'},
        ],
      },
      {key: 'use_axis_x', label: 'Use X Axis', type: 'boolean', defaultValue: true},
      {key: 'use_axis_y', label: 'Use Y Axis', type: 'boolean', defaultValue: true},
      {key: 'sensitivity_x', label: 'Sensitivity X', type: 'number', defaultValue: 2},
      {key: 'sensitivity_y', label: 'Sensitivity Y', type: 'number', defaultValue: 2},
    ],
  },
  {
    type: 'CAMERA',
    label: 'Camera',
    fields: [
      {key: 'object', label: 'Camera Object', type: 'text', defaultValue: ''},
      {key: 'height', label: 'Height', type: 'number', defaultValue: 2},
      {key: 'min', label: 'Min Range', type: 'number', defaultValue: 2},
      {key: 'max', label: 'Max Range', type: 'number', defaultValue: 6},
    ],
  },
  {
    type: 'STEERING',
    label: 'Steering',
    fields: [
      {
        key: 'mode',
        label: 'Behavior',
        type: 'select',
        defaultValue: 'PATHFOLLOWING',
        options: [
          {value: 'SEEK', label: 'Seek'},
          {value: 'FLEE', label: 'Flee'},
          {value: 'PATHFOLLOWING', label: 'Path Following'},
        ],
      },
      {key: 'target', label: 'Target Object', type: 'text', defaultValue: ''},
      {key: 'navmesh', label: 'Navigation Mesh', type: 'text', defaultValue: ''},
      {key: 'velocity', label: 'Velocity', type: 'number', defaultValue: 3},
      {key: 'distance', label: 'Distance', type: 'number', defaultValue: 1},
    ],
  },
  {
    type: 'GAME',
    label: 'Game',
    fields: [
      {
        key: 'mode',
        label: 'Game',
        type: 'select',
        defaultValue: 'RESTART',
        options: [
          {value: 'START', label: 'Start Game From File'},
          {value: 'RESTART', label: 'Restart Game'},
          {value: 'QUIT', label: 'Quit Game'},
          {value: 'SAVECFG', label: 'Save bge.logic.globalDict'},
          {value: 'LOADCFG', label: 'Load bge.logic.globalDict'},
          {value: 'SCREENSHOT', label: 'Screenshot'},
        ],
      },
      {key: 'filename', label: 'File', type: 'text', defaultValue: ''},
    ],
  },
  {
    type: 'COLLECTION',
    label: 'Collection',
    fields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'ADD_OVERLAY',
        options: [
          {value: 'SUSPEND', label: 'Suspend Collection'},
          {value: 'RESUME', label: 'Resume Collection'},
          {value: 'ADD_OVERLAY', label: 'Add Overlay Collection'},
          {value: 'REMOVE_OVERLAY', label: 'Remove Overlay Collection'},
        ],
      },
      {key: 'collection', label: 'Collection', type: 'text', defaultValue: ''},
    ],
  },
  {
    type: 'PARENT',
    label: 'Parent',
    fields: [
      {
        key: 'mode',
        label: 'Mode',
        type: 'select',
        defaultValue: 'SETPARENT',
        options: [
          {value: 'SETPARENT', label: 'Set Parent'},
          {value: 'REMOVEPARENT', label: 'Remove Parent'},
        ],
      },
      {key: 'object', label: 'Parent Object', type: 'text', defaultValue: ''},
    ],
  },
  {
    type: 'CONSTRAINT',
    label: 'Constraint',
    fields: [
      {
        key: 'mode',
        label: 'Constraint Mode',
        type: 'select',
        defaultValue: 'LOC',
        options: [
          {value: 'LOC', label: 'Location Constraint'},
          {value: 'DIST', label: 'Distance Constraint'},
          {value: 'ORI', label: 'Orientation Constraint'},
          {value: 'FH', label: 'Force Field Constraint'},
        ],
      },
      {key: 'limit_min', label: 'Min', type: 'number', defaultValue: 0},
      {key: 'limit_max', label: 'Max', type: 'number', defaultValue: 1},
    ],
  },
  {
    type: 'FILTER_2D',
    label: 'Filter 2D',
    fields: [
      {
        key: 'mode',
        label: 'Filter 2D Type',
        type: 'select',
        defaultValue: 'CUSTOMFILTER',
        options: [
          {value: 'ENABLE', label: 'Enable Filter'},
          {value: 'DISABLE', label: 'Disable Filter'},
          {value: 'REMOVE', label: 'Remove Filter'},
          {value: 'BLUR', label: 'Blur'},
          {value: 'SHARPEN', label: 'Sharpen'},
          {value: 'DILATION', label: 'Dilation'},
          {value: 'EROSION', label: 'Erosion'},
          {value: 'LAPLACIAN', label: 'Laplacian'},
          {value: 'SOBEL', label: 'Sobel'},
          {value: 'PREWITT', label: 'Prewitt'},
          {value: 'GRAYSCALE', label: 'Gray Scale'},
          {value: 'SEPIA', label: 'Sepia'},
          {value: 'INVERT', label: 'Invert'},
          {value: 'CUSTOMFILTER', label: 'Custom Filter'},
        ],
      },
      {key: 'filter_pass', label: 'Pass Number', type: 'number', defaultValue: 0},
      {key: 'glsl_shader', label: 'Script', type: 'text', defaultValue: ''},
    ],
  },
  {
    type: 'ARMATURE',
    label: 'Armature',
    fields: [
      {
        key: 'mode',
        label: 'Constraint Type',
        type: 'select',
        defaultValue: 'RUN',
        options: [
          {value: 'RUN', label: 'Run Armature'},
          {value: 'ENABLE', label: 'Enable'},
          {value: 'DISABLE', label: 'Disable'},
          {value: 'SETTARGET', label: 'Set Target'},
          {value: 'SETWEIGHT', label: 'Set Weight'},
          {value: 'SETINFLUENCE', label: 'Set Influence'},
        ],
      },
      {key: 'bone', label: 'Bone', type: 'text', defaultValue: ''},
      {key: 'constraint', label: 'Constraint', type: 'text', defaultValue: ''},
      {key: 'target', label: 'Target', type: 'text', defaultValue: ''},
      {key: 'weight', label: 'Weight', type: 'number', defaultValue: 1},
    ],
  },
  {
    type: 'RANDOM',
    label: 'Random',
    fields: [
      {key: 'property', label: 'Property', type: 'text', defaultValue: ''},
      {
        key: 'distribution',
        label: 'Distribution',
        type: 'select',
        defaultValue: 'INT_UNIFORM',
        options: [
          {value: 'BOOL_CONSTANT', label: 'Bool Constant'},
          {value: 'BOOL_UNIFORM', label: 'Bool Uniform'},
          {value: 'INT_UNIFORM', label: 'Int Uniform'},
          {value: 'FLOAT_UNIFORM', label: 'Float Uniform'},
        ],
      },
    ],
  },
  {
    type: 'VIBRATION',
    label: 'Vibration',
    fields: [
      {
        key: 'mode',
        label: 'Action',
        type: 'select',
        defaultValue: 'PLAY',
        options: [
          {value: 'PLAY', label: 'Play'},
          {value: 'STOP', label: 'Stop'},
        ],
      },
      {key: 'joy_index', label: 'Joystick Index', type: 'number', defaultValue: 0},
      {key: 'joy_strength_left', label: 'Left Strength', type: 'number', defaultValue: 0.5},
      {key: 'joy_strength_right', label: 'Right Strength', type: 'number', defaultValue: 0.5},
      {key: 'joy_duration', label: 'Duration (ms)', type: 'number', defaultValue: 500},
    ],
  },
] as const

export type BrickPropValue = string | number | boolean

export type LogicSensor = {
  id: string
  name: string
  type: string
  expanded?: boolean
  pulseTrue?: boolean
  pulseFalse?: boolean
  tickSkip?: number
  level?: boolean
  tap?: boolean
  invert?: boolean
  props?: Record<string, BrickPropValue>
}

export type LogicController = {
  id: string
  name: string
  type: string
  expanded?: boolean
  state?: number
  priority?: boolean
  props?: Record<string, BrickPropValue>
}

export type LogicActuator = {
  id: string
  name: string
  type: string
  expanded?: boolean
  props?: Record<string, BrickPropValue>
}

export type LogicLink = {
  fromKind: 'sensor' | 'controller'
  fromId: string
  toKind: 'controller' | 'actuator'
  toId: string
}

export type LogicBricksData = {
  title?: string
  objectName?: string
  caption?: string
  sensors: LogicSensor[]
  controllers: LogicController[]
  actuators: LogicActuator[]
  links: LogicLink[]
}

export function findSpec(column: 'sensor' | 'controller' | 'actuator', type: string): LogicBrickSpec | undefined {
  const list = column === 'sensor' ? UPBGE_SENSORS : column === 'controller' ? UPBGE_CONTROLLERS : UPBGE_ACTUATORS
  return list.find((item) => item.type === type)
}

export function defaultPropsFor(column: 'sensor' | 'controller' | 'actuator', type: string): Record<string, BrickPropValue> {
  const spec = findSpec(column, type)
  const props: Record<string, BrickPropValue> = {}
  if (!spec) return props
  for (const field of spec.fields) props[field.key] = field.defaultValue
  return props
}

export function createStarterLogicBricks(): LogicBricksData {
  return {
    title: 'UPBGE Logic Bricks',
    objectName: 'Player',
    caption: '',
    sensors: [
      {
        id: 's1',
        name: 'MoveForward',
        type: 'KEYBOARD',
        expanded: true,
        pulseTrue: true,
        props: {key: 'W', modifier_key_1: '', use_all_keys: false},
      },
    ],
    controllers: [
      {
        id: 'c1',
        name: 'And',
        type: 'LOGIC_AND',
        expanded: false,
        state: 1,
        priority: false,
        props: {},
      },
    ],
    actuators: [
      {
        id: 'a1',
        name: 'Motion',
        type: 'MOTION',
        expanded: true,
        props: {mode: 'OBJECT_NORMAL', offset_location: '0, 0.1, 0', offset_rotation: '0, 0, 0', linear_velocity: '0, 0, 0', use_local_location: true, use_character_jump: false},
      },
    ],
    links: [
      {fromKind: 'sensor', fromId: 's1', toKind: 'controller', toId: 'c1'},
      {fromKind: 'controller', fromId: 'c1', toKind: 'actuator', toId: 'a1'},
    ],
  }
}

function sanitizeProps(raw: unknown): Record<string, BrickPropValue> {
  const result: Record<string, BrickPropValue> = {}
  if (!raw || typeof raw !== 'object') return result
  for (const [key, value] of Object.entries(raw as Record<string, unknown>).slice(0, 24)) {
    if (!/^[a-zA-Z0-9_]{1,48}$/.test(key)) continue
    if (typeof value === 'string') result[key] = value.slice(0, 240)
    else if (typeof value === 'number' && Number.isFinite(value)) result[key] = value
    else if (typeof value === 'boolean') result[key] = value
  }
  return result
}

export function normalizeLogicBricks(raw: unknown): LogicBricksData {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const sensorTypes = new Set(UPBGE_SENSORS.map((s) => s.type))
  const controllerTypes = new Set(UPBGE_CONTROLLERS.map((c) => c.type))
  const actuatorTypes = new Set(UPBGE_ACTUATORS.map((a) => a.type))

  const sensors: LogicSensor[] = (Array.isArray(obj.sensors) ? obj.sensors : [])
    .slice(0, 40)
    .filter((s): s is Record<string, unknown> => !!s && typeof s === 'object')
    .map((s, idx) => {
      const type = typeof s.type === 'string' && sensorTypes.has(s.type) ? s.type : 'ALWAYS'
      const spec = findSpec('sensor', type)!
      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.slice(0, 40) : `s${idx + 1}`,
        name: typeof s.name === 'string' && s.name.trim() ? s.name.slice(0, 80) : spec.label,
        type,
        expanded: s.expanded !== false,
        pulseTrue: Boolean(s.pulseTrue),
        pulseFalse: Boolean(s.pulseFalse),
        tickSkip: typeof s.tickSkip === 'number' && Number.isFinite(s.tickSkip) ? Math.max(0, Math.round(s.tickSkip)) : 0,
        level: Boolean(s.level),
        tap: Boolean(s.tap),
        invert: Boolean(s.invert),
        props: {...defaultPropsFor('sensor', type), ...sanitizeProps(s.props)},
      }
    })

  const controllers: LogicController[] = (Array.isArray(obj.controllers) ? obj.controllers : [])
    .slice(0, 40)
    .filter((c): c is Record<string, unknown> => !!c && typeof c === 'object')
    .map((c, idx) => {
      const type = typeof c.type === 'string' && controllerTypes.has(c.type) ? c.type : 'LOGIC_AND'
      const spec = findSpec('controller', type)!
      return {
        id: typeof c.id === 'string' && c.id.trim() ? c.id.slice(0, 40) : `c${idx + 1}`,
        name: typeof c.name === 'string' && c.name.trim() ? c.name.slice(0, 80) : spec.label,
        type,
        expanded: Boolean(c.expanded),
        state: typeof c.state === 'number' && Number.isFinite(c.state) ? Math.max(1, Math.min(30, Math.round(c.state))) : 1,
        priority: Boolean(c.priority),
        props: {...defaultPropsFor('controller', type), ...sanitizeProps(c.props)},
      }
    })

  const actuators: LogicActuator[] = (Array.isArray(obj.actuators) ? obj.actuators : [])
    .slice(0, 40)
    .filter((a): a is Record<string, unknown> => !!a && typeof a === 'object')
    .map((a, idx) => {
      const type = typeof a.type === 'string' && actuatorTypes.has(a.type) ? a.type : 'MOTION'
      const spec = findSpec('actuator', type)!
      return {
        id: typeof a.id === 'string' && a.id.trim() ? a.id.slice(0, 40) : `a${idx + 1}`,
        name: typeof a.name === 'string' && a.name.trim() ? a.name.slice(0, 80) : spec.label,
        type,
        expanded: a.expanded !== false,
        props: {...defaultPropsFor('actuator', type), ...sanitizeProps(a.props)},
      }
    })

  const sensorIds = new Set(sensors.map((s) => s.id))
  const controllerIds = new Set(controllers.map((c) => c.id))
  const actuatorIds = new Set(actuators.map((a) => a.id))
  const seen = new Set<string>()
  const links: LogicLink[] = []

  for (const item of Array.isArray(obj.links) ? obj.links.slice(0, 200) : []) {
    if (!item || typeof item !== 'object') continue
    const link = item as Record<string, unknown>
    const fromKind = link.fromKind === 'sensor' || link.fromKind === 'controller' ? link.fromKind : null
    const toKind = link.toKind === 'controller' || link.toKind === 'actuator' ? link.toKind : null
    const fromId = typeof link.fromId === 'string' ? link.fromId : ''
    const toId = typeof link.toId === 'string' ? link.toId : ''
    if (!fromKind || !toKind) continue
    const valid =
      (fromKind === 'sensor' && toKind === 'controller' && sensorIds.has(fromId) && controllerIds.has(toId)) ||
      (fromKind === 'controller' && toKind === 'actuator' && controllerIds.has(fromId) && actuatorIds.has(toId))
    if (!valid) continue
    const key = `${fromKind}:${fromId}->${toKind}:${toId}`
    if (seen.has(key)) continue
    seen.add(key)
    links.push({fromKind, fromId, toKind, toId})
  }

  return {
    title: typeof obj.title === 'string' ? obj.title.slice(0, 140) : '',
    objectName: typeof obj.objectName === 'string' ? obj.objectName.slice(0, 80) : '',
    caption: typeof obj.caption === 'string' ? obj.caption.slice(0, 320) : '',
    sensors,
    controllers,
    actuators,
    links,
  }
}

export function parseUpbgeLogicJson(raw: string): LogicBricksData | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const data = normalizeLogicBricks(parsed)
    if (!data.sensors.length && !data.controllers.length && !data.actuators.length) return null
    return data
  } catch {
    return null
  }
}

/**
 * Run this script inside UPBGE (Scripting tab) with your object selected.
 * It copies all Sensors, Controllers, Actuators, parameters, and wire links
 * directly to your clipboard so you can paste them into /logic_bricks in Admin.
 */
export const UPBGE_EXPORT_PYTHON_SCRIPT = `import bpy, json

obj = bpy.context.active_object
if not obj:
    raise RuntimeError("Select an object with Logic Bricks first.")

g = obj.game
SKIP = {"rna_type", "name", "type", "active", "show_expanded", "pin", "use_pulse_true_level",
        "use_pulse_false_level", "tick_skip", "use_level", "use_tap", "invert", "controllers",
        "actuators", "states", "use_priority"}

def read_props(brick):
    out = {}
    for p in brick.bl_rna.properties:
        k = p.identifier
        if k in SKIP or p.is_readonly:
            continue
        try:
            v = getattr(brick, k)
            if v is None:
                continue
            if hasattr(v, "name"):
                out[k] = v.name
            elif isinstance(v, (bool, int, float, str)):
                out[k] = round(v, 4) if isinstance(v, float) else v
            elif hasattr(v, "__len__") and len(v) <= 4:
                out[k] = ", ".join(str(round(x, 3) if isinstance(x, float) else x) for x in v)
        except Exception:
            pass
    return out

s_ids = {s: f"s{i+1}" for i, s in enumerate(g.sensors)}
c_ids = {c: f"c{i+1}" for i, c in enumerate(g.controllers)}
a_ids = {a: f"a{i+1}" for i, a in enumerate(g.actuators)}

links = []
for s in g.sensors:
    for c in s.controllers:
        if c in c_ids:
            links.append({"fromKind": "sensor", "fromId": s_ids[s], "toKind": "controller", "toId": c_ids[c]})
for c in g.controllers:
    for a in c.actuators:
        if a in a_ids:
            links.append({"fromKind": "controller", "fromId": c_ids[c], "toKind": "actuator", "toId": a_ids[a]})

payload = {
    "title": f"{obj.name} Logic Bricks",
    "objectName": obj.name,
    "sensors": [{
        "id": s_ids[s], "name": s.name, "type": s.type, "expanded": bool(s.show_expanded),
        "pulseTrue": bool(s.use_pulse_true_level), "pulseFalse": bool(s.use_pulse_false_level),
        "tickSkip": int(s.tick_skip), "level": bool(s.use_level), "tap": bool(s.use_tap),
        "invert": bool(s.invert), "props": read_props(s),
    } for s in g.sensors],
    "controllers": [{
        "id": c_ids[c], "name": c.name, "type": c.type, "expanded": bool(c.show_expanded),
        "state": int(c.states), "priority": bool(c.use_priority), "props": read_props(c),
    } for c in g.controllers],
    "actuators": [{
        "id": a_ids[a], "name": a.name, "type": a.type, "expanded": bool(a.show_expanded),
        "props": read_props(a),
    } for a in g.actuators],
    "links": links,
}

text = json.dumps(payload, indent=2)
bpy.context.window_manager.clipboard = text
print(text)
print(f"Copied {len(payload['sensors'])} sensors, {len(payload['controllers'])} controllers, {len(payload['actuators'])} actuators to clipboard!")
`

export function generateUpbgeImportPython(data: LogicBricksData): string {
  const safeJson = JSON.stringify(normalizeLogicBricks(data), null, 2)
  return `import bpy, json

DATA = json.loads(r'''${safeJson.replace(/'''/g, "\\'\\'\\'")}''')
obj = bpy.context.active_object
if not obj:
    raise RuntimeError("Select a target object in UPBGE first.")

s_map, c_map, a_map = {}, {}, {}

def apply_props(brick, props):
    for k, v in (props or {}).items():
        if not hasattr(brick, k):
            continue
        try:
            cur = getattr(brick, k)
            if isinstance(v, str) and hasattr(cur, "__len__") and not isinstance(cur, str):
                parts = [float(x.strip()) for x in v.split(",")]
                if len(parts) == len(cur):
                    setattr(brick, k, parts)
                    continue
            setattr(brick, k, v)
        except Exception:
            pass

for s in DATA["sensors"]:
    bpy.ops.logic.sensor_add(type=s["type"], name=s["name"], object=obj.name)
    b = obj.game.sensors[-1]
    b.use_pulse_true_level = bool(s.get("pulseTrue"))
    b.use_pulse_false_level = bool(s.get("pulseFalse"))
    b.tick_skip = int(s.get("tickSkip", 0))
    b.use_level = bool(s.get("level"))
    b.use_tap = bool(s.get("tap"))
    b.invert = bool(s.get("invert"))
    apply_props(b, s.get("props"))
    s_map[s["id"]] = b

for c in DATA["controllers"]:
    bpy.ops.logic.controller_add(type=c["type"], name=c["name"], object=obj.name)
    b = obj.game.controllers[-1]
    b.use_priority = bool(c.get("priority"))
    apply_props(b, c.get("props"))
    c_map[c["id"]] = b

for a in DATA["actuators"]:
    bpy.ops.logic.actuator_add(type=a["type"], name=a["name"], object=obj.name)
    b = obj.game.actuators[-1]
    apply_props(b, a.get("props"))
    a_map[a["id"]] = b

for link in DATA["links"]:
    if link["fromKind"] == "sensor" and link["fromId"] in s_map and link["toId"] in c_map:
        s_map[link["fromId"]].link(c_map[link["toId"]])
    elif link["fromKind"] == "controller" and link["fromId"] in c_map and link["toId"] in a_map:
        c_map[link["fromId"]].link(a_map[link["toId"]])

print("Imported UPBGE logic bricks onto", obj.name)
`
}
