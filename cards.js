// ==============================
// TARJETAS: FLECHAS
// El deslizamiento es nativo; esto solo mueve la fila
// ==============================

document.querySelectorAll(".cards").forEach(cards => {

    const track = cards.querySelector(".cards-track");
    const arrows = cards.querySelector(".cards-arrows");
    const [previous, next] = arrows.querySelectorAll(".cards-arrow");

    const reducedMotion =
        matchMedia("(prefers-reduced-motion: reduce)");

    function updateArrows() {

        const maxScroll = track.scrollWidth - track.clientWidth;

        arrows.hidden = maxScroll <= 1;
        previous.disabled = track.scrollLeft <= 1;
        next.disabled = track.scrollLeft >= maxScroll - 1;
    }

    function move(direction) {

        const [first, second] = track.children;

        track.scrollBy({
            left: direction * (second.offsetLeft - first.offsetLeft),
            behavior: reducedMotion.matches ? "instant" : "smooth"
        });
    }

    previous.addEventListener("click", () => move(-1));
    next.addEventListener("click", () => move(1));

    track.addEventListener("scroll", updateArrows, { passive: true });
    new ResizeObserver(updateArrows).observe(track);
});


// ==============================
// PROPUESTA: PESTAÑAS
// Clic, o flechas izquierda y derecha con el teclado
// ==============================

document.querySelectorAll(".showcase").forEach(showcase => {

    const tabList = showcase.querySelector(".showcase-tabs");
    const tabs = [...showcase.querySelectorAll(".showcase-tab")];
    const shots = showcase.querySelectorAll(".showcase-shot");
    const texts = showcase.querySelectorAll(".showcase-text");

    function select(index) {

        tabList.style.setProperty("--tab-active", index);

        tabs.forEach((tab, i) => {

            const active = i === index;

            tab.setAttribute("aria-selected", active);
            tab.tabIndex = active ? 0 : -1;
            shots[i].classList.toggle("is-active", active);
            texts[i]?.classList.toggle("is-active", active);
        });
    }

    tabs.forEach((tab, index) => {

        tab.addEventListener("click", () => select(index));

        tab.addEventListener("keydown", event => {

            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

            if (!step) return;

            event.preventDefault();

            const target = (index + step + tabs.length) % tabs.length;

            select(target);
            tabs[target].focus();
        });
    });
});
