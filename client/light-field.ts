import { pointerWake } from "./pointer";
import { glowBounds } from "./geometry";
import type { ReactionFrame } from "./response";
import { fluidGrid } from "./fluid";
import { composerFragment, composerPadding } from "./composer-field";
import type { ComposerAppearance } from "./appearance";
// Positions are in CSS pixels so the dot pitch stays constant across window sizes and DPR.
const vertex = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const fieldHeader = `#version 300 es
precision highp float;
uniform vec2 resolution, extent, cursor;
uniform float phase, panoramic, baseline, reach;
uniform vec3 audio, reaction, lows, highs;
uniform vec3 pointerTail;

// Project the fragment onto the last short stroke. Only nearby pixels react.
float pointerWeight(vec2 p){
  if(pointerTail.z<=0.)return 0.;
  vec2 path=pointerTail.xy-cursor;
  float along=clamp(dot(p-cursor,path)/max(1.,dot(path,path)),0.,1.);
  vec2 delta=p-cursor-path*along;
  return pointerTail.z*(1.-.68*along)*(1.-smoothstep(0.,108.,length(delta)));
}
uniform float ringAge;
uniform vec3 teal, violet, rose;
out vec4 pixel;

// Warp only material coordinates. Keep the edge, opacity mask and card still.
float rippleAt(float u){
  float r=abs(u-.5)*2.-ringAge*1.65;
  return reaction.y*exp(-r*r*19.)*cos(r*19.);
}
vec2 currentAt(vec2 p){
  float x=p.x/extent.x;
  vec2 drift=vec2(54.*sin(9.*x+phase*.72+p.y*.026),18.*sin(x*12.-phase*.63));
  return drift*reaction.x+vec2(0.,24.*rippleAt(x));
}
vec3 tintMusic(vec3 rgb,float x){
  float w=.5+.5*sin(x*8.+phase*.4+reaction.z*5.);
  vec3 tint=mix(mix(teal,violet,min(1.,w*2.)),rose,smoothstep(.5,1.,w));
  return mix(rgb,clamp(tint,0.,1.),min(.86,reaction.z))*(1.+.42*rippleAt(x));
}
float hash(vec2 p) {
  vec3 h = fract(p.xyx * vec3(.11369,.13787,.09987));
  h += dot(h, h.yzx + 19.19);
  return fract((h.x+h.z)*h.y);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}
float cloud(vec2 p) {
  return .57*noise(p)+.29*noise(p*2.31+vec2(8,3))+.14*noise(p*4.73+vec2(5,11));
}
`;

const fireflyFragment =
  fieldHeader +
  `
void main() {
  vec2 uv=gl_FragCoord.xy/resolution;
  vec2 p=vec2(uv.x,1.0-uv.y)*extent;
  float rise=baseline-p.y;
  if(rise<=0.||rise>=reach){pixel=vec4(0.);return;}
  vec2 driftXY=currentAt(vec2(p.x,-rise));
  float lightY=96.*(1.-rise/max(1.,reach))+driftXY.y;
  float t=phase, u=uv.x+driftXY.x/extent.x;
  vec2 field=vec2(u*3.8, lightY*.011);
  float drift=cloud(field+vec2(-t*.14,t*.064));
  float fold=cloud(field*1.7+vec2(drift*1.8,t*.11));
  float horizon=100.0 + 18.0*sin(u*7.8+t*.52)+27.0*(fold-.5);
  float d=(lightY-horizon)/(37.0+24.0*drift);
  float mist=exp(-d*d*.64)*(.38+.62*drift);
  float band=exp(-abs(d)*1.9)*(.40+.60*fold);
  float lane=u+.115*sin(t*.55+u*4.0)+.20*(drift-.5);
  vec3 hue=mix(teal,violet,smoothstep(.16,.59,lane));
  hue=mix(hue,rose,smoothstep(.52,.94,lane));
  float pitch=5.0;
  vec2 cell=(floor(p/pitch)+.5)*pitch;
  float islands=cloud(cell*vec2(.010,.019)+vec2(-t*.075,1.4));
  float swell=.5+.5*cos(length((cell-vec2(extent.x*.29,104.0))*vec2(.72,1.0))*.079-t*2.8);
  float pool=smoothstep(.38,.67,islands)*(.22+.78*swell*swell);
  float proximity=pointerWeight(cell);
  float wake=proximity*(.5+.5*cos(length(cell-cursor)*.16-t*4.6));
  float weight=clamp(pool+.62*wake,0.,1.);
  float radius=.40+.94*weight;
  float dotShape=1.0-smoothstep(radius-.40,radius+.40,length(p-cell));
  float flecks=dotShape*weight*exp(-d*d*.82);
  float fade=smoothstep(0.,.38,1.-rise/max(1.,reach))*smoothstep(0.,max(1.,min(12.,reach*.2)),rise);
  if (panoramic < .5) fade*=smoothstep(0.,95.,p.x)*smoothstep(0.,95.,extent.x-p.x);
  float alpha=fade*clamp(.58*mist+.14*band+.78*flecks,0.,.96);
  vec3 color=mix(hue,hue*.58+vec3(.42),clamp(flecks*.9+band*.09,0.,.8));
  color=tintMusic(color,u);
  pixel=vec4(color*alpha,alpha)*(1.+audio.x*.35+audio.z*.45);
}`;

