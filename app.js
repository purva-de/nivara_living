// NIVARAA LIVING — Master Atelier Script

// Controls: Top Hero Slider, Category Filters, Dual-Image Hover, Spec Drawer, Carousel

document.addEventListener('DOMContentLoaded', () => {
    initSiteIntro();
    initHeaderScroll();
    initMobileMenu();
    initHeroVideoShowcase();
    initGallery();
    initSelectedCarousel();
    initScrollReveals();
    initAboutImage3DTilt();
    init360ReclinerViewers();
});

// 1. Header scroll effect
function initHeaderScroll() {
    const header = document.getElementById('masthead');
    if (!header) return;

    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    }, { passive: true });
}

// Mobile Menu Drawer & Back Button Control
function initMobileMenu() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-nav-drawer');
    const closeBtn = document.getElementById('mobile-nav-close');
    const header = document.getElementById('masthead');
    if (!toggle || !drawer) return;

    function openMobileMenu() {
        drawer.classList.add('open');
        drawer.setAttribute('aria-hidden', 'false');
        toggle.setAttribute('aria-expanded', 'true');
        if (header) header.classList.add('mobile-open');
        document.body.style.overflow = 'hidden';
    }

    function closeMobileMenu() {
        drawer.classList.remove('open');
        drawer.setAttribute('aria-hidden', 'true');
        toggle.setAttribute('aria-expanded', 'false');
        if (header) header.classList.remove('mobile-open');
        document.body.style.overflow = '';
    }

    toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        if (drawer.classList.contains('open')) {
            closeMobileMenu();
        } else {
            openMobileMenu();
        }
    });

    if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeMobileMenu();
        });
    }

    // Close when tapping any link inside mobile drawer
    drawer.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
            closeMobileMenu();
        });
    });

    // Close when tapping outside the inner drawer content
    drawer.addEventListener('click', (e) => {
        if (e.target === drawer) {
            closeMobileMenu();
        }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && drawer.classList.contains('open')) {
            closeMobileMenu();
        }
    });
}

