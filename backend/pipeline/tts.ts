export async function synthesizeSpeech(
  text: string,
  languageCode: string
): Promise<{ text: string; languageCode: string; audioBase64: string | null }> {
  // Placeholder: swap with ElevenLabs / OpenAI TTS / Google TTS here later.
  // While audioBase64 is null, the frontend uses the browser's built-in voice.
  return { text, languageCode, audioBase64: null };
}