import * as THREE from 'three';

export function buildMinigameEnvironment({ accent, secondary, floor = 0x101a2b, style = 'crystals' }) {
  const root = new THREE.Group();
  root.name = 'techy-minigame-environment';
  root.userData.animated = [];
  const mat = (color, emissive = color, intensity = 0.28, metalness = 0.42) =>
    new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, metalness, roughness: 0.38 });
  const a = mat(accent), b = mat(secondary), dark = mat(floor, 0x000000, 0, 0.18);
  const glow = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.38, depthWrite: false });
  const add = (geometry, material, position, scale = 1, motion = 'float') => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (Array.isArray(scale)) mesh.scale.set(...scale); else mesh.scale.setScalar(scale);
    mesh.userData.baseY = mesh.position.y;
    mesh.userData.baseX = mesh.position.x;
    mesh.userData.phase = Math.random() * Math.PI * 2;
    mesh.userData.motion = motion;
    root.add(mesh);
    if (motion) root.userData.animated.push(mesh);
    return mesh;
  };
  const box = (p, s, m = a, motion = 'float') => add(new THREE.BoxGeometry(1,1,1),m,p,s,motion);
  const orb = (p, s, m = a, motion = 'float') => add(new THREE.IcosahedronGeometry(0.55,1),m,p,s,motion);
  const crystal = (p, s = 0.8, m = a) => add(new THREE.OctahedronGeometry(0.75,0),m,p,s,'rotate');
  const ring = (p, s = 1, m = glow) => { const mesh=add(new THREE.TorusGeometry(0.9,0.035,7,48),m,p,s,'rotate'); mesh.rotation.x=Math.PI/2; return mesh; };
  box([0,-2.65,-12],[14,0.12,13],dark,'');
  for(let i=0;i<26;i++) orb([(Math.random()-.5)*13,(Math.random()-.5)*5,-9-Math.random()*8],0.035,glow,'float');

  if(style==='crystals'){ for(let i=0;i<10;i++) crystal([((i%5)-2)*2.15,-0.6+(i%3)*0.45,-10-Math.floor(i/5)*2.6],0.55+(i%3)*0.18,i%2?a:b); for(let i=0;i<4;i++)ring([(i-1.5)*2,-1.8,-11],0.85+i*.15); }
  if(style==='numbers'){ for(let i=0;i<8;i++){box([((i%4)-1.5)*2,-.35+Math.floor(i/4)*1.35,-10],[1.35,.18,1.2],i%2?a:b,'');box([((i%4)-1.5)*2,.05+Math.floor(i/4)*1.35,-9.85],[.08,.08,.08],glow,'pulse');} }
  if(style==='reactor'){ orb([0,0,-11],1.45,a,'pulse'); for(let i=0;i<5;i++)ring([0,0,-11],1.25+i*.32,i%2?a:b); }
  if(style==='grid'){ for(let r=0;r<4;r++)for(let c=0;c<5;c++){box([(c-2)*1.35,-.4,-9-r*1.1],[1.15,.12,.88,(1)],(r+c)%4===0?b:dark,''); if((r+c)%4===0)orb([(c-2)*1.35,-.1,-9-r*1.1],.18,a,'pulse');} }
  if(style==='circuit'){ for(let i=0;i<6;i++){const x=(i-2.5)*1.65;box([x+.78,0,-10],[1.45,.06,.08],glow,'');orb([x,0,-10],.28,i%2?a:b,'pulse');} }
  if(style==='factory'){ for(let i=0;i<6;i++){box([0,-1.5,-8-i*1.35],[6,.18,.9],dark,'');for(let lane=0;lane<3;lane++)box([(lane-1)*1.65,-1.22,-8-i*1.35],[.52,.35,.5],lane===1?a:b,'roll');} }
  if(style==='signals'){ for(let i=0;i<4;i++){const x=(i-1.5)*2.2;orb([x,.1,-10],.62,i%2?a:b,'pulse');ring([x,.1,-10],.78,glow);} }
  if(style==='data'){ for(let i=0;i<9;i++){box([((i%3)-1)*2,-.25+Math.floor(i/3)*1.15,-10],[1.1,.22,1.05],i%2?a:b,'roll');orb([((i%3)-1)*2,.18+Math.floor(i/3)*1.15,-9.8],.16,glow,'pulse');} }
  if(style==='maze'){ for(let i=0;i<12;i++){const x=((i%4)-1.5)*1.55,z=-8-Math.floor(i/4)*1.55;box([x,-.55,z],[.22,1.25,1.25],i%3?a:dark,'');} crystal([0,.25,-11],.5,b); }

  root.userData.onGameEvent = event => {
    const kind = event?.kind === 'bad' ? 'bad' : 'good';
    root.userData.eventPulse = { kind, startedAt: performance.now() };
    root.userData.eventCount = (root.userData.eventCount || 0) + 1;
  };

  return root;
}

export function disposeMinigameEnvironment(root) {
  if (!root) return;
  root.traverse(object => {
    if (!object.isMesh) return;
    object.geometry?.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach(material => material?.dispose());
  });
  root.removeFromParent();
}