// 2. Hero Pinned Scroll-Driven Video Experience (Bidirectional Frame Sync)
function initHeroVideoShowcase() {
    const runway = document.getElementById('hero-slider');
    const videoEl = document.getElementById('hero-landing-video');
    const canvasEl = document.getElementById('hero-video-canvas');
    const scrollCue = document.getElementById('hero-scroll-cue');
    const statusEl = document.getElementById('hero-scroll-status');

    if (!runway || !videoEl) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    videoEl.pause();
    videoEl.removeAttribute('autoplay');

    if (prefersReducedMotion) {
        if (statusEl) statusEl.textContent = 'Showcase Still';
        return;
    }

    function createHeroVideoRenderer(canvas) {
        if (!canvas) return null;

        function resizeCanvas() {
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const w = Math.max(640, Math.min(1920, Math.round((rect.width || window.innerWidth) * dpr)));
            const h = Math.max(360, Math.min(1200, Math.round((rect.height || window.innerHeight) * dpr)));
            if (canvas.width !== w || canvas.height !== h) {
                canvas.width = w;
                canvas.height = h;
            }
        }
        resizeCanvas();

        const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false });
        if (gl) {
            const vsSource = `
                attribute vec2 a_pos;
                varying vec2 v_uv;
                void main() {
                    v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
                    gl_Position = vec4(a_pos, 0.0, 1.0);
                }
            `;
            const fsSource = `
                precision highp float;
                varying vec2 v_uv;
                uniform sampler2D u_tex;
                uniform vec2 u_texSize;
                uniform vec2 u_canvasSize;

                vec4 sampleQuintic(vec2 pUv) {
                    vec2 p = pUv * u_texSize + 0.5;
                    vec2 i = floor(p);
                    vec2 f = fract(p);
                    vec2 q = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
                    vec2 finalUv = (i + q - 0.5) / u_texSize;
                    return texture2D(u_tex, clamp(finalUv, vec2(0.0), vec2(1.0)));
                }

                void main() {
                    float vidAspect = u_texSize.x / max(1.0, u_texSize.y);
                    float canAspect = u_canvasSize.x / max(1.0, u_canvasSize.y);
                    vec2 scale = canAspect > vidAspect
                        ? vec2(1.0, vidAspect / canAspect)
                        : vec2(canAspect / vidAspect, 1.0);
                    vec2 uv = (v_uv - 0.5) * scale + 0.5;

                    vec2 stepUv = 1.0 / max(u_texSize, vec2(1.0));
                    vec3 c = sampleQuintic(uv).rgb;
                    vec3 n = sampleQuintic(uv + vec2(0.0, -stepUv.y)).rgb;
                    vec3 s = sampleQuintic(uv + vec2(0.0,  stepUv.y)).rgb;
                    vec3 w = sampleQuintic(uv + vec2(-stepUv.x, 0.0)).rgb;
                    vec3 e = sampleQuintic(uv + vec2( stepUv.x, 0.0)).rgb;

                    vec3 minRGB = min(min(min(n, s), min(w, e)), c);
                    vec3 maxRGB = max(max(max(n, s), max(w, e)), c);
                    vec3 amp = clamp(min(minRGB, 1.0 - maxRGB) / max(maxRGB, vec3(0.0001)), 0.0, 1.0);
                    amp = sqrt(amp);
                    vec3 weight = amp * -0.22;
                    vec3 sharp = clamp((c + (n + s + w + e) * weight) / (1.0 + 4.0 * weight), 0.0, 1.0);

                    gl_FragColor = vec4(sharp, 1.0);
                }
            `;

            function compileShader(type, src) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader, src);
                gl.compileShader(shader);
                if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
                    gl.deleteShader(shader);
                    return null;
                }
                return shader;
            }

            const vs = compileShader(gl.VERTEX_SHADER, vsSource);
            const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
            if (vs && fs) {
                const prog = gl.createProgram();
                gl.attachShader(prog, vs);
                gl.attachShader(prog, fs);
                gl.linkProgram(prog);
                if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
                    const buf = gl.createBuffer();
                    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
                    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
                    const posLoc = gl.getAttribLocation(prog, 'a_pos');
                    gl.enableVertexAttribArray(posLoc);
                    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

                    const tex = gl.createTexture();
                    gl.bindTexture(gl.TEXTURE_2D, tex);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
                    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

                    const uTexLoc = gl.getUniformLocation(prog, 'u_tex');
                    const uTexSizeLoc = gl.getUniformLocation(prog, 'u_texSize');
                    const uCanvasSizeLoc = gl.getUniformLocation(prog, 'u_canvasSize');

                    return {
                        resize: resizeCanvas,
                        draw(source, srcW, srcH) {
                            resizeCanvas();
                            gl.viewport(0, 0, canvas.width, canvas.height);
                            gl.useProgram(prog);
                            gl.activeTexture(gl.TEXTURE0);
                            gl.bindTexture(gl.TEXTURE_2D, tex);
                            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
                            gl.uniform1i(uTexLoc, 0);
                            gl.uniform2f(uTexSizeLoc, srcW || 640, srcH || 360);
                            gl.uniform2f(uCanvasSizeLoc, canvas.width, canvas.height);
                            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
                        }
                    };
                }
            }
        }

        const ctx2d = canvas.getContext('2d', { alpha: false });
        if (!ctx2d) return null;
        return {
            resize: resizeCanvas,
            draw(source, srcW, srcH) {
                resizeCanvas();
                ctx2d.imageSmoothingEnabled = true;
                ctx2d.imageSmoothingQuality = 'high';
                const cw = canvas.width;
                const ch = canvas.height;
                const sw = srcW || 640;
                const sh = srcH || 360;
                const scale = Math.max(cw / sw, ch / sh);
                const dw = sw * scale;
                const dh = sh * scale;
                ctx2d.drawImage(source, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
            }
        };
    }

    const renderer = createHeroVideoRenderer(canvasEl);
    const storyBeats = Array.from(runway.querySelectorAll('.hero-story-beat'));
    const beatDots = Array.from(runway.querySelectorAll('.hero-beat-dot'));
    const beatWindows = [
        { start: 0.00, end: 0.25 },
        { start: 0.25, end: 0.50 },
        { start: 0.50, end: 0.75 },
        { start: 0.75, end: 1.00 }
    ];
    let lastActiveBeat = 0;

    const isMobileViewport = window.innerWidth < 768;
    const TOTAL_SLOTS = isMobileViewport ? 120 : 180;
    const frameBuffer = new Array(TOTAL_SLOTS);
    let capturedSlots = 0;
    let bufferReady = false;
    let lastDrawnSlot = -1;
    let videoDuration = 10.03;
    let sourceWidth = 640;
    let sourceHeight = 360;

    let targetProgress = 0;
    let currentProgress = 0;
    let rafId = null;
    let lastTickTime = 0;

    function computeScrollProgress() {
        const rect = runway.getBoundingClientRect();
        const maxScroll = Math.max(1, runway.offsetHeight - window.innerHeight);
        const scrolled = -rect.top;
        return Math.max(0, Math.min(1, scrolled / maxScroll));
    }

    function smoothstep(t) {
        return t * t * (3 - 2 * t);
    }

    function updateStoryBeats(p) {
        let activeIdx = 0;
        for (let i = 0; i < beatWindows.length; i++) {
            if (p >= beatWindows[i].start) activeIdx = i;
        }

        storyBeats.forEach((beatEl, idx) => {
            const win = beatWindows[idx];
            if (!win) return;
            const span = win.end - win.start;
            const fadeLen = 0.065;
            let opacity = 0;
            let yOffset = 18;

            if (idx === 0 && p < win.end) {
                if (p <= win.end - fadeLen) {
                    opacity = 1;
                    yOffset = 0;
                } else {
                    const outRatio = smoothstep(Math.min(1, (p - (win.end - fadeLen)) / fadeLen));
                    opacity = 1 - outRatio;
                    yOffset = -18 * outRatio;
                }
            } else if (idx === beatWindows.length - 1 && p >= win.start) {
                const inRatio = smoothstep(Math.min(1, (p - win.start) / fadeLen));
                opacity = inRatio;
                yOffset = 18 * (1 - inRatio);
            } else if (p >= win.start && p <= win.end) {
                const inEnd = win.start + fadeLen;
                const outStart = win.end - fadeLen;
                if (p < inEnd) {
                    const inRatio = smoothstep((p - win.start) / fadeLen);
                    opacity = inRatio;
                    yOffset = 18 * (1 - inRatio);
                } else if (p > outStart) {
                    const outRatio = smoothstep((p - outStart) / fadeLen);
                    opacity = 1 - outRatio;
                    yOffset = -18 * outRatio;
                } else {
                    opacity = 1;
                    yOffset = 0;
                }
            } else {
                yOffset = p < win.start ? 18 : -18;
            }

            beatEl.style.setProperty('--beat-opacity', opacity.toFixed(3));
            beatEl.style.setProperty('--beat-y', `${yOffset.toFixed(1)}px`);

            const isVisible = opacity > 0.35;
            beatEl.classList.toggle('is-active', isVisible);
            beatEl.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
        });

        if (activeIdx !== lastActiveBeat) {
            lastActiveBeat = activeIdx;
            beatDots.forEach((dot, idx) => {
                dot.classList.toggle('is-active', idx === activeIdx);
            });
        }
    }

    function updateVisualLayers(p) {
        // Gentle zoom-in through mid-film, easing smoothly back out toward exit
        const zoom = 1 + Math.sin(p * Math.PI) * 0.06;
        // Soft smoothstepped framing reveal across the final 22% before gallery transition
        const exitRaw = Math.max(0, Math.min(1, (p - 0.78) / 0.22));
        const exitPhase = smoothstep(exitRaw);
        const insetY = (exitPhase * 16).toFixed(2) + 'px';
        const insetX = (exitPhase * 24).toFixed(2) + 'px';
        const radius = (exitPhase * 16).toFixed(2) + 'px';
        const brightness = (1 - exitPhase * 0.22).toFixed(3);

        runway.style.setProperty('--hero-scroll-progress', p.toFixed(4));
        runway.style.setProperty('--hero-zoom', zoom.toFixed(4));
        runway.style.setProperty('--hero-inset-y', insetY);
        runway.style.setProperty('--hero-inset-x', insetX);
        runway.style.setProperty('--hero-inset-radius', radius);
        runway.style.setProperty('--hero-brightness', brightness);

        updateStoryBeats(p);

        if (scrollCue) {
            scrollCue.style.pointerEvents = p > 0.08 ? 'none' : 'auto';
        }
    }

    // Allow clicking chapter rail dots to smoothly scrub to that film beat
    beatDots.forEach(dot => {
        dot.addEventListener('click', (e) => {
            e.preventDefault();
            const targetP = parseFloat(dot.getAttribute('data-progress-target') || '0');
            const runwayTop = runway.getBoundingClientRect().top + window.scrollY;
            const maxScroll = Math.max(1, runway.offsetHeight - window.innerHeight);
            window.scrollTo({
                top: runwayTop + targetP * maxScroll,
                behavior: 'smooth'
            });
        });
    });

    function findClosestCapturedSlot(idealSlot) {
        if (frameBuffer[idealSlot]) return idealSlot;
        for (let offset = 1; offset <= 3; offset++) {
            if (idealSlot - offset >= 0 && frameBuffer[idealSlot - offset]) return idealSlot - offset;
            if (idealSlot + offset < TOTAL_SLOTS && frameBuffer[idealSlot + offset]) return idealSlot + offset;
        }
        return -1;
    }

    function renderFrameAtProgress(p) {
        const clamped = Math.max(0, Math.min(0.999, p));
        const idealSlot = Math.min(TOTAL_SLOTS - 1, Math.round(clamped * (TOTAL_SLOTS - 1)));

        // Prefer instant cached HiDPI WebGL CAS bitmap for razor-sharp 60/120fps bidirectional scrubbing
        if (renderer && canvasEl && capturedSlots > 0) {
            const slotToUse = bufferReady ? idealSlot : findClosestCapturedSlot(idealSlot);
            if (slotToUse !== -1 && frameBuffer[slotToUse]) {
                if (slotToUse !== lastDrawnSlot) {
                    const bmp = frameBuffer[slotToUse];
                    renderer.draw(bmp, bmp.width || sourceWidth, bmp.height || sourceHeight);
                    lastDrawnSlot = slotToUse;
                }
                if (!canvasEl.classList.contains('is-ready')) {
                    canvasEl.classList.add('is-ready');
                }
                return;
            }
        }

        // Direct smooth seeking fallback with live WebGL sharpening before cache completes
        if (videoEl.readyState >= 2 && !videoEl.seeking) {
            const targetTime = clamped * videoDuration;
            if (Math.abs(videoEl.currentTime - targetTime) > 0.016) {
                videoEl.currentTime = targetTime;
            }
            if (renderer && canvasEl) {
                renderer.draw(videoEl, videoEl.videoWidth || sourceWidth, videoEl.videoHeight || sourceHeight);
                if (!canvasEl.classList.contains('is-ready')) {
                    canvasEl.classList.add('is-ready');
                }
            }
        }
    }

    function tick(now) {
        const dt = lastTickTime ? Math.min(0.05, (now - lastTickTime) / 1000) : 0.016;
        lastTickTime = now;

        // Frame-rate independent viscous damping (~4.2s^-1) for slow, silky momentum
        const smoothing = 1 - Math.exp(-4.2 * dt);
        currentProgress += (targetProgress - currentProgress) * smoothing;
        if (Math.abs(targetProgress - currentProgress) < 0.0004) {
            currentProgress = targetProgress;
        }

        updateVisualLayers(currentProgress);
        renderFrameAtProgress(currentProgress);

        if (currentProgress !== targetProgress || (videoEl.seeking && !bufferReady)) {
            rafId = requestAnimationFrame(tick);
        } else {
            lastTickTime = 0;
            rafId = null;
        }
    }

    function onScroll() {
        targetProgress = computeScrollProgress();
        if (!rafId) {
            rafId = requestAnimationFrame(tick);
        }
    }

    // Background sequential decoding pass to eliminate sparse-GOP backward-seek lag
    function startFramePredecode() {
        if (!renderer || !canvasEl || typeof createImageBitmap !== 'function') return;

        const decoderVideo = document.createElement('video');
        decoderVideo.muted = true;
        decoderVideo.playsInline = true;
        decoderVideo.preload = 'auto';
        decoderVideo.setAttribute('aria-hidden', 'true');
        decoderVideo.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0.001;pointer-events:none;z-index:-1;';
        decoderVideo.src = (videoEl.currentSrc || 'Landingpagevideo.mp4').split('#')[0];
        document.body.appendChild(decoderVideo);

        let captureInterval = null;
        let stopped = false;
        let aborted = false;

        function cleanupDecoder() {
            if (captureInterval) {
                clearInterval(captureInterval);
                captureInterval = null;
            }
            decoderVideo.pause();
            decoderVideo.removeAttribute('src');
            decoderVideo.load();
            if (decoderVideo.parentNode) {
                decoderVideo.parentNode.removeChild(decoderVideo);
            }
        }

        function captureCurrentDecoderFrame() {
            if (stopped || decoderVideo.readyState < 2) return;
            const dur = decoderVideo.duration || videoDuration;
            const ratio = Math.max(0, Math.min(0.999, decoderVideo.currentTime / dur));
            const slot = Math.min(TOTAL_SLOTS - 1, Math.round(ratio * (TOTAL_SLOTS - 1)));
            if (frameBuffer[slot]) return;

            createImageBitmap(decoderVideo).then(bitmap => {
                if (aborted) {
                    bitmap.close();
                    return;
                }
                if (!frameBuffer[slot]) {
                    frameBuffer[slot] = bitmap;
                    capturedSlots++;
                    if (slot === 0 && currentProgress < 0.02) {
                        renderFrameAtProgress(currentProgress);
                    }
                } else {
                    bitmap.close();
                }
            }).catch(() => {});
        }

        function fillAnyMissingSlots() {
            let prev = null;
            for (let i = 0; i < TOTAL_SLOTS; i++) {
                if (frameBuffer[i]) prev = frameBuffer[i];
                else if (prev) frameBuffer[i] = prev;
            }
            let next = null;
            for (let i = TOTAL_SLOTS - 1; i >= 0; i--) {
                if (frameBuffer[i]) next = frameBuffer[i];
                else if (next) frameBuffer[i] = next;
            }
        }

        decoderVideo.addEventListener('loadeddata', () => {
            videoDuration = decoderVideo.duration || videoDuration;
            decoderVideo.playbackRate = 2.5;
            captureCurrentDecoderFrame();

            if ('requestVideoFrameCallback' in decoderVideo) {
                function onFrame() {
                    if (stopped) return;
                    captureCurrentDecoderFrame();
                    if (!decoderVideo.ended) {
                        decoderVideo.requestVideoFrameCallback(onFrame);
                    }
                }
                decoderVideo.requestVideoFrameCallback(onFrame);
            }
            captureInterval = setInterval(captureCurrentDecoderFrame, 30);

            decoderVideo.play().catch(() => {
                stopped = true;
                aborted = true;
                cleanupDecoder();
            });
        }, { once: true });

        decoderVideo.addEventListener('ended', () => {
            captureCurrentDecoderFrame();
            stopped = true;
            setTimeout(() => {
                fillAnyMissingSlots();
                bufferReady = capturedSlots >= 40;
                if (bufferReady) {
                    renderFrameAtProgress(currentProgress);
                }
                cleanupDecoder();
            }, 60);
        }, { once: true });
    }

    function initPlaybackPipeline() {
        videoEl.pause();
        if (videoEl.duration && isFinite(videoEl.duration)) {
            videoDuration = videoEl.duration;
        }
        if (videoEl.videoWidth && videoEl.videoHeight) {
            sourceWidth = videoEl.videoWidth;
            sourceHeight = videoEl.videoHeight;
        }
        if (renderer && canvasEl && videoEl.readyState >= 2) {
            renderer.draw(videoEl, sourceWidth, sourceHeight);
            canvasEl.classList.add('is-ready');
        }
        renderFrameAtProgress(computeScrollProgress());
        startFramePredecode();
    }

    videoEl.addEventListener('seeked', () => {
        if (!bufferReady && renderer && canvasEl && videoEl.readyState >= 2) {
            renderer.draw(videoEl, videoEl.videoWidth || sourceWidth, videoEl.videoHeight || sourceHeight);
            canvasEl.classList.add('is-ready');
        }
    });

    window.addEventListener('resize', () => {
        if (renderer) {
            lastDrawnSlot = -1;
            renderer.resize();
            renderFrameAtProgress(currentProgress);
        }
    }, { passive: true });

    videoEl.addEventListener('loadedmetadata', () => {
        if (videoEl.duration && isFinite(videoEl.duration)) {
            videoDuration = videoEl.duration;
        }
        onScroll();
    });

    if (videoEl.readyState >= 2) {
        initPlaybackPipeline();
    } else {
        videoEl.addEventListener('loadeddata', initPlaybackPipeline, { once: true });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
}
window.initHeroVideoShowcase = initHeroVideoShowcase;

