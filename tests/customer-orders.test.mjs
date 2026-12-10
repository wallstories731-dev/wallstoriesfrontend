import { after, afterEach, test } from "node:test"
import assert from "node:assert/strict"
import { JSDOM } from "jsdom"

const dom = new JSDOM("<html><body></body></html>", { url: "https://shop.example/" })
for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "Event", "MutationObserver", "localStorage", "sessionStorage"]) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true })
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true
window.scrollTo = () => {}
HTMLElement.prototype.scrollIntoView = () => {}
const React = await import("react")
const { render, cleanup, screen, fireEvent, waitFor } = await import("@testing-library/react")
const { TestApp, router, getBackendClient } = await import("../.ui-tests/ui-entry.js")
const client = getBackendClient()
const ok = data => ({ success: true, status: 200, data, message: "" })
const order = { orderId: "43ad39f0-1091-4199-a5d0-7ebc318ed287", orderedAt: "2026-12-04", status: "SHIPPED", shippingProvider: "DELHIVERY", trackingNumber: "123456789", totalAmount: 700 }
async function mount(path) {
  await React.act(async () => { await router.navigate(path) })
  render(React.createElement(TestApp))
}
afterEach(cleanup)
after(() => dom.window.close())

test("guest sign-in preserves the selected order and chat help stays available", async t => {
  t.mock.method(client, "getUser", () => null)
  t.mock.method(client, "request", async path => {
    assert.ok(!path.startsWith("/api/order"))
    return ok([])
  })
  await mount("/track/" + order.orderId)
  assert.equal((await screen.findByRole("link", { name: /^Sign in →$/ })).getAttribute("href"), "/account?returnTo=" + encodeURIComponent("/track/" + order.orderId))
  assert.ok(screen.getByRole("link", { name: /Contact the shop/ }))
})

test("split orders appear once and tracking loads the complete owned order", async t => {
  t.mock.method(client, "getUser", () => ({ sub: "customer", email: "buyer@example.test" }))
  const item = { productName: "Art print", variantLabel: "A4", quantity: 1, price: 29 }
  const newer = { ...order, orderItems: Array(20).fill(item) }
  const older = { ...order, orderId: "e2013e41-7816-46c2-b987-e2b13c85dae6", status: "PENDING" }
  t.mock.method(client, "request", async path => {
    if (path === "/api/order?limit=20&offset=0") return ok([newer])
    if (path === "/api/order?limit=20&offset=20") return ok([{ ...order, orderItems: [item] }, older])
    if (path === "/api/order?orderID=" + order.orderId) return ok({ ...newer, orderItems: [item, { ...item, productName: "Final print" }] })
    return ok([])
  })
  await mount("/my-orders")
  const more = await screen.findByRole("button", { name: "Load older orders" })
  await React.act(async () => { fireEvent.click(more) })
  assert.equal(screen.getAllByRole("heading", { name: "Order #43AD39F0" }).length, 1)
  assert.ok(screen.getByText("Order #E2013E41"))
  await React.act(async () => { fireEvent.click(screen.getByRole("link", { name: "Track order #43AD39F0" })) })
  assert.ok(await screen.findByText("Final print"))
  const link = screen.getByRole("link", { name: /Track with Delhivery/ })
  assert.equal(new URL(link.href).searchParams.get("waybill"), order.trackingNumber)
})

test("retries a failed request and shows a useful empty state", async t => {
  let calls = 0
  t.mock.method(client, "getUser", () => ({ sub: "customer", email: "buyer@example.test" }))
  t.mock.method(client, "request", async path => {
    if (path.startsWith("/api/order?") && calls++ === 0) throw new Error("offline")
    return ok([])
  })
  await mount("/my-orders")
  const retry = await screen.findByRole("button", { name: "Try again" })
  await React.act(async () => { fireEvent.click(retry) })
  await waitFor(() => assert.ok(screen.getByText("No orders yet")))
})
