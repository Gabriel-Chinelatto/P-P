// Ajustes: perfil, tema (salvo por perfil), data do namoro, instalação e dados.

import { db } from '../db.js';
import { esc, fmtData, hojeISO } from '../util.js';
import { icone, avatar, toast, confirmar, comCarregando, celebrar, hidratarFotos, abrirSheet } from '../ui.js';
import { cabecalho } from '../colecao.js';
import { aplicarTema } from '../tema.js';
import { MODULOS, nomeModulo, SUGESTOES_NOMES } from '../nomes.js';
import { ativarNotificacoes, pushAtivo, suportaPush } from '../eventos.js';
import { LUGARES_LIMEIRA } from '../dados.js';

const VERSAO = '1.1';

function editarApelidos() {
  const chaves = Object.keys(MODULOS);
  abrirSheet({
    titulo: 'Nossos apelidos',
    html: `<p class="texto-2">Troca o nome das partes do app por coisas que só a gente entende. Deixa em branco pra voltar ao normal.</p>
      <form class="form" data-apelidos>
        ${chaves
          .map((k) => {
            const m = MODULOS[k];
            const meu = db.casal?.dados?.nomes?.[k] || {};
            return `<div class="apelido-linha">
              <span class="apelido-e">${m.emoji}</span>
              <div class="apelido-campos">
                <input type="text" name="${k}.titulo" value="${esc(meu.titulo || '')}" placeholder="${esc(m.titulo)}" maxlength="40">
                <input type="text" name="${k}.sub" value="${esc(meu.sub || '')}" placeholder="${esc(SUGESTOES_NOMES[k] ? 'Ex.: ' + SUGESTOES_NOMES[k] : m.sub)}" maxlength="70" class="apelido-sub">
              </div>
            </div>`;
          })
          .join('')}
        <button type="submit" class="btn btn-primario btn-bloco">Salvar nossos apelidos</button>
      </form>`,
    aoAbrir: (sheet, fechar) => {
      sheet.querySelector('form').addEventListener('submit', (e) => {
        e.preventDefault();
        const nomes = {};
        for (const el of e.target.elements) {
          if (!el.name) continue;
          const [k, campo] = el.name.split('.');
          const v = el.value.trim();
          if (!v) continue;
          nomes[k] = { ...(nomes[k] || {}), [campo]: v };
        }
        comCarregando(e.target.querySelector('[type=submit]'), async () => {
          await db.salvarDadosCasal({ nomes });
          toast('Apelidos salvos 💛');
          fechar();
        });
      });
    },
  });
}

