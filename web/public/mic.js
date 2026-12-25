'use strict';
// The server negotiates a single call. Opus and the event channel stay on WebRTC.
const Mic=(()=>{
 let current=null;
 function stop(){
  const c=current;
  if(!c)return;
  current=null;
  clearTimeout(c.timeout);clearTimeout(c.idle);clearTimeout(c.limit);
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
 function lesson(active,phrase){
  const c=current;
  if(c?.dc?.readyState!=='open')return;
  idle(c);
  // During a card the client grades the transcript. Only one voice answers.
  if(!!c.manual!==active){
   c.manual=active;
   const turn_detection={type:'server_vad',threshold:0.5,prefix_padding_ms:320,silence_duration_ms:420,
    interrupt_response:true,create_response:!active};
   send(c,{type:'session.update',session:{type:'realtime',audio:{input:{turn_detection}}}});
  }
  c.queue={type:'response.create'};
  if(phrase)c.queue.response={metadata:{worksheet:'1'},
   instructions:'As the same friendly language teacher, say exactly this line in its original language, with no additions. Then wait for the child. '+JSON.stringify(phrase)};
  if(c.pending&&!c.cancelling){
   c.cancelling=true;
   send(c,{type:'response.cancel'});
  }
  if(c.speaking)send(c,{type:'output_audio_buffer.clear'});
  if(!c.pending)speak(c);
 }
 function event(c,e){
  if(current!==c)return;
  idle(c);
  switch(e.type){
   case 'input_audio_buffer.speech_started':c.speaking=false;c.interrupted=true;break;
   case 'response.created':
    c.pending=true;c.interrupted=false;c.worksheet=e.response?.metadata?.worksheet==='1';break;
   case 'output_audio_buffer.started':c.speaking=true;break;
   case 'output_audio_buffer.cleared':case 'output_audio_buffer.stopped':c.speaking=false;break;
   case 'response.output_audio_transcript.delta':case 'response.output_audio_transcript.done':
    if(c.interrupted)return;
    break;
   case 'error':
    if(['response_cancel_not_active','output_audio_buffer_clear_failed'].includes(e.error?.code))return;
    return fail(c,'REALTIME');
   case 'response.done':
    c.pending=false;c.cancelling=false;
    if(e.response?.status==='failed')return fail(c,'REALTIME');
    speak(c);
    break;
  }
  if(e.type.startsWith('response.'))e.worksheet=c.worksheet||!!c.cancelling;
  c.notify(e);
 }
 async function start(api,notify){
  stop();
  const audio=document.createElement('audio');
  audio.autoplay=true;audio.setAttribute('playsinline','');audio.hidden=true;
  document.body.append(audio);
  const c=current={api,notify,audio,speaking:false};
  c.timeout=setTimeout(()=>fail(c,'TIMEOUT'),19000);
  try{
   if(!window.RTCPeerConnection||!navigator.mediaDevices?.getUserMedia)throw Error('UNSUPPORTED');
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
   if(c!==current){stream.getTracks().forEach(t=>t.stop());return}
   c.stream=stream;
   const track=stream.getAudioTracks()[0];
   track.onended=()=>fail(c,'DEVICE');
   const pc=c.pc=new RTCPeerConnection();
   pc.ontrack=e=>{
    if(c!==current)return;
    audio.srcObject=e.streams[0]||new MediaStream([e.track]);
    audio.play().catch(()=>fail(c,'PLAYBACK'));
   };
   pc.onconnectionstatechange=()=>{
    if(['failed','disconnected','closed'].includes(pc.connectionState))fail(c,'CONNECTION');
   };
   pc.addTrack(track,stream);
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
 return {start,stop,lesson,get active(){return !!current},get listening(){return current?.dc?.readyState==='open'},get speaking(){return !!current?.speaking},get id(){return current?.id}};
})();
