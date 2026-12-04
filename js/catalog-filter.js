/* =====================================================
   LOAD PRODUCTS
===================================================== */

function getSkeletonCardsHTML(cardCount = 6) {
    let html = "";
    for (let i = 0; i < cardCount; i++) {
        html += `
            <div class="skeleton-card" aria-hidden="true">
                <div class="skeleton-img"></div>
                <div class="skeleton-body">
                    <div class="skeleton-line sm"></div>
                    <div class="skeleton-line lg"></div>
                    <div class="skeleton-line price"></div>
                    <div class="skeleton-line md"></div>
                </div>
            </div>
        `;
    }
    return html;
}

function buildProductSearchIndex(product) {
    if (!product) return null;
    const rawName = String(product["Tên vợt"] || "").trim();
    const rawCode = String(product["Mã"] || "").trim();
    const rawBrand = String(product["Hãng"] || "").trim();
    const normName = removeVietnameseTones(rawName);
    const normCode = typeof normalizeProductCode === "function" ? normalizeProductCode(rawCode) : removeVietnameseTones(rawCode).toUpperCase().replace(/[\s\-_/\\.]+/g, "");
    const normBrand = removeVietnameseTones(rawBrand);
    const compactName = normName.replace(/[\s\-_/\\.]+/g, "");

    const line = typeof identifyProductLine === "function" ? identifyProductLine(rawBrand, rawName) : null;
    const tokens = new Set();
    const nameTokens = typeof tokenizeModelText === "function" ? tokenizeModelText(rawName) : normName.split(/\s+/).filter(Boolean);
    nameTokens.forEach(t => tokens.add(t));
    const brandTokens = typeof tokenizeModelText === "function" ? tokenizeModelText(rawBrand) : normBrand.split(/\s+/).filter(Boolean);
    brandTokens.forEach(t => tokens.add(t));
    if (line && Array.isArray(line.aliases)) {
        line.aliases.forEach(a => tokens.add(a));
    }

    const codeVariants = typeof generateCodeVariants === "function" ? generateCodeVariants(rawCode) : [rawCode];
    const fullNormText = normalizeSearchText(rawBrand + " " + rawName + " " + rawCode);

    product._searchIndex = {
        rawName: rawName,
        rawCode: rawCode,
        rawBrand: rawBrand,
        rawPrice: product["Giá"] || "",
        formattedPrice: formatPrice(product["Giá"]),
        normName: normName,
        normCode: normCode,
        normBrand: normBrand,
        compactName: compactName,
        line: line,
        tokens: tokens,
        codeVariants: codeVariants,
        nameTokens: nameTokens,
        allTokens: Array.from(tokens),
        fullNormText: fullNormText
    };
    return product._searchIndex;
}

function processProductsFromCSV(text) {
    if (!text || typeof text !== "string") return [];
    const parsed = parseCSV(text).filter(
        product =>
            Boolean(
                (product["Tên vợt"] && product["Tên vợt"].trim()) ||
                (product["Mã"] && product["Mã"].trim()) ||
                (product["Ảnh"] && product["Ảnh"].trim())
            )
    );

    parsed.forEach(product => {
        product._searchText =
            Object.values(product)
                .join(" ")
                .toLowerCase();
        product._priceNum =
            getPriceNumber(product["Giá"]);
        product._postTime =
            parseProductDate(product["Ngày đăng"]);
        product._accessoryType =
            detectProductAccessoryType(
                product["Lối đánh"],
                product["Tên vợt"]
            );
        product._styleCategories =
            getPlayStyleCategories(
                product["Lối đánh"],
                product["Tên vợt"]
            );

        // Nhận diện thông tin giảm giá / sale từ Giá và Ghi chú
        product._discount = parseProductDiscount(
            product["Giá"],
            product["Ghi chú"]
        );
        product._effectivePriceNum = product._discount
            ? product._discount.salePriceK
            : product._priceNum;

        // In-Memory Search Index (Chuẩn hóa sẵn 1 lần duy nhất để tìm kiếm siêu tốc)
        buildProductSearchIndex(product);
    });

    return parsed;
}

const CACHE_CSV_KEY = "tsport_products_csv_cache_v2";
const CACHE_CSV_TIME = "tsport_products_csv_time_v2";

async function fetchCSVWithTimeout(url, timeoutMs = 6000) {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Timeout quá " + (timeoutMs / 1000) + "s")), timeoutMs);
    });
    try {
        const fetchPromise = fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
        const response = await Promise.race([fetchPromise, timeoutPromise]);
        clearTimeout(timer);
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        return await response.text();
    } finally {
        clearTimeout(timer);
    }
}

async function loadProducts() {
    const container = document.getElementById("products");

    // 1. KIỂM TRA & HIỂN THỊ TỨC THÌ TỪ CACHE (0.05s) ĐỂ KHÁCH KHÔNG PHẢI CHỜ
    let cachedCSV = null;
    try {
        cachedCSV = localStorage.getItem(CACHE_CSV_KEY);
    } catch (e) {}

    let hasRenderedFromCache = false;
    if (cachedCSV && typeof cachedCSV === "string" && cachedCSV.length > 500) {
        try {
            const cachedList = processProductsFromCSV(cachedCSV);
            if (cachedList && cachedList.length > 0) {
                products = cachedList;
                createFilters();
                displayProducts(products);
                hasRenderedFromCache = true;
                console.log("TSPORT: Đã hiển thị tức thì " + products.length + " sản phẩm từ cache LocalStorage");
            }
        } catch (eCache) {
            console.warn("TSPORT: Lỗi phân tích cache:", eCache);
        }
    }

    // Nếu chưa có cache, hiển thị Skeleton chờ tải
    if (!hasRenderedFromCache) {
        container.innerHTML = getSkeletonCardsHTML(6);
    }

    // 2. TẢI DỮ LIỆU MỚI NHẤT VỚI CƠ CHẾ ĐA ĐƯỜNG TRUYỀN & TỰ ĐỘNG DỰ PHÒNG
    let text = "";
    let fetchError = null;

    // Lần 1: Gọi endpoint chính Google Sheets GVIZ (Timeout 6 giây)
    try {
        console.log("TSPORT: Đang kết nối đường truyền chính (GVIZ)...");
        text = await fetchCSVWithTimeout(SHEET_URL, 6000);
    } catch (err1) {
        console.warn("TSPORT: Đường truyền chính không phản hồi:", err1.message);
        fetchError = err1;

        // Lần 2: Tự động chuyển sang endpoint dự phòng Google Sheet Export CSV (Timeout 6 giây)
        if (typeof SHEET_FALLBACK_URL !== "undefined" && SHEET_FALLBACK_URL) {
            try {
                console.log("TSPORT: Đang chuyển sang đường truyền dự phòng (EXPORT CSV)...");
                text = await fetchCSVWithTimeout(SHEET_FALLBACK_URL, 6000);
                fetchError = null; // Thành công qua đường dự phòng
            } catch (err2) {
                console.warn("TSPORT: Đường truyền dự phòng cũng lỗi:", err2.message);
                fetchError = err2;
            }
        }
    }

    // 3. XỬ LÝ KẾT QUẢ TẢI
    if (text && text.length > 200) {
        try {
            const freshProducts = processProductsFromCSV(text);
            if (freshProducts && freshProducts.length > 0) {
                // Kiểm tra xem dữ liệu có thay đổi so với hiện tại không
                const isDifferent = !hasRenderedFromCache || text !== cachedCSV || products.length !== freshProducts.length;
                if (isDifferent) {
                    products = freshProducts;
                    createFilters();
                    displayProducts(products);
                    console.log("TSPORT: Cập nhật thành công " + products.length + " sản phẩm mới nhất");
                } else {
                    const heroStockEl = document.getElementById("uHeroStockVal");
                    if (heroStockEl && (!heroStockEl.textContent || heroStockEl.textContent.trim() === "--") && Array.isArray(products) && products.length) {
                        const availCount = products.filter((p) => !/đã bán|da ban/i.test(String(p["Tình trạng vợt"] || "") + " " + String(p["Giá"] || ""))).length;
                        heroStockEl.textContent = String(availCount);
                    }
                }
                // Lưu lại vào LocalStorage
                try {
                    localStorage.setItem(CACHE_CSV_KEY, text);
                    localStorage.setItem(CACHE_CSV_TIME, Date.now().toString());
                } catch (eStore) {}
                return;
            }
        } catch (eProcess) {
            console.error("TSPORT: Lỗi xử lý CSV mới:", eProcess);
            fetchError = eProcess;
        }
    }

    // 4. NẾU TẤT CẢ ĐƯỜNG TRUYỀN ĐỀU THẤT BẠI
    if (hasRenderedFromCache && products && products.length > 0) {
        // Khách hàng vẫn có danh sách sản phẩm để xem và chốt vợt bình thường
        console.warn("TSPORT: Không lấy được bản cập nhật mới nhất, đang giữ giao diện từ cache.");
        const countLine = document.querySelector(".count-line") || document.getElementById("count");
        if (countLine && !document.getElementById("tsportOfflineNotice")) {
            const notice = document.createElement("span");
            notice.id = "tsportOfflineNotice";
            notice.style.cssText = "display:inline-block; margin-left:8px; font-size:12px; color:#f59e0b; font-weight:600;";
            notice.textContent = "⚡ Đang xem bản lưu sẵn";
            countLine.appendChild(notice);
        }
        return;
    }

    // Nếu chưa có cache và đường truyền lỗi hoàn toàn: Hiển thị giao diện thân thiện kèm nút Thử lại
    console.error("TSPORT LOAD PRODUCTS FAILED:", fetchError);
    container.innerHTML = `
        <div class="loading" style="padding: 30px 16px; text-align: center;">
            <div style="font-size: 32px; margin-bottom: 12px;">📡</div>
            <div style="font-size: 16px; font-weight: 700; color: #f8fafc; margin-bottom: 8px;">
                Đường truyền mạng đang bị gián đoạn
            </div>
            <div style="font-size: 13.5px; color: #94a3b8; max-width: 400px; margin: 0 auto 18px; line-height: 1.5;">
                Không thể kết nối đến dữ liệu sản phẩm. Vui lòng kiểm tra lại kết nối mạng 3G/4G/Wi-Fi của bạn.
            </div>
            <button onclick="loadProducts()" style="
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 10px 22px;
                background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
                color: #ffffff;
                border: none;
                border-radius: 10px;
                font-weight: 700;
                font-size: 14px;
                cursor: pointer;
                box-shadow: 0 4px 14px rgba(2, 132, 199, 0.35);
            ">
                🔄 Thử tải lại ngay
            </button>
        </div>
    `;
}

