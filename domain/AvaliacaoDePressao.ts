import type { Pressao } from './RegistroPressao';

export type NivelPressao =
  | 'baixa'
  | 'otima'
  | 'normal'
  | 'limitrofe'
  | 'elevada'
  | 'muito_elevada';

export interface ClassificacaoPressao {
  nivel: NivelPressao;
  rotulo: string;
  // Nome de um ícone do Ionicons: o nível nunca depende só da cor.
  icone: string;
  cor: string;
  fundo: string;
}

export type SituacaoControle = 'controlada' | 'nao_controlada' | 'insuficiente';

export interface ResumoControle {
  situacao: SituacaoControle;
  medias: { sistolica: number; diastolica: number } | null;
  quantidade: number;
  titulo: string;
  descricao: string;
}

const DIA_EM_MS = 24 * 60 * 60 * 1000;

// Regras de classificação e de controle da pressão arterial.
// Faixas das Diretrizes Brasileiras de Hipertensão (SBC, 2020).
// É uma classificação de referência, não um diagnóstico.
export class AvaliacaoDePressao {
  static readonly JANELA_DIAS = 7;
  static readonly MINIMO_MEDICOES = 3;
  static readonly META_SISTOLICA = 140;
  static readonly META_DIASTOLICA = 90;

  private static readonly FAIXAS: Record<NivelPressao, ClassificacaoPressao> = {
    baixa: { nivel: 'baixa', rotulo: 'Baixa', icone: 'arrow-down-circle', cor: '#2563EB', fundo: '#E8F0FE' },
    otima: { nivel: 'otima', rotulo: 'Ótima', icone: 'checkmark-circle', cor: '#0E766D', fundo: '#E7F8F4' },
    normal: { nivel: 'normal', rotulo: 'Normal', icone: 'checkmark-circle-outline', cor: '#0E766D', fundo: '#E7F8F4' },
    limitrofe: { nivel: 'limitrofe', rotulo: 'Limítrofe', icone: 'alert-circle-outline', cor: '#B45309', fundo: '#FFF4DC' },
    elevada: { nivel: 'elevada', rotulo: 'Elevada', icone: 'warning', cor: '#C2410C', fundo: '#FFEAD5' },
    muito_elevada: { nivel: 'muito_elevada', rotulo: 'Muito elevada', icone: 'alert', cor: '#B91C1C', fundo: '#FDE8E8' },
  };

  classificar(sistolica: number, diastolica: number): ClassificacaoPressao | null {
    if (!Number.isFinite(sistolica) || !Number.isFinite(diastolica) || sistolica <= 0 || diastolica <= 0) {
      return null;
    }

    const faixas = AvaliacaoDePressao.FAIXAS;

    if (sistolica < 90 && diastolica < 60) return faixas.baixa;
    if (sistolica >= 160 || diastolica >= 100) return faixas.muito_elevada;
    if (sistolica >= 140 || diastolica >= 90) return faixas.elevada;
    if (sistolica >= 130 || diastolica >= 85) return faixas.limitrofe;
    if (sistolica >= 120 || diastolica >= 80) return faixas.normal;
    return faixas.otima;
  }

  // "Controlada" = média das medições dos últimos 7 dias abaixo de 140/90.
  // Com menos de 3 medições na janela, não conclui nada.
  avaliarControle(registros: Pressao[], agora: number = Date.now()): ResumoControle {
    const recentes = registros.filter((r) => {
      if (!r.dataMedicao) return false;
      const instante = r.dataMedicao.toMillis();
      return instante <= agora && agora - instante <= AvaliacaoDePressao.JANELA_DIAS * DIA_EM_MS;
    });

    if (recentes.length < AvaliacaoDePressao.MINIMO_MEDICOES) {
      return {
        situacao: 'insuficiente',
        medias: null,
        quantidade: recentes.length,
        titulo: 'Controle ainda sem avaliação',
        descricao: `Registre pelo menos ${AvaliacaoDePressao.MINIMO_MEDICOES} aferições nos últimos ${AvaliacaoDePressao.JANELA_DIAS} dias para avaliar o controle.`,
      };
    }

    const sistolica = Math.round(recentes.reduce((s, r) => s + r.sistolica, 0) / recentes.length);
    const diastolica = Math.round(recentes.reduce((s, r) => s + r.diastolica, 0) / recentes.length);
    const medias = { sistolica, diastolica };
    const controlada =
      sistolica < AvaliacaoDePressao.META_SISTOLICA && diastolica < AvaliacaoDePressao.META_DIASTOLICA;

    return controlada
      ? {
          situacao: 'controlada',
          medias,
          quantidade: recentes.length,
          titulo: 'Pressão controlada',
          descricao: `Média de ${sistolica}/${diastolica} mmHg nas últimas ${recentes.length} aferições da semana.`,
        }
      : {
          situacao: 'nao_controlada',
          medias,
          quantidade: recentes.length,
          titulo: 'Pressão não controlada',
          descricao: `Média de ${sistolica}/${diastolica} mmHg nas últimas ${recentes.length} aferições da semana. Converse com seu médico.`,
        };
  }
}

export const avaliacaoDePressao = new AvaliacaoDePressao();
