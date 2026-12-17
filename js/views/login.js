// Tela de entrada (e-mail e senha). Só existem dois perfis:
// o e-mail com "amanda" vira a Amanda e o com "gabriel" vira o Gabriel.

import { db } from '../db.js';
import { esc } from '../util.js';
import { icone, comCarregando, toast } from '../ui.js';

export function login(el, aoEntrar) {
  let modo = 'entrar';
  let emailDigitado = localStorage.getItem('pp-ultimo-email') || '';

  const desenhar = (msg = '') => {
    el.innerHTML = `<div class="login">
      <div class="login-ceu" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<span style="--i:${i}">${['💛', '✨', '💕', '🤍'][i % 4]}</span>`).join('')}</div>
      <div class="login-conteudo">
        <div class="login-marca">
          <div class="logo-mark grande">P<span>&amp;</span>P</div>
          <p class="login-frase">Só nosso.<br><span>Da Amanda e do Gabriel 💛</span></p>
        </div>
        <form class="login-card" novalidate>
          <h2>${modo === 'entrar' ? 'Que bom te ver de novo' : 'Primeira vez por aqui?'}</h2>
          <p class="login-sub">${modo === 'entrar' ? 'Entra com seu e-mail e senha' : 'Cria sua conta uma vez só. O app reconhece quem é você pelo e-mail.'}</p>
          <label class="login-campo">${icone('carta', 18)}<input type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required placeholder="seu e-mail" value="${esc(emailDigitado)}"></label>
          <label class="login-campo">${icone('cadeado', 18)}<input type="password" name="senha" autocomplete="${modo === 'entrar' ? 'current-password' : 'new-password'}" required minlength="6" placeholder="${modo === 'entrar' ? 'sua senha' : 'crie uma senha (mín. 6)'}"><button type="button" class="login-olho" data-olho aria-label="Mostrar senha">👁️</button></label>
          <button type="submit" class="btn btn-primario btn-bloco btn-grande">${modo === 'entrar' ? 'Entrar' : 'Criar minha conta'}</button>
          <p class="login-msg ${msg ? 'ok' : ''}" data-msg ${msg ? '' : 'hidden'}>${msg}</p>
          ${db.nuvem ? `<button type="button" class="btn-link login-trocar" data-trocar>${modo === 'entrar' ? 'Primeiro acesso? <strong>Criar conta</strong>' : 'Já tenho conta. <strong>Entrar</strong>'}</button>` : ''}
        </form>
        ${!db.nuvem ? `<p class="login-teste">${icone('brilho', 14)}<span><strong>Modo de teste:</strong> os dados ficam só neste aparelho. Entra com um e-mail que tenha "amanda" ou "gabriel" e qualquer senha.</span></p>` : ''}
      </div>
    </div>`;
  };

  desenhar();

  el.onclick = (e) => {
    if (e.target.closest('[data-trocar]')) {
      emailDigitado = el.querySelector('[name=email]')?.value || emailDigitado;
      modo = modo === 'entrar' ? 'criar' : 'entrar';
      desenhar();
      return;
    }
    const olho = e.target.closest('[data-olho]');
    if (olho) {
      const s = el.querySelector('[name=senha]');
      s.type = s.type === 'password' ? 'text' : 'password';
      olho.textContent = s.type === 'password' ? '👁️' : '🙈';
    }
  };

  el.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target;
    const email = f.elements.email.value.trim();
    const senha = f.elements.senha.value;
    const msg = f.querySelector('[data-msg]');
    msg.hidden = true;
    if (!email || !senha) return toast('Preenche e-mail e senha', 'erro');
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
          desenhar(`Conta criada! Mandei um link de confirmação pra <strong>${esc(email)}</strong>. Confirma lá e depois entra aqui 💛`);
        } else aoEntrar();
      }
    });
  };
}