/* =====================================================
   FILTERS
===================================================== */

function createFilters() {

    const brandFilter =
        document.getElementById(
            "brandFilter"
        );


    const styleFilter =
        document.getElementById(
            "styleFilter"
        );


    brandFilter.innerHTML =
        `<option value="">Tìm kiếm hãng &amp; phụ kiện</option>`;


    styleFilter.innerHTML =
        `<option value="">Tìm kiếm lối đánh</option>`;


    const rawBrands =
        [
            ...new Set(
                products
                    .map(
                        product =>
                            String(product["Hãng"] || "").trim()
                    )
                    .filter(Boolean)
            )
        ];

    const priorityOrder = ["Yonex", "Lining", "Victor"];
    const sortedBrands = [
        ...priorityOrder.filter(b => rawBrands.includes(b)),
        ...rawBrands.filter(b => !priorityOrder.includes(b) && b !== "Khác"),
        ...(rawBrands.includes("Khác") ? ["Khác"] : [])
    ];


    sortedBrands.forEach(
        brand => {

            const option =
                document.createElement(
                    "option"
                );

            option.value = brand;

            option.textContent =
                brand === "Khác"
                    ? "🏸 Hãng khác"
                    : `🏸 ${brand}`;

            brandFilter.appendChild(
                option
            );

        }
    );

    const hasShoes = products.some(p => p._accessoryType === "Giày");
    const hasBags = products.some(p => p._accessoryType === "Balo");

    if (hasShoes) {
        const shoeOption = document.createElement("option");
        shoeOption.value = "__cat_giay__";
        shoeOption.textContent = "👟 Giày cầu lông";
        brandFilter.appendChild(shoeOption);
    }

    if (hasBags) {
        const bagOption = document.createElement("option");
        bagOption.value = "__cat_balo__";
        bagOption.textContent = "🎒 Balo / Túi vợt";
        brandFilter.appendChild(bagOption);
    }


    const availableStyles = new Set();
    products.forEach(product => {
        const cats = product._styleCategories || [];
        cats.forEach(cat => availableStyles.add(cat));
    });

    PLAYSTYLE_STANDARD_OPTIONS.forEach(
        item => {

            if (!availableStyles.has(item.value)) {
                return;
            }

            const option =
                document.createElement(
                    "option"
                );

            option.value = item.value;

            option.textContent = item.label;

            styleFilter.appendChild(
                option
            );

        }
    );

    if (typeof populateMultiFilterOptions === "function") {
        populateMultiFilterOptions(sortedBrands, hasShoes, hasBags, availableStyles);
    }

}

function getMultiFilterValues(name) {
    return Array.from(
        document.querySelectorAll('#tsMultiFilterPanel input[name="' + name + '"]:checked')
    ).map(el => el.value);
}

function populateMultiFilterOptions(sortedBrands, hasShoes, hasBags, availableStyles) {
    const brandBox = document.getElementById("tsMfBrandList");
    const styleBox = document.getElementById("tsMfStyleList");
    if (brandBox) {
        const brandChips = sortedBrands.map(b => ({
            value: b,
            label: b === "Khác" ? "Hãng khác" : b
        }));
        if (hasShoes) brandChips.push({ value: "__cat_giay__", label: "Giày cầu lông" });
        if (hasBags) brandChips.push({ value: "__cat_balo__", label: "Balo / Túi" });
        brandBox.innerHTML = brandChips.map(c =>
            `<label class="ts-mf-chip"><input type="checkbox" name="mf-brand" value="${escapeHTML(c.value)}"><span>${escapeHTML(c.label)}</span></label>`
        ).join("");
    }
    if (styleBox) {
        const styleChips = PLAYSTYLE_STANDARD_OPTIONS.filter(item => availableStyles.has(item.value));
        styleBox.innerHTML = styleChips.map(s =>
            `<label class="ts-mf-chip"><input type="checkbox" name="mf-style" value="${escapeHTML(s.value)}"><span>${escapeHTML(s.label)}</span></label>`
        ).join("");
    }
    bindMultiFilterEvents();
}

let _mfEventsBound = false;
function bindMultiFilterEvents() {
    const panel = document.getElementById("tsMultiFilterPanel");
    if (panel && !panel.dataset.mfBound) {
        panel.dataset.mfBound = "1";
        panel.addEventListener("change", (ev) => {
            const target = ev.target;
            if (target && target.matches('input[type="checkbox"]')) {
                const chip = target.closest(".ts-mf-chip");
                if (chip) chip.classList.toggle("is-checked", target.checked);
                filterProducts();
            }
        });
    }
    if (_mfEventsBound) return;
    _mfEventsBound = true;
    const toggleBtn = document.getElementById("tsMfToggleBtn");
    const doneBtn = document.getElementById("tsMfDoneBtn");
    const setOpen = (open) => {
        if (!panel || !toggleBtn) return;
        panel.style.display = open ? "block" : "none";
        toggleBtn.classList.toggle("is-open", open);
        toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    };
    if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
            const isOpen = panel && panel.style.display !== "none";
            setOpen(!isOpen);
        });
    }
    if (doneBtn) {
        doneBtn.addEventListener("click", () => setOpen(false));
    }
}


