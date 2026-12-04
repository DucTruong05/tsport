/* =====================================================
   GET FOLDER
===================================================== */

function getFolderFromProduct(product) {

    if (!product) {
        return "";
    }


    let value =
        String(
            product["Ảnh chi tiết"] ?? ""
        ).trim();


    if (!value) {
        return "";
    }


    if (value.startsWith("/TSPORT/")) {
        return value;
    }


    if (value.startsWith("TSPORT/")) {
        return "/" + value;
    }


    const imageKitMatch =
        value.match(
            /imagekit\.io\/dashboard\/media-library\/([^/?#]+)/
        );


    if (imageKitMatch) {

        try {

            let encoded =
                imageKitMatch[1]
                    .replace(/-/g, "+")
                    .replace(/_/g, "/");


            while (
                encoded.length % 4 !== 0
            ) {

                encoded += "=";

            }


            const decoded =
                decodeURIComponent(
                    atob(encoded)
                );


            return decoded.startsWith("/")
                ? decoded
                : "/" + decoded;


        } catch (error) {

            console.error(
                "ImageKit decode error:",
                error
            );

            return "";

        }

    }


    return (
        "/TSPORT/" +
        value.replace(/^\/+/, "")
    );

}


/* =====================================================
   LOAD GALLERY
===================================================== */

const galleryCache = new Map();

async function loadGalleryImages(folder) {

    if (!folder) {
        return [];
    }


    if (galleryCache.has(folder)) {
        return galleryCache.get(folder);
    }

    const galStoreKey = "tsport_gal_v1:" + folder;
    try {
        const rawCached = sessionStorage.getItem(galStoreKey);
        if (rawCached) {
            const parsed = JSON.parse(rawCached);
            if (parsed && Array.isArray(parsed.urls) && parsed.urls.length && (Date.now() - (parsed.ts || 0)) < 15 * 60 * 1000) {
                galleryCache.set(folder, parsed.urls);
                return parsed.urls;
            }
        }
    } catch (_) {}


    const url =
        IMAGE_API +
        "?folder=" +
        encodeURIComponent(folder);


    try {

        const response =
            await fetch(
                url,
                {
                    cache: "default"
                }
            );


        if (!response.ok) {

            throw new Error(
                "R2 Worker HTTP " +
                response.status
            );

        }


        const data =
            await response.json();


        if (
            !data ||
            !data.success ||
            !Array.isArray(data.images)
        ) {

            return [];

        }


        const urls = data.images
            .map(image => {

                if (!image) {
                    return "";
                }


                if (image.r2Url) {
                    return String(
                        image.r2Url
                    ).trim();
                }


                if (image.filePath) {

                    const filePath =
                        String(
                            image.filePath
                        ).trim();


                    return (
                        IMAGE_API +
                        "?key=" +
                        encodeURIComponent(
                            filePath.replace(
                                /^\/+/,
                                ""
                            )
                        )
                    );

                }


                if (image.url) {

                    return String(
                        image.url
                    ).trim();

                }


                return "";

            })
            .filter(Boolean);


        if (urls.length > 0) {
            galleryCache.set(folder, urls);
            try {
                sessionStorage.setItem(galStoreKey, JSON.stringify({ ts: Date.now(), urls: urls }));
            } catch (_) {}
        }

        return urls;


    } catch (error) {

        console.error(
            "R2 GALLERY ERROR:",
            error
        );

        return [];

    }

}


/* =====================================================
   COPY RACKET CODE & DETAIL
===================================================== */

let copyToastTimer = null;

function showCopyToast(message) {
    const toast = document.getElementById("copyToast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    if (copyToastTimer) {
        clearTimeout(copyToastTimer);
    }
    copyToastTimer = setTimeout(() => {
        toast.classList.remove("is-visible");
        copyToastTimer = null;
    }, 2200);
}

function copyRacketCode(rawCode, btnEl) {
    const code = String(rawCode ?? "").trim();
    if (!code) return;

    const onCopied = () => {
        showCopyToast(`✓ Đã copy mã vợt: #${code}`);
        if (btnEl) {
            btnEl.classList.add("is-copied");
            btnEl.textContent = `✓ Đã copy`;
            setTimeout(() => {
                if (btnEl && btnEl.isConnected) {
                    btnEl.classList.remove("is-copied");
                    btnEl.textContent = `📋 Copy mã`;
                }
            }, 2200);
        }
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(code).then(onCopied).catch(() => {
            fallbackCopyText(code, onCopied);
        });
    } else {
        fallbackCopyText(code, onCopied);
    }
}

function fallbackCopyText(text, callback) {
    try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, text.length);
        document.execCommand("copy");
        document.body.removeChild(ta);
        if (callback) callback();
    } catch (err) {
        console.warn("Clipboard fallback error:", err);
    }
}

let isDetailOpen = false;
let lastDetailReturnCode = "";
let lastDetailReturnTop = null;

function renderVotproVerdictHTML(product) {
    if (!product) return "";
    const name = String(product["Tên vợt"] || "Vợt cầu lông").trim();
    const kb = typeof window.findLocalVotproMatch === "function" ? window.findLocalVotproMatch(product) : null;
    const specs = typeof parseProductTechSpecs === "function" ? parseProductTechSpecs(product["Lối đánh"] || "") : {};
    const metrics = typeof computeRacketVisualMetrics === "function" ? computeRacketVisualMetrics(specs) : null;

    const lvMap = { beginner: "mới chơi / phong trào", intermediate: "trung bình", advanced: "khá", pro: "khá tốt / bán chuyên" };
    const psMap = { attack: "tấn công", "all-round": "công thủ toàn diện", control: "kiểm soát / điều cầu", speed: "tốc độ / phản tạt", defense: "phòng thủ" };
    const stMap = { "extra-stiff": "đũa siêu cứng", stiff: "đũa cứng", medium: "đũa trung bình", flexible: "đũa dẻo" };
    const balMap = { "head-heavy": "nặng đầu", "slightly-head-heavy": "hơi nặng đầu", even: "cân bằng", "head-light": "nhẹ đầu" };

    let levels = (kb && Array.isArray(kb.lv) && kb.lv.length)
        ? kb.lv.map(l => lvMap[l] || l).join(", ")
        : (specs.level ? specs.level.toLowerCase() : "");
    let styles = (kb && Array.isArray(kb.ps) && kb.ps.length)
        ? kb.ps.map(s => psMap[s] || s).join(", ")
        : (specs.playStyle ? specs.playStyle.toLowerCase() : "");
    let shaftText = (kb && kb.st && stMap[kb.st]) ? stMap[kb.st] : (specs.stiffness ? ("đũa " + specs.stiffness.toLowerCase()) : "");
    let balText = (kb && kb.bp && kb.bal && balMap[kb.bal])
        ? balMap[kb.bal]
        : (specs.balance ? specs.balance.replace(/\s*\(\d+\s*mm\)/i, "").toLowerCase() : ((kb && kb.bal && balMap[kb.bal]) ? balMap[kb.bal] : ""));

    const barScore = (lbl) => {
        if (!metrics || !Array.isArray(metrics.bars)) return 0;
        const b = metrics.bars.find(x => x.label === lbl);
        return b ? Number(b.score || 0) : 0;
    };
    const pw = (kb && kb.rt && kb.rt.pw) ? kb.rt.pw : barScore("Lực đập");
    const sp = (kb && kb.rt && kb.rt.sp) ? kb.rt.sp : barScore("Tốc độ");
    const ct = (kb && kb.rt && kb.rt.ct) ? kb.rt.ct : barScore("Kiểm soát");
    const df = (kb && kb.rt && kb.rt.df) ? kb.rt.df : barScore("Phòng thủ");
    const fg = (kb && kb.rt && kb.rt.fg) ? kb.rt.fg : barScore("Dễ đánh");

    if (!balText && metrics && metrics.balanceLabel) balText = metrics.balanceLabel.toLowerCase();
    if (!shaftText) shaftText = fg >= 7 ? "đũa dẻo / trợ lực" : (fg <= 4 ? "đũa cứng" : "đũa trung bình");
    if (!levels) levels = fg >= 7 ? "newbie đến trung bình yếu" : (fg <= 4 ? "khá, bán chuyên" : "trung bình, khá");
    if (!styles) {
        if (pw >= 8) styles = "tấn công";
        else if (sp >= 8 || df >= 8) styles = "phòng thủ, tốc độ / phản tạt";
        else styles = "công thủ toàn diện";
    }

    // Xác định các chỉ số nổi bật & Điểm mạnh
    const rankedStats = [
        { key: "pw", label: "lực đập", title: "Lực đập", score: pw },
        { key: "ct", label: "kiểm soát", title: "Kiểm soát", score: ct },
        { key: "sp", label: "tốc độ vung vợt", title: "Tốc độ vung vợt", score: sp },
        { key: "df", label: "phòng thủ", title: "Phòng thủ linh hoạt", score: df },
        { key: "fg", label: "dễ đánh, trợ lực", title: "Dễ đánh, trợ lực tốt", score: fg }
    ].sort((a, b) => b.score - a.score);

    const strengths = [];
    const cautions = [];
    rankedStats.forEach(st => {
        if (st.score >= 7 && strengths.length < 3) {
            strengths.push(`${st.title}: ${st.score}/10`);
        }
    });
    if (!strengths.length) strengths.push("Cân bằng đều, phù hợp lối chơi: " + styles);

    // THUẬT TOÁN ĐÁNH ĐỔI (Mỗi điểm mạnh luôn kéo theo điểm yếu đối lập vật lý)
    const isStiff = /cứng|siêu cứng/i.test(shaftText) || (fg > 0 && fg <= 4);
    const isFlex = /dẻo/i.test(shaftText);
    const isMedEasy = !isFlex && !isStiff && fg >= 7;
    const isHeadHeavy = /nặng đầu/i.test(balText) && !/hơi nặng đầu|nhẹ đầu/i.test(balText);
    const isHeadLight = /nhẹ đầu/i.test(balText);

    if (pw >= 8 || (isHeadHeavy && sp <= 6)) {
        cautions.push(sp > 0 && sp <= 5
            ? `Xoay trở & phòng thủ chậm hơn (${sp}/10), dễ hụt nhịp khi đánh đôi tốc độ cao`
            : "Đầu vợt nặng nên xoay trở chậm hơn, dễ mỏi cổ tay khi đánh lâu");
    }
    if (isStiff) {
        cautions.push(`Kén lực tay & ít trợ lực (Dễ đánh: ${fg || 3}/10), không hợp người mới`);
    }
    if (isFlex) {
        cautions.push("Vì đũa dẻo dễ đánh nên độ ổn định khi đập gắt / đè cầu tốc độ cao sẽ kém hơn đũa cứng");
    } else if (isMedEasy) {
        cautions.push("Thân vợt trung bình trợ lực nên độ đầm và ổn định khi đập gắt hết lực sẽ vừa phải hơn đũa cứng chuyên nghiệp");
    }
    if (sp >= 8 || df >= 8 || isHeadLight) {
        if (pw > 0 && pw <= 6) {
            cautions.push(`Lực đập cuối sân không quá uy lực (${pw}/10), cần tự dùng thêm lực tay`);
        } else {
            cautions.push("Không đầm cầu bằng các dòng chuyên công nặng đầu");
        }
    }
    if (!cautions.length) {
        cautions.push("Thông số đều ở mức cân bằng, không quá bùng nổ ở một điểm cực đoan nào");
    }

    const topStat = rankedStats[0];
    const summaryParts = [];
    summaryParts.push(`Có, nếu bạn ở trình độ ${levels}${styles ? ` và thích lối đánh ${styles}` : ""}.`);
    if (topStat && topStat.score > 0) {
        summaryParts.push(`Điểm mạnh nhất là ${topStat.label} (${topStat.score}/10).`);
    }
    if (shaftText || balText) {
        summaryParts.push(`Đặc tính nổi bật: ${[balText, shaftText].filter(Boolean).join(", ")}.`);
    }
    if (kb && Array.isArray(kb.eb) && kb.eb.length) {
        summaryParts.push(`VĐV tin dùng: ${kb.eb.slice(0, 3).join(", ")}.`);
    }

    return `
        <div class="vp-verdict-card">
            <div class="vp-verdict-head">
                <h3 class="vp-verdict-title">${escapeHTML(name)} có tốt không?</h3>
            </div>
            <p class="vp-verdict-desc">${escapeHTML(summaryParts.join(" "))}</p>
            <div class="vp-verdict-cols">
                <div class="vp-verdict-col">
                    <div class="vp-verdict-sub is-pro">Điểm mạnh</div>
                    ${strengths.slice(0, 3).map(s => `<div class="vp-verdict-item is-pro">✓ ${escapeHTML(s)}</div>`).join("")}
                </div>
                <div class="vp-verdict-col">
                    <div class="vp-verdict-sub is-con">Cần cân nhắc</div>
                    ${cautions.slice(0, 3).map(c => `<div class="vp-verdict-item is-con">ⓘ ${escapeHTML(c)}</div>`).join("")}
                </div>
            </div>
        </div>
    `;
}

