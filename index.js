require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();

// 1. CORS Setup (Sabse strict aur safe)
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// 2. OPTIONS request ko handle karna (Preflight Fix)
app.options('*', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.status(200).send();
});

app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.post('/api/analyze', async (req, res) => {
  if (!req.body || !req.body.request) {
    return res.status(400).json({ error: "Please provide a 'request' field in JSON body." });
  }

  const { request } = req.body;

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

  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      console.log(`Trying model: ${modelName}...`);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });

      const parsedData = JSON.parse(response.text);
      console.log(`✅ Success with model: ${modelName}`);
      return res.json(parsedData); 

    } catch (error) {
      console.error(`❌ Model ${modelName} failed:`, error.message);
      lastError = error;
    }
  }

  // Agar sab fail ho jaye
  res.status(500).json({ error: "AI is currently experiencing high demand. Please try again in a minute." });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));