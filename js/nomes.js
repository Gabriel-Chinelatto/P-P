// Nomes das telas. Dá para trocar por apelidos só nossos em Ajustes → "Nossos apelidos".

import { db } from './db.js';

export const MODULOS = {
  hobbies: { titulo: 'Hobbies', sub: 'O que a gente quer viver junto', emoji: '🎨' },
  roleta: { titulo: 'Sorteia um rolê', sub: 'Sem ideia? Deixa que a roleta escolhe', emoji: '🎲' },
  agora: { titulo: 'P&P Real', sub: 'Uma foto nossa por dia, na hora surpresa', emoji: '📸' },
  calendario: { titulo: 'Nosso calendário', sub: 'Cada dia nosso, guardadinho aqui', emoji: '🗓️' },
  sonhos: { titulo: 'Um dia a gente vai…', sub: 'Tudo o que ainda vamos viver juntos', emoji: '🌍' },
  lugares: { titulo: 'Nossos lugares', sub: 'A nossa Limeira no mapa', emoji: '📍' },
  cantinho: { titulo: 'Nosso cantinho', sub: 'Cartinhas, motivos e a pergunta do dia', emoji: '💌' },
  cartas: { titulo: 'Cartinhas', sub: 'Escreve hoje, chega no dia certo', emoji: '💌' },
  motivos: { titulo: 'Potinho de motivos', sub: 'Cada papelzinho é um motivo pra te amar', emoji: '🫙' },
  pergunta: { titulo: 'Pergunta do dia', sub: 'Uma por dia, pra gente se conhecer mais', emoji: '💬' },
  filmes: { titulo: 'Filmes e séries', sub: 'Nossa fila da pipoca', emoji: '🍿' },
  receitas: { titulo: 'Receitas a dois', sub: 'Pra gente cozinhar junto', emoji: '🍳' },
  presentes: { titulo: 'Lista de presentes', sub: 'Pra gente acertar sempre', emoji: '🎁' },
};

export function nomeModulo(chave) {
  const base = MODULOS[chave] || { titulo: chave, sub: '', emoji: '' };
  const meu = db.casal?.dados?.nomes?.[chave] || {};
  return { titulo: meu.titulo || base.titulo, sub: meu.sub || base.sub, subMeu: meu.sub || '', emoji: base.emoji, padrao: base };
}

/** Sugestões de apelidos (aparecem como exemplo no editor de Ajustes). */
export const SUGESTOES_NOMES = {
  receitas: 'Nutri e seu potinho cozinhando',
  hobbies: 'Nossas invenções',
  roleta: 'E hoje, amor?',
  agora: 'Cadê você agora?',
  calendario: 'Nosso diário',
  sonhos: 'Nossa listinha de um dia',
  lugares: 'Nossa Limeira',
  cantinho: 'Só nosso',
  cartas: 'Correio do amor',
  motivos: 'Potinho do porquê',
  pergunta: 'Me conta…',
  filmes: 'Sessão pipoca',
  presentes: 'Pra acertar sempre',
};