function renderSimilarRacketsHTML(product) {
    if (!product || typeof products === "undefined" || !Array.isArray(products) || products.length < 2) return "";
    const curCode = String(product["Mã"] || "").trim().toUpperCase();
    const curSpecs = typeof parseProductTechSpecs === "function" ? parseProductTechSpecs(product["Lối đánh"] || "") : {};
    const curKb = typeof window.findLocalVotproMatch === "function" ? window.findLocalVotproMatch(product) : null;
    const curPrice = getProductWebPriceVnd_(product);

    const norm = (v) => String(v || "").toLowerCase().trim();
    const curBal = curKb && curKb.bal ? curKb.bal : norm(curSpecs.balance);
    const curSt = curKb && curKb.st ? curKb.st : norm(curSpecs.stiffness);
    const curStyle = norm(curSpecs.playStyle);

    const scored = [];
    for (let i = 0; i < products.length; i++) {
        const cand = products[i];
        if (!cand) continue;
        if (typeof window.enrichProductWith3Web === "function" && !cand._specSource3Web) {
            window.enrichProductWith3Web(cand);
        }
        const cCode = String(cand["Mã"] || "").trim().toUpperCase();
        if (!cCode || cCode === curCode) continue;
        if (typeof isProductDeposited === "function" && isProductDeposited(cand)) continue;
        if (typeof isProductDepositPending === "function" && isProductDepositPending(cand)) continue;
        const cPrice = getProductWebPriceVnd_(cand);
        if (!cPrice || cPrice <= 0) continue;

        const cSpecs = typeof parseProductTechSpecs === "function" ? parseProductTechSpecs(cand["Lối đánh"] || "") : {};
        const cKb = typeof window.findLocalVotproMatch === "function" ? window.findLocalVotproMatch(cand) : null;
        const cBal = cKb && cKb.bal ? cKb.bal : norm(cSpecs.balance);
        const cSt = cKb && cKb.st ? cKb.st : norm(cSpecs.stiffness);
        const cStyle = norm(cSpecs.playStyle);

        let score = 0;
        const reasons = [];
        if (curBal && cBal && (curBal === cBal || cBal.includes(curBal) || curBal.includes(cBal))) {
            score += 35;
            if (cSpecs.balance) reasons.push(cSpecs.balance.split("(")[0].trim());
        }
        if (curSt && cSt && (curSt === cSt || cSt.includes(curSt) || curSt.includes(cSt))) {
            score += 25;
            if (cSpecs.stiffness) reasons.push("Đũa " + cSpecs.stiffness.toLowerCase());
        }
        if (curStyle && cStyle) {
            const words = curStyle.split(/[,/–-]+/).map(w => w.trim()).filter(w => w.length >= 4);
            if (words.some(w => cStyle.includes(w))) {
                score += 20;
            }
        }
        if (curKb && curKb.rt && cKb && cKb.rt) {
            const diff = Math.abs((curKb.rt.pw || 6) - (cKb.rt.pw || 6))
                + Math.abs((curKb.rt.sp || 6) - (cKb.rt.sp || 6))
                + Math.abs((curKb.rt.ct || 6) - (cKb.rt.ct || 6));
            score += Math.max(0, 20 - diff * 3);
        }
        if (curPrice > 0 && Math.abs(cPrice - curPrice) / curPrice <= 0.35) {
            score += 10;
            if (!reasons.length) reasons.push("Cùng tầm giá");
        }
        if (String(cand["Hãng"] || "").toLowerCase() === String(product["Hãng"] || "").toLowerCase()) {
            score += 8;
        }
        if (score >= 8) {
            scored.push({ product: cand, score: score, reasons: reasons.slice(0, 2), price: cPrice });
        }
    }

    scored.sort((a, b) => b.score - a.score || Math.abs(a.price - curPrice) - Math.abs(b.price - curPrice));
    const topItems = scored.slice(0, 6);
    if (!topItems.length) return "";
    const curNameShort = String(product["Tên vợt"] || "").trim();
    const curIdx = products.indexOf(product);

    return `
        <div class="vp-similar-section" id="detailSimilarSection">
            <div class="vp-similar-head">
                <div class="vp-similar-head-text">
                    <h3 class="vp-similar-title">🎯 Vợt cảm giác tương tự ĐANG CÒN HÀNG tại TSPORT</h3>
                    <span class="vp-similar-sub">Vuốt ngang hoặc bấm mũi tên để xem từng cây</span>
                </div>
                <div class="vp-sim-nav-group">
                    <button type="button" class="vp-sim-nav-btn" data-sim-dir="-1" aria-label="Xem cây trước">‹</button>
                    <button type="button" class="vp-sim-nav-btn" data-sim-dir="1" aria-label="Xem cây tiếp">›</button>
                </div>
            </div>
            <div class="vp-similar-list" id="vpSimilarTrack">
                ${topItems.map((item, simIdx) => {
                    const p = item.product;
                    const idx = products.indexOf(p);
                    const img = getImageUrl(p["Ảnh"] || "");
                    const pSpecs = typeof parseProductTechSpecs === "function" ? parseProductTechSpecs(p["Lối đánh"] || "") : {};
                    const priceStr = p._discount ? `${p._discount.salePriceK}k` : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : p["Giá"]);
                    const vndStr = item.price > 0 ? (item.price.toLocaleString("vi-VN") + " đ") : priceStr;
                    const pills = [];
                    if (pSpecs.balance) pills.push(pSpecs.balance.split("(")[0].trim());
                    if (pSpecs.stiffness) pills.push("Đũa " + pSpecs.stiffness.toLowerCase());
                    if (pSpecs.tension) pills.push(pSpecs.tension.split("(")[0].trim());
                    if (p["Tình trạng cước"]) pills.push(p["Tình trạng cước"]);
                    return `
                        <div class="vp-sim-row" role="button" tabindex="0" onclick="if(products[${idx}]) showDetail(products[${idx}]);">
                            <img class="vp-sim-row-img" src="${escapeHTML(img)}" alt="${escapeHTML(p["Tên vợt"] || "")}" loading="${simIdx < 2 ? "eager" : "lazy"}" decoding="async">
                            <div class="vp-sim-row-body">
                                <div class="vp-sim-row-top">
                                    <span class="vp-sim-row-name">${escapeHTML(p["Tên vợt"] || "")}</span>
                                    <span class="vp-sim-row-code">#${escapeHTML(p["Mã"] || "")}</span>
                                </div>
                                <div class="vp-sim-row-brand">${escapeHTML(p["Hãng"] || "")}</div>
                                <div class="vp-sim-row-pills">
                                    ${pills.slice(0, 3).map(t => `<span class="vp-sim-pill">${escapeHTML(t)}</span>`).join("")}
                                    ${(curIdx >= 0 && typeof window.openComparePage === "function")
                                        ? `<button type="button" class="vp-sim-pill is-cmp" onclick="event.stopPropagation(); window._tsportCompareReturnProduct=products[${curIdx}]; window.openComparePage(products[${curIdx}], products[${idx}]);">So sánh với ${escapeHTML(curNameShort)}</button>`
                                        : ""}
                                </div>
                            </div>
                            <div class="vp-sim-row-price">
                                <div class="vp-sim-price-main">${escapeHTML(priceStr)}</div>
                                <div class="vp-sim-price-sub">${escapeHTML(vndStr)}</div>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        </div>
    `;
}

async function showDetail(product) {

    if (typeof window.enrichProductWith3Web === "function") {
        window.enrichProductWith3Web(product);
    }

    const wasDetailOpen = isDetailOpen;
    isDetailOpen = true;
    scrollHintHidden = false;
    document.body.classList.add("is-detail-open");
    const homeBannerEl = document.querySelector(".ts-home-banner-wrap");
    if (homeBannerEl) homeBannerEl.style.display = "none";

    if (!wasDetailOpen) {
        productsScrollPosition =
            window.scrollY ??
            window.pageYOffset ??
            document.documentElement.scrollTop ??
            document.body.scrollTop ??
            0;
        try { sessionStorage.setItem("tsport_catalog_scroll_y", String(productsScrollPosition)); } catch (_) {}
        const cCode = String(product["Mã"] || "").trim().toUpperCase();
        lastDetailReturnCode = cCode;
        lastDetailReturnTop = null;
        if (cCode) {
            const cardEl = document.querySelector(`#products .card[data-code="${CSS && CSS.escape ? CSS.escape(cCode) : cCode.replace(/"/g, "")}"]`);
            if (cardEl) {
                lastDetailReturnTop = cardEl.getBoundingClientRect().top;
            }
        }
    }


    if ("scrollRestoration" in history) {
        history.scrollRestoration = "manual";
    }


    const productsContainer =
        document.getElementById(
            "products"
        );


    productsContainer.classList.add(
        "no-reanimate"
    );


    productsContainer.style.display =
        "none";

    const countBarEl = document.querySelector(".count-bar");
    if (countBarEl) countBarEl.style.display = "none";


    document.getElementById(
        "count"
    ).style.display =
        "none";


    document.querySelector(
        ".filters"
    ).style.display =
        "none";


    document.querySelector(
        ".search-box"
    ).style.display =
        "none";


    window._currentDetailProduct = product;
    const detail =
        document.getElementById(
            "detail"
        );


    detail.style.display =
        "block";


    const image =
        getImageUrl(
            product["Ảnh"]
        );


    const imageHTML =
        image
        ?
        `
            <img
                class="detail-image"
                src="${escapeHTML(image)}"
                fetchpriority="high"
                decoding="async"
                alt="${escapeHTML(
                    product["Tên vợt"] || ""
                )}"
                decoding="async"
            >
        `
        :
        `
            <div class="no-image">
                Không có ảnh
            </div>
        `;


    const hideOldDate = typeof isPostDateOlderThan60Days === "function" && isPostDateOlderThan60Days(product);
    const dateHTML =
        (product["Ngày đăng"] && !hideOldDate)
        ?
        `
            <div class="detail-date">
                Đăng ngày:
                ${formatDisplayDate(
                    product["Ngày đăng"]
                )}
            </div>
        `
        :
        "";


    const racketCode =
        String(product["Mã"] ?? "").trim();

    const isDeposited = typeof isProductDeposited === "function" && isProductDeposited(product);
    const isDepositPending = !isDeposited && typeof isProductDepositPending === "function" && isProductDepositPending(product);

    const depositBtnHTML = isDeposited
        ? `<button type="button" class="detail-deposit-btn is-deposited" disabled>🔒 ĐÃ ĐẶT CỌC</button>`
        : isDepositPending
            ? `<button type="button" id="detailDepositBtn" class="detail-deposit-btn is-pending">⏳ Đang chờ xác nhận cọc</button>`
            : `<button type="button" id="detailDepositBtn" class="detail-deposit-btn">💳 Thanh toán</button>`;


    detail.innerHTML = `

        <div class="detail-sticky-bar">
            <button
                class="back"
                type="button"
                onclick="closeDetail()"
            >
                ← Quay lại
            </button>
        </div>


        <div class="detail-left-col">
            <div class="detail-image-box">

                ${imageHTML}
                ${image ? '<div class="ts-img-watermark is-detail" aria-hidden="true">TSPORT - vợt cũ</div>' : ''}


                <!-- MŨI TÊN HƯỚNG DẪN -->

                <div
                    id="detailScrollHint"
                    class="detail-scroll-hint"
                    onclick="document.querySelector('.detail-content')?.scrollIntoView({ behavior: 'smooth' })"
                    role="button"
                    tabindex="0"
                    title="Nhấn để cuộn xem chi tiết sản phẩm"
                >

                    <div class="detail-scroll-arrow">
                        ↓
                    </div>

                    <div class="detail-scroll-text">
                        Kéo xuống xem chi tiết
                    </div>

                </div>

            </div>

            <div id="detailThumbBar" class="detail-thumb-bar" style="display:none;"></div>

            <div class="detail-tech-col">
                ${renderTechSpecsSectionHTML(
                    product["Lối đánh"],
                    product["Tên vợt"]
                )}
            </div>
        </div>


        <div class="detail-content">

            <div class="detail-title-row">
                <div class="detail-brand">
                    ${escapeHTML(
                        product["Hãng"] || ""
                    )}
                </div>
                ${(!isDeposited && typeof isProductHot === "function" && isProductHot(product))
                    ? `<span class="detail-hot-badge">🔥 Vợt Hot / Hiếm</span>`
                    : ""}

                <div class="detail-name" title="${escapeHTML(product["Tên vợt"] || "")}">
                    ${escapeHTML(
                        product["Tên vợt"] || ""
                    )}
                </div>
            </div>

            <div class="detail-price-row">
                ${renderDetailPriceHTML(product)}
                ${(!isDeposited && !isDepositPending)
                    ? `<button type="button" id="detailBlindBagBtn" class="detail-blind-btn" title="Săn Túi Mù &amp; Nhập mã giảm giá">🎁 Túi mù</button>`
                    : ""}
            </div>

            <div class="detail-section-label">
                📋 Thông tin tình trạng vợt
            </div>

            <div class="info-grid">

                <div class="info-row info-row-blue info-row-code">

                    <strong>
                        Mã vợt
                    </strong>

                    <span class="info-val-code">${escapeHTML(
                        product["Mã"] || "-"
                    )}</span>

                </div>


                <div class="info-row info-row-highlight info-row-condition">

                    <strong>
                        Tình trạng vợt
                    </strong>

                    ${escapeHTML(
                        product["Tình trạng vợt"] || "-"
                    )}

                </div>


                <div class="info-row info-row-highlight info-row-string">

                    <strong>
                        Tình trạng cước
                    </strong>

                    ${escapeHTML(
                        product["Tình trạng cước"] || "-"
                    )}

                </div>


                <div class="info-row info-row-blue info-row-note">

                    <strong>
                        Ghi chú
                    </strong>

                    ${escapeHTML(
                        product["Ghi chú"] || "-"
                    )}

                </div>

            </div>

            <div class="detail-cta-wrap">
                ${(isDeposited || isDepositPending)
                    ? `<button type="button" class="detail-cta-btn detail-cart-btn" disabled style="opacity:0.55;cursor:not-allowed;">🛒 Tạm khóa</button>`
                    : `<button type="button" id="uDetailCartBtn" class="detail-cta-btn detail-cart-btn${(window.tsCart && window.tsCart.has(racketCode)) ? " is-in-cart" : ""}" data-cart-code="${escapeHTML(racketCode.toUpperCase())}">${(window.tsCart && window.tsCart.has(racketCode)) ? "✓ Đã trong giỏ hàng" : "🛒 Thêm vào giỏ hàng"}</button>`}
                ${depositBtnHTML}
            </div>

            ${dateHTML}

            ${renderVotproVerdictHTML(product)}

            <div
                id="detailGallery"
                class="detail-gallery"
            >

                <div class="detail-gallery-title">
                    Ảnh thực tế sản phẩm
                </div>

                <div class="loading">
                    Đang tải ảnh chi tiết...
                </div>

            </div>

        </div>

        ${renderSimilarRacketsHTML(product)}

        ${renderDetailPolicyAndCommentsHTML(product)}

        <div class="detail-bottom-actions">
            <button
                type="button"
                class="detail-bottom-back"
                onclick="closeDetail()"
            >
                ← Quay lại danh sách
            </button>

            <a
                class="detail-cta-btn"
                href="https://zalo.me/0395364443"
                target="_blank"
                rel="noopener noreferrer"
            >
                💬 Nhắn Zalo tư vấn / Chốt vợt
            </a>
        </div>

    `;


    const depositBtn = document.getElementById("detailDepositBtn");
    if (typeof initSimilarCarousel3D === "function") {
        initSimilarCarousel3D();
    }
    if (typeof initDetailComments === "function") {
        initDetailComments(product);
    }

    const detailCartBtn = document.getElementById("uDetailCartBtn");
    if (detailCartBtn) {
        detailCartBtn.addEventListener("click", () => {
            if (window.tsCart && typeof window.tsCart.toggle === "function") {
                window.tsCart.toggle(product);
            }
        });
    }

    const detailBlindBtn = document.getElementById("detailBlindBagBtn");
    if (detailBlindBtn) {
        detailBlindBtn.addEventListener("click", () => {
            if (typeof window.openBlindBagModal === "function") {
                window.openBlindBagModal(racketCode);
            }
        });
    }
    if (depositBtn && !isDeposited) {
        depositBtn.addEventListener("click", () => {
            if (typeof openDepositModal === "function") {
                openDepositModal(product);
            }
        });
    }


    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;


    requestAnimationFrame(
        updateDetailScrollHint
    );


    const galleryContainer =
        document.getElementById(
            "detailGallery"
        );


    const folder =
        getFolderFromProduct(
            product
        );


    if (!folder) {

        galleryContainer.innerHTML = `

            <div class="detail-gallery-title">
                Ảnh thực tế sản phẩm
            </div>

            <div class="loading">
                Sản phẩm chưa có ảnh chi tiết.
            </div>

        `;

        return;

    }


    const urls =
        await loadGalleryImages(
            folder
        );


    if (!urls.length) {

        galleryContainer.innerHTML = `

            <div class="detail-gallery-title">
                Ảnh thực tế sản phẩm
            </div>

            <div class="loading">

                Không tìm thấy ảnh chi tiết.

                <br><br>

                Folder:

                ${escapeHTML(folder)}

            </div>

        `;

        return;

    }


    currentGallery =
        urls;


    currentImageIndex = 0;

    // Render horizontal thumbnail strip right under the main image
    const thumbBar = document.getElementById("detailThumbBar");
    if (thumbBar) {
        thumbBar.style.display = "flex";
        thumbBar.innerHTML = `
            <button type="button" class="detail-thumb-nav is-prev" aria-label="Ảnh trước">‹</button>
            <div class="detail-thumb-track"></div>
            <button type="button" class="detail-thumb-nav is-next" aria-label="Ảnh sau">›</button>
        `;
        const track = thumbBar.querySelector(".detail-thumb-track");
        const mainImgEl = document.querySelector(".detail-image-box img.detail-image");

        const selectThumbAt = (idx) => {
            if (!urls.length) return;
            const safeIdx = (idx + urls.length) % urls.length;
            currentImageIndex = safeIdx;
            if (mainImgEl) {
                mainImgEl.src = urls[safeIdx];
                mainImgEl.onclick = () => openGalleryImage(safeIdx);
            }
            if (track) {
                track.querySelectorAll(".detail-thumb-item").forEach((btn, i) => {
                    btn.classList.toggle("is-active", i === safeIdx);
                    if (i === safeIdx) {
                        btn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                    }
                });
            }
        };

        if (track) {
            urls.forEach((url, index) => {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "detail-thumb-item" + (index === 0 ? " is-active" : "");
                btn.setAttribute("aria-label", `Xem ảnh ${index + 1}`);
                const tImg = document.createElement("img");
                tImg.src = url;
                tImg.alt = `Ảnh ${index + 1}`;
                tImg.loading = index < 6 ? "eager" : "lazy";
                tImg.decoding = "async";
                btn.appendChild(tImg);
                btn.addEventListener("click", () => selectThumbAt(index));
                track.appendChild(btn);
            });
        }

        const prevBtn = thumbBar.querySelector(".detail-thumb-nav.is-prev");
        const nextBtn = thumbBar.querySelector(".detail-thumb-nav.is-next");
        if (prevBtn) prevBtn.addEventListener("click", () => selectThumbAt(currentImageIndex - 1));
        if (nextBtn) nextBtn.addEventListener("click", () => selectThumbAt(currentImageIndex + 1));

        // Sync main image click to current active gallery index
        if (mainImgEl) {
            mainImgEl.onclick = () => openGalleryImage(currentImageIndex);
        }
    }

    // Hide bottom duplicate gallery since photos are now right under main image
    galleryContainer.style.display = "none";
    galleryContainer.innerHTML = "";
    return;


    galleryContainer.innerHTML = `

        <div class="detail-gallery-title">
            Ảnh thực tế sản phẩm
            <span class="gallery-count-badge">
                ${urls.length} ảnh
            </span>
        </div>

        <div
            id="detailGalleryGrid"
            class="detail-gallery-grid"
        ></div>

    `;


    const galleryGrid =
        document.getElementById(
            "detailGalleryGrid"
        );

    const galleryFragment =
        document.createDocumentFragment();


    urls.forEach(
        (url, index) => {

            const item =
                document.createElement(
                    "div"
                );


            item.className =
                "detail-gallery-item";


            const img =
                document.createElement(
                    "img"
                );


            img.src = url;

            img.alt =
                `Ảnh chi tiết ${index + 1}`;

            img.loading = index < 4 ? "eager" : "lazy";
            img.decoding = "async";


            const indexBadge =
                document.createElement(
                    "span"
                );

            indexBadge.className =
                "gallery-item-index";

            indexBadge.textContent =
                `Ảnh ${index + 1}/${urls.length}`;


            item.appendChild(img);

            item.appendChild(indexBadge);


            item.addEventListener(
                "click",
                () => openGalleryImage(index)
            );


            galleryFragment.appendChild(item);

        }
    );

    galleryGrid.appendChild(galleryFragment);

}


