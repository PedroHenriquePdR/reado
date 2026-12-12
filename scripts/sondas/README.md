# Sondas de medição do Todoist

Ferramentas para medir o Todoist instalado e comparar com o ReaDo pelo mesmo
script. É o método das etapas a partir do E84 do [PLANO](../../docs/PLANO.md):

1. medir o trecho de tela no original;
2. medir o mesmo trecho no ReaDo;
3. mudar o ReaDo;
4. provar com E2E.

Nos documentos entram só estrutura e números.

## Regras (obrigatórias)

- **Só leitura no original.** A sonda abre uma **cópia** do perfil
  (`~/.config/Todoist`), nunca o perfil real. Abrir e cancelar pode; não se
  confirma nada (criar, concluir, editar, mover, excluir) nem se solta um
  arraste.
- **A cópia usa a mesma conta na nuvem.** Ela protege os arquivos locais, e não a
  conta: uma ação confirmada vale de verdade e aparece nos outros aparelhos. A
  cópia tem a sessão logada: trate-a como uma senha.
- **Teclas recusadas pela sonda:** `Enter`, `Delete`, `Backspace`, `e`, `z`, `1` a
  `4` e combinações com Ctrl, Shift ou Alt, exceto `Shift+F10`. Com uma tarefa em
  foco, elas mudam a conta. A sonda para no primeiro passo recusado.
- **Trocar a visualização** de um projeto só com autorização do mantenedor,
  voltando para Lista na mesma sessão. Veja "Trocar a visualização", abaixo.
- **As saídas têm dados da conta:** fotos, `dump`, `css`, `labels` e a saída
  padrão, que mostra os endereços das páginas.
  - Grave fora do repositório e apague logo depois de anotar os números.
  - Nada delas vai para arquivo, commit ou mensagem.
  - Nomes de projetos, tarefas e etiquetas só aparecem na linha de comando. Nos
    documentos, escreva "um projeto" e "uma tarefa".
- **Nota legal:** não copie código, ativos nem textos do Todoist além de
  palavras-chave funcionais curtas.
- **Sem janelas na tela do mantenedor:** rode tudo dentro do `xvfb-run`, sem
  `WAYLAND_DISPLAY` e `XDG_SESSION_TYPE`. Sem as duas variáveis, o Electron usa
  o X da tela virtual.

## A pasta de trabalho

Todos os comandos usam a mesma pasta, **fora do repositório**:

```bash
W=${TMPDIR:-/tmp}/reado-sondas
```

**Repita essa linha no começo de cada comando.** Ferramentas de agente costumam
abrir um shell novo a cada chamada: sem `W`, a limpeza não apagaria nada nem
avisaria. Por isso os `rm` usam `${W:?}`, que para com erro se a variável estiver
vazia.

## Preparar (uma vez por sessão)

```bash
W=${TMPDIR:-/tmp}/reado-sondas
mkdir -p "$W/saida"
(cd "$W" && { [ -x squashfs-root/todoist ] || ~/Applications/Todoist.AppImage --appimage-extract >/dev/null; })
```

## Antes de cada uso: cópia nova do perfil

```bash
W=${TMPDIR:-/tmp}/reado-sondas
rm -rf "${W:?}/perfil" && cp -r ~/.config/Todoist "$W/perfil" && rm -f "$W/perfil"/Singleton*
```

## Rodar (da raiz do repositório)

```bash
W=${TMPDIR:-/tmp}/reado-sondas
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE xvfb-run -a -s "-screen 0 1440x900x24" \
  node scripts/sondas/todoist-shot.mjs "$W/squashfs-root/todoist" "$W/perfil" "$W/saida/x" wait1500 Escape
pkill -f "[r]eado-sondas/squashfs-root/todoist"
```

- Um passo por argumento. Passo com espaço, colchete ou aspas vai entre aspas
  simples: `'click:Adição rápida'`, `'dump:[role="dialog"]'`.
- O colchete no `pkill` impede que o padrão case com a linha de comando do
  próprio shell, o que o mataria.

Saídas, em `$W/saida`:
- `x-0.png`: a tela inicial;
- `x-N.png`: uma foto por passo;
- `x-dump-N.json`: os dumps;
- `x-css-N.txt`: as regras de CSS.

## Passos do `todoist-shot.mjs`

