// ============================================
// ANTIGRAVITY — Three.js Interactive Particle System
// ============================================

import * as THREE from 'three';

// --- Configuration ---
const CONFIG = {
  particleCount: 3000,
  fieldSize: 50,
  baseParticleSize: 3.5,
  cursorRadius: 8,
  cursorForce: 0.15,
  attractForce: 0.08,
  dampening: 0.96,
  returnForce: 0.005,
  colorBase: new THREE.Color(0x6c5ce7),
  colorFast: new THREE.Color(0xfd79a8),
  colorSlow: new THREE.Color(0xa55eea),
  depthLayers: 5,
  parallaxStrength: 0.02,
};

// --- State ---
const mouse = new THREE.Vector2(9999, 9999);
const mouseNDC = new THREE.Vector2(0, 0);
let isAttracting = false;
let scrollY = 0;

// --- Three.js Setup ---
const canvas = document.getElementById('antigravity-canvas');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.z = 30;

// --- Particle Geometry ---
const positions = new Float32Array(CONFIG.particleCount * 3);
const homePositions = new Float32Array(CONFIG.particleCount * 3);
const velocities = new Float32Array(CONFIG.particleCount * 3);
const colors = new Float32Array(CONFIG.particleCount * 3);
const sizes = new Float32Array(CONFIG.particleCount);
const depths = new Float32Array(CONFIG.particleCount);