function initSimilarCarousel3D() {
    const track = document.getElementById("vpSimilarTrack");
    const section = document.getElementById("detailSimilarSection");
    if (!track || !section) return;

    const cards = Array.from(track.querySelectorAll(".vp-sim-row"));
    if (!cards.length) return;

    const apply3DCoverflow = () => {
        const trackRect = track.getBoundingClientRect();
        const centerX = trackRect.left + trackRect.width / 2;
        const maxDist = Math.max(trackRect.width * 0.6, 220);

        cards.forEach((card) => {
            const rect = card.getBoundingClientRect();
            const cardCenter = rect.left + rect.width / 2;
            const norm = Math.max(-1, Math.min(1, (cardCenter - centerX) / maxDist));
            const rotY = (-norm * 13).toFixed(2);
            const scale = (1 - Math.abs(norm) * 0.08).toFixed(3);
            const opacity = (1 - Math.abs(norm) * 0.22).toFixed(2);
            card.style.transform = `perspective(1000px) rotateY(${rotY}deg) scale(${scale})`;
            card.style.opacity = opacity;
        });
    };

    let rafId = null;
    track.addEventListener("scroll", () => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            rafId = null;
            apply3DCoverflow();
        });
    }, { passive: true });

    section.querySelectorAll(".vp-sim-nav-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
            const dir = Number(btn.getAttribute("data-sim-dir") || 1);
            const step = (cards[0].offsetWidth || 280) + 14;
            track.scrollBy({ left: dir * step, behavior: "smooth" });
        });
    });

    requestAnimationFrame(apply3DCoverflow);
}

