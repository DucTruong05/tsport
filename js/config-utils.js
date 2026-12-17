/* =====================================================
   TSPORT ANTI-DDOS & ANTI-SPAM SHIELD (CLIENT LAYER)
   ===================================================== */
(function () {
  if (typeof window === "undefined" || window.__TSPORT_FETCH_SHIELDED__) return;
  window.__TSPORT_FETCH_SHIELDED__ = true;

  const origFetch = window.fetch.bind(window);
  const inFlightGets = new Map();
  const getCache = new Map();
  const postTimestamps = [];
  const lastPostByUrl = new Map();

  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url ? input.url : "");
    const method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    const isProtectedApi = url.includes("workers.dev") || url.includes("script.google.com");

    // 1. Chống spam POST (Giới hạn 2.5s giữa 2 lần gửi & tối đa 12 lần/phút)
    if (method === "POST" && isProtectedApi) {
      const now = Date.now();
      const lastSame = lastPostByUrl.get(url) || 0;
      if (now - lastSame < 2500) {
        return Promise.resolve(new Response(JSON.stringify({ ok: false, error: "Bạn thao tác hơi nhanh, vui lòng đợi 2 giây nhé!" }), { status: 429, headers: { "Content-Type": "application/json" } }));
      }
      while (postTimestamps.length && now - postTimestamps[0] > 60000) postTimestamps.shift();
      if (postTimestamps.length >= 12) {
        return Promise.resolve(new Response(JSON.stringify({ ok: false, error: "Quá giới hạn gửi yêu cầu trong 1 phút. Vui lòng thử lại sau." }), { status: 429, headers: { "Content-Type": "application/json" } }));
      }
      lastPostByUrl.set(url, now);
      postTimestamps.push(now);
    }

    // 2. Gộp & Cache GET API (5 phút cho Image Worker) để giảm tải request khi khách cuộn/lướt nhanh
    if (method === "GET" && url.includes("tsport-image-api.ntr9766.workers.dev")) {
      const cached = getCache.get(url);
      if (cached && (Date.now() - cached.ts) < 300000) {
        return Promise.resolve(new Response(cached.body, { status: cached.status, headers: { "Content-Type": cached.ct } }));
      }
      if (inFlightGets.has(url)) {
        return inFlightGets.get(url).then(c => new Response(c.body, { status: c.status, headers: { "Content-Type": c.ct } }));
      }
      const p = origFetch(input, init).then(async (res) => {
        const ct = res.headers.get("Content-Type") || "application/json";
        const body = await res.text();
        if (res.ok) getCache.set(url, { ts: Date.now(), status: res.status, ct, body });
        inFlightGets.delete(url);
        return { status: res.status, ct, body };
      }).catch((err) => {
        inFlightGets.delete(url);
        throw err;
      });
      inFlightGets.set(url, p);
      return p.then(c => new Response(c.body, { status: c.status, headers: { "Content-Type": c.ct } }));
    }

    // 3. Timeout 12s chống treo kết nối
    if (isProtectedApi && typeof AbortController !== "undefined" && (!init || !init.signal)) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      const nextInit = Object.assign({}, init || {}, { signal: ctrl.signal });
      return origFetch(input, nextInit).finally(() => clearTimeout(timer));
    }

    return origFetch(input, init);
  };
})();

/* =====================================================
   CONFIG
===================================================== */

const SHEET_URL =
"https://docs.google.com/spreadsheets/d/1PqbleAOXsLtT1h8emp1zepyovsBOINSPNu8JTWPgm7Y/gviz/tq?tqx=out:csv";

const SHEET_FALLBACK_URL =
"https://docs.google.com/spreadsheets/d/1PqbleAOXsLtT1h8emp1zepyovsBOINSPNu8JTWPgm7Y/export?format=csv";

const IMAGE_API =
"https://tsport-image-api.ntr9766.workers.dev/";


/* =====================================================
   GLOBAL DATA
===================================================== */

let products = [];

let currentGallery = [];

let currentImageIndex = 0;

let productsScrollPosition = 0;

let scrollHintHidden = false;


/* =====================================================
   ZOOM
===================================================== */

let modalZoom = 1;

let modalTranslateX = 0;

let modalTranslateY = 0;

const MIN_ZOOM = 1;

const MAX_ZOOM = 4;

const ZOOM_STEP = 0.25;


/* =====================================================
   DRAG
===================================================== */

let imageDragging = false;

let imagePointerId = null;

let imageDragStartX = 0;

let imageDragStartY = 0;

let imageStartTranslateX = 0;

let imageStartTranslateY = 0;


/* =====================================================
   PINCH
===================================================== */

let pinchActive = false;

let pinchStartDistance = 0;

let pinchStartZoom = 1;


/* =====================================================
   ESCAPE HTML
===================================================== */

function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


/* =====================================================
   IMAGE URL
===================================================== */

function getImageUrl(value) {

    if (!value) {
        return "";
    }

    let url = String(value).trim();

    if (!url) {
        return "";
    }


    if (url.startsWith("TSPORT/")) {

        return (
            IMAGE_API +
            "?key=" +
            encodeURIComponent(url)
        );

    }


    if (url.startsWith("/TSPORT/")) {

        const key =
            url.replace(/^\/+/, "");

        return (
            IMAGE_API +
            "?key=" +
            encodeURIComponent(key)
        );

    }


    if (
        url.startsWith(
            IMAGE_API + "image?"
        )
    ) {

        return url;

    }


    let match =
        url.match(/\/file\/d\/([^/]+)/);


    if (match) {

        return (
            "https://drive.google.com/thumbnail" +
            "?id=" +
            encodeURIComponent(match[1]) +
            "&sz=w1000"
        );

    }


    match =
        url.match(/[?&]id=([^&]+)/);


    if (match) {

        return (
            "https://drive.google.com/thumbnail" +
            "?id=" +
            encodeURIComponent(match[1]) +
            "&sz=w1000"
        );

    }


    return url;

}


/* =====================================================
   CSV PARSER
===================================================== */

function parseCSV(text) {

    const rows = [];

    let row = [];

    let value = "";

    let insideQuotes = false;


    for (
        let i = 0;
        i < text.length;
        i++
    ) {

        const char = text[i];

        const next = text[i + 1];


        if (
            char === '"' &&
            insideQuotes &&
            next === '"'
        ) {

            value += '"';

            i++;

            continue;

        }


        if (char === '"') {

            insideQuotes =
                !insideQuotes;

            continue;

        }


        if (
            char === "," &&
            !insideQuotes
        ) {

            row.push(value);

            value = "";

            continue;

        }


        if (
            (
                char === "\n" ||
                char === "\r"
            ) &&
            !insideQuotes
        ) {

            if (
                char === "\r" &&
                next === "\n"
            ) {

                i++;

            }


            row.push(value);


            if (
                row.some(
                    item =>
                        item.trim() !== ""
                )
            ) {

                rows.push(row);

            }


            row = [];

            value = "";

            continue;

        }


        value += char;

    }


    if (
        value !== "" ||
        row.length > 0
    ) {

        row.push(value);


        if (
            row.some(
                item =>
                    item.trim() !== ""
            )
        ) {

            rows.push(row);

        }

    }


    if (!rows.length) {
        return [];
    }


    const headers =
        rows[0].map(
            header =>
                String(header)
                    .trim()
                    .replace(/^\uFEFF/, "")
        );


    return rows
        .slice(1)
        .map(rowData => {

            const item = {};


            headers.forEach(
                (header, index) => {

                    item[header] =
                        String(
                            rowData[index] ?? ""
                        ).trim();

                }
            );


            return item;

        });

}


