import { GeradorAlertaGlicemia } from '@/domain/alertas/GeradorAlertaGlicemia';
import { GeradorAlertaPressao } from '@/domain/alertas/GeradorAlertaPressao';
import type { ProdutorDeAlerta } from '@/domain/alertas/GeradorDeAlerta';
import {
  PRIORIDADE_GRAVIDADE,
  type AlertaMedico,
} from '@/domain/alertas/tipos';
import type { ListaDePacientes } from '@/domain/portas';
import { GlicemiaRepository } from '@/repositories/GlicemiaRepository';
import { PressaoRepository } from '@/repositories/PressaoRepository';

import { pacientesVinculadosService } from './pacientesVinculadosService';

export type {
  AlertaMedico,
  GravidadeAlerta,
  TipoAlerta,
} from '@/domain/alertas/tipos';

// Monta a lista de alertas automáticos do médico.
// COMPÕE: o serviço de pacientes vinculados + uma lista de produtores de
// alerta (glicemia, pressão...). Para criar um novo tipo de alerta basta
// escrever mais um produtor e acrescentá-lo à lista (sem mexer aqui).
export class AlertaMedicoService {
  private readonly pacientes: ListaDePacientes;
  private readonly produtores: ProdutorDeAlerta[];

  constructor(
    pacientes: ListaDePacientes,
    produtores: ProdutorDeAlerta[]
  ) {
    this.pacientes = pacientes;
    this.produtores = produtores;
  }

  async listar(): Promise<AlertaMedico[]> {
    const pacientes = await this.pacientes.listar();

    if (pacientes.length === 0) {
      return [];
    }

    const agora = Date.now();

    const resultados = await Promise.all(
      pacientes.flatMap((paciente) =>
        this.produtores.map((produtor) => produtor.gerar(paciente, agora))
      )
    );

    return resultados
      .filter((alerta): alerta is AlertaMedico => alerta !== null)
      .sort(
        (a, b) =>
          PRIORIDADE_GRAVIDADE[b.gravidade] -
            PRIORIDADE_GRAVIDADE[a.gravidade] ||
          b.dataMedicao - a.dataMedicao
      );
  }
}

export const alertaMedicoService = new AlertaMedicoService(
  pacientesVinculadosService,
  [
    new GeradorAlertaGlicemia(new GlicemiaRepository()),
    new GeradorAlertaPressao(new PressaoRepository()),
  ]
);

export const listarAlertasMedico =
  alertaMedicoService.listar.bind(alertaMedicoService);
