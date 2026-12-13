import { describe, expect, it } from 'vitest'
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state'
import { history, undo } from 'prosemirror-history'
import { parseInline } from '@shared/markdown'
import {
  applyLink, editFormat, formatActive, formatKey, linkAtSelection,
  markdownSource, richDocument, typedFormat, type FormatAction
} from './richEditing'

function select(raw: string, portion: string, blocks = false): EditorState {
  const doc = richDocument(raw, blocks)
  const start = raw.indexOf(portion)
  const source = markdownSource(doc)
  if (start < 0) throw new Error(portion)
  const selection = TextSelection.create(doc, source.toEditor(start), source.toEditor(start + portion.length))
  return EditorState.create({ doc, selection, plugins: [history()] })
}

function format(state: EditorState, action: FormatAction, blocks = false): EditorState {
  const next = editFormat(state, action, blocks)
  if (!next) throw new Error(action)
  return state.apply(next)
}

const text = (state: EditorState): string => markdownSource(state.doc).text

describe('edição visual com persistência em Markdown (E120)', () => {
  const unusual = [
    'Antes _leve_ e *também*, [texto **forte**](https://ex.com/a_(b)).',
    '', '3) item', '8. outro', '  + marcador', '* Mais', '  ', '>sem espaço', '> citação',
    '##  Título', '![foto](https://ex.com/i.png)', '![](https://ex.com/x.png)', 'https://ex.com',
    '```ts', '  _não_  **formatar**', '```', '', 'Depois ~~riscado~~ e `exemplo`.', ''
  ].join('\n')
  for (const [name, input, blocks] of [
    ['linhas vazias, listas, código, imagens e links', unusual, true],
    ['quebras CRLF, emojis e espaços no fim', '🔎 **a**  \r\n\r\n\t* três\r\n', true],
    ['crases incompletas, HTML e link recusado', '<b>a</b> [x](javascript:alert(1)) `abc**', true],
    ['asterisco de tarefa sem conclusão', '* título #Local **café**', false],
    ['marcas coladas e aninhadas', '~~**texto**~~ **um****dois** _**A**_ **_B_**', false],
    ['recuos e linhas sem conteúdo', '\n\n  \n\n', true]
  ] as const) {
    it('reabre e salva o texto integral, incluindo ' + name, () => {
      expect(markdownSource(richDocument(input, blocks)).text).toBe(input)
    })
  }
  it('editar um trecho não normaliza a sintaxe fora dele', () => {
    const state = select(unusual, 'item', true)
    const edited = state.apply(state.tr.insertText('substituído'))
    expect(text(edited)).toBe(unusual.replace('item', 'substituído'))
    expect(text(format(select(unusual, 'outro', true), 'bold', true))).toBe(unusual.replace('outro', '**outro**'))
  })
  it('mapeia índices UTF-16 entre parágrafos, links e marcas', () => {
    const raw = '# 🔎 **guia**\n\nUm [elo](https://ex.com) no fim'
    const state = select(raw, 'elo', true)
    const source = markdownSource(state.doc)
    expect(state.doc.textContent).toBe('🔎 guiaUm elo no fim')
    expect(state.doc.textBetween(state.selection.from, state.selection.to)).toBe('elo')
    expect(source.toMarkdown(state.selection.from)).toBe(raw.indexOf('elo'))
    expect(source.toMarkdown(state.selection.to, -1)).toBe(raw.indexOf('elo') + 3)
    expect(source.toEditor(raw.indexOf('guia'))).toBe(4)
    expect(source.toEditor(raw.length)).toBe(state.doc.content.size - 1)
  })
  for (const [action, syntax] of [
    ['bold', '**Plano**'], ['italic', '_Plano_'], ['strike', '~~Plano~~'], ['code', '`Plano`']
  ] as const) {
    it('aplica e remove ' + action + ' com seleção estável', () => {
      const state = select('Um Plano hoje', 'Plano')
      const marked = format(state, action)
      expect(text(marked)).toBe('Um ' + syntax + ' hoje')
      expect(formatActive(marked, action)).toBe(true)
      expect(formatActive(select(text(marked), 'Plano'), action)).toBe(true)
      expect(text(format(marked, action))).toBe('Um Plano hoje')
      expect(marked.selection.eq(state.selection)).toBe(true)
    })
  }
  it('combina itálico e negrito sem tornar a tarefa concluível', () => {
    const state = select('* Fazer a entrega', '* Fazer a entrega')
    const bold = format(state, 'bold')
    expect(text(bold)).toBe('* **Fazer a entrega**')
    const both = format(bold, 'italic')
    expect(text(both)).toBe('* **_Fazer a entrega_**')
    expect(parseInline(text(both).slice(2))[0]).toMatchObject({ type: 'bold', children: [{ type: 'italic' }] })
    expect(text(format(both, 'bold'))).toBe('* _Fazer a entrega_')
  })
  it('mantém os espaços fora das marcas e permite desfazer só a seleção', () => {
    const plain = 'Antes  palavra  fim'
    const marked = format(select(plain, ' palavra '), 'strike')
    expect(text(marked)).toBe('Antes  ~~palavra~~  fim')
    let inverse: Transaction | undefined
    expect(undo(marked, tr => { inverse = tr })).toBe(true)
    expect(text(marked.apply(inverse!))).toBe(plain)
  })
  it('o atalho com cursor sem seleção formata só o texto seguinte', () => {
    const state = select('início ', '')
    const typed = state.apply(state.tr.setSelection(TextSelection.atEnd(state.doc)))
    const marked = format(typed, 'bold')
    expect(text(marked.apply(marked.tr.insertText('fim')))).toBe('início **fim**')
    expect(editFormat(state, 'h1', false)).toBeNull()
  })
  for (const [action, expected] of [
    ['h1', '# A\n# B'], ['h2', '## A\n## B'], ['quote', '> A\n> B'],
    ['bullet', '- A\n- B'], ['ordered', '1. A\n2. B']
  ] as const) {
    it('troca o bloco sem acumular prefixos ' + action, () => {
      const state = select('Antes\nA\nB\nFim', 'A\nB', true)
      const next = format(state, action, true)
      expect(text(next)).toBe('Antes\n' + expected + '\nFim')
      expect(formatActive(next, action)).toBe(true)
      expect(text(format(next, action, true))).toBe('Antes\nA\nB\nFim')
      const different = action === 'quote' ? 'bullet' : 'quote'
      expect(text(format(next, different, true))).toBe('Antes\n' +
        (different === 'bullet' ? '- A\n- B' : '> A\n> B') + '\nFim')
    })
  }
  it('faz e edita links sem aninhar, mantendo a legenda', () => {
    const state = select('Veja o guia', 'guia')
    const link = state.apply(applyLink(state, 'Guia', 'https://ex.com/v(2)')!)
    expect(text(link)).toBe('Veja o [Guia](https://ex.com/v(2))')
    const opened = select(text(link), 'ui')
    expect(linkAtSelection(opened)).toMatchObject({ text: 'Guia', href: 'https://ex.com/v(2)' })
    const changed = opened.apply(applyLink(opened, 'Manual', 'mailto:manual')!)
    expect(text(changed)).toBe('Veja o [Manual](mailto:manual)')
    expect(text(changed.apply(applyLink(changed, 'Manual', '')!))).toBe('Veja o Manual')
  })
  it('não admite links com esquemas inválidos nem rótulo ou destino que escapem da sintaxe', () => {
    const state = select('Ação', 'Ação')
    for (const href of ['javascript:alert(1)', 'file:///etc/passwd', 'https://', 'data:text/html,a',
      'https://a.com b', 'https://ex.com/abc)fora', 'https://ex.com/\u0007x']) {
      expect(applyLink(state, 'Ação', href)).toBeNull()
    }
    expect(applyLink(state, 'a]b', 'https://ex.com')).toBeNull()
    expect(applyLink(state, 'duas\nlinhas', 'https://ex.com')).toBeNull()
  })
  it('atalhos de bloco só no texto longo e atalhos de edição não alcançam a lista', () => {
    const key = (code: string, shiftKey = false, altKey = false, blocks = true) =>
      formatKey({ code, ctrlKey: true, metaKey: false, altKey, shiftKey, isComposing: false }, blocks)
    expect(key('KeyB')).toBe('bold')
    expect(key('KeyI')).toBe('italic')
    expect(key('KeyE')).toBe('code')
    expect(key('KeyK')).toBe('link')
    expect(key('KeyX', true)).toBe('strike')
    expect(key('KeyB', true)).toBe('quote')
    expect(key('Digit1', false, true)).toBe('h1')
    expect(key('Digit2', false, true)).toBe('h2')
    expect(key('Digit8', true)).toBe('bullet')
    expect(key('Digit7', true)).toBe('ordered')
    expect(key('Digit7', true, false, false)).toBeNull()
    expect(key('KeyX')).toBeNull()
    expect(formatKey({ code: 'KeyB', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, isComposing: true }, true)).toBeNull()
  })
})

