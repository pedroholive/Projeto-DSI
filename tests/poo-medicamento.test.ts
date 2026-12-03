import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RegistroMedicamento, type DadosMedicamento, type Medicamento } from '../domain/Medicamento';
import { RegistroDose } from '../domain/DoseMedicamento';
import type { RepositorioDeMedicamentos } from '../domain/MedicamentoPortas';
import { MedicamentoService } from '../services/MedicamentoCasosDeUso';

const dados: DadosMedicamento = {
  nome: ' Teste ', dosagem: '500', unidade: 'mg', forma: 'Comprimido',
  frequencia: 1, horarios: ['08:00'], duracao: 'continuo',
  dataInicial: '01/01/2020', dataFinal: '01/01/2021', instrucoes: ' ', lembrete: true,
};
function ambiente() {
  let uid: string | null = 'p1';
  const registros = new Map<string, Medicamento>();
  const confirmadas = new Set<string>();
  let escritas = 0;
  const repo: RepositorioDeMedicamentos = {
    gerarId: () => 'm1',
    inserir: async (userId, id, d) => { registros.set(id, { ...d, id, userId }); escritas++; },
    listar: async userId => [...registros.values()].filter(m => m.userId === userId),
    buscar: async (id, userId) => { const m = registros.get(id); return m?.userId === userId ? m : null; },
    buscarDono: async id => registros.get(id)?.userId ?? null,
    atualizar: async (id, d) => { registros.set(id, { ...registros.get(id)!, ...d }); escritas++; },
    excluir: async (id, verificar) => { verificar(); registros.delete(id); escritas++; },
    listarDoses: async () => [],
    listarConfirmacoes: async (_id, inicio, fim) => {
      assert.equal(inicio.getHours(), 0); assert.equal(fim.getHours(), 0);
      assert.ok(fim > inicio); return [inicio.getTime()];
    },
    listarHistorico: async (_id, cursor, tamanho) => ({ doses: [], cursor, temMais: tamanho === 0 }),
    confirmarDose: async (id, userId, dose) => {
      const atual = registros.get(id);
      if (!atual || atual.userId !== userId) throw new Error('Não autorizado');
      dose.validarPlano(atual);
      const chave = `${id}/${dose.id}`;
      if (!confirmadas.has(chave)) { confirmadas.add(chave); escritas++; }
    },
  };
  const servico = new MedicamentoService(repo, {
    uidOpcional: () => uid,
    uidObrigatorio: () => { if (!uid) throw new Error('Não autenticado'); return uid; },
  });
  return { servico, registros, confirmadas, setUid: (v: string | null) => { uid = v; }, escritas: () => escritas };
}

test('RegistroMedicamento: valida e normaliza os dados', () => {
  const normal = new RegistroMedicamento(dados).paraPersistencia();
  assert.equal(normal.nome, 'Teste'); assert.equal(normal.dataFinal, '');
  assert.equal(normal.lembreteMinutos, 10);
  assert.throws(() => new RegistroMedicamento({ ...dados, dosagem: '0' }).paraPersistencia());
  assert.throws(() => new RegistroMedicamento({ ...dados, frequencia: 2, horarios: ['08:00', '08:00'] }).paraPersistencia());
  assert.throws(() => new RegistroMedicamento({ ...dados, duracao: 'periodo', dataFinal: '01/01/2019' }).paraPersistencia());
});

test('RegistroMedicamento: leitura compatível com registros antigos', () => {
  const m = RegistroMedicamento.deDocumento('m1', { ...dados, userId: 'p1', horarios: ['12:00', '08:00', '08:00'] });
  assert.deepEqual(m.horarios, ['08:00', '12:00']); assert.equal(m.frequencia, 2);
  assert.equal(m.lembreteMinutos, 10);
  assert.throws(() => RegistroMedicamento.deDocumento('m1', { ...dados, userId: 'p1', dataInicial: 'invalida' }));
});

test('MedicamentoService: CRUD e compatibilidade de identificador', async () => {
  const { servico } = ambiente();
  const id = servico.gerarIdMedicamento();
  await servico.criarMedicamento('p1', dados, id);
  assert.equal((await servico.listarMedicamentos('p1')).length, 1);
  await servico.atualizarMedicamento(id, 'p1', { ...dados, nome: 'Novo' });
  assert.equal((await servico.buscarMedicamentoPorId(id, 'p1'))?.nome, 'Novo');
  await servico.excluirMedicamento(id, 'p1');
  assert.equal(await servico.buscarMedicamentoPorId(id, 'p1'), null);
});

test('MedicamentoService: autenticação, propriedade e validação antes da escrita', async () => {
  const a = ambiente();
  await assert.rejects(a.servico.criarMedicamento('p1', { ...dados, nome: '' }, 'm1'));
  assert.equal(a.escritas(), 0);
  await a.servico.criarMedicamento('p1', dados, 'm1');
  a.setUid('p2');
  await assert.rejects(a.servico.atualizarMedicamento('m1', 'p2', dados), /permissão/);
  await assert.rejects(a.servico.excluirMedicamento('m1', 'p2'), /permissão/);
  await assert.rejects(a.servico.listarMedicamentos('p1'), /autorizado/);
  a.setUid(null);
  await assert.rejects(a.servico.listarMedicamentos('p1'), /autorizado/);
  assert.equal(a.escritas(), 1);
});

test('RegistroDose: rejeita datas inválidas, futuras e horários fora do plano', () => {
  assert.throws(() => new RegistroDose(new Date(NaN)).validarHorario());
  assert.throws(() => new RegistroDose(new Date(Date.now() + 86400000)).validarHorario());
  const dose = new RegistroDose(new Date(2021, 0, 1, 8));
  assert.throws(() => dose.validarPlano({ ...dados, userId: 'p1', horarios: ['09:00'] }));
  dose.validarPlano({ ...dados, userId: 'p1' });
  assert.equal(dose.id, `dose_${dose.previsto.getTime()}`);
});

test('MedicamentoService: confirma dose usando o plano atual e mantém idempotência no repositório falso', async () => {
  const a = ambiente();
  await a.servico.criarMedicamento('p1', dados, 'm1');
  const m = (await a.servico.buscarMedicamentoPorId('m1', 'p1'))!;
  const previsto = new Date(2021, 0, 1, 8);
  await a.servico.confirmarDose(m, previsto);
  await a.servico.confirmarDose(m, previsto);
  assert.equal(a.confirmadas.size, 1);
  await a.servico.atualizarMedicamento('m1', 'p1', { ...dados, horarios: ['09:00'] });
  await assert.rejects(a.servico.confirmarDose(m, new Date(2021, 0, 2, 8)), /plano foi alterado/);
  await assert.rejects(a.servico.confirmarDose(m, new Date(Date.now() + 86400000)), /ainda não chegou/);
});

test('MedicamentoService: histórico e confirmações diárias', async () => {
  const { servico } = ambiente();
  await servico.criarMedicamento('p1', dados, 'm1');
  const m = (await servico.buscarMedicamentoPorId('m1', 'p1'))!;
  assert.deepEqual(await servico.listarDoses('m1', 'p1'), []);
  assert.deepEqual(await servico.listarDoses('ausente', 'p1'), []);
  assert.equal((await servico.listarConfirmacoesDoDia(m, new Date(2021, 0, 1, 12))).length, 1);
  assert.deepEqual(await servico.listarHistoricoDoses(m, null), { doses: [], cursor: null, temMais: false });
  await assert.rejects(servico.listarHistoricoDoses({ ...m, id: 'ausente' }, null));
});
