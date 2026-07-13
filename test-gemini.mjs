import dotenv from "dotenv";
dotenv.config();
import { GoogleGenAI } from "@google/genai";

const key = process.env.GEMINI_API_KEY;
console.log("Key loaded:", key ? key.substring(0, 12) + "..." : "NOT SET");

if (!key) process.exit(1);

const ai = new GoogleGenAI({ apiKey: key });

try {
  const r = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: [{ role: "user", parts: [{ text: "Reply with just: OK" }] }]
  });
  console.log("✅ Gemini works! Response:", r.text.trim());
} catch (e) {
  console.error("❌ Gemini error:", e.message);
}
