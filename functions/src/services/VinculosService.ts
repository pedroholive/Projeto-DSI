
import { createHash, randomBytes } from "node:crypto";
import {
  FieldValue,
  Firestore,
  Timestamp,
} from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";

const TEMPO_EXPIRACAO_CODIGO_MS = 10 * 60 * 1000;
const INTERVALO_GERACAO_CODIGO_MS = 60 * 1000;
const MAX_TENTATIVAS = 5;
const JANELA_TENTATIVAS_MS = 10 * 60 * 1000;

/**
 * Centraliza as regras de negócio relacionadas aos vínculos
 * entre pacientes e profissionais.
 *
 * A instância do Firestore e as funções de tempo/código são
 * recebidas por composição, facilitando testes e manutenção.
 */
export class VinculosService {
  constructor(
    private readonly db: Firestore,
    private readonly obterAgora: () => number = () => Date.now(),
    private readonly criarCodigo: () => string = () =>
      randomBytes(6).toString("hex").toUpperCase(),
  ) {}

  private gerarHash(codigo: string): string {
    return createHash("sha256").update(codigo).digest("hex");
  }

  private async verificarLimiteTentativas(
    profissionalId: string,
  ): Promise<void> {
    const controleRef = this.db
      .collection("tentativasCodigoVinculo")
      .doc(profissionalId);
    const agora = this.obterAgora();

    await this.db.runTransaction(async (transaction) => {
      const documento = await transaction.get(controleRef);
      const dados = documento.data();
      const inicioJanela =
        dados?.inicioJanela instanceof Timestamp
          ? dados.inicioJanela.toMillis()
          : 0;

      const dentroDaJanela = agora - inicioJanela < JANELA_TENTATIVAS_MS;
      const tentativas = dentroDaJanela ? (dados?.tentativas ?? 0) : 0;

      if (tentativas >= MAX_TENTATIVAS) {
        throw new HttpsError(
          "resource-exhausted",
          "Limite de tentativas atingido. Aguarde 10 minutos.",
        );
      }

      transaction.set(controleRef, {
        tentativas: tentativas + 1,
        inicioJanela: Timestamp.fromMillis(
          dentroDaJanela ? inicioJanela : agora,
        ),
        atualizadoEm: FieldValue.serverTimestamp(),
      });
    });
  }

  async gerarCodigoVinculo(pacienteId: string): Promise<{
    codigo: string;
    expiraEm: number;
  }> {
    const usuarioDoc = await this.db
      .collection("usuarios")
      .doc(pacienteId)
      .get();

    if (!usuarioDoc.exists || usuarioDoc.data()?.perfil !== "patient") {
      throw new HttpsError(
        "permission-denied",
        "Somente pacientes podem gerar códigos.",
      );
    }

    const controleRef = this.db
      .collection("controleCodigosVinculo")
      .doc(pacienteId);
    const codigo = this.criarCodigo();
    const hash = this.gerarHash(codigo);
    const codigoRef = this.db.collection("codigosVinculo").doc(hash);
    const agoraMs = this.obterAgora();
    const agora = Timestamp.fromMillis(agoraMs);
    const expiraEm = Timestamp.fromMillis(
      agoraMs + TEMPO_EXPIRACAO_CODIGO_MS,
    );

    await this.db.runTransaction(async (transaction) => {
      const controleDoc = await transaction.get(controleRef);
      const controle = controleDoc.data();

      if (controle?.ultimaGeracao instanceof Timestamp) {
        const intervalo =
          agora.toMillis() - controle.ultimaGeracao.toMillis();

        if (intervalo < INTERVALO_GERACAO_CODIGO_MS) {
          throw new HttpsError(
            "resource-exhausted",
            "Aguarde 1 minuto antes de gerar outro código.",
          );
        }
      }

      const hashAnterior = controle?.hashAtivo;

      if (typeof hashAnterior === "string") {
        const codigoAnteriorRef = this.db
          .collection("codigosVinculo")
          .doc(hashAnterior);
        const codigoAnteriorDoc = await transaction.get(codigoAnteriorRef);

        if (codigoAnteriorDoc.exists) {
          transaction.update(codigoAnteriorRef, {
            utilizado: true,
            invalidadoEm: FieldValue.serverTimestamp(),
          });
        }
      }

      transaction.create(codigoRef, {
        pacienteId,
        criadoEm: FieldValue.serverTimestamp(),
        expiraEm,
        utilizado: false,
      });

      transaction.set(controleRef, {
        hashAtivo: hash,
        ultimaGeracao: FieldValue.serverTimestamp(),
        expiraEm,
      });
    });

    return {
      codigo,
      expiraEm: expiraEm.toMillis(),
    };
  }

