# P&P: como colocar no ar (custo zero)

O app já funciona em **modo demonstração**: os dados ficam no próprio aparelho. Para os dois iPhones sincronizarem, faltam 3 passos, uma vez só.

## 1. Banco de dados grátis (Supabase), uns 10 minutos
1. Crie uma conta em https://supabase.com. Dá para entrar com o GitHub (`gabriel-chinelatto`).
2. Clique em **New project**. Use o nome `pp`, região **South America (São Paulo)** e uma senha forte, que deve ficar guardada fora deste Drive compartilhável.
3. Abra **SQL Editor → New query**, cole todo o arquivo `supabase/setup.sql` e clique em **Run**.
   - Se o e-mail de algum de vocês **não** tiver "gabriel" ou "amanda" no endereço, troque antes as duas linhas `coloque.o.email...` no começo do script.
4. Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email**. É opcional, mas deixa o primeiro acesso direto.
5. Em **Project Settings → API**, copie o **Project URL** e a chave **anon public**, e cole os dois no `config.js`.

> A chave "anon" pode ficar no código: quem protege os dados são as regras do `setup.sql`. Elas fazem quatro coisas:
> - Só existem 2 perfis.
> - Cartas ficam trancadas até a data.
> - A resposta do outro só aparece depois que você responde.
> - Quem é dono da lista de presentes nunca vê as reservas.

## 2. Hospedagem grátis (GitHub Pages)
1. Crie um repositório **público** chamado `pp` no GitHub. O plano gratuito do Pages exige repositório público, mas o código não contém nenhum dado de vocês.
2. Envie o conteúdo desta pasta `app/` para a raiz do repositório.
3. Em **Settings → Pages → Source**, escolha **Deploy from a branch**, depois a branch `main` e a pasta `/ (root)`.
4. O endereço será `https://gabriel-chinelatto.github.io/pp/`.

Outra opção é o Netlify, que vocês já usam: basta arrastar a pasta `app/` para https://app.netlify.com/drop.

## 3. Instalar nos iPhones
1. Abra o endereço no **Safari**.
2. Toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone **P&P**, toque em **Primeiro acesso? Criar conta** e use o seu e-mail.
4. Depois que as duas contas existirem, ninguém mais consegue criar conta.

## 4. Ligar o app depois de instalado
- Em **Ajustes**, cada um toca em **Ligar notificações no celular** (o iPhone pede permissão).
- Em **Ajustes → Nossos apelidos**, vocês podem renomear as partes do app (ex.: Receitas → "Nutri e seu potinho cozinhando").

## 5. Notificações no celular (push), uns 15 minutos
O app já mostra os avisos por dentro. Para chegar **como notificação no iPhone**, falta configurar o servidor uma vez:
1. **Gerar as chaves VAPID** (um par de chaves só de vocês): rode `npx web-push generate-vapid-keys` ou use https://vapidkeys.com.
   - A chave **pública** vai em `config.js` (`VAPID_PUBLIC_KEY`).
   - A chave **privada** fica **só** no Supabase (passo 2). Nunca coloque no site.
2. Instalar a Supabase CLI e, dentro de `app/`, rodar:
   ```
   supabase login
   supabase link --project-ref SEU-PROJETO
   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:seu@email WEBHOOK_SEGREDO=uma-frase-secreta
   supabase functions deploy notificar --no-verify-jwt
   supabase functions deploy momento-do-dia --no-verify-jwt
   ```
3. **Webhook** (avisar o outro a cada coisa feita): Supabase → Database → Webhooks → Create.
   - Tabela `items`, evento **Insert**, tipo **Supabase Edge Functions**, função `notificar`.
   - Em *HTTP Headers*, adicione `x-pp-segredo` com o mesmo valor do `WEBHOOK_SEGREDO`.
4. **Hora surpresa do P&P Real**: Database → Extensions, ligue `pg_cron` e `pg_net`. Depois abra `supabase/agendar-momento.sql`, troque `SEU-PROJETO` e `SEU-SEGREDO` e rode no SQL Editor.
5. Publique de novo o site (com a chave pública no `config.js`) e ligue as notificações em Ajustes nos dois iPhones.

Tudo isso continua no plano grátis (as funções têm 500 mil chamadas por mês; o app usa umas 45 mil).

## Ao publicar uma versão nova
Aumente o número em `sw.js` (`const VERSAO = 'pp-v1.1.1'`) para os iPhones baixarem a atualização.

## Plano grátis: o que saber
- O Supabase oferece 500 MB de banco e 1 GB de fotos. As fotos são reduzidas para cerca de 300 KB antes do envio, então cabem milhares.
- Se ninguém abrir o app por **7 dias**, o Supabase pausa o projeto. Para reativar, é só entrar no painel e clicar em **Restore**. Usando com frequência, isso não acontece.
- Para fazer backup, use **Ajustes → Baixar uma cópia de tudo**.
