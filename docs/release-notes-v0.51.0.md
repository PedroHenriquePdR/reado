# ReaDo v0.51.0

O ReaDo passou a usar menos memória ao atualizar a bandeja durante
edições de tarefas no Linux. Os comandos continuam iguais.

## Bandeja

O menu exibe até dez tarefas. Antes, uma edição podia manter em memória
milhares de tarefas de versões anteriores do menu. Agora o ReaDo guarda
só os dados necessários para exibi-lo e refaz o menu quando algo muda
nele. **Ver todas** continua mostrando o total, inclusive das tarefas
que ficaram fora do menu.

No Linux, uma alteração no título de uma tarefa mantém o submenu de
**Favoritos**. A lista acompanha alterações de nome, ordem, destino
e idioma. Em sessões com muitas trocas de nome de favoritos, alguns
itens de menus anteriores ainda podem permanecer na memória.

## O que conferimos

- Com 50 mil tarefas, buscamos o item 09999 e depois o 49999.
  Conferimos a tarefa que abriu nos detalhes, a mudança de ordem e o
  resultado de desfazer.
- Medimos a abertura e a memória com 10 mil, 25 mil e 50 mil tarefas no
  Linux. O tempo depende do equipamento e da distribuição das tarefas.
- Em quatro sessões de uma hora após o aquecimento, alternamos a v0.50.0
  e a v0.51.0. Abrimos e fechamos uma segunda janela, editamos tarefas,
  desfizemos alterações, usamos a busca e registramos tempo de foco.
  A memória do processo principal cresceu entre 1 e 2 MiB na v0.51.0
  e entre 22 e 26 MiB na v0.50.0, comparando as medianas do primeiro
  e do último bloco de atividade. As quatro sessões usaram 25 mil tarefas
  na mesma máquina Linux. Conferimos os dados depois de reiniciar.

Os [resultados e o roteiro](https://github.com/PedroHenriquePdR/reado/blob/v0.51.0/docs/performance.md)
explicam como repetir os ensaios com dados de exemplo.

## Atualização

Antes de atualizar, exporte um JSON completo em **Configurações →
Backups**. Confira se houve aviso de anexo ausente e guarde o arquivo
separadamente. A v0.51.0 usa o mesmo esquema 26 da v0.50.0 e preserva
as sessões de foco.

Se você vem da v0.49.0 ou de uma versão anterior, o ReaDo atualiza o
banco ao abrir o perfil. Para voltar à versão anterior, restaure nela
o JSON antigo em outro perfil. A v0.49.0 recusa o banco atualizado e
os backups do esquema 26.

Os instaladores continuam sem assinatura. O Windows pode mostrar o
SmartScreen. No macOS, a instalação automática exige um app assinado.
O aceite manual em Windows 11 e macOS permanece pendente.

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.51.0`.
