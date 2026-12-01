// Apenas referências de vídeos publicados por canais de karaokê; reprodução no player oficial.
export const brazilianSongs=Object.freeze([
 {id:'tfhwXKd1W_o',title:'Evidências',artist:'Chitãozinho & Xororó',genre:'Sertanejo'},
 {id:'6yvhgY7xpKQ',title:'Leão',artist:'Marília Mendonça',genre:'Sertanejo'},
 {id:'7Xsqa6aiQVY',title:'Erro Gostoso',artist:'Simone Mendes',genre:'Sertanejo'},
 {id:'qbCUViw6-5I',title:'Cheia de Manias',artist:'Raça Negra',genre:'Pagode'},
 {id:'oPEsF8Rj0w8',title:'Tempo Perdido',artist:'Legião Urbana',genre:'Rock nacional'}
]);
export const brazilianGenres=['Sertanejo','Gaúcha / vanera','Pagode','Samba','MPB','Rock nacional','Forró','Gospel','Funk','Axé','Brega / arrocha','Pop brasileiro'];
export function parseVideoId(input){
 const value=String(input||'').trim();
 if(/^[\w-]{11}$/.test(value))return value;
 try{
  const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password)return '';
  let id='';
  if(u.hostname==='youtu.be')id=u.pathname.slice(1);
  else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)){
   if(u.pathname==='/watch')id=u.searchParams.get('v')||'';
   else id=u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})\/?$/)?.[1]||'';
  }
  return /^[\w-]{11}$/.test(id)?id:'';
 }catch{return ''}
}
export function embedUrl(id){return parseVideoId(id)?'https://www.youtube-nocookie.com/embed/'+parseVideoId(id)+'?rel=0&playsinline=1':''}
export function searchUrl(query){return 'https://www.youtube.com/results?search_query='+encodeURIComponent(String(query||'').trim()+' karaokê playback com letra')}
export const catalogLinks=[
 {label:'Singer! Karaokê — vídeos',url:'https://www.youtube.com/@singerkaraoke/videos'},
 {label:'Brasil Karaokê — vídeos',url:'https://www.youtube.com/@BrasilKaraokeOficial/videos'},
 {label:'KaraFun — músicas em português',url:'https://www.karafun.com/pt-br/karaoke/'}
];
