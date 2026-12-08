import qrcode from './presenter-qr.mjs';

const endpoint='/api/presenter';
const storageKey='kfupm-presenter-v1';
const pollDelay=850;
const codePattern=/^[2-9A-HJ-NP-Z]{6}$/;
const labels={
  en:{
    title:'Presenter mode', close:'Close', create:'Start session', join:'Join session',
    code:'Session code', startHelp:'Start a session to guide judges through the same tour, or enter a presenter’s code.',
    share:'Share this code or scan the QR on another device.', copy:'Copy link',
    local:'This link is local to this computer. Start the preview with --lan for devices on the same network.',
    sameNetwork:'Open the link on a device connected to the same network.',
    anywhere:'Anyone can open this link on their phone, on any network.',
    live:'Session live', follow:'Following presenter', paused:'Following paused',
    pause:'Pause following', resume:'Catch up', leave:'Leave session', end:'End session',
    starting:'Starting session…', checking:'Joining session…', reconnect:'Reconnecting…',
    invalid:'Enter a valid six-character session code.',
    missing:'Session code not found. Check the code with the presenter.',
    ended:'This session has ended. Enter a new code to rejoin.',
    failed:'The session server is unreachable. Try again when connected.',
    copied:'Link copied.', selected:'Link selected. Copy it to share.'
  },
  ar:{
    title:'وضع المقدم', close:'إغلاق', create:'بدء جلسة', join:'الانضمام إلى الجلسة',
    code:'رمز الجلسة', startHelp:'ابدأ جلسة لاصطحاب لجنة التحكيم في الجولة، أو أدخل رمز المقدم.',
    share:'شارك الرمز أو امسح رمز الاستجابة السريعة بجهاز آخر.', copy:'نسخ الرابط',
    local:'هذا الرابط خاص بهذا الحاسوب. شغّل المعاينة بالخيار --lan لربط الأجهزة على الشبكة نفسها.',
    sameNetwork:'افتح الرابط على جهاز متصل بالشبكة نفسها.',
    anywhere:'يمكن لأي شخص فتح هذا الرابط على هاتفه ومن أي شبكة.',
    live:'الجلسة مباشرة', follow:'متابعة المقدم', paused:'المتابعة متوقفة مؤقتًا',
    pause:'إيقاف المتابعة مؤقتًا', resume:'اللحاق بالمقدم', leave:'مغادرة الجلسة', end:'إنهاء الجلسة',
    starting:'جارٍ بدء الجلسة…', checking:'جارٍ الانضمام إلى الجلسة…', reconnect:'جارٍ إعادة الاتصال…',
    invalid:'أدخل رمز جلسة صالحًا من ستة أحرف أو أرقام.',
    missing:'لم يُعثر على رمز الجلسة. تحقق من الرمز مع المقدم.',
    ended:'انتهت هذه الجلسة. أدخل رمزًا جديدًا للانضمام مجددًا.',
    failed:'يتعذر الاتصال بخادم الجلسة. حاول مجددًا عند الاتصال.',
    copied:'تم نسخ الرابط.', selected:'تم تحديد الرابط. انسخه للمشاركة.'
  }
};

function normalizeCode(value){
  return String(value??'').replace(/[٠-٩۰-۹]/g,digit=>String(digit.charCodeAt(0)&15))
    .replace(/[\s-]+/g,'').toUpperCase();
}

async function request(path='',{method='GET',token,state}={}){
  const headers={};
  if(token)headers.Authorization='Bearer '+token;
  if(state)headers['Content-Type']='application/json';
  const response=await fetch(endpoint+path,{
    method,headers,body:state?JSON.stringify(state):undefined,
    cache:'no-store',signal:AbortSignal.timeout(4500)
  });
  if(!response.ok)throw Object.assign(new Error('Presenter session request failed'),{status:response.status});
  return response.json();
}

function saveRoom(room){
  try{
    if(!room)sessionStorage.removeItem(storageKey);
    else{
      const {role,code,token,networkOrigin,paused}=room;
      sessionStorage.setItem(storageKey,JSON.stringify({role,code,token,networkOrigin,paused}));
    }
  }catch{}
}

function restoreRoom(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(storageKey));
    if(codePattern.test(saved?.code)&&['host','judge'].includes(saved.role))return saved;
  }catch{}
  return null;
}

const loopback=host=>['localhost','127.0.0.1','[::1]'].includes(host);

