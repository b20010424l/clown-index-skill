// Run at repository root with node tests/check-offline.cjs
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const a = require('../scripts/analyze.js')
const demo = "2026-12-01 08:00:00 我：早安\n2026-12-01 08:32:00 我：我想你了\n2026-12-01 09:04:00 我：你应该在忙吧\n2026-12-01 15:36:00 她：抱歉，今天开会\n2026-12-01 15:36:08 我：好，先忙\n2026-12-02 08:00:00 我：早安\n2026-12-02 08:32:00 我：我给你买了早餐\n2026-12-02 09:04:00 我：你可能没看到\n2026-12-02 15:36:00 她：谢谢\n2026-12-02 15:36:08 我：好\n2026-12-03 08:00:00 我：我想你了\n2026-12-03 08:32:00 我：我给你订了票\n2026-12-03 09:04:00 我：你应该在忙\n2026-12-03 15:36:00 她：我去不了\n2026-12-03 15:36:08 我：嗯，我退了\n"
let count=0
function test(k,val,want){assert.deepEqual(val,want,k);console.log('✓',k);count++}
function bad(k,x){assert.throws(()=>a(x));count++;console.log('✓',k)}
const d=a(demo)
test('主动开场',d.sides.map(s=>s.starts),[3,0]);test('耗时',d.sides.map(s=>s.average),[8,23520])
test('首条等待',d.sides[1].fromFirst,27360);test('自己主动补发',d.sides[0].rescue,6)
test('借口',d.sides[0].excuse,3);test('复议',a(demo,'我','我',12,[3]).sides[0].excuse,2)
test('交换身份',a(demo,'她').sides[0].messages,3)
test('无时间不评分',a('我：嗨\n她：早').score,null)
test('不完整时间',a(demo+'我：hi').sessions,null)
test('错行提示',a(demo+'坏行').skipped,[16])
test('匿名昵称',a('阿伟:Hi\n小雅：嗯','阿伟').lines,2)
test('QQ双行',a('2026-12-01 12:00:00 我\n你好\n2026-12-01 12:01:00 她\n嘿').sides[1].average,60)
test('日期行',a('2026/1/1\n08:00 我：早\n08:03 她：早').sides[1].average,180)
test('昵称日期',a('我 2026-12-01 08:00\n早').lines,1)
test('括号',a('[2025-01-01 12:00] 我:早').lines,1)
test('分段阈值',a(demo,'我','想',4).sessions,6)
test('字面搜索',a('我：.*\n她：hi','我','.*').sides.map(s=>s.hits),[1,0])
test('视频检索',a('我：我想你了\n'.repeat(27)+'她：嗯').sides.map(s=>s.hits),[27,0])
test('引用排除',a('我：“她只是忙”').sides[0].excuse,0)
test('长文短答',a('我：'+'爱'.repeat(80)+'\n她：嗯').sides[0].long,1)
bad('群聊','我：嗨\n她：早\n他：好');bad('非法日期','2026-02-30 12:00 我：早');bad('空输入','');bad('倒序','2026-12-02 10:10 我：嗨\n2026-12-01 10:00 她：好');bad('无本人','A：嘿');bad('缺日期','10:10 我：早')
let fair='',high='',big=''
for(let i=0;i<6;i++){
 let day='2026-12-0'+(i+1)+' '
 for(let j=0;j<4;j++)fair+=day+'08:0'+j+' '+((i+j)%2?'我':'她')+'：早\n'
 high+=day+'08:00 我：我给你买了早餐\n'+day+'08:32 我：我们是不是还有机会\n'+day+'09:04 我：你应该在忙\n'+day+'15:36 她：好\n'+day+'15:36:08 我：晚安\n'
}
test('对称',a(fair).score,0);test('极端偏向',a(high).score,100);test('最高评级',a(high).rank,'马戏团本人')
for(let i=0;i<10000;i++)big+=new Date(1760000000000+i*60000).toISOString().slice(0,19)+' '+(i%2?'我':'她')+'：好\n'
test('万条消息',a(big).lines,10000)
test('无原文泄漏',JSON.stringify(d).includes('早餐'),false)
test('示例分数',d.score,64)
test('复议后得分',a(demo,'我','我想你了',12,[3]).score,61)
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8').replace(/\r\n/g,'\n')
test('离线页内嵌同版分析代码',read('小丑指数_离线测评.html').includes(read('scripts/analyze.js').trim()),true)
console.log(count,'passed')
