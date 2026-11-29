/* =====================================================
   ZOOM
===================================================== */

function clampZoom(value) {

    return Math.max(
        MIN_ZOOM,
        Math.min(
            MAX_ZOOM,
            value
        )
    );

}


function updateZoomDisplay() {

    const image =
        document.getElementById(
            "modalImage"
        );


    const zoomLevel =
        document.getElementById(
            "zoomLevel"
        );


    if (!image) {
        return;
    }


    if (modalZoom <= 1) {

        modalZoom = 1;

        modalTranslateX = 0;

        modalTranslateY = 0;

        image.classList.remove(
            "zoomed"
        );

    } else {

        image.classList.add(
            "zoomed"
        );

    }


    image.style.transform =
        `translate3d(
            ${modalTranslateX}px,
            ${modalTranslateY}px,
            0
        ) scale(${modalZoom})`;


    if (zoomLevel) {

        zoomLevel.textContent =
            `${Math.round(modalZoom * 100)}%`;

    }

}


function setZoom(value) {

    modalZoom =
        clampZoom(value);


    if (modalZoom === 1) {

        modalTranslateX = 0;

        modalTranslateY = 0;

    }


    updateZoomDisplay();

}


function zoomIn() {

    setZoom(
        modalZoom + ZOOM_STEP
    );

}


function zoomOut() {

    setZoom(
        modalZoom - ZOOM_STEP
    );

}


function resetZoom() {

    modalZoom = 1;

    modalTranslateX = 0;

    modalTranslateY = 0;

    updateZoomDisplay();

}


/* =====================================================
   WHEEL ZOOM
===================================================== */

function handleImageWheel(event) {

    event.preventDefault();

    event.stopPropagation();


    const oldZoom =
        modalZoom;


    const direction =
        event.deltaY < 0
            ? 1
            : -1;


    const newZoom =
        clampZoom(
            oldZoom +
            direction *
            ZOOM_STEP
        );


    if (newZoom === oldZoom) {
        return;
    }


    const image =
        document.getElementById(
            "modalImage"
        );


    const rect =
        image.getBoundingClientRect();


    const pointerX =
        event.clientX -
        (
            rect.left +
            rect.width / 2
        );


    const pointerY =
        event.clientY -
        (
            rect.top +
            rect.height / 2
        );


    const scaleRatio =
        newZoom / oldZoom;


    if (newZoom > 1) {

        modalTranslateX =
            pointerX -
            (
                pointerX -
                modalTranslateX
            ) *
            scaleRatio;


        modalTranslateY =
            pointerY -
            (
                pointerY -
                modalTranslateY
            ) *
            scaleRatio;

    } else {

        modalTranslateX = 0;

        modalTranslateY = 0;

    }


    modalZoom =
        newZoom;


    updateZoomDisplay();

}


/* =====================================================
   MODAL
===================================================== */

let modalCloseTimer = null;

function showModalImage() {

    if (!currentGallery.length) {
        return;
    }


    if (modalCloseTimer) {
        clearTimeout(modalCloseTimer);
        modalCloseTimer = null;
    }


    const modal =
        document.getElementById(
            "imageModal"
        );


    const image =
        document.getElementById(
            "modalImage"
        );


    const counter =
        document.getElementById(
            "modalCounter"
        );


    const wasOpen =
        modal.style.display === "flex" &&
        modal.classList.contains("is-open");


    if (wasOpen) {
        image.classList.add("is-switching");
    }


    image.src =
        currentGallery[
            currentImageIndex
        ];


    counter.textContent =
        `${currentImageIndex + 1} / ${currentGallery.length}`;


    const hasMultiple =
        currentGallery.length > 1;


    document.getElementById(
        "modalPrev"
    ).style.display =
        hasMultiple ? "flex" : "none";


    document.getElementById(
        "modalNext"
    ).style.display =
        hasMultiple ? "flex" : "none";


    resetZoom();


    modal.style.display =
        "flex";


    document.body.style.overflow =
        "hidden";


    requestAnimationFrame(() => {
        modal.classList.add("is-open");
        if (wasOpen) {
            requestAnimationFrame(() => {
                image.classList.remove("is-switching");
            });
        }
    });

}


