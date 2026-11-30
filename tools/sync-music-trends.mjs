/**
 * Karaoke Show — automatic discovery of current hits and recent releases.
 * Source: public Apple Marketing Tools chart feeds and iTunes Search API.
 * STRICTLY METADATA: no download, streaming, redistribution or copying of music.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';

export const MARKETS = Object.freeze(['BR','PT','US']);
export const RECENT_DAYS = 120;
const MAX_RECORDS = 1100;
const YEAR_HISTORY_CAP = 1500;
const UA = 'KaraokeShow-Discovery/1.0 (metadata only; github.com/MoraesIjui/karaoke-show)';
const APPLE_CHART_ROOT = 'https://rss.marketingtools.apple.com/api/v2/';
const safe = (value, max=120) => String(value??'').trim().slice(0,max);
const dateOnly = d => d.toISOString().slice(0,10);
const dateValue = value => /^\d{4}-\d{2}-\d{2}/.test(String(value||'')) ? String(value).slice(0,10) : '';
const finiteRank = v => Number.isInteger(Number(v)) && Number(v)>0 ? Number(v):null;
const idOf = val => /^\d{1,18}$/.test(String(val||'')) ? String(val) : null;
export const musicIdentity=(artist,title)=>[artist,title].map(value=>String(value||'')
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/\([^)]*(?:feat|remaster|live)[^)]*\)/ig,'').replace(/[^a-z0-9]+/g,'').slice(0,120)).join('|');
export function inferRhythm(genre=''){
  const text=safe(genre).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const patterns=[
    [/sertanej|arrocha|universitari/, 'sertanejo'],
    [/gaucho|gaucha|vanera|vanerao|nativist|chamam[eé]|milonga|bugio/,'gaucha'],
    [/pagode/,'pagode'],[/samba/,'samba'],[/forro|piseiro/,'forro'],
    [/mpb|musica popular brasileira/,'mpb'],[/funk/,'funk'],
    [/rock|punk|metal/,'rock'],[/pop/,'pop'],[/country/,'country'],
    [/folk/,'folk'],[/reggae/,'reggae'],[/hip.?hop|rap/,'hiphop'],
    [/electronic|dance|eletron/,'electronic'],[/latino|latin/,'latino'],
    [/jazz/,'jazz'],[/blues/,'blues']
  ];
  return patterns.find(([re])=>re.test(text))?.[1] || 'other';
}
export function recentRelease(releaseDate,now=new Date(),days=RECENT_DAYS){
  const day=dateValue(releaseDate);
  if(!day)return false;
  const date=new Date(day+'T00:00:00Z');
  const elapsed=now.valueOf()-date.valueOf();
  return Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=days*86400000;
}
const trustedAppleUrl = url => /^https:\/\/music\.apple\.com\/[a-z]{2}\//i.test(String(url||''));
const trustedItunesUrl = url => /^https:\/\/(?:music|itunes)\.apple\.com\/[a-z]{2}\//i.test(String(url||''));
const MARKET_NAMES={BR:'Brasil',PT:'Portugal',US:'Estados Unidos'};
function itemBase({trackId,title,artist,market,genre,releaseDate,url,rank=null,source,now=new Date()}){
  const id=idOf(trackId);
  if(!id||!title||!artist||!MARKETS.includes(market))return null;
  const originUrl=(source==='apple-charts'?trustedAppleUrl(url):trustedItunesUrl(url))?url:
    'https://music.apple.com/'+market.toLowerCase()+'/search?term='+encodeURIComponent(safe(title+' '+artist,140));
  const release=dateValue(releaseDate);
  return {
    id:'trend:'+market+':'+id,
    source,kind:'reference',title:safe(title,90),artist:safe(artist,90),
    genre:safe(genre||'Não informado',70),rhythm:inferRhythm(genre),
    country:'unknown',marketCountry:market,language:'unknown',
    ready:false,downloadAllowed:false,license:'Áudio comercial — somente referência',
    licenseUrl:'',originUrl,releaseDate:release,
    chartRank:rank,chartCountry:market,
    isNew:recentRelease(release,now),hasLicensedKaraoke:false,
    tags:rank?['em-alta']:['descoberta']
  };
}
export function parseAppleRSS(payload,market,{now=new Date()}={}){
  const rows=payload?.feed?.results;
  if(!Array.isArray(rows))throw Error('Feed Apple Music não contém resultados.');
  return rows.slice(0,100).map((raw,i)=>itemBase({
    trackId:raw.id,title:raw.name,artist:raw.artistName,market,
    genre:raw.genres?.find(g=>g?.name&&g.name.toLowerCase()!=='music')?.name||raw.genre,
    releaseDate:raw.releaseDate,url:raw.url,
    rank:i+1,source:'apple-charts',now
  })).filter(Boolean);
}
export function parseItunesSearch(payload,market,{now=new Date()}={}){
  if(!Array.isArray(payload?.results))throw Error('API de pesquisa Apple inválida.');
  return payload.results.slice(0,70).map(raw=>itemBase({
    trackId:raw.trackId,title:raw.trackName,artist:raw.artistName,market,
    genre:raw.primaryGenreName,releaseDate:raw.releaseDate,
    url:raw.trackViewUrl,source:'itunes-search',now
  })).filter(Boolean).filter(x=>x.isNew);
}
async function requestJSON(url,{fetchFn=fetch}={}){
  const response=await fetchFn(url,{
    headers:{'User-Agent':UA,'Accept':'application/json'},
    signal:AbortSignal.timeout(16000)
  });
  if(!response.ok)throw Error('Fonte musical indisponível ('+response.status+').');
  const bytes=Number(response.headers?.get?.('content-length')||0);
  if(bytes>4*1024*1024)throw Error('Resposta da fonte acima de 4 MB.');
  const body=await response.text();
  if(body.length>4*1024*1024)throw Error('Resposta da fonte acima de 4 MB.');
  return JSON.parse(body);
}
export async function fetchAppleCharts({fetchFn=fetch,now=new Date()}={}){
  const all=[],failures=[];
  for(const market of MARKETS){
    const url=APPLE_CHART_ROOT+market.toLowerCase()+'/music/most-played/100/songs.json';
    try{
      const payload=await requestJSON(url,{fetchFn});
      const items=parseAppleRSS(payload,market,{now});
      if(!items.length)throw Error('Feed de hits vazio.');
      all.push(...items);
    }catch(error){failures.push(market+': '+error.message);}
  }
  return {items:all,status:failures.length===MARKETS.length?'error':failures.length?'partial':'ok',failures};
}
const SEARCH_TERMS = [
 {market:'BR',term:'sertanejo'},{market:'BR',term:'pagode'},
 {market:'BR',term:'música gaúcha'},{market:'BR',term:'forró'},
 {market:'BR',term:'funk brasileiro'},{market:'BR',term:'MPB'},
 {market:'PT',term:'música portuguesa'}
];
export async function fetchRecentSearch({fetchFn=fetch,now=new Date()}={}){
  const unique=new Map(),failures=[];
  for(const {market,term} of SEARCH_TERMS){
    const url=new URL('https://itunes.apple.com/search');
    for(const [k,v] of Object.entries({
      term,country:market.toLowerCase(),media:'music',entity:'song',limit:'50',explicit:'No'
    }))url.searchParams.set(k,v);
    try{
      const data=await requestJSON(url.toString(),{fetchFn});
      for(const item of parseItunesSearch(data,market,{now})){
        if(!unique.has(item.id))unique.set(item.id,item);
      }
    }catch(error){failures.push(market+'/'+term+': '+error.message);}
  }
  return {items:[...unique.values()].slice(0,350),
    status:failures.length===SEARCH_TERMS.length?'error':failures.length?'partial':'ok',failures};
}
export function updateTrendHistory(previous,{charts,now=new Date()}){
  const today=dateOnly(now),year=now.getUTCFullYear();
  const old=(previous&&previous.year===year&&Array.isArray(previous.entries))?previous.entries:[];
  const map=new Map(old.filter(x=>x&&typeof x.id==='string').map(x=>[x.id,{...x}]));
  const byDay = new Set(old.filter(x=>x.lastSeen===today).map(x=>x.id));
  for(const chart of charts){
    if(chart.source!=='apple-charts'||!chart.chartRank||byDay.has(chart.id))continue;
    const entry=map.get(chart.id)||{id:chart.id,artist:chart.artist,title:chart.title,
      marketCountry:chart.marketCountry,firstSeen:today,days:0,points:0,peakRank:chart.chartRank};
    entry.days++;entry.points+=Math.max(1,101-chart.chartRank);
    entry.peakRank=Math.min(entry.peakRank,chart.chartRank);
    entry.lastSeen=today;
    entry.artist=chart.artist;entry.title=chart.title;
    map.set(chart.id,entry);
  }
  const entries=[...map.values()].sort((a,b)=>b.points-a.points||b.days-a.days).slice(0,YEAR_HISTORY_CAP);
  const firstObserved=entries.map(x=>x.firstSeen).sort()[0]||today;
  return {version:1,year,firstObserved,updatedAt:now.toISOString(),entries};
}
export function combineTrendFeeds(charts,search,history,{now=new Date()}={}){
  const all=new Map(charts.items.map(x=>[x.id,{...x}]));
  for(const item of search.items){
    if(!all.has(item.id))all.set(item.id,item);
    else if(item.releaseDate&&!all.get(item.id).releaseDate){
      const existing=all.get(item.id);existing.releaseDate=item.releaseDate;
      existing.isNew=recentRelease(item.releaseDate,now);
    }
  }
  const h=new Map(history.entries.map(x=>[x.id,x]));
  const items=[...all.values()].map(item=>{
    const entry=h.get(item.id);
    return {...item,daysCharted:entry?.days||0,
      yearPoints:entry?.points||0,peakRank:entry?.peakRank||item.chartRank||null};
  }).sort((a,b)=>Number(!!b.chartRank)-Number(!!a.chartRank)||
    (a.chartRank||999)-(b.chartRank||999)||Number(b.isNew)-Number(a.isNew))
    .slice(0,MAX_RECORDS);
  return {
    version:1,generatedAt:now.toISOString(),year:now.getUTCFullYear(),
    historyStart:history.firstObserved||dateOnly(now),
    sourceStatus:{appleCharts:charts.status,appleSearch:search.status},
    sourceErrors:[...charts.failures,...search.failures].slice(0,15),
    sourceCounts:{charts:charts.items.length,recentSearch:search.items.length},
    items,yearRanking:[...history.entries].sort((a,b)=>b.points-a.points).slice(0,100)
  };
}
export async function syncMusicTrends({fetchFn=fetch,now=new Date(),oldHistory=null}={}){
  const [charts,search]=await Promise.all([
    fetchAppleCharts({fetchFn,now}),fetchRecentSearch({fetchFn,now})
  ]);
  if(charts.status==='error'&&search.status==='error')
    throw Error('Nenhuma fonte de tendências respondeu; manter arquivo anterior.');
  const history=updateTrendHistory(oldHistory,{charts:charts.items,now});
  return {index:combineTrendFeeds(charts,search,history,{now}),history};
}
async function run(){
  let oldHistory=null;
  try{oldHistory=JSON.parse(await readFile('data/trends-history.json','utf8'));}catch{}
  const {index,history}=await syncMusicTrends({oldHistory});
  await mkdir('data',{recursive:true});
  await Promise.all([
    writeFile('data/music-trends.json',JSON.stringify(index,null,2)+'\n'),
    writeFile('data/trends-history.json',JSON.stringify(history,null,2)+'\n')
  ]);
  console.log('Tendências:',JSON.stringify({
    counts:index.sourceCounts,status:index.sourceStatus,yearRanked:index.yearRanking.length,
    newReleases:index.items.filter(i=>i.isNew).length,historyStart:index.historyStart
  }));
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
  run().catch(error=>{console.error(error);process.exitCode=1;});
}