describe('conversão ao digitar (E120)', () => {
  function typed(before: string, input: string, blocks = false): EditorState {
    const state = select(before, '', blocks)
    const position = state.doc.content.size - 1
    const end = state.apply(state.tr.setSelection(TextSelection.create(state.doc, position)))
    const transaction = typedFormat(end, position, position, input, blocks)
    if (!transaction) throw new Error('O delimitador final não aplicou o estilo')
    return end.apply(transaction)
  }
  for (const [left, final, mark] of [
    ['**texto*', '*', 'bold'], ['_texto', '_', 'italic'], ['*texto', '*', 'italic'],
    ['~~texto~', '~', 'strike'], ['`texto', '`', 'code'], ['[texto](https://example.org', ')', 'link']
  ] as const) {
    it('reconhece ' + left + final + ' e encerra a marca', () => {
      const marked = typed(left, final)
      expect(marked.doc.textContent).toBe('texto')
      expect(marked.doc.firstChild?.firstChild?.marks[0].type.name).toBe(mark)
      expect(text(marked.apply(marked.tr.insertText(' e')))).toBe(left + final + ' e')
    })
  }
  it('só interpreta título e marcador no começo de uma linha longa', () => {
    expect(typed('##', ' ', true).doc.firstChild?.attrs.kind).toBe('h2')
    expect(typed('1.', ' ', true).doc.firstChild?.attrs.kind).toBe('ordered')
    expect(typed('*', ' ', true).doc.firstChild?.attrs.kind).toBe('bullet')
    const state = select('*', '')
    expect(typedFormat(state, 2, 2, ' ', false)).toBeNull()
  })
})