function instalado() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function ajustes(el, ctx) {
  const { eu, parceiro: p } = ctx;
  const tema = eu.tema || 'auto';

  el.innerHTML = `<div class="page">
    ${cabecalho({ titulo: 'Ajustes', voltar: true })}

    <section class="card perfil-card">
      <label class="perfil-foto" aria-label="Trocar foto de perfil">
        ${avatar(eu.slug, 'xl')}
        <span class="perfil-foto-cam">${icone('camera', 16)}</span>
        <input type="file" accept="image/*" hidden data-foto-perfil>
      </label>
      <div>
        <strong>${esc(eu.nome)}</strong>
        <small>${db.nuvem ? `${icone('nuvem', 14)} Juntinho com ${esc(p.nome)} na nuvem` : '🧪 Modo de teste (só neste aparelho)'}</small>
        ${eu.foto ? '<button type="button" class="btn-link pequeno" data-acao="tirar-foto">Tirar foto de perfil</button>' : '<small>Toca na bolinha pra colocar sua foto</small>'}
      </div>
    </section>

    <h3 class="grupo-titulo">Notificações</h3>
    <section class="card lista-ajustes">
      <button type="button" class="ajuste-linha ajuste-botao" data-acao="push">${icone('sino', 18)}<span>${pushAtivo() ? '✅ Notificações no celular ligadas' : 'Ligar notificações no celular'}</span>${pushAtivo() ? '' : icone('seta', 16)}</button>
      <p class="texto-2 pequeno ajuste-nota">Tudo o que ${esc(p.nome)} fizer aqui chega pra você ${suportaPush() ? 'como notificação, igual mensagem' : 'quando abrir o app'}. No iPhone, precisa estar instalado na Tela de Início.</p>
    </section>

    <h3 class="grupo-titulo">Do nosso jeito</h3>
    <section class="card lista-ajustes">
      <button type="button" class="ajuste-linha ajuste-botao" data-acao="apelidos">${icone('editar', 18)}<span>Nossos apelidos pras partes do app</span>${icone('seta', 16)}</button>
      <p class="texto-2 pequeno ajuste-nota">Ex.: "${esc(nomeModulo('receitas').padrao.titulo)}" vira "${esc(SUGESTOES_NOMES.receitas)}".</p>
    </section>

    <h3 class="grupo-titulo">Aparência</h3>
    <section class="card">
      <p class="texto-2 pequeno">O tema fica salvo só no seu perfil. ${esc(p.nome)} escolhe o ${p.slug === 'amanda' ? 'dela' : 'dele'}.</p>
      <div class="segmentado segmentado-icones" role="radiogroup" aria-label="Tema">
        <button type="button" class="${tema === 'claro' ? 'ativo' : ''}" data-tema="claro">${icone('sol', 18)}<span>Claro</span></button>
        <button type="button" class="${tema === 'escuro' ? 'ativo' : ''}" data-tema="escuro">${icone('lua', 18)}<span>Escuro</span></button>
        <button type="button" class="${tema === 'auto' ? 'ativo' : ''}" data-tema="auto">${icone('auto', 18)}<span>Automático</span></button>
      </div>
    </section>

    <h3 class="grupo-titulo">Nós dois</h3>
    <section class="card lista-ajustes">
      <label class="ajuste-linha">
        <span>💛 Quando a gente começou</span>
        <input type="date" data-campo="inicio" value="${esc(db.casal?.inicio || '')}" max="${hojeISO()}">
      </label>
      <label class="ajuste-linha">
        <span>🎂 Meu aniversário</span>
        <input type="date" data-campo="aniversario" value="${esc(eu.aniversario || '')}">
      </label>
      <label class="ajuste-linha">
        <span>${icone('pessoa', 18)} Meu nome no app</span>
        <input type="text" data-campo="nome" value="${esc(eu.nome)}" maxlength="30">
      </label>
      ${p.aniversario ? `<div class="ajuste-linha"><span>🎂 Aniversário ${p.slug === 'amanda' ? 'da' : 'do'} ${esc(p.nome)}</span><span class="texto-2">${fmtData(p.aniversario, { curto: true })}</span></div>` : ''}
    </section>

    ${
      !instalado()
        ? `<h3 class="grupo-titulo">Instalar no iPhone</h3>
          <section class="card passos">
            <ol>
              <li><span class="passo-n">1</span><span>Abra este site no <strong>Safari</strong></span></li>
              <li><span class="passo-n">2</span><span>Toque em <strong>Compartilhar</strong> ${icone('compartilhar', 16)}</span></li>
              <li><span class="passo-n">3</span><span>Escolha <strong>Adicionar à Tela de Início</strong></span></li>
              <li><span class="passo-n">4</span><span>Abra o <strong>P&amp;P</strong> pelo ícone, como um app</span></li>
            </ol>
          </section>`
        : ''
    }

    <h3 class="grupo-titulo">Dados</h3>
    <section class="card lista-ajustes">
      <button type="button" class="ajuste-linha ajuste-botao" data-acao="exportar">${icone('baixar', 18)}<span>Baixar uma cópia de tudo</span>${icone('seta', 16)}</button>
      <button type="button" class="ajuste-linha ajuste-botao" data-acao="recarregar">${icone('atualizar', 18)}<span>Sincronizar agora</span>${icone('seta', 16)}</button>
      ${
        !db.nuvem
          ? `<button type="button" class="ajuste-linha ajuste-botao" data-acao="trocar">${icone('trocar', 18)}<span>Virar ${esc(p.nome)} (testar o outro lado)</span>${icone('seta', 16)}</button>
             <button type="button" class="ajuste-linha ajuste-botao" data-acao="exemplos">${icone('brilho', 18)}<span>Preencher com exemplos</span>${icone('seta', 16)}</button>
             <button type="button" class="ajuste-linha ajuste-botao perigo" data-acao="apagar-demo">${icone('lixo', 18)}<span>Apagar os dados de teste</span></button>`
          : ''
      }
    </section>

    <button type="button" class="btn btn-suave btn-bloco btn-sair" data-acao="sair">${icone('sair', 18)}<span>Sair da conta</span></button>
    <p class="rodape-app">P&amp;P · feito com 💛 pra ${esc(db.nome('amanda'))} e ${esc(db.nome('gabriel'))} · versão ${VERSAO}</p>
  </div>`;

  hidratarFotos(el);

  el.onclick = async (e) => {
    const t = e.target.closest('[data-tema]');
    if (t) {
      const novo = t.dataset.tema;
      aplicarTema(novo);
      el.querySelectorAll('[data-tema]').forEach((b) => b.classList.toggle('ativo', b === t));
      comCarregando(null, () => db.salvarPerfil({ tema: novo }));
      return;
    }
    const a = e.target.closest('[data-acao]');
    if (!a) return;
    const acao = a.dataset.acao;
    if (acao === 'apelidos') return editarApelidos();
    if (acao === 'tirar-foto') {
      comCarregando(null, async () => {
        const antiga = eu.foto;
        await db.salvarPerfil({ foto: null });
        if (antiga) db.removerFotos([antiga]);
        toast('Foto tirada');
      });
      return;
    }
    if (acao === 'push') {
      if (pushAtivo()) return toast('Já tá ligado 🔔');
      comCarregando(a, async () => {
        await ativarNotificacoes();
        toast('Notificações ligadas! 🔔');
        ajustes(el, ctx);
      });
      return;
    }
    if (acao === 'sair') {
      if (await confirmar('Você vai precisar do e-mail e da senha para entrar de novo.', { titulo: 'Sair da conta?', ok: 'Sair' })) {
        await db.sair();
        location.hash = '#/inicio';
        location.reload();
      }
    } else if (acao === 'exportar') {
      const blob = new Blob([JSON.stringify(db.exportar(), null, 2)], { type: 'application/json' });
      const nome = `pp-backup-${hojeISO()}.json`;
      const arquivo = new File([blob], nome, { type: 'application/json' });
      if (navigator.canShare?.({ files: [arquivo] })) {
        navigator.share({ files: [arquivo], title: 'Backup do P&P' }).catch(() => {});
      } else {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = nome;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      }
    } else if (acao === 'recarregar') {
      comCarregando(a, async () => {
        await db.recarregar(true);
        toast('Tudo sincronizado');
      });
    } else if (acao === 'trocar') {
      await db.trocarDemo();
      aplicarTema(db.eu.tema || 'auto');
      location.hash = '#/inicio';
      toast(`Agora você é ${db.eu.nome}`);
    } else if (acao === 'exemplos') {
      comCarregando(a, async () => {
        await preencherExemplos(ctx);
        celebrar();
        toast('Exemplos adicionados ✨');
        location.hash = '#/inicio';
      });
    } else if (acao === 'apagar-demo') {
      if (await confirmar('Todos os dados da demonstração neste aparelho serão apagados.', { titulo: 'Apagar tudo?', ok: 'Apagar', perigo: true })) {
        db.apagarDemo();
        await db.entrarDemo(eu.slug);
        location.hash = '#/inicio';
      }
    }
  };

  el.onchange = (e) => {
    const fp = e.target.closest('[data-foto-perfil]');
    if (fp?.files?.[0]) {
      comCarregando(null, async () => {
        const antiga = eu.foto;
        const ref = await db.enviarFoto(fp.files[0], { max: 480, qualidade: 0.85 });
        await db.salvarPerfil({ foto: ref });
        if (antiga) db.removerFotos([antiga]);
        celebrar(['🤳', '💛']);
        toast('Foto nova! Ficou linda 😍');
      });
      return;
    }
    const c = e.target.closest('[data-campo]');
    if (!c) return;
    const campo = c.dataset.campo;
    const v = c.value.trim();
    comCarregando(null, async () => {
      if (campo === 'inicio') {
        await db.salvarCasal({ inicio: v || null });
        if (v) celebrar();
      } else if (campo === 'aniversario') await db.salvarPerfil({ aniversario: v || null });
      else if (campo === 'nome') {
        if (!v) return toast('O nome não pode ficar vazio', 'erro');
        await db.salvarPerfil({ nome: v });
      }
      toast('Salvo');
    });
  };
}

