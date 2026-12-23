// ==============================
// ELEMENTOS
// ==============================

const section =
    document.querySelector(".laptops-scroll-section");

const stage =
    document.querySelector(".laptops-stage");

const screen =
    document.querySelector(".laptop-screen");

const image1 =
    document.querySelector(".process-image-1");

const image2 =
    document.querySelector(".process-image-2");


// ==============================
// ACTUALIZAR NOTEBOOK
// ==============================

let progress = 0;

// Cuánto se puede avanzar con el notebook fijo
function getMaxScroll() {
    return section.offsetHeight - stage.offsetHeight;
}

// Punto de la página donde el notebook queda fijo
function getStartScroll() {
    return section.getBoundingClientRect().top +
        window.scrollY -
        parseFloat(getComputedStyle(stage).top);
}

function updateLaptop() {

    // ==============================
    // PROGRESO GENERAL
    // ==============================

    progress =
        Math.max(
            0,
            Math.min(
                1,
                (window.scrollY - getStartScroll()) / getMaxScroll()
            )
        );


    // ==============================
    // ALTURA DE SCROLL IMAGEN 2
    // ==============================

    const maxScroll2 =
        Math.max(
            0,
            image2.offsetHeight -
            screen.offsetHeight
        );


    // ==============================
    // FASE 1
    // 0 → 15%
    //
    // IMAGEN 1
    // ==============================

    if (progress < 0.15) {

        image1.style.opacity = 1;

        image2.style.opacity = 0;

        image2.style.transform =
            "translateY(0px)";
    }


    // ==============================
    // FASE 2
    // 15 → 16%
    //
    // CAMBIO BRUSCO
    // ==============================

    else if (progress < 0.16) {

        image1.style.opacity = 0;

        image2.style.opacity = 1;

        image2.style.transform =
            "translateY(0px)";
    }


    // ==============================
    // FASE 3
    // 16 → 100%
    //
    // SCROLL IMAGEN 2
    // ==============================

    else {

        const p =
            (progress - 0.16) / 0.84;


        image1.style.opacity = 0;

        image2.style.opacity = 1;


        image2.style.transform =
            `translateY(${-maxScroll2 * p}px)`;
    }

}


// ==============================
// EVENTOS
// ==============================

window.addEventListener(
    "scroll",
    updateLaptop
);

// Si cambia el ancho con el notebook fijo en pantalla,
// se mantiene el mismo punto de la animación.
// (En móvil el alto cambia solo al ocultarse la barra del
// navegador; ahí no hay que mover la página.)

let lastWidth = window.innerWidth;

window.addEventListener(
    "resize",
    () => {

        const widthChanged =
            window.innerWidth !== lastWidth;

        lastWidth = window.innerWidth;

        if (widthChanged && progress > 0 && progress < 1) {

            window.scrollTo({
                top: getStartScroll() + getMaxScroll() * progress,
                behavior: "instant"
            });
        }

        updateLaptop();
    }
);


// ==============================
// CARGA INICIAL
// ==============================

if (
    image1.complete &&
    image2.complete
) {

    updateLaptop();

} else {

    image1.addEventListener(
        "load",
        updateLaptop
    );

    image2.addEventListener(
        "load",
        updateLaptop
    );
}