import {
  collection,
  getDocs,
  orderBy,
  query,
  Timestamp,
  type Firestore,
} from 'firebase/firestore';

import type {
  RegistroPressao,
  RepositorioDePressao,
} from '@/domain/portas';
import { db } from '@/firebaseConfig';

// Repositório das medições de pressão (subcoleção do usuário).
export class PressaoRepository implements RepositorioDePressao {
  private readonly banco: Firestore;

  constructor(banco: Firestore = db) {
    this.banco = banco;
  }

  // Última medição válida do paciente (ou null).
  async buscarUltima(pacienteId: string): Promise<RegistroPressao | null> {
    const consulta = query(
      collection(this.banco, 'usuarios', pacienteId, 'registrosPressao'),
      orderBy('dataMedicao', 'desc')
    );

    const resultado = await getDocs(consulta);

    for (const documento of resultado.docs) {
      const dados = documento.data();

      const sistolica = Number(dados.sistolica);
      const diastolica = Number(dados.diastolica);

      const dataMedicao =
        dados.dataMedicao instanceof Timestamp ? dados.dataMedicao : null;

      if (
        Number.isFinite(sistolica) &&
        Number.isFinite(diastolica) &&
        sistolica > 0 &&
        diastolica > 0 &&
        dataMedicao
      ) {
        return { id: documento.id, sistolica, diastolica, dataMedicao };
      }
    }

    return null;
  }
}
