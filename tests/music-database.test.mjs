import test from 'node:test';
import assert from 'node:assert/strict';
import {mapCatalogRow,catalogDatabaseStats,fetchPublicMusicCatalog} from '../src/music-database.js';

test('Banco: converte linha pública sem incluir conteúdo privado',()=>{
 const row={source_key:'trend:BR:123',source:'apple-charts',kind:'reference',
  title:'Exemplo',artist:'Dupla',genre:'Sertanejo',rhythm:'sertanejo',
  country:'unknown',market_country:'BR',license_label:'Somente referência',
  ready:false,download_allowed:false,chart_rank:1,days_charted:3,year_points:90};
 const mapped=mapCatalogRow(row);
 assert.equal(mapped.id,'trend:BR:123');
 assert.equal(mapped.marketCountry,'BR');
 assert.equal(mapped.ready,false);
 assert.equal(mapped.yearPoints,90);
 assert.equal(Object.keys(mapped).includes('storage_path'),false);
 const stats=catalogDatabaseStats([mapped,{...mapped,source:'ultrastar',kind:'karaoke',ready:true,downloadAllowed:true}]);
 assert.equal(stats.total,2);
 assert.equal(stats.hits,1);
 assert.equal(stats.licensed,1);
});
test('Banco: consulta pública com chave publicável e cache local',async()=>{
 let asked=0,save='';
 const orig=globalThis.localStorage;
 globalThis.localStorage={setItem:(k,v)=>{save=v;},getItem:()=>save};
 try{
  const db=await fetchPublicMusicCatalog({fetchFn:async (url,options)=>{
   asked++;
   assert.match(url,/\/rest\/v1\/ks_music_catalog\?/);
   assert.ok(options.headers.apikey.startsWith('sb_publishable_'));
   assert.equal(options.headers.Authorization,undefined);
   return new Response(JSON.stringify([{source_key:'ultrastar:1',source:'ultrastar',kind:'karaoke',
     title:'Música',artist:'Artista',ready:true,download_allowed:true}]),{status:200});
  }});
  assert.equal(asked,1);
  assert.equal(db.fromCache,false);
  assert.equal(db.rows.length,1);
  assert.equal(db.rows[0].kind,'karaoke');
 }finally{globalThis.localStorage=orig;}
});
