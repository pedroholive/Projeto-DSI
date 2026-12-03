import { PressaoService } from './PressaoCasosDeUso';
import { PressaoRepository } from '@/repositories/PressaoRepository';
import { sessaoUsuario } from '@/infra/SessaoUsuario';

export { PressaoService } from './PressaoCasosDeUso';
export const pressaoService = new PressaoService(new PressaoRepository(), sessaoUsuario);
