import { MedicamentoService } from './MedicamentoCasosDeUso';
import { MedicamentoRepository } from '@/repositories/MedicamentoRepository';
import { sessaoUsuario } from '@/infra/SessaoUsuario';

export type { DuracaoMedicamento, DadosMedicamento, Medicamento, StatusDose, DoseMedicamento, CursorDoses, PaginaDoses } from '../domain/Medicamento';
export { MedicamentoService } from './MedicamentoCasosDeUso';
export type { RelatorioAdesao, ResultadoAdesao, NivelAdesao } from '../domain/AdesaoAoTratamento';

export const medicamentoService = new MedicamentoService(new MedicamentoRepository(), sessaoUsuario);

// Compatibilidade com os componentes existentes.
export const gerarIdMedicamento = medicamentoService.gerarIdMedicamento.bind(medicamentoService);
export const criarMedicamento = medicamentoService.criarMedicamento.bind(medicamentoService);
export const listarMedicamentos = medicamentoService.listarMedicamentos.bind(medicamentoService);
export const buscarMedicamentoPorId = medicamentoService.buscarMedicamentoPorId.bind(medicamentoService);
export const atualizarMedicamento = medicamentoService.atualizarMedicamento.bind(medicamentoService);
export const excluirMedicamento = medicamentoService.excluirMedicamento.bind(medicamentoService);
export const listarDoses = medicamentoService.listarDoses.bind(medicamentoService);
export const listarConfirmacoesDoDia = medicamentoService.listarConfirmacoesDoDia.bind(medicamentoService);
export const listarHistoricoDoses = medicamentoService.listarHistoricoDoses.bind(medicamentoService);
export const confirmarDose = medicamentoService.confirmarDose.bind(medicamentoService);
export const calcularAdesao = medicamentoService.calcularAdesao.bind(medicamentoService);
