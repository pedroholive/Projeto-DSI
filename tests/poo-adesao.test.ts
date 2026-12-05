import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AdesaoAoTratamento } from '../domain/AdesaoAoTratamento';
import type { DadosMedicamento, Medicamento } from '../domain/Medicamento';
import type { RepositorioDeMedicamentos } from '../domain/MedicamentoPortas';
import { MedicamentoService } from '../services/MedicamentoCasosDeUso';

const AGORA = new Date(2026, 11, 5, 21, 0); // 05/12/2026 21:00

function medicamento(extra: Partial<Medicamento> = {}): Medicamento {
  return {
    id: 'm1', userId: 'p1', nome: 'X', dosagem: '1', unidade: 'mg', forma: 'Comprimido',
    frequencia: 2, horarios: ['08:00', '20:00'], duracao: 'continuo',
    dataInicial: '01/11/2026', dataFinal: '', instrucoes: '', lembrete: true, ...extra,
  };
}

function dose(dia: number, hora: number, minuto = 0) {
  return new Date(2026, 11, dia, hora, minuto).getTime();
}

test('previstas: 2 doses por dia em 7 dias (todas já passaram às 21h)', () => {
  const previstas = new AdesaoAoTratamento(7).dosesPrevistas(medicamento(), AGORA);
  assert.equal(previstas.length, 14);
});

test('previstas: dose de hoje que ainda não chegou não conta', () => {
  const cedo = new Date(2026, 11, 5, 10, 0);
  const previstas = new AdesaoAoTratamento(7).dosesPrevistas(medicamento(), cedo);
  assert.equal(previstas.length, 13);
});

test('adesão: percentual e nível', () => {
  const a = new AdesaoAoTratamento(7);
  const todas = a.dosesPrevistas(medicamento(), AGORA);
  assert.equal(a.calcular(medicamento(), todas, AGORA).percentual, 100);
  assert.equal(a.calcular(medicamento(), todas, AGORA).nivel, 'boa');
  assert.equal(a.calcular(medicamento(), todas.slice(0, 9), AGORA).nivel, 'parcial'); // 64%
  const baixa = a.calcular(medicamento(), todas.slice(0, 5), AGORA); // 36%
  assert.equal(baixa.nivel, 'baixa');
  assert.equal(baixa.percentual, 36);
});

test('adesão: confirmações fora do plano são ignoradas', () => {
  const a = new AdesaoAoTratamento(7);
  const r = a.calcular(medicamento(), [dose(5, 8), dose(5, 8, 30)], AGORA);
  assert.equal(r.confirmadas, 1);
});

test('adesão: medicamento que começou há 2 dias só conta desde o início', () => {
  const novo = medicamento({ dataInicial: '04/12/2026' });
  const r = new AdesaoAoTratamento(7).calcular(novo, [], AGORA);
  assert.equal(r.previstas, 4); // 04/12 e 05/12, 2 doses por dia
});

test('adesão: finalizado ou sem doses não tem percentual', () => {
  const velho = medicamento({ duracao: 'periodo', dataInicial: '01/10/2026', dataFinal: '20/11/2026' });
  const r = new AdesaoAoTratamento(7).calcular(velho, [], AGORA);
  assert.equal(r.nivel, 'sem_doses');
  assert.equal(r.percentual, null);
});

test('janela inválida é recusada', () => {
  assert.throws(() => new AdesaoAoTratamento(0));
});

test('service: consolida a adesão de vários medicamentos', async () => {
  const m1 = medicamento({ id: 'm1' });
  const m2 = medicamento({ id: 'm2', horarios: ['09:00'], frequencia: 1 });
  const a = new AdesaoAoTratamento(7);
  const confirmadasPorId: Record<string, number[]> = {
    m1: a.dosesPrevistas(m1, AGORA),
    m2: [],
  };
  const repo = {
    listar: async () => [m1, m2],
    listarConfirmacoes: async (id: string) => confirmadasPorId[id],
  } as unknown as RepositorioDeMedicamentos;
  const servico = new MedicamentoService(repo, {
    uidOpcional: () => 'p1',
    uidObrigatorio: () => 'p1',
  });

  const relatorio = await servico.calcularAdesao('p1', 7, AGORA);

  assert.equal(relatorio.porMedicamento.length, 2);
  assert.equal(relatorio.geral.previstas, 21); // 14 + 7
  assert.equal(relatorio.geral.confirmadas, 14);
  assert.equal(relatorio.geral.percentual, 67);
  assert.equal(relatorio.geral.nivel, 'parcial');
});

test('service: recusa usuário diferente da sessão', async () => {
  const repo = { listar: async () => [] } as unknown as RepositorioDeMedicamentos;
  const servico = new MedicamentoService(repo, { uidOpcional: () => 'outro', uidObrigatorio: () => 'outro' });
  await assert.rejects(() => servico.calcularAdesao('p1'));
});
