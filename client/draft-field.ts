import { auroraCurtain } from "./aurora-curtain";
import { createFieldProgram, type GL } from "./light-field";

export const glyphs = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const atlasColumns = 16;
export const atlasRows = Math.ceil(glyphs.length / atlasColumns);

const fragment = `#version 300 es
precision highp float;
uniform vec2 extent, resolution;
uniform vec3 lamps[3], colors[3], trails[6], rings[4], foreground;
uniform float opacity, phase, entrance;
const float power = 1.0;
uniform bool curtain;
uniform sampler2D atlas;
out vec4 pixel;
float hash(vec2 cell) {
  vec3 p=fract(cell.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
${auroraCurtain}
void main() {
  vec2 uv = vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);
  vec2 p = uv*extent;
  vec2 pitch = vec2(7.6,14.);
  vec2 line = p/pitch;
  float row = hash(vec2(floor(line.y),3.));
  float remaining = 1.-smoothstep(row*.14,.78+row*.22,entrance);
  line.x += row + (5.+12.*row)*remaining*remaining;
  float seed = hash(floor(line));
  float letter = floor(seed*${glyphs.length}.);
  vec2 tiles = vec2(${atlasColumns}.,${atlasRows}.);
  vec2 tile = vec2(mod(letter,tiles.x),floor(letter/tiles.x));
  vec2 texelStep = extent/(resolution*pitch*tiles);
  float mask = textureGrad(atlas,(tile+fract(line))/tiles,vec2(texelStep.x,0.),vec2(0.,-texelStep.y)).a;
  float halo=0., crest=0., fine=0.;
  for(int i=0;i<6;i++) {
    vec3 e=trails[i];
    if(e.z>=0. && e.z<1.) {
      // Interpolate the swept path so sparse pointer events still make one wake.
      vec3 start=i>0 ? trails[i-1] : e;
      vec2 span=e.xy-start.xy;
      float along=clamp(dot(p-start.xy,span)/max(dot(span,span),.001),0.,1.);
      float age=mix(start.z,e.z,along);
      float distanceToPath=length(p-mix(start.xy,e.xy,along));
      float front=distanceToPath-(4.+67.*age);
      float fade=(1.-age)*(1.-age);
      float wake=exp(-front*front/63.)+.34*exp(-pow(abs(front+14.)/7.,2.));
      halo=max(halo,fade*(.83*wake+.21*exp(-distanceToPath*.035)));
      fine=max(fine,fade*.48*exp(-abs(front)*.23));
    }
  }
  for(int i=0;i<4;i++) {
    vec3 e=rings[i];
    if(e.z>=0. && e.z<1.) {
      float fade=1.-smoothstep(.22,1.,e.z);
      float radius=e.z*(min(640.,length(extent)*.67));
      float delta=length(p-e.xy)-radius;
      crest=max(crest,fade*exp(-pow(abs(delta)/(13.+17.*e.z),2.)));
      fine=max(fine,fade*(exp(-abs(delta)*.40)+.28*exp(-abs(delta+13.)*.34)));
    }
  }
  vec3 hue=mix(colors[0],colors[1],smoothstep(.06,.64,uv.x));
  hue=mix(hue,colors[2],smoothstep(.52,.96,uv.x));
  // Keep the top quiet even when a lamp passes underneath the type.
  float tide=.5+.5*sin(uv.x*9.+uv.y*7.+1.7*sin(uv.y*5.-phase)+phase);
  float cluster=smoothstep(.30,.96,tide)*(.6+.4*cos(uv.y*14.-uv.x*6.+phase));
  float veil=mix(.40,1.,smoothstep(.03,.70,uv.y));
  float rest=(.072+.12*cluster)*(.74+.26*seed)*(.68+.48*power)*veil;
  float highlight=max(halo,crest);
  float ink=mask*min(.92,rest+highlight*(.35+.48*power));
  vec3 inkColor=mix(foreground,hue,.22+.52*highlight);
  float dark=smoothstep(.48,.70,dot(foreground,vec3(.2126,.7152,.0722)));
  float shade=dark*.73*(1.-smoothstep(.18,.87,uv.y));
  vec4 base=vec4(vec3(.009,.011,.019)*shade,shade);
  // Elliptical pools overlap at different depths, with soft shoulders and a low bright core.
  if(curtain) {
    float height=(1.-uv.y)/.48;
    float x=(uv.x-.5)*max(1.,extent.x/1500.)+.5;
    vec4 light=curtainLight(x,height,phase,lamps[0],lamps[1],lamps[2]);
    float haze=light.a*(.36+.52*power)*smoothstep(.34,.70,uv.y);
    base=base*(1.-haze)+vec4(light.rgb*haze,haze);
  } else if(uv.y>.54) {
    float x=uv.x, y=1.-uv.y;
    float edge=smoothstep(.54,.76,uv.y);
    vec2 cool=vec2((x-.28-.19*sin(phase))*2.7,(y+.025)*5.5);
    vec2 blue=vec2((x-.62-.17*cos(phase))*2.5,(y+.035)*4.8);
    vec2 warm=vec2((x-.81+.16*sin(2.*phase+.8))*4.0,(y+.06)*7.0);
    vec3 weight=exp(-vec3(dot(cool,cool),dot(blue,blue),dot(warm,warm)));
    weight*=vec3(.83+.17*cos(phase),.89-.11*sin(phase),.22);
    float total=dot(weight,vec3(1.));
    vec3 light=(lamps[0]*weight.x+lamps[1]*weight.y+lamps[2]*weight.z)/max(total,.001);
    float haze=edge*(1.-exp(-total*(.52+.68*power)));
    base=base*(1.-haze)+vec4(light*haze,haze);
  }
  float ripple=clamp((.25*fine+.095*halo+.07*crest)*power,0.,1.);
  base=base*(1.-ripple)+vec4(hue*ripple,ripple);
  pixel=opacity*(base*(1.-ink)+vec4(inkColor*ink,ink));
}`;

