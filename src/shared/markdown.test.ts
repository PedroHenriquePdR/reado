import { describe, expect, it } from 'vitest'
import { parseBlocks, parseInline, safeUrl } from './markdown'

/** Plan E19d: Markdown as data (no HTML), rendered by RichText in the renderer. */
describe('Markdown de linha (título da tarefa)', () => {
  it('negrito, itálico, tachado, código e link', () => {
    expect(parseInline('**forte** _leve_ *também* ~~riscado~~ `cod` [site](https://ex.com)')).toEqual([
      { type: 'bold', children: [{ type: 'text', text: 'forte' }] },
      { type: 'text', text: ' ' },
      { type: 'italic', children: [{ type: 'text', text: 'leve' }] },
      { type: 'text', text: ' ' },
      { type: 'italic', children: [{ type: 'text', text: 'também' }] },
      { type: 'text', text: ' ' },
      { type: 'strike', children: [{ type: 'text', text: 'riscado' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'cod' },
      { type: 'text', text: ' ' },
      { type: 'link', href: 'https://ex.com', children: [{ type: 'text', text: 'site' }] }
    ])
  })

  it('URL solta vira link; entre crases, não', () => {
    expect(parseInline('veja https://ex.com/a?b=1 agora')).toEqual([
      { type: 'text', text: 'veja ' },
      { type: 'link', href: 'https://ex.com/a?b=1', children: [{ type: 'text', text: 'https://ex.com/a?b=1' }] },
      { type: 'text', text: ' agora' }
    ])
    expect(parseInline('`https://ex.com`')).toEqual([{ type: 'code', text: 'https://ex.com' }])
  })

  it('imagem vira link; esquemas perigosos viram texto', () => {
    expect(parseInline('![foto](https://ex.com/a.png)')).toEqual([
      { type: 'link', href: 'https://ex.com/a.png', children: [{ type: 'text', text: 'foto' }] }
    ])
    expect(parseInline('[x](javascript:alert(1))')).toEqual([{ type: 'text', text: '[x](javascript:alert(1))' }])
    expect(parseInline('<img src=x onerror=alert(1)>')).toEqual([{ type: 'text', text: '<img src=x onerror=alert(1)>' }])
  })

  it('marcador sem fechamento e asterisco solto ficam como texto', () => {
    expect(parseInline('2 * 3 = 6 e **sem fim')).toEqual([{ type: 'text', text: '2 * 3 = 6 e **sem fim' }])
    expect(parseInline('nome_do_arquivo.txt')).toEqual([{ type: 'text', text: 'nome_do_arquivo.txt' }])
    // "_" in the middle of a word never opens italics, even with a closing "_" before a space.
    expect(parseInline('snake_case_ fim')).toEqual([{ type: 'text', text: 'snake_case_ fim' }])
  })

  it('o primeiro asterisco no fechamento do negrito não encerra itálico (E120)', () => {
    expect(parseInline('**texto*')).toEqual([{ type: 'text', text: '**texto*' }])
    expect(parseInline('**texto**')[0].type).toBe('bold')
  })

  it('só http, https e mailto', () => {
    expect(safeUrl('https://ex.com')).toBe('https://ex.com')
    expect(safeUrl('mailto:a@b.com')).toBe('mailto:a@b.com')
    expect(safeUrl('file:///etc/passwd')).toBeNull()
    expect(safeUrl('data:text/html,x')).toBeNull()
    expect(safeUrl('JaVaScRiPt:alert(1)')).toBeNull()
  })
})

describe('Markdown de bloco (descrição e comentários)', () => {
  it('títulos, citação, listas e bloco de código', () => {
    const text = ['# Título', '## Sub', '> citação', '- um', '- dois', '1. primeiro', '2. segundo', '```', 'let x = **1**', '```', 'Fim **forte**'].join('\n')
    expect(parseBlocks(text)).toEqual([
      { type: 'heading', level: 1, children: [{ type: 'text', text: 'Título' }] },
      { type: 'heading', level: 2, children: [{ type: 'text', text: 'Sub' }] },
      { type: 'quote', children: [{ type: 'text', text: 'citação' }] },
      { type: 'list', ordered: false, items: [[{ type: 'text', text: 'um' }], [{ type: 'text', text: 'dois' }]] },
      { type: 'list', ordered: true, items: [[{ type: 'text', text: 'primeiro' }], [{ type: 'text', text: 'segundo' }]] },
      { type: 'codeBlock', text: 'let x = **1**' },
      {
        type: 'paragraph',
        children: [
          { type: 'text', text: 'Fim ' },
          { type: 'bold', children: [{ type: 'text', text: 'forte' }] }
        ]
      }
    ])
  })

  it('linhas seguidas formam um parágrafo com quebras; linha vazia separa', () => {
    expect(parseBlocks('a\nb\n\nc')).toEqual([
      { type: 'paragraph', children: [{ type: 'text', text: 'a' }, { type: 'break' }, { type: 'text', text: 'b' }] },
      { type: 'paragraph', children: [{ type: 'text', text: 'c' }] }
    ])
  })
})
