(() => {
    const appShell = document.getElementById("appShell");
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const toggleBtn = document.getElementById("toggleSidebarBtn");
    const closeBtn = document.getElementById("closeSidebarBtn");
    const newChatBtn = document.getElementById("newChatBtn");
    const threadList = document.getElementById("threadList");
    const messagesEl = document.getElementById("messages");
    const emptyState = document.getElementById("emptyState");
    const chatInput = document.getElementById("chatInput");
    const chatForm = document.getElementById("chatForm");

    const STORAGE_KEY = "santa_ai_threads_v1";
    const ACTIVE_KEY = "santa_ai_active_thread_v1";
    const SETTINGS_KEY = "santa_ai_settings_v1";

    function createThread(title = "Current conversation") {
        return {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title,
            pinned: false,
            messages: []
        };
    }

    function loadThreads() {
        let parsed = [];
        try {
            parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        } catch {
            parsed = [];
        }
        if (!Array.isArray(parsed) || !parsed.length) {
            parsed = [createThread("Current conversation")];
        }
        // Migrate old { id, title } items safely
        parsed = parsed.map((t) => ({
            id: String(t.id || Date.now()),
            title: t.title || "Current conversation",
            pinned: Boolean(t.pinned),
            messages: Array.isArray(t.messages) ? t.messages : []
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        return parsed;
    }

    let threads = loadThreads();
    let activeThreadId = localStorage.getItem(ACTIVE_KEY);
    if (!activeThreadId || !threads.some((t) => t.id === activeThreadId)) {
        activeThreadId = threads[0].id;
        localStorage.setItem(ACTIVE_KEY, activeThreadId);
    }

    function saveThreads() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
    }

    function shouldSaveHistory() {
        try {
            const s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
            return s.saveHistory !== false;
        } catch {
            return true;
        }
    }

    function getActiveThread() {
        return threads.find((t) => t.id === activeThreadId) || threads[0];
    }

    function isMobile() {
        return window.matchMedia("(max-width: 820px)").matches;
    }

    function setSidebar(open) {
        if (!appShell || !backdrop) return;
        if (isMobile()) {
            appShell.classList.toggle("sidebar-open", open);
            backdrop.hidden = !open;
        } else {
            appShell.classList.toggle("sidebar-collapsed", !open);
            backdrop.hidden = true;
        }
    }

    toggleBtn?.addEventListener("click", () => {
        const currentlyOpen = isMobile()
            ? appShell.classList.contains("sidebar-open")
            : !appShell.classList.contains("sidebar-collapsed");
        setSidebar(!currentlyOpen);
    });

    closeBtn?.addEventListener("click", () => setSidebar(false));
    backdrop?.addEventListener("click", () => setSidebar(false));

    function renderThreads(highlightId = activeThreadId) {
        if (!threadList) return;
        threadList.innerHTML = "";

        const ordered = [...threads].sort(
            (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
        );

        ordered.slice(0, 30).forEach((t) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `thread-item${t.id === highlightId ? " active" : ""}`;
            btn.textContent = (t.pinned ? "📌 " : "") + t.title;

            btn.addEventListener("click", () => {
                activeThreadId = t.id;
                localStorage.setItem(ACTIVE_KEY, activeThreadId);
                renderThreads(activeThreadId);
                window.SantaThreadBridge?.loadThreadIntoUI?.(activeThreadId);
                if (isMobile()) setSidebar(false);
            });

            threadList.appendChild(btn);
        });
    }

    function syncEmptyState() {
        if (!emptyState || !messagesEl) return;
        emptyState.hidden = messagesEl.children.length > 0;
    }

    function autoResizeInput() {
        if (!chatInput) return;
        chatInput.style.height = "auto";
        chatInput.style.height = `${Math.min(chatInput.scrollHeight, 180)}px`;
    }

    chatInput?.addEventListener("input", autoResizeInput);

    chatInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            chatForm?.requestSubmit();
        }
    });

    document.querySelectorAll(".starter-card").forEach((card) => {
        card.addEventListener("click", () => {
            if (!chatInput) return;
            chatInput.value = card.dataset.prompt || "";
            autoResizeInput();
            chatForm?.requestSubmit();
        });
    });

    newChatBtn?.addEventListener("click", () => {
        fetch("/api/reset", { method: "POST" }).catch(() => { });
        const fresh = createThread("New chat");
        threads = [fresh, ...threads];
        activeThreadId = fresh.id;
        localStorage.setItem(ACTIVE_KEY, activeThreadId);
        saveThreads();
        renderThreads(activeThreadId);
        window.SantaThreadBridge?.loadThreadIntoUI?.(activeThreadId);
        if (isMobile()) setSidebar(false);
    });

    chatForm?.addEventListener("submit", () => {
        const text = chatInput?.value.trim();
        const active = getActiveThread();
        if (text && active && (active.title === "Current conversation" || active.title === "New chat")) {
            active.title = text.slice(0, 36);
            saveThreads();
            renderThreads(active.id);
        }
        requestAnimationFrame(() => {
            autoResizeInput();
            syncEmptyState();
        });
    });

    if (messagesEl) {
        new MutationObserver(syncEmptyState).observe(messagesEl, { childList: true });
    }

    window.SantaThreadBridge = {
        getActiveId() {
            return activeThreadId;
        },
        appendMessage(role, text) {
            if (!shouldSaveHistory()) return;
            const active = getActiveThread();
            if (!active) return;
            active.messages.push({ role, text });
            saveThreads();
        },
        clearActiveThread() {
            const active = getActiveThread();
            if (!active) return;
            active.messages = [];
            active.title = "New chat";
            saveThreads();
            renderThreads(active.id);
        },
        togglePinActiveThread() {
            const active = getActiveThread();
            if (!active) return false;
            active.pinned = !active.pinned;
            saveThreads();
            renderThreads(active.id);
            return active.pinned;
        },
        getThreadMessages(threadId) {
            return threads.find((t) => t.id === threadId)?.messages || [];
        },
        loadThreadIntoUI: null
    };

    renderThreads(activeThreadId);
    syncEmptyState();
    sidebar?.setAttribute("data-ready", "1");
})();