| Passo | O que faz | Saída |
|---|---|---|
| `wait<ms>` | espera | — |
| `<tecla>` (ex.: `Escape`, `q`, `?`) | pressiona a tecla, se não for uma das recusadas | foto |
| `click:<texto>` | clica no 1º elemento que contém o texto | foto |
| `nth:<texto>:<i>` | clica no i-ésimo elemento com o texto exato | foto |
| `rclick:<texto>` | clique direito (abre o menu de contexto, não escolhe nada) | foto |
| `hover:<texto>` | passa o ponteiro sobre o texto exato | foto |
| `aria:<rótulo>[:<i>]` | clica pelo `aria-label` | foto |
| `field:<valor ou placeholder>` | clica num campo | foto |
| `type:<texto>` | digita **sem Enter** (nada é criado; feche com `Escape`) | foto |
| `xy:<x>:<y>` | clica na coordenada | foto |
| `move:<x>:<y>` | só move o ponteiro | foto |
| `wheel<px>` | rola a área central | foto |
| `labels` | lista os `aria-label` da tela na saída padrão | texto |
| `dump:<seletor CSS>` | árvore do trecho: papéis, textos, caixas e estilos calculados (`dom-measure.js`, até 30 níveis) | `x-dump-N.json` |
| `css:<palavra>` | regras de CSS carregadas cujo seletor contém a palavra | `x-css-N.txt` |

**Atenção:**
- A sonda não tem passo de arrastar. É de propósito.
- `click:` e `xy:` clicam de verdade: não aponte para uma caixa de seleção, um
  botão de salvar nem um item que muda algo.
- `css:board` também casa com "key**board**": filtre o resultado.
- Algumas medidas são definidas na hora pelo JavaScript (ex.:
  `--section-board-width`). Deduza o valor pelas regras ou meça a caixa com `dump`.

## Trocar a visualização (só com autorização)

No Todoist em português, o layout de quadro se chama **"Painel"**.

1. Leia primeiro o CSS sem trocar nada: `css:board` e `css:drag` funcionam em
   qualquer tela.
2. Se faltar medida, escolha um projeto que **já esteja em Lista** (o botão
   "Mostrar" sem contagem).
3. `click:Mostrar` e, depois, "Painel" por `xy:`, conferindo na foto. Meça.
4. Volte para "Lista" por `xy:` e confira numa foto que o "Mostrar" voltou sem
   contagem.
5. **Se um passo falhar depois da troca,** a próxima ação é abrir a sonda só para
   voltar para Lista. Se não conseguir em 2 tentativas, pare e avise o mantenedor
   na hora.

## Com o Todoist aberto (porta 9333)

Para manter o Todoist aberto, rode o `todoist-shot.mjs` com um `wait` longo
(ex.: `wait600000`) em segundo plano. Depois use:

- `node scripts/sondas/css-rules.mjs <palavra> "$W/saida/regras.txt"`: regras cujo seletor contém a palavra;
- `node scripts/sondas/css-vars.mjs --uma-var --outra-var`: valor das variáveis de CSS;
- `node scripts/sondas/css-decl.mjs <propriedade>`: regras que declaram a propriedade;
- o **MCP REA**, se estiver instalado:
  - `list_browser_targets` e `inspect_web_page`;
  - `analyze_web_bundle`, que exige `include_script_sources: true` e só cobre
    os scripts carregados depois da conexão.

Ao terminar: `pkill -f "[r]eado-sondas/squashfs-root/todoist"`.

## Medir o ReaDo com o mesmo script

Crie um spec **temporário** `e2e/zz-probe.spec.ts`. Ele nunca é commitado; adicione os arquivos pelo nome, nunca `git add -A`. Os dados são
fictícios: monte-os com o `BackupBuilder`, de
`src/shared/testing/backup-builder.ts`.

```ts
import { test } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { closeApp, launchApp } from './helpers'

const measure = readFileSync('scripts/sondas/dom-measure.js', 'utf8')

test('sonda', async () => {
  const handle = await launchApp()
  try {
    const { page } = handle
    await page.setViewportSize({ width: 1440, height: 900 })
    // Abra aqui a tela a medir.
    const data = await page.evaluate(`(${measure})(${JSON.stringify('[role="dialog"]')})`)
    writeFileSync(path.join(process.env.SONDA_SAIDA ?? '/tmp', 'reado-dump.json'), JSON.stringify(data, null, 1))
  } finally {
    await closeApp(handle)
  }
})
```

```bash
W=${TMPDIR:-/tmp}/reado-sondas
npm run package:linux        # o E2E usa o app empacotado
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE SONDA_SAIDA="$W/saida" \
  xvfb-run -a -s "-screen 0 1440x900x24" npx playwright test e2e/zz-probe.spec.ts
rm e2e/zz-probe.spec.ts      # antes da bateria: o typecheck também lê e2e/
```

Um import sem uso no spec quebra o `typecheck`, e o `package:linux` roda o
`typecheck`. Apague o spec antes de empacotar de novo.

## Limpeza (sempre)

Depois de cada medição:

```bash
W=${TMPDIR:-/tmp}/reado-sondas
pkill -f "[r]eado-sondas/squashfs-root/todoist"
rm -rf "${W:?}/perfil" "${W:?}/saida"
ls -A "$W"    # só pode sobrar squashfs-root (e nomes.txt, até o próximo push)
```

No fim do trabalho: `W=${TMPDIR:-/tmp}/reado-sondas; rm -rf "${W:?}"`.