async function preencherExemplos(ctx) {
  const p = ctx.parceiro.slug;
  const eu = ctx.eu.slug;
  const d = (dias) => {
    const x = new Date();
    x.setDate(x.getDate() + dias);
    return hojeISO(x);
  };
  const add = (k, v) => db.adicionar(k, v);
  const lugar = (nome, extra) => {
    const l = LUGARES_LIMEIRA.find((x) => x[0] === nome);
    return add('lugar', { nome: l[0], tipo: l[1], endereco: `${l[2]}, Limeira - SP`, lat: l[3], lon: l[4], ...extra });
  };
  await add('hobby', { nome: 'Devocional juntos', emoji: '📖', de: 'nosso', status: 'fazendo', custo: 0, onde: 'casa', fe: true, notas: 'Plano de Provérbios: um capítulo por dia.' });
  await add('hobby', { nome: 'Pintura em tela', emoji: '🎨', de: 'nosso', status: 'quero', custo: 1, onde: 'casa' });
  await add('hobby', { nome: 'Noite de fondue de chocolate', emoji: '🫕', de: p, status: 'feito', custo: 2, onde: 'casa', avaliacao: { gabriel: 5, amanda: 5 }, repetir: 'sim' });
  await add('hobby', { nome: 'Cultivar uma horta', emoji: '🌱', de: eu, status: 'pausado', custo: 1, onde: 'casa' });
  await add('sonho', { titulo: 'Conhecer Gramado no Natal', categoria: 'viagem', quando: 'Um dezembro desses', feito: false });
  await add('sonho', { titulo: 'Ver o pôr do sol em Fernando de Noronha', categoria: 'viagem', feito: false });
  await add('sonho', { titulo: 'Ir num show de louvor juntos', categoria: 'show', feito: true, feito_em: d(-20) });
  await add('memoria', { titulo: 'Piquenique no Parque Cidade', data: d(-6), local: 'Parque Cidade', humor: '🥰', texto: 'Levamos bolo de cenoura e ficamos até escurecer.', frase: 'Esse é o nosso lugar' });
  await add('memoria', { titulo: 'Café no Casarão', data: d(-15), local: 'Casarão Café', humor: '😌', texto: 'Chovia e a gente nem ligou.' });
  await add('filme', { titulo: 'The Chosen', tipo: 'serie', status: 'vendo', onde: 'Angel / app The Chosen' });
  await add('filme', { titulo: 'Up: Altas Aventuras', tipo: 'filme', status: 'visto', onde: 'Disney+', notas: { gabriel: 5, amanda: 5 } });
  await add('filme', { titulo: 'Divertida Mente 2', tipo: 'filme', status: 'quero', onde: 'Disney+' });
  await lugar('Casarão Café', { status: 'fomos', preco: 2, voltaria: 'sim', notas: { gabriel: 4, amanda: 5 }, pedir: 'Cappuccino e pão de queijo' });
  await lugar('Parque Cidade', { status: 'fomos', voltaria: 'sim' });
  await lugar('Horto Florestal André Franco Montoro', { status: 'quero' });
  await lugar('Pizzaria Big Boca', { status: 'quero', preco: 2 });
  await add('receita', { nome: 'Strogonoff de frango', tipo: 'salgado', dificuldade: 'facil', tempo: '40 min', status: 'quero', ingredientes: 'Peito de frango\nCreme de leite\nCatchup\nMostarda\nChampignon\nBatata palha' });
  await add('presente', { nome: 'Bíblia de estudo com capa de couro', prioridade: 3, preco: 180, dono: eu, ganhei: false });
  await add('presente', { nome: 'Livro "Mulheres da Bíblia"', prioridade: 2, preco: 50, dono: eu, ganhei: false });
  await add('data', { titulo: 'Aniversário da sogra', data: d(9).replace(/^\d{4}/, '1970'), anual: true, emoji: '🎂' });
  await add('data', { titulo: 'Retiro de casais da igreja', data: d(30), anual: false, emoji: '⛪' });
  for (const t of ['Porque você ora por mim.', 'Porque seu abraço é o meu lugar favorito.', 'Porque você ri das minhas piadas ruins.']) await add('motivo', { para: p, texto: t, lido: false });
  await add('carta', { para: p, tipo: 'quando', quando: 'estiver com saudade', texto: 'Se você tá lendo isso, é porque tá com saudade. Eu também tô. Fecha o olho e lembra do nosso piquenique no Parque Cidade 💛', titulo: '' });
}
