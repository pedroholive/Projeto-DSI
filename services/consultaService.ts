import { ConsultaService } from './ConsultaCasosDeUso';
import { ConsultaRepository, ContextoConsultaRepository } from '@/repositories/ConsultaRepository';
import { sessaoUsuario } from '@/infra/SessaoUsuario';
import { geocodificarEndereco } from '@/services/localizacao/geocodificacaoservice';

export type { Consulta, ConsultaMedico, DadosConsultaMedica, StatusConsulta, OrigemConsulta } from '@/domain/Consulta';
export { ConsultaService } from './ConsultaCasosDeUso';

// Composição: dependências injetadas, sem herança.
export const consultaService = new ConsultaService(
  new ConsultaRepository(), sessaoUsuario, new ContextoConsultaRepository(),
  { buscar: geocodificarEndereco },
);

// Compatibilidade com as telas existentes.
export const criarConsultaMedica = consultaService.criarMedica.bind(consultaService);
export const criarConsulta = consultaService.criar.bind(consultaService);
export const listarConsultas = consultaService.listar.bind(consultaService);
export const buscarConsultaPorId = consultaService.buscarPorId.bind(consultaService);
export const atualizarConsulta = consultaService.atualizar.bind(consultaService);
export const excluirConsulta = consultaService.excluir.bind(consultaService);
export const responderConsulta = consultaService.responder.bind(consultaService);
export const acompanharConsultasPaciente = consultaService.acompanharPaciente.bind(consultaService);
export const acompanharConsultasMedico = consultaService.acompanharMedico.bind(consultaService);
export const cancelarConsultaMedico = consultaService.cancelarMedico.bind(consultaService);
export const reagendarConsultaMedico = consultaService.reagendarMedico.bind(consultaService);
export const excluirConsultaMedico = consultaService.excluirMedico.bind(consultaService);
