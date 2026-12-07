import "./style.css";

const canvas = document.querySelector("#scene");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const playBtn = document.querySelector("#playBtn");
const input = document.querySelector("#photoInput");
const stateLabel = document.querySelector("#stateLabel");
const loader = document.querySelector("#loader");

let photo = new Image();
let particles = [];
let raf = 0;
let running = false;
let startTime = 0;
let width = 0, height = 0, dpr = 1;
let imageBounds = { x: 0, y: 0, w: 0, h: 0 };
const duration = 5600;

function resize() {
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (photo.complete && photo.naturalWidth) drawStill();
}
window.addEventListener("resize", resize);

function fitImage() {
  const scale = Math.min(width / photo.naturalWidth, height / photo.naturalHeight) * 0.88;
  const w = photo.naturalWidth * scale;
  const h = photo.naturalHeight * scale;
  imageBounds = { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

function drawStill() {
  if (!photo.complete || !photo.naturalWidth) return;
  ctx.clearRect(0, 0, width, height);
  fitImage();
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,.38)";
  ctx.shadowBlur = 34;
  ctx.drawImage(photo, imageBounds.x, imageBounds.y, imageBounds.w, imageBounds.h);
  ctx.restore();
}

function createParticles() {
  const off = document.createElement("canvas");
  const sampleW = Math.max(1, Math.round(imageBounds.w));
  const sampleH = Math.max(1, Math.round(imageBounds.h));
  off.width = sampleW;
  off.height = sampleH;
  const octx = off.getContext("2d", { willReadFrequently: true });
  octx.drawImage(photo, 0, 0, sampleW, sampleH);
  const pixels = octx.getImageData(0, 0, sampleW, sampleH).data;
  const step = Math.max(3, Math.round(Math.min(sampleW, sampleH) / 145));
  const list = [];

  for (let y = 0; y < sampleH; y += step) {
    for (let x = 0; x < sampleW; x += step) {
      const idx = (y * sampleW + x) * 4;
      const alpha = pixels[idx + 3];
      if (alpha < 30) continue;
      const jitter = (Math.random() - 0.5) * 1.4;
      list.push({
        ox: imageBounds.x + x, oy: imageBounds.y + y,
        x: imageBounds.x + x, y: imageBounds.y + y,
        tx: (Math.random() - 0.5) * width * 1.05,
        ty: (Math.random() - 0.5) * height * 1.05,
        size: Math.max(1.2, step * (0.55 + Math.random() * 0.65)),
        color: `rgba(${pixels[idx]},${pixels[idx+1]},${pixels[idx+2]},${alpha/255})`,
        delay: Math.random() * 0.42,
        spin: jitter
      });
    }
  }
  return list;
}

function ease(t) { return 1 - Math.pow(1 - t, 3); }

function animate(now) {
  if (!running) return;
  const elapsed = now - startTime;
  const progress = Math.min(1, elapsed / duration);
  ctx.clearRect(0, 0, width, height);

  // A subtle central glow gives the particles a cinematic depth.
  const glow = ctx.createRadialGradient(width * .5, height * .52, 0, width * .5, height * .52, Math.max(width, height) * .62);
  glow.addColorStop(0, "rgba(89, 89, 190, .10)");
  glow.addColorStop(1, "rgba(9, 11, 22, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const global = Math.max(0, (progress - 0.12) / 0.88);
  for (const p of particles) {
    const local = Math.max(0, Math.min(1, (global - p.delay) / (1 - p.delay)));
    const e = ease(local);
    const drift = Math.sin(elapsed * .0012 + p.ox * .018) * 13 * local;
    p.x = p.ox + (p.tx - p.ox) * e + drift;
    p.y = p.oy + (p.ty - p.oy) * e - local * 25;
    const alpha = Math.max(0, 1 - Math.pow(local, 1.35));
    const size = p.size * (1 - local * .48);
    if (alpha <= .01) continue;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, size, size);
    if (Math.random() > .988 && local < .9) {
      ctx.fillStyle = "rgba(255,226,174,.9)";
      ctx.fillRect(p.x, p.y, size * 1.7, size * 1.7);
    }
  }
  ctx.globalAlpha = 1;

  if (progress < 1) {
    requestAnimationFrame(animate);
  } else {
    running = false;
    stateLabel.textContent = "DISSOLVE COMPLETE";
    playBtn.innerHTML = '<span class="play-icon">↻</span> Replay animation';
    raf = 0;
  }
}

function play() {
  if (!photo.complete || !photo.naturalWidth) return;
  cancelAnimationFrame(raf);
  resize();
  fitImage();
  particles = createParticles();
  running = true;
  startTime = performance.now();
  stateLabel.textContent = "DISSOLVING…";
  playBtn.innerHTML = '<span class="play-icon">Ⅱ</span> Playing…';
  raf = requestAnimationFrame(animate);
}

function loadPhoto(src) {
  loader.classList.add("show");
  const next = new Image();
  next.onload = () => {
    photo = next;
    resize();
    loader.classList.remove("show");
    stateLabel.textContent = "READY TO DISSOLVE";
    playBtn.innerHTML = '<span class="play-icon">▶</span> Play dissolve';
    running = false;
    cancelAnimationFrame(raf);
  };
  next.onerror = () => {
    loader.classList.remove("show");
    stateLabel.textContent = "COULD NOT LOAD PHOTO";
  };
  next.src = src;
}

playBtn.addEventListener("click", play);
input.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) return;
  loadPhoto(URL.createObjectURL(file));
});

photo.onload = () => {
  resize();
  drawStill();
};
photo.src = "/photo.jpg";