function openGalleryImage(index) {

    if (!currentGallery.length) {
        return;
    }


    currentImageIndex = index;

    showModalImage();

}


function nextImage() {

    if (currentGallery.length <= 1) {
        return;
    }


    currentImageIndex =
        (
            currentImageIndex + 1
        ) %
        currentGallery.length;


    showModalImage();

}


function previousImage() {

    if (currentGallery.length <= 1) {
        return;
    }


    currentImageIndex =
        (
            currentImageIndex -
            1 +
            currentGallery.length
        ) %
        currentGallery.length;


    showModalImage();

}


function closeImageModal() {

    const modal =
        document.getElementById(
            "imageModal"
        );


    const image =
        document.getElementById(
            "modalImage"
        );


    modal.classList.remove("is-open");

    image.classList.remove("is-switching");


    document.body.style.overflow =
        "";


    if (modalCloseTimer) {
        clearTimeout(modalCloseTimer);
    }


    modalCloseTimer =
        setTimeout(() => {

            if (!modal.classList.contains("is-open")) {

                modal.style.display =
                    "none";

                image.src = "";

                resetZoom();

            }

            modalCloseTimer = null;

        }, 220);

}


/* =====================================================
   MODAL EVENTS
===================================================== */

document
    .getElementById("modalClose")
    .addEventListener(
        "click",
        event => {

            event.stopPropagation();

            closeImageModal();

        }
    );


document
    .getElementById("modalPrev")
    .addEventListener(
        "click",
        event => {

            event.stopPropagation();

            previousImage();

        }
    );


document
    .getElementById("modalNext")
    .addEventListener(
        "click",
        event => {

            event.stopPropagation();

            nextImage();

        }
    );


document
    .getElementById("imageModal")
    .addEventListener(
        "click",
        function(event) {

            if (
                event.target === this
            ) {

                closeImageModal();

            }

        }
    );


/* =====================================================
   ZOOM BUTTONS
===================================================== */

document
    .getElementById("zoomIn")
    .addEventListener(
        "click",
        event => {

            event.stopPropagation();

            zoomIn();

        }
    );


document
    .getElementById("zoomOut")
    .addEventListener(
        "click",
        event => {

            event.stopPropagation();

            zoomOut();

        }
    );


document
    .getElementById("zoomReset")
    .addEventListener(
        "click",
        event => {

            event.stopPropagation();

            resetZoom();

        }
    );


/* =====================================================
   WHEEL ZOOM
===================================================== */

document
    .getElementById("modalImage")
    .addEventListener(
        "wheel",
        handleImageWheel,
        {
            passive: false
        }
    );


/* =====================================================
   DOUBLE CLICK ZOOM
===================================================== */

document
    .getElementById("modalImage")
    .addEventListener(
        "dblclick",
        event => {

            event.preventDefault();

            event.stopPropagation();


            if (modalZoom > 1) {

                resetZoom();

            } else {

                setZoom(2);

            }

        }
    );


/* =====================================================
   IMAGE DRAG
===================================================== */

document
    .getElementById("modalImage")
    .addEventListener(
        "pointerdown",
        function(event) {

            if (modalZoom <= 1) {
                return;
            }


            imageDragging = true;

            imagePointerId =
                event.pointerId;


            imageDragStartX =
                event.clientX;

            imageDragStartY =
                event.clientY;


            imageStartTranslateX =
                modalTranslateX;

            imageStartTranslateY =
                modalTranslateY;


            this.classList.add(
                "dragging"
            );


            try {

                this.setPointerCapture(
                    imagePointerId
                );

            } catch (error) {}


            event.preventDefault();

        }
    );


document
    .getElementById("modalImage")
    .addEventListener(
        "pointermove",
        function(event) {

            if (
                !imageDragging ||
                event.pointerId !== imagePointerId
            ) {

                return;

            }


            modalTranslateX =
                imageStartTranslateX +
                (
                    event.clientX -
                    imageDragStartX
                );


            modalTranslateY =
                imageStartTranslateY +
                (
                    event.clientY -
                    imageDragStartY
                );


            updateZoomDisplay();

            event.preventDefault();

        }
    );


