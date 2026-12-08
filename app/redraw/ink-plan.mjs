// This SVG uses native photo pixels. Parse its geometry attributes so the browser
// and the offline GLB exporter build the same scene from the same editable paths.
const sourceURL=new URL('./assets/campus-ink.svg',import.meta.url);
const svg=typeof window==='undefined'
  ? await (await import('node:fs/promises')).readFile(sourceURL,'utf8')
  : await fetch(sourceURL).then(response=>{
    if(!response.ok)throw new Error('Could not load campus-ink.svg');
    return response.text();
  });

const entities={amp:'&',lt:'<',quot:'"',apos:"'",gt:'>'};
const decode=value=>value.replace(/&(amp|lt|quot|apos|gt);/g,(_,name)=>entities[name]);
const features=new Map();
for(const [,tag,attributes] of svg.matchAll(/<(polygon|polyline)\s+([^<>]+?)\/>/g)){
  const data=Object.fromEntries([...attributes.matchAll(/([\w-]+)\s*=\s*"([^"]*)"/g)]
    .map(([,key,value])=>[key,decode(value)]));
  const kind=data['data-kind'];
  if(!kind||!data.points)continue;
  const coords=data.points.trim().split(/[\s,]+/).map(v=>Number(v)/3);
  if(coords.some(v=>!Number.isFinite(v))||coords.length%2||coords.length<(tag==='polygon'?6:4)){
    throw new Error('Invalid SVG geometry for '+data['data-name']);
  }
  const points=[];
  for(let i=0;i<coords.length;i+=2)points.push([coords[i],coords[i+1]]);
  if(!features.has(kind))features.set(kind,[]);
  features.get(kind).push({name:data['data-name'],points,data});
}
const select=kind=>features.get(kind)??[];
function one(kind){
  const feature=select(kind)[0];
  if(!feature)throw new Error('Missing '+kind+' in campus-ink.svg');
  return feature.points;
}
const groupByName=kind=>{
  const groups=new Map();
  for(const {name,points} of select(kind)){
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(points);
  }
  return groups;
};
const openings=groupByName('roof-opening');
const parking=groupByName('parking-mark');

export const boundary=one('terrain');
export const ringRoadEdges=select('belt-edge').map(feature=>feature.points);
export const ringRoadMedian=one('belt-median');
export const buildings=select('roof').map(({name,points,data})=>({
  name,roof:points,height:Number(data['data-height']),family:data['data-family'],courtyards:openings.get(name)??[],
}));
export const streets=select('road-guide').map(({points,data})=>[Number(data['data-width']),points]);
export const inkRoads=select('road-band');
export const lots=select('parking-lot').map(({name,points,data})=>({
  name,outline:points,angle:Number(data['data-angle']),ink:parking.get(name)??[],
  layout:data['data-layout']??'stalls',marks:select('parking-mark').filter(f=>f.name===name),
  layout:data['data-layout']??'stalls',marks:select('parking-mark').filter(f=>f.name===name),
}));
export const stadiumOutline=one('stadium-rim');
export const pitchOutline=one('stadium-field');

if(ringRoadEdges.length!==2||!buildings.length)throw new Error('Campus SVG requires a ring road and roofs');

export const sportSurfaces=select('sport-surface');
export const sportLines=select('sport-line');

export const siteLines=select('site-line');
export const roofSigns=select('roof-sign').map(f=>({...f,holes:select('roof-sign-hole').filter(h=>h.data['data-id']===f.data['data-id']).map(h=>h.points)}));