  async solicitarVinculoPorCodigo(
    profissionalId: string,
    codigoRecebido: unknown,
  ): Promise<{ sucesso: true; vinculoId: string }> {
    if (
      typeof codigoRecebido !== "string" ||
      !/^[A-Fa-f0-9]{12}$/.test(codigoRecebido)
    ) {
      throw new HttpsError(
        "invalid-argument",
        "Código de vínculo inválido.",
      );
    }

    const profissionalDoc = await this.db
      .collection("usuarios")
      .doc(profissionalId)
      .get();
    const profissional = profissionalDoc.data();

    if (
      !profissionalDoc.exists ||
      profissional?.perfil !== "professional" ||
      profissional?.especialidade !== "Médico" ||
      profissional?.verificado !== true
    ) {
      throw new HttpsError(
        "permission-denied",
        "Profissional não autorizado.",
      );
    }

    await this.verificarLimiteTentativas(profissionalId);

    const codigo = codigoRecebido.toUpperCase();
    const hash = this.gerarHash(codigo);
    const codigoRef = this.db.collection("codigosVinculo").doc(hash);

    const resultado = await this.db.runTransaction(async (transaction) => {
      const codigoDoc = await transaction.get(codigoRef);

      if (!codigoDoc.exists) {
        throw new HttpsError(
          "not-found",
          "Código inválido ou expirado.",
        );
      }

      const dadosCodigo = codigoDoc.data();
      const pacienteId = dadosCodigo?.pacienteId;

      if (
        dadosCodigo?.utilizado !== false ||
        !(dadosCodigo.expiraEm instanceof Timestamp) ||
        dadosCodigo.expiraEm.toMillis() <= this.obterAgora()
      ) {
        throw new HttpsError(
          "failed-precondition",
          "Código expirado ou já utilizado.",
        );
      }

      if (typeof pacienteId !== "string" || pacienteId === profissionalId) {
        throw new HttpsError(
          "failed-precondition",
          "Solicitação inválida.",
        );
      }

      const controleRef = this.db
        .collection("controleCodigosVinculo")
        .doc(pacienteId);
      const controleDoc = await transaction.get(controleRef);

      if (!controleDoc.exists || controleDoc.data()?.hashAtivo !== hash) {
        throw new HttpsError(
          "failed-precondition",
          "Este código não está mais ativo.",
        );
      }

      const vinculoId = `${profissionalId}_${pacienteId}`;
      const vinculoRef = this.db.collection("vinculos").doc(vinculoId);
      const vinculoDoc = await transaction.get(vinculoRef);

      if (vinculoDoc.exists) {
        throw new HttpsError(
          "already-exists",
          "Já existe uma solicitação ou vínculo.",
        );
      }

      transaction.create(vinculoRef, {
        profissionalId,
        pacienteId,
        status: "pendente",
        criadoEm: FieldValue.serverTimestamp(),
        atualizadoEm: FieldValue.serverTimestamp(),
      });

      transaction.update(codigoRef, {
        utilizado: true,
        utilizadoEm: FieldValue.serverTimestamp(),
      });

      return { vinculoId };
    });

    return {
      sucesso: true,
      vinculoId: resultado.vinculoId,
    };
  }

  async listarPacientesVinculados(
    profissionalId: string,
  ): Promise<{ pacientes: Array<{ id: string; nome: string }> }> {
    const profissionalDoc = await this.db
      .collection("usuarios")
      .doc(profissionalId)
      .get();
    const profissional = profissionalDoc.data();

    if (
      !profissionalDoc.exists ||
      profissional?.perfil !== "professional" ||
      profissional?.especialidade !== "Médico" ||
      profissional?.verificado !== true
    ) {
      throw new HttpsError(
        "permission-denied",
        "Somente médicos verificados podem consultar pacientes vinculados.",
      );
    }

    const vinculosSnapshot = await this.db
      .collection("vinculos")
      .where("profissionalId", "==", profissionalId)
      .where("status", "==", "ativo")
      .get();

    const pacientes = await Promise.all(
      vinculosSnapshot.docs.map(async (vinculoDoc) => {
        const pacienteId: unknown = vinculoDoc.data().pacienteId;

        if (typeof pacienteId !== "string") {
          return null;
        }

        const pacienteDoc = await this.db
          .collection("usuarios")
          .doc(pacienteId)
          .get();

        if (!pacienteDoc.exists || pacienteDoc.data()?.perfil !== "patient") {
          return null;
        }

        const nome: unknown = pacienteDoc.data()?.nome;

        return {
          id: pacienteId,
          nome:
            typeof nome === "string" && nome.trim()
              ? nome.trim()
              : "Paciente sem nome",
        };
      }),
    );

    return {
      pacientes: pacientes.filter(
        (paciente): paciente is { id: string; nome: string } =>
          paciente !== null,
      ),
    };
  }
}
