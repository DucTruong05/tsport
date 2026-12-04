/* =====================================================
   ZALO DRAG
===================================================== */

(function setupZalo() {

    const zalo =
        document.getElementById(
            "zaloFloat"
        );


    if (!zalo) {
        return;
    }


    let dragging = false;

    let moved = false;

    let pointerId = null;

    let offsetX = 0;

    let offsetY = 0;


    zalo.addEventListener(
        "pointerdown",
        event => {

            if (
                event.pointerType === "mouse" &&
                event.button !== 0
            ) {

                return;

            }


            dragging = true;

            moved = false;

            pointerId =
                event.pointerId;


            const rect =
                zalo.getBoundingClientRect();


            offsetX =
                event.clientX -
                rect.left;


            offsetY =
                event.clientY -
                rect.top;


            zalo.classList.add(
                "dragging"
            );


            try {

                zalo.setPointerCapture(
                    pointerId
                );

            } catch (error) {}

        }
    );


    zalo.addEventListener(
        "pointermove",
        event => {

            if (
                !dragging ||
                event.pointerId !== pointerId
            ) {

                return;

            }


            if (
                Math.abs(event.movementX) > 2 ||
                Math.abs(event.movementY) > 2
            ) {

                moved = true;

            }


            let x =
                event.clientX -
                offsetX;


            let y =
                event.clientY -
                offsetY;


            const margin = 8;


            x =
                Math.max(
                    margin,
                    Math.min(
                        x,
                        window.innerWidth -
                        zalo.offsetWidth -
                        margin
                    )
                );


            y =
                Math.max(
                    margin,
                    Math.min(
                        y,
                        window.innerHeight -
                        zalo.offsetHeight -
                        margin
                    )
                );


            zalo.style.left =
                x + "px";


            zalo.style.top =
                y + "px";


            zalo.style.right =
                "auto";


            zalo.style.bottom =
                "auto";


            event.preventDefault();

        }
    );


    zalo.addEventListener(
        "pointerup",
        event => {

            if (
                event.pointerId !== pointerId
            ) {

                return;

            }


            dragging = false;


            zalo.classList.remove(
                "dragging"
            );


            try {

                zalo.releasePointerCapture(
                    pointerId
                );

            } catch (error) {}


            pointerId = null;

        }
    );


    zalo.addEventListener(
        "pointercancel",
        () => {

            dragging = false;

            zalo.classList.remove(
                "dragging"
            );

            pointerId = null;

        }
    );


    zalo.addEventListener(
        "click",
        event => {

            if (moved) {

                event.preventDefault();

                event.stopPropagation();

                moved = false;

            }

        }
    );

})();


/* =====================================================
   QUẢN LÝ DỮ LIỆU ĐÁNH GIÁ KHÁCH HÀNG (TSPORT REVIEWS)
   - Dễ dàng thêm / sửa / xóa đánh giá tại mảng TSPORT_REVIEWS_DATA bên dưới.
   - Chỉ những đánh giá có `approved: true` mới hiển thị trên website.
   - Khi khách gửi đánh giá mới từ nút "✍️ VIẾT ĐÁNH GIÁ":
     Khách → Form đánh giá → Google Sheet (approved: false) → Kiểm duyệt → Hiển thị.
===================================================== */

var TSPORT_REVIEWS_CONFIG = {
    // Tự động tính điểm trung bình & tổng số đánh giá từ các dòng được tích duyệt (TRUE) trên Google Sheet
    autoCalculateStats: true,
    displayAverageRating: "5.0",
    displayTotalReviews: 0,

    // Thời gian tự động chuyển giữa các review (mili-giây, 3000 - 5000ms)
    rotationIntervalMs: 4200,

    // CHẾ ĐỘ CÁCH 2 (GOOGLE SHEET LÀ NGUỒN CHÍNH):
    // - Đọc trực tiếp tab "Reviews" từ Google Sheet hiện tại của TSPORT:
    //   Cột A: name | Cột B: rating | Cột C: text | Cột D: approved (TRUE/FALSE) | Cột E: created_at
    enableGoogleSheetSync: true,
    useSheetAsPrimarySource: true,
    googleSheetReviewCsvUrl:
        "https://docs.google.com/spreadsheets/d/1PqbleAOXsLtT1h8emp1zepyovsBOINSPNu8JTWPgm7Y/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent("Đánh giá"),

    // URL Web App Google Apps Script của bạn:
    appsScriptWebhookUrl: "https://script.google.com/macros/s/AKfycbzc7EUXOQe7qjklfPvoaYSMba5rj1-y8uefVfBbIXW8ys9IofjeJQ9bLDVVJ4n9l_TDPQ/exec"
};

// Đã xóa toàn bộ dữ liệu chạy test. Hệ thống chỉ hiển thị dữ liệu thật từ Google Sheet.
const TSPORT_REVIEWS_DATA = [];

