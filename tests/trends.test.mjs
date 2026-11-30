import test from 'node:test';
import assert from 'node:assert/strict';
import {MARKETS,inferRhythm,recentRelease,parseAppleRSS,parseItunesSearch,
 updateTrendHistory,combineTrendFeeds,fetchAppleCharts,fetchRecentSearch,syncMusicTrends}
from '../tools/sync-music-trends.mjs';

const now=new Date('2026-11-30T15:00:00Z');
const apple={feed:{results:[
 {id:'12345',name:'Noite de Vanera',artistName:'Grupo Gaúcho',url:'https://music.apple.com/br/album/noite/12345',
 releaseDate:'2026-11-26',genres:[{name:'Gaúcha'},{name:'Music'}]},
 {id:'12346',name:'Hit de Rock',artistName:'Banda BR',url:'https://music.apple.com/br/album/rock/12346',
 releaseDate:'2024-02-26',genres:[{name:'Rock'}]}
]}};
const itunes={results:[
 {trackId:12345,trackName:'Noite de Vanera',artistName:'Grupo Gaúcho',
  trackViewUrl:'https://music.apple.com/br/album/noite/12345',
  releaseDate:'2026-11-26T00:00:00Z',primaryGenreName:'Gaúcha'},
 {trackId:22222,trackName:'Novo Sertanejo',artistName:'Dupla Exemplo',
  trackViewUrl:'https://music.apple.com/br/album/sertanejo/22222',
  releaseDate:'2026-11-20T00:00:00Z',primaryGenreName:'Sertanejo'},
 {trackId:22223,trackName:'Velho Sertanejo',artistName:'Dupla Antiga',
  releaseDate:'2020-01-01',primaryGenreName:'Sertanejo'}
]};
test('Gêneros são inferidos somente de etiquetas de fonte, não do termo da pesquisa',()=>{
 assert.equal(inferRhythm('Música Gaúcha'),'gaucha');
 assert.equal(inferRhythm('Sertanejo'),'sertanejo');
 assert.equal(inferRhythm('Samba'),'samba');
 assert.equal(inferRhythm('Brazilian'),'other');
 assert.equal(inferRhythm('Pagode'),'pagode');
});
test('Data futura ou antiga não vira lançamento recente',()=>{
 assert.equal(recentRelease('2026-11-26',now),true);
 assert.equal(recentRelease('2020-01-01',now),false);
 assert.equal(recentRelease('2030-01-01',now),false);
 assert.equal(recentRelease('',now),false);
});
test('Feed Apple cria referências, nunca áudio ou karaokê pronto',()=>{
 const got=parseAppleRSS(apple,'BR',{now});
 assert.equal(got.length,2);
 assert.equal(got[0].id,'trend:BR:12345');
 assert.equal(got[0].chartRank,1);
 assert.equal(got[0].rhythm,'gaucha');
 assert.equal(got[0].isNew,true);
 assert.equal(got[0].country,'unknown');
 assert.equal(got[0].marketCountry,'BR');
 assert.equal(got[0].downloadAllowed,false);
 assert.equal(got[0].ready,false);
 assert.equal(got[1].isNew,false);
});
test('API iTunes só aceita datas recentes e preserva identificação por mercado',()=>{
 const got=parseItunesSearch(itunes,'BR',{now});
 assert.equal(got.length,2);
 assert.equal(got[1].rhythm,'sertanejo');
 assert.equal(got[0].source,'itunes-search');
 assert.equal(got[0].chartRank,null);
});
test('Histórico diário evita somar duas vezes e muda no dia seguinte',()=>{
 const charts=parseAppleRSS(apple,'BR',{now});
 const first=updateTrendHistory(null,{charts,now});
 assert.equal(first.entries[0].days,1);
 const again=updateTrendHistory(first,{charts,now});
 assert.equal(again.entries[0].days,1);
 const nextDay=updateTrendHistory(again,{charts,now:new Date('2026-12-01T14:00:00Z')});
 assert.equal(nextDay.entries[0].days,2);
 const nextYear=updateTrendHistory(nextDay,{charts,now:new Date('2027-01-01T12:00:00Z')});
 assert.equal(nextYear.year,2027);
 assert.equal(nextYear.entries[0].days,1);
});
test('Merge preserva posição e data e não inventa top anual anterior ao monitor',()=>{
 const charts={items:parseAppleRSS(apple,'BR',{now}),status:'ok',failures:[]};
 const search={items:parseItunesSearch(itunes,'BR',{now}),status:'ok',failures:[]};
 const history=updateTrendHistory(null,{charts:charts.items,now});
 const index=combineTrendFeeds(charts,search,history,{now});
 assert.equal(index.items.length,3);
 assert.equal(index.items.find(x=>x.id==='trend:BR:12345').chartRank,1);
 assert.equal(index.historyStart,'2026-11-30');
 assert.equal(index.yearRanking.length,2);
});
test('API inválida falha sem anunciar hits fictícios',()=>{
 assert.throws(()=>parseAppleRSS({feed:{}},'BR'),/não contém resultados/);
 assert.throws(()=>parseItunesSearch({},'BR'),/inválida/);
});
test('Coletor consulta mercados e termos, não baixa streams ou MP3',async()=>{
 const requested=[];
 const fetchFn=async url=>{
   const u=new URL(url),path=u.pathname;
   requested.push(u.toString());
   if(path.includes('/most-played/'))return new Response(JSON.stringify(apple),{status:200});
   if(path==='/search')return new Response(JSON.stringify(itunes),{status:200});
   throw Error('Endpoint proibido: '+path);
 };
 const charts=await fetchAppleCharts({fetchFn,now});
 assert.equal(charts.status,'ok');
 assert.equal(charts.items.length,6);
 const search=await fetchRecentSearch({fetchFn,now});
 assert.equal(search.status,'ok');
 const all=await syncMusicTrends({fetchFn,now});
 assert.equal(all.index.sourceStatus.appleCharts,'ok');
 assert.ok(all.index.items.length>5);
 assert.ok(requested.every(url=>!/\.(ogg|mp3|wav|m4a)(\?|$)/.test(url)));
 assert.equal(MARKETS.length,3);
});
