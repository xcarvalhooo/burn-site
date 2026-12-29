/* BURN Creative Co. — site
   Serve as duas páginas (index.html e cases.html).
   Conteúdo editável fica em conteudo/site.json e conteudo/projetos.json. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const semMovimento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const temHover = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- Idioma: português no Brasil, inglês fora ----------
     Quem decide é o país do endereço de rede do visitante, que o servidor informa em /api/pais
     (por isso VPN de outro país mostra o site em inglês). Se essa consulta falhar, como na prévia
     ou no "Ver site" do Mac, vale o fuso horário do aparelho.
     Para testar: abrir com ?lang=en ou ?lang=pt no endereço. */
  const FUSOS_BR = ["America/Sao_Paulo", "America/Bahia", "America/Fortaleza", "America/Recife", "America/Maceio", "America/Belem", "America/Santarem", "America/Araguaina", "America/Manaus", "America/Cuiaba", "America/Campo_Grande", "America/Porto_Velho", "America/Boa_Vista", "America/Rio_Branco", "America/Eirunepe", "America/Noronha"];
  function idiomaPeloAparelho() {
    let fuso = "";
    try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    if (fuso) return FUSOS_BR.includes(fuso) ? "pt" : "en";
    return /^pt/i.test(navigator.language || "pt") ? "pt" : "en";
  }
  async function idioma() {
    const pedido = new URLSearchParams(location.search).get("lang");
    if (pedido === "en" || pedido === "pt") { try { sessionStorage.setItem("burn-lang", pedido); } catch (e) {} return pedido; }
    try { const guardado = sessionStorage.getItem("burn-lang"); if (guardado === "en" || guardado === "pt") return guardado; } catch (e) {}
    if (location.protocol === "http:" || location.protocol === "https:") {
      try {
        const controle = new AbortController();
        const limite = setTimeout(() => controle.abort(), 1500);
        const resposta = await fetch("/api/pais", { cache: "no-store", signal: controle.signal });
        clearTimeout(limite);
        if (resposta.ok && /json/.test(resposta.headers.get("content-type") || "")) {
          const pais = String((await resposta.json()).pais || "");
          if (/^[A-Z]{2}$/.test(pais)) return pais === "BR" ? "pt" : "en";
        }
      } catch (e) { /* sem resposta: cai no fuso do aparelho */ }
    }
    return idiomaPeloAparelho();
  }
  let EN = false;
  const t = (pt, en) => (EN ? en : pt);
  /* Os textos em inglês do HTML ficam no atributo data-en de cada elemento. */
  function traduzir() {
    if (!EN) return;
    document.documentElement.lang = "en";
    document.querySelectorAll("[data-en]").forEach((no) => { no.innerHTML = no.dataset.en; });
    document.querySelectorAll("[data-en-placeholder]").forEach((no) => { no.placeholder = no.dataset.enPlaceholder; });
  }
  /* Os textos em inglês do site.json ficam no bloco "en", item por item, na mesma ordem. */
  function emIngles(dados) {
    if (!EN || !dados.en) return dados;
    const en = dados.en;
    const casar = (lista, outra) => (lista || []).map((item, i) => Object.assign({}, item, (outra || [])[i] || {}));
    const saida = Object.assign({}, dados);
    ["numeros", "processo", "faq"].forEach((chave) => { if (en[chave]) saida[chave] = casar(dados[chave], en[chave]); });
    if (en.servicos && dados.servicos) saida.servicos = Object.assign({}, dados.servicos, { itens: casar(dados.servicos.itens, en.servicos.itens) });
    return saida;
  }
  const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

  function el(tag, classe, texto) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    if (texto != null) no.textContent = texto;
    return no;
  }

  /* ---------- Texto: palavras que sobem ---------- */
  function partirPalavras(no) {
    let i = 0;
    (function andar(pai) {
      Array.from(pai.childNodes).forEach((filho) => {
        if (filho.nodeType === 3) {
          const pedaco = document.createDocumentFragment();
          filho.textContent.split(/(\s+)/).forEach((parte) => {
            if (!parte) return;
            if (/^\s+$/.test(parte)) { pedaco.appendChild(document.createTextNode(" ")); return; }
            const fora = el("span", "pal");
            const dentro = el("span", null, parte);
            dentro.style.setProperty("--i", i++);
            fora.appendChild(dentro);
            pedaco.appendChild(fora);
          });
          pai.replaceChild(pedaco, filho);
        } else if (filho.nodeType === 1 && filho.tagName !== "BR") {
          andar(filho);
        }
      });
    })(no);
  }

  const observador = "IntersectionObserver" in window
    ? new IntersectionObserver((itens) => {
        itens.forEach((item) => {
          if (item.isIntersecting) { item.target.classList.add("is-visivel"); observador.unobserve(item.target); }
        });
      }, { rootMargin: "0px 0px -10% 0px", threshold: 0.1 })
    : null;

  function observar(raizBusca) {
    (raizBusca || document).querySelectorAll("[data-entra]:not(.is-visivel), [data-ver]:not(.is-visivel)").forEach((no) => {
      if (no.closest("#heroConteudo")) return; // o hero entra quando a carga termina
      if (observador) observador.observe(no); else no.classList.add("is-visivel");
    });
  }

  /* ---------- Sem viúvas ----------
     Palavra de uma ou duas letras nunca fica pendurada no fim da linha: ela anda junto
     com a palavra seguinte. E a última linha de um texto nunca fica com uma palavra só. */
  const NB = "\u00A0";
  function semViuvas(raizBusca) {
    (raizBusca || document).querySelectorAll("p, li, summary, h3, .burn-label").forEach((no) => {
      if (no.dataset.semViuvas || no.closest("[data-palavras], #fraseTexto, .carga")) return;
      no.dataset.semViuvas = "1";
      const textos = [];
      const anda = document.createTreeWalker(no, NodeFilter.SHOW_TEXT);
      while (anda.nextNode()) textos.push(anda.currentNode);
      textos.forEach((t) => {
        t.nodeValue = t.nodeValue.replace(/(?<![A-Za-zÀ-ÿ0-9])([A-Za-zÀ-ÿ]{1,2}) +(?=\S)/g, "$1" + NB);
      });
      const ultimo = textos.filter((t) => t.nodeValue.trim()).pop();
      if (ultimo && no.textContent.trim().split(/ +/).length > 4) {
        ultimo.nodeValue = ultimo.nodeValue.replace(/ +(\S+)\s*$/, NB + "$1");
      }
    });
  }

  /* ---------- Carga ----------
     O contador sobe até 90 e espera o vídeo do topo ficar pronto para fechar em 100.
     Quem já viu nesta visita passa por uma versão curta. */
  /* O vídeo do topo só começa quando a carga termina, para ninguém perder as primeiras cenas. */
  let cargaTerminou = false;
  function tocarHero() {
    const video = $("heroVideo");
    if (!video || semMovimento || !video.getAttribute("src")) return;
    try { video.currentTime = 0; } catch (e) { /* ainda sem dados: começa do zero de qualquer jeito */ }
    const tocar = video.play();
    if (tocar && tocar.catch) tocar.catch(() => {});
  }

  function abertura(aoTerminar) {
    const carga = $("carga");
    const video = $("heroVideo");
    const soltar = () => { raiz.classList.remove("travado"); cargaTerminou = true; tocarHero(); aoTerminar(); };
    if (!carga) { soltar(); return; }
    if (semMovimento) { carga.remove(); soltar(); return; }

    let jaViu = false;
    try { jaViu = sessionStorage.getItem("burn-visto") === "1"; sessionStorage.setItem("burn-visto", "1"); } catch (e) { /* sem armazenamento */ }

    const numero = $("cargaNum");
    const minimo = 2500; // o B leva 2 s para se desenhar e preencher, e fica um instante inteiro na tela
    const inicio = performance.now();
    let pronto = jaViu, fim = false, p = 0; // quem já viu não espera o vídeo, mas vê o desenho inteiro
    const liberar = () => { pronto = true; };
    if (video) {
      video.addEventListener("canplay", liberar, { once: true });
      video.addEventListener("error", liberar, { once: true });
    }
    setTimeout(liberar, 3500);

    function fechar() {
      if (fim) return;
      fim = true;
      clearInterval(relogio);
      numero.textContent = "100";
      carga.classList.add("is-saindo");
      soltar();
      setTimeout(() => carga.remove(), 1300);
    }
    const relogio = setInterval(() => {
      const passado = performance.now() - inicio;
      p = Math.max(p, Math.min(pronto ? 100 : 90, passado / (minimo / 100)));
      numero.textContent = String(Math.floor(p)).padStart(3, "0");
      if (p >= 100 && passado >= minimo) fechar();
    }, 33);
    setTimeout(fechar, 6000);
  }

  /* ---------- Navegação ---------- */
  function navegacao() {
    const nav = $("nav");
    const marcar = () => nav.classList.toggle("is-rolado", scrollY > 24);
    addEventListener("scroll", marcar, { passive: true });
    marcar();
  }

  /* ---------- Cursor ----------
     Um ponto que segue o mouse com atraso. Sobre vídeo vira o botão PLAY,
     sobre a tripa vira ARRASTE, e inclina conforme a velocidade. */
  function cursor() {
    const c = $("cursor");
    if (!c || !temHover || semMovimento) return;
    raiz.classList.add("tem-cursor");
    let alvoX = innerWidth / 2, alvoY = innerHeight / 2, x = alvoX, y = alvoY, giro = 0;

    function estado(e) {
      const no = e && e.closest ? e : null;
      const zona = no && no.closest("[data-cursor]");
      const filme = no && no.closest(".filme");
      const clicavel = no && no.closest("a, button, input, textarea, label");
      let tipo = "";
      if (filme) tipo = "play";
      else if (zona) tipo = zona.dataset.cursor;
      c.classList.toggle("is-play", tipo === "play");
      c.classList.toggle("is-drag", tipo === "drag");
      c.classList.toggle("is-tripa", !!(filme && filme.closest(".tripa")));
    }
    addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      alvoX = e.clientX; alvoY = e.clientY;
      c.classList.remove("is-fora");
      estado(e.target);
    }, { passive: true });
    // A página rola por baixo do mouse parado: confere de novo o que está sob o cursor.
    addEventListener("scroll", () => estado(document.elementFromPoint(alvoX, alvoY)), { passive: true });
    document.addEventListener("pointerleave", () => c.classList.add("is-fora"));
    addEventListener("blur", () => c.classList.add("is-fora"));

    (function passo() {
      const dx = alvoX - x, dy = alvoY - y;
      x += dx * 0.2; y += dy * 0.2;
      giro += (limitar(dx * 0.35, -16, 16) - giro) * 0.15;
      const estica = 1 + Math.min(Math.hypot(dx, dy) / 500, 0.22);
      c.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0) rotate(" + giro.toFixed(2) + "deg) scale(" + estica.toFixed(3) + "," + (2 - estica).toFixed(3) + ")";
      requestAnimationFrame(passo);
    })();
  }

  /* ---------- Player ---------- */
  function embed(link) {
    let m = link.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
    if (m) return "https://www.youtube-nocookie.com/embed/" + m[1] + "?autoplay=1&rel=0";
    m = link.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (m) return "https://player.vimeo.com/video/" + m[1] + "?autoplay=1";
    return null;
  }

  function abrirPlayer(titulo, video, link) {
    const player = $("player");
    const palco = $("playerPalco");
    palco.textContent = "";
    $("playerTitulo").textContent = titulo;
    const endereco = link ? embed(link) : null;
    if (endereco) {
      const quadro = el("iframe");
      quadro.src = endereco;
      quadro.allow = "autoplay; fullscreen; picture-in-picture";
      quadro.allowFullscreen = true;
      quadro.title = titulo;
      palco.appendChild(quadro);
    } else if (video) {
      const filme = el("video");
      filme.src = video;
      filme.controls = true;
      filme.playsInline = true;
      filme.autoplay = true;
      palco.appendChild(filme);
      const tocar = filme.play();
      if (tocar && tocar.catch) tocar.catch(() => {});
    } else if (link) {
      window.open(link, "_blank", "noopener");
      return;
    } else {
      return;
    }
    if (player.showModal) player.showModal(); else player.setAttribute("open", "");
  }

  function prepararPlayer() {
    const player = $("player");
    const limpar = () => { $("playerPalco").textContent = ""; };
    $("playerFechar").addEventListener("click", () => { if (player.close) player.close(); else player.removeAttribute("open"); limpar(); });
    player.addEventListener("close", limpar);
    player.addEventListener("click", (e) => { if (e.target === player) player.close(); });
  }

  /* ---------- Cartão de filme ---------- */
  function cartao(projeto) {
    const a = el("a", "filme");
    a.href = "#";
    a.draggable = false;
    a.setAttribute("data-entra", "");
    a.setAttribute("aria-label", t("Assistir ", "Watch ") + projeto.titulo + (projeto.cliente ? ", " + projeto.cliente : ""));

    const quadro = el("div", "filme__quadro");
    if (projeto.capa) {
      const capa = el("img", "filme__capa");
      capa.src = projeto.capa;
      capa.alt = "";
      capa.loading = "lazy";
      capa.decoding = "async";
      capa.draggable = false;
      quadro.appendChild(capa);
    }
    let preview = null;
    if (projeto.preview) {
      preview = el("video", "filme__preview");
      preview.muted = true;
      preview.loop = true;
      preview.playsInline = true;
      preview.preload = "none";
      preview.setAttribute("aria-hidden", "true");
      quadro.appendChild(preview);
    }
    ["tl", "tr", "bl", "br"].forEach((c) => quadro.appendChild(el("span", "filme__canto filme__canto--" + c)));
    a.appendChild(quadro);

    const dados = el("div", "filme__dados");
    dados.appendChild(el("h3", "filme__titulo", projeto.titulo));
    dados.appendChild(el("span", "burn-label", [projeto.cliente, projeto.ano, projeto.duracao].filter(Boolean).join(" / ")));
    a.appendChild(dados);

    a._rodar = function () {
      if (!preview) return;
      if (!preview.src) preview.src = projeto.preview;
      a.classList.add("is-rodando");
      const tocar = preview.play();
      if (tocar && tocar.catch) tocar.catch(() => {});
    };
    a._parar = function () {
      a.classList.remove("is-rodando");
      if (preview && preview.src) preview.pause();
    };
    if (temHover && !semMovimento) {
      a.addEventListener("pointerenter", a._rodar);
      a.addEventListener("pointerleave", a._parar);
      a.addEventListener("focus", a._rodar);
      a.addEventListener("blur", a._parar);
    }
    a.addEventListener("click", (e) => {
      e.preventDefault();
      if (a.dataset.arrastou === "1") return;
      a._parar();
      abrirPlayer([projeto.cliente, projeto.titulo].filter(Boolean).join(" / "), projeto.video, projeto.link);
    });
    return a;
  }

  /* Em telas de toque não existe hover: roda o preview do cartão mais visível. */
  function previewNoToque(cartoes) {
    if (temHover || semMovimento || !("IntersectionObserver" in window)) return;
    const visiveis = new Map();
    const obs = new IntersectionObserver((itens) => {
      itens.forEach((i) => visiveis.set(i.target, i.intersectionRatio));
      let melhor = null, maior = 0.6;
      visiveis.forEach((razao, no) => { if (razao > maior) { maior = razao; melhor = no; } });
      cartoes.forEach((c) => { if (c === melhor) c._rodar(); else c._parar(); });
    }, { threshold: [0, 0.3, 0.6, 0.8, 1] });
    cartoes.forEach((c) => obs.observe(c));
  }

  /* ---------- Home: a tripa de cases ---------- */
  function montarTripa(projetos) {
    const tripa = $("tripa");
    if (!tripa) return;
    const largos = projetos.filter((p) => p && p.titulo && p.formato !== "9:16");
    let escolhidos = largos.filter((p) => p.destaque);
    if (!escolhidos.length) escolhidos = largos.slice(0, 8);
    const cartoes = escolhidos.map((p) => { const c = cartao(p); c.removeAttribute("data-entra"); tripa.appendChild(c); return c; });
    if (!cartoes.length) { tripa.appendChild(el("p", "aviso", "Os cases entram aqui. Rode o \"Atualizar site\" para comprimir os vídeos.")); return; }

    const passo = (sentido) => {
      const largura = cartoes[0].getBoundingClientRect().width + 20;
      tripa.scrollBy({ left: sentido * largura, behavior: semMovimento ? "auto" : "smooth" });
    };
    $("tripaAnt").addEventListener("click", () => passo(-1));
    $("tripaProx").addEventListener("click", () => passo(1));
    tripa.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); passo(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); passo(-1); }
    });

    // Arrastar com o mouse. Um arrasto não conta como clique no cartão.
    let ativo = false, inicioX = 0, inicioScroll = 0, andou = 0, alvo = null;
    tripa.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      ativo = true; andou = 0; inicioX = e.clientX; inicioScroll = tripa.scrollLeft;
      alvo = e.target.closest(".filme");
      if (alvo) alvo.dataset.arrastou = "0";
    });
    addEventListener("pointermove", (e) => {
      if (!ativo) return;
      const dx = e.clientX - inicioX;
      andou = Math.max(andou, Math.abs(dx));
      if (andou > 6) {
        tripa.classList.add("is-arrastando");
        if (alvo) alvo.dataset.arrastou = "1";
        tripa.scrollLeft = inicioScroll - dx;
      }
    });
    addEventListener("pointerup", () => {
      if (!ativo) return;
      ativo = false;
      const arrastou = tripa.classList.contains("is-arrastando");
      tripa.classList.remove("is-arrastando");
      if (arrastou) {
        // encaixa no cartão mais próximo
        const largura = cartoes[0].getBoundingClientRect().width + 20;
        const pos = tripa.scrollLeft / largura;
        const foi = tripa.scrollLeft - inicioScroll;
        const casa = Math.abs(foi) < 60 ? Math.round(pos) : (foi > 0 ? Math.ceil(pos) : Math.floor(pos));
        tripa.scrollTo({ left: casa * largura, behavior: semMovimento ? "auto" : "smooth" });
        const solto = alvo;
        setTimeout(() => { if (solto) solto.dataset.arrastou = "0"; }, 50);
      }
    });
    previewNoToque(cartoes);
  }

  /* ---------- Página de cases ---------- */
  function montarGrade(projetos) {
    const grade = $("gradeCases");
    if (!grade) return;
    const verticais = $("gradeVerticais");
    const cartoes = [];
    projetos.forEach((p) => {
      if (!p || !p.titulo) return;
      const c = cartao(p);
      cartoes.push(c);
      (p.formato === "9:16" ? verticais : grade).appendChild(c);
    });
    if (verticais.children.length) $("blocoVerticais").hidden = false;
    if (!cartoes.length) grade.appendChild(el("p", "aviso", "Os cases entram aqui. Rode o \"Atualizar site\" para comprimir os vídeos."));
    $("contagem").textContent = cartoes.length ? cartoes.length + t(" filmes", " films") : "";
    previewNoToque(cartoes);
    observar(grade.parentNode);
  }

  /* ---------- Hero ---------- */
  function montarHero(hero) {
    const video = $("heroVideo");
    const secao = $("topo");
    if (!video) return;
    hero = hero || {};
    if (hero.capa) video.poster = hero.capa;
    const fundo = hero.preview || hero.video;
    if (fundo && !semMovimento) {
      video.preload = "auto";
      video.src = fundo;
      video.load(); // carrega e espera parado no primeiro quadro; quem dá o play é o fim da carga
      if (cargaTerminou) tocarHero();
    }
    const botao = $("reelBtn");
    if (hero.video || hero.link) {
      const abrir = () => abrirPlayer("BURN / Reel", hero.video, hero.link);
      secao.addEventListener("click", (e) => { if (!e.target.closest("a")) abrir(); });
    } else {
      botao.hidden = true;
      secao.removeAttribute("data-cursor");
    }
    // O vídeo desliza um pouco contra o mouse.
    if (temHover && !semMovimento) {
      secao.addEventListener("pointermove", (e) => {
        const r = secao.getBoundingClientRect();
        video.style.setProperty("--mx", ((0.5 - (e.clientX - r.left) / r.width) * 26).toFixed(1) + "px");
        video.style.setProperty("--my", ((0.5 - (e.clientY - r.top) / r.height) * 18).toFixed(1) + "px");
      }, { passive: true });
    }
  }

  /* Duas camadas do título: uma inverte o vídeo, a outra tinge de laranja. */
  function tituloInvertido() {
    const pilha = $("heroPilha");
    if (!pilha) return;
    const tinta = el("div", "hero__h1 hero__h1--tinta");
    tinta.setAttribute("aria-hidden", "true");
    tinta.innerHTML = pilha.querySelector("h1").innerHTML;
    pilha.appendChild(tinta);
  }

  /* ---------- Clientes ---------- */
  function montarClientes(clientes) {
    const grade = $("clientesGrade");
    if (!grade || !clientes || !clientes.length) return;
    clientes.forEach((c, i) => {
      const item = el("li", "cliente");
      item.style.setProperty("--i", i);
      if (c.logo) {
        const img = el("img");
        img.src = c.logo; img.alt = c.nome || ""; img.loading = "lazy";
        img.style.setProperty("--i", i);
        item.title = c.nome || "";
        item.appendChild(img);
      } else {
        item.appendChild(el("span", null, c.nome || ""));
      }
      grade.appendChild(item);
    });
    $("clientes").hidden = false;
    observar($("clientes"));
  }

  /* ---------- Frase que se preenche com o scroll ---------- */
  function frase() {
    const p = $("fraseTexto");
    if (!p) return;
    const gotas = [];
    (function andar(pai, fogo) {
      Array.from(pai.childNodes).forEach((filho) => {
        if (filho.nodeType === 3) {
          const pedaco = document.createDocumentFragment();
          filho.textContent.split(/(\s+)/).forEach((parte) => {
            if (!parte) return;
            if (/^\s+$/.test(parte)) { pedaco.appendChild(document.createTextNode(" ")); return; }
            const g = el("span", "gota" + (fogo ? " is-fogo" : ""), parte);
            gotas.push(g);
            pedaco.appendChild(g);
          });
          pai.replaceChild(pedaco, filho);
        } else if (filho.nodeType === 1) {
          andar(filho, fogo || filho.hasAttribute("data-fogo"));
        }
      });
    })(p, false);
    p.querySelectorAll("em").forEach((em) => { em.style.fontStyle = "normal"; });
    if (semMovimento) { gotas.forEach((g) => g.classList.add("is-cheia")); return; }

    let pedido = false;
    function pintar() {
      pedido = false;
      const r = p.getBoundingClientRect();
      const comeco = innerHeight * 0.88, fim = innerHeight * 0.38;
      const progresso = limitar((comeco - r.top) / (comeco - fim + r.height * 0.6), 0, 1);
      const cheias = Math.round(progresso * gotas.length);
      gotas.forEach((g, i) => g.classList.toggle("is-cheia", i < cheias));
    }
    const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(pintar); } };
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("resize", pedir);
    pintar();
  }

  /* ---------- Serviços, processo, galeria e perguntas ---------- */
  function indice(i) { return "[ " + String(i + 1).padStart(2, "0") + " ]"; }

  function montarServicos(servicos, previews) {
    const grade = $("servicosGrade");
    if (!grade) return;
    servicos = servicos || {};
    (servicos.itens || []).forEach((item, i) => {
      const bloco = el("div", "servico");
      bloco.setAttribute("data-entra", "");
      bloco.style.transitionDelay = i * 90 + "ms";
      bloco.appendChild(el("span", "indice", indice(i)));
      bloco.appendChild(el("h3", "h3", item.titulo));
      bloco.appendChild(el("p", null, item.texto));
      grade.appendChild(bloco);
    });
    if (!grade.children.length) { $("servicos").hidden = true; return; }
    // Rodízio: um trecho de cada filme, trocando em corte seco.
    const quadro = $("servicosQuadro");
    const lista = (servicos.videos && servicos.videos.length ? servicos.videos : previews || []).filter(Boolean);
    if (!quadro || !lista.length) { if (quadro) quadro.hidden = true; }
    else if (!semMovimento && "IntersectionObserver" in window) {
      const telas = quadro.querySelectorAll("video");
      const TRECHO = 2600;
      let atual = 0, vez = 0, relogio = null, naTela = false;
      function tocar(tela) { const t = tela.play(); if (t && t.catch) t.catch(() => {}); }
      function proximo() {
        if (!naTela) return;
        const sai = telas[vez % 2], entra = telas[(vez + 1) % 2];
        atual = (atual + 1) % lista.length;
        entra.src = lista[atual];
        entra.loop = true;
        const trocar = () => {
          entra.classList.add("is-no-ar"); sai.classList.remove("is-no-ar"); sai.pause();
          vez++;
          relogio = setTimeout(proximo, TRECHO);
        };
        entra.addEventListener("playing", trocar, { once: true });
        tocar(entra);
      }
      new IntersectionObserver((itens) => {
        itens.forEach((item) => {
          naTela = item.isIntersecting;
          clearTimeout(relogio);
          const tela = telas[vez % 2];
          if (naTela) {
            if (!tela.src) { tela.src = lista[atual]; tela.loop = true; tela.classList.add("is-no-ar"); }
            tocar(tela);
            if (lista.length > 1) relogio = setTimeout(proximo, TRECHO);
          } else {
            telas.forEach((t) => t.pause());
          }
        });
      }, { rootMargin: "100px 0px" }).observe(quadro);
    }
    observar($("servicos"));
  }

  function montarProcesso(etapas) {
    const grade = $("processoGrade");
    if (!grade) return;
    (etapas || []).forEach((item, i) => {
      const li = el("li", "etapa");
      li.style.setProperty("--i", i);
      li.appendChild(el("i"));
      li.appendChild(el("span", "indice", indice(i)));
      li.appendChild(el("h3", "h3", item.titulo));
      li.appendChild(el("p", null, item.texto));
      grade.appendChild(li);
    });
    if (!grade.children.length) $("processo").hidden = true;
  }

  function montarGaleria(projetos) {
    const secao = $("galeria");
    if (!secao) return;
    const capas = projetos.filter((p) => p && p.capa && p.formato !== "9:16").map((p) => p.capa);
    if (capas.length < 6) return;
    const meio = Math.ceil(capas.length / 2);
    [[$("galeriaA"), capas.slice(0, meio)], [$("galeriaB"), capas.slice(meio)]].forEach(([linha, lista]) => {
      for (let copia = 0; copia < 2; copia++) {
        lista.forEach((src) => {
          const img = el("img");
          img.src = src; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
          if (copia) img.setAttribute("aria-hidden", "true");
          linha.appendChild(img);
        });
      }
    });
    secao.hidden = false;
    observar(secao);
  }

  function montarFaq(perguntas) {
    const lista = $("faqLista");
    if (!lista || !perguntas || !perguntas.length) return;
    perguntas.forEach((item) => {
      const d = el("details");
      d.appendChild(el("summary", null, item.pergunta));
      d.appendChild(el("p", null, item.resposta));
      // abre uma de cada vez
      d.addEventListener("toggle", () => { if (d.open) lista.querySelectorAll("details[open]").forEach((o) => { if (o !== d) o.open = false; }); });
      lista.appendChild(d);
    });
    $("faq").hidden = false;
    observar($("faq"));
  }

  /* ---------- Números ---------- */
  const TRACO = 'viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true"';
  const ICONES_NUMEROS = {
    claquete: '<svg ' + TRACO + '><path d="M6 20h36v20H6zM6 10h36v10H6z"/><path d="m12 20 6-10M22 20l6-10M32 20l6-10"/></svg>',
    filme: '<svg ' + TRACO + '><path d="M6 9h36v30H6z"/><path d="M6 16h36M6 32h36M14 9v7M24 9v7M34 9v7M14 32v7M24 32v7M34 32v7"/><path d="m21 20.500 7 3.500-7 3.500z" fill="currentColor" stroke-width="1"/></svg>',
    disco: '<svg ' + TRACO + '><path d="M6 8h36v10H6zM6 19h36v10H6zM6 30h36v10H6z"/><path d="M12 13h8M12 24h8M12 35h8"/><path d="M34 11.500h3v3h-3zM34 22.500h3v3h-3zM34 33.500h3v3h-3z" fill="currentColor" stroke="none"/></svg>',
    relogio: '<svg ' + TRACO + '><circle cx="24" cy="24" r="18"/><path d="M24 12v12l8 5"/></svg>',
  };
  function montarNumeros(numeros) {
    const caixa = $("numeros");
    if (!caixa || !numeros || !numeros.length) return;
    const itens = numeros.map((n) => {
      const bloco = el("div", "numero");
      if (n.icone && ICONES_NUMEROS[n.icone]) bloco.innerHTML = ICONES_NUMEROS[n.icone];
      const valor = el("span", "numero__valor", (semMovimento ? n.valor : 0) + (n.sufixo || ""));
      bloco.appendChild(valor);
      bloco.appendChild(el("span", "burn-label", n.rotulo || ""));
      caixa.appendChild(bloco);
      return { valor, alvo: Number(n.valor) || 0, sufixo: n.sufixo || "" };
    });
    caixa.hidden = false;
    if (semMovimento || !("IntersectionObserver" in window)) {
      itens.forEach((i) => { i.valor.textContent = i.alvo + i.sufixo; });
      return;
    }
    const obs = new IntersectionObserver((entradas) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      obs.disconnect();
      const inicio = performance.now(), duracao = 1400;
      (function passo(agora) {
        const t = Math.min(1, (agora - inicio) / duracao);
        const curva = 1 - Math.pow(1 - t, 4);
        itens.forEach((i) => { i.valor.textContent = Math.round(i.alvo * curva) + i.sufixo; });
        if (t < 1) requestAnimationFrame(passo);
      })(inicio);
    }, { threshold: 0.4 });
    obs.observe(caixa);
  }

  /* ---------- Contato ---------- */
  const ICONES = {
    email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-5.2A8.5 8.5 0 1 1 21 11.5Z"/></svg>',
    local: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>',
    vimeo: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M23.9765 6.4168c-.105 2.338-1.739 5.5429-4.894 9.6088-3.2679 4.247-6.0258 6.3699-8.2898 6.3699-1.409 0-2.578-1.294-3.553-3.881l-1.9179-7.1138c-.719-2.584-1.488-3.878-2.312-3.878-.179 0-.806.378-1.8809 1.132l-1.129-1.457a315.06 315.06 0 003.501-3.1279c1.579-1.368 2.765-2.085 3.5539-2.159 1.867-.18 3.016 1.1 3.447 3.838.465 2.953.789 4.789.971 5.5069.5389 2.45 1.1309 3.674 1.7759 3.674.502 0 1.256-.796 2.265-2.385 1.004-1.589 1.54-2.797 1.612-3.628.144-1.371-.395-2.061-1.614-2.061-.574 0-1.167.121-1.777.391 1.186-3.8679 3.434-5.7568 6.7619-5.6368 2.4729.06 3.6279 1.664 3.4929 4.7969z"/></svg>',
  };

  function montarContato(contato) {
    contato = contato || {};
    const lista = $("contatoDiretos");
    const redes = $("contatoRedes");
    function linha(icone, texto, href) {
      const li = el("li");
      const no = el(href ? "a" : "span", href ? null : "linha");
      no.innerHTML = ICONES[icone];
      no.appendChild(document.createTextNode(texto));
      if (href) { no.href = href; if (/^https?:/.test(href)) { no.target = "_blank"; no.rel = "noopener"; } }
      li.appendChild(no);
      lista.appendChild(li);
    }
    function rede(icone, nome, href) {
      const li = el("li");
      const a = el("a");
      a.href = href; a.target = "_blank"; a.rel = "noopener";
      a.setAttribute("aria-label", nome);
      a.innerHTML = ICONES[icone];
      li.appendChild(a);
      redes.appendChild(li);
    }
    if (contato.cidade) linha("local", contato.cidade);
    if (contato.email) linha("email", contato.email, "mailto:" + contato.email);
    if (contato.whatsapp) linha("whatsapp", contato.whatsapp, "https://wa.me/" + String(contato.whatsapp).replace(/\D/g, ""));
    if (contato.instagram) {
      const usuario = String(contato.instagram).replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/$/, "");
      rede("instagram", "Instagram", "https://www.instagram.com/" + usuario + "/");
    }
    ["linkedin", "vimeo", "youtube"].forEach((nome) => {
      if (contato[nome] && /^https?:\/\//.test(contato[nome])) rede(nome, nome, contato[nome]);
    });
    if (!redes.children.length) redes.hidden = true;

    const form = $("formulario");
    const status = $("formStatus");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nome = $("campoNome").value.trim();
      const email = $("campoEmail").value.trim();
      const mensagem = $("campoMensagem").value.trim();
      if (!nome || !mensagem || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status.textContent = t("Preencha nome, um e-mail válido e o projeto.", "Fill in your name, a valid e-mail and the project.");
        return;
      }
      if (contato.formspree) {
        status.textContent = t("Enviando...", "Sending...");
        try {
          const resposta = await fetch("https://formspree.io/f/" + contato.formspree, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ nome, email, mensagem }),
          });
          if (!resposta.ok) throw new Error("falhou");
          form.reset();
          status.textContent = t("Recebido. A gente responde logo.", "Got it. We'll get back to you soon.");
        } catch (erro) {
          status.textContent = t("Não foi desta vez. Escreva direto para ", "That didn't go through. Write straight to ") + (contato.email || t("a gente", "us")) + ".";
        }
        return;
      }
      if (contato.email) {
        const assunto = encodeURIComponent("Novo projeto — " + nome);
        const corpo = encodeURIComponent(mensagem + "\n\n" + nome + "\n" + email);
        status.textContent = t("Abrindo seu app de e-mail. Se nada abrir, escreva para ", "Opening your e-mail app. If nothing opens, write to ") + contato.email + ".";
        location.href = "mailto:" + contato.email + "?subject=" + assunto + "&body=" + corpo;
      } else {
        status.textContent = "Falta configurar o e-mail de contato em conteudo/site.json.";
      }
    });
  }

  /* ---------- Carrega o conteúdo ---------- */
  async function ler(caminho, padrao) {
    try {
      const resposta = await fetch(caminho, { cache: "no-cache" });
      if (!resposta.ok) throw new Error(resposta.status);
      return await resposta.json();
    } catch (erro) {
      return padrao;
    }
  }

  async function iniciar() {
    EN = (await idioma()) === "en";
    traduzir();
    semViuvas();
    document.querySelectorAll("[data-palavras]").forEach(partirPalavras);
    tituloInvertido();
    abertura(() => {
      const hero = $("heroConteudo");
      if (hero) hero.querySelectorAll(".cantos, .hero__pilha, [data-entra]").forEach((no) => no.classList.add("is-visivel"));
    });
    navegacao();
    cursor();
    prepararPlayer();
    frase();
    observar();

    const [site, todos] = await Promise.all([ler("conteudo/site.json", null), ler("conteudo/projetos.json", null)]);
    // Case desmarcado em "No site" no organizador fica guardado, fora do ar.
    const projetos = todos === null ? null : todos.filter((p) => p && p.ativo !== false);
    const dados = emIngles(site || {});
    montarHero(dados.hero);
    montarClientes(dados.clientes);
    const emDestaque = (projetos || []).filter((p) => p && p.preview && p.formato !== "9:16");
    montarServicos(dados.servicos, (emDestaque.filter((p) => p.destaque).length ? emDestaque.filter((p) => p.destaque) : emDestaque.slice(0, 8)).map((p) => p.preview));
    montarProcesso(dados.processo);
    montarFaq(dados.faq);
    montarNumeros(dados.numeros);
    montarContato(dados.contato);
    if (projetos === null && location.protocol === "file:") {
      const onde = $("tripa") || $("gradeCases");
      onde.appendChild(el("p", "aviso", "Para ver o site neste computador, dê dois cliques em \"Ver site.command\". Abrir o arquivo direto não carrega os vídeos."));
      return;
    }
    semViuvas();
    montarTripa(projetos || []);
    montarGaleria(projetos || []);
    montarGrade(projetos || []);
    semViuvas();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
})();
