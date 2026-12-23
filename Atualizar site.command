#!/bin/bash
# BURN — dois cliques: comprime os vídeos novos e publica o site.
cd "$(dirname "$0")" || exit 1

# Onde ficam os originais que estão no ar. Deixe vazio para usar a pasta videos/originais do site.
# O que for movido para "Inativos" (ou sair dessa pasta) sai do site.
ORIGEM="/Volumes/MAG I/Burn/Portfolio/Ativos"

echo "BURN / atualizando o site"
echo

if ! command -v python3 >/dev/null 2>&1; then
  echo "Não encontrei o python3. Instale as ferramentas da Apple com:  xcode-select --install"
  read -r -p "Enter para fechar. "; exit 1
fi

if [ -n "$ORIGEM" ]; then python3 ferramentas/atualizar_videos.py --origem "$ORIGEM"; else python3 ferramentas/atualizar_videos.py; fi
resultado=$?
echo

if [ $resultado -ne 0 ]; then
  echo "Algo não saiu como esperado (veja acima). Nada foi publicado."
  read -r -p "Enter para fechar. "; exit 1
fi

if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  git add -A
  if git diff --cached --quiet; then
    echo "Nada novo para publicar."
  else
    echo "O que mudou:"
    git status --short
    echo
    read -r -p "Publicar no site agora? (s/n) " resposta
    if [ "$resposta" = "s" ] || [ "$resposta" = "S" ]; then
      git commit -q -m "Atualiza o site ($(date '+%d/%m/%Y %H:%M'))" && git push && echo && echo "Publicado. O GitHub leva 1 a 2 minutos para atualizar o site."
    else
      echo "Certo. As mudanças ficaram prontas nesta pasta, sem publicar."
    fi
  fi
else
  echo "Esta pasta ainda não está ligada ao GitHub. Veja o passo a passo no README.md."
fi
echo
read -r -p "Enter para fechar. "
