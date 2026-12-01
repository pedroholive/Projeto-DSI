import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import { auth, db } from '@/firebaseConfig';

// Alertas enviados manualmente pelo médico ao paciente
// (coleção "alertasPaciente"). Não confundir com os alertas
// automáticos exibidos ao médico em services/alertasService.ts.

export type NivelAlertaPaciente =
  | 'informativo'
  | 'atencao'
  | 'urgente';

export interface AlertaPaciente {
  id: string;
  pacienteId: string;
  profissionalId: string;
  profissionalNome: string;
  mensagem: string;
  nivel: NivelAlertaPaciente;
  lido: boolean;
  criadoEm: number;
}

export const TAMANHO_MAXIMO_MENSAGEM = 500;

const NIVEIS: NivelAlertaPaciente[] = [
  'informativo',
  'atencao',
  'urgente',
];

function usuarioAutenticado(): string {
  const uid = auth.currentUser?.uid;

  if (!uid) {
    throw new Error('Usuário não autenticado.');
  }

  return uid;
}

// Médico: envia um alerta para um paciente vinculado.
export async function enviarAlertaPaciente(dados: {
  pacienteId: string;
  mensagem: string;
  nivel: NivelAlertaPaciente;
}): Promise<void> {
  const profissionalId = usuarioAutenticado();
  const mensagem = dados.mensagem.trim();

  if (!dados.pacienteId) {
    throw new Error('Paciente não identificado.');
  }

  if (!mensagem) {
    throw new Error('Escreva a mensagem do alerta.');
  }

  if (mensagem.length > TAMANHO_MAXIMO_MENSAGEM) {
    throw new Error(
      `A mensagem pode ter no máximo ${TAMANHO_MAXIMO_MENSAGEM} caracteres.`
    );
  }

  if (!NIVEIS.includes(dados.nivel)) {
    throw new Error('Nível de alerta inválido.');
  }

  const perfil = await getDoc(
    doc(db, 'usuarios', profissionalId)
  );

  const nome = String(perfil.data()?.nome ?? '').trim();

  await addDoc(collection(db, 'alertasPaciente'), {
    pacienteId: dados.pacienteId,
    profissionalId,
    profissionalNome: nome,
    mensagem,
    nivel: dados.nivel,
    lido: false,
    criadoEm: serverTimestamp(),
  });
}

const PRIORIDADE: Record<NivelAlertaPaciente, number> = {
  urgente: 3,
  atencao: 2,
  informativo: 1,
};

// Paciente: escuta em tempo real os alertas ainda não lidos.
// Usa apenas filtros de igualdade (não exige índice composto)
// e ordena no aparelho: mais graves primeiro, depois os mais novos.
export function observarAlertasPaciente(
  aoMudar: (alertas: AlertaPaciente[]) => void,
  aoErrar?: (erro: Error) => void
): Unsubscribe {
  const uid = usuarioAutenticado();

  const consulta = query(
    collection(db, 'alertasPaciente'),
    where('pacienteId', '==', uid),
    where('lido', '==', false)
  );

  return onSnapshot(
    consulta,
    (snapshot) => {
      const alertas = snapshot.docs
        .map((item): AlertaPaciente => {
          const d = item.data();
          const criado = d.criadoEm;

          return {
            id: item.id,
            pacienteId: String(d.pacienteId ?? ''),
            profissionalId: String(d.profissionalId ?? ''),
            profissionalNome: String(d.profissionalNome ?? ''),
            mensagem: String(d.mensagem ?? ''),
            nivel: NIVEIS.includes(d.nivel)
              ? d.nivel
              : 'informativo',
            lido: d.lido === true,
            // criadoEm é null por um instante enquanto o
            // servidor confirma o horário (escrita local).
            criadoEm:
              criado instanceof Timestamp
                ? criado.toMillis()
                : Date.now(),
          };
        })
        .sort(
          (a, b) =>
            PRIORIDADE[b.nivel] - PRIORIDADE[a.nivel] ||
            b.criadoEm - a.criadoEm
        );

      aoMudar(alertas);
    },
    (erro) => aoErrar?.(erro)
  );
}

// Paciente: marca o alerta como lido (some da home).
export async function marcarAlertaComoLido(
  alertaId: string
): Promise<void> {
  usuarioAutenticado();

  await updateDoc(doc(db, 'alertasPaciente', alertaId), {
    lido: true,
    lidoEm: serverTimestamp(),
  });
}
