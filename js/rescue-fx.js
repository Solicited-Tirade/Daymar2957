// Rescue: burning wreck, embers, engine flames and the dust they kick up, drawn over the photo with WebGL,
// and the photo's own smoke drifting behind the headline on a second, smaller canvas.
// site.js loads this and rescue-images.js when the section is one screen away. The images come from the original photo.
// Every position is in photo pixels (1500 x 844), so the effects stay on the photo at any size.
// Phones and tablets (950px and down) get the fire, embers and ship lights only, on a smaller canvas.
// Runs at 30 fps (smoke at 15). Stops when paused, away or off screen. Reduced motion shows one still frame.
;(() => {
  const host = document.querySelector('#rescue')
  const canvas = host && host.querySelector('.rescue-fx')
  if (!canvas) return
  const FPS = 30, W = 1500, H = 844
  const FIRE = { strength: 1, speed: 1 }
  const EMBERS = { count: 130, big: 9, strength: 1 }
  const PLUME = { strength: 1, speed: 1 }
  const SMOKE = { speed: 1, width: 500 }
  // The ships' red lights, in order from the wingtips in to the nose. Times in seconds: gap between steps, how long each stays on, and the whole cycle.
  const LAMPS = { step: 0.2, hold: 0.3, period: 1.7, glow: 1, flood: 1 }
  // Placed from the Cutlass Red seen from below: mirrored pairs, plus one on the centerline.
  // PHOTO lights are the ones in the photo, lifted out so they keep their real shape.
  // DRAWN ones are too dim or hidden there. SPILL only lights the wing around the landing gear.
  const DRAWN = 0, SPILL = 1, PHOTO = 2
  // Each light also brightens the surface it sits on: how far (half width, half height), how much, and which surface.
  const BELLY = 0, WING = 1
  const LAMP_LIST = [ // x, y, half width, half height, delay, step (0 wingtip to 3 nose), kind, then the glow on the surface
    // Landing ship: wingtips, wing roots, landing gear, belly front, belly rear, nose
    [732.2, 374.1, 12, 10, 0, 0, PHOTO, 62, 36, 0.55, WING], [1060, 288, 5, 4, 0, 0, DRAWN, 66, 42, 0.42, WING],
    [824, 358, 24, 17, 0, 1, SPILL, 66, 38, 0.55, WING], [962, 329, 20, 16, 0, 1, PHOTO, 84, 48, 0.62, WING],
    [941.4, 495.3, 13, 8, 0, 1, PHOTO, 70, 34, 0.75, BELLY], [1046.7, 488.7, 13, 8, 0, 1, PHOTO, 70, 34, 0.75, BELLY],
    [883, 420, 2.8, 2.4, 0, 2, DRAWN, 46, 29, 0.7, BELLY], [962, 408, 2.8, 2.4, 0, 2, DRAWN, 46, 29, 0.7, BELLY],
    [938.3, 472, 2.8, 2.4, 0, 2, DRAWN, 46, 29, 0.7, BELLY], [1011, 466, 2.8, 2.4, 0, 2, DRAWN, 46, 29, 0.7, BELLY],
    [880, 362, 17, 19, 0, 3, PHOTO, 90, 58, 0.85, BELLY],
    // Second ship: wingtips, wing roots, landing gear, nose
    [496.9, 181.3, 10, 9, 0.4, 0, PHOTO, 26, 16, 0.7, WING], [576, 163, 9, 8, 0.4, 0, PHOTO, 20, 15, 0.35, WING],
    [526.6, 182.8, 6.9, 8, 0.4, 1, PHOTO, 24, 15, 0.6, WING], [565.5, 182, 11, 8, 0.4, 1, PHOTO, 28, 17, 0.6, WING],
    [572, 237.7, 8, 6, 0.4, 1, PHOTO, 28, 15, 0.7, BELLY], [601.7, 237.7, 8, 6, 0.4, 1, PHOTO, 28, 15, 0.7, BELLY],
    [541, 188.4, 7.4, 9, 0.4, 3, PHOTO, 36, 24, 0.75, BELLY],
  ]
  const DUST = { opacity: 0.8, speed: 1, grains: 200 }

  const root = document.documentElement
  const narrow = matchMedia('(max-width: 950px)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const context = (c) => c && c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
  const gl = context(canvas), smokeCanvas = host.querySelector('.rescue-smoke'), sky = narrow.matches ? null : context(smokeCanvas)
  if (!gl) return

  const NOISE = `
    precision highp float;
    uniform float t; uniform sampler2D noise, mask; varying vec2 P;
    float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture2D(noise,(i+f+.5)/256.).r; }
    float fbm(vec2 p){ return .52*n2(p)+.26*n2(p*2.03+17.1)+.14*n2(p*4.1+5.3)+.08*n2(p*8.3+41.7); }
    vec2 hid(){ return texture2D(mask,P/vec2(1500.,844.)).rg; }
    float ss(float a,float b,float x){ return smoothstep(a,b,x); }
    vec4 shine(vec3 c){ c=min(c,1.); return vec4(c,max(c.r,max(c.g,c.b))); }` // light needs opacity to match: wide-color screens (Macs) drop color that has none
  const QUAD = `attribute vec2 a; uniform vec4 box; varying vec2 P;
    void main(){ P=mix(box.xy,box.zw,a); gl_Position=vec4(P.x/750.-1.,1.-P.y/422.,0.,1.); }`

  // Flames. Each lobe is center x, half width, height and base y.
  const FIRE_FS = NOISE + `
    uniform vec4 lobe[4]; uniform vec3 look; // look: detail, behind the wreck, strength
    void main(){
      float hgt=0., base=0., w=0.;
      for(int i=0;i<4;i++){ vec4 L=lobe[i]; float d=(P.x-L.x)/L.y; float g=exp(-d*d*1.6); hgt=max(hgt,L.z*g); base+=L.w*(g+1e-4); w+=g+1e-4; }
      base/=w;
      float up=base-P.y, k=look.x;
      vec2 q=vec2(P.x*.034,P.y*.0155)*k;
      float s=t*1.5;
      vec2 warp=vec2(fbm(q*.9+vec2(3.,s*.9)),fbm(q*.9+vec2(9.,s*1.1)))-.5;
      warp*=.35+up/max(hgt,1.)*1.1;
      float n=fbm(q+warp*vec2(1.5,.7)+vec2(0.,s*1.75));
      float lick=.72+.5*n2(vec2(P.x*.028*k,s*.75));
      float v=up/max(hgt*lick,1.);
      float fine=fbm(q*2.7+warp*2.2+vec2(7.,s*3.1));
      float d=n*1.5+(fine-.5)*.62+.1-v*.92;
      d=ss(.1,.95,d)*ss(-5./k,9./k,up)*ss(0.,16./k,hgt);
      float hot=clamp(d*1.12-v*.42+(fine-.5)*.55,0.,1.);
      vec3 c=mix(vec3(.62,.07,.015),vec3(1.,.33,.045),ss(.05,.45,hot));
      c=mix(c,vec3(1.,.68,.2),ss(.45,.85,hot)); c=mix(c,vec3(1.,.9,.6),ss(.82,1.05,hot));
      float a=ss(0.,.62,d)*look.z*(1.-hid().r*look.y);
      gl_FragColor=vec4(c*a*.96,a*.72);
    }`

  // Light: a soft round glow that flickers. Added to the photo.
  const GLOW_FS = NOISE + `
    uniform vec4 at; uniform vec4 tint; // center, radii / color, flicker seed
    void main(){
      vec2 d=(P-at.xy)/at.zw; float g=exp(-dot(d,d)*2.6);
      float f=.72+.4*n2(vec2(t*6.5,tint.w))+.16*n2(vec2(t*17.,tint.w+7.));
      gl_FragColor=shine(tint.rgb*g*f);
    }`

  // Ship light. The photo's own lights are a picture that is added back while on.
  const LAMP_FS = NOISE + `
    uniform sampler2D lights, hull; uniform float kind, on; uniform vec4 at, flood; // center, half size / reach, strength, surface
    void main(){
      vec2 d=(P-at.xy)/at.zw, q=(P-vec2(460.,140.))/vec2(605.,370.); float r=dot(d,d); vec3 c=vec3(0.);
      if(kind>1.5){ if(max(abs(d.x),abs(d.y))<1.) c=texture2D(lights,q).rgb*1.45; }
      else {
        vec2 h=(P-at.xy)/(at.zw*1.1+vec2(4.5)); float halo=exp(-dot(h,h)*1.5);
        if(kind>.5) c=vec3(1.,.1,.07)*halo*.42*hid().r;
        else c=.72*vec3(1.,.1,.07)*(exp(-r*1.3)*.75+halo*.3)+vec3(.72,.52,.45)*exp(-r*6.)*.8;
      }
      vec2 f=(P-at.xy)/flood.xy; float far=dot(f,f), fall=max(1.-far,0.); fall*=fall/(1.+far*3.);
      vec3 s=texture2D(hull,q).rgb; // the surface's own brightness, so panels, rails and markings show in the glow
      c+=vec3(1.,.1,.06)*fall*flood.z*(mix(s.r,s.g,flood.w)+s.b*.3);
      gl_FragColor=shine(c*on);
    }`

  // Engine flame: white-hot core, orange lip, pale violet tail.
  const PLUME_FS = NOISE + `
    uniform vec4 jet; uniform vec3 jet2; // nozzle x, y, half width, length / lean, seed, strength
    void main(){
      float s=(P.y-jet.y)/jet.w;
      float f=.88+.2*n2(vec2(t*13.,jet2.y))+.08*n2(vec2(t*29.,jet2.y+3.));
      float flow=t*4.2;
      float turb=fbm(vec2(P.x*1.1/jet.z+jet2.y,P.y*.62/jet.z-flow));
      float sway=(n2(vec2(P.y*.3/jet.z-flow*1.1,jet2.y+20.))-.5)*jet.z*.55*max(s,0.);
      float cx=jet.x+jet2.x*max(s,0.)+sway;
      float hw=jet.z*(1.-.3*ss(0.,.55,s)+.45*ss(.45,1.15,s));
      float e=(P.x-cx)/hw, lip=jet.y-jet.z*.22*sqrt(max(0.,1.-e*e*.8));
      float on=ss(lip-1.2,lip+1.6,P.y);
      float len=f*(.86+.34*turb);
      float core=exp(-e*e*5.2)*(1.-ss(.05,.8,s/len));
      core*=.8+.42*cos(s*21.-.4)*exp(-s*1.5)+(turb-.5)*.5;
      float body=exp(-e*e*1.9)*(1.-ss(.08,1.1,s/len+(turb-.5)*.9))*(.66+.68*turb);
      float lipg=exp(-e*e*.95)*exp(-max(s,0.)*6.5);
      vec3 c=vec3(1.,.42,.2)*lipg*.95+vec3(.78,.64,1.)*body*.66+vec3(1.,.5,.3)*body*(1.-ss(0.,.5,s))*.5+vec3(1.,.96,.9)*core*.95;
      float a=clamp(core*.95+body*.62+lipg*.4,0.,1.);
      gl_FragColor=vec4(min(c,vec3(1.05)),a*.9)*on*jet2.z;
    }`

  // Dust thrown outward from where the engine blast meets the ground.
  const DUST_FS = NOISE + `
    uniform vec4 src; uniform vec3 src2; // ground x, y, size, seed / opacity, speed, sun side
    float soft(vec2 p){ // rounder than fbm: each octave is turned, and fine detail is faint
      mat2 m=mat2(1.62,1.18,-1.18,1.62); float v=.56*n2(p); p=m*p+3.1; v+=.27*n2(p); p=m*p+7.7; v+=.12*n2(p); p=m*p+1.9; return v+.05*n2(p); }
    float roll(vec2 p,vec2 v,float per,float seed){ // noise carried along v, two overlapping passes so it never stretches
      float a=fract(t/per), b=fract(a+.5);
      float na=soft((p-v*(a-.5)*per)*.026+seed+floor(t/per)*3.7);
      float nb=soft((p-v*(b-.5)*per)*.026+seed+11.3+floor(t/per+.5)*3.7);
      return mix(na,nb,abs(a-.5)*2.);
    }
    void main(){
      vec2 d=(P-src.xy)/src.z; float u=abs(d.x), sgn=d.x<0.?-1.:1., up=-d.y;
      vec2 v=vec2(sgn*(150.*exp(-u/120.)+34.),-(6.+34.*ss(20.,190.,u)*ss(0.,40.,up)))*src2.y;
      vec2 p=vec2(d.x+sgn*26.,d.y*1.15);
      float n=roll(p,v,1.7,src.w);
      float m=roll(p+vec2(9.,-13.),v,1.7,src.w); // toward the sun, for light and shade
      float puff=n2(vec2(u*.012-t*.8*src2.y,src.w+sgn*4.));
      float top=12.+86.*ss(0.,200.,u)*(.55+.9*puff)+12.*ss(0.,34.,u);
      float body=1.-ss(top*.15,top*1.25,up);
      body*=1.-ss(5.+15.*ss(0.,120.,u),13.+26.*ss(0.,140.,u),-up);
      float reach=(1.-ss(130.,290.,u))*(.6+.4*ss(4.,34.,u));
      float a=ss(.14,.62,n*1.05+body*.5-.3)*ss(0.,.55,body)*reach;
      float lit=clamp(.56+(n-m)*2.1+up/190.,0.,1.);
      vec3 c=mix(vec3(.66,.49,.36),vec3(.99,.88,.73),lit);
      c+=vec3(.5,.22,.08)*exp(-(u*u/900.+up*up/420.));
      a*=src2.x*(1.-hid().g);
      gl_FragColor=vec4(c*a,a);
    }`

  // Embers and dust grains: one point each. Position comes from the clock alone, so nothing is stored per frame.
  const POINT_VS = `
    precision highp float;
    attribute vec4 r; attribute vec2 kind; uniform float t, scale; uniform sampler2D noise;
    varying vec4 tint; varying vec2 dir; varying float soft; varying vec2 P;
    float h(float n){ return fract(sin(n*127.1)*43758.5453); }
    void main(){
      float life=kind.x<1.5?mix(2.4,5.6,r.x):mix(.45,1.15,r.x), c=t/life+r.y*7., i=floor(c), k=fract(c);
      float a=h(i+r.z*91.), b=h(i*1.7+r.w*57.), e=h(i*2.3+r.x*33.), T=k*life;
      vec2 p, v; float size; vec4 q;
      if(kind.x<1.5){
        float front=step(.68,r.z);
        p=mix(vec2(mix(-12.,74.,a),mix(402.,372.,b)),vec2(mix(148.,206.,a),mix(452.,430.,b)),front);
        float rise=mix(34.,88.,e)*(kind.y>.5?1.35:1.);
        float wx=mix(8.,40.,b);
        vec2 sw=vec2(sin(T*mix(1.6,3.4,a)+r.w*6.3),cos(T*mix(1.3,2.9,b)+r.z*6.3))*mix(3.,15.,k);
        p+=vec2(wx*T*(.5+.8*k),-rise*T*(1.-.18*k))+sw;
        v=normalize(vec2(wx*(.5+1.6*k)+cos(T*2.4+r.w*6.3)*22.,-rise));
        size=(kind.y>.5?mix(6.,12.,a):mix(1.5,3.7,b*b))*mix(1.,.55,k);
        float glow=ss(k)*(.62+.38*sin(T*mix(9.,21.,a)+r.w*20.));
        vec3 col=mix(vec3(1.,.86,.5),vec3(1.,.42,.08),smoothstep(0.,.3,k)); col=mix(col,vec3(.85,.13,.02),smoothstep(.45,1.,k));
        q=vec4(col,1.)*glow*(kind.y>.5?.34:1.); soft=kind.y>.5?1.:0.;
      } else {
        float big=step(.4,r.z), z=mix(.62,1.,big), side=a<.5?-1.:1.;
        vec2 o=mix(vec2(867.,566.),vec2(1222.,592.),big);
        float sp=mix(70.,300.,b*b+.1)*z, vy=mix(12.,95.,e*e)*z, g=150.*z;
        p=o+vec2(side*(6.+sp*T*(1.-.3*k)),-(vy*T-.5*g*T*T)); p.y=min(p.y,o.y+9.*z);
        v=normalize(vec2(side*sp,-(vy-g*T))+1e-3);
        size=mix(1.2,2.7,r.w)*z;
        vec3 col=e>.86?vec3(1.,.55,.2):mix(vec3(.42,.29,.2),vec3(.95,.8,.62),r.w);
        float al=(1.-k)*smoothstep(0.,.08,k)*.8; q=vec4(col*al,al); soft=2.;
      }
      P=p; dir=v; tint=q;
      gl_Position=vec4(p.x/750.-1.,1.-p.y/422.,0.,1.); gl_PointSize=max(size*scale*2.2,2.);
    }`.replace('float h(float', 'float ss(float k){ return smoothstep(0.,.06,k)*(1.-smoothstep(.55,1.,k)); }\n    float h(float')
  const POINT_FS = `
    precision highp float; uniform sampler2D mask; varying vec4 tint; varying vec2 dir; varying float soft; varying vec2 P;
    void main(){
      vec2 q=(gl_PointCoord-.5)*2.; float along=dot(q,dir), across=dot(q,vec2(-dir.y,dir.x));
      float g=soft>.5&&soft<1.5?exp(-dot(q,q)*3.2)-.04:exp(-(along*along*2.6+across*across*11.))-.03;
      if(soft>1.5) g*=1.-texture2D(mask,P/vec2(1500.,844.)).g;
      gl_FragColor=tint*max(g,0.);
    }`

  // Smoke: the photo's sky carried up and to the right. Two overlapping passes, so it never stretches or jumps.
  const SMOKE_FS = NOISE + `
    uniform sampler2D photo;
    float two(vec2 p){ return .67*n2(p)+.33*n2(p*2.03+17.1); }
    vec3 at(vec2 p){ return texture2D(photo,p/vec2(1500.,844.)).rgb; }
    void main(){
      float show=texture2D(mask,P/vec2(1500.,844.)).b;
      if(show<.004){ gl_FragColor=vec4(0.); return; }
      vec2 wind=vec2(7.5,-13.), q=(P-wind*t*1.25)*.013;
      vec2 curl=(vec2(two(q+vec2(0.,t*.05)),two(q+vec2(31.,-t*.05)))-.5)*30.;
      float per=9., off=n2(P*.0065)*.45, a=fract(t/per+off), b=fract(a+.5);
      vec3 c=mix(at(P+curl-wind*(a-.5)*per),at(P+curl-wind*(b-.5)*per),abs(a-.5)*2.);
      float dark=1.-ss(.22,.55,dot(c,vec3(.3,.59,.11)));
      float fold=two(q*1.5+curl*.03)-two(q*1.5+curl*.03+vec2(.4,-.3)); // rolls, lit from the right
      c*=1.+fold*1.1*dark; c+=vec3(.042,.039,.037)*max(fold,0.)*2.*dark;
      gl_FragColor=vec4(c*show,show);
    }`

  function program(gl, vs, fs) {
    const p = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s))
    }
    gl.linkProgram(p)
    const loc = {}
    return { p, u: (name) => (loc[name] ??= gl.getUniformLocation(p, name)), a: (name) => gl.getAttribLocation(p, name) }
  }
  function texture(gl, unit, image, repeat) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    if (image.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, image.data)
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  }
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

  let fire, glow, lamp, plume, dust, points, quadBuf, pointBuf, counts
  function quad(gl) {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    return b
  }
  let smoke
  function setupSmoke(maskImage, grey) {
    smokeCanvas.width = SMOKE.width; smokeCanvas.height = Math.round((SMOKE.width * H) / W)
    smoke = program(sky, QUAD, SMOKE_FS); sky.useProgram(smoke.p)
    texture(sky, 0, { data: grey }, true); texture(sky, 1, maskImage, false); texture(sky, 2, smokeImage, false)
    sky.uniform1i(smoke.u('noise'), 0); sky.uniform1i(smoke.u('mask'), 1); sky.uniform1i(smoke.u('photo'), 2)
    quad(sky); const a = smoke.a('a'); sky.enableVertexAttribArray(a); sky.vertexAttribPointer(a, 2, sky.FLOAT, false, 0, 0)
    sky.viewport(0, 0, smokeCanvas.width, smokeCanvas.height)
  }
  function drawSmoke() { // only the two columns of smoke
    if (!smoke || narrow.matches) return
    sky.uniform1f(smoke.u('t'), time * SMOKE.speed)
    for (const b of [[0, 0, 500, 450], [540, 0, 980, 450]]) { sky.uniform4f(smoke.u('box'), ...b); sky.drawArrays(sky.TRIANGLE_STRIP, 0, 4) }
  }
  function setup(maskImage) {
    fire = program(gl, QUAD, FIRE_FS); glow = program(gl, QUAD, GLOW_FS); lamp = program(gl, QUAD, LAMP_FS); plume = program(gl, QUAD, PLUME_FS)
    dust = program(gl, QUAD, DUST_FS); points = program(gl, POINT_VS, POINT_FS)
    seed = 7
    const grey = new Uint8Array(65536).map(() => rnd() * 256)
    texture(gl, 0, { data: grey }, true)
    texture(gl, 1, maskImage, false)
    texture(gl, 2, lightsImage, false)
    texture(gl, 3, hullImage, false)
    quadBuf = quad(gl)
    if (sky) setupSmoke(maskImage, grey)
    const list = []
    const add = (n, kind, big) => { for (let i = 0; i < n; i++) list.push(rnd(), rnd(), rnd(), rnd(), kind, big) }
    add(DUST.grains, 2, 0); add(EMBERS.count, 1, 0); add(EMBERS.big, 1, 1)
    counts = [DUST.grains, EMBERS.count + EMBERS.big]
    pointBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  let time = 40 // start with everything in full swing
  function use(prog) {
    gl.useProgram(prog.p); gl.uniform1f(prog.u('t'), time)
    gl.uniform1i(prog.u('noise'), 0); gl.uniform1i(prog.u('mask'), 1)
    if (prog === points) return
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf)
    const a = prog.a('a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0)
  }
  const box = (prog, ...b) => { gl.uniform4f(prog.u('box'), ...b); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
  function light(x, y, rx, ry, r, g, b, s) {
    gl.uniform4f(glow.u('at'), x, y, rx, ry); gl.uniform4f(glow.u('tint'), r, g, b, s)
    box(glow, x - rx * 1.4, y - ry * 1.4, x + rx * 1.4, y + ry * 1.4)
  }
  function specks(from, n) {
    use(points); gl.uniform1f(points.u('scale'), canvas.width / W)
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuf)
    const r = points.a('r'), k = points.a('kind')
    gl.enableVertexAttribArray(r); gl.enableVertexAttribArray(k)
    gl.vertexAttribPointer(r, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(k, 2, gl.FLOAT, false, 24, 16)
    gl.drawArrays(gl.POINTS, from, n)
  }
  let odd = false
  function draw(all = true) {
    odd = !odd; if (all || odd) drawSmoke()
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    const F = FIRE.strength, J = PLUME.strength
    use(glow)
    light(22, 372, 190, 130, 0.3 * F, 0.1 * F, 0.02 * F, 1) // fire on the smoke and the wreck
    light(172, 446, 92, 44, 0.3 * F, 0.12 * F, 0.02 * F, 5)
    light(150, 470, 210, 26, 0.13 * F, 0.045 * F, 0.01 * F, 9) // and on the sand
    if (!narrow.matches) lightEngines(J)
    drawFire(F)
    if (!narrow.matches) drawEngines(J)
    drawLamps()
    if (!narrow.matches) specks(0, counts[0])
    specks(counts[0], narrow.matches ? counts[1] >> 1 : counts[1])
  }
  function lightEngines(J) {
    light(1217, 512, 62, 34, 0.3 * J, 0.075 * J, 0.035 * J, 13) // hot nozzles
    light(867, 522, 40, 22, 0.28 * J, 0.07 * J, 0.03 * J, 17)
    light(1222, 590, 150, 30, 0.34 * J, 0.17 * J, 0.08 * J, 13) // ground under them
    light(867, 566, 84, 17, 0.34 * J, 0.17 * J, 0.08 * J, 17)
    light(1120, 300, 46, 40, 0.2 * J, 0.19 * J, 0.2 * J, 21) // wing thruster
    light(672, 236, 18, 14, 0.2 * J, 0.13 * J, 0.12 * J, 25) // second ship
  }
  function drawLamps() {
    use(lamp); gl.uniform1i(lamp.u('lights'), 2); gl.uniform1i(lamp.u('hull'), 3)
    const edge = (W * host.clientWidth) / canvas.clientWidth, ease = (v) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v) }
    const { step: gap, hold, period } = LAMPS
    for (const [x, y, rx, ry, delay, step, kind, fx, fy, much, surface] of LAMP_LIST) {
      if (x - 40 > edge) continue // off screen on phones
      const s = (time - step * gap - delay + period * 2) % period
      const on = still.matches ? 1 : ease(s / 0.06) * (1 - ease((s - hold) / 0.18))
      if (!on) continue
      gl.uniform4f(lamp.u('at'), x, y, rx, ry); gl.uniform1f(lamp.u('on'), on * LAMPS.glow); gl.uniform1f(lamp.u('kind'), kind)
      gl.uniform4f(lamp.u('flood'), fx, fy, much * LAMPS.flood, surface)
      const w = Math.max(rx * 2, rx + 16, fx), h = Math.max(ry * 2, ry + 16, fy)
      box(lamp, x - w, y - h, x + w, y + h)
    }
  }
  function drawFire(F) {
    use(fire)
    gl.uniform4fv(fire.u('lobe'), [-6, 34, 118, 402, 30, 28, 84, 400, 58, 17, 52, 398, 6, 20, 70, 404])
    gl.uniform3f(fire.u('look'), 1, 1, F); box(fire, -10, 235, 120, 412)
    gl.uniform4fv(fire.u('lobe'), [159, 9, 50, 457, 172, 12, 27, 457, 188, 6, 38, 455, 199, 8, 17, 455])
    gl.uniform3f(fire.u('look'), 2, 0, F); box(fire, 136, 390, 218, 463)
  }
  function drawEngines(J) { // dust and engine flames
    use(dust)
    gl.uniform3f(dust.u('src2'), DUST.opacity * 0.92, DUST.speed, 1)
    gl.uniform4f(dust.u('src'), 867, 566, 0.62, 31); box(dust, 685, 480, 1055, 605)
    gl.uniform3f(dust.u('src2'), DUST.opacity, DUST.speed, 1)
    gl.uniform4f(dust.u('src'), 1222, 590, 1.05, 3); box(dust, 915, 440, 1500, 645)
    use(plume)
    gl.uniform4f(plume.u('jet'), 867, 527, 10.5, 40); gl.uniform3f(plume.u('jet2'), 0, 40, J); box(plume, 840, 515, 895, 585)
    gl.uniform4f(plume.u('jet'), 1217.5, 517, 18, 74); gl.uniform3f(plume.u('jet2'), 5, 60, J); box(plume, 1170, 500, 1270, 610)
  }

  let ready = false, seen = false, raf = 0, last = 0
  function fit() {
    const w = Math.min(narrow.matches ? 900 : W, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)))
    if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round((w * H) / W) }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame)
    const step = 1000 / FPS
    if (now - last < step - 2) return
    const dt = Math.min(now - last, 100); last = now - ((now - last) % step > step - 2 ? 0 : (now - last) % step)
    time += dt / 1000
    if (time > 2000) time = 40
    draw(false)
  }
  function sync() {
    if (!ready) return
    const go = seen && !still.matches && !root.matches('.paused, .away')
    if (go && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
    else if (!go && raf) { cancelAnimationFrame(raf); raf = 0 }
    if (!go) draw()
  }
  const maskImage = new Image()
  maskImage.src = window.RESCUE_IMAGES.mask
  const lightsImage = new Image()
  lightsImage.src = window.RESCUE_IMAGES.lights
  const hullImage = new Image()
  hullImage.src = window.RESCUE_IMAGES.hull
  const smokeImage = new Image()
  if (sky) smokeImage.src = window.RESCUE_IMAGES.smoke
  const start = () => { setup(maskImage); fit(); ready = true; draw(); canvas.classList.add('on'); if (smoke) smokeCanvas.classList.add('on'); sync() }
  Promise.all([maskImage.decode(), lightsImage.decode(), hullImage.decode(), sky && smokeImage.decode()]).then(start, () => {})
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; cancelAnimationFrame(raf); raf = 0 })
  canvas.addEventListener('webglcontextrestored', start)
  if (sky) smokeCanvas.addEventListener('webglcontextlost', () => { smoke = null; smokeCanvas.classList.remove('on') }) // the photo shows instead
  new ResizeObserver(() => { fit(); if (ready && !raf) draw() }).observe(canvas)
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync() }).observe(host)
  new MutationObserver(sync).observe(root, { attributeFilter: ['class'] })
  still.addEventListener('change', sync)
  narrow.addEventListener('change', () => { fit(); if (ready) draw() })
})()