// 3. Dynamic Curated Gallery with Category Filtering
let allFurniturePieces = [];

async function initGallery() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    try {
        const res = await fetch('curated_all_furniture.json');
        allFurniturePieces = await res.json();
    } catch (e) {
        console.error("Failed to load furniture data, using fallback", e);
    }

    renderGallery('all');

    // Filter buttons
    document.querySelectorAll('.category-filter-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            document.querySelectorAll('.category-filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            const category = this.getAttribute('data-filter');
            renderGallery(category);
        });
    });
}

function renderGallery(filterCategory) {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    grid.style.opacity = '0.35';
    grid.style.transform = 'translateY(10px)';
    grid.style.transition = 'opacity 0.22s ease, transform 0.22s ease';

    setTimeout(() => {
        grid.innerHTML = '';

        const filtered = filterCategory === 'all'
            ? allFurniturePieces
            : allFurniturePieces.filter(item => item.category === filterCategory);

        const countBadge = document.getElementById('filter-results-count');
        if (countBadge) {
            countBadge.innerText = `${filtered.length} Masterpiece${filtered.length === 1 ? '' : 's'}`;
        }

        filtered.forEach((item, index) => {
            const card = document.createElement('div');
            card.className = 'furniture-card col-span-4';
            card.setAttribute('data-id', item.id);

            card.innerHTML = `
                ${createCardMediaHTML(item)}
                <div class="furniture-card-info">
                    <h3 class="furniture-card-title">${item.name}</h3>
                    <span class="furniture-card-category">${item.category_label}</span>
                </div>
            `;

            // Open modal on click
            card.addEventListener('click', () => openSpecModal(item));

            grid.appendChild(card);
        });

        grid.style.opacity = '1';
        grid.style.transform = 'translateY(0)';
        observeCards();
        init360ReclinerViewers();
    }, 180);
}

