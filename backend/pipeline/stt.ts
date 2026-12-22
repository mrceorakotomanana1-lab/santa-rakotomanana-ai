import { Buffer } from "node:buffer";

export async function transcribeAudio(
  _audioBuffer: Buffer,
  languageCode: string
): Promise<string> {
  // Placeholder: swap in Whisper / Deepgram / Google STT here later
  return `[Voice transcript received in ${languageCode}]`;
}