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

## 5. Notificações no celular (push), uns 15 minutos, tudo pelo site do Supabase
As chaves já foram geradas e estão no `p&p segredos.txt` (fora desta pasta). A chave **pública** já está no `config.js`.

1. **Publicar as duas funções.** Em Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**:
   - Nome `notificar`: apague o exemplo, cole todo o `supabase/functions/notificar/index.ts` e clique em **Deploy function**.
   - Repita com o nome `momento-do-dia` e o arquivo `supabase/functions/momento-do-dia/index.ts`.
   - Em cada função, abra **Details** e desligue **Verify JWT with legacy secret** (ou "Enforce JWT verification"). Depois clique em **Save changes**.
2. **Guardar os segredos.** Em Edge Functions → **Secrets**, adicione os 4 (os valores estão no `p&p segredos.txt`):
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` e `WEBHOOK_SEGREDO`.
3. **Ligar os avisos.** No **SQL Editor**, rode o arquivo `supabase-notificacoes (TEM SEGREDO).sql`. Ele fica na pasta NAMORO, fora de `app/`, e **nunca vai para o GitHub**. O arquivo faz duas coisas:
   - cria o gatilho que avisa o outro a cada coisa feita no app;
   - agenda o aviso da hora surpresa do P&P Real.
4. **Nos dois iPhones**, abra o app pelo ícone, vá em **Ajustes** e toque em **Ligar notificações no celular**.

Tudo isso continua no plano grátis (as funções têm 500 mil chamadas por mês; o app usa umas 25 mil).

## 6. Cinema de Limeira (Filmes e séries), uns 3 minutos
O site do Arcoplex não deixa o app ler a programação direto, então uma função faz a ponte. Ela não usa segredo nenhum.
1. Em Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**, com o nome `cinema`: apague o exemplo, cole todo o `supabase/functions/cinema/index.ts` e clique em **Deploy function**.
2. Abra **Details**, desligue **Verify JWT with legacy secret** (ou "Enforce JWT verification") e clique em **Save changes**.
3. Pronto: em **Filmes e séries → Cinema de Limeira** aparecem os filmes em cartaz, em pré-venda e em breve.

## 7. E-mail da Amanda (rodar uma vez)
No **SQL Editor**, rode de novo o `supabase/setup.sql` inteiro (pode rodar quantas vezes quiser). Assim o e-mail dela vira o perfil "amanda".


## 8. Xuxu (o assistente, usa o Groq de graça), uns 3 minutos
1. Em Supabase → **Edge Functions** → **Secrets**, adicione `GROQ_API_KEY` com a chave do Groq (está no `p&p segredos.txt`). Opcional: `GROQ_MODEL` para trocar o modelo (padrão `openai/gpt-oss-120b`).
2. **Deploy a new function** → **Via Editor**, com o nome `xuxu`: apague o exemplo, cole todo o `supabase/functions/xuxu/index.ts` e clique em **Deploy function**.
3. Abra **Details**, desligue **Verify JWT with legacy secret** e clique em **Save changes**. (A própria função confere se quem chamou está logado no P&P.)
4. Pronto: a bolinha do Xuxu, as cartinhas, a pergunta extra, as ideias de presente e a retrospectiva passam a funcionar.

## Ao publicar uma versão nova
Aumente o número em `sw.js` (`const VERSAO = 'pp-v1.1.1'`) para os iPhones baixarem a atualização.

## Plano grátis: o que saber
- O Supabase oferece 500 MB de banco e 1 GB de fotos. As fotos são reduzidas para cerca de 300 KB antes do envio, então cabem milhares.
- Se ninguém abrir o app por **7 dias**, o Supabase pausa o projeto. Para reativar, é só entrar no painel e clicar em **Restore**. Usando com frequência, isso não acontece.
- Para fazer backup, use **Ajustes → Baixar uma cópia de tudo**.
