# Migração segura do Karaoke Show para a conta Supabase Moraes Tech

## Status confirmado — 30/11/2026

**Estrutura e dados migrados para o destino; site/APK ainda não alterados.**
- A conexão Supabase **Karaoke** autorizou acesso a `zpoxuqjmjgxlxvwdzwps`, status `ACTIVE_HEALTHY`.
- SQL `KARAOKE-DESTINO-SCHEMA.sql` aplicado: 7 tabelas, 7 políticas de RLS ativadas, bucket `ks-media` privado (25 MB por arquivo).
- Catálogo copiado integralmente da origem: **339 entradas**, sendo **33 karaokês elegíveis**.
- Histórico de rankings copiado integralmente da origem: **300 observações**.
- Conferidos os GRANTs: anônimo lê somente catálogo e histórico públicos; não possui INSERT nessas tabelas.
- Corrigida advertência de segurança em `public.rls_auto_enable()` revogando EXECUTE de PUBLIC/anon/authenticated.
- **Novo Auth ainda possui 0 usuários.** As permissões administrativas e familiares precisarão ser reatribuídas após configurar uma conta no novo projeto.
- **Nenhum usuário, senha ou sessão Auth foi migrado**; nenhum arquivo privado foi copiado (origem tinha 0 músicas/0 objetos privados).
- **A URL e a chave publicável do site/APK continuam apontando para a origem**, assim como o Secret do GitHub Actions. Não efetuar cutover antes de concluir Auth e testar.
- As rotinas de GitHub Actions já suportam a variável `KARAOKE_SUPABASE_URL`, mas ainda não foi configurada para o destino.

Próxima ação: criar/convidar uma conta no Authentication → Users do **novo** projeto, confirmar o e-mail, atribuí-la a `ks_admins` e `ks_family` no destino, configurar as URLs de recuperação, depois validar login e só então alternar o aplicativo e os Secrets.

---

**Origem (continua em produção):** cxufykhucwzexcogxull — projeto anuncios-ml.  
**Destino planejado:** zpoxuqjmjgxlxvwdzwps — projeto karaoke-show.  
**Estado atual:** banco, políticas e dados migrados; Auth e redirecionamento do aplicativo pendentes.

## Inventário da origem

- Uma conta vinculada a cada tabela de administração/família (ks_admins e ks_family).
- ks_tracks: 0 registros; bucket ks-media: 0 arquivos.
- ks_music_catalog: 239 registros; 33 elegíveis para karaoke.
- ks_music_chart_history: 200 registros observados.
- ks_music_favorites: 0 registros.
- Os arquivos ZIP importados no navegador/TV Box permanecem no IndexedDB de cada aparelho; não serão afetados pela transferência de metadados do Supabase.

## 1. Conexão

A integração Supabase já lista o novo projeto. O erro de vínculo anterior foi resolvido ao selecionar a conexão Karaoke.

Reautorize a conta/organização Moraes Tech em ChatGPT → Configurações → Plugins → Supabase. Não forneça senhas nem a service_role por chat.

## 2. Preparar as tabelas e o Storage

No SQL Editor do destino, confirme que a URL contém zpoxuqjmjgxlxvwdzwps. Rode, nesta ordem, os arquivos:

- [KARAOKE-DESTINO-SCHEMA.sql](KARAOKE-DESTINO-SCHEMA.sql): cria sete tabelas, índices, RLS, políticas e bucket privado ks-media.
- [VERIFICAR-DESTINO.sql](VERIFICAR-DESTINO.sql): verifica tabelas, grants, RLS, bucket e contagens com consultas somente leitura.

Não execute no antigo projeto anuncios-ml. O arquivo antigo 20261116_karaoke_catalog.sql é histórico e tem configurações antigas de acesso; não o execute no novo projeto.

## 3. Auth e usuários familiares

No novo projeto, configure Authentication → URL Configuration com o endereço do site https://moraesijui.github.io/karaoke-show/ e o redirecionamento de recuperação https://moraesijui.github.io/karaoke-show/redefinir-senha.html.

Crie/invite a conta de administrador do Karaoke Show no Authentication → Users do destino e confirme o novo usuário.

Depois, somente no SQL Editor do novo projeto, substitua SEU_EMAIL_ADMIN pelo endereço de email da conta recém-criada:

~~~sql
insert into public.ks_admins(user_id)
select id from auth.users where lower(email)=lower('SEU_EMAIL_ADMIN')
on conflict do nothing;

insert into public.ks_family(user_id)
select id from auth.users where lower(email)=lower('SEU_EMAIL_ADMIN')
on conflict do nothing;
~~~

Não copie IDs do usuário antigo sem criar uma conta Auth correspondente no destino. As sessões de login do antigo Supabase não funcionam no novo.

## 4. Copiar o catálogo e histórico

O script tools/sync-catalog-db.mjs reconstrói os metadados a partir dos arquivos data/repertoire.json e data/music-trends.json, sem baixar áudios. Use a URL do projeto NOVO e a service_role do projeto NOVO, somente em ambiente de servidor protegido.

O script preenche catálogo e posições atuais; dias antigos ausentes do índice JSON não são recriados. Se precisar preservar cada posição histórica, exporte-as da origem antes de desligá-la.

Confirme contagens, integridade, licenças e registros em ks_music_sync_runs do novo banco. O bucket e a tabela privada começam vazios: não havia arquivos privados a copiar.

## 5. Automatizar GitHub Actions após validação do destino

Os workflows foram preparados para a variável de Actions KARAOKE_SUPABASE_URL e usam a URL antiga como padrão enquanto essa variável não existir. Somente após validar o esquema:

- Criar **Variable** KARAOKE_SUPABASE_URL com https://zpoxuqjmjgxlxvwdzwps.supabase.co.
- Substituir **Secret** KARAOKE_SUPABASE_SERVICE_ROLE_KEY com a service_role do destino.

Os dois valores devem corresponder ao mesmo projeto. Nunca incluir a chave privilegiada no site, APK ou repositório público. Testar via Actions ambos os workflows e verificar as novas entradas em ks_music_sync_runs.

## 6. Alterar o site/APK no final

Só após o login, metadados e Storage serem testados, atualizar src/cloud-config.js para a URL e a publishable key do DESTINO (esta é a chave pública, não service_role). Gerar novas versões web e APK.

Teste login, consulta aos 239 metadados, funções de administrador, upload autorizado, leitura via URL assinada e exclusão de mídia. Teste também rankings, repertório automático e TV Box física.

## 7. Reversão

Se qualquer teste falhar, volte src/cloud-config.js ao endereço/chave publicável originais e restaure as configurações dos dois workflows para o banco antigo. Não apague as tabelas originais antes da validação final.

**Nenhuma gravação ou exclusão foi feita no Supabase de origem ou no destino durante a preparação destes arquivos.**
