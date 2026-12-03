import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RegistroConsulta, type Consulta, type DadosEdicaoConsulta, type CoordenadasConsulta } from '../domain/Consulta';
import type { RepositorioDeConsultas, ContextoConsultaMedica } from '../domain/ConsultaPortas';
import type { ProvedorDeSessao } from '../domain/portas';
import { ConsultaService } from '../services/ConsultaCasosDeUso';

class RepositorioFalso implements RepositorioDeConsultas {
  registros = new Map<string, Consulta>();
  escritas = 0;
  cancelouObservacao = false;
  async inserir(dados: Consulta) {
    const id = String(++this.escritas);
    this.registros.set(id, { ...dados, id });
  }
  async buscarPorId(id: string) { return this.registros.get(id) ?? null; }
  async listarPaciente(uid: string) { return [...this.registros.values()].filter(c => c.userId === uid); }
  async listarMedico(uid: string) { return [...this.registros.values()].filter(c => c.medicoId === uid && c.origem === 'medico'); }
  async atualizarPessoal(id: string, dados: DadosEdicaoConsulta, coordenadas: CoordenadasConsulta | null) {
    this.escritas++;
    const original = this.registros.get(id)!;
    const novo = { ...original, ...dados };
    delete novo.latitude;
    delete novo.longitude;
    this.registros.set(id, { ...novo, ...(coordenadas ?? {}) });
  }
  async excluir(id: string) { this.escritas++; this.registros.delete(id); }
  async responder(id: string, resposta: 'confirmada' | 'recusada', validar: (consulta: Consulta) => void) {
    const c = this.registros.get(id);
    if (!c) throw new Error('Consulta não encontrada.');
    validar(c);
    this.escritas++;
    this.registros.set(id, { ...c, status: resposta });
  }
  async cancelar(id: string) {
    this.escritas++;
    this.registros.set(id, { ...this.registros.get(id)!, status: 'cancelada' });
  }
  async reagendar(id: string, data: string, horario: string) {
    this.escritas++;
    this.registros.set(id, { ...this.registros.get(id)!, data, horario, status: 'aguardando_confirmacao' });
  }
  observarPaciente(uid: string, callback: (consultas: Consulta[]) => void) {
    callback([...this.registros.values()].filter(c => c.userId === uid));
    return () => { this.cancelouObservacao = true; };
  }
  observarMedico(uid: string, callback: (consultas: Consulta[]) => void) {
    callback([...this.registros.values()].filter(c => c.medicoId === uid));
    return () => { this.cancelouObservacao = true; };
  }
}

const dados = { especialidade: ' Cardiologia ', medico: ' Dr. Teste ', data: '20/12/2026', horario: '10:00', local: ' Recife ', observacao: ' teste ' };
const dadosMedico = { ...dados, pacienteId: 'p1' };

function montar(uidInicial: string | null = 'p1') {
  const repositorio = new RepositorioFalso();
  let uid = uidInicial;
  let vinculoAtivo = true;
  let verificado = true;
  let buscas = 0;
  let coordenadas: CoordenadasConsulta | null = { latitude: -8.05, longitude: -34.9 };
  const sessao: ProvedorDeSessao = {
    uidOpcional: () => uid,
    uidObrigatorio: () => { if (!uid) throw new Error('Usuário não autenticado.'); return uid; },
  };
  const contexto: ContextoConsultaMedica = {
    possuiVinculoAtivo: async () => vinculoAtivo,
    buscarPerfil: async () => ({ nome: 'Dra. Teste', perfil: 'professional', especialidade: 'Médico', verificado }),
    buscarNomesPacientes: async () => new Map([['p1', 'Paciente Teste']]),
  };
  const servico = new ConsultaService(repositorio, sessao, contexto, { buscar: async () => { buscas++; return coordenadas; } });
  return { repositorio, servico, mudarUid: (valor: string | null) => { uid = valor; }, mudarVinculo: (valor: boolean) => { vinculoAtivo = valor; }, mudarVerificacao: (valor: boolean) => { verificado = valor; }, mudarCoordenadas: (valor: CoordenadasConsulta | null) => { coordenadas = valor; }, buscas: () => buscas };
}

test('RegistroConsulta: normaliza campos e preserva os contratos de propriedade', () => {
  assert.equal(RegistroConsulta.normalizar(dados).local, 'Recife');
  const registro = new RegistroConsulta({ ...dados, userId: 'p1' });
  assert.doesNotThrow(() => registro.garantirPessoal('p1', 'editar'));
  assert.throws(() => registro.garantirPessoal('p2', 'excluir'), /permissão/);
});

