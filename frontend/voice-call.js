(() => {
const voiceBtn = document.getElementById("voiceBtn");
const getLangSelect = () => document.getElementById("languageSelect");

let ws = null;
let recognition = null;
let inCall = false;
let isSpeaking = false;
let shouldListen = false;
let restartTimer = null;
let pingTimer = null;
let pendingWsMessages = [];
let lastFinalIndex = 0;

function clearTimers() {
    clearTimeout(restartTimer);
    restartTimer = null;
    clearInterval(pingTimer);
    pingTimer = null;
}

function safeStopRecognition() {
    clearTimeout(restartTimer);
    restartTimer = null;
    if (!recognition) return;
    try {
        recognition.onresult = null;
        recognition.onend = null;
        recognition.onerror = null;
        recognition.abort();
    } catch { }
    recognition = null;
}

function flushPendingWsMessages() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    while (pendingWsMessages.length > 0) {
        ws.send(pendingWsMessages.shift());
    }
}

function sendWsPayload(payload, { queueWhenConnecting = true } = {}) {
    const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
        return true;
    }
    if (queueWhenConnecting && ws && ws.readyState === WebSocket.CONNECTING) {
        pendingWsMessages.push(raw);
        return true;
    }
    return false;
}

function scheduleRecognitionRestart(delayMs = 250) {
    clearTimeout(restartTimer);
    if (!inCall || !shouldListen || isSpeaking) return;

    restartTimer = setTimeout(() => {
        if (!inCall || !shouldListen || isSpeaking) return;
        startRecognition();
    }, delayMs);
}

function startRecognition() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec || !inCall || !shouldListen || isSpeaking) return;

    safeStopRecognition();
    lastFinalIndex = 0;

    const rec = new SpeechRec();
    rec.lang = getLangSelect()?.value || "en-US";
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
        if (!inCall || !shouldListen || isSpeaking) return;

        let finalChunks = [];
        const startIdx = Math.max(event.resultIndex, lastFinalIndex);

        for (let i = startIdx; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal) {
                const piece = result[0]?.transcript?.trim();
                if (piece) finalChunks.push(piece);
                lastFinalIndex = i + 1;
            }
        }

        const transcript = finalChunks.join(" ").trim();
        if (!transcript) return;

        addMessage(transcript, "user");
        window.speechSynthesis?.cancel();

        sendWsPayload({ type: "cancel_turn" }, { queueWhenConnecting: false });
        sendWsPayload(
            {
                type: "voice_text",
                text: transcript,
                languageCode: langSelect?.value || "en-US",
            },
            { queueWhenConnecting: true }
        );
    };

    rec.onend = () => {
        if (!inCall || !shouldListen || isSpeaking) return;
        scheduleRecognitionRestart(250);
    };

    rec.onerror = (event) => {
        if (!inCall || !shouldListen || isSpeaking) return;
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
            endVoiceCall();
            return;
        }
        scheduleRecognitionRestart(500);
    };

    recognition = rec;
    try {
        rec.start();
    } catch {
        scheduleRecognitionRestart(400);
    }
}

function speak(text, languageCode) {
    if (!("speechSynthesis" in window)) return;

    isSpeaking = true;
    shouldListen = false;
    safeStopRecognition();
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageCode || langSelect?.value || "en-US";

    const finishSpeaking = () => {
        isSpeaking = false;
        if (!inCall) return;
        shouldListen = true;
        scheduleRecognitionRestart(1000);
    };

    utterance.onend = finishSpeaking;
    utterance.onerror = finishSpeaking;

    window.speechSynthesis.speak(utterance);
}

function startPingKeepalive() {
    clearInterval(pingTimer);
    pingTimer = setInterval(() => {
        if (!inCall) return;
        sendWsPayload({ type: "ping" }, { queueWhenConnecting: false });
    }, 20000);
}

function endVoiceCall() {
    inCall = false;
    isSpeaking = false;
    shouldListen = false;
    pendingWsMessages = [];
    lastFinalIndex = 0;

    clearTimers();
    safeStopRecognition();
    window.speechSynthesis?.cancel();

    if (ws) {
        try {
            ws.onopen = null;
            ws.onmessage = null;
            ws.onclose = null;
            ws.onerror = null;
            ws.close();
        } catch { }
        ws = null;
    }

    if (voiceBtn) voiceBtn.textContent = "Start Voice";
}

function startVoiceCall() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
        alert("Your browser does not support SpeechRecognition. Try Chrome.");
        return;
    }

    endVoiceCall();

    inCall = true;
    shouldListen = true;
    isSpeaking = false;
    if (voiceBtn) voiceBtn.textContent = "End Voice";

    const protocol = location.protocol === "https:" ? "wss:" : "ws:";
    ws = new WebSocket(`${protocol}//${location.host}/ws/voice`);

    ws.onopen = () => {
        flushPendingWsMessages();
        startPingKeepalive();
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);
            if (data.type === "ai_reply") {
                addMessage(data.text, "ai");
                speak(data.text, data.languageCode);
            }
        } catch { }
    };

    ws.onclose = () => {
        if (inCall) scheduleRecognitionRestart(500);
    };

    ws.onerror = () => {
        // Keep call alive briefly in case of transient proxy hiccups
    };

    startRecognition();
}

voiceBtn?.addEventListener("click", () => {
    if (inCall) {
        endVoiceCall();
    } else {
        startVoiceCall();
    }
});
})();