// Biblioteca de exercícios e modelos prontos para o Treino.
// t: 'reps' (repetições + carga, o padrão), 'seg' (segundos, ex.: prancha), 'min' (minutos + km, cardio).
// eq: 'academia', 'halter', 'casa' (peso do corpo), 'elastico'.

export const GRUPOS = {
  peito: { n: 'Peito', e: '🏋️' },
  costas: { n: 'Costas', e: '🚣' },
  ombros: { n: 'Ombros', e: '🙆' },
  biceps: { n: 'Bíceps', e: '💪' },
  triceps: { n: 'Tríceps', e: '🦾' },
  pernas: { n: 'Pernas', e: '🦵' },
  posterior: { n: 'Posterior', e: '🦿' },
  gluteos: { n: 'Glúteos', e: '🔥' },
  panturrilha: { n: 'Panturrilha', e: '🦶' },
  abdomen: { n: 'Abdômen', e: '🎯' },
  cardio: { n: 'Cardio', e: '❤️' },
  mobilidade: { n: 'Alongamento', e: '🧘' },
  dupla: { n: 'Em dupla', e: '👫' },
};

export const EQUIPAMENTOS = { academia: 'Academia', halter: 'Halteres', casa: 'Sem equipamento', elastico: 'Elástico' };

const X = (id, n, g, eq, dica, t = 'reps') => ({ id, n, g, eq, dica, t });

