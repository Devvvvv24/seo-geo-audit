// Global state
let lenis = null;
let isLoading = false;
let heroAnimation = null;
let loadingAnimation = null;
let currentReport = null;

// Detect touch devices and reduced motion
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    initCursor();
    initLoader();
    initHero();
    initScrollEffects();
    initSearch();
    initFooter();
});

// Custom Cursor
function initCursor() {
    if (isTouchDevice || prefersReducedMotion) {
        document.body.classList.add('no-custom-cursor');
        return;
    }
    
    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    
    let mouseX = 0;
    let mouseY = 0;
    let ringX = 0;
    let ringY = 0;
    let initialized = false;
    
    document.addEventListener('mousemove', (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        
        if (!initialized) {
            initialized = true;
            ringX = mouseX;
            ringY = mouseY;
            
            // Fade in cursors
            if (dot) dot.style.opacity = '1';
            if (ring) ring.style.opacity = '1';
        }
        
        if (dot) {
            dot.style.transform = `translate(${mouseX}px, ${mouseY}px) translate(-50%, -50%)`;
        }
    });
    
    function animateRing() {
        const dx = mouseX - ringX;
        const dy = mouseY - ringY;
        
        ringX += dx * 0.15;
        ringY += dy * 0.15;
        
        if (ring && initialized) {
            ring.style.transform = `translate(${ringX}px, ${ringY}px) translate(-50%, -50%)`;
        }
        
        requestAnimationFrame(animateRing);
    }
    
    animateRing();
    
    // Hover effects
    document.querySelectorAll('button, a, .check-item').forEach(el => {
        el.addEventListener('mouseenter', () => {
            ring.classList.add('active');
            const cursorText = el.getAttribute('data-cursor-text');
            if (cursorText) {
                ring.setAttribute('data-text', cursorText);
            }
        });
        
        el.addEventListener('mouseleave', () => {
            ring.classList.remove('active');
            ring.removeAttribute('data-text');
        });
    });
}