/**
 * Generates the media HTML for cards, injecting the 360 interactive turntable for recliners
 */
function createCardMediaHTML(item) {
    if (item.images_360 && item.images_360.length > 0) {
        const frames = item.images_360.map((src, i) => 
            `<img class="turntable-360-frame ${i === 0 ? 'active' : ''}" data-frame="${i}" src="${src}" alt="${item.name} Angle ${i * 90}°" loading="lazy">`
        ).join('');

        const badgeText = item.category === 'recliners' ? '360° SWIVEL' : '360° VIEW';

        return `
            <div class="change-img-hover recliner-360-box furniture-360-box" data-360-id="${item.id}" role="region" aria-label="${item.name} 360 degree turntable view">
                <div class="img-normal">
                    <img src="${item.img_normal}" alt="${item.name}" loading="lazy">
                </div>
                <div class="turntable-360-viewport" aria-label="360 degree turntable view">
                    ${frames}
                </div>
                <div class="recliner-360-badge furniture-360-badge" title="Hover or drag horizontally to inspect 360°">
                    <svg class="spin-360-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
                    </svg>
                    <span class="badge-360-text">${badgeText}</span>
                    <span class="badge-360-angle" style="display: none;">0°</span>
                </div>
                <div class="recliner-360-track furniture-360-track">
                    <div class="recliner-360-thumb furniture-360-thumb" style="width: 25%;"></div>
                </div>
            </div>
        `;
    }

    return `
        <div class="change-img-hover">
            <div class="img-normal">
                <img src="${item.img_normal}" alt="${item.name}" loading="lazy">
            </div>
            <div class="img-hover">
                <img src="${item.img_hover || item.img_normal}" alt="${item.name} Detail" loading="lazy">
            </div>
        </div>
    `;
}
window.createCardMediaHTML = createCardMediaHTML;

