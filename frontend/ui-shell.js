(() => {
    const appShell = document.getElementById("appShell");
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const toggleBtn = document.getElementById("toggleSidebarBtn");
    const closeBtn = document.getElementById("closeSidebarBtn");
    const newChatBtn = document.getElementById("newChatBtn");
    const clearBtn = document.getElementById("clearBtn");
    const threadList = document.getElementById("threadList");
    const messagesEl = document.getElementById("messages");
    const emptyState = document.getElementById("emptyState");
    const chatInput = document.getElementById("chatInput");
    const chatForm = document.getElementById("chatForm");

    const STORAGE_KEY = "santa_ai_threads_v1";
    let threads = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!threads.length) {
        threads = [{ id: String(Date.now()), title: "Current conversation" }];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
    }

    function isMobile() {
        return window.matchMedia("(max-width: 820px)").matches;
    }

    function setSidebar(open) {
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

    function renderThreads(activeId = threads[0]?.id) {
        if (!threadList) return;
        threadList.innerHTML = "";
        threads.slice(0, 20).forEach((t, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `thread-item${t.id === activeId || idx === 0 ? " active" : ""}`;
            btn.textContent = t.title;
            btn.addEventListener("click", () => {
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
        clearBtn?.click();
        const fresh = { id: String(Date.now()), title: "New chat" };
        threads = [fresh, ...threads];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
        renderThreads(fresh.id);
        if (isMobile()) setSidebar(false);
    });

    chatForm?.addEventListener("submit", () => {
        const text = chatInput?.value.trim();
        if (text && threads[0]?.title === "Current conversation") {
            threads[0].title = text.slice(0, 36);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
            renderThreads(threads[0].id);
        }
        requestAnimationFrame(() => {
            autoResizeInput();
            syncEmptyState();
        });
    });

    if (messagesEl) {
        new MutationObserver(syncEmptyState).observe(messagesEl, { childList: true });
    }

    renderThreads();
    syncEmptyState();
    sidebar?.setAttribute("data-ready", "1");
})();