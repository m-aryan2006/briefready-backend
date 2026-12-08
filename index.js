
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();

// ==========================================
// 1. CORS CONFIGURATION
// ==========================================

const allowedOrigins = [
  'https://briefready-frontend-lake.vercel.app',
  'http://localhost:5173'
];

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204
}));

// Express automatically handles OPTIONS preflight
// through the cors middleware above.

// ==========================================
// 2. BODY PARSER
// ==========================================

app.use(express.json({ limit: '1mb' }));

// ==========================================
// 3. GEMINI INITIALIZATION
// ==========================================

if (!process.env.GEMINI_API_KEY) {
  console.error('ERROR: GEMINI_API_KEY is missing!');
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// ==========================================
// 4. HEALTH CHECK
// ==========================================

app.get('/', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'BriefReady API is running!'
  });
});

// ==========================================
// 5. ANALYZE API
// ==========================================

app.post('/api/analyze', async (req, res) => {
  try {
    if (!req.body || typeof req.body.request !== 'string' || !req.body.request.trim()) {
      return res.status(400).json({
        error: "Please provide a valid 'request' field."
      });
    }

    const request = req.body.request.trim();

    // IMPORTANT:
    // Replace this prompt with your ORIGINAL full AI prompt.
    // The prompt in the code you shared was only a placeholder.

    const prompt = `
You are BriefReady, an expert project requirement analyst.

Analyze the following project request.

Your responsibilities:
1. Extract confirmed project requirements.
2. Identify unclear or ambiguous requirements.
3. Identify missing information.
4. Organize the requirements into a structured project brief.
5. Never invent facts that are not present in the original request.
6. Return valid JSON only.

Original project request:
${request}

Return a JSON object containing:
{
  "summary": "Project summary",
  "confirmedRequirements": [],
  "unclearRequirements": [],
  "missingInformation": [],
  "suggestedQuestions": [],
  "projectBrief": "Organized project brief"
}
`;

    const modelsToTry = [
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.1-flash-lite'
    ];

    let lastError = null;

    for (const modelName of modelsToTry) {
      try {
        console.log(`Trying Gemini model: ${modelName}`);

        const response = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: {
            responseMimeType: 'application/json'
          }
        });

        const result = JSON.parse(response.text);

        console.log(`Successfully analyzed using ${modelName}`);

        return res.status(200).json(result);

      } catch (error) {
        console.error(
          `Model ${modelName} failed:`,
          error.message
        );

        lastError = error;
      }
    }

    console.error('All Gemini models failed:', lastError);

    return res.status(500).json({
      error: 'AI is currently unavailable. Please try again later.'
    });

  } catch (error) {
    console.error('Analyze API Error:', error);

    return res.status(500).json({
      error: 'An internal server error occurred.'
    });
  }
});

// ==========================================
// 6. GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error('Server Error:', err.message);

  if (err instanceof SyntaxError && err.status === 400) {
    return res.status(400).json({
      error: 'Invalid JSON request body.'
    });
  }

  return res.status(500).json({
    error: 'Internal server error.'
  });
});

// ==========================================
// 7. SERVER START
// ==========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`BriefReady backend running on port ${PORT}`);
});
