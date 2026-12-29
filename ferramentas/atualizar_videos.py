#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
BURN — prepara os vídeos para o site.

Como usar
---------
1. Solte os vídeos finalizados em  videos/originais/
   (ou aponte para outra pasta, como um HD externo:  --origem "/Volumes/MAG I/Burn/Portfolio/Ativos")
   Tirou o vídeo dessa pasta, ele sai do site na próxima rodada.
   Padrão de nome:  "Cliente - Título do filme (2026).mp4"
   Cliente, título e ano são preenchidos sozinhos. O ano entre parênteses é opcional.
   Um arquivo chamado  "showreel.mp4"  vira o vídeo de fundo da abertura do site.
2. Rode este script (ou dê dois cliques em "Atualizar site.command").
3. Ajuste títulos, cliente, categoria e ordem em  conteudo/projetos.json

O que ele gera para cada vídeo, em videos/web/
----------------------------------------------
  <nome>.mp4           filme completo, H.264 até 1080p, no máximo ~45 MB
  <nome>-preview.mp4   trecho mudo de 8 s para o hover (cerca de 1 MB)
  <nome>.jpg           capa

Os originais NÃO vão para o GitHub (ficam fora pelo .gitignore).
Precisa de ffmpeg instalado:  brew install ffmpeg
"""

import argparse
import json
import re
import shutil
import subprocess
import sys
import unicodedata
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ORIGINAIS = RAIZ / "videos" / "originais"
WEB = RAIZ / "videos" / "web"
PROJETOS = RAIZ / "conteudo" / "projetos.json"
SITE = RAIZ / "conteudo" / "site.json"
CACHE = WEB / ".cache.json"
IGNORADOS = RAIZ / "conteudo" / "ignorados.json"

EXTENSOES = {".mp4", ".mov", ".m4v", ".mkv", ".mxf", ".avi", ".webm"}

LIMITE_MB = 45          # tamanho máximo do filme completo (o GitHub recusa acima de 100 MB)
TETO_KBPS = 2500        # bitrate de vídeo máximo, mesmo em filmes curtos
PISO_KBPS = 900         # abaixo disso a imagem sofre: melhor usar link do Vimeo/YouTube
AUDIO_KBPS = 128
PREVIEW_SEGUNDOS = 8
SHOWREEL_PREVIEW_SEGUNDOS = 20
ALERTA_PASTA_MB = 800   # o GitHub Pages aceita sites de até 1 GB


def falar(texto=""):
    print(texto, flush=True)


def nfc(texto):
    """O macOS guarda nomes com acento decomposto; isto iguala as duas formas na comparação."""
    return unicodedata.normalize("NFC", texto)


def slug(texto):
    sem_acento = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sem_acento.lower()).strip("-") or "video"


def rodar(args):
    resultado = subprocess.run(args, capture_output=True, text=True)
    if resultado.returncode != 0:
        raise RuntimeError(resultado.stderr.strip().splitlines()[-1] if resultado.stderr.strip() else "ffmpeg falhou")
    return resultado.stdout


def analisar(arquivo):
    """Largura, altura (já considerando rotação de celular) e duração em segundos."""
    saida = rodar([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_streams", "-show_format", "-of", "json", str(arquivo),
    ])
    dados = json.loads(saida)
    faixa = dados["streams"][0]
    largura, altura = int(faixa["width"]), int(faixa["height"])
    rotacao = 0
    if "tags" in faixa and "rotate" in faixa["tags"]:
        rotacao = int(float(faixa["tags"]["rotate"]))
    for lado in faixa.get("side_data_list", []):
        if "rotation" in lado:
            rotacao = int(float(lado["rotation"]))
    if abs(rotacao) % 180 == 90:
        largura, altura = altura, largura
    duracao = float(dados["format"]["duration"])
    tem_audio = bool(rodar([
        "ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", str(arquivo),
    ]).strip())
    return largura, altura, duracao, tem_audio


def formato_de(largura, altura):
    proporcao = largura / altura
    if proporcao < 0.8:
        return "9:16"
    if proporcao < 1.2:
        return "1:1"
    return "16:9"


def escala(largura, altura, maior_lado):
    """Filtro que reduz para caber em maior_lado sem nunca ampliar; dimensões pares."""
    if max(largura, altura) <= maior_lado:
        return "scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1"
    if largura >= altura:
        return f"scale={maior_lado}:-2,setsar=1"
    return f"scale=-2:{maior_lado},setsar=1"


def ler_json(caminho, padrao):
    if caminho.exists():
        with open(caminho, encoding="utf-8") as f:
            return json.load(f)
    return padrao


def gravar_json(caminho, dados):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with open(caminho, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)
        f.write("\n")


def mb(caminho):
    return caminho.stat().st_size / (1024 * 1024)


def texto_duracao(segundos):
    s = int(round(segundos))
    return f"{s // 60:02d}:{s % 60:02d}"


def codificar(original, nome, largura, altura, duracao, tem_audio, inicio_preview, segundos_preview, so_preview=False):
    filme = WEB / f"{nome}.mp4"
    preview = WEB / f"{nome}-preview.mp4"
    capa = WEB / f"{nome}.jpg"

    # Filme completo: qualidade constante com teto de bitrate calculado pela duração.
    audio = AUDIO_KBPS if tem_audio else 0
    kbps = int(min(TETO_KBPS, LIMITE_MB * 8 * 1024 / max(duracao, 1) - audio))
    apertado = kbps < PISO_KBPS
    kbps = max(kbps, 300)
    comando = [
        "ffmpeg", "-v", "error", "-y", "-i", str(original),
        "-map", "0:v:0", "-vf", escala(largura, altura, 1920),
        "-c:v", "libx264", "-preset", "medium", "-crf", "24",
        "-maxrate", f"{kbps}k", "-bufsize", f"{kbps * 2}k",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    ]
    if tem_audio:
        comando += ["-map", "0:a:0", "-c:a", "aac", "-b:a", f"{AUDIO_KBPS}k", "-ac", "2"]
    # Filme com link (Vimeo/YouTube) toca de lá: o site só precisa do preview e da capa.
    if not so_preview:
        rodar(comando + [str(filme)])

    # Preview mudo para o hover.
    inicio = min(max(inicio_preview, 0), max(duracao - 1, 0))
    rodar([
        "ffmpeg", "-v", "error", "-y", "-ss", f"{inicio:.2f}", "-i", str(original),
        "-t", str(segundos_preview), "-an", "-map", "0:v:0",
        "-vf", escala(largura, altura, 1280 if segundos_preview > PREVIEW_SEGUNDOS else 960),
        "-c:v", "libx264", "-preset", "slow", "-crf", "28",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(preview),
    ])

    # Capa.
    rodar([
        "ffmpeg", "-v", "error", "-y", "-ss", f"{min(inicio + 1, max(duracao - 0.1, 0)):.2f}", "-i", str(original),
        "-frames:v", "1", "-vf", escala(largura, altura, 1600), "-q:v", "4", str(capa),
    ])
    return filme, preview, capa, apertado


def main():
    parser = argparse.ArgumentParser(description="Prepara os vídeos de videos/originais para o site da BURN.")
    parser.add_argument("--refazer", action="store_true", help="recodifica tudo, mesmo o que já está pronto")
    parser.add_argument("--confirmar", action="store_true", help="permite tirar do site mais da metade dos filmes de uma vez")
    parser.add_argument("--origem", help="pasta onde estão os originais (padrão: videos/originais). Subpastas entram também.")
    opcoes = parser.parse_args()

    for programa in ("ffmpeg", "ffprobe"):
        if not shutil.which(programa):
            falar("Não encontrei o ffmpeg neste computador.")
            falar("Instale com:  brew install ffmpeg   (precisa do Homebrew: https://brew.sh)")
            return 1

    ORIGINAIS.mkdir(parents=True, exist_ok=True)
    WEB.mkdir(parents=True, exist_ok=True)
    origem = Path(opcoes.origem).expanduser() if opcoes.origem else ORIGINAIS
    if not origem.is_dir():
        falar(f"Não encontrei a pasta de originais: {origem}")
        falar("Se ela fica num HD externo, confira se ele está conectado.")
        return 1

    ignorados = {nfc(n) for n in ler_json(IGNORADOS, [])}
    arquivos = sorted(
        a for a in origem.rglob("*")
        if a.is_file() and a.suffix.lower() in EXTENSOES and not a.name.startswith(".")
        and nfc(a.relative_to(origem).as_posix()) not in ignorados
    )
    if not arquivos:
        falar(f"Nenhum vídeo em {origem}. Solte os arquivos lá e rode de novo.")
        return 0

    projetos = ler_json(PROJETOS, [])
    site = ler_json(SITE, {})
    cache = ler_json(CACHE, {})
    por_slug = {p.get("slug"): p for p in projetos}
    por_original = {nfc(p["original"]): p for p in projetos if p.get("original")}

    novos, refeitos, erros, avisos, removidos = [], [], [], [], []

    for original in arquivos:
        relativo = original.relative_to(origem)
        # Arquivo dentro de subpasta ganha o nome da pasta na frente: "Volks Golf - Timeline 1".
        rotulo = nfc(" - ".join(list(relativo.parts[:-1]) + [original.stem]))
        entrada = por_original.get(nfc(relativo.as_posix()))
        nome = entrada["slug"] if entrada else slug(rotulo)
        eh_showreel = nome == "showreel"
        entrada = entrada or por_slug.get(nome)
        try:
            largura, altura, duracao, tem_audio = analisar(original)
        except Exception as erro:
            erros.append(f"{original.name}: não consegui ler ({erro})")
            continue

        segundos_preview = SHOWREEL_PREVIEW_SEGUNDOS if eh_showreel else PREVIEW_SEGUNDOS
        if eh_showreel:
            inicio = float(site.get("hero", {}).get("previewInicio", 0))
        elif entrada and "previewInicio" in entrada:
            inicio = float(entrada["previewInicio"])
        else:
            inicio = round(duracao * 0.2, 1)

        assinatura = {"mtime": int(original.stat().st_mtime), "bytes": original.stat().st_size, "inicio": inicio}
        # Com link do Vimeo/YouTube no projeto, o filme completo não é comprimido nem guardado no site.
        so_preview = bool(entrada and str(entrada.get("link") or "").strip()) and not eh_showreel
        necessarios = (f"{nome}-preview.mp4", f"{nome}.jpg") if so_preview else (f"{nome}.mp4", f"{nome}-preview.mp4", f"{nome}.jpg")
        prontos = all((WEB / n).exists() for n in necessarios)
        if prontos and nome not in cache and not opcoes.refazer:
            cache[nome] = assinatura  # já veio comprimido com o site: adota sem refazer
            gravar_json(CACHE, cache)
        precisa = opcoes.refazer or not prontos or cache.get(nome) != assinatura

        if precisa:
            falar(f"Comprimindo  {original.name}  ({mb(original):.0f} MB, {texto_duracao(duracao)}) ...")
            try:
                filme, preview, capa, apertado = codificar(
                    original, nome, largura, altura, duracao, tem_audio, inicio, segundos_preview, so_preview)
            except Exception as erro:
                erros.append(f"{original.name}: {erro}")
                continue
            cache[nome] = assinatura
            gravar_json(CACHE, cache)
            if so_preview:
                falar(f"   preview {mb(preview):.1f} MB (o filme toca pelo link)")
            else:
                falar(f"   filme {mb(filme):.1f} MB · preview {mb(preview):.1f} MB")
            if so_preview:
                pass
            elif mb(filme) > 95:
                avisos.append(f"{nome}.mp4 ficou com {mb(filme):.0f} MB. O GitHub recusa acima de 100 MB: use um link do Vimeo/YouTube no campo \"link\".")
            elif apertado:
                avisos.append(f"{original.name} é longo ({texto_duracao(duracao)}): para caber em {LIMITE_MB} MB a qualidade caiu. Considere colocar um link do Vimeo/YouTube no campo \"link\" do projeto.")
            (refeitos if entrada or eh_showreel else novos).append(nome)

        tecnicos = {
            "video": f"videos/web/{nome}.mp4" if (WEB / f"{nome}.mp4").exists() else "",
            "preview": f"videos/web/{nome}-preview.mp4",
            "capa": f"videos/web/{nome}.jpg",
        }

        if eh_showreel:
            hero = site.setdefault("hero", {})
            hero.update(tecnicos)
            hero.pop("exemplo", None)
            hero.setdefault("previewInicio", inicio)
            continue

        tecnicos.update({"formato": formato_de(largura, altura), "duracao": texto_duracao(duracao)})
        if entrada:
            entrada.update(tecnicos)
        else:
            partes = [p.strip() for p in re.split(r"\s+[-–—]\s+", rotulo, maxsplit=1)]
            cliente, titulo = (partes[0], partes[1]) if len(partes) == 2 else ("", rotulo.strip())
            # "Título (2024)" no fim do nome vira o ano do projeto.
            com_ano = re.search(r"\s*\(((?:19|20)\d{2})\)\s*$", titulo)
            ano = int(com_ano.group(1)) if com_ano else date.today().year
            if com_ano:
                titulo = titulo[:com_ano.start()].strip()
            entrada = {
                "slug": nome,
                "original": nfc(relativo.as_posix()),
                "titulo": titulo,
                "cliente": cliente,
                "categoria": "",
                "ano": ano,
                "destaque": False,
                "previewInicio": inicio,
                "link": "",
            }
            entrada.update(tecnicos)
            projetos.insert(0, entrada)
            por_slug[nome] = entrada
            if nome not in novos:
                novos.append(nome)

    # Quem saiu da pasta de originais (foi para "Inativos", por exemplo) sai do site.
    presentes = {nfc(a.relative_to(origem).as_posix()) for a in arquivos}
    saem = [p for p in projetos if p.get("original") and nfc(p["original"]) not in presentes]
    if saem and len(saem) > len(projetos) / 2 and not opcoes.confirmar:
        avisos.append(f"{len(saem)} dos {len(projetos)} filmes do site não estão mais em {origem}. Por segurança não tirei nenhum. "
                      "Se é isso mesmo, rode de novo com --confirmar.")
    elif saem:
        for p in saem:
            for chave in ("video", "preview", "capa"):
                arquivo = RAIZ / p.get(chave, "")
                if p.get(chave) and arquivo.is_file() and arquivo.parent == WEB:
                    arquivo.unlink()
            cache.pop(p.get("slug"), None)
            removidos.append(p.get("titulo") or p.get("slug"))
        projetos[:] = [p for p in projetos if p not in saem]
        gravar_json(CACHE, cache)

    # Os filmes de exemplo que vieram com o site saem quando entra o primeiro filme de verdade.
    exemplos = [p for p in projetos if p.get("exemplo")]
    if exemplos and any(not p.get("exemplo") for p in projetos):
        for p in exemplos:
            for chave in ("video", "preview", "capa"):
                arquivo = RAIZ / p.get(chave, "")
                if p.get(chave) and arquivo.is_file() and arquivo.parent == WEB:
                    arquivo.unlink()
        projetos[:] = [p for p in projetos if not p.get("exemplo")]
        falar(f"Tirei os {len(exemplos)} filmes de exemplo.")

    gravar_json(PROJETOS, projetos)
    if site:
        gravar_json(SITE, site)

    total = sum(mb(a) for a in WEB.iterdir() if a.is_file())
    falar()
    falar(f"Pronto. {len(novos)} novo(s), {len(refeitos)} refeito(s), {len(removidos)} retirado(s), {len(projetos)} projeto(s) no site.")
    if removidos:
        falar("Saíram do site (o original não está mais na pasta de ativos):")
        for n in removidos:
            falar(f"   - {n}")
    falar(f"A pasta videos/web está com {total:.0f} MB.")
    if total > ALERTA_PASTA_MB:
        avisos.append(f"videos/web passou de {ALERTA_PASTA_MB} MB. O GitHub Pages aceita sites de até 1 GB: mova os filmes mais longos para Vimeo/YouTube (campo \"link\").")
    if novos:
        falar("Novos projetos (confira título, cliente e categoria em conteudo/projetos.json):")
        for n in novos:
            falar(f"   - {n}")
    for aviso in avisos:
        falar(f"ATENÇÃO: {aviso}")
    for erro in erros:
        falar(f"ERRO: {erro}")
    return 1 if erros else 0


if __name__ == "__main__":
    sys.exit(main())
