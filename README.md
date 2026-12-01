# Vision LEDs Brasil

Site de iluminação automotiva com orçamento pelo WhatsApp, catálogo de kits e comparação animada entre luz halógena e LED.

## Conteúdo

- Página responsiva em português, com as cores e identidade da Vision LEDs Brasil.
- Consulta com marca, modelo, ano e preferência por instalação local ou envio.
- Simulação de estrada em perspectiva, com alcance ilustrativo, temperatura de cor, farol baixo/alto, chuva e pausa do movimento.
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
node --test tests/simulator.test.cjs
```

Os testes cobrem pausa e retomada da animação, interrupção fora da tela ou em aba oculta, preferência por movimento reduzido, controles de luz e extremos do comparador.

## Imagens e simulação

A imagem de abertura foi gerada com IA para esta apresentação e está identificada como ilustrativa. As imagens dos produtos e os elementos da estrada são ilustrações. Os valores de distância e os fachos da simulação são parâmetros visuais, não medições ou especificações dos produtos. A equipe confirma compatibilidade, preço e garantia no orçamento.

O formulário monta a mensagem no navegador. Não há banco de leads, analytics ou envio automático de mensagens.
