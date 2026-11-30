import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import handler from './src/index.js';

const base = resolve('./public');
const types = {'.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.pdf':'application/pdf','.html':'text/html'};
const fakeAssets = {
  async fetch(request) {
    const pathname = new URL(request.url).pathname;
    const filePath = resolve(base, '.'+pathname);
    if(!filePath.startsWith(base+'/')) return new Response('Not found',{status:404});
    try {
      const file = await readFile(filePath);
      return new Response(file,{headers:{'Content-Type':types[extname(filePath)]||'application/octet-stream'}});
    } catch { return new Response('Not found',{status:404}); }
  }
};
const headers = { Authorization:'Basic '+Buffer.from('avaliacao:senha-teste-erp-superforte').toString('base64')};
const env={ASSETS:fakeAssets,ERP_PREVIEW_PASSWORD:'senha-teste-erp-superforte'};
async function get(path, option={}) {return handler.fetch(new Request('https://erp-gaucho-preview.example'+path,option),env)}
const routes=['/','/assets/styles.css','/assets/app.js','/assets/formularios/peao-original.pdf','/assets/formularios/prenda-original.webp','/snapshots/health.json','/api/health','/api/participantes/1/medidas/peao','/api/formularios'];
for(const route of routes) {
  let bad=await get(route);
  assert.equal(bad.status,401,`rota sem senha liberada: ${route}`);
  const r=await get(route,{headers});
  assert.equal(r.status,200,`rota com senha: ${route}`);
  assert.equal(r.headers.get('Cache-Control'),'private, no-store, max-age=0');
}
let r=await get('/api/health',{headers});
assert.equal((await r.json()).read_only,true);
assert.equal((await get('/api/clientes',{headers})).status,200);
assert.equal((await get('/api/participantes/1/medidas/peao/pdf',{headers})).status,200);
assert.equal((await get('/api/participantes/1/medidas/prenda/pdf',{headers})).status,404);
assert.equal((await get('/api/clientes',{method:'POST',headers})).status,403);
assert.equal((await get('/api/financeiro',{method:'PATCH',headers})).status,403);
assert.equal((await get('/api/health',{headers:{Authorization:'Basic '+Buffer.from('avaliacao:senha-errada').toString('base64')}})).status,401);
const weak={...env,ERP_PREVIEW_PASSWORD:'curta'};
assert.equal((await handler.fetch(new Request('https://x.example/'),weak)).status,503);
console.log(`OK: ${routes.length} rotas protegidas, GET de API, PDF, escrita bloqueada e senha obrigatória.`);
