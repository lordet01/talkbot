import {monitor,assess,rejectReason,foreignScript,uncertainNumber} from './speech-gate.js';
// The server negotiates a single call. Opus and the event channel stay on WebRTC.
export const Mic=(()=>{
 let current=null;
 function release(c,id){
  if(!c.attending||(id&&id!==c.attending))return;
  clearTimeout(c.attentionTimer);c.attending=null;
  if(c.leaning)c.notify({type:'attention',active:false});
  c.leaning=false;
 }
 function listen(c,id,turn){
  release(c);
  if(turn.overlap||c.reading||c.speaking||(c.manual&&!c.held))return;
  c.attending=id;
  c.attentionTimer=setTimeout(()=>{
   if(c!==current||c.attending!==id||turn.done)return;
   if(assess(c.meter.samples,turn.start,performance.now(),false).weak)return;
   c.leaning=true;c.notify({type:'attention',active:true});
  },100);
 }
 function stop(){
  const c=current;
  if(!c)return;
  current=null;
  release(c);
  clearTimeout(c.timeout);clearTimeout(c.idle);clearTimeout(c.limit);
  c.meter?.close();
  for(const turn of c.turns.values())clearTimeout(turn.timer);
  c.stream?.getTracks().forEach(t=>t.stop());
  c.dc?.close();c.pc?.close();
  c.audio.pause();c.audio.srcObject=null;c.audio.remove();
  if(c.id)c.api('realtime/close',{id:c.id}).catch(()=>{});
 }
 function idle(c){
  clearTimeout(c.idle);
  c.idle=setTimeout(()=>fail(c,'IDLE'),90000);
 }
 function fail(c,reason){
  if(current!==c)return;
  stop();c.notify({type:'closed',reason});
 }
 function send(c,data){c.dc.send(JSON.stringify(data))}
 function speak(c){
  if(!c.queue)return;
  c.pending=true;
  send(c,c.queue);c.queue=null;
 }
 function request(c,phrase,lang,guide){
  if(c!==current||c.dc?.readyState!=='open')return;
  c.expectNumber=false;
  idle(c);
  const language=['Korean','English','Japanese','Mandarin Chinese'][lang]||'the lesson language';
  c.queue={type:'response.create'};
  if(phrase)c.queue.response={metadata:{worksheet:'1'},
   instructions:'As the same friendly language teacher, say exactly this line in its original language, with no additions. Then wait for the child. '+JSON.stringify(phrase)};
  else c.queue.response={instructions:[
   c.instructions||'',guide||'',
   'Stay in character as the young learner’s language teacher. Respond ONLY in '+language+'.',
   'Give ONE tiny conversational turn. MAXIMUM 8 WORDS. Focus on the last clear learner idea in context. Ignore background voices. If unclear, ask for a repeat.',
   'Model one everyday phrase or ask one simple related question. No lists, drills, extra tips or second questions. Never ask for private information. For danger, direct them to a trusted adult.',
   guide?'Ask just one easy question. No comments, praise or idioms. Stop and wait.':'Stop immediately after that single thought.'
  ].join(' ')};
  interrupt(c);
  if(!c.pending)speak(c);
 }
 function interrupt(c){
  if(c.pending&&!c.cancelling){
   c.cancelling=true;
   send(c,{type:'response.cancel'});
  }
  if(c.speaking)send(c,{type:'output_audio_buffer.clear'});
 }
 function discard(c,id){
  send(c,{type:'conversation.item.delete',item_id:id});
 }
 function finish(c,id,e){
  const turn=c.turns.get(id);
  if(!turn||turn.done||current!==c)return;
  release(c,id);
  clearTimeout(turn.timer);
  turn.done=true;
  const reason=e?rejectReason(e,turn.signal,turn.echo,c.expectNumber):'unclear';
  if(reason){
   discard(c,id);
   if(reason==='distant'||reason==='unclear')c.notify({type:'weak'});
  }else{
   turn.event=e;
   idle(c);
  }
  // Transcripts may arrive out of order. Never let an unverified newer
  // item enter the model's context through an earlier response.create.
  const turns=[...c.turns.values()];
  if(turns.some(t=>!t.done))return;
  c.turns.clear();
  const accepted=turns.filter(t=>t.event).map(t=>t.event);
  if(!accepted.length)return;
  const text=accepted.map(t=>t.transcript.trim()).join(' ');
  c.notify({type:'conversation.item.input_audio_transcription.completed',transcript:text,
   uncertainNumber:accepted.some(uncertainNumber),itemIds:accepted.map(t=>t.item_id)});
 }
 function event(c,e){
  if(current!==c)return;
  const id=e.item_id,now=performance.now();
  switch(e.type){
   case 'session.created':case 'session.updated':
    // Per-response instructions replace the session prompt. Keep the teacher,
    // safety rules and last question when applying the short-turn reminder.
    if(e.session?.instructions)c.instructions=e.session.instructions;
    return;
   case 'input_audio_buffer.speech_started':{
    if(!id||c.turns.has(id))return;
    c.turns.set(id,{start:now-490,overlap:!c.manual&&(c.speaking||now-c.ended<410),echo:c.echo});
    listen(c,id,c.turns.get(id));
    return;
   }
   case 'input_audio_buffer.speech_stopped':{
    const turn=c.turns.get(id);
    if(!turn)return;
    release(c,id);
    turn.signal=assess(c.meter.samples,turn.start,now-350,turn.overlap);
    turn.timer=setTimeout(()=>finish(c,id,null),5000);
    return;
   }
   case 'conversation.item.input_audio_transcription.failed':return finish(c,id,null);
   case 'conversation.item.input_audio_transcription.completed':return finish(c,id,e);
   case 'response.created':
    c.pending=true;c.blocked=false;c.echo='';c.worksheet=e.response?.metadata?.worksheet==='1';break;
   case 'output_audio_buffer.started':
    release(c);
    c.speaking=true;
    if(c.blocked)interrupt(c);
    break;
   case 'output_audio_buffer.cleared':case 'output_audio_buffer.stopped':
    c.speaking=false;c.ended=now;break;
   case 'response.output_audio_transcript.delta':case 'response.output_audio_transcript.done':{
    if(c.cancelling||c.blocked)return;
    c.echo=(e.transcript||c.echo+e.delta).slice(0,800);
    if(foreignScript(c.echo)){
     c.blocked=true;
     interrupt(c);
     c.notify({type:'blocked'});
     return;
    }
    break;
   }
   case 'error':
    if(['response_cancel_not_active','output_audio_buffer_clear_failed','item_delete_invalid_item_id'].includes(e.error?.code))return;
    return fail(c,'REALTIME');
   case 'response.done':{
    const cancelled=c.cancelling||c.blocked;
    if(c.blocked)for(const item of e.response?.output||[])if(item.id)discard(c,item.id);
    c.pending=false;c.cancelling=false;
    if(e.response?.status==='failed')return fail(c,'REALTIME');
    speak(c);
    if(cancelled)return;
    break;
   }
   default:return;
  }
  if(e.type.startsWith('response.'))e.worksheet=c.worksheet||!!c.cancelling;
  c.notify(e);
 }
 // The device reads the verified equation. Keep it out of the next model turn
 // and prevent the speaker output from being mistaken for a new question.
 function localAnswer(ids,expectNumber){
  const c=current;
  if(c?.dc?.readyState!=='open')return;
  c.queue=null;c.expectNumber=expectNumber;idle(c);interrupt(c);
  for(const id of ids)discard(c,id);
 }
 function muteForReading(muted){
  const c=current;
  if(!c?.stream)return;
  c.reading=muted;
  if(muted)release(c);
  c.stream.getAudioTracks()[0].enabled=!muted&&(!c.manual||!!c.held);
  if(c.meter?.processed)c.meter.processed.enabled=!muted;
 }
 function hold(on){
  const c=current;
  if(!c?.manual||!c.stream||c.dc?.readyState!=='open')return;
  c.stream.getAudioTracks()[0].enabled=on;
  c.held=on;
  if(!on)release(c);
  if(on){idle(c);interrupt(c)}
 }
 async function start(api,notify,manual=false){
  stop();
  const audio=document.createElement('audio');
  audio.autoplay=true;audio.setAttribute('playsinline','');audio.hidden=true;
  document.body.append(audio);
  const c=current={api,notify,audio,manual,speaking:false,turns:new Map(),ended:-Infinity,echo:''};
  c.timeout=setTimeout(()=>fail(c,'TIMEOUT'),19000);
  try{
   if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)throw Error('UNSUPPORTED');
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false,channelCount:1}});
   if(c!==current){stream.getTracks().forEach(t=>t.stop());return}
   c.stream=stream;c.meter=await monitor(stream,manual);
   if(c!==current){c.meter.close();return}
   const track=stream.getAudioTracks()[0];
   track.enabled=!manual;
   track.onended=()=>fail(c,'DEVICE');
   const pc=c.pc=new RTCPeerConnection();
   pc.ontrack=e=>{
    if(c!==current)return;
    audio.srcObject=e.streams[0]||new MediaStream([e.track]);
    audio.play().catch(()=>fail(c,'PLAYBACK'));
    if(e.track.kind==='audio')notify({type:'remote-audio',stream:audio.srcObject,receiver:e.receiver});
   };
   pc.onconnectionstatechange=()=>{
    if(['failed','disconnected','closed'].includes(pc.connectionState))fail(c,'CONNECTION');
   };
   pc.addTrack(c.meter.processed||track,stream);
   const dc=c.dc=pc.createDataChannel('oai-events');
   dc.onmessage=e=>{if(c===current)event(c,JSON.parse(e.data))};
   dc.onclose=()=>fail(c,'CONNECTION');
   dc.onopen=()=>{
    if(c!==current)return;
    clearTimeout(c.timeout);
    c.limit=setTimeout(()=>fail(c,'LIMIT'),595000);
    idle(c);notify({type:'ready'});
   };
   const offer=await pc.createOffer();
   if(c!==current)return;
   await pc.setLocalDescription(offer);
   if(c!==current)return;
   const {id,sdp}=await api('realtime',{sdp:offer.sdp,adult:true});
   if(c!==current){api('realtime/close',{id}).catch(()=>{});return}
   c.id=id;
   await pc.setRemoteDescription({type:'answer',sdp});
  }catch(e){fail(c,e.name==='NotAllowedError'?'DEVICE':e.message)}
 }
 return {start,stop,hold,localAnswer,muteForReading,get held(){return !!current?.held},reply(phrase,lang,guide){if(current)request(current,phrase,lang,guide)},get active(){return !!current},get listening(){return current?.dc?.readyState==='open'},get speaking(){return !!current?.speaking},get id(){return current?.id}};
})();
