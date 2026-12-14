import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const dir='public/media';
await mkdir(dir,{recursive:true});
const sources=[
 {key:'market',name:'market.jpg',fallback:'/approved-assets/hero-produce.webp',urls:['https://images.pexels.com/photos/8422681/pexels-photo-8422681.jpeg?auto=compress&cs=tinysrgb&w=1280','https://images.pexels.com/photos/8422681/pexels-photo-8422681.jpeg?cs=srgb&dl=pexels-kampus-8422681.jpg&fm=jpg'],max:1800000},
 {key:'ingredients',name:'ingredients.jpg',fallback:'/approved-assets/product-tomatoes.webp',urls:['https://images.pexels.com/photos/7262345/pexels-photo-7262345.jpeg?auto=compress&cs=tinysrgb&w=1280','https://images.pexels.com/photos/7262345/pexels-photo-7262345.jpeg?cs=srgb&dl=pexels-sarah-chai-7262345.jpg&fm=jpg'],max:1800000},
 {key:'shopper',name:'shopper.jpg',fallback:'/approved-assets/hero-produce.webp',urls:['https://images.pexels.com/photos/27175531/pexels-photo-27175531.jpeg?auto=compress&cs=tinysrgb&w=1280','https://images.pexels.com/photos/27175531/pexels-photo-27175531.jpeg?cs=srgb&dl=pexels-helenalopes-27175531.jpg&fm=jpg'],max:1800000},
 {key:'video',name:'shopping.mp4',fallback:null,urls:['https://videos.pexels.com/video-files/8420591/8420591-hd_1280_720_25fps.mp4','https://videos.pexels.com/video-files/8420591/8420591-hd_1920_1080_25fps.mp4'],max:6000000}
];
async function fetchMedia(s){
 for(const url of s.urls){
  try{
   const res=await fetch(url,{signal:AbortSignal.timeout(9000),redirect:'follow',headers:{'User-Agent':'SoloBasket/1.0 media preparation','Accept':s.key==='video'?'video/mp4':'image/jpeg'}});
   const type=res.headers.get('content-type')||'';
   if(!res.ok||!res.body||!(s.key==='video'?type.includes('video/mp4'):type.includes('image/jpeg')))throw Error('unexpected media response '+res.status+' '+type);
   const size=Number(res.headers.get('content-length')||0);
   if(size>s.max)throw Error('asset exceeds size budget');
   const reader=res.body.getReader(),chunks=[];let bytes=0;
   while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>s.max){await reader.cancel();throw Error('asset exceeds size budget')}chunks.push(Buffer.from(value))}
   const data=Buffer.concat(chunks);
   if(s.key==='video'?!data.subarray(4,8).equals(Buffer.from('ftyp')):!(data[0]===255&&data[1]===216))throw Error('unexpected media signature');
   await writeFile(join(dir,s.name),data);
   console.log('Media ready: '+s.key+' ('+Math.round(bytes/1024)+' KB)');
   return [s.key,'/media/'+s.name];
  }catch(e){console.warn('Media candidate unavailable: '+s.key+' ('+e.message+')')}
 }
 console.warn('Using fallback for '+s.key);
 return [s.key,s.fallback];
}
const manifest=Object.fromEntries(await Promise.all(sources.map(fetchMedia)));
await writeFile(join(dir,'manifest.json'),JSON.stringify(manifest,null,2));
