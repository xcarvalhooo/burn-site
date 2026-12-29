#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
BURN — organizador de cases.

Abre uma tela no navegador para arrastar os filmes e mudar a ordem, editar título,
cliente e ano, e marcar quais aparecem na tripa da home. Ao salvar, grava
conteudo/projetos.json (a versão anterior fica em conteudo/projetos.anterior.json).

Roda só neste computador (127.0.0.1). Feche a janela do Terminal para encerrar.
"""

import json
import shutil
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
PROJETOS = RAIZ / "conteudo" / "projetos.json"
ANTERIOR = RAIZ / "conteudo" / "projetos.anterior.json"
PORTA = 8421
EDITAVEIS = {"titulo": str, "cliente": str, "categoria": str, "destaque": bool, "ativo": bool}


class Pedido(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def responder(self, codigo, corpo):
        dados = json.dumps(corpo, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(dados)))
        self.end_headers()
        self.wfile.write(dados)

    def do_POST(self):
        if self.path != "/salvar":
            return self.responder(404, {"erro": "caminho desconhecido"})
        origem = self.headers.get("Origin", "")
        if origem and origem not in (f"http://localhost:{PORTA}", f"http://127.0.0.1:{PORTA}"):
            return self.responder(403, {"erro": "origem não permitida"})
        try:
            tamanho = int(self.headers.get("Content-Length", "0"))
            recebido = json.loads(self.rfile.read(min(tamanho, 2_000_000)).decode("utf-8"))
            atuais = json.loads(PROJETOS.read_text(encoding="utf-8"))
            por_slug = {p["slug"]: p for p in atuais}
            novos, vistos = [], set()
            for item in recebido:
                projeto = por_slug.get(item.get("slug"))
                if not projeto or projeto["slug"] in vistos:
                    continue
                vistos.add(projeto["slug"])
                # Só mexe nos campos de texto e no destaque; os arquivos de vídeo não mudam por aqui.
                for campo, tipo in EDITAVEIS.items():
                    if campo in item and isinstance(item[campo], tipo):
                        projeto[campo] = item[campo].strip() if tipo is str else item[campo]
                ano = item.get("ano")
                if isinstance(ano, int) and 1990 <= ano <= 2100:
                    projeto["ano"] = ano
                elif ano in ("", None):
                    projeto.pop("ano", None)
                novos.append(projeto)
            # Filme que não veio na lista continua no fim: nada some por engano.
            novos += [p for p in atuais if p["slug"] not in vistos]
            shutil.copyfile(PROJETOS, ANTERIOR)
            PROJETOS.write_text(json.dumps(novos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            self.responder(200, {"ok": True, "total": len(novos)})
        except Exception as erro:  # mostra o motivo na tela em vez de quebrar
            self.responder(400, {"erro": str(erro)})


def main():
    if not PROJETOS.exists():
        print("Ainda não há filmes. Rode o \"Atualizar site\" primeiro.")
        return 1
    try:
        servidor = ThreadingHTTPServer(("127.0.0.1", PORTA), partial(Pedido, directory=str(RAIZ)))
    except OSError:
        print(f"O organizador já parece estar aberto (porta {PORTA} em uso).")
        webbrowser.open(f"http://localhost:{PORTA}/ferramentas/organizar.html")
        return 0
    endereco = f"http://localhost:{PORTA}/ferramentas/organizar.html"
    print("BURN / organizador de cases")
    print(f"Aberto em {endereco}")
    print("Feche esta janela para encerrar.")
    if "--sem-abrir" not in sys.argv:
        threading.Timer(0.6, lambda: webbrowser.open(endereco)).start()
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
