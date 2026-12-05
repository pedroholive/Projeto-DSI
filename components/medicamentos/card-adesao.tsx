import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import {
  calcularAdesao,
  type NivelAdesao,
  type RelatorioAdesao,
} from "@/services/medicamentoService";

import { COR } from "./estilos-comuns";

const DIAS = 7;

// Texto + ícone + cor: o nível nunca depende só da cor.
const APARENCIA: Record<
  NivelAdesao,
  { texto: string; icone: keyof typeof Ionicons.glyphMap; cor: string; fundo: string }
> = {
  boa: { texto: "Boa adesão", icone: "checkmark-circle", cor: "#0E766D", fundo: "#E7F8F4" },
  parcial: { texto: "Adesão parcial", icone: "alert-circle", cor: "#B45309", fundo: "#FFF4DC" },
  baixa: { texto: "Adesão baixa", icone: "warning", cor: "#B91C1C", fundo: "#FDE8E8" },
  sem_doses: { texto: "Sem doses no período", icone: "information-circle", cor: "#667572", fundo: "#EEF2F1" },
};

export function CardAdesao({
  userId,
  revisao,
}: {
  userId: string;
  revisao: number;
}) {
  const [relatorio, setRelatorio] = useState<RelatorioAdesao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);
    setFalhou(false);
    calcularAdesao(userId, DIAS)
      .then((resultado) => {
        if (ativo) setRelatorio(resultado);
      })
      .catch(() => {
        if (ativo) setFalhou(true);
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [userId, revisao]);

  if (falhou) return null;

  if (carregando && !relatorio) {
    return (
      <View style={styles.card}>
        <ActivityIndicator size="small" color={COR} />
      </View>
    );
  }

  if (!relatorio) return null;

  const { geral } = relatorio;
  const aparencia = APARENCIA[geral.nivel];

  return (
    <View
      style={styles.card}
      accessible
      accessibilityLabel={
        geral.percentual === null
          ? "Adesão ao tratamento: sem doses previstas nos últimos 7 dias"
          : `Adesão ao tratamento nos últimos 7 dias: ${geral.percentual} por cento. ${aparencia.texto}.`
      }
    >
      <Text style={styles.titulo}>Adesão aos últimos {DIAS} dias</Text>

      <View style={styles.linha}>
        <Text style={styles.percentual}>
          {geral.percentual === null ? "—" : `${geral.percentual}%`}
        </Text>

        <View style={[styles.tag, { backgroundColor: aparencia.fundo }]}>
          <Ionicons name={aparencia.icone} size={16} color={aparencia.cor} />
          <Text style={[styles.tagTexto, { color: aparencia.cor }]}>
            {aparencia.texto}
          </Text>
        </View>
      </View>

      <View style={styles.barraFundo}>
        <View
          style={[
            styles.barra,
            {
              width: `${geral.percentual ?? 0}%`,
              backgroundColor: aparencia.cor,
            },
          ]}
        />
      </View>

      <Text style={styles.descricao}>
        {geral.previstas === 0
          ? "Quando houver doses previstas, o percentual aparece aqui."
          : `${geral.confirmadas} de ${geral.previstas} doses confirmadas.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E8EFED",
    padding: 16,
    marginTop: 12,
  },
  titulo: { fontSize: 14, fontWeight: "700", color: "#273331" },
  linha: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  percentual: { fontSize: 32, fontWeight: "700", color: "#273331" },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  tagTexto: { fontSize: 13, fontWeight: "700" },
  barraFundo: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "#E8EFED",
    overflow: "hidden",
    marginTop: 10,
  },
  barra: { height: 8, borderRadius: 4 },
  descricao: { fontSize: 12, color: "#667572", marginTop: 8 },
});
