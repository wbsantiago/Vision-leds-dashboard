# Vision LEDs Brasil

Site de iluminação automotiva com orçamento pelo WhatsApp, catálogo de kits e comparação animada entre luz halógena e LED.

## Conteúdo

- Página responsiva em português, com as cores e identidade da Vision LEDs Brasil.
- Orçamento com um campo obrigatório para o carro, detalhes opcionais e abertura direta de uma mensagem no WhatsApp.
- Comparação de estrada em perspectiva, com modos Farol comum / Vision LED / Comparar, transição suave, chuva e pausa do movimento. Cor, facho e liga/desliga ficam em opções recolhidas.
- Contato publicado pela empresa: WhatsApp +55 43 99436-4617 e Instagram @visionleds_br.

O site é estático: HTML, CSS e JavaScript. Não exige instalação de dependências nem compilação. Os arquivos publicados ficam em `dist/`.

## Publicação automática

O workflow `.github/workflows/deploy-pages.yml` verifica o JavaScript, executa os testes e publica `dist/` pelo GitHub Pages sempre que a branch `main` recebe uma atualização. Também pode ser iniciado manualmente na aba **Actions**.

Em **Settings → Pages → Build and deployment**, a origem deve ser **GitHub Actions**. A execução concluída informa o endereço oficial do site.

## Executar localmente

Com Node.js instalado:

```sh
node preview.mjs
```

Abra http://127.0.0.1:4173.

## Verificar

```sh
node --check dist/app.js
node --check dist/road-simulator.js
node --test tests/*.test.cjs
```

Os testes cobrem pausa e retomada, interrupção fora da tela ou em aba oculta, movimento reduzido, controles de luz, extremos do comparador, troca de farol com o trajeto pausado e remoção do ajuste de distância.

## Imagens e simulação

A imagem de abertura foi gerada com IA para esta apresentação e está identificada como ilustrativa. As imagens dos produtos e os elementos da estrada são ilustrações. A comparação tem perfis visuais fixos, sem controle de distância, sem escala em metros e sem promessas numéricas de alcance. Os parâmetros de renderização não representam ensaio fotométrico dos kits vendidos. A equipe confirma compatibilidade, preço e garantia no orçamento.

Uma diferença real de alcance exige a identificação do kit e um ensaio ou ficha técnica do conjunto lâmpada/farol. A pesquisa e os limites da demonstração estão documentados em [docs/lighting-evidence.md](docs/lighting-evidence.md).

O formulário monta a mensagem no navegador. Não há banco de leads, analytics ou envio automático de mensagens.
