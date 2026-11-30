# ERP-Gaucho – Prévia Cloudflare v0.4

**Estado:** pacote testável localmente, **não publicado**. Necessita da autenticação
Cloudflare do responsável para efetuar o deploy. Esta é apenas a prévia para o sócio.

## Conteúdo

- Interface fiel ao RAIZ ERP v0.3, adaptada para Workers Static Assets.
- Fichas originais de prenda e peão (PDF + WEBP) preservadas.
- Endpoints GET simulados por JSON de dados 100% fictícios coletados da v0.3.
- Senha obrigatória via Secret e proteção de **todos** os caminhos, inclusive CSS e PDFs.
- POST/PUT/PATCH/DELETE bloqueados (403). Não há banco de dados.
- Fichas que já tinham medidas fictícias podem gerar PDFs previamente preparados.

**Limitações:** alterar dados, salvar medidas, processar cobranças, autenticar funcionários,
ligar SEFAZ ou operar clientes reais não é possível nesta prévia. Para isso é preciso
backend persistente + banco + autorização com perfis. Não use para dados reais.

## Implantação

1. Acesse sua conta Cloudflare legítima e confirme permissão de deploy de Workers.
2. Baixe este diretório e, com Node.js instalado, execute `npm install`.
3. Faça login com `npx wrangler login` no próprio navegador. Não compartilhe tokens.
4. Defina a senha de acesso via `npx wrangler secret put ERP_PREVIEW_PASSWORD`.
   Digite uma senha aleatória forte com pelo menos 14 caracteres, **não no repositório**.
5. Execute `npm run deploy`. Wrangler retornará URL `*.workers.dev` após sucesso.
6. Abra no navegador via HTTPS; usuário HTTP Basic `avaliacao`, senha digitada no secret.
7. Para desenvolvimento local, crie `.dev.vars` apenas no seu computador com
   `ERP_PREVIEW_PASSWORD="uma-senha-forte-de-teste"`, e execute `npm run dev`.
   Nunca envie `.dev.vars` ao GitHub.

### Avisos de segurança

- Configure regras de acesso e proteção adicionais na Cloudflare se for compartilhar
  a prévia com terceiros. O Basic Auth sozinho não substitui Cloudflare Access.
- **assets.run_worker_first=true** é obrigatório para a senha proteger também
  as imagens, estilos, JS, arquivos JSON e PDFs.
- As fichas PDF incluem identidade visual e nomes de CTGs. Confirme com o cliente
  a autorização para compartilhá-las com avaliadores.
- Os dados fictícios não devem ser confundidos com registros operacionais.
- A Cloudflare tem limites de uso; monitore Usage em Workers & Pages.

### Próxima etapa operacional

Manter o mesmo front-end e implantar API com dados persistentes e autenticação.
É possível adaptar a camada de dados para Workers + D1 ou utilizar um backend
FastAPI externo com PostgreSQL. A escolha depende do custo e das regras de negócio.