test('ConsultaService: CRUD pessoal, normalização e autorização', async () => {
  const { servico, repositorio, mudarUid } = montar();
  await servico.criar({ ...dados, userId: 'p1' });
  const consulta = await servico.buscarPorId('1', 'p1');
  assert.equal(consulta?.status, 'registro_pessoal');
  assert.equal(consulta?.local, 'Recife');
  assert.equal((await servico.listar('p1')).length, 1);
  assert.equal(await servico.buscarPorId('1', 'p2'), null);
  mudarUid('p2');
  await assert.rejects(servico.atualizar('1', 'p1', dados), /autorizado/);
  await assert.rejects(servico.excluir('1', 'p2'), /permissão/);
  assert.equal(repositorio.escritas, 1);
  mudarUid('p1');
  await servico.atualizar('1', 'p1', { ...dados, local: ' Olinda ' });
  assert.equal((await servico.buscarPorId('1', 'p1'))?.local, 'Olinda');
  await servico.excluir('1', 'p1');
  assert.equal(await servico.buscarPorId('1', 'p1'), null);
});

test('ConsultaService: agendamento exige vínculo, médico verificado e campos válidos', async () => {
  const m = montar('m1');
  m.mudarVinculo(false);
  await assert.rejects(m.servico.criarMedica(dadosMedico), /vínculo ativo/);
  m.mudarVinculo(true); m.mudarVerificacao(false);
  await assert.rejects(m.servico.criarMedica(dadosMedico), /não verificada/);
  m.mudarVerificacao(true);
  await assert.rejects(m.servico.criarMedica({ ...dadosMedico, local: ' ' }), /obrigatórios/);
  assert.equal(m.repositorio.escritas, 0);
  await m.servico.criarMedica(dadosMedico);
  const c = (await m.servico.listarMedico('m1'))[0];
  assert.equal(c.status, 'aguardando_confirmacao');
  assert.equal(c.pacienteId, 'p1'); assert.equal(c.medicoId, 'm1');
  assert.equal(c.medico, 'Dra. Teste');
});

test('ConsultaService: paciente pode responder apenas a própria consulta pendente', async () => {
  const m = montar('m1');
  await m.servico.criarMedica(dadosMedico);
  m.mudarUid('p2');
  await assert.rejects(m.servico.responder('1', 'confirmada'), /permissão/);
  m.mudarUid('p1');
  await assert.rejects(m.servico.excluir('1', 'p1'), /médico/);
  await assert.rejects(m.servico.atualizar('1', 'p1', dados), /médico/);
  await m.servico.responder('1', 'confirmada');
  await assert.rejects(m.servico.responder('1', 'recusada'), /já foi respondida/);
  assert.equal((await m.repositorio.buscarPorId('1'))?.status, 'confirmada');
});

test('ConsultaService: coordenadas fornecidas, preservação, busca e remoção', async () => {
  const m = montar();
  await assert.rejects(m.servico.criar({ ...dados, userId: 'p1', latitude: 0, longitude: 0 }), /inválidas/);
  await m.servico.criar({ ...dados, userId: 'p1', latitude: -8, longitude: -35 });
  assert.equal(m.buscas(), 0);
  await m.servico.atualizar('1', 'p1', dados);
  assert.equal((await m.repositorio.buscarPorId('1'))?.latitude, -8);
  assert.equal(m.buscas(), 0);
  m.mudarCoordenadas(null);
  await m.servico.atualizar('1', 'p1', { ...dados, local: 'Novo endereço' });
  assert.equal(m.buscas(), 1);
  assert.equal((await m.repositorio.buscarPorId('1'))?.latitude, undefined);
});

test('ConsultaService: cancelamento, reagendamento e exclusão médica', async () => {
  const m = montar('m1');
  await m.servico.criarMedica(dadosMedico);
  await m.servico.cancelarMedico('1');
  assert.equal((await m.repositorio.buscarPorId('1'))?.status, 'cancelada');
  await m.servico.reagendarMedico('1', '21/12/2026', '11:00');
  assert.equal((await m.repositorio.buscarPorId('1'))?.status, 'aguardando_confirmacao');
  assert.equal((await m.repositorio.buscarPorId('1'))?.horario, '11:00');
  await m.servico.excluirMedico('1');
  assert.equal(await m.repositorio.buscarPorId('1'), null);
});

test('ConsultaService: observação médica acrescenta nome e permite cancelar', async () => {
  const m = montar('m1');
  await m.servico.criarMedica(dadosMedico);
  let nome: string | undefined;
  const cancelar = m.servico.acompanharMedico(consultas => { nome = consultas[0]?.pacienteNome; });
  await Promise.resolve();
  assert.equal(nome, 'Paciente Teste');
  cancelar();
  assert.equal(m.repositorio.cancelouObservacao, true);
});
