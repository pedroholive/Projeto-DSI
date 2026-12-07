import test from 'node:test';
import assert from 'node:assert/strict';
import { RegistroConsulta } from '../domain/Consulta';

test('aceita nomes com acento, ponto, hífen e apóstrofo', () => {
  for (const n of ['Dr. João Silva', 'Maria D\'Ávila', 'Ana-Clara Souza', 'José']) {
    assert.equal(RegistroConsulta.validarNomeMedico(n), null);
  }
});
test('rejeita números e símbolos', () => {
  assert.match(RegistroConsulta.validarNomeMedico('Dr. 123')!, /números/);
  assert.match(RegistroConsulta.validarNomeMedico('Dr@ João')!, /letras/);
});
test('rejeita nome curto demais e ignora vazio', () => {
  assert.ok(RegistroConsulta.validarNomeMedico('Al'));
  assert.equal(RegistroConsulta.validarNomeMedico('  '), null);
});
test('normalizar lança erro para nome inválido', () => {
  assert.throws(() => RegistroConsulta.normalizar({
    especialidade: 'Cardio', medico: 'Dr 9', data: '01/01/2030', horario: '10:00', local: 'X',
  } as any), /números/);
});
