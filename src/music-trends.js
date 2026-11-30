/**
 * Hits/lançamentos: somente metadados e links para as fontes musicais.
 * Os arquivos de áudio e os direitos de reprodução NÃO são obtidos aqui.
 */
const INDEX_CACHE='karaoke-show-trends-index-v1';
const PREFERENCES='karaoke-show-trends-settings-v1';
const WATCHED='karaoke-show-trends-watched-v1';
const SOURCE='https://raw.githubusercontent.com/MoraesIjui/karaoke-show/main/data/music-trends.json';
const COUNTRY=['BR','PT','US'];
const VIEWS=['hot','new','year','watched'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function cleanMusicName(value){
  return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
   .replace(/\([^)]*(?:feat|ao vivo|remaster|live)[^)]*\)/ig,'')
   .replace(/[^a-z0-9]+/g,'').slice(0,130);
}
export function trackMatch(a,b){
  return cleanMusicName(a.artist)===cleanMusicName(b.artist)&&
         cleanMusicName(a.title)===cleanMusicName(b.title);
}
export function findLicensedKaraoke(track,repertoire){
  if(!track||!repertoire?.items)return null;
  return repertoire.items.find(x=>x.kind==='karaoke'&&x.ready===true&&
    x.downloadAllowed===true&&trackMatch(track,x))||null;
}
export function readTrendSettings(){
  try{return cleanSettings(JSON.parse(localStorage.getItem(PREFERENCES)));}
  catch{return cleanSettings(null);}
}
export function cleanSettings(raw){
  const o=raw&&typeof raw==='object'?raw:{};
  return {
    market:COUNTRY.includes(o.market)?o.market:'BR',
    view:VIEWS.includes(o.view)?o.view:'hot',
    rhythm:typeof o.rhythm==='string'&&/^[a-z]{1,20}$/.test(o.rhythm)?o.rhythm:'all',
    search:typeof o.search==='string'?o.search.slice(0,90):''
  };
}
export function writeTrendSettings(settings){
  const clean=cleanSettings(settings);
  try{localStorage.setItem(PREFERENCES,JSON.stringify(clean));}catch{}
  return clean;
}
export function readWatchedTrends(){
  try{
    const arr=JSON.parse(localStorage.getItem(WATCHED));
    return Array.isArray(arr)?arr.filter(x=>typeof x==='string'&&/^trend:(BR|PT|US):\d+$/.test(x)).slice(0,300):[];
  }catch{return [];}
}
export function writeWatchedTrends(list){
  const clean=[...new Set(list.filter(x=>typeof x==='string'&&/^trend:(BR|PT|US):\d+$/.test(x)))].slice(0,300);
  try{localStorage.setItem(WATCHED,JSON.stringify(clean));}catch{}
  return clean;
}
function validIndex(input){
  if(!input||input.version!==1||!Array.isArray(input.items)||input.items.length>1500)
    throw Error('Índice de tendências inválido.');
  if(!Array.isArray(input.yearRanking)||input.yearRanking.length>300)
    throw Error('Histórico anual inválido.');
  return {
    version:1,generatedAt:String(input.generatedAt||'').slice(0,40),
    year:Number(input.year)||new Date().getFullYear(),
    historyStart:String(input.historyStart||'').slice(0,15),
    sourceStatus:input.sourceStatus||{},
    sourceCounts:input.sourceCounts||{},
    sourceErrors:Array.isArray(input.sourceErrors)?input.sourceErrors.slice(0,8):[],
    items:input.items.filter(x=>x&&typeof x.id==='string'&&/^trend:(BR|PT|US):\d+$/.test(x.id)&&
      typeof x.artist==='string'&&x.artist.length<=130&&typeof x.title==='string'&&x.title.length<=130&&
      ['apple-charts','itunes-search'].includes(x.source)&&x.ready===false&&x.downloadAllowed===false),
    yearRanking:input.yearRanking.filter(x=>x&&typeof x.id==='string'&&/^trend:(BR|PT|US):\d+$/.test(x.id))
  };
}
export async function fetchMusicTrends({fetchFn=fetch}={}){
  const urls=[SOURCE,'./data/music-trends.json'];
  for(const url of urls){
    try{
      const response=await fetchFn(url,{cache:'no-store'});
      if(!response.ok)throw Error('Tendências indisponíveis');
      if(Number(response.headers?.get?.('content-length')||0)>2*1024*1024)throw Error('Índice excede 2 MB');
      const body=await response.text();
      if(body.length>2*1024*1024)throw Error('Índice excede 2 MB');
      const index=validIndex(JSON.parse(body));
      if(index.items.length){
        try{localStorage.setItem(INDEX_CACHE,JSON.stringify(index));}catch{}
      }
      return {...index,fromCache:false};
    }catch{}
  }
  try{
    const index=validIndex(JSON.parse(localStorage.getItem(INDEX_CACHE)||'null'));
    return {...index,fromCache:true};
  }catch{}
  return {version:1,generatedAt:'',historyStart:'',year:new Date().getFullYear(),
    sourceStatus:{appleCharts:'unavailable',appleSearch:'unavailable'},
    items:[],yearRanking:[],sourceCounts:{charts:0,recentSearch:0},fromCache:true};
}
export function selectedTrends(index,settings,{watch=[],repertoire=null}={}){
  const s=cleanSettings(settings),query=cleanMusicName(s.search);
  const list=(index?.items||[]).filter(x=>x.marketCountry===s.market);
  let selected;
  if(s.view==='year'){
    // Históricos podem conter faixas que já saíram do top diário.
    const current=new Map(list.map(x=>[x.id,x]));
    selected=(index?.yearRanking||[]).filter(x=>x.marketCountry===s.market)
      .map(x=>{
        const now=current.get(x.id);
        return now||{...x,source:'apple-charts',kind:'reference',genre:'Não informado',
          rhythm:'other',ready:false,downloadAllowed:false,marketCountry:s.market,
          chartRank:null,releaseDate:'',isNew:false,yearPoints:x.points||0,
          daysCharted:x.days||0};
      }).sort((a,b)=>(b.yearPoints||b.points||0)-(a.yearPoints||a.points||0));
  }else if(s.view==='new'){
    selected=list.filter(x=>x.isNew).sort((a,b)=>String(b.releaseDate||'').localeCompare(String(a.releaseDate||''))||
       (a.chartRank||999)-(b.chartRank||999));
  }else if(s.view==='watched'){
    selected=list.filter(x=>watch.includes(x.id));
  }else{
    selected=list.filter(x=>Number.isInteger(x.chartRank)).sort((a,b)=>a.chartRank-b.chartRank);
  }
  return selected.filter(x=>(s.rhythm==='all'||x.rhythm===s.rhythm)&&
    (!query||cleanMusicName([x.title,x.artist,x.genre].join(' ')).includes(query)))
    .slice(0,100);
}
export function trendSummary(index,{market='BR',repertoire=null}={}){
  const items=(index?.items||[]).filter(x=>x.marketCountry===market);
  return {
    charts:items.filter(x=>Number.isInteger(x.chartRank)).length,
    newReleases:items.filter(x=>x.isNew).length,
    licensedMatches:items.filter(x=>findLicensedKaraoke(x,repertoire)).length,
    yearEntries:(index?.yearRanking||[]).filter(x=>x.marketCountry===market).length
  };
}
export function safeMusicLink(x){
  const url=String(x?.originUrl||'');
  return /^https:\/\/music\.apple\.com\/(?:br|pt|us)\//.test(url) ? url : '';
}
