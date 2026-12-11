const mouthAnchors = {"hitomiChibi":{"0":[[104,101],[102,100],[102,99],[102,100],[99,100],[98,100],[93,100],[95,101]],"1":[[60,103],[59,102],[57,102],[56,101],[56,101],[53,99],[51,100],[52,101]],"2":[[87,104],[84,104],[85,103],[84,102],[83,102],[82,103],[76,103],[74,104]],"4":[[102,111],[100,108],[104,109],[101,107],[98,106],[95,106],[90,106],[91,106]],"5":[[68,109],[65,111],[62,109],[61,110],[61,109],[58,109],[53,112],[54,111]]},"hitomi":{"0":[[103,71],[109,70],[105,68],[104,66],[106,68],[101,67],[87,63],[99,63]],"1":[[39,71],[48,70],[48,71],[44,69],[46,72],[44,70],[29,73],[46,69]],"2":[[79,68],[84,68],[88,67],[82,62],[84,69],[79,68],[66,67],[83,64]],"4":[[104,84],[99,85],[98,81],[92,82],[96,82],[93,83],[84,81],[94,79]],"5":[[54,84],[53,82],[49,81],[45,78],[49,84],[47,81],[68,86],[47,79]]},"hitomiIdle":{"0":[[106,78],[106,77],[107,77],[106,77]],"1":[[57,79],[56,78],[56,78],[56,78]],"2":[[84,80],[84,79],[84,79],[84,79]],"4":[[94,80],[94,79],[94,79],[94,79]],"5":[[65,80],[64,79],[65,79],[64,79]]},"pigChibi":{"0":[[103,95],[106,95],[107,95],[109,95],[103,96],[105,95],[104,95],[104,95]],"1":[[62,97],[65,95],[67,96],[66,96],[60,96],[62,97],[62,97],[62,97]],"2":[[82,101],[92,100],[94,100],[94,100],[82,100],[81,100],[80,101],[80,101]],"4":[[87,100],[88,98],[89,97],[90,97],[85,99],[87,100],[86,100],[86,100]],"5":[[73,100],[76,98],[79,99],[78,98],[72,99],[72,100],[72,100],[72,100]]},"pig":{"0":[[101,58],[104,58],[102,59],[96,56],[98,58],[95,58],[88,58],[103,57]],"1":[[40,61],[46,62],[45,60],[40,61],[44,62],[39,61],[30,61],[49,60]],"2":[[69,64],[73,65],[75,64],[68,63],[70,65],[65,64],[59,63],[75,64]],"4":[[89,68],[90,67],[91,67],[83,65],[83,68],[79,68],[70,67],[89,65]],"5":[[46,66],[50,66],[49,64],[42,63],[42,66],[39,65],[30,64],[47,64]]},"pigIdle":{"0":[[96,58],[96,57],[96,57],[96,57]],"1":[[62,59],[61,58],[62,58],[61,58]],"2":[[80,63],[80,62],[80,62],[80,62]],"4":[[96,60],[96,59],[96,59],[96,59]],"5":[[65,60],[64,59],[65,59],[64,59]]}};
let jumps = [], voices = [], audioContext, previewNodes = [];
const speakerIds = ['hitomi','pig','narrator'];
const voiceContext = () => audioContext ||= new AudioContext();
function validateJump(j, length=duration) {
  if (!speakerIds.slice(0,2).includes(j.actor)) throw Error('Select Hitomi or Pig for a jump.');
  return {actor:j.actor,t:validNumber(j.t,0,length,'Jump start'),duration:validNumber(j.duration??.65,.1,10,'Jump duration'),height:validNumber(j.height??.45,.05,2,'Jump height')};
}
function addJump(j) {
  const jump=validateJump(j);
  jumps.push(jump);
  refreshCues();
  return {...jump};
}
function stopVoicePreview() {
  for(const node of previewNodes) { try {node.stop();} catch {} node.disconnect(); }
  previewNodes=[];
}
function scheduleVoices(context,destination,start,length) {
  const nodes=[];
  for(const clip of voices) {
    const offset=Math.max(0,start-clip.t);
    const when=Math.max(0,clip.t-start);
    const span=Math.min(clip.buffer.duration-offset,length-start-when);
    if(span<=0) continue;
    const source=context.createBufferSource();
    source.buffer=clip.buffer;
    source.connect(destination);
    source.start(context.currentTime+when,offset,span);
    nodes.push(source);
  }
  return nodes;
}
function playbackVoice() {
  stopVoicePreview();
  if(playing && voices.length) {
    const context=voiceContext();
    context.resume().catch(showCueError);
    previewNodes=scheduleVoices(context,context.destination,time,duration);
  }
}
function showCueError(error){$('cue-status').textContent=error.message||String(error);}
async function decodeVoice(blob,speaker,t,length) {
  if(!speakerIds.includes(speaker)) throw Error('Unknown speaker.');
  validNumber(t,0,length,'Voice start');
  const buffer=await voiceContext().decodeAudioData(await blob.arrayBuffer());
  const stride=Math.max(1,Math.round(buffer.sampleRate/24));
  const levels=new Float32Array(Math.ceil(buffer.length/stride));
  for(let c=0;c<buffer.numberOfChannels;c++) {
    const samples=buffer.getChannelData(c);
    for(let i=0;i<levels.length;i++){
      let sum=0;
      const end=Math.min(samples.length,(i+1)*stride);
      for(let k=i*stride;k<end;k++) sum+=samples[k]*samples[k];
      levels[i]=Math.max(levels[i],Math.sqrt(sum/(end-i*stride)));
    }
  }
  return {blob,buffer,speaker,t,levels};
}
async function addVoice(blob,speaker,t=time) {
  const clip=await decodeVoice(blob,speaker,t,duration);
  voices.push(clip);
  refreshCues();
  playbackVoice();
  return voices.length-1;
}
function jumpLift(actor,t) {
  let lift=0;
  for(const j of jumps) if(j.actor===actor) {
    const u=(t-j.t)/j.duration;
    if(u>=0&&u<=1) lift=Math.max(lift,4*u*(1-u)*j.height);
  }
  return lift;
}
function speaking(actor,t) {
  return voices.some(c=>c.speaker===actor && c.levels[Math.floor((t-c.t)*24)]>.014);
}
function refreshCues() {
  const list=$('cue-list'); list.replaceChildren();
  for(const [items,isVoice] of [[jumps,false],[voices,true]]) for(const item of items){
    const line=document.createElement('div');
    const name=isVoice?item.speaker:item.actor;
    const label=name==='pig'?'Pig':name==='hitomi'?'Hitomi':'Narrator';
    const select=document.createElement('button');
    select.textContent=label+' · '+(isVoice?'Voice':'Jump')+' · '+item.t.toFixed(2)+'–'+Math.min(duration,item.t+(isVoice?item.buffer.duration:item.duration)).toFixed(2)+' s';
    select.onclick=()=>seek(item.t);
    const remove=document.createElement('button');remove.textContent='Remove';
    remove.onclick=()=>{items.splice(items.indexOf(item),1);refreshCues();playbackVoice();};
    line.append(select,remove);list.append(line);
  }
}
async function exportProject(){
  const recordings=await Promise.all(voices.map(async c=>{
    const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(c.blob);});
    return {t:c.t,speaker:c.speaker,data};
  }));
  return new Blob([JSON.stringify({format:'hitomi-gron-project-1',scene:getScene(),recordings})],{type:'application/json'});
}
async function importProject(file){
  const p=JSON.parse(await file.text());
  if(p.format!=='hitomi-gron-project-1'||!Array.isArray(p.recordings))throw Error('Expected a Hitomi & Grön project.');
  const decoded=await Promise.all(p.recordings.map(async c=>{
    if(typeof c.data!=='string'||!/^data:[^,]*;base64,/.test(c.data))throw Error('Invalid embedded recording.');
    return decodeVoice(await (await fetch(c.data)).blob(),c.speaker,c.t,p.scene.duration);
  }));
  await prepareProps(p.scene);
  loadScene(p.scene,decoded);
}
function setupPerformance(){
  const action=fn=>async()=>{try{await fn();}catch(e){showCueError(e);}};
  $('jump').onclick=action(()=>addJump({actor:$('speaker').value,t:time,height:$('jump-height').valueAsNumber,duration:$('jump-length').valueAsNumber}));
  $('voice-file').onchange=action(async()=>{const file=$('voice-file').files[0];$('voice-file').value='';if(file)await addVoice(file,$('speaker').value,time);});
  let recorder,starting=false;
  $('record').onclick=action(async()=>{
    if(recorder?.state==='recording'){recorder.stop();return;}
    if(starting)return;
    starting=true;
    const t=time,speaker=$('speaker').value;seek(t);
    let stream;
    try {
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      recorder=new MediaRecorder(stream);
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=action(async()=>{stream.getTracks().forEach(s=>s.stop());$('record').textContent='Record voice';await addVoice(new Blob(chunks,{type:recorder.mimeType}),speaker,t);});
      recorder.start();$('record').textContent='Stop recording';
    }catch(e){stream?.getTracks().forEach(s=>s.stop());throw e;}finally{starting=false;}
  });
  $('save-project').onclick=action(async()=>download(await exportProject(),'hitomi-gron.project.json'));
  $('project-file').onchange=action(async()=>{const f=$('project-file').files[0];$('project-file').value='';if(f)await importProject(f);});
}
// Isolate each complete cell before enlargement so adjacent poses cannot bleed in.
const enlargedFrames=new Map();
function largeFrame(sheet,key,row,frame){
  const id=key+'-'+row+'-'+frame;
  if(enlargedFrames.has(id))return enlargedFrames.get(id);
  const side=640,surface=document.createElement('canvas');
  surface.width=surface.height=side;
  const context=surface.getContext('2d',{willReadFrequently:true});
  context.imageSmoothingQuality='high';
  context.drawImage(sheet,frame*160,row*160,160,160,0,0,side,side);
  const pixels=context.getImageData(0,0,side,side),source=pixels.data.slice(),out=pixels.data;
  for(let y=2;y<side-2;y++)for(let x=2;x<side-2;x++){
    const i=(y*side+x)*4;
    if(!source[i+3])continue;
    for(let c=0;c<4;c++){
      const j=i+c;
      const blur=(source[j-8]+source[j+8]+source[j-side*8]+source[j+side*8])*.25;
      out[j]=source[j]+.75*(source[j]-blur);
    }
  }
  context.putImageData(pixels,0,0);
  if(enlargedFrames.size>=32)enlargedFrames.delete(enlargedFrames.keys().next().value);
  enlargedFrames.set(id,surface);
  return surface;
}
async function encodeVoices(muxer,length,codec) {
  const mix=new OfflineAudioContext(1,Math.ceil(length*48000),48000);
  scheduleVoices(mix,mix.destination,0,length);
  const samples=(await mix.startRendering()).getChannelData(0);
  let failure;
  const encoder=new AudioEncoder({output:(chunk,meta)=>muxer.addAudioChunk(chunk,meta),error:e=>{failure=e;}});
  try{
    encoder.configure({codec,sampleRate:48000,numberOfChannels:1,bitrate:96000});
    for(let i=0;i<samples.length;i+=960){
      const block=samples.subarray(i,i+960);
      const data=new AudioData({format:'f32',sampleRate:48000,numberOfFrames:block.length,numberOfChannels:1,timestamp:Math.round(i/48000*1e6),data:block});
      try{encoder.encode(data);}finally{data.close();}
      if(encoder.encodeQueueSize>40)await encoder.flush();
    }
    await encoder.flush();
    if(failure)throw failure;
  }finally{if(encoder.state!=='closed')encoder.close();}
}
