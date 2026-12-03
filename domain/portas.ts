import type { Pressao, RegistroPressao as EntidadePressao } from './RegistroPressao';
import type { AlertaPaciente, NovoAlertaPaciente } from './AlertaPaciente';
import type { PacienteVinculado } from './PacienteVinculado';
import type { RegistroGlicemia } from './RegistroGlicemia';

// "Portas": contratos que o domínio e os serviços esperam.
// As classes de repositories/ (Firestore) implementam estes contratos.
// Os serviços dependem do contrato, não do Firebase: dá para trocar o
// banco, ou usar um repositório falso nos testes, sem alterar o serviço.

export interface RepositorioDeGlicemia {
  inserir(registro: RegistroGlicemia): Promise<void>;
  listarPorUsuario(userId: string): Promise<RegistroGlicemia[]>;
  buscarPorId(id: string): Promise<RegistroGlicemia | null>;
  atualizar(id: string, registro: RegistroGlicemia): Promise<void>;
  excluir(id: string): Promise<void>;
}

export interface RegistroPressao {
  id: string;
  sistolica: number;
  diastolica: number;
  dataMedicao: { toMillis(): number };
}

export interface RepositorioDePressao {
  buscarUltima(pacienteId: string): Promise<RegistroPressao | null>;
}

// Contrato CRUD separado: os geradores de alerta continuam dependendo
// apenas da operação buscarUltima, sem precisar conhecer as escritas.
export interface RepositorioDeRegistrosPressao {
  inserir(userId: string, registro: EntidadePressao): Promise<string>;
  buscarPorId(userId: string, id: string): Promise<Pressao | null>;
  listarPorUsuario(userId: string): Promise<Pressao[]>;
  buscarMaisRecente(userId: string): Promise<Pressao | null>;
  atualizar(userId: string, id: string, registro: EntidadePressao): Promise<void>;
  excluir(userId: string, id: string): Promise<void>;
  observar(userId: string, aoMudar: (registros: Pressao[]) => void,
    aoErrar: (erro: Error) => void): () => void;
}

export interface RepositorioDeVinculos {
  listarPacientesAtivos(profissionalId: string): Promise<PacienteVinculado[]>;
}

// Quem lista os pacientes vinculados ao médico logado.
export interface ListaDePacientes {
  listar(): Promise<PacienteVinculado[]>;
}

export interface RepositorioDeUsuarios {
  buscarNome(uid: string): Promise<string>;
}

export interface RepositorioDeAlertasPaciente {
  inserir(alerta: NovoAlertaPaciente): Promise<void>;
  observarNaoLidos(
    pacienteId: string,
    aoMudar: (alertas: AlertaPaciente[]) => void,
    aoErrar?: (erro: Error) => void
  ): () => void;
  marcarComoLido(id: string): Promise<void>;
}

// Quem é o usuário logado.
export interface ProvedorDeSessao {
  uidObrigatorio(): string;
  uidOpcional(): string | null;
}
