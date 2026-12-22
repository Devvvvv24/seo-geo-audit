/**
 * LoadingAnimation — Progressive Particle Connection Animation
 * Shows particles gradually discovering and connecting to each other
 */
(function (global) {
  'use strict';

  class LoadingAnimation {
    constructor(container) {
      if (!container) return;
      this.container = container;
      this.canvas = document.createElement('canvas');
      this.canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;';
      this.container.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d', { alpha: true });
      
      this.particles = [];
      this.connections = []; // Track active connections
      this.animationId = null;
      this.time = 0;
      this.connectionProgress = 0; // Progress of connection discovery
      
      this.init();
      this.setupEventListeners();
      this.animate();
    }
    
    init() {
      this.resize();
      this.createParticles();
    }
    
    createParticles() {
      this.particles = [];
      this.connections = [];
      this.connectionProgress = 0;
      const particleCount = 100;
      
      for (let i = 0; i < particleCount; i++) {
        this.particles.push({
          x: Math.random() * global.innerWidth,
          y: Math.random() * global.innerHeight,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2,
          radius: Math.random() * 2.5 + 1.5,
          opacity: Math.random() * 0.5 + 0.5,
          connectedTo: [] // Track which particles this one is connected to
        });
      }
    }
    
    setupEventListeners() {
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
    
    updateParticles() {
      const width = global.innerWidth;
      const height = global.innerHeight;
      
      this.particles.forEach(particle => {
        // Update position
        particle.x += particle.vx;
        particle.y += particle.vy;
        
        // Bounce off edges
        if (particle.x < 0 || particle.x > width) {
          particle.vx *= -1;
          particle.x = Math.max(0, Math.min(width, particle.x));
        }
        if (particle.y < 0 || particle.y > height) {
          particle.vy *= -1;
          particle.y = Math.max(0, Math.min(height, particle.y));
        }
        
        // Pulsing opacity
        particle.opacity = 0.4 + Math.sin(this.time * 0.003 + particle.x * 0.01) * 0.4;
      });
    }
    
    updateConnections() {
      const maxDistance = 180;
      const discoverySpeed = 0.015; // How fast connections form
      
      // Gradually increase connection discovery over time
      this.connectionProgress += discoverySpeed;
      
      // Reset old connections periodically to show re-discovery
      if (this.time % 500 === 0) {
        this.connections = [];
        this.particles.forEach(p => p.connectedTo = []);
      }
      
      // Check for new potential connections
      for (let i = 0; i < this.particles.length; i++) {
        const p1 = this.particles[i];
        
        for (let j = i + 1; j < this.particles.length; j++) {
          const p2 = this.particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          if (distance < maxDistance) {
            const connectionId = `${i}-${j}`;
            const existingConnection = this.connections.find(c => c.id === connectionId);
            
            if (!existingConnection) {
              // New connection discovered! Add with 0 progress
              this.connections.push({
                id: connectionId,
                p1Index: i,
                p2Index: j,
                progress: 0,
                targetProgress: 1,
                distance: distance,
                maxDistance: maxDistance
              });
            }
          } else {
            // If particles move apart, fade out connection
            const connectionId = `${i}-${j}`;
            const existingConnection = this.connections.find(c => c.id === connectionId);
            if (existingConnection) {
              existingConnection.targetProgress = 0;
            }
          }
        }
      }
      
      // Update connection progress (animate the line drawing)
      this.connections = this.connections.filter(conn => {
        // Gradually increase or decrease progress
        if (conn.progress < conn.targetProgress) {
          conn.progress = Math.min(conn.progress + 0.08, conn.targetProgress);
        } else if (conn.progress > conn.targetProgress) {
          conn.progress = Math.max(conn.progress - 0.05, conn.targetProgress);
        }
        
        // Remove connection if fully faded
        return conn.progress > 0.01;
      });
    }
    
    drawConnections() {
      const ctx = this.ctx;
      
      this.connections.forEach(conn => {
        const p1 = this.particles[conn.p1Index];
        const p2 = this.particles[conn.p2Index];
        
        // Calculate current endpoint based on progress
        const currentX = p1.x + (p2.x - p1.x) * conn.progress;
        const currentY = p1.y + (p2.y - p1.y) * conn.progress;
        
        // Opacity based on distance and progress
        const baseOpacity = (1 - conn.distance / conn.maxDistance) * 0.5;
        const opacity = baseOpacity * conn.progress;
        
        // Draw the growing/shrinking line
        ctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(currentX, currentY);
        ctx.stroke();
        
        // Add glow effect to the growing edge
        if (conn.progress < 1 && conn.progress > 0.1) {
          const gradient = ctx.createRadialGradient(
            currentX, currentY, 0,
            currentX, currentY, 15
          );
          gradient.addColorStop(0, `rgba(255, 255, 255, ${conn.progress * 0.8})`);
          gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
          
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(currentX, currentY, 15, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    }
    
    drawParticles() {
      const ctx = this.ctx;
      
      this.particles.forEach(particle => {
        // Particle glow
        const gradient = ctx.createRadialGradient(
          particle.x, particle.y, 0,
          particle.x, particle.y, particle.radius * 5
        );
        gradient.addColorStop(0, `rgba(255, 255, 255, ${particle.opacity})`);
        gradient.addColorStop(0.4, `rgba(220, 220, 255, ${particle.opacity * 0.6})`);
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius * 5, 0, Math.PI * 2);
        ctx.fill();
        
        // Particle core
        ctx.fillStyle = `rgba(255, 255, 255, ${particle.opacity})`;
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    
    animate() {
      this.ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
      this.time++;
      
      this.updateParticles();
      this.updateConnections();
      this.drawConnections();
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

  global.LoadingAnimation = LoadingAnimation;
})(typeof window !== 'undefined' ? window : this);
