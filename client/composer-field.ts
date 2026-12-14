import { effects } from "./effects";
import { auroraCurtain } from "./aurora-curtain";

export function composerPadding(glow: boolean, panoramic: boolean) {
  return glow ? { x: 64, top: panoramic ? 312 : 144, bottom: 24 } : { x: 0, top: 0, bottom: 0 };
}

// All distances here are in logical pixels. Both the outline and the surrounding
// light sample the same material at the same position, including around corners.
const common = `
float roundedDistance(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Preserve the scale of the moving folds on ultrawide displays.
float fieldX(float u) {
  return (u-.5)*max(1.,extent.x/1200.)+.5;
}

vec3 spectrum(float lane) {
  vec3 hue = mix(teal, violet, smoothstep(.06, .56, lane));
  return mix(hue, rose, smoothstep(.48, .95, lane));
}
`;

// Each material returns its local colour and emission. Only the selected
// material is compiled; the breathing field, for example, has no traveling crest.
const materials = {
  ...effects,
  curtain:
    auroraCurtain +
    `
vec4 material(vec2 p, vec2 uv) {
  float height = -p.y / mix(96.,208.,panoramic);
  return curtainLight(fieldX(uv.x),height,phase*.24,teal,violet,rose);
}`,
  blend: `
vec4 material(vec2 p, vec2 uv) {
  float x = fieldX(uv.x);
  vec2 q = vec2(x * 3.2, p.y * .009);
  float drift = cloud(q + vec2(-phase*.19, phase*.08));
  float fold = cloud(q*1.77 + vec2(drift*1.65, -phase*.12));
  float lane = .5 + .48*sin(uv.x*3.9 + phase*.59 + drift*2.1);
  float silk = pow(.5+.5*sin(x*6.4 + fold*6.0 + phase*.53), 4.0);
  vec3 hue = spectrum(lane);
  return vec4(mix(hue, vec3(1.), .13*silk), .37 + .27*fold + .29*silk);
}`,
  breathe: `
vec4 material(vec2 p, vec2 uv) {
  float inhale = .5-.5*cos(phase);
  float breath = smoothstep(0., 1., inhale);
  float cloudlet = cloud(vec2(fieldX(uv.x)*4.8, p.y*.012) + vec2(breath*.31, 0.));
  float spread = mix(.15,.40,breath);
  float radial = (uv.x-.46)/spread;
  float bloom = exp(-radial*radial);
  float lane = uv.x + (cloudlet-.5)*.27;
  vec3 hue = mix(spectrum(lane), vec3(.92,.94,1.), .16*bloom*breath);
  return vec4(hue, (.29+.69*breath)*(.57+.18*cloudlet+.25*bloom));
}`,
  wave: `
vec4 material(vec2 p, vec2 uv) {
  float x = fieldX(uv.x);
  float bend = sin(p.y*.021 + x*5.2 - phase*.46)*.58;
  float angle = x*12.57 - phase*1.65 + bend
              + .48*cloud(vec2(x*4.2, p.y*.013));
  float crest = pow(.5+.5*cos(angle), 7.0);
  float wake = pow(.5+.5*cos(angle+1.05), 3.0);
  float lane = .5+.48*sin(uv.x*4.2 - phase*.38 + bend*.45);
  vec3 hue = mix(spectrum(lane), vec3(.88,.98,1.), .39*crest);
  return vec4(hue, .28+.49*crest+.17*wake);
}`,
};

const output = `
uniform vec2 paddingTopLeft, paddingBottomRight, layers;
uniform float cornerRadius, baseline;
void main() {
  vec2 p = vec2(gl_FragCoord.x/resolution.x, 1.-gl_FragCoord.y/resolution.y)*extent;
  vec2 size = extent-paddingTopLeft-paddingBottomRight;
  vec2 local = p-paddingTopLeft;
  float r = clamp(cornerRadius, 0., min(size.x,size.y)*.5);
  float d = roundedDistance(local-size*.5, size*.5, r);
  float aa = max(.36,.55*fwidth(d));
  if (d < -2.) {pixel = vec4(0.); return;}
  // Translate the original 150% field. Keep the card SDF and cursor in screen space.
  float offset = (1. - glowHeight / 150.) * mix(72., 156., panoramic);
  // Translate the bars and their falloff together, leaving the card and rim fixed.
  // Other materials use the WebGL default of zero for baseline.
  float shift = baseline * (baseline < 0. ? min(size.y, paddingTopLeft.y*.65) : size.y);
  offset += shift;
  float lightY = local.y - offset;
  float sampleY = lightY < 0. ? lightY / 1.5 : lightY;
  vec2 uv = vec2(p.x/extent.x, sampleY/max(size.y,1.));
  vec2 drift=currentAt(vec2(p.x,sampleY));
  #ifdef FIXED_COLUMNS
    drift=vec2(0.);
  #endif
  vec4 light = material(vec2(p.x,sampleY)+drift, uv+drift/vec2(extent.x,max(size.y,1.)));
  // Anchor the light to the top of the composer in CSS pixels. The same cross
  // section runs behind the card and out to each pane edge, including in preview.
  float bend = sin(uv.x*8.6-phase*.72);
  float roll = sin(uv.x*4.3+phase*.48);
  float crestY = 14.+20.*bend+9.*roll;
  float dy = sampleY-crestY;
  float spread = mix(105.,62.,smoothstep(-32.,36.,dy));
  float broad = dy/(spread+8.*roll);
  float shoulder = (sampleY-(22.-18.*roll))/86.;
  float envelope = .67*exp(-.58*broad*broad)+.33*exp(-shoulder*shoulder);
  // Bring the upper tail up from zero with a flat slope at both ends.
  float t = clamp((p.y-offset)/max(1.,paddingTopLeft.y),0.,1.);
  float topFade = t*t*t*(t*(6.*t-15.)+10.);
  float edge = extent.y-p.y;
  if (shift < 0.) edge = min(edge,p.y);
  if (panoramic < .5) edge = min(edge,min(p.x,extent.x-p.x));
  float halo = (1.+audio.x*.35+audio.z*.45)*layers.x * smoothstep(0.,25.,glowHeight) * smoothstep(-.4,1.,d) * topFade * smoothstep(0.,18.,edge)
             * envelope * light.a;
  // The rim samples the original material independently of the halo position.
  if (abs(d) < 3.) light = material(vec2(p.x,local.y), vec2(uv.x, local.y/max(size.y,1.)));
  light.rgb=tintMusic(mix(light.rgb,vec3(1.),audio.y*.18),uv.x);
  float stroke = 1.-smoothstep(.44-aa, .72+aa, abs(d+.60));
  float reflection = exp(-length(p-cursor)*.021);
  float rim = layers.y * stroke * clamp(.16 + light.a*.88 + reflection*.55,0.,1.);
  vec3 rimColor = mix(light.rgb, vec3(.98,.98,1.), .12+.67*reflection);
  vec4 color = vec4(rimColor*rim + light.rgb*halo*(1.-rim), rim+halo*(1.-rim));
  // Dither the final premultiplied values at framebuffer pixel scale. The same
  // threshold for RGB and alpha keeps dark gradients smooth and transparent black exact.
  pixel = floor(clamp(color,0.,1.)*255.+hash(gl_FragCoord.xy))/255.;
}`;

export function composerFragment(header: string, effect: keyof typeof materials) {
  const columns = effect === "equalizer" || effect === "cipher" ? "\n#define FIXED_COLUMNS\n" : "";
  return header + common + columns + materials[effect] + output;
}