/* =====================================================
   DISPLAY PRODUCTS & VIEWPORT SCROLL REVEAL
===================================================== */

let cardRevealObserver = null;
let cardPreloadObserver = null;
let idleWarmupTimer = null;
let lastRevealScrollY = 0;
let lastRevealScrollTime = 0;

function warmCardImage(card) {
    if (document.body.classList.contains("is-detail-open")) return;
    const img = card && card.querySelector ? card.querySelector("img") : null;
    if (!img || img.dataset.warmed) return;
    img.dataset.warmed = "1";
    img.loading = "eager";
    img.decoding = "async";
    if (typeof img.decode === "function") {
        img.decode().catch(() => {});
    }
}

function scheduleIdleImageWarmup(container) {
    if (idleWarmupTimer) {
        clearTimeout(idleWarmupTimer);
        idleWarmupTimer = null;
    }
    // Only warm up to 4 cards just below the fold when idle, avoiding 100+ MB background saturation
    if (document.body.classList.contains("is-detail-open")) return;
    const pendingImgs = Array.from(container.querySelectorAll('img[loading="lazy"]')).slice(0, 4);
    if (!pendingImgs.length) return;
    idleWarmupTimer = setTimeout(() => {
        if (document.body.classList.contains("is-detail-open")) return;
        pendingImgs.forEach((img) => {
            if (!img.dataset.warmed) {
                img.dataset.warmed = "1";
                img.loading = "eager";
            }
        });
    }, 1200);
}

function observeProductCards(container) {

    const cards =
        Array.from(
            container.querySelectorAll(
                ".card.reveal-pending"
            )
        );


    if (!cards.length) {
        return;
    }


    if (!("IntersectionObserver" in window)) {

        cards.forEach(card => {
            card.classList.remove("reveal-pending");
            card.classList.add("reveal-visible");
        });

        return;

    }


    if (cardRevealObserver) {
        cardRevealObserver.disconnect();
    }
    if (cardPreloadObserver) {
        cardPreloadObserver.disconnect();
    }

    cardPreloadObserver = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    warmCardImage(entry.target);
                    cardPreloadObserver.unobserve(entry.target);
                }
            });
        },
        {
            root: null,
            rootMargin: "320px 0px 520px 0px",
            threshold: 0
        }
    );


    lastRevealScrollY =
        window.scrollY || window.pageYOffset || 0;
    lastRevealScrollTime =
        performance.now();


    cardRevealObserver =
        new IntersectionObserver(
            entries => {

                const visibleEntries =
                    entries.filter(
                        entry => entry.isIntersecting
                    );


                if (!visibleEntries.length) {
                    return;
                }


                const now = performance.now();
                const currentY =
                    window.scrollY || window.pageYOffset || 0;
                const scrollDelta =
                    Math.abs(currentY - lastRevealScrollY);
                const timeDelta =
                    Math.max(1, now - lastRevealScrollTime);

                /* Nếu khách cuộn nhanh (vận tốc cao hoặc nhiều card cùng lọt vào viewport), hiện gần như tức thì */
                const isFastScroll =
                    scrollDelta > 260 ||
                    (scrollDelta / timeDelta) > 1.1 ||
                    visibleEntries.length > 6;

                lastRevealScrollY = currentY;
                lastRevealScrollTime = now;


                visibleEntries.forEach(
                    (entry, batchIndex) => {

                        const card =
                            entry.target;

                        const delayMs =
                            isFastScroll
                                ? 0
                                : Math.min(
                                    batchIndex * 28,
                                    112
                                );

                        card.style.setProperty(
                            "--reveal-delay",
                            `${delayMs}ms`
                        );

                        if (isFastScroll) {
                            card.classList.add(
                                "reveal-fast"
                            );
                        }

                        card.classList.remove(
                            "reveal-pending"
                        );

                        card.classList.add(
                            "reveal-visible"
                        );

                        cardRevealObserver.unobserve(
                            card
                        );

                        setTimeout(() => {
                            card.style.removeProperty(
                                "--reveal-delay"
                            );
                            card.classList.remove(
                                "reveal-fast"
                            );
                        }, delayMs + 300);

                    }
                );

            },
            {
                root: null,
                rootMargin: "200px 0px 420px 0px",
                threshold: 0.01
            }
        );


    cards.forEach(card => {
        cardRevealObserver.observe(card);
        cardPreloadObserver.observe(card);
    });

    scheduleIdleImageWarmup(container);

}


