# Performance — 10 mil tarefas

Data: 04/12/2026
App: `release/linux-unpacked/rea-todoist` (build de produção)
Ambiente local: WSL2 Ubuntu 24.04, Electron 45.

## Metodologia

O teste `e2e/performance.spec.ts`:

1. gera um backup JSON válido com 10.000 tarefas na Caixa de entrada e 20 projetos vazios;
2. importa o backup no binário empacotado com `--import-backup`;
3. abre o app com perfil SQLite temporário;
4. mede:
   - tempo até a primeira linha de tarefa ficar visível;
   - tempo do IPC `bootstrap` com 10.000 tarefas;
   - busca por uma tarefa específica;
   - arrastar a primeira tarefa para depois da segunda;
   - desfazer a reordenação;
   - quantidade de linhas renderizadas e nós DOM.
5. valida que ainda é possível carregar mais 200 tarefas.

Comando:

```bash
npm run test:perf
```

No CI, o benchmark roda em uma etapa própria após a suíte E2E (`Performance test 10k tasks`).

## Resultado antes das otimizações

| Métrica | Valor |
|---|---:|
| Tempo até a lista | 6.738 ms |
| IPC `bootstrap` | 69 ms |
| Busca | 219 ms |
| Reordenar por drag | 14.737 ms |
| Undo da reordenação | 4.455 ms |
| Linhas renderizadas | 10.000 |
| Nós DOM | 245.490 |

Gargalos:

- todas as 10.000 tarefas eram montadas no React e no DOM;
- o drag enviava 10.000 itens no IPC e gravava snapshots de 10.000 tarefas no histórico;
- o undo restaurava 10.000 snapshots e re-renderizava a lista inteira.

## Resultado depois das otimizações

| Métrica | Valor |
|---|---:|
| Tempo até a lista | 599 ms |
| IPC `bootstrap` | 71 ms |
| Busca | 28 ms |
| Reordenar por drag | 697 ms |
| Undo da reordenação | 191 ms |
| Linhas renderizadas | 200 |
| Nós DOM | 5.393 |
| Linhas após “Mostrar mais” | 400 |

## Correções aplicadas

1. **Renderização progressiva**: cada grupo renderiza 200 tarefas por vez. Um botão “Mostrar mais tarefas” e um `IntersectionObserver` carregam o próximo bloco ao chegar perto do fim. O DOM inicial cai de 245 mil para cerca de 5 mil nós.
2. **Reordenação fracionária**: arrastar uma tarefa agora calcula um `childOrder` fracionário entre os vizinhos e envia **um único item** ao backend. O fallback de renumerar o grupo só ocorre quando o espaço fracionário se esgota.
3. **Histórico menor**: o undo/redo de reordenação grava apenas os snapshots das tarefas efetivamente movidas.
4. **Teste unitário** em `src/renderer/src/lib/reorder.test.ts` cobre início, fim, vizinhos e esgotamento fracionário.

## Resultado no CI

Run `47442991539`, runner Ubuntu:

| Métrica | Valor |
|---|---:|
| Importar backup | 587 ms |
| Tempo até a lista | 1.102 ms |
| IPC `bootstrap` | 88 ms |
| Busca | 35 ms |
| Reordenar por drag | 1.001 ms |
| Undo da reordenação | 443 ms |
| Linhas renderizadas | 200 |
| Nós DOM | 5.393 |

Os limites do teste de performance são generosos para CI: startup < 20 s, bootstrap < 3 s, busca < 2 s, reordenação < 3 s e undo < 3 s.