/* =====================================================
   TSPORT CUSTOMER REVIEW CONTROLLER (IIFE ISOLATED)
===================================================== */
(function initTsportReviewSystem() {
    const widgetEl = document.getElementById("tsportReviewWidget");
    const viewportEl = document.getElementById("tsrViewport");
    const slideA = document.getElementById("tsrSlideA");
    const slideB = document.getElementById("tsrSlideB");
    const avgScoreEl = document.getElementById("tsrAvgScore");
    const totalCountEl = document.getElementById("tsrTotalCount");
    const pillEl = document.getElementById("tsrMobilePill");
    const pillScoreEl = document.getElementById("tsrPillScore");
    const pillCountEl = document.getElementById("tsrPillCount");
    const mobileMinBtn = document.getElementById("tsrMobileMinBtn");
    const hideWidgetBtn = document.getElementById("tsrHideWidgetBtn");

    const openAllBtn = document.getElementById("tsrOpenAllBtn");
    const allModalBackdrop = document.getElementById("tsportAllReviewsModal");
    const closeAllModalBtn = document.getElementById("tsrCloseAllModalBtn");
    const allAvgScoreEl = document.getElementById("tsrAllAvgScore");
    const allAvgStarsEl = document.getElementById("tsrAllAvgStars");
    const allTotalCountEl = document.getElementById("tsrAllTotalCount");
    const allRatingBarsEl = document.getElementById("tsrAllRatingBars");
    const allFilterBarEl = document.getElementById("tsrAllFilterBar");
    const allReviewsListEl = document.getElementById("tsrAllReviewsList");
    const switchToWriteBtn = document.getElementById("tsrSwitchToWriteBtn");
    const fbGalleryBox = document.getElementById("tsrFeedbackGalleryBox");
    const fbGalleryCount = document.getElementById("tsrFeedbackGalleryCount");
    const fbGalleryStrip = document.getElementById("tsrFeedbackGalleryStrip");

    const openModalBtn = document.getElementById("tsrOpenModalBtn");
    const modalBackdrop = document.getElementById("tsportReviewModal");
    const closeModalBtn = document.getElementById("tsrCloseModalBtn");
    const reviewForm = document.getElementById("tsrReviewForm");
    const inputName = document.getElementById("tsrInputName");
    const inputRacket = document.getElementById("tsrInputRacket");
    const inputPhoneLast3 = document.getElementById("tsrInputPhoneLast3");
    const inputText = document.getElementById("tsrInputText");
    const inputImage = document.getElementById("tsrInputImage");
    const imagePreviewBox = document.getElementById("tsrImagePreviewBox");
    const imagePreviewThumb = document.getElementById("tsrImagePreviewThumb");
    const imagePreviewStatus = document.getElementById("tsrImagePreviewStatus");
    const imageRemoveBtn = document.getElementById("tsrImageRemoveBtn");
    const starPicker = document.getElementById("tsrStarPicker");
    const starLabel = document.getElementById("tsrStarLabel");
    const submitBtn = document.getElementById("tsrSubmitBtn");
    const feedbackMsg = document.getElementById("tsrFeedbackMsg");

    if (!widgetEl || !slideA || !slideB) return;

    const STAR_LABELS = {
        1: "1 sao · Chưa hài lòng",
        2: "2 sao · Tạm ổn",
        3: "3 sao · Bình thường",
        4: "4 sao · Hài lòng",
        5: "5 sao · Rất hài lòng"
    };

    const DEFAULT_TEXT_BY_STAR = {
        5: "Rất hài lòng với chất lượng vợt và dịch vụ tại TSPORT!",
        4: "Hài lòng với sản phẩm và sự hỗ trợ nhiệt tình của TSPORT.",
        3: "Sản phẩm ổn, đúng mô tả của shop.",
        2: "Trải nghiệm dịch vụ tạm ổn.",
        1: "Mong shop cải thiện thêm dịch vụ."
    };

    const AVATAR_GRADIENTS = [
        "linear-gradient(135deg, #0ea5e9, #2563eb)",
        "linear-gradient(135deg, #10b981, #059669)",
        "linear-gradient(135deg, #f59e0b, #d97706)",
        "linear-gradient(135deg, #8b5cf6, #6d28d9)",
        "linear-gradient(135deg, #ec4899, #be185d)",
        "linear-gradient(135deg, #06b6d4, #0284c7)"
    ];

    const CACHE_KEY = "tsport_reviews_cache_v4";
    const REVIEW_IMAGES_STORAGE_KEY = "tsport_review_proof_images_v1";
    let hasLoadedCacheOrRemote = false;
    let sheetReviewsState = [];
    let sheetAllStatusMap = {}; // Maps normalized review signature -> "approved" | "pending" | "rejected"
    let r2FeedbackState = [];
    let customerR2ImageMap = {
        byCode: {},
        byKey: {},
        byRawName: {}
    };
    let pendingCompressedImageDataUrl = "";

    // Only keep reviews where approved === true
    let approvedReviews = TSPORT_REVIEWS_DATA.filter(function (item) {
        return item && item.approved === true && item.name;
    });

    // 1. Đọc tức thì (0ms) từ bộ nhớ đệm localStorage để không bao giờ phải chờ mạng
    try {
        const cachedRaw = localStorage.getItem(CACHE_KEY);
        if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            if (Array.isArray(parsed)) {
                approvedReviews = parsed.filter(function (item) {
                    return item && item.approved === true && item.name;
                });
                hasLoadedCacheOrRemote = true;
            }
        }
    } catch (_) {}

    let currentIndex = 0;
    let activeSlot = "A"; // Alternates between "A" and "B" for smooth zero-flicker vertical slide
    let rotationTimer = null;
    let isHoveredOrPaused = false;
    let isModalOpen = false;
    let isAllModalOpen = false;
    let currentAllFilter = "all";
    let isTransitioning = false;
    let selectedRating = 5;

    function escapeReviewHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function renderStarsString(ratingNum) {
        const clamped = Math.max(1, Math.min(5, Math.round(Number(ratingNum) || 5)));
        return "⭐".repeat(clamped);
    }

    function getReviewTextSafe(review) {
        const raw = String((review && review.text) || "")
            .replace(/\s*\[IMG:[^\]]+\]\s*/gi, "")
            .trim();
        if (raw) return raw;
        const star = Math.max(1, Math.min(5, Math.round(Number(review && review.rating) || 5)));
        return DEFAULT_TEXT_BY_STAR[star] || DEFAULT_TEXT_BY_STAR[5];
    }

    function extractFeedbackCodeFromReview(review) {
        if (!review) return "";
        const explicit = String(review.id || review.feedbackCode || "").trim();
        if (/^FB-[A-Za-z0-9\-_]+$/i.test(explicit)) {
            return explicit.toUpperCase();
        }
        const rawName = String(review.name || "");
        const codeMatch = rawName.match(/(?:mã|ma|id)\s*:\s*(FB-[A-Za-z0-9\-_]+)|\b(FB-\d{4,12})\b/i);
        if (codeMatch) {
            return String(codeMatch[1] || codeMatch[2] || "").trim().toUpperCase();
        }
        return "";
    }

    function resolveReviewProofImage(review) {
        if (!review) return "";
        let directImg = String(
            review.image ||
            review.proofImage ||
            review.proof_image ||
            review["Ảnh"] ||
            review["ảnh"] ||
            ""
        ).trim();

        if (!directImg && review.text) {
            const inlineImgMatch = String(review.text).match(/\[IMG:([^\]]+)\]/i);
            if (inlineImgMatch && inlineImgMatch[1]) {
                directImg = inlineImgMatch[1].trim();
            }
        }

        // Đối chiếu với kho ảnh khách hàng trên Cloudflare R2 (TSPORT/CUSTOMER_FEEDBACK/)
        if (!directImg) {
            const fbCode = extractFeedbackCodeFromReview(review);
            if (fbCode && customerR2ImageMap.byCode[fbCode.toLowerCase()]) {
                directImg = customerR2ImageMap.byCode[fbCode.toLowerCase()];
            }
        }

        if (!directImg && review.name) {
            const matchKey = normalizeReviewMatchKey(review.name, getReviewTextSafe(review));
            const rawNameKey = String(review.name || "").trim().toLowerCase();
            if (customerR2ImageMap.byKey[matchKey]) {
                directImg = customerR2ImageMap.byKey[matchKey];
            } else if (customerR2ImageMap.byRawName[rawNameKey]) {
                directImg = customerR2ImageMap.byRawName[rawNameKey];
            }
        }

        // Đối chiếu dự phòng trong localStorage của thiết bị nếu ảnh vừa gửi/duyệt
        if (!directImg) {
            const fbCode = extractFeedbackCodeFromReview(review).toLowerCase();
            const matchKey = normalizeReviewMatchKey(review.name, getReviewTextSafe(review));
            const rawNameKey = (String(review.name || "").trim() + "|" + getReviewTextSafe(review)).toLowerCase();
            try {
                const pendingRaw = localStorage.getItem("tsport_pending_reviews");
                const pendingList = pendingRaw ? JSON.parse(pendingRaw) : [];
                if (Array.isArray(pendingList)) {
                    for (let i = pendingList.length - 1; i >= 0; i--) {
                        const p = pendingList[i];
                        if (!p) continue;
                        const pImg = String(p.r2SyncedUrl || p.image || p.localDataUrl || "").trim();
                        if (!pImg) continue;
                        const pCode = extractFeedbackCodeFromReview(p).toLowerCase();
                        const pMatchKey = normalizeReviewMatchKey(p.name, getReviewTextSafe(p));
                        if ((fbCode && pCode === fbCode) || pMatchKey === matchKey) {
                            directImg = pImg;
                            break;
                        }
                    }
                }
            } catch (_) {}

            if (!directImg) {
                try {
                    const mapRaw = localStorage.getItem(REVIEW_IMAGES_STORAGE_KEY);
                    const imgMap = mapRaw ? JSON.parse(mapRaw) : {};
                    if (fbCode && imgMap["code:" + fbCode]) {
                        directImg = imgMap["code:" + fbCode];
                    } else if (imgMap[rawNameKey]) {
                        directImg = imgMap[rawNameKey];
                    } else if (imgMap[matchKey]) {
                        directImg = imgMap[matchKey];
                    }
                } catch (_) {}
            }
        }

        if (directImg && typeof getImageUrl === "function" && !directImg.startsWith("data:image/")) {
            directImg = getImageUrl(directImg);
        }

        if (directImg && (directImg.startsWith("data:image/") || directImg.startsWith("http") || directImg.startsWith("/"))) {
            return directImg;
        }

        return "";
    }

    function openProofImageLightbox(targetSrc, customGalleryList) {
        if (!targetSrc || typeof showModalImage !== "function") return;
        const gallery = Array.isArray(customGalleryList) && customGalleryList.length > 0
            ? customGalleryList
            : [targetSrc];
        const foundIdx = gallery.indexOf(targetSrc);
        currentGallery = gallery;
        currentImageIndex = foundIdx >= 0 ? foundIdx : 0;
        showModalImage();
    }

    // Tách thông tin Tên khách + Cây vợt đã mua + SĐT ẩn số + Mã Feedback (nếu có trong cột name)
    // Hỗ trợ định dạng: "Nguyễn Văn A [Vợt: Astrox 88D Pro | SĐT ***443 | Mã: FB-123456]"
    function parseReviewerIdentity(rawNameStr, rawTextStr, reviewObj) {
        let raw = String(rawNameStr || "").trim();
        let displayName = raw;
        let racketBought = "";
        let maskedPhone = "";
        let feedbackCode = extractFeedbackCodeFromReview(reviewObj || { name: raw });

        const bracketMatch = raw.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
        if (bracketMatch) {
            displayName = bracketMatch[1].trim() || raw;
            const metaInside = bracketMatch[2];
            const parts = metaInside.split("|");
            parts.forEach(function (part) {
                const p = part.trim();
                if (/^(mã|ma|id|fb)\s*:/i.test(p) || /^FB-\d+/i.test(p)) {
                    feedbackCode = p.replace(/^(mã|ma|id)\s*:\s*/i, "").trim().toUpperCase();
                } else if (/^vợt\s*:/i.test(p)) {
                    racketBought = p.replace(/^vợt\s*:\s*/i, "").trim();
                } else if (/sđt/i.test(p) || /\*\*\*\d{2,4}/.test(p)) {
                    maskedPhone = p.replace(/^sđt\s*:?\s*/i, "").trim();
                } else if (!racketBought) {
                    racketBought = p;
                }
            });
        } else {
            const phoneInline = raw.match(/(0\d{1,3}\*{2,5}\d{2,4}|\*{3}\d{3,4})/);
            if (phoneInline) {
                maskedPhone = phoneInline[1];
                displayName = raw.replace(phoneInline[0], "").replace(/[\-\|–,\(\)]+\s*$/, "").trim() || raw;
            }
            const parenMatch = displayName.match(/^(.*?)\s*\(([^\)]{3,45})\)\s*$/);
            if (parenMatch) {
                displayName = parenMatch[1].trim();
                racketBought = parenMatch[2].replace(/^vợt\s*:?\s*/i, "").trim();
            }
        }

        if (!racketBought && rawTextStr) {
            const textAutoMatch = String(rawTextStr).match(
                /\b(astrox\s*\d+[a-z\s]*|nanoflare\s*\d+[a-z\s]*|arcsaber\s*\d+[a-z\s]*|axforce\s*\d+[a-z\s]*|halbertec\s*\d+[a-z\s]*|tectonic\s*\d+[a-z\s]*|calibar\s*\d+[a-z\s]*|bladex\s*\d+[a-z\s]*|thruster\s*[a-z0-9\s]*|auraspeed\s*\d+[a-z\s]*|jetspeed\s*\d+[a-z\s]*)/i
            );
            if (textAutoMatch) {
                racketBought = textAutoMatch[1].trim().replace(/\s+/g, " ");
            }
        }

        const proofImg = reviewObj ? resolveReviewProofImage(reviewObj) : "";
        const cleanInitial = (displayName.replace(/[^a-zA-ZÀ-ỹ0-9]/g, "").charAt(0) || "K").toUpperCase();
        return {
            displayName: displayName || "Khách hàng TSPORT",
            racketBought: racketBought,
            maskedPhone: maskedPhone,
            feedbackCode: feedbackCode,
            proofImage: proofImg,
            initial: cleanInitial,
            hasExtraProof: Boolean(racketBought || maskedPhone || proofImg)
        };
    }

    function buildEmptyStateHtml() {
        if (!hasLoadedCacheOrRemote) {
            return (
                '<div class="tsr-quote" style="color:#94a3b8;text-align:center;margin:0;">' +
                'Đang tải đánh giá khách hàng...' +
                '</div>'
            );
        }
        return (
            '<div class="tsr-quote" style="color:#94a3b8;text-align:center;margin:0;">' +
            'Chưa có đánh giá nào.<br>Hãy là người đầu tiên đánh giá TSPORT!' +
            '</div>'
        );
    }

    const REVIEW_DATES_STORAGE_KEY = "tsport_review_dates_v1";

    function getTodayDmyString() {
        const now = new Date();
        return (
            String(now.getDate()).padStart(2, "0") +
            "/" +
            String(now.getMonth() + 1).padStart(2, "0") +
            "/" +
            now.getFullYear()
        );
    }

    function formatReviewDateDisplay(rawDate) {
        if (!rawDate) return "";
        const str = String(rawDate).trim();
        if (!str) return "";

        const dmyMatch = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (dmyMatch) {
            return (
                String(dmyMatch[1]).padStart(2, "0") +
                "/" +
                String(dmyMatch[2]).padStart(2, "0") +
                "/" +
                dmyMatch[3]
            );
        }

        const parsed = Date.parse(str);
        if (!isNaN(parsed)) {
            const d = new Date(parsed);
            return (
                String(d.getDate()).padStart(2, "0") +
                "/" +
                String(d.getMonth() + 1).padStart(2, "0") +
                "/" +
                d.getFullYear()
            );
        }

        return str.split(" ")[0];
    }

    function normalizeReviewMatchKey(nameStr, textStr) {
        const cleanName = String(nameStr || "")
            .replace(/\s*\[[^\]]*\]\s*$/, "")
            .trim()
            .toLowerCase();
        const cleanText = String(textStr || "").trim().toLowerCase();
        return cleanName + "|" + cleanText;
    }

    function resolveReviewDateDisplay(review) {
        if (!review) return "";

        const explicitRaw =
            review.createdAt ||
            review.created_at ||
            review.date ||
            review["Ngày"] ||
            review["ngày"] ||
            "";

        const reviewKey =
            (String(review.name || "").trim() + "|" + getReviewTextSafe(review)).toLowerCase();

        const explicitFormatted = formatReviewDateDisplay(explicitRaw);
        if (explicitFormatted) {
            try {
                const mapRaw = localStorage.getItem(REVIEW_DATES_STORAGE_KEY);
                const dateMap = mapRaw ? JSON.parse(mapRaw) : {};
                if (dateMap[reviewKey] !== explicitFormatted) {
                    dateMap[reviewKey] = explicitFormatted;
                    localStorage.setItem(REVIEW_DATES_STORAGE_KEY, JSON.stringify(dateMap));
                }
            } catch (_) {}
            return explicitFormatted;
        }

        try {
            const pendingRaw = localStorage.getItem("tsport_pending_reviews");
            const pendingList = pendingRaw ? JSON.parse(pendingRaw) : [];
            if (Array.isArray(pendingList)) {
                for (let i = pendingList.length - 1; i >= 0; i--) {
                    const p = pendingList[i];
                    if (!p) continue;
                    const pKey = (String(p.name || "").trim() + "|" + getReviewTextSafe(p)).toLowerCase();
                    if (pKey === reviewKey && p.createdAt) {
                        const fromPending = formatReviewDateDisplay(p.createdAt);
                        if (fromPending) return fromPending;
                    }
                }
            }
        } catch (_) {}

        try {
            const mapRaw = localStorage.getItem(REVIEW_DATES_STORAGE_KEY);
            const dateMap = mapRaw ? JSON.parse(mapRaw) : {};
            if (dateMap[reviewKey]) {
                return dateMap[reviewKey];
            }
            const fallbackDate = getTodayDmyString();
            dateMap[reviewKey] = fallbackDate;
            localStorage.setItem(REVIEW_DATES_STORAGE_KEY, JSON.stringify(dateMap));
            return fallbackDate;
        } catch (_) {
            return getTodayDmyString();
        }
    }

    function buildSlideInnerHtml(review) {
        if (!review) return buildEmptyStateHtml();
        const stars = renderStarsString(review.rating);
        const textSafe = getReviewTextSafe(review);
        const safeText = escapeReviewHtml(textSafe);
        const identity = parseReviewerIdentity(review.name, textSafe, review);
        const safeName = escapeReviewHtml(identity.displayName);
        const dateStr = resolveReviewDateDisplay(review);
        const dateHtml = dateStr
            ? '<span class="tsr-date">📅 ' + escapeReviewHtml(dateStr) + '</span>'
            : "";
        let miniBadgeText = "✔ Đã mua";
        if (identity.proofImage) {
            miniBadgeText = "📷 Có ảnh";
        } else if (identity.maskedPhone) {
            miniBadgeText = "✔ SĐT " + escapeReviewHtml(identity.maskedPhone);
        }

        const proofThumbHtml = identity.proofImage
            ? '<div class="tsr-slide-proof-thumb" data-proof-src="' + escapeReviewHtml(identity.proofImage) + '" title="Nhấn để phóng to ảnh feedback">' +
                  '<img src="' + escapeReviewHtml(identity.proofImage) + '" alt="Ảnh minh chứng" loading="lazy">' +
              '</div>'
            : "";

        const slideMetaParts = [];
        if (identity.racketBought) slideMetaParts.push("🏸 " + escapeReviewHtml(identity.racketBought));
        if (identity.maskedPhone) slideMetaParts.push("📱 SĐT " + escapeReviewHtml(identity.maskedPhone));
        const slideMetaHtml = slideMetaParts.length
            ? '<div style="font-size:11.5px;color:var(--u-text-2);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + slideMetaParts.join(" · ") + '</div>'
            : "";

        return (
            '<div class="tsr-stars-row">' +
                '<span class="tsr-stars" aria-label="' + (review.rating || 5) + ' sao">' + stars + '</span>' +
                dateHtml +
            '</div>' +
            '<div class="tsr-slide-body-row">' +
                '<div class="tsr-quote">“' + safeText + '”</div>' +
                proofThumbHtml +
            '</div>' +
            '<div class="tsr-author-row">' +
                '<div class="tsr-author">— ' + safeName + '</div>' +
                '<span class="tsr-verified-mini" title="Khách hàng đã giao dịch tại TSPORT">' + miniBadgeText + '</span>' +
            '</div>' +
            slideMetaHtml
        );
    }

    function updateHeaderStats() {
        let avgText = TSPORT_REVIEWS_CONFIG.displayAverageRating || "5.0";
        let totalCount = TSPORT_REVIEWS_CONFIG.displayTotalReviews || approvedReviews.length;

        if (TSPORT_REVIEWS_CONFIG.autoCalculateStats) {
            if (approvedReviews.length > 0) {
                const sum = approvedReviews.reduce(function (acc, item) {
                    return acc + (Number(item.rating) || 5);
                }, 0);
                avgText = (sum / approvedReviews.length).toFixed(1);
                totalCount = approvedReviews.length;
            } else {
                avgText = "--";
                totalCount = 0;
            }
        }

        if (avgScoreEl) avgScoreEl.textContent = avgText + "/5";
        if (totalCountEl) totalCountEl.textContent = totalCount + " đánh giá ▸";
        if (pillScoreEl) pillScoreEl.textContent = avgText + "/5";
        if (pillCountEl) pillCountEl.textContent = "(" + totalCount + ")";

        var heroRatVal = document.getElementById("uHeroRatingVal");
        var heroRatLbl = document.getElementById("uHeroRatingLbl");
        if (heroRatVal) heroRatVal.textContent = (totalCount > 0 ? avgText : "--") + " ★";
        if (heroRatLbl) heroRatLbl.textContent = totalCount > 0 ? (totalCount + " đánh giá thật →") : "Xem đánh giá →";

        if (isAllModalOpen) {
            renderAllReviewsModalContent(currentAllFilter);
        }
    }

    function getAllApprovedFeedbackPhotos() {
        const photos = [];
        const seen = new Set();
        const chronologicalList = approvedReviews.slice().reverse();
        chronologicalList.forEach(function (r) {
            const img = resolveReviewProofImage(r);
            if (img && !seen.has(img)) {
                seen.add(img);
                photos.push({
                    src: img,
                    review: r
                });
            }
        });
        return photos;
    }

    function renderAllReviewsModalContent(filterMode) {
        currentAllFilter = filterMode || "all";

        const total = approvedReviews.length;
        const countsByStar = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        let sumRating = 0;
        let verifiedDetailCount = 0;
        let withPhotoCount = 0;

        // Đảo ngược để đánh giá mới nhất hiển thị lên đầu bảng Tất Cả Đánh Giá
        const chronologicalList = approvedReviews.slice().reverse();

        chronologicalList.forEach(function (r) {
            const star = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
            countsByStar[star] = (countsByStar[star] || 0) + 1;
            sumRating += star;
            const idInfo = parseReviewerIdentity(r.name, getReviewTextSafe(r), r);
            if (idInfo.proofImage) {
                withPhotoCount++;
            }
            if (idInfo.hasExtraProof) {
                verifiedDetailCount++;
            }
        });

        const avgVal = total > 0 ? (sumRating / total).toFixed(1) : "5.0";
        if (allAvgScoreEl) allAvgScoreEl.textContent = total > 0 ? avgVal + "/5" : "--/5";
        if (allAvgStarsEl) allAvgStarsEl.textContent = renderStarsString(Math.round(Number(avgVal) || 5));
        if (allTotalCountEl) allTotalCountEl.textContent = total + " đánh giá xác thực";

        if (allRatingBarsEl) {
            let barsHtml = "";
            for (let s = 5; s >= 1; s--) {
                const c = countsByStar[s] || 0;
                const pct = total > 0 ? Math.round((c / total) * 100) : 0;
                barsHtml +=
                    '<div class="tsr-bar-row">' +
                        '<span class="tsr-bar-label">' + s + ' ★</span>' +
                        '<div class="tsr-bar-track">' +
                            '<div class="tsr-bar-fill" style="width:' + pct + '%;"></div>' +
                        '</div>' +
                        '<span class="tsr-bar-num">' + c + '</span>' +
                    '</div>';
            }
            allRatingBarsEl.innerHTML = barsHtml;
        }

        // Chỉ hiển thị dải ảnh tổng hợp khi người dùng bấm lọc "Có ảnh" để nhường tối đa không gian cho danh sách từng đánh giá
        const approvedPhotos = getAllApprovedFeedbackPhotos();
        if (fbGalleryBox && fbGalleryStrip) {
            if (approvedPhotos.length > 0 && currentAllFilter === "with_photo") {
                fbGalleryBox.hidden = false;
                if (fbGalleryCount) {
                    fbGalleryCount.textContent = approvedPhotos.length + " ảnh · Nhấn để xem lớn";
                }
                let stripHtml = "";
                approvedPhotos.forEach(function (item) {
                    const idInfo = parseReviewerIdentity(item.review.name, getReviewTextSafe(item.review), item.review);
                    stripHtml +=
                        '<div class="tsr-fb-gallery-item" data-proof-src="' + escapeReviewHtml(item.src) + '" title="Feedback từ ' + escapeReviewHtml(idInfo.displayName) + ' — Nhấn để xem ảnh lớn">' +
                            '<img src="' + escapeReviewHtml(item.src) + '" alt="Ảnh feedback ' + escapeReviewHtml(idInfo.displayName) + '" loading="lazy">' +
                            '<span class="tsr-fb-gallery-zoom-badge">🔍</span>' +
                        '</div>';
                });
                fbGalleryStrip.innerHTML = stripHtml;
            } else {
                fbGalleryBox.hidden = true;
                fbGalleryStrip.innerHTML = "";
            }
        }

        if (allFilterBarEl) {
            const buttons = allFilterBarEl.querySelectorAll(".tsr-filter-pill");
            buttons.forEach(function (btn) {
                const f = btn.getAttribute("data-filter") || "all";
                btn.classList.toggle("is-active", f === currentAllFilter);
                if (f === "all") {
                    btn.textContent = "Tất cả (" + total + ")";
                } else if (f === "5") {
                    btn.textContent = "5 Sao ⭐ (" + (countsByStar[5] || 0) + ")";
                } else if (f === "4") {
                    btn.textContent = "4 Sao ⭐ (" + (countsByStar[4] || 0) + ")";
                } else if (f === "with_photo") {
                    btn.textContent = "📸 Có ảnh (" + withPhotoCount + ")";
                } else if (f === "verified_detail") {
                    btn.textContent = "✔ Có SĐT / Vợt (" + verifiedDetailCount + ")";
                }
            });
        }

        if (!allReviewsListEl) return;

        const filtered = chronologicalList.filter(function (item) {
            const star = Math.max(1, Math.min(5, Math.round(Number(item.rating) || 5)));
            if (currentAllFilter === "5") return star === 5;
            if (currentAllFilter === "4") return star === 4;
            if (currentAllFilter === "with_photo") {
                return Boolean(resolveReviewProofImage(item));
            }
            if (currentAllFilter === "verified_detail") {
                return parseReviewerIdentity(item.name, getReviewTextSafe(item), item).hasExtraProof;
            }
            return true;
        });

        if (filtered.length === 0) {
            allReviewsListEl.innerHTML =
                '<div style="text-align:center;color:#94a3b8;padding:34px 12px;font-size:13.5px;">' +
                (total === 0
                    ? 'Chưa có đánh giá nào được hiển thị. Hãy là khách hàng đầu tiên để lại đánh giá!'
                    : 'Không có đánh giá nào trong bộ lọc này.') +
                '</div>';
            return;
        }

        let listHtml = "";
        filtered.forEach(function (review, idx) {
            const textSafe = getReviewTextSafe(review);
            const idInfo = parseReviewerIdentity(review.name, textSafe, review);
            const gradient = AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
            const stars = renderStarsString(review.rating);
            const dateStr = resolveReviewDateDisplay(review);
            const dateBadge = dateStr
                ? '<span class="tsr-date">📅 ' + escapeReviewHtml(dateStr) + '</span>'
                : "";

            let subtagsHtml = "";
            if (idInfo.racketBought || idInfo.maskedPhone || idInfo.verifyCode) {
                subtagsHtml += '<div class="tsr-user-subtags">';
                if (idInfo.racketBought) {
                    subtagsHtml +=
                        '<span class="tsr-meta-tag">🏸 Vợt: ' +
                        escapeReviewHtml(idInfo.racketBought) +
                        '</span>';
                }
                if (idInfo.maskedPhone) {
                    subtagsHtml +=
                        '<span class="tsr-meta-tag">📱 SĐT: ' +
                        escapeReviewHtml(idInfo.maskedPhone) +
                        '</span>';
                }
                if (idInfo.verifyCode) {
                    subtagsHtml +=
                        '<span class="tsr-meta-tag">🔖 Mã: ' +
                        escapeReviewHtml(idInfo.verifyCode) +
                        '</span>';
                }
                subtagsHtml += '</div>';
            }

            let proofHtml = "";
            if (idInfo.proofImage) {
                proofHtml =
                    '<div class="tsr-card-proof-wrap" data-proof-src="' + escapeReviewHtml(idInfo.proofImage) + '" title="Nhấn để phóng to ảnh feedback">' +
                        '<img class="tsr-card-proof-img" src="' + escapeReviewHtml(idInfo.proofImage) + '" alt="Ảnh feedback khách hàng" loading="lazy">' +
                        '<div class="tsr-card-proof-info">' +
                            '<span class="tsr-card-proof-label">📷 Ảnh feedback thực tế của khách</span>' +
                            '<span class="tsr-card-proof-hint">🔍 Nhấn vào ảnh để phóng to rõ nét</span>' +
                        '</div>' +
                    '</div>';
            }

            listHtml +=
                '<div class="tsr-card-item">' +
                    '<div class="tsr-card-top">' +
                        '<div class="tsr-card-user">' +
                            '<div class="tsr-avatar" style="background:' + gradient + ';">' +
                                escapeReviewHtml(idInfo.initial) +
                            '</div>' +
                            '<div class="tsr-user-meta">' +
                                '<div class="tsr-user-name-line">' +
                                    '<span class="tsr-user-name">' + escapeReviewHtml(idInfo.displayName) + '</span>' +
                                    '<span class="tsr-verified-badge">✔ Đã giao dịch</span>' +
                                '</div>' +
                                subtagsHtml +
                            '</div>' +
                        '</div>' +
                        '<div class="tsr-card-right">' +
                            '<span class="tsr-stars">' + stars + '</span>' +
                            dateBadge +
                        '</div>' +
                    '</div>' +
                    '<div class="tsr-card-quote-box">' +
                        '<p class="tsr-card-text">“' + escapeReviewHtml(textSafe) + '”</p>' +
                    '</div>' +
                    proofHtml +
                '</div>';
        });

        allReviewsListEl.innerHTML = listHtml;
    }

    if (allReviewsListEl) {
        allReviewsListEl.addEventListener("click", function (e) {
            const proofWrap = e.target.closest(".tsr-card-proof-wrap");
            if (!proofWrap) return;
            const src = proofWrap.getAttribute("data-proof-src");
            if (!src) return;
            const allUrls = getAllApprovedFeedbackPhotos().map(function (p) { return p.src; });
            openProofImageLightbox(src, allUrls);
        });
    }

    if (fbGalleryStrip) {
        fbGalleryStrip.addEventListener("click", function (e) {
            const itemEl = e.target.closest(".tsr-fb-gallery-item");
            if (!itemEl) return;
            const src = itemEl.getAttribute("data-proof-src");
            if (!src) return;
            const allUrls = getAllApprovedFeedbackPhotos().map(function (p) { return p.src; });
            openProofImageLightbox(src, allUrls);
        });
    }

    function openAllReviewsModal() {
        if (!allModalBackdrop) return;
        isAllModalOpen = true;
        renderAllReviewsModalContent("all");
        allModalBackdrop.classList.add("is-open");
        allModalBackdrop.setAttribute("aria-hidden", "false");
    }

    function closeAllReviewsModal() {
        if (!allModalBackdrop) return;
        isAllModalOpen = false;
        allModalBackdrop.classList.remove("is-open");
        allModalBackdrop.setAttribute("aria-hidden", "true");
    }

    if (openAllBtn) {
        openAllBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            openAllReviewsModal();
        });
    }

    if (totalCountEl) {
        totalCountEl.addEventListener("click", function (e) {
            e.stopPropagation();
            openAllReviewsModal();
        });
    }

    if (viewportEl) {
        viewportEl.addEventListener("click", function (e) {
            e.stopPropagation();
            const thumbEl = e.target.closest(".tsr-slide-proof-thumb");
            if (thumbEl) {
                const src = thumbEl.getAttribute("data-proof-src");
                if (src) {
                    const allUrls = getAllApprovedFeedbackPhotos().map(function (p) { return p.src; });
                    openProofImageLightbox(src, allUrls);
                    return;
                }
            }
            openAllReviewsModal();
        });
    }

    if (closeAllModalBtn) {
        closeAllModalBtn.addEventListener("click", closeAllReviewsModal);
    }

    if (allModalBackdrop) {
        allModalBackdrop.addEventListener("click", function (e) {
            if (e.target === allModalBackdrop) {
                closeAllReviewsModal();
            }
        });
    }

    if (allFilterBarEl) {
        allFilterBarEl.addEventListener("click", function (e) {
            const pill = e.target.closest(".tsr-filter-pill");
            if (!pill) return;
            const filterVal = pill.getAttribute("data-filter") || "all";
            renderAllReviewsModalContent(filterVal);
        });
    }

    if (switchToWriteBtn) {
        switchToWriteBtn.addEventListener("click", function () {
            closeAllReviewsModal();
            openReviewModal();
        });
    }

    function stepNextReview() {
        if (approvedReviews.length <= 1 || isTransitioning) return;

        isTransitioning = true;
        currentIndex = (currentIndex + 1) % approvedReviews.length;
        const nextReview = approvedReviews[currentIndex];

        const currentEl = activeSlot === "A" ? slideA : slideB;
        const incomingEl = activeSlot === "A" ? slideB : slideA;

        // 1. Instantly place incoming slide at bottom (translateY(100%)) without transition
        incomingEl.classList.remove("is-active", "is-exiting");
        incomingEl.classList.add("is-prep-bottom");
        incomingEl.innerHTML = buildSlideInnerHtml(nextReview);

        // Force reflow so browser registers starting position at bottom
        void incomingEl.offsetWidth;

        // 2. On next animation frame, slide current UP (-100%) and incoming UP to center (0%)
        requestAnimationFrame(function () {
            incomingEl.classList.remove("is-prep-bottom");
            currentEl.classList.remove("is-active");
            currentEl.classList.add("is-exiting");
            incomingEl.classList.add("is-active");

            activeSlot = activeSlot === "A" ? "B" : "A";

            setTimeout(function () {
                currentEl.classList.remove("is-exiting");
                currentEl.classList.add("is-prep-bottom");
                isTransitioning = false;
            }, 680);
        });
    }

    function startRotation() {
        stopRotation();
        if (approvedReviews.length <= 1) return;
        const interval = Math.max(2800, Number(TSPORT_REVIEWS_CONFIG.rotationIntervalMs) || 4200);
        rotationTimer = setInterval(function () {
            if (!isHoveredOrPaused && !isModalOpen && !isAllModalOpen && !document.hidden) {
                stepNextReview();
            }
        }, interval);
    }

    function stopRotation() {
        if (rotationTimer) {
            clearInterval(rotationTimer);
            rotationTimer = null;
        }
    }

    // Initialize first slide immediately (0ms from cache if available)
    updateHeaderStats();
    slideA.innerHTML = buildSlideInnerHtml(approvedReviews[0] || null);
    slideA.classList.add("is-active");
    slideB.classList.add("is-prep-bottom");
    if (approvedReviews.length > 1) {
        startRotation();
    }

    // Pause on desktop hover / focus so customers can read comfortably
    widgetEl.addEventListener("mouseenter", function () {
        isHoveredOrPaused = true;
    });

    widgetEl.addEventListener("mouseleave", function () {
        isHoveredOrPaused = false;
    });

    widgetEl.addEventListener("focusin", function () {
        isHoveredOrPaused = true;
    });

    widgetEl.addEventListener("focusout", function () {
        isHoveredOrPaused = false;
    });

    function minimizeReviewWidget() {
        widgetEl.classList.add("is-mobile-minimized");
        widgetEl.setAttribute("aria-hidden", "true");
        stopRotation();
        if (pillEl) {
            pillEl.classList.add("is-visible");
            pillEl.setAttribute("aria-hidden", "false");
        }
    }

    function restoreReviewWidget() {
        if (pillEl) {
            pillEl.classList.remove("is-visible");
            pillEl.setAttribute("aria-hidden", "true");
        }
        widgetEl.classList.remove("is-mobile-minimized");
        widgetEl.setAttribute("aria-hidden", "false");
        startRotation();
    }

    // Cách 1: Nút ✕ góc phải trên
    if (mobileMinBtn) {
        mobileMinBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            minimizeReviewWidget();
        });
    }

    // Cách 2 (Dự phòng): Nút chữ "Ẩn" ở đáy khung cạnh nút Viết đánh giá
    if (hideWidgetBtn) {
        hideWidgetBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            minimizeReviewWidget();
        });
    }

    // Cách 3 (Dự phòng trên cảm ứng): Gạt nhẹ ô đánh giá sang trái (Swipe Left) để đóng
    let widgetTouchStartX = 0;
    let widgetTouchStartY = 0;
    widgetEl.addEventListener("touchstart", function (e) {
        if (e.touches && e.touches.length === 1) {
            widgetTouchStartX = e.touches[0].clientX;
            widgetTouchStartY = e.touches[0].clientY;
        }
    }, { passive: true });

    widgetEl.addEventListener("touchend", function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - widgetTouchStartX;
        const dy = e.changedTouches[0].clientY - widgetTouchStartY;
        if (dx < -28 && Math.abs(dx) > Math.abs(dy)) {
            minimizeReviewWidget();
        }
    }, { passive: true });

    // Cách 4 (Dự phòng): Chạm đúp (double-click / double-tap) vào khung viền để ẩn nhanh
    widgetEl.addEventListener("dblclick", function (e) {
        if (e.target.closest("#tsrOpenModalBtn") || e.target.closest("#tsrOpenAllBtn")) return;
        minimizeReviewWidget();
    });

    if (pillEl) {
        pillEl.addEventListener("click", function () {
            restoreReviewWidget();
        });
    }

    // Star rating picker interaction
    function setStarPickerValue(val, isHoverPreview) {
        const targetVal = Math.max(1, Math.min(5, Number(val) || 5));
        if (!isHoverPreview) {
            selectedRating = targetVal;
        }
        if (starPicker) {
            const buttons = starPicker.querySelectorAll(".tsr-star-btn");
            buttons.forEach(function (btn) {
                const btnRating = Number(btn.getAttribute("data-rating")) || 1;
                btn.classList.toggle("is-selected", btnRating <= selectedRating);
                btn.classList.toggle("is-hovered", Boolean(isHoverPreview) && btnRating <= targetVal);
            });
        }
        if (starLabel) {
            starLabel.textContent = STAR_LABELS[targetVal] || (targetVal + " sao");
        }
    }

    if (starPicker) {
        starPicker.addEventListener("click", function (e) {
            const btn = e.target.closest(".tsr-star-btn");
            if (!btn) return;
            setStarPickerValue(btn.getAttribute("data-rating"), false);
        });

        starPicker.addEventListener("mouseover", function (e) {
            const btn = e.target.closest(".tsr-star-btn");
            if (!btn) return;
            setStarPickerValue(btn.getAttribute("data-rating"), true);
        });

        starPicker.addEventListener("mouseleave", function () {
            setStarPickerValue(selectedRating, false);
        });
    }

    // Modal Open / Close
    function openReviewModal() {
        if (!modalBackdrop) return;
        isModalOpen = true;
        modalBackdrop.classList.add("is-open");
        modalBackdrop.setAttribute("aria-hidden", "false");
        if (feedbackMsg) {
            feedbackMsg.className = "tsr-feedback-msg";
            feedbackMsg.textContent = "";
        }
        setTimeout(function () {
            if (inputName) inputName.focus();
        }, 120);
    }

    function closeReviewModal() {
        if (!modalBackdrop) return;
        isModalOpen = false;
        modalBackdrop.classList.remove("is-open");
        modalBackdrop.setAttribute("aria-hidden", "true");
    }

    if (openModalBtn) {
        openModalBtn.addEventListener("click", openReviewModal);
    }

    if (closeModalBtn) {
        closeModalBtn.addEventListener("click", closeReviewModal);
    }

    if (modalBackdrop) {
        modalBackdrop.addEventListener("click", function (e) {
            if (e.target === modalBackdrop) {
                closeReviewModal();
            }
        });
    }

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
            const imgModal = document.getElementById("imageModal");
            if (imgModal && (imgModal.classList.contains("is-open") || imgModal.style.display === "flex")) {
                return; // Let lightbox close first and return to review modal
            }
            if (isModalOpen) closeReviewModal();
            if (isAllModalOpen) closeAllReviewsModal();
        }
    });

    // Nén ảnh feedback khách hàng phía trình duyệt (< 32,000 ký tự) để lưu nhẹ, nhanh, ổn định
    function compressImageFileToDataUrl(file) {
        return new Promise(function (resolve, reject) {
            if (!file || !file.type || !file.type.startsWith("image/")) {
                reject(new Error("Vui lòng chọn đúng định dạng file ảnh."));
                return;
            }
            const reader = new FileReader();
            reader.onerror = function () {
                reject(new Error("Không thể đọc file ảnh."));
            };
            reader.onload = function (ev) {
                const img = new Image();
                img.onerror = function () {
                    reject(new Error("Ảnh không hợp lệ."));
                };
                img.onload = function () {
                    const maxDim = 720;
                    let w = img.naturalWidth || img.width || 600;
                    let h = img.naturalHeight || img.height || 600;
                    if (w > maxDim || h > maxDim) {
                        if (w >= h) {
                            h = Math.round((h * maxDim) / w);
                            w = maxDim;
                        } else {
                            w = Math.round((w * maxDim) / h);
                            h = maxDim;
                        }
                    }
                    const canvas = document.createElement("canvas");
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext("2d");
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, w, h);
                    ctx.drawImage(img, 0, 0, w, h);

                    let quality = 0.76;
                    let dataUrl = canvas.toDataURL("image/jpeg", quality);
                    while (dataUrl.length > 36000 && quality > 0.38) {
                        quality -= 0.1;
                        dataUrl = canvas.toDataURL("image/jpeg", quality);
                    }
                    if (dataUrl.length > 42000) {
                        const smallerCanvas = document.createElement("canvas");
                        smallerCanvas.width = Math.round(w * 0.75);
                        smallerCanvas.height = Math.round(h * 0.75);
                        const sCtx = smallerCanvas.getContext("2d");
                        sCtx.fillStyle = "#ffffff";
                        sCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
                        sCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
                        dataUrl = smallerCanvas.toDataURL("image/jpeg", 0.58);
                    }
                    resolve(dataUrl);
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
        });
    }

    function encodeBase64UrlUtf8(str) {
        try {
            const bytes = new TextEncoder().encode(String(str || ""));
            let binary = "";
            for (let i = 0; i < bytes.length; i++) {
                binary += String.fromCharCode(bytes[i]);
            }
            return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        } catch (_) {
            return "";
        }
    }

    // Tải ảnh feedback của khách hàng lên kho lưu trữ Cloudflare R2 (thư mục riêng TSPORT/CUSTOMER_FEEDBACK/)
    // Ảnh trong thư mục này KHÔNG tự động hiển thị công khai, chỉ hiển thị khi dòng đánh giá tương ứng trên Google Sheet có approved === true
    async function uploadCustomerProofImageToR2(dataUrl, feedbackCode, enrichedName, textVal, ratingVal) {
        if (!dataUrl || !String(dataUrl).startsWith("data:image/")) return "";
        try {
            const baseApi = (typeof IMAGE_API === "string" && IMAGE_API.trim())
                ? IMAGE_API.trim()
                : "https://tsport-image-api.ntr9766.workers.dev/";
            const sep = baseApi.indexOf("?") === -1 ? "?" : "&";
            const uploadUrl = baseApi + sep + "upload_customer_feedback=1";

            const metaJson = JSON.stringify({
                n: String(enrichedName || "").trim(),
                t: String(textVal || "").trim(),
                r: Number(ratingVal) || 5
            });
            const metaB64 = encodeBase64UrlUtf8(metaJson);
            const safeCode = String(feedbackCode || ("FB-" + String(Date.now()).slice(-6))).trim();

            const res = await fetch(uploadUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    code: safeCode,
                    meta: metaB64,
                    image: dataUrl
                })
            });
            if (!res.ok) return "";
            const data = await res.json();
            if (data && data.success && data.r2Url) {
                return String(data.r2Url).trim();
            }
        } catch (_) {}
        return "";
    }

    function clearSelectedProofImage() {
        pendingCompressedImageDataUrl = "";
        if (inputImage) {
            inputImage.value = "";
        }
        if (imagePreviewBox) {
            imagePreviewBox.classList.remove("has-image");
        }
        if (imagePreviewThumb) {
            imagePreviewThumb.src = "";
        }
        if (imagePreviewStatus) {
            imagePreviewStatus.textContent = "⏳ Sẽ gửi chờ chủ shop duyệt";
        }
    }

    if (inputImage) {
        inputImage.addEventListener("change", async function () {
            const file = inputImage.files && inputImage.files[0];
            if (!file) {
                clearSelectedProofImage();
                return;
            }
            if (imagePreviewBox) {
                imagePreviewBox.classList.add("has-image");
            }
            if (imagePreviewStatus) {
                imagePreviewStatus.textContent = "⏳ Đang tối ưu ảnh...";
            }
            try {
                const compressed = await compressImageFileToDataUrl(file);
                pendingCompressedImageDataUrl = compressed;
                if (imagePreviewThumb) {
                    imagePreviewThumb.src = compressed;
                }
                if (imagePreviewStatus) {
                    imagePreviewStatus.textContent = "✔ Đã đính kèm · Chờ chủ shop duyệt trước khi công khai";
                }
            } catch (err) {
                clearSelectedProofImage();
                if (feedbackMsg) {
                    feedbackMsg.className = "tsr-feedback-msg is-error";
                    feedbackMsg.textContent = "Không thể xử lý ảnh này, vui lòng thử ảnh khác.";
                }
            }
        });
    }

    if (imageRemoveBtn) {
        imageRemoveBtn.addEventListener("click", function (e) {
            e.preventDefault();
            clearSelectedProofImage();
        });
    }

    if (imagePreviewThumb) {
        imagePreviewThumb.addEventListener("click", function () {
            if (pendingCompressedImageDataUrl) {
                openProofImageLightbox(pendingCompressedImageDataUrl, [pendingCompressedImageDataUrl]);
            }
        });
    }

    // Submit Review -> Upload ảnh lên R2 (TSPORT/CUSTOMER_FEEDBACK/) & Gửi đánh giá lên Google Sheet (approved: false / Chờ duyệt)
    if (reviewForm) {
        reviewForm.addEventListener("submit", async function (e) {
            e.preventDefault();

            const nameVal = (inputName ? inputName.value : "").trim();
            const racketVal = (inputRacket ? inputRacket.value : "").trim();
            const phoneDigits = (inputPhoneLast3 ? inputPhoneLast3.value : "").replace(/\D+/g, "").slice(-4);
            let textVal = (inputText ? inputText.value : "").trim();

            if (!nameVal) {
                if (feedbackMsg) {
                    feedbackMsg.className = "tsr-feedback-msg is-error";
                    feedbackMsg.textContent = "Vui lòng nhập tên của bạn.";
                }
                if (inputName) inputName.focus();
                return;
            }

            // Nội dung nhận xét là tùy chọn: nếu để trống, tự điền câu mặc định theo số sao
            if (!textVal) {
                textVal = DEFAULT_TEXT_BY_STAR[selectedRating] || DEFAULT_TEXT_BY_STAR[5];
            }

            // Sinh mã feedback tự động (VD: FB-849201) để quản lý và đối chiếu ảnh + trạng thái duyệt
            const feedbackCode = "FB-" + String(Date.now()).slice(-6);

            // Gộp thông tin Vợt đã mua, số cuối SĐT & Mã Feedback vào trường name để lưu lên Google Sheet đồng bộ
            const metaParts = [];
            if (racketVal) {
                metaParts.push("Vợt: " + racketVal);
            }
            if (phoneDigits) {
                metaParts.push("SĐT ***" + phoneDigits);
            }
            metaParts.push("Mã: " + feedbackCode);

            const enrichedName = nameVal + " [" + metaParts.join(" | ") + "]";
            const hadAttachedImage = Boolean(pendingCompressedImageDataUrl);

            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = hadAttachedImage ? "ĐANG TẢI ẢNH & GỬI..." : "ĐANG GỬI...";
            }

            try {
                // Bước 1: Nếu khách có đính kèm ảnh, tải ảnh lên kho lưu trữ R2 (TSPORT/CUSTOMER_FEEDBACK/) để lấy URL ảnh bền vững
                let uploadedR2Url = "";
                if (pendingCompressedImageDataUrl) {
                    uploadedR2Url = await uploadCustomerProofImageToR2(
                        pendingCompressedImageDataUrl,
                        feedbackCode,
                        enrichedName,
                        textVal,
                        selectedRating
                    );
                }

                const finalImageRef = uploadedR2Url || pendingCompressedImageDataUrl || "";

                if (finalImageRef) {
                    customerR2ImageMap["code|" + feedbackCode.toLowerCase()] = finalImageRef;
                    customerR2ImageMap[normalizeReviewMatchKey(enrichedName, textVal)] = finalImageRef;
                    customerR2ImageMap["name|" + enrichedName.toLowerCase()] = finalImageRef;
                }

                // Bắt buộc approved: false (Chờ duyệt) đối với mọi đánh giá & ảnh do khách hàng gửi
                const newReviewSubmission = {
                    id: feedbackCode,
                    feedbackCode: feedbackCode,
                    name: enrichedName,
                    rating: selectedRating,
                    text: textVal,
                    image: finalImageRef,
                    approved: false,
                    status: "pending",
                    createdAt: new Date().toISOString()
                };

                // Lưu bản ghi dự phòng trên trình duyệt để đồng bộ ảnh trong mọi trường hợp
                try {
                    const queueRaw = localStorage.getItem("tsport_pending_reviews");
                    const queue = queueRaw ? JSON.parse(queueRaw) : [];
                    queue.push(newReviewSubmission);
                    localStorage.setItem("tsport_pending_reviews", JSON.stringify(queue));
                } catch (_) {}

                // Bước 2: Gửi trực tiếp lên Google Sheet (tab Reviews) qua Google Apps Script Webhook URL
                const webhookUrl = (TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl || "").trim();
                if (webhookUrl) {
                    await fetch(webhookUrl, {
                        method: "POST",
                        mode: "no-cors",
                        headers: {
                            "Content-Type": "text/plain;charset=utf-8"
                        },
                        body: JSON.stringify(newReviewSubmission)
                    });
                }

                if (feedbackMsg) {
                    feedbackMsg.className = "tsr-feedback-msg is-success";
                    feedbackMsg.textContent = hadAttachedImage
                        ? "Cảm ơn bạn! Đánh giá và ảnh feedback (" + feedbackCode + ") đã chuyển sang trạng thái CHỜ DUYỆT và sẽ hiển thị công khai sau khi TSPORT xác nhận."
                        : "Cảm ơn bạn đã đánh giá TSPORT! Đánh giá (" + feedbackCode + ") đang CHỜ DUYỆT và sẽ hiển thị công khai sau khi kiểm duyệt.";
                }

                reviewForm.reset();
                clearSelectedProofImage();
                setStarPickerValue(5, false);

                setTimeout(function () {
                    if (isModalOpen) closeReviewModal();
                }, 2400);
            } catch (err) {
                if (feedbackMsg) {
                    feedbackMsg.className = "tsr-feedback-msg is-error";
                    feedbackMsg.textContent = "Có lỗi kết nối tạm thời, vui lòng thử lại sau.";
                }
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = "GỬI ĐÁNH GIÁ & FEEDBACK";
                }
            }
        });
    }

    function decodeBase64UrlUtf8(str) {
        try {
            let b64 = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
            while (b64.length % 4 !== 0) {
                b64 += "=";
            }
            const binary = atob(b64);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                bytes[i] = binary.charCodeAt(i);
            }
            return new TextDecoder("utf-8").decode(bytes);
        } catch (_) {
            return "";
        }
    }

    function parseR2FeedbackItem(fileObj) {
        if (!fileObj) return null;
        const fileName = String(fileObj.fileName || fileObj.name || "").trim();
        const imgUrl = String(
            fileObj.r2Url ||
            fileObj.url ||
            (typeof getImageUrl === "function" ? getImageUrl(fileObj.key || fileObj.filePath || "") : "")
        ).trim();
        if (!imgUrl) return null;

        let customerName = "Khách hàng Zalo";
        let feedbackText = "Ảnh feedback giao dịch thực tế qua Zalo TSPORT";
        let rating = 5;
        let createdAt = "";

        const dateMatch = fileName.match(/FB_(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/i);
        if (dateMatch) {
            createdAt = dateMatch[3] + "/" + dateMatch[2] + "/" + dateMatch[1];
        } else if (fileObj.uploaded || fileObj.createdAt) {
            createdAt = formatReviewDateDisplay(fileObj.uploaded || fileObj.createdAt);
        }

        const metaMatch = fileName.match(/__META_([A-Za-z0-9\-_]+)/);
        if (metaMatch && metaMatch[1]) {
            const decodedJson = decodeBase64UrlUtf8(metaMatch[1]);
            if (decodedJson) {
                try {
                    const metaObj = JSON.parse(decodedJson);
                    if (metaObj && typeof metaObj === "object") {
                        if (metaObj.n && String(metaObj.n).trim()) {
                            customerName = String(metaObj.n).trim();
                        }
                        if (metaObj.t && String(metaObj.t).trim()) {
                            feedbackText = String(metaObj.t).trim();
                        }
                        if (metaObj.r) {
                            rating = Math.max(1, Math.min(5, Math.round(Number(metaObj.r) || 5)));
                        }
                    }
                } catch (_) {}
            }
        }

        // Cơ chế đăng của chủ shop (qua TOOLUPLOAD.py -> R2 TSPORT/FEEDBACK/): Tự động duyệt 100% và hiển thị ngay
        return {
            name: customerName,
            rating: rating,
            text: feedbackText,
            image: imgUrl,
            approved: true,
            status: "approved",
            createdAt: createdAt || getTodayDmyString(),
            isR2Feedback: true,
            sortKey: fileName
        };
    }

    // Đăng ký ảnh của khách hàng từ thư mục R2 (TSPORT/CUSTOMER_FEEDBACK/) vào bảng ánh xạ customerR2ImageMap
    // TUYỆT ĐỐI KHÔNG tự động duyệt: ảnh trong bảng này chỉ được hiển thị nếu đánh giá tương ứng trên Google Sheet có approved === true
    function registerCustomerR2ImageItem(fileObj) {
        if (!fileObj) return;
        const fileName = String(fileObj.fileName || fileObj.name || "").trim();
        const imgUrl = String(
            fileObj.r2Url ||
            fileObj.url ||
            (typeof getImageUrl === "function" ? getImageUrl(fileObj.key || fileObj.filePath || "") : "")
        ).trim();
        if (!fileName || !imgUrl) return;

        const codeMatch = fileName.match(/(FB-\d{4,12})/i);
        if (codeMatch && codeMatch[1]) {
            customerR2ImageMap["code|" + codeMatch[1].toUpperCase().toLowerCase()] = imgUrl;
        }

        const metaMatch = fileName.match(/__META_([A-Za-z0-9\-_]+)/);
        if (metaMatch && metaMatch[1]) {
            const decodedJson = decodeBase64UrlUtf8(metaMatch[1]);
            if (decodedJson) {
                try {
                    const metaObj = JSON.parse(decodedJson);
                    if (metaObj && typeof metaObj === "object") {
                        const nStr = String(metaObj.n || "").trim();
                        const tStr = String(metaObj.t || "").trim();
                        if (nStr) {
                            customerR2ImageMap["name|" + nStr.toLowerCase()] = imgUrl;
                            if (tStr) {
                                customerR2ImageMap[normalizeReviewMatchKey(nStr, tStr)] = imgUrl;
                            }
                            const embeddedCode = extractFeedbackCodeFromReview({ name: nStr, text: tStr });
                            if (embeddedCode) {
                                customerR2ImageMap["code|" + embeddedCode.toLowerCase()] = imgUrl;
                            }
                        }
                    }
                } catch (_) {}
            }
        }
    }

    function rebuildCombinedApprovedReviews() {
        hasLoadedCacheOrRemote = true;

        // Chỉ hiển thị công khai các đánh giá/ảnh đã được duyệt (approved === true)
        // Kết hợp:
        // 1. Ảnh Feedback Zalo chủ shop đăng từ Cloudflare R2 (TSPORT/FEEDBACK/) -> tự động duyệt
        // 2. Đánh giá khách hàng từ Google Sheet có approved === true -> gắn kèm ảnh minh chứng từ R2 (TSPORT/CUSTOMER_FEEDBACK/) hoặc Sheet
        const combined = [];
        const seenKeys = new Set();

        r2FeedbackState.forEach(function (item) {
            if (!item || !item.image || item.approved !== true) return;
            const k = "r2img|" + String(item.image).toLowerCase();
            if (!seenKeys.has(k)) {
                seenKeys.add(k);
                combined.push(item);
            }
        });

        sheetReviewsState.forEach(function (item) {
            if (!item || !item.name || item.approved !== true) return;
            const k = (String(item.name).trim() + "|" + getReviewTextSafe(item)).toLowerCase();
            if (!seenKeys.has(k)) {
                seenKeys.add(k);
                const resolvedImg = resolveReviewProofImage(item);
                combined.push({
                    name: item.name,
                    rating: item.rating,
                    text: item.text,
                    image: resolvedImg || item.image || "",
                    approved: true,
                    status: "approved",
                    createdAt: item.createdAt || ""
                });
            }
        });

        const oldSignature = JSON.stringify(approvedReviews);
        const newSignature = JSON.stringify(combined);

        try {
            localStorage.setItem(CACHE_KEY, newSignature);
        } catch (_) {}

        approvedReviews = combined;

        if (oldSignature !== newSignature || approvedReviews.length === 0) {
            // Ưu tiên hiển thị đánh giá có ảnh Feedback mới nhất lên slide đầu tiên của ô Feedback trên web
            let startIdx = Math.max(0, approvedReviews.length - 1);
            for (let i = approvedReviews.length - 1; i >= 0; i--) {
                if (approvedReviews[i] && resolveReviewProofImage(approvedReviews[i])) {
                    startIdx = i;
                    break;
                }
            }
            currentIndex = startIdx;
            const currentEl = activeSlot === "A" ? slideA : slideB;
            if (currentEl && !isTransitioning) {
                currentEl.innerHTML = buildSlideInnerHtml(approvedReviews[currentIndex] || null);
            }
            if (isAllModalOpen) {
                renderAllReviewsModalContent();
            }
        }

        updateHeaderStats();
        startRotation();
    }

    // Gộp dữ liệu từ CSV và Apps Script để không bao giờ bị mất trường image hoặc trạng thái duyệt
    function mergeAndApplySheetApprovedReviews(incomingApproved) {
        if (!Array.isArray(incomingApproved)) return false;

        const existingByKey = {};
        sheetReviewsState.forEach(function (item) {
            if (!item || !item.name) return;
            const key = (String(item.name).trim() + "|" + getReviewTextSafe(item)).toLowerCase();
            existingByKey[key] = item;
        });

        const merged = incomingApproved.map(function (item) {
            const key = (String(item.name).trim() + "|" + getReviewTextSafe(item)).toLowerCase();
            const prev = existingByKey[key];
            const resolvedImg = resolveReviewProofImage(item) || (prev ? resolveReviewProofImage(prev) : "");
            if (prev) {
                return {
                    name: item.name,
                    rating: item.rating,
                    text: item.text,
                    image: resolvedImg || item.image || prev.image || "",
                    approved: true,
                    status: "approved",
                    createdAt: item.createdAt || prev.createdAt || ""
                };
            }
            return {
                name: item.name,
                rating: item.rating,
                text: item.text,
                image: resolvedImg || item.image || "",
                approved: true,
                status: "approved",
                createdAt: item.createdAt || ""
            };
        });

        sheetReviewsState = merged;
        rebuildCombinedApprovedReviews();
        return true;
    }

    function classifyModerationStatus(rawVal) {
        if (rawVal === true) return "approved";
        if (rawVal === false) return "pending";
        const s = String(rawVal ?? "").trim().toLowerCase();
        if (
            s === "true" ||
            s === "1" ||
            s === "yes" ||
            s === "x" ||
            s === "approved" ||
            s === "da_duyet" ||
            s === "đã duyệt" ||
            s === "duyet" ||
            s === "duyệt"
        ) {
            return "approved";
        }
        if (
            s === "rejected" ||
            s === "tu_choi" ||
            s === "từ chối" ||
            s === "khong_duyet" ||
            s === "không duyệt" ||
            s === "xoa" ||
            s === "xóa" ||
            s === "-1" ||
            s === "no"
        ) {
            return "rejected";
        }
        return "pending";
    }

    function recordRowModerationStatus(nameStr, textStr, statusType) {
        if (!nameStr) return;
        const matchKey = normalizeReviewMatchKey(nameStr, textStr);
        sheetAllStatusMap[matchKey] = statusType;
        const idInfo = parseReviewerIdentity(nameStr, textStr, null);
        if (idInfo.feedbackCode) {
            sheetAllStatusMap["code|" + idInfo.feedbackCode.toLowerCase()] = statusType;
        }
    }

    function syncFeedbackImagesFromR2() {
        const baseApi = (typeof IMAGE_API === "string" && IMAGE_API.trim())
            ? IMAGE_API.trim()
            : "https://tsport-image-api.ntr9766.workers.dev/";
        const sep = baseApi.indexOf("?") === -1 ? "?" : "&";
        const url = baseApi + sep + "folder=" + encodeURIComponent("TSPORT/FEEDBACK/") + "&_t=" + Date.now();

        fetch(url, { cache: "no-store" })
            .then(function (res) {
                return res.ok ? res.json() : null;
            })
            .then(function (data) {
                if (!data || !Array.isArray(data.images)) return;
                const parsedItems = [];
                data.images.forEach(function (fileObj) {
                    const item = parseR2FeedbackItem(fileObj);
                    if (item) {
                        parsedItems.push(item);
                    }
                });
                parsedItems.sort(function (a, b) {
                    return String(a.sortKey || "").localeCompare(String(b.sortKey || ""));
                });
                r2FeedbackState = parsedItems;
                rebuildCombinedApprovedReviews();
            })
            .catch(function () {});
    }

    function syncCustomerFeedbackImagesFromR2() {
        const baseApi = (typeof IMAGE_API === "string" && IMAGE_API.trim())
            ? IMAGE_API.trim()
            : "https://tsport-image-api.ntr9766.workers.dev/";
        const sep = baseApi.indexOf("?") === -1 ? "?" : "&";
        const url = baseApi + sep + "folder=" + encodeURIComponent("TSPORT/CUSTOMER_FEEDBACK/") + "&_t=" + Date.now();

        fetch(url, { cache: "no-store" })
            .then(function (res) {
                return res.ok ? res.json() : null;
            })
            .then(function (data) {
                if (!data || !Array.isArray(data.images)) return;
                data.images.forEach(function (fileObj) {
                    registerCustomerR2ImageItem(fileObj);
                });
                rebuildCombinedApprovedReviews();
            })
            .catch(function () {});
    }

    // Tự động đồng bộ các ảnh khách đã gửi trước đó còn lưu dưới dạng data:image trong localStorage lên R2
    async function syncPendingLocalImagesToR2() {
        try {
            const raw = localStorage.getItem("tsport_pending_reviews");
            if (!raw) return;
            const list = JSON.parse(raw);
            if (!Array.isArray(list) || list.length === 0) return;

            let updated = false;
            for (let i = 0; i < list.length; i++) {
                const item = list[i];
                if (!item || !item.image) continue;
                const imgStr = String(item.image).trim();
                if (imgStr.startsWith("data:image/")) {
                    const fbCode = extractFeedbackCodeFromReview(item) || ("FB-" + String(Date.now()).slice(-6));
                    const r2Url = await uploadCustomerProofImageToR2(
                        imgStr,
                        fbCode,
                        item.name || "",
                        item.text || "",
                        item.rating || 5
                    );
                    if (r2Url) {
                        item.image = r2Url;
                        customerR2ImageMap["code|" + fbCode.toLowerCase()] = r2Url;
                        if (item.name) {
                            customerR2ImageMap["name|" + String(item.name).trim().toLowerCase()] = r2Url;
                            customerR2ImageMap[normalizeReviewMatchKey(item.name, item.text || "")] = r2Url;
                        }
                        updated = true;
                    }
                }
            }
            if (updated) {
                localStorage.setItem("tsport_pending_reviews", JSON.stringify(list));
                rebuildCombinedApprovedReviews();
            }
        } catch (_) {}
    }

    function syncApprovedReviewsFromSheet() {
        if (!TSPORT_REVIEWS_CONFIG.enableGoogleSheetSync) {
            return;
        }

        let csvLoadedReviewsOk = false;

        // Luồng 1 (Siêu tốc ~200ms): Đọc trực tiếp Google Sheet CSV của tab "Đánh giá"
        if (TSPORT_REVIEWS_CONFIG.googleSheetReviewCsvUrl) {
            const csvUrl = TSPORT_REVIEWS_CONFIG.googleSheetReviewCsvUrl + "&_t=" + Date.now();
            fetch(csvUrl, { cache: "no-store" })
                .then(function (res) {
                    return res.ok ? res.text() : "";
                })
                .then(function (csvText) {
                    if (!csvText || typeof parseCSV !== "function") return;
                    const rawRows = parseCSV(csvText);
                    if (!rawRows || !Array.isArray(rawRows) || rawRows.length === 0) return;

                    let rows = rawRows;
                    if (Array.isArray(rawRows[0])) {
                        if (rawRows.length < 2) return;
                        const headers = rawRows[0].map(function (h) {
                            return String(h || "").trim();
                        });
                        rows = [];
                        for (let rIdx = 1; rIdx < rawRows.length; rIdx++) {
                            const rowArr = rawRows[rIdx];
                            if (!Array.isArray(rowArr)) continue;
                            const obj = {};
                            for (let cIdx = 0; cIdx < headers.length; cIdx++) {
                                const headerKey = headers[cIdx] || ("col_" + cIdx);
                                obj[headerKey] = rowArr[cIdx] ?? "";
                            }
                            rows.push(obj);
                        }
                    }

                    if (rows.length === 0) return;

                    const sheetApproved = [];

                    if (!Array.isArray(rows[0]) && typeof rows[0] === "object" && rows[0] !== null) {
                        const headerKeys = Object.keys(rows[0]).map(function (k) {
                            return String(k || "").trim().toLowerCase();
                        });
                        const isValidReviewTable =
                            headerKeys.some(function (k) {
                                return k === "name" || k === "tên" || k === "ten" || k === "khách hàng";
                            }) &&
                            headerKeys.some(function (k) {
                                return k === "rating" || k === "sao" || k === "text" || k === "nội dung";
                            });

                        if (!isValidReviewTable) {
                            return;
                        }

                        for (let i = 0; i < rows.length; i++) {
                            const item = rows[i];
                            if (!item) continue;

                            let name = "";
                            let ratingRaw = "5";
                            let text = "";
                            let approvedRaw = "";
                            let createdAt = "";
                            let image = "";

                            const keys = Object.keys(item);
                            for (let k = 0; k < keys.length; k++) {
                                const rawKey = keys[k];
                                const lowerKey = String(rawKey || "").trim().toLowerCase();
                                const val = String(item[rawKey] ?? "").trim();

                                if (lowerKey === "name" || lowerKey === "tên" || lowerKey === "ten" || lowerKey === "khách hàng") {
                                    name = val;
                                } else if (lowerKey === "rating" || lowerKey === "sao" || lowerKey === "điểm") {
                                    ratingRaw = val;
                                } else if (lowerKey === "text" || lowerKey === "nội dung" || lowerKey === "noi dung" || lowerKey === "review") {
                                    text = val;
                                } else if (lowerKey === "approved" || lowerKey === "duyệt" || lowerKey === "duyet" || lowerKey === "trạng thái") {
                                    approvedRaw = val;
                                } else if (
                                    lowerKey === "created_at" ||
                                    lowerKey === "createdat" ||
                                    lowerKey === "date" ||
                                    lowerKey === "ngày" ||
                                    lowerKey === "ngay" ||
                                    lowerKey === "thời gian"
                                ) {
                                    createdAt = val;
                                } else if (
                                    lowerKey === "image" ||
                                    lowerKey === "ảnh" ||
                                    lowerKey === "anh" ||
                                    lowerKey === "proof_image" ||
                                    lowerKey === "ảnh minh chứng" ||
                                    lowerKey === "col_5"
                                ) {
                                    if (val) image = val;
                                }
                            }

                            const ratingNum = Math.max(1, Math.min(5, Number(ratingRaw) || 5));
                            const finalText = text || DEFAULT_TEXT_BY_STAR[ratingNum] || DEFAULT_TEXT_BY_STAR[5];
                            const statusType = classifyModerationStatus(approvedRaw);

                            if (name) {
                                recordRowModerationStatus(name, finalText, statusType);
                            }

                            // Chỉ những đánh giá có trạng thái "approved" mới được hiển thị công khai
                            if (statusType === "approved" && name) {
                                sheetApproved.push({
                                    name: name,
                                    rating: ratingNum,
                                    text: finalText,
                                    image: image,
                                    approved: true,
                                    status: "approved",
                                    createdAt: createdAt
                                });
                            }
                        }

                        if (sheetApproved.length > 0) csvLoadedReviewsOk = true;
                        mergeAndApplySheetApprovedReviews(sheetApproved);
                    }
                })
                .catch(function () {});
        }

        // Luồng 2 (Dự phòng khi CSV lỗi): Đọc qua Apps Script Web App
        const webhookUrl = (TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl || "").trim();
        if (webhookUrl) {
            const sep = webhookUrl.indexOf("?") === -1 ? "?" : "&";
            fetch(webhookUrl + sep + "_t=" + Date.now(), { cache: "no-store" })
                .then(function (res) {
                    return res.ok ? res.json() : null;
                })
                .then(function (data) {
                    if (csvLoadedReviewsOk) return;
                    if (data && data.ok && Array.isArray(data.reviews)) {
                        const valid = [];
                        data.reviews.forEach(function (item) {
                            if (!item || !item.name) return;
                            const nameStr = String(item.name || "").trim();
                            const tValRaw = String(item.text || "").trim();
                            // Chặn dòng bị lệch cột (VD: name="5", text="2026-11-26T...")
                            if (/^[1-5]$/.test(nameStr) || /^\d{4}-\d{2}-\d{2}T/.test(tValRaw)) return;
                            const rNum = Math.max(1, Math.min(5, Number(item.rating) || 5));
                            const tVal = tValRaw || DEFAULT_TEXT_BY_STAR[rNum] || DEFAULT_TEXT_BY_STAR[5];
                            const statusType = classifyModerationStatus(item.status !== undefined ? item.status : item.approved);

                            recordRowModerationStatus(nameStr, tVal, statusType);

                            if (statusType === "approved") {
                                valid.push({
                                    name: nameStr,
                                    rating: rNum,
                                    text: tVal,
                                    image: String(item.image || "").trim(),
                                    approved: true,
                                    status: "approved",
                                    createdAt: item.createdAt || item.created_at || ""
                                });
                            }
                        });
                        mergeAndApplySheetApprovedReviews(valid);
                    }
                })
                .catch(function () {});
        }
    }

    syncFeedbackImagesFromR2();
    syncCustomerFeedbackImagesFromR2();
    syncApprovedReviewsFromSheet();
    syncPendingLocalImagesToR2();
})();


