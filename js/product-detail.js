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


    const url =
        IMAGE_API +
        "?folder=" +
        encodeURIComponent(folder);


    try {

        const response =
            await fetch(
                url,
                {
                    cache: "no-store"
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

async function showDetail(product) {

    isDetailOpen = true;
    scrollHintHidden = false;


    productsScrollPosition =
        window.scrollY ??
        window.pageYOffset ??
        document.documentElement.scrollTop ??
        document.body.scrollTop ??
        0;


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


    const dateHTML =
        product["Ngày đăng"]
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

    const copyCodeBtnHTML =
        racketCode
        ?
        `
            <button
                type="button"
                id="detailCopyCodeBtn"
                class="copy-code-btn"
                title="Copy mã vợt"
            >
                📋 Copy mã
            </button>
        `
        :
        "";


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


        <div class="detail-image-box">

            ${imageHTML}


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


        <div class="detail-content">

            <div class="detail-title-row">
                <div class="detail-brand">
                    ${escapeHTML(
                        product["Hãng"] || ""
                    )}
                </div>

                <div class="detail-name" title="${escapeHTML(product["Tên vợt"] || "")}">
                    ${escapeHTML(
                        product["Tên vợt"] || ""
                    )}
                </div>
            </div>

            <div class="detail-price-row">
                ${renderDetailPriceHTML(product)}
            </div>


            <div class="detail-cta-wrap">
                <a
                    class="detail-cta-btn"
                    href="https://zalo.me/0395364443"
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    💬 Nhắn Zalo tư vấn / Chốt vợt
                </a>
                ${copyCodeBtnHTML}
            </div>

            ${dateHTML}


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

            ${renderTechSpecsSectionHTML(
                product["Lối đánh"],
                product["Tên vợt"]
            )}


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

        </div>

    `;


    const copyBtn =
        document.getElementById(
            "detailCopyCodeBtn"
        );

    if (copyBtn && racketCode) {
        copyBtn.addEventListener(
            "click",
            () => copyRacketCode(racketCode, copyBtn)
        );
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


/* =====================================================
   CLOSE DETAIL
===================================================== */

function closeDetail() {

    isDetailOpen = false;

    const savedScrollPosition =
        Number(productsScrollPosition) || 0;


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


    /* Khôi phục vị trí scroll NGAY LẬP TỨC trong cùng tick trước khi trình duyệt paint */
    document.documentElement.style.scrollBehavior = "auto";
    void document.body.offsetHeight;

    window.scrollTo(0, savedScrollPosition);
    document.documentElement.scrollTop = savedScrollPosition;
    document.body.scrollTop = savedScrollPosition;


    requestAnimationFrame(
        () => {

            const currentY =
                window.scrollY ??
                window.pageYOffset ??
                document.documentElement.scrollTop ??
                0;

            if (Math.abs(currentY - savedScrollPosition) > 1) {
                window.scrollTo(0, savedScrollPosition);
                document.documentElement.scrollTop = savedScrollPosition;
                document.body.scrollTop = savedScrollPosition;
            }

        }
    );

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
