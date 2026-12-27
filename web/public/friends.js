// IDs are stored in account preferences and individual history rows. Append only.
export const TALKY=5;
export const friends=[
 {id:'dino',name:'디노',role:'Dino the curious little dinosaur, playful and warm',voice:'marin'},
 {id:'robo',name:'토비',role:'Toby the helpful little robot, bouncy and precise',voice:'ash'},
 {id:'otter',name:'모모',role:'Momo the mischievous otter, light and cheerful',voice:'coral'},
 {id:'pup',name:'바우',role:'Bau the rescue puppy, bold and reassuring',voice:'cedar'},
 {id:'fairy',name:'루루',role:'Lulu the starlight fairy, soft and kind',voice:'shimmer'},
 {id:'talky',name:'토키',role:'Talky, the friendly Australian rabbit English teacher from Sydney who wears teal glasses and loves picture books',voice:'marin',picnic:'dino'}
];
export const isFriend=i=>Number.isInteger(i)&&i>=0&&i<friends.length;
export const picnicVoice=i=>friends[i].picnic||friends[i].id;
export function friendMedia(name){
 const release=globalThis.document?.querySelector?.('meta[name="talkyday-release"]')?.content;
 return '/media/'+name+(release?'?v='+encodeURIComponent(release):'');
}
