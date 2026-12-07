import { LIMITES_MEDICAO } from './LimitesDeMedicao';
// Dados de uma medição de glicemia como as telas os enxergam.
export interface Glicemia {
  id?: string;
  userId: string;
  valor: number;
  data: string;
  horario: string;
  contexto: string;
  observacao?: string;
}

export type DadosGlicemia = Pick<
  Glicemia,
  'valor' | 'data' | 'horario' | 'contexto' | 'observacao'
>;

// Entidade do domínio: guarda os dados E o comportamento de uma medição
// (validar, calcular o instante, saber se foi em jejum...).
export class RegistroGlicemia {
  readonly id?: string;
  readonly userId: string;
  readonly valor: number;
  readonly data: string;
  readonly horario: string;
  readonly contexto: string;
  readonly observacao: string;

  constructor(dados: Glicemia) {
    this.id = dados.id;
    this.userId = dados.userId;
    this.valor = dados.valor;
    this.data = dados.data;
    this.horario = dados.horario;
    this.contexto = dados.contexto;
    this.observacao = dados.observacao ?? '';
  }

  // Cria a entidade a partir do que foi salvo no banco.
  static deDocumento(
    id: string,
    dados: Omit<Glicemia, 'id'>
  ): RegistroGlicemia {
    return new RegistroGlicemia({ id, ...dados });
  }

  // Regras de validação (mesmas mensagens usadas pelas telas).
  validar(): void {
    if (!Number.isFinite(this.valor) || this.valor < LIMITES_MEDICAO.glicemia.min ||
        this.valor > LIMITES_MEDICAO.glicemia.max) {
      throw new Error(`Informe um valor de glicemia entre ${LIMITES_MEDICAO.glicemia.min} e ${LIMITES_MEDICAO.glicemia.max} mg/dL.`);
    }

    if (
      !this.data.trim() ||
      !this.horario.trim() ||
      !this.contexto.trim()
    ) {
      throw new Error('Preencha data, horário e contexto da medição.');
    }
  }

  // Campos gravados no banco (já "limpos").
  paraPersistencia() {
    return {
      userId: this.userId,
      valor: this.valor,
      data: this.data.trim(),
      horario: this.horario.trim(),
      contexto: this.contexto.trim(),
      observacao: this.observacao.trim(),
    };
  }

  paraDto(): Glicemia {
    return {
      id: this.id,
      userId: this.userId,
      valor: this.valor,
      data: this.data,
      horario: this.horario,
      contexto: this.contexto,
      observacao: this.observacao,
    };
  }

  // Momento da medição em milissegundos (0 se a data for inválida).
  // Aceita "DD/MM/AAAA" e "AAAA-MM-DD".
  instante(): number {
    const partes = this.data.split(/[/-]/);

    if (partes.length !== 3) {
      return 0;
    }

    let ano: number;
    let mes: number;
    let dia: number;

    if (partes[0].length === 4) {
      ano = Number(partes[0]);
      mes = Number(partes[1]);
      dia = Number(partes[2]);
    } else {
      dia = Number(partes[0]);
      mes = Number(partes[1]);
      ano = Number(partes[2]);
    }

    const partesHorario = this.horario.split(':');
    const hora = Number(partesHorario[0]);
    const minuto = Number(partesHorario[1]);

    if (
      !Number.isInteger(ano) ||
      !Number.isInteger(mes) ||
      !Number.isInteger(dia) ||
      !Number.isInteger(hora) ||
      !Number.isInteger(minuto) ||
      hora < 0 ||
      hora > 23 ||
      minuto < 0 ||
      minuto > 59
    ) {
      return 0;
    }

    const data = new Date(ano, mes - 1, dia, hora, minuto);

    if (
      data.getFullYear() !== ano ||
      data.getMonth() !== mes - 1 ||
      data.getDate() !== dia
    ) {
      return 0;
    }

    return data.getTime();
  }

  // Medição com valor e data utilizáveis.
  ehValido(): boolean {
    return (
      Number.isFinite(this.valor) &&
      this.valor > 0 &&
      this.instante() > 0
    );
  }

  private contextoNormalizado(): string {
    return (this.contexto || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim();
  }

  emJejum(): boolean {
    const contexto = this.contextoNormalizado();

    return (
      contexto.includes('jejum') || contexto.includes('antes do cafe')
    );
  }

  aposRefeicao(): boolean {
    const contexto = this.contextoNormalizado();

    return (
      contexto.includes('apos') ||
      contexto.includes('depois') ||
      contexto.includes('pos-prandial') ||
      contexto.includes('pos prandial')
    );
  }
}
