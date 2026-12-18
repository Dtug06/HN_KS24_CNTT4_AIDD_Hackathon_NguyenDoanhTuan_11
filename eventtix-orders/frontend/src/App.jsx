import {useEffect, useRef, useState} from 'react'
import {fetchOrders, request} from './api/ordersApi'

const labels = {PENDING:'Chờ thanh toán', PAID:'Đã thanh toán', CANCELLED:'Đã huỷ'}
const actions = {create:'Tạo đơn vé', 'add-tickets':'Thêm vé', pay:'Thanh toán', cancel:'Huỷ đơn', history:'Lịch sử'}
const money = n => n.toLocaleString('vi-VN') + ' ₫'
const date = d => d?.split('-').reverse().join('/')
const types = <><option>STANDARD</option><option>VIP</option></>
const initial = {page:1, size:10, status:'', ticketType:''}

function Report({today}) {
  const [result,setResult] = useState(null)
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setLoading(true)
    setResult(null)
    setError('')
    try {
      setResult(await request('orders/report?' + new URLSearchParams(new FormData(e.currentTarget))))
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }
  return <section>
    <form className="filters" onSubmit={submit} onChange={()=>setResult(null)}>
      <label>Từ ngày<input disabled={loading} type="date" name="from" defaultValue={today.slice(0,8)+'01'} required/></label>
      <label>Đến ngày<input disabled={loading} type="date" name="to" defaultValue={today} required/></label>
      <button className="primary" disabled={loading}>{loading?'Đang tải…':'Xem báo cáo'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <div className="stats">
      <div>Đơn đã thanh toán<b>{result.paidOrders}</b></div>
      <div>Đơn dùng mã<b>{result.discountedOrders}</b></div>
      <div>Tỷ lệ dùng mã<b>{result.usagePercent}%</b></div>
      <div>Doanh thu<b>{money(result.revenue)}</b></div>
    </div>}
  </section>
}

