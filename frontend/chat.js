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

function copyToClipboard(text, btn) {
    const done = () => {
        const old = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => {
            btn.textContent = old;
        }, 1500);
    };

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
        fallbackCopy(text, done);
    }
}

function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand("copy");
        done();
    } finally {
        ta.remove();
    }
}

function renderMarkdown(text) {
    let html = escapeHtml(text);

    // Code blocks ```...``` with a Copy button
    html = html.replace(/```([\s\S]*?)```/g, (_, code) => {
        const cleanCode = code.replace(/^\n|\n$/g, "");
        return `
            <div class="code-block">
                <div class="code-header">
                    <span>Code</span>
                    <button type="button" class="copy-code-btn">Copy</button>
                </div>
                <pre><code>${cleanCode}</code></pre>
            </div>
        `;
    });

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
    if (role === "ai" && !isThinking) {
        const actions = document.createElement("div");
        actions.className = "msg-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "copy-msg-btn";
        copyBtn.textContent = "Copy";
        copyBtn.addEventListener("click", () => copyToClipboard(text, copyBtn));

        actions.appendChild(copyBtn);
        div.appendChild(actions);

        div.querySelectorAll(".copy-code-btn").forEach((codeBtn) => {
            codeBtn.addEventListener("click", () => {
                const codeEl = codeBtn.closest(".code-block")?.querySelector("code");
                copyToClipboard(codeEl ? codeEl.textContent : "", codeBtn);
            });
        });
    }
    const scrollContainer = document.getElementById("threadScroll") || messagesEl;
    scrollContainer.scrollTop = scrollContainer.scrollHeight;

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
let deferredInstallPrompt = null;
const installBtn = document.getElementById("installBtn");

window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBtn) installBtn.hidden = false;
});

installBtn?.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (outcome === "accepted") {
        installBtn.hidden = true;
    }
});

window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.hidden = true;
});

if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => { });
    });
}