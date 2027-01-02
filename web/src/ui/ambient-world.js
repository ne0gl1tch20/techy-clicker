import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { WORLDS } from '../core/worlds.js';

const PALETTES = { winter:0xa9dfff,halloween:0xc39aff,summer:0xffd58b,spring:0xf2a9d0,autumn:0xe6a06c,newyear:0xffd98c,none:0x8bd9d2 };
const WORLD_SCENES = Object.freeze(Object.fromEntries(WORLDS.map(world => [world.id, world.ambient])));
const PAGE_SCENES = Object.freeze({
  home:'sky', shop:'shop', team:'team', worlds:'worlds',
  achievements:'achievements', stats:'stats', 'save-rank':'save-rank',
  wishes:'wishes', events:'events', notifications:'mailbox',
  more:'more', settings:'settings', profile:'profile', minigame:'minigame',
  slots:'slots', music:'music', minigames:'arcade',
  changelog:'changelog', about:'about', licenses:'library',
  developer:'developer'
});
export function resolveAmbientScene(worldId='home', page='home') {
  const world = WORLD_SCENES[worldId] ? worldId : 'home';
  const mode = page === 'save-rank' ? `save-rank-${world}` : (PAGE_SCENES[page] || 'dashboard');
  return { ...WORLD_SCENES[world], mode };
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function clockOf(settings) {
  if(settings?.ambientTimeMode==='manual') {
    const m=String(settings.ambientManualTime||'').match(/^([01][0-9]|2[0-3]):([0-5][0-9])$/);
    if(m)return Number(m[1])+Number(m[2])/60;
  }
  const d=new Date();
  return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;
}
function daylightAt(hour){return clamp((Math.cos((hour-12)*Math.PI/12)+1)/2,0,1);}
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    uniforms:{
      uDay:{value:.5},uAmoled:{value:0},uSeason:{value:new THREE.Color(PALETTES.none)},uWeather:{value:new THREE.Color(0x8bd9d2)},uWeatherStrength:{value:0},
      uWorldTop:{value:new THREE.Color(WORLD_SCENES.home.top)},
      uWorldBottom:{value:new THREE.Color(WORLD_SCENES.home.bottom)}
    },
    vertexShader:`varying vec3 vDir;void main(){vDir=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform float uDay;uniform float uAmoled;uniform vec3 uSeason;uniform vec3 uWeather;uniform float uWeatherStrength;uniform vec3 uWorldTop;uniform vec3 uWorldBottom;varying vec3 vDir;void main(){float h=clamp(normalize(vDir).y*.5+.5,0.0,1.0);vec3 night=mix(vec3(.008,.022,.065),vec3(.025,.055,.13),h);vec3 day=mix(vec3(.16,.43,.76),vec3(.36,.68,.94),h);day=mix(day,uWorldTop,.12);night=mix(night,uWorldBottom,.16);vec3 c=mix(night,day,uDay);if(uAmoled>.5){c=vec3(0.0);}else{float horizon=pow(1.0-abs(h-.46)*2.0,4.0);float seasonMix=.10+.13*(1.0-uDay);c=mix(c,uSeason,horizon*seasonMix);c=mix(c,uWeather,uWeatherStrength*(.12+.12*(1.0-uDay)));float zenith=smoothstep(.72,1.0,h);c=mix(c,vec3(.42,.73,.98),zenith*.08*uDay);}gl_FragColor=vec4(c,1.0);}`
  });
}
function buildPageLandmarks(scene) {
  const root=new THREE.Group(),groups={},animated=[];
  const accent=new THREE.MeshStandardMaterial({color:0x62d9df,emissive:0x62d9df,emissiveIntensity:.28,metalness:.32,roughness:.42});
  const mat=(color,emissive=0x000000,metalness=.18,roughness=.58)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:emissive? .18:0,metalness,roughness});
  const M={
    dark:mat(0x172b40),steel:mat(0x66849a,0x142b3d,.72,.32),white:mat(0xe7f1f5),
    gold:mat(0xf4bd59,0x654016,.58,.3),pink:mat(0xf28dbb,0x54233c,.22,.48),
    purple:mat(0x7969cb,0x28204d,.35,.4),green:mat(0x70c8a1,0x173d30,.25,.48),
    paper:mat(0xffe7bd),screen:mat(0x17394c,0x0b5265,.25,.3),wood:mat(0x79543e),
    cloud:mat(0xd6edf5),blue:mat(0x4f9fc4,0x163b5a,.32,.38)
  };
  const geo={
    box:new THREE.BoxGeometry(1,1,1),sphere:new THREE.SphereGeometry(1,18,12),
    cylinder:new THREE.CylinderGeometry(.5,.5,1,16),cone:new THREE.ConeGeometry(.5,1,6),
    octa:new THREE.OctahedronGeometry(1,0),torus:new THREE.TorusGeometry(1,.08,8,32),
    plane:new THREE.PlaneGeometry(1,1)
  };
  const groupFor=mode=>{
    if(!groups[mode]){groups[mode]=new THREE.Group();groups[mode].userData.animated=[];groups[mode].visible=false;root.add(groups[mode]);}
    return groups[mode];
  };
  const add=(mode,shape,material,position,scale=[1,1,1],rotation=[0,0,0],motion='')=>{
    const mesh=new THREE.Mesh(geo[shape],material);
    mesh.position.set(...position);mesh.scale.set(...scale);mesh.rotation.set(...rotation);
    mesh.userData.motion=motion;mesh.userData.baseY=position[1];mesh.userData.baseX=position[0];mesh.userData.baseRotationX=rotation[0];mesh.userData.phase=Math.random()*Math.PI*2;
    groupFor(mode).add(mesh);
    if(motion)groupFor(mode).userData.animated.push(mesh);
    return mesh;
  };
  const box=(mode,material,p,s=[1,1,1],r=[0,0,0],motion='')=>add(mode,'box',material,p,s,r,motion);
  const orb=(mode,material,p,s=[1,1,1],motion='')=>add(mode,'sphere',material,p,s,[0,0,0],motion);
  const cyl=(mode,material,p,s=[1,1,1],r=[0,0,0],motion='')=>add(mode,'cylinder',material,p,s,r,motion);
  const ring=(mode,material,p,s=[1,1,1],r=[0,0,0],motion='')=>add(mode,'torus',material,p,s,r,motion);
  const crystal=(mode,p,s=1,motion='float')=>add(mode,'octa',accent,p,[s,s*1.35,s], [0,0,0],motion);

  // HOME: a quiet digital skyline, floating islands and slow-moving cloud banks.
  for(let i=0;i<7;i++){
    const x=(i-3)*2.1,h=1.4+(i%3)*.55;
    box('sky',M.dark,[x,-3.25-(i%2)*.2,-13-Math.abs(i-3)*.45],[1.65,h,.9],[0,0,(i%2?.04:-.04)]);
    box('sky',M.steel,[x,-2.35-(i%3)*.18,-12.7-Math.abs(i-3)*.45],[1.18,.08,.7]);
    if(i%2===0)orb('sky',M.cloud,[x*.72,2.4+(i%3)*.25,-15],[1.1,.3,.55],'float');
  }
  for(let i=0;i<3;i++){ring('sky',accent,[(i-1)*3.2,1.35,-12],[.62,.62,.62],[Math.PI/2,.25*i,0],'rotate');crystal('sky',[(i-1)*3.2,-1.2,-10],.35);}
  orb('sky',M.gold,[3.8,2.7,-18],[.52,.52,.52],'float');

  // SHOP: a real display counter, lit shelves, product crates, coins and gems.
  box('shop',M.wood,[0,-2.55,-10],[7,.38,1.2]);
  for(let side of [-1,1]){
    box('shop',M.steel,[side*3.05,-.45,-11],[.22,3.7,.55]);
    for(let row=0;row<3;row++)box('shop',M.wood,[side*2.35,-1.55+row*1.05,-11],[1.35,.09,.62]);
  }
  for(let i=0;i<5;i++){
    const x=(i-2)*1.05;
    if(i%2===0){cyl('shop',M.gold,[x,-1.05,-9.6],[.48,.12,.48],[Math.PI/2,0,0],'spin');crystal('shop',[x,-.22,-9.5],.38,'float');}
    else{box('shop',M.dark,[x,-1.15,-9.6],[.62,.72,.6]);orb('shop',accent,[x,-.25,-9.5],[.28,.28,.28],'pulse');}
  }
  box('shop',M.screen,[0,.45,-11.7],[2.1,1.05,.12]);

  // TEAM: three character busts displayed on individual podiums.
  for(let i=0;i<3;i++){
    const x=(i-1)*2.45,body=[M.blue,M.pink,M.green][i];
    cyl('team',M.steel,[x,-2.65,-10],[1.35,.42,1.35]);
    cyl('team',accent,[x,-2.39,-10],[.86,.08,.86]);
    cyl('team',body,[x,-1.25,-10],[.72,1.25,.58]);
    orb('team',M.paper,[x,-.32,-10],[.46,.48,.42],'float');
    orb('team',body,[x,-.12,-10.02],[.48,.2,.44]);
    box('team',body,[x-.55,-1.15,-10],[.25,.85,.3],[0,0,-.22]);
    box('team',body,[x+.55,-1.15,-10],[.25,.85,.3],[0,0,.22]);
  }

  // WORLDS: three distinct dimensional gateways with a small planet in each.
  for(let i=0;i<3;i++){
    const x=(i-1)*3.15,colors=[M.blue,M.pink,M.purple];
    ring('worlds',colors[i],[x,.15,-12],[1.12,1.12,1.12],[0,0,0],'rotate');
    orb('worlds',colors[i],[x,.15,-12.2],[.68,.68,.42],'float');
    ring('worlds',accent,[x,.15,-11.8],[1.32,1.32,1.32],[.9,.35*i,0],'rotate');
    for(let j=0;j<3;j++)orb('worlds',M.gold,[x+Math.cos(j*2.1)*1.45,.15+Math.sin(j*2.1)*1.45,-11],[.09,.09,.09],'orbit');
  }

  // ACHIEVEMENTS: trophy cup, medals and a display plinth.
  cyl('achievements',M.dark,[0,-2.8,-11],[2.5,.35,2.1]);
  cyl('achievements',M.gold,[0,-1.65,-11],[.62,1.25,.62]);
  orb('achievements',M.gold,[0,-.72,-11],[.92,.68,.72],'float');
  ring('achievements',M.gold,[-1.15,-.72,-11],[.48,.48,.48],[0,0,0]);
  ring('achievements',M.gold,[1.15,-.72,-11],[.48,.48,.48],[0,0,0]);
  for(let i=0;i<5;i++){const x=(i-2)*1.25;ring('achievements',accent,[x,1.35+(i%2)*.3,-12],[.32,.32,.32],[Math.PI/2,0,0],'rotate');}
  for(let i=0;i<3;i++)crystal('achievements',[(i-1)*2.1,-2.05,-9.7],.3);

  // STATS: a dashboard of real chart bars, trend line, data points and a metric dial.
  box('stats',M.dark,[0,-.15,-12],[6.4,3.1,.42]);
  box('stats',M.screen,[0,-.15,-11.75],[6.05,2.75,.08]);
  for(let i=0;i<7;i++){
    const x=-2.55+i*.84,h=.55+(i%4)*.42;
    box('stats',[M.blue,M.green,M.pink,M.gold][i%4],[x,-1.25+h/2,-11.55],[.42,h,.16]);
    box('stats',M.steel,[x,-1.65,-11.53],[.52,.045,.05]);
  }
  const trendPoints=[[-2.4,.25],[-1.5,.72],[-.6,.48],[.25,1.12],[1.15,.92],[2.35,1.55]];
  for(let i=0;i<trendPoints.length;i++){
    const [x,y]=trendPoints[i];
    orb('stats',M.gold,[x,y,-11.35],[.105,.105,.105],'pulse');
    if(i<trendPoints.length-1){
      const [nx,ny]=trendPoints[i+1],dx=nx-x,dy=ny-y,length=Math.hypot(dx,dy);
      box('stats',accent,[(x+nx)/2,(y+ny)/2,-11.38],[length,.055,.055],[0,0,Math.atan2(dy,dx)]);
    }
  }
  ring('stats',M.green,[2.15,-.55,-11.3],[.58,.58,.58],[Math.PI/2,0,0],'rotate');
  ring('stats',M.gold,[2.15,-.55,-11.27],[.38,.38,.38],[Math.PI/2,0,0]);
  // SAVE RANK: three handcrafted environments with asymmetric, layered compositions.
  // TECHY WORLD: a lived-in research lab. Keep the center relatively open for the UI.
  const labWall=mat(0x203b50),labGlass=mat(0x2b7185,0x124b62,.38,.24),labFloor=mat(0x263d4d),labGlow=mat(0x59d9df,0x1a7e83,.42,.28);
  box('save-rank-home',labWall,[0,1.65,-18],[15,5.2,.35]);
  box('save-rank-home',labFloor,[0,-3.35,-12],[15,.22,14]);
  box('save-rank-home',labWall,[-7.25,-.4,-12],[.3,6,12]);
  box('save-rank-home',labWall,[7.25,-.4,-12],[.3,6,12]);
  // Panoramic rear window and a distant city, deliberately offset to the left.
  box('save-rank-home',M.dark,[-3.65,.75,-17.72],[5.25,3.35,.16]);
  box('save-rank-home',labGlass,[-3.65,.75,-17.6],[4.92,3.02,.06]);
  for(let i=0;i<8;i++){
    const x=-5.85+i*.63,h=1.05+(i%4)*.42;
    box('save-rank-home',M.blue,[x,-.6-h/2,-19.1],[.42,h,.35]);
    for(let row=0;row<3;row++)box('save-rank-home',labGlow,[x,-.55-row*.42,-18.9],[.09,.08,.035]);
  }
  // Server rack at far left, with separate status lights and cooling vents.
  box('save-rank-home',M.dark,[-6.0,-1.55,-10.2],[1.35,3.05,.9]);
  for(let row=0;row<5;row++){
    box('save-rank-home',M.steel,[-6,-.45-row*.48,-9.72],[1.12,.055,.08]);
    orb('save-rank-home',row%2?M.green:labGlow,[-6.42,-.42-row*.48,-9.62],[.055,.055,.055], 'pulse');
  }
  // Workbench and angled monitor on the right, not centered beneath the overlay.
  box('save-rank-home',M.wood,[4.8,-2.15,-9.6],[3.5,.28,1.35]);
  for(const x of [3.35,6.25])box('save-rank-home',M.steel,[x,-2.8,-9.75],[.16,1.05,.18]);
  box('save-rank-home',M.dark,[5.1,-.95,-10.1],[1.55,1.55,.18],[0,-.12,0]);
  box('save-rank-home',labGlass,[5.1,-.95,-9.98],[1.34,1.32,.035]);
  for(let i=0;i<4;i++)box('save-rank-home',labGlow,[4.68,-.55-i*.25,-9.92],[.48,.045,.025]);
  // Ceiling conduits, hanging lamps and a small potted plant in the foreground.
  box('save-rank-home',M.steel,[0,3.95,-13],[13,.16,.2]);
  for(const x of [-4.8,.1,4.4]){
    cyl('save-rank-home',M.steel,[x,3.25,-11.5],[.045,.9,.045]);
    box('save-rank-home',labGlow,[x,2.78,-11.5],[.72,.1,.42]);
  }
  cyl('save-rank-home',M.wood,[-4.25,-2.85,-7.9],[.38,.48,.38]);
  for(let i=0;i<5;i++)orb('save-rank-home',M.green,[-4.25+Math.cos(i*1.25)*.3,-2.25+Math.sin(i*1.25)*.22,-7.9],[.2,.34,.2]);
  ring('save-rank-home',labGlow,[1.55,-.1,-13.4],[.82,.82,.82],[Math.PI/2,.2,0],'rotate');
  crystal('save-rank-home',[1.55,-.1,-13.25],.38,'float');

  // CANDY WORLD: an outdoor candy valley with a winding chocolate path and lollipop grove.
  const candyGround=mat(0xd987b7,0x57213f,.08,.86),candyCream=mat(0xffe8d1),candyMint=mat(0x8ee5c7),candyBerry=mat(0xe85e9b),chocolate=mat(0x60364d,0x2c1420,.12,.38);
  orb('save-rank-candy',candyGround,[-.5,-5.15,-16],[13,3.2,2.1]);
  orb('save-rank-candy',mat(0xf2a6ce),[-6.3,-2.2,-20],[5.4,3.3,1.2]);
  orb('save-rank-candy',mat(0xb66baf),[6.4,-2.5,-21],[6,3.5,1.3]);
  // A curved-looking chocolate stream recedes into the valley.
  for(let i=0;i<5;i++)orb('save-rank-candy',chocolate,[.1+i*.38,-3.42-i*.06,-10.5-i*1.65],[.62,.09,1.65],[0,0,-.12+i*.05]);
  // Lollipop trees form two uneven groves, framing rather than crowding the center.
  for(const [x,z,s] of [[-5.8,-12,.9],[-4.6,-16,1.15],[-6.5,-19,.72],[5.5,-13,1.05],[6.5,-18,.82],[4.6,-20,.68]]){
    cyl('save-rank-candy',candyCream,[x,-1.85,z],[.16,2.15,.16],[0,0,(x<0?-.12:.12)]);
    orb('save-rank-candy',x<0?candyBerry:candyMint,[x,-.55,z],[.86*s,.92*s,.55*s],'float');
    orb('save-rank-candy',candyCream,[x+.28,-.42,z+.12],[.22*s,.22*s,.16*s]);
  }
  // Frosted candy-cane arches and scattered gumdrop stones.
  for(const [x,z] of [[-2.9,-15.5],[3.1,-18.2]]){
    ring('save-rank-candy',candyCream,[x,.15,z],[1.35,1.35,1.35],[Math.PI/2,0,0]);
    for(let i=0;i<6;i++)box('save-rank-candy',i%2?candyBerry:candyMint,[x-1.1+i*.44,.15,-.02+z],[.2,2.25,.2],[0,0,(i-2.5)*.12]);
  }
  for(let i=0;i<9;i++)orb('save-rank-candy',i%2?candyMint:candyBerry,[-3.8+(i%5)*1.8,-3.05-(i%3)*.1,-8.8-Math.floor(i/5)*2.2],[.22,.17,.22]);
  // Oversized wrapped sweet on the right foreground and a frosting-capped hill.
  orb('save-rank-candy',candyBerry,[5.0,-2.65,-7.6],[.82,.58,.72]);
  for(const side of [-1,1])add('save-rank-candy','cone',candyCream,[5+side*1.05,-2.65,-7.6],[.52,.65,.52],[0,0,side*.55]);
  orb('save-rank-candy',candyCream,[-1.8,-1.15,-22],[2.2,.62,.8]);

  // COSMIC WORLD: an observatory interior opening onto a huge planet and deep space.
  const observatory=mat(0x20254f,0x10143b,.62,.3),obsMetal=mat(0x7782b8,0x252b68,.78,.26),obsGlass=mat(0x3e4b8d,0x252e83,.42,.18),nebula=mat(0x9a79db,0x3e2b80,.18,.65);
  box('save-rank-cosmic',observatory,[0,1.55,-18],[15,5.1,.32]);
  box('save-rank-cosmic',mat(0x24294f),[0,-3.35,-12],[15,.2,14]);
  box('save-rank-cosmic',observatory,[-7.25,-.3,-12],[.3,6.1,12]);
  box('save-rank-cosmic',observatory,[7.25,-.3,-12],[.3,6.1,12]);
  // Broad observation window with an off-center planet and layered orbital rings.
  box('save-rank-cosmic',M.dark,[2.25,.8,-17.7],[7.6,4.15,.2]);
  box('save-rank-cosmic',obsGlass,[2.25,.8,-17.55],[7.25,3.82,.045]);
  orb('save-rank-cosmic',mat(0x7f8de1,0x343e9c,.22,.5),[3.7,1.05,-19.1],[1.85,1.85,.65]);
  ring('save-rank-cosmic',M.paper,[3.7,1.05,-18.8],[2.5,2.5,1],[.55,.28,.12],'rotate');
  orb('save-rank-cosmic',nebula,[-1.25,1.45,-19.3],[1.5,.75,.18]);
  // Telescope on the left and a bank of instruments on the right.
  cyl('save-rank-cosmic',obsMetal,[-5.15,-1.15,-9.5],[.3,2.1,.3],[0,0,-.48]);
  cyl('save-rank-cosmic',M.dark,[-5.15,-.22,-9.5],[.48,.25,.48],[0,0,-.48]);
  for(let i=0;i<3;i++)cyl('save-rank-cosmic',obsMetal,[-5.15+(i-1)*.7,-2.45,-9.5],[.06,1.25,.06],[0,0,(i-1)*.5]);
  box('save-rank-cosmic',observatory,[5.25,-1.95,-9.6],[3.2,.32,1.2]);
  box('save-rank-cosmic',M.dark,[5.25,-.95,-10.0],[2.7,1.55,.18]);
  box('save-rank-cosmic',obsGlass,[5.25,-.95,-9.88],[2.48,1.32,.035]);
  for(let i=0;i<5;i++){
    box('save-rank-cosmic',i%2?M.purple:M.blue,[4.35+i*.43,-.58,-9.8],[.28,.045,.025]);
    orb('save-rank-cosmic',i%2?M.gold:accent,[4.35+i*.43,-1.35,-9.78],[.07,.07,.07],'pulse');
  }
  // Foreground rail, illuminated floor inlays and a floating holographic rank seal.
  box('save-rank-cosmic',obsMetal,[-.2,-2.95,-7.9],[5.8,.16,.22]);
  for(let i=0;i<7;i++)box('save-rank-cosmic',nebula,[-2.5+i*.78,-3.22,-9.2],[.42,.035,.06]);
  ring('save-rank-cosmic',accent,[-1.55,.15,-13.5],[.9,.9,.9],[Math.PI/2,.4,0],'rotate');
  crystal('save-rank-cosmic',[-1.55,.15,-13.3],.42,'pulse');

  // Expanded worlds: each receives its own procedural Save Rank environment.
  const saveRankWorldScenes = [
    ['ocean',0x17485f,0x0d3448,0x62d8eb,'reef'],
    ['nature',0x244b34,0x173b29,0x8bd779,'forest'],
    ['volcanic',0x38202a,0x25131d,0xff754b,'magma'],
    ['ancient',0x514633,0x393127,0xe1c27d,'temple'],
    ['sky',0x54769b,0x344e78,0xc8ebff,'cloud']
  ];
  for (const [id,wallColor,floorColor,glowColor,style] of saveRankWorldScenes) {
    const mode='save-rank-'+id,wall=mat(wallColor),floor=mat(floorColor),glow=mat(glowColor,glowColor,.38,.28);
    box(mode,wall,[0,1.6,-18],[15,5.2,.32]);
    box(mode,floor,[0,-3.35,-12],[15,.2,14]);
    box(mode,wall,[-7.25,-.3,-12],[.3,6,12]);
    box(mode,wall,[7.25,-.3,-12],[.3,6,12]);
    box(mode,glow,[0,3.9,-13],[11,.09,.18]);
    if(style==='reef'){
      ring(mode,glow,[2.4,.65,-17.5],[2.45,2.45,1],[.25,.12,0],'rotate');
      orb(mode,mat(0x267f9b),[2.4,.65,-18.1],[1.8,1.8,.48]);
      for(const side of [-1,1])for(let i=0;i<3;i++)cyl(mode,mat(i%2?0xe88c91:0x62c7bb),[side*(4.6+i*.5),-1.9,-10.5-i*2],[.16,1.5+i*.35,.16],[0,0,(i-1)*.18]);
      for(let i=0;i<5;i++)orb(mode,glow,[-4+i*2,-.4+(i%2)*.7,-9.5],[.12,.12,.12],'float');
    }else if(style==='forest'){
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=side*(4.2+i*.75),z=-10-i*3;
        cyl(mode,mat(0x725039),[x,-1.3,z],[.28,3.4,.28]);
        orb(mode,mat(i%2?0x6eaa62:0x8acb70),[x,-.05,z],[1.05,1.25,.82]);
      }
      for(let i=0;i<4;i++)crystal(mode,[-2.8+i*1.85,-.2,-13.2],.3,'float');
    }else if(style==='magma'){
      for(let i=0;i<5;i++){
        const x=-5+i*2.5;
        box(mode,glow,[x,-3.12,-10.2-(i%2)*1.1],[.55,.045,5.4],[0,0,(i%2?.12:-.12)]);
        crystal(mode,[x,-1.5,-15-(i%3)*1.3],.4,'float');
      }
      for(const side of [-1,1])add(mode,'cone',mat(0x4b3440),[side*5.4,-.8,-17],[1.8,4.5,1.5],[0,0,side*.08]);
    }else if(style==='temple'){
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const x=side*(3.8+i*.85),z=-13-i*2.2;
        cyl(mode,mat(0xa8946d),[x,-.75,z],[.42,4.5,.42]);
        cyl(mode,glow,[x,1.55,z],[.62,.18,.62]);
      }
      box(mode,mat(0x9a8664),[0,-2.15,-13],[4.6,.4,2.8]);
      crystal(mode,[0,-.45,-13],.72,'pulse');
    }else if(style==='cloud'){
      for(let i=0;i<7;i++){
        const x=-6+i*2,z=-17-(i%3)*2.1,y=-1.25+(i%2)*.5;
        orb(mode,mat(0xc9e8f8),[x,y,z],[1.45,.42,.82]);
        box(mode,mat(0x8cb5d7),[x,y-.62,z],[1.25,.14,.85]);
      }
      for(let i=0;i<3;i++)ring(mode,glow,[(i-1)*3.2,.85,-15],[.8+i*.22,.8+i*.22,.8+i*.22],[1.1,.25,0],'rotate');
      crystal(mode,[0,.5,-13],.5,'float');
    }
  }

  // WISHES: a wishing altar, capsules and a star suspended above it.
  cyl('wishes',M.dark,[0,-2.8,-11],[2.8,.42,2.2]);
  cyl('wishes',M.purple,[0,-2.42,-11],[1.75,.35,1.45]);
  ring('wishes',accent,[0,-1.9,-11],[1.15,1.15,1.15],[Math.PI/2,0,0],'rotate');
  crystal('wishes',[0,.15,-11],.85,'pulse');
  for(let i=0;i<5;i++){
    const x=(i-2)*1.3;
    orb('wishes',i%2?M.pink:M.blue,[x,-1.25,-9.5],[.34,.48,.34],'float');
    ring('wishes',M.gold,[x,-1.25,-9.45],[.34,.34,.34],[Math.PI/2,0,0]);
  }
  for(let i=0;i<7;i++)orb('wishes',M.gold,[(i-3)*.9,1.65+(i%3)*.35,-13],[.07,.07,.07],'orbit');

  // EVENTS: festival lanterns, bunting and gift boxes.
  for(let i=0;i<5;i++){
    const x=(i-2)*1.55;
    box('events',i%2?M.pink:M.blue,[x,2.35-(i%2)*.45,-12],[.72,.42,.12],[0,0,(i-2)*.12],'float');
    cyl('events',M.gold,[x,1.15-(i%2)*.4,-12],[.34,.78,.34]);
    orb('events',i%2?M.pink:M.gold,[x,.72-(i%2)*.4,-12],[.42,.42,.42],'pulse');
    box('events',M.wood,[x,-2.35,-11],[.92,.85,.82]);
    box('events',M.gold,[x,-2.35,-10.55],[.12,.9,.06]);
  }

  // MAILBOX: a recognizable post box with a slot, post and drifting envelopes.
  cyl('mailbox',M.dark,[-2.2,-2.55,-11],[.45,.45,.45]);
  box('mailbox',M.blue,[-2.2,-1.15,-11],[1.45,2.05,1.05]);
  box('mailbox',M.dark,[-2.2,-.55,-10.42],[.88,.12,.05]);
  box('mailbox',M.gold,[-2.2,-.22,-10.38],[.32,.12,.05]);
  orb('mailbox',M.pink,[-2.2,.05,-10.38],[.12,.12,.12],'pulse');
  for(let i=0;i<4;i++){
    const x=.2+i*1.15;
    box('mailbox',M.paper,[x,-.8+(i%2)*1.1,-10],[.88,.58,.08],[0,0,(i%2?.16:-.12)],'float');
    box('mailbox',M.pink,[x,-.8+(i%2)*1.1,-9.94],[.08,.42,.04],[0,0,(i%2?.16:-.12)]);
  }

  // MORE: a tidy utility kiosk with folders and tool drawers.
  box('more',M.dark,[0,-.35,-12],[5.6,3.2,.48]);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.22;
    box('more',M.steel,[x,-.25,-11.65],[.92,1.5,.2]);
    box('more',[M.blue,M.gold,M.green,M.pink][i],[x,-.25,-11.5],[.52,.08,.08]);
    orb('more',M.paper,[x,.25,-11.48],[.12,.12,.08]);
  }
  for(let i=0;i<3;i++)box('more',M.wood,[-2+i*2,-2.35,-11],[1.45,.38,.75]);

  // SETTINGS: control desk with physical sliders, dials and toggle switches.
  box('settings',M.dark,[0,-1.1,-11],[6.4,2.3,.7]);
  box('settings',M.screen,[0,-.75,-10.6],[5.5,1.05,.08]);
  for(let i=0;i<5;i++){
    const x=-2.1+i*1.05;
    box('settings',M.steel,[x,-.45,-10.48],[.72,.08,.08]);
    cyl('settings',i%2?M.gold:accent,[x-.18+((i%3)*.12),-.23,-10.4],[.18,.18,.18],[Math.PI/2,0,0],'slide');
    cyl('settings',M.dark,[x,-1.35,-10.45],[.28,.12,.28],[Math.PI/2,0,0]);
  }

  // PROFILE: portrait frame, avatar bust and a small collection of profile badges.
  box('profile',M.gold,[-1.45,-.45,-11],[2.25,2.8,.22]);
  box('profile',M.dark,[-1.45,-.45,-10.82],[1.92,2.48,.12]);
  orb('profile',M.paper,[-1.45,.15,-10.55],[.55,.58,.35],'float');
  cyl('profile',M.blue,[-1.45,-1.05,-10.55],[1.12,.95,.52]);
  for(let i=0;i<4;i++){const x=1.0+(i%2)*1.15,y=.4-Math.floor(i/2)*1.25;ring('profile',i%2?M.gold:accent,[x,y,-11],[.32,.32,.32],[Math.PI/2,0,0],'rotate');}
  box('profile',M.steel,[1.55,-2.35,-11],[2.8,.24,.8]);

  // SAVE SLOTS: a row of secure save vaults with illuminated slot indicators.
  for(let i=0;i<4;i++){
    const x=(i-1.5)*1.75;
    box('slots',M.steel,[x,-.7,-11],[1.38,2.3,.9]);
    box('slots',M.dark,[x,-.7,-10.5],[1.05,1.85,.12]);
    ring('slots',i%2?M.gold:accent,[x,-.45,-10.38],[.27,.27,.27],[Math.PI/2,0,0],'rotate');
    orb('slots',M.green,[x,-1.65,-10.35],[.1,.1,.1],'pulse');
  }
  box('slots',M.dark,[0,-2.2,-11],[7,.3,1.1]);

  // MUSIC: a compact piano keyboard, music stand and floating note-like forms.
  box('music',M.dark,[0,-2.45,-11],[6.8,.5,1.4]);
  for(let i=0;i<14;i++)box('music',M.paper,[-3.05+i*.47,-2.12,-10.25],[.43,.16,.82]);
  for(let i=0;i<9;i++)if(i%7!==2&&i%7!==6)box('music',M.dark,[-2.82+i*.47,-2.0,-9.8],[.23,.18,.48]);
  box('music',M.wood,[1.8,-.45,-12],[.12,2.5,.12],[0,0,-.12]);
  box('music',M.dark,[1.25,.45,-12],[1.35,1.35,.12],[0,0,-.08]);
  for(let i=0;i<4;i++){cyl('music',accent,[-2.5+i*1.35,.65+(i%2)*.55,-11],[.09,.55,.09],[0,0,.25],'float');orb('music',M.gold,[-2.5+i*1.35,.95+(i%2)*.55,-11],[.18,.18,.18],'float');}

  // MINIGAMES: three arcade cabinets with lit screens and controls.
  for(let i=0;i<3;i++){
    const x=(i-1)*2.55;
    box('arcade',i===1?M.pink:M.blue,[x,-.55,-11],[1.75,2.9,.9]);
    box('arcade',M.dark,[x,.05,-10.5],[1.35,1.05,.1]);
    box('arcade',i===1?M.gold:accent,[x,.05,-10.42],[.94,.68,.04]);
    cyl('arcade',M.pink,[x-.35,-1.25,-10.38],[.14,.12,.14],[Math.PI/2,0,0]);
    cyl('arcade',M.gold,[x,-1.25,-10.38],[.14,.12,.14],[Math.PI/2,0,0]);
    cyl('arcade',M.green,[x+.35,-1.25,-10.38],[.14,.12,.14],[Math.PI/2,0,0]);
  }

  // CHANGELOG: an open book with pages that gently turn.
  box('changelog',M.wood,[-.05,-1.25,-11],[3.2,.22,2.1],[0,0,0]);
  box('changelog',M.paper,[-.86,-.95,-10.88],[1.42,.12,1.85],[0,0,-.08],'flip');
  box('changelog',M.paper,[.78,-.95,-10.88],[1.42,.12,1.85],[0,0,.08],'flip');
  for(let i=0;i<4;i++){box('changelog',M.blue,[-1.05,-.92+i*.24,-10.78],[.72,.035,.035]);box('changelog',M.pink,[.55,-.92+i*.24,-10.78],[.72,.035,.035]);}
  ring('changelog',M.gold,[0,-.7,-11],[.22,.22,.22],[Math.PI/2,0,0],'rotate');

  // ABOUT: a small, slowly turning globe on a physical pedestal.
  cyl('about',M.dark,[0,-2.45,-11],[1.75,.42,1.5]);
  cyl('about',M.gold,[0,-2.12,-11],[.75,.28,.75]);
  orb('about',M.blue,[0,-.55,-11],[1.15,1.15,1.15],'rotate');
  ring('about',accent,[0,-.55,-11],[1.42,1.42,1.42],[.4,.2,0],'rotate');
  ring('about',M.paper,[0,-.55,-11],[1.52,1.52,1.52],[1.1,.8,0],'rotate');
  for(let i=0;i<4;i++)orb('about',M.green,[(i-1.5)*.42,-.4+(i%2)*.48,-9.95],[.18,.12,.12]);

  // LICENSES: organized library shelves, stacked books and a scroll.
  box('library',M.wood,[0,-2.55,-11],[6.8,.35,1]);
  for(let i=0;i<9;i++){
    const x=-3+i*.75,h=.9+(i%3)*.25;
    box('library',[M.blue,M.pink,M.green,M.gold][i%4],[x,-2.0+h/2,-11],[.58,h,.78],[0,0,(i%2?.035:-.035)]);
    box('library',M.paper,[x,-2.0+h/2,-10.57],[.42,.07,.04]);
  }
  cyl('library',M.paper,[2.35,.1,-11],[.32,1.1,.32],[0,0,Math.PI/2],'roll');
  ring('library',M.gold,[2.35,.1,-11],[.34,.34,.34],[Math.PI/2,0,0]);

  // DEVELOPER: a workstation with terminal, code panes and animated activity lights.
  box('developer',M.dark,[0,-1.2,-11],[6.2,2.5,.65]);
  box('developer',M.steel,[0,.05,-11],[4.5,2.15,.18]);
  box('developer',M.screen,[0,.05,-10.88],[4.18,1.82,.06]);
  for(let row=0;row<5;row++){
    box('developer',row%2?M.green:accent,[-1.35,.62-row*.29,-10.82],[.85+(row%3)*.38,.055,.025]);
    box('developer',M.paper,[.2,.62-row*.29,-10.82],[1.45-(row%2)*.25,.045,.025]);
  }
  cyl('developer',M.gold,[2.2,-.45,-10.6],[.12,.12,.12],[Math.PI/2,0,0],'pulse');
  box('developer',M.dark,[0,-2.55,-11],[7,.3,1.1]);


  // SECONDARY ARCHITECTURE: every major page is staged as a place, not a
  // floating-object vignette. Shared low-poly primitives keep the GPU budget low.
  const environments = [
    ['shop',0x203b50,0x3b5260,0xffc66e,'market'],
    ['team',0x1c3d50,0x314d59,0x7fd8c8,'studio'],
    ['worlds',0x202c54,0x30365d,0x9b9aff,'gate'],
    ['achievements',0x3b2c45,0x54404e,0xf4bd59,'gallery'],
    ['stats',0x182f43,0x263f50,0x62d9df,'control'],
    ['wishes',0x33264f,0x45345f,0xf28dbb,'sanctum'],
    ['events',0x49304d,0x604257,0xffc66e,'festival'],
    ['mailbox',0x24465b,0x385b69,0xffd6a0,'post'],
    ['more',0x26394c,0x35495a,0x83c8e0,'utility'],
    ['settings',0x1c3447,0x2b4655,0x62d9df,'control'],
    ['profile',0x382d4b,0x4c3b5a,0xf28dbb,'portrait'],
    ['slots',0x1b3044,0x2d4252,0x75d7d0,'vault'],
    ['music',0x302947,0x493c54,0xf0b8d2,'studio'],
    ['arcade',0x242b50,0x38375c,0xffa6c8,'arcade'],
    ['changelog',0x3d3042,0x55434c,0xf0c98b,'library'],
    ['about',0x203c50,0x345467,0x82d6dc,'gallery'],
    ['library',0x3a3040,0x54454a,0xe5bd82,'library'],
    ['developer',0x192f40,0x293f50,0x69d9c8,'control']
  ];
  for (const [mode,wallColor,floorColor,glowColor,style] of environments) {
    const wall=mat(wallColor),floor=mat(floorColor),glow=mat(glowColor,glowColor,.35,.32);
    // Rear architecture, a grounded floor plane and side framing establish scale.
    box(mode,wall,[0,1.25,-20.5],[15,5.7,.28]);
    box(mode,floor,[0,-3.42,-13.1],[15,.18,15]);
    for (const x of [-7.0,7.0]) {
      box(mode,M.steel,[x,-.25,-13.2],[.24,6.0,.34]);
      box(mode,glow,[x,-.25,-13.0],[.055,5.35,.04]);
    }
    box(mode,M.steel,[0,3.95,-14.2],[13.8,.13,.24]);
    for (const x of [-5.7,-2.85,0,2.85,5.7]) {
      box(mode,glow,[x,-3.28,-9.2],[1.45,.035,.07]);
    }
    // Recessed rear bays and a pair of offset display alcoves add depth.
    for (const x of [-4.65,4.65]) {
      box(mode,M.dark,[x,.55,-20.28],[3.15,3.55,.12]);
      box(mode,glow,[x,.55,-20.18],[2.88,3.28,.035]);
      box(mode,M.steel,[x,-1.35,-20.08],[3.0,.09,.09]);
    }
    if (style==='market') {
      box(mode,M.gold,[0,2.55,-17.5],[8.8,.22,.65],[0,0,-.025]);
      for (const x of [-3.4,-1.7,0,1.7,3.4]) {
        box(mode,M.pink,[x,2.05,-17.45],[.11,.8,.52]);
        box(mode,M.wood,[x,-1.75,-8.9],[1.05,.12,.72]);
        orb(mode,x%2?M.green:M.gold,[x,-1.28,-8.9],[.23,.23,.23],'float');
      }
    } else if (style==='studio') {
      for (const x of [-4.2,0,4.2]) {
        box(mode,M.steel,[x,.25,-16.2],[.12,3.0,.2]);
        box(mode,glow,[x,.95,-16.0],[1.8,.055,.08]);
        cyl(mode,M.gold,[x,-2.55,-9.1],[.48,.16,.48]);
      }
      for (const x of [-2.1,2.1]) box(mode,M.dark,[x,-.25,-15.8],[1.75,2.25,.12]);
    } else if (style==='gate') {
      for (const x of [-4.7,0,4.7]) {
        box(mode,M.steel,[x,.1,-16.5],[.22,4.1,.3]);
        ring(mode,glow,[x,.35,-16.2],[1.25,1.25,1.25],[0,0,0],'rotate');
        orb(mode,x===0?M.pink:M.blue,[x,.35,-16.0],[.68,.68,.22],'float');
      }
    } else if (style==='gallery') {
      for (const x of [-4.5,-1.5,1.5,4.5]) {
        box(mode,M.steel,[x,.3,-16.6],[.14,3.8,.2]);
        box(mode,M.gold,[x,2.25,-16.4],[1.5,.12,.3]);
        cyl(mode,M.gold,[x,-2.45,-9.2],[.42,.22,.42]);
      }
    } else if (style==='control') {
      for (let i=0;i<6;i++) {
        const x=-4.2+i*1.68;
        box(mode,M.dark,[x,.9,-17.2],[1.25,1.85,.14]);
        box(mode,glow,[x,.9,-17.08],[.92,1.42,.035]);
        for (let j=0;j<3;j++) orb(mode,j===1?M.gold:M.green,[x-.3+j*.3,-.05,-16.98],[.055,.055,.055],'pulse');
      }
    } else if (style==='sanctum') {
      ring(mode,glow,[0,.65,-17.0],[3.0,3.0,3.0],[0,0,0],'rotate');
      ring(mode,M.pink,[0,.65,-16.8],[2.35,2.35,2.35],[0,0,0]);
      for (const x of [-5.1,5.1]) cyl(mode,M.purple,[x,-.35,-15.8],[.38,4.2,.38]);
    } else if (style==='festival') {
      for (let i=0;i<7;i++) {
        const x=-5.4+i*1.8;
        box(mode,i%2?M.pink:M.gold,[x,2.65,-16.8],[1.0,.45,.1],[0,0,(i%2?.12:-.12)]);
        cyl(mode,M.gold,[x,.75,-16.7],[.07,2.7,.07]);
        orb(mode,i%2?M.pink:M.blue,[x,-.55,-16.5],[.28,.42,.28],'pulse');
      }
    } else if (style==='post') {
      box(mode,M.wood,[0,-1.95,-9.0],[8.2,.3,1.2]);
      for (let i=0;i<6;i++) {
        const x=-3.5+i*1.4;
        box(mode,M.blue,[x,.45,-17.0],[.9,1.45,.2]);
        box(mode,M.paper,[x,.55,-16.85],[.62,.88,.06]);
        box(mode,M.pink,[x,.75,-16.78],[.38,.045,.025]);
      }
    } else if (style==='utility') {
      for (const x of [-4.4,-1.5,1.5,4.4]) {
        box(mode,M.wood,[x,.25,-16.8],[1.45,3.4,.28]);
        for (let row=0;row<3;row++) box(mode,M.steel,[x,.0+row*.9,-16.58],[1.25,.07,.12]);
      }
    } else if (style==='portrait') {
      box(mode,M.gold,[-3.1,.45,-17.0],[3.0,4.0,.18]);
      box(mode,M.dark,[-3.1,.45,-16.86],[2.65,3.65,.08]);
      for (let i=0;i<4;i++) ring(mode,glow,[2.2+(i%2)*1.35,.95-Math.floor(i/2)*1.45,-16.7],[.42,.42,.42],[Math.PI/2,0,0],'rotate');
    } else if (style==='vault') {
      cyl(mode,M.steel,[0,.45,-17.2],[3.2,.35,3.2],[Math.PI/2,0,0]);
      ring(mode,glow,[0,.45,-16.9],[2.55,2.55,2.55],[Math.PI/2,0,0],'rotate');
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4;
        orb(mode,M.gold,[Math.cos(a)*1.8,.45+Math.sin(a)*1.8,-16.7],[.13,.13,.13]);
      }
    } else if (style==='arcade') {
      for (let i=0;i<5;i++) {
        const x=-5.0+i*2.5;
        box(mode,M.dark,[x,-.2,-16.5],[1.65,2.8,.4]);
        box(mode,glow,[x,.35,-16.25],[1.25,1.0,.05]);
        box(mode,M.gold,[x,-1.15,-16.2],[.85,.08,.08]);
      }
    } else if (style==='library') {
      for (let i=0;i<8;i++) {
        const x=-5.3+i*1.5,h=1.2+(i%3)*.45;
        box(mode,[M.blue,M.pink,M.green,M.gold][i%4],[x,-2.0+h/2,-16.5],[.92,h,.58]);
        box(mode,M.paper,[x,-1.85+h/2,-16.15],[.62,.055,.035]);
      }
    }
  }

  scene.add(root);
  return {root,groups,accent,animated};
}
function createBundledAmbientModelLoader(world,document) {
  const base=import.meta.env?.BASE_URL||'./';
  const manifestUrl=new URL(`${base}assets/ambient/manifest.json`,document.baseURI).href;
  let manifestPromise=null;
  const attempted=new Set();
  const loader=new GLTFLoader();
  return async page=>{
    try{
      manifestPromise??=fetch(manifestUrl,{cache:'force-cache'}).then(response=>{
        if(!response.ok)throw new Error('Ambient model manifest unavailable');
        return response.json();
      });
      const manifest=await manifestPromise;
      const assets=(manifest.models||[]).filter(asset=>asset.page===page&&!attempted.has(asset.id));
      assets.forEach(asset=>attempted.add(asset.id));
      await Promise.all(assets.map(async asset=>{
        const target=world.pageProps.groups[asset.page];
        if(!target||!asset.entry)return;
        try{
          const gltf=await loader.loadAsync(new URL(asset.entry,manifestUrl).href);
          const model=gltf.scene;
          const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
          const maxDimension=Math.max(size.x,size.y,size.z)||1,scale=(Number(asset.size)||1.8)/maxDimension;
          model.scale.setScalar(scale);
          model.position.set(
            (Number(asset.position?.[0])||0)-center.x*scale,
            (Number(asset.position?.[1])||0)-bounds.min.y*scale,
            (Number(asset.position?.[2])||-10)-center.z*scale
          );
          model.traverse(node=>{
            if(node.isMesh){node.castShadow=false;node.receiveShadow=false;}
          });
          model.userData.motion=asset.motion||'';
          model.userData.baseY=model.position.y;
          model.userData.baseX=model.position.x;
          model.userData.baseRotationX=model.rotation.x;
          model.userData.phase=Math.random()*Math.PI*2;
          target.add(model);
          if(model.userData.motion)target.userData.animated.push(model);
        }catch(error){console.warn('Ambient model unavailable:',asset.id,error);}
      }));
    }catch(error){
      // Local development and offline builds retain the procedural fallback scenes.
      console.info('Bundled ambient meshes are not installed; using procedural scene objects.');
    }
  };
}


