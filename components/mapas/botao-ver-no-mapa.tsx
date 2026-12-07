import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

interface BotaoVerNoMapaProps {
  perfil: 'paciente' | 'medico';
  local: string;
}

// Abre o mapa de consultas já filtrado por este local.
// O app tem um único mapa (o de várias consultas); os filtros dele
// permitem enxergar uma consulta só.
export default function BotaoVerNoMapa({ perfil, local }: BotaoVerNoMapaProps) {
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ver esta consulta no mapa"
      style={estilos.botao}
      onPress={() =>
        router.push({
          pathname: '/mapa-consultas',
          params: { perfil, local },
        } as Href)
      }
    >
      <Ionicons name="map-outline" size={20} color="#0E766D" />
      <Text style={estilos.texto}>Ver no mapa</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  botao: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#0E766D',
    backgroundColor: '#E8F2F0',
  },
  texto: { color: '#0E766D', fontSize: 15, fontWeight: '700' },
});
