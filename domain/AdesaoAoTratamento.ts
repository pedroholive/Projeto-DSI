import type { Medicamento } from './Medicamento';
import { dataDaDose, inicioDoDia } from '../utils/medicamentos';

export type NivelAdesao = 'boa' | 'parcial' | 'baixa' | 'sem_doses';

export interface ResultadoAdesao {
  previstas: number;
  confirmadas: number;
  percentual: number | null; // 0 a 100; null quando não há doses previstas
  nivel: NivelAdesao;
}

export interface AdesaoPorMedicamento {
  medicamento: Medicamento;
  resultado: ResultadoAdesao;
}

export interface RelatorioAdesao {
  dias: number;
  geral: ResultadoAdesao;
  porMedicamento: AdesaoPorMedicamento[];
}

// Cálculo da adesão ao tratamento: doses confirmadas ÷ doses previstas.
// Uma dose prevista é cada horário do plano, em cada dia em que o
// medicamento esteve ativo, que já passou. Não acessa o banco: recebe as
// confirmações prontas, por isso é fácil de testar.
export class AdesaoAoTratamento {
  static readonly LIMITE_BOA = 80;
  static readonly LIMITE_PARCIAL = 50;

  constructor(private readonly dias: number = 7) {
    if (!Number.isInteger(dias) || dias < 1) {
      throw new Error('A janela de adesão deve ter pelo menos 1 dia.');
    }
  }

  // Início da janela (00:00 do primeiro dia).
  inicioDaJanela(agora: Date): Date {
    const inicio = inicioDoDia(agora);
    inicio.setDate(inicio.getDate() - (this.dias - 1));
    return inicio;
  }

  // Horários previstos (em ms) do medicamento dentro da janela, até agora.
  dosesPrevistas(medicamento: Medicamento, agora: Date): number[] {
    const previstas: number[] = [];
    const dia = this.inicioDaJanela(agora);

    for (let i = 0; i < this.dias; i++) {
      for (const horario of new Set(medicamento.horarios)) {
        const dose = dataDaDose(medicamento, horario, dia);
        if (dose && dose.getTime() <= agora.getTime()) {
          previstas.push(dose.getTime());
        }
      }
      dia.setDate(dia.getDate() + 1);
    }

    return previstas;
  }

  calcular(
    medicamento: Medicamento,
    confirmadas: number[],
    agora: Date = new Date()
  ): ResultadoAdesao {
    const previstas = this.dosesPrevistas(medicamento, agora);
    const registradas = new Set(confirmadas);
    const total = previstas.filter((p) => registradas.has(p)).length;

    return this.resultado(previstas.length, total);
  }

  consolidar(itens: AdesaoPorMedicamento[]): ResultadoAdesao {
    const previstas = itens.reduce((s, i) => s + i.resultado.previstas, 0);
    const confirmadas = itens.reduce((s, i) => s + i.resultado.confirmadas, 0);

    return this.resultado(previstas, confirmadas);
  }

  relatorio(itens: AdesaoPorMedicamento[]): RelatorioAdesao {
    return {
      dias: this.dias,
      geral: this.consolidar(itens),
      porMedicamento: itens,
    };
  }

  private resultado(previstas: number, confirmadas: number): ResultadoAdesao {
    if (previstas === 0) {
      return { previstas, confirmadas, percentual: null, nivel: 'sem_doses' };
    }

    const percentual = Math.round((confirmadas / previstas) * 100);
    const nivel: NivelAdesao =
      percentual >= AdesaoAoTratamento.LIMITE_BOA
        ? 'boa'
        : percentual >= AdesaoAoTratamento.LIMITE_PARCIAL
          ? 'parcial'
          : 'baixa';

    return { previstas, confirmadas, percentual, nivel };
  }
}