/* =====================================================
   TECH SPECS PARSER & DISPLAY HELPERS (FBShop + VNB)
===================================================== */

function parseProductTechSpecs(rawStyle) {

    const text = String(rawStyle || "").trim();

    const result = {
        isStructured: false,
        stiffness: "",
        balance: "",
        tension: "",
        playStyle: "",
        level: "",
        extra: []
    };

    if (!text || text === "-") {
        return result;
    }

    // Check if the string contains structured fields separated by "|", newlines, or "–" bullets
    const hasFieldLabels = /(độ cứng|điểm cân bằng|sức căng|mức căng|lối chơi|phong cách|trình độ)/i.test(text);

    if (hasFieldLabels || text.includes("|")) {

        const parts = text
            .split(/\s*\|\s*|\s*·\s*|\r?\n|\s+–\s+|\s+-\s+(?=(?:Độ cứng|Điểm cân bằng|Sức căng|Mức căng|Lối chơi|Trình độ))/i)
            .map(s => s.replace(/^[–\-•*]+\s*/, "").trim())
            .filter(Boolean);

        parts.forEach(part => {

            const colonIdx = part.indexOf(":");

            if (colonIdx !== -1) {

                const key = part.slice(0, colonIdx).trim().toLowerCase();
                const val = part.slice(colonIdx + 1).trim();

                if (!val) return;

                if (key.includes("độ cứng") || key.includes("thân vợt") || key.includes("đũa")) {
                    result.stiffness = val;
                    result.isStructured = true;
                } else if (key.includes("cân bằng")) {
                    result.balance = val;
                    result.isStructured = true;
                } else if (key.includes("sức căng") || key.includes("mức căng") || key.includes("lbs")) {
                    result.tension = val;
                    result.isStructured = true;
                } else if (key.includes("lối chơi") || key.includes("phong cách") || key.includes("lối đánh")) {
                    result.playStyle = val;
                    result.isStructured = true;
                } else if (key.includes("trình độ") || key.includes("đối tượng")) {
                    result.level = val;
                    result.isStructured = true;
                } else {
                    result.extra.push({ label: part.slice(0, colonIdx).trim(), value: val });
                    result.isStructured = true;
                }

            } else {
                result.extra.push({ label: "Thông tin thêm", value: part });
            }

        });

        if (result.isStructured) {
            return result;
        }

    }

    // Fallback for legacy format e.g. "công thủ, đũa hơi cứng"
    const commaParts = text.split(",").map(s => s.trim()).filter(Boolean);
    if (commaParts.length >= 2) {
        const duaPart = commaParts.find(p => /đũa|cứng|dẻo|trung bình/i.test(p));
        const stylePart = commaParts.find(p => p !== duaPart);
        if (duaPart && stylePart) {
            const cleanDua = duaPart.replace(/^đũa\s+/i, "").trim();
            result.stiffness = cleanDua.charAt(0).toUpperCase() + cleanDua.slice(1);
            result.playStyle = stylePart.charAt(0).toUpperCase() + stylePart.slice(1);
            return result;
        }
    }

    result.playStyle = text;
    return result;

}


const PLAYSTYLE_STANDARD_OPTIONS = [
    { value: "Tấn công / Thiên công", label: "⚔️ Tấn công / Thiên công" },
    { value: "Toàn diện - Thiên công", label: "🔥 Toàn diện - Thiên công" },
    { value: "Công thủ toàn diện", label: "⚖️ Công thủ toàn diện" },
    { value: "Phản tạt - Phòng thủ", label: "🛡️ Phản tạt - Phòng thủ" },
    { value: "Giày", label: "👟 Giày cầu lông" },
    { value: "Balo", label: "🎒 Balo / Túi vợt" }
];


function detectProductAccessoryType(rawStyle, productName) {

    const nameLower = String(productName || "").trim().toLowerCase();
    const rawLower = String(rawStyle || "").trim().toLowerCase();

    if (/\b(balo|túi)\b/i.test(nameLower) || rawLower === "balo") {
        return "Balo";
    }

    if (/\b(giày|p8500)\b/i.test(nameLower) || rawLower === "giày") {
        return "Giày";
    }

    return "";

}


function getPlayStyleCategories(rawStyle, productName) {

    const accessoryType = detectProductAccessoryType(rawStyle, productName);
    if (accessoryType) {
        return [accessoryType];
    }

    const rawText = String(rawStyle || "").trim();
    if (!rawText || rawText === "-") {
        return [];
    }

    const specs = parseProductTechSpecs(rawText);
    const styleText = String(specs.playStyle || rawText).toLowerCase();
    const balanceText = String(specs.balance || "").toLowerCase();

    const categories = [];

    // 1. Toàn diện - Thiên công
    const isAllAroundAttack =
        /toàn diện\s*[\-–/]\s*thiên công|công thủ toàn diện\s*[\-–/]\s*thiên công|toàn diện.*thiên công/i.test(styleText) ||
        (styleText.includes("toàn diện") && styleText.includes("tấn công"));

    if (isAllAroundAttack) {
        categories.push("Toàn diện - Thiên công");
    }

    // 2. Tấn công / Thiên công
    const isPureAllAroundAttackOnly =
        /^(?:công thủ\s*)?toàn diện(?:,\s*toàn diện)?\s*[\-–/]\s*thiên công$/i.test(styleText.trim());

    if (
        /\btấn công\b|smash|ép cầu/i.test(styleText) ||
        (styleText.includes("thiên công") && !isPureAllAroundAttackOnly)
    ) {
        categories.push("Tấn công / Thiên công");
    }

    // 3. Công thủ toàn diện
    if (
        styleText.includes("công thủ toàn diện") ||
        styleText.includes("toàn diện, công thủ") ||
        styleText.includes("linh hoạt") ||
        (!specs.playStyle && balanceText.includes("cân bằng"))
    ) {
        categories.push("Công thủ toàn diện");
    }

    // 4. Phản tạt - Phòng thủ
    if (/phản tạt|phòng thủ|thiên thủ|kiểm soát|điều cầu/i.test(styleText)) {
        categories.push("Phản tạt - Phòng thủ");
    }

    if (categories.length === 0) {
        if (balanceText.includes("nặng đầu")) {
            categories.push("Tấn công / Thiên công");
        } else if (balanceText.includes("nhẹ đầu")) {
            categories.push("Phản tạt - Phòng thủ");
        } else {
            categories.push("Công thủ toàn diện");
        }
    }

    return categories;

}


function getPlayStyleFilterLabel(rawStyle, productName) {

    const categories = getPlayStyleCategories(rawStyle, productName);

    if (categories.length > 0) {
        return categories[0];
    }

    return "";

}


