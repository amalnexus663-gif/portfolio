// ============ CONFIG — edit your links here ============
const LINKS = {
  resume: "#", // e.g. a Google Drive link to your resume PDF
};

document.getElementById("year").textContent = new Date().getFullYear();
document.getElementById("resume-link").href = LINKS.resume;

// ============ Header state + mobile menu ============
const header = document.querySelector(".header");
const nav = document.getElementById("nav");
const burger = document.getElementById("burger");

const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

burger.addEventListener("click", () => {
  const open = !nav.classList.contains("open");
  nav.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", String(open));
  document.body.style.overflow = open ? "hidden" : "";
});
nav.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    nav.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  })
);

// ============ Hero word-by-word reveal ============
document.querySelectorAll("[data-split]").forEach((el) => {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
          const s = document.createElement("span");
          s.className = "w";
          s.style.setProperty("--i", i++);
          s.textContent = part;
          frag.appendChild(s);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== "BR") {
        walk(child);
      }
    });
  };
  walk(el);
});

// ============ Scroll reveal ============
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }),
  { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

// ============ Smoke shader background (WebGL) ============
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec2 uMouse;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), u.x),
             mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++){ v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTime * 0.06 + uSeed;
  uv += (uMouse - 0.5) * 0.08;

  vec2 q = vec2(fbm(uv * 1.1 + vec2(0.0, t)), fbm(uv * 1.1 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(uv * 1.3 + 2.2 * q + vec2(1.7, 9.2) + t * 0.7),
                fbm(uv * 1.3 + 2.2 * q + vec2(8.3, 2.8) - t * 0.5));
  float f = fbm(uv * 1.2 + 2.4 * r);

  // silky ribbon that flows diagonally through the frame
  float wave = uv.y - 0.35 * sin(uv.x * 1.6 + t * 3.0 + r.x * 2.5) - (r.y - 0.5) * 0.9;
  float ribbon = exp(-pow(wave * 3.2, 2.0));
  float edge = exp(-pow(wave * 9.0, 2.0)) * 0.6;

  float c = pow(f, 3.0) * 1.2 + ribbon * (0.12 + f * 1.1) + edge * f * 0.5;
  c *= smoothstep(1.35, 0.15, length(uv * vec2(0.8, 1.0)));
  c = clamp(c, 0.0, 1.0);
  c = pow(c, 1.1);
  // subtle film grain
  c += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.035;
  gl_FragColor = vec4(vec3(c), 1.0);
}`;

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
window.addEventListener("pointermove", (e) => {
  mouse.tx = e.clientX / innerWidth;
  mouse.ty = 1 - e.clientY / innerHeight;
}, { passive: true });

function createSmoke(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) { canvas.style.background = "radial-gradient(ellipse at 50% 60%, #333, #000 70%)"; return; }

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(prog, "uRes");
  const uTime = gl.getUniformLocation(prog, "uTime");
  const uSeed = gl.getUniformLocation(prog, "uSeed");
  const uMouse = gl.getUniformLocation(prog, "uMouse");
  gl.uniform1f(uSeed, parseFloat(canvas.dataset.seed || "0"));

  // render at reduced resolution — smoke is soft, so this is invisible and much cheaper
  const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.6;
  const resize = () => {
    const w = Math.max(1, Math.floor(canvas.clientWidth * scale));
    const h = Math.max(1, Math.floor(canvas.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
    }
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  const start = performance.now();
  const frame = (now) => {
    if (visible) {
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      gl.uniform1f(uTime, reduceMotion ? 12.0 : (now - start) / 1000 + 12.0);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!reduceMotion) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

document.querySelectorAll("[data-smoke]").forEach(createSmoke);
