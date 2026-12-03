import type { Medicamento } from './Medicamento';
import { hora, statusMedicamento } from '../utils/medicamentos';

export class RegistroDose {
  private readonly instante: number;

  constructor(previsto: Date) {
    this.instante = previsto.getTime();
  }

  get previsto(): Date { return new Date(this.instante); }
  get id(): string { return `dose_${this.instante}`; }

  validarHorario(agora = Date.now()): void {
    if (!Number.isFinite(this.instante)) throw new Error('Horário inválido.');
    if (this.instante > agora) throw new Error('Este horário ainda não chegou.');
  }

  validarPlano(atual: Medicamento): void {
    if (statusMedicamento(atual, this.previsto) !== 'ativo' ||
        !atual.horarios.includes(hora(this.previsto))) {
      throw new Error('O plano foi alterado. Atualize a tela antes de registrar.');
    }
  }
}
