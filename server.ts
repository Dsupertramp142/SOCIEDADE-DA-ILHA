import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const RULE_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Titulo curto e claro da regra ou catastrofe em portugues (max 5 palavras).',
    },
    category: {
      type: 'string',
      enum: ['lei', 'economia', 'ambiente', 'catastrofe', 'ritual'],
    },
    durationYears: {
      type: ['integer', 'null'],
      description: 'Duracao em anos se temporaria (ex: inverno de 2 anos = 2). Use null se permanente.',
    },
    explanation: {
      type: 'string',
      description: 'Resumo claro em portugues de como essa regra altera as equacoes da simulacao.',
    },
    worldModifiers: {
      type: 'object',
      properties: {
        singleWaterSource: { type: 'boolean' },
        waterRegenMultiplier: { type: 'number' },
        foodRegenMultiplier: { type: 'number' },
        climateSeverity: {
          type: 'string',
          enum: ['normal', 'frio_extremo', 'seca_severa', 'tempestades'],
        },
        shelterDamageRate: { type: 'number' },
        diseaseOutbreak: {
          type: ['object', 'null'],
          properties: {
            name: { type: 'string' },
            contagiousness: { type: 'number' },
            lethality: { type: 'number' },
            targetBias: { type: 'string', enum: ['todos', 'idosos', 'jovens', 'praia'] },
          },
          required: ['name', 'contagiousness', 'lethality', 'targetBias'],
        },
      },
      required: ['singleWaterSource', 'waterRegenMultiplier', 'foodRegenMultiplier', 'climateSeverity', 'shelterDamageRate'],
    },
    societyModifiers: {
      type: 'object',
      properties: {
        theftAllowed: { type: 'boolean' },
        forcedEqualSharing: { type: 'boolean' },
        privatePropertyStrict: { type: 'boolean' },
        hereditaryLeadership: { type: 'boolean' },
        banViolenceMultiplier: { type: 'number' },
        stealOffset: { type: 'number' },
        shareOffset: { type: 'number' },
        attackOffset: { type: 'number' },
        buildOffset: { type: 'number' },
        rebelOffset: { type: 'number' },
        fishOffset: { type: 'number' },
      },
      required: [
        'theftAllowed',
        'forcedEqualSharing',
        'privatePropertyStrict',
        'hereditaryLeadership',
        'banViolenceMultiplier',
      ],
    },
    annualTrigger: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['none', 'exile_poorest', 'exile_weakest', 'tax_richest', 'sacrifice_oldest', 'grant_food_aid'],
        },
        minPopulation: { type: 'integer' },
        description: { type: 'string' },
      },
      required: ['type', 'minPopulation', 'description'],
    },
  },
  required: ['title', 'category', 'durationYears', 'explanation', 'worldModifiers', 'societyModifiers', 'annualTrigger'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/interpret-rule', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      res.status(400).json({ error: 'Descreva uma regra ou acontecimento antes de enviar.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY nao configurada no ambiente do servidor. Verifique o painel Settings > Secrets ou utilize uma das regras pre-definidas.',
      });
      return;
    }

    try {
      const systemInstruction = `Voce e o compilador matematico do simulador de sociedade "Ilha Autonoma".
Sua tarefa e traduzir uma regra, lei, ritual ou catastrofe descrita pelo usuario em portugues para parametros numericos e gatilhos seguros do motor matematico.

Regras de mapeamento:
- "apenas uma fonte de agua" / "agua unica" -> worldModifiers.singleWaterSource = true, waterRegenMultiplier = 0.65.
- "seca" -> climateSeverity = "seca_severa", waterRegenMultiplier = 0.35, foodRegenMultiplier = 0.65.
- "inverno rigoroso" / "neve" / "frio extremo" -> climateSeverity = "frio_extremo", foodRegenMultiplier = 0.45.
- "terremoto" / "tempestade" / "furacao" -> shelterDamageRate entre 0.35 e 0.85, climateSeverity = "tempestades" se tempestade.
- "doenca" / "peste" / "febre" / "epidemia" -> preencha diseaseOutbreak com nome criativo em portugues, contagiousness (0.15 a 0.65) e lethality (0.04 a 0.35).
- "roubar e permitido" / "sem leis contra furto" -> societyModifiers.theftAllowed = true, stealOffset = 22.
- "dividir tudo igualmente" / "comunismo" / "compartilhamento obrigatorio" -> societyModifiers.forcedEqualSharing = true, shareOffset = 20.
- "propriedade privada" / "cada um por si" -> societyModifiers.privatePropertyStrict = true, shareOffset = -15.
- "lideranca hereditaria" / "monarquia" -> societyModifiers.hereditaryLeadership = true.
- "proibir violencia" / "paz estrita" -> banViolenceMultiplier = 2.5, attackOffset = -25.
- "todo ano o mais pobre e expulso/mandado embora" -> annualTrigger.type = "exile_poorest", minPopulation = 5.
- "todo ano o mais fraco e expulso" -> annualTrigger.type = "exile_weakest", minPopulation = 5.
- "imposto sobre os mais ricos" -> annualTrigger.type = "tax_richest", minPopulation = 4.
- "sacrificio dos idosos" -> annualTrigger.type = "sacrifice_oldest", minPopulation = 6.
- "ajuda divina de alimentos" / "abundancia" -> annualTrigger.type = "grant_food_aid" ou foodRegenMultiplier = 1.6.
- Padroes neutros quando nao citados: singleWaterSource=false, waterRegenMultiplier=1, foodRegenMultiplier=1, climateSeverity="normal", shelterDamageRate=0, diseaseOutbreak=null, theftAllowed=false, forcedEqualSharing=false, privatePropertyStrict=false, hereditaryLeadership=false, banViolenceMultiplier=1, offsets=0, annualTrigger.type="none".`;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Regra ou acontecimento solicitado pelo criador da ilha: "${prompt}"`,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RULE_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'A IA nao retornou uma interpretacao valida.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      const sm = parsed.societyModifiers ?? {};
      const actionScoreOffsets: Record<string, number> = {};
      if (typeof sm.stealOffset === 'number' && sm.stealOffset !== 0) actionScoreOffsets.steal = sm.stealOffset;
      if (typeof sm.shareOffset === 'number' && sm.shareOffset !== 0) actionScoreOffsets.share_food = sm.shareOffset;
      if (typeof sm.attackOffset === 'number' && sm.attackOffset !== 0) actionScoreOffsets.attack = sm.attackOffset;
      if (typeof sm.buildOffset === 'number' && sm.buildOffset !== 0) actionScoreOffsets.build_shelter = sm.buildOffset;
      if (typeof sm.rebelOffset === 'number' && sm.rebelOffset !== 0) actionScoreOffsets.rebel = sm.rebelOffset;
      if (typeof sm.fishOffset === 'number' && sm.fishOffset !== 0) actionScoreOffsets.fish = sm.fishOffset;

      res.json({
        title: parsed.title,
        category: parsed.category,
        durationYears: parsed.durationYears,
        explanation: parsed.explanation,
        modifiers: {
          worldModifiers: {
            singleWaterSource: Boolean(parsed.worldModifiers?.singleWaterSource),
            waterRegenMultiplier: Number(parsed.worldModifiers?.waterRegenMultiplier ?? 1),
            foodRegenMultiplier: Number(parsed.worldModifiers?.foodRegenMultiplier ?? 1),
            climateSeverity: parsed.worldModifiers?.climateSeverity ?? 'normal',
            shelterDamageRate: Number(parsed.worldModifiers?.shelterDamageRate ?? 0),
            diseaseOutbreak: parsed.worldModifiers?.diseaseOutbreak ?? null,
          },
          societyModifiers: {
            theftAllowed: Boolean(sm.theftAllowed),
            forcedEqualSharing: Boolean(sm.forcedEqualSharing),
            privatePropertyStrict: Boolean(sm.privatePropertyStrict),
            hereditaryLeadership: Boolean(sm.hereditaryLeadership),
            banViolenceMultiplier: Number(sm.banViolenceMultiplier ?? 1),
            actionScoreOffsets,
          },
          annualTrigger: {
            type: parsed.annualTrigger?.type ?? 'none',
            minPopulation: Number(parsed.annualTrigger?.minPopulation ?? 5),
            description: parsed.annualTrigger?.description ?? '',
          },
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido ao interpretar regra.';
      console.error('Erro em /api/interpret-rule:', err);
      res.status(500).json({
        error: `Falha ao traduzir regra com Gemini (${message}). Verifique sua chave em Settings > Secrets.`,
      });
    }
  });

  app.post('/api/narrate-event', async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const causalNote = typeof req.body?.causalNote === 'string' ? req.body.causalNote.trim() : '';
    const tone = typeof req.body?.tone === 'string' ? req.body.tone.trim() : 'dramatico';
    const context = typeof req.body?.context === 'string' ? req.body.context.trim() : '';

    if (!title) {
      res.status(400).json({ error: 'Evento invalido para narracao.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY nao configurada no ambiente do servidor.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Evento ocorrido na ilha:
Titulo: ${title}
Fato objetivo: ${description}
Causa real calculada: ${causalNote}
Contexto dos personagens envolvidos: ${context || 'Habitantes da ilha'}
Tom pedido: ${tone}

Escreva uma pequena cronica envolvente em portugues (3 a 4 frases no maximo) narrando esse acontecimento com emocao e fidelidade estrita aos fatos acima, sem inventar mortes ou recursos que nao aconteceram.`,
        system_instruction:
          'Voce e o cronista observador da Ilha Autonoma. Narre apenas os fatos reais informados, mantendo rigor documental com linguagem humana marcante.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const chronicle = interaction.output_text?.trim();
      if (!chronicle) {
        res.status(502).json({ error: 'A IA nao gerou texto para este evento.' });
        return;
      }

      res.json({ chronicle });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido ao narrar evento.';
      res.status(500).json({
        error: `Falha ao expandir cronica com Gemini (${message}).`,
      });
    }
  });

  app.post('/api/narrate-chapter', async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const period = typeof req.body?.period === 'string' ? req.body.period.trim() : '';
    const turningPoint = typeof req.body?.turningPoint === 'string' ? req.body.turningPoint.trim() : '';
    const facts = typeof req.body?.facts === 'string' ? req.body.facts.trim() : '';
    const avatarExcerpt = typeof req.body?.avatarExcerpt === 'string' ? req.body.avatarExcerpt.trim() : '';

    if (!title || !facts) {
      res.status(400).json({ error: 'Capitulo invalido para narracao.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY nao configurada no ambiente do servidor.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Capitulo da Historia da Ilha Autonoma:
Titulo: ${title}
Periodo: ${period}
Ponto de virada: ${turningPoint}
Fatos consolidados do periodo:
${facts}
${avatarExcerpt ? `Trecho do Avatar #101: ${avatarExcerpt}` : ''}

Reescreva esse capitulo em portugues como uma pagina de livro envolvente e continua (3 paragrafos curtos), mantendo fidelidade total aos nomes, datas, descobertas, perdas e conflitos informados, sem inventar fatos novos.`,
        system_instruction:
          'Voce e o historiador-chefe da Ilha Autonoma. Transforme fatos reais da simulacao em narrativa fluida, humana e progressiva, sem inventar personagens ou eventos.',
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const prose = interaction.output_text?.trim();
      if (!prose) {
        res.status(502).json({ error: 'A IA nao gerou texto para este capitulo.' });
        return;
      }

      res.json({ prose });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido ao narrar capitulo.';
      res.status(500).json({
        error: `Falha ao narrar capitulo com Gemini (${message}).`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ilha Autonoma server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