export const EXERCICIOS = [
  // peito
  X('supino-reto', 'Supino reto com barra', 'peito', 'academia', 'Escápulas presas no banco, desça a barra até o meio do peito e empurre sem tirar o quadril.'),
  X('supino-halter', 'Supino reto com halteres', 'peito', 'halter', 'Desça os halteres até a linha do peito, cotovelos a uns 45° do corpo.'),
  X('supino-inclinado', 'Supino inclinado com halteres', 'peito', 'halter', 'Banco a 30°. Foca na parte de cima do peito.'),
  X('supino-inclinado-barra', 'Supino inclinado com barra', 'peito', 'academia', 'Banco a 30°, barra desce perto da clavícula.'),
  X('supino-maquina', 'Supino na máquina', 'peito', 'academia', 'Ajuste o banco pra pegada ficar na altura do meio do peito.'),
  X('crucifixo', 'Crucifixo com halteres', 'peito', 'halter', 'Cotovelos levemente dobrados, abra como um abraço grande e volte apertando o peito.'),
  X('peck-deck', 'Peck deck (voador)', 'peito', 'academia', 'Feche os braços na frente sem bater os pesos, volte devagar.'),
  X('crossover', 'Crossover na polia', 'peito', 'academia', 'Um passo à frente, puxe as alças até se cruzarem na frente do quadril.'),
  X('flexao', 'Flexão de braço', 'peito', 'casa', 'Corpo reto como uma prancha. Se ficar difícil, apoie os joelhos.'),
  X('flexao-inclinada', 'Flexão inclinada (mãos no banco)', 'peito', 'casa', 'Mais fácil que a flexão normal: mãos num banco ou sofá firme.'),
  // costas
  X('puxada-frente', 'Puxada na frente (pulley)', 'costas', 'academia', 'Peito pra cima, puxe a barra até o queixo levando os cotovelos pra baixo.'),
  X('remada-baixa', 'Remada baixa', 'costas', 'academia', 'Coluna reta, puxe até a barriga e aperte as escápulas.'),
  X('remada-curvada', 'Remada curvada com barra', 'costas', 'academia', 'Tronco inclinado, costas retas, puxe a barra até o umbigo.'),
  X('serrote', 'Remada unilateral (serrote)', 'costas', 'halter', 'Apoie mão e joelho no banco, puxe o halter até o quadril.'),
  X('barra-fixa', 'Barra fixa', 'costas', 'academia', 'Pode usar o graviton ou um elástico pra ajudar no começo.'),
  X('pulldown', 'Pulldown com braço estendido', 'costas', 'academia', 'Braços quase retos, leve a barra da altura da cabeça até as coxas.'),
  X('remada-maquina', 'Remada na máquina', 'costas', 'academia', 'Peito apoiado, puxe com os cotovelos rentes ao corpo.'),
  X('remada-elastico', 'Remada com elástico', 'costas', 'elastico', 'Prenda o elástico na porta e puxe até a barriga.'),
  X('superman', 'Superman (no chão)', 'costas', 'casa', 'Deitada de bruços, levante braços e pernas juntos e segure 2 segundos.'),
  X('terra', 'Levantamento terra', 'costas', 'academia', 'Barra rente às canelas, costas retas, empurre o chão com os pés. Comece leve.'),
  // ombros
  X('desenvolvimento', 'Desenvolvimento com halteres', 'ombros', 'halter', 'Sentado, empurre os halteres pra cima sem travar os cotovelos.'),
  X('desenvolvimento-maquina', 'Desenvolvimento na máquina', 'ombros', 'academia', 'Costas apoiadas, empurre até quase esticar os braços.'),
  X('elevacao-lateral', 'Elevação lateral', 'ombros', 'halter', 'Suba os halteres até a altura dos ombros, como se servisse água de uma jarra.'),
  X('elevacao-frontal', 'Elevação frontal', 'ombros', 'halter', 'Braços quase retos, suba até a altura dos olhos.'),
  X('crucifixo-invertido', 'Crucifixo invertido', 'ombros', 'halter', 'Tronco inclinado, abra os braços pros lados trabalhando a parte de trás do ombro.'),
  X('face-pull', 'Face pull na polia', 'ombros', 'academia', 'Corda na altura do rosto, puxe abrindo as mãos perto das orelhas.'),
  X('arnold', 'Desenvolvimento Arnold', 'ombros', 'halter', 'Comece com as palmas pra você e vá girando enquanto sobe.'),
  X('encolhimento', 'Encolhimento', 'ombros', 'halter', 'Suba os ombros em direção às orelhas, segure 1 segundo.'),
  X('elevacao-elastico', 'Elevação lateral com elástico', 'ombros', 'elastico', 'Pise no elástico e suba os braços pros lados.'),
  // bíceps
  X('rosca-direta', 'Rosca direta com barra', 'biceps', 'academia', 'Cotovelos colados no corpo, sem balançar o tronco.'),
  X('rosca-alternada', 'Rosca alternada', 'biceps', 'halter', 'Um braço de cada vez, girando a palma pra cima na subida.'),
  X('rosca-martelo', 'Rosca martelo', 'biceps', 'halter', 'Palmas viradas uma pra outra o tempo todo.'),
  X('rosca-scott', 'Rosca Scott', 'biceps', 'academia', 'Braços apoiados no banco Scott, desça até quase esticar.'),
  X('rosca-polia', 'Rosca na polia', 'biceps', 'academia', 'Tensão constante: suba e desça devagar.'),
  X('rosca-concentrada', 'Rosca concentrada', 'biceps', 'halter', 'Sentado, cotovelo apoiado na parte de dentro da coxa.'),
  X('rosca-elastico', 'Rosca com elástico', 'biceps', 'elastico', 'Pise no elástico e faça a rosca normal.'),
  // tríceps
  X('triceps-corda', 'Tríceps na polia (corda)', 'triceps', 'academia', 'Cotovelos parados do lado do corpo, abra a corda lá embaixo.'),
  X('triceps-barra', 'Tríceps na polia (barra)', 'triceps', 'academia', 'Empurre a barra pra baixo até esticar os braços.'),
  X('triceps-testa', 'Tríceps testa', 'triceps', 'academia', 'Deitado, desça a barra até perto da testa dobrando só os cotovelos.'),
  X('triceps-frances', 'Tríceps francês', 'triceps', 'halter', 'Halter atrás da cabeça com as duas mãos, estique os braços pra cima.'),
  X('mergulho-banco', 'Mergulho no banco', 'triceps', 'casa', 'Mãos na beira de uma cadeira firme, desça dobrando os cotovelos pra trás.'),
  X('triceps-coice', 'Tríceps coice', 'triceps', 'halter', 'Tronco inclinado, estique o braço pra trás e segure 1 segundo.'),
  X('flexao-diamante', 'Flexão diamante', 'triceps', 'casa', 'Mãos juntas formando um diamante embaixo do peito. Pode apoiar os joelhos.'),
  // pernas
  X('agachamento', 'Agachamento livre', 'pernas', 'academia', 'Pés na largura dos ombros, desça como se fosse sentar, joelhos na direção dos pés.'),
  X('agachamento-goblet', 'Agachamento goblet', 'pernas', 'halter', 'Halter junto ao peito, desça com o tronco bem em pé.'),
  X('agachamento-livre-casa', 'Agachamento sem peso', 'pernas', 'casa', 'Braços à frente pra equilibrar, desça até onde for confortável.'),
  X('leg-press', 'Leg press 45°', 'pernas', 'academia', 'Não tire o quadril do banco nem trave os joelhos lá em cima.'),
  X('extensora', 'Cadeira extensora', 'pernas', 'academia', 'Estique as pernas e segure 1 segundo lá em cima.'),
  X('afundo', 'Afundo (passada)', 'pernas', 'halter', 'Passo grande à frente, os dois joelhos dobram a 90°.'),
  X('bulgaro', 'Agachamento búlgaro', 'pernas', 'halter', 'Pé de trás num banco, desça com o peso na perna da frente.'),
  X('hack', 'Agachamento no hack', 'pernas', 'academia', 'Costas apoiadas, desça controlando.'),
  X('sumo', 'Agachamento sumô', 'pernas', 'halter', 'Pés bem abertos e pontas pra fora, halter pendurado no meio.'),
  X('step-up', 'Subida no banco', 'pernas', 'casa', 'Suba num degrau firme empurrando com a perna de cima.'),
  X('cadeira-isometrica', 'Cadeira na parede', 'pernas', 'casa', 'Costas na parede, joelhos a 90°, segure.', 'seg'),
  // posterior
  X('stiff', 'Stiff', 'posterior', 'halter', 'Joelhos levemente dobrados, leve o quadril pra trás e desça os pesos rente às pernas.'),
  X('terra-romeno', 'Levantamento terra romeno', 'posterior', 'academia', 'Como o stiff, mas com barra. Costas sempre retas.'),
  X('mesa-flexora', 'Mesa flexora', 'posterior', 'academia', 'Deitado de bruços, traga o calcanhar em direção ao glúteo.'),
  X('cadeira-flexora', 'Cadeira flexora', 'posterior', 'academia', 'Sentado, puxe as pernas pra baixo e volte devagar.'),
  X('bom-dia', 'Good morning com elástico', 'posterior', 'elastico', 'Elástico nos ombros, incline o tronco à frente com as costas retas.'),
  // glúteos
  X('hip-thrust', 'Elevação pélvica', 'gluteos', 'academia', 'Costas no banco, peso no quadril, suba e aperte os glúteos lá em cima.'),
  X('ponte', 'Ponte de glúteo', 'gluteos', 'casa', 'Deitada, pés no chão, suba o quadril e segure 2 segundos.'),
  X('ponte-unilateral', 'Ponte com uma perna', 'gluteos', 'casa', 'Igual à ponte, mas com uma perna esticada no ar.'),
  X('gluteo-polia', 'Glúteo na polia (coice)', 'gluteos', 'academia', 'Tornozeleira na polia, leve a perna pra trás sem arquear as costas.'),
  X('abdutora', 'Cadeira abdutora', 'gluteos', 'academia', 'Abra as pernas e volte devagar. Inclinar o tronco à frente pega mais glúteo.'),
  X('abducao-elastico', 'Abdução com elástico', 'gluteos', 'elastico', 'Elástico acima dos joelhos, abra as pernas sentada ou deitada de lado.'),
  X('coice-quatro', 'Coice de quatro apoios', 'gluteos', 'casa', 'De quatro, leve uma perna pra cima com o joelho dobrado.'),
  X('passada-lateral', 'Caminhada lateral com elástico', 'gluteos', 'elastico', 'Meio agachada, passos de lado sem juntar os pés.'),
  // panturrilha
  X('panturrilha-pe', 'Panturrilha em pé', 'panturrilha', 'academia', 'Suba na ponta dos pés o máximo que der e desça alongando.'),
  X('panturrilha-sentado', 'Panturrilha sentado', 'panturrilha', 'academia', 'Peso nos joelhos, suba e desça devagar.'),
  X('panturrilha-degrau', 'Panturrilha no degrau', 'panturrilha', 'casa', 'Pontas dos pés na beira de um degrau, segurando no corrimão.'),
  // abdômen
  X('prancha', 'Prancha', 'abdomen', 'casa', 'Antebraços no chão, corpo reto, barriga contraída. Respire.', 'seg'),
  X('prancha-lateral', 'Prancha lateral', 'abdomen', 'casa', 'Apoiado num antebraço, quadril alto. Faça os dois lados.', 'seg'),
  X('crunch', 'Abdominal crunch', 'abdomen', 'casa', 'Suba só as escápulas do chão, sem puxar o pescoço.'),
  X('infra', 'Abdominal infra (elevação de pernas)', 'abdomen', 'casa', 'Deitado, suba as pernas retas e desça sem encostar no chão.'),
  X('bicicleta', 'Abdominal bicicleta', 'abdomen', 'casa', 'Cotovelo encontra o joelho oposto, alternando.'),
  X('dead-bug', 'Dead bug', 'abdomen', 'casa', 'Deitado, braço e perna opostos descem juntos com a lombar colada no chão.'),
  X('russian-twist', 'Giro russo', 'abdomen', 'casa', 'Sentado com o tronco inclinado, gire de um lado pro outro.'),
  X('abdominal-polia', 'Abdominal na polia', 'abdomen', 'academia', 'Ajoelhado, puxe a corda enrolando o tronco.'),
  X('escalador', 'Escalador (mountain climber)', 'abdomen', 'casa', 'Em posição de flexão, traga os joelhos ao peito alternando rápido.', 'seg'),
  // cardio
  X('esteira-caminhada', 'Caminhada na esteira', 'cardio', 'academia', 'Ritmo em que dá pra conversar. Inclinação ajuda.', 'min'),
  X('corrida', 'Corrida', 'cardio', 'casa', 'Comece leve e vá aumentando. Pode alternar caminhada e corrida.', 'min'),
  X('caminhada', 'Caminhada ao ar livre', 'cardio', 'casa', 'Melhor ainda de mãos dadas 💛', 'min'),
  X('bike', 'Bicicleta', 'cardio', 'academia', 'Ergométrica ou na rua. Ajuste o banco na altura do quadril.', 'min'),
  X('eliptico', 'Elíptico (transport)', 'cardio', 'academia', 'Baixo impacto, bom pros joelhos.', 'min'),
  X('escada', 'Escada / simulador de escada', 'cardio', 'academia', 'Sem se apoiar demais no corrimão.', 'min'),
  X('corda', 'Pular corda', 'cardio', 'casa', 'Pulinhos baixos, na ponta dos pés.', 'seg'),
  X('polichinelo', 'Polichinelo', 'cardio', 'casa', 'Clássico pra aquecer.', 'seg'),
  X('burpee', 'Burpee', 'cardio', 'casa', 'Agacha, prancha, volta e pula. Pode tirar o pulo e a flexão.'),
  X('danca', 'Dança', 'cardio', 'casa', 'Coloquem uma playlist de louvor animada e bora 💃', 'min'),
  // alongamento e mobilidade
  X('along-posterior', 'Alongamento de posterior', 'mobilidade', 'casa', 'Sentado, pernas esticadas, leve as mãos aos pés sem forçar.', 'seg'),
  X('along-quadril', 'Alongamento de quadril', 'mobilidade', 'casa', 'Afundo com o joelho de trás no chão, empurre o quadril à frente.', 'seg'),
  X('gato-vaca', 'Gato e vaca', 'mobilidade', 'casa', 'De quatro, arredonde e depois arqueie a coluna, devagar.', 'seg'),
  X('mob-ombro', 'Mobilidade de ombro', 'mobilidade', 'casa', 'Círculos grandes com os braços, pra frente e pra trás.', 'seg'),
  X('along-completo', 'Alongamento completo', 'mobilidade', 'casa', 'Uns minutinhos alongando tudo no fim do treino.', 'min'),
  // em dupla
  X('dupla-agacha-maos', 'Agachamento de mãos dadas', 'dupla', 'casa', 'Um de frente pro outro, mãos dadas, desçam juntos equilibrando.'),
  X('dupla-prancha-toque', 'Prancha com toque de mão', 'dupla', 'casa', 'Pranchas de frente um pro outro, toquem as mãos alternando.', 'seg'),
  X('dupla-flexao-hi5', 'Flexão com "toca aqui"', 'dupla', 'casa', 'De frente um pro outro: a cada flexão, um "toca aqui" com uma mão.'),
  X('dupla-cadeira', 'Cadeira na parede lado a lado', 'dupla', 'casa', 'Quem desistir primeiro escolhe a sobremesa 😄', 'seg'),
  X('dupla-abd-bola', 'Abdominal passando a bola', 'dupla', 'casa', 'Sentados, pés encostados, passem uma bola (ou almofada) a cada subida.'),
  X('dupla-remada-toalha', 'Remada com toalha em dupla', 'dupla', 'casa', 'Cada um segura uma ponta da toalha: um puxa, o outro resiste.'),
  X('dupla-ponte', 'Ponte de glúteo em dupla', 'dupla', 'casa', 'Deitados com os pés encostados nos do outro, subam juntos.'),
];

