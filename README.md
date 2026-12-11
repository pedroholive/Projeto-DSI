# HealthSync

### Acompanhamento de indicadores relacionados à saúde cardiometabólica

![Expo](https://img.shields.io/badge/Expo-~54.0-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-12-FFCA28?logo=firebase&logoColor=black)

## Sobre o projeto

O **HealthSync** é uma aplicação mobile (com versão web) que apoia o acompanhamento de indicadores de saúde cardiometabólica, principalmente **glicemia** e **pressão arterial**. O paciente registra suas medições, medicamentos e consultas e pode compartilhar o acompanhamento com o seu médico, por meio de um vínculo que ele mesmo autoriza.

O projeto tem uma parte de ciência de dados (análise do NHANES, clusterização e classificação de risco), mantida em repositório próprio. A triagem por machine learning dentro do aplicativo não foi implementada e está listada como trabalho futuro.

> O HealthSync tem caráter acadêmico e informativo e não substitui diagnóstico, acompanhamento ou orientação de profissionais de saúde.

## Funcionalidades

### Paciente
- cadastro, login e recuperação de senha;
- registro de glicemia, com contexto da medição, histórico e gráfico filtrável por período;
- registro de pressão arterial, com classificação pelas Diretrizes Brasileiras de Hipertensão e avaliação de controle na semana;
- validação de valores improváveis (glicemia de 20 a 600 mg/dL; sistólica de 60 a 260 e diastólica de 30 a 160 mmHg);
- medicamentos com horários, confirmação de doses e cálculo de adesão aos últimos 7 dias;
- consultas, com endereço, mapa com filtros e rota até o local;
- vínculo com médicos por código temporário, aceito ou recusado pelo paciente;
- alertas do médico em tempo real;
- carrossel de dicas de saúde na tela inicial;
- perfil, com troca de e-mail e senha e exclusão de conta.

### Médico
- vínculo com pacientes por código;
- lista de pacientes vinculados, com glicemia e pressão de cada um;
- alertas automáticos a partir das últimas medições;
- envio de alertas ao paciente, com nível de gravidade;
- agendamento de consultas para o paciente e mapa de consultas com filtro por paciente.

### Trabalhos futuros
- triagem de risco com machine learning no aplicativo;
- notificações locais de medicamentos;
- registro de exames;
- uso offline.

## Tecnologias

**Aplicação:** React Native, Expo (expo-router) e TypeScript.

**Backend:** Firebase Authentication, Cloud Firestore e Cloud Functions (código do vínculo médico–paciente e exclusão de conta), com regras de segurança do Firestore.

**Mapas:** `react-native-maps` no celular, Leaflet com OpenStreetMap na web e Nominatim para converter endereços em coordenadas.

**Qualidade:** testes automatizados (`node:test` com `tsx`) e testes das regras do Firestore.

**Ferramentas:** Git, GitHub e Visual Studio Code.

## Arquitetura

O código segue orientação a objetos com composição:
- `domain/`: entidades com validação e regras de negócio (por exemplo, registros de glicemia e pressão, consultas, adesão e avaliação de pressão);
- `services/`: casos de uso e repositórios, que acessam o Firestore por interfaces e recebem seus colaboradores pelo construtor;
- `app/` e `components/`: telas e componentes React.

## Estrutura do projeto

```text
healthsync-app/
├── app/             telas e rotas (expo-router): (auth), (tabs), (paciente), (medico)
├── components/      componentes reutilizáveis (mapas, medicamentos, consultas, ui)
├── domain/          entidades e regras de negócio
├── services/        casos de uso, repositórios e integração com Firebase
├── functions/       Cloud Functions (vínculo médico–paciente, exclusão de conta)
├── tests/           testes automatizados
├── assets/          imagens, ícones e recursos visuais
├── firestore.rules  regras de segurança do Firestore
└── README.md
```

## Como executar

```bash
npm install
npx expo start          # abre o Metro; use "w" para web ou o app Expo Go
```

É preciso configurar o Firebase do projeto em `firebaseConfig.ts`.

Testes:

```bash
npx tsx --test tests/poo-*.test.ts
```
