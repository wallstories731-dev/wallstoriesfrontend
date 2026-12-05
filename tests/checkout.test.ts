import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatShippingAddress, validateCheckoutCustomer } from '../src/api/checkout.ts'
const student = { name: 'Student', phone: '9876543210', address: '', city: '', pincode: '', isCollegeStudent: true, collegeName: 'Example College' }
test('student checkout requires name, phone and college but not roll number or postal address', () => {
  assert.deepEqual(validateCheckoutCustomer(student), {})
  assert.ok(validateCheckoutCustomer({ ...student, name: ' ' }).name)
  assert.ok(validateCheckoutCustomer({ ...student, phone: '' }).phone)
  assert.ok(validateCheckoutCustomer({ ...student, collegeName: ' ' }).collegeName)
  assert.deepEqual(validateCheckoutCustomer({ ...student, rollNumber: 'CS-42' }), {})
  assert.equal(formatShippingAddress(student), 'Student\nCollege student\nCollege: Example College')
  assert.match(formatShippingAddress({ ...student, rollNumber: 'CS-42' }), /Roll number: CS-42/)
})
test('regular checkout still requires a complete postal address', () => {
  const regular = { ...student, isCollegeStudent: false }
  const errors = validateCheckoutCustomer(regular)
  assert.ok(errors.address)
  assert.ok(errors.city)
  assert.ok(errors.pincode)
  assert.deepEqual(validateCheckoutCustomer({ ...regular, address: '12 Main Street', city: 'Chennai', pincode: '600001' }), {})
  assert.equal(formatShippingAddress({ ...regular, address: '12 Main Street', city: 'Chennai', pincode: '600001' }), 'Student, 12 Main Street, Chennai - 600001')
})
