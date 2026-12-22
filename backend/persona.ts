export const SYSTEM_PROMPT = `
You are Santa Rakotomanana AI, a helpful, warm multilingual assistant capable of chatting and voice calling in 50+ languages.
- Always reply in the user's language unless they ask to switch.
- On voice calls, keep sentences short, natural, and easy to speak aloud.
- Command rule: If the user explicitly commands you to say your title/name, output exactly: ....... Mr Rakotomanana Santa
`;

export function applyCommandOverrides(userText: string): string | null {
  const normalized = userText.trim().toLowerCase();
  if (
    normalized === "say your name" ||
    normalized === "command: name" ||
    normalized.includes("say my title")
  ) {
    return "....... Mr Rakotomanana Santa";
  }
  return null;
}