function OrderDialog({action, order, events, close, saved}) {
  const ref = useRef(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [detail,setDetail] = useState(null)
  const history = action === 'history'
  const refund = action === 'cancel' && order.status === 'PAID'
  useEffect(()=>{
    const dialog = ref.current
    dialog.showModal()
    if (history) request('orders/'+order.id).then(setDetail).catch(err=>setError(err.message))
    return ()=>dialog.close()
  },[])
  async function submit(e) {
    e.preventDefault()
    const payload = Object.fromEntries(new FormData(e.currentTarget))
    for (const key of ['eventId','quantity','addedTickets']) if (key in payload) payload[key]=Number(payload[key])
    setBusy(true)
    setError('')
    try {
      const path = order ? 'orders/'+order.id+'/'+action : 'orders'
      const data = await request(path,payload)
      const item = data.order
      const amount = {pay:item.finalAmount,cancel:item.refundAmount,'add-tickets':data.fee}[action]
      saved(actions[action]+' thành công · #'+item.id+(amount?' · '+money(amount):''),item)
    } catch(err) { setError(err.message); setBusy(false) }
  }
  const item = detail?.order || order
  return <dialog ref={ref} onCancel={e=>{e.preventDefault(); if(!busy)close()}} aria-label={actions[action]}>
    <div className="heading"><h2>{actions[action]} {order && '#'+order.id}</h2>
      <button disabled={busy} onClick={close} aria-label="Đóng">×</button></div>
    {item && <div className="summary"><strong>{item.event.name} · {item.ticketType}</strong>
      <p>{item.customerName} · {item.quantity} vé · {date(item.event.eventDate)}</p>
      Tạm tính {money(item.ticketAmount + item.addedFee)}
      {item.paidDate && <p>Đã trả {money(item.finalAmount)} · Giảm {money(item.discount)} {item.discountCode}</p>}
      {item.refundAmount>0 && <p>Đã hoàn {money(item.refundAmount)}</p>}
    </div>}
    {error && <p role="alert">{error}</p>}
    {history ? <>
      {!detail && !error && 'Đang tải…'}
      {detail && <p>{item.addCount} lần thêm · Tổng phí {money(item.addedFee)}</p>}
      {detail && item.addCount>detail.history.length && <p>Dữ liệu cũ chỉ lưu tổng phí cho các lần thêm trước đây.</p>}
      {detail && !item.addCount && <p>Chưa thêm vé.</p>}
      {detail?.history.map(h=><p className="change" key={h.id}>{date(h.createdAt)} · {h.oldQuantity} → {h.newQuantity} vé (+{h.addedTickets}) <b>{money(h.fee)}</b></p>)}
    </> : <form onSubmit={submit}>
      {action==='create' && <>
        <label>Sự kiện<select name="eventId" required>{events.map(ev=><option key={ev.id} value={ev.id}>{ev.name} · {date(ev.eventDate)}</option>)}</select></label>
        <label>Tên khách<input required name="customerName" maxLength="100" pattern=".*\S.*"/></label>
        <label>Loại vé<select name="ticketType">{types}</select></label>
        <label>Số vé<input type="number" name="quantity" defaultValue="1" min="1" max="6" required/></label>
      </>}
      {action==='add-tickets' && <>
        <label>Số vé thêm<input type="number" name="addedTickets" defaultValue="1" min="1" max="6" required/></label>
        <small>Đã thêm {order.addCount}/2 lần. Từ vé thứ ba trong mỗi lần, giảm 15% mỗi vé.</small>
      </>}
      {action==='pay' && <label>Mã giảm giá (tuỳ chọn)<input name="discountCode" placeholder="TIX10 cho đơn từ 2 vé"/></label>}
      {action==='cancel' && <p>{refund?'Hoàn '+money(order.finalAmount)+' do sự kiện đổi giờ. ':''}Bạn xác nhận huỷ đơn này?</p>}
      <button className={action==='cancel'?'danger':'primary'} disabled={busy}>{busy?'Đang xử lý…':'Xác nhận'}</button>
    </form>}
  </dialog>
}

export default function App() {
  const [today,setToday] = useState('')
  const [events,setEvents] = useState([])
  const [filters,setFilters] = useState(initial)
  const [list,setList] = useState(null)
  const [error,setError] = useState('')
  const [message,setMessage] = useState('')
  const [modal,setModal] = useState(null)
  const [report,setReport] = useState(false)
  useEffect(()=>{
    let active = true
    setList(null)
    setError('')
    Promise.all([fetchOrders(filters),request('events'),request('health')]).then(([data,ev,health])=>{
      if (!active) return
      if (filters.page>Math.max(1,data.totalPages)) {
        setFilters({...filters,page:Math.max(1,data.totalPages)})
        return
      }
      setList(data)
      setEvents(ev.events)
      setToday(health.today)
    }).catch(err=>{if(active)setError(err.message)})
    return ()=>{active=false}
  },[filters])
  function filter(change) {
    setFilters({...filters,page:1,...change})
    setMessage('')
  }
  return <>
    <header><nav>
      <strong className="brand"><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#5b46de"/>
        <path d="M6 9h20v5a2 2 0 0 0 0 4v5H6v-5a2 2 0 0 0 0-4Z" fill="white"/>
        <path d="M19 10v12" stroke="#5b46de" strokeDasharray="2 2"/></svg>EventTix</strong>
      {['Đơn vé','Báo cáo'].map((name,i)=><button key={name} className={report===!!i?'active':''}
        onClick={()=>{setReport(!!i);setMessage('')}}>{name}</button>)}
      <span className="today">Ngày hệ thống · {date(today)}</span>
    </nav></header>
    <main>
      <div className="heading"><h1>{report?'Báo cáo bán vé':'Quản lý đơn vé'}</h1>
        {!report && <button className="primary" disabled={!events.length} onClick={()=>setModal({action:'create'})}>＋ Tạo đơn vé</button>}
      </div>
      {error && <p role="alert">{error} <button onClick={()=>filter({})}>Thử lại</button></p>}
      {message && <p role="status">{message}</p>}
      {report ? today && <Report today={today}/> : <section>
        <div className="filters">
          <select aria-label="Trạng thái" value={filters.status} onChange={e=>filter({status:e.target.value})}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(labels).map(([v,l])=><option value={v} key={v}>{l}</option>)}
          </select>
          <select aria-label="Loại vé" value={filters.ticketType} onChange={e=>filter({ticketType:e.target.value})}>
            <option value="">Tất cả loại vé</option>{types}
          </select>
          <span className="count">{list && list.totalItems+' đơn vé'}</span>
        </div>
        <div className="scroll"><table>
          <thead><tr>{['Mã','Sự kiện','Khách hàng','Loại vé','Số vé','Tạm tính','Trạng thái','Thao tác'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{list?.orders.map(o=><tr key={o.id}>
            <td>#{o.id}</td><td><strong>{o.event.name}</strong><small>{date(o.event.eventDate)} · {o.event.startTime}{o.event.rescheduled?' · Đổi giờ':''}</small></td>
            <td>{o.customerName}</td><td><span className={o.ticketType}>{o.ticketType}</span></td><td>{o.quantity}</td>
            <td>{money(o.ticketAmount+o.addedFee)}{o.paidDate && <small>{o.refundAmount?'Hoàn ':'Đã trả '}{money(o.refundAmount || o.finalAmount)}</small>}</td>
            <td><span className={'badge '+o.status}>{labels[o.status]}</span></td>
            <td>{['history','add-tickets','pay','cancel'].map(action=><button key={action} className={action}
              disabled={action!=='history' && o.status!=='PENDING' && !(action==='cancel' && o.status==='PAID' && o.event.rescheduled)}
              onClick={()=>setModal({action,order:o})}>{action==='cancel'?'Huỷ':actions[action]}</button>)}</td>
          </tr>)}</tbody>
        </table></div>
        {!list && !error && <p className="empty">Đang tải…</p>}
        {list && !list.orders.length && <p className="empty">Không có đơn phù hợp.</p>}
        <footer>
          <select aria-label="Số đơn mỗi trang" value={filters.size} onChange={e=>filter({size:Number(e.target.value)})}>
            {[5,10,20,50].map(n=><option value={n} key={n}>{n} đơn / trang</option>)}
          </select>
          <button disabled={!list || filters.page<=1} onClick={()=>filter({page:filters.page-1})}>‹ Trước</button>
          {list && <span>{list.totalPages?list.page:0} / {list.totalPages}</span>}
          <button disabled={!list || filters.page>=list.totalPages} onClick={()=>filter({page:filters.page+1})}>Sau ›</button>
        </footer>
      </section>}
    </main>
    {modal && <OrderDialog {...modal} events={events} close={()=>setModal(null)}
      saved={msg=>{setModal(null);setMessage(msg);setFilters({...filters})}}/>}
  </>
}