function getCompactStyleForCard(rawStyle, productName) {

    const accessoryType = detectProductAccessoryType(rawStyle, productName);
    if (accessoryType === "Giày") {
        return "Giày cầu lông";
    }
    if (accessoryType === "Balo") {
        return "Balo / Túi vợt";
    }

    const specs = parseProductTechSpecs(rawStyle);

    if (!specs.isStructured) {
        return String(rawStyle || "").trim();
    }

    let primaryStyle = specs.playStyle
        ? specs.playStyle.split(",")[0].trim()
        : "";

    if (primaryStyle.length > 28) {
        primaryStyle = getPlayStyleFilterLabel(rawStyle, productName) || primaryStyle.slice(0, 26).trim();
    }

    if (!primaryStyle && specs.balance) {
        primaryStyle = specs.balance;
    }

    if (primaryStyle && specs.stiffness) {
        return `${primaryStyle} · Đũa: ${specs.stiffness}`;
    }

    if (primaryStyle && specs.balance && primaryStyle !== specs.balance) {
        return `${primaryStyle} · ${specs.balance}`;
    }

    return primaryStyle || specs.stiffness || specs.balance || String(rawStyle || "").trim();

}


function computeRacketVisualMetrics(specs) {
    const balText = String(specs.balance || "").toLowerCase();
    const stifText = String(specs.stiffness || "").toLowerCase();
    const styleText = String(specs.playStyle || "").toLowerCase();
    const levelText = String(specs.level || "").toLowerCase();

    // 1. Balance point (mm & percent 0..100 centered at 290mm = 50% Cân bằng)
    let balanceMm = 290;
    let isEstimatedMm = true;
    let balanceLabel = specs.balance ? String(specs.balance).trim() : "Cân bằng";

    const mmMatch = balText.match(/(\d{3})\s*(?:mm)?/);
    if (mmMatch) {
        const parsedMm = Number(mmMatch[1]);
        if (parsedMm >= 270 && parsedMm <= 325) {
            balanceMm = parsedMm;
            isEstimatedMm = false;
        }
    } else if (/rất\s*nhẹ\s*đầu|siêu\s*nhẹ\s*đầu/.test(balText)) {
        balanceMm = 280;
    } else if (/hơi\s*nhẹ\s*đầu/.test(balText)) {
        balanceMm = 287;
    } else if (/nhẹ\s*đầu/.test(balText)) {
        balanceMm = 283;
    } else if (/hơi\s*nặng\s*đầu/.test(balText)) {
        balanceMm = 296;
    } else if (/rất\s*nặng\s*đầu|siêu\s*nặng\s*đầu/.test(balText)) {
        balanceMm = 305;
    } else if (/nặng\s*đầu/.test(balText)) {
        balanceMm = 302;
    } else if (/cân\s*bằng/.test(balText)) {
        balanceMm = 290;
    } else if (/tấn\s*công|thiên\s*công/.test(styleText)) {
        balanceMm = 300;
        balanceLabel = "Hơi nặng đầu";
    } else if (/phản\s*tạt|phòng\s*thủ|thiên\s*thủ/.test(styleText)) {
        balanceMm = 284;
        balanceLabel = "Nhẹ đầu";
    }

    // Center 290mm -> 50% (Cân bằng), 275mm -> ~6% (Nhẹ đầu), 305mm -> ~94% (Nặng đầu)
    const balancePercent = Math.max(6, Math.min(94, Math.round(50 + (balanceMm - 290) * 2.9)));

    // 2. Stiffness factor (-2: very flex .. +2: extra stiff)
    let stiffScore = 0;
    if (/siêu\s*cứng|rất\s*cứng|extra\s*stiff/.test(stifText)) {
        stiffScore = 2;
    } else if (/hơi\s*cứng|trung\s*bình\s*cứng/.test(stifText)) {
        stiffScore = 1;
    } else if (/cứng/.test(stifText)) {
        stiffScore = 1.6;
    } else if (/hơi\s*dẻo|trung\s*bình\s*dẻo/.test(stifText)) {
        stiffScore = -1;
    } else if (/dẻo/.test(stifText)) {
        stiffScore = -1.6;
    }

    const balBias = Math.max(-2.2, Math.min(2.6, (balanceMm - 290) / 6)); // 290mm = 0, 302mm = +2.0, 278mm = -2.0

    let smash = 6.6 + balBias * 0.75 + stiffScore * 0.55;
    let speed = 7.2 - balBias * 0.65 - stiffScore * 0.15;
    let control = 7.2 + stiffScore * 0.65 - Math.abs(balBias) * 0.1;
    let defense = 7.2 - balBias * 0.65 - stiffScore * 0.2;
    let ease = 7.0 - stiffScore * 1.2 - Math.max(0, balBias) * 0.45;

    if (/tấn\s*công|thiên\s*công|smash/.test(styleText)) {
        smash += 0.6;
        control += 0.2;
    }
    if (/toàn\s*diện|công\s*thủ/.test(styleText)) {
        control += 0.7;
        speed += 0.4;
        defense += 0.4;
    }
    if (/phản\s*tạt|phòng\s*thủ|tốc\s*độ/.test(styleText)) {
        speed += 0.9;
        defense += 0.9;
        ease += 0.3;
    }
    if (/kiểm\s*soát|điều\s*cầu/.test(styleText)) {
        control += 0.9;
    }
    if (/mới\s*chơi|phong\s*trào/.test(levelText)) {
        ease = Math.max(ease, 8);
        if (stiffScore < 1) smash = Math.min(smash, 8.4);
    } else if (/chuyên\s*nghiệp|nâng\s*cao|khá\s*tốt/.test(levelText)) {
        ease = Math.min(ease, 5);
    }
    if (stiffScore < 1.4 || balanceMm < 301) {
        smash = Math.min(smash, 9.4);
    }

    const clamp10 = (v) => Math.max(3, Math.min(10, Math.round(v)));

    return {
        balanceLabel: balanceLabel,
        balanceMm: balanceMm,
        isEstimatedMm: isEstimatedMm,
        balancePercent: balancePercent,
        bars: [
            { label: "Lực đập", score: clamp10(smash) },
            { label: "Tốc độ", score: clamp10(speed) },
            { label: "Kiểm soát", score: clamp10(control) },
            { label: "Phòng thủ", score: clamp10(defense) },
            { label: "Dễ đánh", score: clamp10(ease) }
        ]
    };
}


