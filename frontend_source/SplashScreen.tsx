import { useEffect, useRef, useState } from 'react';
import BrandMark from './BrandMark';

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform sampler2D u_scene;
uniform float u_time;
uniform float u_aspect;
in vec2 v_uv;
out vec4 outColor;
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  vec2 uv = v_uv;
  vec2 p = (uv - vec2(0.5)) * vec2(u_aspect, 1.0);
  float t = u_time;
  float fall = smoothstep(0.02, 0.40, t);
  vec2 dropCenter = vec2(0.0, mix(0.34, 0.0, fall));
  float expand = smoothstep(0.16, 1.02, t);
  float morph = smoothstep(0.50, 1.12, t);
  float circleDistance = length(p - dropCenter) - mix(0.012, 0.292, expand);
  float boxDistance = sdRoundBox(p, vec2(0.235), 0.076);
  float distanceToLens = mix(circleDistance, boxDistance, morph);
  float release = smoothstep(2.20, 2.90, t);
  float active = 1.0 - release;
  float coverage = 1.0 - smoothstep(-0.005, 0.005, distanceToLens);
  float edge = exp(-abs(distanceToLens) * 86.0) * active;
  vec2 gradient = vec2(dFdx(distanceToLens), dFdy(distanceToLens));
  vec2 normal = normalize(gradient + vec2(0.00001));
  vec2 bend = normal * edge * 0.032 + p * edge * 0.012;
  vec4 baseSample = texture(u_scene, uv);
  vec3 redSample = texture(u_scene, clamp(uv + bend * 1.24, vec2(0.0), vec2(1.0))).rgb;
  vec3 greenSample = texture(u_scene, clamp(uv + bend, vec2(0.0), vec2(1.0))).rgb;
  vec3 blueSample = texture(u_scene, clamp(uv + bend * 0.78, vec2(0.0), vec2(1.0))).rgb;
  vec3 refracted = vec3(redSample.r, greenSample.g, blueSample.b);
  float lens = coverage * active;
  vec3 color = mix(baseSample.rgb, refracted, lens * 0.96);
  float rim = exp(-abs(distanceToLens) * 124.0) * active;
  float highlight = rim * smoothstep(0.10, 0.92, dot(normal, normalize(vec2(-0.58, 0.78))));
  color += rim * vec3(0.40, 0.34, 0.29) * 0.20;
  color += highlight * vec3(0.82, 0.91, 1.0) * 0.36;
  color = mix(color, vec3(1.0, 0.98, 0.94), lens * 0.045);
  float rippleRadius = 0.035 + max(0.0, t - 0.34) * 0.27;
  float ripple = exp(-abs(length(p) - rippleRadius) * 148.0)
    * exp(-max(0.0, t - 0.34) * 2.3)
    * (1.0 - smoothstep(0.90, 1.42, t));
  color += ripple * vec3(0.72, 0.52, 0.39) * 0.15;
  float dropDistance = length(p - dropCenter) - mix(0.020, 0.003, fall);
  float drop = 1.0 - smoothstep(-0.003, 0.003, dropDistance);
  float dropFade = 1.0 - smoothstep(0.14, 0.46, t);
  color = mix(color, vec3(1.0, 0.99, 0.96), drop * dropFade * 0.76);
  outColor = vec4(color, baseSample.a);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Не удалось создать шейдер.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || 'Ошибка компиляции шейдера.';
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
  ctx.fill();
}
function createSceneTexture(width: number, height: number) {
  const scene = document.createElement('canvas');
  scene.width = width;
  scene.height = height;
  const ctx = scene.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D недоступен.');
  const canvasColor = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim() || '#e9e9eb';
  ctx.fillStyle = canvasColor;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.5, height * 0.42, 0, width * 0.5, height * 0.42, Math.max(width, height) * 0.66);
  glow.addColorStop(0, 'rgba(255,255,255,.30)');
  glow.addColorStop(0.58, 'rgba(255,255,255,.08)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const side = Math.round(Math.min(width, height) * 0.34);
  ctx.save();
  ctx.translate((width - side) / 2, (height - side) / 2);
  ctx.scale(side / 512, side / 512);
  ctx.shadowColor = 'rgba(25, 29, 31, .22)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#23292c';
  roundedRect(ctx, 18, 18, 476, 476, 118);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#f5f0e6';
  roundedRect(ctx, 116, 104, 82, 304, 30);
  roundedRect(ctx, 154, 104, 246, 188, 78);
  ctx.fillStyle = '#23292c';
  roundedRect(ctx, 228, 166, 104, 68, 27);
  roundedRect(ctx, 205, 226, 205, 84, 0);
  ctx.fillStyle = '#e08569';
  ctx.beginPath();
  ctx.arc(430, 98, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return scene;
}
function createProgram(gl: WebGL2RenderingContext) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) throw new Error('Не удалось создать WebGL-программу.');
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || 'Не удалось связать WebGL-программу.';
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