// Loader
function initLoader() {
    const loader = document.getElementById('loader');
    
    if (!loader || sessionStorage.getItem('loaderShown')) {
        if (loader) loader.style.display = 'none';
        return;
    }
    
    const timeline = gsap.timeline({
        onComplete: () => {
            sessionStorage.setItem('loaderShown', 'true');
            loader.style.display = 'none';
        }
    });
    
    timeline
        .to('.loader-line', { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' })
        .to('.loader-dot', { opacity: 1, duration: 0.3, stagger: 0.1 }, '-=0.2')
        .to('.loader-connect', { opacity: 0.5, duration: 0.3, stagger: 0.1 }, '-=0.2')
        .to(loader, { 
            clipPath: 'polygon(0 0, 100% 0, 100% 0, 0 0)',
            duration: 0.8,
            ease: 'power2.inOut'
        }, '+=0.3');
}

// Hero
function initHero() {
    animateHeroTitle();
    initHeroCanvas();
    
    // Show scroll hint after a delay
    gsap.to('.scroll-hint', {
        opacity: 0.6,
        duration: 1,
        delay: 2,
        ease: 'power2.out'
    });
}

function animateHeroTitle() {
    const words = document.querySelectorAll('.hero-title .word-inner');
    
    words.forEach((wordInner, index) => {
        const word = wordInner.parentElement;
        
        gsap.to(word, {
            scrollTrigger: {
                trigger: '.hero',
                start: 'top top',
                end: 'bottom top',
                scrub: true,
                onUpdate: (self) => {
                    if (!prefersReducedMotion) {
                        const velocity = self.getVelocity();
                        const skew = Math.max(-5, Math.min(5, velocity * 0.001));
                        word.style.transform = `skewX(${skew}deg)`;
                    }
                }
            }
        });
    });
    
    gsap.timeline({ delay: sessionStorage.getItem('loaderShown') ? 0 : 1.5 })
        .to(words, {
            duration: 0.8,
            y: 0,
            opacity: 1,
            ease: 'power3.out',
            stagger: 0.05
        });
}

function initHeroCanvas() {
    const canvas = document.getElementById('heroCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const hero = document.querySelector('.hero');
    
    function resizeCanvas() {
        const rect = hero.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.scale(dpr, dpr);
        return { width: rect.width, height: rect.height };
    }
    
    let { width, height } = resizeCanvas();
    
    const isMobile = width < 768;
    const particles = [];
    const particleCount = isMobile ? 45 : 90;
    
    let mouseX = width / 2;
    let mouseY = height / 2;
    
    class Particle {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height;
            this.z = Math.random() * 1000;
            this.vx = (Math.random() - 0.5) * 0.3;
            this.vy = (Math.random() - 0.5) * 0.3;
            this.radius = Math.random() * 1 + 1.5;
            this.color = Math.random() > 0.5 
                ? 'rgba(120, 150, 255, 0.55)' 
                : 'rgba(40, 180, 160, 0.5)';
        }
        
        update() {
            this.x += this.vx;
            this.y += this.vy;
            
            if (this.x < 0 || this.x > width) this.vx *= -1;
            if (this.y < 0 || this.y > height) this.vy *= -1;
            
            if (!prefersReducedMotion) {
                // Mouse attraction
                const dx = mouseX - this.x;
                const dy = mouseY - this.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 200) {
                    const force = (200 - distance) / 200 * 0.3;
                    this.x += dx * force * 0.01;
                    this.y += dy * force * 0.01;
                }
                
                // Parallax
                const parallaxDx = (mouseX - width / 2) * 0.015;
                const parallaxDy = (mouseY - height / 2) * 0.015;
                const parallax = this.z / 1000;
                this.x += parallaxDx * parallax;
                this.y += parallaxDy * parallax;
            }
        }
        
        draw() {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    for (let i = 0; i < particleCount; i++) {
        particles.push(new Particle());
    }
    
    document.addEventListener('mousemove', (e) => {
        const rect = hero.getBoundingClientRect();
        mouseX = e.clientX - rect.left;
        mouseY = e.clientY - rect.top;
    });
    
    let animationId;
    
    function animate() {
        if (document.hidden) {
            animationId = requestAnimationFrame(animate);
            return;
        }
        
        ctx.clearRect(0, 0, width, height);
        
        // Update and draw particles
        particles.forEach(p => p.update());
        
        // Draw connections
        ctx.lineWidth = 1;
        
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 140) {
                    const opacity = (1 - distance / 140) * 0.22;
                    ctx.strokeStyle = `rgba(100, 130, 220, ${opacity})`;
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.stroke();
                }
            }
        }
        
        particles.forEach(p => p.draw());
        
        if (!prefersReducedMotion) {
            animationId = requestAnimationFrame(animate);
        }
    }
    
    animate();
    
    window.addEventListener('resize', () => {
        const newSize = resizeCanvas();
        width = newSize.width;
        height = newSize.height;
    });
}

