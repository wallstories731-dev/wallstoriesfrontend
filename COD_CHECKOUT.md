# Cash on delivery checkout

The storefront submits signed-in COD orders to the existing Java backend using `POST /api/order`, after synchronizing the server cart. This flow does not depend on Razorpay being enabled. Success is displayed only after the server returns an `orderId` and numeric `totalAmount`; failures preserve the browser selection.

## Required backend contract

The Java backend source is not included in this repository. Verify the following contract before deploying:

- `POST /api/order` accepts `shippingAddress`, `phone`, `customerName`, `paymentMethod: "COD"`, `isCollegeStudent`, and optional `collegeName` / `rollNumber`.
- The endpoint prices the authenticated user's cart on the server, persists an unpaid COD order, and returns `{ success: true, data: { orderId, totalAmount } }`.
- Student orders require name, phone, and college name only. Roll number is optional. Student delivery must not require a postal address or pincode; arrange college delivery with the customer and calculate any delivery charges server-side.
- Student details are also included in the existing free-text shipping address so admins can read them when the backend does not expose dedicated student fields.
- `GET /api/admin?type=order` returns COD orders with `paymentMethod: "COD"` (or `"CASH_ON_DELIVERY"`). It must preserve this method as fulfillment status changes, rather than inferring payment from confirmation/shipping.
- Status updates support `PENDING` → `CONFIRMED` → `SHIPPED` → `DELIVERED`. These do not mean payment has been collected. Enforce permitted transitions and payment collection rules on the server.

Do not treat browser validation as a security boundary. The backend must validate required fields, permissions, stock, prices and delivery availability, and should enforce rate limits and duplicate-submission protection.

## Manual checks against a running backend

1. Place a regular COD order with a valid postal address and verify the returned total, customer order history, and admin order details.
2. Select **I am a college student**. Submit name, mobile and college name without a roll number; verify the admin sees the student and college details.
3. Repeat with a roll number. Verify missing name, mobile or college is rejected by both client and server.
4. Confirm and ship the COD order in admin; verify it remains COD, not Razorpay/paid.
5. Reject a request or disconnect the backend; verify no success receipt appears and the selection remains available.