export function mountPresenter({button,alternateButton,getState,applyState,getLanguage}){
  const controls=[button,alternateButton].filter(Boolean);
  const dialog=document.createElement('dialog');
  dialog.id='presenter-dialog';
  dialog.className='presenter-dialog';
  dialog.setAttribute('data-no-translate','');
  dialog.setAttribute('aria-labelledby','presenter-title');
  dialog.innerHTML=`
    <header>
      <h2 id="presenter-title" data-copy="title"></h2>
      <button type="button" data-action="close" data-copy="close"></button>
    </header>
    <section data-view="start">
      <p data-copy="startHelp"></p>
      <button type="button" data-primary data-action="create" data-copy="create"></button>
      <form>
        <label for="presenter-code" data-copy="code"></label>
        <div class="presenter-row">
          <input id="presenter-code" type="text" dir="ltr" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
          <button type="submit" data-copy="join"></button>
        </div>
      </form>
    </section>
    <section data-view="host" hidden>
      <p data-copy="share"></p>
      <output class="presenter-code" dir="ltr" aria-labelledby="presenter-code-label"></output>
      <span class="presenter-sr" id="presenter-code-label" data-copy="code"></span>
      <div class="presenter-qr" aria-hidden="true"></div>
      <p data-field="network"></p>
      <div class="presenter-row">
        <input type="url" dir="ltr" readonly data-field="link">
        <button type="button" data-action="copy" data-copy="copy"></button>
      </div>
      <button type="button" data-action="end" data-copy="end"></button>
    </section>
    <section data-view="judge" hidden>
      <output class="presenter-code" dir="ltr" aria-labelledby="presenter-code-label"></output>
      <div class="presenter-row">
        <button type="button" data-primary data-action="follow"></button>
        <button type="button" data-action="leave" data-copy="leave"></button>
      </div>
    </section>
    <p class="presenter-status" role="status" aria-live="polite"></p>
  `;
  document.body.append(dialog);
  const controlParts=controls.map(control=>{
    control.setAttribute('data-no-translate','');
    control.setAttribute('aria-haspopup','dialog');
    control.setAttribute('aria-controls',dialog.id);
    const glyph=document.createElement('span');
    glyph.className='icon presenter-launch-icon';
    glyph.setAttribute('aria-hidden','true');
    glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M8 20h8m-4-3.5V20m-3.5-8 2-2 2 2 3-3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const caption=document.createElement('span');
    caption.className='presenter-launch-caption';
    control.replaceChildren(glyph,caption);
    return {glyph,caption};
  });
  const find=selector=>dialog.querySelector(selector);
  const codeField=find('#presenter-code');
  const linkField=find('[data-field="link"]');
  const statusNode=find('.presenter-status');
  const followButton=find('[data-action="follow"]');
  let room=null;
  let pending=false;
  let message='';
  let trigger=null;
  let timer;
  let currentLink='';

  function render(){
    const lang=getLanguage()==='ar'?'ar':'en';
    const t=labels[lang];
    dialog.lang=lang;
    dialog.dir=lang==='ar'?'rtl':'ltr';
    for(const node of dialog.querySelectorAll('[data-copy]'))node.textContent=t[node.dataset.copy];
    for(const node of dialog.querySelectorAll('[data-view]')){
      node.hidden=node.dataset.view!==(room?.role??'start');
    }
    find('[data-action="create"]').disabled=pending;
    find('[type="submit"]').disabled=pending;
    find('[data-action="end"]').disabled=pending;
    if(room){
      find('[data-view="'+room.role+'"] output').value=room.code;
      followButton.textContent=t[room.paused?'resume':'pause'];
      if(room.role==='host'){
        const base=new URL(location.pathname,loopback(location.hostname)&&room.networkOrigin||location.origin);
        base.searchParams.set('join',room.code);
        if(currentLink!==base.href){
          currentLink=base.href;
          linkField.value=currentLink;
          const qr=qrcode(0,'M');
          qr.addData(currentLink);
          qr.make();
          find('.presenter-qr').innerHTML=qr.createSvgTag(4,16);
        }
        linkField.setAttribute('aria-label',t.copy);
        find('[data-field="network"]').textContent=t[loopback(base.hostname)?'local':base.protocol==='https:'?'anywhere':'sameNetwork'];
      }
    }
    const connection=room&&(!room.connected?'reconnect':room.role==='host'?'live':room.paused?'paused':'follow');
    const status=t[message||connection]??'';
    if(statusNode.textContent!==status)statusNode.textContent=status;
    const buttonText=t[connection]??t.title;
    for(const [index,control] of controls.entries()){
      const {glyph,caption}=controlParts[index];
      if(!control.contains(caption))control.replaceChildren(glyph,caption);
      if(caption.textContent!==buttonText)caption.textContent=buttonText;
      control.setAttribute('aria-label',connection?t.title+' · '+buttonText:t.title);
      control.title=buttonText;
      control.dataset.presenterStatus=connection||'idle';
    }
  }

  function show(){
    if(dialog.open)return;
    trigger=document.activeElement;
    render();
    dialog.showModal();
    const initial=room?find(room.role==='host'?'[data-action="close"]':'[data-action="follow"]'):codeField;
    initial.focus();
  }

  function removeJoinCode(){
    const url=new URL(location.href);
    if(!url.searchParams.has('join'))return;
    url.searchParams.delete('join');
    history.replaceState(history.state,'',url);
  }

  function clear(nextMessage=''){
    room=null;
    pending=false;
    message=nextMessage;
    clearTimeout(timer);
    saveRoom(null);
    removeJoinCode();
    render();
  }

  function applyLatest(target){
    const data=target.latest;
    if(!data)return;
    if(target.role==='host'&&target.restoring){
      target.restoring=false;
      if(!target.queued)applyState(data.state);
      return;
    }
    if(target.role==='judge'&&!target.paused&&target.applied!==data.version){
      target.applied=data.version;
      applyState(data.state);
    }
  }

  function accept(target,data){
    target.connected=true;
    target.latest=data;
    applyLatest(target);
  }

  function schedule(target,delay=pollDelay){
    if(target!==room)return;
    clearTimeout(timer);
    timer=setTimeout(()=>update(target),delay);
  }

  async function update(target){
    if(target!==room||pending||target.requesting)return;
    target.requesting=true;
    const sending=target.queued;
    try{
      const data=await request('/'+target.code,sending?{method:'PUT',token:target.token,state:sending}:{});
      if(target!==room)return;
      if(sending===target.queued)target.queued=null;
      const changed=!target.connected;
      accept(target,data);
      if(changed)render();
    }catch(error){
      if(target!==room)return;
      if(error.status===404||error.status===403){
        clear('ended');
        if(document.visibilityState==='visible')show();
      }else{
        target.connected=false;
        render();
      }
    }finally{
      target.requesting=false;
      schedule(target,target.connected&&target.queued?0:pollDelay);
    }
  }

  const publicState=(state=getState())=>{
    const {phase,stop,poi}=state;
    return {phase,stop,poi:poi??null};
  };

  async function start(role,code){
    if(pending||room)return;
    if(role==='judge'&&!codePattern.test(code)){
      message='invalid';
      render();
      return;
    }
    pending=true;
    message=role==='host'?'starting':'checking';
    render();
    try{
      const data=role==='host'?await request('',{method:'POST',state:publicState()}):await request('/'+code);
      room={role,code:data.code??code,token:data.token,networkOrigin:data.networkOrigin,paused:false};
      message='';
      accept(room,data);
      saveRoom(room);
      schedule(room);
      if(role==='judge'&&dialog.open)dialog.close();
    }catch(error){
      message=error.status===404?'missing':'failed';
    }finally{
      pending=false;
      render();
    }
  }

  for(const control of controls)control.addEventListener('click',show);
  dialog.addEventListener('close',()=>{
    if(trigger instanceof HTMLElement)trigger.focus({preventScroll:true});
  });
  find('[data-action="close"]').addEventListener('click',()=>dialog.close());
  find('[data-action="create"]').addEventListener('click',()=>start('host'));
  find('form').addEventListener('submit',event=>{
    event.preventDefault();
    start('judge',normalizeCode(codeField.value));
  });
  followButton.addEventListener('click',()=>{
    if(room?.role!=='judge')return;
    room.paused=!room.paused;
    if(room.paused)room.applied=null;
    else applyLatest(room);
    saveRoom(room);
    render();
  });
  find('[data-action="leave"]').addEventListener('click',()=>{
    clear();
    dialog.close();
  });
  find('[data-action="end"]').addEventListener('click',async()=>{
    if(room?.role!=='host'||pending)return;
    pending=true;
    render();
    try{
      await request('/'+room.code,{method:'DELETE',token:room.token});
      clear();
      dialog.close();
    }catch(error){
      if(error.status===404||error.status===403)clear('ended');
      else message='failed';
    }finally{
      pending=false;
      if(room)schedule(room,0);
      render();
    }
  });
  find('[data-action="copy"]').addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(currentLink);
      message='copied';
    }catch{
      linkField.focus();
      linkField.select();
      message='selected';
    }
    render();
  });
  document.addEventListener('journeylanguagechange',render);
  window.addEventListener('online',()=>{if(room)schedule(room,0);});
  document.addEventListener('visibilitychange',()=>{if(room&&!document.hidden)schedule(room,0);});

  const joinCode=normalizeCode(new URL(location.href).searchParams.get('join'));
  const saved=restoreRoom();
  if(saved&&(!joinCode||saved.code===joinCode)){
    room={...saved,restoring:saved.role==='host'};
    schedule(room,0);
  }else if(joinCode){
    saveRoom(null);
    codeField.value=joinCode;
    show();
    start('judge',joinCode);
  }
  render();
  return {
    publish(state){
      if(room?.role!=='host')return;
      room.queued=publicState(state);
      message='';
      if(!room.requesting)schedule(room,0);
    },
    following:()=>room?.role==='judge'&&!room.paused
  };
}
