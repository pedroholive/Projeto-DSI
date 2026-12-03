import type { RegistroGlicemia } from '@/domain/RegistroGlicemia';

import type { ClassificacaoAlerta } from './tipos';

// Regras de referência para glicemia.
// Não faz diagnóstico: só indica quando uma medição merece atenção.
export class ClassificadorDeGlicemia {
  classificar(registro: RegistroGlicemia): ClassificacaoAlerta | null {
    const valor = registro.valor;

    if (!Number.isFinite(valor) || valor <= 0) {
      return null;
    }

    if (valor < 54) {
      return {
        gravidade: 'critico',
        titulo: 'Glicemia muito baixa',
        descricao:
          'Medição abaixo de 54 mg/dL. Valor que exige atenção imediata.',
      };
    }

    if (valor < 70) {
      return {
        gravidade: 'alto',
        titulo: 'Glicemia baixa',
        descricao:
          'Medição abaixo de 70 mg/dL. Recomenda-se avaliação do registro.',
      };
    }

    if (valor >= 300) {
      return {
        gravidade: 'alto',
        titulo: 'Glicemia muito elevada',
        descricao:
          'Medição de glicemia muito elevada. Recomenda-se avaliação clínica.',
      };
    }

    if (valor >= 250) {
      return {
        gravidade: 'atencao',
        titulo: 'Glicemia elevada',
        descricao:
          'Medição elevada de glicemia. O contexto clínico deve ser avaliado.',
      };
    }

    if (registro.emJejum() && valor > 130) {
      return {
        gravidade: 'atencao',
        titulo: 'Glicemia em jejum elevada',
        descricao:
          'Medição acima da meta de referência para jejum em muitos adultos com diabetes.',
      };
    }

    if (registro.aposRefeicao() && valor >= 180) {
      return {
        gravidade: 'atencao',
        titulo: 'Glicemia após refeição elevada',
        descricao:
          'Medição acima da meta pós-prandial de referência para muitos adultos com diabetes.',
      };
    }

    return null;
  }
}
