import type { PacienteVinculado } from '@/domain/PacienteVinculado';
import type { RegistroGlicemia } from '@/domain/RegistroGlicemia';
import type { RepositorioDeGlicemia } from '@/domain/portas';

import { ClassificadorDeGlicemia } from './ClassificadorDeGlicemia';
import { GeradorDeAlerta } from './GeradorDeAlerta';
import type { AlertaMedico, ClassificacaoAlerta } from './tipos';

// Herda o algoritmo de GeradorDeAlerta e COMPÕE um repositório
// (de onde vêm as medições) e um classificador (as regras clínicas).
export class GeradorAlertaGlicemia extends GeradorDeAlerta<RegistroGlicemia> {
  private readonly repositorio: RepositorioDeGlicemia;
  private readonly classificador: ClassificadorDeGlicemia;

  constructor(
    repositorio: RepositorioDeGlicemia,
    classificador: ClassificadorDeGlicemia = new ClassificadorDeGlicemia()
  ) {
    super();
    this.repositorio = repositorio;
    this.classificador = classificador;
  }

  protected async buscarUltimaMedicao(
    paciente: PacienteVinculado
  ): Promise<RegistroGlicemia | null> {
    const registros = await this.repositorio.listarPorUsuario(paciente.id);

    const validos = registros
      .filter((registro) => registro.ehValido())
      .sort((a, b) => b.instante() - a.instante());

    return validos[0] ?? null;
  }

  protected instanteDe(medicao: RegistroGlicemia): number {
    return medicao.instante();
  }

  protected classificar(
    medicao: RegistroGlicemia
  ): ClassificacaoAlerta | null {
    return this.classificador.classificar(medicao);
  }

  protected montarAlerta(
    paciente: PacienteVinculado,
    medicao: RegistroGlicemia,
    instante: number,
    classificacao: ClassificacaoAlerta
  ): AlertaMedico {
    return {
      id: `glicemia-${paciente.id}-${medicao.id ?? instante}`,
      pacienteId: paciente.id,
      pacienteNome: paciente.nome,
      tipo: 'glicemia',
      gravidade: classificacao.gravidade,
      titulo: classificacao.titulo,
      descricao: classificacao.descricao,
      valor: `${medicao.valor} mg/dL`,
      dataMedicao: instante,
      contexto: medicao.contexto,
    };
  }
}
