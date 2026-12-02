import type { PacienteVinculado } from '@/domain/PacienteVinculado';
import type {
  RegistroPressao,
  RepositorioDePressao,
} from '@/domain/portas';

import { ClassificadorDePressao } from './ClassificadorDePressao';
import { GeradorDeAlerta } from './GeradorDeAlerta';
import type { AlertaMedico, ClassificacaoAlerta } from './tipos';

export class GeradorAlertaPressao extends GeradorDeAlerta<RegistroPressao> {
  private readonly repositorio: RepositorioDePressao;
  private readonly classificador: ClassificadorDePressao;

  constructor(
    repositorio: RepositorioDePressao,
    classificador: ClassificadorDePressao = new ClassificadorDePressao()
  ) {
    super();
    this.repositorio = repositorio;
    this.classificador = classificador;
  }

  protected buscarUltimaMedicao(
    paciente: PacienteVinculado
  ): Promise<RegistroPressao | null> {
    return this.repositorio.buscarUltima(paciente.id);
  }

  protected instanteDe(medicao: RegistroPressao): number {
    return medicao.dataMedicao.toMillis();
  }

  protected classificar(
    medicao: RegistroPressao
  ): ClassificacaoAlerta | null {
    return this.classificador.classificar(
      medicao.sistolica,
      medicao.diastolica
    );
  }

  protected montarAlerta(
    paciente: PacienteVinculado,
    medicao: RegistroPressao,
    instante: number,
    classificacao: ClassificacaoAlerta
  ): AlertaMedico {
    return {
      id: `pressao-${paciente.id}-${medicao.id}`,
      pacienteId: paciente.id,
      pacienteNome: paciente.nome,
      tipo: 'pressao',
      gravidade: classificacao.gravidade,
      titulo: classificacao.titulo,
      descricao: classificacao.descricao,
      valor: `${medicao.sistolica}/${medicao.diastolica} mmHg`,
      dataMedicao: instante,
    };
  }
}
