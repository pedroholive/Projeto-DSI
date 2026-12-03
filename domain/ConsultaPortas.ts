import type { Consulta, CoordenadasConsulta, DadosEdicaoConsulta } from './Consulta';

export type CancelarObservacao = () => void;
export type PerfilConsultaMedica = { nome?: string; perfil?: string; especialidade?: string; verificado?: boolean };

export interface RepositorioDeConsultas {
  inserir(dados: Consulta): Promise<void>;
  buscarPorId(id: string): Promise<Consulta | null>;
  listarPaciente(uid: string): Promise<Consulta[]>;
  listarMedico(uid: string): Promise<Consulta[]>;
  atualizarPessoal(id: string, dados: DadosEdicaoConsulta, coordenadas: CoordenadasConsulta | null): Promise<void>;
  excluir(id: string): Promise<void>;
  responder(id: string, resposta: 'confirmada' | 'recusada', validar: (consulta: Consulta) => void): Promise<void>;
  cancelar(id: string): Promise<void>;
  reagendar(id: string, data: string, horario: string): Promise<void>;
  observarPaciente(uid: string, callback: (consultas: Consulta[]) => void, onError?: (erro: Error) => void): CancelarObservacao;
  observarMedico(uid: string, callback: (consultas: Consulta[]) => void, onError?: (erro: Error) => void): CancelarObservacao;
}

export interface ContextoConsultaMedica {
  possuiVinculoAtivo(medicoId: string, pacienteId: string): Promise<boolean>;
  buscarPerfil(medicoId: string): Promise<PerfilConsultaMedica | null>;
  buscarNomesPacientes(medicoId: string): Promise<Map<string, string>>;
}

export interface GeocodificadorConsulta {
  buscar(local: string): Promise<CoordenadasConsulta | null>;
}
