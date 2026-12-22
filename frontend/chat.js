const messagesEl = document.getElementById("messages");
const langSelect = document.getElementById("languageSelect");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendBtn");
const clearBtn = document.getElementById("clearBtn");

function escapeHtml(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function renderMarkdown(text) {
    let html = escapeHtml(text);

    // Code blocks ```...```
    html = html.replace(/```([\s\S]*?)```/g, "<pre><code>$1</code></pre>");
    // Inline code `...`
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Bold **...**
    html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic *...*
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    // Line breaks
    html = html.replace(/\n/g, "<br>");

    return html;
}

function addMessage(text, role, isThinking = false) {
    const div = document.createElement("div");
    div.className = `msg ${role}${isThinking ? " thinking" : ""}`;

    if (role === "ai" && !isThinking) {
        div.innerHTML = renderMarkdown(text);
    } else {
        div.textContent = text;
    }

    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
}

async function loadLanguages() {
    const res = await fetch("/api/languages");
    const langs = await res.json();
    langs.forEach((l) => {
        const opt = document.createElement("option");
        opt.value = l.code;
        opt.textContent = l.name;
        langSelect.appendChild(opt);
    });
}

clearBtn.addEventListener("click", async () => {
    await fetch("/api/reset", { method: "POST" });
    messagesEl.innerHTML = "";
});

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = chatInput.value.trim();
    if (!message) return;

    addMessage(message, "user");
    chatInput.value = "";
    sendBtn.disabled = true;

    const thinkingBubble = addMessage("Thinking...", "ai", true);

    try {
        const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message, languageCode: langSelect.value }),
        });
        const data = await res.json();
        thinkingBubble.remove();
        addMessage(data.reply || "No response received.", "ai");
    } catch {
        thinkingBubble.remove();
        addMessage("Network error: could not reach server.", "ai");
    } finally {
        sendBtn.disabled = false;
        chatInput.focus();
    }
});

loadLanguages();