#!/bin/bash
# BURN — dois cliques: abre a tela para ordenar os filmes, editar títulos e marcar os destaques.
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  echo "Não encontrei o python3. Instale as ferramentas da Apple com:  xcode-select --install"
  read -r -p "Enter para fechar. "; exit 1
fi
python3 ferramentas/organizar.py
