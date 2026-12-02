import type { PacienteVinculado } from '@/domain/PacienteVinculado';

import type {
  AlertaMedico,
  ClassificacaoAlerta,
} from './tipos';

// Contrato: qualquer coisa capaz de produzir um alerta para um paciente.
// O serviço de alertas depende só deste contrato (polimorfismo).
export interface ProdutorDeAlerta {
  gerar(
    paciente: PacienteVinculado,
    agora: number
  ): Promise<AlertaMedico | null>;
}

const PERIODO_ALERTAS_MS = 30 * 24 * 60 * 60 * 1000;

// Classe abstrata com o ALGORITMO comum (Template Method):
//   buscar a última medição -> conferir se é recente -> classificar -> montar.
// As subclasses preenchem apenas as etapas que mudam entre glicemia e pressão.
export abstract class GeradorDeAlerta<TMedicao>
  implements ProdutorDeAlerta
{
  async gerar(
    paciente: PacienteVinculado,
    agora: number
  ): Promise<AlertaMedico | null> {
    const medicao = await this.buscarUltimaMedicao(paciente);

    if (!medicao) {
      return null;
    }

    const instante = this.instanteDe(medicao);

    if (!this.recente(instante, agora)) {
      return null;
    }

    const classificacao = this.classificar(medicao);

    if (!classificacao) {
      return null;
    }

    return this.montarAlerta(
      paciente,
      medicao,
      instante,
      classificacao
    );
  }

  protected abstract buscarUltimaMedicao(
    paciente: PacienteVinculado
  ): Promise<TMedicao | null>;

  protected abstract instanteDe(medicao: TMedicao): number;

  protected abstract classificar(
    medicao: TMedicao
  ): ClassificacaoAlerta | null;

  protected abstract montarAlerta(
    paciente: PacienteVinculado,
    medicao: TMedicao,
    instante: number,
    classificacao: ClassificacaoAlerta
  ): AlertaMedico;

  // Só alerta sobre medições dos últimos 30 dias.
  protected recente(instante: number, agora: number): boolean {
    return (
      Number.isFinite(instante) &&
      instante > 0 &&
      instante <= agora &&
      instante >= agora - PERIODO_ALERTAS_MS
    );
  }
}