function renderTechSpecsSectionHTML(rawStyle, productName) {

    if (detectProductAccessoryType(rawStyle, productName)) {
        return "";
    }

    const specs = parseProductTechSpecs(rawStyle);

    const items = [];

    if (specs.stiffness) {
        items.push({
            icon: "🎋",
            label: "Độ cứng thân vợt",
            value: specs.stiffness,
            wide: false
        });
    }

    if (specs.balance) {
        items.push({
            icon: "⚖️",
            label: "Điểm cân bằng",
            value: specs.balance,
            wide: false
        });
    }

    if (specs.tension) {
        items.push({
            icon: "🎯",
            label: "Sức căng tối đa",
            value: specs.tension,
            wide: false
        });
    }

    if (specs.level) {
        items.push({
            icon: "🏅",
            label: "Trình độ chơi",
            value: specs.level,
            wide: false
        });
    }

    if (specs.playStyle) {
        items.push({
            icon: "🏸",
            label: "Lối chơi phù hợp",
            value: specs.playStyle,
            wide: items.length % 2 === 0 && items.length >= 2
        });
    }

    specs.extra.forEach(ext => {
        items.push({
            icon: "✨",
            label: ext.label,
            value: ext.value,
            wide: false
        });
    });

    if (items.length === 0) {
        return "";
    }

    const metrics = computeRacketVisualMetrics(specs);

    const balanceCleanLabel = metrics.balanceLabel.replace(/\s*\(?\d{3}\s*mm\)?/i, "").trim() || "Cân bằng";
    const mmSuffix = metrics.isEstimatedMm
        ? `, ${metrics.balanceMm} mm ước tính`
        : `, ${metrics.balanceMm} mm`;

    const barsHTML = metrics.bars.map(bar => `
        <div class="vp-bar-row">
            <div class="vp-bar-label">${escapeHTML(bar.label)}</div>
            <div class="vp-bar-track" aria-label="${escapeHTML(bar.label)}: ${bar.score}/10">
                <div class="vp-bar-fill" style="width: ${bar.score * 10}%;"></div>
            </div>
            <div class="vp-bar-score">${bar.score}</div>
        </div>
    `).join("");

    const cardsHTML = items
        .map(item => `
            <div class="tech-spec-item${item.wide ? " tech-spec-wide" : ""}">
                <div class="tech-spec-icon">${item.icon}</div>
                <div class="tech-spec-body">
                    <span class="tech-spec-label">${escapeHTML(item.label)}</span>
                    <div class="tech-spec-value">${escapeHTML(item.value)}</div>
                </div>
            </div>
        `)
        .join("");

    return `
        <div class="tech-specs-section">
            <div class="tech-specs-header">
                <div class="tech-specs-title">
                    ⚙️ Thông số kỹ thuật
                </div>
                <span class="tech-specs-badge">
                    thông số tham khảo
                </span>
            </div>

            <div class="vp-visual-panel">
                <div class="vp-balance-block">
                    <div class="vp-balance-head">
                        Điểm cân bằng: <strong>${escapeHTML(balanceCleanLabel)}</strong>${escapeHTML(mmSuffix)}
                    </div>
                    <div class="vp-balance-track" aria-hidden="true">
                        <span class="vp-balance-tick" style="left: 36%;"></span>
                        <span class="vp-balance-tick" style="left: 50%;"></span>
                        <span class="vp-balance-tick" style="left: 64%;"></span>
                        <span class="vp-balance-dot" style="left: ${metrics.balancePercent}%;"></span>
                    </div>
                    <div class="vp-balance-labels">
                        <span>Nhẹ đầu</span>
                        <span>Cân bằng</span>
                        <span>Nặng đầu</span>
                    </div>
                </div>

                <div class="vp-bars-list">
                    ${barsHTML}
                </div>
            </div>

            <div class="tech-specs-grid">
                ${cardsHTML}
            </div>
        </div>
    `;

}


/* =====================================================
   PRICE
===================================================== */

function getPriceNumber(price) {

    if (!price) {
        return 0;
    }


    return Number(
        String(price)
            .replace(/[^\d]/g, "")
    ) || 0;

}


function formatPrice(price) {

    if (!price) {
        return "";
    }


    const number =
        getPriceNumber(price);


    if (!number) {
        return escapeHTML(price);
    }

    // Quy về đơn vị k (ví dụ 2000 -> 2000k, hoặc nếu nhập 2000000 -> 2000k)
    const kValue =
        number >= 100000 ? Math.round(number / 1000) : number;

    return `${kValue}k`;

}


/* =====================================================
   DISCOUNT / SALE PARSER & RENDER HELPERS
===================================================== */

/**
 * Trích xuất thông tin giảm giá từ cột Giá và Ghi chú.
 * Không làm thay đổi hay cắt xén dữ liệu gốc.
 *
 * @param {string|number} rawPrice Cột "Giá" trên Google Sheet (ví dụ "2800" hoặc "2800k")
 * @param {string} rawNote Cột "Ghi chú" trên Google Sheet (ví dụ "Vợt đẹp, sale 2000k")
 * @returns {object|null} { originalPriceK, salePriceK, discountAmountK, discountPercent } hoặc null nếu không có sale hợp lệ
 */
function parseProductDiscount(rawPrice, rawNote) {
    if (!rawPrice || !rawNote) return null;

    const origNum = getPriceNumber(rawPrice);
    if (!origNum || origNum <= 0) return null;
    const originalPriceK = origNum >= 100000 ? Math.round(origNum / 1000) : origNum;

    const note = String(rawNote);

    // Hỗ trợ dạng triệu lẻ: 2tr2, 2tr4, 2tr5, 1tr8...
    const patternMilSplit = /(?:sale|xả|xa|giảm|giam|thanh\s*lý|thanh\s*ly|\btl\b|fix|pass|còn|con)(?:\s*(?:còn|con|nhanh|gấp|gap|thu\s*vốn|lỗ|kịch\s*sàn|sốc|soc|đến|xuống|chỉ)?[:\s\-=~–—]*)\s*([0-9]+)\s*(?:tr|triệu|trieu|m)\s*([0-9]+)?/gi;
    let match = patternMilSplit.exec(note);
    if (match) {
        const trPart = parseInt(match[1], 10);
        let subPart = match[2] ? parseInt(match[2], 10) : 0;
        if (subPart > 0 && subPart < 10) {
            subPart = subPart * 100;
        } else if (subPart >= 10 && subPart < 100) {
            subPart = subPart * 10;
        }
        const valK = trPart * 1000 + subPart;
        if (valK > 0 && valK < originalPriceK) {
            const discountAmountK = originalPriceK - valK;
            const discountPercent = Math.round((discountAmountK / originalPriceK) * 100);
            if (discountPercent >= 1 && discountPercent <= 95) {
                return {
                    originalPriceK,
                    salePriceK: valK,
                    discountAmountK,
                    discountPercent
                };
            }
        }
    }

    // Hỗ trợ dạng chuẩn: 2000k, 1.500k, 2500, 2.2tr...
    const patternStd = /(?:sale|xả|xa|giảm|giam|thanh\s*lý|thanh\s*ly|\btl\b|fix|pass|còn|con)(?:\s*(?:còn|con|nhanh|gấp|gap|thu\s*vốn|lỗ|kịch\s*sàn|sốc|soc|đến|xuống|chỉ)?[:\s\-=~–—]*)\s*([0-9]+(?:[.,][0-9]+)?)\s*(k|tr|triệu|trieu|m|đ|d|vnd)?/gi;
    while ((match = patternStd.exec(note)) !== null) {
        const numPart = match[1].replace(/,/g, ".");
        const unit = (match[2] || "").toLowerCase();
        let saleValK = 0;

        if (unit === "tr" || unit === "triệu" || unit === "trieu" || unit === "m") {
            const valInMil = parseFloat(numPart);
            if (!isNaN(valInMil) && valInMil > 0) {
                saleValK = Math.round(valInMil * 1000);
            }
        } else {
            const cleanedNum = parseFloat(numPart.replace(/\./g, ""));
            if (!isNaN(cleanedNum) && cleanedNum > 0) {
                saleValK = cleanedNum >= 100000 ? Math.round(cleanedNum / 1000) : cleanedNum;
            }
        }

        if (saleValK > 0 && saleValK < originalPriceK) {
            const discountAmountK = originalPriceK - saleValK;
            const discountPercent = Math.round((discountAmountK / originalPriceK) * 100);
            if (discountPercent >= 1 && discountPercent <= 95) {
                return {
                    originalPriceK,
                    salePriceK: saleValK,
                    discountAmountK,
                    discountPercent
                };
            }
        }
    }

    return null;
}

/**
 * Render HTML hiển thị giá cho thẻ sản phẩm (Card)
 */
