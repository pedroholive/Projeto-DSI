import { gerenciadorDeDialogos, type BotaoDialogo } from './GerenciadorDeDialogos';

// Substitui o Alert do React Native: mesma chamada (Alert.alert(...)),
// mas abre o diálogo do app em vez da caixa do navegador/sistema.
export const Alert = {
  alert(titulo: string, mensagem?: string, botoes?: BotaoDialogo[]): void {
    gerenciadorDeDialogos.mostrar(titulo, mensagem, botoes);
  },
};
