import {
  collection,
  getDocs,
  query,
  where,
  type Firestore,
} from 'firebase/firestore';

import type { PacienteVinculado } from '@/domain/PacienteVinculado';
import type { RepositorioDeVinculos } from '@/domain/portas';
import { db } from '@/firebaseConfig';

// Repositório dos vínculos médico–paciente.
export class VinculoRepository implements RepositorioDeVinculos {
  private readonly banco: Firestore;

  constructor(banco: Firestore = db) {
    this.banco = banco;
  }

  async listarPacientesAtivos(
    profissionalId: string
  ): Promise<PacienteVinculado[]> {
    const consulta = query(
      collection(this.banco, 'vinculos'),
      where('profissionalId', '==', profissionalId),
      where('status', '==', 'ativo')
    );

    const resultado = await getDocs(consulta);

    return resultado.docs.map((documento) => {
      const dados = documento.data();

      return {
        id: dados.pacienteId as string,
        nome:
          typeof dados.nomePaciente === 'string' && dados.nomePaciente.trim()
            ? dados.nomePaciente
            : 'Paciente vinculado',
      };
    });
  }
}
