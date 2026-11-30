# Banco de músicas — Karaoke Show

Migrado em 30/11/2026 para o Supabase dedicado **karaoke-show** (`zpoxuqjmjgxlxvwdzwps`).

## Estrutura

| Tabela | Conteúdo |
| --- | --- |
| public.ks_music_catalog | Catálogo central: título, artista, gênero, país do ranking, lançamento, URL de origem, licença e se existe karaokê instalável |
| public.ks_music_chart_history | Posições diárias de rankings oficiais consultados |
| public.ks_music_favorites | Favoritos privados por usuário autenticado |
| public.ks_music_sync_runs | Registros internos das sincronizações |

Migração validada: **339 referências** (33 karaokês elegíveis) e **300 posições observadas**.

Isso **não** significa 339 áudios armazenados no Supabase: somente metadados. A biblioteca privada da família segue separada em ks_tracks e no Storage protegido.

## Segurança

- RLS ativa nas quatro tabelas.
- Leitura anônima somente de metadados públicos e rankings, sem senhas nem dados pessoais.
- Favoritos restritos à conta do proprietário.
- Gravação do catálogo somente pelo serviço servidor, nunca pelo site ou APK.
- Os áudios comerciais não são baixados ou copiados.

## Atualização automática do banco

O script tools/sync-catalog-db.mjs está conectado aos GitHub Actions que pesquisam lançamentos e repertório. Ele faz upsert no catálogo central e acrescenta as observações de ranking, sem duplicar os registros.

**Uma configuração ainda necessária:** adicionar a chave de servidor do Supabase ao Secret de repositório GitHub chamado KARAOKE_NEW_SUPABASE_SERVICE_ROLE_KEY.

1. No Supabase, abra as configurações de API Keys do projeto de código zpoxuqjmjgxlxvwdzwps.
2. Localize a chave **service_role** de servidor, com acesso à Data API.
3. Abra no GitHub: Settings → Secrets and variables → Actions → New repository secret.
4. Nomeie exatamente KARAOKE_NEW_SUPABASE_SERVICE_ROLE_KEY e cole a chave lá. Nunca a envie por chat, nem coloque no código público.
5. Execute manualmente os workflows de tendências e repertório pelo GitHub Actions.

**Importante:** a chave publicável (sb_publishable_...) utilizada no navegador não possui acesso de gravação e não deve ser substituída. O sincronizador atual foi preparado para a chave JWT service_role legada; chaves modernas sb_secret_ podem exigir ajuste de cabeçalhos.

## Onde o aplicativo utiliza o banco

O módulo src/music-database.js consulta as tabelas públicas do Supabase com a chave publicável e mostra os totais no Repertório automático. As páginas de tendências continuam consultando índices públicos com cache, úteis se a TV Box ficar sem internet.

**Pendências:** sincronizar favoritos individuais, testar instalação/armazenamento na TV Box e ampliar fontes legalmente autorizadas de sertanejo, pagode e música gaúcha.

## Direitos autorais

Uma música nas paradas é uma referência de popularidade, **não** autorização para redistribuir áudio, letra ou arranjo. Downloads automáticos permanecem limitados a versões de karaokê com permissão confirmada.

Veja [o procedimento de migração e validação](../supabase/MIGRACAO-SECUNDARIA.md). O Secret antigo não é usado pelos novos workflows.
