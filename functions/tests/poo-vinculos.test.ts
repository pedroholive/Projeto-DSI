import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  FieldValue,
  Firestore,
  Timestamp,
} from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

import { VinculosService } from '../src/services/VinculosService';

// ---------------------------------------------------------------
// Firestore em memória, com apenas o que o VinculosService usa.
// ---------------------------------------------------------------

type Dados = Record<string, any>;

class BancoFalso {
  readonly docs = new Map<string, Dados>();

  constructor(private readonly agora: () => number) {}

  // O Firestore real troca serverTimestamp() pela hora do servidor.
  resolver(dados: Dados): Dados {
    const resultado: Dados = {};

    for (const [campo, valor] of Object.entries(dados)) {
      resultado[campo] =
        valor instanceof FieldValue
          ? Timestamp.fromMillis(this.agora())
          : valor;
    }

    return resultado;
  }

  collection(nome: string) {
    return new ColecaoFalsa(this, nome);
  }

  async runTransaction<T>(
    funcao: (transacao: TransacaoFalsa) => Promise<T>
  ): Promise<T> {
    const transacao = new TransacaoFalsa(this);
    const resultado = await funcao(transacao);

    transacao.confirmar();

    return resultado;
  }
}

class ReferenciaFalsa {
  constructor(
    readonly banco: BancoFalso,
    readonly colecao: string,
    readonly id: string
  ) {}

  get chave() {
    return `${this.colecao}/${this.id}`;
  }

  async get() {
    return instantaneo(this.banco, this.colecao, this.id);
  }
}

class ColecaoFalsa {
  private filtros: Array<[string, unknown]> = [];

  constructor(
    private readonly banco: BancoFalso,
    private readonly nome: string
  ) {}

  doc(id: string) {
    return new ReferenciaFalsa(this.banco, this.nome, id);
  }

  where(campo: string, _operador: string, valor: unknown) {
    this.filtros.push([campo, valor]);
    return this;
  }

  async get() {
    const docs = [...this.banco.docs.entries()]
      .filter(([chave]) => chave.startsWith(`${this.nome}/`))
      .map(([chave, dados]) => ({
        id: chave.slice(this.nome.length + 1),
        dados,
      }))
      .filter(({ dados }) =>
        this.filtros.every(([campo, valor]) => dados[campo] === valor)
      )
      .map(({ id }) => instantaneo(this.banco, this.nome, id));

    return { docs };
  }
}

function instantaneo(banco: BancoFalso, colecao: string, id: string) {
  const dados = banco.docs.get(`${colecao}/${id}`);

  return {
    id,
    exists: dados !== undefined,
    data: () => (dados ? { ...dados } : undefined),
  };
}

type Operacao =
  | { tipo: 'create' | 'set'; ref: ReferenciaFalsa; dados: Dados }
  | { tipo: 'update'; ref: ReferenciaFalsa; dados: Dados };

class TransacaoFalsa {
  private operacoes: Operacao[] = [];

  constructor(private readonly banco: BancoFalso) {}

  async get(ref: ReferenciaFalsa) {
    return ref.get();
  }

  create(ref: ReferenciaFalsa, dados: Dados) {
    this.operacoes.push({ tipo: 'create', ref, dados });
  }

  set(ref: ReferenciaFalsa, dados: Dados) {
    this.operacoes.push({ tipo: 'set', ref, dados });
  }

  update(ref: ReferenciaFalsa, dados: Dados) {
    this.operacoes.push({ tipo: 'update', ref, dados });
  }

  // As escritas só valem se a transação terminar sem erro.
  confirmar() {
    for (const op of this.operacoes) {
      const existe = this.banco.docs.has(op.ref.chave);

      if (op.tipo === 'create' && existe) {
        throw new Error(`Documento já existe: ${op.ref.chave}`);
      }

      if (op.tipo === 'update' && !existe) {
        throw new Error(`Documento não existe: ${op.ref.chave}`);
      }
    }

    for (const op of this.operacoes) {
      const novos = this.banco.resolver(op.dados);

      if (op.tipo === 'update') {
        this.banco.docs.set(op.ref.chave, {
          ...this.banco.docs.get(op.ref.chave),
          ...novos,
        });
      } else {
        this.banco.docs.set(op.ref.chave, novos);
      }
    }
  }
}

// ---------------------------------------------------------------
// Cenário de teste
// ---------------------------------------------------------------

const INICIO = Date.UTC(2026, 11, 5, 12, 0, 0);
const MINUTO = 60 * 1000;

function criarCenario(codigos: string[] = ['A1B2C3D4E5F6', '0123456789AB']) {
  let agora = INICIO;
  let proximo = 0;

  const banco = new BancoFalso(() => agora);

  const servico = new VinculosService(
    banco as unknown as Firestore,
    () => agora,
    () => codigos[proximo++]
  );

  banco.docs.set('usuarios/pac1', { perfil: 'patient', nome: 'Ana' });
  banco.docs.set('usuarios/med1', {
    perfil: 'professional',
    especialidade: 'Médico',
    verificado: true,
  });

  return {
    banco,
    servico,
    avancar: (ms: number) => {
      agora += ms;
    },
  };
}

async function esperaErro(promessa: Promise<unknown>, codigo: string) {
  await assert.rejects(promessa, (erro: unknown) => {
    assert.ok(erro instanceof HttpsError, 'esperava um HttpsError');
    assert.equal(erro.code, codigo);
    return true;
  });
}

