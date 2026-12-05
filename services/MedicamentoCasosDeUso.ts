import { RegistroMedicamento, type DadosMedicamento, type Medicamento, type CursorDoses, type DoseMedicamento, type PaginaDoses } from '../domain/Medicamento';
import { RegistroDose } from '../domain/DoseMedicamento';
import type { RepositorioDeMedicamentos } from '../domain/MedicamentoPortas';
import type { ProvedorDeSessao } from '../domain/portas';
import { inicioDoDia } from '../utils/medicamentos';
import { AdesaoAoTratamento, type RelatorioAdesao } from '../domain/AdesaoAoTratamento';

export class MedicamentoService {
  constructor(private readonly repositorio: RepositorioDeMedicamentos,
              private readonly sessao: ProvedorDeSessao) {}

  private exigirUsuario(userId: string): void {
    if (!userId || this.sessao.uidOpcional() !== userId) throw new Error('Usuário não autorizado.');
  }

  private async garantirDono(id: string, userId: string, acao: 'editar' | 'excluir'): Promise<void> {
    this.exigirUsuario(userId);
    const dono = await this.repositorio.buscarDono(id);
    if (dono === null) throw new Error('Medicamento não encontrado.');
    if (dono !== userId) throw new Error(`Você não tem permissão para ${acao} este medicamento.`);
  }

  gerarIdMedicamento(): string { return this.repositorio.gerarId(); }

  async criarMedicamento(userId: string, dados: DadosMedicamento, novoId: string): Promise<void> {
    this.exigirUsuario(userId);
    await this.repositorio.inserir(userId, novoId, new RegistroMedicamento(dados).paraPersistencia());
  }

  async listarMedicamentos(userId: string): Promise<Medicamento[]> {
    this.exigirUsuario(userId);
    return this.repositorio.listar(userId);
  }

  async buscarMedicamentoPorId(id: string, userId: string): Promise<Medicamento | null> {
    this.exigirUsuario(userId);
    return this.repositorio.buscar(id, userId);
  }

  async atualizarMedicamento(id: string, userId: string, dados: DadosMedicamento): Promise<void> {
    await this.garantirDono(id, userId, 'editar');
    await this.repositorio.atualizar(id, new RegistroMedicamento(dados).paraPersistencia());
  }

  async excluirMedicamento(id: string, userId: string): Promise<void> {
    await this.garantirDono(id, userId, 'excluir');
    await this.repositorio.excluir(id, () => this.exigirUsuario(userId));
  }

  async listarDoses(id: string, userId: string, quantidade = 3): Promise<DoseMedicamento[]> {
    if (!await this.buscarMedicamentoPorId(id, userId)) return [];
    return this.repositorio.listarDoses(id, quantidade);
  }

  async listarConfirmacoesDoDia(medicamento: Medicamento, dia: Date): Promise<number[]> {
    this.exigirUsuario(medicamento.userId);
    if (!medicamento.id) throw new Error('Medicamento sem identificador.');
    const inicio = inicioDoDia(dia);
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + 1);
    return this.repositorio.listarConfirmacoes(medicamento.id, inicio, fim);
  }

  async listarHistoricoDoses(medicamento: Medicamento, cursor: CursorDoses | null, tamanho = 20): Promise<PaginaDoses> {
    if (!medicamento.id) throw new Error('Medicamento sem identificador.');
    if (!await this.buscarMedicamentoPorId(medicamento.id, medicamento.userId)) throw new Error('Medicamento não encontrado.');
    return this.repositorio.listarHistorico(medicamento.id, cursor, tamanho);
  }

  async confirmarDose(m: Medicamento, previsto: Date): Promise<void> {
    this.exigirUsuario(m.userId);
    if (!m.id) throw new Error('Medicamento sem identificador.');
    const dose = new RegistroDose(previsto);
    dose.validarHorario();
    await this.repositorio.confirmarDose(m.id, m.userId, dose);
  }

  // Adesão dos últimos dias: doses confirmadas ÷ doses previstas.
  async calcularAdesao(userId: string, dias = 7, agora: Date = new Date()): Promise<RelatorioAdesao> {
    this.exigirUsuario(userId);
    const calculo = new AdesaoAoTratamento(dias);
    const inicio = calculo.inicioDaJanela(agora);
    const medicamentos = await this.repositorio.listar(userId);

    const itens = await Promise.all(medicamentos.filter(m => m.id).map(async medicamento => {
      const confirmadas = await this.repositorio.listarConfirmacoes(medicamento.id!, inicio, new Date(agora.getTime() + 1));
      return { medicamento, resultado: calculo.calcular(medicamento, confirmadas, agora) };
    }));

    return calculo.relatorio(itens);
  }
}
