import type { CursorDoses, DoseMedicamento, Medicamento, PaginaDoses, RegistroMedicamento } from './Medicamento';
import type { RegistroDose } from './DoseMedicamento';

export type DadosPersistenciaMedicamento = ReturnType<RegistroMedicamento['paraPersistencia']>;

export interface RepositorioDeMedicamentos {
  gerarId(): string;
  inserir(userId: string, id: string, dados: DadosPersistenciaMedicamento): Promise<void>;
  listar(userId: string): Promise<Medicamento[]>;
  buscar(id: string, userId: string): Promise<Medicamento | null>;
  buscarDono(id: string): Promise<string | null>;
  atualizar(id: string, dados: DadosPersistenciaMedicamento): Promise<void>;
  excluir(id: string, verificarSessao: () => void): Promise<void>;
  listarDoses(id: string, quantidade: number): Promise<DoseMedicamento[]>;
  listarConfirmacoes(id: string, inicio: Date, fim: Date): Promise<number[]>;
  listarHistorico(id: string, cursor: CursorDoses | null, tamanho: number): Promise<PaginaDoses>;
  confirmarDose(id: string, userId: string, dose: RegistroDose): Promise<void>;
}
