# ReaDo — Plano de continuação a partir da v0.22.0

> **Para o executor (outra LLM):** este plano é a especificação e manda em caso
> de dúvida.
> - **Ordem:** execute as etapas na ordem em que aparecem. Cada etapa com número
>   E (E100, E100b, E101 a E107) é **um commit** na branch da release, com a
>   entrada no `CHANGELOG.md` e a linha no "Progresso da execução" do
>   `docs/PLANO.md`. As letras D, R e M são, nesta ordem, docs, releases e
>   manutenção.
> - **Todolist:** a do fim é a lista viva. Marque cada caixa só depois da prova.
>   A verificação é uma subetapa, e não um rodapé.
> - **Autorizações:** publicar (R22, R23, R24), M1, M2, E107 e D1 já foram
>   autorizados pelo mantenedor (U3 e U7). A "Fila proposta" **não** foi.
> - O texto para colar no harness está no fim.

**Objetivo:** assumir o ReaDo a partir da v0.22.0:
1. destravar o CI, corrigir uma regressão da própria v0.22.0 e publicá-la;
2. executar a fila autorizada (itens 2 a 5) em duas releases, a v0.23.0 e a
   v0.24.0;
3. fazer a manutenção autorizada: Dependabot, limpeza e histórico do PLANO;
4. deixar a fila seguinte proposta, para o mantenedor aprovar.

**Arquitetura:** app Electron local-first.
- O **main** (`src/main/`) guarda tudo em SQLite (esquema 22, `src/main/db/`),
  expõe IPC validado por zod e registra o desfazer.
- O **preload** é a ponte tipada.
- O **renderer** (`src/renderer/src/`) é React com Zustand.
- A lógica pura fica em `src/shared/` e `src/renderer/src/lib/`, e é provada pelo
  Vitest, sem DOM. A interface é provada pelo Playwright no app empacotado.
- Preferência nova é uma chave da tabela `settings` (chave-valor), sem migração.

**Stack:** Electron 45.6.1, React 19, TypeScript, better-sqlite3 + Drizzle,
Zustand, @dnd-kit, Vitest em 5 fusos, Playwright 1.65 no app empacotado e Xvfb.
A máquina do mantenedor roda Node 22.23.4 e npm 10.9.9; o CI usa Node 24.

---

## Contexto

### O pedido

- **11/12/2026**, o mantenedor: "Consegue escrever o plano para outra LLM
  assumir?", e depois: "crie uma mensagem para outra LLM assumir o plano e
  conhecer o diretório e arquivos que você criou". A mensagem é o "Texto para
  colar no harness".
- **Direção:** "continue o plano até que o ReaDo seja similar em layout e
  funcionalidades (exceto as que dependam da rede)", medindo **com** o MCP REA e o
  DevTools. Foi a meta da sessão anterior. Depois de autorizar a fila, o
  mantenedor a pausou; em 11/12 ele liberou só o que está em U1 a U7. A meta serve
  de direção, e não de autorização para passar do D1.
- **Fila autorizada** (registrada no Progresso da v0.22.0 do `docs/PLANO.md`):
  "pode seguir nessa ordem. Autorizadas as publicações de cada uma das sugestões
  dadas por você".
  - (1) layout Calendário medido: **feito** (E99);
  - (2) "Personalizar a Adição rápida";
  - (3) fuso horário nas Configurações;
  - (4) rodada de comportamento: arrastar no quadro, atalhos e menus de contexto
    das tarefas;
  - (5) causa da falha intermitente do teste de etiqueta.
- **Levantamento:** em 11/12/2026, 9 agentes leram o repositório, o CI e o
  registro do npm, só para leitura. Foram 91 achados, cada um conferido por outro
  agente: 84 confirmados, 7 parciais e nenhum refutado. Os que importam estão
  neste plano; os arquivos de trabalho deles eram temporários.
- **Revisão:** no mesmo dia, 4 revisores leram este plano contra o código, em
  quatro lentes (completude, correção técnica, executabilidade, regras e
  privacidade). Eles acharam 82 pontos, e os que procediam estão aplicados.

### Estado conferido em 11/12/2026