function buildWorldBackdrop(scene) {
  const root=new THREE.Group();
  root.name='reference-inspired-world-backdrop';
  scene.add(root);
  const worldGroups={},seasonGroups={},animated=[];
  const material=(color,emissive=0,metalness=.12,roughness=.82,opacity=1)=>new THREE.MeshStandardMaterial({
    color,emissive,emissiveIntensity:emissive?.22:0,metalness,roughness,transparent:opacity<1,opacity,depthWrite:opacity>=1
  });
  const geo={
    box:new THREE.BoxGeometry(1,1,1),
    sphere:new THREE.SphereGeometry(1,24,16),
    cone:new THREE.ConeGeometry(.5,1,8),
    cylinder:new THREE.CylinderGeometry(.5,.5,1,16),
    torus:new THREE.TorusGeometry(1,.035,8,64),
    crystal:new THREE.OctahedronGeometry(1,0),
    plane:new THREE.PlaneGeometry(160,110)
  };
  const add=(parent,geometry,mat,pos,scale=[1,1,1],rotation=[0,0,0],motion='')=>{
    const object=new THREE.Mesh(geometry,mat);
    object.position.set(...pos);object.scale.set(...scale);object.rotation.set(...rotation);
    object.userData.baseY=pos[1];object.userData.baseRotationY=rotation[1];object.userData.phase=animated.length*.731;
    if(motion){object.userData.motion=motion;animated.push(object);}
    parent.add(object);return object;
  };
  const group=(id)=>{
    const value=new THREE.Group();value.name=id;value.visible=false;root.add(value);return value;
  };
  const worlds={
    home:group('techy-world'),
    candy:group('candy-world'),
    cosmic:group('cosmic-world'),
    ocean:group('ocean-world'),
    nature:group('nature-world'),
    volcanic:group('volcanic-world'),
    ancient:group('ancient-world'),
    sky:group('sky-world')
  };
  Object.assign(worldGroups,worlds);
  const ground=(parent,color,accent)=>{
    add(parent,geo.plane,material(color,0,.04,1,.88),[0,-5.35,-26],[1,1,1],[-Math.PI/2,0,0]);
    const horizon=add(parent,geo.box,material(accent,accent,.3,.5,.18),[0,-4.95,-35],[42,.08,.12]);
    horizon.material.depthWrite=false;
  };

  // Techy: a deep digital skyline, floating research platforms and circuit-lit towers.
  {
    const g=worlds.home,wall=material(0x12344d,0x08243a,.52,.5),windowMat=material(0x42dce0,0x42dce0,.35,.28);
    ground(g,0x0a2038,0x3be0dc);
    for(let i=0;i<22;i++){
      const x=-25+i*2.35,h=3.5+(i*17%9)*.72,z=-34-(i%4)*1.25,w=.9+(i%3)*.24;
      add(g,geo.box,wall,[x,-5+h/2,z],[w,h,w],[0,0,(i%2?-.025:.025)]);
      add(g,geo.box,windowMat,[x,-5+h*.72,z+.51],[w*.68,.045,.035]);
      add(g,geo.box,windowMat,[x,-5+h*.45,z+.51],[w*.68,.035,.035]);
      if(i%3===0)add(g,geo.box,material(0x28627b,0x1a6b86,.65,.35),[x,-5+h+.16,z],[w*1.18,.18,w*1.18]);
    }
    for(const side of [-1,1]){
      const island=new THREE.Group();island.position.set(side*10,-.9,-23);g.add(island);
      add(island,geo.cone,material(0x214e69,0x0d354d,.3,.72),[0,-.75,0],[2.6,2.1,2.6],[Math.PI,0,0]);
      add(island,geo.cylinder,material(0x2b8b9c,0x17616d,.48,.36),[0,.12,0],[2.8,.24,2.8]);
      add(island,geo.torus,material(0x5af2e4,0x5af2e4,.45,.24),[0,.28,0],[1.65,1.65,1.65],[Math.PI/2,0,0],'rotate');
      add(island,geo.crystal,material(0x8bfaff,0x43e4f0,.7,.18),[0,.9,0],[.45,1.1,.45],[0,0,.12],'float');
    }
    for(let i=0;i<9;i++){
      const x=-16+i*4,z=-28-(i%3)*2;
      add(g,geo.torus,material(0x39d7dc,0x1d9da9,.45,.28,.55),[x,-3.4,z],[1.1,.22,1.1],[Math.PI/2,0,0],'rotate');
    }
  }

  // Candy: rolling pastel hills, striped candy trees and a winding sweet-shop horizon.
  {
    const g=worlds.candy;
    ground(g,0x9b5e9a,0xff9fd0);
    const hillColors=[0xffa8cf,0xc5a1f2,0x8fe0d0,0xffd69c];
    for(let i=0;i<12;i++){
      const x=-27+i*4.9,r=3.5+(i%3)*.8;
      add(g,geo.sphere,material(hillColors[i%4],0,.08,.95),[x,-5.3,-31-(i%3)*2],[r,2.1+r*.16,r*.68]);
    }
    const stick=material(0xfff2fa),swirl=[0xff5fae,0x78d9d0,0xffd36d,0xa98bf0].map(c=>material(c,c,.18,.3));
    for(let i=0;i<9;i++){
      const x=-19+i*4.7,z=-25-(i%2)*2.4,h=3.2+(i%3)*.55;
      add(g,geo.cylinder,stick,[x,-4+h/2,z],[.17,h,.17]);
      add(g,geo.sphere,swirl[i%4],[x,-4+h+.15,z],[.95,.95,.3],[0,0,i*.23]);
      add(g,geo.torus,swirl[(i+1)%4],[x,-4+h+.15,z-.04],[1.08,1.08,1.08],[1.15,0,i*.12],'rotate');
      add(g,geo.sphere,material(0xffffff,0,.05,.25,.22),[x-.23,-4+h+.42,z+.3],[.11,.11,.11]);
    }
    for(let i=0;i<3;i++){
      const arch=add(g,geo.torus,material([0xff8fbe,0x9ee8dc,0xffe5a3][i],0,.25,.35),[0,-1.9,-29-i*1.6],[7.4-i*.75,7.4-i*.75,7.4-i*.75],[Math.PI/2,0,0]);
      arch.material.transparent=true;arch.material.opacity=.75;
    }
    for(let i=0;i<18;i++){
      const x=-20+(i*37%40),z=-20-(i%4)*2;
      add(g,geo.sphere,material([0xffe5a8,0xff8fc6,0xa7f0dc][i%3],0,.05,.3),[x,-4.55,z],[.22,.22,.22],[0,0,0],'float');
    }
  }

  // Cosmic: ringed planets, luminous mineral formations and a layered observatory horizon.
  {
    const g=worlds.cosmic;
    ground(g,0x111334,0x9877ff);
    const planets=[
      [-12,3.4,-34,3.5,0xff7fae,0xffd2a3],
      [10,1.7,-31,2.45,0x4dc9f0,0x796cff],
      [1,6.8,-42,1.55,0xb99aff,0xffe2bf]
    ];
    for(const [x,y,z,r,color,ringColor] of planets){
      const p=new THREE.Group();p.position.set(x,y,z);g.add(p);
      add(p,geo.sphere,material(color,ringColor,.12,.9),[0,0,0],[r,r,r]);
      add(p,geo.torus,material(ringColor,ringColor,.5,.28,.86),[0,0,0],[r*1.55,r*1.55,r*1.55],[1.12,.2,-.22],'rotate');
      add(p,geo.torus,material(0xe5d6ff,0xb49aff,.45,.35,.38),[0,0,0],[r*1.85,r*1.85,r*1.85],[.8,-.4,.3]);
    }
    const crystalMat=[0x8f77ff,0x55d9ff,0xe58bff,0xffc6f0].map(c=>material(c,c,.62,.2));
    for(let i=0;i<24;i++){
      const x=-22+(i*29%44),z=-22-(i%5)*2.1,h=1.1+(i*13%8)*.38;
      add(g,geo.crystal,crystalMat[i%4],[x,-4.5+h*.42,z],[.28,h,.28],[0,i*.37,.12]);
      add(g,geo.crystal,crystalMat[(i+1)%4],[x+.28,-4.35+h*.25,z+.12],[.16,h*.62,.16],[.2,-i*.21,-.16]);
    }
    const observatory=material(0x272a5c,0x161a45,.7,.34);
    for(const side of [-1,1]){
      add(g,geo.cylinder,observatory,[side*16,-2.1,-25],[.34,6.8,.34]);
      add(g,geo.torus,material(0x9a83ff,0x6d5de0,.55,.2),[side*16,1.4,-25],[1.2,1.2,1.2],[Math.PI/2,0,0]);
    }
  }

  // Ocean: a submerged reef with coral towers, sea plants and drifting bubbles.
  {
    const g=worlds.ocean;
    ground(g,0x0b3854,0x38c9df);
    const coral=[0xff8f91,0xf4bd78,0x8bd9c7].map(color=>material(color,color,.08,.62));
    for(let i=0;i<12;i++){
      const x=-24+i*4.35,z=-24-(i%3)*2.4,h=1.4+(i%4)*.55;
      add(g,geo.cylinder,material(0x276e82,0x12485f,.2,.78),[x,-4.4+h*.35,z],[.18,h*.7,.18],[0,0,(i%2?.12:-.12)]);
      for(let branch=0;branch<3;branch++)add(g,geo.sphere,coral[(i+branch)%coral.length],[x+(branch-1)*.36,-3.9+h*.72,z],[.34,.48,.3],[0,0,(branch-1)*.32]);
      if(i%2===0)add(g,geo.torus,material(0x73d9ed,0x2a9bb8,.25,.3,.55),[x,-3.8,z],[.62,.62,.62],[Math.PI/2,0,0],'rotate');
    }
    for(let i=0;i<18;i++)add(g,geo.sphere,material(0xb5f2ff,0x5bcce9,.05,.18,.35),[-21+(i*17%42),-2.8+(i%5)*.9,-18-(i%4)*2],[.09,.09,.09],[0,0,0],'float');
  }

  // Nature: layered forest canopies, old trunks and glowing seed crystals.
  {
    const g=worlds.nature;
    ground(g,0x234b31,0x86d77d);
    const bark=material(0x684b35),leaf=[0x4b9b58,0x77bd63,0xa0d879].map(color=>material(color,0,.04,.92));
    for(let i=0;i<13;i++){
      const x=-26+i*4.3,z=-26-(i%3)*2.1,h=2.8+(i%4)*.55;
      add(g,geo.cylinder,bark,[x,-4.9+h*.45,z],[.24,h,.24],[0,0,(i%2?.04:-.04)]);
      add(g,geo.sphere,leaf[i%leaf.length],[x,-4.1+h,z],[1.15+(i%3)*.2,1.05,.9]);
      if(i%3===0)add(g,geo.crystal,material(0xc3f59c,0x78c85b,.4,.22),[x+.5,-2.2,z-.3],[.22,.8,.22],[0,0,.16],'float');
    }
    for(let i=0;i<9;i++)add(g,geo.sphere,material(0xffe3a1,0xffc96b,.05,.3,.6),[-18+i*4.4,-4.4,-18-(i%2)*2],[.16,.16,.16],[0,0,0],'float');
  }

  // Volcanic: obsidian ridges, molten channels and suspended magma shards.
  {
    const g=worlds.volcanic;
    ground(g,0x281723,0xff714b);
    const rock=material(0x392b38),lava=material(0xff713f,0xff3d20,.1,.28);
    for(let i=0;i<9;i++){
      const x=-24+i*6,z=-29-(i%3)*2.4,h=3.2+(i%4)*.7;
      add(g,geo.cone,rock,[x,-4.7+h*.5,z],[2.2,h,1.8],[0,0,(i%2?.08:-.08)]);
      add(g,geo.cone,lava,[x+.12,-3.8+h*.48,z+.92],[.34,h*.64,.12],[0,0,.04]);
    }
    for(let i=0;i<5;i++)add(g,geo.box,lava,[-16+i*8,-4.15,-12-(i%2)*2],[1.2,.08,9],[0,0,(i%2?.1:-.1)]);
    for(let i=0;i<24;i++)add(g,geo.crystal,lava,[-21+(i*13%42),-3.8+(i%4)*.4,-17-(i%5)*1.8],[.12,.42+(i%3)*.16,.12],[0,i*.4,.1],'float');
  }

  // Ancient: weathered temple columns, broken lintels and a central relic altar.
  {
    const g=worlds.ancient;
    ground(g,0x4c4031,0xd8b878);
    const stone=material(0x9a8665),gold=material(0xe0c17a,0x80602a,.52,.3);
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        const x=side*(7+i*.7),z=-29+i*3.1,h=4.1-(i%2)*.55;
        add(g,geo.cylinder,stone,[x,-4.8+h*.5,z],[.48,h,.48]);
        add(g,geo.cylinder,gold,[x,-4.8+h,z],[.68,.18,.68]);
      }
      add(g,geo.box,stone,[side*7,-.45,-29],[.9,.3,15],[0,0,side*.04]);
    }
    add(g,geo.box,stone,[0,-1.2,-20],[5.4,.55,3.2]);
    add(g,geo.crystal,gold,[0,.1,-20],[.6,1.25,.6],[0,0,.08],'float');
    for(let i=0;i<12;i++)add(g,geo.box,stone,[-18+i*3.3,-4.5,-12-(i%3)*2],[.8,.55+(i%2)*.3,.7],[0,i*.12,.08]);
  }

  // Sky: floating cloud islands, airy platforms and orbiting sky crystals.
  {
    const g=worlds.sky;
    ground(g,0x496c9a,0xc4eaff);
    const cloud=material(0xd9f2ff,0x8ac7f0,.02,.95,.88),platform=material(0x9fc7e9,0x527fae,.22,.45);
    for(let i=0;i<8;i++){
      const x=-23+i*6.4,z=-28-(i%3)*2.3,y=-1.9+(i%4)*.65,r=2.1+(i%3)*.45;
      add(g,geo.sphere,cloud,[x,y,z],[r, .7, r*.72]);
      add(g,geo.cone,platform,[x,y-1.05,z],[r*.72,1.6,r*.72],[Math.PI,0,0]);
      if(i%2===0)add(g,geo.torus,material(0xb9e8ff,0x7cc8f4,.28,.3,.55),[x,y+.9,z],[1.25,1.25,1.25],[Math.PI/2,.3,0],'rotate');
    }
    for(let i=0;i<14;i++)add(g,geo.crystal,material(0xd8f4ff,0x8acdf4,.42,.2),[-18+(i*19%36),-1.3+(i%4)*.8,-18-(i%3)*2],[.16,.52,.16],[0,i*.3,.08],'float');
  }

  // Seasonal set pieces sit behind the page architecture, never over the playable UI.
  const seasonalColors={
    winter:[0xd9f3ff,0x9ad8f0],christmas:[0x2e9d72,0xffd36d],spring:[0xffb4d2,0x8edc9c],
    summer:[0xffd17b,0x36b9a8],autumn:[0xd97835,0xeeb34d],halloween:[0x7b477f,0xff8b39],
    valentine:[0xff6b9c,0xffb8d0],easter:[0xc5a0ff,0xffe68c],newyear:[0xffd46b,0x7bcfff]
  };
  for(const [season,palette] of Object.entries(seasonalColors)){
    const g=group('season-'+season),foliage=material(palette[0],palette[0],.08,.8),trim=material(palette[1],palette[1],.25,.35);
    seasonGroups[season]=g;
    for(let i=0;i<9;i++){
      const side=i%2?1:-1,x=side*(8.5+(i%4)*2.5),z=-17-(i%3)*2.6,h=2.2+(i%3)*.55;
      add(g,geo.cylinder,material(0x76523e),[x,-4.2+h*.34,z],[.16,h*.68,.16]);
      if(['winter','christmas'].includes(season)){
        for(let tier=0;tier<3;tier++)add(g,geo.cone,foliage,[x,-4.2+h*.42+tier*.48,z],[h*.25*(1-tier*.18),.95,h*.25*(1-tier*.18)]);
        if(season==='christmas')for(let j=0;j<3;j++)add(g,geo.sphere,trim,[x+(j-1)*.28,-3.2+j*.4,z+.25],[.11,.11,.11]);
      }else if(['spring','autumn','halloween','valentine','easter'].includes(season)){
        for(let j=0;j<5;j++)add(g,geo.sphere,foliage,[x+Math.cos(j*1.26)*.55,-3.1+Math.sin(j*1.26)*.45,z],[.48,.52,.45]);
        if(season==='halloween')add(g,geo.sphere,trim,[x,-4.45,z+.4],[.45,.4,.42]);
        if(season==='valentine')add(g,geo.crystal,trim,[x,-2.35,z+.25],[.22,.32,.12]);
      }else{
        for(let j=0;j<4;j++)add(g,geo.cone,foliage,[x+Math.cos(j*1.57)*.35,-3.2+j*.22,z],[.7,.22,.16],[0,0,j*1.57]);
      }
      if(season==='winter'||season==='christmas')add(g,geo.sphere,material(0xf4fbff),[x,-4.35,z+.1],[.55,.13,.5]);
    }
    for(let i=0;i<16;i++){
      const x=-19+(i*31%38),z=-19-(i%4)*2;
      add(g,geo.crystal,trim,[x,-3.7+(i%3)*.22,z],[.12,.35,.12],[0,i*.7,0], 'float');
    }
  }
  return{root,worldGroups,seasonGroups,animated};
}

