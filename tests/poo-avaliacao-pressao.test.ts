import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AvaliacaoDePressao } from '../domain/AvaliacaoDePressao';
import type { Pressao } from '../domain/RegistroPressao';

const AGORA = Date.UTC(2026, 11, 5, 12);
const DIA = 24 * 60 * 60 * 1000;

function medicao(sistolica: number, diastolica: number, diasAtras: number): Pressao {
  const instante = AGORA - diasAtras * DIA;
  return {
    id: `${sistolica}-${diasAtras}`,
    sistolica,
    diastolica,
    observacao: '',
    dataMedicao: { toMillis: () => instante, toDate: () => new Date(instante) },
  };
}

test('classifica as faixas de pressão', () => {
  const a = new AvaliacaoDePressao();
  assert.equal(a.classificar(85, 55)?.nivel, 'baixa');
  assert.equal(a.classificar(110, 70)?.nivel, 'otima');
  assert.equal(a.classificar(125, 78)?.nivel, 'normal');
  assert.equal(a.classificar(135, 82)?.nivel, 'limitrofe');
  assert.equal(a.classificar(145, 85)?.nivel, 'elevada');
  assert.equal(a.classificar(120, 95)?.nivel, 'elevada');
  assert.equal(a.classificar(165, 90)?.nivel, 'muito_elevada');
  assert.equal(a.classificar(0, 80), null);
  assert.equal(a.classificar(Number.NaN, 80), null);
});

test('toda classificação tem ícone e rótulo (não depende só da cor)', () => {
  const a = new AvaliacaoDePressao();
  for (const [s, d] of [[85, 55], [110, 70], [125, 78], [135, 82], [145, 85], [170, 105]]) {
    const c = a.classificar(s, d)!;
    assert.ok(c.icone.length > 0 && c.rotulo.length > 0);
  }
});

test('controle: sem medições suficientes não conclui', () => {
  const r = new AvaliacaoDePressao().avaliarControle([medicao(150, 95, 1), medicao(150, 95, 2)], AGORA);
  assert.equal(r.situacao, 'insuficiente');
  assert.equal(r.medias, null);
});

test('controle: média abaixo de 140/90 é controlada', () => {
  const r = new AvaliacaoDePressao().avaliarControle(
    [medicao(130, 80, 0), medicao(138, 88, 2), medicao(122, 78, 5)],
    AGORA
  );
  assert.equal(r.situacao, 'controlada');
  assert.deepEqual(r.medias, { sistolica: 130, diastolica: 82 });
});

test('controle: média elevada é não controlada', () => {
  const r = new AvaliacaoDePressao().avaliarControle(
    [medicao(150, 95, 0), medicao(145, 92, 1), medicao(160, 100, 3)],
    AGORA
  );
  assert.equal(r.situacao, 'nao_controlada');
});

test('controle: ignora medições com mais de 7 dias', () => {
  const r = new AvaliacaoDePressao().avaliarControle(
    [medicao(120, 80, 0), medicao(122, 80, 1), medicao(118, 78, 2), medicao(180, 110, 20)],
    AGORA
  );
  assert.equal(r.situacao, 'controlada');
  assert.equal(r.quantidade, 3);
});