describe('limites e combinações de formatação (E120)', () => {
  it('preserva o espaço ao final da marca e a formatação na reabertura', () => {
    const state = format(select('Início', 'Início'), 'bold')
    const end = state.apply(state.tr.setSelection(TextSelection.atEnd(state.doc)))
    const after = end.apply(end.tr.insertText(' '))
    expect(text(after)).toBe('**Início** ')
    expect(richDocument(text(after), false).textContent).toBe('Início ')
    expect(text(after.apply(after.tr.insertText('e fim')))).toBe('**Início e fim**')
  })

  it('itálico no meio de uma palavra permanece no mesmo intervalo depois de reabrir', () => {
    const next = format(select('Abacate', 'bac'), 'italic')
    const opened = richDocument(text(next), false)
    expect(opened.textContent).toBe('Abacate')
    expect(opened.firstChild?.child(1).text).toBe('bac')
    expect(opened.firstChild?.child(1).marks[0]?.type.name).toBe('italic')
  })

  it('um trecho misto recebe negrito por inteiro antes de removê-lo', () => {
    const state = select('**Um** e dois', '**Um** e dois')
    expect(formatActive(state, 'bold')).toBe(false)
    const all = format(state, 'bold')
    expect(text(all)).toBe('**Um e dois**')
    expect(text(format(all, 'bold'))).toBe('Um e dois')
  })

  it('marca o texto em cada linha sem introduzir espaços nas linhas vazias', () => {
    const raw = '  Conteúdo  \n\nSegunda\nTerceira'
    const marked = format(select(raw, raw, true), 'bold', true)
    expect(text(marked)).toBe('  **Conteúdo**  \n\n**Segunda**\n**Terceira**')
    expect(text(format(marked, 'bold', true))).toBe(raw)
  })

  it('a marca do link não aparece em dois trechos independentes', () => {
    const one = select('[um](https://example.org) e [dois](https://example.org)', 'dois')
    expect(linkAtSelection(one)).toMatchObject({ text: 'dois' })
    expect(text(one.apply(applyLink(one, 'três', 'https://example.org')!))).toBe(
      '[um](https://example.org) e [três](https://example.org)'
    )
  })

  it('não engole o separador entre uma formatação e um texto sem formato', () => {
    const state = select('**um** seguido', 'seguido')
    const src = markdownSource(state.doc)
    const end = state.doc.firstChild!.child(0).nodeSize + 1
    expect(src.toMarkdown(end)).toBe('**um**'.length)
    expect(src.toMarkdown(end, -1)).toBe('**um'.length)
  })
})

