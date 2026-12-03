export type NivelAlertaPaciente = 'informativo' | 'atencao' | 'urgente';

export const TAMANHO_MAXIMO_MENSAGEM = 500;

export const NIVEIS_ALERTA_PACIENTE: NivelAlertaPaciente[] = [
  'informativo',
  'atencao',
  'urgente',
];

const PRIORIDADE: Record<NivelAlertaPaciente, number> = {
  urgente: 3,
  atencao: 2,
  informativo: 1,
};

export interface DadosAlertaPaciente {
  id: string;
  pacienteId: string;
  profissionalId: string;
  profissionalNome: string;
  mensagem: string;
  nivel: NivelAlertaPaciente;
  lido: boolean;
  criadoEm: number;
}

// Dados de um alerta novo, já validados e prontos para gravar.
export interface NovoAlertaPaciente {
  pacienteId: string;
  profissionalId: string;
  profissionalNome: string;
  mensagem: string;
  nivel: NivelAlertaPaciente;
}

// Entidade: alerta que o médico envia ao paciente.
export class AlertaPaciente {
  readonly id: string;
  readonly pacienteId: string;
  readonly profissionalId: string;
  readonly profissionalNome: string;
  readonly mensagem: string;
  readonly nivel: NivelAlertaPaciente;
  readonly lido: boolean;
  readonly criadoEm: number;

  constructor(dados: DadosAlertaPaciente) {
    this.id = dados.id;
    this.pacienteId = dados.pacienteId;
    this.profissionalId = dados.profissionalId;
    this.profissionalNome = dados.profissionalNome;
    this.mensagem = dados.mensagem;
    this.nivel = dados.nivel;
    this.lido = dados.lido;
    this.criadoEm = dados.criadoEm;
  }

  // Valida o que o médico digitou e devolve os campos já "limpos".
  static validarNovo(
    entrada: Pick<NovoAlertaPaciente, 'pacienteId' | 'mensagem' | 'nivel'>
  ): Pick<NovoAlertaPaciente, 'pacienteId' | 'mensagem' | 'nivel'> {
    const mensagem = entrada.mensagem.trim();

    if (!entrada.pacienteId) {
      throw new Error('Paciente não identificado.');
    }

    if (!mensagem) {
      throw new Error('Escreva a mensagem do alerta.');
    }

    if (mensagem.length > TAMANHO_MAXIMO_MENSAGEM) {
      throw new Error(
        `A mensagem pode ter no máximo ${TAMANHO_MAXIMO_MENSAGEM} caracteres.`
      );
    }

    if (!NIVEIS_ALERTA_PACIENTE.includes(entrada.nivel)) {
      throw new Error('Nível de alerta inválido.');
    }

    return { pacienteId: entrada.pacienteId, mensagem, nivel: entrada.nivel };
  }

  // Cria a entidade a partir de um documento do Firestore.
  static deDocumento(
    id: string,
    d: Record<string, unknown>,
    criadoEm: number
  ): AlertaPaciente {
    const nivel = d.nivel as NivelAlertaPaciente;

    return new AlertaPaciente({
      id,
      pacienteId: String(d.pacienteId ?? ''),
      profissionalId: String(d.profissionalId ?? ''),
      profissionalNome: String(d.profissionalNome ?? ''),
      mensagem: String(d.mensagem ?? ''),
      nivel: NIVEIS_ALERTA_PACIENTE.includes(nivel) ? nivel : 'informativo',
      lido: d.lido === true,
      criadoEm,
    });
  }

  prioridade(): number {
    return PRIORIDADE[this.nivel];
  }

  // Ordem de exibição: mais grave primeiro; empate: mais novo primeiro.
  static porPrioridade(a: AlertaPaciente, b: AlertaPaciente): number {
    return b.prioridade() - a.prioridade() || b.criadoEm - a.criadoEm;
  }
}
