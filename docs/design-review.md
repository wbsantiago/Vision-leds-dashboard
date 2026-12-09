# Revisão do site — 9 de dezembro de 2026

Skill aplicada: `web-design-guidelines` 1.1.0, Vercel Labs. Regras locais em `C:/Users/Computador Studio/.codex/skills/web-design-guidelines/references/command.md`, snapshot upstream 434b7f91364665f2f733b310ec54809bf8f37937. A skill foi instalada no Codex pelo instalador oficial de skills; o comando recebido pelo usuário foi normalizado para a URL original do GitHub.

## dist/index.html

- dist/index.html:38 - abertura genérica substituída por oferta explícita de LED automotivo, instalação em Arapongas e envio nacional.
- dist/index.html:40 - chamada principal agora leva diretamente ao WhatsApp com mensagem pronta.
- dist/index.html:50 - quatro campos obrigatórios reduzidos a um campo para o veículo; detalhes do pedido opcionais.
- dist/index.html:54 - erro de validação junto ao campo, com descrição acessível e orientação de correção.
- dist/index.html:56 - removida a etapa obrigatória de preparar consulta e depois clicar novamente para abrir o WhatsApp; mantido link alternativo caso a nova aba seja bloqueada.
- dist/index.html:78 - condições extras agrupadas em disclosure; removida a legenda redundante sobre a mesma câmera. A comparação continua com curvas, trânsito contrário, pausa e controles acessíveis.
- dist/index.html:96 - removido o bloco promocional genérico que repetia a chamada de instalação. Mantidos os três passos que explicam o serviço.
- dist/index.html:103 - contato fixo com ação explícita e texto visível no celular.
- dist/index.html:104 - texto de privacidade atualizado para refletir o novo fluxo.

## dist/app.js

- dist/app.js:31 - envio inválido mostra erro e move foco para o campo; edição limpa o estado de erro.
- dist/app.js:41 - mensagem usa dados atuais, aceita ano desconhecido e não presume instalação local para visitante de outra cidade.
- dist/app.js:45 - abertura síncrona do rascunho no WhatsApp; nenhum envio automático de mensagem.
- dist/app.js:57 - escolha de kit abre os detalhes opcionais e leva o foco ao veículo, preservando o interesse selecionado.
- dist/app.js:76 - contato fixo oculto enquanto formulário ou simulador estão visíveis, reduzindo sobreposição sobre conteúdo e controles.

## dist/styles.css e dist/simulator.css

- dist/styles.css:14 - títulos com quebra equilibrada e tratamento de texto longo.
- dist/styles.css:16 - botão vermelho com contraste maior para texto branco.
- dist/styles.css:21 - margens de rolagem para foco e alvos abaixo do cabeçalho fixo.
- dist/styles.css:35 - opções de atendimento com alvo de toque de pelo menos 44 px.
- dist/styles.css:38 - fechar diálogo e privacidade com área de interação maior.
- dist/styles.css:40 - diálogo contém encadeamento de rolagem.
- dist/styles.css:42 - contato fixo respeita área segura da tela.
- dist/styles.css:45 - abertura móvel mais compacta para antecipar conteúdo e orçamento.
- dist/simulator.css:47 - legendas maiores no celular e condições extras recolhidas.

## Imagem principal

- dist/index.html:34 - imagem de 2.223.555 bytes convertida para JPEG de 257.897 bytes, com mesmas dimensões e composição; redução de aproximadamente 88% no arquivo carregado. Original preservado no repositório.
- Dimensões explícitas e prioridade alta da imagem principal mantidas. Ilustração continua identificada como tal.

## Validação

- 11 testes automatizados: 7 da comparação e 4 do fluxo de orçamento e contato fixo.
- Validação de sintaxe dos dois scripts e `git diff --check`.
- Nenhuma promessa de alcance medida ou de aumento de conversão foi adicionada. As mudanças reduzem atrito; o efeito comercial precisa ser observado no atendimento.

## Próximos ganhos que dependem de material real

- Fotos de instalações, do kit realmente vendido e da equipe, com autorização de uso.
- Depoimentos verificáveis de clientes, com autorização; não foram inventados números, avaliações ou comentários.
- Endereço e horários confirmados, além de link oficial de avaliações, para reforçar a confiança de quem busca instalação local.
- Se houver interesse em medir resultados, definir primeiro eventos de clique e privacidade; a versão atual permanece sem analytics.
