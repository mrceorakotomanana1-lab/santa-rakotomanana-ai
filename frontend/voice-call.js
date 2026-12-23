const voiceBtn = document.getElementById("voiceBtn");
let ws = null;
let recognition = null;
let inCall = false;
let isSpeaking = false;
let restartTimer = null;

function safeStopRecognition() {
    clearTimeout(restartTimer);
    if (!recognition) return;
    try {
        recognition.onresult = null;
        recognition.onend = null;
        recognition.abort(); // plus brutal et plus rapide que stop()
    } catch { }
}

function createAndStartRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || !inCall || isSpeaking) return;

    recognition = new SpeechRec();
    recognition.lang = langSelect.value;
    recognition.continuous = true; // évite les fins de phrases qui reviennent en boucle
    recognition.interimResults = true;

    recognition.onresult = (event) => {
        if (!inCall || isSpeaking) return;
        const transcript = event.results[event.results.length - 1][0].transcript.trim();
        if (!transcript) return;

        addMessage(transcript, "user");
        window.speechSynthesis.cancel();
        ws?.send(JSON.stringify({ type: "cancel_turn" }));
        ws?.send(
            JSON.stringify({
                type: "voice_text",
                text: transcript,
                languageCode: langSelect.value,
            })
        );
    };

    let shouldListen = false;
    let restartTimer = null;

    recognition.onend = () => {
        if (!shouldListen) return;
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
            if (!shouldListen) return;
            try {
                recognition.start();
            } catch { }
        }, 250);
    };

    recognition.onerror = () => {
        if (!inCall || isSpeaking) return;
        restartTimer = setTimeout(() => {
            if (inCall && !isSpeaking) createAndStartRecognition();
        }, 500);
    };

    try {
        recognition.start();
    } catch { }
}

function speak(text, languageCode) {
    if (!("speechSynthesis" in window)) return;

    isSpeaking = true;
    safeStopRecognition();
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageCode || "en-US";

    const finishSpeaking = () => {
        isSpeaking = false;
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
            if (inCall && !isSpeaking) {
                createAndStartRecognition();
            }
        }, 1000); // laisse la réverbération du haut-parleur passer
    };

    utterance.onend = finishSpeaking;
    utterance.onerror = finishSpeaking;

    window.speechSynthesis.speak(utterance);
}

voiceBtn.addEventListener("click", () => {
    if (inCall) {
        inCall = false;
        isSpeaking = false;
        safeStopRecognition();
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

    createAndStartRecognition();
});