// Teste 1.
test('Gera código de 10 minutos e guarda apenas o hash', async () => {
  const { banco, servico } = criarCenario();

  const resultado = await servico.gerarCodigoVinculo('pac1');

  assert.equal(resultado.codigo, 'A1B2C3D4E5F6');
  assert.equal(resultado.expiraEm, INICIO + 10 * MINUTO);

  const chaves = [...banco.docs.keys()].filter((k) =>
    k.startsWith('codigosVinculo/')
  );

  assert.equal(chaves.length, 1);
  assert.ok(!chaves[0].includes(resultado.codigo));
  assert.equal(banco.docs.get(chaves[0])?.utilizado, false);
  assert.equal(banco.docs.get(chaves[0])?.pacienteId, 'pac1');
});

// Teste 2.
test('Somente pacientes geram código', async () => {
  const { servico } = criarCenario();

  await esperaErro(servico.gerarCodigoVinculo('med1'), 'permission-denied');
  await esperaErro(servico.gerarCodigoVinculo('inexistente'), 'permission-denied');
});

// Teste 3.
test('Exige 1 minuto entre códigos e invalida o código anterior', async () => {
  // O segundo código é consumido pela tentativa recusada.
  const { banco, servico, avancar } = criarCenario([
    'A1B2C3D4E5F6',
    'AAAAAAAAAAAA',
    '0123456789AB',
  ]);

  await servico.gerarCodigoVinculo('pac1');

  avancar(59 * 1000);
  await esperaErro(servico.gerarCodigoVinculo('pac1'), 'resource-exhausted');

  avancar(2 * 1000);
  const segundo = await servico.gerarCodigoVinculo('pac1');

  assert.equal(segundo.codigo, '0123456789AB');

  const codigos = [...banco.docs.entries()].filter(([k]) =>
    k.startsWith('codigosVinculo/')
  );

  assert.equal(codigos.length, 2);
  assert.equal(
    codigos.filter(([, d]) => d.utilizado === true).length,
    1
  );
});

// Teste 4.
test('Rejeita código malformado e profissional não autorizado', async () => {
  const { banco, servico } = criarCenario();

  await servico.gerarCodigoVinculo('pac1');

  await esperaErro(servico.solicitarVinculoPorCodigo('med1', 123), 'invalid-argument');
  await esperaErro(servico.solicitarVinculoPorCodigo('med1', 'curto'), 'invalid-argument');

  banco.docs.set('usuarios/med2', {
    perfil: 'professional',
    especialidade: 'Médico',
    verificado: false,
  });

  await esperaErro(
    servico.solicitarVinculoPorCodigo('med2', 'A1B2C3D4E5F6'),
    'permission-denied'
  );

  await esperaErro(
    servico.solicitarVinculoPorCodigo('pac1', 'A1B2C3D4E5F6'),
    'permission-denied'
  );
});

// Teste 5.
test('Cria vínculo pendente e não permite reutilizar o código', async () => {
  const { banco, servico } = criarCenario();

  await servico.gerarCodigoVinculo('pac1');

  // Aceita letras minúsculas.
  const resultado = await servico.solicitarVinculoPorCodigo(
    'med1',
    'a1b2c3d4e5f6'
  );

  assert.deepEqual(resultado, { sucesso: true, vinculoId: 'med1_pac1' });
  assert.equal(banco.docs.get('vinculos/med1_pac1')?.status, 'pendente');

  await esperaErro(
    servico.solicitarVinculoPorCodigo('med1', 'A1B2C3D4E5F6'),
    'failed-precondition'
  );
});

// Teste 6.
test('Código expira depois de 10 minutos', async () => {
  const { banco, servico, avancar } = criarCenario();

  await servico.gerarCodigoVinculo('pac1');

  avancar(10 * MINUTO);

  await esperaErro(
    servico.solicitarVinculoPorCodigo('med1', 'A1B2C3D4E5F6'),
    'failed-precondition'
  );

  assert.equal(banco.docs.has('vinculos/med1_pac1'), false);
});

// Teste 7.
test('Limita a 5 tentativas por janela de 10 minutos', async () => {
  const { servico, avancar } = criarCenario();

  for (let i = 0; i < 5; i++) {
    await esperaErro(
      servico.solicitarVinculoPorCodigo('med1', 'FFFFFFFFFFFF'),
      'not-found'
    );
  }

  await esperaErro(
    servico.solicitarVinculoPorCodigo('med1', 'FFFFFFFFFFFF'),
    'resource-exhausted'
  );

  avancar(10 * MINUTO);

  await esperaErro(
    servico.solicitarVinculoPorCodigo('med1', 'FFFFFFFFFFFF'),
    'not-found'
  );
});

// Teste 8.
test('Lista somente pacientes com vínculo ativo', async () => {
  const { banco, servico } = criarCenario();

  banco.docs.set('usuarios/pac2', { perfil: 'patient', nome: '  ' });
  banco.docs.set('usuarios/pac3', { perfil: 'patient', nome: 'Carlos' });

  banco.docs.set('vinculos/med1_pac1', {
    profissionalId: 'med1',
    pacienteId: 'pac1',
    status: 'ativo',
  });
  banco.docs.set('vinculos/med1_pac2', {
    profissionalId: 'med1',
    pacienteId: 'pac2',
    status: 'ativo',
  });
  banco.docs.set('vinculos/med1_pac3', {
    profissionalId: 'med1',
    pacienteId: 'pac3',
    status: 'pendente',
  });
  banco.docs.set('vinculos/outro_pac1', {
    profissionalId: 'outro',
    pacienteId: 'pac1',
    status: 'ativo',
  });

  const resultado = await servico.listarPacientesVinculados('med1');

  assert.deepEqual(
    resultado.pacientes.sort((a, b) => a.id.localeCompare(b.id)),
    [
      { id: 'pac1', nome: 'Ana' },
      { id: 'pac2', nome: 'Paciente sem nome' },
    ]
  );

  await esperaErro(servico.listarPacientesVinculados('pac1'), 'permission-denied');
});