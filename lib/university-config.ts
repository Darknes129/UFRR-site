import type {
  DomainMasteryStatus,
  ErrorCauseTag,
  HistoricalTier,
  PedagogicalDifficultyLevel,
  SubjectName,
  UniversityId,
} from './types';

export interface UniversityProfile {
  id: UniversityId;
  shortName: string;
  fullName: string;
  cityState: string;
  targetProgram: string;
  targetCycleLabel: string;
  status: 'active' | 'planned';
  plannedEditionsCount: number;
  plannedPeriodLabel: string;
  strategicRoleNote: string;
}

export const UNIVERSITY_PROFILES: Record<UniversityId, UniversityProfile> = {
  UFRR: {
    id: 'UFRR',
    shortName: 'UFRR',
    fullName: 'Universidade Federal de Roraima',
    cityState: 'Boa Vista · RR',
    targetProgram: 'Medicina UFRR',
    targetCycleLabel: 'Ciclo 2027',
    status: 'active',
    plannedEditionsCount: 14,
    plannedPeriodLabel: '2014–2027 (5 edições oficiais carregadas: 2022–2026)',
    strategicRoleNote:
      'Banca principal do projeto. Núcleo obrigatório 2020–2026 com 72 questões aplicadas por edição e 90 no acervo completo.',
  },
  UNEMAT: {
    id: 'UNEMAT',
    shortName: 'UNEMAT',
    fullName: 'Universidade do Estado de Mato Grosso',
    cityState: 'Mato Grosso',
    targetProgram: 'Treino complementar',
    targetCycleLabel: 'Expansão futura',
    status: 'planned',
    plannedEditionsCount: 9,
    plannedPeriodLabel: '2020–2026 (9 edições previstas · aguardando importação)',
    strategicRoleNote:
      'Provas ainda não importadas. Regras de caderno, pesos e cronograma permanecem provisórios até validação de edital.',
  },
  UEMA: {
    id: 'UEMA',
    shortName: 'UEMA',
    fullName: 'Universidade Estadual do Maranhão (PAES)',
    cityState: 'Maranhão',
    targetProgram: 'Treino complementar',
    targetCycleLabel: 'Expansão futura',
    status: 'planned',
    plannedEditionsCount: 10,
    plannedPeriodLabel: '2017–2026 (10 edições previstas · aguardando importação)',
    strategicRoleNote:
      'Provas ainda não importadas. Estrutura específica de caderno e etapa única/múltipla será carregada apenas com provas oficiais.',
  },
};

export const PRIMARY_FOCUS_SUBJECTS: SubjectName[] = [
  'Química',
  'Matemática',
  'Física',
];

export const SECONDARY_STRATEGIC_SUBJECT: SubjectName = 'Biologia';

export const ALL_SUBJECTS_ORDERED: SubjectName[] = [
  'Química',
  'Matemática',
  'Física',
  'Biologia',
  'Língua Portuguesa',
  'Literatura',
  'História',
  'Geografia',
  'Língua Estrangeira',
];

export const PEDAGOGICAL_DIFFICULTY_LEVELS: Array<{
  id: PedagogicalDifficultyLevel;
  label: string;
  hint: string;
}> = [
  {
    id: 'Muito fácil',
    label: 'Muito fácil',
    hint: 'Conceito imediato e leitura direta',
  },
  {
    id: 'Fácil',
    label: 'Fácil',
    hint: 'Aplicação padrão de um único conceito',
  },
  {
    id: 'Média',
    label: 'Média',
    hint: 'Integração de etapas ou interpretação atenta',
  },
  {
    id: 'Difícil',
    label: 'Difícil',
    hint: 'Múltiplas etapas, modelagem ou abstração',
  },
  {
    id: 'Muito difícil',
    label: 'Muito difícil',
    hint: 'Alta exigência analítica e discriminador de corte',
  },
];

export function resolveExamHistoricalTier(year: number): HistoricalTier {
  if (year >= 2020) return 'nucleo_obrigatorio';
  if (year >= 2017) return 'complementar';
  return 'acervo_historico';
}

export function getHistoricalTierLabel(tier: HistoricalTier): string {
  switch (tier) {
    case 'nucleo_obrigatorio':
      return 'Núcleo obrigatório (2020–2027)';
    case 'complementar':
      return 'Prática complementar';
    case 'treinamento_direcionado':
      return 'Treinamento direcionado';
    case 'acervo_historico':
    default:
      return 'Acervo histórico';
  }
}

export function getDomainMasteryMeta(status: DomainMasteryStatus): {
  label: string;
  shortLabel: string;
  toneClass: string;
  bgClass: string;
} {
  switch (status) {
    case 'dominado':
      return {
        label: 'Dominado',
        shortLabel: 'Dominado',
        toneClass: 'text-[var(--success)]',
        bgClass: 'bg-[var(--success-subtle)]',
      };
    case 'em_consolidacao':
      return {
        label: 'Em consolidação',
        shortLabel: 'Consolidando',
        toneClass: 'text-[var(--accent-text)]',
        bgClass: 'bg-[var(--accent-subtle)]',
      };
    case 'em_aprendizagem':
      return {
        label: 'Em aprendizagem',
        shortLabel: 'Aprendendo',
        toneClass: 'text-[var(--text-primary)]',
        bgClass: 'bg-[var(--bg-surface-alt)]',
      };
    case 'necessita_revisao':
      return {
        label: 'Necessita revisão',
        shortLabel: 'Revisar',
        toneClass: 'text-[var(--warning)]',
        bgClass: 'bg-[var(--warning-subtle)]',
      };
    case 'lacuna_identificada':
      return {
        label: 'Lacuna identificada',
        shortLabel: 'Lacuna',
        toneClass: 'text-[var(--error)]',
        bgClass: 'bg-[var(--error-subtle)]',
      };
    case 'nao_avaliado':
    default:
      return {
        label: 'Não avaliado',
        shortLabel: 'Sem dados',
        toneClass: 'text-[var(--text-muted)]',
        bgClass: 'bg-[var(--bg-surface-alt)]/60',
      };
  }
}

export function getErrorCauseLabel(tag: ErrorCauseTag): string {
  switch (tag) {
    case 'lacuna_conceitual':
      return 'Lacuna conceitual';
    case 'erro_interpretacao':
      return 'Erro de interpretação';
    case 'erro_conta_algebrica':
      return 'Conta ou álgebra';
    case 'troca_sinal_unidade':
      return 'Troca de sinal ou unidade';
    case 'formula_inadequada':
      return 'Escolha de fórmula';
    case 'pegadinha_distrator':
      return 'Distrator / pegadinha';
    case 'falta_tempo':
      return 'Pressão de tempo';
    case 'leitura_apressada':
      return 'Leitura apressada';
    case 'nao_classificado':
    default:
      return 'Não classificado';
  }
}
