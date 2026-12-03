import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit,
  onSnapshot, orderBy, query, serverTimestamp, Timestamp, updateDoc,
  type DocumentData, type QueryDocumentSnapshot, type Firestore,
} from 'firebase/firestore';
import { RegistroPressao as EntidadePressao, type Pressao } from '@/domain/RegistroPressao';
import type { RegistroPressao, RepositorioDePressao, RepositorioDeRegistrosPressao } from '@/domain/portas';
import { db } from '@/firebaseConfig';

export class PressaoRepository implements RepositorioDePressao, RepositorioDeRegistrosPressao {
  constructor(private readonly banco: Firestore = db) {}

  private colecao(userId: string) {
    return collection(this.banco, 'usuarios', userId, 'registrosPressao');
  }

  private referencia(userId: string, id: string) {
    return doc(this.colecao(userId), id);
  }

  private converter(id: string, dados: DocumentData): Pressao {
    return {
      id,
      sistolica: Number(dados.sistolica),
      diastolica: Number(dados.diastolica),
      observacao: typeof dados.observacao === 'string' ? dados.observacao : '',
      dataMedicao: dados.dataMedicao instanceof Timestamp ? dados.dataMedicao : null,
    };
  }

  private converterDocumento(documento: QueryDocumentSnapshot): Pressao {
    return this.converter(documento.id, documento.data());
  }

  async inserir(userId: string, registro: EntidadePressao): Promise<string> {
    const documento = await addDoc(this.colecao(userId), {
      ...registro.paraPersistencia(),
      unidade: 'mmHg',
      dataMedicao: Timestamp.now(),
      criadoEm: serverTimestamp(),
    });
    return documento.id;
  }

  async buscarPorId(userId: string, id: string): Promise<Pressao | null> {
    const documento = await getDoc(this.referencia(userId, id));
    return documento.exists() ? this.converter(documento.id, documento.data()) : null;
  }

  async listarPorUsuario(userId: string): Promise<Pressao[]> {
    const resultado = await getDocs(query(this.colecao(userId), orderBy('dataMedicao', 'desc')));
    return resultado.docs.map(documento => this.converterDocumento(documento));
  }

  async buscarMaisRecente(userId: string): Promise<Pressao | null> {
    const resultado = await getDocs(query(this.colecao(userId), orderBy('dataMedicao', 'desc'), limit(1)));
    return resultado.docs.length ? this.converterDocumento(resultado.docs[0]) : null;
  }

  async atualizar(userId: string, id: string, registro: EntidadePressao): Promise<void> {
    await updateDoc(this.referencia(userId, id), registro.paraPersistencia());
  }

  async excluir(userId: string, id: string): Promise<void> {
    await deleteDoc(this.referencia(userId, id));
  }

  observar(userId: string, aoMudar: (registros: Pressao[]) => void, aoErrar: (erro: Error) => void): () => void {
    return onSnapshot(query(this.colecao(userId), orderBy('dataMedicao', 'desc')),
      snapshot => aoMudar(snapshot.docs.map(documento => this.converterDocumento(documento))), aoErrar);
  }

  // Mantém a semântica original: alertas usam a última medição válida.
  async buscarUltima(pacienteId: string): Promise<RegistroPressao | null> {
    const registros = await this.listarPorUsuario(pacienteId);
    const registro = registros.find(EntidadePressao.medicaoUtilizavel);
    return registro ? { id: registro.id, sistolica: registro.sistolica,
      diastolica: registro.diastolica, dataMedicao: registro.dataMedicao } : null;
  }
}
