/**
 * Synchronize PUBLIC song metadata to the Karaoke Show Supabase database.
 * This is server-only; SUPABASE_SERVICE_ROLE_KEY must be a GitHub Actions secret.
 * Never distribute credentials or music/audio through the public catalog.
 */
import {readFile} from 'node:fs/promises';
const TABLES={catalog:'ks_music_catalog',charts:'ks_music_chart_history',runs:'ks_music_sync_runs'};
const MAX_SONGS=4000, BATCH=80;
const safe=(x,max=160)=>String(x??'').slice(0,max);
const validDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(String(x||''))?String(x):null;
const toNumber=(v,max)=>Number.isInteger(Number(v))&&Number(v)>=0&&Number(v)<=max?Number(v):null;
export function catalogRow(item){
  if(!item||typeof item.id!=='string'||item.id.length>500||!item.title||!item.artist)return null;
  if(!['ultrastar','jamendo','apple-charts','itunes-search'].includes(item.source))return null;
  const ready=item.source==='ultrastar'&&item.kind==='karaoke'&&item.ready===true;
  return {
    source_key:item.id,source:item.source,kind:item.kind==='karaoke'?'karaoke':'reference',
    title:safe(item.title),artist:safe(item.artist),genre:safe(item.genre||'Não informado'),
    rhythm:safe(item.rhythm||'other',60),country:safe(item.country||'unknown',25),
    market_country:safe(item.marketCountry||'unknown',25),language:safe(item.language||'unknown',25),
    release_date:validDate(item.releaseDate),origin_url:safe(item.originUrl,600),
    license_label:safe(item.license||'Licença não verificada',140),
    license_url:safe(item.licenseUrl,600),ready,
    download_allowed:ready&&item.downloadAllowed===true,
    source_download_allowed:item.sourceDownloadAllowed===true,
    folder:item.source==='ultrastar'?safe(item.folder,350)||null:null,
    audio_file:item.source==='ultrastar'?safe(item.audioFile,250)||null:null,
    audio_bytes:Math.max(0,Number(item.audioBytes)||0),
    chart_rank:toNumber(item.chartRank,1000)||null,
    peak_rank:toNumber(item.peakRank,1000)||null,
    days_charted:toNumber(item.daysCharted,100000)||0,
    year_points:toNumber(item.yearPoints,2000000000)||0,
    last_seen_at:new Date().toISOString(),
    updated_at:new Date().toISOString()
  };
}
export function chartRows(items,day) {
  const date=validDate(day);
  if(!date)return [];
  return items.filter(x=>x.source==='apple-charts'&&Number.isInteger(x.chartRank)&&
     /^[A-Z]{2}$/.test(x.marketCountry||''))
    .map(x=>({source_key:x.id,market_country:x.marketCountry,
      observed_on:date,provider:'apple-charts',chart_rank:x.chartRank}));
}
export function prepareCatalog(repertoire,trends) {
  const entries=new Map();
  for(const item of [...(repertoire?.items||[]),...(trends?.items||[])]){
    const row=catalogRow(item);
    if(row)entries.set(row.source_key,row);
  }
  const today=validDate(String(trends?.generatedAt||'').slice(0,10));
  return {rows:[...entries.values()].slice(0,MAX_SONGS),
    charts:chartRows(trends?.items||[],today),day:today};
}
async function postRest(table,rows,{url,key,fetchFn=fetch,query=''}){
  if(!rows.length)return;
  for(let i=0;i<rows.length;i+=BATCH){
    const u=url+'/rest/v1/'+table+query;
    const res=await fetchFn(u,{
      method:'POST',
      headers:{apikey:key,Authorization:'Bearer '+key,
        'Content-Type':'application/json',
        Prefer:'resolution=merge-duplicates,return=minimal'},
      body:JSON.stringify(rows.slice(i,i+BATCH)),
      signal:AbortSignal.timeout(25000)
    });
    if(!res.ok)throw Error('Falha ao gravar '+table+': HTTP '+res.status+' '+(await res.text()).slice(0,180));
  }
}
export async function syncDatabase({url,key,repertoire,trends,fetchFn=fetch}){
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url||''))throw Error('Supabase URL inválida.');
  if(!key||key.length<25)throw Error('SUPABASE_SERVICE_ROLE_KEY não configurada.');
  const {rows,charts}=prepareCatalog(repertoire,trends);
  await postRest(TABLES.catalog,rows,{url,key,fetchFn,query:'?on_conflict=source_key'});
  await postRest(TABLES.charts,charts,{url,key,fetchFn,query:'?on_conflict=source_key,market_country,observed_on,provider'});
  await postRest(TABLES.runs,[{
    source:'all',status:'ok',processed:rows.length,
    detail:'Repertório '+(repertoire?.items?.length||0)+' / Trends '+(trends?.items?.length||0)+
      ' / posições '+charts.length
  }],{url,key,fetchFn});
  return {catalogRows:rows.length,chartRows:charts.length};
}
async function main(){
  const [repertoire,trends]=await Promise.all([
    readFile(new URL('../data/repertoire.json',import.meta.url),'utf8').then(JSON.parse),
    readFile(new URL('../data/music-trends.json',import.meta.url),'utf8').then(JSON.parse)
  ]);
  const result=await syncDatabase({
    url:process.env.SUPABASE_URL,
    key:process.env.SUPABASE_SERVICE_ROLE_KEY,
    repertoire,trends
  });
  console.log('Banco musical sincronizado:',JSON.stringify(result));
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
  main().catch(err=>{console.error(err.message);process.exitCode=1;});
}