// Scroll Effects
function initScrollEffects() {
    if (prefersReducedMotion) {
        // Show all content immediately
        gsap.set('.step', { opacity: 1, y: 0 });
        return;
    }
    
    // Initialize Lenis
    lenis = new Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smooth: true
    });
    
    function raf(time) {
        lenis.raf(time);
        requestAnimationFrame(raf);
    }
    
    requestAnimationFrame(raf);
    
    // Connect Lenis to ScrollTrigger
    lenis.on('scroll', ScrollTrigger.update);
    
    gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
    });
    
    gsap.ticker.lagSmoothing(0);
    
    // How It Works section
    ScrollTrigger.create({
        trigger: '.how-it-works',
        start: 'top top',
        end: 'bottom bottom',
        pin: '.how-content',
        pinSpacing: false
    });
    
    const steps = document.querySelectorAll('.step');
    steps.forEach((step, index) => {
        gsap.to(step, {
            scrollTrigger: {
                trigger: step,
                start: 'top 60%',
                end: 'bottom 40%',
                scrub: 1,
                onUpdate: (self) => {
                    const progress = self.progress;
                    gsap.to(step, {
                        opacity: progress < 0.5 ? progress * 2 : (1 - progress) * 2,
                        y: 50 * (1 - progress),
                        duration: 0.3
                    });
                }
            }
        });
        
        ScrollTrigger.create({
            trigger: step,
            start: 'top 50%',
            end: 'bottom 50%',
            onEnter: () => updateDiagram(index + 1),
            onEnterBack: () => updateDiagram(index + 1)
        });
    });
    
    // Progress line
    gsap.to('#progressFill', {
        scrollTrigger: {
            trigger: '.how-it-works',
            start: 'top center',
            end: 'bottom center',
            scrub: 1
        },
        height: '100%'
    });
    
    // Score bar visibility
    ScrollTrigger.create({
        trigger: '.results',
        start: 'top 20%',
        end: 'bottom bottom',
        onEnter: () => document.getElementById('scoreBar').classList.add('visible'),
        onLeave: () => document.getElementById('scoreBar').classList.remove('visible'),
        onEnterBack: () => document.getElementById('scoreBar').classList.add('visible'),
        onLeaveBack: () => document.getElementById('scoreBar').classList.remove('visible')
    });
    
    // Footer parallax
    gsap.to('.footer-wordmark', {
        scrollTrigger: {
            trigger: '.footer',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1
        },
        y: -50
    });
}

function updateDiagram(step) {
    const diagram = document.getElementById('howDiagram');
    if (!diagram) return;
    
    diagram.innerHTML = '';
    
    if (step === 1) {
        // Fetch: nodes connecting
        for (let i = 0; i < 5; i++) {
            const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', 100 + i * 60);
            circle.setAttribute('cy', 200);
            circle.setAttribute('r', 8);
            circle.setAttribute('fill', 'rgba(59, 91, 219, 0.5)');
            diagram.appendChild(circle);
            
            if (i > 0) {
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('x1', 40 + i * 60);
                line.setAttribute('y1', 200);
                line.setAttribute('x2', 100 + i * 60);
                line.setAttribute('y2', 200);
                line.setAttribute('stroke', 'rgba(59, 91, 219, 0.3)');
                line.setAttribute('stroke-width', 2);
                diagram.appendChild(line);
            }
        }
    } else if (step === 2) {
        // Read: signal bars
        for (let i = 0; i < 5; i++) {
            const height = 50 + i * 30;
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', 100 + i * 50);
            rect.setAttribute('y', 250 - height);
            rect.setAttribute('width', 30);
            rect.setAttribute('height', height);
            rect.setAttribute('fill', `rgba(19, 138, 123, ${0.3 + i * 0.15})`);
            rect.setAttribute('rx', 4);
            diagram.appendChild(rect);
        }
    } else if (step === 3) {
        // Score: two rings
        const createRing = (cx, color) => {
            const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            bg.setAttribute('cx', cx);
            bg.setAttribute('cy', 200);
            bg.setAttribute('r', 60);
            bg.setAttribute('fill', 'none');
            bg.setAttribute('stroke', 'rgba(26, 34, 48, 0.5)');
            bg.setAttribute('stroke-width', 8);
            diagram.appendChild(bg);
            
            const progress = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            progress.setAttribute('cx', cx);
            progress.setAttribute('cy', 200);
            progress.setAttribute('r', 60);
            progress.setAttribute('fill', 'none');
            progress.setAttribute('stroke', color);
            progress.setAttribute('stroke-width', 8);
            progress.setAttribute('stroke-dasharray', '377');
            progress.setAttribute('stroke-dashoffset', '100');
            progress.setAttribute('stroke-linecap', 'round');
            progress.setAttribute('transform', `rotate(-90 ${cx} 200)`);
            diagram.appendChild(progress);
        };
        
        createRing(150, 'rgba(59, 91, 219, 0.6)');
        createRing(250, 'rgba(19, 138, 123, 0.6)');
    }
}