function renderPriceHTML(product) {
    if (!product) return "";
    const discount = product._discount;

    if (!discount) {
        return `<div class="price">${formatPrice(product["Giá"])}</div>`;
    }

    return `
        <div class="price price-with-discount">
            <span class="price-sale">${discount.salePriceK}k</span>
            <span class="price-old">${discount.originalPriceK}k</span>
            <span class="badge-discount">-${discount.discountPercent}%</span>
        </div>
    `;
}

function getActiveVoucherForProduct(product) {
    if (!product) return null;
    try {
        const raw = sessionStorage.getItem("tsport_pending_voucher_info");
        if (!raw) return null;
        const info = JSON.parse(raw);
        if (!info || !info.code || !(Number(info.discountK) > 0)) return null;
        const allowedRaw = String(info.allowedCodes || "").trim().toUpperCase();
        if (allowedRaw) {
            const pCode = String(product["Mã"] || "").trim().toUpperCase();
            const allowedList = allowedRaw.split(/[,\s]+/).map(s => s.trim()).filter(Boolean);
            if (!pCode || allowedList.indexOf(pCode) === -1) return null;
        }
        return { code: String(info.code).trim().toUpperCase(), discountK: Number(info.discountK) };
    } catch (_) {
        return null;
    }
}

/**
 * Render HTML hiển thị giá cho Modal chi tiết sản phẩm
 */
function renderDetailPriceHTML(product) {
    if (!product) return "";
    const discount = product._discount;
    const voucher = getActiveVoucherForProduct(product);

    let baseK = 0;
    if (discount && discount.salePriceK) {
        baseK = Number(discount.salePriceK);
    } else {
        const rawP = String(product["Giá"] || "").toLowerCase().replace(/[^0-9.,]/g, "").replace(",", ".");
        const pNum = parseFloat(rawP);
        if (isFinite(pNum) && pNum > 0) {
            baseK = pNum > 10000 ? Math.round(pNum / 1000) : Math.round(pNum);
        }
    }

    if (voucher && baseK > 35) {
        const finalK = Math.max(35, baseK - voucher.discountK);
        const origK = (discount && discount.originalPriceK) ? discount.originalPriceK : baseK;
        return `
            <div class="detail-price detail-price-discounted detail-price-vouchered">
                <span class="detail-price-label">Giá:</span>
                <span class="detail-price-sale">${finalK}k</span>
                <span class="detail-price-old">${origK}k</span>
                <span class="detail-badge-voucher">🎁 Mã ${escapeHTML(voucher.code)}: -${voucher.discountK}k</span>
            </div>
        `;
    }

    if (!discount) {
        return `<div class="detail-price"><span class="detail-price-label">Giá:</span> ${formatPrice(product["Giá"])}</div>`;
    }

    return `
        <div class="detail-price detail-price-discounted">
            <span class="detail-price-label">Giá:</span>
            <span class="detail-price-sale">${discount.salePriceK}k</span>
            <span class="detail-price-old">${discount.originalPriceK}k</span>
            <span class="detail-badge-discount">🔥 Giảm ${discount.discountPercent}%</span>
        </div>
    `;
}


/* =====================================================
   DATE
===================================================== */

function parseProductDate(value) {

    if (!value) {
        return 0;
    }


    const text =
        String(value).trim();


    let match =
        text.match(
            /^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
        );


    if (match) {

        return new Date(
            Number(match[3]),
            Number(match[2]) - 1,
            Number(match[1]),
            Number(match[4] || 0),
            Number(match[5] || 0),
            Number(match[6] || 0)
        ).getTime();

    }


    match =
        text.match(
            /^(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
        );


    if (match) {

        return new Date(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3]),
            Number(match[4] || 0),
            Number(match[5] || 0),
            Number(match[6] || 0)
        ).getTime();

    }


    const timestamp =
        Date.parse(text);


    return isNaN(timestamp)
        ? 0
        : timestamp;

}


function formatDisplayDate(value) {

    if (!value) {
        return "";
    }


    const timestamp =
        parseProductDate(value);


    if (!timestamp) {

        return escapeHTML(
            String(value)
        );

    }


    const date =
        new Date(timestamp);


    return (
        String(date.getDate()).padStart(2, "0") +
        "/" +
        String(date.getMonth() + 1).padStart(2, "0") +
        "/" +
        date.getFullYear()
    );

}


/* =====================================================
   THEME TOGGLE (LIGHT DEFAULT / DARK MODE)
===================================================== */

function updateThemeToggleUI() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const iconEl = document.getElementById("themeToggleIcon");
    const textEl = document.getElementById("themeToggleText");
    const btnEl = document.getElementById("themeToggleBtn");

    if (iconEl) {
        iconEl.textContent = isDark ? "🌙" : "☀️";
    }
    if (textEl) {
        textEl.textContent = isDark ? "Tối" : "Sáng";
    }
    if (btnEl) {
        btnEl.setAttribute("aria-pressed", isDark ? "true" : "false");
        btnEl.setAttribute(
            "title",
            isDark
                ? "Đang ở Chế độ Tối — Nhấn để chuyển sang Chế độ Sáng"
                : "Đang ở Chế độ Sáng — Nhấn để chuyển sang Chế độ Tối"
        );
    }
}

function toggleTheme() {
    const rootEl = document.documentElement;
    const isCurrentlyDark = rootEl.getAttribute("data-theme") === "dark";
    const nextTheme = isCurrentlyDark ? "light" : "dark";

    if (nextTheme === "dark") {
        rootEl.setAttribute("data-theme", "dark");
    } else {
        rootEl.removeAttribute("data-theme");
    }

    try {
        localStorage.setItem("tsport_theme", nextTheme);
    } catch (e) {}

    updateThemeToggleUI();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateThemeToggleUI);
} else {
    updateThemeToggleUI();
}


/* =====================================================
   SEARCH NORMALIZATION & UTILITIES (SMART SEARCH)
===================================================== */

/**
 * Chuẩn hóa chuỗi tiếng Việt: Bỏ dấu thanh, chuyển đ/Đ thành d/D, chữ thường, bỏ khoảng trắng thừa
 */
function removeVietnameseTones(str) {
    if (!str) return "";
    return String(str)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "d")
        .toLowerCase()
        .trim();
}

/**
 * Chuẩn hóa từ khóa tìm kiếm: Bỏ dấu, thay ký tự phân cách bằng dấu cách, gộp khoảng trắng
 */
