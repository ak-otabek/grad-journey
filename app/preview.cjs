const {createServer}=require('node:http');
const {readFile,stat}=require('node:fs/promises');
const {gzipSync}=require('node:zlib');
const {execFile}=require('node:child_process');
const {networkInterfaces}=require('node:os');
const path=require('node:path');
const {createPresenterApi}=require('./presenter-server.cjs');

const contentTypes={
  '.html':'text/html; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.svg':'image/svg+xml; charset=utf-8',
  '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg',
  '.png':'image/png',
  '.webp':'image/webp',
  '.mp4':'video/mp4',
  '.glb':'model/gltf-binary',
  '.ico':'image/x-icon',
  '.ttf':'font/ttf',
};
const hosted=process.argv.includes('--hosted');
const portVariable=hosted?'PORT':'KFUPM_PREVIEW_PORT';
const port=Number(process.env[portVariable] ?? (hosted?8080:4771));
if(!Number.isInteger(port)||port<1024||port>65535){
  console.error(portVariable+' must be a port between 1024 and 65535.');
  process.exit(1);
}
const address='http://127.0.0.1:'+port;
const lan=!hosted&&process.argv.includes('--lan');
const listenHost=lan||(hosted&&!process.argv.includes('--loopback'))?'0.0.0.0':'127.0.0.1';
const configuredOrigin=hosted?process.env.KFUPM_PUBLIC_ORIGIN:undefined;
let publicOrigin;
if(configuredOrigin){
  try{
    const url=new URL(configuredOrigin);
    if(url.protocol!=='https:'||(configuredOrigin!==url.origin&&configuredOrigin!==url.origin+'/')){
      throw new Error();
    }
    publicOrigin=url.origin;
  }catch{
    console.error('KFUPM_PUBLIC_ORIGIN must be an HTTPS origin such as https://example.com.');
    process.exit(1);
  }
}
if(hosted){
  contentTypes['.md']='text/plain; charset=utf-8';
  contentTypes['.txt']='text/plain; charset=utf-8';
}
const interfaces=Object.entries(networkInterfaces())
  .sort(([first],[second])=>Number(/wi.?fi|ethernet/i.test(second))-Number(/wi.?fi|ethernet/i.test(first)));
const lanAddresses=lan?interfaces.flatMap(([name,entries])=>
  /virtual|vethernet|wsl|hyper-v|docker|loopback|tailscale/i.test(name)?[]:entries
    .filter(entry=>entry.family==='IPv4'&&!entry.internal&&!entry.address.startsWith('169.254.'))
    .map(entry=>'http://'+entry.address+':'+port)):[];
const presenter=createPresenterApi(lanAddresses[0],publicOrigin);
// Hosted visitors fetch every module over the internet, so text assets are
// gzipped once per file version and kept in memory.
const compressible=new Set(['.html','.css','.js','.mjs','.json','.svg','.md','.txt']);
const gzipCache=new Map();
async function gzipped(file,data){
  const {mtimeMs,size}=await stat(file);
  const key=mtimeMs+':'+size;
  const cached=gzipCache.get(file);
  if(cached?.key===key)return cached.body;
  const body=gzipSync(data,{level:9});
  gzipCache.set(file,{key,body});
  return body;
}
const server=createServer(async (request,response)=>{
  try{
    const url=new URL(request.url,address);
    if(await presenter(request,response,url))return;
    const requested=decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname);
    const file=path.resolve(__dirname,'.'+requested);
    if(!file.startsWith(__dirname+path.sep)||!contentTypes[path.extname(file)]){
      response.writeHead(404).end('Not found');
      return;
    }
    const data=await readFile(file);
    const headers={'Content-Type':contentTypes[path.extname(file)],'Cache-Control':'no-store'};
    if(path.extname(file)==='.mp4'){
      headers['Accept-Ranges']='bytes';
      const range=request.headers.range;
      if(range){
        const match=/^bytes=(\d*)-(\d*)$/.exec(range);
        const start=match?.[1]?Number(match[1]):Math.max(0,data.length-Number(match?.[2]));
        const end=match?.[1]&&match[2]?Math.min(Number(match[2]),data.length-1):data.length-1;
        if(!match||!Number.isSafeInteger(start)||start>=data.length||start>end){
          response.writeHead(416,{...headers,'Content-Range':'bytes */'+data.length}).end();
          return;
        }
        response.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${data.length}`,'Content-Length':end-start+1});
        response.end(request.method==='HEAD'?undefined:data.subarray(start,end+1));
        return;
      }
    }
    let body=data;
    if(hosted&&compressible.has(path.extname(file))){
      headers['Vary']='Accept-Encoding';
      if(/\bgzip\b/.test(request.headers['accept-encoding']??'')){
        body=await gzipped(file,data);
        headers['Content-Encoding']='gzip';
      }
    }
    response.writeHead(200,{...headers,'Content-Length':body.length});
    response.end(request.method==='HEAD'?undefined:body);
  }catch{
    response.writeHead(404).end('Not found');
  }
});

server.once('error',error=>{
  if(!hosted&&error.code==='EADDRINUSE'&&process.argv.includes('--open')&&process.platform==='win32'){
    execFile('cmd.exe',['/d','/c','start','""',address],{windowsHide:true});
    return;
  }
  console.error(error.code==='EADDRINUSE'
    ? 'The port is already in use. Choose another port with '+portVariable+'.'
    : error.message);
  process.exitCode=1;
});
server.listen(port,listenHost,()=>{
  console.log(hosted?'KFUPM hosted app listening on port '+port:'KFUPM local preview: '+address);
  for(const url of lanAddresses)console.log('KFUPM network preview: '+url);
  if(!hosted&&process.argv.includes('--open')&&process.platform==='win32'){
    execFile('cmd.exe',['/d','/c','start','""',address],{windowsHide:true},error=>{
      if(error)console.error('Open '+address+' in your browser.');
    });
  }
});