// Search
function initSearch() {
    const input = document.getElementById('urlInput');
    const button = document.getElementById('searchButton');
    
    console.log('Search initialized', { input, button });
    
    if (!input || !button) {
        console.error('Search elements not found!');
        return;
    }
    
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !isLoading) {
            console.log('Enter key pressed');
            runAudit();
        }
    });
    
    button.addEventListener('click', (e) => {
        console.log('Button clicked, isLoading:', isLoading);
        if (!isLoading) {
            button.classList.add('ripple');
            setTimeout(() => button.classList.remove('ripple'), 600);
            runAudit();
        }
    });
}

async function runAudit() {
    console.log('runAudit called');
    const input = document.getElementById('urlInput');
    const url = input.value.trim();
    
    console.log('URL value:', url);
    
    if (!url) {
        showError('Please enter a URL');
        return;
    }
    
    hideError();
    showLoadingOverlay();
    
    try {
        console.log('Sending request to /api/analyze');
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
        });
        
        console.log('Response received:', response.status);
        const data = await response.json();
        
        hideLoadingOverlay();
        
        if (!response.ok) {
            showError(data.error || 'An error occurred');
            return;
        }
        
        currentReport = data;
        displayResults(data);
        scrollToResults();
        
    } catch (err) {
        console.error('Error in runAudit:', err);
        hideLoadingOverlay();
        showError('Failed to connect to the server');
    }
}

function showError(message) {
    const errorEl = document.getElementById('searchError');
    const searchBox = document.getElementById('searchBox');
    
    errorEl.textContent = message;
    errorEl.classList.add('visible');
    searchBox.classList.add('shake');
    
    setTimeout(() => {
        searchBox.classList.remove('shake');
    }, 500);
    
    setTimeout(() => {
        errorEl.classList.remove('visible');
    }, 5000);
}

function hideError() {
    const errorEl = document.getElementById('searchError');
    errorEl.classList.remove('visible');
}

// Loading Overlay
function showLoadingOverlay() {
    isLoading = true;
    const overlay = document.getElementById('loadingOverlay');
    overlay.classList.add('active');
    
    if (lenis) lenis.stop();
    document.body.style.overflow = 'hidden';
    
    initLoadingAnimation();
    startStatusRotation();
    
    gsap.to('#loadingProgressBar', {
        width: '90%',
        duration: 8,
        ease: 'power1.inOut'
    });
}

function hideLoadingOverlay() {
    isLoading = false;
    const overlay = document.getElementById('loadingOverlay');
    
    if (loadingAnimation) {
        cancelAnimationFrame(loadingAnimation);
        loadingAnimation = null;
    }
    
    gsap.to('#loadingProgressBar', { width: '100%', duration: 0.3 });
    
    gsap.to(overlay, {
        opacity: 0,
        duration: 0.5,
        onComplete: () => {
            overlay.classList.remove('active');
            overlay.style.opacity = 1;
            document.getElementById('loadingProgressBar').style.width = '0%';
            
            if (lenis) lenis.start();
            document.body.style.overflow = '';
        }
    });
}

