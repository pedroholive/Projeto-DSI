export type StatusConsulta =
  | 'registro_pessoal'
  | 'aguardando_confirmacao'
  | 'confirmada'
  | 'recusada'
  | 'cancelada';

export type OrigemConsulta = 'pessoal' | 'medico';

export interface Consulta {
  id?: string;
  userId: string;
  especialidade: string;
  medico: string;
  data: string;
  horario: string;
  local: string;
  observacao?: string;
  latitude?: number;
  longitude?: number;
  pacienteId?: string;
  medicoId?: string | null;
  criadoPorId?: string;
  origem?: OrigemConsulta;
  status?: StatusConsulta;
}

export interface DadosConsultaMedica {
  pacienteId: string;
  especialidade: string;
  data: string;
  horario: string;
  local: string;
  observacao?: string;
  latitude?: number;
  longitude?: number;
}

export interface ConsultaMedico extends Consulta {
  pacienteNome?: string;
}

export type DadosEdicaoConsulta = Pick<Consulta,
  'especialidade' | 'medico' | 'data' | 'horario' | 'local' | 'observacao' | 'latitude' | 'longitude'>;
export type CoordenadasConsulta = { latitude: number; longitude: number };

// Regras de domínio, independentes de Firebase e da interface.
export class RegistroConsulta {
  constructor(private readonly dados: Consulta) {}

  garantirPessoal(userId: string, acao: 'editar' | 'excluir'): void {
    if (this.dados.userId !== userId) {
      throw new Error(`Você não tem permissão para ${acao} esta consulta.`);
    }
    if (this.dados.origem === 'medico') {
      throw new Error(`Consultas cadastradas pelo médico não podem ser ${acao === 'editar' ? 'editadas' : 'excluídas'} pelo paciente.`);
    }
  }

  garantirResposta(pacienteId: string): void {
    if (this.dados.pacienteId !== pacienteId) {
      throw new Error('Você não tem permissão para responder esta consulta.');
    }
    if (this.dados.origem !== 'medico') {
      throw new Error('Esta consulta não foi cadastrada por um médico.');
    }
    if (this.dados.status !== 'aguardando_confirmacao') {
      throw new Error('Esta consulta já foi respondida.');
    }
  }

  /** Retorna a mensagem de erro do nome do médico, ou null se válido. */
  static validarNomeMedico(nome: string): string | null {
    const texto = nome.trim();
    if (!texto) return null; // obrigatoriedade é validada à parte
    if (/\d/.test(texto)) return 'O nome do médico não pode conter números.';
    if (!/^[\p{L}][\p{L}\s.'’-]*$/u.test(texto)) {
      return 'Use apenas letras no nome do médico.';
    }
    if ((texto.match(/\p{L}/gu) ?? []).length < 3) {
      return 'Informe o nome completo do médico.';
    }
    return null;
  }

  static validarAgendamento(dados: DadosConsultaMedica): void {
    if (!dados.pacienteId || !dados.especialidade.trim() || !dados.data.trim() ||
        !dados.horario.trim() || !dados.local.trim()) {
      throw new Error('Preencha os campos obrigatórios.');
    }
  }

  static normalizar(dados: DadosEdicaoConsulta): Omit<DadosEdicaoConsulta, 'latitude' | 'longitude'> {
    const erro = RegistroConsulta.validarNomeMedico(dados.medico);
    if (erro) throw new Error(erro);
    return {
      especialidade: dados.especialidade.trim(), medico: dados.medico.trim(),
      data: dados.data.trim(), horario: dados.horario.trim(), local: dados.local.trim(),
      observacao: dados.observacao?.trim() ?? '',
    };
  }
}
