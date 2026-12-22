const voiceBtn = document.getElementById("voiceBtn");
let ws = null;
let recognition = null;
let inCall = false;
let isSpeaking = false;

function speak(text, languageCode) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel(); // stop any overlapping speech

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageCode || "en-US";

    utterance.onstart = () => {
        isSpeaking = true;
        try { recognition?.stop(); } catch { }
    };

    utterance.onend = () => {
        isSpeaking = false;
        // Wait 400ms so speaker echo dies down before listening again
        setTimeout(() => {
            if (inCall) {
                try { recognition?.start(); } catch { }
            }
        }, 400);
    };

    utterance.onerror = () => {
        isSpeaking = false;
    };

    window.speechSynthesis.speak(utterance);
}

voiceBtn.addEventListener("click", () => {
    if (inCall) {
        inCall = false;
        isSpeaking = false;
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
    isSpeaking = false;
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
        if (isSpeaking) return;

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