function buildWorld() {
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(58,1,.1,100);
  camera.position.set(0,0,7);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(42,32,20),skyMaterial()));
  const starsGeo=new THREE.BufferGeometry(),starPos=new Float32Array(360*3);
  for(let i=0;i<360;i++){
    const y=Math.random()*2-1,a=Math.random()*Math.PI*2,r=Math.sqrt(1-y*y)*34;
    starPos[i*3]=Math.cos(a)*r;starPos[i*3+1]=y*34;starPos[i*3+2]=Math.sin(a)*r-12;
  }
  starsGeo.setAttribute('position',new THREE.BufferAttribute(starPos,3));
  const stars=new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0xe4f3ff,size:.12,transparent:true,opacity:.82,depthWrite:false}));
  scene.add(stars);
  // Distant world bodies add a second depth layer without competing with page landmarks.
  const worldBodies=new THREE.Group();
  const farPlanetMaterial=new THREE.MeshStandardMaterial({color:WORLD_SCENES.home.accent,emissive:WORLD_SCENES.home.accent,emissiveIntensity:.16,roughness:.94,transparent:true,opacity:.24});
  const farPlanet=new THREE.Mesh(new THREE.SphereGeometry(1.35,28,18),farPlanetMaterial);
  farPlanet.position.set(-8.4,2.7,-26);worldBodies.add(farPlanet);
  const farPlanetRing=new THREE.Mesh(new THREE.TorusGeometry(1.82,.035,6,64),new THREE.MeshBasicMaterial({color:WORLD_SCENES.home.particle,transparent:true,opacity:.2,depthWrite:false}));
  farPlanetRing.position.copy(farPlanet.position);farPlanetRing.rotation.set(1.08,.18,-.24);worldBodies.add(farPlanetRing);
  const distantMoon=new THREE.Mesh(new THREE.SphereGeometry(.42,18,12),new THREE.MeshStandardMaterial({color:0xd9e6ff,emissive:0x536b9b,emissiveIntensity:.12,transparent:true,opacity:.28,roughness:1}));
  distantMoon.position.set(7.6,-1.6,-29);worldBodies.add(distantMoon);scene.add(worldBodies);
  const sun=new THREE.Mesh(new THREE.SphereGeometry(.62,24,16),new THREE.MeshBasicMaterial({color:0xffdfaa}));
  const moon=new THREE.Mesh(new THREE.SphereGeometry(.43,24,16),new THREE.MeshBasicMaterial({color:0xc9ddff}));
  const halo=new THREE.Mesh(new THREE.TorusGeometry(.9,.018,5,80),new THREE.MeshBasicMaterial({color:0x9bc9ee,transparent:true,opacity:.22}));
  scene.add(sun,moon,halo);
  const orbit=new THREE.Group();
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.3+i*.43,.009,4,100),new THREE.MeshBasicMaterial({color:0x8cb8d0,transparent:true,opacity:.11}));
    ring.rotation.set(.78+i*.12,i*.4,0);orbit.add(ring);
  }
  scene.add(orbit);
  const pos=new Float32Array(84*3),seeds=[];
  for(let i=0;i<84;i++){
    pos[i*3]=(Math.random()-.5)*15;pos[i*3+1]=(Math.random()-.5)*9;pos[i*3+2]=-2-Math.random()*18;
    seeds.push({speed:.12+Math.random()*.25,drift:(Math.random()-.5)*.2,phase:Math.random()*6.28});
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const particles=new THREE.Points(geo,new THREE.PointsMaterial({color:PALETTES.none,size:.09,transparent:true,opacity:.48,depthWrite:false,blending:THREE.AdditiveBlending}));
  scene.add(particles);
  const pageProps=buildPageLandmarks(scene);
  const backdrop=buildWorldBackdrop(scene);
  const hemi=new THREE.HemisphereLight(0x9bc8ec,0x101522,1),key=new THREE.DirectionalLight(0xffe4bd,1.2);
  key.position.set(-4,5,3);scene.add(hemi,key);
  return{scene,camera,stars,worldBodies,farPlanetMaterial,farPlanetRing,distantMoon,sun,moon,halo,orbit,particles,geo,pos,seeds,hemi,key,pageProps,backdrop,accentMaterial:pageProps.accent};
}
export function createAmbientWorld({document,window,getSettings,getSeasonalEvent,getWeather=()=>null,getWorldId=()=> 'home',getPage=()=> 'home',getPerformanceProfile=()=>({ambientPixelRatio:1,ambientFPS:30,particleRatio:1})}) {
  let renderer=null,world=null,frame=0,started=false,elapsed=0,lastFrame=0,lastRender=0,timer=0,idleTimer=0,idle=false,lastSeason='',preview=null,loadModelsForPage=null,activityAttached=false,activeMinigameScene=null;
  const reduced=()=>!!(getSettings()?.reducedMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const ambientOff=()=>!preview&&(getSettings()?.ambientEnabled===false||getSettings()?.ambientBackgroundDisabled===true);
  const armIdlePause=()=>{window.clearTimeout(idleTimer);idleTimer=window.setTimeout(()=>{idle=true;window.cancelAnimationFrame(frame);frame=0;},12000);};
  const noteActivity=()=>{if(document.hidden)return;idle=false;armIdlePause();if(renderer&&world&&!reduced()&&!frame){lastFrame=0;frame=window.requestAnimationFrame(draw);}};
  const attachActivityListeners=()=>{if(activityAttached)return;activityAttached=true;for(const event of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(event,noteActivity,{passive:true,capture:true});};
  const update=()=>{
    if(!world)return;
    const settings=getSettings()||{},hour=clockOf(settings),day=daylightAt(hour),season=getSeasonalEvent?.()?.id||'none';
    const color=new THREE.Color(PALETTES[season]||PALETTES.none);
    const activeWorld=preview?.worldId||getWorldId()||'home';
    const scene=resolveAmbientScene(activeWorld,preview?.page||getPage());
    const worldPalette=WORLD_SCENES[activeWorld]||WORLD_SCENES.home;
    world.backdrop.worldGroups[activeWorld]&&(world.backdrop.worldGroups[activeWorld].visible=true);
    for(const [id,group] of Object.entries(world.backdrop.worldGroups))group.visible=id===activeWorld;
    const seasonalId=String(season).toLowerCase().replace(/[^a-z]/g,'');
    const seasonAliases={newyear:'newyear',newyears:'newyear',winterfestival:'winter',summerfestival:'summer',cosmicfestival:'winter'};
    const activeSeason=seasonAliases[seasonalId]||seasonalId;
    for(const [id,group] of Object.entries(world.backdrop.seasonGroups))group.visible=id===activeSeason;
    world.farPlanetMaterial.color.setHex(worldPalette.accent);world.farPlanetMaterial.emissive.setHex(worldPalette.accent);
    world.farPlanetRing.material.color.setHex(worldPalette.particle);
    if(getPerformanceProfile()?.tier!=='economy')loadModelsForPage?.(scene.mode);
    const sky=world.scene.children[0].material;
    sky.uniforms.uDay.value=day;
    sky.uniforms.uAmoled.value=document.documentElement.classList.contains('amoled-mode')?1:0;
    sky.uniforms.uSeason.value.copy(color);
    const weather=getWeather?.();
    const stage=document.querySelector('.stage-wrap');
    if(stage&&weather){
      let layer=stage.querySelector('#weather-stage-effects');
      if(!layer){layer=document.createElement('div');layer.id='weather-stage-effects';layer.setAttribute('aria-hidden','true');stage.append(layer);}
      layer.className='weather-stage-effects'+(weather.effectsEnabled===false?'':' is-active')+' weather-effect-'+weather.id;
      layer.style.setProperty('--weather-intensity',String(weather.intensity||1));
      stage.dataset.weather=weather.id;
    }
    sky.uniforms.uWeather.value.setHex(weather?.tint||0x8bd9d2);
    sky.uniforms.uWeatherStrength.value=weather?.effectsEnabled===false?0:(weather?.intensity||0)*(['clear'].includes(weather?.id)?0.025:0.22);
    sky.uniforms.uWorldTop.value.setHex(scene.top);sky.uniforms.uWorldBottom.value.setHex(scene.bottom);
    world.pageProps.root.children.forEach((item,index)=>{item.visible=!activeMinigameScene&&Object.keys(world.pageProps.groups)[index]===scene.mode;});
    if(activeMinigameScene)activeMinigameScene.visible=scene.mode==='minigame';
    world.accentMaterial.color.setHex(scene.accent);world.accentMaterial.emissive.setHex(scene.accent);
    world.stars.visible=scene.mode==='sky'||scene.mode==='portal';
    world.sun.visible=scene.mode==='sky'&&day>.08;
    world.moon.visible=scene.mode==='sky'&&day<.72;
    world.halo.visible=scene.mode==='sky'&&day>.12;
    world.orbit.visible=scene.mode==='portal'||scene.mode==='sky';
    world.sun.position.set(Math.cos((hour-6)/24*Math.PI*2)*14,Math.sin((hour-6)/24*Math.PI*2)*5.5,-24);
    world.moon.position.set(-world.sun.position.x,-world.sun.position.y,-23);
    world.halo.position.copy(world.sun.position);
    world.hemi.intensity=.48+day*.72;world.hemi.color.setHex(scene.top);world.hemi.groundColor.setHex(scene.bottom);world.key.intensity=.22+day*.88;
    world.key.color.setHex(scene.accent);
    world.particles.material.color.setHex(scene.particle);
    world.particles.material.opacity=season==='none'?.28:.52;
    if(lastSeason!==season){lastSeason=season;document.body.dataset.ambientSeason=season;}
    document.body.classList.toggle('ambient-world-disabled',ambientOff());
  };
  const resize=()=>{
    if(!renderer||!world)return;
    renderer.setSize(Math.max(1,window.innerWidth),Math.max(1,window.innerHeight),false);
    world.camera.aspect=window.innerWidth/Math.max(1,window.innerHeight);
    world.camera.updateProjectionMatrix();
  };
  const draw=now=>{
    frame=0;
    if(!renderer||!world||document.hidden||ambientOff())return;
    const dt=Math.min(.05,Math.max(0,(now-(lastFrame||now))/1000));
    const profile=getPerformanceProfile()||{};
    const minimumFrameMs=1000/Math.max(12,Math.min(30,Number(profile.ambientFPS)||30));
    if(now-lastRender<minimumFrameMs){frame=window.requestAnimationFrame(draw);return;}
    lastFrame=now;lastRender=now;
    if(!reduced())elapsed+=dt;
    world.orbit.rotation.y=elapsed*.018;world.stars.rotation.y=elapsed*.0015;world.worldBodies.rotation.y=Math.sin(elapsed*.035)*.035;
    world.backdrop.worldGroups.cosmic.rotation.y=elapsed*.006;
    for(const item of world.backdrop.animated){
      const phase=elapsed*.42+item.userData.phase;
      if(item.userData.motion==='rotate')item.rotation.y=item.userData.baseRotationY+phase*.32;
      else if(item.userData.motion==='float')item.position.y=item.userData.baseY+Math.sin(phase)*.14;
    }world.farPlanetRing.rotation.z=-.24+elapsed*.012;world.distantMoon.position.y=-1.6+Math.sin(elapsed*.12)*.12;
    const activeGroup=activeMinigameScene?.visible?activeMinigameScene:world.pageProps.root.children.find(group=>group.visible);
    if(activeGroup){for(const item of activeGroup.userData.animated){
      const phase=elapsed*(item.userData.motion==='rotate'||item.userData.motion==='spin'? .48:.8)+item.userData.phase;
      const motion=item.userData.motion;
      if(motion==='rotate'||motion==='spin')item.rotation.y=phase;
      else if(motion==='float'||motion==='orbit')item.position.y=item.userData.baseY+Math.sin(phase)*.16;
      else if(motion==='pulse'){const pulse=1+Math.sin(phase*1.8)*.07;item.scale.setScalar(pulse);}
      else if(motion==='slide')item.position.x=item.userData.baseX+Math.sin(phase)*.16;
      else if(motion==='flip')item.rotation.y=Math.sin(phase*.35)*.055;
      else if(motion==='roll')item.rotation.x=item.userData.baseRotationX+Math.sin(phase)*.12;
    }}
    if(activeMinigameScene){
      const pulse=activeMinigameScene.userData.eventPulse;
      if(pulse){
        const age=Math.max(0,(now-pulse.startedAt)/1000);
        if(age<.46){
          const strength=Math.sin(Math.PI*age/.46);
          const direction=pulse.kind==='bad'?-1:1;
          activeMinigameScene.scale.setScalar(1+strength*.035);
          activeMinigameScene.rotation.z=direction*strength*(pulse.kind==='bad'?.035:.018);
        }else{
          activeMinigameScene.scale.setScalar(1);
          activeMinigameScene.rotation.set(0,0,0);
          activeMinigameScene.userData.eventPulse=null;
        }
      }
    }
    if(!reduced()){
      const attr=world.geo.attributes.position;
      for(let i=0;i<world.seeds.length;i++){
        const seed=world.seeds[i],p=i*3;
        world.pos[p+1]-=seed.speed*dt;
        world.pos[p]+=Math.sin(elapsed*.28+seed.phase)*seed.drift*dt;
        if(world.pos[p+1]<-5)world.pos[p+1]=5;
      }
      attr.needsUpdate=true;
    }
    world.geo.setDrawRange(0,Math.max(12,Math.floor(world.seeds.length*Math.max(.2,Math.min(1,Number(profile.particleRatio)||1)))));
    renderer.render(world.scene,world.camera);
    if(!reduced())frame=window.requestAnimationFrame(draw);
  };
  const start=()=>{
    if(started||ambientOff())return;
    started=true;
    try{
      const canvas=document.createElement('canvas'),veil=document.createElement('div');
      canvas.className='ambient-world-canvas';canvas.setAttribute('aria-hidden','true');
      veil.className='ambient-world-vignette';veil.setAttribute('aria-hidden','true');
      document.body.prepend(canvas);document.body.insertBefore(veil,canvas.nextSibling);
      renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,Number(getPerformanceProfile()?.ambientPixelRatio)||1));renderer.setClearColor(0,0);
      world=buildWorld();loadModelsForPage=createBundledAmbientModelLoader(world,document);resize();update();
      attachActivityListeners();idle=false;armIdlePause();
      if(reduced())renderer.render(world.scene,world.camera);
      else frame=window.requestAnimationFrame(draw);
      window.addEventListener('resize',resize,{passive:true});
      window.addEventListener('techy-performance-profile', event=>{
        if(!renderer)return;
        const next=event.detail||getPerformanceProfile()||{};
        renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,Number(next.ambientPixelRatio)||1));
        world.geo.setDrawRange(0,Math.max(12,Math.floor(world.seeds.length*Math.max(.2,Math.min(1,Number(next.particleRatio)||1)))));
        update();resize();
      });
      timer=window.setInterval(update,60000);
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden){idle=true;window.clearTimeout(idleTimer);window.cancelAnimationFrame(frame);frame=0;}
        else{idle=true;lastFrame=0;update();renderer.render(world.scene,world.camera);}
      });
    }catch(error){
      console.warn('Ambient background unavailable; keeping the existing interface.',error);
      renderer?.dispose();renderer=null;started=false;
      document.querySelectorAll('.ambient-world-canvas,.ambient-world-vignette').forEach(node=>node.remove());
    }
  };
  const refresh=()=>{
    if(ambientOff()){
      document.body.classList.add('ambient-world-disabled');window.cancelAnimationFrame(frame);frame=0;return;
    }
    start();update();resize();
    if(renderer&&world){if(reduced()||idle)renderer.render(world.scene,world.camera);else if(!frame&&!document.hidden)frame=window.requestAnimationFrame(draw);}
  };
  const renderNow=()=>{
    if(!renderer||!world)return;
    update();
    if(ambientOff()){window.cancelAnimationFrame(frame);frame=0;return;}
    if(reduced()||idle)renderer.render(world.scene,world.camera);
    else if(!frame&&!document.hidden)frame=window.requestAnimationFrame(draw);
  };
  return{
    start,refresh,
    setMinigameScene(group){
      if(!group)return false;
      preview={worldId:getWorldId()||'home',page:'minigame'};
      start();
      if(!world)return false;
      if(activeMinigameScene){world.scene.remove(activeMinigameScene);activeMinigameScene.traverse(node=>{if(node.isMesh){node.geometry?.dispose();const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>material?.dispose());}});}
      activeMinigameScene=group;activeMinigameScene.visible=true;world.scene.add(activeMinigameScene);
      renderNow();
      return true;
    },
    triggerMinigameEvent(kind = 'good'){
      if(!activeMinigameScene?.visible)return false;
      activeMinigameScene.userData.onGameEvent?.({kind:kind==='bad'?'bad':'good'});
      noteActivity();
      renderNow();
      return true;
    },
    clearMinigameScene(){
      if(activeMinigameScene&&world){world.scene.remove(activeMinigameScene);activeMinigameScene.traverse(node=>{if(node.isMesh){node.geometry?.dispose();const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>material?.dispose());}});}
      activeMinigameScene=null;preview=null;renderNow();
    },
    setPreview(value){
      preview=value&&typeof value==='object'?{worldId:value.worldId||'home',page:value.page||'home'}:null;
      if(preview)start();
      renderNow();
    },
    clearPreview(){preview=null;renderNow();},
    dispose(){
      window.cancelAnimationFrame(frame);window.clearInterval(timer);window.clearTimeout(idleTimer);
      if(activityAttached)for(const event of ['pointerdown','keydown','wheel','touchstart'])document.removeEventListener(event,noteActivity,true);
      activityAttached=false;
      activeMinigameScene=null;
      if(world)world.scene.traverse(node=>{
        node.geometry?.dispose();
        if(Array.isArray(node.material))node.material.forEach(material=>material.dispose());
        else node.material?.dispose();
      });
      renderer?.dispose();renderer=null;world=null;loadModelsForPage=null;started=false;
      document.querySelectorAll('.ambient-world-canvas,.ambient-world-vignette').forEach(node=>node.remove());
    }
  };
}