function renderDetailPolicyAndCommentsHTML(product) {
    const code = String(product["Mã"] || "").trim();
    const name = String(product["Tên vợt"] || "").trim();
    return `
        <section class="ts-policy-box" aria-label="Chính sách bảo hành và thu lại vợt">
            <div class="ts-policy-head">
                <h3 class="ts-policy-title">CHÍNH SÁCH BẢO HÀNH &amp; THU LẠI VỢT TSPORT</h3>
            </div>
            <div class="ts-policy-grid">
                <div class="ts-policy-card">
                    <h4>1. Bảo hành</h4>
                    <ul>
                        <li>Bảo hành theo thời hạn và điều kiện cụ thể của từng cây vợt.</li>
                        <li>Hỗ trợ kiểm tra và xử lý các lỗi được xác định thuộc phạm vi bảo hành.</li>
                        <li>Không áp dụng bảo hành với vợt nứt, gãy, va đập, sử dụng sai cách hoặc hư hỏng do người dùng gây ra.</li>
                        <li>TSPORT hỗ trợ tư vấn và giải đáp các vấn đề phát sinh sau mua.</li>
                    </ul>
                </div>
                <div class="ts-policy-card">
                    <h4>2. Thu lại vợt</h4>
                    <ul>
                        <li>TSPORT nhận thu lại vợt đã mua tại shop, tùy tình trạng và nhu cầu thu mua.</li>
                        <li>Giá thu lại được định giá dựa trên độ mới, tình trạng thực tế và giá thị trường.</li>
                        <li>Khách hàng gửi hình ảnh vợt để shop báo giá trước.</li>
                        <li>Giao dịch chỉ hoàn tất sau khi hai bên thống nhất giá.</li>
                    </ul>
                </div>
            </div>
            <div class="ts-policy-note">TSPORT – Thu mua giá tốt, kiểm tra minh bạch, thanh toán nhanh chóng.</div>
        </section>

        <div class="ts-detail-banner-wrap">
            <img src="assets/banner-tsport.jpg" alt="TSPORT - Thu mua và trao đổi vợt cầu lông cũ" class="ts-store-banner-img" loading="lazy" decoding="async">
        </div>

        <section class="ts-comments-box" id="detailCommentsSection" aria-label="Bình luận về cây vợt">
            <div class="ts-comments-head">
                <h3 class="ts-comments-title">💬 Bình luận &amp; Hỏi đáp về ${escapeHTML(name || "cây vợt này")} ${code ? `(#${escapeHTML(code)})` : ""}</h3>
                <span class="ts-comments-sub">Đặt câu hỏi về vết xước, cảm giác đánh hoặc trao đổi thêm với mọi người</span>
            </div>
            <form id="detailCommentForm" class="ts-comment-form">
                <div class="ts-comment-row">
                    <input type="text" id="dcNameInput" class="ts-comment-input" placeholder="Tên của bạn *" maxlength="50" required>
                    <button type="submit" id="dcSubmitBtn" class="ts-comment-submit">Gửi bình luận</button>
                </div>
                <textarea id="dcTextInput" class="ts-comment-textarea" rows="2" placeholder="Nhập bình luận hoặc câu hỏi về cây vợt này..." maxlength="400" required></textarea>
                <div id="dcStatusMsg" class="ts-comment-status" style="display:none;"></div>
            </form>
            <div id="detailCommentsList" class="ts-comments-list"></div>
        </section>
    `;
}

function initDetailComments(product) {
    const form = document.getElementById("detailCommentForm");
    const listEl = document.getElementById("detailCommentsList");
    const nameEl = document.getElementById("dcNameInput");
    const textEl = document.getElementById("dcTextInput");
    const statusEl = document.getElementById("dcStatusMsg");
    if (!form || !listEl) return;

    const keyCode = String(product["Mã"] || product["Tên vợt"] || "general").trim().toUpperCase();
    const storageKey = "tsport_racket_comments_v1";

    const readAllComments = () => {
        try {
            const raw = localStorage.getItem(storageKey);
            const obj = raw ? JSON.parse(raw) : {};
            return obj && typeof obj === "object" ? obj : {};
        } catch (_) {
            return {};
        }
    };

    const renderList = (itemsOverride) => {
        const all = readAllComments();
        const items = Array.isArray(itemsOverride) ? itemsOverride : (Array.isArray(all[keyCode]) ? all[keyCode] : []);
        if (!items.length) {
            listEl.innerHTML = `<div class="ts-comment-empty">Chưa có bình luận nào cho cây vợt này. Hãy là người đầu tiên đặt câu hỏi!</div>`;
            return;
        }
        listEl.innerHTML = items.map((c) => `
            <div class="ts-comment-item">
                <div class="ts-comment-meta">
                    <strong>${escapeHTML(c.name || "Khách")}</strong>
                    <span>${escapeHTML(c.time || "")}</span>
                </div>
                <div class="ts-comment-body">${escapeHTML(c.text || "")}</div>
            </div>
        `).join("");
    };

    const webhookUrl = typeof TSPORT_REVIEWS_CONFIG !== "undefined" ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl || "").trim() : "";

    // Sync live comments from Google Sheet so deleted rows in Sheet/Excel disappear on web too
    const syncCommentsFromSheet = async () => {
        if (!webhookUrl) return;
        try {
            const res = await fetch(`${webhookUrl}?action=comments&code=${encodeURIComponent(keyCode)}&_t=${Date.now()}`, { cache: "no-store" });
            if (!res.ok) return;
            const data = await res.json();
            if (data && data.ok && Array.isArray(data.comments)) {
                const all = readAllComments();
                all[keyCode] = data.comments.slice(0, 30);
                try { localStorage.setItem(storageKey, JSON.stringify(all)); } catch (_) {}
                renderList(all[keyCode]);
            }
        } catch (_) {}
    };

    renderList();
    syncCommentsFromSheet();

    form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const author = nameEl ? nameEl.value.trim() : "";
        const text = textEl ? textEl.value.trim() : "";
        if (!author || !text) return;

        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")} · ${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()}`;
        const all = readAllComments();
        const arr = Array.isArray(all[keyCode]) ? all[keyCode] : [];
        arr.unshift({ name: author, text, time: timeStr });
        all[keyCode] = arr.slice(0, 30);
        try { localStorage.setItem(storageKey, JSON.stringify(all)); } catch (_) {}

        renderList(all[keyCode]);
        if (textEl) textEl.value = "";
        if (statusEl) {
            statusEl.style.display = "block";
            statusEl.textContent = "✅ Đã đăng bình luận của bạn!";
        }

        if (webhookUrl) {
            try {
                await fetch(webhookUrl, {
                    method: "POST",
                    mode: "no-cors",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({
                        action: "feedback",
                        kind: `Bình luận vợt #${keyCode}`,
                        contact: author,
                        message: text,
                        page: window.location.href
                    })
                });
            } catch (_) {}
        }
    });
}

