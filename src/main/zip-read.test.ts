import { readFileSync } from 'node:fs'
import path from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { readZip, ZipError } from './zip-read'

/** A minimal zip writer for the tests: stored or deflated files. */
function zip(files: { name: string; text: string; deflate?: boolean }[]): Buffer {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const file of files) {
    const data = Buffer.from(file.text, 'utf8')
    const body = file.deflate ? deflateRawSync(data) : data
    const name = Buffer.from(file.name, 'utf8')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(0x800, 6)
    local.writeUInt16LE(file.deflate ? 8 : 0, 8)
    local.writeUInt32LE(body.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(0x800, 8)
    central.writeUInt16LE(file.deflate ? 8 : 0, 10)
    central.writeUInt32LE(body.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, name, body)
    centrals.push(central, name)
    offset += 30 + name.length + body.length
  }
  const directory = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

describe('readZip (E57)', () => {
  it('lê arquivos armazenados e comprimidos, com nomes UTF-8, e pula pastas', () => {
    const entries = readZip(
      zip([
        { name: 'pasta/', text: '' },
        { name: 'Ações [1a].csv', text: 'TYPE,CONTENT\ntask,Olá' },
        { name: 'b.csv', text: 'x'.repeat(5000), deflate: true }
      ])
    )
    expect(entries.map((entry) => entry.name)).toEqual(['Ações [1a].csv', 'b.csv'])
    expect(entries[0].data.toString('utf8')).toBe('TYPE,CONTENT\ntask,Olá')
    expect(entries[1].data.length).toBe(5000)
  })

  it('lê a amostra do backup do Todoist (zip feito pelo Python)', () => {
    const entries = readZip(readFileSync(path.resolve('fixtures/todoist-backup-sample.zip')))
    expect(entries).toHaveLength(4)
    expect(entries.filter((entry) => entry.name.endsWith('.csv'))).toHaveLength(3)
  })

  it('recusa o que não é zip, zip cortado e zip além do limite', () => {
    expect(() => readZip(Buffer.from('não sou um zip'))).toThrow(ZipError)
    const whole = zip([{ name: 'a.csv', text: 'abc'.repeat(100) }])
    expect(() => readZip(whole.subarray(0, whole.length - 30))).toThrow(ZipError)
    expect(() => readZip(whole, { maxEntries: 10, maxTotalBytes: 100 })).toThrow('too-large')
    expect(() => readZip(zip([{ name: 'a', text: '' }, { name: 'b', text: '' }]), { maxEntries: 1, maxTotalBytes: 100 })).toThrow(
      'too-many-files'
    )
  })

  it('recusa um conteúdo comprimido que diz ser menor do que é', () => {
    const bomb = zip([{ name: 'a.csv', text: 'y'.repeat(10000), deflate: true }])
    // Declares 10 bytes uncompressed in the central directory.
    const central = bomb.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]))
    bomb.writeUInt32LE(10, central + 24)
    expect(() => readZip(bomb)).toThrow()
  })
})
