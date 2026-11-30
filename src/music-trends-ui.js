import {selectedTrends,trendSummary,findLicensedKaraoke,safeMusicLink,cleanSettings} from './music-trends.js';

/** Apresenta rankings, novidades e histórico sem confundir referências com karaokês. */
export function renderMusicTrends({index,settings,watched=[],repertoire=null,installed=[],
  busy=false,progress='',header,esc}){
  const prefs=cleanSettings(settings),list=selectedTrends(index,prefs,{watch:watched,repertoire});
  const stats=trendSummary(index,{market:prefs.market,repertoire});
  const markets=[['BR','Brasil'],['PT','Portugal'],['US','Estados Unidos']];
  const genres=[['all','Todos os ritmos'],['sertanejo','Sertanejo'],['gaucha','Gaúcha/Vanera'],
    ['pagode','Pagode'],['samba','Samba'],['mpb','MPB'],['forro','Forró'],['funk','Funk'],
    ['rock','Rock'],['pop','Pop'],['country','Country'],['latino','Latino'],
    ['electronic','Eletrônica'],['other','Outros']];
  const tabs=[['hot','Em alta agora'],['new','Lançamentos'],['year','Hits do ano'],['watched','Acompanhando']];
  const release=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')?x.split('-').reverse().join('/'):'Não informada';
  const catalog=repertoire?.items||[];
  const summaries='<div class="trend-overview">'+
    '<span><strong>'+stats.charts+'</strong> nas paradas atuais</span>'+
    '<span><strong>'+stats.newReleases+'</strong> lançamentos recentes</span>'+
    '<span><strong>'+stats.licensedMatches+'</strong> com versão de karaokê licenciada</span>'+
    '</div>';
  const cards=list.map(song=>{
    const matched=findLicensedKaraoke(song,repertoire);
    const installedFlag=matched&&installed.some(x=>x.title===matched.title&&x.artist===matched.artist);
    const following=watched.includes(song.id);
    const source=safeMusicLink(song);
    const rank=prefs.view==='year'?
      ((song.daysCharted||song.days||0)+' dia(s) acompanhado(s) · melhor posição #'+(song.peakRank||'—')):
      (song.chartRank?'#'+song.chartRank+' no ranking':song.isNew?'Lançamento recente':'Referência');
    return '<article class="trend-track">'+
      '<div class="trend-track-heading"><span>'+esc(rank)+'</span>'+
      (song.isNew?'<b class="trend-new">Novo</b>':'')+'</div>'+
      '<h3>'+esc(song.title)+'</h3><p>'+esc(song.artist)+'</p>'+
      '<div class="trend-meta"><span>'+esc(song.genre||'Estilo não informado')+'</span>'+
      '<span>Lançamento: '+esc(release(song.releaseDate))+'</span></div>'+
      '<p class="trend-availability">'+(matched?'✓ Versão de karaokê autorizada identificada':
         'Somente referência musical — versão de karaokê não encontrada')+'</p>'+
      '<div class="trend-actions">'+
      (source?'<a href="'+esc(source)+'" target="_blank" rel="noopener noreferrer">Ver na Apple Music ↗</a>':'')+
      '<button type="button" class="btn btn-outline" data-action="trends-watch" data-track="'+esc(song.id)+'">'+
         (following?'Deixar de acompanhar':'Acompanhar')+'</button>'+
      (matched?'<button class="btn btn-primary" type="button" data-action="trends-install" data-track="'+esc(song.id)+'" '+
          ((installedFlag||busy)?'disabled':'')+'>'+(installedFlag?'Instalada':'Instalar karaokê')+'</button>':'')+
      '</div></article>';
  }).join('');
  const begin=index?.historyStart||'';
  const historical=prefs.view==='year'?'<p class="trend-warning"><strong>Histórico parcial.</strong> Acompanhamento iniciado em '+
      esc(release(begin))+'. A pontuação reflete somente os rankings observados desde então; não é uma lista oficial de todo o ano.</p>':'';
  return header('Hits e lançamentos','Acompanhe os sucessos do Brasil e internacionais; o catálogo identifica quais possuem versões legais de karaokê.')+
    '<section class="panel trend-panel">'+
    '<div class="trend-top"><div><h2>Radar musical</h2><p>Atualização programada duas vezes ao dia. Nenhum áudio comercial é copiado ou baixado.</p></div>'+
    '<button type="button" class="btn btn-outline" data-action="trends-refresh" '+(busy?'disabled':'')+'>Atualizar</button></div>'+
    summaries+
    '<div class="trend-filters"><label>País do ranking<select data-trends-setting="market">'+
    markets.map(([id,label])=>'<option value="'+id+'" '+(prefs.market===id?'selected':'')+'>'+label+'</option>').join('')+
    '</select></label><label>Ritmo<select data-trends-setting="rhythm">'+
    genres.map(([id,label])=>'<option value="'+id+'" '+(prefs.rhythm===id?'selected':'')+'>'+label+'</option>').join('')+
    '</select></label><label>Buscar música ou artista<input id="trends-search" type="search" value="'+esc(prefs.search)+'" placeholder="Digite um título ou artista…"/></label></div>'+
    '<div class="trend-tabs">'+tabs.map(([id,label])=>'<button type="button" class="trend-tab '+(prefs.view===id?'active':'')+
      '" data-action="trends-view" data-view="'+id+'" aria-pressed="'+(prefs.view===id)+'">'+label+'</button>').join('')+'</div>'+
    historical+
    '<p class="small-muted" id="trends-status" role="status">'+esc(progress||('Atualizado em '+(index?.generatedAt?new Date(index.generatedAt).toLocaleString('pt-BR'):'data ainda não disponível')))+
    '</p>'+
    (cards?'<div class="trend-grid">'+cards+'</div>':'<div class="empty"><h3>Nenhuma música encontrada</h3><p>Experimente outro ritmo, aba ou país. A ausência de músicas não significa que o sistema deixou de consultar os catálogos.</p></div>')+
    '<p class="small-muted">País do ranking não significa país de origem do artista. “Lançamento recente” significa data de lançamento nos últimos 120 dias. Links abrem a origem; não disponibilizam áudio no Karaoke Show.</p></section>';
}
