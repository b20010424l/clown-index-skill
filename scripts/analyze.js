'use strict';
function analyze(raw,me='我',key='我想你了',gap=12,exclude=[]){
 me=me.trim();key=key.trim()
 if(raw.length>8000000)throw Error('文本过长，请分段分析。');if(!me||!key||![4,8,12,24].includes(gap))throw Error('请填写本人昵称、搜索词并选择有效间隔。')
 const records=[], bad=[], names=new Set()
 let day='',pending=null
 function add(who,msg,stamp,n){
  who=who.trim();msg=msg.trim()
  if(!msg||!who){bad.push(n);return}
  let time=null
  if(stamp){
   let m=stamp.match(/^(\d{4})[-/.年](\d\d?)[-/.月](\d\d?)日?[ T]+(\d\d?):(\d\d)(?::(\d\d))?$/)
   if(!m)throw Error('第 '+n+' 行时间无效，请补全年月日。')
   let [y,mo,d,h,i,s]=m.slice(1).map(x=>Number(x||0))
   time=Date.UTC(y,mo-1,d,h,i,s)/1000
   if(new Date(time*1000).toISOString().slice(0,10)!==[y,String(mo).padStart(2,0),String(d).padStart(2,0)].join('-')||h>23||i>59||s>59)throw Error('第 '+n+' 行日期或时间无效。')
  }
  names.add(who);records.push({p:who===me?0:1,msg,time,n})
 }
 const date='\\d{4}[-/.年]\\d{1,2}[-/.月]\\d{1,2}日?',clock='\\d{1,2}:\\d{2}(?::\\d{2})?'
 const prefix=new RegExp('^\\[?(?:('+date+')[ T]+)?('+clock+')\\]?\\s+(.+)$')
 const suffix=new RegExp('^(.{1,48}?)\\s+('+date+'[ T]+'+clock+')$')
 raw.replace(/^\uFEFF/,'').split(/\r?\n/).forEach((row,j)=>{
  let n=j+1,r=row.trim();if(!r)return
  if(pending){add(pending[0],r,pending[1],pending[2]);pending=null;return}
  if(new RegExp('^'+date+'$').test(r)){day=r;return}
  let stamp='',m=prefix.exec(r),q=suffix.exec(r)
  if(m){if(m[1])day=m[1];stamp=day+' '+m[2];r=m[3]}
  else if(q&&!/[：:]/.test(q[1])){pending=[q[1],q[2],n];return}
  let z=r.match(/^([^：:\t]{1,48}?)(?:[：:]|\t)\s*(.+)$/)
  if(z)add(z[1],z[2],stamp,n)
  else if(m&&r.length<=48)pending=[r,stamp,n]
  else bad.push(n)
 })
 if(pending)bad.push(pending[2])
 if(!records.length)throw Error('没有识别到消息。请按「我：内容」逐行粘贴。')
 if(names.size>2)throw Error('发现超过两个昵称。请拆分群聊或统一昵称。')
 if(!names.has(me))throw Error('未找到本人昵称，请与消息左侧完全一致。')
 const dated=records.filter(a=>a.time!==null)
 for(let j=1;j<dated.length;j++)if(dated[j].time<dated[j-1].time)throw Error('第 '+dated[j].n+' 行时间倒序，请按时间从早到晚排列。')
 let timed=dated.length===records.length, sides=[0,1].map(()=>({messages:0,characters:0,starts:0,morning:0,night:0,hits:0,rescue:0,long:0,gift:0,hope:0,excuse:0,wait:[],elapsed:[]}))
 let prev,first,run=0,events=[],sessions=0,ignored=new Set(exclude)
 const rules=[
 ['excuse',/(?:他|她|你|TA)(?:也许|一定|可能|应该|大概|估计|只是|肯定|或许|最近|在|是|太|比较|又|真的|就|本来|都|还|没空|工作|现在|这几天|有点|不太|实在){1,9}(?:忙|没看(?:到|见)|没注意|睡着|喜欢聊天|看手机|没空|没电|不方便)|(?:他|她|你|TA)以前对我(?:挺|很|蛮)好的/i,'替对方解释？','首席辩护律师'],
 ['gift',/我(?:又|已经|来|再|帮你|给你|替你|刚刚|刚|都|也|就|去){0,5}(?:买了|付了|转了|订了|送了|发了红包|打车|做完了|改好了)|给你(?:转了|买了|点了|送了)/,'主动付出？','金牌后勤'],
 ['hope',/是不是(?:也|还|有点)?喜欢我|(?:我们|我)(?:是不是|应该|一定|肯定|会|还|有|也|又){1,6}(?:机会|希望|在一起)|他一定爱我|她一定爱我/,'过度解读？','阅读理解大师']]
 for(let a of records){
  let s=sides[a.p],txt=a.msg,dt=prev&&timed?a.time-prev.time:null
  let start=!prev||(timed&&dt>=gap*3600)
  let tags=[]
  function mark(k,tag){if(k!=='rescue'&&ignored.has(a.n))return;s[k]++;tags.push(tag)}
  s.messages++;s.characters+=Array.from(txt).length
  if(txt.includes(key))s.hits++
  if(/^(早安|早上好|早呀|早啊)/.test(txt))s.morning++
  if(/^(晚安|好梦)/.test(txt))s.night++
  if(start){sessions++;s.starts++;run=1;first=a}
  else if(prev.p!==a.p){
   if(timed){s.wait.push(dt);s.elapsed.push(a.time-first.time)}
   if(Array.from(prev.msg).length>=80&&Array.from(txt).length<=4&&!ignored.has(prev.n)){
    sides[prev.p].long++;events.push({line:prev.n,who:prev.p,tags:['长文收到短回复']})
   }
   run=1;first=a
  }else{
   run++
   if(timed&&dt>=1800)mark('rescue','间隔半小时以上再次开口')
  }
  if(!/^[>＞“「]|^引用|不是.{0,6}忙|别再|不要再|没给你|并不|没有给你/.test(txt))
   for(let [k,re,label] of rules)if(re.test(txt))mark(k,label)
  if(tags.length)events.push({line:a.n,who:a.p,tags})
  prev=a
 }
 function med(a){let b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length?(b[m]+b[(b.length-1)>>1])/2:null}
 for(let s of sides){let a=s.wait;s.replies=a.length;s.average=a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null;s.median=med(a);s.max=a.length?a.reduce((x,y)=>Math.max(x,y)):null;s.fromFirst=med(s.elapsed);delete s.elapsed;delete s.wait;if(!timed){s.starts=null;s.rescue=null}}
 let [a,b]=sides,delta=k=>Math.max(0,a[k]-b[k]),cap=x=>Math.min(100,Math.round(x))
 let reasons=[]
 if(!timed)reasons.push('时间戳不完整，无法统计主动开场、冷场和回复耗时')
 if(bad.length)reasons.push('有未解析行，请先修正')
 if(records.length<12||Math.min(a.messages,b.messages)<3)reasons.push('至少需要12条消息，且双方各至少3条')
 if(timed&&sessions<3)reasons.push('至少需要3段对话')
 if(timed&&Math.min(a.replies,b.replies)<2)reasons.push('双方各需至少2次段内回复')
 let dims=[
 timed?cap(85*delta('starts')/sessions+5*delta('rescue')):null,
 a.replies&&b.replies?cap(25*Math.max(0,Math.log2((b.median+60)/(a.median+60)))):null,
 cap(25*delta('gift')+10*delta('long')),
 cap(25*delta('hope')+10*delta('long')),
 cap(20*delta('excuse'))]
 let score=reasons.length?null:Math.round(dims.reduce((v,x,i)=>v+x*[25,20,20,20,15][i],0)/100)
 let rank=score===null?'暂不评级':['人间清醒','正常人类','初具雏形','见习小丑','职业小丑','首席小丑','小丑皇帝','马戏团本人'][[10,25,40,60,75,90,99,100].findIndex(x=>score<=x)]
 let badges=[]
 for(let [test,name] of [[a.morning>=7,'早安供应商'],[a.night>=7,'晚安守门员'],[a.replies>=3&&a.median<=10,'闪电侠'],[timed&&sessions>=3&&a.starts/sessions>=.9,'独自双向奔赴'],[a.rescue>=3,'话题再生专家'],[a.long,'诺贝尔文学奖'],[a.excuse>=3,rules[0][3]],[a.gift>=3,rules[1][3]],[a.hope>=2,rules[2][3]],[score===100,'小丑竟是我自己']])if(test)badges.push(name)
 let type=score===null?'待补充':score<=25?'平衡观察型':['话题发动型','守候型','后勤型','脑补型','辩护型'][dims.indexOf(Math.max(...dims))]
 let joke=score===null?'聊天记录还没翻完，先别急着戴红鼻子。':score===100?'马戏团面试官看完报告，把自己的椅子让给了你。':score<=25?'红鼻子先收起来，样本里没太多失衡信号。':({话题发动型:'你们的聊天框靠你每天手动开机。',守候型:'你们的消息好像跨了好几个时区。',后勤型:'聊天框快被你用成服务台了。',脑补型:'阅读理解满分，出题人还没公布答案。',辩护型:'对方还没解释，你的辩护词已经写完了。'})[type]
 return {score,rank,type,joke,badges,dims,sides,events,reasons,lines:records.length,skipped:bad,sessions:timed?sessions:null,gap}
}
if(typeof module!=='undefined'){
 module.exports=analyze
 if(require.main===module){
  const [path,me,key,gap,omit]=process.argv.slice(2)
  try{console.log(JSON.stringify(analyze(require('fs').readFileSync(path||0,'utf8'),me,key,Number(gap||12),omit?omit.split(',').map(Number):[]),null,2))}
  catch(e){console.error(e.message);process.exitCode=1}
 }
}

