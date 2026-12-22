import "dotenv/config";
import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT, applyCommandOverrides } from "../persona";

export type ChatTurn = {
    role: "user" | "model";
    text: string;
};

const MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-2.0-flash",
];

export async function generateReply(
    userText: string,
    languageName: string,
    history: ChatTurn[] = []
): Promise<string> {
    // 1. Check hard command rules first
    const override = applyCommandOverrides(userText);
    if (override) return override;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        return "ERROR: GEMINI_API_KEY is missing in your .env file!";
    }

    const ai = new GoogleGenAI({ apiKey });

    // Format previous messages + the new message for Gemini
    const contents = [
        ...history.map((turn) => ({
            role: turn.role,
            parts: [{ text: turn.text }],
        })),
        {
            role: "user" as const,
            parts: [{ text: userText }],
        },
    ];

    let lastError: any = null;

    for (const model of MODELS) {
        try {
            const response = await ai.models.generateContent({
                model,
                contents,
                config: {
                    systemInstruction: `${SYSTEM_PROMPT}\nRespond strictly in ${languageName}.`,
                },
            });

            if (response.text) return response.text;
        } catch (err: any) {
            lastError = err;
            console.warn(
                `Model ${model} failed (${err?.status || err?.code}), trying next...`
            );
        }
    }

    console.error("All Gemini models failed:", lastError);
    return `AI Error: All models are currently busy. Please try again in a few seconds.`;
}