export type EstiloBotao = 'default' | 'cancel' | 'destructive';

export interface BotaoDialogo {
  text?: string;
  style?: EstiloBotao;
  onPress?: () => void;
}

export interface Dialogo {
  titulo: string;
  mensagem: string;
  botoes: BotaoDialogo[];
}

type Ouvinte = (atual: Dialogo | null) => void;

// Fila de diálogos do app. Quem chama (telas e serviços) só pede para mostrar;
// o componente <DialogoApp /> escuta a fila e desenha o diálogo.
// Mesma assinatura do Alert.alert do React Native, mas com visual do app.
export class GerenciadorDeDialogos {
  private fila: Dialogo[] = [];
  private ouvintes = new Set<Ouvinte>();

  mostrar(titulo: string, mensagem?: string, botoes?: BotaoDialogo[]): void {
    this.fila.push({
      titulo,
      mensagem: mensagem ?? '',
      botoes: botoes && botoes.length > 0 ? botoes : [{ text: 'OK' }],
    });
    this.avisar();
  }

  // Fecha o diálogo atual, chama o callback do botão e passa para o próximo.
  responder(botao: BotaoDialogo): void {
    this.fila.shift();
    this.avisar();
    botao.onPress?.();
  }

  atual(): Dialogo | null {
    return this.fila[0] ?? null;
  }

  observar(ouvinte: Ouvinte): () => void {
    this.ouvintes.add(ouvinte);
    ouvinte(this.atual());
    return () => {
      this.ouvintes.delete(ouvinte);
    };
  }

  private avisar(): void {
    const atual = this.atual();
    this.ouvintes.forEach((ouvinte) => ouvinte(atual));
  }
}

export const gerenciadorDeDialogos = new GerenciadorDeDialogos();