function normalizeSearchText(str) {
    if (!str) return "";
    return removeVietnameseTones(str)
        .replace(/[\-_/\\.,:;+()]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Chuẩn hóa mã sản phẩm chính xác (Requirement 4.10.A):
 * Bỏ dấu, chuyển chữ hoa, loại bỏ khoảng trắng thừa, dấu gạch nối, dấu câu
 * Ví dụ: " k-109 " -> "K109", "yn 020" -> "YN020"
 */
function normalizeProductCode(code) {
    if (!code) return "";
    const norm = removeVietnameseTones(code).toUpperCase();
    return norm.replace(/[\s\-_/\\.]+/g, "");
}

/**
 * Tách từ khóa và tiểu từ định danh model (hỗ trợ phân rã chữ - số):
 * Ví dụ: "ax88d" -> ["ax88d", "ax", "88d", "88", "d"]
 *        "hbt2000" -> ["hbt2000", "hbt", "2000"]
 */
function tokenizeModelText(text) {
    if (!text) return [];
    const clean = normalizeSearchText(text);
    if (!clean) return [];
    const tokens = new Set();
    const words = clean.split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
        const w = words[i];
        tokens.add(w);
        // Tách ranh giới chữ-số và số-chữ
        const splitAlphaNum = w
            .replace(/([a-z]+)(\d+)/g, "$1 $2")
            .replace(/(\d+)([a-z]+)/g, "$1 $2");
        const parts = splitAlphaNum.split(/\s+/).filter(Boolean);
        for (let j = 0; j < parts.length; j++) {
            tokens.add(parts[j]);
        }
        const compact = w.replace(/[\s\-_/\\.]+/g, "");
        if (compact) tokens.add(compact);
    }
    return Array.from(tokens);
}

/**
 * Danh sách dòng vợt chính thức chuẩn hóa (TSPORT RACKET CATALOG KNOWLEDGE)
 * Kết nối Hãng, Dòng vợt, Bí danh (viết tắt / tiếng lóng), và Model tiêu biểu.
 */
const TSPORT_RACKET_LINES = [
    {
        id: "halbertec",
        canonical: "Halbertec",
        brand: "Lining",
        aliases: ["halbertec", "habartec", "hbt", "ha", "hal"],
        models: ["1000", "2000", "3000", "5000", "7000", "8000", "9000", "motor"]
    },
    {
        id: "axforce",
        canonical: "Axforce",
        brand: "Lining",
        aliases: ["axforce", "ax force", "axf", "ax", "af"],
        models: ["cannon", "cannon pro", "cannon xc", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100"]
    },
    {
        id: "tectonic",
        canonical: "Tectonic",
        brand: "Lining",
        aliases: ["tectonic", "tec", "tt"],
        models: ["1", "2", "3", "6", "7", "7c", "7d", "7i", "9", "001c", "300c"]
    },
    {
        id: "bladex",
        canonical: "BladeX",
        brand: "Lining",
        aliases: ["bladex", "blade x", "bld", "blx", "bx"],
        models: ["200", "500", "700", "800", "900", "spiral"]
    },
    {
        id: "calibar",
        canonical: "3D Calibar",
        brand: "Lining",
        aliases: ["calibar", "3d calibar", "cls"],
        models: ["80tf", "900", "600", "300"]
    },
    {
        id: "windstorm",
        canonical: "Windstorm",
        brand: "Lining",
        aliases: ["windstorm", "ws"],
        models: ["72", "74", "78", "79", "79s", "79h"]
    },
    {
        id: "astrox",
        canonical: "Astrox",
        brand: "Yonex",
        aliases: ["astrox", "as", "ast"],
        models: ["88d", "88s", "88", "99", "77", "100zz", "100zx", "100tour", "100game", "100", "7", "2", "00"]
    },
    {
        id: "nanoflare",
        canonical: "Nanoflare",
        brand: "Yonex",
        aliases: ["nanoflare", "nano flare", "nf", "nano"],
        models: ["700", "800", "1000z", "1000", "70", "001"]
    },
    {
        id: "arcsaber",
        canonical: "Arcsaber",
        brand: "Yonex",
        aliases: ["arcsaber", "arc saber", "arc"],
        models: ["11", "7", "10", "1", "fd"]
    },
    {
        id: "duora",
        canonical: "Duora",
        brand: "Yonex",
        aliases: ["duora", "duo", "dz"],
        models: ["10", "7", "6", "8xp", "z strike"]
    },
    {
        id: "voltric",
        canonical: "Voltric",
        brand: "Yonex",
        aliases: ["voltric", "vt"],
        models: ["zf2", "z force", "80", "70"]
    },
    {
        id: "thruster",
        canonical: "Thruster",
        brand: "Victor",
        aliases: ["thruster", "tk"],
        models: ["ryuga", "ryuga 2", "ryuga ii", "ryuga td", "f", "k220h", "hmr", "hmr pro", "9990"]
    },
    {
        id: "auraspeed",
        canonical: "Auraspeed",
        brand: "Victor",
        aliases: ["auraspeed", "aura speed", "ars", "arsp", "asp"],
        models: ["90k", "100x", "8000", "hs", "hs plus", "70k"]
    },
    {
        id: "drivex",
        canonical: "DriveX",
        brand: "Victor",
        aliases: ["drivex", "drive x", "dx"],
        models: ["9x", "8k", "7k", "6k", "10", "9990"]
    },
    {
        id: "bravesword",
        canonical: "Brave Sword",
        brand: "Victor",
        aliases: ["bravesword", "brave sword", "bs"],
        models: ["12", "11", "10", "7777x"]
    }
];

/**
 * Nhận diện sản phẩm thuộc dòng vợt nào dựa trên Hãng và Tên vợt
 */
function identifyProductLine(brand, name) {
    const normBrand = removeVietnameseTones(brand);
    const normName = removeVietnameseTones(name);
    const tokens = new Set(tokenizeModelText(normName));

    for (let i = 0; i < TSPORT_RACKET_LINES.length; i++) {
        const line = TSPORT_RACKET_LINES[i];
        const lineBrand = line.brand.toLowerCase();
        if (normBrand && normBrand !== "khac" && normBrand !== lineBrand) {
            continue;
        }

        // Kiểm tra alias trong tokens
        for (let j = 0; j < line.aliases.length; j++) {
            const alias = line.aliases[j];
            if (tokens.has(alias)) {
                return line;
            }
        }

        // Nếu hãng khớp, kiểm tra các model đặc trưng trong tên
        if (normBrand === lineBrand) {
            if (line.id === "astrox" && (tokens.has("88d") || tokens.has("88s") || tokens.has("99") || tokens.has("77") || tokens.has("100zz") || tokens.has("100zx") || tokens.has("100tour"))) {
                return line;
            }
            if (line.id === "nanoflare" && (tokens.has("700") || tokens.has("800") || tokens.has("1000z") || tokens.has("1000") || tokens.has("700game"))) {
                return line;
            }
            if (line.id === "auraspeed" && (tokens.has("90k") || tokens.has("100x") || tokens.has("arsp") || (tokens.has("90") && normName.includes("mtl")))) {
                return line;
            }
            if (line.id === "thruster" && (tokens.has("ryuga") || tokens.has("tk"))) {
                return line;
            }
            if (line.id === "halbertec" && (tokens.has("hbt") || tokens.has("halbertec") || tokens.has("habartec"))) {
                return line;
            }
            if (line.id === "axforce" && (tokens.has("cannon") || tokens.has("axforce"))) {
                return line;
            }
        }
    }
    return null;
}

/**
 * Lấy danh sách các dòng vợt khớp với tiền tố/bí danh (ví dụ "ha" -> [halbertec], "ax" -> [astrox, axforce])
 */
function getLinesForPrefix(prefix) {
    if (!prefix) return [];
    const pfxNorm = removeVietnameseTones(prefix).toLowerCase().trim();
    if (!pfxNorm) return [];
    const matchingLines = [];
    for (let i = 0; i < TSPORT_RACKET_LINES.length; i++) {
        const line = TSPORT_RACKET_LINES[i];
        const hasHit = line.aliases.some(a => a === pfxNorm || (pfxNorm.length >= 2 && a.startsWith(pfxNorm)));
        if (hasHit) {
            matchingLines.push(line);
        }
    }
    return matchingLines;
}

/**
 * Phân tích từ khóa ghép dòng + model (ví dụ ax88d, nf700, tkryuga, hbt2000, ha 2000)
 */
function decomposeCompoundQuery(queryStr) {
    const clean = normalizeSearchText(queryStr);
    if (!clean) return null;
    const tokens = clean.split(/\s+/).filter(Boolean);

    // Dạng 2 từ phân tách: "ha 2000", "ax cannon", "axf cannon"
    if (tokens.length === 2) {
        const pfx = tokens[0];
        const rem = tokens[1];
        let lines = getLinesForPrefix(pfx);
        if (pfx === "ax" && ["88d", "88s", "88", "99", "77", "100zz"].some(m => rem.startsWith(m))) {
            const astroxLine = TSPORT_RACKET_LINES.find(l => l.id === "astrox");
            if (astroxLine) lines = [astroxLine];
        }
        if (lines.length > 0) {
            return {
                lines: lines,
                prefix: pfx,
                remainder: rem,
                remNorm: removeVietnameseTones(rem).replace(/\s+/g, ""),
                remTokens: tokenizeModelText(rem)
            };
        }
        return null;
    }

    // Dạng 1 từ viết liền: "ax88d", "nf700", "ars90k", "tkryuga", "hbt2000"
    if (tokens.length === 1) {
        const w = tokens[0];
        const knownPrefixes = [
            "halbertec", "habartec", "axforce", "nanoflare", "auraspeed", "thruster",
            "hbt", "axf", "ars", "arsp", "tk", "nf", "arc", "as", "ax", "ha", "hal", "tt", "bx", "dx", "bs"
        ];
        for (let i = 0; i < knownPrefixes.length; i++) {
            const pfx = knownPrefixes[i];
            if (w.startsWith(pfx) && w.length > pfx.length) {
                const rem = w.slice(pfx.length);
                let lines = getLinesForPrefix(pfx);
                if (pfx === "ax" && ["88d", "88s", "88", "99", "77", "100zz"].some(m => rem.startsWith(m))) {
                    const astroxLine = TSPORT_RACKET_LINES.find(l => l.id === "astrox");
                    if (astroxLine) lines = [astroxLine];
                }
                if (lines.length > 0) {
                    return {
                        lines: lines,
                        prefix: pfx,
                        remainder: rem,
                        remNorm: removeVietnameseTones(rem).replace(/\s+/g, ""),
                        remTokens: tokenizeModelText(rem)
                    };
                }
            }
        }
    }
    return null;
}

/**
 * Sinh biến thể mã vợt định dạng tương đương: HBT-2000 <-> HBT 2000 <-> HBT2000
 * Xử lý an toàn không nhập nhằng các model khác nhau.
 */
function generateCodeVariants(rawCode) {
    if (!rawCode) return [];
    const base = removeVietnameseTones(rawCode);
    if (!base) return [];

    const variants = new Set();
    variants.add(base);

    // Dạng nén: Bỏ hết khoảng trắng, gạch nối, dấu câu (ví dụ hbt2000, 100zz, 88dpro)
    const compact = base.replace(/[\s\-_/\\.]+/g, "");
    if (compact) variants.add(compact);

    // Dạng cách đều (ví dụ hbt 2000, 88 d pro)
    const spaced = base.replace(/[\-_/\\.]+/g, " ").replace(/\s+/g, " ").trim();
    if (spaced) variants.add(spaced);

    // Dạng gạch nối (ví dụ hbt-2000)
    const hyphenated = base.replace(/\s+/g, "-");
    if (hyphenated) variants.add(hyphenated);

    // Tách ranh giới chữ-số hoặc số-chữ (ví dụ hbt2000 -> hbt 2000, 100zz -> 100 zz)
    const splitAlphaNum = compact
        .replace(/([a-z]+)(\d+)/g, "$1 $2")
        .replace(/(\d+)([a-z]+)/g, "$1 $2")
        .trim();
    if (splitAlphaNum && splitAlphaNum !== compact) {
        variants.add(splitAlphaNum);
        variants.add(splitAlphaNum.replace(/\s+/g, "-"));
    }

    return Array.from(variants);
}

/**
 * Danh sách bí danh dòng vợt đã được xác thực trong giới cầu lông
 */
const VERIFIED_RACKET_ALIASES = {
    "astrox": ["as", "ast", "astrox"],
    "nanoflare": ["nf", "nanoflare"],
    "arcsaber": ["arc", "arcsaber"],
    "duora": ["duo", "duora"],
    "voltric": ["vt", "voltric"],
    "halbertec": ["hbt", "ha", "hal", "halbertec", "habartec"],
    "axforce": ["ax", "af", "axf", "axforce"],
    "tectonic": ["tt", "tectonic"],
    "bladex": ["bx", "bladex"],
    "calibar": ["calibar", "3d calibar"],
    "aeronaut": ["an", "aeronaut"],
    "turbocharging": ["tc", "turbocharging"],
    "auraspeed": ["ars", "arsp", "auraspeed"],
    "thruster": ["tk", "thruster"],
    "drivex": ["dx", "drivex"],
    "ryuga": ["ryuga"]
};

/**
 * Tính khoảng cách Levenshtein để xử lý lỗi gõ phím nhẹ (Fuzzy matching)
 */
function getLevenshteinDistance(s1, s2) {
    if (s1 === s2) return 0;
    const len1 = s1.length;
    const len2 = s2.length;
    if (len1 === 0) return len2;
    if (len2 === 0) return len1;
    if (Math.abs(len1 - len2) > 2) return 999; // thoát sớm nếu lệch quá 2 ký tự

    const d = [];
    for (let i = 0; i <= len1; i++) {
        d[i] = [];
        d[i][0] = i;
    }
    for (let j = 0; j <= len2; j++) {
        d[0][j] = j;
    }

    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
            d[i][j] = Math.min(
                d[i - 1][j] + 1,       // deletion
                d[i][j - 1] + 1,       // insertion
                d[i - 1][j - 1] + cost  // substitution
            );
            // Damerau transposition: Xử lý đảo 2 ký tự liền nhau trên điện thoại (ví dụ astorx -> astrox, yonxe -> yonex)
            if (i > 1 && j > 1 && s1[i - 1] === s2[j - 2] && s1[i - 2] === s2[j - 1]) {
                d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
            }
        }
    }
    return d[len1][len2];
}

