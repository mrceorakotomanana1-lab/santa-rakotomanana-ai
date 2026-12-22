import express from "express";
import cors from "cors";
import path from "path";
import http from "http";
import { WebSocketServer } from "ws";
import dotenv from "dotenv";

import { SUPPORTED_LANGUAGES, resolveLanguage } from "./languages";
import { generateReply, type ChatTurn } from "./pipeline/llm";
import { synthesizeSpeech } from "./pipeline/tts";

dotenv.config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws/voice" });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(process.cwd(), "frontend")));

// In-memory conversation history (keeps the last 20 turns)
let chatHistory: ChatTurn[] = [];
const MAX_HISTORY = 20;

function saveTurn(userText: string, aiReply: string) {
    chatHistory.push({ role: "user", text: userText });
    chatHistory.push({ role: "model", text: aiReply });
    if (chatHistory.length > MAX_HISTORY) {
        chatHistory = chatHistory.slice(-MAX_HISTORY);
    }
}

// 1. Language list endpoint
app.get("/api/languages", (_req, res) => {
    res.json(SUPPORTED_LANGUAGES);
});

// 2. Text chat endpoint (with memory)
app.post("/api/chat", async (req, res) => {
    try {
        const { message, languageCode } = req.body as {
            message: string;
            languageCode?: string;
        };
        const userText = message || "";
        const lang = resolveLanguage(languageCode);
        const reply = await generateReply(userText, lang.name, chatHistory);
        saveTurn(userText, reply);
        res.json({ reply, language: lang });
    } catch (err: any) {
        console.error("Chat error:", err);
        res.status(500).json({ reply: `Server error: ${err?.message || "Check terminal"}` });
    }
});

// 3. Reset memory endpoint (for a Clear Chat button later)
app.post("/api/reset", (_req, res) => {
    chatHistory = [];
    res.json({ ok: true });
});

// 4. WebSocket voice endpoint (with memory + barge-in cancellation)
wss.on("connection", (ws) => {
    ws.on("message", async (raw) => {
        try {
            const payload = JSON.parse(raw.toString());
            if (payload.type === "cancel_turn") {
                return;
            }

            const userText = payload.text || "";
            const lang = resolveLanguage(payload.languageCode);
            const reply = await generateReply(userText, lang.name, chatHistory);
            saveTurn(userText, reply);
            const speech = await synthesizeSpeech(reply, lang.code);

            ws.send(JSON.stringify({ type: "ai_reply", ...speech }));
        } catch {
            ws.send(JSON.stringify({ type: "error", message: "Invalid voice payload" }));
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Santa Rakotomanana AI running at http://localhost:${PORT}`);
});