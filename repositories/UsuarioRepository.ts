import { doc, getDoc, type Firestore } from 'firebase/firestore';

import type { RepositorioDeUsuarios } from '@/domain/portas';
import { db } from '@/firebaseConfig';

// Repositório dos perfis em "usuarios".
export class UsuarioRepository implements RepositorioDeUsuarios {
  private readonly banco: Firestore;

  constructor(banco: Firestore = db) {
    this.banco = banco;
  }

  async buscarNome(uid: string): Promise<string> {
    const perfil = await getDoc(doc(this.banco, 'usuarios', uid));

    return String(perfil.data()?.nome ?? '').trim();
  }
}