/* =====================================================
   CLOSE DETAIL
===================================================== */

function closeDetail() {

    isDetailOpen = false;
    document.body.classList.remove("is-detail-open");
    const homeBannerEl = document.querySelector(".ts-home-banner-wrap");
    if (homeBannerEl) homeBannerEl.style.display = "";

    let savedScrollPosition = Number(productsScrollPosition) || 0;
    if (!savedScrollPosition) {
        try { savedScrollPosition = Number(sessionStorage.getItem("tsport_catalog_scroll_y") || 0) || 0; } catch (_) {}
    }


    document.getElementById(
        "detail"
    ).style.display =
        "none";


    document.getElementById(
        "products"
    ).style.display =
        "grid";


    document.getElementById(
        "count"
    ).style.display =
        "block";

    const countBarEl = document.querySelector(".count-bar");
    if (countBarEl) countBarEl.style.display = "flex";


    document.querySelector(
        ".filters"
    ).style.display =
        "flex";


    document.querySelector(
        ".search-box"
    ).style.display =
        "block";


    currentGallery = [];

    currentImageIndex = 0;


    const restoreExactCatalogPos = () => {
        if (lastDetailReturnCode && lastDetailReturnTop !== null) {
            const escCode = (typeof CSS !== "undefined" && CSS.escape) ? CSS.escape(lastDetailReturnCode) : lastDetailReturnCode.replace(/"/g, "");
            const cardEl = document.querySelector(`#products .card[data-code="${escCode}"]`);
            if (cardEl) {
                const curTop = cardEl.getBoundingClientRect().top;
                const delta = curTop - lastDetailReturnTop;
                if (Math.abs(delta) > 2) {
                    window.scrollBy(0, delta);
                }
                return;
            }
        }
        const cy = window.scrollY ?? window.pageYOffset ?? document.documentElement.scrollTop ?? 0;
        if (Math.abs(cy - savedScrollPosition) > 2) {
            window.scrollTo(0, savedScrollPosition);
            document.documentElement.scrollTop = savedScrollPosition;
            document.body.scrollTop = savedScrollPosition;
        }
    };

    /* Khôi phục vị trí scroll NGAY LẬP TỨC trong cùng tick trước khi trình duyệt paint */
    document.documentElement.style.scrollBehavior = "auto";
    void document.body.offsetHeight;

    window.scrollTo(0, savedScrollPosition);
    document.documentElement.scrollTop = savedScrollPosition;
    document.body.scrollTop = savedScrollPosition;
    restoreExactCatalogPos();

    requestAnimationFrame(() => {
        if (!isDetailOpen) restoreExactCatalogPos();
    });
    setTimeout(() => {
        if (!isDetailOpen) restoreExactCatalogPos();
    }, 45);

}


/* =====================================================
   SCROLL HINT
===================================================== */

let scrollHintRafPending = false;

function updateDetailScrollHint() {
    scrollHintRafPending = false;
    if (!isDetailOpen) return;

    const hint = document.getElementById("detailScrollHint");
    const imageBox = document.querySelector(".detail-image-box");
    if (!hint || !imageBox) return;

    const rect = imageBox.getBoundingClientRect();
    /*
       Cập nhật trạng thái hiển thị bằng class CSS .is-hidden khi vượt ngưỡng cuộn.
       Tuyệt đối không gán inline style.opacity hay style.background để
       loại bỏ hoàn toàn xung đột với CSS transition và chuyển đổi Theme.
    */
    if (rect.bottom <= 40) {
        if (!scrollHintHidden) {
            hint.classList.add("is-hidden");
            scrollHintHidden = true;
        }
    } else {
        if (scrollHintHidden) {
            hint.classList.remove("is-hidden");
            scrollHintHidden = false;
        }
    }
}


window.addEventListener(
    "scroll",
    () => {
        if (!isDetailOpen || scrollHintRafPending) {
            return;
        }
        scrollHintRafPending = true;
        requestAnimationFrame(updateDetailScrollHint);
    },
    {
        passive: true
    }
);


/* =====================================================
   TSPORT DEPOSIT MODAL CONTROLLER (VIETQR + APPS SCRIPT)
===================================================== */

let currentDepositProduct = null;
let currentDepositItems = [];
let currentPaymentMode = "deposit";
let currentAppliedVoucher = null;

function getDepositItemsWebPriceVnd_(items) {
    const list = Array.isArray(items) && items.length ? items : (currentDepositProduct ? [currentDepositProduct] : []);
    return list.reduce((sum, item) => sum + getProductWebPriceVnd_(item), 0);
}

function getDepositItemsCodes_(items) {
    const list = Array.isArray(items) && items.length ? items : (currentDepositProduct ? [currentDepositProduct] : []);
    return list.map((p) => String(p["Mã"] || "").trim().toUpperCase()).filter(Boolean);
}

function getProductWebPriceVnd_(product) {
    if (!product) return 0;
    if (product._discount && product._discount.salePriceK) {
        return Number(product._discount.salePriceK) * 1000;
    }
    const rawP = String(product["Giá"] || "").toLowerCase().replace(/[^0-9.,]/g, "").replace(",", ".");
    const pNum = parseFloat(rawP);
    if (isFinite(pNum) && pNum > 0) {
        return pNum > 10000 ? Math.round(pNum) : Math.round(pNum * 1000);
    }
    return 0;
}

function updateQrBlurState_() {
    const overlay = document.getElementById("tsdQrBlurOverlay");
    const nameEl = document.getElementById("tsdInputName");
    const phoneEl = document.getElementById("tsdInputPhone");
    const addrEl = document.getElementById("tsdInputAddress");
    if (!overlay) return;
    const nameOk = (nameEl ? nameEl.value.trim().length : 0) >= 2;
    const phoneDigits = phoneEl ? phoneEl.value.replace(/\D/g, "") : "";
    const phoneOk = phoneDigits.length >= 9;
    const addrOk = (addrEl ? addrEl.value.trim().length : 0) >= 6;
    if (nameOk && phoneOk && addrOk) {
        overlay.classList.add("is-unlocked");
    } else {
        overlay.classList.remove("is-unlocked");
    }
}

function updatePayModeAndQr_() {
    if (!currentDepositProduct) return;
    const qrImg = document.getElementById("tsdQrImg");
    const transferNoteEl = document.getElementById("tsdTransferNote");
    const phoneInput = document.getElementById("tsdInputPhone");
    const amountLabelEl = document.getElementById("tsdAmountLabel");
    const amountHighlightEl = document.getElementById("tsdAmountHighlight");
    const submitBtn = document.getElementById("tsdSubmitBtn");
    const fullSubEl = document.getElementById("tsdFullPaySub");

    const items = currentDepositItems.length ? currentDepositItems : [currentDepositProduct];
    const baseFullVnd = getDepositItemsWebPriceVnd_(items);
    const discountVnd = (currentAppliedVoucher && currentAppliedVoucher.discountK > 0) ? (currentAppliedVoucher.discountK * 1000) : 0;
    const fullVnd = baseFullVnd > 0 ? Math.max(35000, baseFullVnd - discountVnd) : 0;
    const depositAmt = Number((typeof TSPORT_DEPOSIT_CONFIG !== "undefined" && TSPORT_DEPOSIT_CONFIG.depositAmount) || 35000);
    const payAmt = (currentPaymentMode === "full" && fullVnd > 0) ? fullVnd : depositAmt;
    const phoneVal = phoneInput ? phoneInput.value.trim() : "";

    if (fullSubEl) {
        fullSubEl.textContent = fullVnd > 0
            ? ("CK đủ " + fullVnd.toLocaleString("vi-VN") + "đ" + (discountVnd > 0 ? ` (Đã giảm ${currentAppliedVoucher.discountK}k)` : " (Thanh toán 100%)"))
            : "Chuyển khoản 100% giá trị đơn hàng";
    }
    const summaryPriceWrap = document.getElementById("tsdSummaryPriceWrap");
    if (summaryPriceWrap && baseFullVnd > 0) {
        const baseK = Math.round(baseFullVnd / 1000);
        const finalK = Math.round(fullVnd / 1000);
        if (discountVnd > 0 && currentAppliedVoucher) {
            summaryPriceWrap.innerHTML = `Tổng giá: <s style="opacity:0.55;">${baseK}k</s> <strong style="color:#dc2626;">${finalK}k</strong> <span style="color:#b45309;font-size:11.5px;font-weight:700;">(-${currentAppliedVoucher.discountK}k mã ${escapeHTML(currentAppliedVoucher.code)})</span>`;
        } else {
            summaryPriceWrap.innerHTML = `Tổng giá: <strong>${baseK}k</strong>`;
        }
    }
    if (amountLabelEl) {
        amountLabelEl.textContent = currentPaymentMode === "full" ? "Số tiền thanh toán" : "Số tiền cọc";
    }
    if (amountHighlightEl) {
        amountHighlightEl.textContent = currentPaymentMode === "full"
            ? (payAmt.toLocaleString("vi-VN") + "đ (Thanh toán 100%)")
            : (items.length > 1 ? `35.000đ (Ship gộp ${items.length} cây)` : "35.000đ (Tiền ship)");
    }
    if (submitBtn && !submitBtn.disabled) {
        submitBtn.textContent = currentPaymentMode === "full"
            ? ("✅ TÔI ĐÃ CHUYỂN KHOẢN " + payAmt.toLocaleString("vi-VN") + "Đ")
            : "✅ TÔI ĐÃ CHUYỂN KHOẢN 35K";
    }

    const codes = getDepositItemsCodes_(items);
    const mergedProxy = items.length > 1
        ? Object.assign({}, currentDepositProduct, { "Mã": codes.join(" ") })
        : currentDepositProduct;
    const noteStr = buildDepositTransferContent(mergedProxy, phoneVal, currentPaymentMode);
    if (transferNoteEl) transferNoteEl.textContent = noteStr;
    if (qrImg) qrImg.src = buildVietQRImageUrl(mergedProxy, phoneVal, payAmt, currentPaymentMode);
}

function openDepositModal(productOrItems) {
    const modal = document.getElementById("tsportDepositModal");
    const itemsList = Array.isArray(productOrItems) ? productOrItems.filter(Boolean) : (productOrItems ? [productOrItems] : []);
    if (!modal || !itemsList.length) return;

    currentDepositItems = itemsList;
    currentDepositProduct = itemsList[0];
    currentPaymentMode = "deposit";
    currentAppliedVoucher = null;
    window._tsportWaitingDepositCode = "";

    const vInp = document.getElementById("tsdVoucherInput");
    const vMsg = document.getElementById("tsdVoucherMsg");
    if (vInp) {
        let savedV = "";
        try { savedV = sessionStorage.getItem("tsport_pending_voucher") || ""; } catch (_) {}
        vInp.value = savedV;
    }
    if (vMsg) { vMsg.style.display = "none"; vMsg.textContent = ""; vMsg.className = "tsd-voucher-msg"; }
    try {
        const rawInfo = sessionStorage.getItem("tsport_pending_voucher_info");
        if (rawInfo) {
            const vInfo = JSON.parse(rawInfo);
            if (vInfo && vInfo.code && Number(vInfo.discountK) > 0) {
                const allowedRaw = String(vInfo.allowedCodes || "").trim().toUpperCase();
                const itemCodes = getDepositItemsCodes_(itemsList);
                const allowedList = allowedRaw ? allowedRaw.split(/[,\s]+/).map(s => s.trim()).filter(Boolean) : [];
                const isMatch = !allowedList.length || itemCodes.some(c => allowedList.indexOf(c) !== -1);
                if (isMatch) {
                    currentAppliedVoucher = { code: String(vInfo.code).toUpperCase(), discountK: Number(vInfo.discountK) };
                    if (vInp) vInp.value = currentAppliedVoucher.code;
                    if (vMsg) {
                        vMsg.style.display = "block";
                        vMsg.className = "tsd-voucher-msg is-ok";
                        vMsg.textContent = `✅ Đã tự động áp dụng mã ${currentAppliedVoucher.code}: Giảm ${currentAppliedVoucher.discountK}k vào giá vợt!`;
                    }
                }
            }
        }
    } catch (_) {}

    const summaryEl = document.getElementById("tsdProductSummary");
    const phoneInput = document.getElementById("tsdInputPhone");
    const nameInput = document.getElementById("tsdInputName");
    const noteInput = document.getElementById("tsdInputNote");
    const feedbackEl = document.getElementById("tsdFeedbackMsg");
    const successActionsEl = document.getElementById("tsdSuccessActions");
    const submitBtn = document.getElementById("tsdSubmitBtn");

    document.querySelectorAll("#tsdPayModeGroup .tsd-pay-mode").forEach((btn) => {
        const active = btn.dataset.mode === "deposit";
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const isMulti = itemsList.length > 1;
    const totalVnd = getDepositItemsWebPriceVnd_(itemsList);
    const name = isMulti
        ? `Đơn gộp ${itemsList.length} sản phẩm (${itemsList.map(p => p["Tên vợt"] || p["Mã"]).join(" + ")})`
        : String(currentDepositProduct["Tên vợt"] || "Vợt cầu lông").trim();
    const code = isMulti
        ? getDepositItemsCodes_(itemsList).join(", ")
        : String(currentDepositProduct["Mã"] || "").trim();
    const price = isMulti
        ? (totalVnd > 0 ? `${Math.round(totalVnd / 1000)}k` : "")
        : (currentDepositProduct._discount
            ? `${currentDepositProduct._discount.salePriceK}k`
            : (typeof formatPrice === "function" ? formatPrice(currentDepositProduct["Giá"]) : (currentDepositProduct["Giá"] || "")));

    if (summaryEl) {
        summaryEl.innerHTML = `
            <div class="tsd-summary-name">${escapeHTML(name)}</div>
            <div class="tsd-summary-meta">
                ${code ? `<span>Mã: <strong>#${escapeHTML(code)}</strong></span>` : ""}
                ${price ? `<span id="tsdSummaryPriceWrap">Tổng giá: <strong>${escapeHTML(price)}</strong></span>` : ""}
            </div>
        `;
    }

    if (feedbackEl) {
        feedbackEl.textContent = "";
        feedbackEl.className = "tsd-feedback-msg";
    }
    if (successActionsEl) successActionsEl.style.display = "none";
    if (submitBtn) {
        submitBtn.disabled = false;
    }
    if (noteInput) noteInput.value = "";

    updatePayModeAndQr_();
    updateQrBlurState_();

    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (nameInput && !nameInput.value) {
        setTimeout(() => nameInput.focus(), 60);
    }
}

function closeDepositModal() {
    const modal = document.getElementById("tsportDepositModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}

(function initTsportDepositModal() {
    const modal = document.getElementById("tsportDepositModal");
    if (!modal) return;

    const closeBtn = document.getElementById("tsdCloseModalBtn");
    const copyStkBtn = document.getElementById("tsdCopyStkBtn");
    const copyNoteBtn = document.getElementById("tsdCopyNoteBtn");
    const phoneInput = document.getElementById("tsdInputPhone");
    const form = document.getElementById("tsdDepositForm");

    if (closeBtn) {
        closeBtn.addEventListener("click", closeDepositModal);
    }

    modal.addEventListener("click", (e) => {
        if (e.target === modal) {
            closeDepositModal();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.classList.contains("is-open")) {
            closeDepositModal();
        }
    });

    const payModeGroup = document.getElementById("tsdPayModeGroup");
    if (payModeGroup) {
        payModeGroup.addEventListener("click", (e) => {
            const btn = e.target.closest(".tsd-pay-mode");
            if (!btn) return;
            currentPaymentMode = btn.dataset.mode === "full" ? "full" : "deposit";
            payModeGroup.querySelectorAll(".tsd-pay-mode").forEach((b) => {
                const active = b === btn;
                b.classList.toggle("is-active", active);
                b.setAttribute("aria-pressed", active ? "true" : "false");
            });
            updatePayModeAndQr_();
        });
    }

    const nameInputEl = document.getElementById("tsdInputName");
    const addrInputEl = document.getElementById("tsdInputAddress");
    if (nameInputEl) nameInputEl.addEventListener("input", updateQrBlurState_);
    if (addrInputEl) {
        addrInputEl.addEventListener("input", updateQrBlurState_);
        addrInputEl.addEventListener("change", updateQrBlurState_);
    }

    if (phoneInput) {
        phoneInput.addEventListener("input", () => {
            updateQrBlurState_();
            if (!currentDepositProduct) return;
            updatePayModeAndQr_();
        });
    }

    if (copyStkBtn) {
        copyStkBtn.addEventListener("click", () => {
            copyTextToClipboard(TSPORT_DEPOSIT_CONFIG.accountNo, () => {
                if (typeof showCopyToast === "function") {
                    showCopyToast("✓ Đã copy số tài khoản MBBank: " + TSPORT_DEPOSIT_CONFIG.accountNo);
                }
            });
        });
    }

    if (copyNoteBtn) {
        copyNoteBtn.addEventListener("click", () => {
            const noteEl = document.getElementById("tsdTransferNote");
            const text = noteEl ? noteEl.textContent.trim() : "";
            copyTextToClipboard(text, () => {
                if (typeof showCopyToast === "function") {
                    showCopyToast("✓ Đã copy nội dung CK: " + text);
                }
            });
        });
    }

    const addrEl = document.getElementById("tsdInputAddress");
    const mapUrlEl = document.getElementById("tsdMapUrl");
    const geoBtn = document.getElementById("tsdGeoBtn");
    const addrSuggestEl = document.getElementById("tsdAddressSuggest");

    if (geoBtn && addrEl) {
        geoBtn.addEventListener("click", () => {
            if (!navigator.geolocation) {
                alert("Trình duyệt không hỗ trợ lấy vị trí. Bạn vui lòng nhập địa chỉ tay nhé!");
                return;
            }
            const origText = geoBtn.textContent;
            geoBtn.disabled = true;
            geoBtn.textContent = "⏳ Đang định vị...";
            navigator.geolocation.getCurrentPosition(
                async (pos) => {
                    const lat = pos.coords.latitude.toFixed(6);
                    const lng = pos.coords.longitude.toFixed(6);
                    const gmapLink = `https://maps.google.com/?q=${lat},${lng}`;
                    if (mapUrlEl) mapUrlEl.value = gmapLink;
                    try {
                        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=vi`);
                        const data = await res.json();
                        if (data && data.display_name) {
                            addrEl.value = data.display_name;
                        } else {
                            addrEl.value = `Tọa độ: ${lat}, ${lng}`;
                        }
                    } catch (_) {
                        addrEl.value = `Tọa độ: ${lat}, ${lng}`;
                    }
                    updateQrBlurState_();
                    geoBtn.disabled = false;
                    geoBtn.textContent = "✓ Đã lấy vị trí";
                    setTimeout(() => { geoBtn.textContent = origText; }, 2200);
                },
                () => {
                    geoBtn.disabled = false;
                    geoBtn.textContent = origText;
                    alert("Không lấy được vị trí (có thể bạn chưa cấp quyền GPS). Bạn nhập địa chỉ trực tiếp giúp shop nhé!");
                },
                { enableHighAccuracy: true, timeout: 10000 }
            );
        });
    }

    if (addrEl && addrSuggestEl) {
        let addrTimer = null;
        addrEl.addEventListener("input", () => {
            if (mapUrlEl) mapUrlEl.value = "";
            const q = addrEl.value.trim();
            clearTimeout(addrTimer);
            if (q.length < 4) {
                addrSuggestEl.style.display = "none";
                addrSuggestEl.innerHTML = "";
                return;
            }
            addrTimer = setTimeout(async () => {
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=vn&limit=5&accept-language=vi&q=${encodeURIComponent(q)}`);
                    const items = await res.json();
                    if (!Array.isArray(items) || !items.length) {
                        addrSuggestEl.style.display = "none";
                        return;
                    }
                    addrSuggestEl.innerHTML = items.map((it) => {
                        const safeName = typeof escapeHTML === "function"
                            ? escapeHTML(it.display_name || "")
                            : String(it.display_name || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
                        const latNum = Number(it.lat);
                        const lonNum = Number(it.lon);
                        const gLink = Number.isFinite(latNum) && Number.isFinite(lonNum)
                            ? `https://maps.google.com/?q=${latNum},${lonNum}`
                            : "";
                        return `<button type="button" class="tsd-addr-opt" data-addr="${safeName}" data-map="${escapeHTML(gLink)}">📍 ${safeName}</button>`;
                    }).join("");
                    addrSuggestEl.style.display = "block";
                    addrSuggestEl.querySelectorAll(".tsd-addr-opt").forEach((btn) => {
                        btn.addEventListener("mousedown", (ev) => {
                            ev.preventDefault();
                            addrEl.value = btn.getAttribute("data-addr") || "";
                            if (mapUrlEl) mapUrlEl.value = btn.getAttribute("data-map") || "";
                            addrSuggestEl.style.display = "none";
                            updateQrBlurState_();
                        });
                    });
                } catch (_) {
                    addrSuggestEl.style.display = "none";
                }
            }, 420);
        });
        addrEl.addEventListener("blur", () => {
            setTimeout(() => { addrSuggestEl.style.display = "none"; }, 180);
        });
    }

    const applyVoucherBtn = document.getElementById("tsdApplyVoucherBtn");
    if (applyVoucherBtn) {
        applyVoucherBtn.addEventListener("click", async () => {
            const vInp = document.getElementById("tsdVoucherInput");
            const vMsg = document.getElementById("tsdVoucherMsg");
            const vCode = vInp ? vInp.value.trim().toUpperCase() : "";
            if (!vCode) {
                if (vMsg) {
                    vMsg.style.display = "block";
                    vMsg.className = "tsd-voucher-msg is-error";
                    vMsg.textContent = "⚠️ Vui lòng nhập mã giảm giá.";
                }
                return;
            }
            const items = currentDepositItems.length ? currentDepositItems : (currentDepositProduct ? [currentDepositProduct] : []);
            const codes = getDepositItemsCodes_(items);
            const webhookUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl)
                ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim()
                : "";
            if (!webhookUrl) return;
            applyVoucherBtn.disabled = true;
            applyVoucherBtn.textContent = "⏳...";
            try {
                const resp = await fetch(`${webhookUrl}?action=check_voucher&voucher=${encodeURIComponent(vCode)}&code=${encodeURIComponent(codes.join(","))}&_t=${Date.now()}`);
                const data = await resp.json();
                if (data && data.ok) {
                    currentAppliedVoucher = { code: data.voucher, discountK: Number(data.discountK || 0) };
                    try {
                        sessionStorage.setItem("tsport_pending_voucher", data.voucher);
                        sessionStorage.setItem("tsport_pending_voucher_info", JSON.stringify({
                            code: data.voucher,
                            discountK: Number(data.discountK || 0),
                            allowedCodes: String(data.allowedCodes || "")
                        }));
                    } catch (_) {}
                    if (typeof window.refreshDetailVoucherPrice === "function") {
                        window.refreshDetailVoucherPrice();
                    }
                    if (vMsg) {
                        vMsg.style.display = "block";
                        vMsg.className = "tsd-voucher-msg is-ok";
                        vMsg.textContent = `✅ Đã áp dụng mã ${data.voucher}: Giảm ${data.discountK}k vào giá vợt!`;
                    }
                    updatePayModeAndQr_();
                } else {
                    currentAppliedVoucher = null;
                    updatePayModeAndQr_();
                    if (vMsg) {
                        vMsg.style.display = "block";
                        vMsg.className = "tsd-voucher-msg is-error";
                        vMsg.textContent = "❌ " + ((data && data.error) || "Mã không hợp lệ.");
                    }
                }
            } catch (_) {
                if (vMsg) {
                    vMsg.style.display = "block";
                    vMsg.className = "tsd-voucher-msg is-error";
                    vMsg.textContent = "⚠️ Không kiểm tra được mã lúc này.";
                }
            } finally {
                applyVoucherBtn.disabled = false;
                applyVoucherBtn.textContent = "Áp dụng";
            }
        });
    }

    let isSubmittingDeposit = false;
    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (!currentDepositProduct || isSubmittingDeposit) return;
            isSubmittingDeposit = true;

            const nameEl = document.getElementById("tsdInputName");
            const noteEl = document.getElementById("tsdInputNote");
            const feedbackEl = document.getElementById("tsdFeedbackMsg");
            const submitBtn = document.getElementById("tsdSubmitBtn");
            const successActionsEl = document.getElementById("tsdSuccessActions");

            const customerName = nameEl ? nameEl.value.trim() : "";
            const customerPhone = phoneInput ? phoneInput.value.trim() : "";
            const customerAddress = addrEl ? addrEl.value.trim() : "";
            const customerMapUrl = mapUrlEl ? mapUrlEl.value.trim() : "";
            const customerNote = noteEl ? noteEl.value.trim() : "";

            if (!customerName || customerPhone.replace(/\D/g, "").length < 8 || customerAddress.length < 5) {
                if (feedbackEl) {
                    feedbackEl.textContent = "⚠️ Vui lòng nhập đầy đủ Tên, Số điện thoại và Địa chỉ nhận hàng!";
                    feedbackEl.className = "tsd-feedback-msg is-error";
                }
                isSubmittingDeposit = false;
                return;
            }

            const items = currentDepositItems.length ? currentDepositItems : [currentDepositProduct];
            const codes = getDepositItemsCodes_(items);
            const code = codes.length > 1 ? codes.join(", ") : String(currentDepositProduct["Mã"] || "").trim();

            if (typeof canSubmitNewDeposit === "function") {
                for (let ci = 0; ci < (codes.length ? codes.length : 1); ci++) {
                    const chkCode = codes[ci] || code;
                    const check = canSubmitNewDeposit(chkCode);
                    if (!check.ok) {
                        if (feedbackEl) {
                            feedbackEl.textContent = check.reason;
                            feedbackEl.className = "tsd-feedback-msg is-error";
                        }
                        if (successActionsEl) {
                            successActionsEl.style.display = "block";
                        }
                        isSubmittingDeposit = false;
                        return;
                    }
                }
            }

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = "⏳ Đang gửi thông báo cho shop...";
            }

            const racketName = items.length > 1
                ? items.map(p => String(p["Tên vợt"] || p["Mã"] || "").trim()).filter(Boolean).join(" + ")
                : String(currentDepositProduct["Tên vợt"] || "").trim();
            const mergedProxy = items.length > 1
                ? Object.assign({}, currentDepositProduct, { "Mã": codes.join(" ") })
                : currentDepositProduct;
            const transferContent = buildDepositTransferContent(mergedProxy, customerPhone, currentPaymentMode);

            const baseWebPriceNum = getDepositItemsWebPriceVnd_(items);
            const discountVnd = (currentAppliedVoucher && currentAppliedVoucher.discountK > 0) ? (currentAppliedVoucher.discountK * 1000) : 0;
            const webPriceNum = baseWebPriceNum > 0 ? Math.max(35000, baseWebPriceNum - discountVnd) : 0;
            const depositAmt = Number(TSPORT_DEPOSIT_CONFIG.depositAmount || 35000);
            const payAmt = (currentPaymentMode === "full" && webPriceNum > 0) ? webPriceNum : depositAmt;
            const webPriceStr = webPriceNum > 0 ? (webPriceNum.toLocaleString("vi-VN") + "đ") : String(currentDepositProduct["Giá"] || "");
            const codPriceStr = currentPaymentMode === "full"
                ? "0đ (Đã TT 100%)"
                : (webPriceNum > depositAmt ? ((webPriceNum - depositAmt).toLocaleString("vi-VN") + "đ") : webPriceStr);
            const modeTag = currentPaymentMode === "full"
                ? (items.length > 1 ? `[Thanh toán 100% - Đơn gộp ${items.length} cây]` : "[Thanh toán 100%]")
                : (items.length > 1 ? `[Cọc ship 35k - Đơn gộp ${items.length} cây]` : "[Cọc ship 35k]");

            const confirmPaidEl = document.getElementById("tsdConfirmPaidChk");
            if (confirmPaidEl && !confirmPaidEl.checked) {
                if (feedbackEl) {
                    feedbackEl.textContent = "⚠️ Vui lòng quét mã QR chuyển khoản trước rồi tích vào ô xác nhận bên trên nhé!";
                    feedbackEl.className = "tsd-feedback-msg is-error";
                }
                confirmPaidEl.focus();
                isSubmittingDeposit = false;
                return;
            }

            const vInputEl = document.getElementById("tsdVoucherInput");
            const unappliedTxt = (!currentAppliedVoucher && vInputEl) ? vInputEl.value.trim().toUpperCase() : "";
            if (unappliedTxt) {
                if (feedbackEl) {
                    feedbackEl.textContent = "⚠️ Bạn vừa nhập mã \"" + unappliedTxt + "\" nhưng chưa bấm nút Áp dụng! Hãy bấm Áp dụng (hoặc xóa mã) rồi xác nhận lại.";
                    feedbackEl.className = "tsd-feedback-msg is-error";
                }
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = currentPaymentMode === "full"
                        ? ("✅ TÔI ĐÃ CHUYỂN KHOẢN " + payAmt.toLocaleString("vi-VN") + "Đ")
                        : "✅ TÔI ĐÃ CHUYỂN KHOẢN 35K";
                }
                isSubmittingDeposit = false;
                return;
            }
            const voucherCodeToSend = currentAppliedVoucher ? currentAppliedVoucher.code : "";
            if (voucherCodeToSend) {
                try {
                    const usedList = JSON.parse(localStorage.getItem("tsport_used_vouchers_v1") || "[]");
                    if (Array.isArray(usedList) && usedList.indexOf(voucherCodeToSend) !== -1) {
                        if (feedbackEl) {
                            feedbackEl.textContent = "⚠️ Thiết bị này đã sử dụng mã " + voucherCodeToSend + " cho một đơn khác rồi!";
                            feedbackEl.className = "tsd-feedback-msg is-error";
                        }
                        if (submitBtn) {
                            submitBtn.disabled = false;
                            submitBtn.textContent = currentPaymentMode === "full"
                                ? ("✅ TÔI ĐÃ CHUYỂN KHOẢN " + payAmt.toLocaleString("vi-VN") + "Đ")
                                : "✅ TÔI ĐÃ CHUYỂN KHOẢN 35K";
                        }
                        isSubmittingDeposit = false;
                        return;
                    }
                } catch (_) {}
            }

            const fullNote = [
                modeTag,
                customerAddress ? ("Địa chỉ: " + customerAddress) : "",
                customerMapUrl ? ("Maps: " + customerMapUrl) : "",
                customerNote ? ("Ghi chú: " + customerNote) : ""
            ].filter(Boolean).join(" | ");

            const payload = {
                action: "create_deposit",
                racket_code: code,
                racket_name: racketName,
                amount: payAmt,
                customer_name: customerName,
                customer_phone: customerPhone,
                address: customerAddress,
                map_url: customerMapUrl,
                web_price: webPriceStr,
                cod_price: codPriceStr,
                transfer_content: transferContent,
                voucher_code: voucherCodeToSend,
                note: customerNote ? (modeTag + " " + customerNote) : fullNote
            };

            const webhookUrl =
                typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl
                    ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim()
                    : "";

            try {
                if (webhookUrl) {
                    if (voucherCodeToSend) {
                        // Khi dùng Voucher giới hạn lượt: chờ phản hồi thật từ server để chặn ngay người đến sau nếu vừa hết lượt
                        let serverRejectedMsg = "";
                        try {
                            const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
                            const timer = ctrl ? setTimeout(() => ctrl.abort(), 8500) : null;
                            const resp = await fetch(webhookUrl, {
                                method: "POST",
                                redirect: "follow",
                                signal: ctrl ? ctrl.signal : undefined,
                                headers: { "Content-Type": "text/plain;charset=utf-8" },
                                body: JSON.stringify(payload)
                            });
                            if (timer) clearTimeout(timer);
                            const resJson = await resp.json();
                            if (resJson && resJson.ok === false) {
                                serverRejectedMsg = resJson.error || "Mã giảm giá vừa hết lượt hoặc cây vợt đã có người cọc!";
                            }
                        } catch (_) {
                            // Nếu trình duyệt chặn đọc CORS khi redirect, kiểm tra nhanh lại lượt voucher
                            try {
                                const chk = await fetch(`${webhookUrl}?action=check_voucher&voucher=${encodeURIComponent(voucherCodeToSend)}&code=${encodeURIComponent(codes.join(","))}&_t=${Date.now()}`);
                                const chkJson = await chk.json();
                                if (chkJson && chkJson.ok === false) {
                                    serverRejectedMsg = chkJson.error || "Mã giảm giá vừa hết lượt!";
                                }
                            } catch (__) {}
                        }
                        if (serverRejectedMsg) {
                            currentAppliedVoucher = null;
                            try {
                                sessionStorage.removeItem("tsport_pending_voucher");
                                sessionStorage.removeItem("tsport_pending_voucher_info");
                            } catch (_) {}
                            if (typeof window.refreshDetailVoucherPrice === "function") window.refreshDetailVoucherPrice();
                            updatePayModeAndQr_();
                            if (feedbackEl) {
                                feedbackEl.textContent = "❌ " + serverRejectedMsg;
                                feedbackEl.className = "tsd-feedback-msg is-error";
                            }
                            if (submitBtn) {
                                submitBtn.disabled = false;
                                submitBtn.textContent = currentPaymentMode === "full"
                                    ? ("✅ TÔI ĐÃ CHUYỂN KHOẢN " + payAmt.toLocaleString("vi-VN") + "Đ")
                                    : "✅ TÔI ĐÃ CHUYỂN KHOẢN 35K";
                            }
                            isSubmittingDeposit = false;
                            return;
                        }
                    } else {
                        // Không dùng voucher: gửi ngầm non-blocking với keepalive:true để phản hồi tức thì
                        try {
                            fetch(webhookUrl, {
                                method: "POST",
                                mode: "no-cors",
                                keepalive: true,
                                headers: { "Content-Type": "text/plain;charset=utf-8" },
                                body: JSON.stringify(payload)
                            }).catch(() => {});
                        } catch (_) {}
                    }
                }

                if (codes.length > 1) {
                    codes.forEach((c) => markLocalPendingDeposit(c));
                } else {
                    markLocalPendingDeposit(code);
                }
                if (window.tsCart && typeof window.tsCart.removeMany === "function") {
                    window.tsCart.removeMany(codes.length ? codes : [code]);
                }
                if (window.tsOrders && typeof window.tsOrders.saveLocalOrder === "function") {
                    window.tsOrders.saveLocalOrder({
                        time: new Date().toLocaleString("vi-VN"),
                        createdAtMs: Date.now(),
                        code: code,
                        racketName: racketName,
                        lookupPhone: customerPhone,
                        amount: payAmt,
                        codPrice: codPriceStr,
                        webPrice: webPriceStr,
                        status: "PENDING",
                        expiresAtMs: Date.now() + Number(TSPORT_DEPOSIT_CONFIG.holdMinutes || 15) * 60000,
                        voucherNote: currentAppliedVoucher ? `${currentAppliedVoucher.code} (-${currentAppliedVoucher.discountK}k)` : ""
                    });
                }
                if (currentAppliedVoucher) {
                    const usedCode = currentAppliedVoucher.code;
                    currentAppliedVoucher = null;
                    try {
                        const usedList = JSON.parse(localStorage.getItem("tsport_used_vouchers_v1") || "[]");
                        if (Array.isArray(usedList) && usedList.indexOf(usedCode) === -1) {
                            usedList.push(usedCode);
                            localStorage.setItem("tsport_used_vouchers_v1", JSON.stringify(usedList.slice(-30)));
                        }
                        sessionStorage.removeItem("tsport_pending_voucher");
                        sessionStorage.removeItem("tsport_pending_voucher_info");
                    } catch (_) {}
                    if (typeof window.refreshDetailVoucherPrice === "function") {
                        window.refreshDetailVoucherPrice();
                    }
                }

                const detailDepositBtn = document.getElementById("detailDepositBtn");
                if (detailDepositBtn) {
                    detailDepositBtn.classList.add("is-pending");
                    detailDepositBtn.textContent = "⏳ Đang chờ xác nhận cọc";
                }

                if (feedbackEl) {
                    feedbackEl.textContent = "✅ Đã gửi yêu cầu xác nhận cọc tới điện thoại chủ shop! Shop sẽ xác nhận trong ít phút.";
                    feedbackEl.className = "tsd-feedback-msg is-success";
                }

                if (submitBtn) {
                    submitBtn.textContent = "✓ Đã gửi xác nhận";
                }

                if (successActionsEl) {
                    successActionsEl.style.display = "block";
                }

                const zaloMsg = currentPaymentMode === "full"
                    ? `Mình đặt giữ đơn ${racketName}${code ? " (#" + code + ")" : ""} - SĐT: ${customerPhone} - Đ/C: ${customerAddress}. (Mình gửi kèm ảnh bill thanh toán ${payAmt.toLocaleString("vi-VN")}đ bên dưới)`
                    : `Mình đặt giữ đơn ${racketName}${code ? " (#" + code + ")" : ""} - SĐT: ${customerPhone} - Đ/C: ${customerAddress}. (Mình gửi kèm ảnh bill cọc 35k bên dưới)`;
                if (confirmPaidEl) confirmPaidEl.checked = false;
                copyTextToClipboard(zaloMsg);

                if (typeof window.showDepositSubmittedSuccess === "function") {
                    window.showDepositSubmittedSuccess(code, racketName);
                }

                // Cập nhật lại lưới thẻ ở khung hình nhàn rỗi, tránh khựng khi đang mở modal thanh toán
                if (typeof filterProducts === "function") {
                    setTimeout(() => {
                        try { filterProducts(); } catch (_) {}
                    }, 180);
                }
            } catch (err) {
                if (feedbackEl) {
                    feedbackEl.textContent = "❌ Gửi thất bại, bạn vui lòng bấm nút Zalo bên dưới để gửi bill trực tiếp nhé!";
                    feedbackEl.className = "tsd-feedback-msg is-error";
                }
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "✅ TÔI ĐÃ CHUYỂN KHOẢN 35K";
                }
                if (successActionsEl) {
                    successActionsEl.style.display = "block";
                }
            } finally {
                isSubmittingDeposit = false;
            }
        });
    }
})();

window.refreshDetailVoucherPrice = function() {
    const prod = window._currentDetailProduct;
    const row = document.querySelector("#detail .detail-price-row");
    if (!prod || !row || typeof renderDetailPriceHTML !== "function") return;
    const blindBtn = row.querySelector("#detailBlindBagBtn");
    const blindHtml = blindBtn ? blindBtn.outerHTML : "";
    row.innerHTML = renderDetailPriceHTML(prod) + (blindHtml ? " " + blindHtml : "");
    const reBtn = document.getElementById("detailBlindBagBtn");
    if (reBtn) {
        reBtn.onclick = function() {
            if (typeof window.openBlindBagModal === "function") {
                window.openBlindBagModal(String(prod["Mã"] ?? "").trim());
            }
        };
    }
};
