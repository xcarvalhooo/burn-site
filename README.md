# Site BURN Creative Co.

Site estático da produtora, feito com o Design System BURN. Não tem etapa de build: o que está nesta pasta é o que vai ao ar.

## Atualizar os vídeos

Os originais ficam em duas pastas no HD:

- `/Volumes/MAG I/Burn/Portfolio/Ativos`: o que está no site.
- `/Volumes/MAG I/Burn/Portfolio/Inativos`: o que está guardado, fora do site.

**Para colocar um vídeo no site:** solte (ou arraste de volta) o arquivo em `Ativos` e dê dois cliques em **Atualizar site.command**.
Nomeie no padrão `Cliente - Título do filme (2026).mp4`: cliente, título e ano entram sozinhos. O ano entre parênteses é opcional, e filme sem cliente fica só `Título do filme.mp4`.

**Para tirar um vídeo do site:** arraste o arquivo de `Ativos` para `Inativos` e dê dois cliques em **Atualizar site.command**. Ele tira o filme da lista e apaga as versões comprimidas.

O comando mostra o que mudou e pergunta se publica. Depois, se quiser, ajuste título, ordem e destaque em `conteudo/projetos.json`.

Trava de segurança: se mais da metade dos filmes sumir de `Ativos` de uma vez (pasta errada, por exemplo), o script não tira nenhum e avisa.

## Mudar a ordem, os títulos e os destaques

Dois cliques em **Organizar cases.command**. Abre uma tela no navegador com todos os filmes:

- arraste pela alça (ou use as setas) para mudar a ordem, que é a ordem do site;
- edite título, cliente e ano direto nos campos;
- marque **Na home** nos filmes que entram na tripa da página inicial.

Clique em **Salvar** e depois rode o **Atualizar site.command** para publicar. A lista de antes do último salvamento fica em `conteudo/projetos.anterior.json`.

## O que o script gera

Para cada vídeo o script gera, em `videos/web/`:

| Arquivo | O que é |
|---|---|
| `nome.mp4` | Filme completo, H.264 até 1080p a 2,5 Mbps, no máximo cerca de 45 MB |
| `nome-preview.mp4` | Trecho mudo de 8 s que toca no hover |
| `nome.jpg` | Capa |

Os originais não sobem para o GitHub (estão no `.gitignore`). Guarde-os onde já guarda seus masters.

**Showreel da abertura:** um arquivo chamado `showreel.mp4` em `Ativos` vira o vídeo de fundo do topo e o botão "Assistir o reel".


### Limites do GitHub

- Arquivo acima de 100 MB é recusado. O script segura cada filme em cerca de 45 MB.
- O site inteiro pode ter até 1 GB. O script avisa quando `videos/web` passar de 800 MB.
- Filme longo (acima de uns 6 minutos) perde qualidade para caber. Nesse caso, suba no Vimeo ou YouTube e cole o endereço no campo `link` do projeto: o player do site passa a usar o link, e o preview do hover continua vindo da pasta.

## Campos de `conteudo/projetos.json`

A ordem da lista é a ordem no site.

| Campo | Para quê |
|---|---|
| `titulo`, `cliente`, `categoria`, `ano` | Textos do cartão |
| `destaque` | `true` coloca o filme na tripa de cases da home. Sem nenhum marcado, entram os 8 primeiros |
| `previewInicio` | Segundo em que começa o trecho do hover. Mude e rode o script de novo |
| `link` | Endereço do Vimeo ou YouTube para o filme completo (opcional) |
| `original` | Nome do arquivo na pasta de originais. É por ele que o script reconhece o filme |
| `video`, `preview`, `capa`, `formato`, `duracao` | Preenchidos pelo script |

A home mostra só a tripa de destaques. Todos os filmes aparecem em `cases.html`, e os verticais (`9:16`) ficam numa grade própria no fim dela.


## Textos, clientes, números e contato

Ficam em `conteudo/site.json`:

- `clientes`: lista com `nome` e, se tiver, `logo` (caminho de um SVG ou PNG branco, por exemplo `assets/clientes/marca.svg`).
- `numeros`: `valor`, `sufixo`, `rotulo` e `icone` (`claquete`, `filme`, `disco` ou `relogio`) de cada contador.
- `servicos`: `itens` com `titulo` e `texto`, e `videos` (lista de arquivos para o quadro; vazia, ele roda um trecho de cada case em destaque).
- `processo`: etapas com `titulo` e `texto`. A numeração entra sozinha.
- `faq`: lista de `pergunta` e `resposta`. Lista vazia esconde a seção.

A galeria usa as capas dos próprios filmes; não precisa de nada.
- `contato`: `cidade`, `email`, `whatsapp` (com DDI, só números), `instagram`, `linkedin`, `vimeo`, `youtube` (endereços completos) e `formspree`. O que ficar vazio não aparece.

O formulário abre o app de e-mail de quem preenche. Para receber direto na caixa de entrada sem isso, crie um formulário grátis em formspree.io e cole o código dele em `formspree`.

Título, frase do estúdio e demais textos estão no `index.html`. Menu e contato existem nas duas páginas (`index.html` e `cases.html`): mude nas duas.

## Ver o site no computador

Dois cliques em **Ver site.command**. Abrir o `index.html` direto não carrega os vídeos.

## Colocar no ar (uma vez só)

1. Crie um repositório público no GitHub e ligue esta pasta a ele (o GitHub Desktop faz isso em "Add existing repository" e depois "Publish repository").
2. No repositório: Settings > Pages > Source: "Deploy from a branch", branch `main`, pasta `/ (root)`.
3. Em Settings > Pages > Custom domain, digite o domínio (por exemplo `www.seudominio.com.br`) e salve.
4. No painel do Wix, em Domínios > Gerenciar registros DNS do domínio:
   - Registro **CNAME** do host `www` apontando para `SEU-USUARIO.github.io`
   - Quatro registros **A** do host `@` apontando para `185.199.108.153`, `185.199.109.153`, `185.199.110.153` e `185.199.111.153`
   - Apague os registros A e CNAME antigos que apontam para o Wix.
5. Quando o GitHub confirmar o domínio, marque "Enforce HTTPS".

A troca de DNS pode levar algumas horas. Se o e-mail da empresa usa esse domínio, não mexa nos registros MX.

## Estrutura

```
index.html                 home
cases.html                 todos os cases
css/site.css               estilos (tokens do design system no topo)
js/site.js                 comportamento
conteudo/                  projetos.json e site.json
videos/originais/          seus masters (não sobem)
videos/web/                versões comprimidas (sobem)
assets/                    fontes, logos, vinheta e texturas da marca
ferramentas/               script de compressão
```

Precisa de `ffmpeg` no Mac: `brew install ffmpeg`.