/**
 * Initializes interactive 360 hover and scrubbing across all furniture cards
 */
function init360ReclinerViewers() {
    const boxes = document.querySelectorAll('.recliner-360-box, .furniture-360-box');
    boxes.forEach(box => {
        if (box.dataset.has360Bound === 'true') return;
        box.dataset.has360Bound = 'true';

        const frames = box.querySelectorAll('.turntable-360-frame');
        const badgeAngle = box.querySelector('.badge-360-angle');
        const thumb = box.querySelector('.recliner-360-thumb');
        const numFrames = frames.length;
        if (numFrames === 0) return;

        let currentFrame = 0;
        let autoSpinInterval = null;

        function setFrame(index) {
            index = ((index % numFrames) + numFrames) % numFrames;
            if (index === currentFrame) return;
            frames[currentFrame]?.classList.remove('active');
            frames[index]?.classList.add('active');
            currentFrame = index;

            const angle = Math.round((currentFrame / numFrames) * 360);
            if (badgeAngle) {
                badgeAngle.innerText = `${angle}°`;
                badgeAngle.style.display = 'inline-block';
            }
            if (thumb) {
                const pct = ((currentFrame + 1) / numFrames) * 100;
                thumb.style.width = `${pct}%`;
            }
        }

        function startAutoSpin() {
            stopAutoSpin();
            autoSpinInterval = setInterval(() => {
                setFrame(currentFrame + 1);
            }, 380);
        }

        function stopAutoSpin() {
            if (autoSpinInterval) {
                clearInterval(autoSpinInterval);
                autoSpinInterval = null;
            }
        }

        // Mouse Enter: activate 360 viewport & start smooth swivel
        box.addEventListener('mouseenter', () => {
            box.classList.add('is-360-active');
            if (badgeAngle) badgeAngle.style.display = 'inline-block';
            startAutoSpin();
        });

        // Mouse Move: scrub 360 angle directly with cursor position
        box.addEventListener('mousemove', (e) => {
            stopAutoSpin();
            const rect = box.getBoundingClientRect();
            const relX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
            const progress = relX / rect.width;
            const targetFrame = Math.min(numFrames - 1, Math.floor(progress * numFrames));
            setFrame(targetFrame);
        });

        // Mouse Leave: reset gracefully
        box.addEventListener('mouseleave', () => {
            stopAutoSpin();
            box.classList.remove('is-360-active');
            if (badgeAngle) badgeAngle.style.display = 'none';
            setFrame(0);
        });

        // Touch support for mobile devices
        box.addEventListener('touchstart', () => {
            stopAutoSpin();
            box.classList.add('is-360-active');
            if (badgeAngle) badgeAngle.style.display = 'inline-block';
        }, { passive: true });

        box.addEventListener('touchmove', (e) => {
            if (!e.touches[0]) return;
            const rect = box.getBoundingClientRect();
            const touchX = Math.max(0, Math.min(e.touches[0].clientX - rect.left, rect.width));
            const progress = touchX / rect.width;
            const targetFrame = Math.min(numFrames - 1, Math.floor(progress * numFrames));
            setFrame(targetFrame);
        }, { passive: true });

        box.addEventListener('touchend', () => {
            setTimeout(() => {
                box.classList.remove('is-360-active');
                if (badgeAngle) badgeAngle.style.display = 'none';
            }, 1000);
        });
    });
}
window.init360ReclinerViewers = init360ReclinerViewers;
window.init360TurntableViewers = init360ReclinerViewers;

