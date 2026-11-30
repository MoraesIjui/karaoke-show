import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogRow,chartRows,prepareCatalog,syncDatabase} from '../tools/sync-catalog-db.mjs';
const repertoire={items:[{id:'ultrastar:teste',source:'ultrastar',kind:'karaoke',title:'Música Livre',
 artist:'Artista A',genre:'Rock',ready:true,downloadAllowed:true,audioFile:'audio.mp3',
 folder:'Creative Commons/Artista - Musica',audioBytes:12345,license:'CC BY-NC 3.0'}]};
const trends={generatedAt:'2026-11-30T14:00:00.000Z',items:[{
 id:'trend:BR:123',source:'apple-charts',kind:'reference',title:'Hit Atual',artist:'Dupla',
 marketCountry:'BR',chartRank:1,yearPoints:200,releaseDate:'2026-11-20',ready:false,downloadAllowed:false}]};
test('Sincronizador mapeia referência comercial sem permitir download',()=>{
 const item=catalogRow(trends.items[0]);
 assert.equal(item.ready,false);
 assert.equal(item.download_allowed,false);
 assert.equal(item.chart_rank,1);
 assert.equal(item.release_date,'2026-11-20');
});
test('Sincronizador prepara duas músicas e apenas um histórico real',()=>{
 const {rows,charts,day}=prepareCatalog(repertoire,trends);
 assert.equal(rows.length,2);
 assert.equal(day,'2026-11-30');
 assert.equal(charts.length,1);
 assert.equal(charts[0].chart_rank,1);
 assert.equal(rows.find(x=>x.source==='ultrastar').download_allowed,true);
});
test('Chave privilegiada não é enviada ao aplicativo, só ao job e em endpoints Supabase',async()=>{
 const calls=[],secret='token_servidor_falso_abcdefghijklmnopqrstuvwxyz';
 const fetchFn=async(url,options)=>{
  calls.push({url,method:options.method,auth:options.headers.Authorization,body:JSON.parse(options.body)});
  return new Response('',{status:201});
 };
 const result=await syncDatabase({url:'https://test123.supabase.co',key:secret,repertoire,trends,fetchFn});
 assert.deepEqual(result,{catalogRows:2,chartRows:1});
 assert.equal(calls.length,3);
 assert.ok(calls.every(x=>x.url.startsWith('https://test123.supabase.co/rest/v1/')));
 assert.ok(calls.every(x=>x.auth==='Bearer '+secret));
 assert.ok(calls.some(x=>x.url.includes('/ks_music_chart_history?')));
 assert.ok(calls.every(x=>!x.body.some?.(item=>item.audioBlob)));
});
test('Sincronizador recusa execução sem segredo do serviço',async()=>{
 await assert.rejects(syncDatabase({url:'https://test123.supabase.co',key:'',repertoire,trends}),/SUPABASE_SERVICE_ROLE_KEY/);
});
