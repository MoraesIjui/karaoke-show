# Administração da biblioteca familiar — Karaoke Show

**Projeto dedicado:** `zpoxuqjmjgxlxvwdzwps` (Moraes Tech). O projeto `anuncios-ml` é somente a origem preservada.

## Estado confirmado

- Há um usuário autenticado, confirmado e com senha, vinculado a `ks_admins` e `ks_family`.
- As permissões foram verificadas usando o papel `authenticated`.
- O bucket `ks-media` é privado, e somente administradores podem publicar arquivos.
- São aceitos MP3/OGG/WAV/M4A/MP4/MID/MIDI/KAR até 25 MB, respeitando os direitos de uso.

## Adicionar familiares ou administradores

Crie/confirme o usuário no Authentication → Users do **novo** projeto. Depois, no SQL Editor do mesmo projeto, substitua o e-mail:

```sql
insert into public.ks_family(user_id)
select id from auth.users where lower(email)=lower('SEU_EMAIL_AQUI')
on conflict do nothing;
```

Para conceder também administração:

```sql
insert into public.ks_admins(user_id)
select id from auth.users where lower(email)=lower('SEU_EMAIL_AQUI')
on conflict do nothing;
```

Não conceda o papel de administrador a contas que devem apenas cantar. Consulte [a migração](MIGRACAO-SECUNDARIA.md) para recuperação de senha e atualização dos catálogos.
