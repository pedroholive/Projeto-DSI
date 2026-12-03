import type { ProvedorDeSessao } from '@/domain/portas';
import { auth } from '@/firebaseConfig';

// Encapsula "quem é o usuário logado".
// Os serviços recebem uma SessaoUsuario (composição) em vez de ler o
// Firebase Auth diretamente. Assim a regra de negócio não depende do
// Firebase e pode ser testada com uma sessão falsa.
export class SessaoUsuario implements ProvedorDeSessao {
  private readonly obterUid: () => string | null;

  constructor(
    obterUid: () => string | null = () => auth.currentUser?.uid ?? null
  ) {
    this.obterUid = obterUid;
  }

  uidOpcional(): string | null {
    return this.obterUid();
  }

  uidObrigatorio(): string {
    const uid = this.obterUid();

    if (!uid) {
      throw new Error('Usuário não autenticado.');
    }

    return uid;
  }
}

export const sessaoUsuario = new SessaoUsuario();