/* =====================================================
   SEARCH ANALYTICS & TREND TRACKING
===================================================== */

const TSPORT_SEARCH_ANALYTICS_KEY = "tsport_search_analytics_v1";

const SearchAnalytics = {
    _sessionDebounceTimer: null,
    _lastLoggedQuery: "",

    getData: function () {
        try {
            const raw = localStorage.getItem(TSPORT_SEARCH_ANALYTICS_KEY);
            if (!raw) return { events: [], products: {} };
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" ? parsed : { events: [], products: {} };
        } catch (_) {
            return { events: [], products: {} };
        }
    },

    saveData: function (data) {
        try {
            const now = Date.now();
            const cutoff30d = now - 30 * 24 * 60 * 60 * 1000;
            if (Array.isArray(data.events)) {
                data.events = data.events.filter(e => Number(e.timestamp || 0) >= cutoff30d);
            }
            localStorage.setItem(TSPORT_SEARCH_ANALYTICS_KEY, JSON.stringify(data));
        } catch (_) {}
    },

    getProductInterestScore: function (productKey) {
        if (!productKey) return 0;
        const data = this.getData();
        const now = Date.now();
        const cutoff7d = now - 7 * 24 * 60 * 60 * 1000;
        const cutoff30d = now - 30 * 24 * 60 * 60 * 1000;

        let score = 0;
        const pKey = String(productKey).toLowerCase().trim();
        if (data.events && Array.isArray(data.events)) {
            data.events.forEach(e => {
                if (e.code && String(e.code).toLowerCase().trim() === pKey) {
                    const ts = Number(e.timestamp || 0);
                    if (ts >= cutoff7d) {
                        score += (e.type === "suggestion_selected" ? 3 : 2);
                    } else if (ts >= cutoff30d) {
                        score += (e.type === "suggestion_selected" ? 2 : 1);
                    }
                }
            });
        }
        return score;
    },

    logEvent: function (type, payload) {
        if (!type) return;
        const now = Date.now();
        const eventData = {
            type: String(type),
            query: normalizeSearchText(payload && payload.query ? payload.query : ""),
            code: String((payload && payload.code) || "").trim(),
            name: String((payload && payload.name) || "").trim(),
            referrer: (document.referrer ? document.referrer.slice(0, 150) : "direct"),
            timestamp: now
        };

        if (type === "search_submitted" && eventData.query) {
            if (this._lastLoggedQuery === eventData.query) return;
            this._lastLoggedQuery = eventData.query;
        }

        try {
            const data = this.getData();
            if (!Array.isArray(data.events)) data.events = [];
            data.events.push(eventData);

            if (eventData.code) {
                if (!data.products) data.products = {};
                const pk = eventData.code.toLowerCase();
                if (!data.products[pk]) data.products[pk] = { clicks: 0, lastAt: now };
                data.products[pk].clicks = (data.products[pk].clicks || 0) + 1;
                data.products[pk].lastAt = now;
            }

            this.saveData(data);
        } catch (_) {}

        this.dispatchRemote(eventData);
    },

    dispatchRemote: function (eventData) {
        try {
            const webhookUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl)
                ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim()
                : "";
            if (!webhookUrl) return;

            const bodyPayload = JSON.stringify({
                action: "log_search",
                ...eventData
            });

            if (navigator.sendBeacon) {
                const blob = new Blob([bodyPayload], { type: "text/plain;charset=utf-8" });
                navigator.sendBeacon(webhookUrl, blob);
            } else {
                fetch(webhookUrl, {
                    method: "POST",
                    mode: "no-cors",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: bodyPayload
                }).catch(function () {});
            }
        } catch (_) {}
    }
};


