import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const API='https://api.polyhaven.com';
const OUT=path.resolve('public/assets/ambient');
const ASSETS=[
  {name:'Potted Plant 01',page:'sky',position:[-4.1,-2.45,-11],size:2.25,motion:'float'},
  {name:'Wooden Display Shelves 01',page:'shop',position:[0,-2.65,-12.4],size:4.1,motion:''},
  {name:'Gamepad',page:'arcade',position:[0,-1.55,-9.2],size:1.55,motion:'float'},
  {name:'Classic Laptop',page:'developer',position:[0,-1.45,-9.25],size:2.15,motion:''},
  {name:'Book Encyclopedia Set 01',page:'changelog',position:[0,-1.55,-9.6],size:2.5,motion:'float'},
  {name:'Lantern 01',page:'events',position:[0,.15,-10.2],size:1.8,motion:'float'},
  {name:'Metal Office Desk',page:'settings',position:[0,-2.25,-12.1],size:4.2,motion:''}
];
const slug=value=>String(value).toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
const safePath=(root,relative)=>{
  const target=path.resolve(root,relative);
  if(target!==root&&!target.startsWith(root+path.sep))throw new Error('Unsafe asset path: '+relative);
  return target;
};
const getJson=async url=>{
  const response=await fetch(url,{headers:{'User-Agent':'TechyClicker-AmbientAssets/1.0'},signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw new Error('Poly Haven API returned '+response.status+' for '+url);
  return response.json();
};
const download=async(url,destination)=>{
  const parsed=new URL(url);
  if(parsed.protocol!=='https:'||!['dl.polyhaven.org','cdn.polyhaven.com'].includes(parsed.hostname))throw new Error('Unexpected Poly Haven asset host: '+parsed.hostname);
  const response=await fetch(url,{headers:{'User-Agent':'TechyClicker-AmbientAssets/1.0'},signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw new Error('Asset download failed ('+response.status+'): '+url);
  const bytes=Buffer.from(await response.arrayBuffer());
  await mkdir(path.dirname(destination),{recursive:true});
  await writeFile(destination,bytes);
  return bytes.length;
};

await mkdir(OUT,{recursive:true});
const catalogue=await getJson(API+'/assets?type=models');
const entries=Object.entries(catalogue);
const manifest={version:1,source:'Poly Haven',license:'CC0 1.0',models:[]};
let totalBytes=0;
for(const asset of ASSETS){
  const wanted=slug(asset.name);
  const match=entries.find(([id,info])=>slug(info?.name||id)===wanted)||entries.find(([id])=>slug(id)===wanted);
  if(!match)throw new Error('Could not find Poly Haven model: '+asset.name);
  const [id,info]=match;
  const files=await getJson(API+'/files/'+encodeURIComponent(id));
  const model=files?.gltf?.['1k']?.gltf;
  if(!model?.url)throw new Error('No 1k glTF download for '+asset.name);
  const modelDir=path.join(OUT,'models',id);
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
    id,name:info?.name||asset.name,author:Object.keys(info?.authors||{})[0]||'Unknown',
    source:'https://polyhaven.com/a/'+id,license:'CC0 1.0',
    entry:path.posix.join('models',id,mainName),page:asset.page,
    position:asset.position,size:asset.size,motion:asset.motion||''
  });
  console.log('Downloaded '+(info?.name||asset.name)+' ('+downloads.length+' files)');
}
await writeFile(path.join(OUT,'manifest.json'),JSON.stringify(manifest,null,2)+'\\n');
const credits=[
  '# Ambient 3D model credits',
  '',
  'All models below are downloaded from Poly Haven under CC0 1.0. They are bundled locally with Techy Clicker; no runtime third-party asset requests are made.',
  '',
  ...manifest.models.map(model=>'- **'+model.name+'** by '+model.author+' · [Poly Haven source]('+model.source+') · CC0 1.0')
].join('\\n')+'\\n';
await writeFile(path.join(OUT,'CREDITS.md'),credits);
console.log('Ambient models ready: '+manifest.models.length+' models, '+(totalBytes/1024/1024).toFixed(2)+' MB downloaded.');
