import { useEffect, useState } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router"
import { loadMyOrder, loadMyOrders, type MyOrder } from "../api/account"
import AnnouncementBar from "../components/AnnouncementBar"
import ArtworkImage from "../components/ArtworkImage"
import Footer from "../components/Footer"
import SiteNav from "../components/SiteNav"
import { FrameIcon, TruckIcon } from "../components/icons"
import { useCustomerAuth } from "../context/CustomerAuthContext"
import { useStore } from "../context/StoreContext"
import { formatMoney } from "../data/shop"
import "./my-orders.css"

const PAGE_SIZE = 20
const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" })

function statusLabel(status: string) {
  return status.toLowerCase().replaceAll("_", " ").replace(/^./, letter => letter.toUpperCase())
}

function OrderLabel({ order }: { order: MyOrder }) {
  return <div className="order-label">
    <span className="order-status">{statusLabel(order.status)}</span>
    <h2>Order #{order.ref}</h2>
    {Number.isFinite(order.placedAt) && <p>Placed on {dateFormat.format(order.placedAt)}</p>}
  </div>
}

function OrderHistory() {
  const [orders, setOrders] = useState<MyOrder[]>([])
  const [offset, setOffset] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<"loading" | "ready" | "error">("loading")
  const [more, setMore] = useState(false)

  useEffect(() => {
    let active = true
    loadMyOrders(PAGE_SIZE, offset).then(page => {
      if (!active) return
      // The current API pages joined item rows. An order can span two pages.
      setOrders(previous => {
        const byId = new Map(previous.map(order => [order.id, order]))
        for (const order of page) if (!byId.has(order.id)) byId.set(order.id, order)
        return [...byId.values()]
      })
      setMore(page.reduce((rows, order) => rows + Math.max(1, order.items.length), 0) >= PAGE_SIZE)
      setState("ready")
    }).catch(() => { if (active) setState("error") })
    return () => { active = false }
  }, [offset, attempt])

  return <section aria-label="Order history" className="order-stack">
    {orders.map(order => <article key={order.id} className="order-card order-summary">
      <div className="order-summary-info">
        {order.items[0]?.image && <ArtworkImage className="order-cover" src={order.items[0].image} alt="" loading="lazy" />}
        <div><OrderLabel order={order} />
          {order.items[0] && <p className="order-print-name">{order.items[0].name}</p>}
        </div>
      </div>
      <div className="order-summary-action">
        <strong>{formatMoney(order.total)}</strong>
        <Link to={`/track/${encodeURIComponent(order.id)}`} className="order-button" aria-label={`Track order #${order.ref}`}>Track order <span aria-hidden="true">→</span></Link>
      </div>
    </article>)}
    {state === "loading" && <p className="order-card" role="status">Loading orders…</p>}
    {state === "error" && <div className="order-card"><p role="alert">We couldn’t load your orders.</p><button className="order-link" onClick={() => { setState("loading"); setAttempt(n => n + 1) }}>Try again</button></div>}
    {state === "ready" && orders.length === 0 && <div className="order-card"><h2>No orders yet</h2><p>Your website orders will appear here after checkout.</p><Link className="order-button" to="/#catalogue">Browse prints →</Link></div>}
    {state === "ready" && more && <button className="order-link" onClick={() => { setState("loading"); setOffset(o => o + PAGE_SIZE) }}>Load older orders</button>}
  </section>
}

const stages = ["Placed", "Confirmed", "Shipped", "Delivered"]
const stageByStatus: Record<string, number> = { PENDING: 0, PAID: 0, CONFIRMED: 1, SHIPPED: 2, DELIVERED: 3 }
const statusNote: Record<string, string> = {
  PAYMENT_PENDING: "Awaiting payment confirmation.",
  PAYMENT_FAILED: "Payment failed. Contact the shop if your account was charged.",
  CANCELLED: "This order was cancelled.",
  REFUNDED: "This order is marked as refunded.",
}

function OrderProgress({ status }: { status: string }) {
  const active = stageByStatus[status]
  if (active === undefined) return <p className="tracking-note">{statusNote[status] || statusLabel(status)}</p>
  return <ol className="tracking-steps" aria-label="Delivery progress">
    {stages.map((stage, index) => <li key={stage} data-state={index < active ? "done" : index === active ? "current" : "future"} aria-current={index === active ? "step" : undefined}>
      <span className="tracking-dot" aria-hidden="true">{index < active ? "✓" : ""}</span>
      <span>{stage}</span>
    </li>)}
  </ol>
}

