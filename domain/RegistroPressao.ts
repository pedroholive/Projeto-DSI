import { LIMITES_MEDICAO } from './LimitesDeMedicao';
export interface MomentoPressao {
  toMillis(): number;
  toDate(): Date;
}

export interface DadosPressao {
  sistolica: number;
  diastolica: number;
  observacao?: string;
}

export interface Pressao extends DadosPressao {
  id: string;
  observacao: string;
  dataMedicao: MomentoPressao | null;
}

export type PressaoValida = Pressao & { dataMedicao: MomentoPressao };

function erroValidacaoPressao(message: string) {
  return Object.assign(new Error(message), {
    name: 'ErroValidacaoPressao',
    titulo: 'Valor inválido',
  });
}

export function ehErroValidacaoPressao(erro: unknown): erro is Error & { titulo: string } {
  return erro instanceof Error && erro.name === 'ErroValidacaoPressao'
    && 'titulo' in erro && typeof erro.titulo === 'string';
}

export class RegistroPressao {
  readonly sistolica: number;
  readonly diastolica: number;
  readonly observacao: string;

  constructor(dados: DadosPressao) {
    this.sistolica = dados.sistolica;
    this.diastolica = dados.diastolica;
    this.observacao = dados.observacao ?? '';
  }

  validar(): void {
    if (!Number.isInteger(this.sistolica) || this.sistolica < LIMITES_MEDICAO.sistolica.min || this.sistolica > LIMITES_MEDICAO.sistolica.max) {
      throw erroValidacaoPressao(`A pressão sistólica deve estar entre ${LIMITES_MEDICAO.sistolica.min} e ${LIMITES_MEDICAO.sistolica.max} mmHg.`);
    }
    if (!Number.isInteger(this.diastolica) || this.diastolica < LIMITES_MEDICAO.diastolica.min || this.diastolica > LIMITES_MEDICAO.diastolica.max) {
      throw erroValidacaoPressao(`A pressão diastólica deve estar entre ${LIMITES_MEDICAO.diastolica.min} e ${LIMITES_MEDICAO.diastolica.max} mmHg.`);
    }
    if (this.sistolica <= this.diastolica) {
      throw erroValidacaoPressao('A pressão sistólica deve ser maior que a diastólica.');
    }
  }

  paraPersistencia() {
    return {
      sistolica: this.sistolica,
      diastolica: this.diastolica,
      observacao: this.observacao.trim(),
    };
  }

  static medicaoUtilizavel(registro: Pressao): registro is PressaoValida {
    return Number.isFinite(registro.sistolica) && Number.isFinite(registro.diastolica)
      && registro.sistolica > 0 && registro.diastolica > 0 && registro.dataMedicao !== null;
  }
}
