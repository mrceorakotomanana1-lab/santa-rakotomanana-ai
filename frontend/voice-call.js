const voiceBtn = document.getElementById("voiceBtn");
let ws = null;
let recognition = null;
let inCall = false;

function speak(text, langCode) {
    window.speechSynthesis.cancel(); // Barge-in: stop previous speech
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode;
    window.speechSynthesis.speak(utter);
}

voiceBtn.addEventListener("click", () => {
    if (inCall) {
        inCall = false;
        recognition?.stop();
        ws?.close();
        window.speechSynthesis.cancel();
        voiceBtn.textContent = "Start Voice";
        return;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
        alert("Your browser does not support SpeechRecognition. Try Chrome.");
        return;
    }

    inCall = true;
    voiceBtn.textContent = "End Voice";

const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${protocol}//${location.host}/ws/voice`);
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        if (data.type === "ai_reply") {
            addMessage(data.text, "ai");
            speak(data.text, data.languageCode);
        }
    };

    recognition = new SpeechRec();
    recognition.lang = langSelect.value;
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
        const transcript = event.results[event.results.length - 1][0].transcript;
        addMessage(transcript, "user");
        window.speechSynthesis.cancel(); // Barge-in
        ws.send(JSON.stringify({ type: "cancel_turn" }));
        ws.send(
            JSON.stringify({
                type: "voice_text",
                text: transcript,
                languageCode: langSelect.value,
            })
        );
    };

    recognition.start();
});