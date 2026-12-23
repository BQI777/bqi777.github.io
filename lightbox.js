// ==============================
// VISOR DE IMÁGENES
//
// Abre la imagen de cualquier <button class="zoomable">.
// La imagen ocupa el 90% de la pantalla sobre un fondo oscuro.
// Cerrar: la X, tocar el fondo, Esc o deslizar hacia abajo en el celular.
// Acercar: el botón de lupa, doble clic, doble toque o pellizcar.
// ==============================

(() => {

    const dialog = document.createElement("dialog");
    dialog.className = "lightbox";
    dialog.innerHTML = `
        <div class="lightbox-stage">
            <img class="lightbox-img" alt="" draggable="false">
        </div>
        <div class="lightbox-actions">
            <button type="button" class="lightbox-btn" data-action="zoom">
                <i class="bi bi-zoom-in" aria-hidden="true"></i>
            </button>
            <button type="button" class="lightbox-btn" data-action="close" autofocus>
                <i class="bi bi-x-lg" aria-hidden="true"></i>
            </button>
        </div>
    `;
    document.body.append(dialog);

    const stage = dialog.querySelector(".lightbox-stage");
    const img = dialog.querySelector(".lightbox-img");
    const zoomButton = dialog.querySelector('[data-action="zoom"]');
    const closeButton = dialog.querySelector('[data-action="close"]');

    const SCREEN_RATIO = 0.9;   // parte de la pantalla que ocupa la imagen al abrir
    const MAX_UPSCALE = 3;      // cuánto puede crecer una imagen pequeña al abrir
    const TAP_DISTANCE = 10;    // px que se puede mover el dedo y seguir siendo un toque
    const DOUBLE_TAP_MS = 300;
    const CLOSE_SWIPE = 90;     // px hacia abajo para cerrar

    let base = { width: 0, height: 0 };
    let view = { scale: 1, x: 0, y: 0 };
    let maxScale = 4;

    const pointers = new Map();
    let gesture = null;
    let lastTap = null;


    // ==============================
    // POSICIÓN Y TAMAÑO
    // ==============================

    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

    // Centra la imagen si cabe; si no, evita que se salga de los bordes
    function clampAxis(position, size, available) {
        return size <= available
            ? (available - size) / 2
            : clamp(position, available - size, 0);
    }

    function render(smooth = false) {
        const zoomed = view.scale > 1.01;

        img.classList.toggle("is-smooth", smooth);
        img.classList.toggle("is-zoomed", zoomed);
        img.style.transform =
            `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;

        zoomButton.firstElementChild.className =
            zoomed ? "bi bi-zoom-out" : "bi bi-zoom-in";
        setLabels();
    }

    function setView(scale, x, y, smooth) {
        view = {
            scale,
            x: clampAxis(x, base.width * scale, stage.clientWidth),
            y: clampAxis(y, base.height * scale, stage.clientHeight)
        };
        render(smooth);
    }

    // Cambia el zoom dejando quieto el punto (px, py)
    function zoomAt(scale, px, py, smooth) {
        const next = clamp(scale, 1, maxScale);
        const ratio = next / view.scale;

        setView(
            next,
            px - (px - view.x) * ratio,
            py - (py - view.y) * ratio,
            smooth
        );
    }

    function toggleZoom(px = stage.clientWidth / 2, py = stage.clientHeight / 2) {
        if (view.scale > 1.01) {
            setView(1, 0, 0, true);
            return;
        }

        // Acerca al menos 2,5x, o hasta llenar el alto en imágenes apaisadas
        zoomAt(Math.max(2.5, stage.clientHeight / base.height), px, py, true);
    }

    function fit() {
        if (!dialog.open || !img.naturalWidth) return;

        const scale = Math.min(
            stage.clientWidth * SCREEN_RATIO / img.naturalWidth,
            stage.clientHeight * SCREEN_RATIO / img.naturalHeight,
            MAX_UPSCALE
        );

        base = {
            width: img.naturalWidth * scale,
            height: img.naturalHeight * scale
        };
        maxScale = Math.max(4, 1.5 / scale, stage.clientHeight / base.height);

        img.style.width = `${base.width}px`;
        img.style.height = `${base.height}px`;
        img.style.visibility = "visible";
        setView(1, 0, 0, false);
    }


    // ==============================
    // ABRIR Y CERRAR
    // ==============================

    function setLabels() {
        const texts = translations.lightbox || {};

        closeButton.setAttribute("aria-label", texts.close || "Cerrar");
        zoomButton.setAttribute(
            "aria-label",
            view.scale > 1.01
                ? texts.zoomOut || "Alejar"
                : texts.zoomIn || "Acercar"
        );
    }

    function open(button) {
        const source = button.querySelector("img");
        const label = (button.getAttribute("aria-labelledby") || "")
            .split(" ")
            .map(id => document.getElementById(id)?.textContent.trim())
            .filter(Boolean)
            .pop() || "";

        pointers.clear();
        gesture = null;
        lastTap = null;
        view = { scale: 1, x: 0, y: 0 };

        img.style.visibility = "hidden";
        img.alt = label;
        img.src = source.currentSrc || source.src;
        dialog.setAttribute("aria-label", label);
        dialog.style.opacity = "";
        setLabels();

        // Compensa la barra de scroll para que la página no salte al ocultarla
        const scrollbar = window.innerWidth - document.documentElement.clientWidth;
        document.body.style.paddingRight = scrollbar ? `${scrollbar}px` : "";

        dialog.showModal();

        if (img.complete) fit();
    }

    img.addEventListener("load", fit);
    window.addEventListener("resize", fit);

    document.addEventListener("click", event => {
        const button = event.target.closest(".zoomable");
        if (button) open(button);
    });

    closeButton.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
        document.body.style.paddingRight = "";
    });
    zoomButton.addEventListener("click", () => toggleZoom());


    // ==============================
    // GESTOS
    // ==============================

    function startGesture() {
        const [a, b] = [...pointers.values()];

        if (b) {
            gesture = {
                type: "pinch",
                distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
                centerX: (a.x + b.x) / 2,
                centerY: (a.y + b.y) / 2,
                view: { ...view }
            };
        } else if (a) {
            gesture = {
                type: "drag",
                startX: a.x,
                startY: a.y,
                moved: gesture !== null, // tras un pellizco ya no cuenta como toque
                swipe: gesture === null && view.scale <= 1.01,
                view: { ...view }
            };
        } else {
            gesture = null;
        }
    }

    stage.addEventListener("pointerdown", event => {
        if (event.button !== 0 || pointers.size === 2) return;

        stage.setPointerCapture(event.pointerId);
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        dialog.style.opacity = "";
        startGesture();
    });

    stage.addEventListener("pointermove", event => {
        if (!pointers.has(event.pointerId) || !gesture) return;

        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const [a, b] = [...pointers.values()];

        if (gesture.type === "pinch") {
            const centerX = (a.x + b.x) / 2;
            const centerY = (a.y + b.y) / 2;
            const distance = Math.hypot(a.x - b.x, a.y - b.y);
            const scale = clamp(
                gesture.view.scale * distance / gesture.distance, 1, maxScale
            );
            const ratio = scale / gesture.view.scale;

            setView(
                scale,
                centerX - (gesture.centerX - gesture.view.x) * ratio,
                centerY - (gesture.centerY - gesture.view.y) * ratio,
                false
            );
            return;
        }

        const dx = a.x - gesture.startX;
        const dy = a.y - gesture.startY;

        if (!gesture.moved && Math.hypot(dx, dy) < TAP_DISTANCE) return;
        gesture.moved = true;

        if (view.scale > 1.01) {
            img.classList.add("is-dragging");
            setView(view.scale, gesture.view.x + dx, gesture.view.y + dy, false);
        } else if (gesture.swipe && event.pointerType !== "mouse") {
            const offset = Math.max(0, dy);

            view.y = gesture.view.y + offset;
            render(false);
            dialog.style.opacity = String(Math.max(0.4, 1 - offset / 400));
        }
    });

    function endPointer(event) {
        if (!pointers.delete(event.pointerId)) return;
        img.classList.remove("is-dragging");

        const ended = gesture;

        if (pointers.size) {
            startGesture();
            return;
        }

        gesture = null;
        if (ended.type !== "drag") return;

        if (ended.moved) {
            const swiped = event.clientY - ended.startY;

            if (
                event.type === "pointerup" && ended.swipe &&
                event.pointerType !== "mouse" && swiped > CLOSE_SWIPE
            ) {
                dialog.close();
            } else {
                dialog.style.opacity = "";
                setView(view.scale, view.x, view.y, true);
            }
            return;
        }

        if (event.type === "pointerup") tap(event);
    }

    stage.addEventListener("pointerup", endPointer);
    stage.addEventListener("pointercancel", endPointer);

    function tap(event) {
        const { clientX: x, clientY: y } = event;
        const box = img.getBoundingClientRect();
        const onImage =
            x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

        // Tocar fuera de la imagen cierra el visor. El cierre espera al
        // "click" para que ese mismo toque no active algo de la página.
        if (!onImage) {
            stage.addEventListener("click", () => dialog.close(), { once: true });
            return;
        }

        const isDouble =
            lastTap &&
            event.timeStamp - lastTap.time < DOUBLE_TAP_MS &&
            Math.hypot(x - lastTap.x, y - lastTap.y) < 40;

        if (isDouble) toggleZoom(x, y);
        lastTap = isDouble ? null : { time: event.timeStamp, x, y };
    }

    // Pellizcar en el trackpad llega como rueda + Ctrl
    stage.addEventListener("wheel", event => {
        event.preventDefault();
        if (!event.ctrlKey) return;

        zoomAt(
            view.scale * Math.exp(-event.deltaY * 0.01),
            event.clientX,
            event.clientY,
            false
        );
    }, { passive: false });

})();
