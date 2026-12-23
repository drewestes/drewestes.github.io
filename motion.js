(() => {
const find = selector => document.querySelector(selector);
const root = document.documentElement;
const article = find('#article');
const hero = find('.hero');
const trail = find('.trail');
const ridge = find('.ridge');
const surface = find('.terrain');
const leafLeft = find('.left');
const leafRight = find('.right');
const birds = find('.birds');
const sun = find('.sun');
const copy = find('.hero-copy');
const bar = find('.bar');
const motion = find('#motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width:760px),(max-aspect-ratio:4/5)');
const shortLandscape=matchMedia('(orientation:landscape) and (min-width:540px) and (max-height:510px)');
const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(x, high));
const mix = (x, y, k) => x + (y - x) * k;
function smooth(t) { t = clamp(t); return t*t*(3-2*t); }

// A shallow relief mesh lets the riverbanks pass the viewer faster than the distant cliffs.
function relief(surface,ridge,falls=false) {
  const gl = surface.getContext('webgl', {alpha:true, antialias:false, depth:false, preserveDrawingBuffer:false});
  if (!gl) return null;
  const program = gl.createProgram();
  function add(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  add(gl.VERTEX_SHADER,`
    attribute vec2 uv;
    uniform vec4 frame;
    uniform vec2 camera;
    varying vec2 map;
    void main() {
      map = uv;
      float nearBank = smoothstep(.63, 1., uv.y);
      float ridge = smoothstep(.20, .76, uv.y + .30 * (uv.x - .7));
      float depth = .11 * ridge + .28 * nearBank;
      float distanceToEye = 1.0 - depth * camera.y;
      vec2 screen = frame.xy + frame.zw * uv;
      vec2 p = screen - vec2(.5, .94);
      p.x -= depth * camera.x;
      p /= distanceToEye;
      p += vec2(.5, .94);
      gl_Position = vec4((p.x * 2. - 1.) * distanceToEye, (1. - p.y * 2.) * distanceToEye, 0., distanceToEye);
    }`);
  add(gl.FRAGMENT_SHADER,falls ? `
    precision highp float;
    uniform sampler2D landscape;
    uniform float flow;
    varying vec2 map;
    void main(){
      vec3 paper = texture2D(landscape,map).rgb;
      float t = clamp(map.y*1.44,0.,1.);
      float pool = smoothstep(.68,.765,map.y)*smoothstep(.06,.21,paper.g-paper.r);
      float center = .627 - .030 * t;
      float spray = 1. - smoothstep(.012,.042,abs(map.x-center));
      float white = smoothstep(.42,.84,paper.r);
      float curtain = white * spray * (1. - smoothstep(.57,.68,map.y));
      float eddy = sin(map.x*58. + flow*1.6)*cos(map.y*112. + flow);
      float wake = sin(map.y*334.+eddy*4.+flow*2.2);
      vec2 shift = vec2(.0013 * eddy, .0024 * wake) * pool;
      shift.y += .006 * curtain * sin(148.*map.y - flow*10. + sin(map.x*804.));
      vec3 ink = texture2D(landscape,map + shift).rgb;
      float cascade = sin(83.*map.y-flow*11.+sin(1555.*map.x))*
                      sin(map.y*143.-flow*17.+sin(map.x*2705.+map.y*97.));
      ink += vec3(.13,.11,.09)*curtain*cascade;
      ink += vec3(.075,.066,.046) * wake * pool * eddy;
      gl_FragColor = vec4(ink,1.);
    }` : `
    precision mediump float;
    uniform sampler2D landscape;
    uniform float flow;
    varying vec2 map;
    void main() {
      vec3 ink = texture2D(landscape, map).rgb;
      // Water only: the bright cataract follows a shallow curve in the print.
      float t = clamp((map.y-.369)/.25,0.,1.);
      float center = .853 - .018*sqrt(t) - .009*t;
      float mist = 1.-smoothstep(.003,.013,abs(map.x-center));
      mist *= smoothstep(.36,.40,map.y)*(1.-smoothstep(.59,.64,map.y));
      float light = smoothstep(.53,.89,ink.r);
      float foam = sin(map.y*163.-flow*9.+sin(map.x*953.))*sin(map.x*1722.+map.y*97.-flow*2.);
      ink += vec3(.11,.09,.07)*light*mist*foam;
      float river = smoothstep(.89,.97,map.y) * smoothstep(.10,.26,ink.b-ink.r);
      float reflection = sin(662.*map.y+3.*sin(57.*map.x+flow)+flow*2.);
      ink += vec3(.05,.04,.025) * river * reflection;
      float edge = smoothstep(0.,.08,map.y);
      gl_FragColor = vec4(ink * edge,edge);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const points = [];
  const columns = falls ? 1 : (handheld ? 56 : 96), rows = falls ? 1 : (handheld ? 44 : 70);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const x = i/columns, y = j/rows, x1 = (i+1)/columns, y1 = (j+1)/rows;
      points.push(x,y,x1,y,x1,y1, x,y,x1,y1,x,y1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program,'uv');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location,2,gl.FLOAT,false,0,0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ridge);
  for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
  const bounds = gl.getUniformLocation(program,'frame');
  const move = gl.getUniformLocation(program,'camera');
  const flow = gl.getUniformLocation(program,'flow');
  return (x,y,w,h,pan,forward,time) => {
    gl.viewport(0,0,surface.width,surface.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(bounds,x,y,w,h);
    gl.uniform2f(move,pan,forward);
    gl.uniform1f(flow,time);
    gl.drawArrays(gl.TRIANGLES,0,points.length/2);
  };
}

const menu=find('#menu'), nav=find('#navigation');
const links=Array.from(nav.querySelectorAll('a'),link=>({link,section:find(link.hash)}));
const water=find('#water'), cataract=find('.falls .scene');
const tiger=find('.tiger'), fronds=find('.hideout');
fronds.src=leafRight.src;
root.style.setProperty('--palm','url("'+leafRight.src+'")');
const lagoon=find('.lagoon');
const scenes=Array.from(document.querySelectorAll('.panorama'),scene=>({
    scene, print:scene.querySelector('.print'), focus:Number(scene.dataset.focus), drift:scene.classList.contains('jungle') ? .75 : 1
}));
const stillScene = .64;
let flowTime=0, mesh=null, cascade=null, width,height,phone,handheld,stage,restHeight;
let still=reduced.matches, frameId=0, oldTime=0, px=0,py=0,progression=0;
let waterFrame=0, animateWater=false, timer=0;
const target={x:0,y:0,scroll:0};
function request(){ if (!frameId) frameId=requestAnimationFrame(render); }
function place(element,x,y) {
  element.style.left = x*100 + '%';
  element.style.top = y*100 + '%';
}
function sizeCanvas(node,w,h,maxW,maxH){
  const ratio=Math.min(devicePixelRatio || 1,1.8,maxW/w,maxH/h);
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(node.width!==W) node.width=W;
  if(node.height!==H) node.height=H;
}
function resizeScene(){
  if(find("#front").hidden) return;
  width=hero.clientWidth; height=hero.clientHeight; phone=small.matches && !shortLandscape.matches;
  handheld=small.matches || shortLandscape.matches;
  stage=Math.max(1,trail.offsetHeight-height);
  restHeight=phone ? clamp((height-copy.offsetTop-copy.offsetHeight-12)/height,.30,.61) : .91;
  sizeCanvas(surface,width,height,handheld ? 1440 : 2400,handheld ? 1440 : 2048);
  // The browser can composite the fallback ridge without resizing the image.
  if(handheld){
    ridge.style.inset='0 auto auto 0';
    ridge.style.width='100%'; ridge.style.height='100%';
    ridge.style.transformOrigin='0 0';
    sun.style.left=birds.style.left='0';
    sun.style.top=birds.style.top='0';
  }else{
    ridge.style.inset='';ridge.style.transform='';
    ridge.style.transformOrigin='';
  }
  for(const sc of scenes){
    const {scene,print,focus}=sc, w=scene.clientWidth,h=scene.clientHeight;
    const W=Math.ceil(Math.max(w*1.12,h*3*1.17));
    print.style.width=W+'px';
    print.style.left='0';
    sc.dx=Math.min((W-w)*.36,W*.038);
    sc.dy=Math.min((W/3-h)*.41,h*.122);
    sc.x=clamp(.5*w-W*focus,w-W+sc.dx,-sc.dx);
    if(scene.classList.contains('falls')) sizeCanvas(water,W,W/3,1960,660);
  }
  request();
}
// Make three soft-edged ink washes once. Scrolling moves the layers without
// generating new noise every frame. Distances are relative to the illustration.
const skyMist=find('.crosswind'), sprayMist=find('.plume'), lowMist=find('.roll');
const whiteout=find('.whiteout');
function paintMist(canvas,seed,kind){
  if(handheld){
    canvas.width=Math.round(canvas.width*.56);
    canvas.height=Math.round(canvas.height*.56);
  }
  let rand=seed;
  function random(){rand=(Math.imul(rand,1664525)+1013904223)>>>0;return rand/4294967296}
  const lattice=Float32Array.from({length:16384},()=>random()-.5);
  function field(x,y){
    const i=Math.floor(x), j=Math.floor(y),u=x-i,v=y-j;
    const k=u*u*(3-2*u),t=v*v*(3-2*v);
    const a=(j&127)*128,b=((j+1)&127)*128;
    const c=i&127,d=(i+1)&127;
    return mix(mix(lattice[a+c],lattice[a+d],k),mix(lattice[b+c],lattice[b+d],k),t);
  }
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const bitmap=ctx.createImageData(w,h),data=bitmap.data;
  for(let j=0;j<h;j++){
    for(let i=0;i<w;i++){
      const u=i/w, v=j/h;
      const x=2*u-1, y=2*v-1;
      let f=0, a=1, freq=1;
      for(let z=0;z<6;z++){
        f+=a*field(21+u*9.4*freq,12+v*4.6*freq);
        freq*=2.08;a*=.53;
      }
      const grain=random()-.5;
      const dent=.28*f+.050*grain;
      const edge=1-smooth((Math.abs(x)-.67)/.33);
      const base=1-smooth((Math.abs(y)-.71)/.29);
      let density;
      if(kind===0){
        const curve=y+.08*Math.sin(5*x)-.09*x;
        density=.82-1.2*curve*curve-1.15*x*x+dent*1.65;
      }else if(kind===1){
        const curve=y-.48*Math.abs(x);
        density=.95-curve*curve-1.3*x*x+dent*1.6;
      }else{
        const curve=y+.11*Math.sin(6*x)+.04*Math.sin(16*x);
        density=.88-.88*curve*curve-.94*x*x+dent*1.45;
      }
      const alpha=smooth((density+.17)/.998)*edge*base;
      const shade=5*f+12*grain;
      const pos=(j*w+i)*4;
      data[pos]=253+shade;data[pos+1]=252+shade;data[pos+2]=244+shade;
      data[pos+3]=255*alpha;
    }
  }
  ctx.putImageData(bitmap,0,0);
}
// Build one wash per idle turn. A swipe no longer has to rasterize all
// three textures before rendering a single frame of the landscape.
const washes=[[skyMist,3608,0],[sprayMist,198,1],[lowMist,4672,2]];
let preparing=false;
function prepareMist(){
  if(still || preparing || !washes.length) return;
  preparing=true;
  const run=()=>{
    preparing=false;
    if(still) return;
    paintMist(...washes.shift());
    request();
    prepareMist();
  };
  if('requestIdleCallback' in window) requestIdleCallback(run,{timeout:320});
  else setTimeout(run,20);
}
function billow(layer,x,y,w,h,alpha){
  if(alpha<=0){layer.style.opacity='0';return}
  layer.style.opacity=clamp(alpha);
  layer.style.transform='translate3d('+(100*x)+'%,'+(100*y)+'%,0) scale('+w+','+h+') translate(-50%,-50%)';
}
function fog(t,sx,sy,footX,footY){
  if(still || t<=.08){
    for(const el of [skyMist,sprayMist,lowMist,whiteout]) el.style.opacity='0';
    return;
  }
  const past=smooth((scrollY-stage)/(.64*height));
  const across=smooth((t-.12)/.67);
  const cover=smooth((t-.12)/.23)*(1-.67*smooth((t-.58)/.4));
  billow(skyMist,sx+mix(-.84,.54,across),sy+.015+(phone?.05:0),
         phone?1.62:1.46,phone?.22:.31,cover);
  const drift=handheld ? smooth((t-.23)/.69) : smooth((t-.32)/.68);
  const rise=handheld ? smooth((t-.42)/.50) : smooth((t-.55)/.45);
  const spread=drift+.44*past;
  billow(sprayMist,footX,footY+.017+.036*rise-.08*past,
         (phone?.13:.07)+(phone?1.48:1.04)*spread,.04+.32*spread, .88*drift);
  billow(lowMist,footX-(.09+.08*past)*rise,footY+.065+.09*rise-.08*past,
         .19+2.37*spread,.10+.50*spread, .93*rise);
  whiteout.style.opacity=Math.min(1,rise+past);
  whiteout.style.transform='translate3d(0,'+(32*(1-rise)-5.6*past)+'%,0)';
}
function paint(){
  const travel=handheld ? smooth(progression) : Math.pow(smooth(progression),1.22);
  const zoom=1+travel*1.27, pan=mix(.55,.97,travel);
  const initialW=phone?Math.max(1.19,restHeight*height/width*1.67):1.105;
  const x0=phone?.79-initialW*.786:-(initialW-1)*.55;
  const h1=phone?1.73:2.18;
  const w1=phone?Math.max(3,h1*height/width*1.68):2.79;
  const wide=mix(initialW,w1,travel), high=mix(restHeight,h1,travel);
  const margin=Math.min(.052,(wide-1)*.47);
  const eyeFade=1-.83*travel;
  const x=clamp(mix(x0,(phone?.536:.584)-w1*.825,travel)-px*.011*eyeFade,1+margin-wide,-margin);
  const y=mix(1.018-restHeight,.663-h1*.613,travel)+py*.006*eyeFade;
  const pan3d=(pan-.5)*.32+px*.035*eyeFade,depth=(zoom-1)*.49;
  if(mesh){
    mesh(x,y,wide,high,pan3d,depth,flowTime+travel*4.25);
  }else if(handheld){
    ridge.style.transform=`translate3d(${x*width}px,${y*height}px,0) scale(${wide},${high})`;
  }else{
    place(ridge,x,y);
    ridge.style.width=wide*100+'%';
    ridge.style.height=high*100+'%';
  }
  // Track the point where the painted falls meet the forest through the
  // same perspective projection as the vertex shader and the flat fallback.
  const d=mesh?.11*smooth((.613+.3*(.825-.70)-.20)/.56):0;
  const footX=(x+wide*.825-.5-d*pan3d)/(1-d*depth)+.5;
  const footY=(y+high*.613-.94)/(1-d*depth)+.94;
  const sunX=mix(phone?.395:x0+initialW*.633,phone?.03:.33,travel)+px*.006*eyeFade;
  const sunY=mix(1.018-restHeight+restHeight*(phone?.245:.192),-.065,travel)+py*.005;
  const birdX=sunX-(phone?.255:.122)-travel*.21-px*.011;
  const birdY=sunY+.052-.19*travel-py*.013;
  if(!handheld){
    place(sun,sunX,sunY);
    place(birds,birdX,birdY);
  }
  const offset=(x,y)=>handheld ? `translate3d(${width*x}px,${height*y}px,0) ` : '';
  sun.style.transform=offset(sunX,sunY)+'translate(-50%,-50%) scale('+(1+travel*.18)+')';
  sun.style.opacity=1-smooth((travel-.36)/.23);
  birds.style.transform=offset(birdX,birdY)+'rotate('+(-10*travel)+'deg) scale('+(1+.28*travel)+')';
  birds.style.opacity=1-smooth((travel-.4)/.25);
  fog(travel,sunX,sunY,footX,footY);
  const reach = Math.min(1.35,travel*1.45);
  const side = reach*.92;
  const near = px*2.6;
  leafLeft.style.transform = 'translate3d('+(-side*43-reach*34-near)+'vw,'+(reach*11-py*1.7)+'vh,'+(reach*175)+'px) rotateY('+(px*5+reach*16)+'deg) rotate('+(-reach*11-py*1.4)+'deg)';
  leafRight.style.transform = 'translate3d('+(Math.max(0,-side)*32+reach*22-near*1.3)+'vw,'+(reach*22-py*2.5)+'vh,'+(reach*184)+'px) rotateY('+(-reach*20+px*7)+'deg) rotate('+(reach*14+px*1.7)+'deg)';
  const fade = smooth((progression-.035)/.46);
  const hidden = fade>.97;
  copy.style.opacity = 1-fade;
  copy.style.transform = 'translate3d('+(-fade*8)+'vw,'+(phone?0:-50)+'%,0) translateY('+(-fade*12)+'vh)';

  copy.inert=hidden;
}

// Small changes in wing angle, scale and spacing give each bird its own flight.
function flight(container, sunset=false){
  const NS='http://www.w3.org/2000/svg';
  const formation=[[0,0,1],[-.055,.046,.78],[-.083,-.01,.54],[.045,-.064,.76],[.094,-.02,.49]];
  const group=formation.map(([x,y,k],i)=>{
    const icon=document.createElementNS(NS,'svg');
    icon.setAttribute('viewBox','0 0 60 40');
    const shape=document.createElementNS(NS,'path');
    icon.append(shape);
    container.append(icon);
    return p=>{
      const t=p*(1.04-.06*k)+i*.002;
      const f=Math.sin(24*t+1.73*i);
      const arc=Math.sin(Math.PI*(t-.05));
      const posX=sunset ? .33+.39*t+x : .25+.41*t+x;
      const posY=(sunset?.4:.41)+y-.15*arc+.014*Math.sin(15*t+i);
      const tip=13-13*f;
      shape.setAttribute('d','M0 '+tip+' Q17 '+(10-6*f)+' 29 21 Q42 '+(13-8*f)+' 60 '+(tip+3)+' Q43 '+(17-3*f)+' 32 26 L26 29 26 25 Q16 '+(14-3*f)+' 0 '+tip);
      place(icon,posX,posY);
      icon.style.transform='translate(-50%,-50%) scale('+(k*(.81+.34*t))+') rotate('+(-10+21*Math.sin(6*t+i))+'deg)';
    };
  });
  return p=>group.forEach(draw=>draw(p));
}
const canyonBirds=flight(find('.ravine .flock')), sunsetBirds=flight(find('.lagoon .flock'),true);

// Preserve the actual foreground foliage in front of the moving tiger.
async function undergrowth(){
  const forest=find('.jungle .scene'), cover=find('.ferns');
  await forest.decode();
  cover.width=forest.naturalWidth; cover.height=forest.naturalHeight;
  const ctx=cover.getContext('2d');
  ctx.drawImage(forest,0,0);
  const mask=ctx.createLinearGradient(0,0,0,cover.height);
  mask.addColorStop(.616,'#0000'); mask.addColorStop(.662,'#0001');
  mask.addColorStop(.723,'#000d'); mask.addColorStop(.75,'#000');
  ctx.globalCompositeOperation='destination-in';
  ctx.fillStyle=mask;
  ctx.fillRect(0,0,cover.width,cover.height);
}
undergrowth().catch(()=>{});
function localProgress(rect){
  return still ? stillScene : clamp((innerHeight-rect.top)/(innerHeight+rect.height));
}
function updateScenery(now,rects,lagoonRect){
  let flowing=false;
  scenes.forEach(({scene,print,dx,dy,x,drift},i)=>{
    const rect=rects[i];
    if(rect.top>innerHeight+80 || rect.bottom< -80) return;
    const p=localProgress(rect), step=2*p-1;
    const moveX=x-step*dx*drift, moveY=step*dy;
    print.style.transform='translate3d('+moveX+'px,calc(-50% + '+moveY+'px),0) scale('+(1+.047*p)+')';
    if(scene.classList.contains('falls') && cascade){
      flowing=!still && rect.top<innerHeight && rect.bottom>0;
      if(!waterFrame || !flowing || now-waterFrame>36) {
        cascade(0,0,1,1,0,0,flowTime+p*2);
        waterFrame=now;
      }
    }
    if(scene.classList.contains('jungle')){
      const show=smooth((p-.126)/.57);
      tiger.style.transform='translate3d('+(34*(1-show)-4)+'%,'+(18*(1-show)-4)+'%,0) rotate('+(4*(1-show)-3*show)+'deg)';
      fronds.style.transform='translate3d('+(-22*(1-show)-8)+'%,'+(-6*(1-show))+'%,0) rotate('+(7*show-5)+'deg)';
    }
    if(scene.classList.contains('ravine')) canyonBirds(p);
  });
  if(lagoonRect.top<innerHeight+60){
    const p=still ? .72 : clamp((innerHeight-lagoonRect.top)/lagoonRect.height);
    lagoon.querySelector('.scene').style.transform='scale('+(1+.066*p)+') translateX('+(-.95*p)+'%)';
    sunsetBirds(p);
  }
  animateWater=flowing;
}
function toggleNav(open){
  nav.classList.toggle('open',open);
  menu.setAttribute('aria-expanded',String(open));
}
function updateBar(scrolled,positions,atBottom){
  const compact=scrolled > (still ? .095*height : stage+.22*height);
  const depart=!compact && !still && target.scroll>.31;
  bar.classList.toggle('depart',depart);
  bar.classList.toggle('compact',compact);
  bar.inert=depart;
  if(depart && nav.classList.contains('open')) toggleNav(false);
  let active=-1;
  positions.forEach((rect,i)=>{if(rect.top<innerHeight*.34) active=i});
  if(atBottom) active=positions.length-1;
  links.forEach(({link},i)=>{
    if(i===active){
      if(!link.hasAttribute('aria-current')) link.setAttribute('aria-current','location');
    }else link.removeAttribute('aria-current');
  });
}
function render(now){
  frameId=0;
  clearTimeout(timer);
  if(document.hidden || article.open || find("#front").hidden) return;
  const rects=scenes.map(({scene})=>scene.getBoundingClientRect());
  const lagoonRect=lagoon.getBoundingClientRect();
  const positions=links.map(({section})=>section.getBoundingClientRect());
  const scrolled=Math.max(0,window.scrollY);
  const atBottom=scrolled+innerHeight>=root.scrollHeight-4;
  target.scroll=still?0:clamp(scrolled/stage);
  const dt=clamp(now-oldTime,1,65);
  oldTime=now;
  if(animateWater && !still) flowTime=(flowTime+dt/1000)%628.3185;
  const speed=still?1:1-Math.exp(-dt/61);
  const chase=(v,goal,a)=>Math.abs(v-goal)<.0006 ? goal : mix(v,goal,a);
  if(scrolled<trail.offsetHeight+10){
    // Soften uneven touch events but keep the camera within 3% of the
    // finger. Finish the fade before the sticky artwork leaves the viewport.
    if(handheld){
      const eased=chase(progression,target.scroll,1-Math.exp(-dt/30));
      progression=clamp(eased,target.scroll-.03,target.scroll+.03);
    }else progression=chase(progression,target.scroll,Math.min(1,speed*1.62));
    px=chase(px,target.x,speed); py=chase(py,target.y,speed);
    paint();
    if(progression!==target.scroll || px!==target.x || py!==target.y) request();
  }else{
    progression=target.scroll;
    copy.inert=false;
  }
  updateBar(scrolled,positions,atBottom);
  updateScenery(now,rects,lagoonRect);
  if(animateWater && !frameId) timer=setTimeout(request,39);
}
function setMotion(value,preserve=true){
  const previous=trail.offsetHeight, y=scrollY;
  still=value;
  if(!still) prepareMist();
  root.classList.toggle('still',still);
  motion.setAttribute('aria-pressed',String(still));
  motion.title=still?'Enable motion':'Pause motion';
  motion.setAttribute('aria-label',motion.title);
  target.x=target.y=0;
  if(preserve && y>0){
    const next=trail.offsetHeight;
    const to=y<previous-height*.92 ? 0 : Math.max(0,y+next-previous);
    window.scrollTo({top:to,behavior:'instant'});
  }
  resizeScene();
  progression=still?0:clamp(scrollY/stage);
}
motion.onclick=()=>setMotion(!still);
reduced.addEventListener('change',e=>setMotion(e.matches));
hero.addEventListener('pointermove',event=>{
  if(still || event.pointerType!=='mouse') return;
  target.x=event.clientX/width*2-1; target.y=event.clientY/height*2-1;
  request();
});
hero.onpointerleave=()=>{ target.x=target.y=0; request() };
window.addEventListener('scroll',request,{passive:true});
// Mobile browser chrome can send a burst of window resize events even
// though the stable layout dimensions have not changed.
let resizeFrame=0;
window.addEventListener('resize',()=>{
  if(resizeFrame) return;
  resizeFrame=requestAnimationFrame(()=>{
    resizeFrame=0;
    if(hero.clientWidth!==width || hero.clientHeight!==height ||
       trail.offsetHeight-height!==stage || !handheld || phone!==(small.matches && !shortLandscape.matches)) resizeScene();
    else request();
  });
});
window.addEventListener('pageshow',resizeScene);
document.addEventListener('visibilitychange',request);
document.addEventListener('toggle',request,true);
setMotion(still,false);
document.fonts.ready.then(resizeScene);
async function startGL(canvas,image,falls){
  try{
    await image.decode();
    const draw=relief(canvas,image,falls);
    if(!draw) throw Error('Use print');
    if(falls){
      cascade=draw; waterFrame=0;
    }else{
      mesh=draw; paint(); ridge.hidden=true;
    }
    canvas.hidden=false;
  }catch(e){
    if(falls) cascade=null; else mesh=null;
    image.hidden=false; canvas.hidden=true;
  }
  request();
}
for(const [canvas,image,falls] of [[surface,ridge,false],[water,cataract,true]]){
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    if(falls) cascade=null; else mesh=null;
    image.hidden=false; canvas.hidden=true; request();
  });
  canvas.addEventListener('webglcontextrestored',()=>startGL(canvas,image,falls));
  startGL(canvas,image,falls);
}
const pins=Array.from(document.querySelectorAll('.pin'));
// Size the question area once for the longest line breaks at this width.
// The controls stay in place as readers go from one stop to another.
const question=find('#stop-question');
function sizeQuestions(){
  if(find("#front").hidden) return;
  const panel=find('.question-panel');
  const probes=pins.map(pin=>{
    const probe=document.createElement('p');
    probe.className='question-measure';
    probe.setAttribute('aria-hidden','true');
    probe.textContent=pin.dataset.question;
    panel.appendChild(probe);
    return probe;
  });
  const tallest=Math.max(...probes.map(el=>el.getBoundingClientRect().height));
  for(const probe of probes) probe.remove();
  if(tallest>0) question.style.minHeight=Math.ceil(tallest)+'px';
}
document.fonts.ready.then(sizeQuestions);
if('ResizeObserver' in window){
  let measuredWidth=0;
  const observer=new ResizeObserver(([entry])=>{
    const w=entry.contentRect.width;
    if(w>0 && w!==measuredWidth) sizeQuestions();
    measuredWidth=w;
  });
  observer.observe(find('.question-panel'));
}else window.addEventListener('resize',sizeQuestions);
window.addEventListener('pageshow',sizeQuestions);
matchMedia('(max-width:540px) and (max-height:740px) and (orientation:portrait)').addEventListener('change',sizeQuestions);
function selectStop(pin){
  for(const item of pins) item.setAttribute('aria-pressed',String(item===pin));
  find('#stop-title').textContent=pin.querySelector('b').textContent;
  find('#stop-question').textContent=pin.dataset.question;
  find('#current').textContent=String(pins.indexOf(pin)+1).padStart(2,'0');
  if(matchMedia('(max-width:930px),(max-aspect-ratio:4/5),(max-width:1024px) and (max-height:540px)').matches){
    const panel=find('.question-panel');
    const bounds=panel.getBoundingClientRect();
    if(bounds.bottom>innerHeight-12 || bounds.top<bar.offsetHeight){
      // When a tap brings the question back, keep its heading in view if it fits.
      const guide=find('#decision');
      const fits=bounds.bottom-guide.getBoundingClientRect().top<=innerHeight-bar.offsetHeight-12;
      (fits?guide:panel).scrollIntoView({behavior:still?'instant':'auto',block:fits?'start':'nearest'});
    }
  }
  request();
}
function cycleStop(delta){
  const current=pins.findIndex(el=>el.getAttribute('aria-pressed')==='true');
  selectStop(pins[(current+delta+pins.length)%pins.length]);
}
find('#previous').onclick=()=>cycleStop(-1);
find('#next').onclick=()=>cycleStop(1);
for(const [i,pin] of pins.entries()){
  pin.onclick=()=>selectStop(pin);
  pin.onkeydown=e=>{
    const dir=({ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1})[e.key];
    if(!dir) return;
    e.preventDefault();
    const other=pins[(i+dir+pins.length)%pins.length];
    other.focus({preventScroll:true}); selectStop(other);
  };
}
article.addEventListener('close',request);
for(const button of document.querySelectorAll('[data-story]')) {
  button.onclick=()=>{
    const body = find('#text');
    body.replaceChildren(document.getElementById(button.dataset.story).content.cloneNode(true));
    const category=body.querySelector('.kicker');
    find('#storyCategory').textContent=category.textContent;
    category.remove();
    body.querySelector('h3').id = 'storyTitle';
    const sketch=document.getElementById('drawing'+button.dataset.story.slice(-1));
    body.querySelector('h3').after(sketch.content.cloneNode(true));
    article.showModal();
    article.scrollTop = 0;
    find('.notebook-leaf').scrollTop = 0;
  };
}
find('#closeStory').onclick=()=>article.close();
article.onclick=e=>{
  const r=article.getBoundingClientRect();
  if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) article.close();
};

})();
