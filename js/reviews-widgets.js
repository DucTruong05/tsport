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

const TSPORT_REVIEWS_CONFIG = {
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
        "https://docs.google.com/spreadsheets/d/1PqbleAOXsLtT1h8emp1zepyovsBOINSPNu8JTWPgm7Y/gviz/tq?tqx=out:csv&sheet=Reviews",

    // URL Web App Google Apps Script của bạn:
    appsScriptWebhookUrl: "https://script.google.com/macros/s/AKfycbwBpjsAN5QS06w5sEO_-IN2ZXNzoRZiEX-MGdvlWmY-nSqBPAVjNRMFMAkNFmN3ZUtG/exec"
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
            '</div>'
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
            if (idInfo.racketBought || idInfo.maskedPhone) {
                subtagsHtml += '<div class="tsr-user-subtags">';
                if (idInfo.racketBought) {
                    subtagsHtml +=
                        '<span class="tsr-meta-tag">🏸 Vợt: ' +
                        escapeReviewHtml(idInfo.racketBought) +
                        '</span>';
                }
                if (idInfo.maskedPhone) {
                    subtagsHtml +=
                        '<span class="tsr-meta-tag">📱 Zalo: ' +
                        escapeReviewHtml(idInfo.maskedPhone) +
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

        // Luồng 1 (Siêu tốc ~200ms): Đọc trực tiếp Google Sheet CSV của tab "Reviews"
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

                        mergeAndApplySheetApprovedReviews(sheetApproved);
                    }
                })
                .catch(function () {});
        }

        // Luồng 2 (Chạy song song ngầm): Đọc qua Apps Script Web App
        const webhookUrl = (TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl || "").trim();
        if (webhookUrl) {
            const sep = webhookUrl.indexOf("?") === -1 ? "?" : "&";
            fetch(webhookUrl + sep + "_t=" + Date.now(), { cache: "no-store" })
                .then(function (res) {
                    return res.ok ? res.json() : null;
                })
                .then(function (data) {
                    if (data && data.ok && Array.isArray(data.reviews)) {
                        const valid = [];
                        data.reviews.forEach(function (item) {
                            if (!item || !item.name) return;
                            const rNum = Math.max(1, Math.min(5, Number(item.rating) || 5));
                            const tVal = String(item.text || "").trim() || DEFAULT_TEXT_BY_STAR[rNum] || DEFAULT_TEXT_BY_STAR[5];
                            const nameStr = String(item.name || "").trim();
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
