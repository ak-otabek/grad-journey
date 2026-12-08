const {randomBytes,randomInt}=require('node:crypto');

const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const roomLifetime=12*60*60*1000;
const sceneKey=/^[A-Za-z0-9_-]{1,80}$/;

function reply(response,status,data){
  response.writeHead(status,{
    'Content-Type':'application/json; charset=utf-8',
    'Cache-Control':'no-store'
  }).end(JSON.stringify(data));
  return true;
}

async function readState(request){
  if(!/^application\/json(?:;|$)/i.test(request.headers['content-type']??''))return null;
  if(Number(request.headers['content-length'])>2048){
    request.resume();
    return null;
  }
  const chunks=[];
  let size=0;
  for await(const chunk of request){
    size+=chunk.length;
    if(size<=2048)chunks.push(chunk);
  }
  if(size>2048)return null;
  try{
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const {phase,stop,poi}=data;
    if(Object.keys(data).length!==3||
      !['dashboard','tour'].includes(phase)||
      typeof stop!=='string'||!sceneKey.test(stop)||
      (poi!==null&&(typeof poi!=='string'||!sceneKey.test(poi))))return null;
    return {phase,stop,poi};
  }catch{return null;}
}

function createPresenterApi(networkOrigin,publicOrigin){
  const rooms=new Map();
  const publicState=room=>({state:room.state,version:room.version});
  const missing=response=>reply(response,404,{error:'missing'});

  return async function presenterApi(request,response,url){
    if(!url.pathname.startsWith('/api/presenter'))return false;
    const match=/^\/api\/presenter(?:\/([2-9A-HJ-NP-Z]{6}))?$/.exec(url.pathname);
    if(!match)return missing(response);
    const [,code]=match;
    const now=Date.now();
    for(const [id,room] of rooms){
      if(room.expires<now)rooms.delete(id);
    }

    const method=request.method;
    const origin=request.headers.origin;
    if(method!=='GET'&&origin&&(publicOrigin?origin!==publicOrigin:new URL(origin).host!==request.headers.host)){
      return reply(response,403,{error:'forbidden'});
    }
    if(!code&&method==='POST'){
      if(rooms.size>=100)return reply(response,503,{error:'busy'});
      const state=await readState(request);
      if(!state)return reply(response,400,{error:'state'});
      let id;
      do{
        id=Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('');
      }while(rooms.has(id));
      const token=randomBytes(24).toString('hex');
      const room={token,state,version:1,expires:now+roomLifetime};
      rooms.set(id,room);
      return reply(response,201,{code:id,token,networkOrigin,...publicState(room)});
    }

    const room=rooms.get(code);
    if(!room)return missing(response);
    if(method==='GET')return reply(response,200,publicState(room));
    if(request.headers.authorization!=='Bearer '+room.token){
      return reply(response,403,{error:'forbidden'});
    }
    if(method==='PUT'){
      const state=await readState(request);
      if(!state)return reply(response,400,{error:'state'});
      if(rooms.get(code)!==room)return missing(response);
      const previous=room.state;
      if(previous.phase!==state.phase||previous.stop!==state.stop||previous.poi!==state.poi){
        room.state=state;
        room.version++;
      }
      room.expires=now+roomLifetime;
      return reply(response,200,publicState(room));
    }
    if(method==='DELETE'){
      rooms.delete(code);
      return reply(response,200,{ended:true});
    }
    return reply(response,405,{error:'method'});
  };
}

module.exports={createPresenterApi};
