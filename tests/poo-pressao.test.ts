import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RegistroPressao, type Pressao } from '../domain/RegistroPressao';
import type { ProvedorDeSessao, RepositorioDeRegistrosPressao } from '../domain/portas';
import { PressaoService } from '../services/PressaoCasosDeUso';

class RepositorioFalso implements RepositorioDeRegistrosPressao {
  registros = new Map<string, Pressao[]>();
  escritas = 0;
  cancelado = false;
  async inserir(uid: string, registro: RegistroPressao) {
    this.escritas++;
    const id = String(this.escritas);
    const dataMedicao = { toMillis: () => 1000, toDate: () => new Date(1000) };
    this.registros.set(uid, [{ id, ...registro.paraPersistencia(), dataMedicao }, ...await this.listarPorUsuario(uid)]);
    return id;
  }
  async listarPorUsuario(uid: string) { return this.registros.get(uid) ?? []; }
  async buscarMaisRecente(uid: string) { return (await this.listarPorUsuario(uid))[0] ?? null; }
  async buscarPorId(uid: string, id: string) { return (await this.listarPorUsuario(uid)).find(r => r.id === id) ?? null; }
  async atualizar(uid: string, id: string, registro: RegistroPressao) {
    this.escritas++;
    this.registros.set(uid, (await this.listarPorUsuario(uid)).map(r => r.id === id ? { ...r, ...registro.paraPersistencia() } : r));
  }
  async excluir(uid: string, id: string) {
    this.escritas++;
    this.registros.set(uid, (await this.listarPorUsuario(uid)).filter(r => r.id !== id));
  }
  observar(uid: string, aoMudar: (registros: Pressao[]) => void, _aoErrar: (erro: Error) => void) {
    aoMudar(this.registros.get(uid) ?? []);
    return () => { this.cancelado = true; };
  }
}

function montar(uid: string | null = 'p1') {
  const repositorio = new RepositorioFalso();
  const sessao: ProvedorDeSessao = {
    uidOpcional: () => uid,
    uidObrigatorio: () => { if (!uid) throw new Error('Usuário não autenticado.'); return uid; },
  };
  return { repositorio, servico: new PressaoService(repositorio, sessao) };
}
const dados = { sistolica: 120, diastolica: 80, observacao: '  repouso  ' };

test('RegistroPressao: valida limites, inteiros e ordem', () => {
  assert.doesNotThrow(() => new RegistroPressao(dados).validar());
  for (const d of [
    { sistolica: 49, diastolica: 30 }, { sistolica: 301, diastolica: 80 },
    { sistolica: 120, diastolica: 29 }, { sistolica: 250, diastolica: 201 },
    { sistolica: 120.5, diastolica: 80 }, { sistolica: 80, diastolica: 80 },
    { sistolica: NaN, diastolica: 80 },
  ]) assert.throws(() => new RegistroPressao(d).validar());
  assert.equal(new RegistroPressao(dados).paraPersistencia().observacao, 'repouso');
});

test('PressaoService: CRUD e preservação da data', async () => {
  const { servico } = montar();
  const id = await servico.criar(dados);
  const original = await servico.buscarPorId(id);
  assert.equal(original?.observacao, 'repouso');
  await servico.atualizar(id, { ...dados, sistolica: 130 });
  assert.equal((await servico.buscarMaisRecente())?.sistolica, 130);
  assert.equal((await servico.buscarPorId(id))?.dataMedicao, original?.dataMedicao);
  assert.equal((await servico.listar()).length, 1);
  await servico.excluir(id);
  assert.equal(await servico.buscarPorId(id), null);
});

test('PressaoService: valida antes de escrever e exige sessão', async () => {
  const { servico, repositorio } = montar();
  await assert.rejects(servico.criar({ sistolica: 80, diastolica: 90 }));
  await assert.rejects(servico.atualizar('1', { sistolica: 80, diastolica: 90 }));
  assert.equal(repositorio.escritas, 0);
  await assert.rejects(montar(null).servico.criar(dados), /autenticado/);
});

test('PressaoService: escritas restritas ao UID da sessão', async () => {
  const { servico, repositorio } = montar();
  const id = await servico.criar(dados);
  repositorio.registros.set('p2', [{ id, ...dados, dataMedicao: null }]);
  await servico.atualizar(id, { ...dados, sistolica: 140 });
  await servico.excluir(id);
  assert.equal((await repositorio.buscarPorId('p2', id))?.sistolica, 120);
});

test('PressaoService: leitura profissional filtra medições inválidas', async () => {
  const { servico, repositorio } = montar('medico');
  await repositorio.inserir('p2', new RegistroPressao(dados));
  repositorio.registros.get('p2')!.push({ id: 'invalido', ...dados, dataMedicao: null });
  assert.equal((await servico.listarPaciente('p2')).length, 1);
});

test('PressaoService: observação retorna cancelamento', async () => {
  const { servico, repositorio } = montar();
  await servico.criar(dados);
  let quantidade = 0;
  const cancelar = servico.observar(registros => { quantidade = registros.length; }, () => {});
  assert.equal(quantidade, 1);
  cancelar();
  assert.equal(repositorio.cancelado, true);
});
