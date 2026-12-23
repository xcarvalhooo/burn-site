#!/bin/bash
# BURN — dois cliques: abre o site neste computador para conferir antes de publicar.
cd "$(dirname "$0")" || exit 1
PORTA=8420
echo "Site aberto em http://localhost:$PORTA  (feche esta janela para parar)"
( sleep 1; open "http://localhost:$PORTA" ) &
python3 -m http.server $PORTA
