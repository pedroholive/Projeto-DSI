import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  enviarAlertaPaciente,
  TAMANHO_MAXIMO_MENSAGEM,
  type NivelAlertaPaciente,
} from '@/services/alertasPacienteService';

const OPCOES: { valor: NivelAlertaPaciente; nome: string }[] = [
  { valor: 'informativo', nome: 'Informativo' },
  { valor: 'atencao', nome: 'Atenção' },
  { valor: 'urgente', nome: 'Urgente' },
];

interface Props {
  pacienteId: string;
  nomePaciente?: string;
  mensagemInicial?: string;
  nivelInicial?: NivelAlertaPaciente;
}

// Botão + janela para o médico enviar um alerta ao paciente.
export default function EnviarAlertaPaciente({
  pacienteId,
  nomePaciente,
  mensagemInicial = '',
  nivelInicial = 'atencao',
}: Props) {
  const [aberto, setAberto] = useState(false);
  const [mensagem, setMensagem] = useState(mensagemInicial);
  const [nivel, setNivel] = useState<NivelAlertaPaciente>(nivelInicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);

  function abrir() {
    setMensagem(mensagemInicial);
    setNivel(nivelInicial);
    setErro('');
    setAberto(true);
  }

  async function enviar() {
    setErro('');
    setEnviando(true);

    try {
      await enviarAlertaPaciente({ pacienteId, mensagem, nivel });
      setAberto(false);
      setEnviado(true);
    } catch (e) {
      const permissao =
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        String((e as { code: unknown }).code).includes('permission-denied');

      setErro(
        permissao
          ? 'Sem permissão para enviar. Confira se o vínculo com o paciente continua ativo.'
          : e instanceof Error
            ? e.message
            : 'Não foi possível enviar o alerta.'
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <View>
      <Pressable
        style={styles.botao}
        onPress={abrir}
        accessibilityRole="button"
        accessibilityLabel="Enviar alerta ao paciente"
      >
        <Ionicons name="paper-plane-outline" size={19} color="#FFFFFF" />
        <Text style={styles.botaoTexto}>Enviar alerta ao paciente</Text>
      </Pressable>

      {enviado ? (
        <Text style={styles.sucesso}>
          Alerta enviado. Ele aparece na tela inicial do paciente.
        </Text>
      ) : null}

      <Modal
        visible={aberto}
        transparent
        animationType="fade"
        onRequestClose={() => !enviando && setAberto(false)}
      >
        <View style={styles.fundo}>
          <View style={styles.janela}>
            <Text style={styles.titulo}>Enviar alerta</Text>

            {nomePaciente ? (
              <Text style={styles.sub}>Para {nomePaciente}</Text>
            ) : null}

            <View style={styles.niveis}>
              {OPCOES.map((o) => (
                <Pressable
                  key={o.valor}
                  onPress={() => setNivel(o.valor)}
                  style={[
                    styles.nivel,
                    nivel === o.valor && styles.nivelAtivo,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: nivel === o.valor }}
                >
                  <Text
                    style={[
                      styles.nivelTexto,
                      nivel === o.valor && styles.nivelTextoAtivo,
                    ]}
                  >
                    {o.nome}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              style={styles.input}
              value={mensagem}
              onChangeText={setMensagem}
              placeholder="Escreva a orientação para o paciente"
              placeholderTextColor="#7B8F8B"
              multiline
              maxLength={TAMANHO_MAXIMO_MENSAGEM}
              textAlignVertical="top"
            />

            <Text style={styles.contador}>
              {mensagem.length}/{TAMANHO_MAXIMO_MENSAGEM}
            </Text>

            {erro ? <Text style={styles.erro}>{erro}</Text> : null}

            <View style={styles.acoes}>
              <Pressable
                style={styles.cancelar}
                onPress={() => setAberto(false)}
                disabled={enviando}
              >
                <Text style={styles.cancelarTexto}>Cancelar</Text>
              </Pressable>

              <Pressable
                style={[styles.enviar, enviando && { opacity: 0.6 }]}
                onPress={enviar}
                disabled={enviando}
              >
                {enviando ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.enviarTexto}>Enviar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0E766D',
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },
  botaoTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  sucesso: {
    color: '#0E766D',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  fundo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  janela: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  titulo: { fontSize: 19, fontWeight: '700', color: '#333E3C' },
  sub: { fontSize: 14, color: '#7B8F8B', marginTop: 2 },
  niveis: { flexDirection: 'row', gap: 8, marginTop: 14 },
  nivel: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0EAE8',
  },
  nivelAtivo: { backgroundColor: '#0E766D', borderColor: '#0E766D' },
  nivelTexto: { fontSize: 13, fontWeight: '600', color: '#333E3C' },
  nivelTextoAtivo: { color: '#FFFFFF' },
  input: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: '#E0EAE8',
    borderRadius: 12,
    padding: 12,
    marginTop: 14,
    fontSize: 14,
    color: '#333E3C',
  },
  contador: {
    alignSelf: 'flex-end',
    fontSize: 12,
    color: '#7B8F8B',
    marginTop: 4,
  },
  erro: { color: '#D94B57', fontSize: 13, marginTop: 8 },
  acoes: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelar: {
    flex: 1,
    alignItems: 'center',
    padding: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0EAE8',
  },
  cancelarTexto: { color: '#333E3C', fontWeight: '700' },
  enviar: {
    flex: 1,
    alignItems: 'center',
    padding: 13,
    borderRadius: 12,
    backgroundColor: '#0E766D',
  },
  enviarTexto: { color: '#FFFFFF', fontWeight: '700' },
});
