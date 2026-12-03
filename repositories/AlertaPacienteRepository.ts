import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';

import {
  AlertaPaciente,
  type NovoAlertaPaciente,
} from '@/domain/AlertaPaciente';
import type { RepositorioDeAlertasPaciente } from '@/domain/portas';
import { db } from '@/firebaseConfig';

// Repositório da coleção "alertasPaciente".
export class AlertaPacienteRepository
  implements RepositorioDeAlertasPaciente
{
  private readonly banco: Firestore;

  constructor(banco: Firestore = db) {
    this.banco = banco;
  }

  async inserir(alerta: NovoAlertaPaciente): Promise<void> {
    await addDoc(collection(this.banco, 'alertasPaciente'), {
      ...alerta,
      lido: false,
      criadoEm: serverTimestamp(),
    });
  }

  // Escuta em tempo real os alertas ainda não lidos do paciente.
  // Só filtros de igualdade: não exige índice composto no Firestore.
  observarNaoLidos(
    pacienteId: string,
    aoMudar: (alertas: AlertaPaciente[]) => void,
    aoErrar?: (erro: Error) => void
  ): Unsubscribe {
    const consulta = query(
      collection(this.banco, 'alertasPaciente'),
      where('pacienteId', '==', pacienteId),
      where('lido', '==', false)
    );

    return onSnapshot(
      consulta,
      (snapshot) => {
        const alertas = snapshot.docs.map((item) => {
          const dados = item.data();
          const criado = dados.criadoEm;

          // criadoEm é null por um instante, enquanto o servidor
          // confirma o horário (escrita local).
          return AlertaPaciente.deDocumento(
            item.id,
            dados,
            criado instanceof Timestamp ? criado.toMillis() : Date.now()
          );
        });

        aoMudar(alertas);
      },
      (erro) => aoErrar?.(erro)
    );
  }

  async marcarComoLido(id: string): Promise<void> {
    await updateDoc(doc(this.banco, 'alertasPaciente', id), {
      lido: true,
      lidoEm: serverTimestamp(),
    });
  }
}
