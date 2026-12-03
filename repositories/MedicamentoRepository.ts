import { db } from "@/firebaseConfig";
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { RegistroMedicamento, type Medicamento, type DoseMedicamento, type CursorDoses, type PaginaDoses } from "../domain/Medicamento";
import type { RegistroDose } from "../domain/DoseMedicamento";
import type { RepositorioDeMedicamentos, DadosPersistenciaMedicamento } from "../domain/MedicamentoPortas";

const COLECAO = "medicamentos";

export class MedicamentoRepository implements RepositorioDeMedicamentos {
  gerarId(): string { return doc(collection(db, COLECAO)).id; }

  async inserir(userId: string, id: string, dados: DadosPersistenciaMedicamento): Promise<void> {
    await setDoc(doc(db, COLECAO, id), { userId, ...dados, createdAt: serverTimestamp() });
  }

  async listar(userId: string): Promise<Medicamento[]> {
    const resultado = await getDocs(query(collection(db, COLECAO), where("userId", "==", userId)));
    return resultado.docs.map(d => RegistroMedicamento.deDocumento(d.id, d.data()))
      .sort((a,b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }

  async buscar(id: string, userId: string): Promise<Medicamento | null> {
    const resultado = await getDoc(doc(db, COLECAO, id));
    if (!resultado.exists() || resultado.data().userId !== userId) return null;
    return RegistroMedicamento.deDocumento(resultado.id, resultado.data());
  }

  async buscarDono(id: string): Promise<string | null> {
    const resultado = await getDoc(doc(db, COLECAO, id));
    if (!resultado.exists()) return null;
    return typeof resultado.data().userId === 'string' ? resultado.data().userId : '';
  }

  async atualizar(id: string, dados: DadosPersistenciaMedicamento): Promise<void> {
    await updateDoc(doc(db, COLECAO, id), { ...dados, updatedAt: serverTimestamp() });
  }

  async excluir(id: string, verificarSessao: () => void): Promise<void> {
    const referencia = doc(db, COLECAO, id);
    while (true) {
      verificarSessao();
      const doses = await getDocs(query(collection(referencia, "doses"), limit(400)));
      if (doses.empty) break;
      const lote = writeBatch(db);
      doses.docs.forEach(dose => lote.delete(dose.ref));
      await lote.commit();
    }
    verificarSessao();
    await deleteDoc(referencia);
  }

  async listarDoses(id: string, quantidade: number): Promise<DoseMedicamento[]> {
    const resultado = await getDocs(query(collection(db, COLECAO, id, "doses"), orderBy("previstoEm", "desc"), limit(quantidade)));
    return resultado.docs.map(d => ({ id: d.id, ...d.data() }) as DoseMedicamento);
  }

  async listarConfirmacoes(id: string, inicio: Date, fim: Date): Promise<number[]> {
    const resultado = await getDocs(query(collection(db, COLECAO, id, "doses"),
      where("previstoEm", ">=", Timestamp.fromDate(inicio)),
      where("previstoEm", "<", Timestamp.fromDate(fim))));
    return resultado.docs.map(d => d.data() as DoseMedicamento)
      .filter(d => d.status === "confirmada").map(d => d.previstoEm.toMillis());
  }

  async listarHistorico(id: string, cursor: CursorDoses | null, tamanho: number): Promise<PaginaDoses> {
    const base = collection(db, COLECAO, id, "doses");
    const restricoes = [orderBy("previstoEm", "desc"), orderBy(documentId(), "desc"), limit(tamanho)];
    const consulta = cursor ? query(base, ...restricoes, startAfter(cursor)) : query(base, ...restricoes);
    const resultado = await getDocs(consulta);
    return { doses: resultado.docs.map(d => ({ ...d.data(), id: d.id }) as DoseMedicamento),
      cursor: resultado.docs.at(-1) ?? cursor, temMais: resultado.size === tamanho };
  }

  async confirmarDose(id: string, userId: string, dose: RegistroDose): Promise<void> {
    const referencia = doc(db, COLECAO, id);
    const doseRef = doc(referencia, "doses", dose.id);
    const anteriores = await getDocs(query(collection(referencia, "doses"),
      where("previstoEm", "==", Timestamp.fromDate(dose.previsto))));
    if (anteriores.docs.some(d => d.data().status === "confirmada")) return;
    await runTransaction(db, async transaction => {
      const [medSnapshot, doseSnapshot] = await Promise.all([transaction.get(referencia), transaction.get(doseRef)]);
      if (!medSnapshot.exists() || medSnapshot.data().userId !== userId) {
        throw new Error(" Medicamento não encontrado/acesso não autorizado. ");
      }
      const atual = { ...medSnapshot.data(), id } as Medicamento;
      dose.validarPlano(atual);
      if (doseSnapshot.exists() && doseSnapshot.data().status === "confirmada") return;
      transaction.set(doseRef, { previstoEm: Timestamp.fromDate(dose.previsto), confirmadaEm: serverTimestamp(), status: "confirmada" });
    });
  }
}
