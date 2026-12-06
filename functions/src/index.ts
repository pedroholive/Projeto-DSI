
import { getAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { VinculosService } from "./services/VinculosService.js";

initializeApp();

const db = getFirestore();
const vinculosService = new VinculosService(db);

// ======================================================
// 1. GERAR CÓDIGO DE VÍNCULO
// ======================================================

export const gerarCodigoVinculo = onCall(async (request) => {
  const pacienteId = request.auth?.uid;

  if (!pacienteId) {
    throw new HttpsError(
      "unauthenticated",
      "É necessário estar autenticado.",
    );
  }

  return vinculosService.gerarCodigoVinculo(pacienteId);
});

// ======================================================
// 2. SOLICITAR VÍNCULO POR CÓDIGO
// ======================================================

export const solicitarVinculoPorCodigo = onCall(async (request) => {
  const profissionalId = request.auth?.uid;

  if (!profissionalId) {
    throw new HttpsError(
      "unauthenticated",
      "É necessário estar autenticado.",
    );
  }

  return vinculosService.solicitarVinculoPorCodigo(
    profissionalId,
    request.data?.codigo,
  );
});

// ======================================================
// 3. LISTAR PACIENTES VINCULADOS AO MÉDICO
// ======================================================

export const listarPacientesVinculados = onCall(async (request) => {
  const profissionalId = request.auth?.uid;

  if (!profissionalId) {
    throw new HttpsError(
      "unauthenticated",
      "É necessário estar autenticado.",
    );
  }

  return vinculosService.listarPacientesVinculados(profissionalId);
});

// ======================================================
// 4. EXCLUIR CONTA DO PACIENTE
// ======================================================

// Exclusão executada apenas para o próprio paciente, após
// reautenticação. As remoções são repetíveis: uma falha pode
// ser retomada pela mesma conta.

export const excluirContaPaciente = onCall(
  { timeoutSeconds: 540 },
  async (request) => {
    const uid = request.auth?.uid;

    if (!uid) {
      throw new HttpsError(
        "unauthenticated",
        "Entre na sua conta.",
      );
    }

    if (request.data?.confirmar !== true) {
      throw new HttpsError(
        "invalid-argument",
        "Confirme a exclusão.",
      );
    }

    const autenticadoEm = Number(request.auth?.token.auth_time);
    const agora = Date.now() / 1000;

    if (
      !Number.isFinite(autenticadoEm) ||
      agora - autenticadoEm > 300 ||
      autenticadoEm > agora + 60
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Confirme sua senha novamente.",
      );
    }

    const perfilRef = db.collection("usuarios").doc(uid);
    const perfil = await perfilRef.get();

    if (perfil.data()?.perfil !== "patient") {
      throw new HttpsError(
        "permission-denied",
        "Operação exclusiva do paciente.",
      );
    }

    const filtros = [
      ["vinculos", "pacienteId"],
      ["codigosVinculo", "pacienteId"],
      ["glicemias", "userId"],
      ["medicamentos", "userId"],
      ["consultas", "userId"],
    ];

    for (const [colecao, campo] of filtros) {
      while (true) {
        const pagina = await db
          .collection(colecao)
          .where(campo, "==", uid)
          .limit(50)
          .get();

        if (pagina.empty) break;

        for (const documento of pagina.docs) {
          await db.recursiveDelete(documento.ref);
        }
      }
    }

    await db.recursiveDelete(
      db.collection("controleCodigosVinculo").doc(uid),
    );

    for (const subcolecao of await perfilRef.listCollections()) {
      await db.recursiveDelete(subcolecao);
    }

    await getAuth().deleteUser(uid);
    await perfilRef.delete();

    return { sucesso: true };
  },
);

// ======================================================
// 5. EXCLUIR CONTA PROFISSIONAL
// ======================================================

export const excluirContaProfissional = onCall(
  { timeoutSeconds: 540 },
  async (request) => {
    const uid = request.auth?.uid;

    if (!uid) {
      throw new HttpsError(
        "unauthenticated",
        "Entre na sua conta.",
      );
    }

    if (request.data?.confirmar !== true) {
      throw new HttpsError(
        "invalid-argument",
        "Confirme a exclusão.",
      );
    }

    const autenticadoEm = Number(request.auth?.token.auth_time);
    const agora = Date.now() / 1000;

    if (
      !Number.isFinite(autenticadoEm) ||
      agora - autenticadoEm > 300 ||
      autenticadoEm > agora + 60
    ) {
      throw new HttpsError(
        "failed-precondition",
        "Faça login novamente antes de excluir sua conta.",
      );
    }

    const perfilRef = db.collection("usuarios").doc(uid);
    const perfilDoc = await perfilRef.get();

    if (
      !perfilDoc.exists ||
      perfilDoc.data()?.perfil !== "professional"
    ) {
      throw new HttpsError(
        "permission-denied",
        "Operação exclusiva do profissional.",
      );
    }

    while (true) {
      const pagina = await db
        .collection("vinculos")
        .where("profissionalId", "==", uid)
        .limit(50)
        .get();

      if (pagina.empty) break;

      for (const documento of pagina.docs) {
        await db.recursiveDelete(documento.ref);
      }
    }

    let ultimaConsultaId: string | null = null;

    while (true) {
      let consulta = db
        .collection("consultas")
        .where("medicoId", "==", uid)
        .orderBy("__name__")
        .limit(50);

      if (ultimaConsultaId !== null) {
        consulta = consulta.startAfter(ultimaConsultaId);
      }

      const pagina = await consulta.get();

      if (pagina.empty) break;

      ultimaConsultaId = pagina.docs[pagina.docs.length - 1].id;

      for (const documento of pagina.docs) {
        if (documento.data().origem === "medico") {
          await db.recursiveDelete(documento.ref);
        }
      }
    }

    await db.recursiveDelete(
      db.collection("tentativasCodigoVinculo").doc(uid),
    );

    for (const subcolecao of await perfilRef.listCollections()) {
      await db.recursiveDelete(subcolecao);
    }

    await getAuth().deleteUser(uid);
    await perfilRef.delete();

    return {
      sucesso: true,
    };
  },
);
