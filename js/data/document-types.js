export const DOCUMENT_TYPES = {
  registro: {
    title: 'Registro de ocorrência de ponto',
    section: 'Descrição da ocorrência',
    guidance: 'Registre a data, o horário e a fonte consultada.',
  },
  esquecimento: {
    title: 'Esquecimento de registro de ponto',
    section: 'Registro não localizado',
    guidance: 'Identifique a marcação ausente e o horário informado, se conhecido.',
  },
  indevido: {
    title: 'Registro de ponto a esclarecer',
    section: 'Registro em verificação',
    guidance: 'Descreva a divergência e a evidência disponível, sem presumir intenção.',
  },
  ausencia: {
    title: 'Justificativa de ausência',
    section: 'Período e justificativa',
    guidance: 'Informe o período da ausência e a justificativa apresentada.',
  },
  abono: {
    title: 'Registro de atestado ou abono',
    section: 'Documento apresentado',
    guidance:
      'Registre o período e a referência do documento. Não inclua diagnóstico ou CID desnecessariamente.',
  },
  ajuste: {
    title: 'Solicitação de ajuste de ponto',
    section: 'Ajuste solicitado',
    guidance: 'Informe o horário registrado, o horário solicitado e o motivo da solicitação.',
  },
  justificativa: {
    title: 'Solicitação de esclarecimento de ponto',
    section: 'Esclarecimentos solicitados',
    guidance: 'Liste os fatos que precisam ser esclarecidos.',
  },
  advertencia: {
    title: 'Minuta de advertência para revisão',
    section: 'Relato dos fatos',
    guidance: 'Preencha somente fatos já verificados. A decisão e a revisão cabem ao responsável.',
  },
};

export function createOccurrence(values = {}) {
  return {
    employee: '',
    registration: '',
    date: '',
    endDate: '',
    expectedTime: '',
    actualTime: '',
    reason: '',
    ...values,
  };
}

export function createDraft() {
  return {
    id: crypto.randomUUID(),
    title: '',
    kind: 'esquecimento',
    company: '',
    responsible: '',
    narrative: '',
    notes: '',
    rows: [createOccurrence()],
    evidence: [],
    templateId: '',
    step: 0,
    status: 'rascunho',
  };
}
