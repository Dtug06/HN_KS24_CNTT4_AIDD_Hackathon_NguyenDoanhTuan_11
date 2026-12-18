// Run only against a fresh, disposable copy of Exam 11 init.sql.
import assert from 'node:assert/strict'
const root = 'http://localhost:8080/api/'
let failures = 0
async function check(path, status, expected, body) {
  const method = body === undefined ? 'GET' : 'POST'
  const res = await fetch(root + path, {method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})
  const data = await res.json()
  const actual = { ...data, ...data.order }
  if (data.orders) actual.ids = data.orders.map(o=>o.id)
  if (data.history) actual.changes = data.history.map(h=>[h.oldQuantity,h.newQuantity,h.addedTickets,h.fee,h.createdAt])
  const fields = Object.fromEntries(Object.keys(expected).map(k=>[k,actual[k]]))
  const result = status >= 400 ? {error:data.error} : fields
  let verdict = 'PASS'
  try {
    assert.equal(res.status,status)
    if (status >= 400) {
      assert.deepEqual(Object.keys(data),['error'])
      assert.ok(data.error)
    }
    assert.deepEqual(fields,expected)
  } catch { failures++; verdict='FAIL' }
  console.log(method,path,JSON.stringify(body) ?? '', '=>',res.status, JSON.stringify(result),verdict,
    verdict==='FAIL' ? JSON.stringify({status,expected}) : '')
}
const get = (p,e,s=200)=>check('orders'+p,s,e)
const post = (p,b,s,e={})=>check('orders/'+p,s,e,b)
const add = (id,n,s,e)=>post(id+'/add-tickets',{addedTickets:n},s,e)
const pay = (id,code,s,e)=>post(id+'/pay',{discountCode:code},s,e)
const cancel = (id,s,e)=>post(id+'/cancel',{},s,e)
const today='2026-12-19'
await check('health',200,{today})
console.log('## 4.1')
await get('',{totalPages:3,totalItems:22,size:10,page:1})
await get('?page=5&size=5',{ids:[21,22],page:5,totalPages:5})
await get('?page=6&size=5',{ids:[],page:6})
await get('?ticketType=VIP&status=PAID',{ids:[10,14,15,17],totalItems:4})
await get('?ticketType=VIP&status=PAID&page=2&size=3',{ids:[17],totalPages:2})
for(const q of ['page=0','page=1.2','size=0','size=51','size=x','ticketType=vip','status=BAD']) await get('?'+q,{},400)
if(process.argv.includes('--baseline')) process.exit(failures ? 1 : 0)
if(!process.argv.includes('--seed-test') || failures) throw Error('Requires --seed-test and pristine fixture')
await cancel(5,409)
await cancel(9999,404)
await cancel(10,409)
await cancel(1,200,{status:'CANCELLED'})
await get('/1',{id:1,status:'CANCELLED'})
await cancel(1,409)
console.log('## 4.2')
for(const n of [0,7,1.2,'2',null,undefined]) await add(7,n,400)
for(const id of [1,10,9,13,11,9999]) await add(id,1,id===9999?404:409)
await add(8,2,409)
await get('/8',{quantity:3,addCount:0,addedFee:0,changes:[]})
await add(8,1,200,{fee:1200000,quantity:4})
await add(7,4,200,{quantity:10,fee:1850000,addCount:1})
await add(7,2,200,{quantity:12,fee:1000000,addedFee:2850000,addCount:2})
await add(7,1,409)
await get('/7',{changes:[[6,10,4,1850000,today],[10,12,2,1000000,today]]})
await add(4,2,200,{quantity:5,fee:1800000})
console.log('## 4.3')
const report = (q,e,s)=>get('/report?'+q,e,s)
await report('from=2026-12-14&to=2026-12-16',{paidOrders:3,discountedOrders:2,usagePercent:67,revenue:3860000})
await report('from=2026-12-01&to=2026-12-01',{paidOrders:0,discountedOrders:0,usagePercent:0,revenue:0})
for(const q of ['','from=2026-12-01','from=2026-02-29&to=2026-12-01','from=2026-12-02&to=2026-12-01']) await report(q,{},400)
await pay(20,'tix10',400)
await pay(13,'TIX10',400)
for(const id of [1,11,10,9999]) await pay(id,'',id===9999?404:409)
await pay(8,undefined,200,{status:'PAID',discount:0,finalAmount:4800000,paidDate:today})
await pay(13,'',200,{status:'PAID',finalAmount:350000})
await pay(20,'TIX10',200,{discountCode:'TIX10',discount:80000,finalAmount:720000})
await pay(7,'TIX10',200,{discount:150000,finalAmount:5700000})
await pay(7,'',409)
await add(7,1,409)
await cancel(7,409)
await cancel(3,200,{status:'CANCELLED',refundAmount:800000})
await cancel(3,409)
await report('from=2026-12-15&to=2026-12-15',{paidOrders:0,revenue:0})
await report('from='+today+'&to='+today,{paidOrders:4,discountedOrders:2,usagePercent:50,revenue:11570000})
console.log('## Regression')
const create = (quantity,s,e={})=>check('orders',s,e,{customerName:'Exam QA',eventId:1,ticketType:'VIP',quantity})
await create(7,400)
await create(5,409)
await create(4,201,{ticketAmount:2800000,status:'PENDING'})
await cancel(2,200,{status:'CANCELLED'})
await create(2,201,{quantity:2})
process.exitCode = failures ? 1 : 0