describe('preservação de links durante a edição (E120)', () => {
  const href = 'https://example.org'
  it('altera só um entre dois links recém-criados com o mesmo endereço', () => {
    const raw = 'um e dois'
    const initial = select(raw, 'um')
    const first = initial.apply(applyLink(initial, 'um', href)!)
    const right = first.apply(first.tr.setSelection(TextSelection.create(first.doc, 6, 10)))
    const both = right.apply(applyLink(right, 'dois', href)!)
    const left = both.apply(both.tr.setSelection(TextSelection.create(both.doc, 2)))
    expect(linkAtSelection(left).text).toBe('um')
    expect(text(left.apply(applyLink(left, 'zero', href)!))).toBe('[zero](' + href + ') e [dois](' + href + ')')
  })

  it('seleciona todo o link quando a legenda tem várias marcas', () => {
    const selected = select('Veja [um **guia** claro](' + href + ') aqui', 'guia')
    expect(linkAtSelection(selected)).toMatchObject({ text: 'um guia claro', href })
  })

  it('aplicar um link ao título inteiro preserva a tarefa sem conclusão', () => {
    const original = '* Entregar'
    const selected = select(original, original)
    const label = linkAtSelection(selected).text
    expect(label).toBe('Entregar')
    expect(text(selected.apply(applyLink(selected, label, href)!))).toBe('* [Entregar](' + href + ')')
  })

  it('o endereço persiste ao ligar e desligar o código sobre a legenda', () => {
    const raw = '[guia](' + href + ')'
    const coded = format(select(raw, 'guia'), 'code')
    expect(text(coded)).toBe('[`guia`](' + href + ')')
    expect(linkAtSelection(select(text(coded), 'guia'))).toMatchObject({ text: 'guia', href })
    expect(text(format(coded, 'code'))).toBe(raw)
  })

  for (const line of ['**[guia](' + href + ')**', '~~[guia](' + href + ')~~', '**_guia_**']) {
    it('digita ' + line + ' sem perder o estilo interno', () => {
      let state = select('', '')
      for (const c of line) {
        const { from, to } = state.selection
        state = state.apply(typedFormat(state, from, to, c, false) ?? state.tr.insertText(c))
      }
      expect(text(state)).toBe(line)
      expect(state.doc.textContent).toBe('guia')
      expect(state.doc.firstChild?.firstChild?.marks).toHaveLength(2)
      expect(richDocument(text(state), false).firstChild?.firstChild?.marks).toHaveLength(2)
    })
  }
})

describe('persistência de combinações de estilo (E120)', () => {
  it('aplicar formatação a parte de uma URL preserva o destino e o texto', () => {
    const url = 'https://example.org'
    const input = select(url, 'example', true)
    const marked = format(input, 'bold', true)
    const reopened = select(text(marked), 'example', true)
    expect(linkAtSelection(reopened).href).toBe(url)
    expect(reopened.doc.textContent).toBe(url)
    expect(formatActive(reopened, 'bold')).toBe(true)
  })
  for (const [first, second] of [['bold', 'italic'], ['italic', 'bold']] as const) {
    it('formata parte de uma palavra com ' + first + ' e ' + second + ' em seguida', () => {
      const selected = select('Abacate', 'bac')
      const both = format(format(selected, first), second)
      const reopened = select(text(both), 'bac')
      expect(reopened.doc.textContent).toBe('Abacate')
      expect(formatActive(reopened, first)).toBe(true)
      expect(formatActive(reopened, second)).toBe(true)
      const only = select(text(format(reopened, first)), 'bac')
      expect(only.doc.textContent).toBe('Abacate')
      expect(formatActive(only, second)).toBe(true)
    })
  }
})

describe('primeira edição e sintaxe preservada (E120)', () => {
  it('um endereço digitado ainda sem estilo conserva o destino ao formatar parte dele', () => {
    const url = 'https://example.org'
    const blank = select('', '')
    const typed = blank.apply(blank.tr.insertText(url))
    const portion = typed.apply(typed.tr.setSelection(TextSelection.create(typed.doc, 9, 16)))
    const bold = format(portion, 'bold')
    const reopened = select(text(bold), 'example')
    expect(linkAtSelection(reopened).href).toBe(url)
    expect(formatActive(reopened, 'bold')).toBe(true)
    expect(reopened.doc.textContent).toBe(url)
  })

  it('reabre o itálico com asterisco em um link e no riscado sem trocar o marcador', () => {
    const raw = '[*guia*](https://example.org) e ~~*nota*~~'
    const state = select(raw, 'guia')
    expect(text(state)).toBe(raw)
    expect(state.doc.textContent).toBe('guia e nota')
    expect(linkAtSelection(state)).toMatchObject({ text: 'guia', href: 'https://example.org' })
    expect(formatActive(state, 'italic')).toBe(true)
    expect(formatActive(select(raw, 'nota'), 'strike')).toBe(true)
  })
})
