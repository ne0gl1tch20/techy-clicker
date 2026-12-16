import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const API='https://api.polyhaven.com';
const OUT=path.resolve('public/assets/ambient');
const ASSETS=[
  {id:'potted_plant_01',page:'sky',position:[-4.1,-2.45,-11],size:2.25,motion:'float'},
  {id:'wooden_display_shelves_01',page:'shop',position:[0,-2.65,-12.4],size:4.1,motion:''},
  {id:'portable_cassette_player',page:'music',position:[0,-1.25,-9.4],size:2.2,motion:'float'},
  {id:'pocket_watch',page:'stats',position:[2.2,-.65,-9.7],size:1.15,motion:'rotate'},
  {id:'postcard_set_01',page:'mailbox',position:[1.6,-.75,-9.4],size:1.65,motion:'float'},
  {id:'wooden_lantern_01',page:'events',position:[0,.1,-10.2],size:1.8,motion:'float'},
  // Handpicked Save Rank props from Poly Haven, loaded only into their matching world.
  {id:'industrial_microscope',page:'save-rank-home',position:[-5.05,-2.72,-9.15],size:1.55,motion:'rotate'},
  {id:'circuit_board',page:'save-rank-home',position:[4.85,-2.0,-9.15],size:1.8,motion:''},
  {id:'strawberry_chocolate_cake',page:'save-rank-candy',position:[5.05,-2.72,-7.55],size:1.55,motion:'float'},
  {id:'food_pomegranate_01',page:'save-rank-candy',position:[-5.65,-2.55,-12.1],size:1.35,motion:'float'},
  {id:'vintage_spacecraft_instrument',page:'save-rank-cosmic',position:[5.15,-1.75,-9.55],size:1.85,motion:''},
  {id:'moon_rock_01',page:'save-rank-cosmic',position:[-5.15,-2.75,-9.2],size:1.75,motion:''}
];
const safePath=(root,relative)=>{
  const target=path.resolve(root,relative);
  if(target!==root&&!target.startsWith(root+path.sep))throw new Error('Unsafe asset path: '+relative);
  return target;
};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const withRetry=async(label,operation,{attempts=4,baseDelay=1200}={})=>{
  let lastError;
  for(let attempt=1;attempt<=attempts;attempt++){
    try{return await operation();}
    catch(error){
      lastError=error;
      if(attempt===attempts)break;
      const delay=baseDelay*2**(attempt-1);
      console.warn(label+' failed (attempt '+attempt+'/'+attempts+'): '+error.message+'; retrying in '+(delay/1000)+'s');
      await sleep(delay);
    }
  }
  throw new Error(label+' failed after '+attempts+' attempts: '+lastError?.message,{cause:lastError});
};
const getJson=async url=>withRetry('Poly Haven API request',async()=>{
  const response=await fetch(url,{headers:{'User-Agent':'TechyClicker-AmbientAssets/1.0'},signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw new Error('Poly Haven API returned '+response.status+' for '+url);
  return response.json();
});
const download=async(url,destination)=>{
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||!['dl.polyhaven.org','cdn.polyhaven.com'].includes(parsed.hostname))throw new Error('Unexpected Poly Haven asset host: '+parsed.hostname);
  return withRetry('Ambient asset download',async()=>{
    const response=await fetch(url,{headers:{'User-Agent':'TechyClicker-AmbientAssets/1.0'},signal:AbortSignal.timeout(120000)});
    if(!response.ok)throw new Error('Asset download failed ('+response.status+'): '+url);
    const bytes=Buffer.from(await response.arrayBuffer());
    if(!bytes.length)throw new Error('Asset download returned an empty file: '+url);
    await mkdir(path.dirname(destination),{recursive:true});
    await writeFile(destination,bytes);
    return bytes.length;
  },{attempts:3,baseDelay:2000});
};

await mkdir(OUT,{recursive:true});
const catalogue=await getJson(API+'/assets?type=models');
const entries=Object.entries(catalogue);
const manifest={version:1,source:'Poly Haven',license:'CC0 1.0',models:[]};
let totalBytes=0;
for(const asset of ASSETS){
  const match=entries.find(([id])=>id===asset.id);
  if(!match)throw new Error('Could not find Poly Haven model id: '+asset.id);
  const [id,info]=match;
  const files=await getJson(API+'/files/'+encodeURIComponent(id));
  const model=files?.gltf?.['1k']?.gltf;
  if(!model?.url)throw new Error('No 1k glTF download for '+asset.id);
  const mainName=path.basename(new URL(model.url).pathname);
  const downloads=[{url:model.url,relative:path.posix.join('models',id,mainName)}];
  for(const [relative,file] of Object.entries(model.include||{})){
    if(file?.url)downloads.push({url:file.url,relative:path.posix.join('models',id,relative)});
  }
  for(const item of downloads){
    const destination=safePath(OUT,item.relative);
    totalBytes+=await download(item.url,destination);
  }
  manifest.models.push({
    id,name:info?.name||asset.id,author:Object.keys(info?.authors||{})[0]||'Unknown',
    source:'https://polyhaven.com/a/'+id,license:'CC0 1.0',
    entry:path.posix.join('models',id,mainName),page:asset.page,
    position:asset.position,size:asset.size,motion:asset.motion||''
  });
  console.log('Downloaded '+(info?.name||id)+' ('+downloads.length+' files)');
}
await writeFile(path.join(OUT,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
const credits=[
  '# Ambient 3D model credits',
  '',
  'All models below are downloaded from Poly Haven under CC0 1.0. They are bundled locally with Techy Clicker; no runtime third-party asset requests are made.',
  '',
  ...manifest.models.map(model=>'- **'+model.name+'** by '+model.author+' · [Poly Haven source]('+model.source+') · CC0 1.0')
].join('\n')+'\n';
await writeFile(path.join(OUT,'CREDITS.md'),credits);
console.log('Ambient models ready: '+manifest.models.length+' models, '+(totalBytes/1024/1024).toFixed(2)+' MB downloaded.');