function stopImageDragging(event) {

    if (!imageDragging) {
        return;
    }


    if (
        event &&
        event.pointerId !== imagePointerId
    ) {

        return;

    }


    imageDragging = false;


    const image =
        document.getElementById(
            "modalImage"
        );


    image.classList.remove(
        "dragging"
    );


    try {

        if (imagePointerId !== null) {

            image.releasePointerCapture(
                imagePointerId
            );

        }

    } catch (error) {}


    imagePointerId = null;

}


document
    .getElementById("modalImage")
    .addEventListener(
        "pointerup",
        stopImageDragging
    );


document
    .getElementById("modalImage")
    .addEventListener(
        "pointercancel",
        stopImageDragging
    );


/* =====================================================
   PINCH ZOOM
===================================================== */

function getTouchDistance(touches) {

    if (touches.length < 2) {
        return 0;
    }


    const dx =
        touches[0].clientX -
        touches[1].clientX;


    const dy =
        touches[0].clientY -
        touches[1].clientY;


    return Math.sqrt(
        dx * dx + dy * dy
    );

}


document
    .getElementById("modalImage")
    .addEventListener(
        "touchstart",
        event => {

            if (event.touches.length !== 2) {
                return;
            }


            pinchActive = true;


            pinchStartDistance =
                getTouchDistance(
                    event.touches
                );


            pinchStartZoom =
                modalZoom;


            event.preventDefault();

        },
        {
            passive: false
        }
    );


document
    .getElementById("modalImage")
    .addEventListener(
        "touchmove",
        event => {

            if (
                !pinchActive ||
                event.touches.length !== 2
            ) {

                return;

            }


            const currentDistance =
                getTouchDistance(
                    event.touches
                );


            if (
                !currentDistance ||
                !pinchStartDistance
            ) {

                return;

            }


            const scale =
                currentDistance /
                pinchStartDistance;


            modalZoom =
                clampZoom(
                    pinchStartZoom *
                    scale
                );


            if (modalZoom <= 1) {

                modalTranslateX = 0;

                modalTranslateY = 0;

            }


            updateZoomDisplay();

            event.preventDefault();

        },
        {
            passive: false
        }
    );


document
    .getElementById("modalImage")
    .addEventListener(
        "touchend",
        event => {

            if (event.touches.length < 2) {

                pinchActive = false;

            }

        }
    );


/* =====================================================
   KEYBOARD
===================================================== */

document.addEventListener(
    "keydown",
    event => {

        const modal =
            document.getElementById(
                "imageModal"
            );


        if (
            modal.style.display !== "flex"
        ) {

            return;

        }


        if (event.key === "ArrowRight") {
            nextImage();
        }


        if (event.key === "ArrowLeft") {
            previousImage();
        }


        if (
            event.key === "+" ||
            event.key === "="
        ) {

            zoomIn();

        }


        if (event.key === "-") {
            zoomOut();
        }


        if (event.key === "0") {
            resetZoom();
        }


        if (event.key === "Escape") {
            closeImageModal();
        }

    }
);


/* =====================================================
   MOBILE SWIPE
===================================================== */

let touchStartX = 0;

let touchStartY = 0;


document
    .getElementById("imageModal")
    .addEventListener(
        "touchstart",
        event => {

            if (event.touches.length !== 1) {
                return;
            }


            touchStartX =
                event.touches[0].clientX;


            touchStartY =
                event.touches[0].clientY;

        }
    );


document
    .getElementById("imageModal")
    .addEventListener(
        "touchend",
        event => {

            if (
                !event.changedTouches.length ||
                modalZoom > 1
            ) {

                return;

            }


            const touchEndX =
                event.changedTouches[0].clientX;


            const touchEndY =
                event.changedTouches[0].clientY;


            const distanceX =
                touchEndX -
                touchStartX;


            const distanceY =
                touchEndY -
                touchStartY;


            if (
                Math.abs(distanceX) < 50
            ) {

                return;

            }


            if (
                Math.abs(distanceY) >
                Math.abs(distanceX)
            ) {

                return;

            }


            if (distanceX < 0) {

                nextImage();

            } else {

                previousImage();

            }

        }
    );