| Item | Valor | Como conferir |
|---|---|---|
| Branch | `release/v0.22.0`, HEAD `cda0cdc` ("chore: preparo da release v0.22.0"), igual à do `origin` | `git status -sb`; `git log -1 --format=%H` |
| `main` | `6cd9cd2` (merge do PR #23, v0.21.0) | `git log -1 --format=%h origin/main` |
| Última release | v0.21.0 (tag anotada em `6cd9cd2`) | `gh release list --limit 1` |
| PR da v0.22.0 | #24, "Release v0.22.0", aberto, com CI **vermelho no Linux** e verde no Windows (runs 48213751578 e 48213759627, SHA `cda0cdc`) | `gh pr checks 24` |
| Esquema do banco | 22 migrações (`src/main/db/database.ts:25-375`); a próxima livre é a **23** | contar as entradas de `migrations` |
| Testes | 4.015 de unidade (803 casos × 5 fusos, em 595 arquivos); 134 E2E; 2 de desempenho | log do job 147996345853 |
| Sem commit | `docs/PLANO-CONTINUACAO.md` (este arquivo) e `scripts/sondas/` (7 arquivos) | `git status --short` |
| Dependabot | PR #12 (actions/setup-node 6→7) e PR #13 (@babel/parser 7→8), ambos vermelhos por um bug de teste já corrigido | `gh pr list` |

### O que a exploração achou e muda o desenho

1. **O CI vermelho não é intermitente.**
   - O E2E do E99 (`e2e/app.spec.ts:5203-5221`) calcula a hora esperada com
     `new Date().getHours()` no processo do Playwright. O app roda com
     `TZ=America/Sao_Paulo` (`e2e/helpers.ts:40`), e nenhum workflow define `TZ`,
     então no CI o Playwright fica em UTC.
   - **Os números:** às 02:39 UTC eram 23:39 no app, que rolou a grade até o fim
     (`scrollTop` = 1170 = `scrollHeight − clientHeight`). O teste esperava
     (2 − 1) × 68 = 68, e 1170 − 68 = 1102 é o "Received" do erro.
   - **A janela:** com a grade do CI, o teste só passa entre 22:00 e 23:59 UTC,
     quando os dois lados param no fim. Rodar o CI de novo não é prova.
   - **O alcance:** o Build da tag roda o mesmo E2E no Linux (`build.yml`, passo
     "E2E tests packaged app (Linux)"), e o `scripts/publish-release.sh` só
     publica com o Build verde. O bloqueio é da v0.22.0 inteira.
2. **Outros E2E quebram em datas certas.** Eles dependem do dia no fuso do próprio
   app:

   | Teste | Falha (fuso de São Paulo) | Motivo |
   |---|---|---|
   | E12, "reagendar: atrasadas, dias do Em breve, lote e calendário" | sábados e domingos | desde o E99 o calendário abre na semana, e hoje + 2 fica fora dela |
   | E23d, "calendário acessível…" | domingos | a seta → vai para a semana seguinte, e a célula de hoje some |
   | E42e, "opções de visão: ordenar e agrupar por prazo" | de 19/12 00:00 a 20/12 12:00 | `{20 dez}` empata com `{amanhã}` |
   | E59, "Em breve como no original…" | de 28/12/2026 a 03/01/2027, e depois em todo mês cujo dia 1º não cai na segunda | o primeiro dia do próximo mês está na semana atual |
   | E21a, "lembrete antes da tarefa…" | não falha, mas a partir de 10/01/2027 deixa de testar o caminho pretendido | a data fixa passa a ser passada |

   Provados por execução em 11/12:
   - **E12 no sábado:** com o app num fuso em que já era sábado, a semana mostra 0
     células para hoje + 2, e o mês mostra 1.
   - **E12 no mês, sem outro cuidado:** falharia no fim de cada mês (de 26 a
     31/12/2026, por exemplo). A 5ª linha da grade fica na faixa em que o dnd-kit
     rola a tela sozinho: arrastada para 30/12, a tarefa caiu em 06/01. Com a
     célula centralizada antes, caiu no dia certo. O E100 faz as duas coisas.
3. **Regressão da v0.22.0, provada por execução em 11/12/2026.** Na semana do
   calendário, que o E99 tornou a visão padrão, soltar uma tarefa com hora na
   **coluna de horas** de outro dia não muda nada. Soltar na célula "O dia todo"
   desse dia muda o dia.
   - **Causa:** só "Sem data" e as células de dia são alvos de soltar
     (`src/renderer/src/components/CalendarView.tsx:335`, `:377`), e a grade de
     horas não é.
   - **Antes do E99,** a semana era uma linha de células de dia, e arrastar para
     outro dia funcionava.
   - Corrigida no E100b, antes de publicar.
4. **O helper aceita outro fuso por teste.** `launchApp(perfil, { env })` aplica o
   `env` depois do `appEnv()` (`e2e/helpers.ts:65-73`). Um teste pode abrir o app
   num fuso diferente do processo do Playwright.
5. **Item 3 × decisão 17.** A decisão 17 (`docs/PLANO.md:52`) diz que o
   `dueTimezone` fica só informativo, e o backlog (`docs/PLANO.md:1056`) diz que um
   "fuso fixo efetivo" contraria essa decisão. O mantenedor escolheu **só mostrar**
   o fuso (U1), o que a mantém.
6. **As sondas se perderam e foram recuperadas.** A pasta temporária da sessão
   anterior sumiu num reinício da máquina. As sondas foram reconstruídas pelo
   histórico, com os 12 remendos aplicados de novo em ordem, e passaram num teste
   de fumaça em 11/12. Agora estão em `scripts/sondas/` (U2).
   - Importam de `@playwright/test` e não têm caminho pessoal.
   - Não entram no app empacotado (`electron-builder.yml:6-8` só inclui `out/**`),
     no typecheck nem no `audit:offline` (`scripts/audit-offline.mjs:12`).
7. **Adição rápida (item 2).**
   - **No original** (medido no E82 e no E85, `docs/PLANO.md:2564` e `:2617-2629`):
     o "+" termina em "Personalizar". Em Configurações → Adição rápida, a barra traz
     Projeto, Data e Responsável, e "Mais ações" traz Anexo, Prioridade, Lembretes,
     Etiquetas, Prazo e Local. O "+" lista Projeto e Data **mesmo com eles na
     barra**: a configuração só escolhe o que aparece **também** na barra.
   - **No ReaDo:** o "+" do diálogo Q tem 8 ações fixas
     (`src/renderer/src/components/QuickAddDialog.tsx:107-124`). Não há barra,
     setting nem seção nas Configurações. Na janela do atalho global e no
     `TaskComposer`, o "+" é decorativo.
   - **Contradição nas docs:** o E50 chamou a seção "Adição rápida" de "da nuvem"
     (`docs/PLANO.md:1875`), e o E85 e a fila a tratam como local.
   - **Bug conhecido, fora do escopo (U4):** "+" → Data perde a recorrência
     escolhida no seletor, porque `dueChangeText` escreve só a data
     (`src/renderer/src/lib/quickAddInsert.ts:9-21`). O botão "Data" da barra nova
     usa a mesma função e herda o problema.
8. **Quadro, atalhos e menus (item 4), verificado no código:**
   - **Quadro fora de projeto** (Hoje, Em breve, etiquetas e filtros): cada coluna
     corta em 100 cartões, **sem "Mostrar mais"**, enquanto o cabeçalho mostra o
     total (`GroupBoardView.tsx:15`, `:60`, `:83`).
   - **Arrasto, nos dois quadros:** só `onDragEnd`, sem `DragOverlay` nem
     `onDragOver` (`BoardView.tsx:199-256`), e a coluna tem `overflow-y: auto`
     (`BoardView.module.css:56-63`), que recorta o cartão. A lista usa `DragOverlay`
     (`MainView.tsx:1438-1445`).
   - **Onde o cartão cai:**
     - no quadro de projeto, soltar sobre um cartão **já grava o lugar dele** desde
       o E34b (`BoardView.tsx:220-247`); só a parte livre da coluna manda para o fim;
     - no quadro fora de projeto, soltar aplica só o valor da coluna (dia,
       prioridade, projeto ou etiqueta: `groupDropChange`, E45b). Gravar a ordem ali
       embaralharia a ordem dos projetos (E17c, `docs/PLANO.md:425-426`).
   - **Realce da coluna de destino:** não acende nas colunas de seção. A seção
     registra dois alvos com o mesmo retângulo, e o realce lê o segundo
     (`BoardView.tsx:330-341`). Confirmado por simulação da colisão do dnd-kit.
   - **Teclas:** `c` e `Ctrl+Shift+C` só funcionam com uma tarefa em foco
     (`src/renderer/src/lib/commands.ts:104`, `:119`). No Em breve em lista, ninguém
     atende `t` e `Shift+←/→`. `goActivity` não tem tecla (`:98`).
   - **Tabela:** sem menu de contexto e sem tecla (`TableView.tsx:68-130`).
9. **Teste intermitente de etiqueta (item 5).** Entre o arrasto e o clique em
   "Desfazer" (`e2e/app.spec.ts:1702-1707`), o teste não espera nada. Se o arrasto
   sair sem efeito sob carga, o "Desfazer" desfaz a renomeação anterior, e o chip
   `@etiqueta-vinculo-2` some. É o sintoma registrado em `docs/PLANO.md:2812`. O
   teste irmão (`:1584-1589`) espera a nova ordem antes de desfazer.
   - É hipótese, sem trace: o teste nunca falhou nos 300 runs do CI analisados. O
     E106 tenta reproduzir sob carga antes de mudar.
10. **O PLANO passou de 2.000 linhas** (2.835, 61% de histórico), e a próxima
    etapa fica na última linha. Leia-o em partes. O D1 move o histórico no fim.
11. **A data da 0.22.0 no CHANGELOG** é a do preparo (`CHANGELOG.md:7`,
    2026-12-09). Ela vira a data da publicação no R22.
12. **Linhas citadas:** valem para o commit `cda0cdc`. No `docs/PLANO.md`, elas
    continuam valendo até o D1. No `e2e/app.spec.ts`, o E100 insere linhas: depois
    dele, procure pelo título do teste ou pelo trecho citado.

---

## Como o projeto trabalha  (leia antes de qualquer etapa)

### Fontes da verdade

- `CLAUDE.md`: as regras dos agentes.
- `docs/PLANO.md`:
  - decisões 1 a 25: linhas 12 a 65;
  - regras de execução e checklist de propagação: a partir da linha 66;
  - "Backlog sem release": linha 1043;
  - "Progresso da execução": da linha 1096 ao fim.
- `docs/DESENVOLVIMENTO.md`: comandos, convenções, armadilhas e o roteiro de
  publicação.
- `docs/ESTUDO-TODOIST.md`: o estudo do original, de 05/12. É um **retrato**: o
  que ele marca como "falta" pode já existir. Confira no código.
- `CHANGELOG.md`: a versão nova fica no topo.

### Regras do mantenedor (valem sempre)

- **Publicar:** mesclar, criar tag e publicar release só com OK explícito. Aqui, o
  OK é o U3 e cobre R22, R23 e R24.
- **Apagar:** não apague arquivos nem pastas do mantenedor sem pedir. O U7
  autoriza só o que está em M2 e no Apêndice A.
- **Repositório público:** nunca grave em arquivos, commits ou mensagens:
  - tokens e senhas;
  - dados pessoais do mantenedor (nome, e-mail, caminho com o usuário da máquina);
  - conteúdo do Todoist dele (nomes de projetos, tarefas e etiquetas).
- **Todoist original:**
  - os agentes leem, mas não modificam;
  - as sondas usam uma **cópia** do perfil;
  - nenhuma ação é confirmada (abrir e cancelar pode), e nenhum arraste é solto;
  - trocar a visualização de um projeto para Quadro está autorizado só para medir
    o item 4, voltando para Lista na mesma sessão (U5);
  - fotos e dumps com dados da conta são apagados logo depois;
  - não se copia código, ativos nem textos além do necessário.
  - Detalhes em `scripts/sondas/README.md`.
- **Etapas:** uma etapa = um commit, com a entrada no CHANGELOG e o Progresso do
  PLANO atualizado. Adicione os arquivos pelo nome, nunca com `git add -A`.
- **Todolist × commits:** marque as caixas de uma etapa antes do commit dela,
  inclusive a do próprio commit, e inclua `docs/PLANO-CONTINUACAO.md` no `git add`.
  - As caixas de R22, R23, R24, M1 e M2 só são marcadas **depois** do
    `git switch main` do passo 4, porque com o arquivo modificado o git recusa a
    troca de branch. Elas entram no commit dos checksums, no passo 0 da release
    seguinte.
  - No D1, marque todas no próprio commit do D1.
- **Um agente por vez no repositório** (`docs/PLANO.md:68`): subagentes, só para
  ler.
- **Bateria completa antes de cada commit de etapa:** `typecheck`, `test`,
  `check:i18n`, `audit:offline`, `package:linux`, `test:e2e` e `test:perf`, tudo
  verde. Commits só de documentação (D0, data, checksums e D1) não a repetem, como
  os `docs:` anteriores (C8).
- **Cores:** uma cor medida vira um token (`global.css` ou `src/shared/palette.ts`),
  nunca um hex no componente (`docs/DESENVOLVIMENTO.md:86-88`). Confira nos dois
  temas.
- **Identidade dos commits:** use o `git config` da máquina, sem mudá-lo. A regra
  de nome e e-mail vale para o texto dos arquivos e das mensagens.
- **Idioma:** docs em pt-BR. Todo texto de interface entra nos dois catálogos
  (`src/shared/i18n/pt-BR.ts` e `en.ts`).
- **E2E:** nunca grava no `~/.config` real.
- **Validação manual:** registre só o que foi comprovado. O M7 no Windows é do
  mantenedor.
- **Sem janelas na tela do mantenedor:** testes, medições e sondas rodam na tela
  virtual, sem `WAYLAND_DISPLAY` e sem `XDG_SESSION_TYPE`.

### Método de espelhamento (desde o E84)

1. **Medir o original:**
   - pelas sondas de `scripts/sondas/` (passos `dump:` e `css:`);
   - com o Todoist aberto na porta 9333, por `css-rules.mjs`, `css-vars.mjs` e
     `css-decl.mjs`;
   - pelo MCP REA, se existir no seu harness: `list_browser_targets`,
     `inspect_web_page` e `analyze_web_bundle` (este com
     `include_script_sources: true`).
   - Nos documentos entram só estrutura e números.
2. **Medir o ReaDo** com o mesmo `dom-measure.js`, pelo spec temporário
   `e2e/zz-probe.spec.ts` (modelo no README das sondas). Nunca faça commit dele, e
   apague-o antes da bateria.
3. **Mudar** o ReaDo e **provar** com E2E.
4. **Registrar** no Progresso, no formato abaixo.

### Formato da linha do Progresso (modelo: E99, `docs/PLANO.md:2816-2833`)

Escreva "um projeto", "uma tarefa" e "o mantenedor", nunca nomes da conta nem de
pessoas, mesmo que linhas antigas o façam. A base da autorização é a da etapa: a
fila para E101 a E106, o U7 para E107, M1, M2 e D1, e o C7 para o E100b.

```markdown
- [x] E1NN, commit `feat: … (E1NN)`. Item N, autorizado pelo "pode seguir nessa ordem".
  - **Conferência no original:** o que foi aberto (cópia do perfil, nada confirmado; fotos e dumps apagados) e as medidas.
  - **Antes, no ReaDo:** …
  - **Agora:** …
  - **Testes:** os nomes dos testes novos e dos que mudaram.
  - **Bateria** (testes de interface na tela virtual): N de unidade, N de N E2E e desempenho verdes.
```

---

## Inventário de impacto  (por busca, com o termo buscado em cada linha)

| O que muda | Termo buscado (onde) | Consumidor ou rede (arquivo:linha) | O que deriva ou afirma | Como o plano trata |
|---|---|---|---|---|
| Hora esperada no E99 | `getHours` (`e2e/`) | `e2e/app.spec.ts:5214` | `(hora do runner − 1) × 68` | E100: hora lida no app, com o app em `Pacific/Kiritimati` |
| "Hoje" no fuso do app | `timeZone: 'America/Sao_Paulo'` (`e2e/app.spec.ts`) | linhas 716, 2094, 2322, 2405, 2434, 2489, 5084 e 5116 | 8 cálculos repetidos (corretos) | E100: `todayInAppZone()` |
| Data em UTC | `toISOString().slice(0, 10)` (`e2e/`) | `e2e/app.spec.ts:4271` (smoke em inglês) | entre 00:00 e 03:00 UTC a tarefa nasce "amanhã" | E100: `todayInAppZone()` como argumento do `evaluate` |
| Semana como padrão do calendário | `setLayout(page, 'Calendário')` | `e2e/app.spec.ts:775` (E12) e `:2502` (E23d) | arrastam para hoje + 1 e hoje + 2 | E100: clique em "Mês" |
| Datas fixas nos testes | `20 dez`, `2027-01-10`, `.first()` | `e2e/app.spec.ts:3107` (E42e), `:2141-2142` (E21a), `:4572` (E59) | ver a tabela do Contexto | E100: datas relativas e `.last()` |
| Foto de depuração | `page.screenshot` (`e2e/app.spec.ts`) | linha 5102 (E80) | grava em `/tmp` a cada execução, inclusive no CI | E100: remover |
| Dia da semana errado em texto | `sábado`, `Saturday`, `domingo`, `Sunday` | `e2e/a11y.spec.ts:128`; `CHANGELOG.md:314`; `docs/PLANO.md:2167`; `CalendarView.tsx:406` | a falha foi na segunda, 07/12, e "amanhã" sai da semana no domingo | E100 e E100b |
| Fuso do runner no CI | `TZ` (`.github/workflows/`) | `ci.yml`, passo "E2E tests packaged app"; `build.yml`, passos "E2E tests packaged app (Linux)" e "Performance test 10k tasks (Linux)" | o runner fica em UTC | E100: `env: TZ: America/Sao_Paulo` (C2) |
| Alvos de soltar na semana | `useDroppable` (`CalendarView.tsx`) | `:335` (Sem data) e `:377` (célula de dia); o manipulador em `:233-250`; a colisão padrão em `:231` | o manipulador usa `data.dayKey` e mantém a hora; o dnd-kit usa o retângulo inteiro da coluna, mesmo a parte escondida pela rolagem | E100b: cada coluna de horas vira um alvo com `dayKey`, só dentro da grade visível |
| Ações do "+" da adição rápida | `plusItems` (`src/renderer`) | `QuickAddDialog.tsx:107-124` | a ordem e os itens do menu | E101: montadas a partir de `QUICK_ADD_ACTIONS` |
| Menu do "+" no E2E | `'Ações da tarefa'` (`e2e/`) | `e2e/app.spec.ts:5163-5185` (E85). O mesmo nome está no menu da tarefa (`e2e/helpers.ts:251`) | `toHaveText([8 itens])` | E101: 9 itens, com "Personalizar" no fim |
| Seções das Configurações | `PREFERENCES_SECTIONS`, `sectionNames` | `PreferencesDialog.tsx:36-90`; `pt-BR.ts:1326-1337` | navegação e busca | E101: seção `quickAdd` |
| Seções no axe e no smoke em inglês | `'Atualizações'`, `'Updates'` (`e2e/`) | `a11y.spec.ts:178` e o mapa em `:205-213`; `app.spec.ts:4295` | listas literais de 9 seções | E101: "Adição rápida" e "Quick Add" |
| Docs que listam settings e backlog | `quick add`, `sem migração` (`docs/PLANO.md`) | `:104`, `:1047` e `:1052` | o backlog diz que faltam a personalização e o `c` sem tarefa | E101 e E104 atualizam |
| Caminho de uma setting | `extraControls` (`src/`) | `src/shared/types.ts:239`, `:294`; `src/main/db/settings.ts:83`, `:142`; `src/main/ipc/validation.ts:467` | tipo, padrão, leitura e validação | E101: `quickAddBar` |
| Backup das settings | `MACHINE_LOCAL_SETTINGS` | `src/main/db/backup-core.ts:103-121` | o que **não** vai no backup | E101: `quickAddBar` é portável |
| Helper que cria tarefa | `'Adicionar tarefa'` (`e2e/helpers.ts`) | `:181` | clica no botão cujo nome **contém** "Adicionar tarefa" | E101: nenhum botão novo contém esse texto |
| Botões do diálogo Q nos E2E | `dialog.getByRole('button'` (`e2e/`) | medir no E101, passo 6 | modo estrito (ex.: dois botões "Data") | E101, passo 6 |
| Grupo "Data & Hora" | `preferences.general.dateTime` | `PreferencesDialog.tsx:415-416` | a primeira linha é o formato da hora | E102: "Fuso horário" antes dela |
| Textos de fuso | `fuso`, `timezone` (`src/shared/i18n`) | nenhum resultado | — | E102: 2 chaves por catálogo |
| Limite de cartões fora de projeto | `CARD_LIMIT` | `GroupBoardView.tsx:15`, `:60` | corta em 100 sem aviso | E103: páginas de 50, como `BoardView.tsx:52` e `:375-379` |
| Testes de arrasto no quadro | `E34a`, `E34b`, `dragTo` (`e2e/`) | `e2e/app.spec.ts:956-967` (E34a, solta na parte livre); os outros, no E103, passo 1 | onde o cartão cai | E103: não mudam |
| Rotas das teclas de visão | `requestList`, `ListRequest` | `useKeyboardShortcuts.ts:29-36`; `appStore.ts:255-269`; `MainView.tsx:724-750`; `App.tsx:224-240` | só as visões de lista montam o `MainView` | E104, passo 4 |
| Registro de comandos | `scope: 'view'` | `commands.ts:143-152`; `src/renderer/src/lib/commands.test.ts` | as teclas de visão; todo rótulo começa com `commands.` | E104 |
| Itens do menu da tarefa | `TaskMenu` | `TaskMenu.tsx:152-290`; `TaskMenuArea.tsx:24-53` (uma `<div>`, e não repassa `onAddAt`) | ordem, rótulos e dicas | E105 |
| "Concluir para sempre" | esse texto (`src/`, `e2e/`) | `pt-BR.ts:168` e `:1560`; `en.ts:167` e `:1558`; `app.spec.ts:2343` (E40). **Não é texto de tela** em `src/main/db/tasks.ts:744` nem em `src/shared/history-actions.ts:102`: é a chave que vira o código da ação no desfazer | trocar a chave faz o desfazer gravar `legacy` | E105: só os textos dos catálogos, e só se a medição pedir |
| Teste da etiqueta | `Desfazer` depois de `dragTo` | `e2e/app.spec.ts:1702-1708` | não espera a reordenação | E106 |
| Código sem uso | ver o Apêndice A | `src/renderer/src/lib/cx.ts`, `shortcuts.ts`, `settings.ts` e os CSS | — | E107 |

---

## Decisões do usuário  (não rediscuta)

- **U1 — Item 3 (11/12/2026):** "Só mostrar o fuso". A linha "Fuso horário"
  aparece nas Configurações com o fuso do sistema, sem poder trocar, como no layout
  do Todoist. Mantém a decisão 17.
- **U2 — Sondas (11/12/2026):** "No repositório, em scripts/sondas/".
- **U3 — Publicação (11/12/2026):** "Vale a autorização já dada". A opção dizia:
  a LLM executora mescla, cria a tag e publica cada release sozinha, depois da
  bateria completa e do CI verdes, e confere os checksums. A pergunta falava na
  v0.22.0 e em **uma release para cada item** da fila (2 a 5). Juntar os itens em
  duas releases é decisão do autor (C3). **Não vale para a "Fila proposta".**
- **U4 — Bugs do seletor de data (11/12/2026):** "Não, fica na fila proposta". A
  recorrência perdida no "+" → Data e o aviso de texto não entendido esperam.
- **U5 — Quadro no Todoist (11/12/2026):** "Pode, voltando para Lista". A troca de
  um projeto para Quadro está autorizada só durante a medição do item 4, voltando
  para Lista na mesma sessão. Nenhum cartão é solto e nada é confirmado.
- **U6 — Hora quando o fuso muda (11/12/2026):** "Hora flutuante, como o
  Todoist". Vale quando a etapa da Fila proposta (v0.27.0) for autorizada.
- **U7 — Outras ações autorizadas (11/12/2026):**
  - Dependabot: mesclar o #12 e fechar o #13 (M1);
  - apagar as 16 branches `release/*` já mescladas no GitHub e os pacotes 0.5.0 a
    0.20.0 da pasta `release/` local (M2);
  - apagar o código morto listado no Apêndice A (E107);
  - mover o histórico do PLANO para `docs/historico/`, sem apagar nada, no fim
    (D1).
- **U8 — Fidelidade visual (12/12/2026).** O mantenedor reforçou que a
  interface, inclusive a fonte, deve seguir o original. Usar o MCP REA nas
  inspeções do original e conferir o resultado na tela virtual. Continuam
  valendo as restrições de leitura, privacidade e escopo da Fila proposta.
- **U9 — Nova fase (12/12/2026).** Autorizadas a auditoria, a implementação
  e a publicação das oito versões da [fase de paridade](PLANO-PARIDADE.md).
  O PR #27 continua como PR da v0.25.0. O D1 encerrou a fase anterior.
  A nova Todolist fica no plano de paridade.
- **Anteriores, em vigor:** a seção "Regras do mantenedor"; as decisões 1 a 25 do
  `docs/PLANO.md`; a ordem da fila (2, 3, 4, 5).

Se o mantenedor mudar uma decisão durante a execução, vale a mais recente dele.
Registre a mudança neste plano e no Progresso.

## Decisões do autor  (contestáveis)

- **C1 — E99 com dois relógios.** O teste abre o app em `Pacific/Kiritimati`
  (UTC+14) e lê a hora no próprio app, antes e depois da rolagem.
  - **Por que separa os relógios a qualquer hora:** com a rolagem máxima M = 1170
    (medida no CI), a grade só satura a partir da hora 19, porque
    (19 − 1) × 68 = 1224 > 1170, e só zera nas horas 0 e 1. Entre Kiritimati e o
    runner há 17 h (São Paulo) ou 14 h (UTC), então as duas horas nunca estão
    juntas em [19, 23] nem juntas em {0, 1}. A asserção antiga falha sempre.
- **C2 — `TZ=America/Sao_Paulo` nos passos de E2E e desempenho do Linux.** É uma
  segunda camada: o CI passa a se comportar como a máquina do mantenedor. Não
  corrige os testes que dependem da data no próprio app (tabela do Contexto); o
  E100 corrige esses um a um.
- **C3 — Agrupamento das releases:**
  - v0.22.0: E98, E99, E100 e E100b;
  - v0.23.0: E101 e E102, que são os itens 2 e 3;
  - v0.24.0: E103 a E107, que são os itens 4 e 5 e a limpeza. O item 5 é só de
    teste e a limpeza não muda nada visível: nenhum dos dois justifica uma
    release.
  - O mantenedor autorizou uma versão por item (`docs/MILESTONES.md:392`). Publicar
    em duas não acrescenta nada ao autorizado, mas a escolha é do autor: diga isso no
    relatório final.
- **C4 — Escopo do item 2:**
  - **7 ações configuráveis:** `project`, `date`, `attachment`, `priority`,
    `reminders`, `labels` e `deadline`. "Descrição" continua fixa no "+".
    Responsável, Local, Extrair tarefas e extensões ficam fora, por serem da nuvem;
  - **o "+" continua com todas as ações** (E82, E85). A configuração escolhe só
    quais aparecem também na barra e em que ordem. "Mais ações" é a lista
    complementar nas Configurações;
  - **padrão da barra:** o de fábrica do original, lido no bundle (passo 1d). Se
    não for achado, `['project', 'date']`, o que o E85 mediu;
  - **onde vale:** só no diálogo Q. A janela do atalho global e o `TaskComposer`
    (usado em 6 lugares) ficam como estão. Se a medição mostrar a barra neles no
    original, isso vira um item da Fila proposta;
  - **se a medição contrariar** qualquer um desses pontos, siga a medição e
    registre o desvio.
- **C5 — Escopo do item 3:** um `<select>` desabilitado, primeiro item de "Data &
  Hora" (`docs/PLANO.md:2748`), com o fuso do sistema no formato medido e a dica
  "Segue o fuso do sistema". Nem o cálculo de datas nem o `dueTimezone` mudam.
- **C6 — Escopo do item 4:** só as diferenças verificadas (Contexto, item 8),
  em três etapas, E103, E104 e E105.
  - **No quadro, o que o soltar grava não muda:** no quadro de projeto a posição já
    funciona (E34b); no quadro fora de projeto não há posição, porque ali a ordem
    não é a do projeto (E17c). Ganham o visual do arrasto, o realce e "Mostrar mais".
  - **As teclas da tarefa no cartão e na tabela** mudam o roteamento global de
    teclas e vão para a Fila proposta, com a edição na linha, o arrasto de seções na
    lista e "Adicionar acima/abaixo" fora do quadro de projeto.
- **C7 — E100b antes de publicar.** A regressão é da própria v0.22.0 e apareceria
  na visão padrão do calendário. A correção é a menor possível: soltar numa coluna
  de horas muda o dia e mantém a hora, como o manipulador já faz nas células de dia.
  Mudar a hora pela posição é funcionalidade nova e fica na Fila proposta
  (v0.26.0).
- **C8 — Commits sem bateria:** o das sondas e deste plano (D0) é `docs:`, sem
  número de etapa, e a bateria completa roda no E100, logo depois. Os da data, dos
  checksums e do D1 também não a repetem, como os `docs:` anteriores.
- **C9 — Data da release:** a do dia da mesclagem, no fuso de São Paulo, posta na
  publicação.
- **C10 — Espera do Build e publicação:** consulta periódica com prazo, em
  chamadas de menos de 9 minutos, **nunca `gh run watch`**, que na v0.21.0 saiu
  antes do fim (`docs/PLANO.md:2806`). O `publish-release.sh` roda em segundo
  plano: só o upload levou cerca de 11 minutos na v0.21.0.
- **C11 — Dependabot #13:** só fechar, que é o que o U7 autoriza. O parser só é
  usado pela catraca de i18n, e o major 8 duplica o pacote no lock. O #13 é um PR de
  grupo: ignorar o major de vez criaria uma regra permanente no GitHub, e essa
  decisão é do mantenedor. No relatório final, ofereça o comando:
  `@dependabot ignore @babel/parser major version`.
- **C12 — D1 por último:** o histórico muda as linhas do PLANO, e este plano cita
  várias delas. Ele vai na branch `release/v0.25.0`, com um PR em **rascunho**,
  porque a v0.24.0 já terá saído. A branch e o rascunho não autorizam a v0.25.0.
- **C13 — "Adicionar acima/abaixo" no quadro de projeto abre o diálogo Q** já com o
  projeto, a seção e a posição do cartão (`QuickAddDefaults` ganha `childOrder`). O
  editor na própria linha, que a lista tem, não cabe na coluna do quadro. Se a
  medição do E103 mostrar outro jeito no original, siga a medição e registre.

## Interfaces fixadas  (use exatamente estes nomes)

| O quê | Nome |
|---|---|
| Este plano | `docs/PLANO-CONTINUACAO.md` |
| Sondas | `scripts/sondas/`: `todoist-shot.mjs`, `dom-measure.js`, `css-rules.mjs`, `css-vars.mjs`, `css-decl.mjs`, `README.md` e `.gitignore` |
| Spec temporário | `e2e/zz-probe.spec.ts`, **nunca commitado** |
| Pasta das sondas | `W=${TMPDIR:-/tmp}/reado-sondas`, fora do repositório |
| Branches | `release/v0.22.0` (existe); `release/v0.23.0`, `release/v0.24.0` e `release/v0.25.0`, criadas da `main` depois de cada publicação |
| Commits | D0: `docs: plano de continuação e sondas de medição do Todoist` |
| | E100: `test: E2E independentes do relógio (E100)` |
| | E100b: `fix: arrastar tarefa com hora na semana muda o dia (E100b)` |
| | data: `chore: data de publicação da v0.22.0` |
| | E101: `feat: personalizar a adição rápida, como no Todoist (E101)` |
| | E102: `feat: fuso horário nas Configurações, só leitura (E102)` |
| | E103: `feat: arrastar no quadro como no Todoist (E103)` |
| | E104: `feat: atalhos que faltavam, como no Todoist (E104)` |
| | E105: `feat: menus de contexto das tarefas como no Todoist (E105)` |
| | E106: `test: o teste da etiqueta espera a reordenação antes do Desfazer (E106)` |
| | E107: `chore: remove código sem uso (E107)` |
| | releases: `chore: preparo da release vX.Y.Z` e `docs: publish vX.Y.Z checksums` |
| | D1: `docs: histórico do Progresso em docs/historico (D1)` |
| Helpers do E100 | em `e2e/helpers.ts`: `export const APP_TIME_ZONE = process.env.TZ ?? 'America/Sao_Paulo'`; `export function todayInAppZone(): string` e `export function dayInAppZone(offset: number): string`, as duas em `YYYY-MM-DD` |
| E100b | em `CalendarView.tsx`: o componente `HourColumn`, com `useDroppable({ id: 'hour-day:' + dayKey, data: { dayKey } })`, e a função `calendarCollision: CollisionDetection`; E2E `'calendário em semana: arrastar tarefa com hora para outro dia mantém a hora (E100b)'` |
| Módulo do E101 | `src/shared/quick-add-actions.ts`: `type QuickAddAction = 'project' \| 'date' \| 'attachment' \| 'priority' \| 'reminders' \| 'labels' \| 'deadline'`; `QUICK_ADD_ACTIONS: readonly QuickAddAction[]` (nessa ordem); `DEFAULT_QUICK_ADD_BAR: QuickAddAction[]` (C4) |
| Funções do E101 | `normalizeQuickAddBar(value: unknown): QuickAddAction[]`: descarta ids desconhecidos e repetidos e mantém a ordem; um valor que não é array dá o padrão, e `[]` vale. `moreQuickAddActions(bar: QuickAddAction[]): QuickAddAction[]`: as que não estão na barra, na ordem de `QUICK_ADD_ACTIONS` |
| Setting do E101 | `AppSettings.quickAddBar: QuickAddAction[]`, chave `quickAddBar` em JSON, portável. A chave ausente é lida como `'null'`, e não como `'[]'`: `[]` é uma barra vazia de verdade |
| Seção e textos do E101 | id `'quickAdd'` em `PreferencesSection`, depois de `sidebar` (ou na posição medida); `preferences.sectionNames.quickAdd` = "Adição rápida" / "Quick Add"; `quickAdd.action.customize` = "Personalizar" / "Customize", que chama `openPreferences('quickAdd')` |
| E2E do E101 | `'adição rápida personalizada: mover uma ação para a barra e vê-la no Q (E101)'` |
| E102 | `timeZoneLabel(timeZone: string, at: Date): string` em `src/shared/date.ts`; `preferences.general.timeZone` = "Fuso horário" / "Time zone"; `preferences.general.timeZoneHint` = "Segue o fuso do sistema" / "Follows the system time zone"; teste de unidade `src/shared/date.test.ts` (novo); E2E `'configurações: fuso horário do sistema, só leitura, como no original (E102)'` |
| E103 | componente `BoardCardView` (o visual do `BoardCard`, sem dnd-kit nem menu), usado no cartão e na sobreposição |
| E2E do E103 | `'quadro fora de projeto: "Mostrar mais" depois de 50 cartões, sem sumir tarefas (E103)'`; `'quadro: soltar o cartão na posição de outro cartão da coluna de destino (E103)'`; `'quadro: reordenar coluna por mouse e por teclado (E103)'` |
| Comandos do E104 | novos: `viewComments` (escopo `view`, `c`) e `copyViewLink` (escopo `view`, `Ctrl+Shift+C`). Ganham teclas: `goActivity` (`{ after: 'g', key: 'a' }`), `firstTask` e `lastTask` (`Ctrl+Home`, `Ctrl+End`) e `calendarToday` (`Alt+Shift+Y`). Entradas só para a ajuda, com `scope: 'help'` e `group: 'general'`: `print` (`Ctrl+P`), `zoomIn` (`Ctrl+=`, a tecla do "+"), `zoomOut` (`Ctrl+-`), `zoomReset` (`Ctrl+0`) e `keepOnTop` (`Ctrl+F11`). `ListRequest` (`appStore.ts:255-269`) ganha `viewComments` |
| Textos do E104 | nos dois catálogos: `commands.viewComments` = "Comentários" / "Comments"; `commands.copyViewLink` = "Copiar link" / "Copy link"; `commands.viewLinkCopied` = "Link copiado" / "Link copied"; `commands.print` = "Imprimir a visão" / "Print the view"; `commands.zoomIn` = "Aumentar zoom" / "Zoom in"; `commands.zoomOut` = "Diminuir zoom" / "Zoom out"; `commands.zoomReset` = "Tamanho original" / "Actual size"; `commands.keepOnTop` = "Manter no topo" / "Keep on top"; `commands.goActivity` passa a "Ir para Relatórios" (em inglês, com o nome que o `en.ts` dá à visão) |
| E2E do E104 | `'atalhos do original sem tarefa em foco e no Em breve em lista (E104)'` |
| E105 | hook `useTaskMenu(task)`, extraído do `TaskMenuArea`, que devolve `{ areaProps, menu }`; `QuickAddDefaults.childOrder?: number` (`appStore.ts:53-64`) |
| E2E do E105 | `'tabela: menu da tarefa pelo clique direito e por Shift+F10 (E105)'` |
| D1 | `docs/historico/PROGRESSO-v0.3.1-a-v0.24.0.md`; no `docs/PLANO.md`, a seção `## Estado atual` logo abaixo do título; PR em rascunho `docs: histórico do PLANO e checksums da v0.24.0 (sem release aprovada)` |

## Restrições globais

- **Textos:** docs e mensagens ao mantenedor em pt-BR (UTF-8); comentários de
  código em inglês, como no resto do código.
- **Mensagens de commit:** termine com a linha de coautoria do agente que executa
  (no Claude: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`).
- **Corpo de PR:** termine com a linha de atribuição do seu harness (no Claude
  Code: `🤖 Generated with [Claude Code](https://claude.com/claude-code)`).
- **GitHub:**
  - `gh pr edit` falha (Projects classic). Para trocar a base ou o corpo, use
    `gh api -X PATCH repos/PedroHenriquePdR/reado/pulls/N …`;
  - `gh pr merge --match-head-commit` exige o SHA completo.
- **`pkill -f`** com um padrão que aparece na própria linha de comando mata o
  shell. Use o colchete: `pkill -f "[r]eado-sondas/squashfs-root/todoist"`.
- **Antes de cada `git push`,** confira o que vai ficar público. Nenhum dos três
  comandos pode mostrar nada:
  ```bash
  W=${TMPDIR:-/tmp}/reado-sondas
  git diff origin/main...HEAD | grep -E '^\+' | grep -E '/home/[a-z]|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}' | grep -v 'noreply@anthropic.com'
  git log origin/main..HEAD --format=%B | grep -E '/home/[a-z]'
  [ -s "$W/nomes.txt" ] && { git diff origin/main...HEAD; git log origin/main..HEAD --format=%B; } | grep -nFf "$W/nomes.txt"
  ```
  Ao medir, anote em `$W/nomes.txt`, um por linha e sem linha vazia, os nomes de
  projetos e tarefas que passaram pela linha de comando. Apague o arquivo só depois
  do push.
- **Privacidade do texto:** "um projeto", "uma tarefa" e "o mantenedor" no lugar de
  nomes, em docs, commits, PRs e comentários.
- **`asar extract-file`** grava no diretório atual, e na raiz ele sobrescreve o
  `package.json`. Rode numa pasta temporária. Se acontecer,
  `git checkout -- package.json` restaura.
- **Ambiente:** não troque a versão do Node da máquina. O `node_modules` precisa
  ser uma pasta de verdade, não um symlink.
- **Migração:** nenhuma etapa deste plano precisa. Se alguma precisar, a próxima
  livre é a v23, com o checklist de propagação inteiro.
- **Login do `gh`:** é do mantenedor. Se o `gh` pedir login, PARE; nunca use um
  token colado.

## Comando canônico de testes

```bash
cd ~/projetos/reado
npm run typecheck && npm test && npm run check:i18n && npm run audit:offline && npm run package:linux
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE xvfb-run -a -s "-screen 0 1440x900x24" npm run test:e2e
# O desempenho apaga a pasta test-results: se o E2E falhou, guarde-a antes.
env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE xvfb-run -a -s "-screen 0 1440x900x24" npm run test:perf
```

**Verde** é tudo com código de saída 0, e:
- **Vitest:** `Tests  N passed (N)`. A linha de base é **4.015**, e cada `it`
  novo soma 5, porque roda nos 5 fusos;
- **E2E:** `N passed`, sem `failed`. A linha de base é **134**;
- **desempenho:** `2 passed`.

**Filtros:**
- um E2E: `npx playwright test -g "<trecho do título>"`, dentro do mesmo
  `env … xvfb-run …`. O `-g` é uma expressão regular: escape `(`, `)` e `"`;
- uma unidade: `npx vitest run <arquivo>`.

**Antes do E2E,** o app precisa estar empacotado, porque o E2E abre
`release/linux-unpacked`. Uma mudança só em `e2e/` não exige empacotar de novo.

**Tempo:** cada comando leva alguns minutos. Se o seu harness limitar o tempo por
chamada, rode-os separados ou em segundo plano.

**Falhas esperadas:**
- as da tabela de datas do Contexto, nos dias indicados, até o E100;
- três intermitentes conhecidas:
  - "editar e reordenar etiqueta vinculada…" (`e2e/app.spec.ts:1664`), até o E106;
  - "subtarefas: Ctrl+] e Ctrl+[…" (`:1381`), no arrasto horizontal
    (`docs/PLANO.md:1437`, `:2104`, `:2370`);
  - "calendário acessível…" (E23d, `:2487`), perto da meia-noite, sem causa
    conhecida (`docs/PLANO.md:2451`, `:2575-2579`). Se falhar entre 21h e 0h30, anote
    o horário e guarde o trace.

Se só uma das três falhar, rode-a sozinha 3 vezes. Se passar nas 3, rode a suíte
E2E **inteira** de novo: o commit só sai com uma rodada inteira verde (U3). Registre
a falha no Progresso. Se ela falhar em duas rodadas inteiras seguidas, PARE.

## Foco de revisão

1. **Data e hora no E2E.** Todo cálculo de data no teste passa por
   `todayInAppZone()` ou `dayInAppZone()`, ou é lido na página. Fixado no E100.
2. **`quickAddBar` em backups.** Um backup antigo sem a chave dá o padrão, e um
   novo leva a escolha. Fixado no E101, passo 3.
3. **Modo estrito do Playwright.** Botões novos com o nome de elementos que já
   existem no diálogo Q. Fixado no E101, passo 6.
4. **Arrasto, teclado e anúncios.** O E103 não pode quebrar o arrasto por teclado
   (Shift+Espaço) nem os anúncios do leitor de tela, nem os E2E do E34a e do E34b. O
   calendário não tem nenhum dos dois: só o ponteiro (`CalendarView.tsx:66`).
5. **Publicação.** A tag no commit de merge certo, a espera do Build e a data do
   CHANGELOG. Fixado em R22, R23 e R24.

## Mapa de arquivos

- **Produto:**
  - `src/renderer/src/components/CalendarView.tsx` e o CSS dele (E100b);
  - `src/shared/quick-add-actions.ts` (novo), `src/shared/types.ts`,
    `src/main/db/settings.ts`, `src/main/ipc/validation.ts`,
    `QuickAddDialog.tsx`, `PreferencesDialog.tsx` e os CSS deles (E101);
  - `src/shared/date.ts` e `PreferencesDialog.tsx` (E102);
  - `BoardView.tsx`, `GroupBoardView.tsx` e `BoardView.module.css` (E103);
  - `src/renderer/src/lib/commands.ts`, `commandActions.ts`, `MainView.tsx`,
    `UpcomingWeekBar.tsx`, `Sidebar.tsx`, `TaskMenu.tsx` e
    `KeyboardShortcutsDialog.tsx` (E104);
  - `TaskMenu.tsx`, `TaskMenuArea.tsx` e `TableView.tsx` (E105);
  - os arquivos do Apêndice A (E107);
  - `src/shared/i18n/pt-BR.ts` e `en.ts`.
- **Testes:**
  - `e2e/helpers.ts`, `e2e/app.spec.ts` e `e2e/a11y.spec.ts`;
  - `src/shared/quick-add-actions.test.ts` e `src/shared/date.test.ts`, novos;
  - `src/main/db/general-prefs.db.test.ts`, `src/main/db/backup.db.test.ts` e o
    teste do registro de comandos;
  - `src/renderer/src/lib/settings.test.ts`, removido no E107.
- **CI:** `.github/workflows/ci.yml` e `build.yml` (E100).
- **Docs:** `CHANGELOG.md`, `README.md`, `docs/PLANO.md`, `docs/MILESTONES.md`,
  `docs/manual-test-matrix.md`, `docs/DESENVOLVIMENTO.md`,
  `docs/release-notes-v0.2X.0.md`, `docs/SHA256SUMS-v0.2X.0.txt` e
  `docs/historico/PROGRESSO-v0.3.1-a-v0.24.0.md`.

---

# Etapas

### E0 — Preparação e linha de base (sem commit)

- [x] **Passo 0: isolamento.**
  - `cd ~/projetos/reado && git status --short` deve mostrar só
    `?? docs/PLANO-CONTINUACAO.md` e `?? scripts/sondas/`.
  - `git rev-parse HEAD` deve dar `cda0cdc640851a14730a8c8299bd23e781c49a29`.
  - Depois de `git fetch origin`:
    - `git rev-parse origin/release/v0.22.0` deve ser igual ao HEAD;
    - `git rev-parse --short origin/main` deve dar `6cd9cd2`.
  - `test -L node_modules && echo symlink` não deve imprimir nada.
  - `gh auth status` deve mostrar o escopo `workflow`, porque o E100 e o #12 mexem em
    `.github/workflows/`.
  - **Parada:** se algo estiver diferente, alguém mexeu. PARE e pergunte.
- [x] **Passo 1: linha de base** com o comando canônico. Anote os números.
  - Esperado: 4.015 de unidade, 134 E2E e 2 de desempenho.
  - Num sábado ou domingo (São Paulo), o E12 falha. Num domingo, o E23d também. De
    19/12 00:00 a 20/12 12:00, falha o E42e; de 28/12 a 03/01, o E59. Essas falhas
    são esperadas e o E100 as corrige.
  - **Parada:** PARE e pergunte se:
    - o Vitest não der 4.015;
    - falhar um E2E que não esteja na tabela de datas nem seja um dos três
      intermitentes ("Falhas esperadas");
    - um dos três falhar também quando rodado sozinho.
- [x] **Passo 2: sondas.** `for f in scripts/sondas/*.mjs; do node --check "$f"; done`
  não deve dar erro.

### D0 — Plano e sondas no repositório (commit `docs:`)

**Objetivo:** pôr no git este plano e as sondas (U2), e corrigir as linhas das
docs que enganariam o executor.

**Arquivos:**
- já na árvore, sem commit: `docs/PLANO-CONTINUACAO.md` e os 7 de `scripts/sondas/`;
- `docs/DESENVOLVIMENTO.md`:
  - linha 70: "Próxima versão livre: 20." passa a "Próxima versão livre: 23.";
  - tabela "Onde está o quê", linha `scripts/`: acrescentar "sondas de medição do
    Todoist (`scripts/sondas/`)";
- `docs/PLANO.md`, sem criar nem tirar linhas antes do Progresso, para as
  referências deste plano continuarem certas:
  - no fim da linha 3 (o parágrafo de abertura), na mesma linha, a frase
    "**Estado atual:** ver [PLANO-CONTINUACAO.md](PLANO-CONTINUACAO.md)
    (11/12/2026).";
  - nas linhas 2537 e 2818, o nome do projeto da conta vira "um projeto", como na
    linha 2478;
  - no fim do Progresso, a última linha ("- [ ] Próximo: publicar a v0.22.0…")
    vira uma linha `[x]` que registra este plano, as sondas e U1 a U7, seguida de
    "- [ ] Próximo: E100 (ver PLANO-CONTINUACAO.md)".

- [x] **Passo 1: conferências.**
  - `for f in scripts/sondas/*.mjs; do node --check "$f"; done` sem erro;
  - `git check-ignore scripts/sondas/*.mjs scripts/sondas/*.js scripts/sondas/README.md`
    não lista nada;
  - a conferência de privacidade das "Restrições globais" não mostra nada.
- [x] **Passo 2: commit** com os arquivos pelo nome e a mensagem fixada.
  - **Não envie ainda:** o push vai no R22, junto com o E100 e o E100b.

### E100 — E2E independentes do relógio

**Objetivo:** nenhum E2E depende do dia, da hora ou do fuso em que roda. O teste
do E99 cobre de propósito o caso em que o app e o runner estão em fusos
diferentes.

**Arquivos:** `e2e/helpers.ts`, `e2e/app.spec.ts`, `e2e/a11y.spec.ts`,
`.github/workflows/ci.yml`, `.github/workflows/build.yml`, `CHANGELOG.md`,
`docs/DESENVOLVIMENTO.md` e `docs/PLANO.md`.

**Interfaces:** produz `APP_TIME_ZONE`, `todayInAppZone()` e `dayInAppZone()`.

- [x] **Passo 1: helpers, sem mudar comportamento.** Em `e2e/helpers.ts`:
  ```ts
  /** The app's time zone (appEnv): tests compute dates in it, never in the runner's. */
  export const APP_TIME_ZONE = process.env.TZ ?? 'America/Sao_Paulo'
  /** Today (YYYY-MM-DD) in the app's time zone. */
  export function todayInAppZone(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIME_ZONE }).format(new Date())
  }
  /** A day (YYYY-MM-DD) `offset` days from today in the app's time zone. */
  export function dayInAppZone(offset: number): string {
    const date = new Date(`${todayInAppZone()}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() + offset)
    return date.toISOString().slice(0, 10)
  }
  ```
  - No `appEnv()`: `env.TZ = APP_TIME_ZONE`.
  - As 8 linhas com `Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })`
    (716, 2094, 2322, 2405, 2434, 2489, 5084 e 5116) usam `todayInAppZone()`.
  - No smoke em inglês (4271), `todayInAppZone()` entra como argumento do
    `page.evaluate`, no lugar de `new Date().toISOString().slice(0, 10)`.
  - Remova a linha 5102 (`page.screenshot` num caminho fixo de `/tmp`).
- [x] **Passo 2: E99, VERMELHO primeiro.** No teste do E99, troque só a abertura:
  `launchApp(undefined, { env: { TZ: 'Pacific/Kiritimati' } })`.
  - Rode, com o comando da tela virtual:
    `npx playwright test -g "calendário abre na semana com as horas"`.
  - **Esperado:** 1 failed em `toBeLessThanOrEqual(2)`. Anote o "Received" e as
    duas horas.
  - **Por que discrimina:** C1.
  - **Implementação,** no lugar do cálculo da linha 5214:
    ```ts
    // The app runs in a zone far from the runner's on purpose: CI runs in UTC,
    // the maintainer's machine in São Paulo. The expected hour comes from the app.
    const appHour = (): Promise<number> => page.evaluate(() => new Date().getHours())
    const before = await appHour()
    // … open Em breve and choose Calendário, as today …
    const top = await hours.evaluate((el) => el.scrollTop)
    const max = await hours.evaluate((el) => el.scrollHeight - el.clientHeight)
    const after = await appHour()
    const expectedFor = (hour: number): number => Math.min(Math.max(0, hour - 1) * 68, max)
    // The hour may turn between opening and reading: either is right.
    expect(Math.min(Math.abs(top - expectedFor(before)), Math.abs(top - expectedFor(after)))).toBeLessThanOrEqual(2)
    ```
  - **Verde:** o mesmo comando dá `1 passed`, e com `TZ=UTC` antes do `npx`
    também. Nesse caso o runner fica em UTC, como no CI, e o app continua em
    Kiritimati.
- [x] **Passo 3: E12 e E23d no mês.** Depois do `setLayout(page, 'Calendário')`
  das linhas 775 e 2502, acrescente, como o E99 fez no E23a (2447-2448):
  ```ts
  // The week is the default since E99: hoje+2 can fall outside it on a weekend.
  await page.getByRole('button', { name: 'Mês', exact: true }).click()
  ```
  **Só no E12,** centralize também a célula de destino antes do `dragTo`:
  ```ts
  // Late in a month the target is in the last rows, where dnd-kit auto-scrolls
  // during the drag and the task lands a week later: centre it first.
  await page.locator(`[data-day="${dayKey(2)}"]`).evaluate((cell) => cell.scrollIntoView({ block: 'center' }))
  ```
  - **Vermelho do mecanismo, em qualquer dia:** sem a linha do `scrollIntoView`, use
    temporariamente como alvo `page.locator('[data-day]').nth(30)` (a 5ª linha). A
    tarefa cai uma semana depois. Em 11/12, o alvo 30/12 virou 06/01. Com a
    linha, cai no dia certo.
  - O E23d não precisa: o alvo dele, "Sem data", fica fora da faixa de rolagem.
  - **Vermelho do fim de semana, se o dia permitir:** antes de acrescentar, ache um
    fuso em que
    agora seja sábado ou domingo. `TZ=Pacific/Kiritimati date +%u` ou
    `TZ=Pacific/Pago_Pago date +%u` tem de dar 6 ou 7. Rode com esse fuso:
    `TZ=<fuso> npx playwright test -g "reagendar|calendário acessível"`. Com os
    helpers do passo 1, o app e o runner ficam no mesmo fuso.
    - O E12 falha por espera do elemento: no sábado, em hoje + 2; no domingo, já em
      hoje + 1.
    - O E23d só falha quando o fuso escolhido estiver no domingo (7).
  - **Se nenhum fuso estiver no fim de semana,** registre isso. O mecanismo já foi
    provado por execução em 11/12 (Contexto, item 2).
  - **Verde:** os dois passam no fuso escolhido e no padrão.
- [x] **Passo 4: datas fixas.**
  - **E42e** (3107): `'Tarde E2E {20 dez}'` passa a `'Tarde E2E {em 30 dias}'`.
    - **Vermelho do mecanismo:** antes, troque o `{20 dez}` por `{amanhã}`. Os
      dois prazos empatam, a ordem manual vence, e o teste falha na ordem
      "Cedo, Tarde, Sem prazo". Depois, ponha `{em 30 dias}` e fique verde.
  - **E59** (4572): `.first()` passa a `.last()`, com o comentário
    `// The last day of next month is never in this week (its first day can be).`
    - Não há vermelho possível antes de 28/12. A prova é o cálculo: o último dia do
      mês seguinte fica pelo menos 22 dias à frente.
  - **E21a** (2141-2142): as datas passam a `dayInAppZone(30)` e
    `dayInAppZone(31)`, com `due_datetime` em `${dayInAppZone(30)}T18:00:00.000Z`.
    O teste continua verde; o que muda é que o lembrete volta a cair no futuro.
