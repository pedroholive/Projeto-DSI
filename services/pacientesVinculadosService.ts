import type { PacienteVinculado } from '@/domain/PacienteVinculado';
import type {
  ProvedorDeSessao,
  RepositorioDeVinculos,
} from '@/domain/portas';
import { sessaoUsuario } from '@/infra/SessaoUsuario';
import { VinculoRepository } from '@/repositories/VinculoRepository';

export type { PacienteVinculado } from '@/domain/PacienteVinculado';

// Lista os pacientes com vínculo ativo do médico logado.
export class PacientesVinculadosService {
  private readonly vinculos: RepositorioDeVinculos;
  private readonly sessao: ProvedorDeSessao;

  constructor(vinculos: RepositorioDeVinculos, sessao: ProvedorDeSessao) {
    this.vinculos = vinculos;
    this.sessao = sessao;
  }

  async listar(): Promise<PacienteVinculado[]> {
    const profissionalId = this.sessao.uidObrigatorio();

    return this.vinculos.listarPacientesAtivos(profissionalId);
  }
}

export const pacientesVinculadosService = new PacientesVinculadosService(
  new VinculoRepository(),
  sessaoUsuario
);

export const listarPacientesVinculados =
  pacientesVinculadosService.listar.bind(pacientesVinculadosService);