export function createDraftField(gl: GL, atlas: object, foreground: Uint8ClampedArray) {
  const program = createFieldProgram(gl, fragment);
  if (!program) return null;
  const texture = gl.createTexture();
  if (!texture) {
    gl.deleteProgram(program);
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  const loc = (key: string) => gl.getUniformLocation(program, key);
  const resolution = loc("resolution"),
    extent = loc("extent"),
    phase = loc("phase"),
    entrance = loc("entrance"),
    trails = loc("trails[0]"),
    rings = loc("rings[0]");
  gl.uniform3f(loc("foreground"), foreground[0] / 255, foreground[1] / 255, foreground[2] / 255);
  return {
    setColors(
      colors: readonly string[],
      lamps: readonly string[],
      opacity: number,
      curtain: boolean,
    ) {
      for (const [uniform, stops] of [
        ["colors", colors],
        ["lamps", lamps],
      ] as const) {
        stops.forEach((hex, i) => {
          const n = parseInt(hex.slice(1), 16);
          gl.uniform3f(
            loc(`${uniform}[${i}]`),
            (n >> 16) / 255,
            ((n >> 8) & 255) / 255,
            (n & 255) / 255,
          );
        });
      }
      gl.uniform1f(loc("opacity"), opacity);
      gl.uniform1i(loc("curtain"), Number(curtain));
    },
    resize(w: number, h: number, cssW: number, cssH: number) {
      gl.viewport(0, 0, w, h);
      gl.uniform2f(resolution, w, h);
      gl.uniform2f(extent, cssW, cssH);
    },
    draw(trail: Float32Array, waves: Float32Array, angle: number, progress: number) {
      gl.uniform1f(entrance, progress);
      gl.uniform1f(phase, angle);
      gl.uniform3fv(trails, trail);
      gl.uniform3fv(rings, waves);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}