export default function SplashScreen({ onDone }: { onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onDoneRef = useRef(onDone);
  const [fallback, setFallback] = useState(false);
  onDoneRef.current = onDone;
  useEffect(() => {
    let frame = 0;
    let timer = 0;
    let disposed = false;
    let completed = false;
    let textureWidth = 0;
    let textureHeight = 0;
    let gl: WebGL2RenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;
    const finish = () => {
      if (disposed || completed) return;
      completed = true;
      window.clearTimeout(timer);
      onDoneRef.current();
    };
    const cleanup = () => {
      disposed = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      const currentCanvas = canvasRef.current;
      if (currentCanvas) currentCanvas.removeEventListener('webglcontextlost', contextLost);
      if (gl && texture) gl.deleteTexture(texture);
      if (gl && buffer) gl.deleteBuffer(buffer);
      if (gl && program) gl.deleteProgram(program);
    };
    const useFallback = (delay: number) => {
      setFallback(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(finish, delay);
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      useFallback(700);
    };
    const resize = () => {
      if (!gl || !canvasRef.current || !texture || !program) return;
      const currentCanvas = canvasRef.current;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5, 2048 / Math.max(window.innerWidth, window.innerHeight));
      const width = Math.max(1, Math.round(window.innerWidth * scale));
      const height = Math.max(1, Math.round(window.innerHeight * scale));
      if (textureWidth === width && textureHeight === height) return;
      textureWidth = width;
      textureHeight = height;
      currentCanvas.width = width;
      currentCanvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, createSceneTexture(width, height));
      const aspect = gl.getUniformLocation(program, 'u_aspect');
      if (aspect !== null) gl.uniform1f(aspect, width / height);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      useFallback(650);
      return cleanup;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      useFallback(3400);
      return cleanup;
    }
    try {
      gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 недоступен.');
      program = createProgram(gl);
      gl.useProgram(program);
      buffer = gl.createBuffer();
      if (!buffer) throw new Error('Не удалось создать WebGL-буфер.');
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, 'a_position');
      if (position < 0) throw new Error('Не найден атрибут позиции.');
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      texture = gl.createTexture();
      if (!texture) throw new Error('Не удалось создать текстуру.');
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const sceneUniform = gl.getUniformLocation(program, 'u_scene');
      const timeUniform = gl.getUniformLocation(program, 'u_time');
      const aspectUniform = gl.getUniformLocation(program, 'u_aspect');
      if (sceneUniform === null || timeUniform === null || aspectUniform === null) {
        throw new Error('Не найдены параметры шейдера.');
      }
      gl.uniform1i(sceneUniform, 0);
      resize();
      window.addEventListener('resize', resize);
      canvas.addEventListener('webglcontextlost', contextLost);
      const started = performance.now();
      const duration = 3.2;
      timer = window.setTimeout(finish, 3800);
      const render = (now: number) => {
        if (disposed || !gl || !program) return;
        const elapsed = (now - started) / 1000;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(program);
        gl.uniform1f(timeUniform, Math.min(elapsed, duration));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (elapsed >= duration) {
          finish();
          return;
        }
        frame = window.requestAnimationFrame(render);
      };
      frame = window.requestAnimationFrame(render);
    } catch {
      useFallback(3400);
    }
    return cleanup;
  }, []);
  return (
    <div className="brand-splash" data-fallback={fallback ? 'true' : 'false'} role="status" aria-label="Platon загружается">
      <canvas ref={canvasRef} className="brand-splash__canvas" aria-hidden="true" />
      {fallback && <BrandMark className="brand-splash__fallback-mark" />}
      <div className="brand-splash__wordmark">platon<span>.</span></div>
    </div>
  );
}
