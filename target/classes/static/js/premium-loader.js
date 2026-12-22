/**
 * Premium Loading Animation
 * High-quality particle wave system with elegant morphing
 */
(function (global) {
  'use strict';

  class PremiumLoader {
    constructor(container) {
      if (!container) return;
      this.container = container;
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;';
      this.container.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d', { alpha: true });
      
      this.particles = [];
      this.time = 0;
      this.animationId = null;
      
      this.init();
      this.animate();
    }
    
    init() {
      this.resize();
      this.createParticles();
      
      this._onResize = () => {
        this.resize();
        this.createParticles();
      };
      
      global.addEventListener('resize', this._onResize);
    }
    
    resize() {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = global.innerWidth * dpr;
      this.canvas.height = global.innerHeight * dpr;
      this.canvas.style.width = global.innerWidth + 'px';
      this.canvas.style.height = global.innerHeight + 'px';
      this.ctx.scale(dpr, dpr);
    }
    
    createParticles() {
      this.particles = [];
      const centerX = global.innerWidth / 2;
      const centerY = global.innerHeight / 2;
      
      // Create multiple rings of particles for depth
      const rings = 5;
      const particlesPerRing = 60;
      
      for (let ring = 0; ring < rings; ring++) {
        const baseRadius = 80 + ring * 50;
        const depth = ring / rings;
        
        for (let i = 0; i < particlesPerRing; i++) {
          const angle = (i / particlesPerRing) * Math.PI * 2;
          const offset = Math.random() * 20;
          
          this.particles.push({
            baseAngle: angle,
            baseRadius: baseRadius + offset,
            ring: ring,
            depth: depth,
            size: (1 - depth) * 3 + 1,
            speed: 0.3 + Math.random() * 0.2,
            phaseOffset: Math.random() * Math.PI * 2,
            centerX: centerX,
            centerY: centerY
          });
        }
      }
      
      // Add flowing ambient particles
      for (let i = 0; i < 100; i++) {
        this.particles.push({
          type: 'ambient',
          x: Math.random() * global.innerWidth,
          y: Math.random() * global.innerHeight,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          size: Math.random() * 2 + 0.5,
          opacity: Math.random() * 0.3 + 0.1
        });
      }
    }
    
    updateParticles() {
      const width = global.innerWidth;
      const height = global.innerHeight;
      const centerX = width / 2;
      const centerY = height / 2;
      
      this.particles.forEach(p => {
        if (p.type === 'ambient') {
          // Ambient particles flow
          p.x += p.vx;
          p.y += p.vy;
          
          if (p.x < 0 || p.x > width) p.vx *= -1;
          if (p.y < 0 || p.y > height) p.vy *= -1;
          
          p.x = Math.max(0, Math.min(width, p.x));
          p.y = Math.max(0, Math.min(height, p.y));
        } else {
          // Ring particles - elegant rotation and waves
          p.centerX = centerX;
          p.centerY = centerY;
        }
      });
    }
    
    drawParticles() {
      const ctx = this.ctx;
      const time = this.time * 0.001;
      
      // Draw ambient particles first
      this.particles.forEach(p => {
        if (p.type === 'ambient') {
          const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 4);
          gradient.addColorStop(0, `rgba(255, 255, 255, ${p.opacity})`);
          gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
          
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      
      // Draw ring particles with waves and connections
      const ringParticles = this.particles.filter(p => p.type !== 'ambient');
      
      // Draw connections between nearby particles
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      
      for (let i = 0; i < ringParticles.length; i++) {
        const p1 = ringParticles[i];
        const angle1 = p1.baseAngle + time * p1.speed;
        const wave1 = Math.sin(time * 2 + p1.phaseOffset) * 20;
        const radius1 = p1.baseRadius + wave1;
        
        const x1 = p1.centerX + Math.cos(angle1) * radius1;
        const y1 = p1.centerY + Math.sin(angle1) * radius1;
        
        // Connect to next few particles in ring
        for (let j = i + 1; j < Math.min(i + 3, ringParticles.length); j++) {
          const p2 = ringParticles[j];
          if (p2.ring !== p1.ring) continue;
          
          const angle2 = p2.baseAngle + time * p2.speed;
          const wave2 = Math.sin(time * 2 + p2.phaseOffset) * 20;
          const radius2 = p2.baseRadius + wave2;
          
          const x2 = p2.centerX + Math.cos(angle2) * radius2;
          const y2 = p2.centerY + Math.sin(angle2) * radius2;
          
          const dx = x2 - x1;
          const dy = y2 - y1;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          if (distance < 80) {
            const opacity = (1 - distance / 80) * 0.15;
            ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
      }
      
      // Draw the particles themselves
      ringParticles.forEach(p => {
        const angle = p.baseAngle + time * p.speed;
        const wave = Math.sin(time * 2 + p.phaseOffset) * 20;
        const radius = p.baseRadius + wave;
        
        const x = p.centerX + Math.cos(angle) * radius;
        const y = p.centerY + Math.sin(angle) * radius;
        
        // Breathing opacity
        const breathe = 0.6 + Math.sin(time * 1.5 + p.phaseOffset) * 0.4;
        const opacity = (1 - p.depth * 0.6) * breathe;
        
        // Outer glow
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, p.size * 6);
        gradient.addColorStop(0, `rgba(255, 255, 255, ${opacity * 0.8})`);
        gradient.addColorStop(0.3, `rgba(220, 220, 255, ${opacity * 0.5})`);
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(x, y, p.size * 6, 0, Math.PI * 2);
        ctx.fill();
        
        // Core particle
        ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      });
      
      // Central glow effect
      const centerX = global.innerWidth / 2;
      const centerY = global.innerHeight / 2;
      const centerGlow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 150);
      const glowPulse = 0.15 + Math.sin(time * 1.5) * 0.08;
      centerGlow.addColorStop(0, `rgba(255, 255, 255, ${glowPulse})`);
      centerGlow.addColorStop(0.5, `rgba(200, 200, 255, ${glowPulse * 0.5})`);
      centerGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      
      ctx.fillStyle = centerGlow;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 150, 0, Math.PI * 2);
      ctx.fill();
    }
    
    animate() {
      this.ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
      this.time += 16;
      
      this.updateParticles();
      this.drawParticles();
      
      this.animationId = requestAnimationFrame(() => this.animate());
    }
    
    destroy() {
      if (this.animationId) {
        cancelAnimationFrame(this.animationId);
        this.animationId = null;
      }
      global.removeEventListener('resize', this._onResize);
      if (this.canvas.parentNode) {
        this.canvas.parentNode.removeChild(this.canvas);
      }
    }
  }

  global.PremiumLoader = PremiumLoader;
})(typeof window !== 'undefined' ? window : this);
