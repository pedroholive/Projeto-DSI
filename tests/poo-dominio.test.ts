// Testes da camada orientada a objetos (sem Firebase real: usam repositórios falsos).
// Rodar: npx tsx --test tests/poo-dominio.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AlertaPaciente } from '@/domain/AlertaPaciente';
import { ClassificadorDeGlicemia } from '@/domain/alertas/ClassificadorDeGlicemia';
import { ClassificadorDePressao } from '@/domain/alertas/ClassificadorDePressao';
import { GeradorAlertaGlicemia } from '@/domain/alertas/GeradorAlertaGlicemia';
import { GeradorAlertaPressao } from '@/domain/alertas/GeradorAlertaPressao';
import type {
  RegistroPressao,
  RepositorioDeAlertasPaciente,
  RepositorioDeGlicemia,
  RepositorioDePressao,
} from '@/domain/portas';
import { RegistroGlicemia } from '@/domain/RegistroGlicemia';
import { AlertaMedicoService } from '@/services/alertasService';
import { AlertaPacienteService } from '@/services/alertasPacienteService';
import { GlicemiaService } from '@/services/glicemiaService';

function glicemia(valor: number, contexto = 'Aleatória', data = '10/01/2026') {
  return new RegistroGlicemia({
    id: `g-${valor}`,
    userId: 'p1',
    valor,
    data,
    horario: '08:00',
    contexto,
  });
}

test('ClassificadorDeGlicemia: faixas de gravidade', () => {
  const c = new ClassificadorDeGlicemia();
  assert.equal(c.classificar(glicemia(50))?.gravidade, 'critico');
  assert.equal(c.classificar(glicemia(60))?.gravidade, 'alto');
  assert.equal(c.classificar(glicemia(100)), null);
  assert.equal(c.classificar(glicemia(260))?.gravidade, 'atencao');
  assert.equal(c.classificar(glicemia(320))?.gravidade, 'alto');
  assert.equal(c.classificar(glicemia(140, 'Jejum'))?.titulo, 'Glicemia em jejum elevada');
  assert.equal(c.classificar(glicemia(140, 'Aleatória')), null);
  assert.equal(
    c.classificar(glicemia(189, 'Após refeição'))?.titulo,
    'Glicemia após refeição elevada'
  );
  assert.equal(c.classificar(glicemia(170, 'Após refeição')), null);
});

test('ClassificadorDePressao: faixas de gravidade', () => {
  const c = new ClassificadorDePressao();
  assert.equal(c.classificar(190, 100)?.gravidade, 'critico');
  assert.equal(c.classificar(165, 95)?.gravidade, 'alto');
  assert.equal(c.classificar(145, 85)?.gravidade, 'atencao');
  assert.equal(c.classificar(85, 55)?.titulo, 'Pressão arterial baixa');
  assert.equal(c.classificar(120, 80), null);
  assert.equal(c.classificar(0, 80), null);
});

test('RegistroGlicemia: validação e instante', () => {
  assert.throws(() => glicemia(0).validar(), /valor de glicemia válido/);
  assert.throws(
    () => new RegistroGlicemia({ userId: 'u', valor: 100, data: '', horario: '08:00', contexto: 'x' }).validar(),
    /Preencha data/
  );
  assert.ok(glicemia(100).instante() > 0);
  assert.equal(glicemia(100, 'x', '31/02/2026').instante(), 0);
  assert.equal(glicemia(100, 'x', '2026-01-10').instante(), glicemia(100, 'x', '10/01/2026').instante());
  assert.equal(glicemia(100, 'Em jejum').emJejum(), true);
});