- [x] **Passo 5: CI no fuso do app (C2).** Em 3 passos, logo abaixo de
  `shell: bash`:
  ```yaml
        shell: bash
        env:
          TZ: America/Sao_Paulo
  ```
  - no `ci.yml`, "E2E tests packaged app";
  - no `build.yml`, "E2E tests packaged app (Linux)" e "Performance test 10k tasks
    (Linux)".
- [x] **Passo 6: dia da semana nos textos.** Com a semana começando na segunda, o
  dia em que "amanhã" sai da semana é o domingo:
  - `e2e/a11y.spec.ts:128`: "On a Saturday" → "On a Sunday";
  - `CHANGELOG.md:314`: "(num sábado, não cai)" → "(num domingo, não cai)";
  - `docs/PLANO.md:2167`: "07/12 (domingo)" → "07/12 (segunda-feira)", e "num sábado
    não cai" → "num domingo não cai". A bateria falhou na segunda, quando "amanhã"
    estava na semana mostrada, e passou no domingo, 06/12.
- [x] **Passo 7: suíte inteira.** Esperado: 4.015, **134 E2E** (nenhum teste
  novo) e desempenho verdes, em qualquer dia da semana.
- [x] **Passo 8: docs e commit** com os arquivos pelo nome.
  - Em `docs/DESENVOLVIMENTO.md`, na convenção de E2E: "Datas e horas:
    `todayInAppZone()` e `dayInAppZone()`, ou lidas na página; nunca `new Date()` do
    processo do Playwright."
  - No CHANGELOG, na seção `[0.22.0]`, depois do E99:
  ```markdown
  ### Testes de interface independentes da data (E100)

  - Os testes usam a data e a hora do app, e não as da máquina que roda os testes.
    Antes, alguns falhavam em fins de semana, em certas datas e no CI, que roda
    em outro fuso.
  ```

