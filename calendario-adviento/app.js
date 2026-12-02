(() => {
  "use strict";

  const STORAGE_KEY = "advent_love_state_v2";
  const isPreviewQuery = new URLSearchParams(window.location.search).get("preview") === "1";

  const defaultState = {
    opened: [],
    redeemed: [],
    notes: {},
    noteTimes: {},
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(defaultState);
      const parsed = JSON.parse(raw);
      return {
        opened: Array.isArray(parsed.opened) ? parsed.opened : [],
        redeemed: Array.isArray(parsed.redeemed) ? parsed.redeemed : [],
        notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
        noteTimes: parsed.noteTimes && typeof parsed.noteTimes === "object" ? parsed.noteTimes : {},
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignorar si el almacenamiento local está restringido
    }
  }

  /* Sincronización en tiempo real + persistencia en la nube */
  async function syncToCloud(eventType, dayId) {
    const sync = window.ADVENT_SYNC;
    if (!sync) return;

    const nowIso = new Date().toISOString();
    const key = String(dayId);

    // 1) Notificación instantánea en tiempo real vía SSE (ntfy.sh)
    if (sync.ntfyTopic) {
      fetch(`https://ntfy.sh/${encodeURIComponent(sync.ntfyTopic)}`, {
        method: "POST",
        body: JSON.stringify({
          type: eventType,
          day: dayId,
          note: state.notes[key] || "",
          redeemed: state.redeemed.includes(dayId),
          opened: state.opened.includes(dayId),
          at: nowIso,
        }),
      }).catch(() => {});
    }

    // 2) Persistencia duradera en objeto JSON remoto
    if (sync.cloudUrl) {
      try {
        const res = await fetch(sync.cloudUrl);
        let remote = {};
        if (res.ok) {
          const json = await res.json();
          remote = (json && json.data) || {};
        }

        const mergedOpened = Array.from(
          new Set([...(Array.isArray(remote.opened) ? remote.opened : []), ...state.opened])
        );
        const mergedRedeemed = Array.from(
          new Set([...(Array.isArray(remote.redeemed) ? remote.redeemed : []), ...state.redeemed])
        );
        const mergedNotes = {
          ...(remote.notes && typeof remote.notes === "object" ? remote.notes : {}),
          ...state.notes,
        };
        const mergedTimes = {
          ...(remote.noteTimes && typeof remote.noteTimes === "object" ? remote.noteTimes : {}),
          ...state.noteTimes,
        };

        // Si borró la nota localmente en este día, reflejarlo también en remoto
        if (eventType === "note" && !state.notes[key]) {
          delete mergedNotes[key];
        }

        await fetch(sync.cloudUrl, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: "adviento-pelona-2026",
            data: {
              opened: mergedOpened,
              redeemed: mergedRedeemed,
              notes: mergedNotes,
              noteTimes: mergedTimes,
              updatedAt: nowIso,
            },
          }),
        });
      } catch {
        // Silencioso si está sin conexión; queda guardado localmente
      }
    }
  }

  async function hydrateFromCloud() {
    const sync = window.ADVENT_SYNC;
    if (!sync || !sync.cloudUrl) return;
    try {
      const res = await fetch(sync.cloudUrl);
      if (!res.ok) return;
      const json = await res.json();
      const remote = (json && json.data) || {};

      let changed = false;
      if (Array.isArray(remote.opened)) {
        const merged = Array.from(new Set([...state.opened, ...remote.opened]));
        if (merged.length !== state.opened.length) {
          state.opened = merged;
          changed = true;
        }
      }
      if (Array.isArray(remote.redeemed)) {
        const merged = Array.from(new Set([...state.redeemed, ...remote.redeemed]));
        if (merged.length !== state.redeemed.length) {
          state.redeemed = merged;
          changed = true;
        }
      }
      if (remote.notes && typeof remote.notes === "object") {
        const mergedNotes = { ...remote.notes, ...state.notes };
        if (JSON.stringify(mergedNotes) !== JSON.stringify(state.notes)) {
          state.notes = mergedNotes;
          changed = true;
        }
      }
      if (remote.noteTimes && typeof remote.noteTimes === "object") {
        state.noteTimes = { ...remote.noteTimes, ...state.noteTimes };
      }

      if (changed) {
        saveState();
        renderHeaderAndProgress();
        renderGrid();
      }
    } catch {
      // Sin conexión, continúa con estado local
    }
  }

  function getConfig() {
    return window.ADVENT_CONFIG;
  }

  function getTodayAdventInfo() {
    const now = new Date();
    const cfg = getConfig();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();

    if (y > cfg.year || (y === cfg.year && m > cfg.monthIndex)) {
      return { inDecember: false, todayDay: 31, maxDay: 31 };
    }
    if (y === cfg.year && m === cfg.monthIndex) {
      return { inDecember: true, todayDay: d, maxDay: Math.min(31, d) };
    }
    return { inDecember: false, todayDay: 1, maxDay: 0 };
  }

  function isDayUnlocked(dayId) {
    if (isPreviewQuery) return true;
    const { maxDay } = getTodayAdventInfo();
    if (dayId === "bonus") return maxDay >= 23;
    return Number(dayId) <= maxDay;
  }

  /* Ilustraciones SVG para los mosaicos */
  const TILE_ART = {
    gift: `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="30" width="48" height="38" rx="7" fill="#F8F3EB"/>
        <rect x="12" y="22" width="56" height="13" rx="5" fill="#FFFFFF"/>
        <rect x="35" y="22" width="10" height="46" fill="#D1272D"/>
        <rect x="12" y="26" width="56" height="6" fill="#D1272D"/>
        <path d="M40 22 C31 10 20 12 24 22 Z" fill="#E3363C"/>
        <path d="M40 22 C49 10 60 12 56 22 Z" fill="#B51B21"/>
      </svg>`,
    gingerbread: `
      <svg viewBox="0 0 80 96" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="24" r="15" fill="#D48D48"/>
        <path d="M14 44 C14 38 66 38 66 44 C66 51 54 53 52 60 L57 82 C58 87 50 90 46 84 L40 70 L34 84 C30 90 22 87 23 82 L28 60 C26 53 14 51 14 44 Z" fill="#D48D48"/>
        <circle cx="35" cy="21" r="2.2" fill="#2A1D1B"/>
        <circle cx="45" cy="21" r="2.2" fill="#2A1D1B"/>
        <path d="M34 28 Q40 33 46 28" stroke="#FFF" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="40" cy="48" r="3.2" fill="#D1272D"/>
        <circle cx="40" cy="59" r="3.2" fill="#FFFFFF"/>
      </svg>`,
    tree: `
      <svg viewBox="0 0 80 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="34" y="78" width="12" height="16" rx="3" fill="#6F442B"/>
        <path d="M40 48 L66 80 Q40 86 14 80 Z" fill="#2F6636"/>
        <path d="M40 28 L61 58 Q40 64 19 58 Z" fill="#3D7D44"/>
        <path d="M40 10 L56 36 Q40 42 24 36 Z" fill="#509457"/>
        <circle cx="40" cy="8" r="4" fill="#F2C14E"/>
      </svg>`,
    candycane: `
      <svg viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g transform="rotate(-18 45 35)">
          <path d="M14 44 L58 44 C69 44 74 34 69 24 C64 16 53 18 51 26" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round"/>
          <path d="M14 44 L58 44 C69 44 74 34 69 24 C64 16 53 18 51 26" stroke="#D1272D" stroke-width="11" stroke-linecap="round" stroke-dasharray="7 9"/>
        </g>
      </svg>`,
    stocking: `
      <svg viewBox="0 0 80 94" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g transform="rotate(-12 40 48)">
          <path d="M26 24 L52 24 L52 58 C52 72 34 80 22 76 C14 73 14 61 23 56 L26 54 Z" fill="#C92228"/>
          <rect x="22" y="14" width="34" height="14" rx="6" fill="#FFFFFF"/>
          <path d="M18 64 C23 64 26 70 23 76" stroke="#F8F3EB" stroke-width="4" stroke-linecap="round"/>
        </g>
      </svg>`,
    "hands-gift": `
      <svg viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="26" y="20" width="36" height="32" rx="6" fill="#D1272D"/>
        <rect x="23" y="14" width="42" height="10" rx="4" fill="#E3363C"/>
        <rect x="40" y="14" width="8" height="38" fill="#F8F3EB"/>
        <path d="M44 14 C37 5 29 8 33 14 Z" fill="#F8F3EB"/>
        <path d="M44 14 C51 5 59 8 55 14 Z" fill="#E5DDD0"/>
        <path d="M18 46 Q24 58 34 56" stroke="#F2B48E" stroke-width="7" stroke-linecap="round"/>
        <path d="M70 46 Q64 58 54 56" stroke="#F2B48E" stroke-width="7" stroke-linecap="round"/>
      </svg>`,
    ornaments: `
      <svg viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="34" y1="0" x2="34" y2="24" stroke="#E8D8C3" stroke-width="2"/>
        <circle cx="34" cy="36" r="14" fill="#F8F3EB"/>
        <path d="M22 32 Q34 26 46 32" stroke="#D1272D" stroke-width="4" fill="none"/>
        <path d="M21 40 Q34 34 47 40" stroke="#D1272D" stroke-width="4" fill="none"/>
        <line x1="62" y1="0" x2="62" y2="30" stroke="#E8D8C3" stroke-width="2"/>
        <circle cx="62" cy="46" r="16" fill="#D1272D"/>
        <path d="M47 43 Q62 37 77 43" stroke="#FFFFFF" stroke-width="3.5" fill="none"/>
        <path d="M48 51 Q62 45 76 51" stroke="#FFFFFF" stroke-width="3.5" fill="none"/>
      </svg>`,
    "santa-cool": `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="42" r="18" fill="#F2B48E"/>
        <path d="M22 44 C20 65 30 74 40 74 C50 74 60 65 58 44 Z" fill="#FFFFFF"/>
        <rect x="26" y="34" width="12" height="8" rx="3" fill="#1F1A17"/>
        <rect x="42" y="34" width="12" height="8" rx="3" fill="#1F1A17"/>
        <line x1="38" y1="37" x2="42" y2="37" stroke="#1F1A17" stroke-width="2.5"/>
        <path d="M23 29 C26 11 52 10 58 24 L56 30 L23 29 Z" fill="#C92228"/>
        <rect x="21" y="26" width="38" height="7" rx="3.5" fill="#FFFFFF"/>
      </svg>`,
    "merry-christmas": `
      <svg viewBox="0 0 90 90" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g transform="rotate(-10 45 48)">
          <rect x="18" y="34" width="54" height="40" rx="8" fill="#B51B21"/>
          <rect x="14" y="25" width="62" height="14" rx="5" fill="#D1272D"/>
          <rect x="40" y="25" width="10" height="49" fill="#F2C14E"/>
          <path d="M45 25 C34 12 24 16 29 25 Z" fill="#F2C14E"/>
          <path d="M45 25 C56 12 66 16 61 25 Z" fill="#E5A93C"/>
        </g>
      </svg>`,
    cocoa: `
      <svg viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="28" width="24" height="26" rx="6" fill="#FFFFFF"/>
        <path d="M40 34 C46 34 46 46 40 46" stroke="#FFFFFF" stroke-width="3.5" fill="none"/>
        <rect x="50" y="28" width="24" height="26" rx="6" fill="#F5E6D1"/>
        <path d="M74 34 C80 34 80 46 74 46" stroke="#F5E6D1" stroke-width="3.5" fill="none"/>
        <path d="M45 18 C45 14 39 12 37 16 C35 20 41 25 45 28 C49 25 55 20 53 16 C51 12 45 14 45 18 Z" fill="#E3363C"/>
      </svg>`,
    stars: `
      <svg viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M36 16 L40 28 L52 32 L40 36 L36 48 L32 36 L20 32 L32 28 Z" fill="#F2C14E"/>
        <path d="M64 30 L66.5 37 L73 39.5 L66.5 42 L64 49 L61.5 42 L55 39.5 L61.5 37 Z" fill="#FFFFFF"/>
        <circle cx="54" cy="18" r="2.5" fill="#F2C14E"/>
      </svg>`,
    polaroid: `
      <svg viewBox="0 0 90 70" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g transform="rotate(-7 45 35)">
          <rect x="26" y="10" width="38" height="46" rx="4" fill="#FFFFFF"/>
          <rect x="30" y="14" width="30" height="28" rx="2" fill="#7E1820"/>
          <path d="M45 26 C45 22 39 20 37 24 C35 28 41 33 45 36 C49 33 55 28 53 24 C51 20 45 22 45 26 Z" fill="#F8F3EB"/>
        </g>
      </svg>`,
    finale: `
      <svg viewBox="0 0 96 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M30 14 L34 26 L46 30 L34 34 L30 46 L26 34 L14 30 L26 26 Z" fill="#F2C14E"/>
        <path d="M68 20 L71 28 L79 31 L71 34 L68 42 L65 34 L57 31 L65 28 Z" fill="#FFFFFF"/>
        <path d="M48 38 C48 32 39 29 36 35 C33 41 42 49 48 54 C54 49 63 41 60 35 C57 29 48 32 48 38 Z" fill="#F2C14E"/>
      </svg>`,
  };

  /* Elementos DOM */
  const gridEl = document.getElementById("bento-grid");
  const dayModal = document.getElementById("day-modal");
  const toastEl = document.getElementById("toast");

  let activeDayId = null;
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  /* Fallback para light-dismiss en navegadores sin closedBy nativo */
  function attachClosedByFallback(dialog) {
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    });
  }

  attachClosedByFallback(dayModal);
  dayModal.addEventListener("close", () => {
    dayModal.returnValue = "";
    const audioEl = document.getElementById("modal-audio-player");
    if (audioEl && !audioEl.paused) {
      audioEl.pause();
    }
  });

  function renderHeaderAndProgress() {
    const cfg = getConfig();
    const { inDecember, todayDay } = getTodayAdventInfo();

    document.getElementById("brand-mark").textContent = cfg.brandLabel;
    document.getElementById("recipient-chip").textContent = inDecember
      ? `Para ${cfg.recipientName} · Hoy es ${todayDay} de Diciembre`
      : `Para ${cfg.recipientName} · Diciembre ${cfg.year}`;

    const titleEl = document.getElementById("main-title");
    titleEl.replaceChildren();
    cfg.titleLines.forEach((line) => {
      const span = document.createElement("span");
      span.textContent = line;
      titleEl.appendChild(span);
    });

    document.getElementById("subtitle").textContent = cfg.subtitle;
    document.getElementById("footer-note").textContent = `Hecho con todo mi amor para ${cfg.recipientName}`;

    const openedNumeric = state.opened.filter((id) => typeof id === "number").length;
    const pct = Math.round((openedNumeric / 31) * 100);
    document.getElementById("progress-label").textContent = `${openedNumeric} de 31 días abiertos`;
    document.getElementById("progress-percent").textContent = `${pct}%`;
    document.getElementById("progress-fill").style.width = `${pct}%`;
  }

  function createArtNode(artKey, span) {
    if (!artKey || !TILE_ART[artKey]) return null;
    const wrap = document.createElement("div");
    let cls = "tile-art ";
    if (span === "span-1x2") cls += "tile-art--tall";
    else if (span === "span-2x2") cls += "tile-art--corner";
    else if (span === "span-4x1") cls += "tile-art--finale";
    else if (artKey === "santa-cool") cls += "tile-art--center";
    else cls += "tile-art--right";

    wrap.className = cls;
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML = TILE_ART[artKey];
    return wrap;
  }

  function renderGrid() {
    gridEl.replaceChildren();
    const { inDecember, todayDay } = getTodayAdventInfo();

    const items = [];
    for (const dayObj of window.ADVENT_DAYS) {
      items.push({ kind: "day", data: dayObj });
      if (dayObj.day === 23) {
        items.push({ kind: "bonus", data: window.ADVENT_BONUS });
      }
    }

    items.forEach((item) => {
      const isBonus = item.kind === "bonus";
      const id = isBonus ? "bonus" : item.data.day;
      const unlocked = isDayUnlocked(id);
      const opened = state.opened.includes(id);
      const isToday = !isBonus && inDecember && item.data.day === todayDay;

      const btn = document.createElement("button");
      btn.type = "button";

      if (isBonus) {
        btn.className = "day-tile color-red pattern-dots span-1x1 tile-bonus";
        btn.setAttribute("aria-label", "Sorpresa secreta de Santa");
      } else {
        const d = item.data;
        btn.className = `day-tile color-${d.color} pattern-${d.pattern} ${d.span} tile-day-${d.day}`;
        btn.setAttribute(
          "aria-label",
          `Día ${d.day} de diciembre: ${opened ? "abierto" : unlocked ? "disponible" : "bloqueado"}`
        );
      }

      if (opened) btn.classList.add("is-opened");
      if (!unlocked) btn.classList.add("is-locked");
      if (isToday && !opened) btn.classList.add("is-today");

      if (!isBonus) {
        const num = document.createElement("span");
        num.className = "tile-number";
        num.textContent = String(item.data.day);
        btn.appendChild(num);

        if (item.data.day === 25) {
          const cap = document.createElement("span");
          cap.className = "tile-caption tile-caption--tilted";
          cap.textContent = "Feliz Navidad";
          btn.appendChild(cap);
        } else if (item.data.day === 31) {
          const cap = document.createElement("span");
          cap.className = "tile-caption";
          cap.textContent = "Feliz Año Juntos";
          btn.appendChild(cap);
        }

        const artNode = createArtNode(item.data.art, item.data.span);
        if (artNode) btn.appendChild(artNode);
      } else {
        const artNode = createArtNode("santa-cool", "span-1x1");
        if (artNode) btn.appendChild(artNode);
      }

      const badge = document.createElement("span");
      badge.className = "tile-status";
      if (opened) {
        badge.classList.add("tile-status--opened");
        badge.textContent = "OK";
        badge.title = "Ya abierto";
      } else if (isToday) {
        badge.classList.add("tile-status--today");
        badge.textContent = "HOY";
      } else if (!unlocked) {
        badge.classList.add("tile-status--locked");
        badge.innerHTML =
          '<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 7V5a3 3 0 0 1 6 0v2h1a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1zm2-2v2h2V5a1 1 0 1 0-2 0z"/></svg>';
        badge.title = "Se abre en su día";
      }
      if (opened || isToday || !unlocked) {
        btn.appendChild(badge);
      }

      btn.addEventListener("click", () => handleTileClick(id, btn));
      gridEl.appendChild(btn);
    });
  }

  function handleTileClick(id, btnEl) {
    if (!isDayUnlocked(id)) {
      btnEl.classList.remove("shake");
      void btnEl.offsetWidth;
      btnEl.classList.add("shake");
      const msg =
        id === "bonus"
          ? "Este secreto de Santa se desbloquea el 23 de diciembre"
          : `Todavía falta poquito... se abre el ${id} de diciembre`;
      showToast(msg);
      return;
    }

    if (!state.opened.includes(id)) {
      state.opened.push(id);
      saveState();
      renderHeaderAndProgress();
      renderGrid();
      syncToCloud("open", id);
    }

    openDayModal(id);
  }

  function openDayModal(id) {
    activeDayId = id;
    const isBonus = id === "bonus";
    const data = isBonus
      ? window.ADVENT_BONUS
      : window.ADVENT_DAYS.find((d) => d.day === Number(id));

    if (!data) return;

    document.getElementById("modal-day-pill").textContent = isBonus
      ? "Secreto de Santa"
      : data.badge || `Día ${data.day} de Diciembre`;
    document.getElementById("modal-category-pill").textContent = data.category;
    document.getElementById("modal-title").textContent = data.title;
    document.getElementById("modal-message").textContent = data.message;

    const artEl = document.getElementById("modal-art");
    const artKey = isBonus ? "santa-cool" : data.art;
    artEl.innerHTML = artKey && TILE_ART[artKey] ? TILE_ART[artKey] : "";

    // Foto Polaroid
    const photoWrap = document.getElementById("modal-photo-wrap");
    const photoImg = document.getElementById("modal-photo-img");
    const photoPlaceholder = document.getElementById("modal-photo-placeholder");
    if (data.photo && data.photo.src) {
      photoWrap.hidden = false;
      document.getElementById("modal-photo-caption").textContent = data.photo.caption || "";
      document.getElementById("modal-photo-hint").textContent =
        `Guarda tu foto como "${data.photo.src}" para verla aquí`;

      photoImg.hidden = false;
      photoPlaceholder.hidden = true;
      photoImg.alt = data.photo.caption || data.title;
      photoImg.onload = () => {
        photoImg.hidden = false;
        photoPlaceholder.hidden = true;
      };
      photoImg.onerror = () => {
        photoImg.hidden = true;
        photoPlaceholder.hidden = false;
      };
      photoImg.src = data.photo.src;
    } else {
      photoWrap.hidden = true;
      photoImg.removeAttribute("src");
    }

    // Playlist / canciones
    const playlistWrap = document.getElementById("modal-playlist-wrap");
    const trackList = document.getElementById("modal-track-list");
    const mainPlaylistLink = document.getElementById("playlist-main-link");
    if (data.playlist && Array.isArray(data.playlist.tracks)) {
      playlistWrap.hidden = false;
      document.getElementById("playlist-platform").textContent = data.playlist.platform || "Playlist";

      if (data.playlist.url) {
        mainPlaylistLink.hidden = false;
        mainPlaylistLink.href = data.playlist.url;
      } else {
        mainPlaylistLink.hidden = true;
      }

      trackList.replaceChildren();
      data.playlist.tracks.forEach((t) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.className = "track-card";
        link.href = t.url || data.playlist.url || "#";
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const info = document.createElement("div");
        info.className = "track-info";

        const title = document.createElement("span");
        title.className = "track-title";
        title.textContent = t.title;
        info.appendChild(title);

        const artist = document.createElement("span");
        artist.className = "track-artist";
        artist.textContent = t.artist;
        info.appendChild(artist);

        if (t.note) {
          const note = document.createElement("span");
          note.className = "track-note";
          note.textContent = `"${t.note}"`;
          info.appendChild(note);
        }

        const meta = document.createElement("div");
        meta.className = "track-meta";
        if (t.duration) {
          const dur = document.createElement("span");
          dur.textContent = t.duration;
          meta.appendChild(dur);
        }
        const play = document.createElement("span");
        play.className = "track-play";
        play.textContent = "Ir";
        meta.appendChild(play);

        link.append(info, meta);
        li.appendChild(link);
        trackList.appendChild(li);
      });
    } else {
      playlistWrap.hidden = true;
      trackList.replaceChildren();
    }

    // Galería de 3 fotos (Día 16)
    const galleryWrap = document.getElementById("modal-gallery-wrap");
    if (Array.isArray(data.gallery) && data.gallery.length > 0) {
      galleryWrap.hidden = false;
      galleryWrap.replaceChildren();
      data.gallery.forEach((item) => {
        const fig = document.createElement("figure");
        fig.className = "gallery-card";
        const img = document.createElement("img");
        img.src = item.src;
        img.alt = item.caption || data.title;
        img.loading = "lazy";
        const cap = document.createElement("figcaption");
        cap.textContent = item.caption || "";
        fig.append(img, cap);
        galleryWrap.appendChild(fig);
      });
    } else {
      galleryWrap.hidden = true;
      galleryWrap.replaceChildren();
    }

    // Reproductor de Audio (Día 7)
    const audioWrap = document.getElementById("modal-audio-wrap");
    const audioEl = document.getElementById("modal-audio-player");
    if (data.audio && data.audio.src) {
      audioWrap.hidden = false;
      document.getElementById("modal-audio-label").textContent =
        data.audio.label || "Escucha mi nota de voz";
      audioEl.src = data.audio.src;
    } else {
      audioWrap.hidden = true;
      audioEl.pause();
      audioEl.removeAttribute("src");
      audioEl.load();
    }

    // Caja interactiva de razones (Día 3)
    const reasonsWrap = document.getElementById("modal-reasons-wrap");
    if (data.reasonsBox && Array.isArray(data.reasonsBox.items)) {
      reasonsWrap.hidden = false;
      const items = data.reasonsBox.items;
      let idx = 0;
      const countEl = document.getElementById("reasons-count");
      const textEl = document.getElementById("reasons-text");
      const nextBtn = document.getElementById("reasons-next-btn");
      nextBtn.textContent = data.reasonsBox.buttonLabel || "Ver otra razón";

      const updateReason = () => {
        countEl.textContent = `Razón ${idx + 1} de ${items.length}`;
        textEl.textContent = items[idx];
      };
      updateReason();
      nextBtn.onclick = () => {
        idx = (idx + 1) % items.length;
        updateReason();
      };
    } else {
      reasonsWrap.hidden = true;
    }

    // Mini Trivia interactiva (Día 9)
    const quizWrap = document.getElementById("modal-quiz-wrap");
    if (Array.isArray(data.quiz) && data.quiz.length > 0) {
      quizWrap.hidden = false;
      quizWrap.replaceChildren();
      data.quiz.forEach((qItem) => {
        const card = document.createElement("div");
        card.className = "quiz-q";
        const qTitle = document.createElement("p");
        qTitle.className = "quiz-q-title";
        qTitle.textContent = qItem.question;
        const opts = document.createElement("div");
        opts.className = "quiz-options";
        const feedback = document.createElement("p");
        feedback.className = "quiz-feedback";
        feedback.hidden = true;

        let teaserTimer = null;
        qItem.options.forEach((opt) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "quiz-opt-btn";
          btn.textContent = opt.label;
          btn.addEventListener("click", () => {
            clearTimeout(teaserTimer);
            opts.querySelectorAll(".quiz-opt-btn").forEach((b) => {
              b.classList.remove("is-correct", "is-wrong", "is-tease");
            });
            feedback.hidden = false;

            if (opt.correct && opt.teaserReply) {
              btn.classList.add("is-tease");
              feedback.classList.remove("is-ok");
              feedback.textContent = opt.teaserReply;
              teaserTimer = setTimeout(() => {
                btn.classList.remove("is-tease");
                btn.classList.add("is-correct");
                feedback.classList.add("is-ok");
                feedback.textContent = opt.reply;
              }, 1200);
            } else if (opt.correct) {
              btn.classList.add("is-correct");
              feedback.classList.add("is-ok");
              feedback.textContent = opt.reply;
            } else {
              btn.classList.add("is-wrong");
              feedback.classList.remove("is-ok");
              feedback.textContent = opt.reply;
            }
          });
          opts.appendChild(btn);
        });

        card.append(qTitle, opts, feedback);
        quizWrap.appendChild(card);
      });
    } else {
      quizWrap.hidden = true;
      quizWrap.replaceChildren();
    }

    // Ubicación Google Maps (Día 10)
    const mapWrap = document.getElementById("modal-map-wrap");
    if (data.mapLocation && data.mapLocation.url) {
      mapWrap.hidden = false;
      document.getElementById("modal-map-place").textContent = data.mapLocation.place;
      document.getElementById("modal-map-link").href = data.mapLocation.url;
    } else {
      mapWrap.hidden = true;
    }

    // Rasca y Gana interactivo (Día 13)
    const scratchWrap = document.getElementById("modal-scratch-wrap");
    if (data.scratchCard) {
      scratchWrap.hidden = false;
      setupScratchCard(data.scratchCard.hiddenText);
    } else {
      scratchWrap.hidden = true;
    }

    // Escena animada Día 22
    const sceneWrap = document.getElementById("modal-scene-wrap");
    sceneWrap.hidden = data.animatedScene !== "frutal-leg-tap";

    const extraWrap = document.getElementById("modal-extra");
    if (data.extraText) {
      extraWrap.hidden = false;
      document.getElementById("modal-extra-label").textContent = data.extraLabel || "Detalle";
      document.getElementById("modal-extra-text").textContent = data.extraText;
    } else {
      extraWrap.hidden = true;
    }

    const couponBox = document.getElementById("coupon-box");
    const redeemBtn = document.getElementById("redeem-coupon-btn");
    if (data.isCoupon) {
      couponBox.hidden = false;
      document.getElementById("coupon-title").textContent = data.couponTitle;
      const redeemed = state.redeemed.includes(id);
      redeemBtn.classList.toggle("is-redeemed", redeemed);
      redeemBtn.textContent = redeemed ? "Cupón canjeado" : "Canjear cupón";
    } else {
      couponBox.hidden = true;
    }

    const noteInput = document.getElementById("girlfriend-note");
    noteInput.value = state.notes[String(id)] || "";
    const syncHint = document.getElementById("reply-sync-hint");
    syncHint.hidden = !state.notes[String(id)];
    if (state.notes[String(id)]) {
      syncHint.textContent = "Tu respuesta ya quedó guardada.";
    }

    const prevBtn = document.getElementById("modal-prev-btn");
    const prevDay = !isBonus && data.day > 1 ? data.day - 1 : null;
    prevBtn.disabled = !prevDay || !isDayUnlocked(prevDay);

    if (!dayModal.open) {
      dayModal.showModal();
    }
  }

  /* Rasca y gana HTML5 Canvas (Día 13) */
  function setupScratchCard(secretText) {
    document.getElementById("scratch-secret-text").textContent = secretText;
    const canvas = document.getElementById("scratch-canvas");
    const revealBtn = document.getElementById("scratch-reveal-btn");
    const ctx = canvas.getContext("2d");
    canvas.classList.remove("is-cleared");

    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = "source-over";
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#e7ba56");
    grad.addColorStop(0.5, "#f4d27a");
    grad.addColorStop(1, "#cfa03b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#5a3d0a";
    ctx.font = "700 16px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Rasca aquí para descubrir tu sorpresa", w / 2, h / 2);

    let scratching = false;
    let strokes = 0;

    const scratchAt = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * w;
      const y = ((e.clientY - rect.top) / rect.height) * h;
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.fill();
      strokes += 1;
      if (strokes > 28) {
        canvas.classList.add("is-cleared");
      }
    };

    canvas.onpointerdown = (e) => {
      scratching = true;
      scratchAt(e);
    };
    canvas.onpointermove = (e) => {
      if (scratching) scratchAt(e);
    };
    window.addEventListener(
      "pointerup",
      () => {
        scratching = false;
      },
      { passive: true }
    );

    revealBtn.onclick = () => {
      ctx.clearRect(0, 0, w, h);
      canvas.classList.add("is-cleared");
    };
  }

  /* Eventos UI */
  let santaTaps = 0;
  let santaResetTimer = null;
  const santaBtn = document.getElementById("santa-easter-btn");
  santaBtn.addEventListener("click", () => {
    santaTaps += 1;
    santaBtn.classList.remove("is-tapped");
    void santaBtn.offsetWidth;
    santaBtn.classList.add("is-tapped");
    clearTimeout(santaResetTimer);
    santaResetTimer = setTimeout(() => {
      santaTaps = 0;
      santaBtn.classList.remove("is-tapped");
    }, 3500);

    if (santaTaps === 1) {
      showToast("Mmm... tocando a Santa?");
    } else if (santaTaps === 2) {
      showToast("Un toque más y te doy un secreto");
    } else if (santaTaps >= 3) {
      santaTaps = 0;
      if (!state.opened.includes("bonus")) {
        state.opened.push("bonus");
        saveState();
        renderHeaderAndProgress();
        renderGrid();
        syncToCloud("open", "bonus");
      }
      openDayModal("bonus");
    }
  });

  document.getElementById("close-day-modal").addEventListener("click", () => dayModal.close());
  document.getElementById("modal-close-foot").addEventListener("click", () => dayModal.close());

  document.getElementById("modal-prev-btn").addEventListener("click", () => {
    if (typeof activeDayId === "number" && activeDayId > 1 && isDayUnlocked(activeDayId - 1)) {
      openDayModal(activeDayId - 1);
    }
  });

  document.getElementById("redeem-coupon-btn").addEventListener("click", () => {
    if (activeDayId === null) return;
    const idx = state.redeemed.indexOf(activeDayId);
    if (idx === -1) {
      state.redeemed.push(activeDayId);
      showToast("Cupón canjeado y avisado");
    } else {
      state.redeemed.splice(idx, 1);
      showToast("Cupón marcado como disponible otra vez");
    }
    saveState();
    syncToCloud("coupon", activeDayId);
    openDayModal(activeDayId);
  });

  async function saveCurrentNote() {
    if (activeDayId === null) return;
    const inputEl = document.getElementById("girlfriend-note");
    const syncHint = document.getElementById("reply-sync-hint");
    const val = inputEl.value.trim();
    const key = String(activeDayId);

    if (val) {
      state.notes[key] = val;
      state.noteTimes[key] = new Date().toISOString();
      syncHint.hidden = false;
      syncHint.textContent = "Enviando respuesta...";
      showToast("Notita guardada");
    } else {
      delete state.notes[key];
      delete state.noteTimes[key];
      syncHint.hidden = true;
      showToast("Notita borrada");
    }
    saveState();
    await syncToCloud("note", activeDayId);
    if (val) {
      syncHint.textContent = "Respuesta enviada en tiempo real.";
    }
  }

  document.getElementById("save-note-btn").addEventListener("click", saveCurrentNote);
  document.getElementById("girlfriend-note").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      saveCurrentNote();
    }
  });

  document.getElementById("open-today-btn").addEventListener("click", () => {
    const { inDecember, todayDay } = getTodayAdventInfo();
    const targetDay = inDecember ? Math.min(31, todayDay) : 1;
    if (!isDayUnlocked(targetDay)) {
      showToast("Diciembre aún no comienza");
      return;
    }
    const tile = gridEl.querySelector(`.tile-day-${targetDay}`);
    if (tile) tile.click();
  });

  /* Inicialización */
  renderHeaderAndProgress();
  renderGrid();
  hydrateFromCloud();
})();
