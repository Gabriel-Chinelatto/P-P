// Início: contador, avisos, o que rolou e o atalho para tudo do app.

import { db } from '../db.js';
import { esc, fmtData, tempoJuntos, descreverTempo, fmtRelativo, dataLocal } from '../util.js';
import { icone, avatar, abrirFormulario, toast, celebrar, hidratarFotos, abrirSheet, comCarregando, vibrar } from '../ui.js';
import { avisoEspaco } from '../espaco.js';
import { nomeModulo } from '../nomes.js';
import { naoVistos, abrirCentral, abrirReferencia } from '../eventos.js';
import { datasEspeciais, textoContagem } from './datas.js';
import { cartaoRetrospectiva } from '../retrospectiva.js';
import { estadoPergunta } from './pergunta.js';
import { cartasNovas } from './cartas.js';
import { motivoDoDia, motivosNovos } from './motivos.js';
import { estadoAgora } from './agora.js';
import { cartaoVersiculo } from './versiculos.js';
import { resumoTreinoInicio, sessaoAtual } from './treino.js';

function saudacao() {
  const h = new Date().getHours();
  if (h < 5) return 'Boa madrugada';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function definirInicio() {
  abrirFormulario({
    titulo: 'Quando tudo começou?',
    campos: [{ nome: 'inicio', tipo: 'data', rotulo: 'O dia em que a gente começou a namorar', obrigatorio: true }],
    valores: { inicio: db.casal?.inicio || '' },
    aoSalvar: async (v) => {
      await db.salvarCasal({ inicio: v.inicio });
      celebrar();
      toast('Salvo 💛');
    },
  });
}

function hero() {
  const ini = db.casal?.inicio;
  if (!ini) {
    return `<section class="hero hero-vazio">
      <div class="hero-brilhos" aria-hidden="true"><span>💛</span><span>✨</span><span>💕</span></div>
      <p class="hero-rotulo">Contador de dias juntos</p>
      <h2 class="hero-chamada">Quando tudo começou?</h2>
      <button type="button" class="btn btn-claro" data-acao="definir-inicio">${icone('calendario', 18)}<span>Colocar a data</span></button>
    </section>`;
  }
  const base = dataLocal(ini);
  const hoje = new Date();
  if (base > hoje) {
    // Ainda vai chegar o dia (a data foi cadastrada antes)
    const faltam = Math.ceil((base - hoje) / 864e5);
    return `<section class="hero" data-acao="definir-inicio" role="button" tabindex="0">
      <div class="hero-brilhos" aria-hidden="true"><span>💛</span><span>✨</span><span>💕</span></div>
      <p class="hero-rotulo">Nosso dia começa em</p>
      <p class="hero-numero"><strong>${faltam}</strong><span>${faltam === 1 ? 'dia' : 'dias'}</span></p>
      <p class="hero-desde">${fmtData(ini)}</p>
    </section>`;
  }
  const t = tempoJuntos(ini);
  const ehAniversario = base.getDate() === hoje.getDate() && t.dias > 0;
  const mensagem = ehAniversario ? (base.getMonth() === hoje.getMonth() ? `Feliz ${t.anos} ${t.anos === 1 ? 'ano' : 'anos'} de nós! 💍` : `Feliz ${t.anos * 12 + t.meses} meses, amor! 💕`) : '';
  return `<section class="hero" data-acao="definir-inicio" role="button" tabindex="0">
    <div class="hero-brilhos" aria-hidden="true"><span>💛</span><span>✨</span><span>💕</span></div>
    ${mensagem ? `<p class="hero-festa">${mensagem}</p>` : ''}
    <p class="hero-rotulo">${t.dias === 0 ? 'Hoje é o nosso dia' : 'Juntos há'}</p>
    <p class="hero-numero"><strong>${t.dias.toLocaleString('pt-BR')}</strong><span>${t.dias === 1 ? 'dia' : 'dias'}</span></p>
    <p class="hero-detalhe">${descreverTempo(t)}</p>
    <p class="hero-desde">desde ${fmtData(ini)}</p>
  </section>`;
}

// ---------------------------------------------------------------- "Tudo nosso": ordem e telas de cada um
const PADRAO_TILES = ['hobbies', 'cantinho', 'calendario', 'agora', 'versiculos', 'treino', 'sonhos', 'lugares', 'filmes', 'receitas', 'presentes', 'roleta'];

/** Do jeito que cada um arrumou (fica no banco, então vale no celular novo também). */
function arrumacao(slug) {
  const a = db.casal?.dados?.inicio?.[slug] || {};
  const ordem = (a.ordem || []).filter((k) => PADRAO_TILES.includes(k));
  for (const k of PADRAO_TILES) if (!ordem.includes(k)) ordem.push(k); // tela nova do app entra no fim
  return { ordem, ocultos: new Set((a.ocultos || []).filter((k) => PADRAO_TILES.includes(k))) };
}

async function salvarArrumacao(slug, ordem, ocultos) {
  const inicio = { ...(db.casal?.dados?.inicio || {}), [slug]: { ordem, ocultos: [...ocultos] } };
  await db.salvarDadosCasal({ inicio });
}

function abrirEditarInicio(ctx) {
  const slug = ctx.eu.slug;
  let { ordem, ocultos } = arrumacao(slug);
  const linha = (k, i) => {
    const nm = nomeModulo(k);
    const visivel = !ocultos.has(k);
    return `<li class="ei-linha ${visivel ? '' : 'oculto'}" data-k="${k}">
      <span class="ei-e">${nm.emoji}</span>
      <span class="ei-nome">${esc(nm.titulo)}</span>
      <button type="button" class="ei-btn" data-subir aria-label="Subir" ${i === 0 ? 'disabled' : ''}>${icone('cima', 18)}</button>
      <button type="button" class="ei-btn" data-descer aria-label="Descer" ${i === ordem.length - 1 ? 'disabled' : ''}>${icone('baixo', 18)}</button>
      <button type="button" class="ei-olho ${visivel ? 'ligado' : ''}" data-olho aria-label="${visivel ? 'Esconder' : 'Mostrar'}">${icone(visivel ? 'olho' : 'olhoFechado', 19)}</button>
    </li>`;
  };
  abrirSheet({
    titulo: 'Editar o Início',
    classe: 'sheet-editar-inicio',
    html: `<p class="texto-2 pequeno">Arrume do seu jeito: ↑↓ muda a ordem e o 👁 esconde o que você não usa. Só muda pra você, ${esc(ctx.parceiro.nome)} arruma o ${ctx.parceiro.slug === 'amanda' ? 'dela' : 'dele'}.</p>
      <ul class="ei-lista" data-sem-arraste></ul>
      <div class="ei-acoes"><button type="button" class="btn btn-suave" data-padrao>Voltar ao padrão</button><button type="button" class="btn btn-primario" data-pronto>Pronto</button></div>`,
    aoAbrir: (sheet, fechar) => {
      const ul = sheet.querySelector('.ei-lista');
      const desenhar = () => (ul.innerHTML = ordem.map(linha).join(''));
      desenhar();
      ul.addEventListener('click', (e) => {
        const li = e.target.closest('[data-k]');
        if (!li) return;
        const k = li.dataset.k;
        const i = ordem.indexOf(k);
        if (e.target.closest('[data-subir]') && i > 0) [ordem[i - 1], ordem[i]] = [ordem[i], ordem[i - 1]];
        else if (e.target.closest('[data-descer]') && i < ordem.length - 1) [ordem[i + 1], ordem[i]] = [ordem[i], ordem[i + 1]];
        else if (e.target.closest('[data-olho]')) {
          if (ocultos.has(k)) ocultos.delete(k);
          else if (ordem.length - ocultos.size <= 1) return toast('Deixa pelo menos uma 😉');
          else ocultos.add(k);
        } else return;
        vibrar(6);
        desenhar();
        ul.querySelector(`[data-k="${k}"]`)?.classList.add('mexeu');
      });
      sheet.querySelector('[data-padrao]').addEventListener('click', () => {
        ordem = [...PADRAO_TILES];
        ocultos = new Set();
        desenhar();
      });
      sheet.querySelector('[data-pronto]').addEventListener('click', (e) =>
        comCarregando(e.currentTarget, async () => {
          await salvarArrumacao(slug, ordem, ocultos);
          fechar();
          toast('Início arrumado ✨');
        })
      );
    },
  });
}

/** Os blocos do app, com o nome que a gente escolheu. */
function tiles(ctx) {
  const n = (k, fn = () => true) => db.lista(k).filter(fn).length;
  const nCartas = cartasNovas(ctx).length;
  const nMotivos = motivosNovos(ctx).length;
  const { ordem, ocultos } = arrumacao(ctx.eu.slug);
  const lista = [
    ['hobbies', 'hobbies', `${n('hobby', (h) => h.data.status === 'fazendo')} rolando agora · ${n('hobby', (h) => h.data.status === 'quero')} pra experimentar`, 'c-pessego'],
    ['cantinho', 'cantinho', nCartas + nMotivos ? `${nCartas + nMotivos} esperando você 💛` : 'Cartinhas, potinho e pergunta', 'c-rosa', nCartas + nMotivos],
    ['calendario', 'calendario', `${n('memoria')} ${n('memoria') === 1 ? 'memória' : 'memórias'}`, 'c-lilas'],
    ['agora', 'agora', 'A foto do dia', 'c-amarelo'],
    ['versiculos', 'versiculos', `${n('versiculo_ok', (i) => db.slugDe(i) === ctx.eu.slug)} decorados por você`, 'c-azul'],
    ['treino', 'treino', resumoTreinoInicio(ctx), 'c-verde'],
    ['sonhos', 'sonhos', `${n('sonho', (i) => !i.data.feito)} na lista`, 'c-azul'],
    ['lugares', 'lugares', `${n('lugar', (i) => i.data.status !== 'fomos')} pra conhecer`, 'c-verde'],
    ['filmes', 'filmes', `${n('filme', (i) => i.data.status !== 'visto')} na fila`, 'c-vermelho'],
    ['receitas', 'receitas', `${n('receita')} ${n('receita') === 1 ? 'salva' : 'salvas'}`, 'c-laranja'],
    ['presentes', 'presentes', 'Pra gente acertar sempre', 'c-rosa'],
    ['roleta', 'roleta', 'Sem ideia? Sorteia!', 'c-lilas'],
  ];
  return lista
    .filter(([rota]) => !ocultos.has(rota))
    .sort((a, b) => ordem.indexOf(a[0]) - ordem.indexOf(b[0]))
    .map(([rota, mod, sub, cor, badge]) => {
      const nm = nomeModulo(mod);
      return `<button type="button" class="tile ${cor}" data-ir="${rota}">
        <span class="tile-e">${nm.emoji}</span>
        ${badge ? `<span class="tile-badge">${badge}</span>` : ''}
        <strong>${esc(nm.titulo)}</strong>
        <small>${esc(sub)}</small>
      </button>`;
    })
    .join('');
}

export function inicio(el, ctx) {
  const { eu, parceiro: p } = ctx;
  const proximas = datasEspeciais().filter((x) => !x.passou);
  const prox = proximas[0];
  const cartas = cartasNovas(ctx);
  const novosMotivos = motivosNovos(ctx);
  const motivo = motivoDoDia(ctx);
  const nv = naoVistos().length;
  const real = estadoAgora(ctx);
  const nmReal = nomeModulo('agora').titulo;
  const ultimos = db.lista('evento').slice(0, 4);
  const doOutro = p.slug === 'amanda' ? 'da' : 'do';

  const avisos = [];
  if (!real.minha && real.liberado)
    avisos.push(`<button type="button" class="aviso aviso-real" data-ir="agora"><span class="aviso-e">⚡</span><span><strong>${real.naJanela ? `É agora! Hora do ${esc(nmReal)}` : `Falta a sua foto de hoje no ${esc(nmReal)}`}</strong><small>${real.naJanela ? 'Corre, são só 2 minutinhos!' : 'Ainda dá tempo de postar'}</small></span>${icone('camera', 18)}</button>`);
  if (cartas.length) avisos.push(`<button type="button" class="aviso aviso-carta" data-ir="cantinho/cartas"><span class="aviso-e">💌</span><span><strong>${cartas.length === 1 ? 'Chegou uma cartinha pra você!' : `Chegaram ${cartas.length} cartinhas pra você!`}</strong><small>De ${esc(p.nome)}. Toca pra abrir</small></span>${icone('seta', 16)}</button>`);
  if (novosMotivos.length) avisos.push(`<button type="button" class="aviso" data-ir="cantinho/potinho"><span class="aviso-e">🫙</span><span><strong>${novosMotivos.length} ${novosMotivos.length === 1 ? 'papelzinho novo' : 'papeizinhos novos'} no potinho</strong><small>${esc(p.nome)} escreveu pensando em você</small></span>${icone('seta', 16)}</button>`);
  const sessao = sessaoAtual();
  if (sessao) avisos.push(`<button type="button" class="aviso" data-ir="treino"><span class="aviso-e">${esc(sessao.emoji || '💪')}</span><span><strong>${esc(sessao.nome)} em andamento</strong><small>Toca pra continuar de onde parou</small></span>${icone('seta', 16)}</button>`);
  const espaco = avisoEspaco();
  if (espaco) avisos.push(espaco);
  if (prox && prox.dias <= 3) avisos.push(`<button type="button" class="aviso aviso-data" data-ir="calendario"><span class="aviso-e">${prox.emoji}</span><span><strong>${esc(prox.titulo)}</strong><small>${textoContagem(prox.dias)}${prox.dias > 0 ? `, ${fmtData(prox.data, { curto: true, ano: false })}` : ''}</small></span>${icone('seta', 16)}</button>`);

  el.innerHTML = `<div class="page page-inicio">
    <header class="inicio-topo">
      <button type="button" class="eu-avatar" data-ir="ajustes" aria-label="Ajustes">${avatar(eu.slug, 'md')}</button>
      <div class="inicio-nome">
        <p class="saudacao">${saudacao()},</p>
        <h1>${esc(eu.nome)}</h1>
      </div>
      <button type="button" class="btn-icone sino" data-acao="sino" aria-label="Notificações">${icone('sino', 22)}${nv ? `<span class="sino-badge">${nv > 9 ? '9+' : nv}</span>` : ''}</button>
    </header>

    ${hero()}

    ${cartaoRetrospectiva()}

    ${avisos.length ? `<div class="avisos">${avisos.join('')}</div>` : ''}

    <div class="grade-2">
      <button type="button" class="card mini-card" data-ir="calendario">
        <span class="mini-rotulo">${icone('calendario', 16)} Próxima data</span>
        ${prox ? `<strong class="mini-grande">${prox.dias === 0 ? 'Hoje!' : prox.dias === 1 ? 'Amanhã' : `${prox.dias} <small>dias</small>`}</strong><span class="mini-texto">${prox.emoji} ${esc(prox.titulo)}</span>` : `<strong class="mini-grande">—</strong><span class="mini-texto">Nenhuma data marcada</span>`}
      </button>
      <button type="button" class="card mini-card mini-pergunta" data-ir="cantinho/pergunta">
        <span class="mini-rotulo">${icone('pergunta', 16)} Pergunta do dia</span>
        <strong class="mini-status" data-pergunta-status>…</strong>
        <span class="mini-texto" data-pergunta-texto></span>
      </button>
    </div>

    ${motivo ? `<button type="button" class="card motivo-dia papel-${p.slug}" data-ir="cantinho/potinho"><span class="motivo-dia-rotulo">🫙 Do potinho, pra você lembrar hoje</span><p>“${esc(motivo.data.texto)}”</p><span class="motivo-dia-de">— ${esc(p.nome)}</span></button>` : ''}

    ${cartaoVersiculo(ctx)}

    <h3 class="grupo-titulo grupo-com-acao"><span>Tudo nosso</span><button type="button" class="btn-link" data-acao="editar-inicio">${icone('editar', 14)} Editar</button></h3>
    <div class="mais-grade">${tiles(ctx)}</div>

    ${
      ultimos.length
        ? `<h3 class="grupo-titulo grupo-com-acao"><span>O que rolou por aqui</span><button type="button" class="btn-link" data-acao="sino">ver tudo</button></h3>
          <div class="card notif-lista">${ultimos
            .map((ev) => {
              const autor = db.slugDe(ev);
              return `<button type="button" class="notif-linha" data-ev="${ev.id}">${avatar(autor, 'sm')}<span class="notif-corpo"><span>${esc(ev.data.texto)}</span><small>${ev.data.emoji || '💛'} ${autor === eu.slug ? 'você' : esc(db.nome(autor))} · ${fmtRelativo(ev.created_at)}</small></span></button>`;
            })
            .join('')}</div>`
        : `<p class="texto-2 centro pequeno">Tudo o que a gente fizer aqui aparece pro outro na hora 💛</p>`
    }
  </div>`;

  hidratarFotos(el);

  estadoPergunta(ctx).then((s) => {
    const st = el.querySelector('[data-pergunta-status]');
    const tx = el.querySelector('[data-pergunta-texto]');
    if (!st) return;
    if (s.respondi && s.parceiroRespondeu) {
      st.textContent = 'Os dois responderam 💬';
      tx.textContent = 'Bora ver as respostas';
    } else if (s.respondi) {
      st.textContent = 'Você respondeu ✓';
      tx.textContent = `Esperando ${p.nome}`;
    } else if (s.parceiroRespondeu) {
      st.textContent = `${p.nome} respondeu!`;
      tx.textContent = 'Responde pra ver 👀';
      st.closest('.mini-card').classList.add('destaque');
    } else {
      st.textContent = 'Pergunta nova';
      tx.textContent = s.pergunta.length > 52 ? s.pergunta.slice(0, 50) + '…' : s.pergunta;
    }
  });

  el.onclick = (e) => {
    if (e.target.closest('[data-acao="definir-inicio"]')) return definirInicio();
    if (e.target.closest('[data-acao="editar-inicio"]')) return abrirEditarInicio(ctx);
    if (e.target.closest('[data-acao="sino"]')) return abrirCentral({ titulo: `Novidades ${doOutro} ${p.nome}` });
    const ev = e.target.closest('[data-ev]');
    if (ev) {
      const it = db.item(ev.dataset.ev);
      if (it) abrirReferencia(it);
    }
  };
}