/* =====================================================
   DEPOSIT / VIETQR CONFIGURATION & STATUS HELPERS
===================================================== */

const TSPORT_DEPOSIT_CONFIG = {
    bankId: "MB",
    bankName: "MBBank",
    accountNo: "0395364443338",
    accountName: "",
    depositAmount: 35000,
    sheetCsvUrl: "", // Đã tắt link CSV công khai để bảo mật thông tin khách hàng; web chỉ đọc mã vợt qua Apps Script ?action=deposits
    localPendingKey: "tsport_pending_deposits_v1"
};

let tsportConfirmedDepositCodes = new Set();
let tsportPendingDepositCodes = new Set();

function normalizeDepositCode(rawCode) {
    return String(rawCode || "").trim().toUpperCase();
}

function isPostDateOlderThan60Days(product) {
    if (!product || !product["Ngày đăng"]) return false;
    const postTime = product._postTime ?? (typeof parseProductDate === "function" ? parseProductDate(product["Ngày đăng"]) : 0);
    if (!postTime || postTime <= 0) return false;
    return (Date.now() - postTime) > 60 * 86400000;
}

function isProductHot(product) {
    if (!product) return false;
    const note = String(product["Ghi chú"] || "");
    return /(?:^|[\s,;|(\[])(hot|hiếm)(?:$|[\s,;|)\]])|🔥/i.test(note);
}

function getLocalPendingDeposits() {
    try {
        const raw = localStorage.getItem(TSPORT_DEPOSIT_CONFIG.localPendingKey);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const cutoff = Date.now() - 15 * 60 * 1000;
        return parsed.filter(item => item && item.code && item.ts > cutoff);
    } catch (_) {
        return [];
    }
}

function canSubmitNewDeposit(code) {
    const norm = normalizeDepositCode(code);
    const activePending = getLocalPendingDeposits().filter(
        item => !tsportConfirmedDepositCodes.has(normalizeDepositCode(item.code))
    );
    if (norm && activePending.some(item => normalizeDepositCode(item.code) === norm)) {
        return { ok: false, reason: "⏳ Bạn vừa gửi yêu cầu cọc cho cây vợt này rồi. Vui lòng đợi shop xác nhận hoặc nhắn Zalo!" };
    }
    if (activePending.length >= 2) {
        return { ok: false, reason: "⚠️ Bạn đang có 2 yêu cầu đặt cọc chờ duyệt. Nếu cần cọc nhiều cây cùng lúc, vui lòng nhắn Zalo 0395364443!" };
    }
    return { ok: true };
}

function markLocalPendingDeposit(code) {
    const norm = normalizeDepositCode(code);
    if (!norm) return;
    tsportPendingDepositCodes.add(norm);
    try {
        const list = getLocalPendingDeposits().filter(item => item.code !== norm);
        list.push({ code: norm, ts: Date.now() });
        localStorage.setItem(TSPORT_DEPOSIT_CONFIG.localPendingKey, JSON.stringify(list));
    } catch (_) {}
}

function isProductDeposited(product) {
    if (!product) return false;
    const code = normalizeDepositCode(product["Mã"]);
    if (code && tsportConfirmedDepositCodes.has(code)) {
        return true;
    }
    const statusText = `${product["Tình trạng vợt"] || ""} ${product["Ghi chú"] || ""}`.toLowerCase();
    return /đã\s*(đặt\s*)?cọc|da\s*(dat\s*)?coc/.test(statusText);
}

function isProductDepositPending(product) {
    if (!product || isProductDeposited(product)) return false;
    const code = normalizeDepositCode(product["Mã"]);
    return Boolean(code && tsportPendingDepositCodes.has(code));
}

function buildDepositTransferContent(product, customerPhone, paymentMode) {
    const code = normalizeDepositCode(product && product["Mã"]) || "VOT";
    const phoneDigits = String(customerPhone || "").replace(/\D/g, "").slice(-10);
    const prefix = paymentMode === "full" ? "TT" : "COC";
    return phoneDigits ? `${prefix} ${code} ${phoneDigits}` : `${prefix} ${code}`;
}

function buildVietQRImageUrl(product, customerPhone, amountOverride, paymentMode) {
    const cfg = TSPORT_DEPOSIT_CONFIG;
    const addInfo = buildDepositTransferContent(product, customerPhone, paymentMode);
    const amt = Number(amountOverride) > 0 ? Math.round(Number(amountOverride)) : cfg.depositAmount;
    let url = `https://img.vietqr.io/image/${encodeURIComponent(cfg.bankId)}-${encodeURIComponent(cfg.accountNo)}-compact2.png?amount=${amt}&addInfo=${encodeURIComponent(addInfo)}`;
    if (cfg.accountName) {
        url += `&accountName=${encodeURIComponent(cfg.accountName)}`;
    }
    return url;
}

function copyTextToClipboard(text, onSuccess) {
    const str = String(text ?? "");
    if (!str) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(str).then(() => {
            if (onSuccess) onSuccess();
        }).catch(() => {
            if (typeof fallbackCopyText === "function") {
                fallbackCopyText(str, onSuccess);
            }
        });
    } else if (typeof fallbackCopyText === "function") {
        fallbackCopyText(str, onSuccess);
    }
}


