# ReaDo v0.52.0

Ao fechar **Adicionar tarefa** ou **Buscar** com Esc, ficou mais fácil
continuar pelo teclado depois de redimensionar a janela. A atualização
também corrige a restauração de itens arquivados em ações separadas.

## Para onde volta o foco

- Se o botão que abriu a caixa continuar disponível, o foco volta a ele.
- Se você abriu a caixa pela barra lateral e a barra se recolheu ao
  reduzir a janela, o foco vai para **Abrir a barra lateral**.
  Pressione Enter para voltar à barra.
- Se você já abriu outro campo ou outra caixa, o foco permanece ali.
  Cancelar o descarte de um rascunho devolve o teclado ao texto.
- Em **Filtros e Etiquetas**, ao escolher **Adicionar filtro abaixo**,
  cancelar ou concluir a criação devolve o teclado ao filtro de origem,
  mesmo quando você escolhe a opção rapidamente.

## Restaurar itens em Arquivados

Se você arquivar um subprojeto e depois arquivar o projeto inteiro,
restaurar o projeto mantém o subprojeto arquivado. A correção vale para
novos arquivamentos de projetos, seções e tarefas, mesmo quando duas
ações ocorrem no mesmo milissegundo.

Os dados antigos continuam legíveis. Se duas ações já tinham sido
gravadas com a mesma marca, talvez o ReaDo não consiga distingui-las.
Nesse caso, confira quais itens voltaram ao restaurar.

## Conferência da interface

A matriz cobre seis tamanhos de janela, quatro escalas emuladas, os dois
temas e os dois idiomas. Medimos a Busca e a navegação com dados de
exemplo do ReaDo. O Todoist ficou na tela de carregamento no ambiente
isolado sem rede. Usamos como referência as medidas anônimas de etapas
anteriores. A comparação com a versão atual ainda está pendente.

## Atualização

Antes de atualizar, exporte um JSON completo em **Configurações →
Backups** e guarde o arquivo em separado. Se aparecer um aviso de anexo
ausente, confira os arquivos. Até a v0.47.0, o ReaDo podia omitir um
anexo sem avisar. Nesse caso, confira os anexos mesmo sem alerta.

A v0.52.0 mantém o esquema 26, as sessões de foco e os dados de
planejamento. Se você vem da v0.49.0 ou de uma versão anterior, o ReaDo
atualiza o banco na primeira abertura. A migração pode prosseguir mesmo
se falhar a gravação da cópia em `pre-migration`. Essa cópia guarda as
referências aos anexos. O JSON completo inclui os arquivos.

A v0.49.0 recusa o banco e as exportações do esquema 26. Para voltar a
ela, preserve o perfil atualizado e restaure o JSON antigo em outro
perfil. Você recupera os dados até a data da exportação.

Os instaladores continuam sem assinatura. O Windows pode mostrar o
SmartScreen. No macOS, a instalação automática exige um app assinado.
O aceite manual em Windows 11 e macOS permanece pendente.

## Checksums SHA-256

Preenchidos com os artefatos do CI da tag `v0.52.0`.
