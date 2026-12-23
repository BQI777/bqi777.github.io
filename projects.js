// ==============================
// CARRUSEL DE PROYECTOS (portada)
//
// - Se mueve con las flechas, arrastrando, con el trackpad o con el teclado.
// - Da la vuelta sin fin: las tarjetas se duplican y se recolocan solas.
// - Al pasar el mouse, la escarcha de la tarjeta se derrite.
// - La página se vuelve negra mientras la sección está en pantalla.
//
// Se carga antes de script.js para que las copias también se traduzcan.
// ==============================

(() => {

    const section = document.querySelector(".projects");
    if (!section) return;

    const viewport = section.querySelector(".projects-viewport");
    const track = section.querySelector(".projects-track");
    const details = [...section.querySelectorAll(".project-detail")];
    const originals = [...track.children];
    const count = originals.length;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const mod = (n, m) => ((n % m) + m) % m;


    // ==============================
    // FONDO NEGRO
    // ==============================

    const root = document.documentElement;
    root.classList.add("has-projects");

    // Cuenta como "dentro" cuando la sección cruza el centro de la pantalla
    const background = new IntersectionObserver(([entry]) => {
        root.classList.toggle("projects-dark", entry.isIntersecting);
    }, { rootMargin: "-50% 0px -49% 0px" });

    // Espera a que script.js ponga los textos: antes, la portada está vacía,
    // la sección queda arriba y la página partiría en negro
    new MutationObserver((changes, observer) => {
        observer.disconnect();
        background.observe(section);
    }).observe(section.querySelector(".projects-details"), { childList: true, subtree: true });


    // ==============================
    // POSICIÓN DE LAS TARJETAS
    // ==============================

    originals.forEach(card => {
        const copy = card.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        copy.querySelectorAll("[id]").forEach(el => el.removeAttribute("id"));
        copy.querySelector("a").tabIndex = -1;
        track.append(copy);
    });

    const cards = [...track.children];
    viewport.classList.add("is-ready");

    let step = 1;        // ancho de tarjeta + separación
    let margin = 0;      // espacio para centrar la tarjeta activa
    let position = 0;    // en tarjetas: 0 = la primera al centro
    let velocity = 0;    // tarjetas por segundo
    let target = 0;
    let dragging = false;
    let frame = 0;
    let lastTime = 0;

    function measure() {
        const width = cards[0].offsetWidth;
        step = width + parseFloat(getComputedStyle(track).columnGap);
        margin = (viewport.clientWidth - width) / 2;
        place();
    }

    function place() {
        const total = cards.length;
        // Cada tarjeta salta al otro extremo cuando ya no se ve
        cards.forEach((card, i) => {
            const slot = mod(i - position + total / 2, total) - total / 2;
            card.style.transform = `translate3d(${margin + slot * step}px, 0, 0)`;
        });

        const active = mod(Math.round(dragging ? position : target), count);
        details.forEach((detail, i) => detail.classList.toggle("is-active", i === active));
    }

    // Resorte sin rebote: arranca y frena suave, y conserva el impulso del arrastre
    const STIFFNESS = 8.5;

    function tick(time) {
        const dt = Math.min((time - lastTime) / 1000, 0.05);
        lastTime = time;

        const offset = position - target;
        const carry = velocity + STIFFNESS * offset;
        const decay = Math.exp(-STIFFNESS * dt);
        position = target + (offset + carry * dt) * decay;
        velocity = (velocity - STIFFNESS * carry * dt) * decay;

        if (Math.abs(position - target) < 0.0003 && Math.abs(velocity) < 0.003) {
            position = target;
            velocity = 0;
            frame = 0;
        } else {
            frame = requestAnimationFrame(tick);
        }
        place();
    }

    function goTo(next) {
        target = next;
        if (reducedMotion.matches) {
            position = target;
            velocity = 0;
            place();
        } else if (!frame) {
            lastTime = performance.now();
            frame = requestAnimationFrame(tick);
        }
    }

    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        velocity = 0;
    }

    new ResizeObserver(measure).observe(viewport);
    measure();


    // ==============================
    // FLECHAS Y TECLADO
    // ==============================

    section.querySelectorAll("[data-step]").forEach(button => {
        button.addEventListener("click", () => goTo(target + Number(button.dataset.step)));
    });

    viewport.addEventListener("keydown", event => {
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!direction) return;
        event.preventDefault();
        const index = mod(target + direction, count);
        goTo(target + direction);
        originals[index].querySelector("a").focus({ preventScroll: true });
    });

    // Al llegar con Tab, trae la tarjeta al centro por el camino más corto
    viewport.addEventListener("focusin", event => {
        if (!event.target.matches(":focus-visible")) return;
        const index = originals.findIndex(card => card.contains(event.target));
        if (index < 0) return;
        const total = cards.length;
        goTo(target + mod(index - target + total / 2, total) - total / 2);
    });

    // Navegadores sin overflow: clip pueden desplazar el contenedor al enfocar
    viewport.addEventListener("scroll", () => { viewport.scrollLeft = 0; });


    // ==============================
    // ARRASTRAR
    // ==============================

    let drag = null;
    let justDragged = false;

    viewport.addEventListener("dragstart", event => event.preventDefault());

    viewport.addEventListener("pointerdown", event => {
        if (event.button !== 0 || !event.isPrimary) return;
        justDragged = false;
        drag = { id: event.pointerId, x: event.clientX, from: position, samples: [] };
    });

    viewport.addEventListener("pointermove", event => {
        if (!drag || event.pointerId !== drag.id) return;

        if (!dragging) {
            if (Math.abs(event.clientX - drag.x) < 6) return;
            dragging = true;
            stop();
            drag.x = event.clientX;
            drag.from = position;
            viewport.setPointerCapture(event.pointerId);
            viewport.classList.add("is-dragging");
        }

        position = drag.from - (event.clientX - drag.x) / step;
        drag.samples.push({ time: event.timeStamp, position });
        drag.samples = drag.samples.filter(s => event.timeStamp - s.time < 100);
        place();
    });

    function endDrag(event) {
        if (!drag || event.pointerId !== drag.id) return;

        if (dragging) {
            const first = drag.samples[0];
            const elapsed = first ? (event.timeStamp - first.time) / 1000 : 0;
            velocity = elapsed > 0.01 ? (position - first.position) / elapsed : 0;
            velocity = Math.max(-6, Math.min(6, velocity));

            const start = Math.round(drag.from);
            const moved = position - drag.from;
            let landing = Math.round(position + velocity * 0.25);
            // Un arrastre corto pero claro ya pasa de tarjeta
            if (landing === start && Math.abs(moved) > 0.12) landing += Math.sign(moved);
            dragging = false;
            justDragged = true;
            viewport.classList.remove("is-dragging");
            goTo(Math.max(start - 2, Math.min(start + 2, landing)));
        }
        drag = null;
    }

    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    // Soltar después de arrastrar no debe abrir el proyecto
    viewport.addEventListener("click", event => {
        if (justDragged) event.preventDefault();
        justDragged = false;
    }, true);


    // ==============================
    // TRACKPAD (gesto horizontal)
    // ==============================

    let wheelTimer = 0;

    viewport.addEventListener("wheel", event => {
        if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) || dragging) return;
        event.preventDefault();
        stop();
        position += event.deltaX / step;
        target = Math.round(position);
        place();
        clearTimeout(wheelTimer);
        wheelTimer = setTimeout(() => { if (!dragging) goTo(Math.round(position)); }, 90);
    }, { passive: false });


    // ==============================
    // ESCARCHA
    //
    // Un solo canvas WebGL dibuja la escarcha de todas las tarjetas y la copia
    // al canvas de cada una. Donde no hay escarcha queda transparente, así la
    // imagen real se ve nítida. Solo se redibuja mientras algo cambia.
    // ==============================

    const VERTEX = `
        attribute vec2 corner;
        varying vec2 uv;
        void main() {
            uv = vec2(corner.x, 1.0 - corner.y);
            gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
        }
    `;

    const FRAGMENT = `
        precision highp float;
        varying vec2 uv;
        uniform sampler2D photo;
        uniform sampler2D melt;
        uniform vec2 size;      // tarjeta, en px
        uniform vec4 frame;     // imagen dentro de la tarjeta: x, y, ancho, alto
        uniform vec3 base;      // color de fondo de la tarjeta
        uniform float seed;

        float hash(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
        }
        float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                       mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p) {
            return noise(p) * 0.55 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 3.1) * 0.15;
        }
        vec3 photoAt(vec2 px) {
            vec2 p = (px - frame.xy) / frame.zw;
            vec2 inside = step(vec2(0.0), p) * step(p, vec2(1.0));
            return mix(base, texture2D(photo, p).rgb, inside.x * inside.y);
        }

        void main() {
            vec2 px = uv * size;
            float scale = clamp(size.x / 1000.0, 0.5, 1.0);
            vec2 q = px / (46.0 * scale) + seed;

            // Hilos de hielo: curvas de nivel de un ruido deformado por otro
            vec2 warp = vec2(fbm(q * 1.3), fbm(q * 1.3 + 19.7));
            float n = fbm(q + warp * 3.2);
            float thread = 1.0 - smoothstep(0.0, 0.045, abs(n - 0.5));
            float fine = 1.0 - smoothstep(0.0, 0.03, abs(fbm(q * 2.3 + warp * 4.0) - 0.48));

            // Más hielo en los bordes, casi nada al centro
            vec2 e = min(px, size - px) / min(size.x, size.y);
            float edge = 1.0 - smoothstep(0.0, 0.24, min(e.x, e.y));
            float patches = smoothstep(0.42, 0.68, fbm(px / (150.0 * scale) + seed * 2.0));
            float ice = clamp(edge * (0.45 + 0.75 * patches) + 0.05 * patches, 0.0, 1.0);

            // El calor del mouse: limpia el centro y ondula el borde derretido
            float heat = smoothstep(0.0, 1.0, texture2D(melt, uv).r);
            float ring = heat * (1.0 - heat) * 4.0;
            ice *= 1.0 - heat;

            float lines = clamp(thread * 0.8 + fine * 0.5, 0.0, 1.0);
            float water = ring * 0.85;
            vec2 bend = (warp - 0.5) * (ice * 5.0 + water * 18.0) * scale
                      + (n - 0.5) * water * 12.0 * scale;

            vec3 color = photoAt(px + bend);
            // Escarcha blanca; solo sobre blanco puro pasa a un gris muy claro para verse
            float light = dot(color, vec3(0.299, 0.587, 0.114));
            vec3 tint = mix(vec3(1.0), vec3(0.84, 0.85, 0.87), smoothstep(0.9, 0.98, light));
            color = mix(color, tint, lines * ice * 0.36 + ice * 0.05 + thread * water * 0.14);

            float alpha = clamp(max(ice * 3.0, water * 2.0), 0.0, 1.0);
            gl_FragColor = vec4(color * alpha, alpha);
        }
    `;

    const glCanvas = document.createElement("canvas");
    const gl = glCanvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return;

    function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    }

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

    const uniform = {};
    ["photo", "melt", "size", "frame", "base", "seed"].forEach(name => {
        uniform[name] = gl.getUniformLocation(program, name);
    });
    gl.uniform1i(uniform.photo, 0);
    gl.uniform1i(uniform.melt, 1);

    function createTexture() {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        return texture;
    }

    // Mapa de calor: una cuadrícula pequeña que la GPU suaviza al ampliarla
    const COLS = 64;
    const ROWS = 48;
    const heatBytes = new Uint8Array(COLS * ROWS);
    const heatTexture = createTexture();

    const frosts = cards.map((card, i) => {
        const link = card.querySelector("a");
        const canvas = document.createElement("canvas");
        canvas.className = "project-card-frost";
        const img = card.querySelector("img");
        img.after(canvas);

        const frost = {
            link, img, canvas,
            context: canvas.getContext("2d"),
            texture: createTexture(),
            ready: false,
            seed: (i % count) * 13.7 + 2,
            heat: new Float32Array(COLS * ROWS),
            pointer: null,
            x: 0, y: 0,
            warm: false
        };

        const upload = () => {
            try {
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, frost.texture);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
                frost.ready = true;
                draw(frost);
            } catch {
                // Abierto como archivo local, el navegador no deja leer la imagen
                canvas.hidden = true;
            }
        };
        img.addEventListener("load", upload);
        if (img.complete && img.naturalWidth) upload();

        const follow = event => {
            const box = canvas.getBoundingClientRect();
            const point = {
                x: (event.clientX - box.left) / box.width,
                y: (event.clientY - box.top) / box.height
            };
            if (!frost.pointer) {
                frost.x = point.x;
                frost.y = point.y;
            }
            frost.pointer = point;
            warmUp(frost);
        };
        link.addEventListener("pointerenter", follow);
        link.addEventListener("pointermove", follow);
        ["pointerleave", "pointercancel"].forEach(type => {
            link.addEventListener(type, () => { frost.pointer = null; });
        });

        new ResizeObserver(() => draw(frost)).observe(link);
        return frost;
    });

    function draw(frost) {
        const { link, img, canvas, context } = frost;
        const width = link.clientWidth;
        const height = link.clientHeight;
        if (!frost.ready || !width || gl.isContextLost()) return;

        const ratio = Math.min(devicePixelRatio || 1, 1.5);
        const w = Math.round(width * ratio);
        const h = Math.round(height * ratio);
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        if (glCanvas.width !== w || glCanvas.height !== h) {
            glCanvas.width = w;
            glCanvas.height = h;
        }
        gl.viewport(0, 0, w, h);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, frost.texture);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, heatTexture);
        for (let i = 0; i < heatBytes.length; i++) heatBytes[i] = frost.heat[i] * 255;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, COLS, ROWS, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, heatBytes);

        const color = getComputedStyle(link).backgroundColor.match(/[\d.]+/g).map(Number);
        gl.uniform2f(uniform.size, width, height);
        gl.uniform4f(uniform.frame, img.offsetLeft, img.offsetTop, img.offsetWidth, img.offsetHeight);
        gl.uniform3f(uniform.base, color[0] / 255, color[1] / 255, color[2] / 255);
        gl.uniform1f(uniform.seed, frost.seed);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        context.clearRect(0, 0, w, h);
        context.drawImage(glCanvas, 0, 0);
    }

    const RADIUS = 170;       // px que calienta el mouse
    const REFREEZE = 1.4;     // segundos que tarda en volver la escarcha
    let heatFrame = 0;
    let heatTime = 0;

    function warmUp(frost) {
        if (reducedMotion.matches) return;
        frost.warm = true;
        if (!heatFrame) {
            heatTime = performance.now();
            heatFrame = requestAnimationFrame(updateHeat);
        }
    }

    function updateHeat(time) {
        const dt = Math.min(Math.max(time - heatTime, 0) / 1000, 0.05);
        heatTime = time;
        let active = false;

        frosts.forEach(frost => {
            if (!frost.warm) return;
            const { heat, pointer, link } = frost;
            const width = link.clientWidth;
            const height = link.clientHeight;
            const radius = Math.min(RADIUS, width * 0.4);
            let hottest = 0;
            let moving = false;

            if (pointer) {
                const ease = 1 - Math.exp(-10 * dt);
                moving = Math.hypot(pointer.x - frost.x, pointer.y - frost.y) > 0.0005;
                frost.x += (pointer.x - frost.x) * ease;
                frost.y += (pointer.y - frost.y) * ease;
            }

            let change = 0;
            for (let row = 0, i = 0; row < ROWS; row++) {
                for (let col = 0; col < COLS; col++, i++) {
                    const before = heat[i];
                    let value = Math.max(0, before - dt / REFREEZE);
                    if (pointer) {
                        const dx = ((col + 0.5) / COLS - frost.x) * width;
                        const dy = ((row + 0.5) / ROWS - frost.y) * height;
                        const goal = Math.max(0, 1 - Math.hypot(dx, dy) / radius) * 1.5;
                        const wanted = Math.min(goal, 1);
                        if (wanted > value) {
                            value = Math.max(value, before + (wanted - before) * (1 - Math.exp(-9 * dt)));
                        }
                    }
                    heat[i] = value;
                    if (value > hottest) hottest = value;
                    change = Math.max(change, Math.abs(value - before));
                }
            }

            draw(frost);
            // Con el mouse quieto y todo estable, deja de redibujar
            frost.warm = pointer ? moving || change > 0.001 : hottest > 0;
            active = active || frost.warm;
        });

        heatFrame = active ? requestAnimationFrame(updateHeat) : 0;
    }

    // Al salir del área, la escarcha debe volver aunque el dibujo estuviera en pausa
    viewport.addEventListener("pointerout", () => {
        frosts.forEach(frost => {
            if (!frost.pointer && frost.heat.some(value => value > 0)) warmUp(frost);
        });
    });

    glCanvas.addEventListener("webglcontextlost", () => {
        frosts.forEach(frost => { frost.canvas.hidden = true; });
    });

})();
