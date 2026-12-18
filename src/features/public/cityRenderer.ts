import { toLocal } from '@/lib/geoProjection';
import type { FlightFrame } from './flight';
import { cityMesh } from './cityMesh';
import type { LocalCartagenaDataset } from '@/features/map/useCartagenaGeoData';

const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 color;
uniform vec4 origin;
uniform vec4 rotation;
uniform vec4 lens;
out vec3 shade;
void main() {
  vec2 xy = position.xy - origin.xy;
  float east = dot(xy, vec2(rotation.x, -rotation.y));
  float north = dot(xy, rotation.yx);
  float up = north * rotation.z + position.z * rotation.w;
  float depth = north * rotation.w - position.z * rotation.z;
  float w = 1.0 + depth * lens.z;
  gl_Position = vec4(origin.zw * w + vec2(east,up) * lens.xy, depth * lens.w, w);
  shade = color;
}`;
const fragment = `#version 300 es
precision mediump float;
in vec3 shade;
out vec4 pixel;
void main() { pixel = vec4(shade, 1.0); }`;

/** Una sola malla estática. Durante el vuelo solo cambian las constantes de cámara. */
export function makeCityRenderer(canvas: HTMLCanvasElement, data: LocalCartagenaDataset) {
  const gl = canvas.getContext('webgl2', {
    antialias: true, alpha: false, depth: true, powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL2 no disponible');
  const program = gl.createProgram();
  if (!program) throw new Error('No se pudo iniciar el vuelo');
  function attach(type: number, source: string) {
    const shader = gl!.createShader(type);
    if (!shader) throw new Error('Shader no disponible');
    gl!.shaderSource(shader, source);
    gl!.compileShader(shader);
    gl!.attachShader(program!, shader);
    gl!.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    throw new Error('No se pudo preparar el mapa 3D');
  }
  gl.useProgram(program);
  const mesh = cityMesh(data);
  const count = mesh.length / 6;
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  for (const i of [0, 1]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(.065, .30, .385, 1);
  const origin = gl.getUniformLocation(program, 'origin');
  const rotation = gl.getUniformLocation(program, 'rotation');
  const lens = gl.getUniformLocation(program, 'lens');
  let width = 1, height = 1;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2300000 / (width * height)));
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  return {
    resize,
    draw(frame: FlightFrame) {
      const { padding, center, zoom } = frame;
      const [x, y] = toLocal(center[0], center[1]);
      const scale = .327 * Math.pow(2, zoom - 14.2);
      const bearing = frame.bearing * Math.PI / 180;
      const pitch = frame.pitch * Math.PI / 180;
      gl.uniform4f(origin, x, y, (padding.left - padding.right) / width,
        (padding.bottom - padding.top) / height);
      gl.uniform4f(rotation, Math.cos(bearing), Math.sin(bearing), Math.cos(pitch), Math.sin(pitch));
      gl.uniform4f(lens, 2 * scale / width, 2 * scale / height, scale / (height * 2.2), 1 / 12000);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}