// 4. Product Specification Full-Screen Atelier Showcase
function openSpecModal(item) {
    window.currentActivePiece = item;
    const modal = document.getElementById('spec-modal');
    if (!modal) return;

    const modalImg = document.getElementById('modal-img');
    const topbarTitle = document.getElementById('modal-topbar-title');
    const normalBtn = document.getElementById('view-normal-btn');
    const detailBtn = document.getElementById('view-detail-btn');
    const btn360 = document.getElementById('view-360-btn');

    if (modalImg) modalImg.src = item.img_normal;
    if (topbarTitle) topbarTitle.innerText = item.name;
    document.getElementById('modal-tag').innerText = item.category_label;
    document.getElementById('modal-title').innerText = item.name;
    document.getElementById('modal-specs').innerText = item.specs;
    document.getElementById('modal-dimensions').innerText = item.dimensions;

    const displayWrap = modalImg ? modalImg.closest('.spec-img-display-wrap') : null;
    function resetModalScrub() {
        if (displayWrap) {
            displayWrap.style.cursor = 'default';
            displayWrap.onmousemove = null;
            displayWrap.ontouchmove = null;
        }
    }
    resetModalScrub();

    // Setup perspective toggle buttons
    if (normalBtn && detailBtn) {
        normalBtn.classList.add('active');
        detailBtn.classList.remove('active');
        if (btn360) btn360.classList.remove('active');

        normalBtn.onclick = (e) => {
            e.stopPropagation();
            resetModalScrub();
            normalBtn.classList.add('active');
            detailBtn.classList.remove('active');
            if (btn360) btn360.classList.remove('active');
            if (modalImg) {
                modalImg.style.opacity = '0.3';
                setTimeout(() => {
                    modalImg.src = item.img_normal;
                    modalImg.style.opacity = '1';
                }, 120);
            }
        };

        detailBtn.onclick = (e) => {
            e.stopPropagation();
            resetModalScrub();
            detailBtn.classList.add('active');
            normalBtn.classList.remove('active');
            if (btn360) btn360.classList.remove('active');
            if (modalImg) {
                modalImg.style.opacity = '0.3';
                setTimeout(() => {
                    modalImg.src = item.img_hover || item.img_normal;
                    modalImg.style.opacity = '1';
                }, 120);
            }
        };

        if (btn360) {
            if (item.images_360 && item.images_360.length > 0) {
                btn360.style.display = 'inline-flex';
                const labelSpan = btn360.querySelector('span:last-child');
                if (labelSpan) {
                    labelSpan.textContent = item.category === 'recliners' ? '360° Swivel' : '360° View';
                }
                btn360.onclick = (e) => {
                    e.stopPropagation();
                    normalBtn.classList.remove('active');
                    detailBtn.classList.remove('active');
                    btn360.classList.add('active');
                    if (modalImg) {
                        modalImg.src = item.images_360[0];
                    }
                    if (displayWrap) {
                        displayWrap.style.cursor = 'ew-resize';
                        displayWrap.title = 'Drag or move mouse horizontally to rotate 360°';
                        const handleScrub = (clientX) => {
                            const rect = displayWrap.getBoundingClientRect();
                            const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
                            const pct = x / rect.width;
                            const idx = Math.min(item.images_360.length - 1, Math.floor(pct * item.images_360.length));
                            if (modalImg) modalImg.src = item.images_360[idx];
                        };
                        displayWrap.onmousemove = (ev) => handleScrub(ev.clientX);
                        displayWrap.ontouchmove = (ev) => {
                            if (ev.touches[0]) handleScrub(ev.touches[0].clientX);
                        };
                    }
                };
            } else {
                btn360.style.display = 'none';
            }
        }
    }

    const whatsappText = encodeURIComponent(`Hello Nivaraa Living, I am interested in customizing the ${item.name} (${item.category_label}). Please share details and showroom consultation slots.`);
    document.getElementById('modal-whatsapp-link').href = `https://wa.me/919146189933?text=${whatsappText}`;

    // Lock page background scrolling during full-screen atelier view
    document.body.style.overflow = 'hidden';
    modal.classList.add('active');
}

