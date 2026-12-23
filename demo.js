// ==============================
// DEMO SERVEL
// La animación está en demo.css; aquí solo se decide
// cuándo corre: al estar en pantalla y si no está en pausa
// ==============================

document.querySelectorAll(".demo").forEach(demo => {

    const toggle = demo.querySelector(".demo-toggle");
    const images = [...demo.querySelectorAll("img")];

    // Con "reducir movimiento" activado, parte en pausa
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        demo.classList.add("is-paused");
    } else {
        demo.classList.add("is-waiting");
    }

    toggle.addEventListener("click", () => {
        demo.classList.toggle("is-paused");
    });

    const imagesReady =
        Promise.allSettled(images.map(image => image.decode()));

    new IntersectionObserver(async ([entry]) => {

        demo.classList.toggle("is-offscreen", !entry.isIntersecting);

        if (!entry.isIntersecting) return;

        await imagesReady;

        demo.classList.remove("is-waiting");
        demo.classList.add("is-ready");

    }, { threshold: 0.35 }).observe(demo);
});
