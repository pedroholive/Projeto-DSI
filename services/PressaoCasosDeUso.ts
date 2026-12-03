import { RegistroPressao, type DadosPressao, type Pressao, type PressaoValida } from '../domain/RegistroPressao';
import type { ProvedorDeSessao, RepositorioDeRegistrosPressao } from '../domain/portas';

// Composição: serviço recebe o repositório e a sessão por contrato.
export class PressaoService {
  constructor(
    private readonly repositorio: RepositorioDeRegistrosPressao,
    private readonly sessao: ProvedorDeSessao,
  ) {}

  async criar(dados: DadosPressao): Promise<string> {
    const uid = this.sessao.uidObrigatorio();
    const registro = new RegistroPressao(dados);
    registro.validar();
    return this.repositorio.inserir(uid, registro);
  }

  async buscarPorId(id: string): Promise<Pressao | null> {
    return this.repositorio.buscarPorId(this.sessao.uidObrigatorio(), id);
  }

  async atualizar(id: string, dados: DadosPressao): Promise<void> {
    const uid = this.sessao.uidObrigatorio();
    const registro = new RegistroPressao(dados);
    registro.validar();
    await this.repositorio.atualizar(uid, id, registro);
  }

  async excluir(id: string): Promise<void> {
    await this.repositorio.excluir(this.sessao.uidObrigatorio(), id);
  }

  async listar(): Promise<Pressao[]> {
    return this.repositorio.listarPorUsuario(this.sessao.uidObrigatorio());
  }

  async buscarMaisRecente(): Promise<Pressao | null> {
    return this.repositorio.buscarMaisRecente(this.sessao.uidObrigatorio());
  }

  async listarPaciente(pacienteId: string): Promise<PressaoValida[]> {
    this.sessao.uidObrigatorio();
    // A autorização do médico é garantida pelas regras do Firestore.
    const registros = await this.repositorio.listarPorUsuario(pacienteId);
    return registros.filter(RegistroPressao.medicaoUtilizavel);
  }

  observar(aoMudar: (registros: Pressao[]) => void, aoErrar: (erro: Error) => void): () => void {
    return this.repositorio.observar(this.sessao.uidObrigatorio(), aoMudar, aoErrar);
  }
}
