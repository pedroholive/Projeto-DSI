import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import {
  gerenciadorDeDialogos,
  type BotaoDialogo,
  type Dialogo,
} from "./GerenciadorDeDialogos";

type Tom = "erro" | "sucesso" | "pergunta" | "info";

function tomDoDialogo(d: Dialogo): Tom {
  if (d.botoes.some((b) => b.style === "destructive")) return "erro";
  if (/erro|falha|não foi possível|nao foi possivel|inválid|invalid/i.test(d.titulo)) return "erro";
  if (/sucesso|salv|atualizad|conclu|enviad/i.test(d.titulo)) return "sucesso";
  if (d.botoes.length > 1) return "pergunta";
  return "info";
}

const APARENCIA: Record<
  Tom,
  { icone: keyof typeof Ionicons.glyphMap; cor: string; fundo: string }
> = {
  erro: { icone: "alert-circle-outline", cor: "#D9304F", fundo: "#FDECEF" },
  sucesso: { icone: "checkmark-circle-outline", cor: "#0E766D", fundo: "#E6F6F3" },
  pergunta: { icone: "help-circle-outline", cor: "#0E766D", fundo: "#E6F6F3" },
  info: { icone: "information-circle-outline", cor: "#0E766D", fundo: "#E6F6F3" },
};

// Colocado uma vez no layout raiz: mostra os diálogos pedidos via Alert.alert.
export function DialogoApp() {
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);

  useEffect(() => gerenciadorDeDialogos.observar(setDialogo), []);

  if (!dialogo) return null;

  const tom = tomDoDialogo(dialogo);
  const { icone, cor, fundo } = APARENCIA[tom];
  const botoes = dialogo.botoes;
  const cancelar = botoes.find((b) => b.style === "cancel");

  function pressionar(botao: BotaoDialogo) {
    gerenciadorDeDialogos.responder(botao);
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={() => pressionar(cancelar ?? botoes[botoes.length - 1])}
    >
      <View style={estilos.fundo}>
        <View
          style={estilos.caixa}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          <View style={[estilos.icone, { backgroundColor: fundo }]}>
            <Ionicons name={icone} size={30} color={cor} />
          </View>

          <Text style={estilos.titulo}>{dialogo.titulo}</Text>
          {!!dialogo.mensagem && (
            <Text style={estilos.descricao}>{dialogo.mensagem}</Text>
          )}

          <View
            style={[
              estilos.botoes,
              botoes.length > 2 && estilos.botoesColuna,
            ]}
          >
            {botoes.map((botao, indice) => {
              const secundario = botao.style === "cancel";
              const perigo = botao.style === "destructive";

              return (
                <Pressable
                  key={`${botao.text ?? "ok"}-${indice}`}
                  accessibilityRole="button"
                  style={[
                    estilos.botao,
                    botoes.length <= 2 && { flex: 1 },
                    secundario
                      ? estilos.botaoSecundario
                      : perigo
                        ? estilos.botaoPerigo
                        : estilos.botaoPrimario,
                  ]}
                  onPress={() => pressionar(botao)}
                >
                  <Text
                    style={secundario ? estilos.textoSecundario : estilos.textoPrimario}
                  >
                    {botao.text ?? "OK"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  fundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 24,
  },
  caixa: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  icone: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  titulo: {
    fontSize: 18,
    fontWeight: "700",
    color: "#273331",
    textAlign: "center",
  },
  descricao: {
    fontSize: 14,
    color: "#667572",
    textAlign: "center",
    marginTop: 8,
    lineHeight: 20,
  },
  botoes: {
    flexDirection: "row",
    gap: 10,
    alignSelf: "stretch",
    marginTop: 20,
  },
  botoesColuna: { flexDirection: "column" },
  botao: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  botaoPrimario: { backgroundColor: "#0E9488" },
  botaoPerigo: { backgroundColor: "#D9304F" },
  botaoSecundario: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D6DDDB",
  },
  textoPrimario: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  textoSecundario: { color: "#273331", fontWeight: "700", fontSize: 15 },
});
