import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import multer from "multer";
import fetch from "node-fetch";

dotenv.config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const port = 3000;
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

app.use(express.json());

app.get('/', (req, res) => {
  res.send(`
<h1>Google Gemini API Server</h1>
<p>Gunakan endpoint berikut untuk berinteraksi dengan API:</p>
<ul>
  <li><strong>POST /analyze-image</strong>: Analisa gambar dengan mengirimkan URL atau file gambar. Parameter: <code>image_url</code> atau file gambar dengan field name <code>image</code>, dan optional <code>prompt</code>.</li>
  <li><strong>GET /generate-text</strong>: Generate text berdasarkan prompt. Parameter: <code>prompt</code> atau <code>message</code>.</li>
  <li><strong>POST /generate-text</strong>: Generate text dengan mengirimkan JSON body. Parameter: <code>prompt</code>.</li>
</ul>    
`);
});

async function analyzeImageHandler(req, res) {
  try {
    const prompt = req.body?.prompt || req.query?.prompt || "Analisa gambar ini secara detail";
    const imageUrl = req.body?.image_url || req.query?.image_url;
    const imageFile = req.file; 

    let imagePart;

    if (imageFile) {
      imagePart = {
        inlineData: {
          data: imageFile.buffer.toString("base64"),
          mimeType: imageFile.mimetype,
        },
      };
    } else if (imageUrl) {
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        return res.status(400).json({ error: "Gagal mengambil gambar dari URL" });
      }
      const imageBuffer = await imageResponse.arrayBuffer();
      const mimeType = imageResponse.headers.get("content-type") || "image/jpeg";

      imagePart = {
        inlineData: {
          data: Buffer.from(imageBuffer).toString("base64"),
          mimeType: mimeType,
        },
      };
    } else {
      return res.status(400).json({ error: "Harap kirim image_url atau upload file gambar" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-lite",
      contents: [
        {
          parts: [imagePart, { text: prompt }],
        },
      ],
    });

    res.json({ text: response.text });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error menganalisa gambar", detail: error.message });
  }
}

async function generateTextHandler(req, res) {
  try {
    const prompt = req.body?.prompt || req.query?.prompt || req.query?.message;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-lite",
      contents: prompt,
    });
    res.json({ text: response.text });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Error generating text" });
  }
}

app.get('/generate-text', generateTextHandler);
app.post('/generate-text', generateTextHandler);

app.get('/analyze-image', analyzeImageHandler);
app.post('/analyze-image', upload.single("image"), analyzeImageHandler);

app.listen(port, () => {
  console.log(`Server berjalan di http://localhost:${port}`);
});