function displayProducts(list) {

    const container =
        document.getElementById(
            "products"
        );


    const count =
        document.getElementById(
            "count"
        );


    container.classList.remove("no-reanimate");

    if (cardRevealObserver) {
        cardRevealObserver.disconnect();
    }
    if (cardPreloadObserver) {
        cardPreloadObserver.disconnect();
    }

    cardPreloadObserver = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    warmCardImage(entry.target);
                    cardPreloadObserver.unobserve(entry.target);
                }
            });
        },
        {
            root: null,
            rootMargin: "320px 0px 520px 0px",
            threshold: 0
        }
    );

    container.innerHTML = "";


    const hasActiveFilter =
        typeof isAnyFilterActive === "function" &&
        isAnyFilterActive();

    count.innerHTML = `
        <span class="count-line">${list.length} sản phẩm</span>
        ${
            hasActiveFilter
            ? `<button type="button" class="filter-reset-btn" onclick="resetAllFilters()">↺ Đặt lại lọc</button>`
            : ""
        }
    `;

    const heroStockEl = document.getElementById("uHeroStockVal");
    if (heroStockEl && Array.isArray(products) && products.length) {
        const availCount = products.filter((p) => !/đã bán|da ban/i.test(String(p["Tình trạng vợt"] || "") + " " + String(p["Giá"] || ""))).length;
        heroStockEl.textContent = String(availCount);
    }


    if (!list.length) {

        if (products && products.length > 0 && hasActiveFilter) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-title">
                        Không tìm thấy cây vợt phù hợp
                    </div>
                    <div class="empty-state-sub">
                        Hãy thử từ khóa khác hoặc đặt lại bộ lọc để xem toàn bộ vợt đang sẵn tại shop.
                    </div>
                    <button
                        type="button"
                        class="empty-reset-btn"
                        onclick="resetAllFilters()"
                    >
                        ↺ Xem tất cả vợt
                    </button>
                </div>
            `;
        } else {
            container.innerHTML = `
                <div class="loading">
                    Chưa có sản phẩm.
                </div>
            `;
        }

        return;

    }


    const fragment =
        document.createDocumentFragment();
    const nowTime =
        Date.now();


    list.forEach(
        (product, index) => {

            const card =
                document.createElement(
                    "div"
                );


            card.className =
                "card reveal-pending";
            if (product["Mã"]) {
                card.dataset.code = String(product["Mã"]).trim().toUpperCase();
            }


            const image =
                getImageUrl(
                    product["Ảnh"]
                );


            let imageHTML = "";


            if (image) {

                imageHTML = `
                    <img
                        class="is-img-loading"
                        src="${escapeHTML(image)}"
                        alt="${escapeHTML(
                            product["Tên vợt"] || ""
                        )}"
                        loading="${index < 6 ? "eager" : "lazy"}"
                        fetchpriority="${index < 4 ? "high" : (index < 8 ? "auto" : "low")}"
                        decoding="async"
                        onload="this.classList.remove('is-img-loading');this.classList.add('is-img-loaded');"
                        onerror="this.classList.remove('is-img-loading');this.style.display='none';"
                    >
                `;

            } else {

                imageHTML = `
                    <div class="no-image">
                        Không có ảnh
                    </div>
                `;

            }


            const postTime =
                product._postTime ??
                parseProductDate(
                    product["Ngày đăng"]
                );


            const isRecent =
                postTime > 0 &&
                (nowTime - postTime) >= -86400000 &&
                (nowTime - postTime) <= 7 * 86400000;


            const isDeposited = typeof isProductDeposited === "function" && isProductDeposited(product);
            const isDepositPending = !isDeposited && typeof isProductDepositPending === "function" && isProductDepositPending(product);
            const isHot = !isDeposited && typeof isProductHot === "function" && isProductHot(product);

            if (isDeposited) {
                card.classList.add("is-deposited");
            } else if (isHot) {
                card.classList.add("is-hot-racket");
            }

            const newBadgeHTML =
                isDeposited
                ? `<div class="card-badge-deposited">🔒 Đã đặt cọc</div>`
                : isDepositPending
                    ? `<div class="card-badge-pending">⏳ Chờ duyệt cọc</div>`
                    : isHot
                        ? `<div class="card-badge-hot">🔥 HOT</div>`
                        : (isRecent ? `<div class="card-badge-new">Mới về</div>` : "");


            const codeHTML =
                product["Mã"]
                ?
                `
                    <div class="card-code">
                        #${escapeHTML(
                            product["Mã"]
                        )}
                    </div>
                `
                :
                "";


            const hideOldDate =
                postTime > 0 &&
                (nowTime - postTime) > 60 * 86400000;

            const dateHTML =
                (product["Ngày đăng"] && !hideOldDate)
                ?
                `
                    <div class="post-date">
                        ${formatDisplayDate(
                            product["Ngày đăng"]
                        )}
                    </div>
                `
                :
                "";

            const styleHTML =
                (product["Lối đánh"] || product._accessoryType)
                ?
                `
                    <div class="meta-style">
                        ${escapeHTML(
                            getCompactStyleForCard(
                                product["Lối đánh"],
                                product["Tên vợt"]
                            )
                        )}
                    </div>
                `
                :
                "";


            const condRaw = String(product["Tình trạng vợt"] || "").trim();
            let condBadgeHTML = "";
            if (condRaw) {
                const condLow = condRaw.toLowerCase();
                let condCls = "is-cond-high";
                if (/cọc|giữ chỗ|hết/.test(condLow)) {
                    condCls = "is-cond-sold";
                } else {
                    const pctMatch = condLow.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*%/);
                    if (pctMatch && parseFloat(pctMatch[1]) < 95) {
                        condCls = "is-cond-mid";
                    }
                }
                condBadgeHTML = `<span class="card-cond-pill ${condCls}">${escapeHTML(condRaw)}</span>`;
            }

            const stringCond = String(product["Tình trạng cước"] || "").trim();

            card.innerHTML = `

                <div class="image-box">
                    ${newBadgeHTML}
                    ${imageHTML}
                    ${image ? '<div class="ts-img-watermark" aria-hidden="true">TSPORT - vợt cũ</div>' : ''}
                    <div class="card-quick-view">
                        Xem chi tiết →
                    </div>
                </div>

                <div class="card-info">

                    <div class="card-top-row">

                        <div class="brand">
                            ${escapeHTML(
                                product["Hãng"] || ""
                            )}
                        </div>

                        ${codeHTML}

                    </div>

                    <div class="name">
                        ${escapeHTML(
                            product["Tên vợt"] || ""
                        )}
                    </div>

                    <div class="card-price-row">
                        ${renderPriceHTML(product)}
                        ${condBadgeHTML}
                    </div>

                    <div class="meta">

                        <div class="meta-condition">${escapeHTML(stringCond)}</div>

                    </div>

                    <div class="card-bottom-row">
                        ${styleHTML}
                        ${dateHTML}
                        ${(!isDeposited && !isDepositPending && product["Mã"])
                            ? `<button type="button" class="card-cart-btn${(window.tsCart && window.tsCart.has(product["Mã"])) ? " is-in-cart" : ""}" data-cart-code="${escapeHTML(String(product["Mã"]).trim().toUpperCase())}" title="Thêm vào giỏ hàng" aria-label="Thêm vào giỏ hàng">🛒</button>`
                            : ""}
                    </div>

                </div>

            `;

            const cartBtn = card.querySelector(".card-cart-btn");
            if (cartBtn) {
                cartBtn.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    if (window.tsCart && typeof window.tsCart.toggle === "function") {
                        window.tsCart.toggle(product);
                    }
                });
            }


            card.addEventListener(
                "click",
                () => {
                    const searchEl = document.getElementById("search");
                    const currentQuery = searchEl ? searchEl.value.trim() : "";
                    if (currentQuery && typeof SearchAnalytics !== "undefined") {
                        SearchAnalytics.logEvent("product_opened_from_search", {
                            query: currentQuery,
                            code: product["Mã"] || "",
                            name: product["Tên vợt"] || ""
                        });
                    }
                    showDetail(product);
                }
            );


            fragment.appendChild(
                card
            );

        }
    );


    container.appendChild(fragment);

    observeProductCards(container);

}


/* =====================================================
   FILTER PRODUCTS
===================================================== */

function isAnyFilterActive() {
    const searchEl = document.getElementById("search");
    const brandEl = document.getElementById("brandFilter");
    const styleEl = document.getElementById("styleFilter");
    const sortEl = document.getElementById("sortFilter");
    const priceEl = document.getElementById("priceFilter");
    const multiCount = document.querySelectorAll('#tsMultiFilterPanel input[type="checkbox"]:checked').length;

    return Boolean(
        (searchEl && searchEl.value.trim()) ||
        (brandEl && brandEl.value) ||
        (styleEl && styleEl.value) ||
        (sortEl && sortEl.value) ||
        (priceEl && priceEl.value) ||
        multiCount > 0
    );
}

function updateFilterUIState() {
    const searchEl = document.getElementById("search");
    const clearBtn = document.getElementById("searchClear");

    if (clearBtn && searchEl) {
        clearBtn.classList.toggle(
            "is-visible",
            searchEl.value.trim().length > 0
        );
    }

    ["brandFilter", "styleFilter", "sortFilter", "priceFilter"].forEach(id => {
        const selectEl = document.getElementById(id);
        if (selectEl) {
            selectEl.classList.toggle(
                "is-active",
                Boolean(selectEl.value)
            );
        }
    });

    const badge = document.getElementById("tsMfCountBadge");
    if (badge) {
        const cnt = document.querySelectorAll('#tsMultiFilterPanel input[type="checkbox"]:checked').length;
        badge.textContent = String(cnt);
        badge.style.display = cnt > 0 ? "inline-flex" : "none";
    }
}

function resetAllFilters() {
    const searchEl = document.getElementById("search");
    if (searchEl) searchEl.value = "";

    ["brandFilter", "styleFilter", "sortFilter", "priceFilter"].forEach(id => {
        const selectEl = document.getElementById(id);
        if (selectEl) selectEl.value = "";
    });

    document.querySelectorAll('#tsMultiFilterPanel input[type="checkbox"]:checked').forEach(cb => {
        cb.checked = false;
        const chip = cb.closest(".ts-mf-chip");
        if (chip) chip.classList.remove("is-checked");
    });

    updateFilterUIState();
    filterProducts();
}


/* =====================================================
   SMART SEARCH: MULTI-TIER RANKING & AUTOCOMPLETE
===================================================== */

/**
 * Thuật toán xếp hạng đa tầng nghiêm ngặt (Tiers 1 -> 6 + Tie-breaker theo xu hướng)
 * Đảm bảo độ chính xác của từ khóa luôn ưu tiên tuyệt đối hơn độ phổ biến.
 */
/**
 * Tính điểm liên quan trực tiếp (Relevance Scoring) để xếp hạng sản phẩm trong cùng 1 Tier
 * Ưu tiên: Tên sản phẩm bắt đầu bằng từ khóa -> Tên chứa từ khóa -> Tên chứa tiểu từ model -> Khớp bí danh gián tiếp
 */
function computeRelevanceScore(idx, cleanQ, compactQ, decomp) {
    let score = 0;
    const pName = idx.normName;
    const nameTokens = idx.nameTokens || [];

    // 1. Tên sản phẩm bắt đầu bằng từ khóa tìm kiếm (ƯU TIÊN CỰC CAO)
    // Ví dụ: query "ax" -> "ax 100 gen2", "ax 20 3u", "ax40" (+1000 điểm)
    if (pName.startsWith(cleanQ) || idx.compactName.startsWith(compactQ)) {
        score += 1000;
    }

    // 2. Chứa từ khóa chính xác trong tên thực tế (không phải chỉ do alias nội bộ)
    if (nameTokens.includes(cleanQ) || nameTokens.includes(compactQ)) {
        score += 500;
    }

    // 3. Khớp tiền tố token thực tế trong tên
    if (nameTokens.some(t => t.startsWith(cleanQ))) {
        score += 300;
    }

    // 4. Nếu là từ khóa ghép (ví dụ ax10 hoặc ax 10):
    // Kiểm tra xem tên có chứa cả tiền tố và hậu tố không
    if (decomp) {
        const rem = decomp.remainder;
        const remNorm = decomp.remNorm;
        if (idx.compactName.includes(decomp.prefix + remNorm)) {
            score += 800;
        } else if (idx.compactName.startsWith(decomp.prefix) && idx.compactName.includes(remNorm)) {
            score += 600;
        } else if (nameTokens.some(t => t.startsWith(remNorm))) {
            score += 200;
        }
    }

    // 5. Chứa chuỗi con trong tên
    if (cleanQ.length >= 2 && pName.includes(cleanQ)) {
        score += 150;
    }

    return score;
}

function rankAndFilterProducts(rawQuery, candidates) {
    if (!Array.isArray(candidates)) candidates = products;
    const cleanQuery = String(rawQuery || "").trim();
    if (!cleanQuery) return candidates.map(p => ({ product: p, tier: 0 }));

    // 1. Chế độ A: Khớp chính xác 100% mã sản phẩm (Requirement 4.10.A)
    const normCodeQ = typeof normalizeProductCode === "function" ? normalizeProductCode(cleanQuery) : cleanQuery.replace(/[\s\-_/\\.]+/g, "").toUpperCase();
    if (normCodeQ) {
        const exactCodeMatches = [];
        for (let i = 0; i < candidates.length; i++) {
            const p = candidates[i];
            const idx = p._searchIndex || buildProductSearchIndex(p);
            if (idx && idx.normCode === normCodeQ) {
                exactCodeMatches.push({ product: p, tier: 1 });
            }
        }
        if (exactCodeMatches.length > 0) {
            // CÔ LẬP TUYỆT ĐỐI: Chỉ hiển thị sản phẩm có mã trùng khớp chính xác!
            return exactCodeMatches;
        }
    }

    // 2. Chế độ tiền tố mã sản phẩm (Requirement 4.10.A)
    // Nếu truy vấn có định dạng tiền tố mã như K10, YN0, LN1, VT0
    if (/^(K|YN|LN|VT)\d+$/i.test(normCodeQ)) {
        const prefixMatches = [];
        for (let i = 0; i < candidates.length; i++) {
            const p = candidates[i];
            const idx = p._searchIndex || buildProductSearchIndex(p);
            if (idx && idx.normCode && idx.normCode.startsWith(normCodeQ)) {
                prefixMatches.push({ product: p, tier: 1 });
            }
        }
        return prefixMatches;
    }

    // 3. Chế độ B: Tìm theo keyword, bí danh, model, từ khóa ghép (Requirement 4.10.B)
    const normQuery = removeVietnameseTones(cleanQuery);
    const cleanQ = normalizeSearchText(cleanQuery);
    const compactQuery = normQuery.replace(/[\s\-_/\\.]+/g, "");
    const queryTokens = cleanQ.split(/\s+/).filter(Boolean);
    const queryLen = cleanQ.length;
    const isShortAlphaNum = /^[a-z0-9]{1,3}$/i.test(compactQuery);

    const decomp = typeof decomposeCompoundQuery === "function" ? decomposeCompoundQuery(cleanQ) : null;
    const linesForQ = typeof getLinesForPrefix === "function" ? getLinesForPrefix(cleanQ) : [];
    const targetLineIds = linesForQ.map(l => l.id);

    const matches = [];

    for (let i = 0; i < candidates.length; i++) {
        const p = candidates[i];
        const idx = p._searchIndex || buildProductSearchIndex(p);
        if (!idx) continue;

        let tier = 999;
        const pName = idx.normName;
        const pLine = idx.line;
        const pTokens = idx.tokens;

        // Tier 1: Khớp chính xác 100% tên vợt
        if (pName === cleanQ || idx.compactName === compactQuery) {
            tier = 1;
        }
        // Tier 2: Khớp từ khóa ghép (Compound match: ax88d -> Astrox + 88d, ha 2000 -> Halbertec + 2000)
        else if (decomp) {
            const decompLineIds = decomp.lines.map(l => l.id);
            let lineMatched = pLine && decompLineIds.includes(pLine.id);
            if (!lineMatched) {
                lineMatched = decomp.lines.some(l => l.aliases.some(a => pName.startsWith(a)));
            }

            if (lineMatched) {
                const remNorm = decomp.remNorm;
                let remHit = false;
                if (remNorm && idx.compactName.includes(remNorm)) {
                    remHit = true;
                } else if (decomp.remTokens && decomp.remTokens.length > 0) {
                    remHit = decomp.remTokens.every(rt => {
                        if (rt.length === 1) return pTokens.has(rt);
                        return pTokens.has(rt) || Array.from(pTokens).some(t => t.startsWith(rt));
                    });
                }
                // Hỗ trợ đặc biệt Victor ARS 90K: tên trong catalog là "Victor arsp 90 mtl"
                if (!remHit && pLine && pLine.id === "auraspeed" && decomp.remainder.includes("90") && pTokens.has("90")) {
                    remHit = true;
                }
                if (remHit) {
                    tier = 2;
                }
            }
        }

        // Tier 3: Khớp bí danh dòng vợt (Line Alias: ha, hal, hbt, halbertec, astrox, nanoflare, cannon)
        if (tier > 2 && targetLineIds.length > 0) {
            if (pLine && targetLineIds.includes(pLine.id)) {
                tier = 3;
            }
        }

        // Tier 4: Khớp toàn bộ các từ khóa (Multi-token match: ax force cannon, ax af cannon, cannon pro)
        if (tier > 3 && queryTokens.length > 0) {
            let allMatch = true;
            for (let j = 0; j < queryTokens.length; j++) {
                const qt = queryTokens[j];
                const tokenHit = (
                    pTokens.has(qt) ||
                    (qt.length >= 2 && Array.from(pTokens).some(t => t.startsWith(qt))) ||
                    (idx.normBrand !== "khac" && (idx.normBrand === qt || idx.normBrand.startsWith(qt))) ||
                    (pLine && pLine.aliases.some(a => a === qt || (qt.length >= 2 && a.startsWith(qt))))
                );
                if (!tokenHit) {
                    allMatch = false;
                    break;
                }
            }
            if (allMatch) {
                tier = 4;
            }
        }

        // Tier 5: Khớp chuỗi con trong tên vợt (Substring match cho từ khóa >= 3 ký tự)
        if (tier > 4 && cleanQ.length >= 3 && pName.includes(cleanQ)) {
            tier = 5;
        }

        // Tier 6: Khớp gần đúng xử lý lỗi gõ nhẹ (Fuzzy matching Levenshtein + Damerau transposition)
        if (tier > 5 && queryLen >= 4 && !isShortAlphaNum) {
            const maxDist = queryLen >= 8 ? 2 : 1;
            const hasFuzzy = Array.from(pTokens).some(t => {
                if (t.length < 3 || /^\d+$/.test(t)) return false;
                return getLevenshteinDistance(cleanQ, t) <= maxDist;
            });
            if (hasFuzzy) {
                tier = 6;
            }
        }

        // STRICT MODEL SUFFIX GUARD: ax88d TUYỆT ĐỐI KHÔNG khớp 88s (và ngược lại)
        if (cleanQ.includes("88d") || (decomp && decomp.remainder.includes("88d"))) {
            if (pTokens.has("88s") && !pTokens.has("88d")) {
                tier = 999;
            }
        }
        if (cleanQ.includes("88s") || (decomp && decomp.remainder.includes("88s"))) {
            if (pTokens.has("88d") && !pTokens.has("88s")) {
                tier = 999;
            }
        }

        if (tier <= 6) {
            const score = computeRelevanceScore(idx, cleanQ, compactQuery, decomp);
            matches.push({ product: p, tier: tier, score: score });
        }
    }

    // Sắp xếp phân tầng đa tiêu chí:
    // 1. Tier ưu tiên cao hơn đứng trước (Tier 1 > Tier 2 > Tier 3...)
    // 2. Trong cùng 1 Tier: Sản phẩm có tên thực tế khớp từ khóa (score cao hơn) đứng trước
    // 3. Điểm quan tâm khách hàng (Interest Score) làm tiêu chí tiếp theo
    matches.sort((a, b) => {
        if (a.tier !== b.tier) {
            return a.tier - b.tier;
        }
        const scoreDiff = (b.score || 0) - (a.score || 0);
        if (scoreDiff !== 0) {
            return scoreDiff;
        }
        if (typeof SearchAnalytics !== "undefined") {
            const scoreA = SearchAnalytics.getProductInterestScore(a.product["Mã"] || a.product["Tên vợt"]);
            const scoreB = SearchAnalytics.getProductInterestScore(b.product["Mã"] || b.product["Tên vợt"]);
            if (scoreA !== scoreB) {
                return scoreB - scoreA;
            }
        }
        return 0;
    });

    return matches;
}

let autocompleteSelectedIdx = -1;
let autocompleteDebounceTimer = null;
let currentSuggestions = [];

function closeAutocomplete() {
    const box = document.getElementById("searchAutocomplete");
    if (box) {
        box.style.display = "none";
        box.innerHTML = "";
    }
    autocompleteSelectedIdx = -1;
    currentSuggestions = [];
}

function renderAutocomplete(query, matches) {
    const box = document.getElementById("searchAutocomplete");
    if (!box) return;

    const trimmed = String(query || "").trim();
    if (!trimmed) {
        closeAutocomplete();
        return;
    }

    const isMobile = window.innerWidth <= 600;
    const maxItems = isMobile ? 6 : 8;
    const itemsToShow = matches.slice(0, maxItems);
    currentSuggestions = itemsToShow.map(m => m.product);

    if (itemsToShow.length === 0) {
        box.innerHTML = `
            <div class="search-suggest-empty">
                Không tìm thấy vợt phù hợp với “<span class="empty-highlight">${escapeHTML(trimmed)}</span>”
                <br>
                <button type="button" class="search-suggest-empty-btn" onclick="resetAllFilters()">Xem tất cả vợt</button>
            </div>
        `;
        box.style.display = "block";
        autocompleteSelectedIdx = -1;
        if (typeof SearchAnalytics !== "undefined") {
            SearchAnalytics.logEvent("search_zero_results", { query: trimmed });
        }
        return;
    }

    let html = "";
    itemsToShow.forEach((m, idx) => {
        const p = m.product;
        const name = p["Tên vợt"] || "Vợt cầu lông";
        const price = formatPrice(p["Giá"]);
        html += `
            <div class="search-suggest-item" role="option" data-index="${idx}" tabindex="-1">
                <span class="suggest-name" title="${escapeHTML(name)}">${escapeHTML(name)}</span>
                <span class="suggest-price">${escapeHTML(price)}</span>
            </div>
        `;
    });

    box.innerHTML = html;
    box.style.display = "block";
    autocompleteSelectedIdx = -1;

    const itemEls = box.querySelectorAll(".search-suggest-item");
    itemEls.forEach((el) => {
        el.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            const idx = Number(this.getAttribute("data-index"));
            selectAutocompleteIndex(idx);
        });
    });
}

function selectAutocompleteIndex(idx) {
    if (idx >= 0 && idx < currentSuggestions.length) {
        const product = currentSuggestions[idx];
        const searchInput = document.getElementById("search");
        const queryText = searchInput ? searchInput.value.trim() : "";

        if (typeof SearchAnalytics !== "undefined") {
            SearchAnalytics.logEvent("suggestion_selected", {
                query: queryText,
                code: product["Mã"] || "",
                name: product["Tên vợt"] || ""
            });
        }

        closeAutocomplete();
        showDetail(product);
    }
}

function highlightAutocompleteItem(index) {
    const box = document.getElementById("searchAutocomplete");
    if (!box) return;
    const items = box.querySelectorAll(".search-suggest-item");
    if (!items.length) return;

    items.forEach(el => el.classList.remove("is-selected"));
    if (index >= 0 && index < items.length) {
        items[index].classList.add("is-selected");
        items[index].scrollIntoView({ block: "nearest" });
    }
}


function filterProducts() {

    updateFilterUIState();

    const searchInput = document.getElementById("search");
    const rawSearch = searchInput ? searchInput.value.trim() : "";

    const brand =
        document.getElementById(
            "brandFilter"
        ).value;

    const style =
        document.getElementById(
            "styleFilter"
        ).value;

    const sort =
        document.getElementById(
            "sortFilter"
        ).value;

    const priceFilter =
        document.getElementById(
            "priceFilter"
        ).value;

    const mfPrices = getMultiFilterValues("mf-price");
    const mfBrands = getMultiFilterValues("mf-brand");
    const mfStyles = getMultiFilterValues("mf-style");
    const mfWeights = getMultiFilterValues("mf-weight");
    const mfStatus = getMultiFilterValues("mf-status");

    // Sử dụng thuật toán Xếp hạng đa tầng nếu có từ khóa tìm kiếm
    let candidateList = products;
    if (rawSearch) {
        const rankedMatches = rankAndFilterProducts(rawSearch, products);
        candidateList = rankedMatches.map(m => m.product);
    }

    const matchPriceRange = (price, key) =>
        (key === "under500" && price > 0 && price < 500) ||
        (key === "under1000" && price > 0 && price < 1000) ||
        (key === "500to1000" && price >= 500 && price < 1000) ||
        (key === "1000to2000" && price >= 1000 && price < 2000) ||
        (key === "2000plus" && price >= 2000);

    const matchSingleBrand = (product, accessoryType, b) =>
        (b === "__cat_giay__" && accessoryType === "Giày") ||
        (b === "__cat_balo__" && accessoryType === "Balo") ||
        (
            b !== "__cat_giay__" &&
            b !== "__cat_balo__" &&
            product["Hãng"] === b &&
            (b !== "Khác" || !accessoryType)
        );

    let filtered = candidateList.filter(product => {
        const price =
            product._effectivePriceNum ??
            (product._discount ? product._discount.salePriceK : (product._priceNum ?? getPriceNumber(product["Giá"])));

        const priceOK = mfPrices.length
            ? mfPrices.some(k => matchPriceRange(price, k))
            : (!priceFilter || matchPriceRange(price, priceFilter));

        const accessoryType =
            product._accessoryType ??
            detectProductAccessoryType(
                product["Lối đánh"],
                product["Tên vợt"]
            );

        const brandOK = mfBrands.length
            ? mfBrands.some(b => matchSingleBrand(product, accessoryType, b))
            : (!brand || matchSingleBrand(product, accessoryType, brand));

        const styleCategories =
            product._styleCategories ??
            getPlayStyleCategories(
                product["Lối đánh"],
                product["Tên vợt"]
            );

        const rawStyleLower = String(product["Lối đánh"] || "").toLowerCase();
        const styleOK = mfStyles.length
            ? mfStyles.some(st =>
                styleCategories.includes(st) ||
                product["Lối đánh"] === st ||
                (st === "Tấn công / Thiên công" && (rawStyleLower.includes("thiên công") || rawStyleLower.includes("tấn công"))) ||
                (st === "Công thủ toàn diện" && rawStyleLower.includes("toàn diện"))
              )
            : (!style || styleCategories.includes(style) || product["Lối đánh"] === style);

        const weightText = `${product["Tên vợt"] || ""} ${product["Lối đánh"] || ""} ${product["Tình trạng vợt"] || ""} ${product["Thông số"] || ""} ${product["Ghi chú"] || ""}`.toUpperCase();
        const weightOK = !mfWeights.length || mfWeights.some(w => weightText.includes(w));

        const isDep = (typeof isProductDeposited === "function" && isProductDeposited(product)) ||
            (typeof isProductDepositPending === "function" && isProductDepositPending(product));
        const availOK = !mfStatus.includes("available") || !isDep;
        const hotOK = !mfStatus.includes("hot") || (!isDep && typeof isProductHot === "function" && isProductHot(product));

        return brandOK && styleOK && priceOK && weightOK && availOK && hotOK;
    });


    if (sort === "hot") {

        filtered = filtered.filter(p => !(typeof isProductDeposited === "function" && isProductDeposited(p)) && typeof isProductHot === "function" && isProductHot(p));

    } else if (sort === "discount") {

        filtered = filtered.filter(p => Boolean(p._discount));

        filtered.sort((a, b) => {
            const hasDiscA = Boolean(a._discount);
            const hasDiscB = Boolean(b._discount);

            // Vợt đang giảm giá luôn ưu tiên hiển thị trước
            if (hasDiscA && !hasDiscB) return -1;
            if (!hasDiscA && hasDiscB) return 1;

            if (hasDiscA && hasDiscB) {
                // Ưu tiên tỷ lệ % giảm cao hơn lên trước
                const diffPercent = b._discount.discountPercent - a._discount.discountPercent;
                if (diffPercent !== 0) return diffPercent;
                // Nếu cùng %, ưu tiên mức giảm tuyệt đối cao hơn
                return b._discount.discountAmountK - a._discount.discountAmountK;
            }

            // Các vợt không giảm giá giữ nguyên thứ tự hoặc xếp theo mới nhất
            return (b._postTime ?? parseProductDate(b["Ngày đăng"])) -
                   (a._postTime ?? parseProductDate(a["Ngày đăng"]));
        });

    } else if (sort === "newest") {

        filtered.sort(
            (a, b) =>
                (b._postTime ?? parseProductDate(b["Ngày đăng"])) -
                (a._postTime ?? parseProductDate(a["Ngày đăng"]))
        );

    } else if (sort === "priceAsc") {

        filtered.sort((a, b) => {
            const pA = a._effectivePriceNum ?? (a._discount ? a._discount.salePriceK : (a._priceNum ?? getPriceNumber(a["Giá"])));
            const pB = b._effectivePriceNum ?? (b._discount ? b._discount.salePriceK : (b._priceNum ?? getPriceNumber(b["Giá"])));
            if (pA <= 0 && pB <= 0) return 0;
            if (pA <= 0) return 1;
            if (pB <= 0) return -1;
            return pA - pB;
        });

    } else if (sort === "priceDesc") {

        filtered.sort((a, b) => {
            const pA = a._effectivePriceNum ?? (a._discount ? a._discount.salePriceK : (a._priceNum ?? getPriceNumber(a["Giá"])));
            const pB = b._effectivePriceNum ?? (b._discount ? b._discount.salePriceK : (b._priceNum ?? getPriceNumber(b["Giá"])));
            if (pA <= 0 && pB <= 0) return 0;
            if (pA <= 0) return 1;
            if (pB <= 0) return -1;
            return pB - pA;
        });

    } else {

        // Mặc định: cây nào nhập càng cũ (Ngày đăng nhỏ hơn) càng đẩy lên đầu; cây thiếu ngày đưa xuống cuối
        filtered.sort((a, b) => {
            const tA = a._postTime ?? parseProductDate(a["Ngày đăng"]);
            const tB = b._postTime ?? parseProductDate(b["Ngày đăng"]);
            if (tA <= 0 && tB <= 0) return 0;
            if (tA <= 0) return 1;
            if (tB <= 0) return -1;
            return tA - tB;
        });

    }


    displayProducts(filtered);

}


/* =====================================================
   SEARCH EVENTS
===================================================== */

let searchRafId = null;

const searchInputEl = document.getElementById("search");
if (searchInputEl) {
    searchInputEl.addEventListener("input", () => {
        updateFilterUIState();
        const val = searchInputEl.value.trim();

        // 1. Cập nhật lọc danh mục chính bên dưới
        if (searchRafId) {
            cancelAnimationFrame(searchRafId);
        }
        searchRafId = requestAnimationFrame(() => {
            searchRafId = null;
            filterProducts();
        });

        // 2. Cập nhật Autocomplete thời gian thực (Debounce 120ms siêu mượt)
        clearTimeout(autocompleteDebounceTimer);
        if (!val) {
            closeAutocomplete();
            return;
        }

        autocompleteDebounceTimer = setTimeout(() => {
            const matches = rankAndFilterProducts(val, products);
            renderAutocomplete(val, matches);
        }, 120);
    });

    // Bàn phím điều hướng Autocomplete (Lên / Xuống / Enter / Escape)
    searchInputEl.addEventListener("keydown", (e) => {
        const box = document.getElementById("searchAutocomplete");
        const isOpen = box && box.style.display !== "none" && currentSuggestions.length > 0;

        if (e.key === "ArrowDown") {
            if (isOpen) {
                e.preventDefault();
                autocompleteSelectedIdx = (autocompleteSelectedIdx + 1) % currentSuggestions.length;
                highlightAutocompleteItem(autocompleteSelectedIdx);
            }
        } else if (e.key === "ArrowUp") {
            if (isOpen) {
                e.preventDefault();
                autocompleteSelectedIdx = (autocompleteSelectedIdx - 1 + currentSuggestions.length) % currentSuggestions.length;
                highlightAutocompleteItem(autocompleteSelectedIdx);
            }
        } else if (e.key === "Enter") {
            if (isOpen && autocompleteSelectedIdx >= 0) {
                e.preventDefault();
                selectAutocompleteIndex(autocompleteSelectedIdx);
            } else {
                closeAutocomplete();
                const q = searchInputEl.value.trim();
                if (q && typeof SearchAnalytics !== "undefined") {
                    SearchAnalytics.logEvent("search_submitted", { query: q });
                }
                filterProducts();
            }
        } else if (e.key === "Escape") {
            closeAutocomplete();
        }
    });
}

// Đóng Autocomplete khi bấm ra ngoài hoặc chạm ngoài màn hình cảm ứng
document.addEventListener("pointerdown", (e) => {
    const searchBox = document.querySelector(".search-box");
    if (searchBox && !searchBox.contains(e.target)) {
        closeAutocomplete();
    }
});


document
    .getElementById("brandFilter")
    .addEventListener(
        "change",
        filterProducts
    );


document
    .getElementById("styleFilter")
    .addEventListener(
        "change",
        filterProducts
    );


document
    .getElementById("sortFilter")
    .addEventListener(
        "change",
        filterProducts
    );


document
    .getElementById("priceFilter")
    .addEventListener(
        "change",
        filterProducts
    );


const searchClearBtn =
    document.getElementById("searchClear");

if (searchClearBtn) {
    searchClearBtn.addEventListener(
        "click",
        () => {
            const searchEl =
                document.getElementById("search");
            if (searchEl) {
                searchEl.value = "";
                searchEl.focus();
            }
            closeAutocomplete();
            filterProducts();
        }
    );
}

const tsportLogoEl = document.querySelector(".logo");
if (tsportLogoEl) {
    tsportLogoEl.style.cursor = "pointer";
    tsportLogoEl.title = "Sắp xếp theo thứ tự mới nhất";
    tsportLogoEl.addEventListener("click", () => {
        const sortEl = document.getElementById("sortFilter");
        if (sortEl) {
            sortEl.value = "newest";
        }
        filterProducts();
    });
}


/* =====================================================
   START
===================================================== */

console.log(
    "TSPORT: JavaScript OK"
);

console.log(
    "TSPORT: Google Sheet:",
    SHEET_URL
);

console.log(
    "TSPORT: R2 Worker:",
    IMAGE_API
);

console.log(
    "TSPORT: Zalo:",
    "https://zalo.me/0395364443"
);


/* =====================================================
   LOAD
===================================================== */

async function loadDepositStatuses() {
    if (typeof getLocalPendingDeposits === "function") {
        getLocalPendingDeposits().forEach(item => {
            tsportPendingDepositCodes.add(normalizeDepositCode(item.code));
        });
    }

    const CONFIRMED_CACHE_KEY = "tsport_confirmed_deposits_v1";

    const applyDepositSets = (nextConfirmed, nextPending, isAuthoritativeServerSync) => {
        const prevSig = Array.from(tsportConfirmedDepositCodes).sort().join(",") + "|" + Array.from(tsportPendingDepositCodes).sort().join(",");
        tsportConfirmedDepositCodes = nextConfirmed;
        try {
            localStorage.setItem(CONFIRMED_CACHE_KEY, JSON.stringify(Array.from(nextConfirmed)));
        } catch (_) {}

        const mergedPending = new Set();
        if (nextPending && typeof nextPending.forEach === "function") {
            nextPending.forEach(c => {
                const norm = normalizeDepositCode(c);
                if (norm && !nextConfirmed.has(norm)) mergedPending.add(norm);
            });
        }
        if (typeof getLocalPendingDeposits === "function") {
            const nowMs = Date.now();
            const keptLocal = [];
            getLocalPendingDeposits().forEach(item => {
                const norm = normalizeDepositCode(item.code);
                if (!norm || nextConfirmed.has(norm)) return;
                // Nếu đã đồng bộ từ Google Sheet deposits mà mã này không còn trong PENDING trên Sheet
                // (trừ đơn vừa bấm < 15s để tránh lệch mạng), coi như admin đã xóa khỏi Excel -> xóa luôn cache
                if (isAuthoritativeServerSync && !mergedPending.has(norm) && (nowMs - Number(item.ts || 0)) > 15000) {
                    return;
                }
                keptLocal.push(item);
                mergedPending.add(norm);
            });
            if (isAuthoritativeServerSync && typeof TSPORT_DEPOSIT_CONFIG !== "undefined" && TSPORT_DEPOSIT_CONFIG.localPendingKey) {
                try {
                    localStorage.setItem(TSPORT_DEPOSIT_CONFIG.localPendingKey, JSON.stringify(keptLocal));
                } catch (_) {}
            }
        }
        tsportPendingDepositCodes = mergedPending;
        const nextSig = Array.from(tsportConfirmedDepositCodes).sort().join(",") + "|" + Array.from(tsportPendingDepositCodes).sort().join(",");

        if (prevSig !== nextSig && products && products.length > 0 && !isDetailOpen) {
            filterProducts();
        }

        const detailBtn = document.getElementById("detailDepositBtn");
        if (isDetailOpen && detailBtn && typeof currentDepositProduct !== "undefined" && currentDepositProduct) {
            const code = normalizeDepositCode(currentDepositProduct["Mã"]);
            if (code && tsportConfirmedDepositCodes.has(code)) {
                detailBtn.disabled = true;
                detailBtn.className = "detail-deposit-btn is-deposited";
                detailBtn.textContent = "🔒 ĐÃ ĐẶT CỌC";
            } else if (code && tsportPendingDepositCodes.has(code)) {
                detailBtn.disabled = false;
                detailBtn.className = "detail-deposit-btn is-pending";
                detailBtn.textContent = "⏳ Đang chờ xác nhận cọc";
            } else {
                detailBtn.disabled = false;
                detailBtn.className = "detail-deposit-btn";
                detailBtn.textContent = "💳 Thanh toán";
            }
        }
    };

    // Chỉ khôi phục trạng thái đã cọc từ cache 1 lần lúc khởi tạo để tránh chớp lưới mỗi 30s polling
    if (tsportConfirmedDepositCodes.size === 0 && !window._tsDepositCacheRestored) {
        window._tsDepositCacheRestored = true;
        try {
            const cachedConfirmed = JSON.parse(localStorage.getItem(CONFIRMED_CACHE_KEY) || "[]");
            if (Array.isArray(cachedConfirmed) && cachedConfirmed.length > 0) {
                applyDepositSets(new Set(cachedConfirmed.map(normalizeDepositCode).filter(Boolean)), tsportPendingDepositCodes, false);
            }
        } catch (_) {}
    }

    const webhookUrl =
        typeof TSPORT_REVIEWS_CONFIG !== "undefined" && TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl
            ? String(TSPORT_REVIEWS_CONFIG.appsScriptWebhookUrl).trim()
            : "";

    if (webhookUrl) {
        try {
            const sep = webhookUrl.includes("?") ? "&" : "?";
            const res = await fetch(`${webhookUrl}${sep}action=deposits&t=${Date.now()}`, {
                cache: "no-store"
            });
            if (res.ok) {
                const json = await res.json();
                if (json && json.ok) {
                    const nextConfirmed = new Set((json.confirmed || []).map(normalizeDepositCode).filter(Boolean));
                    const nextPending = new Set((json.pending || []).map(normalizeDepositCode).filter(Boolean));
                    applyDepositSets(nextConfirmed, nextPending, true);
                    return;
                }
            }
        } catch (errApi) {
            // Fallback sang CSV ben duoi neu Apps Script chua cap nhat doGet
        }
    }

    if (typeof TSPORT_DEPOSIT_CONFIG === "undefined" || !TSPORT_DEPOSIT_CONFIG.sheetCsvUrl) {
        return;
    }

    try {
        const csvText = await fetchCSVWithTimeout(TSPORT_DEPOSIT_CONFIG.sheetCsvUrl, 5000);
        if (!csvText || typeof csvText !== "string") return;

        const rows = parseCSV(csvText);
        const nextConfirmed = new Set();
        const nextPending = new Set();

        rows.forEach(row => {
            const code = normalizeDepositCode(
                row["racket_code"] || row["Mã vợt"] || row["Mã"] || ""
            );
            if (!code) return;
            const status = String(
                row["status"] || row["Trạng thái"] || ""
            ).trim().toUpperCase();

            if (status === "CONFIRMED" || status === "ĐÃ ĐẶT CỌC" || status === "DA DAT COC" || status === "TRUE") {
                nextConfirmed.add(code);
            } else if (status === "PENDING" || status === "CHỜ DUYỆT" || status === "CHO DUYET") {
                nextPending.add(code);
            }
        });

        applyDepositSets(nextConfirmed, nextPending, true);
    } catch (err) {
        // Tab Deposits chưa được tạo trên Google Sheet -> bỏ qua êm ái, không ảnh hưởng web
        console.log("TSPORT: Chưa có dữ liệu tab Deposits hoặc mạng chậm.");
    }
}

loadProducts();
window.addEventListener("DOMContentLoaded", function() {
    loadDepositStatuses();
});

setInterval(() => {
    if (!document.hidden) {
        loadDepositStatuses();
    }
}, 30000);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        loadDepositStatuses();
    }
});
