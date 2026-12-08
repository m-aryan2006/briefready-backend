require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');

const app = express();

// 1. Manual CORS Middleware (Express 5 ke saath 100% compatible)
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "https://briefready-frontend-lake.vercel.app");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  
  // Preflight request (OPTIONS) ko turant 200 OK bhej do
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  next();
});

app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

app.post('/api/analyze', async (req, res) => {
  if (!req.body || !req.body.request) {
    return res.status(400).json({ error: "Please provide a 'request' field in JSON body." });
  }

  const { request } = req.body;
  const prompt = `... (Tumhara pura prompt yahan rahega, jo pehle tha) ... "${request}"`;
  
  const modelsToTry = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'];
  let lastError = null;

  for (const modelName of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });
      return res.json(JSON.parse(response.text));
    } catch (error) {
      console.error(`Model ${modelName} failed:`, error.message);
      lastError = error;
    }
  }
  res.status(500).json({ error: "AI is busy. Please try again." });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));