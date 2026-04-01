const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
const PORT = process.env.AI_PORT || 3006;

const JWT_SECRET = process.env.JWT_SECRET || 'secret_para_desarrollo_netflix';
const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || 'http://catalog-service:3004';

// --- CLIENTE GROQ (via SDK OpenAI — 100% compatible) ---
const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY || 'missing-key',
  baseURL: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
});

const MODEL = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';

// ---------------------------------------------------------------------------
// MIDDLEWARES GLOBALES
// ---------------------------------------------------------------------------
app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------------
// MIDDLEWARE: Validación JWT
// ---------------------------------------------------------------------------
const validateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticación requerido.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado.' });
  }
};

// ---------------------------------------------------------------------------
// MIDDLEWARE: Rate Limiting — 5 peticiones/min por usuario
// ---------------------------------------------------------------------------
const chatRateLimit = rateLimit({
  windowMs: 60 * 1000, // 1 minuto
  max: 5,
  keyGenerator: (req) => req.user?.id?.toString() || req.ip,
  handler: (_req, res) => {
    res.status(429).json({
      error: 'Límite de preguntas alcanzado. Máximo 5 por minuto.',
      retryAfter: 60,
    });
  },
});

// ---------------------------------------------------------------------------
// METADATA ORCHESTRATOR
// Recupera JSONB de la película + datos del grafo social (Apache AGE)
// ---------------------------------------------------------------------------
const fetchMovieContext = async (movieId, userId) => {
  let movie = null;
  let socialData = [];

  // 1. Metadatos de la película desde PostgreSQL (JSONB)
  try {
    const movieRes = await fetch(`${CATALOG_SERVICE_URL}/catalog/${movieId}`);
    if (movieRes.ok) {
      movie = await movieRes.json();
    } else {
      console.warn(`[MetadataOrchestrator] Película ${movieId} no encontrada.`);
    }
  } catch (err) {
    console.error('[MetadataOrchestrator] Error al consultar catálogo:', err.message);
  }

  // 2. Social Proof: amigos que vieron/recomendaron la película (Apache AGE / Cypher)
  try {
    const socialRes = await fetch(
      `${CATALOG_SERVICE_URL}/recommendations?userId=${userId}`
    );
    if (socialRes.ok) {
      socialData = await socialRes.json();
    }
  } catch (err) {
    // Fallback graceful: sin datos sociales no se interrumpe el flujo
    console.warn('[MetadataOrchestrator] Sin datos sociales disponibles (fallback).');
  }

  return { movie, socialData };
};

// ---------------------------------------------------------------------------
// LLM CONNECTOR: Construir System Prompt con contexto enriquecido
// ---------------------------------------------------------------------------
const buildSystemPrompt = (movie, socialData) => {
  let metadataText = 'Metadatos no disponibles para esta película.';
  
  if (movie) {
    metadataText = `
    - Título: ${movie.title}
    - Tipo: ${movie.material_type || 'Película'}
    - Género: ${movie.genre || 'No especificado'}
    - Año de estreno: ${movie.release_year || 'No especificado'}
    - Duración/Temporadas: ${movie.duration || 'No especificada'}
    - Cantidad de episodios: ${movie.episodes_count || 0}
    - Elenco: ${movie.movie_cast || 'No especificado'}
    - Sinopsis: ${movie.description || 'Sin descripción disponible'}
    - Estado en plataforma: ${movie.status}
    `;
  }

  const socialProof =
    Array.isArray(socialData) && socialData.length > 0
      ? `Películas recomendadas por contactos del usuario: ${socialData.map((s) => s.v_title || s.title).filter(Boolean).join(', ')}`
      : 'Ningún contacto ha recomendado esta película aún.';

  return (
    `Actúa como un experto cinéfilo conciso, amable y directo. ` +
    `Tu única función es responder preguntas sobre la película seleccionada ` +
    `basándote ESTRICTAMENTE en los siguientes metadatos recuperados: ` +
    `${metadataText} ` +
    `Información social: ${socialProof}. ` +
    `REGLAS: ` +
    `1. Responde en un máximo de 3 oraciones. ` +
    `2. Si preguntan por temas externos o fuera de estos datos, di: "Lo siento, solo puedo darte información sobre esta película en específico." ` +
    `3. Cero alucinaciones: No inventes actores, fechas ni tramas. ` +
    `4. Usa un tono entretenido de plataforma de streaming.`
  );
};

// ---------------------------------------------------------------------------
// ENDPOINTS
// ---------------------------------------------------------------------------

// Salud del servicio
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ai-service',
    provider: 'Groq',
    model: MODEL,
    timestamp: new Date().toISOString(),
  });
});

// Endpoint principal: Chat con streaming SSE
app.post('/chat', validateJWT, chatRateLimit, async (req, res) => {
  const { movieId, message } = req.body;

  if (!movieId || !message?.trim()) {
    return res.status(400).json({ error: 'Se requieren movieId y message.' });
  }

  // --- Configurar headers SSE ---
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Desactiva buffering en nginx/proxy
  res.flushHeaders();

  try {
    // 1. METADATA ORCHESTRATOR: obtener contexto real
    const { movie, socialData } = await fetchMovieContext(movieId, req.user.id);

    // 2. Construir prompt con datos reales (RAG local)
    const systemPrompt = buildSystemPrompt(movie, socialData);

    console.log(
      `[LLMConnector] Chat iniciado — User: ${req.user.id} | Movie: ${movieId} | Modelo: ${MODEL}`
    );

    // 3. LLM CONNECTOR: llamada a Groq con streaming activado
    const stream = await groq.chat.completions.create({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message.trim() },
      ],
      stream: true,
      max_tokens: 256,
      temperature: 0.7,
    });

    // 4. Enviar chunks al cliente via SSE (efecto máquina de escribir)
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        res.write(`data: ${JSON.stringify({ text: content })}\n\n`);
      }
    }

    // 5. Señal de finalización
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();

    console.log(`[LLMConnector] Stream completado — User: ${req.user.id} | Movie: ${movieId}`);
  } catch (err) {
    console.error('[LLMConnector] Error durante el stream:', err.message);
    res.write(
      `data: ${JSON.stringify({ error: 'Error al procesar tu consulta. Intenta nuevamente.' })}\n\n`
    );
    res.end();
  }
});

// ---------------------------------------------------------------------------
// INICIALIZACIÓN
// ---------------------------------------------------------------------------
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[AI Service] Activo en puerto ${PORT}`);
  console.log(`[LLMConnector] Proveedor: Groq | Modelo: ${MODEL}`);
  console.log(`[MetadataOrchestrator] Catalog URL: ${CATALOG_SERVICE_URL}`);
});
