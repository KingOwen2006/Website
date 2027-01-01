/**
 * Pure TypeScript Blender / UPBGE `.blend` SDNA parser for direct node clipboard import.
 *
 * Implements UPBGE's exact `BLO_core_bhead.hh` (BHead4, SmallBHead8, LargeBHead8 / Blender 5.0
 * `BLENDER17-01v...`) and `DNA_node_types.h` (`bNodeTree`, `bNode`, `bNodeSocket`, `bNodeLink`,
 * `IDProperty`) so users can press Ctrl+C in UPBGE's Logic Node Editor and Ctrl+V straight
 * into Admin (reading `%TEMP%/copybuffer_nodes.blend` or any dropped `.blend` file).
 */

import {
  buildNodeProps,
  inferNodeCategory,
  inferSocketType,
  nodeDisplayLabel,
  normalizeLogicNodes,
  type LogicNodeItem,
  type LogicNodeLink,
  type LogicNodeSocket,
  type LogicNodeTreeData,
  type LogicSocketType,
  type LogicSocketValue,
} from './upbge-logic-nodes'

type BHeadKind = 'bhead4' | 'small8' | 'large8'

type BlendBlock = {
  code: string
  sdnaIndex: number
  oldPtr: bigint
  offset: number
  length: number
  count: number
}

type SdnaField = {
  typeName: string
  rawName: string
  name: string
  isPointer: boolean
  arrayDims: number[]
  offset: number
  size: number
}

type SdnaStruct = {
  typeName: string
  size: number
  fields: Map<string, SdnaField>
}

type Sdna = {
  structs: SdnaStruct[]
  byName: Map<string, SdnaStruct>
}

const textDecoder = new TextDecoder('utf-8')

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = ''
  for (let i = 0; i < len && start + i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[start + i])
  }
  return out
}

function readCString(bytes: Uint8Array, start: number, maxLen: number): string {
  const endLimit = Math.min(bytes.length, start + maxLen)
  let end = start
  while (end < endLimit && bytes[end] !== 0) end += 1
  return textDecoder.decode(bytes.subarray(start, end))
}

