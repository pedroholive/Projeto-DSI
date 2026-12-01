import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  marcarAlertaComoLido,
  observarAlertasPaciente,
  type AlertaPaciente,
  type NivelAlertaPaciente,
} from '@/services/alertasPacienteService';

const NIVEIS: Record<
  NivelAlertaPaciente,
  {
    nome: string;
    cor: string;
    fundo: string;
    icone: keyof typeof Ionicons.glyphMap;
  }
> = {
  urgente: {
    nome: 'Urgente',
    cor: '#D94B57',
    fundo: '#FDE8EA',
    icone: 'alert-circle',
  },
  atencao: {
    nome: 'Atenção',
    cor: '#B7791F',
    fundo: '#FFF3D6',
    icone: 'warning',
  },
  informativo: {
    nome: 'Informativo',
    cor: '#0E766D',
    fundo: '#E8F2F0',
    icone: 'information-circle',
  },
};

function formatarQuando(timestamp: number): string {
  return new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Cartões com os alertas que o médico enviou ao paciente.
// Atualiza sozinho (tempo real) enquanto a home está em foco.
export default function AlertasDoMedico() {
  const [alertas, setAlertas] = useState<AlertaPaciente[]>([]);
  const [erro, setErro] = useState('');

  useFocusEffect(
    useCallback(() => {
      let cancelar: (() => void) | undefined;

      try {
        cancelar = observarAlertasPaciente(
          (lista) => {
            setErro('');
            setAlertas(lista);
          },
          () => setErro('Não foi possível carregar os alertas do médico.')
        );
      } catch {
        setAlertas([]);
      }

      return () => cancelar?.();
    }, [])
  );

  async function marcarLido(id: string) {
    // Remove já da tela; o listener confirma em seguida.
    setAlertas((atual) => atual.filter((a) => a.id !== id));

    try {
      await marcarAlertaComoLido(id);
    } catch {
      setErro('Não foi possível marcar o alerta como lido.');
    }
  }

  if (alertas.length === 0 && !erro) {
    return null;
  }

  return (
    <View style={styles.lista}>
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}

      {alertas.map((alerta) => {
        const nivel = NIVEIS[alerta.nivel];

        return (
          <View
            key={alerta.id}
            style={[
              styles.card,
              { borderColor: nivel.cor, backgroundColor: nivel.fundo },
            ]}
          >
            <View style={styles.topo}>
              <Ionicons name={nivel.icone} size={20} color={nivel.cor} />

              <Text style={[styles.nivel, { color: nivel.cor }]}>
                {nivel.nome}
              </Text>

              <Text style={styles.quando}>
                {formatarQuando(alerta.criadoEm)}
              </Text>
            </View>

            <Text style={styles.medico}>
              {alerta.profissionalNome
                ? `Dr(a). ${alerta.profissionalNome} enviou um alerta`
                : 'Seu médico enviou um alerta'}
            </Text>

            <Text style={styles.mensagem}>{alerta.mensagem}</Text>

            <Pressable
              style={styles.botao}
              onPress={() => marcarLido(alerta.id)}
              accessibilityRole="button"
              accessibilityLabel="Marcar alerta como lido"
            >
              <Text style={[styles.botaoTexto, { color: nivel.cor }]}>
                Marcar como lido
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { gap: 12, marginBottom: 16 },
  erro: { color: '#D94B57', fontSize: 13 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nivel: { fontSize: 13, fontWeight: '700', flex: 1 },
  quando: { fontSize: 12, color: '#7B8F8B' },
  medico: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: '700',
    color: '#333E3C',
  },
  mensagem: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 20,
    color: '#333E3C',
  },
  botao: { alignSelf: 'flex-end', marginTop: 10, paddingVertical: 4 },
  botaoTexto: { fontSize: 13, fontWeight: '700' },
});
