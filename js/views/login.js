// Tela de entrada (e-mail e senha). Só existem dois perfis:
// o e-mail do Gabriel e o da Amanda (ver slug_por_email no setup.sql).

import { db } from '../db.js';
import { esc } from '../util.js';
import { icone, comCarregando, toast } from '../ui.js';

export function login(el, aoEntrar) {
  let modo = 'entrar';
  let emailDigitado = localStorage.getItem('pp-ultimo-email') || '';

  const desenhar = (msg = '', tipo = 'ok') => {
    const criar = modo === 'criar';
    el.innerHTML = `<div class="login">
      <div class="login-fundo" aria-hidden="true"><i class="lb lb1"></i><i class="lb lb2"></i><i class="lb lb3"></i></div>
      <div class="login-conteudo">
        <header class="login-marca">
          <img class="login-icone" src="icons/icon-192.png" alt="" width="84" height="84">
          <h1 class="login-logo">P<em>&amp;</em>P</h1>
          <p class="login-frase">O cantinho da Amanda e do Gabriel</p>
        </header>

        <form class="login-card" novalidate>
          ${
            db.nuvem
              ? `<div class="login-abas" role="tablist" style="--pos:${criar ? 1 : 0}">
                  <span class="login-abas-fundo" aria-hidden="true"></span>
                  <button type="button" role="tab" aria-selected="${!criar}" data-modo="entrar" class="${!criar ? 'ativo' : ''}">Entrar</button>
                  <button type="button" role="tab" aria-selected="${criar}" data-modo="criar" class="${criar ? 'ativo' : ''}">Primeiro acesso</button>
                </div>`
              : ''
          }
          <div class="login-titulo">
            <h2>${criar ? 'Criar a sua conta' : 'Bem-vindo de volta'}</h2>
            <p>${criar ? 'É uma vez só. O app reconhece quem é você pelo e-mail.' : 'Entre com o seu e-mail e a sua senha.'}</p>
          </div>

          <label class="login-campo">
            <span class="login-rotulo">E-mail</span>
            <span class="login-input">${icone('carta', 19)}<input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required placeholder="voce@email.com" value="${esc(emailDigitado)}"></span>
          </label>
          <label class="login-campo">
            <span class="login-rotulo">Senha</span>
            <span class="login-input">${icone('cadeado', 19)}<input type="password" name="senha" autocomplete="${criar ? 'new-password' : 'current-password'}" required minlength="6" placeholder="${criar ? 'No mínimo 6 caracteres' : '••••••••'}"><button type="button" class="login-olho" data-olho aria-label="Mostrar senha">${icone('olho', 20)}</button></span>
          </label>

          <p class="login-msg ${tipo}" data-msg ${msg ? '' : 'hidden'}>${msg}</p>
          <button type="submit" class="btn btn-bloco btn-grande login-botao"><span>${criar ? 'Criar minha conta' : 'Entrar'}</span>${icone('seta', 18)}</button>
        </form>

        ${
          !db.nuvem
            ? `<p class="login-teste">${icone('brilho', 14)}<span><strong>Modo de teste:</strong> os dados ficam só neste aparelho. Entre com um e-mail que tenha "amanda" ou "gabriel" e qualquer senha.</span></p>`
            : `<p class="login-rodape">${icone('cadeado', 13)} Só nós dois têm acesso</p>`
        }
      </div>
    </div>`;
  };

  desenhar();

  el.onclick = (e) => {
    const m = e.target.closest('[data-modo]');
    if (m && m.dataset.modo !== modo) {
      emailDigitado = el.querySelector('[name=email]')?.value || emailDigitado;
      modo = m.dataset.modo;
      desenhar();
      return;
    }
    const olho = e.target.closest('[data-olho]');
    if (olho) {
      const s = el.querySelector('[name=senha]');
      const mostrar = s.type === 'password';
      s.type = mostrar ? 'text' : 'password';
      olho.innerHTML = icone(mostrar ? 'olhoFechado' : 'olho', 20);
      olho.setAttribute('aria-label', mostrar ? 'Esconder senha' : 'Mostrar senha');
    }
  };

  el.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const email = f.elements.email.value.trim();
    const senha = f.elements.senha.value;
    const msg = f.querySelector('[data-msg]');
    msg.hidden = true;
    if (!email || !senha) return toast('Preencha o e-mail e a senha', 'erro');
    if (modo === 'criar' && senha.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres', 'erro');
    comCarregando(f.querySelector('[type=submit]'), async () => {
      localStorage.setItem('pp-ultimo-email', email);
      if (modo === 'entrar') {
        await db.entrar(email, senha);
        aoEntrar();
      } else {
        const r = await db.criarConta(email, senha);
        if (r.confirmar) {
          modo = 'entrar';
          emailDigitado = email;
          desenhar(`Conta criada! Enviei um link de confirmação para <strong>${esc(email)}</strong>. Confirme e depois entre aqui.`);
        } else aoEntrar();
      }
    });
  };
}
