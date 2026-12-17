// Tela de entrada (e-mail e senha). Só existem dois perfis:
// o e-mail do Gabriel e o da Amanda (ver slug_por_email no setup.sql).

import { db, CHAVE_JA_ENTROU } from '../db.js';
import { esc } from '../util.js';
import { icone, comCarregando, toast } from '../ui.js';

export function login(el, aoEntrar) {
  // Neste aparelho ainda ninguém entrou? Só "Primeiro acesso". Depois disso, só "Entrar".
  const modo = localStorage.getItem(CHAVE_JA_ENTROU) ? 'entrar' : 'criar';
  let emailDigitado = localStorage.getItem('pp-ultimo-email') || '';

  const desenhar = (msg = '', tipo = 'ok') => {
    const criar = modo === 'criar';
    el.innerHTML = `<div class="login">
      <div class="login-fundo" aria-hidden="true"><i class="lb lb1"></i><i class="lb lb2"></i><i class="lb lb3"></i></div>
      <div class="login-conteudo">
        <header class="login-marca">
          <img class="login-icone" src="icons/icon-192.png" alt="" width="84" height="84">
          <h1 class="login-logo">P<em>&amp;</em>P</h1>
          <p class="login-frase">App do Papete e do Potinho</p>
        </header>

        <form class="login-card" novalidate>
          <div class="login-titulo">
            <h2>${criar ? 'Primeiro acesso' : 'Que bom te ver de novo'}</h2>
            <p>${criar ? 'É uma vez só: depois disso o app lembra de você. Se ainda não tem senha, a que você colocar aqui vira a sua.' : 'Entre com o seu e-mail e a sua senha.'}</p>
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
          <button type="submit" class="btn btn-bloco btn-grande login-botao"><span>${criar ? 'Começar' : 'Entrar'}</span>${icone('seta', 18)}</button>
        </form>

        ${
          !db.nuvem
            ? `<p class="login-teste">${icone('brilho', 14)}<span><strong>Modo de teste:</strong> os dados ficam só neste aparelho. Entre com um e-mail que tenha "amanda" ou "gabriel" e qualquer senha.</span></p>`
            : ''
        }
      </div>
    </div>`;
  };

  desenhar();

  el.onclick = (e) => {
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
        await db.primeiroAcesso(email, senha);
        aoEntrar();
      }
    });
  };
}
