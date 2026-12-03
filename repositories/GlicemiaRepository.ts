import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';

import type { RepositorioDeGlicemia } from '@/domain/portas';
import { RegistroGlicemia, type Glicemia } from '@/domain/RegistroGlicemia';
import { db } from '@/firebaseConfig';

// Repositório: único lugar que conhece a coleção "glicemias" do Firestore.
// Quem usa recebe e entrega objetos RegistroGlicemia.
export class GlicemiaRepository implements RepositorioDeGlicemia {
  private readonly banco: Firestore;

  constructor(banco: Firestore = db) {
    this.banco = banco;
  }

  async inserir(registro: RegistroGlicemia): Promise<void> {
    await addDoc(collection(this.banco, 'glicemias'), {
      ...registro.paraPersistencia(),
      createdAt: serverTimestamp(),
    });
  }

  async listarPorUsuario(userId: string): Promise<RegistroGlicemia[]> {
    const consulta = query(
      collection(this.banco, 'glicemias'),
      where('userId', '==', userId)
    );

    const resultado = await getDocs(consulta);

    return resultado.docs.map((documento) =>
      RegistroGlicemia.deDocumento(
        documento.id,
        documento.data() as Omit<Glicemia, 'id'>
      )
    );
  }

  async buscarPorId(id: string): Promise<RegistroGlicemia | null> {
    const resultado = await getDoc(doc(this.banco, 'glicemias', id));

    if (!resultado.exists()) {
      return null;
    }

    return RegistroGlicemia.deDocumento(
      resultado.id,
      resultado.data() as Omit<Glicemia, 'id'>
    );
  }

  async atualizar(id: string, registro: RegistroGlicemia): Promise<void> {
    const { valor, data, horario, contexto, observacao } =
      registro.paraPersistencia();

    await updateDoc(doc(this.banco, 'glicemias', id), {
      valor,
      data,
      horario,
      contexto,
      observacao,
      updatedAt: serverTimestamp(),
    });
  }

  async excluir(id: string): Promise<void> {
    await deleteDoc(doc(this.banco, 'glicemias', id));
  }
}
