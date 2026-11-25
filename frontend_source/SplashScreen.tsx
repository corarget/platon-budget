import { useEffect, useRef, useState } from 'react';
import BrandMark from './BrandMark';

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_uv;

void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_scene;
uniform float u_time;

in vec2 v_uv;
out vec4 outColor;

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 uv = v_uv;
  vec2 p = uv - vec2(0.5);
  float t = u_time;

  float fall = smoothstep(0.04, 0.40, t);
  vec2 dropCenter = vec2(0.0, mix(0.28, 0.0, fall));
  float expand = smoothstep(0.18, 1.02, t);
  float morph = smoothstep(0.30, 0.94, t);

  float circleDistance = length(p - dropCenter) - mix(0.012, 0.315, expand);
  float boxDistance = sdRoundBox(p, vec2(0.285), 0.078);
  float distanceToLens = mix(circleDistance, boxDistance, morph);

  float release = smoothstep(2.18, 2.82, t);
  float active = 1.0 - release;
  float coverage = 1.0 - smoothstep(-0.004, 0.004, distanceToLens);
  float edge = exp(-abs(distanceToLens) * 72.0) * active;
  vec2 normal = normalize(vec2(dFdx(distanceToLens), dFdy(distanceToLens)) + vec2(0.00001));
  vec2 bend = normal * edge * 0.032 + p * edge * 0.035;

  vec4 baseSample = texture(u_scene, uv);
  vec3 redSample = texture(u_scene, clamp(uv + bend * 1.20, vec2(0.0), vec2(1.0))).rgb;
  vec3 greenSample = texture(u_scene, clamp(uv + bend, vec2(0.0), vec2(1.0))).rgb;
  vec3 blueSample = texture(u_scene, clamp(uv + bend * 0.78, vec2(0.0), vec2(1.0))).rgb;
  vec3 refracted = vec3(redSample.r, greenSample.g, blueSample.b);

  float lens = coverage * active;
  vec3 color = mix(baseSample.rgb, refracted, lens * 0.90);
  float rim = exp(-abs(distanceToLens) * 105.0) * active;
  float specular = rim * smoothstep(0.12, 0.95, dot(normal, normalize(vec2(-0.55, 0.75))));
  color += rim * vec3(0.32, 0.22, 0.16) * 0.22;
  color += specular * vec3(0.78, 0.88, 1.0) * 0.34;
  color = mix(color, vec3(1.0, 0.97, 0.92), lens * 0.055);

  float rippleRadius = 0.035 + max(0.0, t - 0.34) * 0.29;
  float ripple = exp(-abs(length(p) - rippleRadius) * 160.0)
    * exp(-max(0.0, t - 0.34) * 2.2)
    * (1.0 - smoothstep(0.90, 1.45, t));
  color += ripple * vec3(0.62, 0.43, 0.31) * 0.16;

  float dropDistance = length(p - dropCenter) - mix(0.018, 0.003, fall);
  float drop = 1.0 - smoothstep(-0.003, 0.003, dropDistance);
  float dropFade = 1.0 - smoothstep(0.12, 0.42, t);
  color = mix(color, vec3(1.0, 0.98, 0.94), drop * dropFade * 0.72);

  float reveal = smoothstep(0.10, 0.48, t);
  float alpha = max(baseSample.a * reveal, max(lens * 0.22, rim * 0.30));
  alpha = max(alpha, drop * dropFade * 0.72);
  outColor = vec4(color, alpha);
}`;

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

function createSceneTexture() {
  const scene = document.createElement('canvas');
  scene.width = 512;
  scene.height = 512;
  const ctx = scene.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D недоступен.');

  const halo = ctx.createRadialGradient(256, 256, 24, 256, 256, 258);
  halo.addColorStop(0, 'rgba(255, 248, 238, .62)');
  halo.addColorStop(0.56, 'rgba(224, 174, 143, .20)');
  halo.addColorStop(1, 'rgba(224, 174, 143, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);

  const light = ctx.createRadialGradient(132, 116, 4, 132, 116, 240);
  light.addColorStop(0, 'rgba(255, 255, 255, .34)');
  light.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 512, 512);

  ctx.save();
  ctx.translate(256, 256);
  ctx.scale(0.68, 0.68);
  ctx.translate(-256, -256);

  ctx.fillStyle = '#23292c';
  roundedRect(ctx, 18, 18, 476, 476, 118);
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
    let gl: WebGL2RenderingContext | null = null;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let texture: WebGLTexture | null = null;

    const finish = () => {
      if (disposed || completed) return;
      completed = true;
      onDoneRef.current();
    };
    const cleanup = () => {
      disposed = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      if (gl && texture) gl.deleteTexture(texture);
      if (gl && buffer) gl.deleteBuffer(buffer);
      if (gl && program) gl.deleteProgram(program);
    };
    const useFallback = (delay: number) => {
      setFallback(true);
      timer = window.setTimeout(finish, delay);
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      useFallback(700);
      return cleanup;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      useFallback(3250);
      return cleanup;
    }

    try {
      gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
      if (!gl) throw new Error('WebGL2 недоступен.');

      canvas.width = 512;
      canvas.height = 512;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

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
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, createSceneTexture());
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const sceneUniform = gl.getUniformLocation(program, 'u_scene');
      const timeUniform = gl.getUniformLocation(program, 'u_time');
      if (sceneUniform === null || timeUniform === null) throw new Error('Не найдены параметры шейдера.');
      gl.uniform1i(sceneUniform, 0);

      const started = performance.now();
      const duration = 3.25;
      const render = (now: number) => {
        if (disposed || !gl || !program) return;
        const elapsed = (now - started) / 1000;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform1f(timeUniform, elapsed);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (elapsed >= duration) {
          finish();
          return;
        }
        frame = window.requestAnimationFrame(render);
      };
      frame = window.requestAnimationFrame(render);
    } catch {
      useFallback(3250);
    }

    return cleanup;
  }, []);

  return (
    <div className="brand-splash" data-fallback={fallback ? 'true' : 'false'} role="status" aria-label="Platon загружается">
      <div className="brand-splash__scene">
        <canvas ref={canvasRef} className="brand-splash__canvas" aria-hidden="true" />
        {fallback && <BrandMark className="brand-splash__fallback-mark" />}
      </div>
      <div className="brand-splash__wordmark">platon<span>.</span></div>
    </div>
  );
}
