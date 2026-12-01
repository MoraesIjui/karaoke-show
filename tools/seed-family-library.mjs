import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {parseUltraStar,safeUltraStarAudioName} from '../src/ultrastar.js';
import {parseNoteMap} from '../src/importer.js';

const ROOT='https://raw.githubusercontent.com/UltraStar-Deluxe/songs/master/';
const MAX_AUDIO=25*1024*1024;
const identity=x=>(x.artist+'|'+x.title).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function decode(bytes){try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('windows-1252').decode(bytes)}}
function timestamp(seconds){const ms=Math.round(seconds*1000);return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')}
export function makeTrackMetadata(parsed,licenseText,origin,duration){
 const notes=[];
 for(const w of parsed.lines.flatMap(l=>l.words).sort((a,b)=>a.start-b.start)){
   if(!Number.isFinite(w.midi))continue;
   const start=Math.max(w.start,notes.at(-1)?.end||0),end=Math.min(w.end,duration);
   if(end>start+.001)notes.push({start,end,midi:w.midi});
 }
 const lyrics=parsed.lines.map(l=>'['+timestamp(l.start)+']'+l.text).join('\n');
 const meta=Buffer.from(JSON.stringify({lines:parsed.lines,licenseText:licenseText.slice(0,9000),originUrl:origin,bpm:parsed.bpm})).toString('base64');
 const full=lyrics+'\n[ks-ultrastar:'+meta+']';
 return {lyrics_lrc:Buffer.byteLength(full)<=256000?full:lyrics,notes_map:parseNoteMap(notes,duration)};
}
async function source(url,max){
 const r=await fetch(url,{signal:AbortSignal.timeout(60000),redirect:'error'});
 if(!r.ok)throw Error('Origem HTTP '+r.status);
 const declared=Number(r.headers.get('content-length')||0);if(declared>max)throw Error('Arquivo acima do limite');
 const bytes=Buffer.from(await r.arrayBuffer());if(!bytes.length||bytes.length>max)throw Error('Arquivo vazio ou acima do limite');return bytes;
}
async function durationOf(bytes,ext){
 const dir=await mkdtemp(join(tmpdir(),'ks-seed-'));
 try{const file=join(dir,'song.'+ext);await writeFile(file,bytes);const d=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',file],{encoding:'utf8',timeout:15000}).trim());if(!Number.isFinite(d)||d<=0||d>1800)throw Error('Duração inválida');return d}
 finally{await rm(dir,{recursive:true,force:true})}
}
async function main(){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(url!=='https://zpoxuqjmjgxlxvwdzwps.supabase.co'||!key)throw Error('Destino ou secret não configurado');
 const headers={apikey:key,Authorization:'Bearer '+key};
 async function request(path,{method='GET',body,extra={}}={}){
  const r=await fetch(url+path,{method,headers:{...headers,...extra},body,signal:AbortSignal.timeout(90000)});
  if(!r.ok){const e=Error('Supabase HTTP '+r.status+' '+(await r.text()).slice(0,160));e.status=r.status;throw e}
  const t=await r.text();return t?JSON.parse(t):null;
 }
 const admins=await request('/rest/v1/ks_admins?select=user_id&limit=2');
 if(admins.length!==1)throw Error('É necessário identificar um único administrador responsável');
 const existing=await request('/rest/v1/ks_tracks?select=title,artist,storage_path&limit=1000');
 const known=new Set(existing.map(identity));
 const manifest=JSON.parse(await readFile(new URL('../data/repertoire.json',import.meta.url),'utf8'));
 const eligible=manifest.items.filter(i=>i.source==='ultrastar'&&i.kind==='karaoke'&&i.ready===true&&i.downloadAllowed===true);
 let saved=0,duplicates=0,failed=0;
 for(const item of eligible){
  try{
   if(known.has(identity(item))){duplicates++;continue}
   if(!/^Creative Commons\/[^/]+$/.test(item.folder)||item.folder.includes('..')||item.id!=='ultrastar:'+encodeURIComponent(item.folder))throw Error('Identidade de origem inválida');
   const root=ROOT+item.folder.split('/').map(encodeURIComponent).join('/')+'/';
   const [txt,lic]=await Promise.all([source(root+'song.txt',1048576),source(root+'license.txt',1048576)]);
   const parsed=parseUltraStar(decode(txt)),license=decode(lic);
   const audio=safeUltraStarAudioName(parsed.audioFile);
   if(audio.includes('/')||audio!==item.audioFile||identity(parsed)!==identity(item))throw Error('Metadados da origem divergentes');
   const declared=license.match(/creativecommons\.org\/licenses\/(by|by-sa|by-nc|by-nc-sa)\/([0-9.]+)/i);
   if(!declared||'CC '+declared[1].toUpperCase()+' '+declared[2]!==item.license)throw Error('Licença alterada ou não reconhecida');
   const ext=audio.split('.').at(-1).toLowerCase(),bytes=await source(root+encodeURIComponent(audio),MAX_AUDIO);
   const duration=await durationOf(bytes,ext);
   if(parsed.lines.at(-1).end>duration+2)throw Error('Letras excedem a duração do áudio');
   const metadata=makeTrackMetadata(parsed,license,item.originUrl,Math.max(duration,parsed.lines.at(-1).end));
   const path=createHash('sha256').update(item.id).digest('hex')+'.'+ext;
   const mime={mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4'}[ext];
   // Deterministic path; retry can reuse an object uploaded before a DB failure.
   try{await request('/storage/v1/object/ks-media/'+path,{method:'POST',body:bytes,extra:{'Content-Type':mime,'x-upsert':'true'}})}catch(e){throw e}
   const row={title:parsed.title,artist:parsed.artist,genre:parsed.genre.slice(0,60),duration:Math.max(duration,parsed.lines.at(-1).end),storage_path:path,...metadata,status:'published',publisher_id:admins[0].user_id};
   await request('/rest/v1/ks_tracks?on_conflict=storage_path',{method:'POST',body:JSON.stringify(row),extra:{'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'}});
   known.add(identity(item));saved++;console.log('Publicada:',parsed.artist,'—',parsed.title);
  }catch(e){failed++;console.log('Falha:',item.title,'—',e.message)}
 }
 console.log(JSON.stringify({eligible:eligible.length,saved,duplicates,failed}));
 if(failed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1});
