
"""Etapa 2 — Correção de importações do HealthSync."""

from pathlib import Path
import re
import sys

RAIZ = Path(__file__).resolve().parent

# Arquivo e referências que precisam ser corrigidas.
CORRECOES = {
    "components/home/carrossel.tsx": [
        ("../assets/images/carrossel/",
         "../../assets/images/carrossel/"),
    ],
    "app/(auth)/cadastro.tsx": [
        ("../firebaseConfig", "@/firebaseConfig"),
        ("../assets/images/logo-healthsync.png",
         "../../assets/images/logo-healthsync.png"),
    ],
    "app/(paciente)/editar-pressao.tsx": [
        ("../firebaseConfig", "@/firebaseConfig"),
    ],
    "app/(paciente)/novo-registro.tsx": [
        ("../firebaseConfig", "@/firebaseConfig"),
        ("../services/glicemiaService",
         "@/services/glicemiaService"),
    ],
    "app/(medico)/alertas-medico.tsx": [
        ("../firebaseConfig", "@/firebaseConfig"),
        ("../services/alertasService",
         "@/services/alertasService"),
        ("../services/alertasVisualizadosService",
         "@/services/alertasVisualizadosService"),
    ],
    "app/(medico)/pressao-profissional.tsx": [
        ("../firebaseConfig", "@/firebaseConfig"),
        ("../services/pacientesVinculadosService",
         "@/services/pacientesVinculadosService"),
    ],
    "app/(medico)/medico-home.tsx": [
        ("../firebaseConfig", "@/firebaseConfig"),
        ("../services/pacientesVinculadosService",
         "@/services/pacientesVinculadosService"),
        ("../services/alertasService",
         "@/services/alertasService"),
        ("../services/alertasVisualizadosService",
         "@/services/alertasVisualizadosService"),
    ],
}

# Confirma que o script está na raiz do projeto.
if not (RAIZ / "package.json").is_file():
    sys.exit(
        "ERRO: coloque este arquivo na raiz do Projeto-DSI."
    )

# Confirma que a Etapa 1 foi realizada.
faltando = [
    caminho
    for caminho in CORRECOES
    if not (RAIZ / caminho).is_file()
]

if faltando:
    print("ERRO: existem arquivos fora dos locais esperados.")
    print("Nenhum arquivo foi alterado.")
    for caminho in faltando:
        print("Não encontrado:", caminho)
    sys.exit(1)

arquivos_alterados = 0
referencias_corrigidas = 0

# Corrige as referências sem modificar outros códigos.
for caminho, regras in CORRECOES.items():
    arquivo = RAIZ / caminho
    original = arquivo.read_bytes().decode("utf-8")
    atualizado = original
    total_arquivo = 0

    for antigo, novo in regras:
        padrao = re.compile(
            r"([\"'])" + re.escape(antigo) + r"([^\"']*)\1"
        )

        def trocar(match):
            return (
                match.group(1)
                + novo
                + match.group(2)
                + match.group(1)
            )

        atualizado, quantidade = padrao.subn(
            trocar, atualizado
        )
        total_arquivo += quantidade

    if atualizado != original:
        arquivo.write_bytes(atualizado.encode("utf-8"))
        arquivos_alterados += 1
        referencias_corrigidas += total_arquivo
        print(
            f"CORRIGIDO: {caminho} "
            f"({total_arquivo} referência(s))"
        )
    else:
        print(f"SEM ALTERAÇÃO: {caminho}")

# Procura importações locais que ainda apontem
# para arquivos inexistentes.
print("\nVerificando as referências locais...")

importacao = re.compile(
    r"(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*)"
    r"([\"'])([^\"']+)\1"
)

extensoes = (
    ".ts", ".tsx", ".js", ".jsx",
    ".json", ".png", ".jpg", ".jpeg"
)

nao_encontradas = []

arquivos = (
    sorted((RAIZ / "app").rglob("*.tsx"))
    + sorted((RAIZ / "components").rglob("*.tsx"))
)

for arquivo in arquivos:
    linhas = arquivo.read_text(
        encoding="utf-8"
    ).splitlines()

    for numero, linha in enumerate(linhas, 1):
        for item in importacao.finditer(linha):
            caminho = item.group(2)

            if not caminho.startswith(
                ("./", "../", "@/")
            ):
                continue

            if caminho.startswith("@/"):
                destino = RAIZ / caminho[2:]
            else:
                destino = arquivo.parent / caminho

            destino = destino.resolve()

            opcoes = [destino]
            opcoes += [
                Path(str(destino) + ext)
                for ext in extensoes
            ]
            opcoes += [
                destino / ("index" + ext)
                for ext in (".ts", ".tsx", ".js")
            ]

            if not any(
                opcao.exists() for opcao in opcoes
            ):
                nao_encontradas.append(
                    f"{arquivo.relative_to(RAIZ)}:"
                    f"{numero}: {caminho}"
                )

print(
    f"\nConcluído: {arquivos_alterados} arquivo(s), "
    f"{referencias_corrigidas} referência(s) corrigida(s)."
)

if nao_encontradas:
    print("\nATENÇÃO: referências para revisar:")
    for detalhe in nao_encontradas:
        print(detalhe)
    sys.exit(1)

print(
    "\nOK: nenhuma referência local quebrada "
    "encontrada na verificação estática."
)
print("Próximo passo: executar npx tsc --noEmit.")