const hoje = Date.now();
const dia = 24 * 60 * 60 * 1000;
function dataBR(ms: number) {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

class GlicemiaFalso implements RepositorioDeGlicemia {
  registros: RegistroGlicemia[] = [];
  async inserir(r: RegistroGlicemia) { this.registros.push(r); }
  async listarPorUsuario(userId: string) { return this.registros.filter((r) => r.userId === userId); }
  async buscarPorId(id: string) { return this.registros.find((r) => r.id === id) ?? null; }
  async atualizar() {}
  async excluir() {}
}

class PressaoFalso implements RepositorioDePressao {
  constructor(private readonly ultima: RegistroPressao | null) {}
  async buscarUltima() { return this.ultima; }
}

const paciente = { id: 'p1', nome: 'Maria' };

test('GeradorAlertaGlicemia: usa a última medição recente e ignora antigas', async () => {
  const repo = new GlicemiaFalso();
  repo.registros.push(
    new RegistroGlicemia({ id: 'velha', userId: 'p1', valor: 400, data: dataBR(hoje - 60 * dia), horario: '08:00', contexto: 'x' }),
    new RegistroGlicemia({ id: 'nova', userId: 'p1', valor: 320, data: dataBR(hoje - 1 * dia), horario: '08:00', contexto: 'x' })
  );
  const alerta = await new GeradorAlertaGlicemia(repo).gerar(paciente, hoje);
  assert.equal(alerta?.id, 'glicemia-p1-nova');
  assert.equal(alerta?.valor, '320 mg/dL');
  assert.equal(alerta?.tipo, 'glicemia');

  const antigo = new GlicemiaFalso();
  antigo.registros.push(new RegistroGlicemia({ id: 'x', userId: 'p1', valor: 400, data: dataBR(hoje - 60 * dia), horario: '08:00', contexto: 'x' }));
  assert.equal(await new GeradorAlertaGlicemia(antigo).gerar(paciente, hoje), null);
});

test('GeradorAlertaPressao: classifica a última medição', async () => {
  const ultima: RegistroPressao = {
    id: 'pr1',
    sistolica: 190,
    diastolica: 100,
    dataMedicao: { toMillis: () => hoje - dia },
  };
  const alerta = await new GeradorAlertaPressao(new PressaoFalso(ultima)).gerar(paciente, hoje);
  assert.equal(alerta?.gravidade, 'critico');
  assert.equal(alerta?.valor, '190/100 mmHg');
  assert.equal(await new GeradorAlertaPressao(new PressaoFalso(null)).gerar(paciente, hoje), null);
});

test('AlertaMedicoService: compõe produtores e ordena por gravidade', async () => {
  const glic = new GlicemiaFalso();
  glic.registros.push(new RegistroGlicemia({ id: 'a', userId: 'p1', valor: 260, data: dataBR(hoje - dia), horario: '08:00', contexto: 'x' }));
  const pressao: RegistroPressao = { id: 'b', sistolica: 190, diastolica: 100, dataMedicao: { toMillis: () => hoje - dia } };

  const servico = new AlertaMedicoService(
    { listar: async () => [paciente] },
    [new GeradorAlertaGlicemia(glic), new GeradorAlertaPressao(new PressaoFalso(pressao))]
  );
  const lista = await servico.listar();
  assert.deepEqual(lista.map((a) => a.gravidade), ['critico', 'atencao']);

  const vazio = new AlertaMedicoService({ listar: async () => [] }, []);
  assert.deepEqual(await vazio.listar(), []);
});

test('AlertaPaciente: validação e prioridade', () => {
  assert.throws(() => AlertaPaciente.validarNovo({ pacienteId: 'p', mensagem: '  ', nivel: 'atencao' }), /Escreva a mensagem/);
  assert.throws(() => AlertaPaciente.validarNovo({ pacienteId: 'p', mensagem: 'x'.repeat(501), nivel: 'atencao' }), /no máximo 500/);
  assert.throws(() => AlertaPaciente.validarNovo({ pacienteId: 'p', mensagem: 'ok', nivel: 'x' as never }), /Nível/);
  assert.equal(AlertaPaciente.validarNovo({ pacienteId: 'p', mensagem: ' oi ', nivel: 'urgente' }).mensagem, 'oi');

  const mk = (id: string, nivel: 'informativo' | 'atencao' | 'urgente', criadoEm: number) =>
    new AlertaPaciente({ id, pacienteId: 'p', profissionalId: 'm', profissionalNome: 'M', mensagem: 'x', nivel, lido: false, criadoEm });
  const ordem = [mk('a', 'informativo', 3), mk('b', 'urgente', 1), mk('c', 'urgente', 2)].sort(AlertaPaciente.porPrioridade);
  assert.deepEqual(ordem.map((a) => a.id), ['c', 'b', 'a']);
});

test('AlertaPacienteService: valida antes do banco e grava com os dados do médico', async () => {
  const gravados: unknown[] = [];
  const repo: RepositorioDeAlertasPaciente = {
    inserir: async (a) => { gravados.push(a); },
    observarNaoLidos: () => () => {},
    marcarComoLido: async () => {},
  };
  let consultouNome = 0;
  const servico = new AlertaPacienteService(
    repo,
    { buscarNome: async () => { consultouNome++; return 'Dr. Pedro'; } },
    { uidObrigatorio: () => 'medico1', uidOpcional: () => 'medico1' }
  );

  await assert.rejects(servico.enviar({ pacienteId: 'p1', mensagem: '', nivel: 'atencao' }), /Escreva a mensagem/);
  assert.equal(consultouNome, 0); // não chegou a consultar o banco

  await servico.enviar({ pacienteId: 'p1', mensagem: ' Venha ', nivel: 'urgente' });
  assert.deepEqual(gravados[0], { pacienteId: 'p1', mensagem: 'Venha', nivel: 'urgente', profissionalId: 'medico1', profissionalNome: 'Dr. Pedro' });

  const semLogin = new AlertaPacienteService(repo, { buscarNome: async () => '' }, { uidObrigatorio: () => { throw new Error('Usuário não autenticado.'); }, uidOpcional: () => null });
  await assert.rejects(semLogin.enviar({ pacienteId: 'p1', mensagem: 'x', nivel: 'atencao' }), /não autenticado/);
});

test('GlicemiaService: validação e checagem de dono', async () => {
  const repo = new GlicemiaFalso();
  const servico = new GlicemiaService(repo);
  const dados = { userId: 'u1', valor: 110, data: '10/01/2026', horario: '08:00', contexto: 'Jejum' };

  await assert.rejects(servico.criar({ ...dados, valor: 0 }), /valor de glicemia válido/);
  await assert.rejects(servico.criar({ ...dados, userId: ' ' }), /Usuário não identificado/);
  await servico.criar(dados);
  assert.equal(repo.registros.length, 1);

  repo.registros[0] = new RegistroGlicemia({ ...dados, id: 'g1' });
  assert.equal((await servico.buscarPorId('g1', 'u1'))?.valor, 110);
  assert.equal(await servico.buscarPorId('g1', 'outro'), null);
  await assert.rejects(servico.excluir('g1', 'outro'), /permissão para excluir/);
  await assert.rejects(servico.atualizar('g1', 'outro', dados), /permissão para editar/);
  await assert.rejects(servico.excluir('nao-existe', 'u1'), /não encontrado/);
});
