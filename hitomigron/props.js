const propCatalog = {
  toast:'Toast', loaf:'Bread', pizza:'Pizza', slice:'Pizza slice', bag:'Paper bag',
  stool:'Stool', skateboard:'Skateboard', umbrella:'Umbrella', 'pink-umbrella':'Pink umbrella',
  laptop:'Laptop', guitar:'Guitar', rod:'Fishing rod', float:'Float', microphone:'Microphone',
  radio:'Radio', 'watering-can':'Watering can', daisy:'Daisy', cup:'Teacup', book:'Book', gift:'Gift'
};
const propImages = new Map();
let props = [], activeProp = null, hitRegions = [];
const anchors = ['leftHand','rightHand','head','back','feet','body'];
const defaults = {x:.5,y:.5,scale:.48,rotation:0,opacity:1,visible:true,flipX:false,flipY:false,
  layer:'front',actor:null,anchor:'rightHand',dx:0,dy:0,mode:'linear'};
async function cacheProp(asset) {
  if(propImages.has(asset))return;
  const image = new Image();
  if(Object.hasOwn(propCatalog,asset)) image.src='props/'+asset+'.png';
  else if(typeof asset==='string' && asset.startsWith('data:image/png;base64,iVBORw0KGgo')) image.src=asset;
  else throw Error('Choose a catalog prop or a PNG file.');
  await image.decode();
  propImages.set(asset,image);
}
async function prepareProps(scene) {
  await Promise.all([...new Set((scene.props??[]).map(p=>p.asset))].map(cacheProp));
}
function propKey(data,length) {
  const key={};
  for(const field of Object.keys(defaults))key[field]=data[field]===undefined?defaults[field]:data[field];
  key.t=Math.round(validNumber(data.t,0,length,'Prop time')*100)/100;
  for(const field of ['x','y','dx','dy'])validNumber(key[field],-100,100,field);
  validNumber(key.scale,.01,10,'Scale');
  validNumber(key.rotation,-36000,36000,'Rotation');
  validNumber(key.opacity,0,1,'Opacity');
  for(const field of ['visible','flipX','flipY'])if(typeof key[field]!=='boolean')throw Error('Expected boolean '+field);
  if(![null,'hitomi','pig'].includes(key.actor)||!anchors.includes(key.anchor)||
     !['front','behind'].includes(key.layer)||!['linear','hold'].includes(key.mode))throw Error('Invalid prop attachment, layer or mode.');
  return key;
}
function readProps(items,length) {
  const ids=new Set();
  return items.map(({asset,id,keys})=>{
    if(!propImages.has(asset))throw Error('Load this PNG with prepareProps(scene) first.');
    if(typeof id!=='string'||!id||ids.has(id))throw Error('Each prop needs a unique ID.');
    ids.add(id);
    const sorted=keys.map(k=>propKey(k,length)).sort((a,b)=>a.t-b.t);
    if(!sorted.length||sorted.some((k,i)=>i&&k.t===sorted[i-1].t))throw Error('Expected distinct prop keys.');
    return {id,asset,keys:sorted};
  });
}
function sampleProp(prop,t) {
  const {key,next}=segment(prop,t);
  if(!key)return null;
  const state={...key};
  if(next&&key.mode==='linear'){
    const fraction=(t-key.t)/(next.t-key.t);
    const fields=['scale','rotation','opacity'];
    if(!key.actor&&!next.actor)fields.push('x','y');
    if(key.actor===next.actor&&key.anchor===next.anchor)fields.push('dx','dy');
    for(const k of fields)state[k]=lerp(key[k],next[k],fraction);
  }
  return state;
}
function propById(id) {
  const p=props.find(p=>p.id===id);
  if(!p)throw Error('Unknown prop ID.');
  return p;
}
function addProp(asset,options={}) {
  let i=1;
  while(props.some(p=>p.id==='p'+i))i++;
  const id='p'+i;
  const [prop]=readProps([{asset,id,keys:[{t:tick(time),x:camera.x,y:camera.y,...options}]}],duration);
  props.push(prop);
  selectProp(id);
  return id;
}
async function uploadProp(file,options) {
  const asset=await new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
  await cacheProp(asset);
  return addProp(asset,options);
}
function setPropKeyframe(id,data) {
  const p=propById(id);
  const at=tick(validNumber(data.t??time,0,duration,'Prop time'));
  const key=propKey({...sampleProp(p,at)??p.keys[0],...data,t:at},duration);
  p.keys=p.keys.filter(k=>k.t!==at).concat(key).sort((a,b)=>a.t-b.t);
  refreshPropUI();
  return {...key};
}
function removeProp(id) {
  propById(id);
  props=props.filter(p=>p.id!==id);
  selectProp(activeProp===id?props[0]?.id:activeProp);
}
function deletePropKeyframe(id,t) {
  const p=propById(id);
  if(!p.keys.some(k=>k.t===t))return false;
  if(p.keys.length===1)removeProp(id);
  else {p.keys=p.keys.filter(k=>k.t!==t);refreshPropUI();}
  return true;
}
function attachProp(id,actor,anchor='rightHand',t=time,dx=0,dy=0) {
  if(!['hitomi','pig'].includes(actor))throw Error('Choose hitomi or pig.');
  return setPropKeyframe(id,{t,actor,anchor,dx,dy});
}
// Normalized offsets within the ink bounds of each individual sprite cell.
const handPositions=[
  [.63,.58,.41,.57],[.59,.57,.37,.58],[.81,.58,.19,.58],[.17,.58,.83,.58],
  [.79,.56,.38,.6],[.62,.6,.21,.56],[.36,.56,.85,.58],[.15,.58,.64,.56]
];
function propPosition(k,actors,w,h,size,chibi,t) {
  if(!k.actor)return [k.x*w,k.y*h];
  const p=actors.find(a=>a.asset===k.actor);
  const variant=p.asset+(chibi?'Chibi':p.walking?'':'Idle');
  const frame=Math.floor(p.walking?p.phase:chibi?0:p.idlePhase);
  const [left,top,right,bottom]=poseBounds[variant][p.row][frame];
  const [lx,ly,rx,ry]=handPositions[p.row];
  const [u,v]={
    leftHand:[lx,ly],rightHand:[rx,ry],head:[.5,0],body:[.5,.53],
    back:[[.16,.84,.5,.5,.25,.75,.35,.65][p.row],.46],feet:[.5,1]
  }[k.anchor];
  let ax=lerp(left,right,u),ay=lerp(top,bottom,v);
  const hands=handCenters[variant][p.row];
  if(hands && (k.anchor==='leftHand'||k.anchor==='rightHand')){
    const index=k.anchor==='leftHand'?0:2;
    const cycle=Array.isArray(hands[0]);
    const pair=cycle?hands[frame%hands.length]:hands;
    const [x0,y0,x1,y1]=poseBounds[variant][p.row][0];
    ax=pair[index]*2+(cycle?0:(left+right-x0-x1)/2);
    ay=pair[index+1]*2+(cycle?0:(top+bottom-y0-y1)/2);
  }
  const breath=chibi&&!p.walking&&!reducedMotion.matches?1+.015*(1-Math.cos(p.idlePhase*Math.PI/2)):1;
  return [p.x*w+size*(ax/160-.5+k.dx),
    p.y*h+size*((ay/160-1)*breath-jumpLift(p.asset,t)+k.dy)];
}
function detachProp(id,t=time) {
  const at=tick(validNumber(t,0,duration,'Drop time'));
  const k=sampleProp(propById(id),at);
  if(!k)throw Error('Prop has not appeared yet.');
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const actors=tracks.slice(0,2).map(track=>({...track.actor,...sampleActor(track,at,w,h),idlePhase:reducedMotion.matches?0:(at*3)%4}));
  const [x,y]=propPosition(k,actors,w,h,Math.min(120,Math.max(74,h*.3)),chibiMode,at);
  return setPropKeyframe(id,{t:at,x:x/w,y:y/h,actor:null,dx:0,dy:0});
}
function paintProps(context,layer,actors,w,h,size,chibi,t,items) {
  if(context.canvas===canvas&&layer==='behind')hitRegions=[];
  for(const prop of items){
    const k=sampleProp(prop,t);
    if(!k?.visible||k.layer!==layer||!k.opacity)continue;
    const img=propImages.get(prop.asset);
    const [x,y]=propPosition(k,actors,w,h,size,chibi,t);
    const factor=k.scale*size/Math.max(img.naturalWidth,img.naturalHeight);
    const width=img.naturalWidth*factor,height=img.naturalHeight*factor;
    context.save();
    context.translate(x,y);
    context.rotate(k.rotation*Math.PI/180);
    context.scale(k.flipX?-1:1,k.flipY?-1:1);
    context.globalAlpha=k.opacity;
    context.drawImage(img,-width/2,-height/2,width,height);
    if(context.canvas===canvas)hitRegions.push({id:prop.id,inverse:context.getTransform().inverse(),width,height,size});
    context.restore();
  }
}
function selectProp(id) {
  activeProp=id??null;
  refreshPropUI();
}
function propName(p){return (propCatalog[p.asset]||'PNG')+' · '+p.id;}
function syncPropFields(){
  for(const bar of document.querySelectorAll('#prop-tracks .playhead'))bar.style.left=100*time/duration+'%';
  if(!activeProp)return;
  const p=propById(activeProp),k=sampleProp(p,time);
  $('prop-fields').hidden=!k;
  $('prop-before').hidden=!!k;
  if(!k)return;
  $('prop-delete-key').disabled=!p.keys.some(key=>key.t===tick(time));
  for(const input of document.querySelectorAll('[data-prop]')){
    const field=input.dataset.prop;
    input.parentElement.hidden=['dx','dy','anchor'].includes(field)?!k.actor:['x','y'].includes(field)?!!k.actor:false;
    if(input.type==='checkbox')input.checked=k[field];
    else if(input!==document.activeElement||playing)input.value=typeof k[field]==='number'?+k[field].toFixed(4):k[field]??'';
  }
}
function refreshPropUI(){
  $('prop-editor').hidden=!activeProp;
  $('prop-select').replaceChildren(...props.map(p=>new Option(propName(p),p.id,false,p.id===activeProp)));
  $('prop-tracks').replaceChildren();
  for(const p of props){
    const lane=document.createElement('details');
    lane.open=p.id===activeProp;
    const title=document.createElement('summary');
    title.textContent=propName(p)+' · '+p.keys.length+' keys';
    title.onclick=e=>{if(p.id!==activeProp){e.preventDefault();selectProp(p.id);}};
    const rail=document.createElement('div');
    rail.className='rail';
    const bar=document.createElement('span');bar.className='playhead';rail.append(bar);
    for(const key of p.keys){
      const marker=document.createElement('button');
      marker.className='diamond';marker.textContent='◆';
      marker.style.left=100*key.t/duration+'%';
      marker.title=propName(p)+' at '+key.t+' s';
      marker.setAttribute('aria-label',marker.title);
      let dragStart;
      marker.onpointerdown=e=>{
        dragStart=e.clientX;
        marker.setPointerCapture(e.pointerId);
      };
      marker.onpointermove=e=>{
        if(dragStart===undefined)return;
        const at=tick(key.t+(e.clientX-dragStart)*duration/rail.clientWidth);
        marker.style.left=100*at/duration+'%';
      };
      marker.onpointerup=e=>{
        if(dragStart===undefined)return;
        const at=tick(key.t+(e.clientX-dragStart)*duration/rail.clientWidth);
        if(Math.abs(e.clientX-dragStart)>3&&!p.keys.some(other=>other.t===at)){
          key.t=at;
          p.keys.sort((a,b)=>a.t-b.t);
        }
        dragStart=undefined;
        seek(key.t);
        selectProp(p.id);
      };
      marker.onpointercancel=refreshPropUI;
      marker.onclick=e=>{if(!e.detail){seek(key.t);selectProp(p.id);}};
      rail.append(marker);
    }
    lane.append(title,rail);$('prop-tracks').append(lane);
  }
  syncPropFields();
}
function setupProps(){
  for(const [asset,name] of Object.entries(propCatalog)){
    const btn=document.createElement('button');
    btn.append(propImages.get(asset),document.createTextNode(name));
    btn.onclick=()=>{if(playing)$('play').click();addProp(asset);$('prop-library').open=false;};
    $('prop-gallery').append(btn);
  }
  $('prop-upload').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';
    if(!file)return;
    if(playing)$('play').click();
    try{await uploadProp(file,{t:tick(time)});$('prop-library').open=false;}
    catch(error){exportStatus.textContent=error.message;}
  };
  $('prop-select').onchange=e=>selectProp(e.target.value);
  $('prop-remove').onclick=()=>removeProp(activeProp);
  $('prop-copy').onclick=()=>{
    const p=propById(activeProp);
    const id=addProp(p.asset,p.keys[0]);
    propById(id).keys=p.keys.map(k=>({...k,x:k.x+.035,dx:k.dx+.08}));
    refreshPropUI();
  };
  $('prop-add-key').onclick=()=>setPropKeyframe(activeProp,{t:time});
  $('prop-delete-key').onclick=()=>deletePropKeyframe(activeProp,tick(time));
  $('prop-before').onclick=()=>seek(propById(activeProp).keys[0].t);
  for(const input of document.querySelectorAll('[data-prop]')){
    input.onchange=()=>{
      if(playing)$('play').click();
      const field=input.dataset.prop;
      try{
        if(field==='actor'){
          if(input.value)attachProp(activeProp,input.value,$('anchor-select').value);
          else detachProp(activeProp);
        }else{
          const value=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value;
          setPropKeyframe(activeProp,{[field]:value});
        }
        exportStatus.textContent='';
      }catch(error){exportStatus.textContent=error.message;input.blur();syncPropFields();}
    };
  }
  let drag=null;
  canvas.addEventListener('pointerdown',e=>{
    if(exporting||drag)return;
    const rect=canvas.getBoundingClientRect();
    const point=new DOMPoint((e.clientX-rect.left-canvas.clientLeft)*canvas.width/canvas.clientWidth,
      (e.clientY-rect.top-canvas.clientTop)*canvas.height/canvas.clientHeight);
    for(const region of [...hitRegions].reverse()){
      const local=point.matrixTransform(region.inverse);
      if(Math.abs(local.x)>region.width/2||Math.abs(local.y)>region.height/2)continue;
      if(playing)$('play').click();
      selectProp(region.id);
      drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,k:sampleProp(propById(region.id),time),size:region.size};
      canvas.setPointerCapture(e.pointerId);
      break;
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.pointer!==e.pointerId)return;
    const {k,size}=drag;
    const dx=(e.clientX-drag.x)/zoom,dy=(e.clientY-drag.y)/zoom;
    setPropKeyframe(activeProp,k.actor?{dx:k.dx+dx/size,dy:k.dy+dy/size}:{x:k.x+dx/canvas.clientWidth,y:k.y+dy/canvas.clientHeight});
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
}