for (let i = 0; i < CONFIG.particleCount; i++) {
  const i3 = i * 3;

  // Distribute particles in a layered 3D field
  const layer = i % CONFIG.depthLayers;
  const depthFactor = layer / CONFIG.depthLayers;

  const x = (Math.random() - 0.5) * CONFIG.fieldSize * (1 + depthFactor * 0.5);
  const y = (Math.random() - 0.5) * CONFIG.fieldSize * (1 + depthFactor * 0.5);
  const z = -depthFactor * 20;

  positions[i3] = x;
  positions[i3 + 1] = y;
  positions[i3 + 2] = z;

  homePositions[i3] = x;
  homePositions[i3 + 1] = y;
  homePositions[i3 + 2] = z;

  velocities[i3] = 0;
  velocities[i3 + 1] = 0;
  velocities[i3 + 2] = 0;

  // Assign depth for parallax
  depths[i] = depthFactor;

  // Blend between base colors
  const t = Math.random();
  const color = new THREE.Color().lerpColors(CONFIG.colorBase, CONFIG.colorSlow, t);
  colors[i3] = color.r;
  colors[i3 + 1] = color.g;
  colors[i3 + 2] = color.b;

  // Deeper particles are smaller
  sizes[i] = CONFIG.baseParticleSize * (1 - depthFactor * 0.6) * (0.5 + Math.random() * 0.5);
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

// --- Shader Material ---
const vertexShader = `
  attribute float size;
  attribute vec3 color;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    
    // Size attenuation
    gl_PointSize = size * (300.0 / -mvPosition.z);
    gl_PointSize = max(gl_PointSize, 1.0);
    
    // Alpha based on depth
    float depth = smoothstep(-25.0, 0.0, position.z);
    vAlpha = 0.3 + depth * 0.7;
    
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Circular soft particle
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;
    
    float alpha = smoothstep(0.5, 0.1, dist) * vAlpha;
    
    // Glow effect
    float glow = exp(-dist * 4.0) * 0.5;
    vec3 finalColor = vColor + glow;
    
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(geometry, material);
scene.add(particles);

// --- Raycaster for cursor world position ---
const raycaster = new THREE.Raycaster();
const cursorPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const cursorWorld = new THREE.Vector3();

function updateCursorWorld() {
  raycaster.setFromCamera(mouseNDC, camera);
  raycaster.ray.intersectPlane(cursorPlane, cursorWorld);
}

// --- Animation Loop ---
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  const time = clock.getElapsedTime();

  updateCursorWorld();

  const posAttr = geometry.attributes.position;
  const colAttr = geometry.attributes.color;
  const pos = posAttr.array;
  const cols = colAttr.array;

  for (let i = 0; i < CONFIG.particleCount; i++) {
    const i3 = i * 3;

    // Current position
    let px = pos[i3];
    let py = pos[i3 + 1];
    let pz = pos[i3 + 2];

    // Home position
    const hx = homePositions[i3];
    const hy = homePositions[i3 + 1];
    const hz = homePositions[i3 + 2];

    // Parallax offset based on mouse
    const parallaxX = mouseNDC.x * CONFIG.parallaxStrength * depths[i] * 5;
    const parallaxY = mouseNDC.y * CONFIG.parallaxStrength * depths[i] * 5;

    // Distance to cursor (on z=0 plane)
    const depthScale = 1 / (1 + depths[i] * 2);
    const dx = px - cursorWorld.x;
    const dy = py - cursorWorld.y;
    const distSq = dx * dx + dy * dy;
    const dist = Math.sqrt(distSq);

    // Cursor interaction force
    if (dist < CONFIG.cursorRadius && dist > 0.01) {
      const force = (1 - dist / CONFIG.cursorRadius);
      const normX = dx / dist;
      const normY = dy / dist;

      if (isAttracting) {
        // Attract with swirl
        const angle = Math.atan2(dy, dx) + Math.PI * 0.3;
        velocities[i3] += (-Math.cos(angle) * CONFIG.attractForce * force) * depthScale;
        velocities[i3 + 1] += (-Math.sin(angle) * CONFIG.attractForce * force) * depthScale;
      } else {
        // Repel
        velocities[i3] += normX * CONFIG.cursorForce * force * force * depthScale;
        velocities[i3 + 1] += normY * CONFIG.cursorForce * force * force * depthScale;
      }
    }

    // Return to home force (spring)
    velocities[i3] += (hx + parallaxX - px) * CONFIG.returnForce;
    velocities[i3 + 1] += (hy + parallaxY - py) * CONFIG.returnForce;
    velocities[i3 + 2] += (hz - pz) * CONFIG.returnForce;

    // Slight organic drift
    velocities[i3] += Math.sin(time * 0.5 + i * 0.01) * 0.001;
    velocities[i3 + 1] += Math.cos(time * 0.3 + i * 0.02) * 0.001;

    // Apply dampening
    velocities[i3] *= CONFIG.dampening;
    velocities[i3 + 1] *= CONFIG.dampening;
    velocities[i3 + 2] *= CONFIG.dampening;

    // Update position
    pos[i3] += velocities[i3];
    pos[i3 + 1] += velocities[i3 + 1];
    pos[i3 + 2] += velocities[i3 + 2];

    // Color shift based on velocity
    const speed = Math.sqrt(
      velocities[i3] * velocities[i3] +
      velocities[i3 + 1] * velocities[i3 + 1]
    );
    const speedFactor = Math.min(speed * 15, 1);

    const baseColor = new THREE.Color().lerpColors(CONFIG.colorBase, CONFIG.colorSlow, depths[i]);
    const fastColor = CONFIG.colorFast;
    const finalColor = new THREE.Color().lerpColors(baseColor, fastColor, speedFactor);

    cols[i3] = finalColor.r + speedFactor * 0.3;
    cols[i3 + 1] = finalColor.g;
    cols[i3 + 2] = finalColor.b;
  }

  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;

  // Gentle camera sway
  camera.position.x += (mouseNDC.x * 1.5 - camera.position.x) * 0.02;
  camera.position.y += (mouseNDC.y * 1.0 - camera.position.y) * 0.02;
  camera.lookAt(0, 0, -5);

  renderer.render(scene, camera);
}

animate();

// --- Event Listeners ---

// Mouse move
window.addEventListener('mousemove', (e) => {
  mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  mouse.set(e.clientX, e.clientY);

  // Update cursor glow
  const glow = document.querySelector('.cursor-glow');
  if (glow) {
    glow.style.left = e.clientX + 'px';
    glow.style.top = e.clientY + 'px';
  }
});

// Touch support
window.addEventListener('touchmove', (e) => {
  const touch = e.touches[0];
  mouseNDC.x = (touch.clientX / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(touch.clientY / window.innerHeight) * 2 + 1;
}, { passive: true });

// Click: toggle attract mode
window.addEventListener('mousedown', () => { isAttracting = true; });
window.addEventListener('mouseup', () => { isAttracting = false; });
window.addEventListener('touchstart', () => { isAttracting = true; }, { passive: true });
window.addEventListener('touchend', () => { isAttracting = false; });

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Scroll Interactions ---
window.addEventListener('scroll', () => {
  scrollY = window.scrollY;

  // Navbar scroll state
  const navbar = document.getElementById('navbar');
  if (navbar) {
    navbar.classList.toggle('scrolled', scrollY > 50);
  }

  // Active nav link
  const sections = document.querySelectorAll('.section');
  const navLinks = document.querySelectorAll('.nav-link');
  let current = '';
  sections.forEach((section) => {
    const top = section.offsetTop - 200;
    if (scrollY >= top) {
      current = section.getAttribute('id');
    }
  });
  navLinks.forEach((link) => {
    link.classList.toggle('active', link.dataset.section === current);
  });

  // Hide scroll indicator
  const scrollInd = document.getElementById('scroll-indicator');
  if (scrollInd) {
    scrollInd.style.opacity = scrollY > 100 ? '0' : '1';
  }
});

// --- Intersection Observer for scroll reveal ---
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, {
  threshold: 0.15,
  rootMargin: '0px 0px -50px 0px',
});

document.querySelectorAll('.section-header, .about-card, .feature-item, .contact-content').forEach((el) => {
  revealObserver.observe(el);
});

// --- Cursor Glow Element ---
const cursorGlow = document.createElement('div');
cursorGlow.classList.add('cursor-glow');
document.body.appendChild(cursorGlow);

// --- Particle Count Counter Animation ---
const particleCountEl = document.getElementById('particle-count');
if (particleCountEl) {
  const target = CONFIG.particleCount;
  const duration = 2000;
  const start = performance.now();

  function countUp(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out
    const eased = 1 - Math.pow(1 - progress, 3);
    particleCountEl.textContent = Math.floor(target * eased).toLocaleString();
    if (progress < 1) requestAnimationFrame(countUp);
  }

  // Delay to match hero animation
  setTimeout(() => requestAnimationFrame(countUp), 800);
}

// --- Smooth scroll for nav links ---
document.querySelectorAll('.nav-link, .btn').forEach((link) => {
  link.addEventListener('click', (e) => {
    const href = link.getAttribute('href');
    if (href && href.startsWith('#')) {
      e.preventDefault();
      const target = document.querySelector(href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  });
});

// --- Button Actions ---
document.getElementById('btn-explore')?.addEventListener('click', () => {
  document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('btn-learn')?.addEventListener('click', () => {
  document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('nav-cta')?.addEventListener('click', () => {
  // Explosion effect
  for (let i = 0; i < CONFIG.particleCount; i++) {
    const i3 = i * 3;
    velocities[i3] += (Math.random() - 0.5) * 0.8;
    velocities[i3 + 1] += (Math.random() - 0.5) * 0.8;
  }
});

console.log(`✨ Antigravity loaded — ${CONFIG.particleCount} particles active`);
