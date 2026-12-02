import type { ClassificacaoAlerta } from './tipos';

// Regras de referência para pressão arterial.
export class ClassificadorDePressao {
  classificar(
    sistolica: number,
    diastolica: number
  ): ClassificacaoAlerta | null {
    if (
      !Number.isFinite(sistolica) ||
      !Number.isFinite(diastolica) ||
      sistolica <= 0 ||
      diastolica <= 0
    ) {
      return null;
    }

    if (sistolica > 180 || diastolica > 120) {
      return {
        gravidade: 'critico',
        titulo: 'Pressão arterial muito elevada',
        descricao:
          'Valor na faixa de hipertensão grave. Requer reavaliação imediata e atenção a sintomas de emergência.',
      };
    }

    if (sistolica >= 160 || diastolica >= 100) {
      return {
        gravidade: 'alto',
        titulo: 'Pressão arterial elevada',
        descricao:
          'Medição muito acima dos valores de referência. Recomenda-se avaliação clínica.',
      };
    }

    if (sistolica >= 140 || diastolica >= 90) {
      return {
        gravidade: 'atencao',
        titulo: 'Pressão acima da referência',
        descricao:
          'Medição em faixa elevada de pressão arterial. A avaliação depende de medições repetidas e do contexto clínico.',
      };
    }

    if (sistolica < 90 && diastolica < 60) {
      return {
        gravidade: 'atencao',
        titulo: 'Pressão arterial baixa',
        descricao:
          'Medição abaixo de 90/60 mmHg. Avaliar especialmente a presença de sintomas.',
      };
    }

    return null;
  }
}
