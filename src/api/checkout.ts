export type CheckoutCustomer = {
  name: string
  phone: string
  email?: string
  address: string
  city: string
  pincode: string
  isCollegeStudent?: boolean
  collegeName?: string
  rollNumber?: string
}
export type CheckoutErrors = Partial<Record<"name" | "phone" | "email" | "address" | "city" | "pincode" | "collegeName", string>>

export function validateCheckoutCustomer(c: CheckoutCustomer): CheckoutErrors {
  const errors: CheckoutErrors = {}
  if (!c.name.trim() || c.name.length > 100) errors.name = "Name is required (up to 100 characters)"
  if (!/^[6-9]\d{9}$/.test(c.phone)) errors.phone = "Enter a 10-digit mobile number"
  if (c.isCollegeStudent) {
    if (!c.collegeName?.trim() || c.collegeName.length > 100) errors.collegeName = "College name is required (up to 100 characters)"
  } else {
    if (!c.city.trim()) errors.city = "City is required"
    if (!/^[1-9]\d{5}$/.test(c.pincode)) errors.pincode = "Enter a valid 6-digit pincode"
    if (c.address.trim().length < 8 || c.address.length > 500) errors.address = "Enter your full delivery address"
    if (c.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim())) errors.email = "Enter a valid email or leave it blank"
  }
  return errors
}

/** Preserve student delivery information in the backend's existing address field. */
export function formatShippingAddress(c: CheckoutCustomer): string {
  if (c.isCollegeStudent) return [
    c.name.trim(),
    "College student",
    "College: " + c.collegeName?.trim(),
    ...(c.rollNumber?.trim() ? ["Roll number: " + c.rollNumber.trim()] : []),
  ].join("\n")
  const address = c.address.trim(), pin = c.pincode.trim()
  const line = [c.name.trim(), address, c.city.trim()].filter(Boolean).join(", ")
  return pin && !address.includes(pin) ? `${line} - ${pin}` : line
}