/* =====================================================
   TSPORT WELCOME POPUP CONTROLLER
   - Hiển thị 1 lần mỗi khi mở web hoặc bấm F5 / tải lại trang.
===================================================== */
(function initTsportWelcomePopup() {
    const backdropEl = document.getElementById("tsportWelcomeModal");
    const closeXBtn = document.getElementById("tswCloseXBtn");
    const okBtn = document.getElementById("tswOkBtn");
    const zaloBtn = document.getElementById("tswZaloBtn");

    if (!backdropEl) return;

    let shownInCurrentLoad = false;

    // Xóa khóa cũ (nếu có) để mỗi lần F5 đều hiển thị lại 1 lần
    try {
        localStorage.removeItem("tsportWelcomeShown");
    } catch (_) {}

    function closeWelcomePopup() {
        backdropEl.classList.remove("is-open");
        backdropEl.setAttribute("aria-hidden", "true");
    }

    // Hiển thị mượt 1 lần sau khi trang vừa tải / F5
    setTimeout(function () {
        if (shownInCurrentLoad) return;
        shownInCurrentLoad = true;
        backdropEl.classList.add("is-open");
        backdropEl.setAttribute("aria-hidden", "false");
    }, 260);

    if (closeXBtn) {
        closeXBtn.addEventListener("click", closeWelcomePopup);
    }

    if (okBtn) {
        okBtn.addEventListener("click", closeWelcomePopup);
    }

    if (zaloBtn) {
        zaloBtn.addEventListener("click", closeWelcomePopup);
    }

    backdropEl.addEventListener("click", function (e) {
        if (e.target === backdropEl) {
            closeWelcomePopup();
        }
    });

    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && backdropEl.classList.contains("is-open")) {
            closeWelcomePopup();
        }
    });
})();

/* === TSPORT_UNSLOP_STOREFRONT_START === */
(function() {
    function syncDetailClass() {
        var d = document.getElementById("detail");
        if (!d) return;
        var open = d.style.display && d.style.display !== "none" && !d.classList.contains("hidden");
        document.body.classList.toggle("is-detail-open", !!open);
    }
    var obs = new MutationObserver(syncDetailClass);
    function attachDetailObs() {
        var d = document.getElementById("detail");
        if (d) {
            obs.observe(d, { attributes: true, attributeFilter: ["style", "class"] });
            syncDetailClass();
        }
    }
    if (document.readyState !== "loading") {
        attachDetailObs();
    } else {
        window.addEventListener("DOMContentLoaded", attachDetailObs);
    }
})();

window.renderTechSpecsSectionHTML = function(rawStyle, productName) {
    if (typeof detectProductAccessoryType === "function" && detectProductAccessoryType(rawStyle, productName)) {
        return "";
    }
    var specs = typeof parseProductTechSpecs === "function" ? parseProductTechSpecs(rawStyle) : { stiffness: "", balance: "", tension: "", playStyle: "", level: "", extra: [] };
    var kbMatch = typeof window.findLocalVotproMatch === "function" ? window.findLocalVotproMatch({ "Tên vợt": productName || "", "Lối đánh": rawStyle || "" }) : null;
    if (!kbMatch && !specs.stiffness && !specs.balance && !specs.tension && !specs.playStyle && !specs.level && (!specs.extra || !specs.extra.length)) {
        return "";
    }
    var metrics = typeof computeRacketVisualMetrics === "function" ? computeRacketVisualMetrics(specs) : { balanceLabel: "Cân bằng", balanceMm: 295, isEstimatedMm: true, balancePercent: 50, bars: [] };
    if (kbMatch) {
        var kbBalMap = { "head-heavy": "Nặng đầu", "slightly-head-heavy": "Hơi nặng đầu", "even": "Cân bằng", "head-light": "Nhẹ đầu" };
        if (metrics.isEstimatedMm && kbMatch.bp) {
            metrics.balanceMm = kbMatch.bp;
            metrics.balancePercent = Math.max(8, Math.min(92, Math.round(((kbMatch.bp - 280) / 30) * 100)));
            if (!specs.balance && kbMatch.bal && kbBalMap[kbMatch.bal]) metrics.balanceLabel = kbBalMap[kbMatch.bal];
        } else if (!specs.balance && kbMatch.bal && kbBalMap[kbMatch.bal]) {
            metrics.balanceLabel = kbBalMap[kbMatch.bal];
        }
        if (kbMatch.rt) {
            metrics.bars = [
                { label: "Lực đập", score: kbMatch.rt.pw || 6 },
                { label: "Tốc độ", score: kbMatch.rt.sp || 6 },
                { label: "Kiểm soát", score: kbMatch.rt.ct || 6 },
                { label: "Phòng thủ", score: kbMatch.rt.df || 6 },
                { label: "Dễ đánh", score: kbMatch.rt.fg || 6 }
            ];
        }
    }
    var balanceCleanLabel = String(metrics.balanceLabel || "Cân bằng").replace(/\s*\(?\d{3}\s*mm\)?/i, "").trim() || "Cân bằng";
    var mmSuffix = ", " + metrics.balanceMm + " mm";

    var rawTension = String(specs.tension || (kbMatch && kbMatch.ten ? kbMatch.ten + " lbs" : "")).trim();
    var lbsNum = 28;
    var tensionDisplay = rawTension || "28 lbs";
    if (rawTension) {
        var lbsMatch = rawTension.match(/(\d{2}(?:[.,]\d)?)\s*lbs/i);
        var kgMatch = rawTension.match(/(\d{2}(?:[.,]\d)?)\s*kg/i);
        if (lbsMatch) {
            lbsNum = parseFloat(lbsMatch[1].replace(",", "."));
            tensionDisplay = lbsNum + " lbs";
        } else if (kgMatch) {
            var kgNum = parseFloat(kgMatch[1].replace(",", "."));
            lbsNum = Math.round(kgNum * 2.20462);
            tensionDisplay = kgNum + " kg";
        }
    }
    var tensionPct = Math.max(25, Math.min(100, Math.round(((lbsNum - 18) / 16) * 100)));

    var barsHTML = (metrics.bars || []).map(function(bar, idx) {
        return '<div class="vp-bar-row">' +
            '<div class="vp-bar-label">' + escapeHTML(bar.label) + '</div>' +
            '<div class="vp-bar-track" aria-label="' + escapeHTML(bar.label) + ': ' + bar.score + '/10">' +
                '<div class="vp-bar-fill" style="width:' + (bar.score * 10) + '%; animation-delay:' + (idx * 55) + 'ms;"></div>' +
            '</div>' +
            '<div class="vp-bar-score">' + bar.score + '</div>' +
        '</div>';
    }).join("");

    barsHTML += '<div class="vp-bar-row">' +
        '<div class="vp-bar-label">Sức căng tối đa</div>' +
        '<div class="vp-bar-track" aria-label="Sức căng tối đa: ' + escapeHTML(tensionDisplay) + '">' +
            '<div class="vp-bar-fill is-tension" style="width:' + tensionPct + '%; animation-delay:280ms;"></div>' +
        '</div>' +
        '<div class="vp-bar-score">' + escapeHTML(tensionDisplay) + '</div>' +
    '</div>';

    return '<div class="tech-specs-section">' +
        '<div class="tech-specs-header">' +
            '<div class="tech-specs-title">Thông số kỹ thuật</div>' +
            '<span class="tech-specs-badge">thông số tham khảo</span>' +
        '</div>' +
        '<div class="vp-visual-panel">' +
            '<div class="vp-balance-block">' +
                '<div class="vp-balance-head">Điểm cân bằng: <strong>' + escapeHTML(balanceCleanLabel) + '</strong>' + escapeHTML(mmSuffix) + '</div>' +
                '<div class="vp-balance-track" aria-hidden="true">' +
                    '<span class="vp-balance-tick" style="left: 36%;"></span>' +
                    '<span class="vp-balance-tick" style="left: 50%;"></span>' +
                    '<span class="vp-balance-tick" style="left: 64%;"></span>' +
                    '<span class="vp-balance-dot" style="left: ' + metrics.balancePercent + '%;"></span>' +
                '</div>' +
                '<div class="vp-balance-labels"><span>Nhẹ đầu</span><span>Cân bằng</span><span>Nặng đầu</span></div>' +
            '</div>' +
            '<div class="vp-bars-list">' + barsHTML + '</div>' +
        '</div>' +
    '</div>';
};

