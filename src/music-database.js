import {CLOUD} from './cloud-config.js';

const API=CLOUD.url+'/rest/v1';
const cacheKey='karaoke-show-db-public-catalog-v2:'+new URL(CLOUD.url).hostname;
const readRows=rows=>Array.isArray(rows)?rows.filter(x=>x&&typeof x.source_key==='string'&&
  typeof x.title==='string'&&typeof x.artist==='string').slice(0,1500):[];
const num=(value)=>Number.isInteger(Number(value))?Number(value):0;
export function mapCatalogRow(row){
  return {
    id:row.source_key,source:row.source,kind:row.kind,title:row.title,artist:row.artist,
    genre:row.genre,rhythm:row.rhythm,country:row.country,marketCountry:row.market_country,
    language:row.language,releaseDate:row.release_date,originUrl:row.origin_url,
    license:row.license_label,licenseUrl:row.license_url,
    ready:row.ready===true,downloadAllowed:row.download_allowed===true,
    sourceDownloadAllowed:row.source_download_allowed===true,
    folder:row.folder,audioFile:row.audio_file,audioBytes:num(row.audio_bytes),
    chartRank:row.chart_rank,peakRank:row.peak_rank,
    daysCharted:num(row.days_charted),yearPoints:num(row.year_points),
    updatedAt:row.updated_at
  };
}
export async function fetchPublicMusicCatalog({fetchFn=fetch}={}){
  const headers={apikey:CLOUD.key,Accept:'application/json'};
  const fields=['source_key','source','kind','title','artist','genre','rhythm','country',
    'market_country','language','release_date','origin_url','license_label','license_url',
    'ready','download_allowed','source_download_allowed','folder','audio_file','audio_bytes',
    'chart_rank','peak_rank','days_charted','year_points','updated_at'].join(',');
  const rows=[];
  try{
    for(let offset=0;offset<1500;offset+=500){
      const response=await fetchFn(API+'/ks_music_catalog?select='+fields+
        '&order=updated_at.desc&limit=500&offset='+offset,{headers,cache:'no-store'});
      if(!response.ok)throw Error('Supabase: HTTP '+response.status);
      const batch=readRows(await response.json());
      rows.push(...batch);
      if(batch.length<500)break;
    }
    if(rows.length){
      try{localStorage.setItem(cacheKey,JSON.stringify(rows));}catch{}
      return {rows:rows.map(mapCatalogRow),fromCache:false};
    }
  }catch{}
  try{
    const cached=readRows(JSON.parse(localStorage.getItem(cacheKey)||'null'));
    return {rows:cached.map(mapCatalogRow),fromCache:true};
  }catch{}
  return {rows:[],fromCache:true};
}
export function catalogDatabaseStats(rows){
  const all=Array.isArray(rows)?rows:[];
  return {
    total:all.length,
    karaoke:all.filter(x=>x.kind==='karaoke').length,
    licensed:all.filter(x=>x.kind==='karaoke'&&x.ready&&x.downloadAllowed).length,
    hits:all.filter(x=>x.source==='apple-charts').length
  };
}
