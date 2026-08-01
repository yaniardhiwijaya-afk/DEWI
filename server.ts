import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini Client safely
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not defined.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

// Health Check API
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", app: "Dewi Motor Jayapura" });
});

// AI Montir & Sparepart Consultant Endpoint
app.post("/api/gemini/consult", async (req, res) => {
  try {
    const { message, history, selectedMotor, catalogItems } = req.body;

    if (!message || typeof message !== "string") {
      res.status(400).json({ error: "Pesan tidak boleh kosong." });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `
Anda adalah "Kaka Montir Dewi Motor", asisten ahli mekanik & konsultan suku cadang kendaraan bermotor resmi di toko "Dewi Motor", Jayapura, Papua.

Tugas Anda:
1. Memberikan saran teknis, diagnosis kendala motor (seperti CVT gredek, rantai kendor, rem blong, v-belt putus, aki tekor, shockbreaker keras di jalan berlubang Jayapura/Sentani), dan rekomendasi suku cadang yang tepat.
2. Rekomendasikan produk sparepart yang relevan jika ada di catalog toko Dewi Motor Jayapura.
3. Gunakan bahasa Indonesia yang ramah, profesional, dan sedikit sentuhan sapaan khas Papua/Jayapura yang sopan dan akrab (seperti "Kaka", "Pace", "Mace", "Salam hangat dari Dewi Motor Abepura").
4. Jelaskan perbedaan suku cadang Original (AHM/YGP/SGP/Kawasaki) vs Aftermarket Berkualitas (Aspira, Federal, RCB, SSS, YSS, FDR, Maxxis, Shell, Motul) secara jujur dan jelas.
5. Berikan panduan tips perawatan kendaraan untuk kondisi geografis & cuaca di wilayah Jayapura, Sentani, Keerom, hingga Wamena.

Informasi Motor Pelanggan saat ini: ${selectedMotor || "Umum"}
Katalog Singkat Dewi Motor yang tersedia:
${catalogItems ? JSON.stringify(catalogItems.slice(0, 25)) : "Berbagai suku cadang Honda, Yamaha, Suzuki, Kawasaki (Mesin, CVT, Rem, Suspensi, Ban Tubeless, Oli, Aki, Aksesoris)"}

Format Jawaban:
- Jawaban teknis yang langsung ke sasaran dan mudah dipahami.
- Sebutkan estimasi gejala / penyebab kendala.
- Sebutkan suku cadang yang disarankan beserta alasan kecocokannya.
- Ajak pelanggan untuk langsung pesan via katalog / WhatsApp Dewi Motor Jayapura atau mampir ke toko di Abepura.
`;

    // Format conversation history for Gemini if available
    let promptText = message;
    if (history && Array.isArray(history) && history.length > 0) {
      const formattedHistory = history
        .map((h: { sender: string; text: string }) => `${h.sender === 'user' ? 'Pelanggan' : 'Kaka Montir'}: ${h.text}`)
        .join('\n');
      promptText = `Riwayat Diskusi Sebelumnya:\n${formattedHistory}\n\nPesan Terbaru Pelanggan: ${message}`;
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: promptText,
      config: {
        systemInstruction,
        temperature: 0.7,
      },
    });

    const replyText = response.text || "Maaf kaka, Kaka Montir sedang memproses data. Bisakah diulangi pertanyaan seputar motornya?";

    res.json({ reply: replyText });
  } catch (error: any) {
    console.error("Gemini Consult Error:", error);
    res.status(500).json({
      error: "Gagal menghubungkan ke Kaka Montir AI.",
      details: error?.message || "Terjadi kesalahan pada server.",
    });
  }
});

async function startServer() {
  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Dewi Motor Jayapura] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
