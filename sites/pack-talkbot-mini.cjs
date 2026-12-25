const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'talkbot-mini/dist');
const read = name=>fs.readFileSync(path.join(root,name),'utf8');
const data = (name, mime) => 'data:'+mime+';base64,'+fs.readFileSync(path.join(root,name)).toString('base64');
const mime={'.woff2':'font/woff2','.ttf':'font/ttf','.png':'image/png'};
const css=read('style.css').replace(/url\(['"](.+?)['"]\)/g,(_,ref)=>'url("'+data(ref,mime[path.extname(ref)])+'")');
const media = Object.fromEntries(fs.readdirSync(path.join(root,'media')).filter(f=>f.endsWith('.m4a')).map(f=>[f,data('media/'+f,'audio/mp4')]));
const licenses=['fonts/OFL.txt','fonts/Jua-OFL.txt'].map(read).join('\n');
const markup = read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>/* '+licenses+' */\n'+css+'</style>')
.replace('<link rel="stylesheet" href="responsive.css" id="responsive">',()=>'<style id="responsive">'+read('responsive.css')+'</style>')
.replace('<script src="speech.js"></script>',()=>'<script>\n'+read('speech.js')+'\n</script>')
.replace('<script src="app.js"></script>',()=>'<script>window.TALKBOT_MEDIA='+JSON.stringify(media)+'</script><script>\n'+read('app.js')+'\n</script>');
if(markup.includes('url("media/')||markup.includes('url("fonts/')||markup.includes('<script src=')||Object.keys(media).length!==31)throw Error('missing inline resources');
const product=path.resolve(__dirname,'../도란이.html');
const project=path.resolve(__dirname,'../Talkbot-Mini.html');
fs.writeFileSync(product,markup);
fs.writeFileSync(project,markup);
console.log('Portable file '+Buffer.byteLength(markup));