export const exercicio = (id) => EXERCICIOS.find((e) => e.id === id);

// Série padrão de um exercício no plano
export function padraoDe(e) {
  if (e.t === 'seg') return { series: 3, reps: '30', descanso: 45 };
  if (e.t === 'min') return { series: 1, reps: '20', descanso: 0 };
  return { series: 3, reps: '10-12', descanso: 60 };
}

const P = (id, series, reps, descanso) => ({ id, series, reps, descanso });

export const MODELOS = [
  {
    nome: 'Iniciante · corpo todo', emoji: '🌱', onde: 'academia', desc: 'Pra começar com o pé direito: um exercício por grupo, 2 a 3 vezes por semana.',
    ex: [P('leg-press', 3, '12', 60), P('supino-maquina', 3, '12', 60), P('puxada-frente', 3, '12', 60), P('desenvolvimento-maquina', 3, '12', 60), P('mesa-flexora', 3, '12', 60), P('prancha', 3, '30', 45)],
  },
  {
    nome: 'Em casa · sem equipamento', emoji: '🏠', onde: 'casa', desc: 'Dá pra fazer na sala, em uns 30 minutos.',
    ex: [P('polichinelo', 2, '45', 30), P('agachamento-livre-casa', 3, '15', 45), P('flexao', 3, '8-10', 60), P('afundo', 3, '10', 45), P('ponte', 3, '15', 45), P('superman', 3, '12', 45), P('prancha', 3, '30', 30)],
  },
  {
    nome: 'Treino A · peito, ombro e tríceps', emoji: '🅰️', onde: 'academia', desc: 'Empurrar. Combine com o B e o C pra fazer a semana.',
    ex: [P('supino-reto', 4, '8-10', 90), P('supino-inclinado', 3, '10-12', 75), P('crucifixo', 3, '12', 60), P('desenvolvimento', 3, '10', 75), P('elevacao-lateral', 3, '12-15', 45), P('triceps-corda', 3, '12', 45), P('triceps-frances', 3, '10-12', 45)],
  },
  {
    nome: 'Treino B · costas e bíceps', emoji: '🅱️', onde: 'academia', desc: 'Puxar.',
    ex: [P('puxada-frente', 4, '10', 75), P('remada-baixa', 3, '10-12', 75), P('serrote', 3, '10', 60), P('pulldown', 3, '12', 45), P('face-pull', 3, '15', 45), P('rosca-direta', 3, '10', 45), P('rosca-martelo', 3, '12', 45)],
  },
  {
    nome: 'Treino C · pernas completo', emoji: '🦵', onde: 'academia', desc: 'Quadríceps, posterior, glúteos e panturrilha.',
    ex: [P('agachamento', 4, '8-10', 120), P('leg-press', 3, '12', 90), P('extensora', 3, '12-15', 60), P('stiff', 3, '10-12', 75), P('mesa-flexora', 3, '12', 60), P('panturrilha-pe', 4, '15', 45)],
  },
  {
    nome: 'Glúteos e posterior', emoji: '🔥', onde: 'academia', desc: 'Foco em glúteo, com posterior junto.',
    ex: [P('hip-thrust', 4, '10-12', 90), P('bulgaro', 3, '10', 75), P('stiff', 3, '12', 75), P('gluteo-polia', 3, '12-15', 45), P('abdutora', 3, '15-20', 45), P('cadeira-flexora', 3, '12', 60)],
  },
  {
    nome: 'Glúteos em casa', emoji: '🍃', onde: 'casa', desc: 'Só com um elástico (ou sem nada).',
    ex: [P('agachamento-livre-casa', 3, '15', 45), P('ponte', 4, '15', 45), P('ponte-unilateral', 3, '10', 45), P('coice-quatro', 3, '15', 30), P('abducao-elastico', 3, '20', 30), P('passada-lateral', 3, '12', 30)],
  },
  {
    nome: 'Superiores com halteres', emoji: '💪', onde: 'halter', desc: 'Braços, ombros, peito e costas só com um par de halteres.',
    ex: [P('supino-halter', 3, '10-12', 60), P('serrote', 3, '10', 60), P('desenvolvimento', 3, '10', 60), P('elevacao-lateral', 3, '12', 45), P('rosca-alternada', 3, '12', 45), P('triceps-frances', 3, '12', 45)],
  },
  {
    nome: 'Core e abdômen', emoji: '🎯', onde: 'casa', desc: 'Rapidinho, uns 15 minutos.',
    ex: [P('prancha', 3, '40', 30), P('dead-bug', 3, '12', 30), P('bicicleta', 3, '20', 30), P('infra', 3, '12', 30), P('prancha-lateral', 2, '30', 30), P('russian-twist', 3, '20', 30)],
  },
  {
    nome: 'Cardio leve juntos', emoji: '🚶', onde: 'casa', desc: 'Caminhada e alongamento: dá pra conversar o caminho todo.',
    ex: [P('caminhada', 1, '30', 0), P('along-completo', 1, '10', 0)],
  },
  {
    nome: 'Treino a dois', emoji: '👫', onde: 'casa', desc: 'Exercícios em dupla, um ajudando (e desafiando) o outro.',
    ex: [P('polichinelo', 2, '45', 30), P('dupla-agacha-maos', 3, '15', 45), P('dupla-flexao-hi5', 3, '8', 60), P('dupla-ponte', 3, '15', 45), P('dupla-abd-bola', 3, '15', 45), P('dupla-prancha-toque', 3, '30', 45), P('dupla-cadeira', 2, '45', 60)],
  },
];

export const SENSACOES = [
  { v: 1, e: '😮‍💨', l: 'Pesado' },
  { v: 2, e: '😐', l: 'Ok' },
  { v: 3, e: '🙂', l: 'Bom' },
  { v: 4, e: '💪', l: 'Forte' },
  { v: 5, e: '🔥', l: 'Voando' },
];

// Para o tempo de descanso
export const DESCANSOS = [0, 30, 45, 60, 75, 90, 120, 180];
