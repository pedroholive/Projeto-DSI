// Regras de "alertasPaciente" (alerta enviado pelo médico ao paciente).
// Rodar com o emulador: firebase emulators:exec --only firestore "node --test tests/firestore-alertas-paciente.rules.test.cjs"
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} = require('@firebase/rules-unit-testing');

const {
  doc,
  setDoc,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp,
} = require('firebase/firestore');

const regras = fs.readFileSync(
  path.join(__dirname, '..', 'firestore.rules'),
  'utf8'
);

const PACIENTE = 'paciente-alerta';
const OUTRO_PACIENTE = 'outro-paciente-alerta';
const MEDICO = 'medico-alerta';
const MEDICO_SEM_VINCULO = 'medico-sem-vinculo';

function alertaValido(extra = {}) {
  return {
    pacienteId: PACIENTE,
    profissionalId: MEDICO,
    profissionalNome: 'Médico Verificado',
    mensagem: 'Entre em contato para avaliarmos sua pressão.',
    nivel: 'atencao',
    lido: false,
    criadoEm: serverTimestamp(),
    ...extra,
  };
}

test('Regras de alertasPaciente', async (t) => {
  const ambiente = await initializeTestEnvironment({
    projectId: 'demo-healthsync',
    firestore: { host: '127.0.0.1', port: 8080, rules: regras },
  });

  const banco = (uid) => ambiente.authenticatedContext(uid).firestore();

  async function preparar() {
    await ambiente.clearFirestore();

    await ambiente.withSecurityRulesDisabled(async (contexto) => {
      const db = contexto.firestore();

      const medico = (nome) => ({
        nome,
        email: 'm@teste.com',
        perfil: 'professional',
        especialidade: 'Médico',
        crm: '123456-PE',
        verificado: true,
      });

      const paciente = (nome) => ({
        nome,
        email: 'p@teste.com',
        perfil: 'patient',
        verificado: false,
      });

      await setDoc(doc(db, 'usuarios', MEDICO), medico('Médico Verificado'));
      await setDoc(doc(db, 'usuarios', MEDICO_SEM_VINCULO), medico('Sem Vínculo'));
      await setDoc(doc(db, 'usuarios', PACIENTE), paciente('Paciente'));
      await setDoc(doc(db, 'usuarios', OUTRO_PACIENTE), paciente('Outro'));

      await setDoc(doc(db, 'vinculos', `${MEDICO}_${PACIENTE}`), {
        profissionalId: MEDICO,
        pacienteId: PACIENTE,
        status: 'ativo',
      });

      await setDoc(doc(db, 'alertasPaciente', 'a1'), {
        pacienteId: PACIENTE,
        profissionalId: MEDICO,
        profissionalNome: 'Médico Verificado',
        mensagem: 'Alerta existente',
        nivel: 'urgente',
        lido: false,
        criadoEm: new Date(),
      });
    });
  }

  const col = (db) => collection(db, 'alertasPaciente');

  await t.test('médico vinculado cria alerta válido', async () => {
    await preparar();
    await assertSucceeds(addDoc(col(banco(MEDICO)), alertaValido()));
  });

  await t.test('médico sem vínculo ativo não cria', async () => {
    await preparar();
    await assertFails(
      addDoc(
        col(banco(MEDICO_SEM_VINCULO)),
        alertaValido({ profissionalId: MEDICO_SEM_VINCULO })
      )
    );
  });

  await t.test('paciente não cria alerta', async () => {
    await preparar();
    await assertFails(
      addDoc(col(banco(PACIENTE)), alertaValido({ profissionalId: PACIENTE }))
    );
  });

  await t.test('não aceita se passar por outro médico', async () => {
    await preparar();
    await assertFails(
      addDoc(col(banco(MEDICO)), alertaValido({ profissionalId: MEDICO_SEM_VINCULO }))
    );
  });

  await t.test('não aceita nome de médico diferente do perfil', async () => {
    await preparar();
    await assertFails(
      addDoc(col(banco(MEDICO)), alertaValido({ profissionalNome: 'Outro Nome' }))
    );
  });

  await t.test('rejeita mensagem vazia, longa, nível inválido, lido=true e campo extra', async () => {
    await preparar();
    const db = banco(MEDICO);
    await assertFails(addDoc(col(db), alertaValido({ mensagem: '' })));
    await assertFails(addDoc(col(db), alertaValido({ mensagem: 'x'.repeat(501) })));
    await assertFails(addDoc(col(db), alertaValido({ nivel: 'gravissimo' })));
    await assertFails(addDoc(col(db), alertaValido({ lido: true })));
    await assertFails(addDoc(col(db), alertaValido({ extra: 'x' })));
    await assertFails(addDoc(col(db), alertaValido({ criadoEm: new Date(2000, 1, 1) })));
  });

  await t.test('paciente lê só os seus alertas', async () => {
    await preparar();

    await assertSucceeds(getDoc(doc(banco(PACIENTE), 'alertasPaciente', 'a1')));
    await assertFails(getDoc(doc(banco(OUTRO_PACIENTE), 'alertasPaciente', 'a1')));

    await assertSucceeds(
      getDocs(
        query(
          col(banco(PACIENTE)),
          where('pacienteId', '==', PACIENTE),
          where('lido', '==', false)
        )
      )
    );

    // consulta sem filtro por paciente é negada
    await assertFails(getDocs(col(banco(OUTRO_PACIENTE))));
  });

  await t.test('paciente marca como lido; mais nada', async () => {
    await preparar();
    const ref = (uid) => doc(banco(uid), 'alertasPaciente', 'a1');

    await assertFails(updateDoc(ref(OUTRO_PACIENTE), { lido: true, lidoEm: serverTimestamp() }));
    await assertFails(updateDoc(ref(MEDICO), { lido: true, lidoEm: serverTimestamp() }));
    await assertFails(updateDoc(ref(PACIENTE), { mensagem: 'alterada' }));
    await assertFails(updateDoc(ref(PACIENTE), { lido: true, nivel: 'informativo', lidoEm: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref(PACIENTE), { lido: true, lidoEm: serverTimestamp() }));
  });

  await t.test('ninguém apaga alerta', async () => {
    await preparar();
    await assertFails(deleteDoc(doc(banco(PACIENTE), 'alertasPaciente', 'a1')));
    await assertFails(deleteDoc(doc(banco(MEDICO), 'alertasPaciente', 'a1')));
  });

  await ambiente.cleanup();
});