function closeSpecModal() {
    const modal = document.getElementById('spec-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
}

// Modal listeners
document.addEventListener('DOMContentLoaded', () => {
    const modal = document.getElementById('spec-modal');
    const closeBtn = document.getElementById('modal-close');
    const backBtn = document.getElementById('modal-back-btn');

    if (closeBtn) closeBtn.addEventListener('click', closeSpecModal);
    if (backBtn) backBtn.addEventListener('click', closeSpecModal);

    // Escape key listener to close full screen
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.classList.contains('active')) {
            closeSpecModal();
        }
    });
});

// 5. Selected Masterpieces Carousel (Continuous Right-to-Left Sliding with Pause on Hover)
function initSelectedCarousel() {
    const track = document.getElementById('carousel-track');
    const container = document.querySelector('.carousel-track-container');
    const prevBtn = document.getElementById('carousel-prev');
    const nextBtn = document.getElementById('carousel-next');

    if (!track) return;

    // Check prefers-reduced-motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
    }

    // Clone original children to create a seamless infinite loop
    const originalChildren = Array.from(track.children);
    if (!originalChildren.length) return;

    originalChildren.forEach(child => {
        track.appendChild(child.cloneNode(true));
    });

    let halfWidth = track.scrollWidth / 2;
    let currentPos = 0;
    const speed = 0.85; // Continuous gliding speed in pixels per frame (Right-to-Left direction)
    let isPaused = false;
    let isTransitioning = false;

    function updateHalfWidth() {
        halfWidth = track.scrollWidth / 2;
        if (halfWidth > 0 && Math.abs(currentPos) >= halfWidth) {
            currentPos = 0;
        }
    }

    track.style.transform = `translate3d(${currentPos}px, 0, 0)`;

    function tick() {
        if (!isPaused && !isTransitioning && halfWidth > 0) {
            currentPos -= speed; // Moves from right to left (negative direction)
            if (currentPos <= -halfWidth) {
                currentPos = 0;
            }
            track.style.transform = `translate3d(${currentPos}px, 0, 0)`;
        }
        requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);

    // Pause on hover
    if (container) {
        container.addEventListener('mouseenter', () => { if (!isDragging) isPaused = true; });
        container.addEventListener('mouseleave', () => { if (!isDragging) isPaused = false; });
    }

    // Touch & Mouse Drag for Mobile, Tablet & Desktop
    let isDragging = false;
    let dragStartX = 0;
    let dragStartPos = 0;

    function handleDragStart(clientX) {
        isDragging = true;
        isPaused = true;
        dragStartX = clientX;
        dragStartPos = currentPos;
        track.style.transition = 'none';
    }

    function handleDragMove(clientX) {
        if (!isDragging) return;
        const deltaX = clientX - dragStartX;
        currentPos = dragStartPos + deltaX;

        // Wrap around boundaries
        if (currentPos <= -halfWidth) {
            currentPos += halfWidth;
            dragStartPos += halfWidth;
        } else if (currentPos > 0) {
            currentPos -= halfWidth;
            dragStartPos -= halfWidth;
        }

        track.style.transform = `translate3d(${currentPos}px, 0, 0)`;
    }

    function handleDragEnd() {
        if (!isDragging) return;
        isDragging = false;
        isPaused = false;
    }

    if (container) {
        // Touch events for phones & tablets
        container.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches.length === 1) {
                handleDragStart(e.touches[0].clientX);
            }
        }, { passive: true });

        container.addEventListener('touchmove', (e) => {
            if (e.touches && e.touches.length === 1) {
                handleDragMove(e.touches[0].clientX);
            }
        }, { passive: true });

        container.addEventListener('touchend', handleDragEnd, { passive: true });
        container.addEventListener('touchcancel', handleDragEnd, { passive: true });

        // Mouse drag for desktop & laptops
        container.addEventListener('mousedown', (e) => {
            if (e.button === 0) {
                handleDragStart(e.clientX);
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (isDragging) {
                handleDragMove(e.clientX);
            }
        });

        window.addEventListener('mouseup', handleDragEnd);
    }

    // Interactive button controls
    function nudge(direction) {
        if (isTransitioning) return;
        isTransitioning = true;
        const card = track.querySelector('.carousel-slide-item');
        const step = card ? (card.offsetWidth + 28) : 408;

        currentPos += (direction * step);

        if (currentPos <= -halfWidth) {
            currentPos = 0 + (currentPos + halfWidth);
        } else if (currentPos > 0) {
            currentPos = -halfWidth + currentPos;
        }

        track.style.transition = 'transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)';
        track.style.transform = `translate3d(${currentPos}px, 0, 0)`;

        setTimeout(() => {
            track.style.transition = 'none';
            isTransitioning = false;
        }, 460);
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
            e.preventDefault();
            nudge(-1); // Nudge forward in flow direction (towards left)
        });
    }

    if (prevBtn) {
        prevBtn.addEventListener('click', (e) => {
            e.preventDefault();
            nudge(1); // Nudge backward (towards right)
        });
    }

    window.addEventListener('resize', () => {
        updateHalfWidth();
    });
}

