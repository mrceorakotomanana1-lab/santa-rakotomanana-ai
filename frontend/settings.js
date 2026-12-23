(() => {
    const STORAGE_KEY = "santa_ai_settings_v1";

    const defaults = {
        theme: "light", // "light" | "dark"
        pinnedCurrentChat: false,
        notifications: true,
        voiceAutoSpeak: false,
        safetyStrict: true,
        adsPersonalized: false,
        saveHistory: true,
        plan: "Free"
    };

    const state = { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };

    const settingsBtn = document.getElementById("settingsBtn");
    const backdrop = document.getElementById("settingsBackdrop");
    const closeBtn = document.getElementById("closeSettingsBtn");
    const nav = document.getElementById("settingsNav");
    const panelsEl = document.getElementById("settingsPanels");

    const sections = {
        workspace: {
            title: "Workspace & Navigation",
            items: [
                { id: "home", label: "Home", desc: "Return to the main chat canvas and empty state", type: "action", cta: "Open" },
                { id: "images", label: "Images", desc: "Browse generated visuals and media prompts", type: "action", cta: "View" },
                { id: "library", label: "Library", desc: "Saved snippets, templates, and notes", type: "action", cta: "Open" },
                { id: "thread", label: "Thread", desc: "Focus the active conversation column", type: "action", cta: "Focus" },
                { id: "pinnedChat", label: "Pinned Chat", desc: "Pin the current thread to the top of your sidebar", type: "toggle", key: "pinnedCurrentChat" },
                { id: "more", label: "More...", desc: "Export chat JSON/Markdown and developer extras", type: "action", cta: "Export" }
            ]
        },
        account: {
            title: "Account & Plan",
            items: [
                { id: "manageAccount", label: "Personal Account (Manage Account)", desc: "Profile name, display language, and bio", type: "action", cta: "Manage" },
                { id: "switchAccount", label: "Switch Account", desc: "Swap between local or signed-in profiles", type: "action", cta: "Switch" },
                { id: "upgradePro", label: "Upgrade to Pro", desc: `Current plan: ${state.plan} — unlock priority voice & tools`, type: "action", cta: "Upgrade" }
            ]
        },
        preferences: {
            title: "Appearance & Media",
            items: [
                { id: "themeMode", label: "Light / Dark Mode", desc: "Switch between crisp white and slate dark surfaces", type: "toggle", key: "theme", isTheme: true },
                { id: "voice", label: "Voice", desc: "Auto-read AI replies during voice sessions", type: "toggle", key: "voiceAutoSpeak" },
                { id: "notifications", label: "Notifications", desc: "Alerts for completed responses and updates", type: "toggle", key: "notifications" }
            ]
        },
        privacy: {
            title: "Privacy, Data & Safety",
            items: [
                { id: "historyData", label: "History and Data", desc: "Save conversations in browser storage", type: "toggle", key: "saveHistory" },
                { id: "storage", label: "Storage", desc: "Inspect or clear cached browser thread data", type: "action", cta: "Clear Cache" },
                { id: "privacyCenter", label: "Privacy Center", desc: "Review data retention and permissions", type: "action", cta: "Details" },
                { id: "adsControl", label: "Ads Control", desc: "Manage ad personalization preferences", type: "toggle", key: "adsPersonalized" },
                { id: "safety", label: "Safety", desc: "Keep output guardrails enabled", type: "toggle", key: "safetyStrict" },
                { id: "securityLogin", label: "Security and login", desc: "Active sessions and app lock status", type: "action", cta: "Review" }
            ]
        }
    };

    function saveState() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function applyTheme() {
        const isDark = state.theme === "dark";
        document.documentElement.dataset.theme = state.theme;
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute("content", isDark ? "#0f172a" : "#ffffff");
    }

    function showNotice(text) {
        const messagesEl = document.getElementById("messages");
        const emptyState = document.getElementById("emptyState");
        if (!messagesEl) return;
        const note = document.createElement("div");
        note.className = "msg ai system-note";
        note.textContent = text;
        messagesEl.appendChild(note);
        if (emptyState) emptyState.hidden = true;
        const scroller = document.getElementById("threadScroll") || messagesEl;
        scroller.scrollTop = scroller.scrollHeight;
    }

    function runAction(id) {
        switch (id) {
            case "home":
                document.getElementById("clearBtn")?.click();
                closeModal();
                break;
            case "storage":
                localStorage.removeItem("santa_ai_threads_v1");
                showNotice("Cleared local browser thread cache.");
                closeModal();
                break;
            case "more": {
                const rows = [...document.querySelectorAll("#messages .msg")].map((el) => el.innerText.trim());
                const blob = new Blob([rows.join("\n\n---\n\n") || "Empty chat"], { type: "text/plain;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "santa-rakotomanana-chat.txt";
                a.click();
                URL.revokeObjectURL(url);
                break;
            }
            case "upgradePro":
                showNotice("Pro plan settings are ready for billing integration later.");
                closeModal();
                break;
            default:
                showNotice(`${id} opened — ready to wire to your backend/route.`);
                closeModal();
        }
    }

    let activeSection = "workspace";

    function renderSection() {
        const sec = sections[activeSection];
        if (!sec || !panelsEl) return;

        panelsEl.innerHTML = `<h3 class="settings-section-title">${sec.title}</h3>`;

        sec.items.forEach((item) => {
            const row = document.createElement("div");
            row.className = "settings-row";

            const meta = document.createElement("div");
            meta.className = "settings-row-meta";
            meta.innerHTML = `<div class="settings-row-label">${item.label}</div><div class="settings-row-desc">${item.desc}</div>`;
            row.appendChild(meta);

            if (item.type === "toggle") {
                const checked = item.isTheme ? state.theme === "dark" : Boolean(state[item.key]);
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = `switch-btn${checked ? " on" : ""}`;
                btn.setAttribute("aria-pressed", String(checked));
                btn.textContent = item.isTheme ? (checked ? "Dark" : "Light") : (checked ? "On" : "Off");
                btn.addEventListener("click", () => {
                    if (item.isTheme) {
                        state.theme = state.theme === "dark" ? "light" : "dark";
                        applyTheme();
                    } else {
                        state[item.key] = !state[item.key];
                    }
                    saveState();
                    renderSection();
                });
                row.appendChild(btn);
            } else {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "settings-cta";
                btn.textContent = item.cta;
                btn.addEventListener("click", () => runAction(item.id));
                row.appendChild(btn);
            }

            panelsEl.appendChild(row);
        });
    }

    function openModal() {
        if (!backdrop) return;
        backdrop.hidden = false;
        renderSection();
    }

    function closeModal() {
        if (!backdrop) return;
        backdrop.hidden = true;
    }

    settingsBtn?.addEventListener("click", openModal);
    closeBtn?.addEventListener("click", closeModal);
    backdrop?.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
    });

    nav?.querySelectorAll(".settings-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            activeSection = tab.dataset.section || "workspace";
            nav.querySelectorAll(".settings-tab").forEach((t) => t.classList.toggle("active", t === tab));
            renderSection();
        });
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && backdrop && !backdrop.hidden) closeModal();
    });

    applyTheme();
})();