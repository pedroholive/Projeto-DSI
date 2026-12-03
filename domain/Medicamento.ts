import type { Timestamp, DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { horarioValido, parseData, validarMedicamento } from "../utils/medicamentos";

export type DuracaoMedicamento = "continuo" | "periodo";

export interface DadosMedicamento {
  nome: string;
  dosagem: string;
  unidade: string;
  forma: string;

  frequencia: number;
  horarios: string[];
  duracao: DuracaoMedicamento;
  dataInicial: string;
  dataFinal: string;

  instrucoes: string;
  lembrete: boolean;
}

export interface Medicamento extends DadosMedicamento {
  id?: string;
  userId: string;
  lembreteMinutos?: number;
}

export type StatusDose = "confirmada" | "nao_registrada";

export interface DoseMedicamento {
  id?: string;
  previstoEm: Timestamp;
  confirmadaEm?: Timestamp | null;
  status: StatusDose;
}

// Cursor usado para paginar o histórico de doses.
export type CursorDoses = QueryDocumentSnapshot<DocumentData>;

export interface PaginaDoses {
  doses: DoseMedicamento[];
  cursor: CursorDoses | null;
  temMais: boolean;
}

const MINUTOS_LEMBRETE_PADRAO = 10;

export class RegistroMedicamento {
  constructor(private readonly dados: DadosMedicamento) {}

  paraPersistencia() {
    const problema = validarMedicamento(this.dados);
    if (problema) throw new Error(problema.descricao);
    return normalizar(this.dados);
  }

  static deDocumento(id: string, dados: DocumentData): Medicamento {
    return lerMedicamento(id, dados);
  }
}

function normalizar(dados: DadosMedicamento) {
  return {
    nome: dados.nome.trim(),
    dosagem: dados.dosagem.trim(),
    unidade: dados.unidade.trim(),
    forma: dados.forma.trim(),
    frequencia: dados.frequencia,
    horarios: dados.horarios.map((h) => h.trim()),
    duracao: dados.duracao,
    dataInicial: dados.dataInicial.trim(),
    dataFinal: dados.duracao === "continuo" ? "" : dados.dataFinal.trim(),
    instrucoes: dados.instrucoes.trim(),
    lembrete: dados.lembrete,
    lembreteMinutos: MINUTOS_LEMBRETE_PADRAO,
  };
}

function lerMedicamento(id: string, dados: DocumentData): Medicamento {
  const texto = (campo: string, padrao = ""): string => {
    const valor: unknown = dados[campo];
    return typeof valor === "string" ? valor : padrao;
  };
  const horarios: unknown = dados.horarios;
  if (
    !texto("nome").trim() ||
    !texto("userId") ||
    !Array.isArray(horarios) ||
    horarios.length === 0 ||
    horarios.some((h: unknown) => typeof h !== "string" || !horarioValido(h))
  ) {
    throw new Error(
      `O cadastro "${texto("nome", id)}" contém dados incompletos. Revise o registro antes de continuar.`,
    );
  }
  if (!parseData(texto("dataInicial"))) {
    throw new Error(
      `O cadastro "${texto("nome")}" está sem uma data inicial válida.`,
    );
  }
  if (!["continuo", "periodo"].includes(texto("duracao"))) {
    throw new Error(
      `O cadastro "${texto("nome")}" está sem uma duração válida.`,
    );
  }
  if (dados.duracao === "periodo") {
    const fim = parseData(texto("dataFinal"));
    const inicio = parseData(texto("dataInicial"))!;
    if (!fim || fim < inicio) {
      throw new Error(
        `O cadastro "${texto("nome")}" contém um período inválido.`,
      );
    }
  }
  return {
    id,
    userId: texto("userId"),
    nome: texto("nome"),
    dosagem: texto("dosagem"),
    unidade: texto("unidade"),
    forma: texto("forma"),
    frequencia: new Set(horarios as string[]).size,
    horarios: [...new Set(horarios as string[])].sort(),
    duracao: dados.duracao,
    dataInicial: texto("dataInicial"),
    dataFinal: texto("dataFinal"),
    instrucoes: texto("instrucoes"),
    lembrete: dados.lembrete === true,
    lembreteMinutos:
      typeof dados.lembreteMinutos === "number" ? dados.lembreteMinutos : 10,
  };
}

