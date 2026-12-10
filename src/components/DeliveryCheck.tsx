import { useEffect, useId, useState } from "react"
import { quoteShipping } from "../api/shipping"
import { formatMoney } from "../data/shop"

export default function DeliveryCheck({ quantity, subtotal }: { quantity: number; subtotal: number }) {
  const inputId = useId()
  const [pin, setPin] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [message, setMessage] = useState("")
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    setFailed(false)
    if (pin.length !== 6) { setMessage(""); return }
    setMessage("Checking delivery…")
    quoteShipping(pin, quantity, subtotal).then(quote => {
      if (!active) return
      if (!quote.serviceable) { setMessage("Delivery is unavailable for this pincode."); return }
      const fee = quote.fee === 0 ? "Free shipping" : "Estimated shipping " + formatMoney(quote.fee)
      setMessage(fee + (quote.estimatedDays > 0 ? " · Estimated transit " + quote.estimatedDays + " days." : "."))
    }).catch(() => {
      if (active) { setFailed(true); setMessage("Delivery estimate is currently unavailable.") }
    })
    return () => { active = false }
  }, [pin, quantity, subtotal, attempt])

  return <section className="delivery-check">
    <label htmlFor={inputId}>Check delivery</label>
    <input id={inputId} inputMode="numeric" autoComplete="postal-code" placeholder="6-digit pincode" maxLength={6}
      value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} />
    <p role="status">{message}</p>
    {failed && <button type="button" className="order-link" onClick={() => setAttempt(n => n + 1)}>Retry estimate</button>}
  </section>
}
