import { RegistroConsulta, type Consulta, type ConsultaMedico, type DadosConsultaMedica, type DadosEdicaoConsulta, type CoordenadasConsulta } from '../domain/Consulta';
import type { ContextoConsultaMedica, GeocodificadorConsulta, RepositorioDeConsultas, CancelarObservacao } from '../domain/ConsultaPortas';
import type { ProvedorDeSessao } from '../domain/portas';

export class ConsultaService {
  constructor(
    private readonly repositorio: RepositorioDeConsultas,
    private readonly sessao: ProvedorDeSessao,
    private readonly contexto: ContextoConsultaMedica,
    private readonly geocodificador: GeocodificadorConsulta,
  ) {}

  private coordenadasValidas(latitude: number, longitude: number): boolean {
    return Number.isFinite(latitude) && Number.isFinite(longitude) &&
      latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180 && !(latitude === 0 && longitude === 0);
  }

  private coordenadasInformadas(latitude?: number, longitude?: number): CoordenadasConsulta | null {
    if (latitude === undefined && longitude === undefined) return null;
    if (typeof latitude !== 'number' || typeof longitude !== 'number' || !this.coordenadasValidas(latitude, longitude)) {
      throw new Error('As coordenadas da localização são inválidas.');
    }
    return { latitude, longitude };
  }

  private async coordenadasDoLocal(local: string): Promise<CoordenadasConsulta | null> {
    const c = await this.geocodificador.buscar(local);
    return c && this.coordenadasValidas(c.latitude, c.longitude) ? { latitude: c.latitude, longitude: c.longitude } : null;
  }

  private garantirUsuario(uid: string): void {
    if (!uid || this.sessao.uidOpcional() !== uid) throw new Error('Usuário não autorizado.');
  }

  private async buscarObrigatoria(id: string): Promise<Consulta> {
    const consulta = await this.repositorio.buscarPorId(id);
    if (!consulta) throw new Error('Consulta não encontrada.');
    return consulta;
  }

  async criarMedica(dados: DadosConsultaMedica): Promise<void> {
    const medicoId = this.sessao.uidOpcional();
    if (!medicoId) throw new Error('Médico não autenticado.');
    RegistroConsulta.validarAgendamento(dados);
    const informadas = this.coordenadasInformadas(dados.latitude, dados.longitude);
    if (!await this.contexto.possuiVinculoAtivo(medicoId, dados.pacienteId)) {
      throw new Error('O paciente não possui vínculo ativo com este profissional.');
    }
    const perfil = await this.contexto.buscarPerfil(medicoId);
    if (!perfil || perfil.perfil !== 'professional' || perfil.especialidade !== 'Médico' || perfil.verificado !== true) {
      throw new Error('Conta médica não verificada.');
    }
    const coordenadas = informadas ?? await this.coordenadasDoLocal(dados.local.trim());
    await this.repositorio.inserir({
      userId: dados.pacienteId, pacienteId: dados.pacienteId, medicoId, criadoPorId: medicoId,
      origem: 'medico', status: 'aguardando_confirmacao',
      ...RegistroConsulta.normalizar({ ...dados, medico: perfil.nome ?? 'Médico responsável' }),
      medico: perfil.nome ?? 'Médico responsável', ...(coordenadas ?? {}),
    });
  }

  async criar(consulta: Consulta): Promise<void> {
    this.garantirUsuario(consulta.userId);
    const coordenadas = this.coordenadasInformadas(consulta.latitude, consulta.longitude) ??
      await this.coordenadasDoLocal(consulta.local.trim());
    await this.repositorio.inserir({
      userId: consulta.userId, pacienteId: consulta.userId, medicoId: null, criadoPorId: consulta.userId,
      origem: 'pessoal', status: 'registro_pessoal', ...RegistroConsulta.normalizar(consulta), ...(coordenadas ?? {}),
    });
  }

  async listar(userId: string): Promise<Consulta[]> { return this.repositorio.listarPaciente(userId); }

  async listarMedico(medicoId: string): Promise<Consulta[]> {
    this.garantirUsuario(medicoId);
    return this.repositorio.listarMedico(medicoId);
  }

  async buscarPorId(consultaId: string, userId: string): Promise<Consulta | null> {
    const consulta = await this.repositorio.buscarPorId(consultaId);
    return consulta?.userId === userId ? consulta : null;
  }

  async atualizar(consultaId: string, userId: string, dados: DadosEdicaoConsulta): Promise<void> {
    this.garantirUsuario(userId);
    const consulta = await this.buscarObrigatoria(consultaId);
    new RegistroConsulta(consulta).garantirPessoal(userId, 'editar');
    const local = dados.local.trim();
    let coordenadas = this.coordenadasInformadas(dados.latitude, dados.longitude);
    if (!coordenadas) {
      const { latitude, longitude } = consulta;
      if (local === String(consulta.local ?? '').trim() && typeof latitude === 'number' &&
          typeof longitude === 'number' && this.coordenadasValidas(latitude, longitude)) {
        coordenadas = { latitude, longitude };
      } else {
        coordenadas = await this.coordenadasDoLocal(local);
      }
    }
    await this.repositorio.atualizarPessoal(consultaId, RegistroConsulta.normalizar(dados), coordenadas);
  }

  async excluir(consultaId: string, userId: string): Promise<void> {
    this.garantirUsuario(userId);
    new RegistroConsulta(await this.buscarObrigatoria(consultaId)).garantirPessoal(userId, 'excluir');
    await this.repositorio.excluir(consultaId);
  }

  async responder(consultaId: string, resposta: 'confirmada' | 'recusada'): Promise<void> {
    const pacienteId = this.sessao.uidOpcional();
    if (!pacienteId) throw new Error('Paciente não autenticado.');
    await this.repositorio.responder(consultaId, resposta, consulta => new RegistroConsulta(consulta).garantirResposta(pacienteId));
  }

  acompanharPaciente(pacienteId: string, callback: (consultas: Consulta[]) => void, onError?: (error: Error) => void): CancelarObservacao {
    return this.repositorio.observarPaciente(pacienteId, callback, onError);
  }

  acompanharMedico(callback: (consultas: ConsultaMedico[]) => void, onError?: (error: Error) => void): CancelarObservacao {
    const medicoId = this.sessao.uidOpcional();
    if (!medicoId) { onError?.(new Error('Médico não autenticado.')); return () => {}; }
    let nomes: Map<string, string> | null = null;
    let ativo = true;
    let versao = 0;
    const cancelar = this.repositorio.observarMedico(medicoId, async consultas => {
      const atual = ++versao;
      let mapa = nomes ?? new Map<string, string>();
      if (!nomes) {
        try { nomes = await this.contexto.buscarNomesPacientes(medicoId); mapa = nomes; }
        catch (erro) { console.error('Erro ao carregar nomes dos pacientes:', erro); }
      }
      if (ativo && atual === versao) callback(consultas.map(c => ({ ...c, pacienteNome: c.pacienteId ? mapa.get(c.pacienteId) : undefined })));
    }, onError);
    return () => { ativo = false; cancelar(); };
  }

  // Firestore mantém a autorização e as regras de transição para o médico.
  async cancelarMedico(id: string): Promise<void> { this.sessao.uidObrigatorio(); await this.repositorio.cancelar(id); }
  async reagendarMedico(id: string, data: string, horario: string): Promise<void> { this.sessao.uidObrigatorio(); await this.repositorio.reagendar(id, data, horario); }
  async excluirMedico(id: string): Promise<void> { this.sessao.uidObrigatorio(); await this.repositorio.excluir(id); }
}
