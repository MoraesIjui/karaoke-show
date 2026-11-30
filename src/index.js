// RAIZ ERP / Cloudflare: demonstracao ficticia, SEM escrita e SEM banco real.
const SAFE_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
};

function securedResponse(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SAFE_HEADERS)) headers.set(key, value);
  return new Response(response.body, { status: response.status, headers });
}

async function sameSecret(candidate, expected) {
  const enc = new TextEncoder();
  const values = await Promise.all([candidate, expected].map(v => crypto.subtle.digest('SHA-256', enc.encode(v))));
  const a = new Uint8Array(values[0]), b = new Uint8Array(values[1]);
  let difference = 0;
  for(let i=0;i<a.length;i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

async function authorized(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if(!auth.startsWith('Basic ')) return false;
  try {
    const raw = atob(auth.slice(6));
    const colon = raw.indexOf(':');
    if (colon < 1) return false;
    const user = raw.slice(0, colon);
    const password = raw.slice(colon+1);
    return user === 'avaliacao' && await sameSecret(password, env.ERP_PREVIEW_PASSWORD);
  } catch { return false; }
}

async function asset(request, env, pathname) {
  const url = new URL(request.url);
  url.pathname = pathname;
  url.search = '';
  return env.ASSETS.fetch(new Request(url, { method: request.method }));
}

export default {
  async fetch(request, env) {
    if(!env.ERP_PREVIEW_PASSWORD || env.ERP_PREVIEW_PASSWORD.length < 14) {
      return securedResponse(new Response('Prévia desabilitada: configure uma senha forte no secret ERP_PREVIEW_PASSWORD.', {status:503}));
    }
    if(!(await authorized(request, env))) {
      return securedResponse(new Response('Acesso exclusivo à avaliação do RAIZ ERP.', {
        status:401, headers:{'WWW-Authenticate':'Basic realm="RAIZ ERP - Avaliacao", charset="UTF-8"'}
      }));
    }
    if(!['GET','HEAD'].includes(request.method)) {
      return securedResponse(Response.json({detail:'A demonstração não permite gravações.'},{status:403}));
    }
    const pathname = new URL(request.url).pathname;
    if(pathname.startsWith('/api/')) {
      if(pathname.endsWith('/pdf')) {
        const m=pathname.match(/^\/api\/participantes\/(\d+)\/medidas\/(prenda|peao)\/pdf$/);
        if(!m) return securedResponse(Response.json({detail:'Não encontrado'},{status:404}));
        const r=await asset(request,env,`/fichas-preenchidas/${m[1]}_${m[2]}.pdf`);
        return securedResponse(r.status === 404 ? Response.json({detail:'Ficha ainda não preenchida na base de demonstração.'},{status:404}):r);
      }
      const key=pathname.slice(5).replaceAll('/','_');
      if(!/^[a-z0-9_-]+$/i.test(key)) return securedResponse(Response.json({detail:'Rota inválida'},{status:404}));
      const r=await asset(request,env,`/snapshots/${key}.json`);
      return securedResponse(r.status===404 ? Response.json({detail:'Consulta indisponível na prévia.'},{status:404}):r);
    }
    if(pathname === '/') return securedResponse(await asset(request,env,'/index.html'));
    return securedResponse(await env.ASSETS.fetch(request));
  }
};
