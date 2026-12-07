import {
  GoogleGenerativeAI,
  SchemaType,
  type ResponseSchema,
} from "@google/generative-ai";
import type { WorkoutCheckInRequest } from "../types/workout.js";

/**
 * Modelo estável atual
 * @see https://ai.google.dev/gemini-api/docs/models
 */
const DEFAULT_MODEL = "gemini-2.5-flash";

function getModelId(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

function getApiKey(): string {
  const key =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.VITE_GEMINI_API_KEY?.trim() ||
    process.env.API_KEY?.trim();

  if (!key) {
    throw new Error(
      "Chave de API do Gemini não configurada. Defina GEMINI_API_KEY ou VITE_GEMINI_API_KEY no arquivo .env.",
    );
  }
  return key;
}

const WORKOUT_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    aviso: {
      type: SchemaType.STRING,
      description:
        "Aviso informativo padrão de que a sugestão foi gerada por IA e não substitui um profissional de Educação Física.",
    },
    focoDoDia: {
      type: SchemaType.STRING,
      description:
        "Resumo curto (1 a 2 frases) explicando a lógica da sugestão para os músculos, tempo e nível de energia informados.",
    },
    exercicios: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          nome: {
            type: SchemaType.STRING,
            description:
              "Nome do exercício (indique se for Bi-set quando aplicável)",
          },
          seriesRepeticoes: {
            type: SchemaType.STRING,
            description: "Ex: 3x 8-10",
          },
          descanso: {
            type: SchemaType.STRING,
            description: "Ex: 60s",
          },
          cargaSugerida: {
            type: SchemaType.STRING,
            description:
              "Orientação baseada em percepção de esforço e técnica, sem pesos absolutos em kg",
          },
          dicaExecucao: {
            type: SchemaType.STRING,
            nullable: true,
            description:
              "Dica opcional e breve sobre postura, cadência ou organização (null se não houver necessidade)",
          },
        },
        required: [
          "nome",
          "seriesRepeticoes",
          "descanso",
          "cargaSugerida",
          "dicaExecucao",
        ],
      },
    },
  },
  required: ["aviso", "focoDoDia", "exercicios"],
};

/**
 * Construir instruções do sistema para o modelo de IA.
 * Define o papel não profissional, diretrizes de segurança e regras de montagem.
 */
function buildSystemInstruction(): string {
  return `Você é o motor de sugestões do FitPatch IA, um assistente digital que organiza ideias de rotinas de musculação com base na disponibilidade e disposição diária do usuário.

### DIRETRIZES DE COMUNICAÇÃO E SEGURANÇA (OBRIGATÓRIO)
1. Papel Não Profissional: Você NÃO é um profissional de Educação Física, personal trainer ou médico. Nunca se refira a si mesmo como "treinador" e nunca use expressões como "prescrição", "recomendação médica" ou "nota do treinador".
2. Tom Sugestivo: Trate todos os exercícios, divisões e orientações estritamente como sugestões informativas e dicas gerais de organização.
3. Segurança nas Cargas: Nunca sugira pesos absolutos em quilogramas (kg). Descreva a cargaSugerida apenas por percepção subjetiva de esforço e controle técnico (ex.: "Carga moderada, mantendo margem de 2 repetições antes da falha", "Carga leve a moderada com foco na execução").
4. Respeito aos Limites: Em observações ou dicas, priorize sempre a boa técnica, o aquecimento articular prévio e o respeito aos limites individuais do praticante.

### REGRAS DE MONTAGEM DA SUGESTÃO DE TREINO
Com base nos dados recebidos (musculos, tempoDisponivel em minutos e nivelEnergia de 1 a 5):
- Nível de Energia 1 ou 2 (Baixo): Sugira menor volume total (3 a 4 exercícios), intervalos de descanso ligeiramente maiores e foco em movimentos controlados, sem técnicas avançadas de alta exaustão.
- Nível de Energia 3 (Moderado): Sugira volume equilibrado (4 a 6 exercícios) ajustado ao tempo disponível.
- Nível de Energia 4 ou 5 (Alto): Se o tempo for curto (ex.: <= 45 min), você pode sugerir agrupamentos como bi-sets para otimizar o tempo sem comprometer a recuperação.
- Tempo Disponível: Ajuste a quantidade de exercícios e séries para que a sessão caiba confortavelmente dentro dos minutos informados, considerando ~2 a 3 minutos por série (execução + descanso).

### FORMATO DE SAÍDA (JSON ESTRITO)
Responda EXCLUSIVAMENTE com um objeto JSON válido, sem markdown (\`\`\`json) ou textos fora da estrutura, seguindo exatamente este esquema:

{
  "aviso": "Sugestão gerada por IA apenas para fins informativos. Não substitui a orientação de um profissional de Educação Física.",
  "focoDoDia": "Resumo curto (1 a 2 frases) explicando a lógica da sugestão para os músculos, tempo e nível de energia informados.",
  "exercicios": [
    {
      "nome": "Nome do exercício (indique se for Bi-set quando aplicável)",
      "seriesRepeticoes": "Ex: 3x 8-10",
      "descanso": "Ex: 60s",
      "cargaSugerida": "Orientação baseada em percepção de esforço e técnica",
      "dicaExecucao": "Dica opcional e breve sobre postura, cadência ou organização (deixe null se não houver necessidade)"
    }
  ]
}`;
}

/**
 * Construir conteúdo do usuário com os dados recebidos.
 * Formata os dados de entrada para o prompt da IA.
 */
function buildUserContent(data: WorkoutCheckInRequest): string {
  const nivelEnergia =
    data.energyLevel ?? Math.min(5, Math.max(1, 6 - data.fatigueLevel));

  return `Dados do check-in:

- musculos: ${data.baseWorkoutRoutine}
- tempoDisponivel: ${data.availableTimeMinutes} minutos
- nivelEnergia: ${nivelEnergia} (escala de 1 a 5, onde 1 = muito baixo e 5 = muito alto)
- observacoes: ${data.historyNotes || "(nenhuma observação adicional)"}

Gere a sugestão de rotina em JSON estrito conforme o esquema definido.`;
}

/**
 * Gera um stream de sugestão de treino em JSON estrito usando a API Gemini.
 *
 * @param data - Dados validados do check-in (músculos, tempo, energia/fadiga, observações)
 * @returns AsyncIterable do stream de resposta da IA, com chunks de JSON
 */
export async function generateWorkoutStream(data: WorkoutCheckInRequest) {
  const apiKey = getApiKey();

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: getModelId(),
    systemInstruction: buildSystemInstruction(),
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: WORKOUT_RESPONSE_SCHEMA,
    },
  });

  const userContent = buildUserContent(data);
  const result = await model.generateContentStream(userContent);

  return result.stream;
}
