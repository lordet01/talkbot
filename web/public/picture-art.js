// One drawing per workbook word. The game also uses the alpha outline
// of each sticker for matching, so backgrounds and shadows live in CSS.
const ink='#443235',cream='#fff6dc',leaf='#379d69',gold='#ffba31',sky='#bcf1ff';
const shape=(color,d,stroke='none',width=0)=>
 '<path fill="'+color+'" d="'+d+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
const line=(color,width,d)=>shape('none',d,color,width);
const oval=(color,x,y,rx,ry=rx)=>
 '<ellipse fill="'+color+'" cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'"/>';
const box=(color,x,y,w,h,r)=>
 '<rect fill="'+color+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>';
const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('');
const radial=(count,x,y,element)=>repeat(count,i=>
 '<g transform="rotate('+(360*i/count)+' '+x+' '+y+')">'+element+'</g>');
const eye=(x,y,r=4)=>oval(ink,x,y,r,r*1.18)+oval('white',x-r*.25,y-r*.38,r*.34);
const face=(x,y,s=1)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+
 oval('#ff9184',-19,7,5,3)+oval('#ff9184',19,7,5,3)+eye(-12,0)+eye(12,0)+
 line(ink,3.1,'M-5 6Q0 13 5 6')+'</g>';
const wheels=repeat(2,i=>{
 const x=i?72:27;
 return oval(cream,x,74,14)+oval('#2d465b',x,74,12)+oval('#92caca',x,74,5);
});
const pictures={
 strawberry:
  shape('#d6394b','M50 94C32 94 3 51 18 31Q32 14 50 26Q68 14 82 31C97 51 68 94 50 94')+
  shape('#ff5855','M46 89C27 81 5 42 25 27Q38 21 51 28Q65 19 76 29C90 49 61 90 46 89')+
  shape(leaf,'M45 20Q40 12 46 5L53 6L52 19Q63 8 77 11L65 21L83 27Q69 34 58 30L51 42Q43 38 42 29Q30 37 15 30L34 21L24 12Q35 10 45 20')+
  line('#83cb62',4,'M29 27L46 23L51 33M54 23L66 25')+
  [[25,43],[36,36],[64,36],[75,43],[37,71],[50,78],[63,71]].map(([x,y])=>oval('#ffe889',x,y,2.2,3.1)).join('')+
  face(50,52,.95),
 apple:
  line('#885334',6,'M51 34Q51 19 41 11')+
  shape(leaf,'M52 24Q52 3 79 9Q73 30 52 24')+
  shape('#dc3a44','M50 31C-1 6 2 84 37 91Q50 87 63 91C98 84 101 6 50 31')+
  shape('#ff5e4b','M50 31C6 8 1 79 37 85Q45 82 58 85C85 85 98 10 50 31')+
  line('#ffd4b7',5,'M23 48Q24 39 32 37')+face(50,55),
 banana:
  shape('#ffdf8c','M52 45Q62 34 59 14Q59 4 72 8Q87 17 82 48Z','#dca23b',3)+
  line(cream,5,'M67 16Q70 23 66 36')+
  shape('#eda12e','M7 70C45 72 50 50 62 37L82 42Q86 74 48 87Q28 93 8 79Z')+
  shape('#ffdf4b','M7 70C45 72 50 50 62 37L74 39C65 74 40 89 8 77Z')+
  shape('#ffc02e','M58 40Q35 32 23 56Q29 17 63 35L71 46Q102 23 95 68Q85 46 75 53Z')+
  shape('#ffeb83','M23 56Q31 23 62 36L70 49Q91 34 95 68Q81 51 69 56Q44 34 23 56')+
  line('#fff3aa',4,'M25 75Q45 74 56 58')+
  shape('#8d4b2c','M6 68L15 70L13 82L6 79Z'),
 grapes:
  line('#915133',5,'M50 30Q46 11 60 6')+
  shape(leaf,'M49 24Q41 1 15 10Q20 32 49 24')+
  [[50,79],[38,63],[62,63],[25,44],[50,43],[75,44],[37,31],[62,31],[50,53]].map(([x,y],i)=>
   oval('#75459b',x,y,15)+oval(i%2?'#aa75d6':'#9361c5',x,y-2,13)+oval('#d8acfc',x-5,y-7,4,3)).join(''),
 pizza:
  shape('#f09b25','M9 29Q36 3 86 21L25 92Q21 97 19 89Z')+
  shape('#ffdb54','M10 29Q41 6 85 21L24 88Z')+
  shape('#ffd751','M48 54L48 71Q44 77 40 72L39 63ZM65 40V53Q60 59 58 53V46Z')+
  oval('#e9573d',26,45,9)+oval('#e9573d',51,34,8)+oval('#e9573d',30,64,6)+
  line(leaf,4,'M35 29l-3 3M42 47l3 3M63 30l3 2')+
  line('#bc612c',15,'M11 27Q38 4 84 19')+line('#ee9047',12,'M11 25Q38 2 84 17')+
  line('#ffd188',3,'M14 21Q26 12 42 12'),
 'ice cream':
  shape('#d58130','M25 44H75L54 92Q50 99 46 92Z')+
  shape('#ffba5e','M26 44H69L49 93Z')+
  line('#e38b3a',2.6,'M38 70L55 53M44 82L66 60M64 69L47 52M58 82L34 58')+
  shape('#fd849b','M21 39C22 3 71 1 78 38C96 55 77 69 67 56Q61 66 52 57Q38 67 32 56C20 68 5 51 21 39')+
  shape('#ffb2bc','M21 39C23 3 72 1 78 39Q79 47 70 49Q48 57 23 48Q16 47 21 39')+
  line(cream,4,'M31 27l4-4M57 24l4 4')+line('#c34771',3,'M43 20l4 3M62 18l-1 3')+
  face(50,37,.85),
 bread:
  shape('#bb632e','M16 44C-9 15 48 5 61 12Q97 11 92 37L85 48V77Q85 88 68 89H26Q16 89 16 81Z')+
  shape('#ec9440','M16 47Q-6 15 38 11Q82 5 81 34L76 48V79Q76 88 67 88H24Q16 88 16 78Z')+
  shape('#ffe4a3','M22 44Q1 18 39 17Q80 12 74 36L69 45V76Q69 82 62 82H29Q22 82 22 76Z')+
  oval('#ffcc73',33,31,4)+oval('#ffcc73',45,27,2.6)+oval('#ffcc73',58,70,3)+face(45,51,.85),
 cheese:
  shape('#f6a121','M6 45Q5 41 11 38L60 13Q83 17 94 39V75L12 84Q6 84 6 78Z')+
  shape('#ffdf55','M7 42L60 13Q83 17 94 39Z')+
  shape('#ffc339','M7 45L83 42V76L12 84Q6 84 6 78Z')+
  oval('#d5791d',24,61,9)+oval('#d5791d',47,70,6)+oval('#d5791d',70,56,10)+
  oval('#f4a22a',59,26,9,5)+oval('#f4a22a',38,35,6,3),
 tree:
  shape('#8b5339','M43 49H57Q56 81 65 91H35Q44 81 43 49')+
  line('#905636',7,'M47 69L29 51M52 75L71 57')+
  shape('#208464','M20 37C12 19 33 16 35 17C49-2 72 7 73 26Q91 22 88 46C101 68 75 79 58 68Q46 74 36 68C12 78-2 44 20 37')+
  shape('#49b973','M20 37C12 19 33 16 35 17C49-2 72 7 73 26Q87 22 87 42C90 59 69 68 58 59Q45 69 36 61C13 72 3 42 20 37')+
  oval('#94d65f',47,19,9,4)+oval('#94d65f',26,29,5,3)+
  oval('#ff784a',24,45,5)+oval('#ffbf36',57,40,6)+oval('#ff7047',72,52,4),
 flower:
  line(leaf,6,'M50 45V92')+
  shape('#50b56e','M50 86Q47 67 20 66Q22 86 50 86M50 89Q54 68 80 68Q76 88 50 89')+
  radial(6,50,36,oval('#ea5860',50,20,12.4,16.5)+oval('#ff8485',50,20,10,15))+
  oval('#ef8b2a',50,36,19)+oval('#ffdc4f',50,35,18)+face(50,33,.62),
 umbrella:
  line('#476274',5,'M50 9V80C50 98 28 96 28 80')+
  line('#ff754a',7,'M50 72V80C50 98 28 96 28 80')+
  shape('#218c9f','M5 58C4 0 96 0 95 58Q81 44 70 58Q50 45 30 58Q17 44 5 58')+
  shape('#39bdbb','M5 54Q9 17 47 15Q27 31 30 55Q18 44 5 54 M53 15Q90 17 95 54Q82 44 70 55Q72 32 53 15')+
  shape('#ff6e57','M30 58Q29 25 50 15Q71 25 70 58Q50 45 30 58')+
  line('#bdf1e1',4,'M15 39Q18 32 24 29')+oval('#ffc232',50,12,5),
 ball:
  oval('#90b7c8',50,50,43)+oval('#fbffff',48,47,40)+
  line('#365269',2.8,'M50 42L50 19M38 49L18 41M43 62L29 78M57 62L71 78M63 49L82 41')+
  shape('#2e465a','M50 33L67 45L60 64H40L33 45Z M34 13Q50 6 66 13L58 23H41Z M10 35L22 33L23 46L12 58Q7 53 10 35 M90 35L78 33L77 46L88 58Q93 53 90 35 M19 76L30 71L42 81L40 90Q28 87 19 76M81 76L70 71L58 81L60 90Q72 87 81 76'),
 train:
  box('#de5441',11,40,52,30,10)+box('#ff8154',11,40,52,17,7)+
  shape('#315c71','M21 40L18 24H36L33 40Z')+box(gold,14,21,26,8,4)+
  box('#20a99e',49,20,38,49,4)+box(sky,56,27,24,22,4)+line('#f4ffff',4,'M62 40l8-8')+
  box('#f16a53',44,13,48,10,4)+box(gold,5,62,89,11,4)+oval(cream,19,51,6)+wheels,
 bus:
  box('#e98722',5,18,90,57,13)+box('#ffbf30',5,18,90,49,11)+
  box('#375576',8,26,84,27,5)+
  repeat(4,i=>box(sky,11+i*20,29,17,21,3))+
  line('#f9ffff',3,'M15 38l5-5M57 38l5-5')+
  line('#df6630',4,'M23 59H81')+box(cream,6,56,11,8,3)+box('#f26043',85,56,9,8,3)+wheels,
 airplane:
  shape('#1995b4','M52 32L10 19Q3 20 5 28L38 50L60 90Q66 97 74 89L69 44Z')+
  shape('#fc6245','M20 72L13 52L20 49L34 65L50 78L46 87L26 79Z')+
  shape('#95d9e6','M18 79Q17 69 34 49L68 16C87-1 105 16 83 38L50 68Q27 86 18 79')+
  shape('#fffbeb','M17 78Q17 68 35 48L67 15C85-3 100 12 80 32L46 64Q25 81 17 78')+
  line('#285f7d',6,'M71 16Q81 19 83 27')+
  line('#fb6946',5,'M21 77L38 61')+
  repeat(3,i=>oval('#348da8',47+i*8,48-i*8,3.1)),
 car:
  shape('#d43c3a','M7 55Q8 45 20 43L30 27Q35 19 42 19H62Q69 19 79 43Q93 43 94 56V65Q94 73 86 73H14Q6 73 6 65Z')+
  shape('#ff654d','M7 55Q8 45 20 43L30 27Q35 19 42 19H62Q69 19 79 43Q93 43 94 56V63H7Z')+
  shape(sky,'M28 43L37 26H47V43ZM53 26H61Q66 26 72 43H53Z')+
  box('#fff1a2',7,50,13,9,4)+box('#cc4531',54,48,9,4,2)+wheels,
 cat:
  shape('#e88832','M14 47L15 15Q17 9 37 28Q50 24 63 28Q83 9 85 15L86 47C103 98-3 98 14 47')+
  shape('#ffbb56','M15 47L16 15Q20 12 37 28Q50 24 63 28Q80 12 84 15L85 47C100 91 0 91 15 47')+
  shape('#ffebc0','M20 51Q36 34 50 53Q64 34 80 51Q92 76 50 78Q8 76 20 51')+
  shape('#fb7b6a','M20 23L32 34L21 39ZM80 23L68 34L79 39Z')+
  line('#aa5a2c',3.4,'M41 30l2 7m7-8v9m9-8l-2 7M23 59L6 56m17 9L8 68m69-9l17-3m-17 9l15 3')+
  face(50,52,1.17)+shape('#ba5657','M45 54Q50 52 55 54L50 59Z'),
 dog:
  shape('#aa5428','M40 21Q23 10 12 31T7 64Q12 77 30 58L71 60Q97 82 96 52T77 19Q66 15 60 22Z')+
  shape('#d87d3c','M31 21Q9 17 8 60Q11 68 20 56Z M69 21Q91 17 92 60Q89 68 80 56Z')+
  shape('#ffc778','M23 38C25 13 75 13 77 38C83 53 93 82 50 85C9 85 15 58 23 38')+
  shape(cream,'M49 20Q55 23 57 53C89 71 64 82 50 82C24 82 16 63 43 54Z')+
  oval('#ef7776',50,68,5,7)+face(50,51,1.17)+oval(ink,50,56,6,4.2)+
  oval('#a17050',49,54.5,2.6,1),
 rabbit:
  shape('#fff9ed','M30 37C5-5 38-7 44 32H56C62-7 95-5 70 37C97 53 87 88 50 88C13 88 3 53 30 37Z','#c18562',2.7)+
  shape('#ffa7a0','M34 34Q20 9 29 11Q34 11 39 32ZM66 34Q80 9 71 11Q66 11 61 32Z')+
  face(50,55,1.17)+shape('#e27062','M45 56Q50 53 55 56L50 61Z'),
 dinosaur:
  shape(gold,'M52 22L65 4L73 24L88 15L86 35L97 33L85 55L96 62L80 72L80 86L61 78Z')+
  shape('#3eae7e','M77 88Q97 8 44 13Q20 14 21 31C-8 45 4 72 39 71L34 88Z')+
  shape('#76ce78','M73 67Q89 9 44 13Q20 14 21 31C-8 45 4 72 39 67Z')+
  shape('#dcf295','M40 88L43 66Q62 59 66 88Z')+
  eye(46,33,5)+oval(ink,15,46,2.5)+oval('#ff9282',54,46,7,4)+
  shape(cream,'M21 58L26 64L29 57Z')+line(ink,3,'M11 56Q27 62 35 53')+
  oval('#199668',71,56,4)+oval('#199668',69,65,2),
 crab:
  line('#db5233',5,'M29 51Q14 53 15 40M71 51Q86 53 85 40M24 59L8 64M76 59L92 64M29 67L15 77M71 67L85 77M35 72L29 83M65 72L71 83')+
  shape('#fb633f','M20 44Q-3 43 8 14L17 27L26 17Q39 35 20 44M80 44Q103 43 92 14L83 27L74 17Q61 35 80 44')+
  oval('#d9472e',50,57,31,20)+oval('#ff7853',50,54,31,19)+
  oval('#ff7853',38,38,9)+oval('#ff7853',62,38,9)+eye(38,39)+eye(62,39)+
  oval('#ffb295',31,51,6,3)+oval('#ffb295',69,51,6,3)+line(ink,3.5,'M44 51Q50 59 56 51'),
 wave:
  shape('#137cb8','M4 76C30 63 18 14 57 11Q87 7 94 45C73 15 46 74 95 72Q70 98 4 76')+
  shape('#22bdc6','M6 76C30 64 22 24 54 17Q87 9 94 45C68 16 40 73 90 75Q61 92 6 76')+
  shape('#d1f7ff','M21 59C28 31 24 15 47 13Q58 1 73 13Q87 12 89 26Q99 32 94 45Q86 32 79 40Q69 36 62 47Q55 42 61 31C35 24 38 56 21 59','#64c4e4',2.5)+
  line('#98ecdc',4,'M24 70Q36 64 41 49M50 56Q52 69 62 73')+
  oval('#6bcde7',16,31,4)+oval('#6bcde7',13,45,2.6),
 fish:
  shape('#ee5a40','M65 45Q77 28 94 30Q86 48 94 69Q78 70 65 55Z M26 32Q37 10 63 16L62 36Z M36 68L58 58L61 85Q46 85 36 68')+
  oval('#e96730',40,50,35,26)+oval('#ff9e34',40,48,35,24)+
  shape(cream,'M34 25Q50 50 34 75L48 75Q65 50 48 24ZM58 28Q70 47 58 72L69 64Q79 51 69 36Z')+
  shape('#ff6245','M39 54Q56 39 58 54Q55 70 39 54')+
  eye(24,44,4.8)+oval('#ff795c',29,56,5,3)+line(ink,3,'M10 53Q16 59 21 53'),
 beach:
  oval('#f3ae43',50,77,46,14)+oval('#ffdc80',50,74,44,12)+
  line('#a26242',5,'M61 15L39 75')+
  shape('#ef5847','M17 37Q42-4 58 18Q87 19 93 60Q83 46 70 51Q61 37 45 43Q37 32 17 37')+
  shape(cream,'M42 42Q46 21 59 17Q71 25 70 51Q61 37 42 42')+
  oval(gold,61,15,5)+oval('#ff7a55',69,66,11)+shape('#fff1c9','M62 58Q73 63 72 76Q64 77 59 69Q67 63 62 58')+
  line('#36bcca',6,'M8 86Q20 95 34 87Q48 94 63 87Q79 93 90 86'),
 moon:
  shape('#efa426','M66 9C5-3-12 80 42 91Q75 96 92 68C42 83 28 29 66 9')+
  shape('#ffdd50','M65 9C13-3-10 75 46 86Q73 88 90 69C40 82 29 29 65 9')+
  line('#fff2a2',4,'M23 38Q26 26 37 21')+
  line(ink,3.6,'M22 49Q26 55 32 50M38 64Q41 68 46 64')+oval('#ff9776',28,61,6,3.2),
 sun:
  radial(10,50,50,box('#f5922d',46.5,3,7,13,3.5))+
  oval('#f9a731',50,50,31)+oval('#ffda46',50,48,29)+
  line('#fff6bd',4,'M30 36Q34 30 41 28')+face(50,46),
 star:
  shape('#efa129','M46 9Q50 2 55 9L67 31L91 35Q98 36 93 43L76 60L79 86Q80 94 72 90L50 78L28 90Q20 94 21 86L24 60L7 43Q2 36 9 35L33 31Z')+
  shape('#ffdb49','M46 9Q50 2 55 9L67 31L91 35L73 57L76 85L50 72L24 85L27 57L9 35L33 31Z')+
  line('#fff3ac',4,'M42 29L49 16')+face(50,47,1.08),
 cloud:
  shape('#aadff6','M23 78C-1 78-2 41 21 40C24 13 67 10 72 39C103 33 103 78 78 78Z','#509cbd',3)+
  shape('#fffcf1','M25 70C4 70 2 41 24 42C27 15 65 14 71 42C100 36 101 70 73 70Z')+
  face(50,48,1.09)
};

export function pictureArt(word){
 if(typeof word!=='string'||!Object.prototype.hasOwnProperty.call(pictures,word))return '';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">'+pictures[word]+'</svg>';
}
