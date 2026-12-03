export type TipoAlerta = 'glicemia' | 'pressao';

export type GravidadeAlerta = 'critico' | 'alto' | 'atencao';

export interface AlertaMedico {
  id: string;
  pacienteId: string;
  pacienteNome: string;
  tipo: TipoAlerta;
  gravidade: GravidadeAlerta;
  titulo: string;
  descricao: string;
  valor: string;
  dataMedicao: number;
  contexto?: string;
}

// Resultado de uma regra clínica aplicada a uma medição.
export interface ClassificacaoAlerta {
  gravidade: GravidadeAlerta;
  titulo: string;
  descricao: string;
}

export const PRIORIDADE_GRAVIDADE: Record<GravidadeAlerta, number> = {
  critico: 3,
  alto: 2,
  atencao: 1,
};
