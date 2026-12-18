// Nomes das telas. Os apelidos são decididos pelo Gabriel no chat com o Claude e escritos aqui (não há editor no app).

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
  versiculos: { titulo: 'Versículos', sub: 'Um por semana, pra guardar no coração', emoji: '📖' },
  treino: { titulo: 'Treino', sub: 'Cuidar do corpo junto, um incentivando o outro', emoji: '💪' },
};

export function nomeModulo(chave) {
  const base = MODULOS[chave] || { titulo: chave, sub: '', emoji: '' };
  return { titulo: base.titulo, sub: base.sub, subMeu: '', emoji: base.emoji, padrao: base };
}
