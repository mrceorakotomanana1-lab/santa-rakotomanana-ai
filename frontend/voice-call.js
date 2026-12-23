(() => {
    if (window.__santaVoiceCallInitialized) return;
    window.__santaVoiceCallInitialized = true;

    const voiceBtn = document.getElementById("voiceBtn");
    const getLangSelect = () => document.getElementById("languageSelect");

    let ws = null;
    let recognition = null;
    let inCall = false;
    let isSpeaking = false;
    let shouldListen = false;
    let isStartingCall = false;
    let reconnectAttempts = 0;

    let restartTimer = null;
    let reconnectTimer = null;
    let pingTimer = null;
    let ttsKeepAliveTimer = null;

    let pendingWsMessages = [];
    let lastFinalIndex = 0;
    let lastSentTranscript = "";
    let lastSentAt = 0;

    function appendChatMessage(text, role) {
        if (typeof window.addMessage === "function") {
            window.addMessage(text, role);
        }
    }

    function clearTimers() {
        clearTimeout(restartTimer);
        restartTimer = null;
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
        clearInterval(pingTimer);
        pingTimer = null;
        clearInterval(ttsKeepAliveTimer);
        ttsKeepAliveTimer = null;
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
            const msg = pendingWsMessages.shift();
            try {
                ws.send(msg);
            } catch {
                pendingWsMessages.unshift(msg);
                break;
            }
        }
    }

    function sendWsPayload(payload, { queueWhenConnecting = true } = {}) {
        const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
        if (ws && ws.readyState === WebSocket.OPEN) {
            try {
                ws.send(raw);
                return true;
            } catch {
                return false;
            }
        }
        if (queueWhenConnecting && (!ws || ws.readyState === WebSocket.CONNECTING)) {
            if (pendingWsMessages.length < 25) {
                pendingWsMessages.push(raw);
            }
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
        rec.maxAlternatives = 1;

        rec.onresult = (event) => {
            if (!inCall || !shouldListen || isSpeaking) return;

            const finalChunks = [];
            const startIdx = Math.max(event.resultIndex || 0, lastFinalIndex);

            for (let i = startIdx; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) {
                    const piece = result[0]?.transcript?.trim();
                    if (piece) finalChunks.push(piece);
                    lastFinalIndex = i + 1;
                }
            }

            const transcript = finalChunks.join(" ").replace(/\s+/g, " ").trim();
            if (!transcript) return;

            const now = Date.now();
            if (transcript === lastSentTranscript && now - lastSentAt < 1500) {
                return;
            }
            lastSentTranscript = transcript;
            lastSentAt = now;

            appendChatMessage(transcript, "user");
            stopSpeechSynthesis();

            sendWsPayload({ type: "cancel_turn" }, { queueWhenConnecting: false });
            sendWsPayload(
                {
                    type: "voice_text",
                    text: transcript,
                    languageCode: getLangSelect()?.value || "en-US",
                },
                { queueWhenConnecting: true }
            );
        };

        rec.onend = () => {
            if (!inCall || !shouldListen || isSpeaking) return;
            scheduleRecognitionRestart(250);
        };

        rec.onerror = (event) => {
            const err = event?.error || "";
            if (err === "not-allowed" || err === "service-not-allowed" || err === "audio-capture") {
                endVoiceCall();
                return;
            }
            if (!inCall || !shouldListen || isSpeaking) return;
            if (err === "no-speech" || err === "aborted" || err === "network") {
                scheduleRecognitionRestart(400);
                return;
            }
            scheduleRecognitionRestart(500);
        };

        recognition = rec;
        try {
            rec.start();
        } catch {
            scheduleRecognitionRestart(450);
        }
    }

    function stopSpeechSynthesis() {
        clearInterval(ttsKeepAliveTimer);
        ttsKeepAliveTimer = null;
        if ("speechSynthesis" in window) {
            try {
                window.speechSynthesis.cancel();
            } catch { }
        }
    }

    function speak(text, languageCode) {
        if (!("speechSynthesis" in window) || !text) return;

        isSpeaking = true;
        shouldListen = false;
        safeStopRecognition();
        stopSpeechSynthesis();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = languageCode || getLangSelect()?.value || "en-US";

        let finished = false;
        const finishSpeaking = () => {
            if (finished) return;
            finished = true;
            clearInterval(ttsKeepAliveTimer);
            ttsKeepAliveTimer = null;
            isSpeaking = false;
            if (!inCall) return;
            shouldListen = true;
            scheduleRecognitionRestart(900);
        };

        utterance.onend = finishSpeaking;
        utterance.onerror = finishSpeaking;

        // Chrome can pause long speechSynthesis utterances after ~15s
        ttsKeepAliveTimer = setInterval(() => {
            if (!isSpeaking || !inCall) {
                clearInterval(ttsKeepAliveTimer);
                ttsKeepAliveTimer = null;
                return;
            }
            try {
                if (window.speechSynthesis.paused) {
                    window.speechSynthesis.resume();
                }
            } catch { }
        }, 5000);

        try {
            window.speechSynthesis.speak(utterance);
        } catch {
            finishSpeaking();
        }
    }

    function startPingKeepalive() {
        clearInterval(pingTimer);
        pingTimer = setInterval(() => {
            if (!inCall) return;
            sendWsPayload({ type: "ping" }, { queueWhenConnecting: false });
        }, 20000);
    }

    function cleanupSocket() {
        if (!ws) return;
        try {
            ws.onopen = null;
            ws.onmessage = null;
            ws.onclose = null;
            ws.onerror = null;
            if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                ws.close(1000, "Call ended");
            }
        } catch { }
        ws = null;
    }

    function connectWebSocket() {
        if (!inCall) return;
        cleanupSocket();

        const protocol = location.protocol === "https:" ? "wss:" : "ws:";
        const socket = new WebSocket(`${protocol}//${location.host}/ws/voice`);
        ws = socket;

        socket.onopen = () => {
            if (ws !== socket || !inCall) return;
            reconnectAttempts = 0;
            flushPendingWsMessages();
            startPingKeepalive();
        };

        socket.onmessage = (event) => {
            if (ws !== socket || !inCall) return;
            try {
                const data = JSON.parse(event.data);
                if (data.type === "ai_reply" && data.text) {
                    appendChatMessage(data.text, "ai");
                    speak(data.text, data.languageCode);
                } else if (data.type === "pong") {
                    // Keepalive acknowledged
                }
            } catch { }
        };

        socket.onclose = (event) => {
            if (ws === socket) ws = null;
            clearInterval(pingTimer);
            pingTimer = null;

            if (!inCall || event?.code === 1000) return;

            reconnectAttempts += 1;
            const backoff = Math.min(1000 * 2 ** Math.min(reconnectAttempts - 1, 4), 10000);
            clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => {
                if (inCall) connectWebSocket();
            }, backoff);
        };

        socket.onerror = () => {
            // Let onclose handle reconnect with backoff
        };
    }

    function endVoiceCall() {
        inCall = false;
        isSpeaking = false;
        shouldListen = false;
        isStartingCall = false;
        reconnectAttempts = 0;
        pendingWsMessages = [];
        lastFinalIndex = 0;
        lastSentTranscript = "";
        lastSentAt = 0;

        clearTimers();
        safeStopRecognition();
        stopSpeechSynthesis();
        cleanupSocket();

        if (voiceBtn) voiceBtn.textContent = "Start Voice";
    }

    function startVoiceCall() {
        if (isStartingCall) return;
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) {
            alert("Your browser does not support SpeechRecognition. Try Chrome.");
            return;
        }

        isStartingCall = true;
        clearTimers();
        safeStopRecognition();
        stopSpeechSynthesis();
        cleanupSocket();

        inCall = true;
        shouldListen = true;
        isSpeaking = false;
        reconnectAttempts = 0;
        lastFinalIndex = 0;
        lastSentTranscript = "";
        lastSentAt = 0;

        if (voiceBtn) voiceBtn.textContent = "End Voice";

        connectWebSocket();
        startRecognition();
        isStartingCall = false;
    }

    window.addEventListener("beforeunload", endVoiceCall);

    voiceBtn?.addEventListener("click", () => {
        if (inCall) {
            endVoiceCall();
        } else {
            startVoiceCall();
        }
    });
})();