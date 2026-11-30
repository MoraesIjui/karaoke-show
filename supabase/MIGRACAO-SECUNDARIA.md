# Migração do Karaoke Show para o Supabase dedicado

**Projeto em uso pelo aplicativo:** `zpoxuqjmjgxlxvwdzwps` — organização Moraes Tech.  
**Projeto anterior preservado:** `cxufykhucwzexcogxull` — `anuncios-ml`.  
**Data:** 30/11/2026.

## Estado validado

- [x] Novo Supabase conectado e ativo.
- [x] Sete tabelas com RLS, bucket de mídia `ks-media` privado.
- [x] **339** músicas/referências catalogadas, incluindo **33** karaokês elegíveis.
- [x] **300** observações de rankings migradas integralmente do Supabase antigo.
- [x] Uma conta Auth confirmada, com senha, nas tabelas `ks_admins` e `ks_family`.
- [x] As permissões do usuário foram verificadas com o papel PostgreSQL `authenticated` e seu UID.
- [x] Aceitação de MP3/OGG/WAV/M4A/MP4/MIDI/MID/KAR alinhada no banco e no Storage (ver [KARAOKE-MIDI-COMPATIBILIDADE.sql](KARAOKE-MIDI-COMPATIBILIDADE.sql)).
- [x] `src/cloud-config.js` migrado para a URL e **chave publicável do destino**.
- [x] Sessões e cache do cliente isolados por projeto, evitando usar JWT antigo.
- [x] Página de recuperação e ativação atualizada para usar a configuração do destino.
- [x] Os workflows usam exclusivamente a URL do projeto Karaoke e um novo nome de Secret, evitando combinar chave de uma conta com URL da outra.
- [ ] **Secret da conta secundária no GitHub** ainda precisa ser cadastrado pelo proprietário: `KARAOKE_NEW_SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Confirmar login interativo no site publicado e, depois, reprodução/controle em TV Box física.
- [ ] Testar publicação e leitura de um arquivo autorizado no bucket privado.

## Uma configuração manual para a atualização automática

O Secret anterior `KARAOKE_SUPABASE_SERVICE_ROLE_KEY` pertence ao projeto antigo. **Não foi movido, divulgado nem reutilizado.** Os workflows agora ignoram esse Secret.

No novo Supabase, abra [API Keys](https://supabase.com/dashboard/project/zpoxuqjmjgxlxvwdzwps/settings/api-keys). Copie a **service_role legada**, exclusivamente para usar no GitHub Actions. **Nunca envie a chave em chat nem a inclua no site/APK.**

No GitHub, entre em [Secrets and variables → Actions](https://github.com/MoraesIjui/karaoke-show/settings/secrets/actions), crie um segredo de repositório:

- **Name:** `KARAOKE_NEW_SUPABASE_SERVICE_ROLE_KEY`
- **Secret:** chave `service_role` do projeto **`zpoxuqjmjgxlxvwdzwps`**.

Sem esse Secret, as pesquisas diárias de repertório e de tendências continuam publicando seus índices JSON no GitHub; somente a escrita periódica no novo banco é ignorada por segurança. O catálogo no destino permanece com os dados migrados. Após configurar, executar manualmente ambos os workflows e conferir `ks_music_sync_runs` no projeto Karaoke.

**Não é preciso cadastrar `KARAOKE_SUPABASE_URL` como variável**: os workflows agora têm a URL nova explícita.

## Configurar Auth e testar a conta

Na conta secundária, em [Authentication → URL Configuration](https://supabase.com/dashboard/project/zpoxuqjmjgxlxvwdzwps/auth/url-configuration):

- **Site URL:** `https://moraesijui.github.io/karaoke-show/`
- **Redirect URLs:** `https://moraesijui.github.io/karaoke-show/redefinir-senha.html` e `https://moraesijui.github.io/karaoke-show/ativar-conta.html`.

No [Karaoke Show](https://moraesijui.github.io/karaoke-show/), abra a **Biblioteca da família / Catálogo online** e autentique-se com a conta do novo Supabase. O usuário já possui os papéis de administrador e membro da família. A senha não foi copiada do projeto antigo: a conta foi criada no novo Auth.

Músicas que estavam somente no IndexedDB de cada aparelho continuam no mesmo aparelho; **não são transferidas para Supabase** nem apagadas pela migração. O catálogo contém referências, não 339 arquivos de áudio.

## Retorno seguro ao projeto anterior

O projeto `anuncios-ml` continua intacto. Se houver problema após a publicação, a revisão anterior de `src/cloud-config.js` contém a URL e a chave **publicável** da origem; os commits históricos do GitHub permitem restaurá-las. Reverta também as duas alterações de workflow se precisar voltar às gravações periódicas na origem. Evite apagar dados da conta secundária ou desinstalar o APK para fazer rollback.

## Riscos conhecidos

- Limites de e-mail do Supabase podem impedir solicitações frequentes de recuperação de senha.
- O aviso `Leaked Password Protection Disabled` permanece nas configurações de segurança do novo Auth; recomendável habilitar quando disponível no painel.
- O upload e a reprodução física na TV Box ainda dependem de teste com um arquivo cuja utilização seja autorizada.
- O GitHub Actions não publica músicas comerciais: somente metadados, fontes licenciadas e índices.
