import {
  addDoc, collection, deleteDoc, deleteField, doc, getDoc, getDocs,
  onSnapshot, query, runTransaction, serverTimestamp, updateDoc, where,
  type QueryDocumentSnapshot, type DocumentData,
} from 'firebase/firestore';
import { db } from '@/firebaseConfig';
import type { Consulta, CoordenadasConsulta, DadosEdicaoConsulta } from '@/domain/Consulta';
import type { RepositorioDeConsultas, ContextoConsultaMedica, PerfilConsultaMedica } from '@/domain/ConsultaPortas';

// Persistência das consultas, sem regras de apresentação.
export class ConsultaRepository implements RepositorioDeConsultas {
  private referencia(id: string) { return doc(db, 'consultas', id); }
  private consultaPaciente(uid: string) {
    return query(collection(db, 'consultas'), where('userId', '==', uid));
  }
  private consultaMedico(uid: string) {
    return query(collection(db, 'consultas'), where('medicoId', '==', uid), where('origem', '==', 'medico'));
  }
  private converter(documento: QueryDocumentSnapshot<DocumentData>): Consulta {
    return { id: documento.id, ...(documento.data() as Omit<Consulta, 'id'>) };
  }
  async inserir(dados: Consulta): Promise<void> {
    await addDoc(collection(db, 'consultas'), { ...dados, createdAt: serverTimestamp() });
  }
  async buscarPorId(id: string): Promise<Consulta | null> {
    const resultado = await getDoc(this.referencia(id));
    return resultado.exists() ? this.converter(resultado) : null;
  }
  async listarPaciente(uid: string): Promise<Consulta[]> {
    return (await getDocs(this.consultaPaciente(uid))).docs.map(d => this.converter(d));
  }
  async listarMedico(uid: string): Promise<Consulta[]> {
    return (await getDocs(this.consultaMedico(uid))).docs.map(d => this.converter(d));
  }
  async atualizarPessoal(id: string, dados: DadosEdicaoConsulta, coordenadas: CoordenadasConsulta | null): Promise<void> {
    await updateDoc(this.referencia(id), {
      ...dados, latitude: coordenadas?.latitude ?? deleteField(),
      longitude: coordenadas?.longitude ?? deleteField(), updatedAt: serverTimestamp(),
    });
  }
  async excluir(id: string): Promise<void> { await deleteDoc(this.referencia(id)); }
  async responder(id: string, resposta: 'confirmada' | 'recusada', validar: (consulta: Consulta) => void): Promise<void> {
    const ref = this.referencia(id);
    await runTransaction(db, async transaction => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error('Consulta não encontrada.');
      validar(this.converter(snap));
      transaction.update(ref, { status: resposta, respondidoEm: serverTimestamp(), updatedAt: serverTimestamp() });
    });
  }
  async cancelar(id: string): Promise<void> {
    await updateDoc(this.referencia(id), { status: 'cancelada', updatedAt: serverTimestamp() });
  }
  async reagendar(id: string, data: string, horario: string): Promise<void> {
    await updateDoc(this.referencia(id), { data, horario, status: 'aguardando_confirmacao', updatedAt: serverTimestamp() });
  }
  observarPaciente(uid: string, callback: (consultas: Consulta[]) => void, onError?: (erro: Error) => void) {
    return onSnapshot(this.consultaPaciente(uid), snap => callback(snap.docs.map(d => this.converter(d))), erro => {
      console.error('Erro ao acompanhar consultas:', erro); onError?.(erro);
    });
  }
  observarMedico(uid: string, callback: (consultas: Consulta[]) => void, onError?: (erro: Error) => void) {
    return onSnapshot(this.consultaMedico(uid), snap => callback(snap.docs.map(d => this.converter(d))), erro => {
      console.error('Erro ao acompanhar consultas do médico:', erro); onError?.(erro);
    });
  }
}

// Acesso aos vínculos e perfis necessários aos agendamentos médicos.
export class ContextoConsultaRepository implements ContextoConsultaMedica {
  async possuiVinculoAtivo(medicoId: string, pacienteId: string): Promise<boolean> {
    const snap = await getDocs(query(collection(db, 'vinculos'),
      where('profissionalId', '==', medicoId), where('pacienteId', '==', pacienteId), where('status', '==', 'ativo')));
    return !snap.empty;
  }
  async buscarPerfil(medicoId: string): Promise<PerfilConsultaMedica | null> {
    const snap = await getDoc(doc(db, 'usuarios', medicoId));
    return snap.exists() ? snap.data() as PerfilConsultaMedica : null;
  }
  async buscarNomesPacientes(medicoId: string): Promise<Map<string, string>> {
    const mapa = new Map<string, string>();
    const snap = await getDocs(query(collection(db, 'vinculos'), where('profissionalId', '==', medicoId)));
    snap.docs.forEach(documento => {
      const vinculo = documento.data();
      if (typeof vinculo.nomePaciente === 'string' && vinculo.nomePaciente.trim()) {
        mapa.set(vinculo.pacienteId as string, vinculo.nomePaciente);
      }
    });
    return mapa;
  }
}
