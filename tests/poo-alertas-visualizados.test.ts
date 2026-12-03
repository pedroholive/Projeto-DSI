import assert from 'node:assert/strict';
import { test } from 'node:test';

import type {
  AlertaMedico,
} from '../domain/alertas/tipos';

import {
  AlertasVisualizadosService,
} from '../services/AlertasVisualizadosCasosDeUso';

// Alerta fictício utilizado nos testes.
const alerta: AlertaMedico = {
  id: 'a1',
  pacienteId: 'p1',
  pacienteNome: 'Paciente Teste',
  tipo: 'glicemia',
  gravidade: 'alto',
  titulo: 'Alerta teste',
  descricao: 'Registro de teste',
  valor: '200',
  dataMedicao: 1000,
};

// Ambiente de armazenamento falso.
function ambiente() {
  const dados = new Map<string, string>();

  const servico = new AlertasVisualizadosService({
    getItem: async chave =>
      dados.get(chave) ?? null,

    setItem: async (chave, valor) => {
      dados.set(chave, valor);
    },
  });

  return {
    dados,
    servico,
  };
}

// Teste 1.
test(
  'Conta e marca alertas sem duplicar registros',
  async () => {
    const { servico, dados } = ambiente();

    assert.equal(
      await servico.contarNaoVisualizados(
        'm1',
        [alerta]
      ),
      1
    );

    await servico.marcarComoVisualizados(
      'm1',
      [alerta]
    );

    await servico.marcarComoVisualizados(
      'm1',
      [alerta]
    );

    assert.equal(
      await servico.contarNaoVisualizados(
        'm1',
        [alerta]
      ),
      0
    );

    assert.equal(
      JSON.parse(
        dados.get(
          '@healthsync:alertas-visualizados:m1'
        )!
      ).length,
      1
    );
  }
);

// Teste 2.
test(
  'Mantém médicos separados e considera novas medições',
  async () => {
    const { servico } = ambiente();

    await servico.marcarComoVisualizados(
      'm1',
      [alerta]
    );

    assert.equal(
      await servico.contarNaoVisualizados(
        'm2',
        [alerta]
      ),
      1
    );

    assert.equal(
      await servico.contarNaoVisualizados(
        'm1',
        [
          {
            ...alerta,
            dataMedicao: 2000,
          },
        ]
      ),
      1
    );
  }
);

// Teste 3.
test(
  'Reconhece alertas gravados pelo serviço anterior',
  async () => {
    const { servico, dados } = ambiente();

    dados.set(
      '@healthsync:alertas-visualizados:m1',
      JSON.stringify([
        '{"id":"a1","pacienteId":"p1","tipo":"glicemia","valor":"200","gravidade":"alto","dataMedicao":1000}',
      ])
    );

    assert.equal(
      await servico.contarNaoVisualizados(
        'm1',
        [alerta]
      ),
      0
    );
  }
);

// Teste 4.
test(
  'Rejeita identificadores e armazenamento inválidos',
  async () => {
    const { servico, dados } = ambiente();

    await assert.rejects(
      servico.contarNaoVisualizados(
        '',
        [alerta]
      ),
      /Médico não identificado/
    );

    dados.set(
      '@healthsync:alertas-visualizados:m1',
      JSON.stringify([123])
    );

    await assert.rejects(
      servico.contarNaoVisualizados(
        'm1',
        [alerta]
      ),
      /inválidos/
    );
  }
);