import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
const dir = await mkdtemp(join(tmpdir(), 'cod-api-'))
after(() => rm(dir, { recursive: true, force: true }))
const transpile = (source: string) => ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
let source = await readFile(new URL('../src/api/payments.ts', import.meta.url), 'utf8')
source = source.replace('import { getBackendClient } from "./backendClient"', 'const getBackendClient = () => globalThis.__codClient')
  .replace('import { ensureCheckoutSession } from "./auth"', 'const ensureCheckoutSession = async () => { if (!globalThis.__codSignedIn) throw new Error("Sign in") }')
  .replace('import { API_CONFIG } from "./config"', 'const API_CONFIG = { paymentMode: "off" }')
  .replace('from "./checkout"', 'from "./checkout.mjs"')
await writeFile(join(dir, 'payments.mjs'), transpile(source))
await writeFile(join(dir, 'checkout.mjs'), transpile(await readFile(new URL('../src/api/checkout.ts', import.meta.url), 'utf8')))
const { createCashOnDeliveryOrder } = await import(pathToFileURL(join(dir, 'payments.mjs')).href)
const globals = globalThis as any
const calls: { path: string; options: RequestInit }[] = []
let success = true
globals.__codSignedIn = true
globals.__codClient = { request: async (path: string, options: RequestInit) => {
  calls.push({ path, options })
  return path === '/api/order' ? { success, data: success ? { orderId: 'order-123', totalAmount: 499 } : null, message: 'Order rejected' } : { success: true }
} }
after(() => { delete globals.__codClient; delete globals.__codSignedIn })
const req = { ref: 'test', amount: 1, items: [{ productId: 'product', variantId: 'variant', size: 'A4', qty: 2 }], customer: { name: 'Buyer', phone: '9876543210', address: '', city: '', pincode: '', isCollegeStudent: true, collegeName: 'College' } }
test('COD synchronizes cart, submits unpaid order without Razorpay and uses server total', async () => {
  assert.deepEqual(await createCashOnDeliveryOrder(req), { orderId: 'order-123', total: 499 })
  assert.deepEqual(calls.map(c => [c.path, c.options.method]), [['/api/cart', 'DELETE'], ['/api/cart', 'POST'], ['/api/order', 'POST']])
  const body = JSON.parse(calls.at(-1)!.options.body as string)
  assert.equal(body.paymentMethod, 'COD')
  assert.equal(body.collegeName, 'College')
  assert.match(body.shippingAddress, /College student/)
  assert.equal(body.amount, undefined)
})
test('COD rejects invalid details, signed-out checkout, and server failure', async () => {
  calls.length = 0
  await assert.rejects(createCashOnDeliveryOrder({ ...req, customer: { ...req.customer, collegeName: '' } }), /College/)
  assert.equal(calls.length, 0)
  globals.__codSignedIn = false
  await assert.rejects(createCashOnDeliveryOrder(req), /Sign in/)
  assert.equal(calls.length, 0)
  globals.__codSignedIn = true; success = false
  await assert.rejects(createCashOnDeliveryOrder(req), /Order rejected/)
})