// 6. Scroll Triggered Reveals for Sections
function initScrollReveals() {
    const revealEls = document.querySelectorAll('.reveal-on-scroll');
    if (!revealEls.length) return;

    if (!('IntersectionObserver' in window)) {
        revealEls.forEach(el => el.classList.add('revealed'));
        return;
    }

    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('revealed');
                observer.unobserve(entry.target);
            }
        });
    }, {
        rootMargin: '0px 0px -40px 0px',
        threshold: 0.12
    });

    revealEls.forEach(el => revealObserver.observe(el));
}

// Staggered reveal for gallery product cards
function observeCards() {
    const cards = document.querySelectorAll('.furniture-card:not(.revealed)');
    if (!cards.length) return;

    if (!('IntersectionObserver' in window)) {
        cards.forEach(c => c.classList.add('revealed'));
        return;
    }

    const cardObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry, idx) => {
            if (entry.isIntersecting) {
                const staggerDelay = (idx % 3) * 90;
                setTimeout(() => {
                    entry.target.classList.add('revealed');
                }, staggerDelay);
                observer.unobserve(entry.target);
            }
        });
    }, {
        rootMargin: '0px 0px -30px 0px',
        threshold: 0.08
    });

    cards.forEach(card => cardObserver.observe(card));
}

window.observeCards = observeCards;

// 7. About Atelier Interactive 3D Tilt & Video Playback
function initAboutImage3DTilt() {
    const frame = document.getElementById('about-img-frame');
    const animVideo = document.querySelector('.about-anim-video');

    if (animVideo) {
        animVideo.play().catch(() => {});
        if ('IntersectionObserver' in window) {
            const videoObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        animVideo.play().catch(() => {});
                    } else {
                        animVideo.pause();
                    }
                });
            }, { threshold: 0.1 });
            videoObserver.observe(animVideo);
        }
    }

    if (!frame) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    frame.addEventListener('mousemove', (e) => {
        const rect = frame.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateX = ((y - centerY) / centerY) * -5;
        const rotateY = ((x - centerX) / centerX) * 5;

        frame.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`;
    });

    frame.addEventListener('mouseleave', () => {
        frame.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    });
}

// 0. Atelier Brand Opening Intro Transition (Ivory & Gold — 1.25s)
function initSiteIntro() {
    const intro = document.getElementById('site-intro');
    if (!intro) return;

    // Check if user already saw the intro in this session or prefers reduced motion
    const alreadySeen = (function() {
        try {
            return sessionStorage.getItem('nivaraa_intro_seen') === '1';
        } catch (e) {
            return false;
        }
    })();

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (alreadySeen || prefersReducedMotion) {
        intro.classList.add('intro-removed');
        document.body.classList.remove('intro-active');
        return;
    }

    // Mark active for initial appearance
    document.body.classList.add('intro-active');

    let dismissed = false;

    function dismissIntro() {
        if (dismissed) return;
        dismissed = true;

        try {
            sessionStorage.setItem('nivaraa_intro_seen', '1');
        } catch (e) {}

        intro.classList.add('intro-hiding');
        document.body.classList.remove('intro-active');

        setTimeout(() => {
            intro.classList.add('intro-removed');
            intro.setAttribute('aria-hidden', 'true');
        }, 420);
    }

    // Smooth automatic transition at ~1.25s (1250ms)
    const autoTimer = setTimeout(dismissIntro, 1250);

    // Fast dismiss on click/touch
    intro.addEventListener('click', () => {
        clearTimeout(autoTimer);
        dismissIntro();
    });

    const skipBtn = document.getElementById('site-intro-skip');
    if (skipBtn) {
        skipBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            clearTimeout(autoTimer);
            dismissIntro();
        });
    }

    // Dismiss on Escape key
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !dismissed) {
            clearTimeout(autoTimer);
            dismissIntro();
        }
    }, { once: true });
}