function initLoadingAnimation() {
    const canvas = document.getElementById('loadingCanvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    
    let width = canvas.offsetWidth;
    let height = canvas.offsetHeight;
    
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    
    const nodes = [];
    const nodeCount = 40;
    const pulses = [];
    
    class Node {
        constructor() {
            this.x = Math.random() * width;
            this.y = Math.random() * height;
            this.radius = 3;
            this.vx = (Math.random() - 0.5) * 0.5;
            this.vy = (Math.random() - 0.5) * 0.5;
        }
        
        update() {
            if (!prefersReducedMotion) {
                this.x += this.vx;
                this.y += this.vy;
                
                if (this.x < 0 || this.x > width) this.vx *= -1;
                if (this.y < 0 || this.y > height) this.vy *= -1;
            }
        }
        
        draw() {
            ctx.fillStyle = 'rgba(59, 91, 219, 0.5)';
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    
    for (let i = 0; i < nodeCount; i++) {
        nodes.push(new Node());
    }
    
    let lastPulse = Date.now();
    
    function animate() {
        if (!isLoading) return;
        
        ctx.clearRect(0, 0, width, height);
        
        nodes.forEach(node => node.update());
        
        // Draw connections
        ctx.lineWidth = 1;
        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const dx = nodes[i].x - nodes[j].x;
                const dy = nodes[i].y - nodes[j].y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 150) {
                    const opacity = (1 - distance / 150) * 0.2;
                    ctx.strokeStyle = `rgba(19, 138, 123, ${opacity})`;
                    ctx.beginPath();
                    ctx.moveTo(nodes[i].x, nodes[i].y);
                    ctx.lineTo(nodes[j].x, nodes[j].y);
                    ctx.stroke();
                }
            }
        }
        
        // Create pulses
        const now = Date.now();
        if (!prefersReducedMotion && now - lastPulse > 1500 && pulses.length < 5) {
            const i = Math.floor(Math.random() * nodes.length);
            const j = Math.floor(Math.random() * nodes.length);
            
            if (i !== j) {
                const dx = nodes[i].x - nodes[j].x;
                const dy = nodes[i].y - nodes[j].y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                if (distance < 150) {
                    pulses.push({
                        from: nodes[i],
                        to: nodes[j],
                        progress: 0
                    });
                    lastPulse = now;
                }
            }
        }
        
        // Update and draw pulses
        for (let i = pulses.length - 1; i >= 0; i--) {
            const pulse = pulses[i];
            pulse.progress += 0.02;
            
            if (pulse.progress >= 1) {
                pulses.splice(i, 1);
                continue;
            }
            
            const x = pulse.from.x + (pulse.to.x - pulse.from.x) * pulse.progress;
            const y = pulse.from.y + (pulse.to.y - pulse.from.y) * pulse.progress;
            
            ctx.fillStyle = `rgba(59, 91, 219, ${(1 - pulse.progress) * 0.8})`;
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
        }
        
        nodes.forEach(node => node.draw());
        
        loadingAnimation = requestAnimationFrame(animate);
    }
    
    animate();
}

function startStatusRotation() {
    const statusEl = document.getElementById('loadingStatus');
    const messages = [
        'Connecting to the site…',
        'Fetching the page…',
        'Reading robots.txt and sitemap…',
        'Checking SEO signals…',
        'Checking AI readiness…',
        'Calculating scores…'
    ];
    
    let index = 0;
    
    const rotate = () => {
        if (!isLoading) return;
        
        gsap.to(statusEl, {
            opacity: 0,
            duration: 0.3,
            onComplete: () => {
                index = (index + 1) % messages.length;
                statusEl.textContent = messages[index];
                gsap.to(statusEl, { opacity: 1, duration: 0.3 });
            }
        });
        
        setTimeout(rotate, 1800);
    };
    
    rotate();
}

// Results
function displayResults(report) {
    const resultsSection = document.getElementById('results');
    resultsSection.classList.add('visible');
    
    // Sort checks
    const sortChecks = (checks) => {
        const order = { fail: 0, warn: 1, pass: 2 };
        return [...checks].sort((a, b) => order[a.status] - order[b.status]);
    };
    
    const seoChecks = sortChecks(report.seo);
    const geoChecks = sortChecks(report.geo);
    
    // Animate scores
    animateScore('seo', report.seoScore);
    animateScore('geo', report.geoScore);
    
    // Render grades
    document.getElementById('seoGrade').textContent = getGrade(report.seoScore);
    document.getElementById('geoGrade').textContent = getGrade(report.geoScore);
    
    gsap.to('.score-grade', { opacity: 1, duration: 0.5, delay: 1 });
    
    // Render checks
    renderChecks('seoChecks', seoChecks);
    renderChecks('geoChecks', geoChecks);
    
    // Render meta
    const metaEl = document.getElementById('resultsMeta');
    metaEl.innerHTML = '';
    
    const urlDiv = document.createElement('div');
    urlDiv.textContent = `Analyzed: ${report.finalUrl}`;
    metaEl.appendChild(urlDiv);
    
    const statsDiv = document.createElement('div');
    statsDiv.textContent = `${report.wordCount} words • Fetched in ${report.fetchMillis}ms`;
    metaEl.appendChild(statsDiv);
    
    // Update score bar
    document.getElementById('scoreBarSeo').textContent = report.seoScore;
    document.getElementById('scoreBarGeo').textContent = report.geoScore;
}

