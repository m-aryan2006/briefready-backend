require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();
const corsOptions = {
  origin: 'https://briefready-frontend-lake.vercel.app', // Tumhara Vercel URL
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions)); // Preflight requests handle karne ke liye (Sabse Important)
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.post('/api/analyze', async (req, res) => {
  if (!req.body || !req.body.request) {
    return res.status(400).json({ error: "Please provide a 'request' field in JSON body." });
  }

  const { request } = req.body;

  if (request.length < 10) {
    return res.status(400).json({ error: "Request is too short to analyze." });
  }

  const prompt = `
    You are an expert project manager. Analyze the following project request and return a strictly formatted JSON object.
    
    The JSON must have exactly this structure:
    {
      "confirmed": ["list of clear facts stated in the request"],
      "unclear": [{"term": "vague word used", "reason": "why it is vague"}],
      "missing": ["list of important missing details like budget, timeline, page count, etc."],
      "deliverables": ["list of actionable items to be delivered"],
      "client_questions": ["list of 3-4 questions to ask the client based on missing/unclear info"]
    }
    
    Project Request:
    "${request}"
  `;

  // Models ki list (Fallback ke liye agar ek fail ho toh dusra try kare)
  const modelsToTry = [
    'gemini-3.5-flash-lite', 
    'gemini-3.5-flash', 
    'gemini-3.1-flash-lite'
  ];

  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      console.log(`Trying model: ${modelName}...`);
      
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json"
        }
      });

      const responseText = response.text;
      const parsedData = JSON.parse(responseText);
      
      console.log(`✅ Success with model: ${modelName}`);
      return res.json(parsedData); // Agar success, toh yahin se return kar jao

    } catch (error) {
      console.error(`❌ Model ${modelName} failed:`, error.message);
      lastError = error;
      // Agar error 503 (High demand) ya 404 (Not found) hai, toh loop agla model try karega
    }
  }

  // Agar saare models fail ho jayein
  console.error("=== ALL MODELS FAILED ===", lastError?.message);
  res.status(500).json({ error: "AI is currently experiencing high demand. Please try again in a minute." });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on http://localhost:${PORT}`));