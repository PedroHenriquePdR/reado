import { inflateRawSync } from 'node:zlib'

/** One file read from a .zip archive. */
export interface ZipEntry {
  name: string
  data: Buffer
}

export interface ZipLimits {
  /** Most files read from the archive. */
  maxEntries: number
  /** Most bytes of all files together, once uncompressed. */
  maxTotalBytes: number
}

const DEFAULT_LIMITS: ZipLimits = { maxEntries: 2000, maxTotalBytes: 256 * 1024 * 1024 }

export class ZipError extends Error {}

/**
 * Reads the files of a .zip (stored or deflated, no zip64, no encryption):
 * enough for the Todoist backup, without a new dependency (plan E57).
 * Folders are skipped; sizes are checked against the limits before inflating.
 */
export function readZip(buffer: Buffer, limits: ZipLimits = DEFAULT_LIMITS): ZipEntry[] {
  const end = findEndOfCentralDirectory(buffer)
  const count = buffer.readUInt16LE(end + 10)
  const directorySize = buffer.readUInt32LE(end + 12)
  const directoryOffset = buffer.readUInt32LE(end + 16)
  if (count === 0xffff || directoryOffset === 0xffffffff) throw new ZipError('zip64')
  if (directoryOffset + directorySize > end) throw new ZipError('corrupt')
  if (count > limits.maxEntries) throw new ZipError('too-many-files')

  const entries: ZipEntry[] = []
  let total = 0
  let position = directoryOffset
  for (let index = 0; index < count; index += 1) {
    if (position + 46 > buffer.length || buffer.readUInt32LE(position) !== 0x02014b50) {
      throw new ZipError('corrupt')
    }
    const flags = buffer.readUInt16LE(position + 8)
    const method = buffer.readUInt16LE(position + 10)
    const compressedSize = buffer.readUInt32LE(position + 20)
    const size = buffer.readUInt32LE(position + 24)
    const nameLength = buffer.readUInt16LE(position + 28)
    const extraLength = buffer.readUInt16LE(position + 30)
    const commentLength = buffer.readUInt16LE(position + 32)
    const localOffset = buffer.readUInt32LE(position + 42)
    const rawName = buffer.subarray(position + 46, position + 46 + nameLength)
    position += 46 + nameLength + extraLength + commentLength

    const name = decodeName(rawName, (flags & 0x800) !== 0)
    if (name.endsWith('/')) continue
    if (flags & 0x1) throw new ZipError('encrypted')
    total += size
    if (total > limits.maxTotalBytes) throw new ZipError('too-large')

    if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new ZipError('corrupt')
    }
    const start =
      localOffset + 30 + buffer.readUInt16LE(localOffset + 26) + buffer.readUInt16LE(localOffset + 28)
    if (start + compressedSize > buffer.length) throw new ZipError('corrupt')
    const raw = buffer.subarray(start, start + compressedSize)
    let data: Buffer
    if (method === 0) data = Buffer.from(raw)
    else if (method === 8) data = inflateRawSync(raw, { maxOutputLength: Math.max(size, 1) })
    else throw new ZipError('unsupported-method')
    if (data.length !== size) throw new ZipError('corrupt')
    entries.push({ name, data })
  }
  return entries
}

function findEndOfCentralDirectory(buffer: Buffer): number {
  // The record is 22 bytes plus a comment of at most 65,535.
  const lowest = Math.max(0, buffer.length - 22 - 0xffff)
  for (let position = buffer.length - 22; position >= lowest; position -= 1) {
    if (buffer.readUInt32LE(position) === 0x06054b50) return position
  }
  throw new ZipError('not-a-zip')
}

/** Names without the UTF-8 flag are still UTF-8 in practice; else Latin-1. */
function decodeName(raw: Buffer, utf8Flag: boolean): string {
  const text = raw.toString('utf8')
  if (utf8Flag || !text.includes('�')) return text
  return raw.toString('latin1')
}
