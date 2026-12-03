import AsyncStorage from
  '@react-native-async-storage/async-storage';

import {
  AlertasVisualizadosService,
} from './AlertasVisualizadosCasosDeUso';

export {
  AlertasVisualizadosService,
} from './AlertasVisualizadosCasosDeUso';

// Instanciação do serviço por composição.
export const alertasVisualizadosService =
  new AlertasVisualizadosService(
    AsyncStorage
  );

// Compatibilidade com as telas existentes.
export const contarAlertasNaoVisualizados =
  alertasVisualizadosService
    .contarNaoVisualizados.bind(
      alertasVisualizadosService
    );

export const marcarAlertasComoVisualizados =
  alertasVisualizadosService
    .marcarComoVisualizados.bind(
      alertasVisualizadosService
    );