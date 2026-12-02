import {
  RegistroGlicemia,
  type DadosGlicemia,
  type Glicemia,
} from '@/domain/RegistroGlicemia';
import type { RepositorioDeGlicemia } from '@/domain/portas';
import { GlicemiaRepository } from '@/repositories/GlicemiaRepository';

export type { Glicemia } from '@/domain/RegistroGlicemia';

// Casos de uso das medições de glicemia.
// COMPÕE um repositório (acesso ao banco); as regras de validação ficam
// na entidade RegistroGlicemia. As telas recebem objetos simples (Glicemia).
export class GlicemiaService {
  private readonly repositorio: RepositorioDeGlicemia;

  constructor(repositorio: RepositorioDeGlicemia) {
    this.repositorio = repositorio;
  }

  // CREATE
  async criar(glicemia: Glicemia): Promise<void> {
    const registro = new RegistroGlicemia(glicemia);

    registro.validar();

    if (!registro.userId.trim()) {
      throw new Error('Usuário não identificado.');
    }

    try {
      await this.repositorio.inserir(registro);
    } catch (error) {
      console.error('ERRO AO SALVAR GLICEMIA:', error);
      throw error;
    }
  }

  // READ - registros do usuário
  async listar(userId: string): Promise<Glicemia[]> {
    try {
      const registros = await this.repositorio.listarPorUsuario(userId);

      return registros.map((registro) => registro.paraDto());
    } catch (error) {
      console.error('ERRO AO LISTAR GLICEMIAS:', error);
      throw error;
    }
  }

  // READ - um registro (só se pertencer ao usuário)
  async buscarPorId(
    glicemiaId: string,
    userId: string
  ): Promise<Glicemia | null> {
    try {
      const registro = await this.repositorio.buscarPorId(glicemiaId);

      if (!registro || registro.userId !== userId) {
        return null;
      }

      return registro.paraDto();
    } catch (error) {
      console.error('ERRO AO BUSCAR GLICEMIA:', error);
      throw error;
    }
  }

  // UPDATE
  async atualizar(
    glicemiaId: string,
    userId: string,
    dadosAtualizados: DadosGlicemia
  ): Promise<void> {
    const novo = new RegistroGlicemia({ userId, ...dadosAtualizados });

    novo.validar();

    try {
      await this.garantirDono(glicemiaId, userId, 'editar');
      await this.repositorio.atualizar(glicemiaId, novo);
    } catch (error) {
      console.error('ERRO AO ATUALIZAR GLICEMIA:', error);
      throw error;
    }
  }

  // DELETE
  async excluir(glicemiaId: string, userId: string): Promise<void> {
    try {
      await this.garantirDono(glicemiaId, userId, 'excluir');
      await this.repositorio.excluir(glicemiaId);
    } catch (error) {
      console.error('ERRO AO EXCLUIR GLICEMIA:', error);
      throw error;
    }
  }

  // Regra comum: o registro existe e pertence ao usuário.
  private async garantirDono(
    glicemiaId: string,
    userId: string,
    acao: 'editar' | 'excluir'
  ): Promise<void> {
    const registro = await this.repositorio.buscarPorId(glicemiaId);

    if (!registro) {
      throw new Error('Registro de glicemia não encontrado.');
    }

    if (registro.userId !== userId) {
      throw new Error(
        `Você não tem permissão para ${acao} este registro.`
      );
    }
  }
}

export const glicemiaService = new GlicemiaService(
  new GlicemiaRepository()
);

// Funções com os nomes antigos: as telas continuam usando-as sem mudar.
export const criarGlicemia = glicemiaService.criar.bind(glicemiaService);
export const listarGlicemias = glicemiaService.listar.bind(glicemiaService);
export const buscarGlicemiaPorId =
  glicemiaService.buscarPorId.bind(glicemiaService);
export const atualizarGlicemia =
  glicemiaService.atualizar.bind(glicemiaService);
export const excluirGlicemia = glicemiaService.excluir.bind(glicemiaService);
