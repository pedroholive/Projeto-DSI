import test from 'node:test';
import assert from 'node:assert/strict';
import { erroGlicemia, erroSistolica, erroDiastolica } from '../domain/LimitesDeMedicao';

test('glicemia absurda é rejeitada, valor plausível passa', () => {
  assert.ok(erroGlicemia('5'));
  assert.ok(erroGlicemia('999'));
  assert.equal(erroGlicemia('110'), null);
  assert.equal(erroGlicemia(''), null);
});
test('pressão absurda é rejeitada', () => {
  assert.ok(erroSistolica('400'));
  assert.ok(erroSistolica('20'));
  assert.equal(erroSistolica('120'), null);
  assert.ok(erroDiastolica('300'));
  assert.ok(erroDiastolica('130', '120'));
  assert.equal(erroDiastolica('80', '120'), null);
});
