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
  fluid: `uniform sampler2D dye;
  vec4 material(vec2 p,vec2 uv){
    vec2 pos=vec2(uv.x,clamp((p.y+mix(96.,208.,panoramic))/mix(192.,416.,panoramic),0.,1.));
    vec3 ink=texture(dye,pos).rgb;
    float sum=dot(ink,vec3(1.));
    return vec4((ink.r*teal+ink.g*violet+ink.b*rose+.1*spectrum(uv.x))/(sum+.1),.2+.78*(1.-exp(-sum*1.8)));
  }`,
};
