import assert from 'node:assert/strict';
import { test } from 'node:test';

import type {
  Glicemia,
} from '../domain/RegistroGlicemia';

import {
  AnalisadorDeGlicemia,
  analisarGlicemias,
  filtrarGlicemias,
} from '../services/glicemiaAnaliseService';

// Data fixa para garantir resultados reproduzíveis.
const analisador = new AnalisadorDeGlicemia(
  () => new Date(2026, 11, 3, 15, 30)
);

// Cria medições fictícias para os testes.
function medicao(
  valor: number,
  data = '03/12/2026',
  horario = '08:00',
  contexto = 'Jejum'
): Glicemia {
  return {
    userId: 'paciente-teste',
    valor,
    data,
    horario,
    contexto,
  };
}

// Teste 1.
test(
  'Filtra os períodos de 7, 15 e 30 dias, incluindo os limites',
  () => {
    const registros = [
      medicao(90, '04/11/2026'),
      medicao(91, '03/11/2026'),
      medicao(92, '19/11/2026'),
      medicao(93, '27/11/2026'),
      medicao(94, '03/12/2026'),
      medicao(95, '04/12/2026'),
    ];

    assert.deepEqual(
      analisador
        .filtrarGlicemias(registros, 7, 'Todos')
        .map(r => r.valor),
      [93, 94]
    );

    assert.deepEqual(
      analisador
        .filtrarGlicemias(registros, 15, 'Todos')
        .map(r => r.valor),
      [92, 93, 94]
    );

    assert.deepEqual(
      analisador
        .filtrarGlicemias(registros, 30, 'Todos')
        .map(r => r.valor),
      [90, 92, 93, 94]
    );
  }
);

// Teste 2.
test(
  'Filtra contexto, descarta datas inválidas e ordena sem alterar a lista original',
  () => {
    const registros = [
      medicao(120, '03/12/2026', '12:00'),
      medicao(100, '03/12/2026', '08:00'),
      medicao(80, '02/12/2026'),
      medicao(140, '31/11/2026'),
      medicao(
        150,
        '03/12/2026',
        '09:00',
        'Após refeição'
      ),
    ];

    assert.deepEqual(
      analisador
        .filtrarGlicemias(
          registros,
          'todos',
          'Jejum'
        )
        .map(r => r.valor),
      [80, 100, 120]
    );

    assert.deepEqual(
      registros.map(r => r.valor),
      [120, 100, 80, 140, 150]
    );

    assert.equal(
      analisador.filtrarGlicemias(
        registros,
        'todos',
        'Todos'
      ).length,
      4
    );
  }
);

// Teste 3.
test(
  'Retorna análise insuficiente sem medições válidas',
  () => {
    const resultado =
      analisador.analisarGlicemias([
        medicao(0),
        medicao(-1),
        medicao(NaN),
        medicao(Infinity),
      ]);

    assert.equal(resultado.quantidade, 0);
    assert.equal(resultado.media, null);
    assert.equal(resultado.menorValor, null);
    assert.equal(resultado.maiorValor, null);
    assert.equal(
      resultado.tendencia,
      'insuficiente'
    );
  }
);

// Teste 4.
test(
  'Calcula estatísticas com uma única medição válida',
  () => {
    const resultado =
      analisador.analisarGlicemias([
        medicao(110),
        medicao(0),
      ]);

    assert.equal(resultado.quantidade, 1);
    assert.equal(resultado.media, 110);
    assert.equal(resultado.menorValor, 110);
    assert.equal(resultado.maiorValor, 110);

    assert.equal(
      resultado.tendencia,
      'insuficiente'
    );
  }
);

// Teste 5.
test(
  'Calcula média, extremos e tendência de aumento ou queda',
  () => {
    const aumento =
      analisador.analisarGlicemias([
        medicao(80),
        medicao(100),
        medicao(110),
        medicao(130),
      ]);

    assert.equal(aumento.quantidade, 4);
    assert.equal(aumento.media, 105);
    assert.equal(aumento.menorValor, 80);
    assert.equal(aumento.maiorValor, 130);
    assert.equal(aumento.tendencia, 'aumento');

    assert.match(
      aumento.feedback,
      /apenas informativa/
    );

    const queda =
      analisador.analisarGlicemias([
        medicao(120),
        medicao(100),
      ]);

    assert.equal(queda.tendencia, 'queda');
  }
);

// Teste 6.
test(
  'Mantém estabilidade nos limites de 5% e a divisão original para quantidade ímpar',
  () => {
    for (const valor of [95, 100, 105]) {
      assert.equal(
        analisador.analisarGlicemias([
          medicao(100),
          medicao(valor),
        ]).tendencia,
        'estavel'
      );
    }

    assert.equal(
      analisador.analisarGlicemias([
        medicao(100),
        medicao(100),
        medicao(120),
      ]).tendencia,
      'aumento'
    );
  }
);

// Teste 7.
test(
  'Preserva as funções exportadas utilizadas pelas telas',
  () => {
    const registros = [
      medicao(100),
      medicao(110),
    ];

    assert.deepEqual(
      filtrarGlicemias(
        registros,
        'todos',
        'Todos'
      ),
      registros
    );

    assert.deepEqual(
      analisarGlicemias(registros),
      analisador.analisarGlicemias(registros)
    );
  }
);