(function buildStorefrontLayoutAndAI() {
    var THREE_WEB_SPECS = {"YN019": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN026": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá, Khá tốt", "src": "VợtPro.net"}, "YN051": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu (301 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN075": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Công thủ toàn diện, Kiểm soát | Trình độ chơi: Trung bình, Khá, Khá tốt", "src": "VợtPro.net"}, "YN098": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu (301 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN118": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN155": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Phản tạt, Kiểm soát | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN173": {"spec": "Độ cứng thân vợt: Siêu cứng | Điểm cân bằng: Nặng đầu (296 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "YN177": {"spec": "Độ cứng thân vợt: Siêu cứng | Điểm cân bằng: Nặng đầu (296 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "YN180": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá, Khá tốt", "src": "VợtPro.net"}, "YN181": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá, Khá tốt", "src": "VợtPro.net"}, "YN183": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Hơi nặng đầu (297 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Phản tạt, Kiểm soát | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN216": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "YN219": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN223": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Phản tạt, Kiểm soát | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "YN226": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Công thủ toàn diện, Kiểm soát | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN233": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN236": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá, Khá tốt", "src": "VợtPro.net"}, "YN241": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phòng thủ, Công thủ toàn diện, Phản tạt | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "YN243": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phòng thủ, Phản tạt | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN244": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN252": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN253": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN266": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN271": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN274": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phản tạt, Kiểm soát | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "YN275": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN279": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phòng thủ, Phản tạt | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN281": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN282": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (295 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN283": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (295 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN284": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (295 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN285": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (295 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN287": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN288": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN289": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "YN290": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN291": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phòng thủ, Phản tạt | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN294": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phản tạt | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN295": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Phòng thủ, Phản tạt | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN297": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN298": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN300": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN304": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN305": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN306": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "YN307": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (305 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "YN309": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "YN310": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Công thủ toàn diện, Kiểm soát | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN044": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN045": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 25 LBS (10.9 - 11.3 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Trung bình, khá", "src": "ShopVNB"}, "LN048": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, Phản tạt | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN091": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN125": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN160": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN165": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN191": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN205": {"spec": "Độ cứng thân vợt: Trung bình (hơi cứng) | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN207": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN214": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (298 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN219": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN221": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (296 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN231": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Hơi nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "LN234": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Hơi nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "LN245": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện, phản tạt – phòng thủ | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN248": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (hơi nặng đầu) (295 mm) | Sức căng tối đa: 31 LBS (13.6 - 14.1 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN253": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN254": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN255": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (hơi nặng đầu) (295 mm) | Sức căng tối đa: 31 LBS (13.6 - 14.1 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN256": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Cân bằng (294 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Phòng thủ, Phản tạt, Kiểm soát | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "LN257": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "LN259": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (288 mm) | Sức căng tối đa: 31 LBS (13.6 - 14.1 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN260": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện, phản tạt – phòng thủ | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN272": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (295 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Phản tạt, tốc độ, công thủ toàn diện | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN276": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 30 LBS (12.7 - 13.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN278": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (hơi nặng đầu) (295 mm) | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN281": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (hơi nặng đầu) (295 mm) | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện, phản tạt – phòng thủ | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN282": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nặng đầu (312 mm) | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN283": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 32 LBS (14.1 - 14.5 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN285": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "LN286": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (300 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "LN287": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện, phản tạt – phòng thủ | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN288": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (288 mm) | Sức căng tối đa: 31 LBS (13.6 - 14.1 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN289": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "LN294": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "LN296": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 29 LBS (12.7 - 13.2 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "LN297": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 29 LBS (13.2 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}, "LN299": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công, Phản tạt | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "LN300": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (302 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "LN301": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nhẹ đầu (285 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "LN303": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (305 mm) | Sức căng tối đa: 32 LBS (14.5 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "LN304": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Cân bằng | Sức căng tối đa: 28 LBS (12.2 - 12.7 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "VT002": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 32 LBS (14.1 - 14.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "VT003": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Cân bằng (295 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công, Phản tạt | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "VT005": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Cân bằng (295 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công, Phản tạt | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "VT022": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Khá, chuyên nghiệp", "src": "FBShop & ShopVNB"}, "VT028": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 32 LBS (14.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "VT032": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Khá, chuyên nghiệp", "src": "FBShop & ShopVNB"}, "VT033": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Khá, chuyên nghiệp", "src": "FBShop & ShopVNB"}, "VT037": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 32 LBS (14.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "VT042": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "VT049": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (297 mm) | Sức căng tối đa: 35 LBS (15.9 - 16.3 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, trung bình", "src": "FBShop & ShopVNB"}, "VT052": {"spec": "Độ cứng thân vợt: Siêu cứng | Điểm cân bằng: Hơi nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Tấn công, Phản tạt | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "VT054": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Khá, chuyên nghiệp", "src": "FBShop & ShopVNB"}, "VT057": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Cân bằng (295 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công, Phản tạt | Trình độ chơi: Khá, Khá tốt", "src": "VợtPro.net"}, "VT070": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "VT075": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 32 LBS (14.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "VT076": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 32 LBS (14.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "VT077": {"spec": "Độ cứng thân vợt: Dẻo | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 32 LBS (14.5 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, Trung bình", "src": "VợtPro.net"}, "VT081": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 32 LBS (14.1 - 14.5 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "VT084": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "VT085": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 32 LBS (14.1 - 14.5 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "VT087": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện, Phản tạt | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "VT088": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng (hơi nặng đầu) (293 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "VT089": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng (hơi nặng đầu) (293 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "VT090": {"spec": "Độ cứng thân vợt: Trung bình (hơi dẻo) | Điểm cân bằng: Cân bằng (hơi nặng đầu) (293 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Phản tạt, phòng thủ | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "K010": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 28 LBS (12.1 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K011": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Cân bằng | Sức căng tối đa: 28 LBS (12.1 - 12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình", "src": "ShopVNB"}, "K016": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (hơi nặng đầu) (295 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "K029": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Khá, chuyên nghiệp", "src": "FBShop & ShopVNB"}, "K036": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nhẹ đầu | Sức căng tối đa: 27 LBS (12.2 kg) | Lối chơi phù hợp: Phòng thủ, Phản tạt | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K058": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "VợtPro.net"}, "K061": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K067": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K091": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K099": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu (300 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, thiên công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K100": {"spec": "Độ cứng thân vợt: Cứng | Điểm cân bằng: Nặng đầu (300 mm) | Sức căng tối đa: 30 LBS (13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện, thiên công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K101": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (hơi nặng đầu) (293 mm) | Sức căng tối đa: 35 LBS (15.4 - 15.9 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "K103": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K104": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K111": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K117": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 29 LBS (12.7 - 13.2 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K118": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 29 LBS (12.7 - 13.2 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K119": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 29 LBS (12.7 - 13.2 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K120": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 29 LBS (12.7 - 13.2 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K121": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop"}, "K130": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (296 mm) | Sức căng tối đa: 30 LBS (13.2 - 13.6 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Mới chơi, phong trào", "src": "FBShop & ShopVNB"}, "K155": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K161": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "K162": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 31 LBS (13.6 - 14.1 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình", "src": "ShopVNB"}, "K171": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (295 mm) | Sức căng tối đa: 35 LBS (15.9 kg) | Lối chơi phù hợp: Tấn công, Công thủ toàn diện | Trình độ chơi: Trung bình, Khá", "src": "VợtPro.net"}, "K172": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu | Sức căng tối đa: 26 LBS (11.3 - 11.8 kg) | Lối chơi phù hợp: Tấn công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "K174": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Hơi nặng đầu (296 mm) | Sức căng tối đa: 36 LBS (15.9 - 16.3 kg) | Lối chơi phù hợp: Công thủ toàn diện, toàn diện – thiên công | Trình độ chơi: Trung bình", "src": "FBShop & ShopVNB"}, "K175": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nhẹ đầu (280 mm) | Sức căng tối đa: 35 LBS (15.4 - 15.9 kg) | Lối chơi phù hợp: Công thủ toàn diện, phản tạt – phòng thủ | Trình độ chơi: Trung bình, khá", "src": "FBShop & ShopVNB"}, "K176": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Nặng đầu (309 mm) | Sức căng tối đa: 22 LBS (9.5 - 10.0 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Trung bình", "src": "FBShop"}, "K177": {"spec": "Độ cứng thân vợt: Trung bình | Điểm cân bằng: Cân bằng (290 mm) | Sức căng tối đa: 28 LBS (12.7 kg) | Lối chơi phù hợp: Công thủ toàn diện | Trình độ chơi: Mới chơi", "src": "VợtPro.net"}};

    if (window.VOTPRO_KB && Array.isArray(window.VOTPRO_KB.rackets) && !window.VOTPRO_KB._tsportVnbSynced) {
        window.VOTPRO_KB._tsportVnbSynced = true;
        window.VOTPRO_KB.rackets.unshift(
            { id: "vnb-aeronaut-6000s", b: "Li-Ning", m: "Aeronaut 6000 Speed", bp: 295, bal: "even", st: "medium", ten: 30, ps: ["speed", "all-round"], lv: ["intermediate", "advanced"], rt: { pw: 7, sp: 8, ct: 8, df: 8, fg: 7 } },
            { id: "vnb-aeronaut-6000p", b: "Li-Ning", m: "Aeronaut 6000 Power", bp: 295, bal: "slightly-head-heavy", st: "medium", ten: 30, ps: ["attack"], lv: ["intermediate", "advanced"], rt: { pw: 8, sp: 6, ct: 7, df: 6, fg: 7 } },
            { id: "vnb-tk-220h", b: "Victor", m: "Thruster K 220H", bp: 297, bal: "head-heavy", st: "medium", ten: 35, ps: ["attack"], lv: ["beginner", "intermediate"], rt: { pw: 8, sp: 6, ct: 7, df: 6, fg: 7 } },
            { id: "vnb-ax99-play-g3", b: "Yonex", m: "Astrox 99 Play Gen 3", bp: 300, bal: "head-heavy", st: "medium", ten: 28, ps: ["attack"], lv: ["beginner", "intermediate"], rt: { pw: 8, sp: 6, ct: 7, df: 6, fg: 8 } },
            { id: "vnb-ax99-tour-g3", b: "Yonex", m: "Astrox 99 Tour Gen 3", bp: 312, bal: "head-heavy", st: "stiff", ten: 29, ps: ["attack"], lv: ["intermediate", "advanced"], rt: { pw: 9, sp: 6, ct: 8, df: 5, fg: 5 } },
            { id: "vnb-axforce-bigbang", b: "Li-Ning", m: "Axforce BigBang", bp: 308, bal: "head-heavy", st: "flexible", ten: 27, ps: ["all-round", "attack"], lv: ["beginner", "intermediate"], rt: { pw: 7, sp: 7, ct: 7, df: 7, fg: 9 } },
            { id: "vnb-vs-7300", b: "VS", m: "VS Blade 7300", bp: 296, bal: "slightly-head-heavy", st: "medium", ten: 30, ps: ["attack"], lv: ["beginner", "intermediate"], rt: { pw: 8, sp: 7, ct: 7, df: 6, fg: 8 } },
            { id: "vnb-3rd-thunderbolt", b: "The 3rd Game", m: "Thunderbolt", bp: 300, bal: "head-heavy", st: "stiff", ten: 30, ps: ["attack", "all-round"], lv: ["intermediate", "advanced"], rt: { pw: 9, sp: 6, ct: 8, df: 6, fg: 5 } }
        );
    }

    function findLocalVotproMatch(p) {
        if (!p || !window.VOTPRO_KB || !Array.isArray(window.VOTPRO_KB.rackets)) return null;
        var normBrand = function(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
        var rawBrand = String(p["Hãng"] || "").toLowerCase().trim();
        var bNorm = normBrand(rawBrand);
        var isAnyBrand = !rawBrand || rawBrand === "khác" || rawBrand === "khac" || !bNorm;

        var rawName = String(p["Tên vợt"] || "").toLowerCase()
            .replace(/\b(vỡ sơn|xước dăm|xước|nguyên seal|likenew|lướt|thường|full\s*box|nội địa|chính hãng|trắng|đen|đỏ|xanh|vàng|tím|hồng|hàn)\b/gi, " ")
            .replace(/\bhbt\s*(\d+)?/g, "halbertec $1")
            .replace(/\baxf\s*(\d+)?/g, "axforce $1")
            .replace(/\bax(\d+|cannon|bigbang|jr|warrior)/g, "axforce $1")
            .replace(/\bax\b/g, "axforce")
            .replace(/\bbld\s*(\d+|sonar|assassin|spiral)?/g, "bladex $1")
            .replace(/\bblx\b/g, "bladex")
            .replace(/\bclb\s*(\d+)?/g, "3d calibar $1")
            .replace(/\b6000\s*s\b/g, "aeronaut 6000 speed")
            .replace(/\b6000\s*p\b/g, "aeronaut 6000 power")
            .replace(/\bk220h\b/g, "thruster k 220h")
            .replace(/\bvs\s*7300\b/g, "vs blade 7300")
            .replace(/\btec\s*(\d+[a-z]*)?/g, "tectonic $1")
            .replace(/\bwin\s*(\d+)/g, "windstorm $1")
            .replace(/\barsp\b/g, "auraspeed")
            .replace(/\bmetalic\b|\bmtl\b/g, "metallic")
            .replace(/\bwowen\b/g, "woven")
            .replace(/\beighty8\b/g, "eighty 8")
            .replace(/\bgen\s*3\b|\bgen3\b/g, "3rd gen")
            .replace(/\bgen\s*2\b|\bgen2\b/g, "2nd gen")
            .replace(/\bpro21\b/g, "pro 2021")
            .replace(/\b21\b/g, "2021")
            .replace(/\b24\b/g, "2024")
            .replace(/(\d+)(play|tour|game|pro)\b/g, "$1 $2")
            .replace(/\b(2u|3u|4u|5u|3u5|4u5|4u6|5u5|jp|sp|tw|cn|kr|new|lmt|krn|lky|qc|bản)\b/g, " ")
            .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF\s-]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        if (!rawName) return null;
        var allToks = rawName.split(" ").filter(Boolean);
        var toks = allToks.filter(function(t) { return t.length >= 2 || /^\d$/.test(t) || (allToks.length >= 2 && /^[a-z]$/.test(t)); });
        var brandTokSet = { yonex: 1, lining: 1, "li-ning": 1, victor: 1, mizuno: 1, felet: 1, vs: 1, kumpoo: 1, kawasaki: 1, apacs: 1, proace: 1, kamito: 1, bubadu: 1, flypower: 1 };
        var modelToks = toks.filter(function(t) { return !brandTokSet[t]; });
        if (!modelToks.length) return null;

        var best = null, bestScore = -1;
        var rList = window.VOTPRO_KB.rackets;
        for (var i = 0; i < rList.length; i++) {
            var r = rList[i];
            var rbNorm = normBrand(r.b);
            if (!isAnyBrand && rbNorm.indexOf(bNorm) === -1 && bNorm.indexOf(rbNorm) === -1) continue;

            var rm = String(r.m || "").toLowerCase();
            var hay = (String(r.b || "") + " " + rm + " " + (r.y || "") + " " + String(r.id || "").replace(/-/g, " "))
                .toLowerCase()
                .replace(/\s+/g, " ");
            var hayWords = hay.split(/[^a-z0-9]+/);

            var matched = 0, sc = 0;
            for (var t = 0; t < toks.length; t++) {
                var tok = toks[t];
                if (hayWords.indexOf(tok) !== -1) {
                    matched++;
                    sc += 15;
                } else if (hay.indexOf(tok) !== -1) {
                    matched++;
                    sc += 10;
                }
            }
            if (matched < toks.length) continue;

            if (rm === rawName) sc += 100;
            if (r.rt) sc += 5;
            var rmWords = rm.split(/[^a-z0-9]+/).filter(Boolean).length;
            sc -= Math.max(0, rmWords - toks.length) * 2;

            if (sc > bestScore) {
                bestScore = sc;
                best = r;
            }
        }
        return best;
    }

    function enrichProductWith3Web(p) {
        if (!p) return p;
        // Ưu tiên #1: Lấy từ kho dữ liệu votpro_data đã lưu về máy (window.VOTPRO_KB)
        var kbHit = findLocalVotproMatch(p);
        if (kbHit && kbHit.rt) {
            p._kbRatings = kbHit.rt;
        }
        // Ưu tiên #2: Đối chiếu bảng 4 web (VợtPro.net, ShopVNB, FBShop, Đức An Sport) - tuyệt đối không bịa
        var code = String(p["Mã"] || "").trim().toUpperCase();
        var hit = code ? THREE_WEB_SPECS[code] : null;
        if (hit && hit.spec) {
            p["Lối đánh"] = hit.spec;
            p._specSource3Web = hit.src;
        }
        return p;
    }

    function enrichAllProductsWith3Web() {
        if (typeof products === "undefined" || !Array.isArray(products) || !products.length) return false;
        for (var i = 0; i < products.length; i++) enrichProductWith3Web(products[i]);
        return true;
    }

    window.enrichProductWith3Web = enrichProductWith3Web;
    window.findLocalVotproMatch = findLocalVotproMatch;
    window.enrichAllProductsWith3Web = enrichAllProductsWith3Web;

    function parseSpecFields(specText) {
        var out = {};
        String(specText || "").split("|").forEach(function(part) {
            var idx = part.indexOf(":");
            if (idx === -1) return;
            var k = part.slice(0, idx).trim();
            var v = part.slice(idx + 1).trim();
            if (k && v) out[k] = v;
        });
        return out;
    }

    function getVerifiedSpecInfo(p) {
        if (!p) return { specText: "", fields: {}, source: "", verified3Web: false };
        var code = String(p["Mã"] || "").trim().toUpperCase();
        var hit = code ? THREE_WEB_SPECS[code] : null;
        if (hit && hit.spec) {
            return {
                specText: hit.spec,
                fields: parseSpecFields(hit.spec),
                source: hit.src,
                verified3Web: true
            };
        }
        var raw = String(p["Lối đánh"] || "").trim();
        var parsed = parseSpecFields(raw);
        var hasStructured = Object.keys(parsed).length > 0;
        return {
            specText: raw,
            fields: parsed,
            source: hasStructured ? "Dữ liệu Sheet TSPORT" : "Chưa có dữ liệu đối chiếu 3 web",
            verified3Web: false
        };
    }

    function buildFactualSpecHtml(p) {
        var info = getVerifiedSpecInfo(p);
        var f = info.fields;
        var rows = [
            ["Độ cứng thân vợt", f["Độ cứng thân vợt"] || "Chưa có dữ liệu từ 3 web"],
            ["Điểm cân bằng", f["Điểm cân bằng"] || "Chưa có dữ liệu từ 3 web"],
            ["Sức căng tối đa", f["Sức căng tối đa"] || "Chưa có dữ liệu từ 3 web"],
            ["Lối chơi phù hợp", f["Lối chơi phù hợp"] || "Chưa có dữ liệu từ 3 web"],
            ["Trình độ chơi", f["Trình độ chơi"] || "Chưa có dữ liệu từ 3 web"]
        ];
        var html = '<div class="u-ai-spec-box">' +
            rows.map(function(r) {
                return '<div class="u-ai-spec-row"><span class="u-ai-spec-k">' + escapeHTML(r[0]) + '</span><span class="u-ai-spec-v">' + escapeHTML(r[1]) + '</span></div>';
            }).join("") +
            '<div style="margin-top:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">' +
                '<span class="u-ai-src-badge">Nguồn: Kho data</span>' +
            '</div>' +
        '</div>';
        return html;
    }

    window.addEventListener("DOMContentLoaded", function() {
        if (!enrichAllProductsWith3Web()) {
            var enrichTimer = setInterval(function() {
                if (enrichAllProductsWith3Web()) clearInterval(enrichTimer);
            }, 300);
        }
        var header = document.querySelector("header");
        if (header) {
            var logo = header.querySelector(".logo");
            if (logo && !header.querySelector(".u-nav-left")) {
                var left = document.createElement("div");
                left.className = "u-nav-left";
                logo.parentNode.insertBefore(left, logo);
                left.appendChild(logo);
                var tag = document.createElement("span");
                tag.className = "u-nav-tag";
                tag.textContent = "Cầu Lông Cũ";
                left.appendChild(tag);
            }

            if (!header.querySelector(".u-nav-actions")) {
                var actions = document.createElement("div");
                actions.className = "u-nav-actions";
                actions.innerHTML =
                    '<button type="button" class="u-nav-btn ts-cart-nav-btn" id="tsNavCartBtn" title="Giỏ hàng">🛒 <span class="ts-cart-badge" id="tsCartCount">0</span></button>' +
                    '<button type="button" class="u-nav-btn ts-orders-nav-btn" id="tsNavOrdersBtn" title="Lịch sử đơn hàng">📦 <span class="ts-nav-lbl">Đơn hàng</span></button>' +
                    '<div class="ts-more-wrap">' +
                        '<button type="button" class="u-nav-btn ts-more-btn" id="tsNavMoreBtn" aria-expanded="false" aria-haspopup="true"><span class="ts-more-desk">⋯ Thêm</span><span class="ts-more-mob">☰ Menu</span></button>' +
                    '</div>';
                header.appendChild(actions);
                if (!document.getElementById("tsNavMoreMenu")) {
                    document.body.insertAdjacentHTML("beforeend",
                        '<div class="ts-more-menu" id="tsNavMoreMenu" role="menu">' +
                            '<button type="button" class="ts-more-item" id="tsOpenReward22hBtn">🎁 Quỹ thưởng 22h</button>' +
                            '<button type="button" class="ts-more-item" id="tsOpenNewsBtn">📢 Thông báo &amp; Tin tức</button>' +
                            '<button type="button" class="ts-more-item" id="uNavReviewsBtn">⭐ Đánh giá</button>' +
                            '<button type="button" class="ts-more-item" id="tsOpenDarkPaletteBtn">🎨 Đổi màu nền</button>' +
                            '<button type="button" class="ts-more-item ts-more-theme" id="tsMenuThemeBtn">🌓 Chế độ Sáng / Tối</button>' +
                            '<a class="ts-more-item" href="https://zalo.me/0395364443" target="_blank" rel="noopener noreferrer">💬 Zalo hỗ trợ</a>' +
                            '<a class="ts-more-item" href="https://www.tiktok.com/@tsport2.vt.chnh.hn" target="_blank" rel="noopener noreferrer">🎵 TikTok hỗ trợ</a>' +
                        '</div>'
                    );
                }
                var themeBtn = document.getElementById("themeToggleBtn");
                if (themeBtn) {
                    themeBtn.classList.add("u-nav-theme-btn");
                    actions.appendChild(themeBtn);
                }
                var moreBtn = document.getElementById("tsNavMoreBtn");
                var moreMenu = document.getElementById("tsNavMoreMenu");
                if (moreBtn && moreMenu) {
                    var toggleMoreMenu = function(ev) {
                        ev.preventDefault();
                        ev.stopPropagation();
                        var willOpen = !moreMenu.classList.contains("is-open");
                        if (willOpen) {
                            var r = moreBtn.getBoundingClientRect();
                            moreMenu.style.top = Math.round(r.bottom + 8) + "px";
                            moreMenu.style.right = Math.max(10, Math.round(window.innerWidth - r.right)) + "px";
                        }
                        moreMenu.classList.toggle("is-open", willOpen);
                        moreBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
                    };
                    moreBtn.addEventListener("click", toggleMoreMenu);
                    document.addEventListener("click", function(ev) {
                        if (!ev.target.closest("#tsNavMoreBtn") && !ev.target.closest("#tsNavMoreMenu")) {
                            moreMenu.classList.remove("is-open");
                            moreBtn.setAttribute("aria-expanded", "false");
                        }
                    });
                    moreMenu.addEventListener("click", function(ev) {
                        if (ev.target.closest(".ts-more-item")) {
                            moreMenu.classList.remove("is-open");
                            moreBtn.setAttribute("aria-expanded", "false");
                        }
                    });
                }
                document.getElementById("uNavReviewsBtn").onclick = function() {
                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("reviews");
                    var openAll = document.getElementById("tsrOpenAllBtn");
                    if (openAll) openAll.click();
                };
                var menuThemeBtn = document.getElementById("tsMenuThemeBtn");
                if (menuThemeBtn) {
                    menuThemeBtn.onclick = function() {
                        var tb = document.getElementById("themeToggleBtn");
                        if (tb) tb.click();
                    };
                }

                // 4 Calm Light + Dark Theme Pairs
                var PALETTES = [
                    { id: "classic", name: "1. Than Chì & Giấy Trắng", light: "#f4f4f5", dark: "#161618" },
                    { id: "rose", name: "2. Hồng Phấn Loang Nhạt & Đêm Mận", light: "#fdf2f6", dark: "#161216" },
                    { id: "sky", name: "3. Trắng Băng Loang Nhạt & Đêm Biển", light: "#f2f8ff", dark: "#121823" },
                    { id: "sand", name: "4. Trắng Ngân Hà & Đen Vũ Trụ 3D", light: "#f4f6fb", dark: "#05060b" }
                ];
                var applyPalette = function(palId) {
                    var chosen = palId || "classic";
                    if (chosen === "classic") {
                        document.documentElement.removeAttribute("data-palette");
                    } else {
                        document.documentElement.setAttribute("data-palette", chosen);
                    }
                    try { localStorage.setItem("tsport_palette", chosen); } catch (_) {}
                    document.querySelectorAll("#tsDarkStyleGrid .ts-theme-opt").forEach(function(btn) {
                        btn.classList.toggle("is-active", btn.getAttribute("data-style-id") === chosen);
                    });
                };
                try {
                    var savedPal = localStorage.getItem("tsport_palette");
                    if (savedPal) applyPalette(savedPal);
                } catch (_) {}

                var newsBtn = document.getElementById("tsOpenNewsBtn");
                if (newsBtn) {
                    var defaultNews = [
                        { date: "Mỗi tuần", tag: "Sự kiện", title: "Lịch Săn Mã Thứ 5 & Quỹ Thưởng 22h Chủ Nhật", body: "Thứ 5 hàng tuần xem hết video TikTok TSPORT để nhận mã giảm giá. Chủ Nhật đúng 22:00 mở Quỹ Thưởng trên web (hiệu lực 48h)." },
                        { date: "Cập nhật", tag: "Vận chuyển", title: "Gom giỏ nhiều cây — Cọc ship vẫn chỉ 35.000đ", body: "Bạn có thể thêm 2–3 cây vào giỏ hàng thanh toán chung 1 đơn, cọc ship vẫn chỉ 35k và tự theo dõi mã vận đơn SPX trong mục Đơn hàng." },
                        { date: "Cam kết", tag: "Uy tín", title: "Ảnh chụp thật 100% — Kiểm tra hàng trước khi nhận", body: "Toàn bộ vợt tại TSPORT đều chụp ảnh thật từng vết xước, bao test & kiểm tra hàng trước khi thanh toán COD phần còn lại." }
                    ];
                    var renderNewsItems = function(items) {
                        var listEl = document.getElementById("tsNewsListBody");
                        if (!listEl) return;
                        var esc = typeof escapeHTML === "function" ? escapeHTML : function(x) { return String(x || "").replace(/</g, "&lt;"); };
                        var arr = (Array.isArray(items) && items.length) ? items : defaultNews;
                        listEl.innerHTML = arr.map(function(n) {
                            return '<div class="ts-news-card">' +
                                '<div class="ts-news-head">' +
                                    '<span class="ts-news-tag">' + esc(n.tag || "Thông báo") + '</span>' +
                                    (n.date ? '<span class="ts-news-date">' + esc(n.date) + '</span>' : '') +
                                '</div>' +
                                '<div class="ts-news-title">' + esc(n.title || "") + '</div>' +
                                '<div class="ts-news-body">' + esc(n.body || "") + '</div>' +
                            '</div>';
                        }).join("");
                    };
                    newsBtn.onclick = async function() {
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("news");
                        var bd = document.getElementById("tsNewsBackdrop");
                        if (!bd) {
                            document.body.insertAdjacentHTML("beforeend",
                                '<div id="tsNewsBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Thông báo và Tin tức TSPORT">' +
                                    '<div class="u-ai-dialog" style="max-width:560px;">' +
                                        '<div class="u-ai-head">' +
                                            '<div class="u-ai-title">📢 Thông báo &amp; Tin tức TSPORT</div>' +
                                            '<button type="button" class="u-ai-close" id="tsNewsCloseBtn" aria-label="Đóng">✕</button>' +
                                        '</div>' +
                                        '<div class="u-ai-body">' +
                                            '<div id="tsNewsListBody" class="ts-news-list"></div>' +
                                        '</div>' +
                                    '</div>' +
                                '</div>'
                            );
                            bd = document.getElementById("tsNewsBackdrop");
                            document.getElementById("tsNewsCloseBtn").onclick = function() {
                                bd.classList.remove("is-open");
                                if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                            };
                            bd.addEventListener("click", function(ev) {
                                if (ev.target === bd) {
                                    bd.classList.remove("is-open");
                                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                                }
                            });
                        }
                        renderNewsItems(defaultNews);
                        bd.classList.add("is-open");
                        try {
                            var baseUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl) ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim() : "";
                            if (baseUrl) {
                                var r = await fetch(baseUrl + "?action=news&_t=" + Date.now());
                                var d = await r.json();
                                if (d && d.ok && Array.isArray(d.items) && d.items.length) renderNewsItems(d.items);
                            }
                        } catch (_) {}
                    };
                }

                var reward22hBtn = document.getElementById("tsOpenReward22hBtn");
                if (reward22hBtn) {
                    var renderReward22hContent = async function() {
                        var fundEl = document.getElementById("tsR22hFundBox");
                        var logEl = document.getElementById("tsR22hUsedLog");
                        if (!fundEl || !logEl) return;
                        var esc = typeof escapeHTML === "function" ? escapeHTML : function(x) { return String(x || "").replace(/</g, "&lt;"); };
                        try {
                            var baseUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl) ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim() : "";
                            var r = await fetch(baseUrl + "?action=reward_22h&_t=" + Date.now());
                            var d = await r.json();
                            if (!d || !d.ok) throw new Error("err");

                            if (d.isLive && Array.isArray(d.vouchers) && d.vouchers.length) {
                                fundEl.innerHTML = d.vouchers.map(function(v) {
                                    var isOut = v.remaining <= 0;
                                    var tgt = v.targetCode ? (' · Áp dụng: #' + esc(v.targetCode)) : ' · Mọi vợt';
                                    return '<div class="ts-r22-vrow' + (isOut ? ' is-out' : '') + '">' +
                                        '<div>' +
                                            '<div class="ts-r22-vcode">🎟️ ' + esc(v.code) + ' <span class="ts-r22-vdisc">-' + v.discountK + 'k</span></div>' +
                                            '<div class="ts-r22-vmeta">Còn <strong>' + v.remaining + '/' + v.maxUses + '</strong> lượt' + tgt + '</div>' +
                                        '</div>' +
                                        (isOut
                                            ? '<span class="ts-r22-out-tag">Đã hết lượt</span>'
                                            : '<button type="button" class="ts-r22-claim-btn" data-claim-v="' + esc(v.code) + '" data-claim-k="' + v.discountK + '" data-claim-t="' + esc(v.targetCode || "") + '">Áp dụng</button>') +
                                    '</div>';
                                }).join("");
                            } else {
                                if (window._tsR22hTimer) clearInterval(window._tsR22hTimer);
                                if (Number(d.totalFundCount || 0) <= 0) {
                                    fundEl.innerHTML = '<div class="ts-r22-wait">' +
                                        '<div>📢 <strong>Sự kiện sắp diễn ra trong thời gian tới</strong></div>' +
                                        '<div class="ts-r22-wait-sub">Theo dõi thông báo hoặc quay lại khi sự kiện chính thức mở nhé!</div>' +
                                    '</div>';
                                } else {
                                    var targetMs = Number(d.nextOpenMs || 0);
                                    if (!targetMs || targetMs <= Date.now()) {
                                        var nowD = new Date();
                                        var sunDiff = (7 - nowD.getDay()) % 7;
                                        var targetD = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate() + sunDiff, 22, 0, 0, 0);
                                        if (targetD.getTime() <= nowD.getTime()) targetD.setDate(targetD.getDate() + 7);
                                        targetMs = targetD.getTime();
                                    }
                                    var updateCd = function() {
                                        var cdEl = document.getElementById("tsR22hCountdown");
                                        if (!cdEl) return;
                                        var diff = Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
                                        var days = Math.floor(diff / 86400);
                                        var hrs = String(Math.floor((diff % 86400) / 3600)).padStart(2, "0");
                                        var mins = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
                                        var secs = String(diff % 60).padStart(2, "0");
                                        cdEl.textContent = (days > 0 ? (days + " ngày ") : "") + hrs + ":" + mins + ":" + secs;
                                    };
                                    var infoTxt = 'Sắp dành tặng <strong>' + d.totalFundCount + ' voucher</strong> vào lúc 22:00 Chủ Nhật';
                                    fundEl.innerHTML = '<div class="ts-r22-wait">' +
                                        '<div>⏳ Còn <strong id="tsR22hCountdown">--:--:--</strong> nữa mở Quỹ</div>' +
                                        '<div class="ts-r22-wait-sub">' + infoTxt + '</div>' +
                                    '</div>';
                                    updateCd();
                                    window._tsR22hTimer = setInterval(updateCd, 1000);
                                }
                            }

                            if (Array.isArray(d.usedLog) && d.usedLog.length) {
                                logEl.innerHTML = d.usedLog.map(function(it) {
                                    var stCls = it.status === "CONFIRMED" ? "is-ok" : "is-pending";
                                    var stTxt = it.status === "CONFIRMED" ? "✅ Đã mua/cọc" : "⏳ Đang giữ";
                                    return '<div class="ts-r22-log-row">' +
                                        '<span>🎟️ <strong>' + esc(it.voucher) + '</strong> (' + esc(it.discountText) + ') · Vợt <strong>#' + esc(it.racketCode) + '</strong> · SĐT <strong>' + esc(it.phoneLast3) + '</strong></span>' +
                                        '<span class="ts-ord-badge ' + stCls + '">' + stTxt + '</span>' +
                                    '</div>';
                                }).join("");
                            } else {
                                logEl.innerHTML = '<div class="ts-ord-empty">Chưa có lượt sử dụng voucher nào được ghi nhận.</div>';
                            }
                        } catch (_) {
                            fundEl.innerHTML = '<div class="ts-ord-empty">Không tải được dữ liệu Quỹ 22h lúc này.</div>';
                            logEl.innerHTML = '';
                        }
                    };
                    reward22hBtn.onclick = function() {
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("reward22h");
                        var bd = document.getElementById("tsReward22hBackdrop");
                        if (!bd) {
                            document.body.insertAdjacentHTML("beforeend",
                                '<div id="tsReward22hBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Quỹ thưởng 22h và Săn mã Thứ 5">' +
                                    '<div class="u-ai-dialog ts-r22-dialog">' +
                                        '<div class="u-ai-head">' +
                                            '<div class="u-ai-title">🎁 Quỹ Thưởng 22h &amp; Săn Mã Thứ 5</div>' +
                                            '<button type="button" class="u-ai-close" id="tsReward22hCloseBtn" aria-label="Đóng">✕</button>' +
                                        '</div>' +
                                        '<div class="u-ai-body ts-blind-body" style="padding:18px 20px;font-size:14px;">' +
                                            '<div class="ts-blind-steps">' +
                                                '<div class="ts-blind-step"><strong>📅 Săn mã Thứ 5 (Video TikTok):</strong> Thứ 5 hàng tuần, shop dành tặng mã giảm giá ở cuối video TikTok. <strong>Lưu ý:</strong> Mã hết hạn sau <strong>48h</strong> kể từ lúc công bố.</div>' +
                                                '<div class="ts-blind-step"><strong>⏰ Quỹ Chủ Nhật 22h (Trên Web):</strong> Trích lợi nhuận mỗi đơn để dành tặng 2–4 voucher công khai đúng 22h Chủ Nhật (mã cũng có hiệu lực trong <strong>48h</strong>).</div>' +
                                            '</div>' +
                                            '<div class="ts-ord-sec-title" style="margin-top:6px;">🎟️ Quỹ Voucher Chủ Nhật 22h</div>' +
                                            '<div id="tsR22hFundBox" class="ts-r22-box">Đang tải quỹ...</div>' +
                                            '<div class="ts-ord-sec-title" style="margin-top:10px;">📜 Các voucher đã dùng + Mã vợt đã mua (Minh bạch)</div>' +
                                            '<div id="tsR22hUsedLog" class="ts-r22-log-list">Đang tải lịch sử...</div>' +
                                            '<a href="https://www.tiktok.com/@tsport2.vt.chnh.hn" target="_blank" rel="noopener noreferrer" class="u-nav-btn ts-blind-tt-btn" style="margin-top:10px;">🎵 Mở kênh TikTok TSPORT xem video Thứ 5</a>' +
                                            '<button type="button" id="tsReward22hEnterBtn" class="u-ai-submit" style="margin-top:6px;">🎁 Nhập mã săn được từ Video TikTok</button>' +
                                        '</div>' +
                                    '</div>' +
                                '</div>'
                            );
                            bd = document.getElementById("tsReward22hBackdrop");
                            document.getElementById("tsReward22hCloseBtn").onclick = function() {
                                bd.classList.remove("is-open");
                                if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                            };
                            bd.addEventListener("click", function(ev) {
                                if (ev.target === bd) {
                                    bd.classList.remove("is-open");
                                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                                }
                            });
                            document.getElementById("tsR22hFundBox").addEventListener("click", function(ev) {
                                var btn = ev.target.closest(".ts-r22-claim-btn[data-claim-v]");
                                if (!btn) return;
                                var vc = btn.getAttribute("data-claim-v");
                                var vk = Number(btn.getAttribute("data-claim-k") || 0);
                                var vt = btn.getAttribute("data-claim-t") || "";
                                try {
                                    sessionStorage.setItem("tsport_pending_voucher", vc);
                                    sessionStorage.setItem("tsport_pending_voucher_info", JSON.stringify({ code: vc, discountK: vk, allowedCodes: vt }));
                                } catch (_) {}
                                if (typeof window.refreshDetailVoucherPrice === "function") window.refreshDetailVoucherPrice();
                                btn.textContent = "✓ Đã lưu mã";
                                btn.disabled = true;
                                if (typeof showCopyToast === "function") showCopyToast("🎁 Đã lưu mã " + vc + " (-" + vk + "k)! Chọn vợt và bấm Thanh toán ngay!");
                            });
                            document.getElementById("tsReward22hEnterBtn").onclick = function() {
                                bd.classList.remove("is-open");
                                if (typeof window.openBlindBagModal === "function") {
                                    var curCode = (window._currentDetailProduct && window._currentDetailProduct["Mã"]) ? String(window._currentDetailProduct["Mã"]).trim() : "";
                                    window.openBlindBagModal(curCode);
                                }
                            };
                        }
                        bd.classList.add("is-open");
                        renderReward22hContent();
                    };
                }

                var darkPalBtn = document.getElementById("tsOpenDarkPaletteBtn");
                if (darkPalBtn) {
                    darkPalBtn.onclick = function() {
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("darkPalette");
                        var bd = document.getElementById("tsDarkPaletteBackdrop");
                        if (!bd) {
                            var gridHtml = PALETTES.map(function(s) {
                                return '<button type="button" class="ts-theme-opt" data-style-id="' + s.id + '">' +
                                    '<span class="ts-theme-swatch" style="background:linear-gradient(135deg, ' + s.light + ' 50%, ' + s.dark + ' 50%);"></span>' +
                                    '<span class="ts-theme-lbl">' + s.name + '</span>' +
                                    '<span class="ts-theme-check" aria-hidden="true">✓</span>' +
                                '</button>';
                            }).join("");
                            document.body.insertAdjacentHTML("beforeend",
                                '<div id="tsDarkPaletteBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Chọn cặp màu Sáng Tối">' +
                                    '<div class="u-ai-dialog" style="max-width:460px;">' +
                                        '<div class="u-ai-head">' +
                                            '<div class="u-ai-title">🎨 Chọn cặp màu Sáng / Tối dịu mắt</div>' +
                                            '<button type="button" class="u-ai-close" id="tsDarkPaletteCloseBtn" aria-label="Đóng">✕</button>' +
                                        '</div>' +
                                        '<div class="u-ai-body">' +
                                            '<div id="tsDarkStyleGrid" class="ts-theme-grid">' + gridHtml + '</div>' +
                                            '<div style="margin-top:12px;display:flex;justify-content:flex-end;">' +
                                                '<button type="button" class="u-nav-btn" id="tsPalToggleModeBtn">🌓 Đổi thử Sáng ↔ Tối</button>' +
                                            '</div>' +
                                        '</div>' +
                                    '</div>' +
                                '</div>'
                            );
                            bd = document.getElementById("tsDarkPaletteBackdrop");
                            document.getElementById("tsDarkPaletteCloseBtn").onclick = function() {
                                bd.classList.remove("is-open");
                                if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                            };
                            bd.addEventListener("click", function(ev) {
                                if (ev.target === bd) {
                                    bd.classList.remove("is-open");
                                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                                }
                            });
                            document.getElementById("tsDarkStyleGrid").addEventListener("click", function(ev) {
                                var opt = ev.target.closest(".ts-theme-opt[data-style-id]");
                                if (opt) applyPalette(opt.getAttribute("data-style-id"));
                            });
                            document.getElementById("tsPalToggleModeBtn").onclick = function() {
                                var tb = document.getElementById("themeToggleBtn");
                                if (tb) tb.click();
                            };
                        }
                        var cur = document.documentElement.getAttribute("data-palette") || "classic";
                        document.querySelectorAll("#tsDarkStyleGrid .ts-theme-opt").forEach(function(btn) {
                            btn.classList.toggle("is-active", btn.getAttribute("data-style-id") === cur);
                        });
                        bd.classList.add("is-open");
                    };
                }
            }

            // Unified View Switcher: Desktop overlays keep detail open underneath; Mobile switches cleanly
            window.tsSwitchView = function(target, fromModalClose) {
                var isMobile = window.innerWidth <= 768;
                var isFullPage = (target === "home" || target === "compare" || target === "string");
                if (!fromModalClose && (isMobile || isFullPage)) {
                    if (typeof closeDetail === "function" && document.body.classList.contains("is-detail-open")) {
                        closeDetail();
                    }
                }
                if (target !== "compare") document.body.classList.remove("is-compare-page");
                if (target !== "string") document.body.classList.remove("is-string-page");

                var modalMap = {
                    ai: "uAiBackdrop",
                    orders: "tsOrdersBackdrop",
                    cart: "tsCartBackdrop",
                    blind: "tsBlindBagBackdrop",
                    reviews: "tsrAllBackdrop",
                    feedback: "uFeedbackBackdrop",
                    darkPalette: "tsDarkPaletteBackdrop",
                    reward22h: "tsReward22hBackdrop",
                    news: "tsNewsBackdrop"
                };
                Object.keys(modalMap).forEach(function(k) {
                    if (k !== target) {
                        var el = document.getElementById(modalMap[k]);
                        if (el) el.classList.remove("is-open");
                    }
                });
                var moreMenuEl = document.getElementById("tsNavMoreMenu");
                if (moreMenuEl) moreMenuEl.classList.remove("is-open");

                var activeMap = { home: "tsMobHomeBtn", compare: "tsMobCompareBtn", ai: "tsMobAiBtn", orders: "tsMobOrdersBtn" };
                document.querySelectorAll("#tsMobileBottomNav .ts-mob-nav-item").forEach(function(btn) {
                    btn.classList.toggle("is-active", btn.id === activeMap[target]);
                });
            };

            // Mobile Bottom Navigation Bar (4 core actions, <= 5 rule)
            if (!document.getElementById("tsMobileBottomNav")) {
                document.body.insertAdjacentHTML("beforeend",
                    '<nav id="tsMobileBottomNav" class="ts-mob-bottom-nav" aria-label="Điều hướng nhanh">' +
                        '<button type="button" class="ts-mob-nav-item is-active" id="tsMobHomeBtn"><span class="ts-mob-ic">🏸</span><span>Kho vợt</span></button>' +
                        '<button type="button" class="ts-mob-nav-item" id="tsMobCompareBtn"><span class="ts-mob-ic">⚖️</span><span>So sánh</span></button>' +
                        '<button type="button" class="ts-mob-nav-item" id="tsMobAiBtn"><span class="ts-mob-ic">💬</span><span>Tư vấn AI</span></button>' +
                        '<button type="button" class="ts-mob-nav-item" id="tsMobOrdersBtn"><span class="ts-mob-ic">📦</span><span>Đơn hàng</span></button>' +
                    '</nav>'
                );
                document.getElementById("tsMobHomeBtn").onclick = function() {
                    window.tsSwitchView("home");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                };
                document.getElementById("tsMobCompareBtn").onclick = function() {
                    window.tsSwitchView("compare");
                    var b = document.getElementById("tsStickyCompareBtn");
                    if (b) b.click();
                };
                document.getElementById("tsMobAiBtn").onclick = function() {
                    window.tsSwitchView("ai");
                    var bd = document.getElementById("uAiBackdrop");
                    if (bd) bd.classList.add("is-open");
                };
                document.getElementById("tsMobOrdersBtn").onclick = function() {
                    window.tsSwitchView("orders");
                    if (window.tsOrders && typeof window.tsOrders.open === "function") window.tsOrders.open();
                };
            }

            // Initialize TSPORT Order History (Cách 2: LocalStorage + SĐT/Mã vợt Masked Lookup)
            if (!window.tsOrders) {
                var ORDERS_KEY = "tsport_my_orders_v1";
                var readLocalOrders = function() {
                    try {
                        var arr = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
                        return Array.isArray(arr) ? arr : [];
                    } catch (_) { return []; }
                };
                var writeLocalOrders = function(list) {
                    try { localStorage.setItem(ORDERS_KEY, JSON.stringify((list || []).slice(0, 20))); } catch (_) {}
                };
                var statusBadgeHtml = function(st) {
                    var s = String(st || "PENDING").toUpperCase();
                    if (s === "CONFIRMED" || s === "ĐÃ ĐẶT CỌC") return '<span class="ts-ord-badge is-ok">✅ Đã xác nhận cọc</span>';
                    if (s === "CANCELLED") return '<span class="ts-ord-badge is-cancel">❌ Đã hủy</span>';
                    if (s === "EXPIRED") return '<span class="ts-ord-badge is-exp">⌛ Hết hạn giữ</span>';
                    return '<span class="ts-ord-badge is-pending">⏳ Chờ shop duyệt</span>';
                };
                var renderOrderCard = function(o) {
                    var esc = typeof escapeHTML === "function" ? escapeHTML : function(x) { return String(x || "").replace(/</g, "&lt;"); };
                    var amtStr = Number(o.amount || 0) > 0 ? Number(o.amount).toLocaleString("vi-VN") + "đ" : "35.000đ";
                    var trk = String(o.trackingCode || "").trim().toUpperCase();
                    var trkHtml = trk
                        ? '<div class="ts-ord-spx-box">' +
                            '<div class="ts-ord-spx-row">' +
                                '<span>🚚 Mã vận đơn SPX: <strong class="ts-ord-spx-code">' + esc(trk) + '</strong></span>' +
                                '<div class="ts-ord-spx-acts">' +
                                    '<button type="button" class="ts-ord-copy-btn" data-copy-trk="' + esc(trk) + '">📋 Copy mã</button>' +
                                    '<a class="ts-ord-spx-link" href="https://spx.vn/" target="_blank" rel="noopener noreferrer">Tra cứu SPX ↗</a>' +
                                '</div>' +
                            '</div>' +
                            '<div class="ts-ord-spx-note">📦 Shop vận chuyển bằng <strong>SPX</strong> — bạn bấm <strong>Copy mã</strong> rồi lên trang tra cứu SPX dán vào là xem được hành trình đơn nhé!</div>' +
                          '</div>'
                        : '<div class="ts-ord-spx-wait">' +
                            '<span>🚚 Vận chuyển: <strong>SPX</strong> (Chờ shop dán mã vận đơn)</span>' +
                            '<a class="ts-ord-spx-link" href="https://spx.vn/" target="_blank" rel="noopener noreferrer">Trang SPX ↗</a>' +
                          '</div>';
                    return '<div class="ts-ord-card">' +
                        '<div class="ts-ord-top">' +
                            '<span class="ts-ord-code">#' + esc(o.code || "") + '</span>' +
                            statusBadgeHtml(o.status) +
                        '</div>' +
                        '<div class="ts-ord-name">' + esc(o.racketName || "Vợt cầu lông") + '</div>' +
                        '<div class="ts-ord-meta">' +
                            (o.time ? '<span>🕒 ' + esc(o.time) + '</span>' : '') +
                            '<span>💳 Đã gửi: <strong>' + amtStr + '</strong></span>' +
                            (o.codPrice ? '<span>📦 COD: <strong>' + esc(o.codPrice) + '</strong></span>' : '') +
                            (o.voucherNote ? '<span>🎁 Voucher: <strong>' + esc(o.voucherNote) + '</strong></span>' : '') +
                            (o.customerMasked ? '<span>👤 ' + esc(o.customerMasked) + '</span>' : '') +
                        '</div>' +
                        trkHtml +
                    '</div>';
                };
                var renderLocalOrdersList = async function() {
                    var listEl = document.getElementById("tsOrdersLocalList");
                    if (!listEl) return;
                    var orders = readLocalOrders();
                    if (!orders.length) {
                        listEl.innerHTML = '<div class="ts-ord-empty">Chưa có đơn hàng nào lưu trên máy này. Nếu bạn đặt từ máy khác, hãy dùng khung <strong>Tra cứu đơn</strong> bên trên nhé!</div>';
                        return;
                    }
                    // Sync status silently from deposits endpoint (zero PII)
                    try {
                        var baseUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl) ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim() : "";
                        if (baseUrl) {
                            var resp = await fetch(baseUrl + "?action=deposits&_t=" + Date.now());
                            var depData = await resp.json();
                            if (depData && depData.ok) {
                                var confSet = new Set((depData.confirmed || []).map(function(x) { return String(x).toUpperCase(); }));
                                var pendSet = new Set((depData.pending || []).map(function(x) { return String(x).toUpperCase(); }));
                                var nowMs = Date.now();
                                orders = orders.map(function(o) {
                                    var parts = String(o.code || "").toUpperCase().split(/[,\s]+/).filter(Boolean);
                                    if (parts.some(function(c) { return confSet.has(c); })) o.status = "CONFIRMED";
                                    else if (parts.some(function(c) { return pendSet.has(c); })) o.status = "PENDING";
                                    else if (o.status === "PENDING" && o.expiresAtMs && nowMs > o.expiresAtMs) o.status = "EXPIRED";
                                    else if (o.status === "PENDING" && (!o.createdAtMs || (nowMs - o.createdAtMs > 60000))) o.status = "CANCELLED";
                                    return o;
                                });
                                // Đồng bộ mã vận đơn riêng tư cho các đơn có lưu SĐT trên máy (tối đa 3 đơn gần nhất)
                                for (var li = 0; li < orders.length && li < 3; li++) {
                                    var ord = orders[li];
                                    var firstC = String(ord.code || "").toUpperCase().split(/[,\s]+/).filter(Boolean)[0] || "";
                                    if (ord.lookupPhone && firstC && !ord.trackingCode) {
                                        try {
                                            var lr = await fetch(baseUrl + "?action=order_lookup&phone=" + encodeURIComponent(ord.lookupPhone) + "&code=" + encodeURIComponent(firstC) + "&_t=" + Date.now());
                                            var ld = await lr.json();
                                            if (ld && ld.ok && ld.orders && ld.orders[0] && ld.orders[0].trackingCode) {
                                                ord.trackingCode = ld.orders[0].trackingCode;
                                            }
                                        } catch (_) {}
                                    }
                                }
                                writeLocalOrders(orders);
                            }
                        }
                    } catch (_) {}
                    listEl.innerHTML = orders.map(renderOrderCard).join("");
                };
                window.tsOrders = {
                    saveLocalOrder: function(ord) {
                        if (!ord || !ord.code) return;
                        var list = readLocalOrders();
                        list.unshift(ord);
                        writeLocalOrders(list);
                    },
                    open: function() {
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("orders");
                        var bd = document.getElementById("tsOrdersBackdrop");
                        if (!bd) {
                            document.body.insertAdjacentHTML("beforeend",
                                '<div id="tsOrdersBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Lịch sử đơn hàng TSPORT">' +
                                    '<div class="u-ai-dialog" style="max-width:540px;">' +
                                        '<div class="u-ai-head">' +
                                            '<div class="u-ai-title">📦 Lịch sử &amp; Tra cứu đơn hàng</div>' +
                                            '<button type="button" class="u-ai-close" id="tsOrdersCloseBtn" aria-label="Đóng">✕</button>' +
                                        '</div>' +
                                        '<div class="u-ai-body ts-ord-body">' +
                                            '<div class="ts-ord-lookup-box">' +
                                                '<div class="ts-ord-sec-title">🔍 Tra cứu đơn từ máy khác (Bảo mật)</div>' +
                                                '<div class="ts-ord-lookup-row">' +
                                                    '<input id="tsOrdLookupPhone" class="tsd-input" type="tel" placeholder="SĐT đã đặt (VD: 0912...)" maxlength="15">' +
                                                    '<input id="tsOrdLookupCode" class="tsd-input" type="text" placeholder="Mã vợt (VD: YN101)" maxlength="20">' +
                                                    '<button type="button" id="tsOrdLookupBtn" class="u-ai-submit" style="white-space:nowrap;">Tra cứu</button>' +
                                                '</div>' +
                                                '<div id="tsOrdLookupResult" class="ts-ord-lookup-res"></div>' +
                                            '</div>' +
                                            '<div class="ts-ord-sec-title" style="margin-top:14px;">📱 Đơn đặt gần đây trên máy này</div>' +
                                            '<div id="tsOrdersLocalList" class="ts-ord-list">Đang đồng bộ trạng thái...</div>' +
                                        '</div>' +
                                    '</div>' +
                                '</div>'
                            );
                            bd = document.getElementById("tsOrdersBackdrop");
                            bd.addEventListener("click", function(ev) {
                                var cBtn = ev.target.closest(".ts-ord-copy-btn[data-copy-trk]");
                                if (cBtn) {
                                    var codeVal = cBtn.getAttribute("data-copy-trk") || "";
                                    if (typeof copyTextToClipboard === "function") copyTextToClipboard(codeVal);
                                    else if (navigator.clipboard) navigator.clipboard.writeText(codeVal).catch(function() {});
                                    var oldT = cBtn.textContent;
                                    cBtn.textContent = "✓ Đã copy";
                                    setTimeout(function() { cBtn.textContent = oldT; }, 1800);
                                }
                            });
                            document.getElementById("tsOrdersCloseBtn").onclick = function() {
                                bd.classList.remove("is-open");
                                if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                            };
                            bd.addEventListener("click", function(ev) {
                                if (ev.target === bd) {
                                    bd.classList.remove("is-open");
                                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                                }
                            });
                            document.getElementById("tsOrdLookupBtn").onclick = async function() {
                                var pEl = document.getElementById("tsOrdLookupPhone");
                                var cEl = document.getElementById("tsOrdLookupCode");
                                var resEl = document.getElementById("tsOrdLookupResult");
                                var btn = document.getElementById("tsOrdLookupBtn");
                                var phone = pEl ? pEl.value.trim() : "";
                                var code = cEl ? cEl.value.trim().toUpperCase() : "";
                                if (phone.replace(/\D/g, "").length < 9 || !code) {
                                    resEl.innerHTML = '<div class="tsd-voucher-msg is-error">⚠️ Nhập đúng cả SĐT và Mã vợt đã đặt để tra cứu bảo mật.</div>';
                                    return;
                                }
                                btn.disabled = true;
                                btn.textContent = "⏳...";
                                try {
                                    var baseUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl) ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim() : "";
                                    var r = await fetch(baseUrl + "?action=order_lookup&phone=" + encodeURIComponent(phone) + "&code=" + encodeURIComponent(code) + "&_t=" + Date.now());
                                    var d = await r.json();
                                    if (!d || !d.ok) {
                                        resEl.innerHTML = '<div class="tsd-voucher-msg is-error">❌ ' + ((d && d.error) || "Không tra cứu được.") + '</div>';
                                    } else if (!d.orders || !d.orders.length) {
                                        resEl.innerHTML = '<div class="tsd-voucher-msg is-error">Không tìm thấy đơn khớp với SĐT + Mã vợt này.</div>';
                                    } else {
                                        resEl.innerHTML = d.orders.map(renderOrderCard).join("");
                                    }
                                } catch (_) {
                                    resEl.innerHTML = '<div class="tsd-voucher-msg is-error">⚠️ Lỗi kết nối, vui lòng thử lại.</div>';
                                } finally {
                                    btn.disabled = false;
                                    btn.textContent = "Tra cứu";
                                }
                            };
                        }
                        bd.classList.add("is-open");
                        renderLocalOrdersList();
                    }
                };
                var ordNavBtn = document.getElementById("tsNavOrdersBtn");
                if (ordNavBtn) ordNavBtn.onclick = window.tsOrders.open;
            }

            // Initialize TSPORT Multi-Item Cart (Flat 35k shipping/deposit for 2-3+ items)
            if (!window.tsCart) {
                var CART_KEY = "tsport_cart_v1";
                var readCartCodes = function() {
                    try {
                        var arr = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
                        return Array.isArray(arr) ? arr.map(function(c) { return String(c || "").trim().toUpperCase(); }).filter(Boolean) : [];
                    } catch (_) { return []; }
                };
                var writeCartCodes = function(codes) {
                    try { localStorage.setItem(CART_KEY, JSON.stringify(codes)); } catch (_) {}
                };
                var getCartProducts = function() {
                    var codes = readCartCodes();
                    if (typeof products === "undefined" || !Array.isArray(products)) return [];
                    return codes.map(function(c) {
                        return products.find(function(p) { return String(p["Mã"] || "").trim().toUpperCase() === c; });
                    }).filter(function(p) {
                        if (!p) return false;
                        if (typeof isProductDeposited === "function" && isProductDeposited(p)) return false;
                        if (typeof isProductDepositPending === "function" && isProductDepositPending(p)) return false;
                        return true;
                    });
                };
                var syncCartUI = function() {
                    var codes = readCartCodes();
                    var countEl = document.getElementById("tsCartCount");
                    var navBtn = document.getElementById("tsNavCartBtn");
                    if (countEl) countEl.textContent = String(codes.length);
                    if (navBtn) navBtn.classList.toggle("has-items", codes.length > 0);
                    document.querySelectorAll(".card-cart-btn[data-cart-code]").forEach(function(btn) {
                        var c = String(btn.getAttribute("data-cart-code") || "").toUpperCase();
                        btn.classList.toggle("is-in-cart", codes.indexOf(c) !== -1);
                    });
                    var dBtn = document.getElementById("uDetailCartBtn");
                    if (dBtn) {
                        var dc = String(dBtn.getAttribute("data-cart-code") || "").toUpperCase();
                        var inC = dc && codes.indexOf(dc) !== -1;
                        dBtn.classList.toggle("is-in-cart", !!inC);
                        dBtn.textContent = inC ? "✓ Đã trong giỏ hàng" : "🛒 Thêm giỏ hàng";
                    }
                };
                var ensureCartModal = function() {
                    var bd = document.getElementById("tsCartBackdrop");
                    if (bd) return bd;
                    document.body.insertAdjacentHTML("beforeend",
                        '<div id="tsCartBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Giỏ hàng TSPORT">' +
                            '<div class="u-ai-dialog ts-cart-dialog" style="max-width:540px;">' +
                                '<div class="u-ai-head">' +
                                    '<div class="u-ai-title">🛒 Giỏ hàng của bạn</div>' +
                                    '<button type="button" class="u-ai-close" id="tsCartCloseBtn" aria-label="Đóng">✕</button>' +
                                '</div>' +
                                '<div class="u-ai-body ts-cart-body" id="tsCartBody"></div>' +
                            '</div>' +
                        '</div>'
                    );
                    bd = document.getElementById("tsCartBackdrop");
                    document.getElementById("tsCartCloseBtn").onclick = function() {
                        bd.classList.remove("is-open");
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                    };
                    bd.addEventListener("click", function(ev) {
                        if (ev.target === bd) {
                            bd.classList.remove("is-open");
                            if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                        }
                    });
                    return bd;
                };
                var renderCartModal = function() {
                    var bd = ensureCartModal();
                    var body = document.getElementById("tsCartBody");
                    var items = getCartProducts();
                    writeCartCodes(items.map(function(p) { return String(p["Mã"] || "").trim().toUpperCase(); }));
                    syncCartUI();
                    if (!items.length) {
                        body.innerHTML = '<div class="ts-cart-empty">Giỏ hàng đang trống.<br>Bấm nút <strong>🛒</strong> trên từng cây vợt để gom 2–3 cây thanh toán chung (ship vẫn chỉ <strong>35.000đ</strong>)!</div>';
                        return;
                    }
                    var totalVnd = 0;
                    var rowsHtml = items.map(function(p) {
                        var c = String(p["Mã"] || "").trim().toUpperCase();
                        var pVnd = typeof getProductWebPriceVnd_ === "function" ? getProductWebPriceVnd_(p) : 0;
                        totalVnd += pVnd;
                        var pStr = p._discount ? (p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : (p["Giá"] || ""));
                        var img = typeof getImageUrl === "function" ? getImageUrl(p["Ảnh"]) : (p["Ảnh"] || "");
                        return '<div class="ts-cart-item">' +
                            (img ? '<img class="ts-cart-thumb" src="' + escapeHTML(img) + '" alt="">' : '') +
                            '<div class="ts-cart-info">' +
                                '<div class="ts-cart-name">' + escapeHTML(p["Tên vợt"] || "") + '</div>' +
                                '<div class="ts-cart-meta">#' + escapeHTML(c) + ' · <strong>' + escapeHTML(pStr) + '</strong></div>' +
                            '</div>' +
                            '<button type="button" class="ts-cart-del" data-del-code="' + escapeHTML(c) + '" title="Bỏ khỏi giỏ">✕</button>' +
                        '</div>';
                    }).join("");

                    body.innerHTML =
                        '<div class="ts-cart-list">' + rowsHtml + '</div>' +
                        '<div class="ts-cart-summary">' +
                            '<div class="ts-cart-sum-row"><span>Tổng tiền ' + items.length + ' sản phẩm:</span><strong>' + (totalVnd > 0 ? totalVnd.toLocaleString("vi-VN") + 'đ' : 'Liên hệ') + '</strong></div>' +
                            '<div class="ts-cart-sum-row is-ship"><span>Cọc ship giữ cả đơn (' + items.length + ' cây):</span><strong>35.000đ</strong></div>' +
                        '</div>' +
                        '<div class="ts-cart-actions">' +
                            '<button type="button" class="u-nav-btn" id="tsCartClearBtn">🗑️ Xóa hết</button>' +
                            '<button type="button" class="u-ai-submit" id="tsCartCheckoutBtn">💳 Thanh toán / Cọc cả đơn (35k)</button>' +
                        '</div>';

                    body.querySelectorAll("[data-del-code]").forEach(function(btn) {
                        btn.onclick = function() {
                            window.tsCart.removeMany([btn.getAttribute("data-del-code")]);
                            renderCartModal();
                        };
                    });
                    document.getElementById("tsCartClearBtn").onclick = function() {
                        writeCartCodes([]);
                        syncCartUI();
                        renderCartModal();
                    };
                    document.getElementById("tsCartCheckoutBtn").onclick = function() {
                        var freshItems = getCartProducts();
                        if (!freshItems.length) {
                            renderCartModal();
                            if (typeof showCopyToast === "function") showCopyToast("Các cây trong giỏ vừa được đặt cọc!");
                            return;
                        }
                        bd.classList.remove("is-open");
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
                        if (typeof openDepositModal === "function") {
                            openDepositModal(freshItems);
                        }
                    };
                };

                window.tsCart = {
                    has: function(code) {
                        var c = String(code || "").trim().toUpperCase();
                        return !!c && readCartCodes().indexOf(c) !== -1;
                    },
                    toggle: function(product) {
                        if (!product || !product["Mã"]) return;
                        var c = String(product["Mã"]).trim().toUpperCase();
                        var codes = readCartCodes();
                        var idx = codes.indexOf(c);
                        if (idx !== -1) {
                            codes.splice(idx, 1);
                            writeCartCodes(codes);
                            syncCartUI();
                            if (typeof showCopyToast === "function") showCopyToast("Đã bỏ #" + c + " khỏi giỏ (" + codes.length + " cây)");
                        } else {
                            if (codes.length >= 10) {
                                if (typeof showCopyToast === "function") showCopyToast("Giỏ hàng tối đa 10 sản phẩm!");
                                return;
                            }
                            codes.push(c);
                            writeCartCodes(codes);
                            syncCartUI();
                            if (typeof showCopyToast === "function") showCopyToast("🛒 Đã thêm #" + c + " vào giỏ (" + codes.length + " cây · ship vẫn 35k)");
                        }
                    },
                    removeMany: function(delCodes) {
                        var delSet = {};
                        (delCodes || []).forEach(function(c) { delSet[String(c || "").trim().toUpperCase()] = true; });
                        var next = readCartCodes().filter(function(c) { return !delSet[c]; });
                        writeCartCodes(next);
                        syncCartUI();
                    },
                    open: function() {
                        if (typeof window.tsSwitchView === "function") window.tsSwitchView("cart");
                        renderCartModal();
                        var bd = document.getElementById("tsCartBackdrop");
                        if (bd) bd.classList.add("is-open");
                    }
                };
                var navCartBtn = document.getElementById("tsNavCartBtn");
                if (navCartBtn) navCartBtn.onclick = window.tsCart.open;
                syncCartUI();
            }

            // 🎁 TÚI MÙ EVENT MODAL + VOUCHER CHECKER
            if (!window._tsBlindBagWired) {
                window._tsBlindBagWired = true;
                var openBlindBagModal = function(racketCode) {
                    window._tsBlindCurrentCode = String(racketCode || "").trim().toUpperCase();
                    var bd = document.getElementById("tsBlindBagBackdrop");
                    if (!bd) {
                        document.body.insertAdjacentHTML("beforeend",
                            '<div id="tsBlindBagBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Sự kiện Túi Mù TSPORT">' +
                                '<div class="u-ai-dialog" style="max-width:500px;">' +
                                    '<div class="u-ai-head">' +
                                        '<div class="u-ai-title">🎁 Săn Túi Mù — Mã Giảm Giá</div>' +
                                        '<button type="button" class="u-ai-close" id="tsBlindBagCloseBtn" aria-label="Đóng">✕</button>' +
                                    '</div>' +
                                    '<div class="u-ai-body ts-blind-body">' +
                                        '<div class="ts-blind-steps">' +
                                            '<div class="ts-blind-step"><strong>Bước 1:</strong> Xem hết video TikTok của TSPORT để tìm đúng 2 mã vợt có giấu mã giảm giá.</div>' +
                                            '<div class="ts-blind-step"><strong>Bước 2:</strong> Bấm <strong>Follow kênh + Comment</strong> dưới video event để shop kiểm tra.</div>' +
                                            '<div class="ts-blind-step"><strong>Bước 3:</strong> Nhập mã giảm giá bên dưới (hoặc nhập trực tiếp trong khung Thanh toán).</div>' +
                                            '<div class="ts-blind-step"><strong>Bước 4:</strong> Sau khi nhận được vợt/quà, hãy comment (+ ảnh không bắt buộc) dưới video event nhé!</div>' +
                                        '</div>' +
                                        '<a href="https://www.tiktok.com/@tsport2.vt.chnh.hn" target="_blank" rel="noopener noreferrer" class="u-nav-btn ts-blind-tt-btn">🎵 Mở kênh TikTok TSPORT (Follow &amp; CMT)</a>' +
                                        '<div class="ts-blind-form">' +
                                            '<input id="tsBlindVoucherInput" class="tsd-input" type="text" maxlength="32" placeholder="Nhập mã giảm giá bạn săn được...">' +
                                            '<button type="button" id="tsBlindCheckBtn" class="u-ai-submit">🎁 Kiểm tra &amp; Lưu mã giảm giá</button>' +
                                            '<div id="tsBlindStatusMsg" class="tsd-voucher-msg" style="display:none;"></div>' +
                                        '</div>' +
                                    '</div>' +
                                '</div>' +
                            '</div>'
                        );
                        bd = document.getElementById("tsBlindBagBackdrop");
                        document.getElementById("tsBlindBagCloseBtn").onclick = function() { bd.classList.remove("is-open"); };
                        bd.addEventListener("click", function(ev) { if (ev.target === bd) bd.classList.remove("is-open"); });
                        document.getElementById("tsBlindCheckBtn").onclick = async function() {
                            var vEl = document.getElementById("tsBlindVoucherInput");
                            var mEl = document.getElementById("tsBlindStatusMsg");
                            var btn = document.getElementById("tsBlindCheckBtn");
                            var vCode = vEl ? vEl.value.trim().toUpperCase() : "";
                            if (!vCode) {
                                mEl.style.display = "block";
                                mEl.className = "tsd-voucher-msg is-error";
                                mEl.textContent = "⚠️ Vui lòng nhập mã giảm giá!";
                                return;
                            }
                            btn.disabled = true;
                            btn.textContent = "⏳ Đang kiểm tra mã...";
                            try {
                                var baseUrl = (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl) ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim() : "";
                                var codeQ = window._tsBlindCurrentCode ? ("&code=" + encodeURIComponent(window._tsBlindCurrentCode)) : "";
                                var resp = await fetch(baseUrl + "?action=check_voucher&voucher=" + encodeURIComponent(vCode) + codeQ + "&_t=" + Date.now());
                                var data = await resp.json();
                                mEl.style.display = "block";
                                if (data && data.ok) {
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
                                    mEl.className = "tsd-voucher-msg is-ok";
                                    mEl.textContent = "✅ Đã áp dụng mã " + data.voucher + " (-" + data.discountK + "k)! Giá trên web đã được tự động trừ — bạn bấm Thanh toán là giữ nguyên giá giảm!";
                                } else {
                                    mEl.className = "tsd-voucher-msg is-error";
                                    mEl.textContent = "❌ " + ((data && data.error) || "Mã không hợp lệ hoặc đã hết lượt.");
                                }
                            } catch (_) {
                                mEl.style.display = "block";
                                mEl.className = "tsd-voucher-msg is-error";
                                mEl.textContent = "⚠️ Không kiểm tra được lúc này, bạn thử lại sau vài giây nhé.";
                            } finally {
                                btn.disabled = false;
                                btn.textContent = "🎁 Kiểm tra & Lưu mã giảm giá";
                            }
                        };
                    }
                    bd.classList.add("is-open");
                };
                window.openBlindBagModal = openBlindBagModal;
            }

            // Pin Quick Search right below sticky header + Desktop 3 Quick Tool Buttons inside header center
            var searchBox = document.querySelector(".search-box");
            if (searchBox && !document.getElementById("tsQuickSearchSticky")) {
                var stickyWrap = document.createElement("div");
                stickyWrap.id = "tsQuickSearchSticky";
                stickyWrap.className = "ts-quick-sticky";
                header.parentNode.insertBefore(stickyWrap, header.nextSibling);
                stickyWrap.appendChild(searchBox);
            }

            if (!header.querySelector(".ts-sticky-tools")) {
                var toolsBar = document.createElement("div");
                toolsBar.className = "ts-sticky-tools";
                toolsBar.innerHTML =
                    '<button type="button" class="ts-sticky-tool-btn is-ai" id="tsStickyAiBtn">' +
                        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
                        '<span>Tư vấn &amp; Chat AI</span>' +
                    '</button>' +
                    '<button type="button" class="ts-sticky-tool-btn is-compare" id="tsStickyCompareBtn">' +
                        '<span>⚖️ So sánh vợt</span>' +
                    '</button>' +
                    '<button type="button" class="ts-sticky-tool-btn is-string" id="tsStickyStringBtn">' +
                        '<span>🧵 Thông tin cước</span>' +
                    '</button>';
                var navActionsEl = header.querySelector(".u-nav-actions");
                if (navActionsEl) header.insertBefore(toolsBar, navActionsEl);
                else header.appendChild(toolsBar);

                document.getElementById("tsStickyAiBtn").onclick = function() {
                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("ai");
                    var bd = document.getElementById("uAiBackdrop");
                    if (bd) bd.classList.add("is-open");
                };
                document.getElementById("tsStickyCompareBtn").onclick = function() {
                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("compare");
                    window._tsportCompareReturnProduct = null;
                    if (typeof window.openComparePage === "function") window.openComparePage();
                    else if (typeof openSmartCompareModal === "function") openSmartCompareModal();
                };
                document.getElementById("tsStickyStringBtn").onclick = function() {
                    if (typeof window.tsSwitchView === "function") window.tsSwitchView("string");
                    var strBodyEl = document.getElementById("uStrPageBody");
                    if (strBodyEl && !strBodyEl.innerHTML.trim()) {
                        var sg = document.querySelector("#uStringGuideBackdrop .u-ai-body");
                        if (sg) strBodyEl.innerHTML = sg.innerHTML;
                    }
                    document.body.classList.remove("is-compare-page", "is-detail-open");
                    document.body.classList.add("is-string-page");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                };
            }
        }

        // Clean Welcome Modal title (unslop: remove emoji + fix X button overlap)
        var wTitle = document.getElementById("tswTitle");
        if (wTitle) wTitle.textContent = "TSPORT — Thu mua & Trao đổi vợt";

        // Deposit status polling is handled cleanly by catalog-filter.js without redundant intervals

        // Deposit 15-minute minimum hold timer + auto-switch to "✅ ĐẶT CỌC THÀNH CÔNG" when confirmed
        var depModal = document.getElementById("tsportDepositModal");
        var depInterval = null;
        var depWatchInterval = null;
        var depDeadline = 0;

        function getOpenDepositCode() {
            var noteEl = document.getElementById("tsdTransferNote");
            var txt = noteEl ? String(noteEl.textContent || "").trim().toUpperCase() : "";
            var m = txt.match(/COC\s+([A-Z0-9]+)/);
            return m ? m[1] : "";
        }

        function setDepositSuccessView(isConfirmed, code, isWaitingPending, racketName) {
            if (!depModal) return;
            var qrCard = depModal.querySelector(".tsd-qr-card");
            var formEl = document.getElementById("tsdDepositForm");
            var timerBar = document.getElementById("uDepTimerBar");
            var sucView = document.getElementById("uDepSuccessView");

            if (isConfirmed || isWaitingPending) {
                if (qrCard) qrCard.style.display = "none";
                if (formEl) formEl.style.display = "none";
                if (timerBar) timerBar.style.display = "none";
                if (!sucView) {
                    sucView = document.createElement("div");
                    sucView.id = "uDepSuccessView";
                    sucView.className = "u-dep-success-view";
                    sucView.innerHTML =
                        '<div class="u-dep-success-icon">✓</div>' +
                        '<h4 class="u-dep-success-title">ĐÃ CỌC VỢT THÀNH CÔNG</h4>' +
                        '<p class="u-dep-success-desc">Shop đã xác nhận nhận cọc cho mã <strong id="uDepSuccessCode"></strong> và giữ cây vợt này riêng cho bạn.</p>' +
                        '<div class="u-dep-success-actions">' +
                            '<a href="https://zalo.me/0395364443" target="_blank" rel="noopener noreferrer" class="u-ai-submit" style="text-decoration:none;display:flex;align-items:center;justify-content:center;">💬 Nhắn Zalo 0395.364.443 gửi địa chỉ ship</a>' +
                            '<button type="button" id="uDepSuccessCloseBtn" class="u-nav-btn" style="width:100%;justify-content:center;">Đóng</button>' +
                        '</div>';
                    var summary = document.getElementById("tsdProductSummary");
                    if (summary) summary.insertAdjacentElement("afterend", sucView);
                    document.getElementById("uDepSuccessCloseBtn").onclick = function() {
                        if (typeof closeDepositModal === "function") closeDepositModal();
                        else {
                            depModal.classList.remove("is-open");
                            document.body.style.overflow = "";
                        }
                    };
                }
                var iconEl = sucView.querySelector(".u-dep-success-icon");
                var titleEl = sucView.querySelector(".u-dep-success-title");
                var descEl = sucView.querySelector(".u-dep-success-desc");
                var zaloBtn = sucView.querySelector("a.u-ai-submit");

                if (isConfirmed) {
                    window._tsportWaitingDepositCode = "";
                    sucView.classList.add("is-confirmed");
                    sucView.classList.remove("is-waiting");
                    if (iconEl) iconEl.textContent = "✓";
                    if (titleEl) titleEl.textContent = "ĐÃ XÁC NHẬN ĐƠN HÀNG";
                    if (descEl) {
                        descEl.innerHTML = 'Shop đã xác nhận đơn cho mã <strong id="uDepSuccessCode">' + (code ? ('#' + escapeHTML(code)) : 'này') + '</strong> và giữ hàng riêng để chuẩn bị gửi cho bạn.';
                    }
                    if (zaloBtn) zaloBtn.textContent = "💬 Nhắn Zalo 0395.364.443 nếu cần hỗ trợ";
                } else {
                    sucView.classList.remove("is-confirmed");
                    sucView.classList.add("is-waiting");
                    if (iconEl) iconEl.textContent = "🎉";
                    if (titleEl) titleEl.textContent = "CẢM ƠN BẠN ĐÃ MUA HÀNG";
                    if (descEl) {
                        descEl.innerHTML = 'Vui lòng chờ shop xác nhận đơn ' +
                            (racketName ? ('<strong>' + escapeHTML(racketName) + '</strong> ') : '') +
                            '(<strong id="uDepSuccessCode">' + (code ? ('#' + escapeHTML(code)) : 'vợt này') + '</strong>).<br>Giữ nguyên cửa sổ này — khi shop duyệt xong sẽ tự động báo <strong>Đã xác nhận thành công</strong>!';
                    }
                    if (zaloBtn) zaloBtn.textContent = "💬 Nhắn tin về Zalo để xác nhận nhanh hơn";
                }
                sucView.style.display = "block";
            } else {
                if (qrCard) qrCard.style.display = "";
                if (formEl) formEl.style.display = "";
                if (timerBar) timerBar.style.display = "";
                if (sucView) sucView.style.display = "none";
            }
        }

        window.showDepositSubmittedSuccess = function(code, racketName) {
            if (!depModal) return;
            var normCode = String(code || "").trim().toUpperCase();
            window._tsportWaitingDepositCode = normCode;
            var firstCode = normCode.split(/[,\s]+/).filter(Boolean)[0] || normCode;
            var alreadyConfirmed = firstCode && typeof isProductDeposited === "function" && isProductDeposited({ "Mã": firstCode });
            setDepositSuccessView(!!alreadyConfirmed, normCode, !alreadyConfirmed, racketName);
        };

        function checkDepositConfirmedUI() {
            if (!depModal || !depModal.classList.contains("is-open")) return;
            var code = getOpenDepositCode();
            var waitRaw = String(window._tsportWaitingDepositCode || "").toUpperCase();
            var waitParts = waitRaw ? waitRaw.split(/[,\s]+/).filter(Boolean) : [];
            var checkCode = waitParts[0] || code;
            var confirmed = checkCode && typeof isProductDeposited === "function" && isProductDeposited({ "Mã": checkCode });
            if (confirmed) {
                setDepositSuccessView(true, waitRaw || code, false);
            } else if (waitParts.length && (!code || waitParts.indexOf(String(code).toUpperCase()) !== -1)) {
                // Giữ nguyên cửa sổ cảm ơn & chờ xác nhận, không quay ngược lại form QR
                return;
            } else {
                setDepositSuccessView(false, code, false);
            }
        }

        function startDeposit15mTimer() {
            var code = getOpenDepositCode();
            if (code && typeof isProductDeposited === "function" && isProductDeposited({ "Mã": code })) {
                setDepositSuccessView(true, code);
                return;
            }
            setDepositSuccessView(false, code);
            var qrCard = depModal ? depModal.querySelector(".tsd-qr-card") : null;
            if (!qrCard) return;
            var bar = document.getElementById("uDepTimerBar");
            if (!bar) {
                bar = document.createElement("div");
                bar.id = "uDepTimerBar";
                bar.className = "u-dep-timer-bar";
                bar.innerHTML = '<span>⏳ Lệnh giữ vợt có hiệu lực tối thiểu <strong>15 phút</strong></span><span class="u-dep-timer-badge" id="uDepTimerText">15:00</span>';
                qrCard.insertAdjacentElement("beforebegin", bar);
            }
            if (depInterval) clearInterval(depInterval);
            depDeadline = Date.now() + 15 * 60 * 1000;
            function tick() {
                var rem = Math.max(0, Math.floor((depDeadline - Date.now()) / 1000));
                var mm = String(Math.floor(rem / 60)).padStart(2, "0");
                var ss = String(rem % 60).padStart(2, "0");
                var txtEl = document.getElementById("uDepTimerText");
                if (txtEl) txtEl.textContent = rem > 0 ? (mm + ":" + ss) : "Hết 15p";
                if (rem <= 0 && depInterval) clearInterval(depInterval);
            }
            tick();
            depInterval = setInterval(tick, 1000);

            if (depWatchInterval) clearInterval(depWatchInterval);
            depWatchInterval = setInterval(function() {
                if (!depModal.classList.contains("is-open")) return;
                if (typeof loadDepositStatuses === "function") loadDepositStatuses();
                checkDepositConfirmedUI();
            }, 4000);
        }
        if (depModal && typeof MutationObserver !== "undefined") {
            new MutationObserver(function() {
                if (depModal.classList.contains("is-open")) startDeposit15mTimer();
                else {
                    window._tsportWaitingDepositCode = "";
                    if (depInterval) { clearInterval(depInterval); depInterval = null; }
                    if (depWatchInterval) { clearInterval(depWatchInterval); depWatchInterval = null; }
                }
            }).observe(depModal, { attributes: true, attributeFilter: ["class"] });
        }

        // Remove any old floating AI dock if cached; AI triggers live cleanly inline in Storefront Hero & Detail View
        var oldDock = document.getElementById("uBottomDock");
        if (oldDock) oldDock.remove();

        // Make TikTok & Zalo floating logos freely draggable anywhere on screen (Touch + Mouse!)
        function makeFreeDraggable(el, storageKey) {
            if (!el) return;
            el.setAttribute("draggable", "false");
            el.querySelectorAll("img, svg, span").forEach(function(ch) { ch.setAttribute("draggable", "false"); });
            el.addEventListener("dragstart", function(e) { e.preventDefault(); });

            try {
                var saved = JSON.parse(localStorage.getItem(storageKey) || "null");
                if (saved && typeof saved.left === "number" && typeof saved.top === "number") {
                    el.style.setProperty("bottom", "auto", "important");
                    el.style.setProperty("right", "auto", "important");
                    el.style.setProperty("left", Math.max(8, Math.min(window.innerWidth - 52, saved.left)) + "px", "important");
                    el.style.setProperty("top", Math.max(54, Math.min(window.innerHeight - 54, saved.top)) + "px", "important");
                }
            } catch (_) {}

            var dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0, activePtr = null;

            function onStart(clientX, clientY, pointerId) {
                dragging = true;
                moved = false;
                activePtr = pointerId;
                var rect = el.getBoundingClientRect();
                startX = clientX;
                startY = clientY;
                origLeft = rect.left;
                origTop = rect.top;
                el.style.setProperty("bottom", "auto", "important");
                el.style.setProperty("right", "auto", "important");
                el.style.setProperty("left", origLeft + "px", "important");
                el.style.setProperty("top", origTop + "px", "important");
                el.classList.add("is-dragging");
                if (pointerId !== null && typeof el.setPointerCapture === "function") {
                    try { el.setPointerCapture(pointerId); } catch (_) {}
                }
            }

            function onMove(clientX, clientY, ev) {
                if (!dragging) return;
                var dx = clientX - startX;
                var dy = clientY - startY;
                if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
                if (!moved) return;
                if (ev && ev.cancelable) ev.preventDefault();
                var rect = el.getBoundingClientRect();
                var nx = Math.max(6, Math.min(window.innerWidth - rect.width - 6, origLeft + dx));
                var ny = Math.max(52, Math.min(window.innerHeight - rect.height - 6, origTop + dy));
                el.style.setProperty("left", nx + "px", "important");
                el.style.setProperty("top", ny + "px", "important");
            }

            function onEnd() {
                if (!dragging) return;
                dragging = false;
                el.classList.remove("is-dragging");
                if (activePtr !== null && typeof el.releasePointerCapture === "function") {
                    try { el.releasePointerCapture(activePtr); } catch (_) {}
                }
                activePtr = null;
                if (moved) {
                    var rect = el.getBoundingClientRect();
                    // Snap smoothly to nearest left/right vertical edge like iPhone AssistiveTouch
                    var snapLeft = (rect.left + rect.width / 2 < window.innerWidth / 2)
                        ? 8
                        : Math.max(8, window.innerWidth - rect.width - 8);
                    var snapTop = Math.max(54, Math.min(window.innerHeight - rect.height - 10, rect.top));
                    el.style.setProperty("left", snapLeft + "px", "important");
                    el.style.setProperty("top", snapTop + "px", "important");
                    try {
                        localStorage.setItem(storageKey, JSON.stringify({
                            left: Math.round(snapLeft),
                            top: Math.round(snapTop)
                        }));
                    } catch (_) {}
                }
            }

            if (typeof window.PointerEvent !== "undefined") {
                el.addEventListener("pointerdown", function(e) {
                    if (e.pointerType === "mouse" && e.button !== 0) return;
                    if (e.pointerType === "mouse") e.preventDefault();
                    onStart(e.clientX, e.clientY, e.pointerId);
                });
                el.addEventListener("pointermove", function(e) {
                    if (dragging && (activePtr === null || e.pointerId === activePtr)) {
                        onMove(e.clientX, e.clientY, e);
                    }
                });
                el.addEventListener("pointerup", onEnd);
                el.addEventListener("pointercancel", onEnd);
            } else {
                el.addEventListener("touchstart", function(e) {
                    if (!e.touches || !e.touches[0]) return;
                    onStart(e.touches[0].clientX, e.touches[0].clientY, null);
                }, { passive: true });
                el.addEventListener("touchmove", function(e) {
                    if (!e.touches || !e.touches[0]) return;
                    onMove(e.touches[0].clientX, e.touches[0].clientY, e);
                }, { passive: false });
                el.addEventListener("touchend", onEnd);
                el.addEventListener("touchcancel", onEnd);

                el.addEventListener("mousedown", function(e) {
                    if (e.button !== 0) return;
                    e.preventDefault();
                    onStart(e.clientX, e.clientY, null);
                });
                window.addEventListener("mousemove", function(e) {
                    if (dragging) onMove(e.clientX, e.clientY, e);
                });
                window.addEventListener("mouseup", onEnd);
            }

            el.addEventListener("click", function(e) {
                if (moved) {
                    e.preventDefault();
                    e.stopPropagation();
                    moved = false;
                }
            }, true);
        }

        makeFreeDraggable(document.getElementById("tiktokFloat"), "tsport_free_tiktok_v2");
        makeFreeDraggable(document.getElementById("zaloFloat"), "tsport_free_zalo_v2");

        // Inject Hero Banner + Quick Filter Pills + Bottom 3-step Deposit Trust Section
        var mainStage = document.querySelector(".main-stage");
        if (mainStage && !document.getElementById("uHeroSection")) {
            var heroHtml =
                '<section id="uHeroSection" class="u-hero">' +
                    '<div class="u-hero-left">' +
                        '<h2 class="u-hero-title">Vợt Cầu Lông Lướt — Tuyển Chọn Từng Cây</h2>' +
                        '<p class="u-hero-desc">Ảnh thật 100% không chỉnh sửa. Cọc giữ vợt 35k hoặc thanh toán trực tiếp, kiểm tra hàng trước khi nhận.</p>' +
                        '<div class="u-hero-ctas" style="margin-top:0;">' +
                            '<button type="button" class="u-hero-cta-main" id="uHeroAiBtn"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-3px;margin-right:6px" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>Tư vấn &amp; Chat AI</button>' +
                            '<a class="u-hero-cta-sub" href="https://zalo.me/0395364443" target="_blank" rel="noopener noreferrer">💬 Nhắn Zalo</a>' +
                        '</div>' +
                    '</div>' +
                    '<div class="u-hero-stats">' +
                        '<div class="u-stat-box"><div class="u-stat-val" id="uHeroStockVal">--</div><div class="u-stat-lbl">Cây vợt sẵn kho</div></div>' +
                        '<div class="u-stat-box is-clickable is-rating-highlight" id="uHeroReviewsStat" title="Bấm để xem đánh giá khách hàng"><div class="u-stat-val" id="uHeroRatingVal">-- ★</div><div class="u-stat-lbl" id="uHeroRatingLbl">Đang tải đánh giá →</div></div>' +
                        '<button type="button" class="u-stat-box is-clickable is-compare-highlight" id="uOpenCompareHubBtn" title="Mở công cụ so sánh 2–4 cây vợt"><div class="u-stat-val">⚖️ So sánh vợt</div><div class="u-stat-lbl">Biểu đồ &amp; đối chiếu 2–4 cây →</div></button>' +
                        '<button type="button" class="u-stat-box is-clickable is-string-highlight" id="uOpenStringGuideBtn" title="Xem bảng lực căng &amp; chọn cước"><div class="u-stat-val">🧵 Thông tin cước</div><div class="u-stat-lbl">Lực căng &amp; cước theo lối chơi →</div></button>' +
                    '</div>' +
                '</section>';

            mainStage.insertAdjacentHTML("afterbegin", heroHtml);

            var heroStockInitEl = document.getElementById("uHeroStockVal");
            if (heroStockInitEl && typeof products !== "undefined" && Array.isArray(products) && products.length) {
                var availInit = products.filter(function(p) {
                    return !/đã bán|da ban/i.test(String(p["Tình trạng vợt"] || "") + " " + String(p["Giá"] || ""));
                }).length;
                heroStockInitEl.textContent = String(availInit);
            }

            document.getElementById("uHeroAiBtn").onclick = function() {
                document.getElementById("uAiBackdrop").classList.add("is-open");
            };
            var rStat = document.getElementById("uHeroReviewsStat");
            if (rStat) rStat.onclick = function() {
                var openAll = document.getElementById("tsrOpenAllBtn");
                if (openAll) openAll.click();
            };

            document.getElementById("uOpenCompareHubBtn").onclick = function() {
                window._tsportCompareReturnProduct = null;
                if (typeof window.openComparePage === "function") window.openComparePage();
                else if (typeof openSmartCompareModal === "function") openSmartCompareModal();
            };
            document.getElementById("uOpenStringGuideBtn").onclick = function() {
                var strBodyEl = document.getElementById("uStrPageBody");
                if (strBodyEl && !strBodyEl.innerHTML.trim()) {
                    var sg = document.querySelector("#uStringGuideBackdrop .u-ai-body");
                    if (sg) strBodyEl.innerHTML = sg.innerHTML;
                }
                document.body.classList.remove("is-compare-page", "is-detail-open");
                document.body.classList.add("is-string-page");
                window.scrollTo({ top: 0, behavior: "smooth" });
            };

            // Default Mobile Layout: Mẫu 1 (Compact Hero + Single Filter Toggle Bar)
            (function initMobileLayoutDefault() {
                document.body.classList.add("ts-mb-1");
                var filtersEl = document.querySelector(".filters");
                if (filtersEl && !document.getElementById("tsMbFilterToggleBar")) {
                    var bar = document.createElement("div");
                    bar.id = "tsMbFilterToggleBar";
                    bar.className = "ts-mb-filter-bar";
                    bar.innerHTML =
                        '<button type="button" class="ts-mb-filter-toggle" id="tsMbFilterToggleBtn">' +
                            '<span>🎛️ Bộ lọc &amp; Sắp xếp</span>' +
                            '<span class="ts-mb-filter-arrow" id="tsMbFilterArrow">▾</span>' +
                        '</button>';
                    filtersEl.parentNode.insertBefore(bar, filtersEl);
                    document.getElementById("tsMbFilterToggleBtn").onclick = function() {
                        var isOpen = document.body.classList.toggle("ts-mb-filters-open");
                        var arr = document.getElementById("tsMbFilterArrow");
                        if (arr) arr.textContent = isOpen ? "▴" : "▾";
                    };
                }
            })();

            if (!document.getElementById("uStringWorkspace")) {
                var sgBody = document.querySelector("#uStringGuideBackdrop .u-ai-body");
                var wsStr =
                    '<section id="uStringWorkspace" class="u-workspace">' +
                        '<div class="u-ws-topbar">' +
                            '<button type="button" class="u-ws-back" id="uStrBackBtn">← Quay lại danh sách vợt</button>' +
                            '<h2 style="margin:0;font-size:18px;font-weight:700;color:var(--u-text);">🧵 Thông tin Cước &amp; Lực căng chuẩn</h2>' +
                        '</div>' +
                        '<div id="uStrPageBody" class="u-cw-table-panel" style="padding:18px;">' + (sgBody ? sgBody.innerHTML : '') + '</div>' +
                    '</section>' +
                    '<section id="uCompareWorkspace" class="u-workspace">' +
                        '<div class="u-ws-topbar">' +
                            '<div class="u-ws-actions-row">' +
                                '<button type="button" class="u-ws-back" id="uCmpPageBackBtn">← Quay lại danh sách vợt</button>' +
                                '<button type="button" class="u-cmp-add-btn" id="uCmpPageAddBtn">+ Thêm vợt thứ 4</button>' +
                            '</div>' +
                            '<h2 style="margin:0;font-size:17px;font-weight:700;color:var(--u-text);">⚖️ So sánh vợt &amp; Biểu đồ chỉ số</h2>' +
                        '</div>' +
                        '<div id="uCmpPageBody"></div>' +
                    '</section>';
                mainStage.insertAdjacentHTML("beforeend", wsStr);
                document.getElementById("uStrBackBtn").onclick = function() {
                    document.body.classList.remove("is-string-page");
                };
                document.getElementById("uCmpPageBackBtn").onclick = function() {
                    document.body.classList.remove("is-compare-page");
                    if (window._tsportCompareReturnProduct && typeof window.showDetail === "function") {
                        var retProd = window._tsportCompareReturnProduct;
                        window._tsportCompareReturnProduct = null;
                        window.showDetail(retProd);
                    } else if (typeof closeDetail === "function") {
                        closeDetail();
                    }
                };
            }

            var trustHtml =
                '<section class="u-trust-section">' +
                    '<div class="u-trust-head">' +
                        '<div class="u-trust-title">Quy trình mua &amp; đặt cọc giữ vợt tại TSPORT</div>' +
                        '<button type="button" class="u-nav-btn" id="uTrustReviewsBtn">Xem toàn bộ đánh giá khách hàng →</button>' +
                    '</div>' +
                    '<div class="u-trust-grid">' +
                        '<div class="u-trust-card"><div class="u-trust-step">1</div><h4>Xem ảnh thật &amp; thông số</h4><p>Bấm vào từng cây vợt để xem toàn bộ ảnh chụp chi tiết, tình trạng cước và bảng chỉ số công/thủ.</p></div>' +
                        '<div class="u-trust-card"><div class="u-trust-step">2</div><h4>Đặt cọc giữ vợt 35k</h4><p>Quét mã VietQR MBBank ngay trên web, điền tên và SĐT. Shop xác nhận là vợt khóa giữ riêng cho bạn.</p></div>' +
                        '<div class="u-trust-card"><div class="u-trust-step">3</div><h4>Kiểm tra hàng &amp; nhận vợt</h4><p>Nhận hàng kiểm tra đúng mô tả, đúng ảnh chụp thực tế rồi mới thanh toán phần còn lại.</p></div>' +
                    '</div>' +
                '</section>';
            mainStage.insertAdjacentHTML("beforeend", trustHtml);
            document.getElementById("uTrustReviewsBtn").onclick = function() {
                var openAll = document.getElementById("tsrOpenAllBtn");
                if (openAll) openAll.click();
            };
        }

        // AI Advisor Modal
        var modalHtml = '' +
        '<div id="uAiBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Tư vấn chọn vợt AI">' +
            '<div class="u-ai-dialog">' +
                '<div class="u-ai-head">' +
                    '<div class="u-ai-title">Tư vấn chọn vợt TSPORT</div>' +
                    '<button type="button" class="u-ai-close" id="uAiCloseBtn" aria-label="Đóng">✕</button>' +
                '</div>' +
                '<div class="u-ai-tabs">' +
                    '<button type="button" class="u-ai-tab is-active" data-tab="wizard">Tư vấn thông minh</button>' +
                    '<button type="button" class="u-ai-tab" data-tab="chat">Chat AI hỏi đáp</button>' +
                '</div>' +
                '<div class="u-ai-body">' +
                    '<div id="uAiPanelWizard" class="u-ai-panel is-active">' +
                        '<div class="u-ai-group"><span class="u-ai-label">1. Trình độ của bạn</span><div class="u-ai-chips" data-group="level">' +
                            '<button type="button" class="u-ai-chip is-selected" data-val="new">Mới chơi / Cổ tay yếu</button>' +
                            '<button type="button" class="u-ai-chip" data-val="mid">Trung bình</button>' +
                            '<button type="button" class="u-ai-chip" data-val="mid-pro">Trung bình khá</button>' +
                            '<button type="button" class="u-ai-chip" data-val="pro">Khá / Tay khỏe</button>' +
                        '</div></div>' +
                        '<div class="u-ai-group"><span class="u-ai-label">2. Bạn hay đánh</span><div class="u-ai-chips" data-group="format">' +
                            '<button type="button" class="u-ai-chip is-selected" data-val="doubles">Đánh đôi (xoay nhanh)</button>' +
                            '<button type="button" class="u-ai-chip" data-val="singles">Đánh đơn (đầm, sâu cầu)</button>' +
                            '<button type="button" class="u-ai-chip" data-val="both">Cả đơn &amp; đôi</button>' +
                        '</div></div>' +
                        '<div class="u-ai-group"><span class="u-ai-label">3. Lối đánh yêu thích</span><div class="u-ai-chips" data-group="style">' +
                            '<button type="button" class="u-ai-chip is-selected" data-val="all">Công thủ toàn diện</button>' +
                            '<button type="button" class="u-ai-chip" data-val="attack">Thiên công / Đập cầu</button>' +
                            '<button type="button" class="u-ai-chip" data-val="speed">Phản tạt / Tốc độ lưới</button>' +
                            '<button type="button" class="u-ai-chip" data-val="control">Điều cầu / Kỹ thuật</button>' +
                        '</div></div>' +
                        '<div class="u-ai-group"><span class="u-ai-label">4. Tình trạng cổ tay</span><div class="u-ai-chips" data-group="care">' +
                            '<button type="button" class="u-ai-chip is-selected" data-val="ok">Tay bình thường</button>' +
                            '<button type="button" class="u-ai-chip" data-val="sore">Hay đau / mỏi cổ tay</button>' +
                        '</div></div>' +
                        '<div class="u-ai-group"><span class="u-ai-label">5. Ngân sách dự kiến</span><div class="u-ai-chips" data-group="budget">' +
                            '<button type="button" class="u-ai-chip" data-val="under1000">Dưới 1 triệu</button>' +
                            '<button type="button" class="u-ai-chip is-selected" data-val="1000to2000">1 – 2 triệu</button>' +
                            '<button type="button" class="u-ai-chip" data-val="over2000">Trên 2 triệu</button>' +
                            '<button type="button" class="u-ai-chip" data-val="all">Tất cả tầm giá</button>' +
                        '</div></div>' +
                        '<button type="button" id="uAiFindBtn" class="u-ai-submit">Chấm điểm &amp; Tìm vợt hợp nhất</button>' +
                        '<div id="uAiWizardResults" class="u-ai-results"></div>' +
                    '</div>' +
                    '<div id="uAiPanelChat" class="u-ai-panel">' +
                        '<div class="u-chat-log" id="uChatLog">' +
                            '<div class="u-chat-msg is-bot">Chào bạn! Bạn cứ mô tả trình độ, lối đánh hoặc tầm giá (VD: <em>"Tay yếu thích đập cầu dưới 2 triệu"</em> hoặc hỏi tên dòng vợt như <em>"Astrox", "Halbertec"</em>), mình sẽ lọc đúng cây đang còn hàng tại TSPORT cho bạn.</div>' +
                        '</div>' +
                        '<div class="u-chat-prompts">' +
                            '<button type="button" class="u-chat-prompt-btn">Tay yếu thích công dưới 1.5tr</button>' +
                            '<button type="button" class="u-chat-prompt-btn">Công thủ toàn diện 1-2 triệu</button>' +
                            '<button type="button" class="u-chat-prompt-btn">Astrox đập cầu</button>' +
                        '</div>' +
                        '<form class="u-chat-form" id="uChatForm">' +
                            '<input type="text" id="uChatInput" class="u-chat-input" placeholder="Nhập câu hỏi chọn vợt..." maxlength="240">' +
                            '<button type="submit" class="u-chat-send">Gửi</button>' +
                        '</form>' +
                    '</div>' +
                '</div>' +
            '</div>' +
        '</div>';

        document.body.insertAdjacentHTML("beforeend", modalHtml);

        // String & Tension Guide Modal (#uStringGuideBackdrop)
        if (!document.getElementById("uStringGuideBackdrop")) {
            var sgHtml =
                '<div id="uStringGuideBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Thông tin cước & Lực căng">' +
                    '<div class="u-ai-dialog">' +
                        '<div class="u-ai-head">' +
                            '<div class="u-ai-title">🧵 Thông tin Cước &amp; Lực căng chuẩn</div>' +
                            '<button type="button" class="u-ai-close" id="uSgCloseBtn" aria-label="Đóng">✕</button>' +
                        '</div>' +
                        '<div class="u-ai-body">' +
                            '<div class="u-str-sec">' +
                                '<h4 class="u-str-h">1. Bảng lực căng theo trình độ</h4>' +
                                '<p class="u-str-desc">Chọn đúng mức cân giúp cầu đi thoát tay, chuẩn điểm rơi và tránh chấn thương cổ tay hoặc sập khung.</p>' +
                                '<div class="u-str-level-grid">' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Newbie</span><span class="u-str-level-val">18 – 21 lbs (8 – 9,5 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Yếu</span><span class="u-str-level-val">20 – 22 lbs (9 – 10 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Trung bình yếu</span><span class="u-str-level-val">21 – 23 lbs (9,5 – 10,5 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Trung bình</span><span class="u-str-level-val">22 – 24 lbs (10 – 11 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Trung bình khá</span><span class="u-str-level-val">23 – 26 lbs (10,5 – 12 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Khá</span><span class="u-str-level-val">25 – 27 lbs (11,5 – 12 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Bán chuyên</span><span class="u-str-level-val">26 – 28 lbs (12 – 12,5 kg)</span></div>' +
                                    '<div class="u-str-level-card"><span class="u-str-level-name">Chuyên nghiệp</span><span class="u-str-level-val">27 – 30+ lbs (12 – 13,5+ kg)</span></div>' +
                                '</div>' +
                            '</div>' +
                            '<div class="u-str-sec">' +
                                '<h4 class="u-str-h">2. Cước theo lối chơi</h4>' +
                                '<p class="u-str-desc">Cước mỏng nảy và nổ tiếng hơn nhưng nhanh đứt; cước dày bền và dễ kiểm soát hơn.</p>' +
                                '<div class="u-str-table-wrap">' +
                                    '<table class="u-str-table">' +
                                        '<thead><tr><th>Lối chơi</th><th>Cỡ dây</th><th>Cần gì ở cước</th><th>Cước gợi ý</th></tr></thead>' +
                                        '<tbody>' +
                                            '<tr><td><strong>Tấn công</strong></td><td>0,61 – 0,66 mm</td><td>Nảy, tiếng nổ to, đập cầu uy lực</td><td>Yonex BG66 Ultimax, Yonex Exbolt 63, VS VX63, Li-Ning LT66</td></tr>' +
                                            '<tr><td><strong>Tốc độ, đánh đôi</strong></td><td>0,63 – 0,66 mm</td><td>Nảy nhanh, trả cầu gọn, đôi công</td><td>Yonex BG66 Ultimax, Yonex Exbolt 63, VS VX63, Mizuno MZ63 Supreme Force</td></tr>' +
                                            '<tr><td><strong>Điều cầu</strong></td><td>0,65 – 0,68 mm</td><td>Kiểm soát, cảm giác cầu rõ, bỏ nhỏ chính xác</td><td>Yonex BG66 Force, Yonex Aerobite, VS VX66, VS VX61</td></tr>' +
                                            '<tr><td><strong>Phòng thủ</strong></td><td>0,65 – 0,70 mm</td><td>Kiểm soát, êm tay khi đỡ cầu nặng</td><td>Yonex Skyarc, Kizuna Z69, VS VX66, Yonex BG66 Force</td></tr>' +
                                            '<tr><td><strong>Toàn diện</strong></td><td>0,65 – 0,68 mm</td><td>Cân bằng độ nảy, kiểm soát và độ bền</td><td>Yonex Exbolt 68, Yonex Exbolt 65, VS VX66, Li-Ning L67</td></tr>' +
                                            '<tr><td><strong>Đánh nhiều, hay đứt cước</strong></td><td>0,68 – 0,70 mm</td><td>Bền lâu, ít phải đan lại</td><td>Kizuna Z69, Li-Ning No.7, Victor VBS-70P, Yonex Exbolt 68</td></tr>' +
                                        '</tbody>' +
                                    '</table>' +
                                '</div>' +
                            '</div>' +
                            '<div class="u-str-sec">' +
                                '<h4 class="u-str-h">3. Cách chọn cước chuẩn</h4>' +
                                '<div class="u-str-tips">' +
                                    '<div class="u-str-tip-card"><strong>Cỡ dây</strong>Mỏng (0,58 – 0,65 mm) nảy, nổ tiếng, cảm giác cầu rõ nhưng nhanh đứt; dày (0,68 – 0,70 mm) bền, êm, hợp người mới và người đánh nhiều.</div>' +
                                    '<div class="u-str-tip-card"><strong>Theo lối đánh</strong>Thích đập cầu chọn cước nảy, tiếng nổ to (BG66 Ultimax, Exbolt 63, N61); thích điều cầu, phòng thủ chọn cước kiểm soát tốt (Skyarc, Aerobite, VBS-68).</div>' +
                                    '<div class="u-str-tip-card"><strong>Lực căng quan trọng không kém loại cước</strong>Căng thấp cầu đi xa, ít mỏi; căng cao cầu sắc, chính xác nhưng cần lực cổ tay và kỹ thuật tốt.</div>' +
                                    '<div class="u-str-tip-card"><strong>Đi cùng vợt</strong>Không căng vượt mức tối đa ghi trên thân vợt &amp; thông số 3 web. Cần đan sẵn khi đặt cọc, ghi chú số kg để shop căn chuẩn.</div>' +
                                '</div>' +
                            '</div>' +
                        '</div>' +
                    '</div>' +
                '</div>';
            document.body.insertAdjacentHTML("beforeend", sgHtml);
            var sgBackdrop = document.getElementById("uStringGuideBackdrop");
            document.getElementById("uSgCloseBtn").onclick = function() { sgBackdrop.classList.remove("is-open"); };
            sgBackdrop.addEventListener("click", function(e) { if (e.target === sgBackdrop) sgBackdrop.classList.remove("is-open"); });
        }

        // Feedback / Bug Report Modal (#uFeedbackBackdrop)
        if (!document.getElementById("uFeedbackBackdrop")) {
            var fbHtml =
                '<div id="uFeedbackBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="Báo cáo & Góp ý">' +
                    '<div class="u-ai-dialog" style="max-width:460px;">' +
                        '<div class="u-ai-head">' +
                            '<div class="u-ai-title">📩 Báo cáo lỗi &amp; Góp ý TSPORT</div>' +
                            '<button type="button" class="u-ai-close" id="uFbCloseBtn" aria-label="Đóng">✕</button>' +
                        '</div>' +
                        '<div class="u-ai-body">' +
                            '<form id="uFbForm" style="display:flex;flex-direction:column;gap:12px;">' +
                                '<div class="u-ai-group"><span class="u-ai-label">Chủ đề</span>' +
                                    '<div class="u-ai-chips" id="uFbKinds">' +
                                        '<button type="button" class="u-ai-chip is-selected" data-kind="Góp ý giao diện">Góp ý giao diện</button>' +
                                        '<button type="button" class="u-ai-chip" data-kind="Báo lỗi web">Báo lỗi web</button>' +
                                        '<button type="button" class="u-ai-chip" data-kind="Hỏi tìm vợt">Hỏi tìm vợt</button>' +
                                    '</div>' +
                                '</div>' +
                                '<div><label class="u-ai-label" for="uFbContact">SĐT / Zalo của bạn (tùy chọn)</label>' +
                                '<input id="uFbContact" type="text" class="u-chat-input" style="width:100%;" maxlength="60" placeholder="VD: 0912345678 (để shop phản hồi lại)"></div>' +
                                '<div><label class="u-ai-label" for="uFbMsg">Nội dung chi tiết *</label>' +
                                '<textarea id="uFbMsg" class="u-chat-input" style="width:100%;min-height:92px;padding:10px 12px;resize:vertical;" maxlength="500" placeholder="Bạn thấy chỗ nào chưa tiện, lỗi gì hoặc cần tìm cây vợt nào..." required></textarea></div>' +
                                '<button type="submit" id="uFbSubmitBtn" class="u-ai-submit">Gửi báo cáo / góp ý cho shop</button>' +
                                '<div id="uFbStatus" style="font-size:13px;font-weight:600;color:var(--u-accent-ink);display:none;"></div>' +
                            '</form>' +
                        '</div>' +
                    '</div>' +
                '</div>';
            document.body.insertAdjacentHTML("beforeend", fbHtml);

            var fbBackdrop = document.getElementById("uFeedbackBackdrop");
            var openFbBtn = document.getElementById("uOpenFeedbackBtn");
            if (openFbBtn) openFbBtn.onclick = function() { fbBackdrop.classList.add("is-open"); };
            document.getElementById("uFbCloseBtn").onclick = function() { fbBackdrop.classList.remove("is-open"); };
            fbBackdrop.addEventListener("click", function(e) { if (e.target === fbBackdrop) fbBackdrop.classList.remove("is-open"); });

            document.querySelectorAll("#uFbKinds .u-ai-chip").forEach(function(ch) {
                ch.onclick = function() {
                    document.querySelectorAll("#uFbKinds .u-ai-chip").forEach(function(x) { x.classList.remove("is-selected"); });
                    ch.classList.add("is-selected");
                };
            });

            document.getElementById("uFbForm").onsubmit = async function(e) {
                e.preventDefault();
                var msgEl = document.getElementById("uFbMsg");
                var msg = msgEl.value.trim();
                if (!msg) return;
                var kindEl = document.querySelector("#uFbKinds .u-ai-chip.is-selected");
                var kind = kindEl ? kindEl.dataset.kind : "Góp ý";
                var contact = document.getElementById("uFbContact").value.trim();
                var btn = document.getElementById("uFbSubmitBtn");
                var st = document.getElementById("uFbStatus");
                btn.disabled = true;
                btn.textContent = "⏳ Đang gửi...";
                var endpoint = window.TSPORT_GEMINI_ENDPOINT
                    || (typeof TSPORT_DEPOSIT_CONFIG !== "undefined" && TSPORT_DEPOSIT_CONFIG.appsScriptWebhookUrl ? TSPORT_DEPOSIT_CONFIG.appsScriptWebhookUrl : "")
                    || (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl ? TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl : "");
                try {
                    if (endpoint) {
                        await fetch(endpoint, {
                            method: "POST",
                            mode: "no-cors",
                            headers: { "Content-Type": "text/plain;charset=utf-8" },
                            body: JSON.stringify({ action: "feedback", kind: kind, contact: contact, message: msg, page: window.location.href })
                        });
                    }
                    msgEl.value = "";
                    st.style.display = "block";
                    st.textContent = "✓ Cảm ơn bạn! Góp ý đã được gửi thẳng tới shop.";
                } catch (_) {
                    st.style.display = "block";
                    st.textContent = "Đã ghi nhận góp ý. Bạn có thể nhắn thêm qua Zalo 0395.364.443.";
                } finally {
                    btn.disabled = false;
                    btn.textContent = "Gửi báo cáo / góp ý cho shop";
                }
            };
        }

        var backdrop = document.getElementById("uAiBackdrop");
        document.getElementById("uAiCloseBtn").onclick = function() {
            backdrop.classList.remove("is-open");
            if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
        };
        backdrop.addEventListener("click", function(e) {
            if (e.target === backdrop) {
                backdrop.classList.remove("is-open");
                if (typeof window.tsSwitchView === "function") window.tsSwitchView("home", true);
            }
        });

        document.querySelectorAll(".u-ai-tab").forEach(function(tab) {
            tab.onclick = function() {
                document.querySelectorAll(".u-ai-tab").forEach(function(t) { t.classList.remove("is-active"); });
                document.querySelectorAll(".u-ai-panel").forEach(function(p) { p.classList.remove("is-active"); });
                tab.classList.add("is-active");
                document.getElementById(tab.dataset.tab === "wizard" ? "uAiPanelWizard" : "uAiPanelChat").classList.add("is-active");
            };
        });

        document.querySelectorAll(".u-ai-chips").forEach(function(group) {
            group.querySelectorAll(".u-ai-chip").forEach(function(chip) {
                chip.onclick = function() {
                    group.querySelectorAll(".u-ai-chip").forEach(function(c) { c.classList.remove("is-selected"); });
                    chip.classList.add("is-selected");
                };
            });
        });

        function buildIdealProfile(opts) {
            var lvMap = { "new": 1, "mid": 3, "mid-pro": 5, "pro": 7 };
            var li = lvMap[opts.level] || 3;
            var format = opts.format || "both";
            var style = opts.style || "all";
            var care = opts.care || "ok";

            // Điểm cân bằng lý tưởng: 0 = nhẹ đầu, 1 = cân bằng, 2 = hơi nặng đầu, 3 = nặng đầu
            var balMap = { "attack": 3, "speed": 0, "control": 1, "all": 1 };
            var bal = balMap[style] !== undefined ? balMap[style] : 1;
            if (style === "all" && format === "singles") bal = 1.8;
            if (style === "attack" && format === "doubles" && li < 7) bal = 2.4;
            if (style === "control" && format === "singles") bal = 1.5;
            if (li <= 2 && bal > 2) bal = 2; // Mới chơi tránh vợt quá nặng đầu

            // Độ cứng lý tưởng: 0 = dẻo, 1 = trung bình, 2 = cứng, 3 = siêu cứng
            var st = li <= 2 ? 0.5 : (li <= 4 ? 1.0 : (li <= 6 ? 1.8 : 2.5));
            if (care === "sore") st = Math.max(0, st - 1.0);

            // Trọng lượng lý tưởng
            var weights = (care === "sore" || li <= 2) ? ["4U", "5U", "F"]
                : (li >= 5 && (style === "attack" || format === "singles")) ? ["3U", "4U"]
                : ["4U", "3U"];

            // Mức căng gợi ý an toàn (kg)
            var tensionKg = li <= 2 ? "9.5 – 10.5 kg" : (li <= 4 ? "10 – 11 kg" : (li <= 6 ? "10.5 – 11.5 kg" : "11 – 12 kg"));
            if (care === "sore") tensionKg = li <= 2 ? "9 – 10 kg" : "9.5 – 10.5 kg";

            return { li: li, bal: bal, st: st, weights: weights, tensionKg: tensionKg, format: format, style: style, care: care };
        }

        function scoreRacketVotProPlus(p, opts) {
            var ip = buildIdealProfile(opts || {});
            var specInfo = getVerifiedSpecInfo(p);
            var f = specInfo.fields || {};
            var raw = String(specInfo.specText || "").toLowerCase();
            var tech = (typeof parseProductTechSpecs === "function") ? parseProductTechSpecs(p["Lối đánh"]) : {};
            var vis = (typeof computeRacketVisualMetrics === "function") ? computeRacketVisualMetrics(tech) : null;

            var stiffStr = (f["Độ cứng thân vợt"] || tech.stiffness || raw).toLowerCase();
            var balStr = (f["Điểm cân bằng"] || (vis ? vis.balanceLabel : "") || raw).toLowerCase();
            var styleStr = (f["Lối chơi phù hợp"] || tech.playStyle || raw).toLowerCase();
            var lvlStr = (f["Trình độ chơi"] || tech.level || raw).toLowerCase();
            var weightStr = (f["Trọng lượng"] || tech.weight || p["Tên vợt"] || "").toUpperCase();

            // Xác định bậc độ cứng (0..3)
            var si = /siêu cứng|extra.?stiff/.test(stiffStr) ? 3
                : (/trung bình|medium/.test(stiffStr) ? 1
                : (/dẻo|flexible/.test(stiffStr) ? 0
                : (/\bcứng\b|stiff/.test(stiffStr) ? 2 : -1)));

            // Xác định bậc cân bằng (0..3)
            var bi = /nhẹ đầu|head.?light/.test(balStr) ? 0
                : (/hơi nặng đầu|slightly/.test(balStr) ? 2
                : (/nặng đầu|head.?heavy/.test(balStr) ? 3
                : (/cân bằng|even/.test(balStr) ? 1 : -1)));
            if (bi === -1 && vis && vis.balanceMm) {
                bi = vis.balanceMm < 288 ? 0 : (vis.balanceMm <= 296 ? 1 : (vis.balanceMm <= 303 ? 2 : 3));
            }

            // Loại cứng nếu người mới/đau tay gặp siêu cứng
            if ((ip.li <= 2 || ip.care === "sore") && si === 3) {
                return { product: p, fitPct: 0, excluded: true, pos: [], neg: ["Siêu cứng, dễ gây chấn thương"], formatTag: "Đánh đơn", specInfo: specInfo, tensionKg: ip.tensionKg };
            }

            var pos = [], neg = [];
            var s = 0;

            // 1. Trình độ (25đ)
            var rMin = 2, rMax = 6;
            if (/mới chơi|newbie|nhập môn|người mới/.test(lvlStr)) { rMin = 1; rMax = 4; }
            else if (/chuyên nghiệp|bán chuyên|pro/.test(lvlStr)) { rMin = 5; rMax = 8; }
            else if (/khá|nâng cao/.test(lvlStr)) { rMin = 4; rMax = 7; }
            else if (/trung bình/.test(lvlStr)) { rMin = 2; rMax = 5; }
            if (ip.li >= rMin && ip.li <= rMax) { s += 25; pos.push("Đúng tầm trình độ"); }
            else if (ip.li < rMin) {
                var dl = rMin - ip.li;
                if (dl === 1) s += 12;
                else { s -= Math.min(20, dl * 8); neg.push("Thiết kế cho trình độ cao hơn"); }
            } else {
                var dh = ip.li - rMax;
                s += (dh === 1 ? 15 : Math.max(2, 10 - dh * 3));
            }

            // 2. Độ cứng đũa (20đ)
            if (si >= 0) {
                var ds = Math.abs(si - ip.st);
                s += Math.max(-10, 20 - ds * 10);
                if (ds <= 0.65) pos.push("Độ cứng hợp lực tay");
                else if (ds >= 1.4) neg.push(si > ip.st ? "Đũa hơi cứng so với tay" : "Đũa hơi mềm so với lực tay");
            } else { s += 8; }

            // 3. Điểm cân bằng (20đ)
            if (bi >= 0) {
                var db = Math.abs(bi - ip.bal);
                s += Math.max(-8, 20 - db * 8);
                if (db <= 0.65) pos.push("Điểm cân bằng chuẩn lối đánh");
                else if (db >= 1.8) neg.push("Điểm cân bằng chưa tối ưu lối đánh");
            } else { s += 8; }

            // 4. Lối đánh & Đơn/Đôi (15đ)
            if (ip.style === "attack" && /tấn công|thiên công|đập/.test(styleStr)) { s += 15; pos.push("Thiên công / đập cầu tốt"); }
            else if (ip.style === "speed" && /phản tạt|phòng thủ|tốc độ|lưới/.test(styleStr)) { s += 15; pos.push("Xoay nhanh, phản tạt tốt"); }
            else if (ip.style === "control" && /điều cầu|kiểm soát|kỹ thuật|cài/.test(styleStr)) { s += 15; pos.push("Điều cầu chính xác"); }
            else if (ip.style === "all" && /toàn diện|cân bằng/.test(styleStr)) { s += 15; pos.push("Công thủ toàn diện"); }
            else if (/toàn diện|cân bằng/.test(styleStr)) s += 8;

            // 5. Chấm theo 5 chỉ số Radar (20đ) + cải tiến trọng số Đơn/Đôi & Dễ đánh
            if (vis && vis.bars && vis.bars.length >= 5) {
                var bPow = vis.bars[0].score, bSpd = vis.bars[1].score, bCtrl = vis.bars[2].score, bDef = vis.bars[3].score, bForg = vis.bars[4].score;
                var wMap = {
                    "attack": { pow: 0.50, spd: 0.12, ctrl: 0.23, def: 0.15 },
                    "speed": { pow: 0.12, spd: 0.45, ctrl: 0.18, def: 0.25 },
                    "control": { pow: 0.15, spd: 0.20, ctrl: 0.50, def: 0.15 },
                    "all": { pow: 0.25, spd: 0.25, ctrl: 0.25, def: 0.25 }
                }[ip.style] || { pow: 0.25, spd: 0.25, ctrl: 0.25, def: 0.25 };

                // Tinh chỉnh thêm theo Đánh đơn vs Đánh đôi
                if (ip.format === "doubles") { wMap.spd += 0.08; wMap.def += 0.05; wMap.pow -= 0.08; wMap.ctrl -= 0.05; }
                else if (ip.format === "singles") { wMap.pow += 0.07; wMap.ctrl += 0.05; wMap.spd -= 0.07; wMap.def -= 0.05; }

                var fw = ip.li <= 2 ? 0.45 : (ip.li <= 4 ? 0.25 : (ip.li <= 6 ? 0.10 : 0.02));
                if (ip.care === "sore") fw = Math.max(fw, 0.40);
                var acc = (bPow * wMap.pow + bSpd * wMap.spd + bCtrl * wMap.ctrl + bDef * wMap.def) * (1 - fw) + bForg * fw;
                s += (acc / 10) * 20;
                if (fw >= 0.25 && bForg >= 7.5) pos.push("Dễ làm quen, trợ lực tốt");
            } else { s += 10; }

            // 6. Trọng lượng (±6đ)
            var hitW = ip.weights.find(function(w) { return weightStr.indexOf(w) !== -1; });
            if (hitW) { s += 6; if (ip.li <= 3 || ip.care === "sore") pos.push("Có bản " + hitW + " nhẹ tay"); }
            else if (/\b[2345]U\b/.test(weightStr)) { s -= 5; }

            // 7. Bảo vệ cổ tay (-12đ nếu đau tay gặp nặng đầu hoặc cứng)
            if (ip.care === "sore" && (si >= 2 || bi >= 3)) {
                s -= 12;
                neg.push("Dễ mỏi tay nếu đánh lâu");
            }

            // 8. Ngân sách
            var priceK = p._effectivePriceNum || (typeof getPriceNumber === "function" ? getPriceNumber(p["Giá"]) : 0);
            var excluded = false;
            if (opts && opts.budget && opts.budget !== "all") {
                if (opts.budget === "under1000") {
                    if (priceK > 1350) excluded = true;
                    else if (priceK <= 1050) s += 10;
                    else { s -= 6; neg.push("Nhỉnh hơn 1 triệu chút"); }
                } else if (opts.budget === "1000to2000") {
                    if (priceK < 800 || priceK > 2500) excluded = true;
                    else if (priceK >= 950 && priceK <= 2100) s += 10;
                    else { s -= 5; neg.push("Hơi lệch tầm 1–2 triệu"); }
                } else if (opts.budget === "over2000") {
                    if (priceK < 1850) excluded = true;
                    else s += 10;
                }
            } else if (opts && opts.maxPriceK && priceK) {
                if (priceK > opts.maxPriceK * 1.25) excluded = true;
                else if (priceK <= opts.maxPriceK) s += 10;
                else { s -= 5; neg.push("Hơi nhỉnh ngân sách"); }
            }

            if (opts && opts.keyword) {
                var hay = ((p["Hãng"] || "") + " " + (p["Tên vợt"] || "") + " " + (p["Mã"] || "") + " " + raw).toLowerCase();
                if (hay.indexOf(opts.keyword) !== -1) s += 38;
            }
            if (specInfo.verified3Web) s += 3;

            // Suy ra nhãn Đánh đơn / Đánh đôi của cây vợt
            var formatTag = (bi >= 2 && si >= 1 && weightStr.indexOf("5U") === -1)
                ? (bi === 3 ? "Thiên Đánh đơn / Đập cầu" : "Đơn & Đôi đều ổn")
                : (bi <= 1 ? "Hợp Đánh đôi / Phản tạt" : "Đơn & Đôi đều ổn");

            var MAX = 25 + 20 + 20 + 15 + 20 + 6 + 10 + 3;
            var fitPct = Math.max(35, Math.min(99, Math.round((s / MAX) * 100)));
            return { product: p, fitPct: fitPct, score: s, excluded: excluded, pos: pos.slice(0, 3), neg: neg.slice(0, 2), formatTag: formatTag, specInfo: specInfo, tensionKg: ip.tensionKg };
        }

        function recommendRackets(opts) {
            var list = (typeof products !== "undefined" && Array.isArray(products)) ? products : [];
            var scored = [];
            list.forEach(function(p) {
                if (typeof detectProductAccessoryType === "function" && detectProductAccessoryType(p["Lối đánh"], p["Tên vợt"])) return;
                if (typeof isProductDeposited === "function" && isProductDeposited(p)) return;
                var priceK = p._effectivePriceNum || (typeof getPriceNumber === "function" ? getPriceNumber(p["Giá"]) : 0);
                if (!priceK) return;
                var res = scoreRacketVotProPlus(p, opts);
                if (!res.excluded) scored.push(res);
            });
            scored.sort(function(a, b) { return b.fitPct - a.fitPct || b.score - a.score; });
            return scored.slice(0, 5).map(function(x) {
                x.product._lastFitResult = x;
                return x.product;
            });
        }

        function renderResultCards(items) {
            if (!items.length) return '<div class="u-ai-card-meta">Chưa thấy cây khớp 100% trong tầm giá này, bạn thử chọn "Tất cả tầm giá" hoặc nhắn Zalo 0395364443 để shop tìm giúp nhé.</div>';
            return items.map(function(p) {
                var idx = products.indexOf(p);
                var priceTxt = p._discount ? (p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : p["Giá"]);
                var fit = p._lastFitResult || null;
                var specInfo = (fit && fit.specInfo) ? fit.specInfo : getVerifiedSpecInfo(p);
                var f = specInfo.fields;
                var briefParts = [];
                if (f["Độ cứng thân vợt"]) briefParts.push("Độ cứng: " + f["Độ cứng thân vợt"]);
                if (f["Điểm cân bằng"]) briefParts.push("Cân bằng: " + f["Điểm cân bằng"]);
                var reasonHtml = "";
                if (fit) {
                    var tags = [];
                    if (fit.pos && fit.pos.length) tags.push('<span class="u-ai-fit-pos">✓ ' + escapeHTML(fit.pos[0]) + '</span>');
                    if (fit.neg && fit.neg.length) tags.push('<span class="u-ai-fit-neg">⚠ ' + escapeHTML(fit.neg[0]) + '</span>');
                    if (fit.formatTag) tags.push('<span class="u-ai-fit-fmt">' + escapeHTML(fit.formatTag) + '</span>');
                    if (tags.length) reasonHtml = '<div class="u-ai-fit-reasons">' + tags.join("") + '</div>';
                }
                return '<div class="u-ai-card" onclick="document.getElementById(\'uAiBackdrop\').classList.remove(\'is-open\'); showDetail(products[' + idx + ']);">' +
                    '<div class="u-ai-card-info">' +
                        '<div class="u-ai-card-title">' +
                            escapeHTML((p["Hãng"] || "") + " " + (p["Tên vợt"] || "")) +
                            (fit ? ' <span class="u-ai-fit-badge">' + fit.fitPct + '% Hợp</span>' : '') +
                        '</div>' +
                        '<div class="u-ai-card-meta">Mã #' + escapeHTML(p["Mã"] || "-") + ' · ' + escapeHTML(p["Tình trạng vợt"] || "") + (briefParts.length ? '<br>' + escapeHTML(briefParts.join(" · ")) : '') + '</div>' +
                        reasonHtml +
                        '<span class="u-ai-src-badge">Nguồn: Kho data' + (fit ? ' · Căng gợi ý: ' + escapeHTML(fit.tensionKg) : '') + '</span>' +
                    '</div>' +
                    '<div class="u-ai-card-price">' + escapeHTML(priceTxt) + '</div>' +
                '</div>';
            }).join("");
        }

        document.getElementById("uAiFindBtn").onclick = function() {
            var getVal = function(g, def) {
                var el = document.querySelector('.u-ai-chips[data-group="' + g + '"] .is-selected');
                return el ? el.dataset.val : def;
            };
            var opts = {
                level: getVal("level", "new"),
                format: getVal("format", "doubles"),
                style: getVal("style", "all"),
                care: getVal("care", "ok"),
                budget: getVal("budget", "1000to2000")
            };
            document.getElementById("uAiWizardResults").innerHTML = renderResultCards(recommendRackets(opts));
        };

        var currentAiProduct = null;
        var chatHistory = [];
        var lastPlayerOpts = { level: "mid", style: "all", budget: "" };

        function serializeProductForAi(p) {
            if (!p) return null;
            var info = getVerifiedSpecInfo(p);
            var priceTxt = p._discount ? (p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : p["Giá"]);
            return {
                code: p["Mã"] || "",
                brand: p["Hãng"] || "",
                name: p["Tên vợt"] || "",
                price: priceTxt || "",
                condition: p["Tình trạng vợt"] || "",
                specs3Web: info.fields,
                source: info.source
            };
        }

        function formatAiTextHtml(txt) {
            var s = String(txt || "").replace(/\r\n/g, "\n");
            var codeBlocks = [];
            s = s.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, function(_, lang, code) {
                var idx = codeBlocks.length;
                codeBlocks.push('<pre class="u-md-pre"><code>' + escapeHTML(code.replace(/\n$/, "")) + '</code></pre>');
                return "\n@@CODEBLOCK_" + idx + "@@\n";
            });

            var lines = s.split("\n");
            var htmlParts = [];
            var inUl = false;
            var inOl = false;
            var tableRows = [];

            function closeLists() {
                if (inUl) { htmlParts.push("</ul>"); inUl = false; }
                if (inOl) { htmlParts.push("</ol>"); inOl = false; }
            }
            function flushTable() {
                if (!tableRows.length) return;
                var tbl = '<div class="u-md-table-wrap"><table class="u-md-table">';
                for (var r = 0; r < tableRows.length; r++) {
                    var cells = tableRows[r].split("|").slice(1, -1);
                    if (r === 1 && cells.every(function(c) { return /^\s*:?-+:?\s*$/.test(c); })) continue;
                    var tag = r === 0 ? "th" : "td";
                    tbl += "<tr>" + cells.map(function(c) { return "<" + tag + ">" + formatInlineMd(c.trim()) + "</" + tag + ">"; }).join("") + "</tr>";
                }
                tbl += "</table></div>";
                htmlParts.push(tbl);
                tableRows = [];
            }
            function formatInlineMd(line) {
                return escapeHTML(line)
                    .replace(/`([^`]+)`/g, '<code class="u-md-code">$1</code>')
                    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
                    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
            }

            for (var i = 0; i < lines.length; i++) {
                var line = lines[i];
                var cbMatch = line.match(/^@@CODEBLOCK_(\d+)@@$/);
                if (cbMatch) {
                    closeLists(); flushTable();
                    htmlParts.push(codeBlocks[parseInt(cbMatch[1], 10)] || "");
                    continue;
                }
                if (/^\s*\|.+\|\s*$/.test(line)) {
                    closeLists();
                    tableRows.push(line.trim());
                    continue;
                } else {
                    flushTable();
                }
                var hMatch = line.match(/^\s*#{1,4}\s+(.+)$/);
                if (hMatch) {
                    closeLists();
                    htmlParts.push('<p style="font-weight:700;margin-top:6px;">' + formatInlineMd(hMatch[1]) + "</p>");
                    continue;
                }
                var ulMatch = line.match(/^\s*[-*•]\s+(.+)$/);
                if (ulMatch) {
                    if (inOl) { htmlParts.push("</ol>"); inOl = false; }
                    if (!inUl) { htmlParts.push("<ul>"); inUl = true; }
                    htmlParts.push("<li>" + formatInlineMd(ulMatch[1]) + "</li>");
                    continue;
                }
                var olMatch = line.match(/^\s*\d+[.)]\s+(.+)$/);
                if (olMatch) {
                    if (inUl) { htmlParts.push("</ul>"); inUl = false; }
                    if (!inOl) { htmlParts.push("<ol>"); inOl = true; }
                    htmlParts.push("<li>" + formatInlineMd(olMatch[1]) + "</li>");
                    continue;
                }
                closeLists();
                if (!line.trim()) {
                    htmlParts.push("");
                } else {
                    htmlParts.push("<p>" + formatInlineMd(line) + "</p>");
                }
            }
            closeLists();
            flushTable();
            return htmlParts.join("");
        }

        function evaluateRacketFit(p, opts) {
            var res = scoreRacketVotProPlus(p, opts || {});
            var notes = [];
            if (res.pos && res.pos.length) notes = notes.concat(res.pos);
            if (res.neg && res.neg.length) notes = notes.concat(res.neg);
            if (res.formatTag) notes.push(res.formatTag);
            return { fitScore: res.fitPct, notes: notes, info: res.specInfo, tensionKg: res.tensionKg };
        }

        function buildLocalContextualReply(q, opts) {
            var ql = q.toLowerCase();
            var asksForOther = /cây khác|vợt khác|mẫu khác|gợi ý|đề xuất|tư vấn thêm|nên chọn cây nào|cây nào hợp|cây nào dễ|tư vấn.*khác/.test(ql) && !/cây này|mã này/.test(ql);
            if (asksForOther) {
                var excludeCode = currentAiProduct ? String(currentAiProduct["Mã"] || "").trim().toUpperCase() : "";
                var recs = recommendRackets(opts).filter(function(x) {
                    return String(x["Mã"] || "").trim().toUpperCase() !== excludeCode;
                });
                return (recs.length
                    ? "Dựa theo trình độ &amp; nhu cầu bạn vừa chia sẻ, đây là các cây <strong>khác đang còn hàng tại TSPORT</strong> phù hợp hơn (đối chiếu 3 web):<div class=\"u-ai-results\">" + renderResultCards(recs) + "</div>"
                    : "Hiện kho chưa có cây khác khớp chính xác tiêu chí này, bạn nhắn Zalo <strong>0395364443</strong> để shop tìm giúp nhé.");
            }
            var isSuitabilityQ = /hợp không|hợp ko|hợp k\b|hợp với|được không|được khong|được ko|được k\b|ổn không|ổn ko|dễ đánh|dễ chơi|thuần|mới đánh|mới chơi|tháng|năm|trung bình|khá|tay yếu|lực tay|căng mấy|mấy kg|thế tôi/.test(ql);
            var isExplicitSearch = /tìm vợt|gợi ý.*dưới|gợi ý.*tầm|cây nào.*tầm|dưới \d|tầm \d/.test(ql);
            var target = currentAiProduct;
            if (!target || (!isSuitabilityQ && isExplicitSearch)) return null;

            if (target) {
                var res = evaluateRacketFit(target, opts);
                var info = res.info;
                var f = info.fields;
                var name = ((target["Hãng"] || "") + " " + (target["Tên vợt"] || "")).trim();
                var code = target["Mã"] || "-";
                var specSummary = [];
                if (f["Độ cứng thân vợt"]) specSummary.push("Độ cứng: <strong>" + escapeHTML(f["Độ cứng thân vợt"]) + "</strong>");
                if (f["Điểm cân bằng"]) specSummary.push("Cân bằng: <strong>" + escapeHTML(f["Điểm cân bằng"]) + "</strong>");
                if (f["Sức căng tối đa"]) specSummary.push("Sức căng tối đa: <strong>" + escapeHTML(f["Sức căng tối đa"]) + "</strong>");
                if (f["Trình độ chơi"]) specSummary.push("Trình độ: <strong>" + escapeHTML(f["Trình độ chơi"]) + "</strong>");

                var verdict = res.fitScore >= 78
                    ? "<strong>Độ phù hợp dự đoán: " + res.fitScore + "% (Khá hợp)</strong>"
                    : "<strong>Độ phù hợp dự đoán: " + res.fitScore + "% (Hơi cứng / khó thuần)</strong>";
                var tensionTip = f["Sức căng tối đa"]
                    ? "<br>• Gợi ý mức căng an toàn: <strong>" + (opts.level === "new" ? "9.5 – 10.5 kg" : (opts.level === "pro" ? "11 – 11.5 kg" : "10.5 – 11 kg")) + "</strong> (trong ngưỡng " + escapeHTML(f["Sức căng tối đa"]) + ")."
                    : "";

                var altRecs = res.fitScore < 75
                    ? recommendRackets({ level: opts.level, style: opts.style, budget: opts.budget, maxPriceK: opts.maxPriceK })
                    : [];

                return verdict + " cho <strong>" + escapeHTML(name) + " (#" + escapeHTML(code) + ")</strong>:<br>" +
                    "• " + (specSummary.length ? specSummary.join(" · ") : "Chưa đủ thông số 3 web") +
                    (res.notes.length ? "<br>• Nhận định: " + escapeHTML(res.notes.join("; ")) : "") +
                    tensionTip +
                    "<br><span class=\"u-ai-src-badge\">Nguồn: Kho data</span>" +
                    (altRecs.length ? "<br><br>Gợi ý các cây <strong>phù hợp hơn</strong> đang còn hàng tại TSPORT:<div class=\"u-ai-results\">" + renderResultCards(altRecs) + "</div>" : "");
            }
            return null;
        }

        window.openAiForProduct = function(p) {
            currentAiProduct = p || null;
            backdrop.classList.add("is-open");
            document.querySelectorAll(".u-ai-tab").forEach(function(t) { t.classList.toggle("is-active", t.dataset.tab === "chat"); });
            document.querySelectorAll(".u-ai-panel").forEach(function(pnl) { pnl.classList.toggle("is-active", pnl.id === "uAiPanelChat"); });
            if (!p) return;
            var log = document.getElementById("uChatLog");
            var name = (p["Hãng"] || "") + " " + (p["Tên vợt"] || "");
            var priceTxt = p._discount ? (p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : p["Giá"]);
            log.insertAdjacentHTML("beforeend",
                '<div class="u-chat-msg is-bot">' +
                    '<strong>Thông số đối chiếu thực tế — ' + escapeHTML(name.trim()) + ' (Mã #' + escapeHTML(p["Mã"] || "-") + ' · ' + escapeHTML(priceTxt) + ')</strong>' +
                    buildFactualSpecHtml(p) +
                '</div>'
            );
            log.scrollTop = log.scrollHeight;
        };

        function scrollFromUserQuestion(log, userEl) {
            if (!log || !userEl) return;
            requestAnimationFrame(function() {
                log.scrollTop = Math.max(0, userEl.offsetTop - log.offsetTop - 8);
            });
        }

        var isChatSending = false;

        function buildHistorySummary(hist) {
            if (!Array.isArray(hist) || hist.length <= 12) return "";
            var older = hist.slice(0, hist.length - 12);
            return older.map(function(h) {
                return (h.role === "model" ? "AI" : "Khách") + ": " + String(h.text || "").replace(/\s+/g, " ").slice(0, 80);
            }).join(" | ").slice(0, 550);
        }

        async function handleChatQuery(q, isRetry) {
            if (isChatSending) return;
            var log = document.getElementById("uChatLog");
            var sendBtn = document.querySelector("#uChatForm button[type='submit']");
            isChatSending = true;
            if (sendBtn) sendBtn.disabled = true;

            var userEl = null;
            if (!isRetry) {
                userEl = document.createElement("div");
                userEl.className = "u-chat-msg is-user";
                userEl.textContent = q;
                log.appendChild(userEl);
                chatHistory.push({ role: "user", text: q });
            }

            var ql = q.toLowerCase();
            var opts = Object.assign({}, lastPlayerOpts);
            if (/yếu|mới|nhẹ|dễ|\b[1-6]\s*tháng\b/.test(ql)) opts.level = "new";
            else if (/khỏe|cứng|chuyên|khá/.test(ql)) opts.level = "pro";
            else if (/trung bình|1 năm|2 năm/.test(ql)) opts.level = "mid";
            if (/công|đập|smash|nặng/.test(ql)) opts.style = "attack";
            else if (/thủ|phản tạt|nhanh|đôi/.test(ql)) opts.style = "speed";
            else if (/toàn diện|cân bằng/.test(ql)) opts.style = "all";
            var priceMatch = ql.match(/(\d+(?:[.,]\d+)?)\s*(?:tr|triệu|m)/);
            if (priceMatch) opts.maxPriceK = Math.round(parseFloat(priceMatch[1].replace(",", ".")) * 1000) + 150;
            else if (/dưới 1|1tr/.test(ql)) opts.budget = "under1000";
            else if (/1.*2|1\.5|1tr5|2tr|2 triệu/.test(ql)) opts.budget = "1000to2000";
            lastPlayerOpts = Object.assign({}, opts);

            var list = (typeof products !== "undefined" && Array.isArray(products)) ? products : [];
            var exactRackets = list.filter(function(p) {
                var hay = ((p["Hãng"] || "") + " " + (p["Tên vợt"] || "") + " " + (p["Mã"] || "")).toLowerCase();
                return ql.split(/\s+/).some(function(tok) { return tok.length >= 3 && hay.indexOf(tok) !== -1; });
            });
            if (exactRackets.length > 0 && /\b(yn|ln|vt|mz|vs|pro|tour|game|play|\d{2,3})\b/i.test(ql)) {
                currentAiProduct = exactRackets[0];
                opts.keyword = String(currentAiProduct["Tên vợt"] || "").toLowerCase().split(" ")[0];
            }

            // Hybrid RAG search (chỉ kích hoạt khi câu hỏi liên quan TSPORT / cầu lông / vợt / cước)
            var kbRes = (typeof window.TSPORT_KB_SEARCH === "function")
                ? window.TSPORT_KB_SEARCH(q, list, currentAiProduct, chatHistory.slice(0, -1))
                : { isProductQuery: false, tsportInStock: [], votproRackets: [], votproStrings: [] };
            var isProdQuery = kbRes.isProductQuery;
            var recs = isProdQuery ? recommendRackets(opts) : [];

            var endpoint = window.TSPORT_GEMINI_ENDPOINT
                || (typeof TSPORT_DEPOSIT_CONFIG !== "undefined" && TSPORT_DEPOSIT_CONFIG.appsScriptWebhookUrl ? TSPORT_DEPOSIT_CONFIG.appsScriptWebhookUrl : "")
                || (typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl ? TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl : "");
            var sid = "";
            try {
                sid = sessionStorage.getItem("tsport_ai_sid") || ("s_" + Math.random().toString(36).slice(2, 10));
                sessionStorage.setItem("tsport_ai_sid", sid);
            } catch (_) {}

            // Hiển thị trạng thái AI đang trả lời
            var botEl = document.createElement("div");
            botEl.className = "u-chat-msg is-bot";
            botEl.innerHTML = '<div class="u-typing-dots" aria-live="polite"><span></span><span></span><span></span><em style="font-style:normal;margin-left:4px;">AI đang suy nghĩ...</em></div>';
            log.appendChild(botEl);
            if (userEl) scrollFromUserQuestion(log, userEl);
            else log.scrollTop = log.scrollHeight;

            var historyBeforeCurrent = chatHistory.slice(0, -1);
            var recentHistory = historyBeforeCurrent.slice(-12);
            var historySummary = buildHistorySummary(historyBeforeCurrent);

            var aiSuccess = false;
            var errMsg = "";
            if (endpoint && endpoint.indexOf("/exec") !== -1) {
                try {
                    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
                    var timer = ctrl ? setTimeout(function() { ctrl.abort(); }, 20000) : null;
                    var payloadBody = {
                        action: "ai_chat",
                        model: "gemini-2.5-flash",
                        sessionId: sid,
                        query: q,
                        isProductQuery: isProdQuery,
                        currentProduct: (isProdQuery && currentAiProduct) ? Object.assign({}, serializeProductForAi(currentAiProduct), { fitScore: evaluateRacketFit(currentAiProduct, opts).fitScore }) : null,
                        candidates: isProdQuery ? kbRes.tsportInStock : [],
                        votproRackets: isProdQuery ? kbRes.votproRackets : [],
                        votproStrings: isProdQuery ? kbRes.votproStrings : [],
                        historySummary: historySummary,
                        history: recentHistory
                    };
                    var resp = await fetch(endpoint, {
                        method: "POST",
                        headers: { "Content-Type": "text/plain;charset=utf-8" },
                        signal: ctrl ? ctrl.signal : undefined,
                        body: JSON.stringify(payloadBody)
                    });
                    if (timer) clearTimeout(timer);
                    var data = await resp.json();
                    if (data && data.ok && data.reply) {
                        aiSuccess = true;
                        chatHistory.push({ role: "model", text: data.reply });
                        var cardsHtml = "";
                        if (isProdQuery && recs.length && /tìm|mua|gợi ý|đề xuất|dưới|tầm|cây nào|vợt nào|tư vấn/i.test(ql)) {
                            cardsHtml = '<div class="u-ai-results" style="margin-top:8px;">' + renderResultCards(recs.slice(0, 3)) + '</div>';
                        }
                        botEl.innerHTML = formatAiTextHtml(data.reply) + cardsHtml;
                    } else if (data && data.error) {
                        var rawErr = String(data.error);
                        errMsg = /high demand|quota|rate limit|exceeded|503|429/i.test(rawErr)
                            ? "Hệ thống AI miễn phí đang cao điểm tạm thời, bạn bấm Gửi lại sau vài giây nhé!"
                            : rawErr;
                    }
                } catch (err) {
                    errMsg = (err && err.name === "AbortError") ? "Kết nối hơi chậm (quá thời gian chờ)." : "Không thể kết nối máy chủ AI.";
                }
            } else {
                errMsg = "Chưa cấu hình endpoint AI.";
            }

            if (!aiSuccess) {
                var fallbackHtml = "";
                if (isProdQuery) {
                    var contextualReply = buildLocalContextualReply(q, opts);
                    if (contextualReply) fallbackHtml = contextualReply;
                    else if (recs.length) fallbackHtml = "Dữ liệu tại kho TSPORT khớp yêu cầu:<div class='u-ai-results'>" + renderResultCards(recs.slice(0, 3)) + "</div>";
                }
                botEl.innerHTML =
                    (fallbackHtml ? fallbackHtml + "<div style='margin-top:8px;font-size:12px;color:var(--u-text-2);'>⚠️ " + escapeHTML(errMsg || "AI tạm thời bận.") + "</div>" : "<div>⚠️ " + escapeHTML(errMsg || "AI tạm thời bận, bạn thử gửi lại nhé.") + "</div>") +
                    '<button type="button" class="u-chat-retry-btn">↻ Gửi lại</button>';
                var retryBtn = botEl.querySelector(".u-chat-retry-btn");
                if (retryBtn) {
                    retryBtn.onclick = function() {
                        botEl.remove();
                        handleChatQuery(q, true);
                    };
                }
            }

            isChatSending = false;
            if (sendBtn) sendBtn.disabled = false;
            log.scrollTop = log.scrollHeight;
        }

        document.querySelectorAll(".u-chat-prompt-btn").forEach(function(b) { b.onclick = function() { handleChatQuery(b.textContent); }; });
        document.getElementById("uChatForm").onsubmit = function(e) {
            e.preventDefault();
            if (isChatSending) return;
            var inp = document.getElementById("uChatInput");
            var val = inp.value.trim();
            if (!val) return;
            inp.value = "";
            handleChatQuery(val);
        };
    });
})();

// 4. DEEP LINKING (?vot=MA_VOT) + SHARE LINK BUTTON + COMPARE 2 RACKETS
(function initDeepLinkAndCompare() {
    var compareQueue = [];

    function syncUrlParam(code, pushEntry) {
        try {
            var u = new URL(window.location.href);
            if (code) u.searchParams.set("vot", code);
            else u.searchParams.delete("vot");
            if (pushEntry && !window._tsportHandlingPopstate) {
                if (!history.state || history.state.tsportView === "catalog") {
                    var curScroll = typeof productsScrollPosition === "number" ? productsScrollPosition : (window.scrollY || 0);
                    history.replaceState({ tsportView: "catalog", catalogScrollY: curScroll }, "", window.location.href);
                }
                history.pushState({ tsportView: code ? "detail" : "catalog", code: code || "" }, "", u.toString());
            } else {
                history.replaceState({ tsportView: code ? "detail" : "catalog", code: code || "" }, "", u.toString());
            }
        } catch (_) {}
    }

    window.addEventListener("popstate", function(ev) {
        window._tsportHandlingPopstate = true;
        try {
            var lb = document.getElementById("lightbox");
            if (lb && lb.classList.contains("show") && typeof closeLightbox === "function") {
                closeLightbox();
                return;
            }
            document.body.classList.remove("is-compare-page", "is-string-page");
            var st = ev && ev.state ? ev.state : null;
            var urlCode = "";
            try { urlCode = new URL(window.location.href).searchParams.get("vot") || ""; } catch (_) {}
            var targetCode = (st && st.tsportView === "detail" && st.code) ? st.code : urlCode;
            if (targetCode && typeof products !== "undefined" && Array.isArray(products)) {
                var found = products.find(function(p) {
                    return String(p["Mã"] || "").trim().toUpperCase() === String(targetCode).trim().toUpperCase();
                });
                if (found && typeof window.showDetail === "function") {
                    window.showDetail(found);
                    return;
                }
            }
            if (st && typeof st.catalogScrollY === "number" && typeof productsScrollPosition !== "undefined") {
                productsScrollPosition = st.catalogScrollY;
            }
            var detailEl = document.getElementById("detail");
            var isOpen = document.body.classList.contains("is-detail-open") || (detailEl && detailEl.style.display && detailEl.style.display !== "none");
            if (typeof window.closeDetail === "function" && isOpen) {
                window.closeDetail();
            }
        } finally {
            window._tsportHandlingPopstate = false;
        }
    });

    // Wrap showDetail & closeDetail to sync ?vot=... and support mobile swipe-back
    window.addEventListener("DOMContentLoaded", function() {
        if (typeof window.showDetail === "function") {
            var origShow = window.showDetail;
            window.showDetail = async function(product) {
                if (typeof window.enrichProductWith3Web === "function") window.enrichProductWith3Web(product);
                document.body.classList.remove("is-compare-page", "is-string-page");
                await origShow(product);
                var code = product && product["Mã"] ? String(product["Mã"]).trim() : "";
                var shouldPush = !window._tsportInitialDeepLink && !window._tsportHandlingPopstate;
                if (code) syncUrlParam(code, shouldPush);
                else if (shouldPush) {
                    try { history.pushState({ tsportView: "detail", code: "" }, "", window.location.href); } catch (_) {}
                }
                var ctaWrap = document.querySelector(".detail-cta-wrap");
                if (ctaWrap && code && !document.getElementById("uShareLinkBtn")) {
                    var shareBtn = document.createElement("button");
                    shareBtn.id = "uShareLinkBtn";
                    shareBtn.type = "button";
                    shareBtn.className = "copy-code-btn";
                    shareBtn.textContent = "🔗 Copy link vợt";
                    shareBtn.onclick = function() {
                        var u = new URL(window.location.href);
                        u.searchParams.set("vot", code);
                        if (typeof copyTextToClipboard === "function") {
                            copyTextToClipboard(u.toString(), function() {
                                if (typeof showCopyToast === "function") showCopyToast("✓ Đã copy link cây #" + code);
                            });
                        }
                    };
                    ctaWrap.appendChild(shareBtn);
                }
            };
        }

        if (typeof window.closeDetail === "function") {
            var origClose = window.closeDetail;
            window.closeDetail = function() {
                syncUrlParam("", false);
                return origClose();
            };
        }

        // Auto-open racket from ?vot=CODE once products load
        var urlCode = "";
        try { urlCode = new URLSearchParams(window.location.search).get("vot") || ""; } catch (_) {}
        if (urlCode) {
            var attempts = 0;
            var timer = setInterval(async function() {
                attempts++;
                if (typeof products !== "undefined" && Array.isArray(products) && products.length > 0) {
                    clearInterval(timer);
                    var target = urlCode.trim().toUpperCase();
                    var found = products.find(function(p) { return String(p["Mã"] || "").trim().toUpperCase() === target; });
                    if (found && typeof window.showDetail === "function") {
                        window._tsportInitialDeepLink = true;
                        try { await window.showDetail(found); } finally { window._tsportInitialDeepLink = false; }
                    }
                } else if (attempts > 40) {
                    clearInterval(timer);
                }
            }, 250);
        }

        // Inject Compare Bar + Modal
        document.body.insertAdjacentHTML("beforeend",
            '<div id="uCmpBar" class="u-cmp-bar">' +
                '<div class="u-cmp-slots" id="uCmpSlots"></div>' +
                '<button type="button" id="uCmpGoBtn" class="u-cmp-go" disabled>So sánh ngay</button>' +
            '</div>' +
            '<div id="uCmpBackdrop" class="u-ai-backdrop" role="dialog" aria-modal="true" aria-label="So sánh 2 cây vợt">' +
                '<div class="u-ai-dialog" style="max-width:680px;">' +
                    '<div class="u-ai-head"><div class="u-ai-title">So sánh chi tiết 2 cây vợt</div><button type="button" class="u-ai-close" id="uCmpCloseBtn">✕</button></div>' +
                    '<div class="u-ai-body" id="uCmpModalBody"></div>' +
                '</div>' +
            '</div>'
        );

        var cmpBackdrop = document.getElementById("uCmpBackdrop");
        document.getElementById("uCmpCloseBtn").onclick = function() { cmpBackdrop.classList.remove("is-open"); };
        cmpBackdrop.addEventListener("click", function(e) { if (e.target === cmpBackdrop) cmpBackdrop.classList.remove("is-open"); });

        function renderCmpBar() {
            var bar = document.getElementById("uCmpBar");
            var slots = document.getElementById("uCmpSlots");
            var goBtn = document.getElementById("uCmpGoBtn");
            if (!compareQueue.length) {
                bar.classList.remove("is-visible");
                document.body.classList.remove("is-cmp-active");
                return;
            }
            bar.classList.add("is-visible");
            document.body.classList.add("is-cmp-active");
            slots.innerHTML = compareQueue.map(function(p, idx) {
                return '<span class="u-cmp-chip">#' + escapeHTML(p["Mã"] || "") + ' ' + escapeHTML(p["Tên vợt"] || "") +
                    '<button type="button" data-rm="' + idx + '" aria-label="Bỏ">×</button></span>';
            }).join("");
            slots.querySelectorAll("button[data-rm]").forEach(function(b) {
                b.onclick = function() {
                    compareQueue.splice(Number(b.dataset.rm), 1);
                    refreshCardButtons();
                    renderCmpBar();
                };
            });
            goBtn.disabled = compareQueue.length < 2;
            goBtn.textContent = compareQueue.length >= 2
                ? ("So sánh ngay (" + compareQueue.length + "/4)")
                : "Chọn thêm 1 cây (" + compareQueue.length + "/4)";
        }

        function refreshCardButtons() {
            document.querySelectorAll(".u-card-cmp-btn").forEach(function(btn) {
                var code = btn.dataset.code;
                var picked = compareQueue.some(function(p) { return (p["Mã"] || p["Tên vợt"]) === code; });
                btn.classList.toggle("is-picked", picked);
                btn.textContent = picked ? "✓ Đã chọn" : "+ So sánh";
            });
        }

        function attachCompareButtons() {
            var cards = document.querySelectorAll("#products .card");
            cards.forEach(function(card, i) {
                if (i < 8) {
                    var img = card.querySelector("img");
                    if (img) { img.setAttribute("loading", "eager"); img.setAttribute("fetchpriority", "high"); }
                }
                if (card.querySelector(".u-card-cmp-btn")) return;
                var codeEl = card.querySelector(".card-code");
                var nameEl = card.querySelector(".name");
                var codeKey = codeEl ? codeEl.textContent.trim().replace(/^#/, "").trim() : (nameEl ? nameEl.textContent.trim() : "");
                if (!codeKey) return;
                var btn = document.createElement("button");
                btn.type = "button";
                btn.className = "u-card-cmp-btn";
                btn.dataset.code = codeKey;
                btn.textContent = "+ So sánh";
                btn.onclick = function(e) {
                    e.stopPropagation();
                    var p = (typeof products !== "undefined" ? products : []).find(function(item) {
                        return String(item["Mã"] || item["Tên vợt"] || "").trim() === codeKey;
                    });
                    if (!p) return;
                    var existingIdx = compareQueue.findIndex(function(x) { return (x["Mã"] || x["Tên vợt"]) === codeKey; });
                    if (existingIdx !== -1) {
                        compareQueue.splice(existingIdx, 1);
                    } else {
                        if (compareQueue.length >= 4) compareQueue.shift();
                        compareQueue.push(p);
                    }
                    refreshCardButtons();
                    renderCmpBar();
                };
                card.appendChild(btn);
            });
            refreshCardButtons();
        }

        var prodContainer = document.getElementById("products");
        if (prodContainer) {
            new MutationObserver(attachCompareButtons).observe(prodContainer, { childList: true });
            attachCompareButtons();
        }

        // Smart search matching both full names ("astrox 77 pro", "halbertec") and abbreviated sheet names ("77pro", "hbt")
        function smartFindRacketsForCompare(query, excludeCode) {
            var list = (typeof products !== "undefined" && Array.isArray(products)) ? products : [];
            var q = String(query || "").toLowerCase().trim();
            // Strip common generic words like "astrox", "nanoflare", "yonex", "lining", "victor" as optional boost while matching numbers/models
            var aliases = {
                "astrox": "ax", "nanoflare": "nf", "arcsaber": "arc",
                "halbertec": "hbt", "axforce": "axf", "auraspeed": "ars",
                "thruster": "tk", "bravesword": "bs", "ryuga": "ryuga"
            };
            var tokens = q.split(/\s+/).filter(Boolean);
            var results = [];

            list.forEach(function(p) {
                if (typeof detectProductAccessoryType === "function" && detectProductAccessoryType(p["Lối đánh"], p["Tên vợt"])) return;
                var code = String(p["Mã"] || "").trim();
                if (excludeCode && code === excludeCode) return;

                var line = (typeof identifyProductLine === "function") ? identifyProductLine(p["Hãng"], p["Tên vợt"]) : null;
                var lineText = line ? (line.id + " " + (line.aliases || []).join(" ")) : "";
                var hay = (
                    (p["Hãng"] || "") + " " +
                    (p["Tên vợt"] || "") + " " +
                    code + " " +
                    lineText
                ).toLowerCase();
                var compactHay = hay.replace(/[\s\-_/]+/g, "");

                if (!q) {
                    results.push({ p: p, score: 1 });
                    return;
                }
                var score = 0;
                tokens.forEach(function(tok) {
                    var mapped = aliases[tok] || tok;
                    if (hay.indexOf(tok) !== -1 || hay.indexOf(mapped) !== -1 || compactHay.indexOf(tok) !== -1) {
                        score += /\d/.test(tok) ? 30 : 12;
                    }
                });
                if (score > 0) results.push({ p: p, score: score });
            });

            results.sort(function(a, b) { return b.score - a.score; });
            return results.slice(0, 12).map(function(x) { return x.p; });
        }

        function openSmartCompareModal() {
            var args = Array.prototype.slice.call(arguments).filter(Boolean);
            var slots = [args[0] || null, args[1] || null, args[2] || null];
            if (args[3]) slots.push(args[3]);

            function renderModal() {
                var metricsList = slots.map(function(p) {
                    return p ? computeRacketVisualMetrics(parseProductTechSpecs(p["Lối đánh"])) : null;
                });
                var filledMetrics = metricsList.filter(Boolean);

                function getExcludedCodes(skipIdx) {
                    return slots.map(function(p, i) {
                        return (i !== skipIdx && p) ? String(p["Mã"] || "").trim().toUpperCase() : "";
                    }).filter(Boolean);
                }

                function buildPicker(slotIdx) {
                    return '<div class="u-cmp-col">' +
                        '<div class="u-cmp-col-head"><strong>Chọn cây vợt ' + (slotIdx + 1) + '</strong>' +
                        (slots.length > 2 ? '<button type="button" class="u-cmp-swap-btn" data-remove-slot="' + slotIdx + '">Bỏ ô</button>' : '') +
                        '</div>' +
                        '<div class="u-cmp-picker">' +
                            '<input type="text" class="u-cmp-search" data-slot="' + slotIdx + '" placeholder="Gõ tên hoặc viết tắt (VD: astrox 77, halbertec, YN026)...">' +
                            '<div class="u-cmp-pick-list" id="uCmpPickList' + slotIdx + '"></div>' +
                        '</div>' +
                    '</div>';
                }

                function buildFilledCol(slotIdx, p, m) {
                    var img = typeof getImageUrl === "function" ? getImageUrl(p["Ảnh"]) : "";
                    var priceTxt = p._discount ? (p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : p["Giá"]);
                    var bars = m.bars.map(function(bar, idx) {
                        var scores = filledMetrics.map(function(fm) { return fm.bars[idx] ? fm.bars[idx].score : 0; });
                        var maxScore = scores.length > 1 ? Math.max.apply(null, scores) : -1;
                        var minScore = scores.length > 1 ? Math.min.apply(null, scores) : -1;
                        var win = filledMetrics.length > 1 && bar.score === maxScore && maxScore > minScore;
                        return '<div class="u-cmp-bar-item">' +
                            '<div class="u-cmp-bar-top"><span>' + escapeHTML(bar.label) + '</span><strong>' + bar.score + '/10</strong></div>' +
                            '<div class="u-cmp-track"><div class="u-cmp-fill' + (win ? ' is-win' : '') + '" style="width:' + (bar.score * 10) + '%"></div></div>' +
                        '</div>';
                    }).join("");
                    var pIdx = products.indexOf(p);
                    return '<div class="u-cmp-col">' +
                        '<div class="u-cmp-col-head"><span class="u-cmp-pick-sub">Vợt ' + (slotIdx + 1) + '</span><button type="button" class="u-cmp-swap-btn" data-clear-slot="' + slotIdx + '">Đổi vợt</button></div>' +
                        (img ? '<img src="' + escapeHTML(img) + '" alt="' + escapeHTML(p["Tên vợt"] || "") + '">' : '') +
                        '<div class="u-cmp-title">' + escapeHTML((p["Hãng"] || "") + " " + (p["Tên vợt"] || "")) + '</div>' +
                        '<div class="u-cmp-price">' + escapeHTML(priceTxt) + '</div>' +
                        '<div class="u-cmp-meta">Mã #' + escapeHTML(p["Mã"] || "-") + '<br>Tình trạng: ' + escapeHTML(p["Tình trạng vợt"] || "-") + '<br>Cân bằng: ' + escapeHTML(m.balanceLabel.indexOf("mm") !== -1 ? m.balanceLabel : (m.balanceLabel + " (" + m.balanceMm + " mm)")) + '</div>' +
                        '<div class="u-cmp-bars">' + bars + '</div>' +
                        '<button type="button" class="u-ai-submit" style="margin-top:12px;" onclick="document.getElementById(\'uCmpBackdrop\').classList.remove(\'is-open\'); showDetail(products[' + pIdx + ']);">Xem &amp; Đặt cọc</button>' +
                    '</div>';
                }

                function kbMapVal(val, map) {
                var k = String(val || "").toLowerCase().trim();
                return map[k] || val || "";
            }
            function makeKbCompareProduct(r) {
                if (!r) return null;
                var stMap = { "flexible": "Dẻo", "medium-flex": "Trung bình dẻo", "medium": "Trung bình", "medium-stiff": "Hơi cứng", "stiff": "Cứng", "extra-stiff": "Siêu cứng" };
                var balMap = { "head-light": "Nhẹ đầu", "even": "Cân bằng", "slightly-head-heavy": "Hơi nặng đầu", "head-heavy": "Nặng đầu" };
                var lvMap = { "beginner": "Mới chơi", "intermediate": "Trung bình", "advanced": "Khá", "pro": "Chuyên nghiệp" };
                var psMap = { "attack": "Tấn công", "power": "Tấn công", "speed": "Tốc độ", "control": "Điều cầu", "defense": "Phòng thủ", "all-round": "Toàn diện" };
                var stiffVi = kbMapVal(r.st, stMap) || "Trung bình";
                var balVi = kbMapVal(r.bal, balMap) || "Cân bằng";
                var bpTxt = r.bp ? (balVi + " (" + r.bp + " mm)") : balVi;
                var tenTxt = r.ten ? (r.ten + " LBS (" + (r.ten * 0.453592).toFixed(1) + " kg)") : "-";
                var psVi = (r.ps || []).map(function(x) { return kbMapVal(x, psMap); }).filter(Boolean).join(", ") || "Toàn diện";
                var lvVi = (r.lv || []).map(function(x) { return kbMapVal(x, lvMap); }).filter(Boolean).join(", ") || "Trung bình";
                var specStr = "Độ cứng thân vợt: " + stiffVi +
                    " | Điểm cân bằng: " + bpTxt +
                    " | Sức căng tối đa: " + tenTxt +
                    " | Lối chơi phù hợp: " + psVi +
                    " | Trình độ chơi: " + lvVi;
                var priceTxt = r.pr ? (Math.round(Number(r.pr) / 1000) + "k (tham khảo)") : "Tham khảo";
                return {
                    "Mã": "KB-" + r.id,
                    "Hãng": r.b || "",
                    "Tên vợt": r.m || "",
                    "Giá": priceTxt,
                    "Tình trạng vợt": "Kho dữ liệu (chưa có sẵn trên web)",
                    "Lối đánh": specStr,
                    "_isKbRef": true,
                    "_kbRatings": r.rt || null
                };
            }

            var palette = [
                    { stroke: "#059669", fill: "rgba(5,150,105,0.16)", dash: "" },
                    { stroke: "#2563eb", fill: "rgba(37,99,235,0.14)", dash: "6 4" },
                    { stroke: "#d97706", fill: "rgba(217,119,6,0.14)", dash: "2 3" },
                    { stroke: "#dc2626", fill: "rgba(220,38,38,0.12)", dash: "8 3 2 3" }
                ];

                function buildRadarCard() {
                    var filled = [];
                    slots.forEach(function(p, i) {
                        if (p && metricsList[i]) filled.push({ p: p, m: metricsList[i], idx: i, style: palette[i % palette.length] });
                    });
                    if (!filled.length) return "";
                    var cx = 150, cy = 146, R = 92;
                    var labels = ["Lực đập", "Tốc độ", "Kiểm soát", "Phòng thủ", "Dễ đánh"];
                    function pt(axisIdx, val10) {
                        var ang = -Math.PI / 2 + (axisIdx * 2 * Math.PI / 5);
                        var r = (val10 / 10) * R;
                        return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
                    }
                    var grids = [2, 4, 6, 8, 10].map(function(lv) {
                        var pts = [0,1,2,3,4].map(function(i) { var p = pt(i, lv); return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
                        return '<polygon points="' + pts + '" fill="none" stroke="var(--u-border-strong)" stroke-width="1" opacity="0.6"/>';
                    }).join("");
                    var axes = [0,1,2,3,4].map(function(i) {
                        var p = pt(i, 10);
                        var lp = pt(i, 12.1);
                        return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="var(--u-border-strong)" stroke-width="1" opacity="0.55"/>' +
                            '<text x="' + lp[0].toFixed(1) + '" y="' + lp[1].toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" fill="var(--u-text)" font-size="11.5" font-weight="700">' + labels[i] + '</text>';
                    }).join("");
                    var polys = filled.map(function(item) {
                        var ptsArr = item.m.bars.map(function(b, idx) { return pt(idx, b.score); });
                        var ptsStr = ptsArr.map(function(p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
                        var dots = ptsArr.map(function(p) {
                            return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.8" fill="' + item.style.stroke + '" stroke="var(--u-surface)" stroke-width="1.2"/>';
                        }).join("");
                        return '<polygon points="' + ptsStr + '" fill="' + item.style.fill + '" stroke="' + item.style.stroke + '" stroke-width="2.2"' + (item.style.dash ? ' stroke-dasharray="' + item.style.dash + '"' : '') + '/>' + dots;
                    }).join("");
                    var legend = filled.map(function(item) {
                        var nm = ((item.p["Hãng"] || "") + " " + (item.p["Tên vợt"] || "")).trim();
                        return '<div class="u-radar-legend-item">' +
                            '<span class="u-radar-swatch" style="background:' + item.style.stroke + ';"></span>' +
                            '<span>Vợt ' + (item.idx + 1) + ': ' + escapeHTML(nm) + ' (#' + escapeHTML(item.p["Mã"] || "-") + ')</span>' +
                        '</div>';
                    }).join("");
                    return '<div class="u-radar-card">' +
                        '<div class="u-radar-svg-wrap"><svg viewBox="0 0 300 290" style="width:100%;height:auto;display:block;" aria-label="Biểu đồ chỉ số">' + grids + axes + polys + '</svg></div>' +
                        '<div class="u-radar-legend">' +
                            '<div class="u-radar-legend-title">Biểu đồ 5 chỉ số thực chiến</div>' +
                            '<div class="u-radar-legend-sub">So sánh trực quan Lực đập, Tốc độ, Kiểm soát, Phòng thủ và Độ dễ đánh (thang 10).</div>' +
                            legend +
                        '</div>' +
                    '</div>';
                }

                var toolbarHtml = '<div class="u-cmp-toolbar">' +
                    '<span style="font-size:12.5px;color:var(--u-text-2);">Đang so sánh <strong>' + slots.length + ' ô</strong> (tối đa 4 cây)</span>' +
                    (slots.length < 4 ? '<button type="button" id="uCmpAddSlotBtn" class="u-cmp-add-btn">+ Thêm ô vợt thứ 4</button>' : '') +
                '</div>';

                var colsHtml = slots.map(function(p, i) {
                    return p ? buildFilledCol(i, p, metricsList[i]) : buildPicker(i);
                }).join("");

                document.getElementById("uCmpModalBody").innerHTML = toolbarHtml + buildRadarCard() + '<div class="u-cmp-modal-grid">' + colsHtml + '</div>';

                var addSlotBtn = document.getElementById("uCmpAddSlotBtn");
                if (addSlotBtn) {
                    addSlotBtn.onclick = function() {
                        if (slots.length < 4) {
                            slots.push(null);
                            renderModal();
                        }
                    };
                }

                // Wire clear/swap & remove-slot buttons
                document.querySelectorAll("[data-clear-slot]").forEach(function(btn) {
                    btn.onclick = function() {
                        slots[Number(btn.dataset.clearSlot)] = null;
                        renderModal();
                    };
                });
                document.querySelectorAll("[data-remove-slot]").forEach(function(btn) {
                    btn.onclick = function() {
                        if (slots.length > 2) {
                            slots.splice(Number(btn.dataset.removeSlot), 1);
                            renderModal();
                        }
                    };
                });

                // Wire pickers
                document.querySelectorAll(".u-cmp-search").forEach(function(inp) {
                    var slotIdx = Number(inp.dataset.slot);
                    var firstFilled = slots.find(function(x) { return !!x; });
                    var otherPrice = firstFilled ? (firstFilled._effectivePriceNum || getPriceNumber(firstFilled["Giá"])) : 0;

                    function populate(q) {
                        var listEl = document.getElementById("uCmpPickList" + slotIdx);
                        if (!listEl) return;
                        var excluded = getExcludedCodes(slotIdx);
                        var matches = smartFindRacketsForCompare(q, "").filter(function(item) {
                            return excluded.indexOf(String(item["Mã"] || "").trim().toUpperCase()) === -1;
                        });
                        if (!q && otherPrice > 0) {
                            matches.sort(function(x, y) {
                                var px = x._effectivePriceNum || getPriceNumber(x["Giá"]);
                                var py = y._effectivePriceNum || getPriceNumber(y["Giá"]);
                                return Math.abs(px - otherPrice) - Math.abs(py - otherPrice);
                            });
                        }
                        if (!matches.length) {
                            listEl.innerHTML = '<div class="u-cmp-pick-sub" style="padding:8px;">Không tìm thấy cây phù hợp. Thử gõ tên ngắn gọn hơn (VD: 77, 88d, 9000).</div>';
                            return;
                        }
                        listEl.innerHTML = matches.map(function(p) {
                            var pIdx = products.indexOf(p);
                            var pTxt = p._discount ? (p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(p["Giá"]) : p["Giá"]);
                            return '<button type="button" class="u-cmp-pick-item" data-pick-idx="' + pIdx + '">' +
                                '<div><div class="u-cmp-pick-name">' + escapeHTML((p["Hãng"] || "") + " " + (p["Tên vợt"] || "")) + '</div>' +
                                '<div class="u-cmp-pick-sub">#' + escapeHTML(p["Mã"] || "-") + ' · ' + escapeHTML(p["Tình trạng vợt"] || "") + '</div></div>' +
                                '<span class="u-cmp-pick-price">' + escapeHTML(pTxt) + '</span>' +
                            '</button>';
                        }).join("");
                        listEl.querySelectorAll("[data-pick-idx]").forEach(function(itemBtn) {
                            itemBtn.onclick = function() {
                                slots[slotIdx] = products[Number(itemBtn.dataset.pickIdx)];
                                renderModal();
                            };
                        });
                    }

                    populate("");
                    inp.oninput = function() { populate(inp.value); };
                    setTimeout(function() { inp.focus(); }, 40);
                });
            }

            renderModal();
            cmpBackdrop.classList.add("is-open");
        }

        // Also add "⚖️ So sánh với cây khác" button inside Detail view
        if (typeof window.showDetail === "function") {
            var prevShow = window.showDetail;
            window.showDetail = async function(product) {
                await prevShow(product);
                var ctaWrap = document.querySelector(".detail-cta-wrap");
                if (ctaWrap && !document.getElementById("uDetailCompareBtn")) {
                    var cmpBtn = document.createElement("button");
                    cmpBtn.id = "uDetailCompareBtn";
                    cmpBtn.type = "button";
                    cmpBtn.className = "copy-code-btn";
                    cmpBtn.textContent = "⚖️ So sánh cây khác";
                    ctaWrap.appendChild(cmpBtn);
                }
                var existingCmpBtn = document.getElementById("uDetailCompareBtn");
                if (existingCmpBtn) {
                    existingCmpBtn.onclick = function() {
                        window._tsportCompareReturnProduct = product;
                        if (typeof window.openComparePage === "function") window.openComparePage(product);
                        else openSmartCompareModal(product, null);
                    };
                }
                if (ctaWrap && !document.getElementById("uDetailAiCard")) {
                    var racketLabel = (product && (product["Tên sản phẩm"] || product["Mã"])) ? (product["Tên sản phẩm"] || ("Mã " + product["Mã"])) : "cây vợt này";
                    var aiCard = document.createElement("div");
                    aiCard.id = "uDetailAiCard";
                    aiCard.className = "u-detail-ai-card";
                    aiCard.innerHTML =
                        '<div class="u-detail-ai-copy">' +
                            '<span class="u-detail-ai-title">Phân vân cây vợt này có hợp tay không?</span>' +
                            '<span class="u-detail-ai-sub">Hỏi Trợ lý AI về lực tay, lối đánh hoặc gợi ý cây tương đương</span>' +
                        '</div>' +
                        '<button type="button" class="u-detail-ai-btn" id="uDetailAiBtn">' +
                            '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
                            '<span>Tư vấn &amp; Chat AI</span>' +
                        '</button>';
                    ctaWrap.insertAdjacentElement("afterend", aiCard);
                    document.getElementById("uDetailAiBtn").onclick = function() {
                        if (typeof window.openAiForProduct === "function") window.openAiForProduct(product);
                        else document.getElementById("uAiBackdrop").classList.add("is-open");
                    };
                } else if (document.getElementById("uDetailAiBtn")) {
                    document.getElementById("uDetailAiBtn").onclick = function() {
                        if (typeof window.openAiForProduct === "function") window.openAiForProduct(product);
                        else document.getElementById("uAiBackdrop").classList.add("is-open");
                    };
                }
            };
        }

        window.openSmartCompareModal = openSmartCompareModal;

        window.openComparePage = function() {
            var args = Array.prototype.slice.call(arguments).filter(Boolean);
            var list = (typeof products !== "undefined" && Array.isArray(products)) ? products : [];
            var racketsOnly = list.filter(function(p) {
                return !(typeof detectProductAccessoryType === "function" && detectProductAccessoryType(p["Lối đánh"], p["Tên vợt"]));
            });
            var cSlots;
            if (args.length === 0) {
                var pool = racketsOnly.slice();
                var r1 = pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : null;
                var r2 = pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : null;
                cSlots = [r1, r2];
            } else if (args.length === 1) {
                cSlots = [args[0], null];
            } else {
                cSlots = args.slice(0, 4);
            }

            function kbMapVal(val, map) {
                var k = String(val || "").toLowerCase().trim();
                return map[k] || val || "";
            }
            function makeKbCompareProduct(r) {
                if (!r) return null;
                var stMap = { "flexible": "Dẻo", "medium-flex": "Trung bình dẻo", "medium": "Trung bình", "medium-stiff": "Hơi cứng", "stiff": "Cứng", "extra-stiff": "Siêu cứng" };
                var balMap = { "head-light": "Nhẹ đầu", "even": "Cân bằng", "slightly-head-heavy": "Hơi nặng đầu", "head-heavy": "Nặng đầu" };
                var lvMap = { "beginner": "Mới chơi", "intermediate": "Trung bình", "advanced": "Khá", "pro": "Chuyên nghiệp" };
                var psMap = { "attack": "Tấn công", "power": "Tấn công", "speed": "Tốc độ", "control": "Điều cầu", "defense": "Phòng thủ", "all-round": "Toàn diện" };
                var stiffVi = kbMapVal(r.st, stMap) || "Trung bình";
                var balVi = kbMapVal(r.bal, balMap) || "Cân bằng";
                var bpTxt = r.bp ? (balVi + " (" + r.bp + " mm)") : balVi;
                var tenTxt = r.ten ? (r.ten + " LBS (" + (r.ten * 0.453592).toFixed(1) + " kg)") : "-";
                var psVi = (r.ps || []).map(function(x) { return kbMapVal(x, psMap); }).filter(Boolean).join(", ") || "Toàn diện";
                var lvVi = (r.lv || []).map(function(x) { return kbMapVal(x, lvMap); }).filter(Boolean).join(", ") || "Trung bình";
                var specStr = "Độ cứng thân vợt: " + stiffVi +
                    " | Điểm cân bằng: " + bpTxt +
                    " | Sức căng tối đa: " + tenTxt +
                    " | Lối chơi phù hợp: " + psVi +
                    " | Trình độ chơi: " + lvVi;
                var priceTxt = r.pr ? (Math.round(Number(r.pr) / 1000) + "k (tham khảo)") : "Tham khảo";
                return {
                    "Mã": "KB-" + r.id,
                    "Hãng": r.b || "",
                    "Tên vợt": r.m || "",
                    "Giá": priceTxt,
                    "Tình trạng vợt": "Kho dữ liệu (chưa có sẵn trên web)",
                    "Lối đánh": specStr,
                    "_isKbRef": true,
                    "_kbRatings": r.rt || null
                };
            }

            var palette = [
                { stroke: "#059669", fill: "rgba(5,150,105,0.16)", dash: "" },
                { stroke: "#2563eb", fill: "rgba(37,99,235,0.14)", dash: "6 4" },
                { stroke: "#d97706", fill: "rgba(217,119,6,0.14)", dash: "2 3" },
                { stroke: "#dc2626", fill: "rgba(220,38,38,0.12)", dash: "8 3 2 3" }
            ];

            function renderPage() {
                var pageBody = document.getElementById("uCmpPageBody");
                if (!pageBody) return;
                var addBtn = document.getElementById("uCmpPageAddBtn");
                if (addBtn) {
                    addBtn.style.display = cSlots.length < 4 ? "inline-flex" : "none";
                    addBtn.onclick = function() {
                        if (cSlots.length < 4) { cSlots.push(null); renderPage(); }
                    };
                }

                var metricsList = cSlots.map(function(p) {
                    if (!p) return null;
                    if (!p._isKbRef && typeof window.enrichProductWith3Web === "function") window.enrichProductWith3Web(p);
                    var m = computeRacketVisualMetrics(parseProductTechSpecs(p["Lối đánh"]));
                    if (p._isKbRef && p._kbRatings && m && Array.isArray(m.bars)) {
                        var rScores = [p._kbRatings.pw, p._kbRatings.sp, p._kbRatings.ct, p._kbRatings.df, p._kbRatings.fg];
                        for (var bi = 0; bi < 5; bi++) {
                            if (typeof rScores[bi] === "number" && isFinite(rScores[bi]) && m.bars[bi]) {
                                m.bars[bi].score = rScores[bi];
                            }
                        }
                    }
                    return m;
                });

                var selGridCls = 'u-cw-selectors' + (cSlots.length === 3 ? ' is-3-slots' : '');
                var selHtml = '<div class="' + selGridCls + '">' + cSlots.map(function(p, i) {
                    var st = palette[i % palette.length];
                    var nm = p ? (((p["Hãng"] || "") + " " + (p["Tên vợt"] || "")).trim() + " (#" + (p["Mã"] || "-") + ")") : "Chưa chọn vợt";
                    var kbExtraOpt = (p && p._isKbRef)
                        ? '<option value="' + escapeHTML(String(p["Mã"] || "")) + '" selected>[Kho data] ' + escapeHTML(((p["Hãng"] || "") + " " + (p["Tên vợt"] || "")).trim()) + '</option>'
                        : '';
                    var optsHtml = '<option value="">-- Chọn vợt ' + (i + 1) + ' --</option>' +
                        kbExtraOpt +
                        racketsOnly.map(function(rp) {
                            var rCode = String(rp["Mã"] || "").trim();
                            var selected = (p && !p._isKbRef && String(p["Mã"] || "").trim() === rCode) ? " selected" : "";
                            return '<option value="' + escapeHTML(rCode) + '"' + selected + '>' + escapeHTML((rp["Hãng"] || "") + " " + (rp["Tên vợt"] || "") + " (#" + rCode + ")") + '</option>';
                        }).join("");
                    return '<div class="u-cw-slot-box">' +
                        '<div class="u-cw-slot-lbl"><span><i class="u-cw-dot" style="background:' + st.stroke + ';"></i>Vợt ' + (i + 1) + '</span>' +
                        (cSlots.length > 2 ? '<button type="button" class="u-cmp-swap-btn" data-cw-rm="' + i + '">Bỏ</button>' : '') + '</div>' +
                        '<div class="u-cw-search-wrap">' +
                            '<input type="search" class="u-cw-search" data-cw-search="' + i + '" placeholder="🔍 Tìm tên/mã..." autocomplete="off">' +
                            '<div class="u-cw-suggest" data-cw-suggest="' + i + '"></div>' +
                        '</div>' +
                        '<select class="u-chat-input" style="width:100%;height:34px;font-size:12px;" data-cw-sel="' + i + '">' + optsHtml + '</select>' +
                    '</div>';
                }).join("") + '</div>';

                // Radar SVG
                var filled = [];
                cSlots.forEach(function(p, i) {
                    if (p && metricsList[i]) filled.push({ p: p, m: metricsList[i], idx: i, style: palette[i % palette.length] });
                });
                var cx = 150, cy = 146, R = 92;
                var labels = ["Lực đập", "Tốc độ", "Kiểm soát", "Phòng thủ", "Dễ đánh"];
                function pt(axisIdx, val10) {
                    var ang = -Math.PI / 2 + (axisIdx * 2 * Math.PI / 5);
                    var r = (val10 / 10) * R;
                    return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
                }
                var grids = [2,4,6,8,10].map(function(lv) {
                    var pts = [0,1,2,3,4].map(function(i) { var p = pt(i, lv); return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
                    return '<polygon points="' + pts + '" fill="none" stroke="var(--u-border-strong)" stroke-width="1" opacity="0.6"/>';
                }).join("");
                var axes = [0,1,2,3,4].map(function(i) {
                    var p = pt(i, 10), lp = pt(i, 12.1);
                    return '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="var(--u-border-strong)" stroke-width="1" opacity="0.55"/>' +
                        '<text x="' + lp[0].toFixed(1) + '" y="' + lp[1].toFixed(1) + '" text-anchor="middle" dominant-baseline="middle" fill="var(--u-text)" font-size="11.5" font-weight="700">' + labels[i] + '</text>';
                }).join("");
                var polys = filled.map(function(item) {
                    var ptsArr = item.m.bars.map(function(b, idx) { return pt(idx, b.score); });
                    var ptsStr = ptsArr.map(function(p) { return p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
                    var dots = ptsArr.map(function(p) {
                        return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.8" fill="' + item.style.stroke + '" stroke="var(--u-surface)" stroke-width="1.2"/>';
                    }).join("");
                    return '<polygon points="' + ptsStr + '" fill="' + item.style.fill + '" stroke="' + item.style.stroke + '" stroke-width="2.2"' + (item.style.dash ? ' stroke-dasharray="' + item.style.dash + '"' : '') + '/>' + dots;
                }).join("");
                var legend = filled.map(function(item) {
                    var nm = ((item.p["Hãng"] || "") + " " + (item.p["Tên vợt"] || "")).trim();
                    return '<div class="u-radar-legend-item"><span class="u-radar-swatch" style="background:' + item.style.stroke + ';"></span><span>Vợt ' + (item.idx + 1) + ': ' + escapeHTML(nm) + '</span></div>';
                }).join("");

                var radarPanel = '<div class="u-cw-radar-panel">' +
                    '<div class="u-radar-legend-title" style="margin-bottom:8px;">Biểu đồ chỉ số</div>' +
                    '<div class="u-radar-svg-wrap"><svg viewBox="0 0 300 290" style="width:100%;height:auto;display:block;" aria-label="Biểu đồ chỉ số">' + grids + axes + polys + '</svg></div>' +
                    '<div class="u-radar-legend" style="margin-top:10px;">' + legend + '</div>' +
                '</div>';

                // Comparison table rows
                var headCells = filled.map(function(item) {
                    var img = !item.p._isKbRef && typeof getImageUrl === "function" ? getImageUrl(item.p["Ảnh"]) : "";
                    var pIdx = item.p._isKbRef ? -1 : list.indexOf(item.p);
                    var nm = ((item.p["Hãng"] || "") + " " + (item.p["Tên vợt"] || "")).trim();
                    var actionHtml = item.p._isKbRef
                        ? '<a class="u-cmp-swap-btn" style="text-decoration:none;display:inline-block;" href="https://zalo.me/0395364443" target="_blank" rel="noopener noreferrer">Hỏi Zalo đặt tìm</a>'
                        : '<button type="button" class="u-cmp-swap-btn" onclick="document.body.classList.remove(\'is-compare-page\'); showDetail(products[' + pIdx + ']);">Xem &amp; Cọc</button>';
                    return '<td class="u-cw-prod-head">' +
                        (img ? '<img src="' + escapeHTML(img) + '" alt="' + escapeHTML(nm) + '">' : '') +
                        '<div style="font-weight:700;color:var(--u-text);margin-bottom:4px;"><span class="u-cw-dot" style="background:' + item.style.stroke + ';"></span>' + escapeHTML(nm) + '</div>' +
                        actionHtml +
                    '</td>';
                }).join("");

                function rowHtml(label, getter) {
                    return '<tr><th>' + escapeHTML(label) + '</th>' + filled.map(function(item) { return '<td>' + getter(item) + '</td>'; }).join("") + '</tr>';
                }

                var barRows = [0,1,2,3,4].map(function(bIdx) {
                    var scores = filled.map(function(it) { return it.m.bars[bIdx].score; });
                    var maxS = scores.length > 1 ? Math.max.apply(null, scores) : -1;
                    var minS = scores.length > 1 ? Math.min.apply(null, scores) : -1;
                    return rowHtml(labels[bIdx], function(it) {
                        var sc = it.m.bars[bIdx].score;
                        var isBest = filled.length > 1 && sc === maxS && maxS > minS;
                        return '<span class="' + (isBest ? 'u-cw-best' : '') + '">' + sc + '/10</span>';
                    });
                }).join("");

                var tablePanel = '<div class="u-cw-table-panel"><table class="u-cw-table">' +
                    '<tr><th>Thông số</th>' + headCells + '</tr>' +
                    rowHtml("Giá bán", function(it) {
                        var pt = it.p._discount ? (it.p._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(it.p["Giá"]) : it.p["Giá"]);
                        return '<strong style="color:var(--u-sale);">' + escapeHTML(pt) + '</strong>';
                    }) +
                    rowHtml("Tình trạng", function(it) { return escapeHTML(it.p["Tình trạng vợt"] || "-"); }) +
                    rowHtml("Độ cứng thân", function(it) { var sp = parseProductTechSpecs(it.p["Lối đánh"]); return escapeHTML(sp.stiffness || "-"); }) +
                    rowHtml("Điểm cân bằng", function(it) { return escapeHTML(it.m.balanceLabel.indexOf("mm") !== -1 ? it.m.balanceLabel : (it.m.balanceLabel + " (" + it.m.balanceMm + " mm)")); }) +
                    rowHtml("Sức căng tối đa", function(it) { var sp = parseProductTechSpecs(it.p["Lối đánh"]); return escapeHTML(sp.tension || "-"); }) +
                    rowHtml("Lối chơi", function(it) { var sp = parseProductTechSpecs(it.p["Lối đánh"]); return escapeHTML(sp.playStyle || "-"); }) +
                    rowHtml("Trình độ", function(it) { var sp = parseProductTechSpecs(it.p["Lối đánh"]); return escapeHTML(sp.level || "-"); }) +
                    barRows +
                '</table></div>';

                pageBody.innerHTML = selHtml + '<div class="u-cw-layout">' + radarPanel + tablePanel + '</div>';

                document.querySelectorAll("[data-cw-sel]").forEach(function(sel) {
                    sel.onchange = function() {
                        var idx = Number(sel.dataset.cwSel);
                        var code = sel.value;
                        cSlots[idx] = code ? (racketsOnly.find(function(x) { return String(x["Mã"] || "").trim() === code; }) || null) : null;
                        renderPage();
                    };
                });
                document.querySelectorAll("[data-cw-search]").forEach(function(inp) {
                    var idx = Number(inp.dataset.cwSearch);
                    var sugBox = document.querySelector('[data-cw-suggest="' + idx + '"]');
                    function updateSuggest(qStr) {
                        if (!sugBox) return;
                        var ql = String(qStr || "").toLowerCase().trim();
                        if (!ql) {
                            sugBox.classList.remove("is-open");
                            sugBox.innerHTML = "";
                            return;
                        }
                        var toks = ql.split(/\s+/).filter(Boolean);
                        // Ưu tiên #1: Tìm vợt đang có trên web TSPORT
                        var webMatches = racketsOnly.filter(function(rp) {
                            var hay = ((rp["Hãng"] || "") + " " + (rp["Tên vợt"] || "") + " " + (rp["Mã"] || "")).toLowerCase();
                            return toks.every(function(t) { return hay.indexOf(t) !== -1; });
                        }).slice(0, 12);
                        // Ưu tiên #2: Nếu trên web chưa có đủ, lấy bổ sung từ kho dữ liệu VOTPRO_KB (504 cây)
                        var kbMatches = [];
                        if (webMatches.length < 12 && window.VOTPRO_KB && Array.isArray(window.VOTPRO_KB.rackets)) {
                            var seenNames = {};
                            webMatches.forEach(function(w) { seenNames[String(w["Tên vợt"] || "").toLowerCase().trim()] = true; });
                            kbMatches = window.VOTPRO_KB.rackets.filter(function(kr) {
                                var fullNm = ((kr.b || "") + " " + (kr.m || "") + " " + (kr.s || "")).toLowerCase();
                                if (seenNames[String(kr.m || "").toLowerCase().trim()]) return false;
                                return toks.every(function(t) { return fullNm.indexOf(t) !== -1; });
                            }).slice(0, 12 - webMatches.length);
                        }
                        if (!webMatches.length && !kbMatches.length) {
                            sugBox.innerHTML = '<div style="padding:8px 10px;font-size:12px;color:var(--u-text-3);">Không tìm thấy cây vợt khớp "' + escapeHTML(qStr) + '"</div>';
                        } else {
                            var webHtml = webMatches.map(function(rp) {
                                var rCode = String(rp["Mã"] || "").trim();
                                var label = ((rp["Hãng"] || "") + " " + (rp["Tên vợt"] || "")).trim();
                                var priceTxt = rp._discount ? (rp._discount.salePriceK + "k") : (typeof formatPrice === "function" ? formatPrice(rp["Giá"]) : (rp["Giá"] || ""));
                                return '<button type="button" class="u-cw-suggest-item" data-pick-code="' + escapeHTML(rCode) + '">' +
                                    '<span><strong>' + escapeHTML(label) + '</strong> <small style="color:var(--u-text-3);">(#' + escapeHTML(rCode) + ')</small> <small style="color:#059669;font-weight:600;">• Trên web</small></span>' +
                                    '<span style="font-weight:700;color:var(--u-sale);flex-shrink:0;">' + escapeHTML(priceTxt) + '</span>' +
                                '</button>';
                            }).join("");
                            var kbHtml = kbMatches.map(function(kr) {
                                var label = ((kr.b || "") + " " + (kr.m || "")).trim();
                                var priceTxt = kr.pr ? (Math.round(Number(kr.pr) / 1000) + "k") : "Tham khảo";
                                return '<button type="button" class="u-cw-suggest-item" data-pick-kb="' + escapeHTML(kr.id) + '">' +
                                    '<span><strong>' + escapeHTML(label) + '</strong> <small style="color:var(--u-text-3);">• Kho data</small></span>' +
                                    '<span style="font-weight:600;color:var(--u-text-2);flex-shrink:0;">' + escapeHTML(priceTxt) + '</span>' +
                                '</button>';
                            }).join("");
                            sugBox.innerHTML = webHtml + kbHtml;
                            sugBox.querySelectorAll("[data-pick-code]").forEach(function(btn) {
                                btn.onmousedown = function(ev) {
                                    ev.preventDefault();
                                    var code = btn.dataset.pickCode;
                                    cSlots[idx] = racketsOnly.find(function(x) { return String(x["Mã"] || "").trim() === code; }) || null;
                                    renderPage();
                                };
                            });
                            sugBox.querySelectorAll("[data-pick-kb]").forEach(function(btn) {
                                btn.onmousedown = function(ev) {
                                    ev.preventDefault();
                                    var kbId = btn.dataset.pickKb;
                                    var foundKb = (window.VOTPRO_KB && Array.isArray(window.VOTPRO_KB.rackets))
                                        ? window.VOTPRO_KB.rackets.find(function(x) { return x.id === kbId; })
                                        : null;
                                    cSlots[idx] = makeKbCompareProduct(foundKb);
                                    renderPage();
                                };
                            });
                        }
                        sugBox.classList.add("is-open");
                    }
                    inp.oninput = function() { updateSuggest(inp.value); };
                    inp.onfocus = function() { if (inp.value.trim()) updateSuggest(inp.value); };
                    inp.onblur = function() { setTimeout(function() { if (sugBox) sugBox.classList.remove("is-open"); }, 150); };
                });
                document.querySelectorAll("[data-cw-rm]").forEach(function(btn) {
                    btn.onclick = function() {
                        if (cSlots.length > 2) {
                            cSlots.splice(Number(btn.dataset.cwRm), 1);
                            renderPage();
                        }
                    };
                });
            }

            var detailEl = document.getElementById("detail");
            if (detailEl) detailEl.style.display = "none";
            if (typeof isDetailOpen !== "undefined") isDetailOpen = false;
            var cmpBackBtn = document.getElementById("uCmpPageBackBtn");
            if (cmpBackBtn) {
                cmpBackBtn.textContent = window._tsportCompareReturnProduct
                    ? "← Quay lại chi tiết vợt"
                    : "← Quay lại danh sách vợt";
            }
            document.body.classList.remove("is-string-page", "is-detail-open");
            document.body.classList.add("is-compare-page");
            renderPage();
            window.scrollTo({ top: 0, behavior: "smooth" });
        };

        document.getElementById("uCmpGoBtn").onclick = function() {
            if (compareQueue.length < 2) return;
            window._tsportCompareReturnProduct = null;
            window.openComparePage.apply(null, compareQueue);
        };
    });
})();
/* === TSPORT_UNSLOP_STOREFRONT_END === */
