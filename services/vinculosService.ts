
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';

import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '../firebaseConfig';

export type StatusVinculo =
  | 'pendente'
  | 'ativo'
  | 'recusado'
  | 'revogado';

export interface Vinculo {
  id?: string;
  profissionalId: string;
  pacienteId: string;
  status: StatusVinculo;
  nomePaciente?: string;
}

export interface CodigoVinculoGerado {
  codigo: string;
  expiraEm: number;
}

function usuarioAutenticado(): string {
  const uid = auth.currentUser?.uid;

  if (!uid) {
    throw new Error('Usuário não autenticado.');
  }

  return uid;
}

async function obterNomePaciente(
  pacienteId: string
): Promise<string> {
  const perfil = await getDoc(
    doc(db, 'usuarios', pacienteId)
  );

  if (
    !perfil.exists() ||
    perfil.data().perfil !== 'patient'
  ) {
    throw new Error('Perfil de paciente não encontrado.');
  }

  const nome = perfil.data().nome;

  if (typeof nome !== 'string' || !nome.trim()) {
    throw new Error('O paciente precisa ter um nome cadastrado.');
  }

  return nome.trim();
}

export async function gerarCodigoVinculo():
  Promise<CodigoVinculoGerado> {
  usuarioAutenticado();

  const callable = httpsCallable<
    Record<string, never>,
    CodigoVinculoGerado
  >(functions, 'gerarCodigoVinculo');

  const resultado = await callable({});

  return resultado.data;
}

export async function solicitarVinculoPorCodigo(
  codigo: string
): Promise<string> {
  usuarioAutenticado();

  if (!codigo.trim()) {
    throw new Error('Informe o código de vínculo.');
  }

  const callable = httpsCallable<
    { codigo: string },
    { sucesso: true; vinculoId: string }
  >(functions, 'solicitarVinculoPorCodigo');

  const resultado = await callable({
    codigo: codigo.trim().toUpperCase(),
  });

  return resultado.data.vinculoId;
}

export async function solicitarVinculo(
  pacienteId: string
): Promise<void> {
  if (!pacienteId.trim()) {
    throw new Error('Paciente inválido.');
  }

  throw new Error(
    'Utilize um convite temporário para solicitar vínculo.'
  );
}

export async function responderVinculo(
  vinculoId: string,
  aceitar: boolean
): Promise<void> {
  const pacienteId = usuarioAutenticado();

  const nomePaciente = aceitar
    ? await obterNomePaciente(pacienteId)
    : null;

  const vinculoRef = doc(db, 'vinculos', vinculoId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(vinculoRef);

    if (!snapshot.exists()) {
      throw new Error('Solicitação não encontrada.');
    }

    const vinculo = snapshot.data();

    if (vinculo.pacienteId !== pacienteId) {
      throw new Error('Você não pode responder esta solicitação.');
    }

    if (vinculo.status !== 'pendente') {
      throw new Error('Esta solicitação já foi respondida.');
    }

    transaction.update(vinculoRef, {
      status: aceitar ? 'ativo' : 'recusado',
      atualizadoEm: serverTimestamp(),
      ...(aceitar ? { nomePaciente } : {}),
    });
  });
}

export async function listarVinculosPaciente():
  Promise<Vinculo[]> {
  const pacienteId = usuarioAutenticado();

  const consulta = query(
    collection(db, 'vinculos'),
    where('pacienteId', '==', pacienteId)
  );

  const resultado = await getDocs(consulta);

  const vinculos = resultado.docs.map((item) => ({
    id: item.id,
    ...(item.data() as Omit<Vinculo, 'id'>),
  }));

  const semNome = vinculos.filter(
    (v) => v.status === 'ativo' && !v.nomePaciente
  );

  if (semNome.length > 0) {
    try {
      const nomePaciente = await obterNomePaciente(pacienteId);

      await Promise.all(
        semNome.map((v) =>
          updateDoc(doc(db, 'vinculos', v.id!), {
            nomePaciente,
          })
        )
      );

      return vinculos.map((v) =>
        v.status === 'ativo'
          ? { ...v, nomePaciente }
          : v
      );
    } catch (erro) {
      console.warn(
        'Não foi possível sincronizar nome dos vínculos:',
        erro
      );
    }
  }

  return vinculos;
}

export async function listarVinculosProfissional():
  Promise<Vinculo[]> {
  const profissionalId = usuarioAutenticado();

  const consulta = query(
    collection(db, 'vinculos'),
    where('profissionalId', '==', profissionalId)
  );

  const resultado = await getDocs(consulta);

  return resultado.docs.map((item) => ({
    id: item.id,
    ...(item.data() as Omit<Vinculo, 'id'>),
  }));
}

export async function revogarVinculo(
  vinculoId: string
): Promise<void> {
  const pacienteId = usuarioAutenticado();

  const vinculoRef = doc(db, 'vinculos', vinculoId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(vinculoRef);

    if (!snapshot.exists()) {
      throw new Error('Vínculo não encontrado.');
    }

    const vinculo = snapshot.data();

    if (vinculo.pacienteId !== pacienteId) {
      throw new Error('Você não pode revogar este vínculo.');
    }

    if (vinculo.status !== 'ativo') {
      throw new Error('Somente vínculos ativos podem ser revogados.');
    }

    transaction.update(vinculoRef, {
      status: 'revogado',
      atualizadoEm: serverTimestamp(),
    });
  });
}
