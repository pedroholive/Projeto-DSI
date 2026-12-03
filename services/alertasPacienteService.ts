import type { Unsubscribe } from 'firebase/firestore';

import {
  AlertaPaciente,
  type NivelAlertaPaciente,
} from '@/domain/AlertaPaciente';
import type {
  ProvedorDeSessao,
  RepositorioDeAlertasPaciente,
  RepositorioDeUsuarios,
} from '@/domain/portas';
import { sessaoUsuario } from '@/infra/SessaoUsuario';
import { AlertaPacienteRepository } from '@/repositories/AlertaPacienteRepository';
import { UsuarioRepository } from '@/repositories/UsuarioRepository';

export {
  AlertaPaciente,
  TAMANHO_MAXIMO_MENSAGEM,
  type NivelAlertaPaciente,
} from '@/domain/AlertaPaciente';

// Alertas enviados manualmente pelo médico ao paciente (coleção
// "alertasPaciente"). Não confundir com os alertas automáticos mostrados
// ao médico em services/alertasService.ts.
//
// Composição: o serviço NÃO cria seus colaboradores; recebe-os no
// construtor (repositórios e sessão), o que facilita trocá-los e testar.
export class AlertaPacienteService {
  private readonly alertas: RepositorioDeAlertasPaciente;
  private readonly usuarios: RepositorioDeUsuarios;
  private readonly sessao: ProvedorDeSessao;

  constructor(
    alertas: RepositorioDeAlertasPaciente,
    usuarios: RepositorioDeUsuarios,
    sessao: ProvedorDeSessao
  ) {
    this.alertas = alertas;
    this.usuarios = usuarios;
    this.sessao = sessao;
  }

  // Médico: envia um alerta para um paciente vinculado.
  async enviar(dados: {
    pacienteId: string;
    mensagem: string;
    nivel: NivelAlertaPaciente;
  }): Promise<void> {
    const profissionalId = this.sessao.uidObrigatorio();

    // Valida antes de falar com o banco.
    const validos = AlertaPaciente.validarNovo(dados);

    const nome = await this.usuarios.buscarNome(profissionalId);

    const alerta = {
      ...validos,
      profissionalId,
      profissionalNome: nome,
    };

    await this.alertas.inserir(alerta);
  }

  // Paciente: escuta em tempo real os alertas ainda não lidos,
  // com os mais graves primeiro.
  observar(
    aoMudar: (alertas: AlertaPaciente[]) => void,
    aoErrar?: (erro: Error) => void
  ): Unsubscribe {
    const uid = this.sessao.uidObrigatorio();

    return this.alertas.observarNaoLidos(
      uid,
      (lista) => aoMudar([...lista].sort(AlertaPaciente.porPrioridade)),
      aoErrar
    );
  }

  // Paciente: marca o alerta como lido (some da home).
  async marcarComoLido(alertaId: string): Promise<void> {
    this.sessao.uidObrigatorio();
    await this.alertas.marcarComoLido(alertaId);
  }
}

export const alertaPacienteService = new AlertaPacienteService(
  new AlertaPacienteRepository(),
  new UsuarioRepository(),
  sessaoUsuario
);

// Funções com os nomes antigos: as telas continuam usando-as sem mudar.
export const enviarAlertaPaciente =
  alertaPacienteService.enviar.bind(alertaPacienteService);

export const observarAlertasPaciente =
  alertaPacienteService.observar.bind(alertaPacienteService);

export const marcarAlertaComoLido =
  alertaPacienteService.marcarComoLido.bind(alertaPacienteService);