function animateScore(type, score) {
    const scoreEl = document.getElementById(`${type}Score`);
    const ringProgress = document.getElementById(`${type}RingProgress`);
    
    const circumference = 2 * Math.PI * 85;
    const offset = circumference - (score / 100) * circumference;
    
    gsap.to(scoreEl, {
        textContent: score,
        duration: 1.5,
        ease: 'power2.out',
        snap: { textContent: 1 },
        onUpdate: function() {
            scoreEl.textContent = Math.round(scoreEl.textContent);
        }
    });
    
    gsap.to(ringProgress, {
        strokeDashoffset: offset,
        duration: 1.5,
        ease: 'power2.out'
    });
}

function getGrade(score) {
    if (score >= 85) return 'Strong';
    if (score >= 65) return 'Decent';
    if (score >= 40) return 'Needs work';
    return 'Weak';
}

function renderChecks(listId, checks) {
    const list = document.getElementById(listId);
    list.innerHTML = '';
    
    checks.forEach((check, index) => {
        const item = document.createElement('div');
        item.className = 'check-item';
        
        const header = document.createElement('div');
        header.className = 'check-header';
        
        const icon = document.createElement('div');
        icon.className = `check-icon ${check.status}`;
        icon.textContent = check.status === 'pass' ? '✓' : (check.status === 'warn' ? '!' : '✕');
        icon.setAttribute('aria-hidden', 'true');
        header.appendChild(icon);
        
        const info = document.createElement('div');
        info.className = 'check-info';
        
        const titleRow = document.createElement('div');
        titleRow.className = 'check-title-row';
        
        const label = document.createElement('div');
        label.className = 'check-label';
        label.textContent = check.label;
        titleRow.appendChild(label);
        
        const points = document.createElement('div');
        points.className = 'check-points';
        points.textContent = `${check.earned}/${check.weight}`;
        titleRow.appendChild(points);
        
        info.appendChild(titleRow);
        
        if (check.detail) {
            const detail = document.createElement('div');
            detail.className = 'check-detail';
            detail.textContent = check.detail;
            info.appendChild(detail);
        }
        
        if (check.fix) {
            const fix = document.createElement('div');
            fix.className = 'check-fix';
            
            const fixText = document.createElement('div');
            fixText.className = 'check-fix-text';
            fixText.textContent = check.fix;
            fix.appendChild(fixText);
            
            info.appendChild(fix);
            
            item.addEventListener('click', () => {
                item.classList.toggle('expanded');
            });
        }
        
        header.appendChild(info);
        item.appendChild(header);
        list.appendChild(item);
        
        // Animate in
        gsap.to(item, {
            opacity: 1,
            y: 0,
            duration: 0.5,
            delay: 1.5 + index * 0.05,
            ease: 'power2.out'
        });
    });
}

function scrollToResults() {
    if (lenis) {
        lenis.scrollTo('#results', {
            offset: -100,
            duration: 1.5
        });
    } else {
        document.getElementById('results').scrollIntoView({ behavior: 'smooth' });
    }
}

// Footer
function initFooter() {
    const footerButton = document.getElementById('footerButton');
    
    footerButton.addEventListener('click', () => {
        if (lenis) {
            lenis.scrollTo('#hero', { duration: 2 });
        } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        
        setTimeout(() => {
            document.getElementById('urlInput').focus();
        }, 500);
    });
}