**Provas adicionais do E100 (11/12/2026).** O relógio do Playwright foi fixado
temporariamente só na página do app empacotado, com perfis de teste. Em 27/12
(domingo), o E23d perdeu a célula de hoje ao passar para a semana seguinte.
Em 31/12, o E23f/g procurou o título de amanhã sem o ano. Em 28/12, o E59
também ignorou o ano no título de 17/01/2027 e, corrigido o título, ainda
selecionou um dia da mesma semana com `.first()`. Os três passaram com o mês
no E23d, o ano opcional nos seletores e `.last()` no E59. O E40 e o E23f/g
agora criam a atrasada para ontem, em vez de depender de uma data fixa no passado.
Os relógios simulados foram retirados.

A revisão também apontou que o teste do E23d aceitava a seta para a esquerda,
o E42e aceitava a segunda tarefa sem prazo e o smoke em inglês aceitava a
tarefa de hoje criada para amanhã. Os três passaram com os dados errados.
As novas verificações do foco de amanhã, dos dois grupos de prazo e do grupo
de hoje falharam nas três contraprovas e passaram com os dados certos.

**Redes que mudam:** E99, E12, E23d, E42e, E59, E21a, o smoke em inglês, o comentário
do axe e os 8 cálculos de "hoje". A contagem de E2E continua 134.

### E100b — Arrastar tarefa com hora na semana muda o dia

**Objetivo:** soltar uma tarefa com hora na coluna de horas de outro dia muda o
dia e mantém a hora, como já acontece nas células de dia. Corrige a regressão
do E99 antes de a v0.22.0 sair (C7).

**Arquivos:** `src/renderer/src/components/CalendarView.tsx`, o CSS dele,
`e2e/app.spec.ts`, `CHANGELOG.md`, `docs/release-notes-v0.22.0.md` e
`docs/PLANO.md`.

- [x] **Passo 1: E2E novo, VERMELHO primeiro.** O teste
  `'calendário em semana: arrastar tarefa com hora para outro dia mantém a hora (E100b)'`:
  1. crie a tarefa pelo Q, com `Semana E2E hoje às 10h for 60min`, como o E43
     (`e2e/app.spec.ts:3305-3310`). A hora é a do app, em qualquer fuso;
  2. abra Em breve e escolha Calendário, que abre na semana;
  3. o alvo é `dayInAppZone(1)`. Se hoje for domingo no fuso do app, é
     `dayInAppZone(-1)`, porque a semana termina no domingo;
  4. `scrollIntoViewIfNeeded()` no bloco e arraste com `page.mouse`, mantendo o `y`,
     até a coluna `[data-hour-day="<alvo>"]`. Não use o `dragTo`: ele mira o centro
     da coluna, que pode estar fora da janela;
  5. o bloco está na coluna do alvo, e a distância entre o topo dele e o topo da
     coluna é 680 ± 2 px (10 × 68), ou seja, a hora continua 10:00;
  6. arraste de novo e solte sobre o título da visão, acima da grade: o dia não muda.
  - **Vermelho:** o bloco continua na coluna de hoje, como a sonda mostrou em 11/12.
  - **Por que discrimina:** o alvo não é o dia de hoje, a posição prova a hora, e o
    item 6 prova que só a grade visível é alvo.
- [x] **Passo 2: implementação.**
  - No `TimeGrid`, cada coluna vira o componente `HourColumn`, com
    `useDroppable({ id: 'hour-day:' + dayKey, data: { dayKey } })`. Com `isOver`, ela
    ganha o realce das células (`styles.dayOver`).
  - O manipulador de `:233-250` não muda: ele já lê `event.over?.data.current?.dayKey`
    e chama `updateTask({ id, dueDate })`, que mantém a hora.
  - **Só a grade visível é alvo.** A coluna tem 1.632 px, e o dnd-kit usa o
    retângulo inteiro dela, mesmo a parte escondida pela rolagem. Passe ao
    `DndContext` (`:231`):
    ```ts
    /** The hour columns are taller than the visible grid: outside it, a drop is not on them. */
    const calendarCollision: CollisionDetection = (args) => {
      const grid = document.querySelector('[data-time-grid]')?.getBoundingClientRect()
      const y = args.pointerCoordinates?.y
      const inGrid = grid !== undefined && y !== undefined && y >= grid.top && y <= grid.bottom
      return rectIntersection({
        ...args,
        droppableContainers: args.droppableContainers.filter((item) => inGrid || !String(item.id).startsWith('hour-day:'))
      })
    }
    ```
    No mês não há grade, e nada muda.
  - **Ajuste comprovado na execução (11/12, C7).** Só limitar a altura
    permitia que a coluna de domingo ganhasse a colisão mesmo com o ponteiro
    3 px dentro da barra "Sem data". A tarefa de 12/12 foi para 13/12.
    O filtro também confere os limites horizontais da grade. A tarefa passou
    para "Sem data" nas três repetições e no domingo simulado. A classe
    `dayOver` já dava o realce completo, sem regra de CSS nova.
  - O clique numa hora vazia (`openQuickAdd`) e o arrasto da borda de duração (E43)
    continuam iguais.
  - No comentário de `CalendarView.tsx:406`, "seen on a Sunday" → "seen on a Monday".
- [x] **Passo 3: verde,** e os E2E do E43, do E12, do E23d e do axe do calendário
  também.
- [x] **Passo 4: suíte inteira.** Esperado: 4.015 e **135 E2E**.
- [x] **Passo 5: commit.**
  - No CHANGELOG, em `[0.22.0]`: "### Arrastar tarefa com hora na semana (E100b)",
    com "Soltar uma tarefa com hora na coluna de outro dia muda o dia e mantém a
    hora."
  - Nas notas da release, a mesma frase.

### R22 — Publicação da v0.22.0 (autorizada)

- [x] **Passo 0 (portão):** U3, "Vale a autorização já dada".
- [x] **Passo 1: data (C9).**
  - No `CHANGELOG.md`, `## [0.22.0] — 2026-12-09` passa a ter a data de hoje no
    fuso de São Paulo (AAAA-MM-DD).
  - No `docs/MILESTONES.md`:
    - a linha da v0.22.0 no "Status geral" passa a "Calendário em semana", o nome da
      seção (`:384`);
    - a seção ganha "- [x] Testes de interface independentes da data (E100)" e
      "- [x] Arrastar tarefa com hora na semana (E100b)";
    - a linha "Próximas (autorizadas, uma versão por item)" (`:392`) passa a
      "Próximas (autorizadas): v0.23.0, com a Adição rápida e o fuso; v0.24.0, com o
      quadro, os atalhos, os menus e o teste de etiqueta (C3)".
  - Na matriz manual, a linha da v0.22.0 ganha "arrastar uma tarefa com hora para
    outro dia na semana".
  - Commit `chore: data de publicação da v0.22.0`.
- [x] **Passo 2: enviar e esperar o CI.**
  - Faça a conferência de privacidade (Restrições globais) e
    `git push origin release/v0.22.0`.
  - Inclua o E100 e o E100b no corpo do PR:
    `gh api -X PATCH repos/PedroHenriquePdR/reado/pulls/24 -F body=@<arquivo>`.
  - Espere `gh pr view 24 --json headRefOid --jq .headRefOid` ser igual a
    `git rev-parse HEAD`. Antes disso, `gh pr checks 24` ainda pode mostrar os
    checks antigos.
  - Consulte `gh pr checks 24` a cada 60 s, em chamadas curtas. Esperado: os 4
    checks com `pass` (linux e windows, push e PR). Prazo: 30 min.
  - **Parada:**
    - falha de infraestrutura (rede, apt, npm, runner) ou de um dos três
      intermitentes: `gh run rerun <id> --failed` uma vez;
    - outra falha, ou a segunda tentativa também falhou: PARE, diagnostique e relate
      ao mantenedor com a correção proposta.
- [x] **Passo 3: mesclar.**
  `gh pr merge 24 --merge --match-head-commit "$(git rev-parse HEAD)"`.
- [x] **Passo 4: tag.**
  - `git status --short` vazio: com o plano modificado, o git recusa a troca
    ("Your local changes to the following files would be overwritten by checkout").
    Por isso as caixas do R22 são marcadas só depois deste passo;
  - `git fetch origin && git switch main && git pull --ff-only`;
  - `git log -1 --format=%s` deve começar com "Merge pull request #24";
  - `git tag -a v0.22.0 -m "ReaDo v0.22.0" && git push origin v0.22.0`.
- [x] **Passo 5: esperar o Build da tag (C10).** Consulte a cada 60 s, em chamadas
  de menos de 9 min:
  ```bash
  gh run list --workflow build.yml --branch v0.22.0 --limit 1 --json databaseId,status,conclusion --jq '.[0] | "\(.databaseId) \(.status) \(.conclusion)"'
  ```
  até `completed success` (cerca de 9 min).
  - **Falha no macOS por binding opcional não baixado**
    (`docs/DESENVOLVIMENTO.md:128-129`): `gh run rerun <id> --failed` uma vez.
  - **Outra falha:** PARE e relate.
- [x] **Passo 6: publicar.**
  - `scripts/publish-release.sh 0.22.0 --dry-run` lista os 11 arquivos e o
    SHA256SUMS;
  - `scripts/publish-release.sh 0.22.0`, em segundo plano. A penúltima linha traz
    `draft=false pre=false assets=12`, e a última, "Copiado para
    docs/SHA256SUMS-v0.22.0.txt…".
- [x] **Passo 7: conferir.**
  - `D=$(mktemp -d) && gh release download v0.22.0 -D "$D" && (cd "$D" && sha256sum -c SHA256SUMS-v0.22.0.txt)`
    dá 11 linhas `OK`;
  - `cmp "$D/SHA256SUMS-v0.22.0.txt" docs/SHA256SUMS-v0.22.0.txt` não imprime nada;
  - apague `$D` e as duas pastas que o script deixa, uma do `--dry-run` e outra da
    publicação, com cerca de 1,4 GB cada (nesta máquina `/tmp` é memória):
    `ls -d "${TMPDIR:-/tmp}"/reado-release-0.22.0.*`, confira que são duas e apague-as
    com `rm -r`.

  O commit dos checksums é o passo 0 do E101, na branch nova.

### M1 — Dependabot: mesclar o #12 e fechar o #13 (autorizado, U7)

Sem commit nosso. Depois do R22, porque a `main` já tem as correções do E42e e do
E59, que derrubariam esses PRs.

- [x] **Passo 1: #12 (actions/setup-node 6→7).**
  - Anote o `headRefOid` atual (`gh pr view 12 --json headRefOid --jq .headRefOid`;
    em 11/12 era `556967a74a6b60fc94f851c3e824d92bcc45f4db`).
  - `gh pr comment 12 --body "@dependabot rebase"` e espere, por até 15 min, o
    `headRefOid` mudar. Se não mudar, comente `@dependabot recreate` uma vez. Se ainda
    não mudar, relate e siga para o passo 2.
  - Espere os **2** checks com `pass` (linux e windows; o CI de `push` só roda em
    `release/**`).
  - Prove o macOS antes de mesclar, porque o CI do PR não o roda:
    `R=$(gh pr view 12 --json headRefName --jq .headRefName); gh workflow run build.yml --ref "$R"`
    e espere `completed success` com a consulta do R22 e `--branch "$R"`.
  - `gh pr merge 12 --merge --match-head-commit "<headRefOid completo>"` e confira o
    Build da `main` (`gh run list --workflow build.yml --branch main --limit 1`).
  - **Parada:**
    - CI ou Build vermelho por outro motivo: não mescle e relate;
    - Build da `main` vermelho por causa do setup-node: não reverta por conta
      própria. PARE e relate antes de abrir a v0.23.0.
- [x] **Passo 2: #13 (@babel/parser 7→8), C11.**
  - `gh pr close 13`, e `gh pr view 13 --json state` deve dar `CLOSED`.
  - Não comente `@dependabot ignore`: a regra permanente é decisão do mantenedor.
- Se o #12 ou o #13 já não estiver aberto (o Dependabot roda às segundas, 08:00, e
  pode trocá-lo por outro PR), não mexa no substituto: relate.

### M2 — Apagar branches e pacotes antigos (autorizado, U7)

- [x] **Passo 1: as 16 branches do GitHub,** de `release/v0.6.0` a
  `release/v0.21.0`. A `release/v0.22.0` fica.
  ```bash
  git fetch origin --prune
  for v in 0.6.0 0.7.0 0.8.0 0.9.0 0.10.0 0.11.0 0.12.0 0.13.0 0.14.0 0.15.0 0.16.0 0.17.0 0.18.0 0.19.0 0.20.0 0.21.0; do
    if git merge-base --is-ancestor "origin/release/v$v" origin/main; then git push origin --delete "release/v$v"; else echo "NÃO mesclada: v$v"; fi
  done
  ```
  - As branches **locais** ficam: o U7 fala das do GitHub.
  - **Parada:** se alguma não estiver mesclada, não a apague e relate. Se precisar
    rodar o laço de novo, uma branch que você já apagou sai como "NÃO mesclada",
    porque a referência local some: confira antes com
    `git ls-remote --heads origin 'release/*'`.
  - Verificação: esse `ls-remote` mostra só a `release/v0.22.0` e as novas.
- [x] **Passo 2: os pacotes locais,** só os arquivos das versões 0.5.0 a 0.20.0:
  ```bash
  ls -1 release/ | grep -E '^ReaDo-0\.(5|6|7|8|9|1[0-9]|20)\.0[-.]'
  ```
  - Confira a lista: são **32 arquivos**, o `.AppImage` e o `.deb` de 16 versões.
    Depois apague exatamente esses arquivos com `rm`, sem `-r` e sem curinga solto.
    As 16 versões continuam publicadas no GitHub.
  - Ficam o `linux-unpacked`, que o E2E usa, a 0.21.0 e a 0.22.0.
  - Verificação: `du -sh release/` antes e depois.

### E101 — Personalizar a Adição rápida (item 2) — branch `release/v0.23.0`

**Objetivo:** o usuário escolhe quais ações aparecem na barra do diálogo
"Adicionar tarefa" (Q) e em que ordem. O "+" continua com todas e ganha
"Personalizar" no fim, que abre Configurações → Adição rápida, como no original.

**Arquivos:**
- criar `src/shared/quick-add-actions.ts` e `src/shared/quick-add-actions.test.ts`;
- modificar:
  - `src/shared/types.ts:190-298`, `src/main/db/settings.ts:82-142` e
    `src/main/ipc/validation.ts`, perto da linha 466;
  - `QuickAddDialog.tsx:107-205` e `PreferencesDialog.tsx:36-90` e perto da 365,
    com os CSS deles;
  - os dois catálogos;
  - `e2e/app.spec.ts`, `e2e/a11y.spec.ts`, `src/main/db/general-prefs.db.test.ts` e
    `src/main/db/backup.db.test.ts`.

