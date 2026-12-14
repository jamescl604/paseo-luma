// Local coordinates follow the translated mist. Only the selected shader is linked.
const wrap = (body: string) => `
vec4 material(vec2 p, vec2 uv) {
  float x=fieldX(uv.x), h=-p.y/mix(96.,208.,panoramic), t=phase;
  vec2 q=vec2(x*6.,h*2.);
  ${body}
}`;

export const effects = {
  nebula: wrap(`
    vec2 w=vec2(cloud(q*.8+t*.09),cloud(q*.9-t*.12+9.));
    float dust=cloud(q*1.7+w*3.);
    float ridge=pow(max(0.,1.-abs(dust-.53)*2.),4.);
    vec2 grid=p/9.;
    float seed=hash(floor(grid));
    float star=step(.965,seed)*exp(-80.*dot(fract(grid)-.5,fract(grid)-.5))*(.6+.4*sin(t+seed*270.));
    vec3 hue=spectrum(.5+.48*sin(5.*w.x+3.*dust+t*.13));
    return vec4(mix(hue,vec3(1.),.23*ridge+star),.14+.55*dust+.32*ridge+star);`),
  silk: wrap(`
    vec3 col=vec3(0.); float total=.0;
    for(int i=0;i<5;i++){
      float f=float(i)/4.;
      float y=.12+.21*sin(6.*x+t*.55+f*1.8)+.11*cos(11.*x-t*.28+f*3.)+.16*f;
      float d=h-y;
      float s=exp(-abs(d)*15.)*.48+exp(-abs(d)*120.)*.62;
      col+=s*mix(spectrum(f),vec3(1.),.28*exp(-abs(d)*60.));total+=s;
    }
    return vec4(col/max(total,.001),.12+.88*(1.-exp(-total*1.6)));`),
  northern: wrap(`
    float u=x+.06*sin(11.*x+t*.44)+.033*h;
    float base=.11+.095*sin(15.*u+t*.41)+.05*sin(29.*u-t*.52);
    float d=h-base;
    float rays=cloud(vec2(u*95.,t*.36))+.24*noise(vec2(u*375.,t*.62));
    float veil=exp(-abs(d)*mix(21.,3.2,smoothstep(-.04,.04,d)));
    vec3 hue=mix(mix(teal,violet,.5+.5*sin(12.*u+t*.21)),rose,smoothstep(.0,.45,d));
    return vec4(hue,.11+veil*(.38+rays*.85)+.28*exp(-abs(d)*55.));`),
  ocean: wrap(`
    vec2 a=vec2(p.x/64.,h*5.);
    a+=.32*sin(a.yx*1.6+t*.5);
    float first=9.,second=9.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 b=vec2(i,j), cell=floor(a)+b;
      vec2 delta=b+.5+.38*sin(vec2(hash(cell),hash(cell+4.))*6.28+t*.65)-fract(a);
      float d=dot(delta,delta);second=min(second,max(first,d));first=min(first,d);
    }
    float ray=exp(-12.*(second-first));
    return vec4(mix(spectrum(.5+.42*sin(4.*x+t*.2+first)),vec3(1.),ray*.42),.36+.55*ray);`),
  embers: wrap(`
    float sparks=0.;
    for(int i=0;i<3;i++){
      float f=float(i);
      vec2 g=vec2(p.x/36.+f*13.+.24*sin(h*6.+t),h*3.-t*(.32+.13*f));
      float seed=hash(floor(g));
      vec2 d=fract(g)-vec2(.2+.6*seed,.5);
      d.y*=1.35;
      sparks+=step(.48,seed)*(.8+audio.z)*exp(-length(d)*(18.+f*6.))*3.;
    }
    return vec4(mix(spectrum(.5+.44*sin(q.x+t*.28)),vec3(1.),min(.85,sparks)),.18+.27*exp(-abs(h)*5.)+sparks);`),
  plasma: wrap(`
    float a=sin(q.x*2.+t)+sin(q.y*4.-t*.7)+sin(length(q-vec2(3.+2.*sin(t*.5),.2))*3.-t);
    float v=.5+.5*sin(a*1.5+t*.35);
    return vec4(spectrum(v),.52+.32*cos(a)*cos(a));`),
  bokeh: wrap(`
    vec3 col=spectrum(.5+.38*sin(q.x+t*.17))*.24; float weight=.24;
    for(int i=0;i<4;i++){
      float f=float(i);
      vec2 g=vec2(p.x,-p.y)/(90.+f*24.)+vec2(f*3.7+t*.09,t*(-.08-.03*f));
      float seed=hash(floor(g));
      float d=length(fract(g)-.5-.11*sin(vec2(7.,16.)*seed+t*.45));
      float r=.08+.22*seed;
      float blur=.022+.037*f;
      float a=(1.-smoothstep(r-blur,r+blur,d))*(.31+.25*seed)+.18*exp(-abs(d-r)/blur);
      col+=spectrum(seed)*a;weight+=a;
    }
    return vec4(col/weight,weight);`),
  beams: wrap(`
    float a=(x-.5)/max(.35,1.2+h*.55)+.08*sin(t*.21);
    float shafts=pow(.5+.5*cos(a*58.+sin(a*17.+t*.6)*2.),6.);
    float rays=cloud(vec2(a*44.,t*.31));
    return vec4(spectrum(.5+.47*sin(a*12.+t*.24)),.18+.48*rays+.54*shafts*(.4+rays));`),
  smoke: wrap(`
    vec2 a=vec2(q.x*1.6,h*2.6-t*.27);
    vec2 v=vec2(cloud(a+t*.12),cloud(a+5.));
    float f=cloud(a+v*3.2);
    float wisps=cloud(a*2.+vec2(f,-f)*4.);
    float curl=exp(-abs(f+.27*wisps-.64)*11.);
    return vec4(mix(spectrum(v.x),spectrum(x),.46),.11+.72*curl+.16*wisps);`),
  snow: wrap(`
    float flakes=0.;
    for(int i=0;i<3;i++){
      float layer=float(i),pitch=18.+layer*15.;
      vec2 pos=p/pitch;
      pos.x+=.52*sin(t*.6+layer*2.)+.23*sin(pos.y*.68+t*.84);
      pos.y-=t*(.74+.14*layer);
      vec2 cell=floor(pos),z=fract(pos)-.5;
      float seed=hash(cell+layer*52.);
      z-=.55*(vec2(seed,hash(cell+7.))-.5);
      float r=length(z)*pitch;
      float a=atan(z.y,z.x)+seed*6.+t*.27;
      float size=.9+.65*layer+.6*seed;
      float arms=.68+.44*pow(abs(cos(3.*a)),5.);
      flakes+=step(.42,seed)*(.6+.3*layer)*((1.-smoothstep(size*arms-.55,size*arms+.55,r))+.22*exp(-.4*r));
    }
    return vec4(mix(spectrum(uv.x),vec3(.96,.985,1.),.36+.64*min(1.,flakes)),.085+.12*cloud(q*.8+t*.05)+flakes*1.6);`),
  cipher: wrap(`
    // Original 3x5 bitmapped alphabet, stepped in independently timed columns.
    vec2 cellSize=vec2(12.,16.);
    float column=floor(p.x/cellSize.x),seed=hash(vec2(column,19.));
    vec2 grid=p/cellSize;
    float head=floor(t*(3.+seed*6.)+seed*87.);
    float age=mod(head-floor(grid.y),18.);
    vec2 dotPos=fract(grid)*vec2(5.,7.)-1.;
    ivec2 bitXY=ivec2(floor(dotPos));
    int glyph=int(hash(vec2(column,floor(grid.y)+floor(t*.9+seed)*17.))*8.);
    const int letters[8]=int[8](31599,11415,29671,29647,23497,31183,31215,29257);
    int bitNo=clamp(bitXY.y*3+bitXY.x,0,14);
    float mark=float((letters[glyph]>>bitNo)&1);
    if(any(lessThan(dotPos,vec2(0.)))||any(greaterThanEqual(dotPos,vec2(3.,5.))))mark=0.;
    vec2 edge=abs(fract(dotPos)-.5);
    mark*=1.-smoothstep(.32,.5,max(edge.x,edge.y));
    float tail=exp(-age*.21/(1.+reaction.x*(.7+.6*sin(column*.82+phase))));
    float highlight=pointerWeight(vec2((column+.5)*cellSize.x,baseline+p.y));
    tail=mix(tail,1.,highlight);
    vec3 ink=mix(mix(spectrum(seed),vec3(.14,1.,.47),.58),vec3(1.),.89*step(age,.1));
    return vec4(mix(ink,vec3(.75,1.,.84),highlight*.75),.04+tail*(.17+mark*2.4));`),
  equalizer: wrap(`
    float bins=2.*floor(clamp(extent.x/34.,10.,60.));
    float col=floor(uv.x*bins);
    float lane=abs((col+.5)/bins-.5)*2.;
    float band=clamp(lane*5.,0.,4.999);
    float levels[6]=float[6](lows.x,lows.y,lows.z,highs.x,highs.y,highs.z);
    int i=int(band);
    float energy=mix(levels[i],levels[i+1],fract(band));
    float variation=.84+.16*sin(col*3.72+t*.86)+reaction.x*.15*sin(lane*8.-t)+.18*rippleAt(uv.x);
    float y=h;
    // Sample once per column at the cursor height so the LEDs stay straight.
    float focus=pointerWeight(vec2((col+.5)*extent.x/bins,clamp(cursor.y,baseline-reach,baseline)));
    float barHeight=(.12+.045*sin(col*.65+t*1.3)+1.24*sqrt(energy))*variation;
    barHeight+=focus*max(.10,.62-.5*barHeight);
    float edge=abs(fract(uv.x*bins)-.5);
    float led=1.-smoothstep(.37,.46,edge);
    float stripes=.45+.55*smoothstep(.08,.24,fract(y*18.));
    float top=exp(-abs(y-barHeight)*65.);
    float bar=(1.-smoothstep(barHeight-.012,barHeight+.012,y))*smoothstep(-.04,.03,y);
    vec3 hue=spectrum(clamp(lane*.65+max(y,0.)*.45,0.,1.));
    return vec4(mix(hue,vec3(1.),top*.78),.055+led*(bar*stripes*1.55+top*1.6)+bar*.2);`),
  flames: wrap(`
    float y=h;
    vec2 flame=vec2(x*17.,y*2.8-t*1.35);
    float curl=cloud(flame*.63+vec2(t*.27,0.));
    flame.x+=3.8*(curl-.5)+.36*sin(y*7.-t*1.3);
    float fuel=cloud(flame)+.26*cloud(flame*2.4-t*.35);
    float heat=fuel*1.65-.93*max(y,0.)+.18*audio.z+.38*pointerWeight(vec2(p.x,baseline-y*reach));
    float fire=smoothstep(.18,.56,heat)*smoothstep(-.8,0.,y);
    vec3 base=mix(spectrum(uv.x),vec3(1.,.21,.025),.75);
    vec3 core=mix(base,vec3(1.,.73,.12),smoothstep(.44,1.,heat));
    return vec4(mix(core,vec3(1.,.97,.78),smoothstep(.9,1.32,heat)),.07+fire*(.73+.67*heat));`),
  fluid: `uniform sampler2D dye;
  vec4 material(vec2 p,vec2 uv){
    vec2 pos=vec2(uv.x,clamp((p.y+mix(96.,208.,panoramic))/mix(192.,416.,panoramic),0.,1.));
    vec3 ink=texture(dye,pos).rgb;
    float sum=dot(ink,vec3(1.));
    return vec4((ink.r*teal+ink.g*violet+ink.b*rose+.1*spectrum(uv.x))/(sum+.1),.2+.78*(1.-exp(-sum*1.8)));
  }`,
};