// Only the WebGL operations used by the plugin. Shader/program handles are opaque.
export interface GL {
  TEXTURE_2D: number;
  TEXTURE_MIN_FILTER: number;
  TEXTURE_MAG_FILTER: number;
  LINEAR: number;
  LINEAR_MIPMAP_LINEAR: number;
  RGBA: number;
  UNSIGNED_BYTE: number;
  createTexture(): object | null;
  deleteTexture(texture: object): void;
  bindTexture(target: number, texture: object): void;
  texParameteri(target: number, parameter: number, value: number): void;
  texImage2D(
    target: number,
    level: number,
    internalFormat: number,
    format: number,
    type: number,
    source: object,
  ): void;
  texImage2D(
    target: number,
    level: number,
    internalFormat: number,
    width: number,
    height: number,
    border: number,
    format: number,
    type: number,
    pixels: Uint8Array,
  ): void;
  generateMipmap(target: number): void;
  VERTEX_SHADER: number;
  FRAGMENT_SHADER: number;
  LINK_STATUS: number;
  TRIANGLES: number;
  createShader(type: number): object | null;
  shaderSource(shader: object, source: string): void;
  compileShader(shader: object): void;
  deleteShader(shader: object | null): void;
  createProgram(): object | null;
  attachShader(program: object, shader: object): void;
  linkProgram(program: object): void;
  getProgramParameter(program: object, param: number): boolean;
  useProgram(program: object | null): void;
  deleteProgram(program: object | null): void;
  getUniformLocation(program: object, name: string): object | null;
  uniform3fv(location: object | null, values: Float32Array): void;
  uniform1i(location: object | null, x: number): void;
  uniform1f(location: object | null, x: number): void;
  uniform2f(location: object | null, x: number, y: number): void;
  uniform3f(location: object | null, x: number, y: number, z: number): void;
  viewport(x: number, y: number, w: number, h: number): void;
  drawArrays(mode: number, start: number, count: number): void;
  getExtension(name: "WEBGL_lose_context"): { loseContext(): void } | null;
}

export function createFieldProgram(gl: GL, fragment: string) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

export function createLightField(
  gl: GL,
  colors: readonly string[],
  values: ComposerAppearance,
  panoramic: boolean,
) {
  const fragment =
    values.effect === "firefly" ? fireflyFragment : composerFragment(fieldHeader, values.effect);
  const program = createFieldProgram(gl, fragment);
  if (!program) return null;
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const phase = loc("phase"),
    cursor = loc("cursor"),
    resolution = loc("resolution"),
    extent = loc("extent");
  const follow = pointerWake(),
    tail = loc("pointerTail");
  const fluid = values.effect === "fluid" ? fluidGrid(gl) : null;
  const audio = loc("audio"),
    reaction = loc("reaction"),
    age = loc("ringAge"),
    lo = loc("lows"),
    hi = loc("highs");
  let widthCSS = 1;
  const cornerRadius = loc("cornerRadius");
  gl.uniform1f(loc("panoramic"), Number(panoramic));
  const reach = loc("reach"),
    baseline = loc("baseline");
  let bottom = 0;
  const padding = composerPadding(values.glow, panoramic);
  const topLeft = loc("paddingTopLeft"),
    bottomRight = loc("paddingBottomRight");
  if (values.effect !== "firefly") {
    gl.uniform2f(loc("layers"), Number(values.glow), Number(values.rim));
  }
  ["teal", "violet", "rose"].forEach((name, index) => {
    const rgb = parseInt(colors[index].slice(1), 16);
    gl.uniform3f(loc(name), ((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255);
  });
  return {
    resize(
      width: number,
      height: number,
      cssWidth: number,
      cssHeight: number,
      radius: number,
      left: number,
      right: number,
      gap = padding.bottom,
    ) {
      bottom = cssHeight;
      gl.uniform2f(topLeft, left, padding.top);
      gl.uniform2f(bottomRight, right, gap);
      widthCSS = cssWidth;
      gl.viewport(0, 0, width, height);
      gl.uniform1f(cornerRadius, radius);
      gl.uniform2f(resolution, width, height);
      gl.uniform2f(extent, cssWidth, cssHeight);
    },
    draw(
      time: number,
      x: number,
      y: number,
      height: number,
      frame: ReactionFrame,
      position: number,
      now: number,
      moving: boolean,
    ) {
      const { level, high, beat, bands } = frame;
      gl.uniform3f(audio, level, high, beat);
      gl.uniform3f(reaction, frame.flow, frame.ripple, frame.prism);
      gl.uniform1f(age, frame.age);
      if (lo && hi) {
        gl.uniform3f(lo, bands[0], bands[1], bands[2]);
        gl.uniform3f(hi, bands[3], bands[4], bands[5]);
      }
      const { base, span } = glowBounds(panoramic, bottom, position, height);
      const pointer = follow(x, y, now, moving && values.mouseInteraction);
      gl.uniform3f(tail, pointer.tailX, pointer.tailY, pointer.strength);
      fluid?.step(
        time,
        moving && values.mouseInteraction ? x / widthCSS : -1,
        0.5 + (y - base) / (2 * Math.max(1, span)),
        beat,
      );
      gl.uniform1f(baseline, base);
      gl.uniform1f(reach, span);
      gl.uniform1f(phase, time);
      gl.uniform2f(cursor, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      fluid?.dispose();
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}
