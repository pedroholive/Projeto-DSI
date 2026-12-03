import type { AlertaMedico } from '../domain/alertas/tipos';

// Contrato para o armazenamento dos alertas.
export interface ArmazenamentoAlertas {
  getItem(chave: string): Promise<string | null>;

  setItem(
    chave: string,
    valor: string
  ): Promise<void>;
}

// Serviço responsável pelo controle dos alertas visualizados.
export class AlertasVisualizadosService {
  private readonly prefixo =
    '@healthsync:alertas-visualizados:';

  // Composição e injeção de dependência.
  constructor(
    private readonly armazenamento: ArmazenamentoAlertas
  ) {}

  // Identifica o armazenamento de cada médico.
  private chave(medicoId: string): string {
    if (!medicoId.trim()) {
      throw new Error('Médico não identificado.');
    }

    return `${this.prefixo}${medicoId}`;
  }

  // Gera um identificador único para cada alerta.
  private identificar(alerta: AlertaMedico): string {
    return JSON.stringify({
      id: alerta.id,
      pacienteId: alerta.pacienteId,
      tipo: alerta.tipo,
      valor: alerta.valor,
      gravidade: alerta.gravidade,
      dataMedicao: alerta.dataMedicao,
    });
  }

  // Recupera os alertas anteriormente visualizados.
  private async ler(
    medicoId: string
  ): Promise<Set<string>> {
    const armazenados =
      await this.armazenamento.getItem(
        this.chave(medicoId)
      );

    if (!armazenados) {
      return new Set<string>();
    }

    const dados: unknown = JSON.parse(armazenados);

    if (
      !Array.isArray(dados) ||
      !dados.every(item => typeof item === 'string')
    ) {
      throw new Error(
        'Os dados de visualização dos alertas são inválidos.'
      );
    }

    return new Set<string>(dados);
  }

  // Conta os alertas que ainda não foram visualizados.
  async contarNaoVisualizados(
    medicoId: string,
    alertas: AlertaMedico[]
  ): Promise<number> {
    const visualizados = await this.ler(medicoId);

    return alertas.filter(
      alerta =>
        !visualizados.has(this.identificar(alerta))
    ).length;
  }

  // Registra os alertas como visualizados.
  async marcarComoVisualizados(
    medicoId: string,
    alertas: AlertaMedico[]
  ): Promise<void> {
    if (alertas.length === 0) {
      return;
    }

    const visualizados = await this.ler(medicoId);

    for (const alerta of alertas) {
      visualizados.add(this.identificar(alerta));
    }

    await this.armazenamento.setItem(
      this.chave(medicoId),
      JSON.stringify([...visualizados])
    );
  }
}