function OrderLookup() {
  const navigate = useNavigate()
  const [value, setValue] = useState("")
  const [invalid, setInvalid] = useState(false)
  return <form className="order-card tracking-lookup" onSubmit={event => {
    event.preventDefault()
    const id = value.trim().toLowerCase()
    if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) { setInvalid(true); return }
    navigate("/track/" + id)
  }}>
    <label htmlFor="tracking-order-id">Track using your full order ID</label>
    <p id="tracking-id-hint">Paste the ID from your website receipt, or choose an order below.</p>
    <div><input id="tracking-order-id" value={value} onChange={e => { setValue(e.target.value); setInvalid(false) }} autoComplete="off" spellCheck={false} aria-invalid={invalid} aria-describedby={invalid ? "tracking-id-error" : "tracking-id-hint"} /><button className="order-button">Track order</button></div>
    {invalid && <p id="tracking-id-error" role="alert">Enter the full order ID, including its four hyphens.</p>}
  </form>
}

function OrderDetail({ id }: { id: string }) {
  const [order, setOrder] = useState<MyOrder | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  useEffect(() => {
    let active = true
    loadMyOrder(id).then(result => { if (active) setOrder(result) })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setRefreshing(false) })
    return () => { active = false }
  }, [id, attempt])
  if (failed && !order) return <div className="order-card"><p role="alert">We couldn’t open this order. Check your account or try again.</p><button className="order-link" onClick={() => { setFailed(false); setAttempt(n => n + 1) }}>Try again</button></div>
  if (!order) return <p className="order-card" role="status">Loading order details…</p>

  const closed = ["CANCELLED", "REFUNDED", "PAYMENT_FAILED"].includes(order.status)
  const delhivery = order.shippingProvider?.trim().toUpperCase() === "DELHIVERY"
  return <article className="order-card order-detail">
    <div className="tracking-title"><OrderLabel order={order} /><button className="order-link" disabled={refreshing} onClick={() => { setFailed(false); setRefreshing(true); setAttempt(n => n + 1) }}>{refreshing ? "Refreshing…" : "Refresh status"}</button></div>
    {failed && <p role="alert">Couldn’t refresh. Showing the last order status.</p>}
    <OrderProgress status={order.status} />
    <section aria-label="Shipment" className="order-shipment">
      <TruckIcon className="h-6 w-6 shrink-0" />
      <div><h3>Shipment tracking</h3>
        {order.trackingNumber ? <>
          <p>{order.shippingProvider || "Courier"} · Waybill <strong>{order.trackingNumber}</strong></p>
          {delhivery && <a className="order-link" href={`https://www.delhivery.com/tracking?waybill=${encodeURIComponent(order.trackingNumber)}`} target="_blank" rel="noopener noreferrer">Track with Delhivery ↗</a>}
        </> : <p>{closed || order.status === "DELIVERED" ? "No courier tracking number is recorded for this order." : "Your waybill will appear when the shop records the shipment."}</p>}
      </div>
    </section>
    <h3>Order items</h3>
    <ul className="order-items">{order.items.map((item, index) =>
      <li key={index}>
        {item.image ? <ArtworkImage src={item.image} alt="" loading="lazy" className="order-thumb" /> : <FrameIcon className="order-thumb p-3" />}
        <div><strong>{item.name}</strong><p>{[item.variant, `Qty ${item.qty}`].filter(Boolean).join(" · ")}</p></div>
        <span>{formatMoney(item.price * item.qty)}</span>
      </li>
    )}</ul>
    <p className="order-total"><span>Order total</span><strong>{formatMoney(order.total)}</strong></p>
  </article>
}

export default function MyOrdersPage() {
  const { member, loading } = useCustomerAuth()
  const { cartCount } = useStore()
  const { orderId } = useParams()
  const { pathname } = useLocation()
  const tracking = pathname.startsWith("/track")
  const heading = tracking ? "Track your order" : "My Orders"

  return <>
    <AnnouncementBar />
    <SiteNav cartCount={cartCount} bumped={false} onOpenCart={() => {}} />
    <main className="orders-page">
      <Link to={orderId ? "/my-orders" : "/"} className="order-back">← {orderId ? "My Orders" : "Back to shop"}</Link>
      <header className="orders-heading">
        <div><h1>{heading}</h1><p>{tracking ? orderId ? "Order details and courier updates." : "Choose a website order to see its delivery status." : "Your prints, purchase details and delivery updates."}</p></div>

      </header>
      {loading ? <p className="order-card" role="status">Checking your account…</p> : !member ? <section className="order-card">
        <h2>Sign in to view your orders</h2><p>Use the account you placed your order with.</p>
        <Link className="order-button" to={`/account?returnTo=${encodeURIComponent(pathname)}`}>Sign in →</Link>
      </section> : orderId ? <OrderDetail key={member.id + orderId} id={orderId} /> : <>{tracking && <OrderLookup />}<OrderHistory key={member.id} /></>}
      <aside className="order-support"><div><h2>Ordered through chat?</h2><p>Share your order reference in your original WhatsApp or Instagram conversation.</p></div><Link className="order-link" to="/contact">Contact the shop ↗</Link></aside>
    </main>
    <Footer />
  </>
}