function parseFieldName(raw: string): {name: string; isPointer: boolean; arrayDims: number[]} {
  let s = raw.trim()
  let isPointer = false
  // Function pointer like (*fn)()
  if (s.startsWith('(*')) {
    isPointer = true
    const m = s.match(/\(\*([A-Za-z0-9_]+)\)/)
    return {name: m ? m[1] : s, isPointer: true, arrayDims: []}
  }
  while (s.startsWith('*')) {
    isPointer = true
    s = s.slice(1)
  }
  const dims: number[] = []
  const bracketRe = /\[(\d+)\]/g
  let m: RegExpExecArray | null
  while ((m = bracketRe.exec(s)) !== null) {
    dims.push(Number(m[1]))
  }
  const name = s.replace(/\[.*$/, '')
  return {name, isPointer, arrayDims: dims}
}

function parseSdna(bytes: Uint8Array, view: DataView, start: number, length: number, le: boolean, ptrSize: number): Sdna {
  let pos = start
  const end = start + length
  const align4 = () => {
    pos = start + (((pos - start) + 3) & ~3)
  }
  const readU32 = () => {
    const v = view.getUint32(pos, le)
    pos += 4
    return v
  }
  const readU16 = () => {
    const v = view.getUint16(pos, le)
    pos += 2
    return v
  }
  const readStr = () => {
    let e = pos
    while (e < end && bytes[e] !== 0) e += 1
    const str = textDecoder.decode(bytes.subarray(pos, e))
    pos = e + 1
    return str
  }

  if (readAscii(bytes, pos, 4) !== 'SDNA') {
    throw new Error('Invalid SDNA header in .blend file')
  }
  pos += 4

  if (readAscii(bytes, pos, 4) !== 'NAME') throw new Error('Missing SDNA NAME section')
  pos += 4
  const nameCount = readU32()
  const names: string[] = []
  for (let i = 0; i < nameCount; i += 1) names.push(readStr())
  align4()

  if (readAscii(bytes, pos, 4) !== 'TYPE') throw new Error('Missing SDNA TYPE section')
  pos += 4
  const typeCount = readU32()
  const types: string[] = []
  for (let i = 0; i < typeCount; i += 1) types.push(readStr())
  align4()

  if (readAscii(bytes, pos, 4) !== 'TLEN') throw new Error('Missing SDNA TLEN section')
  pos += 4
  const typeLens: number[] = []
  for (let i = 0; i < typeCount; i += 1) typeLens.push(readU16())
  align4()

  if (readAscii(bytes, pos, 4) !== 'STRC') throw new Error('Missing SDNA STRC section')
  pos += 4
  const structCount = readU32()
  const structs: SdnaStruct[] = []
  const byName = new Map<string, SdnaStruct>()

  for (let i = 0; i < structCount; i += 1) {
    const typeIdx = readU16()
    const fieldCount = readU16()
    const typeName = types[typeIdx] ?? `Struct_${i}`
    const size = typeLens[typeIdx] ?? 0
    const fields = new Map<string, SdnaField>()
    let fieldOffset = 0
    for (let f = 0; f < fieldCount; f += 1) {
      const fTypeIdx = readU16()
      const fNameIdx = readU16()
      const fTypeName = types[fTypeIdx] ?? 'void'
      const rawName = names[fNameIdx] ?? `field_${f}`
      const parsed = parseFieldName(rawName)
      const elemSize = parsed.isPointer ? ptrSize : (typeLens[fTypeIdx] ?? 0)
      const totalElems = parsed.arrayDims.reduce((acc, d) => acc * d, 1)
      const fieldSize = elemSize * totalElems
      fields.set(parsed.name, {
        typeName: fTypeName,
        rawName,
        name: parsed.name,
        isPointer: parsed.isPointer,
        arrayDims: parsed.arrayDims,
        offset: fieldOffset,
        size: fieldSize,
      })
      fieldOffset += fieldSize
    }
    const st: SdnaStruct = {typeName, size, fields}
    structs.push(st)
    byName.set(typeName, st)
  }

  return {structs, byName}
}

function readBlendHeader(bytes: Uint8Array): {
  headerLen: number
  ptrSize: number
  littleEndian: boolean
  bheadKind: BHeadKind
} {
  if (bytes.length < 16 || readAscii(bytes, 0, 7) !== 'BLENDER') {
    throw new Error('Not an uncompressed Blender/UPBGE .blend file')
  }
  const ch7 = bytes[7]
  // Blender 5.0+ / UPBGE 0.53+: "BLENDER17-01v0504" (digits at bytes 7..8 indicate header length)
  if (ch7 >= 0x30 && ch7 <= 0x39) {
    const headerLen = Number(readAscii(bytes, 7, 2))
    const endianChar = readAscii(bytes, 12, 1)
    const littleEndian = endianChar !== 'V'
    return {headerLen, ptrSize: 8, littleEndian, bheadKind: 'large8'}
  }
  // Legacy Blender 2.8 - 4.x: "BLENDER-v402" (12 bytes)
  const ptrSize = ch7 === 0x2d ? 8 : 4 // '-' = 64-bit, '_' = 32-bit
  const littleEndian = bytes[8] !== 0x56 // 'v' = little endian, 'V' = big endian
  return {headerLen: 12, ptrSize, littleEndian, bheadKind: ptrSize === 8 ? 'small8' : 'bhead4'}
}

function parseBlocks(bytes: Uint8Array, view: DataView, headerLen: number, le: boolean, kind: BHeadKind): BlendBlock[] {
  const blocks: BlendBlock[] = []
  let pos = headerLen
  while (pos + 20 <= bytes.length) {
    const code = readAscii(bytes, pos, 4)
    let sdnaIndex = 0
    let oldPtr = 0n
    let length = 0
    let count = 0
    if (kind === 'large8') {
      if (pos + 32 > bytes.length) break
      sdnaIndex = view.getInt32(pos + 4, le)
      oldPtr = view.getBigUint64(pos + 8, le)
      length = Number(view.getBigInt64(pos + 16, le))
      count = Number(view.getBigInt64(pos + 24, le))
      pos += 32
    } else if (kind === 'small8') {
      if (pos + 24 > bytes.length) break
      length = view.getInt32(pos + 4, le)
      oldPtr = view.getBigUint64(pos + 8, le)
      sdnaIndex = view.getInt32(pos + 16, le)
      count = view.getInt32(pos + 20, le)
      pos += 24
    } else {
      length = view.getInt32(pos + 4, le)
      oldPtr = BigInt(view.getUint32(pos + 8, le))
      sdnaIndex = view.getInt32(pos + 12, le)
      count = view.getInt32(pos + 16, le)
      pos += 20
    }
    if (length < 0 || pos + length > bytes.length) break
    blocks.push({code, sdnaIndex, oldPtr, offset: pos, length, count})
    pos += length
    if (code === 'ENDB') break
  }
  return blocks
}

class StructReader {
  constructor(
    private readonly bytes: Uint8Array,
    private readonly view: DataView,
    private readonly le: boolean,
    private readonly ptrSize: number,
    readonly sdna: Sdna,
    readonly blockByPtr: Map<bigint, BlendBlock>,
  ) {}

  readPtrAt(offset: number): bigint {
    if (offset < 0 || offset + this.ptrSize > this.bytes.length) return 0n
    return this.ptrSize === 8
      ? this.view.getBigUint64(offset, this.le)
      : BigInt(this.view.getUint32(offset, this.le))
  }

  field(struct: SdnaStruct, name: string): SdnaField | undefined {
    return struct.fields.get(name)
  }

  readPtr(struct: SdnaStruct, base: number, fieldName: string): bigint {
    const f = struct.fields.get(fieldName)
    if (!f) return 0n
    return this.readPtrAt(base + f.offset)
  }

  readStr(struct: SdnaStruct, base: number, fieldName: string): string {
    const f = struct.fields.get(fieldName)
    if (!f || f.size <= 0) return ''
    return readCString(this.bytes, base + f.offset, f.size)
  }

  readInt(struct: SdnaStruct, base: number, fieldName: string): number {
    const f = struct.fields.get(fieldName)
    if (!f) return 0
    const off = base + f.offset
    if (f.size === 1) return this.view.getInt8(off)
    if (f.size === 2) return this.view.getInt16(off, this.le)
    if (f.size >= 4) return this.view.getInt32(off, this.le)
    return 0
  }

  readFloat(struct: SdnaStruct, base: number, fieldName: string, index = 0): number {
    const f = struct.fields.get(fieldName)
    if (!f) return 0
    const off = base + f.offset + index * 4
    if (off + 4 > this.bytes.length) return 0
    return this.view.getFloat32(off, this.le)
  }

  readDouble(struct: SdnaStruct, base: number, fieldName: string): number {
    const f = struct.fields.get(fieldName)
    if (!f) return 0
    const off = base + f.offset
    if (off + 8 > this.bytes.length) return 0
    return this.view.getFloat64(off, this.le)
  }

  readListBaseFirst(struct: SdnaStruct, base: number, fieldName: string): bigint {
    const f = struct.fields.get(fieldName)
    if (!f) return 0n
    // ListBase { void *first, *last; }
    return this.readPtrAt(base + f.offset)
  }

  readIdName(ptr: bigint): string | undefined {
    if (!ptr) return undefined
    const block = this.blockByPtr.get(ptr)
    if (!block) return undefined
    const st = this.sdna.structs[block.sdnaIndex]
    const idStruct = this.sdna.byName.get('ID')
    if (!st || !idStruct) return undefined
    const idField = st.fields.get('id')
    const base = idField ? block.offset + idField.offset : block.offset
    const raw = this.readStr(idStruct, base, 'name')
    if (!raw) return undefined
    // Strip Blender 2-char ID prefix (e.g., "OBPlayer" -> "Player", "NTNL_Tree" -> "NL_Tree")
    return raw.length > 2 ? raw.slice(2) : raw
  }

  readIdFlag(ptr: bigint): number {
    if (!ptr) return 0
    const block = this.blockByPtr.get(ptr)
    if (!block) return 0
    const st = this.sdna.structs[block.sdnaIndex]
    const idStruct = this.sdna.byName.get('ID')
    if (!st || !idStruct) return 0
    const idField = st.fields.get('id')
    const base = idField ? block.offset + idField.offset : block.offset
    return this.readInt(idStruct, base, 'flag')
  }

  /** Reads a Blender IDProperty tree (used heavily by UPBGE bge_netlogic for node/socket values) */
  readIdPropertyGroup(ptr: bigint, depth = 0): Record<string, LogicSocketValue> {
    if (!ptr || depth > 5) return {}
    const block = this.blockByPtr.get(ptr)
    const idpStruct = this.sdna.byName.get('IDProperty')
    const dataStruct = this.sdna.byName.get('IDPropertyData')
    if (!block || !idpStruct || !dataStruct) return {}

    const type = this.readInt(idpStruct, block.offset, 'type')
    const dataField = idpStruct.fields.get('data')
    if (!dataField) return {}
    const dataBase = block.offset + dataField.offset

    // IDP_GROUP = 6 -> data.group is a ListBase of child IDProperty structs
    if (type !== 6) return {}
    const out: Record<string, LogicSocketValue> = {}
    let childPtr = this.readListBaseFirst(dataStruct, dataBase, 'group')
    let guard = 0
    while (childPtr && guard++ < 128) {
      const childBlock = this.blockByPtr.get(childPtr)
      if (!childBlock) break
      const cBase = childBlock.offset
      const cName = this.readStr(idpStruct, cBase, 'name')
      const cType = this.readInt(idpStruct, cBase, 'type')
      const cSubtype = this.readInt(idpStruct, cBase, 'subtype')
      const cLen = this.readInt(idpStruct, cBase, 'len')
      const cDataBase = cBase + dataField.offset
      if (cName) {
        const val = this.readIdPropertyValue(cType, cLen, dataStruct, cDataBase, cSubtype)
        if (val !== undefined) out[cName] = val
      }
      childPtr = this.readPtr(idpStruct, cBase, 'next')
    }
    return out
  }

  private readIdPropertyValue(
    type: number,
    len: number,
    dataStruct: SdnaStruct,
    dataBase: number,
    subtype = 0,
  ): LogicSocketValue | undefined {
    // Blender DNA_ID_enums.h eIDPropertyType:
    // 0=STRING, 1=INT, 2=FLOAT, 5=ARRAY, 6=GROUP, 7=ID, 8=DOUBLE, 9=IDPARRAY, 10=BOOLEAN
    if (type === 0) {
      const strPtr = this.readPtr(dataStruct, dataBase, 'pointer')
      const strBlock = this.blockByPtr.get(strPtr)
      if (!strBlock) return ''
      return readCString(this.bytes, strBlock.offset, Math.min(strBlock.length, Math.max(len, 1)))
    }
    if (type === 1) {
      return this.readInt(dataStruct, dataBase, 'val')
    }
    if (type === 2) {
      const f = dataStruct.fields.get('val')
      if (!f) return undefined
      return Number(this.view.getFloat32(dataBase + f.offset, this.le).toFixed(4))
    }
    if (type === 8) {
      const f = dataStruct.fields.get('val')
      if (!f) return undefined
      return Number(this.view.getFloat64(dataBase + f.offset, this.le).toFixed(4))
    }
    if (type === 10) {
      return this.readInt(dataStruct, dataBase, 'val') !== 0
    }
    // Blender 3.x used 9 for IDP_ID; Blender 4+/5 uses IDP_ID = 7 and IDP_IDPARRAY = 9.
    if (type === 7 || type === 9) {
      const idPtr = this.readPtr(dataStruct, dataBase, 'pointer')
      return this.readIdName(idPtr)
    }
    if (type === 5) {
      const arrPtr = this.readPtr(dataStruct, dataBase, 'pointer')
      const arrBlock = this.blockByPtr.get(arrPtr)
      if (!arrBlock || len <= 0 || len > 16) return undefined
      // IDP_ARRAY subtype: 1=INT, 2=FLOAT, 10=BOOLEAN. XYZ sockets store BoolVector as ints.
      if (subtype === 1 || subtype === 10) {
        if (arrBlock.length < len) return undefined
        const vals: string[] = []
        for (let i = 0; i < len; i += 1) {
          const n = subtype === 10 ? this.bytes[arrBlock.offset + i] : this.view.getInt32(arrBlock.offset + i * 4, this.le)
          vals.push(n ? 'True' : 'False')
        }
        return vals.join(', ')
      }
      if (arrBlock.length >= len * 4) {
        const nums: number[] = []
        for (let i = 0; i < len; i += 1) {
          const fl = this.view.getFloat32(arrBlock.offset + i * 4, this.le)
          nums.push(Number.isFinite(fl) ? Number(fl.toFixed(3)) : 0)
        }
        return nums.join(', ')
      }
    }
    return undefined
  }

  readSocketDefaultValue(ptr: bigint, sockType: LogicSocketType): LogicSocketValue | undefined {
    if (!ptr) return undefined
    const block = this.blockByPtr.get(ptr)
    if (!block) return undefined
    const st = this.sdna.structs[block.sdnaIndex]
    if (!st) return undefined
    const name = st.typeName
    if (name === 'bNodeSocketValueFloat') {
      return Number(this.readFloat(st, block.offset, 'value').toFixed(4))
    }
    if (name === 'bNodeSocketValueInt') {
      return this.readInt(st, block.offset, 'value')
    }
    if (name === 'bNodeSocketValueBoolean') {
      return this.readInt(st, block.offset, 'value') !== 0
    }
    if (name === 'bNodeSocketValueString') {
      return this.readStr(st, block.offset, 'value')
    }
    if (name === 'bNodeSocketValueVector' || name === 'bNodeSocketValueRotation') {
      const v = [0, 1, 2].map((i) => Number(this.readFloat(st, block.offset, 'value', i).toFixed(3)))
      return v.join(', ')
    }
    if (name === 'bNodeSocketValueRGBA') {
      const v = [0, 1, 2, 3].map((i) => Number(this.readFloat(st, block.offset, 'value', i).toFixed(2)))
      return v.join(', ')
    }
    if (name === 'bNodeSocketValueObject' || name === 'bNodeSocketValueCollection' || name === 'bNodeSocketValueMaterial' || name === 'bNodeSocketValueImage') {
      const idPtr = this.readPtr(st, block.offset, 'value')
      return this.readIdName(idPtr)
    }
    if (sockType === 'FLOAT') return Number(this.readFloat(st, block.offset, 'value').toFixed(4))
    return undefined
  }
}

function rgbFloatToHex(r: number, g: number, b: number): string {
  const clamp = (c: number) => Math.max(0, Math.min(255, Math.round(c * 255)))
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  return `#${hex(clamp(r))}${hex(clamp(g))}${hex(clamp(b))}`
}

function fallbackNodeLabel(idname: string): string {
  return idname
    .replace(/^NL(Action|Condition|Parameter|Node)?/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim() || idname
}

function pickUpbgeSocketValue(
  props: Record<string, LogicSocketValue>,
  sockType: LogicSocketType,
  hideValue: boolean,
): LogicSocketValue | undefined {
  if (hideValue || sockType === 'CONDITION') return undefined
  if (props.use_owner === 1 || props.use_owner === true) return 'Owner'
  // UPBGE Logic Nodes store RNA values on `default_value` (and legacy `value`).
  const preferredKeys = [
    'default_value',
    'value',
    'ref_value',
    'object',
    'key_code',
    'key',
    'mouse_button',
    'property_name',
    'action_name',
    'sound',
    'scene',
    'material',
    'collection',
    'text',
  ]
  const raw = (() => {
    for (const k of preferredKeys) {
      if (props[k] !== undefined && props[k] !== '') return props[k]
    }
    return undefined
  })()
  if (raw === undefined) return undefined
  if (sockType === 'BOOLEAN') {
    if (typeof raw === 'boolean') return raw
    if (raw === 1 || raw === '1' || raw === 'true' || raw === 'True') return true
    if (raw === 0 || raw === '0' || raw === 'false' || raw === 'False') return false
  }
  return raw
}

/**
 * Parses an uncompressed Blender/UPBGE `.blend` file buffer (such as UPBGE's
 * `%TEMP%/copybuffer_nodes.blend`) directly into `LogicNodeTreeData`.
 */
export function parseUpbgeBlendNodes(input: Uint8Array | ArrayBuffer): LogicNodeTreeData {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const {headerLen, ptrSize, littleEndian, bheadKind} = readBlendHeader(bytes)
  const blocks = parseBlocks(bytes, view, headerLen, littleEndian, bheadKind)

  const dnaBlock = blocks.find((b) => b.code === 'DNA1')
  if (!dnaBlock) throw new Error('Missing DNA1 schema block in .blend file')
  const sdna = parseSdna(bytes, view, dnaBlock.offset, dnaBlock.length, littleEndian, ptrSize)

  const blockByPtr = new Map<bigint, BlendBlock>()
  for (const b of blocks) {
    if (b.oldPtr !== 0n) blockByPtr.set(b.oldPtr, b)
  }

  const reader = new StructReader(bytes, view, littleEndian, ptrSize, sdna, blockByPtr)
  const ntStruct = sdna.byName.get('bNodeTree')
  const nodeStruct = sdna.byName.get('bNode')
  const sockStruct = sdna.byName.get('bNodeSocket')
  const linkStruct = sdna.byName.get('bNodeLink')
  if (!ntStruct || !nodeStruct || !sockStruct || !linkStruct) {
    throw new Error('This .blend file does not contain Blender node tree definitions')
  }

  // Collect all bNodeTree blocks (ID code "NT\0\0" or struct type bNodeTree)
  const ntSdnaIndex = sdna.structs.indexOf(ntStruct)
  const treeBlocks = blocks.filter(
    (b) => b.sdnaIndex === ntSdnaIndex || b.code === 'NT\0\0',
  )
  if (!treeBlocks.length) {
    throw new Error('No node tree found in copybuffer_nodes.blend — select nodes in UPBGE and press Ctrl+C first.')
  }

  type ExtractedTree = {
    isClipboardMark: boolean
    isCopyTreeName: boolean
    isLogic: boolean
    treeName: string
    nodes: LogicNodeItem[]
    links: LogicNodeLink[]
  }

  const extracted: ExtractedTree[] = []

  for (const tb of treeBlocks) {
    const idname = reader.readStr(ntStruct, tb.offset, 'idname')
    const treeName = reader.readIdName(tb.oldPtr) ?? (idname || 'UPBGE_Nodes')
    // Exact UPBGE clipboard.cc check: ID_FLAG_CLIPBOARD_MARK = 1 << 14 (DNA_ID.h)
    const idFlag = reader.readIdFlag(tb.oldPtr)
    const isClipboardMark = (idFlag & (1 << 14)) !== 0
    const isCopyTreeName = treeName === 'Copy Tree'
    const isLogic =
      idname === 'BGELogicTree' ||
      idname === 'LogicNodeTreeType' ||
      idname.toLowerCase().includes('logic')

    // First collect links so we know which hidden sockets are actually connected
    const rawLinks: Array<{fromNodePtr: bigint; fromSockPtr: bigint; toNodePtr: bigint; toSockPtr: bigint}> = []
    const linkedSockPtrs = new Set<bigint>()
    let linkPtr = reader.readListBaseFirst(ntStruct, tb.offset, 'links')
    let linkGuard = 0
    while (linkPtr && linkGuard++ < 4096) {
      const lb = blockByPtr.get(linkPtr)
      if (!lb) break
      const fn = reader.readPtr(linkStruct, lb.offset, 'fromnode')
      const fs = reader.readPtr(linkStruct, lb.offset, 'fromsock')
      const tn = reader.readPtr(linkStruct, lb.offset, 'tonode')
      const ts = reader.readPtr(linkStruct, lb.offset, 'tosock')
      if (fn && fs && tn && ts) {
        rawLinks.push({fromNodePtr: fn, fromSockPtr: fs, toNodePtr: tn, toSockPtr: ts})
        linkedSockPtrs.add(fs)
        linkedSockPtrs.add(ts)
      }
      linkPtr = reader.readPtr(linkStruct, lb.offset, 'next')
    }

    const nodePtrToId = new Map<bigint, string>()
    const sockPtrToId = new Map<bigint, string>()
    const rawNodes: Array<{
      id: string
      bl_idname: string
      label: string
      x: number
      y: number
      width: number
      color?: string
      collapsed?: boolean
      inputs: LogicNodeSocket[]
      outputs: LogicNodeSocket[]
      props?: ReturnType<typeof buildNodeProps>
    }> = []

    const hasLocationVec = Boolean(nodeStruct.fields.get('location'))
    let nodePtr = reader.readListBaseFirst(ntStruct, tb.offset, 'nodes')
    let nodeGuard = 0
    while (nodePtr && nodeGuard++ < 2048) {
      const nb = blockByPtr.get(nodePtr)
      if (!nb) break
      const nid = `n${rawNodes.length + 1}`
      nodePtrToId.set(nodePtr, nid)

      const nIdname = reader.readStr(nodeStruct, nb.offset, 'idname') || 'NLNodeCustom'
      const nName = reader.readStr(nodeStruct, nb.offset, 'name')
      const nLabel = reader.readStr(nodeStruct, nb.offset, 'label')
      const locX = hasLocationVec
        ? reader.readFloat(nodeStruct, nb.offset, 'location', 0)
        : reader.readFloat(nodeStruct, nb.offset, 'locx')
      const locY = hasLocationVec
        ? reader.readFloat(nodeStruct, nb.offset, 'location', 1)
        : reader.readFloat(nodeStruct, nb.offset, 'locy')
      const width = reader.readFloat(nodeStruct, nb.offset, 'width') || 200
      const flag = reader.readInt(nodeStruct, nb.offset, 'flag')
      const collapsed = (flag & (1 << 3)) !== 0 // NODE_COLLAPSED
      const hasCustomColor = (flag & (1 << 15)) !== 0 // NODE_CUSTOM_COLOR
      const color = hasCustomColor
        ? rgbFloatToHex(
            reader.readFloat(nodeStruct, nb.offset, 'color', 0),
            reader.readFloat(nodeStruct, nb.offset, 'color', 1),
            reader.readFloat(nodeStruct, nb.offset, 'color', 2),
          )
        : undefined

      const readSockets = (listField: 'inputs' | 'outputs', prefix: 'in' | 'out') => {
        const list: LogicNodeSocket[] = []
        let sp = reader.readListBaseFirst(nodeStruct, nb.offset, listField)
        let sGuard = 0
        let rawIdx = 0
        while (sp && sGuard++ < 256) {
          const sb = blockByPtr.get(sp)
          if (!sb) break
          const sFlag = reader.readInt(sockStruct, sb.offset, 'flag')
          // DNA_node_types.h: SOCK_HIDDEN = 1<<1, SOCK_UNAVAIL = 1<<3, SOCK_HIDE_VALUE = 1<<7
          const isHidden = (sFlag & (1 << 1)) !== 0 || (sFlag & (1 << 3)) !== 0
          const hideValue = (sFlag & (1 << 7)) !== 0
          const isLinked = linkedSockPtrs.has(sp)
          if (!isHidden || isLinked) {
            const sIdname = reader.readStr(sockStruct, sb.offset, 'idname')
            const sName = reader.readStr(sockStruct, sb.offset, 'name')
            const sTypeEnum = reader.readInt(sockStruct, sb.offset, 'type')
            const enumHint =
              sTypeEnum === 0 ? 'VALUE' :
              sTypeEnum === 1 ? 'VECTOR' :
              sTypeEnum === 2 ? 'COLOR' :
              sTypeEnum === 4 ? 'BOOLEAN' :
              sTypeEnum === 6 ? 'INTEGER' :
              sTypeEnum === 7 ? 'STRING' :
              sTypeEnum === 8 ? 'OBJECT' :
              sTypeEnum === 11 ? 'COLLECTION' :
              sTypeEnum === 13 ? 'MATERIAL' : ''
            const sockType = inferSocketType(enumHint, sIdname)
            const sid = `${prefix}_${rawIdx}`
            sockPtrToId.set(sp, sid)

            let val: LogicSocketValue | undefined
            let useOwner = false
            if (prefix === 'in') {
              const sPropPtr = reader.readPtr(sockStruct, sb.offset, 'prop')
              const idProps = reader.readIdPropertyGroup(sPropPtr)
              useOwner = idProps.use_owner === 1 || idProps.use_owner === true
              val = pickUpbgeSocketValue(idProps, sockType, hideValue)
              if (val === undefined && !hideValue && sockType !== 'CONDITION') {
                const dvPtr = reader.readPtr(sockStruct, sb.offset, 'default_value')
                val = reader.readSocketDefaultValue(dvPtr, sockType)
              }
              if (val === undefined && !hideValue && sockType !== 'CONDITION' && sockType !== 'GENERIC') {
                if (sockType === 'OBJECT') val = ''
                else if (sockType === 'STRING') val = ''
              }
            }

            list.push({
              id: sid,
              name: sName,
              type: sockType,
              bl_idname: sIdname || undefined,
              value: val,
              useOwner: useOwner || undefined,
            })
          }
          rawIdx += 1
          sp = reader.readPtr(sockStruct, sb.offset, 'next')
        }
        return list
      }

      const inputs = readSockets('inputs', 'in')
      const outputs = readSockets('outputs', 'out')

      // UPBGE Python node RNA lives in bNode.system_properties (Blender 4+/5), with legacy values in prop.
      const nodePropPtr = reader.readPtr(nodeStruct, nb.offset, 'prop')
      const sysPropPtr = reader.readPtr(nodeStruct, nb.offset, 'system_properties')
      const nodeIdProps = {
        ...reader.readIdPropertyGroup(nodePropPtr),
        ...reader.readIdPropertyGroup(sysPropPtr),
      }
      const nlLabel = typeof nodeIdProps.nl_label === 'string' ? nodeIdProps.nl_label : ''
      const props = buildNodeProps(nIdname, nodeIdProps)

      rawNodes.push({
        id: nid,
        bl_idname: nIdname,
        label: nodeDisplayLabel(nLabel, nlLabel, nName, nIdname, fallbackNodeLabel(nIdname)),
        x: locX,
        y: locY,
        width: Math.max(120, Math.min(420, Math.round(width || 140))),
        color,
        collapsed: collapsed || undefined,
        inputs,
        outputs,
        props: props.length ? props : undefined,
      })
      nodePtr = reader.readPtr(nodeStruct, nb.offset, 'next')
    }

    // Normalize Blender (+Y up) coordinates into canvas (+Y down) coordinates starting near (40, 40)
    const minX = rawNodes.reduce((m, n) => Math.min(m, n.x), Infinity)
    const maxY = rawNodes.reduce((m, n) => Math.max(m, n.y), -Infinity)
    const nodes: LogicNodeItem[] = rawNodes.map((n) => ({
      id: n.id,
      bl_idname: n.bl_idname,
      label: n.label,
      category: inferNodeCategory(n.bl_idname),
      x: Number.isFinite(minX) ? Math.round(n.x - minX + 40) : 40,
      y: Number.isFinite(maxY) ? Math.round(maxY - n.y + 40) : 40,
      width: n.width,
      color: n.color,
      collapsed: n.collapsed,
      inputs: n.inputs,
      outputs: n.outputs,
      props: n.props,
    }))

    const links: LogicNodeLink[] = []
    for (const rl of rawLinks) {
      const fromNode = nodePtrToId.get(rl.fromNodePtr)
      const fromSocket = sockPtrToId.get(rl.fromSockPtr)
      const toNode = nodePtrToId.get(rl.toNodePtr)
      const toSocket = sockPtrToId.get(rl.toSockPtr)
      if (fromNode && fromSocket && toNode && toSocket) {
        links.push({fromNode, fromSocket, toNode, toSocket})
      }
    }

    extracted.push({isClipboardMark, isCopyTreeName, isLogic, treeName, nodes, links})
  }

  // Follow UPBGE's exact node_clipboard_paste_exec rule:
  // 1) The bNodeTree marked with ID_FLAG_CLIPBOARD_MARK (or named "Copy Tree") is the exact copied selection.
  // 2) For full .blend files dropped directly, pick the populated logic tree with the most nodes.
  const clipboardTree =
    extracted.find((t) => t.isClipboardMark && t.nodes.length > 0) ??
    extracted.find((t) => t.isCopyTreeName && t.nodes.length > 0)

  let best = clipboardTree
  if (!best) {
    extracted.sort((a, b) => {
      if (a.isLogic !== b.isLogic) return a.isLogic ? -1 : 1
      return b.nodes.length - a.nodes.length
    })
    best = extracted.find((t) => t.nodes.length > 0) ?? extracted[0]
  }

  const displayName = best.treeName === 'Copy Tree' ? 'UPBGE Logic Nodes' : best.treeName
  return normalizeLogicNodes({
    version: 1,
    title: displayName,
    treeName: displayName,
    nodes: best.nodes,
    links: best.links,
  })
}