**Interfaces:** consome `openPreferences`, `appendToken` e `dueChangeText`; produz
os nomes do E101 na tabela.

- [x] **Passo 0: abrir a release.**
  - `git fetch origin && git switch main && git pull --ff-only` (com o M1, a `main`
    já tem o #12);
  - `git switch -c release/v0.23.0`;
  - no `docs/MILESTONES.md`, a v0.22.0 passa a "✅ Publicada em DD/MM/2026", na linha
    e na seção;
  - no `docs/PLANO.md`, a linha da release no Progresso, com os checksums
    conferidos (11 de 11), e uma linha com o M1 e o M2: o que foi mesclado, fechado e
    apagado, com os números;
  - neste plano, as caixas do R22, do M1 e do M2;
  - `git add docs/SHA256SUMS-v0.22.0.txt docs/MILESTONES.md docs/PLANO.md docs/PLANO-CONTINUACAO.md`
    e o commit `docs: publish v0.22.0 checksums`, com o corpo "The published assets of
    v0.22.0 checked with sha256sum -c: 11 of 11 OK, and this file is identical to
    the one in the release.";
  - a conferência de privacidade, `git push -u origin release/v0.23.0` e
    `gh pr create --base main --head release/v0.23.0 --title "Release v0.23.0" --body-file <arquivo>`.
    O corpo lista o E101 e o E102 e termina com a linha de atribuição.
- [x] **Passo 1: medir no original** (só leitura). Nada de arrastar, ligar ou
  desligar opções, nem confirmar. Passo com espaço ou colchete vai entre aspas
  simples (`'click:Adição rápida'`).
  - **a. Diálogo Q vazio:** `wait1500 q wait1500 labels dump:[role="dialog"] Escape`.
    Registre se há uma barra de botões ou se ela é a própria linha de chips; a
    posição; e os botões, com tamanho, ícone e texto.
  - **b. Menu do "+":** pelo rótulo achado no `labels`, `aria:<rótulo>` e
    `dump:[role="menu"]`. Registre a ordem e se as ações da barra também aparecem.
  - **c. Configurações → Adição rápida:**
    `o s wait2000 click:Adição rápida wait1500 dump:<seletor do painel>`. Registre
    a posição da seção, os títulos das listas, como se move e reordena uma ação, se
    há "Restaurar padrão" e as medidas das linhas.
  - **d. Padrão de fábrica:** no bundle, pelo REA, procure a lista padrão de ações.
    Anote só os ids e a ordem.
  - **e. Editor das listas** no original: tem o "+"? Só registre (C4). A janela do
    atalho global do original não existe no Linux (`docs/PLANO.md:2115`): não tente
    medir.
  - **f. Limpeza:** `pkill` e apagar `perfil/` e `saida/`.
  - **Parada** (vale para a, b e c): se um deles não for possível, PARE e pergunte.
    Se o d não achar a lista, vale o padrão do C4. Se a medição contrariar o C4, siga
    a medição e registre.

**Medição do E101 (12/12, C4).** Em 1440 × 900, o original mostrou o Q vazio
com 580 × 66, o "+" de 28 × 28 (ícone de 16), campo a 16/23 e dois controles
de 32. Com um título, 580 × 97, o "+" e os atalhos na linha abaixo do campo,
na mesma altura dos controles. Atalhos com altura 26, raio 8, ícones de 16,
texto 13/20 e 6 de cada lado. A linha tinha destino de 81 e data de 62 mais
22 para desfazer. Antes, o ReaDo media 580 × 64 e 580 × 108, com o "+" ao lado
do título nos dois casos e só a prévia na segunda linha.

- **Tipografia e data.** O Chromium do original usou Noto Sans a 16/23
  no título e 13/20 nos atalhos, com espaçamento de −0,15 px nestes.
  Na Entrada, o texto "Hoje" ocupa o lugar de "Data", com a cor da data
  e o × de 22 × 26 à direita. A fonte dos itens das listas é 14/21,
  também com −0,15 px. O E101 adota a ordem de fontes da plataforma
  conferida pelo protocolo do Chromium, sem trazer arquivos de fonte.
- **Menu.** Largura 282 e linhas de 32 nos dois apps. No original os atalhos
  continuam no menu. Descrição, as sete ações locais e Personalizar no fim
  resultam em nove itens no ReaDo, antes oito.
- **Configurações.** Seção após Barra lateral. Duas listas de 300, separadas
  por 16, com linhas de 298 × 32, intervalo de 1, botões e ícones de 24,
  texto 14/21, títulos em negrito. Há arrasto e botões para mover, sem
  restaurar padrão. Projeto fica na barra e pode mudar de posição. A ação
  de remover estava desabilitada. A leitura de uma barra gravada sem Projeto
  ou vazia mantém os dados, conforme a interface fixada.
- **Padrão.** O MCP REA identificou 66 scripts do pacote web conferidos em
  memória. Na ordem de fábrica, os ids locais visíveis são `project`, `date`,
  `priority`, `attachment`. Na tela observada só os dois primeiros estavam na
  barra entre os locais. Pelo C4 vale o padrão de fábrica. O E2E usa Lembretes
  (gatilho `!`) e digita um título antes de verificar os botões, pois o Q
  vazio é compacto. A barra no editor das listas vai para a Fila proposta.
- **ReaDo depois.** Q vazio em (430, 117) com 580 × 66 e preenchido com
  580 × 97. Campo de 546 × 23, destino em (480, 168) com 81 × 26, data em
  (567, 168) com 62 × 26 e botão de desfazer de 22 × 26. Menu com 282 e
  itens de 268 × 32. Fonte efetiva Noto Sans, com a mesma ordem de fontes
  do original. Em Configurações, título em (426, 77) a 16/23 e peso 600,
  dica em (426, 129) e lista em (426, 195) com linhas de 298 × 32. As
  medidas coincidiram com o original. Também houve conferência no tema
  escuro e com as sete ações em janela de 480 px, sem rolagem horizontal.
- **Teclado.** Subir e Descer reordenam os itens da Barra. Mais ações
  sempre segue a ordem do catálogo, conforme a interface fixada, e tem
  o botão para mover cada item para a Barra. Durante o arrasto, uma camada
  temporária deixa Esc chegar ao sensor sem fechar as Configurações.
- **Privacidade.** Sem confirmar ações, mudar preferências ou arrastar no
  original. Cópias, fotos e dumps apagados após a leitura.

- [x] **Passo 2: unidade, VERMELHO primeiro.** Em
  `src/shared/quick-add-actions.test.ts`, 5 casos:
  ```ts
  it('mantém a ordem válida', …)          // ['date', 'project'] → ['date', 'project']
  it('descarta desconhecidos e repetidos', …) // ['project', 'x', 'project', 'labels'] → ['project', 'labels']
  it('valor inválido dá o padrão', …)     // 'lixo' e undefined → DEFAULT_QUICK_ADD_BAR
  it('aceita a barra vazia', …)           // [] → []
  it('mais ações: o resto, na ordem do catálogo', …) // more(['date']) → ['project', 'attachment', 'priority', 'reminders', 'labels', 'deadline']
  ```
  - **Vermelho:** crie o módulo com as assinaturas fixadas e o comportamento de
    hoje, sem barra: `normalizeQuickAddBar` devolve `[]` e `moreQuickAddActions`
    devolve `[...QUICK_ADD_ACTIONS]`. `npx vitest run src/shared/quick-add-actions.test.ts`
    deve falhar em 4 dos 5 casos (a barra vazia passa por coincidência).
- [x] **Passo 3: setting.** Siga o caminho do `extraControls`:
  - em `types.ts`: o campo e o padrão;
  - em `settings.ts`: `const quickAddBar = parseValue<unknown>(map.get('quickAddBar') ?? 'null', null)`
    e, no retorno, `quickAddBar: normalizeQuickAddBar(quickAddBar)`. A chave ausente é
    `'null'`, e não `'[]'` como no `sidebarHidden` (`:80`);
  - em `validation.ts`: `z.array(z.enum([...QUICK_ADD_ACTIONS])).max(7).optional()`;
  - fora de `MACHINE_LOCAL_SETTINGS`.

  Testes:
  - em `general-prefs.db.test.ts`, 2 casos: gravar e ler `['labels', 'date']`; um
    banco sem a chave dá o padrão;
  - em `backup.db.test.ts`, 1 caso: um backup com `quickAddBar` restaura a escolha,
    e um sem a chave dá o padrão.
- [x] **Passo 4: interface.**
  - **Lista única:** o `plusItems` passa a ser montado a partir de
    `QUICK_ADD_ACTIONS`, e a barra e o menu o usam.
  - **Barra:** botões na ordem de `settings.quickAddBar`, com o nome acessível
    igual ao rótulo da ação ("Projeto", "Data"…). Nenhum contém "Adicionar tarefa".
    Posição e medidas do passo 1a.
  - **Menu "+":** "Descrição", as 7 ações (todas, C4), um divisor e
    "Personalizar", que chama `openPreferences('quickAdd')`, e ela já fecha o diálogo
    (`appStore.ts:859-867`). Com texto ou descrição preenchidos, pergunte antes, com o
    mesmo aviso de descartar do × (`QuickAddDialog.tsx:249-260`).
  - **Seção Adição rápida:** as listas "Barra" e "Mais ações". Cada item tem
    "Mover para a barra" ou "Mover para mais ações", "Subir" e "Descer", todos por
    teclado e com o nome da ação no nome acessível. Se o original permitir
    arrastar, acrescente o arrasto com o dnd-kit, sem tirar os botões. Inclua
    "Restaurar padrão", se o original tiver.
  - Corrija a nota do E50 (`docs/PLANO.md:1875`): a seção é local, não "da nuvem".
- [x] **Passo 5: E2E novo.** O teste
  `'adição rápida personalizada: mover uma ação para a barra e vê-la no Q (E101)'`:
  1. `openPreferences(page, 'Adição rápida')`, mover "Prioridade" para a barra e
     fechar. Se "Prioridade" já estiver no padrão medido, use a primeira ação de
     `moreQuickAddActions(DEFAULT_QUICK_ADD_BAR)` e o gatilho dela;
  2. `q`: o botão "Prioridade" está na barra;
  3. clicar nele: o campo termina em `!!`;
  4. limpar o campo e clicar em "Personalizar", no "+": abre a seção;
  5. `Escape`.
  - **Por que discrimina:** antes do E101 não existem a seção nem o botão.
- [x] **Passo 6: redes que mudam.**
  - **E85** (`e2e/app.spec.ts:5174-5176`): a lista passa de 8 para 9 itens,
    `[/^Descrição/, 'Projeto', 'Data', 'Anexo', /^Prioridade/, /^Lembretes/, /^Etiquetas/, /^Prazo/, 'Personalizar']`.
    Se o passo 1b mostrar outra regra, recalcule e registre.
  - **Axe:** "Adição rápida" entra na lista de `e2e/a11y.spec.ts:178`, na posição da
    navegação, e `'preferências: Adição rápida': []` no mapa.
  - **Smoke em inglês** (`e2e/app.spec.ts:4295`): `'Quick Add'` entra na lista de
    seções, na posição da navegação.
  - **`docs/PLANO.md`:** no backlog (`:1052`), "(feito no E101)"; na lista de settings
    sem migração (`:104`), `quickAddBar` (E101, portável).
  - **Suíte inteira:** trate cada violação do modo estrito, por exemplo dois botões
    "Data", e liste os testes alterados no Progresso.
- [x] **Passo 7: suíte inteira.** Esperado: 4.015 + 8 × 5 = **4.055**, **136 E2E**
  e desempenho verdes. Se a conta diferir, registre o motivo.
- [x] **Passo 8: commit.** No CHANGELOG, em "Não publicado", "### Personalizar a
  Adição rápida, como no Todoist (E101)".

### E102 — Fuso horário nas Configurações, só leitura (item 3, U1)

**Objetivo:** a linha "Fuso horário" é o primeiro item de "Data & Hora", com o
fuso do sistema, sem poder trocar.

**Arquivos:** `src/shared/date.ts`, `src/shared/date.test.ts` (novo),
`PreferencesDialog.tsx:46-59` e `:415-416`, os catálogos, `e2e/app.spec.ts` e
`docs/PLANO.md`.

- [x] **Passo 1: medir no original** (só leitura): Configurações → Geral → "Data &
  Hora". Registre a posição da linha, o tipo de controle e o **formato** do valor,
  por exemplo "(GMT−03:00) São Paulo" ou "America/Sao_Paulo". Rode a Limpeza do
  README: as fotos e o dump mostram o fuso da conta.
  - O formato medido fixa a saída de `timeZoneLabel`. **Se não der para medir:**
    `<IANA> (UTC±hh:mm)`, por exemplo `America/Sao_Paulo (UTC−03:00)`, com o sinal
    de menos tipográfico (U+2212).
  - **Deslocamento:** `formatToParts` em `en-US` com `timeZoneName: 'longOffset'`, sem
    o "GMT" e com o hífen trocado por U+2212. "GMT" sozinho vale `+00:00`: o texto de
    UTC muda com a versão do ICU.
  - **Cidade,** se o formato medido a tiver: o último trecho do nome IANA, com `_`
    trocado por espaço ("Sao Paulo", "Tokyo"), sem tabela de traduções.

**Medição do E102 (12/12, C5 e U8).** O MCP REA e a sonda confirmaram
um combobox em primeiro lugar em Data & Hora, antes do formato da hora.
Em 1440 × 900, rótulo a 14/21, peso 700, valor 14/21, peso 400, ambos
em Noto Sans com espaçamento de −0,15 px. Campo em (426, 370) de 400 × 32,
raio 6 e borda de 1. Antes do E102, o ReaDo começava pelo formato da hora,
em (426, 359) com 360 × 32. A comparação inclui o CSS da seção Geral.

- **Formato.** Na lista aberta sem escolher nada, Tóquio aparecia como
  `(GMT+0900) Tokyo` e Calcutá como `(GMT+0530) Kolkata`. Por isso, o
  campo usa quatro dígitos sem os dois-pontos e o sinal de menos ASCII.
  O título do controle preserva o IANA e o deslocamento com dois-pontos
  e U+2212, por exemplo `Asia/Tokyo (UTC+09:00)`. A cidade vem do último
  componente IANA, sem copiar a tabela de cidades agrupadas do original.
- **ReaDo depois.** O controle mediu 400 × 32 em (426, 370), com a fonte
  e o raio do original. O próximo, Formato da hora, ficou em (426, 445).
  A dica coube ao lado do fuso e passou para baixo na janela de 680 px,
  sem rolagem horizontal.
- **Somente leitura.** Pelo U1, o ReaDo desabilita o seletor e associa
  a dica à linha. A mudança não grava preferências nem altera o cálculo
  de datas. Dados das sondas e cópias de perfil apagados após a leitura.

- [x] **Passo 2: unidade, VERMELHO primeiro.** Em `src/shared/date.test.ts`, 5
  casos com o instante e o fuso explícitos:
  - São Paulo em 2026-12-11T12:00Z → −03:00;
  - Asia/Kolkata → +05:30;
  - America/New_York em 2026-07-01 → −04:00, e em 2026-01-15 → −05:00;
  - UTC → +00:00.

  **Vermelho:** um stub que devolve `''` falha nos 5.
- [x] **Passo 3: interface.** Antes do formato da hora, uma linha `styles.row` com:
  - "Fuso horário";
  - `<select className={styles.select} disabled>` com uma única opção,
    `timeZoneLabel(localTimeZone(), new Date())`;
  - a dica, ligada por `aria-describedby`.

  `preferences.general.timeZone` entra nas `keywords` da seção `general`.
- [x] **Passo 4: E2E novo.** O teste
  `'configurações: fuso horário do sistema, só leitura, como no original (E102)'`
  abre o app com `launchApp(undefined, { env: { TZ: 'Asia/Tokyo' } })`, abre
  `openPreferences(page, 'Geral')` e confere que
  `getByRole('combobox', { name: 'Fuso horário' })` está desabilitado e mostra
  `Tokyo` e `+09:00`, no formato medido.
  - **Por que discrimina:** antes, a linha não existe; e um valor fixo
    ("America/Sao_Paulo") falharia com Tóquio.
- [x] **Passo 5: docs.** No backlog do PLANO (linha 1056), "Fuso fixo efetivo"
  ganha a nota "(diferente do item 3, feito no E102 como linha só leitura, U1)".
- [x] **Passo 6: suíte inteira.** Esperado: **4.080** de unidade (+ 5 × 5),
  **137 E2E** e desempenho verdes. Depois, **commit**. No CHANGELOG, "### Fuso
  horário nas Configurações (E102)".

### R23 — Publicação da v0.23.0 (autorizada)

- [x] **Passo 0 (portão):** U3.
- [x] **Passo 1: preparo,** no commit `chore: preparo da release v0.23.0`:
  - `npm version 0.23.0 --no-git-tag-version`;
  - no CHANGELOG, "Não publicado" vira `## [0.23.0] — AAAA-MM-DD` (C9), com uma
    seção "## [Não publicado]" vazia acima;
  - `docs/release-notes-v0.23.0.md`, no modelo da v0.22.0, terminando com
    `## Checksums SHA-256` e a linha "Preenchidos com os artefatos do CI da tag
    `v0.23.0`.";
  - no `README.md`: troque a versão nos links de download (linhas 13 e 27 a 38);
    acrescente, sem apagar a antiga, a linha "[Notas da v0.23.0](docs/release-notes-v0.23.0.md)"
    na lista de documentação (`:202`); e inclua a v0.23.0 nas versões ainda sem teste
    manual (`:227`);
  - no `docs/MILESTONES.md`, a linha e a seção "v0.23.0 — Adição rápida e fuso 🚧";
  - no `docs/manual-test-matrix.md`, a linha da v0.23.0, "⏳ não testado";
  - `npm run screenshots` na tela virtual, porque o diálogo Q mudou;
  - bateria completa antes do commit.
- [x] **Passos 2 a 7:** os do R22, com 0.23.0 e o PR da v0.23.0. No passo 4, o
  merge é "Merge pull request #<PR da v0.23.0>".

### E103 — Arrastar no quadro como no Todoist (item 4, parte 1) — branch `release/v0.24.0`

**Medição e execução (12/12, U5, U8 e C6).** A leitura do CSS veio primeiro.
O MCP REA e a sonda mostraram que um projeto já estava em Painel, mesmo sem
contagem em "Mostrar". O seletor e as fotos confirmaram o mesmo estado antes e
depois. Não houve troca nem arrasto no original. Em nova medição, confira o
seletor antes de usar U5. A coluna mede 286 px e o cartão 260 px, com 10 px de
espaço entre cartões. O cabeçalho mediu 56 px, o título da coluna 14/22 em
negrito e o do cartão 14/19 em Noto Sans, a 39 px da borda. O raio mediu 12 px.
A rotação de 2° e a sombra vêm das regras de estilo. As cores do arrasto nos
dois temas ficam no CSS global. Para o E105, o menu do cartão tinha as duas
ações de adicionar e "Concluir tarefa recorrente".

No ReaDo, o E34a solta na parte livre e exige o fim da coluna, inclusive no
banco para a seção das subtarefas. O E34b só exige a mudança de coluna.
Durante a prova de teclado, uma seta para a direita moveu a coluna apenas
11 px até um cartão dela mesma, e Enter ao soltar um cartão abriu os detalhes.
As setas de uma coluna agora consideram só colunas. Durante o arrasto, o
sensor recebe Enter. Os dois manipuladores que gravam a mudança seguem iguais.

**Objetivo:**
- nenhum cartão some do quadro fora de projeto: páginas de 50 com "Mostrar mais";
- o cartão arrastado aparece numa sobreposição, sem ser recortado pela coluna;
- a coluna de destino fica marcada, também nas colunas de seção;
- soltar no lugar de outro cartão e reordenar colunas ganham teste. Os dois já
  funcionam e não tinham rede.

**O que soltar grava não muda** (C6).

**Arquivos:** `GroupBoardView.tsx`, `BoardView.tsx`, `BoardView.module.css`,
`e2e/app.spec.ts` e os catálogos, se surgir um texto novo.

- [x] **Passo 0: abrir a release,** como o passo 0 do E101, com 0.23.0 e
  `release/v0.24.0`. O PR lista E103 a E107.
- [x] **Passo 1: medir.**
  - **No original** (U5), pela seção "Trocar a visualização" do README das sondas.
    No Todoist em português, o layout se chama **"Painel"**:
    1. leia primeiro o CSS, sem trocar nada: `css:drag` e `css:board`;
    2. se faltar medida, troque para Painel um projeto que já esteja em Lista. Meça o
       cartão e a coluna e, com `rclick:` num cartão, o menu, para o E105;
    3. volte para Lista e confira na foto;
    4. não arraste nada.
    - **Parada:** se o projeto não voltar para Lista em 2 tentativas, PARE e avise o
      mantenedor na hora.
  - **No ReaDo:** `grep -n "E34a\|E34b" e2e/app.spec.ts` e anote o que cada teste
    afirma sobre onde o cartão cai.
- [x] **Passo 2: E2E novos.**
  - **"Mostrar mais", VERMELHO primeiro:** 101 tarefas para hoje e Hoje em Painel
    (`setLayout(page, 'Painel')`). A coluna mostra 50 cartões e "Mostrar mais";
    depois de dois cliques, 101. Hoje são 100 cartões, sem o botão.
  - **Posição e realce:** num projeto em Painel com A (A1, A2) e B (B1, B2, B3):
    1. arraste A1 com `page.mouse`, em passos, até a parte livre de B. Com o botão
       ainda apertado, a coluna B tem a classe `/columnDragOver/`. **VERMELHO:** nas
       colunas de seção, hoje o realce não acende;
    2. siga até B2 e solte. Em B, a ordem é B1, A1, B2, B3. É **rede:** nasce verde
       desde o E34b. Para provar que ela discrimina, comente temporariamente o bloco
       `if (!overColumnId)` (`BoardView.tsx:230-239`): A1 vai para o fim.
  - **Colunas:** reordene uma coluna pela alça, com o mouse e com `Shift+Espaço`,
    setas e `Enter`. É rede: se nascer verde, registre.
- [x] **Passo 3: implementação.**
  - **`GroupBoardView`:** `CARD_PAGE = 50` com "Mostrar mais", como em
    `BoardView.tsx:52` e `:375-379`. Remova `CARD_LIMIT`. Soltar continua aplicando
    só o valor da coluna (`groupDropChange`), **sem** `tasks.move` com ordem: isso
    embaralharia a ordem dos projetos (E17c).
  - **`BoardView`:** um alvo só por coluna, para o realce acender nas colunas de
    seção. O `handleDragEnd` não muda.
  - **Sobreposição, nos dois quadros:** extraia o visual do `BoardCard` para o
    `BoardCardView`, sem `useSortable` nem menu, e use-o no cartão e no
    `DragOverlay` (`dropAnimation={null}`, `aria-hidden`), só quando o item ativo é um
    cartão (id sem o prefixo `column:`). Não renderize o próprio `BoardCard` ali: o
    `useSortable` dele registra o mesmo id de novo e, ao sair, tira o cartão original
    do dnd-kit.
  - Mantenha o arrasto por teclado e os anúncios (`dndA11y`).
- [x] **Passo 4: verde** dos 3 testes.
- [x] **Passo 5: redes e suíte inteira.** O E34a não muda: ele solta na parte livre
  da coluna. Esperado: 4.080, **140 E2E** e desempenho verdes.
- [x] **Passo 6: commit.** No CHANGELOG, "### Arrastar no quadro como no Todoist
  (E103)".

### E104 — Atalhos que faltavam (item 4, parte 2)

**Medição e revisão do E104, 12/12.** A cópia do perfil, a sonda e o MCP REA
confirmaram as dicas do perfil e do projeto. Na ajuda de 480 × 836 px, a 1440 × 900,
o título do original usa Noto Sans 16/23, peso 600, e as teclas, 12/16. Ajustes de
dimensão e fonte pela U8, sem trazer ações de conta. A ordem das teclas na dica
de copiar o link do projeto é ⇧ Ctrl C. Saídas descartadas.

A revisão ampliou o teste para a rolagem até Hoje, o projeto com 201 tarefas,
a subtarefa recolhida, o filtro que esconde a tarefa, a troca de idioma e o
projeto selecionado em Relatórios. Os erros reproduzidos exigiram alcançar a
página pedida, abrir os pais sem retirar filtros, descartar pedidos sem destino
e manter o projeto do relatório na visão ativa, sem criar um passo no histórico.
O primeiro bloqueio de atalhos repetidos impediu o menu de um projeto aberto
pela barra lateral a partir de Relatórios nos dois temas. O pedido com a
posição do menu precisa ser atendido já na montagem da visão.
Quando o botão do cabeçalho fechava esse menu, a posição lateral continuava
ativa e W mostrava "Adicionar projeto acima". O fechamento agora limpa também a
posição. O teste cobre a alternância.

**Objetivo:** as teclas do original que o ReaDo não tem, com destino que já
existe:
- `c` sem tarefa em foco abre os comentários do projeto ou da Entrada, as únicas
  visões que os têm (`MainView.tsx:985`). Nas outras, nada acontece;
- `Ctrl+Shift+C` sem tarefa em foco copia o link `reado://` da visão, com o aviso
  "Link copiado". Numa visão sem link, nada acontece;
- no Em breve em lista, `t` e `Alt+Shift+Y` voltam a hoje, e `Shift+→` e `Shift+←`
  andam pela semana. `Shift+←` para na semana atual, como o botão;
- `g a` abre os Relatórios, e a paleta diz "Ir para Relatórios";
- `Ctrl+Home` e `Ctrl+End` vão à primeira e à última tarefa;
- o menu do topo mostra as dicas "O depois S" (Configurações) e "G depois A"
  (Relatórios);
- a ajuda (`?`) lista também `Ctrl+P`, zoom e `Ctrl+F11`;
- "Ir para projeto", no menu da tarefa, põe o foco na tarefa (`revealTask`), como o
  `Shift+G`.

`o t`, `o h`, `o n` e `o u` ficam na Fila proposta: abrem temas, ajuda,
notificações e o menu do usuário (`docs/ESTUDO-TODOIST.md:449`).

**Arquivos:** `commands.ts:58-152`, `commandActions.ts:131-150`,
`src/renderer/src/lib/commands.test.ts`, `useKeyboardShortcuts.ts:29-36`,
`src/renderer/src/store/appStore.ts:255-269` e `:398-411`, `MainView.tsx:724-761`,
`UpcomingWeekBar.tsx`, `Sidebar.tsx:962-988`, `KeyboardShortcutsDialog.tsx:83-93`,
`TaskMenu.tsx:160-165`, os catálogos, `docs/PLANO.md` e `e2e/app.spec.ts`.

- [x] **Passo 1: medir no original** (só abrir): as dicas do menu do perfil e do
  projeto. No fim, a Limpeza do README.
- [x] **Passo 2: unidade, VERMELHO primeiro.** Em `commands.test.ts`, 4 casos:
  - `viewComments` e `copyViewLink` existem no escopo `view`;
  - `goActivity` tem `g a`;
  - `firstTask` e `lastTask` aceitam `Ctrl+Home` e `Ctrl+End`;
  - `calendarToday` aceita `Alt+Shift+Y`, e as cinco entradas da ajuda existem.

  O detector de conflitos não acusa nada: a mesma tecla em escopos diferentes é
  permitida, como o `d`.
- [x] **Passo 3: E2E novo, VERMELHO primeiro.** O teste
  `'atalhos do original sem tarefa em foco e no Em breve em lista (E104)'`:
  1. `c` na visão de um projeto abre os comentários do projeto;
  2. `c` no Hoje não abre diálogo nenhum;
  3. `Shift+→` no Em breve em lista muda a semana mostrada;
  4. `t` volta.
- [x] **Passo 4: implementação.**
  - `viewComments` entra em `ListRequest` e é atendido no efeito de
    `MainView.tsx:724-750`, com a condição do balão.
  - `calendarToday`, `calendarNext` e `calendarPrev` também, só no Em breve com o
    layout Lista. No Calendário, o `CalendarView` já os atende.
  - `copyViewLink` não passa pelo `requestList`, porque Relatórios, Concluídas,
    Arquivados e Filtros e Etiquetas não montam o `MainView` (`App.tsx:224-240`). Em
    `useKeyboardShortcuts`, antes do `requestList`, use o `windowTarget` (exporte-o
    de `commandActions.ts:131-150`) e copie `reado://` mais o alvo.
  - `c` e `Ctrl+Shift+C` não valem com o foco num cartão (`[data-board-card]`), numa
    linha da tabela (`[data-table-task]`) ou num chip do calendário: ali há uma
    tarefa em foco.
  - Em "Ir para projeto", limpe o pedido de foco quando o projeto não abrir em
    Lista (`appStore.ts:398-411`).
  - No backlog do PLANO (`:1047`), "(feito no E71; a tecla `c`, no E104)".
- [x] **Passo 5: verde e suíte inteira.** Esperado: 4.080 + 4 × 5 = **4.100** e
  **141 E2E**. Depois, **commit**. No CHANGELOG, "### Atalhos que faltavam, como no
  Todoist (E104)".

### E105 — Menus de contexto das tarefas (item 4, parte 3)

**Medição e execução do E105, 12/12.** A sonda e o MCP REA na cópia do
perfil confirmaram os três casos. O clique direito usou a posição do título,
sem gravar o título no comando. A opção da recorrente é "Concluir tarefa
recorrente". Lembretes sem dica, "Copiar link para a tarefa" com ⇧ Ctrl C no
submenu Conteúdo, e "Abrir em nova janela" logo depois de Conteúdo. No projeto,
as duas ações de inserção precedem Editar. Em Hoje, o menu começa por Editar e
"Ir para projeto" com ⇧ G. A linha de Data tem cinco ícones sem data e seis nas
outras tarefas. O penúltimo tira a data da tarefa comum ou adia a recorrente.
No sábado da medição, "Próxima semana" veio antes de "Fim de semana". O ReaDo
ordena as datas pelos dias calculados com as preferências locais.

Com a U8, o menu do projeto em Lista passou de 282 × 622 para 286 × 584 px e,
na recorrente, de 282 × 654 para 286 × 616. No Painel a recorrente passou de
282 × 577 para 286 × 616. Em Hoje, 286 × 539 e 286 × 571. Submenu de 282 × 78.
As medidas finais conferem com o original. O ReaDo mantém "Arquivar tarefa"
no espaço que no original leva às extensões. Os controles locais de inserir
acima e abaixo na lista de Hoje e de adiar tarefas com data sem recorrência
ficam em "Botões extras do ReaDo". A Entrada conserva as ações do E11.

A revisão estendeu a C13 à colagem de várias linhas no mesmo diálogo. A
posição só vale para o destino original e as linhas dividem o intervalo até
o próximo cartão. Mantidos o contrato do histórico, a opção de desfazer em
lote e os nomes internos da ação de encerrar a recorrência.

**Objetivo:** só as diferenças com base nos registros:
- a linha da tabela ganha o menu da tarefa (clique direito, `Shift+F10` e a tecla
  Menu);
- no quadro de projeto, o menu do cartão ganha "Adicionar tarefa acima/abaixo"
  (C13);
- o rótulo de concluir uma recorrente é o que a medição mostrar. O E64 anotou
  "Concluir tarefa recorrente" (`docs/PLANO.md:2330`), e o estudo achou "Complete
  forever" (`docs/ESTUDO-TODOIST.md:144`). Se o original disser "Concluir para
  sempre", nada muda.

O resto (dicas de Lembretes e Copiar link, "Adiar" sem data, posição de "Abrir em
nova janela") só muda se a medição mostrar.

**Arquivos:** `TableView.tsx:68-130`, `TaskMenuArea.tsx:24-53`,
`TaskMenu.tsx:152-290`, `BoardView.tsx`, `src/renderer/src/store/appStore.ts:53-64`,
`QuickAddDialog.tsx:47`, os catálogos e `e2e/app.spec.ts`.

- [x] **Passo 1: medir no original:** `rclick:<título> 'dump:[role="menu"]' Escape`,
  uma tarefa por vez, em três: sem data, com data e recorrente. Se a conta não tiver
  uma delas, **não crie**: registre e use o E64. Os títulos só aparecem na linha de
  comando. No fim, a Limpeza do README.
- [x] **Passo 2: E2E novo, VERMELHO primeiro:**
  `'tabela: menu da tarefa pelo clique direito e por Shift+F10 (E105)'`. No mesmo
  teste, num projeto em Painel, "Adicionar tarefa abaixo" no menu do cartão A1 cria
  a tarefa entre A1 e A2. Hoje a tabela não tem menu, e o cartão não tem esse item.
- [x] **Passo 3: implementação.**
  - **Tabela:** a `TaskMenuArea` é uma `<div>` e não pode embrulhar um `<tr>`.
    Extraia dela o hook `useTaskMenu(task)`, que devolve `{ areaProps, menu }`: os
    manipuladores vão no `<tr>` de cada tarefa, e o menu, dentro da primeira célula.
    A `TaskMenuArea` passa a usar o hook.
  - **Quadro de projeto:** o `onAddAt` abre o Q com
    `openQuickAdd({ projectId, sectionId, childOrder: orderNextTo(tasks, task, position) })`.
    `QuickAddDefaults` ganha `childOrder`, que o `submit` do `QuickAddDialog` repassa
    ao `createTaskFromParsed`, que já o aceita.
  - **Calendário e quadro fora de projeto:** sem "acima/abaixo", porque ali a ordem
    não é a do projeto. Se a medição mostrar esses itens, registre e leve para a Fila
    proposta.
- [x] **Passo 4: rótulo, só se a medição pedir.** Mudam
  `taskMenu.completeForever` (`pt-BR.ts:168`, `en.ts:167`) e
  `history.actions.task.completeForever` (`pt-BR.ts:1560`, `en.ts:1558`), para
  "Concluir tarefa recorrente" / "Complete recurring task", e o E40
  (`e2e/app.spec.ts:2343`).
  - **Não troque** `src/main/db/tasks.ts:744` nem `src/shared/history-actions.ts:102`:
    ali o texto é a chave que vira o código da ação no desfazer. Trocado num lugar só,
    o desfazer grava `legacy`.
- [x] **Passo 5: suíte inteira.** Esperado: 4.100 e **142 E2E**. Depois, **commit**.
  No CHANGELOG, "### Menus de contexto das tarefas como no Todoist (E105)".

### E106 — O teste da etiqueta espera a reordenação (item 5)

**Execução do E106, 12/12.** O teste original passou 20 de 20 vezes
com os 12 núcleos ocupados. A causa da intermitência do E98 continua
hipótese. Com o arrasto sobre a própria alça, o anúncio confirmou a soltura
na mesma etiqueta. Desfazer reverteu a mudança de nome e a verificação do
chip falhou. Com a espera, a mesma mutação falhou antes do clique.

A comparação direta entre coordenadas tinha um falso positivo. Ocultar a
segunda etiqueta depois de Desfazer fez o teste passar porque `y` devolve
infinito para um elemento sem caixa. A versão final só compara posições
finitas. A etiqueta oculta falhou na segunda espera e o arrasto para a
própria alça falhou na primeira com diferença de −32 px. As duas mutações
foram retiradas.
O teste final passou 10 de 10 sem carga e 20 de 20 com carga.

**Objetivo:** "editar e reordenar etiqueta vinculada e desfazer mantém o vínculo"
(`e2e/app.spec.ts:1664`) espera a nova ordem antes de "Desfazer". Se o arrasto
falhar, o teste acusa o arrasto, e não o vínculo.

**Arquivos:** `e2e/app.spec.ts`, `CHANGELOG.md` e `docs/PLANO.md`.

- [x] **Passo 0: reproduzir sob carga,** porque a fila pediu a causa. Ocupe os
  núcleos por até 10 min:
  ```bash
  for i in $(seq "$(nproc)"); do timeout 600 sh -c 'while :; do :; done' & done
  ```
  e rode o teste de hoje com `--repeat-each=20`. Se falhar, guarde o trace
  (`test-results/`) e confirme nele a causa. Se não falhar, registre no Progresso que
  a causa continua hipótese e siga.
- [x] **Passo 1: VERMELHO por mutação.** Use temporariamente a própria alça como
  alvo, para o arrasto não reordenar nada:
  ```ts
  const grip = page.getByRole('button', { name: 'Reordenar etiqueta' }).first()
  await dragTo(page, grip, grip)
  ```
  O teste de hoje falha no `chip('etiqueta-vinculo-2')`, o sintoma de
  `docs/PLANO.md:2812`. Não use o texto da etiqueta como alvo: o título da visão
  aberta tem o mesmo texto, e o modo estrito derruba o teste por outro motivo.
- [x] **Passo 2: implementação,** com os localizadores presos à barra lateral:
  ```ts
  const sidebar = page.getByRole('complementary')
  const renamed = sidebar.getByText('etiqueta-vinculo-2', { exact: true })
  const other = sidebar.getByText('etiqueta-outra', { exact: true })
  await dragTo(page, page.getByRole('button', { name: 'Reordenar etiqueta' }).first(), other)
  // Wait for the reorder: undoing too early reverts the rename instead (E98 flake).
  await expect.poll(async () => (await y(renamed)) > (await y(other))).toBe(true)
  await page.getByRole('button', { name: 'Desfazer', exact: true }).click()
  await expect.poll(async () => (await y(renamed)) < (await y(other))).toBe(true)
  await expect(chip('etiqueta-vinculo-2')).toBeVisible()
  ```
  Com a mutação do passo 1 ainda no lugar, o teste agora falha no primeiro
  `expect.poll`, com o diagnóstico certo. Depois, desfaça a mutação.
- [x] **Passo 3: verde,** 10 de 10 sem carga e 20 de 20 com a carga do passo 0:
  `npx playwright test -g "editar e reordenar etiqueta vinculada" --repeat-each=10`.
- [x] **Passo 4: suíte inteira.** Esperado: 4.100 e **142 E2E**. Depois,
  **commit**. No CHANGELOG, "### Teste de etiqueta mais estável (E106)".
- **Parada:** se o teste voltar a falhar depois disso, copie o trace antes da
  próxima execução, porque `test-results/` é recriada a cada uma, e relate. A
  hipótese era outra.

### E107 — Remover o código sem uso (autorizado, U7)

**Reconferência do E107, 12/12.** A busca por item e a leitura das árvores de
sintaxe dos 331 arquivos de código e teste confirmaram uma exceção. A dica de
exclusão do E105 usa `common.delete`. A chave fica nos dois idiomas e sai da
lista do Apêndice A. Os quatro arquivos, o teste do módulo antigo e as 53
classes continuavam sem uso. A comparação com o commit anterior conferiu os
743 seletores preservados, com declarações e ordem idênticas, inclusive
`.paneBody .rowLabel` em peso 700. Saíram 92 seletores. Em cada catálogo, as
26 chaves restantes da lista saíram e os outros 1.478 valores ficaram iguais.

**Objetivo:** apagar **só** o que está no Apêndice A. O mantenedor aprovou os 4
arquivos, as 53 classes e as 27 chaves. O `lib/settings.test.ts` sai junto porque
só testa o módulo apagado e não roda sem ele: diga isso no Progresso.

- [x] **Passo 1: reconferir a lista.** As etapas anteriores podem ter passado a
  usar algum item (o E101 mexe em `QuickAddDialog` e `PreferencesDialog`). Para cada
  item, rode o comando do Apêndice A. Se um passou a ser usado, tire-o da lista e
  registre.
- [x] **Passo 2: apagar.**
  - Os 4 arquivos, mais o `lib/settings.test.ts`, que só testa o módulo apagado.
    **Não confunda** com `src/main/shortcuts.ts` e `src/main/db/settings.ts`, que
    estão em uso.
  - As 53 classes. Apague o bloco inteiro só quando **todos** os seletores dele forem
    de classes mortas; se o bloco tiver uma classe em uso, tire só o seletor morto.
    Caso conhecido: `PreferencesDialog.module.css:700-703` junta
    `.paneBody .toggleText > :first-child` (morto) e `.paneBody .rowLabel`, que é o
    negrito dos rótulos das Configurações. Nenhum teste pega esse erro: confira no
    `git diff` que só saíram classes da lista.
  - As 26 chaves que restaram após a reconferência, nos dois catálogos.
  - A menção a `lib/shortcuts.ts` em `docs/MILESTONES.md:252`.
- [x] **Passo 3: suíte inteira.** Esperado: 4.100 − 4 × 5 = **4.080** (o
  `settings.test.ts` tem 4 casos), **142 E2E** e desempenho verdes. O
  `check:i18n` e o teste de paridade dos catálogos passam.
- [x] **Passo 4: commit** com os arquivos pelo nome. No CHANGELOG, "### Código sem
  uso removido (E107)", numa linha.

### R24 — Publicação da v0.24.0 (autorizada)

- [x] **Passo 0 (portão):** U3.
- [x] **Passos 1 a 7:** os do R23, com 0.24.0.
  - Nome da release: "v0.24.0 — Quadro, atalhos e menus 🚧".
  - Screenshots: o quadro mudou (`03-board.png`).

### D1 — Histórico do PLANO em `docs/historico/` (autorizado, U7)

**Objetivo:** o `docs/PLANO.md` volta a caber numa leitura, sem perder nada.

**Preparo do D1 na branch do rascunho.** Antes de mover o histórico, o
commit dos checksums da v0.24.0 troca 60 menções pessoais em 59 linhas pelo
termo "mantenedor", por privacidade. O link do D0 para este plano passa a
usar uma referência Markdown para continuar válido na subpasta. A definição
do endereço fica fora das linhas a comparar. Nenhum registro de etapa sai.
As duas indicações antigas de próximo passo, já superadas, pertencem ao
histórico. As pendências de hoje ficam no PLANO e neste documento.

**Conferência no PR #27.** As linhas 1.100 a 2.891 de `docs/PLANO.md` em
`430473a` correspondem às linhas 7 a 1.798 do histórico. Saíram 1.792
linhas do Progresso e entraram as mesmas 1.792 no novo arquivo. O `diff`
ficou vazio e o SHA-256 dos dois trechos é idêntico. O PLANO passou de
2.892 para 1.113 linhas e preservou as decisões, as regras e o backlog.

- [x] **Passo 0: abrir a `release/v0.25.0`,** como o passo 0 do E101, com 0.24.0,
  mas com o PR em rascunho (C12):
  `gh pr create --draft --base main --head release/v0.25.0 --title "docs: histórico do PLANO e checksums da v0.24.0 (sem release aprovada)" --body-file <arquivo>`.
  O corpo diz que a branch espera a aprovação da Fila proposta. Não mescle.
- [x] **Passo 1: mover.** As linhas do "Progresso da execução" das versões
  publicadas (v0.3.1 a v0.24.0) vão, sem mudança, para
  `docs/historico/PROGRESSO-v0.3.1-a-v0.24.0.md`, com um título e uma linha de
  origem. A seção "Progresso da execução" **continua** no PLANO, com o link do
  histórico e as linhas em aberto, porque o `CLAUDE.md` manda ler e atualizar essa
  seção.
- [x] **Passo 2: "Estado atual".** Logo abaixo do título do PLANO, no lugar da
  frase que o D0 pôs, uma seção `## Estado atual` com:
  - a última release, a branch em curso e o próximo passo (a Fila proposta);
  - o link para o histórico e para este plano;
  - a nota: "As referências `docs/PLANO.md:<linha>` do PLANO-CONTINUACAO valem até
    o D1; depois, estão no histórico".
- [x] **Passo 3: conferir que nada se perdeu.**
  `diff <(git show HEAD:docs/PLANO.md | sed -n '<início>,<fim>p') <(sed -n '<início>,<fim>p' docs/historico/PROGRESSO-v0.3.1-a-v0.24.0.md)`
  não deve mostrar nada nas linhas movidas. Anote quantas linhas saíram e quantas
  entraram.
- [x] **Passo 4: commit, conferência de privacidade, push** e relatório final ao
  mantenedor. Marque todas as caixas no próprio commit. Não edite o `CLAUDE.md`:
  proponha no relatório que ele aponte também para o "Estado atual" e para
  `docs/historico/`. **Pare aqui:** o próximo passo é a Fila proposta, que precisa do
  OK dele.

---

## Fila proposta

Em 12/12/2026, U9 autorizou as etapas incorporadas ao
[plano de paridade](PLANO-PARIDADE.md). As propostas administrativas e os
itens adiados fora desse plano continuam pendentes.

Valores: **alto** é um bug que cria dados errados ou um recurso muito usado;
**médio** é paridade visível; **baixo** é detalhe. Esforço: P, M ou G.

### Próximas releases sugeridas

1. **v0.25.0 — Analisador de datas, recorrências e filtros** (valor alto, M).
   - **Recorrências não reconhecidas** (A-04): "every 3 days" vira o título
     "A every", com uma data avulsa e sem repetição. Também falham "every 2 weeks",
     "every workday", "every 15th", "cada 2 dias", "a cada segunda", "toda 3ª sexta"
     e "todo 25 de dezembro". O motor já aceita essas regras; falta o padrão em
     `src/shared/parser.ts:384-546` e em `STARTING_WORDS` (`:999`).
   - **Datas em inglês** (A-05): "in 2 months", "next month" e "the 10th", que é
     o exemplo do próprio placeholder em inglês.
   - **Seletor de data** (U4):
     - "+" → Data perde a recorrência (`quickAddInsert.ts:9-21`);
     - o texto do seletor grava uma data parcial sem avisar
       (`DueDatePicker.tsx:117-131`).
   - **`№` como `#`** (A-13) e **filtros com nomes de várias palavras sem aspas**,
     como `#Meus Projetos` (A-06, `src/renderer/src/lib/filter.ts:181`, `:214-230`).
   - **Cuidado:** padrões novos podem roubar texto do título (lição do E33,
     "Viagem de 2 semanas"). Casos negativos em pt e en, nos 5 fusos.
2. **v0.26.0 — Calendário em semana: hora pela posição** (valor médio, M).
   Soltar numa hora muda a hora, e clicar numa hora vazia leva a hora ao Adicionar
   tarefa (`CalendarView.tsx:591-597`). Medir no original só por CSS e código,
   porque arrastar lá muda a conta.
   - No mês, a grade rola sozinha quando se arrasta para as últimas linhas, e o
     cartão cai na semana seguinte. Provado em 11/12: o alvo 30/12 virou 06/01.
3. **v0.27.0 — Hora flutuante quando o fuso muda** (valor médio, M). A regra já
   foi decidida (U6): "9h" continua 9h em qualquer fuso, e o dia, a atrasada e o
   lembrete seguem essa hora. Hoje, "toda segunda às 9h", gravada em São Paulo,
   aparece às 21:00 em Tóquio.
   - Inclui restaurar backup de outra máquina.
   - Alinhar `docs/manual-test-matrix.md:164` (item 12.1) e `docs/MILESTONES.md:571`.
   - Evidência: `src/main/db/tasks.ts:414-419`; `src/shared/due.ts:5-11`;
     `src/shared/recurrence.ts:173-177`.
4. **v0.28.0 — Teclado e ações fora da lista** (valor médio, M):
   - as teclas da tarefa no cartão do quadro e na tabela, com um atributo próprio,
     para não mudar o roteamento global (B-04);
   - arrastar seções na lista até o fim, com teclado e teste (B-03);
   - a tabela com teclado e páginas, e o prazo em lote (A-09, A-20);
   - `o t`, `o h` e `o u`, que têm destino local (Tema, Ajuda e recursos e o menu do
     topo);
   - reordenar dentro da coluna nos quadros de Hoje e do Em breve, pela ordem do dia
     (`dayOrder`, como em `MainView.tsx:519-529`), nunca pela ordem do projeto;
   - "Adicionar acima/abaixo" no calendário e no quadro fora de projeto, se a
     medição mostrar.
5. **v0.29.0 — Importação do Todoist e dados** (valor médio, P a M):
   - notas de projeto como comentários (B-12);
   - layouts Calendário e Tabela na importação e no CSV (A-08);
   - subtarefas recolhidas no backup (A-19);
   - apagar do disco os anexos removidos ao editar um comentário (B-11).

### Adição rápida no editor das listas

O editor de lista do original também mostrou o "+" de 28 px e a barra com
atalhos de 26 px (medição do E101). Avaliar o uso de `quickAddBar` no
`TaskComposer` nos seis lugares onde ele aparece. O E101 se limita ao Q (C4).

### Manutenção (nenhuma exige release própria)

- **Electron 45.7.0 e electron-updater 6.8.12**, com a bateria completa. O 6.8.12
  não aparece no `npm outdated` e endurece os redirecionamentos do updater, a
  única parte do app que usa rede.
- **README e matriz manual** com teclas e nomes antigos: o README ensina "D data, M
  mover", mas hoje são `t` e `v`, e `m` esconde a barra lateral (B-32).
- **CI:** `timeout-minutes`, retenção curta de artefatos fora de tag, um evento só
  por push e um stub de `electron` no Vitest (hoje 37 dos 119 arquivos de teste
  baixam o Electron no CI sem precisar).
- **Segurança do pacote:** fuses `RunAsNode` e `NodeOptions` desligados, permissões
  negadas por padrão e um teste que compare a partição do updater com a constante do
  pacote.
- **E2E que mostra erros silenciosos:** capturar `pageerror` e anexar o `main.log`
  quando um teste falhar.
- **Instalador testado no CI das tags:** no Windows, instalar por cima da versão
  anterior e conferir a migração.
- **Pacote menor:** as bibliotecas do renderer em `devDependencies` e o filtro de
  arquivos do better-sqlite3 (cerca de 60 MB a menos).
- **Docs de status** (MILESTONES, ESTUDO, security-audit e o backlog do PLANO), com
  a data e o aviso de que são retratos.

### Depende do mantenedor

- **M7 no Windows:** um roteiro curto e cumulativo quando houver máquina (o item
  12.1 reprova até a v0.27.0). Decidir se o portão do PLANO (`:1065`) passa a "M7
  depois da publicação".
- **M8, assinatura:** nenhum secret existe. Antes de comprar, reescrever o
  `docs/ASSINATURA.md`: hoje a chave precisa ficar em hardware ou em nuvem, e um
  certificado novo não vem mais como `.pfx`.
- **M10:** por API está tudo limpo (chaves, secrets, tags e os digests das 22
  releases). Falta olhar na web o log de segurança da conta de 04 e 05/12.
- **GitHub:** ligar os alertas do Dependabot, o secret scanning com push protection
  (hoje desligados), o relato privado de vulnerabilidades e as regras de proteção
  das tags `v*` e da `main`. E decidir se o Babel 8 fica ignorado de vez (C11).
- **Identificadores com a marca** (`com.rea.todoist`, `rea-todoist`): trocar antes
  da assinatura, fixando o `nsis.guid` para não duplicar a instalação no Windows.

### Adiar ou descartar

- **Fuso fixo efetivo:** contraria a decisão 17 e não tem necessidade real.
- **Seções na Entrada:** exige reconstruir a tabela de seções ou criar um projeto
  Entrada (G, risco alto).
- **Edição na linha, editor rico, temas nomeados, Insights e tarefa de continuação:**
  primeiro, medir no original.
- **Paralelizar o E2E:** sem dor comprovada (3,2 a 4,7 min no Linux).

---

## Todolist  (a lista viva)

- [x] **E0: preparação e linha de base**
  - [x] BASE, `origin` e `node_modules` conferidos
  - [x] Linha de base anotada (4.015 / 134 / 2, ou com as falhas da tabela de
    datas)
  - [x] `node --check` das sondas
- [x] **D0: plano e sondas no repositório**
  - [x] DESENVOLVIMENTO e PLANO atualizados, com as linhas 2537 e 2818 sem o nome do
    projeto
  - [x] Verificação: `node --check`, `check-ignore` vazio e privacidade vazia
  - [x] Commit, sem push
- [x] **E100: E2E independentes do relógio**
  - [x] Helpers e os 8 cálculos de "hoje"; smoke em inglês; linha 5102 removida
  - [x] E99: vermelho com Kiritimati, verde nos dois fusos do runner
  - [x] E12 em "Mês" com a célula centralizada (vermelho da 5ª linha) e E23d em "Mês"
    (vermelho no fim de semana, se houver fuso)
  - [x] E42e (vermelho com `{amanhã}`), E59 `.last()` e E21a relativo
  - [x] `TZ` em 3 passos dos workflows; dias da semana corrigidos nos 3 textos
  - [x] Verificação: bateria verde, 4.015 / 134 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **E100b: arrastar tarefa com hora na semana**
  - [x] E2E novo vermelho (o bloco fica em hoje)
  - [x] `HourColumn` como alvo, só na grade visível, e o comentário da linha 406
  - [x] Verificação: E43, E12 e axe do calendário verdes; bateria 4.015 / 135 / 2
  - [x] Commit, CHANGELOG, notas e Progresso
- [x] **R22: publicação da v0.22.0**
  - [x] Data no CHANGELOG e nome no MILESTONES
  - [x] 4 checks do PR #24 verdes no SHA final
  - [x] Merge, tag e Build da tag com sucesso
  - [x] Publicação
  - [x] Verificação: `sha256sum -c` 11 de 11 e `cmp` vazio
- [x] **M1: Dependabot**
  - [x] #12 com rebase, CI e macOS verdes antes do merge; Build da `main` verde
  - [x] #13 fechado com `gh pr close 13`
- [x] **M2: branches e pacotes antigos**
  - [x] 16 branches do GitHub conferidas como mescladas e apagadas
  - [x] 32 pacotes (0.5.0 a 0.20.0) listados e apagados
- [x] **E101: personalizar a adição rápida**
  - [x] `release/v0.23.0` com os checksums da v0.22.0 e PR aberto
  - [x] Medição do original registrada; saídas apagadas
  - [x] Unidade: vermelho (4 de 5) e verde
  - [x] Setting, banco e backup
  - [x] Barra, "+" com "Personalizar" e a seção
  - [x] E2E novo; E85 com 9 itens; axe; modo estrito
  - [x] Verificação: bateria 4.055 / 136 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **E102: fuso só leitura**
  - [x] Formato medido; dump apagado
  - [x] `timeZoneLabel`: vermelho e verde
  - [x] Linha, dica e palavra-chave da busca
  - [x] E2E com o app em Tóquio
  - [x] Verificação: bateria 4.080 / 137 / 2
  - [x] Commit, nota no backlog e Progresso
- [x] **R23: publicação da v0.23.0**
  - [x] Preparo, CI, merge, tag, Build e publicação
  - [x] Verificação: 11 de 11 e `cmp` vazio
- [x] **E103: arrastar no quadro**
  - [x] `release/v0.24.0` aberta
  - [x] Medição no original, com o modo inicial preservado e conferido (já em Painel)
  - [x] Vermelho de "Mostrar mais" e do realce; posição e colunas como rede nova
  - [x] "Mostrar mais", um alvo por coluna e sobreposição com `BoardCardView`
  - [x] Verificação: E34a, E34b e axe do quadro; bateria 4.080 / 140 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **E104: atalhos**
  - [x] Medição das dicas
  - [x] Vermelho da unidade (4 casos) e do E2E
  - [x] Verificação: bateria 4.100 / 141 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **E105: menus de contexto**
  - [x] Medição dos 3 menus; saídas apagadas
  - [x] Vermelho do E2E da tabela
  - [x] Implementação e redes do rótulo
  - [x] Verificação: bateria 4.100 / 142 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **E106: teste da etiqueta**
  - [x] Reprodução sob carga, com o resultado registrado
  - [x] Vermelho por mutação, com o sintoma registrado
  - [x] Esperas da ordem; 10 de 10 sem carga e 20 de 20 com carga
  - [x] Verificação: bateria 4.100 / 142 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **E107: código sem uso**
  - [x] Lista do Apêndice A reconferida
  - [x] Arquivos, classes e chaves removidos
  - [x] Verificação: bateria 4.080 / 142 / 2
  - [x] Commit, CHANGELOG e Progresso
- [x] **R24: publicação da v0.24.0**
  - [x] Preparo, CI, merge, tag, Build e publicação
  - [x] Verificação: 11 de 11 e `cmp` vazio
- [x] **D1: histórico do PLANO**
  - [x] `release/v0.25.0` com os checksums e PR em rascunho
  - [x] Progresso movido, "Estado atual" e `diff` vazio
  - [x] Commit, push e relatório final; **parar**

## Verificação final

- v0.22.0, v0.23.0 e v0.24.0 publicadas, cada uma com 11 de 11 no `sha256sum -c`.
- O CI da `main` está verde no último merge.
- Para cada etapa: o commit, a entrada no CHANGELOG e a linha no Progresso.
- A contagem de E2E fecha: 134 + 1 (E100b) + 1 (E101) + 1 (E102) + 3 (E103) + 1
  (E104) + 1 (E105) = **142**.
- `git status` fica limpo, sem `e2e/zz-probe.spec.ts`. Nada das sondas fica no
  disco: `W=${TMPDIR:-/tmp}/reado-sondas; rm -rf "${W:?}"; ls -d "$W"` diz que a pasta
  não existe.
- A conferência de privacidade (Restrições globais) não mostra nada antes de cada
  push.
- A Todolist está 100% marcada.

## Resíduos declarados

1. **M7 (Windows) e macOS** continuam com o mantenedor; cada versão nova entra na
   matriz como "⏳ não testado".
2. **O botão "Data" da barra** perde a recorrência escolhida, como o "+" de hoje
   (U4).
3. **Arrastar na semana** muda só o dia, e não a hora pela posição (C7).
4. **Teclas no cartão e na tabela, edição na linha, seções na lista e a ordem no
   quadro de Hoje** ficam na Fila proposta (C6).
5. **Medições que mudariam a conta** do original (soltar um arraste, trocar a
   configuração da adição rápida) não são feitas. Vale o que o código e o CSS
   mostram, registrado como tal.
6. **A `main` não recebe tudo:** os checksums da v0.24.0, o D1 e a Todolist final
   ficam na `release/v0.25.0`, em rascunho, até o mantenedor aprovar a próxima
   release. Diga isso no relatório final.

## Perguntas em aberto

Nenhuma. As decisões que mudam o desenho foram tomadas (U1 a U7). Qualquer item da
Fila proposta depende de perguntar ao mantenedor.

---

## Apêndice A — Código sem uso (autorizado pelo U7)

Levantado em 11/12/2026 por regex e AST e conferido por outro agente. Reconfira
cada item antes de apagar:

```bash
# Arquivo: ninguém importa.
grep -rnE "lib/(cx|shortcuts|settings)['\"]|\./(cx|shortcuts|settings)['\"]|CommandPalette\.module\.css" src/renderer/src
# Classe X do arquivo F.module.css: só vale se o componente que importa F não a usa.
grep -nE "styles\.X\b|styles\[['\"]X['\"]\]|composes:.*\bX\b" <componentes que importam F>
# Chave i18n K: fora dos catálogos, nenhum literal.
grep -rnF "'K'" src e2e --include=*.ts --include=*.tsx | grep -v "src/shared/i18n/"
```

**Arquivos (4, mais 1 teste):**
- `src/renderer/src/lib/cx.ts` (3 linhas);
- `src/renderer/src/lib/shortcuts.ts` (49 linhas);
- `src/renderer/src/lib/settings.ts` (37 linhas) e `src/renderer/src/lib/settings.test.ts`
  (4 casos);
- `src/renderer/src/components/CommandPalette.module.css` (5 linhas).

**Classes CSS (53, em `src/renderer/src/components/`):**

| Arquivo | Classes |
|---|---|
| `CalendarView.module.css` | `grid`, `gridWeek`, `timedTask`, `timedTime`, `timedTitle` |
| `CommandPalette.module.css` | `hint` (o arquivo sai inteiro) |
| `MainView.module.css` | `viewToggle`, `viewToggleButton` |
| `PreferencesDialog.module.css` | `actions`, `cancel`, `confirm`, `hint`, `reset`, `section`, `sectionTitle`, `spacer`, `toggleText` |
| `ProductivityView.module.css` | `subtitle` |
| `QuickAddDialog.module.css` | `actions`, `cancel`, `chip`, `chipNew`, `confirm`, `examples`, `footer`, `hint`, `plus` |
| `QuickAddWindow.module.css` | `chip`, `chipNew`, `examples`, `footer` |
| `SearchDialog.module.css` | `completedTitle` |
| `TaskComposer.module.css` | `chip`, `chipNew` |
| `TaskDetailPanel.module.css` | `clearButton`, `commentComposer`, `commentSend`, `dateGroup`, `dateInput`, `deleteButton`, `dueButton`, `fieldIcon`, `footer`, `headerCheckbox`, `headerLabel`, `labelInput`, `priorityDot`, `projectDot`, `reminderAdd`, `select`, `timeInput` |
| `TaskRow.module.css` | `priorityFlag`, `prioritySpacer` |

Ficam de fora os 11 tons de data (`today`, `overdue`, `future`…) de `TaskRow` e
`BoardView`, que são usados por `styles[tone]`.

**Chaves i18n (26, nos dois catálogos):**

O E105 passou a usar `common.delete` para a dica de exclusão. A chave foi
retirada da lista na reconferência do E107.

`taskMenu.schedule`, `taskMenu.indent`, `taskMenu.outdent`,
`recurrenceEditor.trigger`, `deadline.clear`, `dueDatePicker.clear`,
`viewOptions.reset`, `viewOptions.dragHint`, `taskPanel.task`,
`taskPanel.labelPlaceholder`, `taskPanel.noComments`, `taskPanel.sendComment`,
`preferencesDialog.theme`, `quickAddText.example1`, `quickAddText.example2`,
`quickAddText.example3`, `quickAddText.exampleLabel`, `quickAddText.exampleProject`,
`quickAddText.enterAdds`, `quickAddText.escCloses`, `preferences.sidebar.viewHint`,
`preferences.sidebar.countsHint`, `preferences.productivity.title`,
`preferences.globalShortcutHint`, `preferences.globalShortcutUnavailable` e
`reminders.empty`.

---

## Texto para colar no harness

```text
Você vai assumir o ReaDo, um app desktop de tarefas local-first no estilo do
Todoist (Electron 45, React 19, TypeScript, SQLite com better-sqlite3 e Drizzle,
Zustand; testes com Vitest e Playwright). O repositório é público no GitHub
(PedroHenriquePdR/reado); o clone de trabalho do mantenedor fica em
~/projetos/reado. Docs, mensagens ao mantenedor e textos da interface são em
português do Brasil.

O plano completo, que é a especificação e manda em caso de dúvida, está em:

  ~/projetos/reado/docs/PLANO-CONTINUACAO.md

Leia-o INTEIRO antes de agir. Ele tem quase 2.000 linhas: leia em partes se a
sua ferramenta cortar a leitura. A Todolist no fim dele é a lista viva: marque
cada caixa só depois da prova e inclua o arquivo no commit da etapa (veja
"Todolist × commits" no plano).

O QUE EXISTE NO REPOSITÓRIO E VOCÊ PRECISA CONHECER
- CLAUDE.md (raiz): as regras dos agentes. Valem para você também.
- docs/PLANO.md (2.835 linhas; leia em partes): decisões 1 a 25 (linhas 12 a 65),
  regras de execução, backlog e o "Progresso da execução" (da linha 1096 ao fim),
  com o histórico de E1 a E99. Cada etapa sua ganha uma linha nesse Progresso, no
  formato do E99, sem nomes da conta nem de pessoas.
- docs/DESENVOLVIMENTO.md: comandos, convenções, armadilhas e o roteiro de
  publicação.
- docs/ESTUDO-TODOIST.md: estudo do Todoist original, de 05/12. É um retrato: o
  que ele marca como faltando pode já existir. Confira no código.
- NOVO (11/12/2026), docs/PLANO-CONTINUACAO.md: o plano que você vai executar. Traz
  o estado conferido, o inventário de impacto, as decisões do mantenedor (U1 a U7)
  e do autor (C1 a C13), os nomes fixados, as etapas com testes e critérios de
  parada, a fila proposta, a Todolist e, no Apêndice A, a lista do código sem uso
  que pode ser apagado.
- NOVO (11/12/2026), scripts/sondas/: ferramentas para medir o Todoist instalado,
  só leitura. Foram testadas em 11/12.
  - README.md: as regras e o passo a passo. Leia antes de medir.
  - todoist-shot.mjs: abre uma CÓPIA do perfil com a porta de depuração 9333 e
    executa passos em ordem (teclas, click:, rclick:, type:, xy:, labels,
    dump:<seletor>, css:<palavra> e outros). Recusa as teclas que mudam a conta e
    não tem passo de arrastar.
  - dom-measure.js: devolve a árvore de um trecho da tela (papéis, textos, caixas,
    estilos calculados). O mesmo script mede o ReaDo por um spec temporário,
    e2e/zz-probe.spec.ts, cujo modelo está no README.
  - css-rules.mjs, css-vars.mjs e css-decl.mjs: regras e variáveis de CSS, com o
    Todoist aberto na porta 9333.
  - .gitignore: bloqueia as saídas, porque fotos e dumps têm dados da conta.
  Os dois itens novos ainda NÃO têm commit: o commit deles é a etapa D0.
- O Todoist de referência: ~/Applications/Todoist.AppImage, com o perfil em
  ~/.config/Todoist. Só leitura, e sempre por cópia. A cópia usa a mesma conta na
  nuvem: o que for confirmado vale de verdade.

ONDE O TRABALHO PAROU (11/12/2026)
- Branch release/v0.22.0, no HEAD cda0cdc. O PR #24 está aberto, com o CI
  vermelho no Linux. Rodar o CI de novo não resolve.
- Causa comprovada: o teste E2E do E99 calcula a hora no fuso do Playwright (UTC
  no CI), e o app roda em America/Sao_Paulo. Ele trava também o Build da tag. O
  E100 corrige esse e outros testes que quebram em datas certas: o E12 nos fins de
  semana; o E23d aos domingos; o E42e em 19 e 20/12; o E59 de 28/12 a 03/01. Até o
  E100, essas falhas são esperadas nesses dias.
- A v0.22.0 tem uma regressão, provada por execução: na semana do calendário,
  soltar uma tarefa com hora na coluna de outro dia não muda nada. O E100b corrige
  antes de publicar.

O QUE ENTREGAR, NESTA ORDEM
1. D0: commit do plano e das sondas.
2. E100 e E100b; depois, R22: a v0.22.0 publicada.
3. M1 e M2: o PR #12 do Dependabot mesclado e o #13 fechado; as 16 branches
   antigas do GitHub e os 32 pacotes antigos locais apagados.
4. E101 (Personalizar a Adição rápida) e E102 (fuso horário só leitura nas
   Configurações); depois, R23: a v0.23.0 publicada.
5. E103 (arrastar no quadro), E104 (atalhos), E105 (menus de contexto), E106
   (teste intermitente da etiqueta) e E107 (código sem uso do Apêndice A); depois,
   R24: a v0.24.0 publicada.
6. D1: o histórico do PLANO em docs/historico/, num PR em rascunho. Depois, PARE.
Cada etapa com número E é um commit, com a entrada no CHANGELOG e a linha no
Progresso do docs/PLANO.md.

DECISÕES DO USUÁRIO (não rediscuta)
- U1: o item 3 é "Só mostrar o fuso": uma linha só leitura; mantém a decisão 17.
- U2: as sondas ficam no repositório, em scripts/sondas/.
- U3: na publicação, "Vale a autorização já dada": você mescla, cria a tag e
  publica cada release sozinha, depois da bateria completa e do CI verdes, e
  confere os checksums. A pergunta falava numa release por item; juntar em duas é
  decisão do autor (C3).
- U4: os dois bugs do seletor de data ficam na fila proposta.
- U5: para medir o quadro, você pode trocar um projeto do Todoist para Painel (o
  nome do quadro em português), voltando para Lista na mesma sessão. Nunca solte
  um cartão nem confirme nada.
- U6: a hora será "flutuante", como no Todoist, quando a etapa da fila proposta for
  autorizada.
- U7: autorizados mesclar o #12 e fechar o #13; apagar no GitHub as 16 branches
  release/* já mescladas (as locais ficam) e os pacotes 0.5.0 a 0.20.0 da pasta
  release/; apagar o código do Apêndice A; e mover o histórico do PLANO no fim.
Nada disso vale para a "Fila proposta". Se o mantenedor mudar uma decisão durante a
execução, vale a mais recente dele: registre no plano.

DECISÕES TÉCNICAS JÁ TOMADAS (mude só com motivo medido e registrado no plano)
- C1 e C2: o teste do E99 abre o app em Pacific/Kiritimati e lê a hora no app; e
  TZ=America/Sao_Paulo nos passos de E2E e desempenho do Linux no CI.
- C3: v0.22.0 = E98 a E100b; v0.23.0 = E101 e E102; v0.24.0 = E103 a E107.
- C4: na adição rápida, 7 ações configuráveis; o "+" continua com todas e ganha
  "Personalizar"; a barra fica só no diálogo Q.
- C5: o fuso fica num select desabilitado, primeiro item de "Data & Hora".
- C6 e C7: no quadro, o que o soltar grava não muda (no quadro fora de projeto, a
  ordem não é a do projeto); na semana do calendário, soltar muda só o dia.
- C8 a C13: commits só de docs não repetem a bateria; a data da release é a do dia
  da mesclagem; o build da tag é esperado por consulta periódica, nunca com gh run
  watch, e o script de publicação roda em segundo plano (o upload leva cerca de
  11 min); o #13 só é fechado, sem regra permanente; o D1 vem por último; e
  "Adicionar acima/abaixo" no quadro abre o diálogo Q com a posição.
- Nomes: use exatamente os da tabela "Interfaces fixadas" do plano.

REGRAS DE TRABALHO
- Commits: trabalhe em ~/projetos/reado, na branch da release; um agente por vez no
  repositório; adicione os arquivos pelo nome, nunca com git add -A; use o git
  config da máquina e termine as mensagens com a linha de coautoria do seu agente.
- Prova antes da caixa: o teste novo nasce VERMELHO pelo motivo declarado e depois
  fica verde. Quando o plano disser que é "rede", ele nasce verde: registre.
- Bateria completa antes de cada commit de etapa, tudo com saída 0:
  - npm run typecheck && npm test && npm run check:i18n &&
    npm run audit:offline && npm run package:linux
  - na tela virtual:
    env -u WAYLAND_DISPLAY -u XDG_SESSION_TYPE xvfb-run -a -s "-screen 0 1440x900x24" npm run test:e2e
  - e o mesmo com npm run test:perf.
  - Linha de base: 4.015 testes de unidade (cada caso roda nos 5 fusos), 134 E2E
    e 2 de desempenho. O plano diz a contagem esperada de cada etapa.
- Três testes falham de vez em quando (a lista está em "Falhas esperadas"). Se só
  um deles falhar, rode-o sozinho 3 vezes e, se passar, rode a suíte inteira de
  novo: o commit só sai com uma rodada inteira verde.
- Nada de janelas na tela do mantenedor: E2E, sondas e screenshots rodam sempre
  dentro desse xvfb-run, sem WAYLAND_DISPLAY e XDG_SESSION_TYPE.
- Repositório público: nunca grave tokens, senhas, nome, e-mail, caminho pessoal ou
  conteúdo do Todoist do mantenedor em arquivos, commits, PRs ou mensagens. Antes
  de cada push, rode a conferência de privacidade das "Restrições globais".
- Todoist original: use as sondas só com cópia do perfil; não confirme nenhuma
  ação (abrir e cancelar pode); apague fotos e dumps logo depois; não copie código,
  ativos nem textos além de palavras-chave curtas; nunca faça commit do
  e2e/zz-probe.spec.ts.
- Seu shell pode não guardar variáveis entre chamadas: repita
  W=${TMPDIR:-/tmp}/reado-sondas em cada comando das sondas e da limpeza.
- Não apague nada além do que o U7 autoriza.
- pkill -f só com o padrão entre colchetes (ex.:
  "[r]eado-sondas/squashfs-root/todoist"); sem eles, mata o próprio shell.
- asar extract-file grava no diretório atual e, na raiz, sobrescreve o
  package.json: rode numa pasta temporária.
- Não troque a versão do Node da máquina. Se o gh pedir login, pare: quem faz o
  login é o mantenedor.

QUANDO PARAR E PERGUNTAR AO MANTENEDOR
- No E0: se a branch, a main ou o origin estiverem diferentes do esperado; se o
  Vitest não der 4.015; ou se falhar um E2E fora da tabela de datas e dos três
  intermitentes conhecidos.
- Se uma medição obrigatória não for possível ou contrariar uma decisão U ou C de
  um jeito que o plano não resolve.
- Se o projeto medido no Todoist não voltar para Lista em 2 tentativas: avise na
  hora.
- Se o CI, o Build da tag ou o Build da main falhar por um motivo novo, ou se a
  segunda tentativa também falhar.
- Se uma branch do M2 não estiver mesclada, ou se o #12 ou o #13 já tiver sido
  trocado por outro PR.
- Antes de qualquer item da "Fila proposta".

ENTREGA ESPERADA
- Os commits, as três releases com 11 de 11 checksums conferidos, o Progresso do
  docs/PLANO.md e a Todolist do plano atualizados.
- No relatório final ao mantenedor, em pt-BR:
  - os commits, os números medidos antes e depois e as contagens da bateria;
  - os desvios do plano e o motivo de cada um;
  - os resíduos, inclusive o que ficou só na branch em rascunho;
  - o que pode ser removido e não estava autorizado (por exemplo, as branches
    locais já mescladas);
  - o que fica com ele: M7, M8, M10, as proteções do GitHub, o comando para ignorar
    o Babel 8, o ajuste do CLAUDE.md e as decisões da Fila proposta.
```

---

## Checklist de autorrevisão

Passado em 11/12/2026, depois da revisão adversarial em 4 lentes (82 achados: 11
altos, 40 médios e 31 baixos; aplicados os que procediam).

- [x] Cada requisito do pedido aponta para uma etapa, e a fila autorizada (2 a 5)
  está em E101 a E106.
- [x] Todo fato que decide o desenho tem `arquivo:linha` conferido no commit
  `cda0cdc`.
- [x] Provados por execução em 11/12: a regressão do arrasto na semana, o E12 no
  sábado, o E12 no fim do mês e a sonda do Todoist.
- [x] Todo número tem proveniência ou o passo que o mede; as contagens de E2E e de
  unidade fecham do E100 ao E107.
- [x] Inventário com o termo buscado em cada linha.
- [x] As decisões do usuário (U1 a U7) estão nas palavras dele e separadas das do
  autor (C1 a C13).
- [x] Nomes novos conferidos contra os que já existem, iguais na folha, nas etapas,
  na Todolist e no texto do harness.
- [x] Todo teste novo diz por que discrimina e nasce vermelho, ou está declarado
  como rede.
- [x] Critérios de parada no E0 e em cada ação externa.
- [x] Publicação, exclusões e PRs só dentro de U3, U5 e U7.
- [x] Nenhum dado pessoal nem conteúdo do Todoist do mantenedor.
