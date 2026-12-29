// Diz ao site de que país vem o visitante, pelo endereço de rede (cabeçalho que o Vercel acrescenta).
// O site usa isso para escolher o idioma: Brasil vê português, o resto vê inglês.
export function GET(request) {
  const pais = (request.headers.get("x-vercel-ip-country") || "").toUpperCase();
  return new Response(JSON.stringify({ pais }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
