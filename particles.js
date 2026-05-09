import * as THREE from 'three';

const THEMES = {
  dark:  { base: new THREE.Color(0x1E3A8A), fast: new THREE.Color(0xD4AF37), slow: new THREE.Color(0x001B2A) },
  light: { base: new THREE.Color(0xE0E0E0), fast: new THREE.Color(0xC9A84C), slow: new THREE.Color(0xFFFFFF) },
};
function getTheme(){ return document.documentElement.getAttribute('data-theme')||'dark'; }
let currentPalette = THEMES[getTheme()];

const CONFIG = {
  particleCount: 1500, fieldSize: 50, baseSize: 1.8,
  cursorRadius: 8, cursorForce: 0.15, attractForce: 0.08,
  dampening: 0.96, returnForce: 0.005, depthLayers: 5, parallax: 0.02,
};

const mouseNDC = new THREE.Vector2(0, 0);
let isAttracting = false;

const canvas = document.getElementById('particle-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.z = 30;

const N = CONFIG.particleCount;
const pos = new Float32Array(N * 3);
const home = new Float32Array(N * 3);
const vel = new Float32Array(N * 3);
const cols = new Float32Array(N * 3);
const sizes = new Float32Array(N);
const depths = new Float32Array(N);

for (let i = 0; i < N; i++) {
  const i3 = i * 3, layer = i % CONFIG.depthLayers, d = layer / CONFIG.depthLayers;
  const x = (Math.random() - 0.5) * CONFIG.fieldSize * (1 + d * 0.5);
  const y = (Math.random() - 0.5) * CONFIG.fieldSize * (1 + d * 0.5);
  const z = -d * 20;
  pos[i3] = home[i3] = x; pos[i3+1] = home[i3+1] = y; pos[i3+2] = home[i3+2] = z;
  vel[i3] = vel[i3+1] = vel[i3+2] = 0;
  depths[i] = d;
  const c = new THREE.Color().lerpColors(currentPalette.base, currentPalette.slow, Math.random());
  cols[i3] = c.r; cols[i3+1] = c.g; cols[i3+2] = c.b;
  sizes[i] = CONFIG.baseSize * (1 - d * 0.6) * (0.5 + Math.random() * 0.5);
}

const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

const mat = new THREE.ShaderMaterial({
  vertexShader: `
    attribute float size; attribute vec3 color;
    varying vec3 vColor; varying float vAlpha;
    void main(){
      vColor=color;
      vec4 mv=modelViewMatrix*vec4(position,1.0);
      gl_PointSize=max(size*(300.0/-mv.z),1.0);
      vAlpha=0.3+smoothstep(-25.0,0.0,position.z)*0.7;
      gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: `
    varying vec3 vColor; varying float vAlpha;
    void main(){
      float d=length(gl_PointCoord-vec2(0.5));
      if(d>0.5)discard;
      float a=smoothstep(0.5,0.15,d)*vAlpha;
      gl_FragColor=vec4(vColor,a);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

scene.add(new THREE.Points(geo, mat));

const raycaster = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0,0,1), 0);
const cw = new THREE.Vector3();
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const time = clock.getElapsedTime();
  raycaster.setFromCamera(mouseNDC, camera);
  raycaster.ray.intersectPlane(plane, cw);

  const p = geo.attributes.position.array, c = geo.attributes.color.array;
  for (let i = 0; i < N; i++) {
    const i3 = i*3, ds = 1/(1+depths[i]*2);
    const dx = p[i3]-cw.x, dy = p[i3+1]-cw.y;
    const dist = Math.sqrt(dx*dx+dy*dy);
    if (dist < CONFIG.cursorRadius && dist > 0.01) {
      const f = 1 - dist/CONFIG.cursorRadius;
      if (isAttracting) {
        const a = Math.atan2(dy,dx)+Math.PI*0.3;
        vel[i3] += -Math.cos(a)*CONFIG.attractForce*f*ds;
        vel[i3+1] += -Math.sin(a)*CONFIG.attractForce*f*ds;
      } else {
        vel[i3] += dx/dist*CONFIG.cursorForce*f*f*ds;
        vel[i3+1] += dy/dist*CONFIG.cursorForce*f*f*ds;
      }
    }
    const px = mouseNDC.x*CONFIG.parallax*depths[i]*5;
    const py = mouseNDC.y*CONFIG.parallax*depths[i]*5;
    vel[i3] += (home[i3]+px-p[i3])*CONFIG.returnForce;
    vel[i3+1] += (home[i3+1]+py-p[i3+1])*CONFIG.returnForce;
    vel[i3+2] += (home[i3+2]-p[i3+2])*CONFIG.returnForce;
    vel[i3] += Math.sin(time*0.5+i*0.01)*0.001;
    vel[i3+1] += Math.cos(time*0.3+i*0.02)*0.001;
    vel[i3] *= CONFIG.dampening; vel[i3+1] *= CONFIG.dampening; vel[i3+2] *= CONFIG.dampening;
    p[i3] += vel[i3]; p[i3+1] += vel[i3+1]; p[i3+2] += vel[i3+2];

    const spd = Math.min(Math.sqrt(vel[i3]*vel[i3]+vel[i3+1]*vel[i3+1])*15, 1);
    const bc = new THREE.Color().lerpColors(currentPalette.base, currentPalette.slow, depths[i]);
    const fc = new THREE.Color().lerpColors(bc, currentPalette.fast, spd);
    c[i3] = fc.r+spd*0.3; c[i3+1] = fc.g; c[i3+2] = fc.b;
  }
  geo.attributes.position.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
  camera.position.x += (mouseNDC.x*1.5-camera.position.x)*0.02;
  camera.position.y += (mouseNDC.y*1.0-camera.position.y)*0.02;
  camera.lookAt(0,0,-5);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('mousemove', e => {
  mouseNDC.x = (e.clientX/window.innerWidth)*2-1;
  mouseNDC.y = -(e.clientY/window.innerHeight)*2+1;
  const g = document.getElementById('cursor-glow');
  if(g){g.style.left=e.clientX+'px';g.style.top=e.clientY+'px'}
});
window.addEventListener('touchmove', e => {
  const t=e.touches[0];
  mouseNDC.x=(t.clientX/window.innerWidth)*2-1;
  mouseNDC.y=-(t.clientY/window.innerHeight)*2+1;
}, {passive:true});
window.addEventListener('mousedown', ()=>{isAttracting=true});
window.addEventListener('mouseup', ()=>{isAttracting=false});
window.addEventListener('touchstart', ()=>{isAttracting=true},{passive:true});
window.addEventListener('touchend', ()=>{isAttracting=false});
window.addEventListener('resize', ()=>{
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
});

// Theme observer
new MutationObserver(()=>{ currentPalette = THEMES[getTheme()]; }).observe(document.documentElement, {attributes:true,attributeFilter:['data-theme']});

// Expose burst function
window.particleBurst = function() {
  for(let i=0;i<N;i++){const i3=i*3;vel[i3]+=(Math.random()-.5)*.6;vel[i3+1]+=(Math.random()-.5)*.6}
};
