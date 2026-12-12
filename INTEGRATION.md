# Tochiwears Frontend Integration Guide

This document provides a concise contract for backend engineers integrating with the Tochiwears frontend.

Base URL
- Frontend expects backend endpoints under the same origin (relative paths) or set `NEXT_PUBLIC_API_BASE` to the API root.

Auth
- Registration: POST `/api/auth/register` with `{ name, email, password }` -> returns user.
- Sign-in: frontend uses `next-auth` credentials provider (client side `signIn('credentials', { email, password })`). Backend should support authentication or the team can switch NextAuth to a DB adapter.

Products
- GET `/api/products` -> list of products
- GET `/api/products/{slug}` -> single product

Cart
- GET `/api/cart` -> returns cart items for session/user
- POST `/api/cart` -> `{ productId, quantity }` adds item
- DELETE `/api/cart?productId=...` -> removes item

Orders
- POST `/orders` -> creates an order from the authenticated user's cart and delivery details, and returns its `id`, `status`, and backend-calculated total.
- GET `/orders/{id}` -> order details and authoritative payment/order status.

Admin delivery fees
- GET `/admin/delivery-fees` -> returns `data.states` with each state's `feeKobo` and `data.zones` with delivery-zone IDs.
- PUT `/admin/delivery-fees/{state}` with `{ feeKobo }` -> updates one state's fee; the backend regroups zones.
- PATCH `/admin/delivery-zones/{id}` with `{ feeKobo }` -> updates the fee for a whole zone.
- The admin screen accepts fees in naira and converts to kobo before saving.
- PATCH `/admin/orders/{id}/delivery-address` with the delivery address, city, state, and optional postal code -> updates the saved destination without changing the order's recorded delivery fee or total.

- Payment: POST `/orders/{id}/pay` with `{ callbackUrl }` -> returns `{ reference, authorization_url }`. The frontend redirects to Paystack and supplies `/checkout/complete?orderId={id}` as the return URL.
- Completion: `/checkout/complete` loads the authenticated order and displays its backend-reported status. A return from Paystack alone is not treated as payment confirmation; the order status must be updated by backend verification/webhook.

Notes:
- Amounts: agreed convention is to use the smallest currency unit (kobo) for NGN when required by providers; document per-provider.
- The frontend will open `authorization_url` in the same tab for redirect flows. For bank transfers, the frontend will display bank details and poll order/payment status.

Security & Data
- Use cookies or JWT for authenticated endpoints. Frontend currently uses `next-auth` JWT session strategy.
- Return consistent error shapes: `{ error: 'message' }` and proper HTTP status codes.

Helpful examples
- Initialize Paystack (server-side): call Paystack initialize endpoint with `amount` (in kobo if using NGN), `email`, return `authorization_url` to frontend.

Example cURL (register):

```bash
curl -X POST https://api.tochiwears.ng/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada","email":"ada@example.com","password":"secret"}'
```

OpenAPI
- Full contract available at `openapi.yaml` in the repo root. Use it to generate client SDKs or server stubs.

Contact
- If you have questions about payloads or want a sample seed DB, ping the frontend owner.

Newsletter
- Configure `NEWSLETTER_WEBHOOK_URL` with a trusted server-side endpoint that accepts `POST` JSON `{ email, source }` and returns a 2xx response after recording the subscription.
- Optionally configure `NEWSLETTER_WEBHOOK_API_KEY`; it is sent as a Bearer token and is never exposed to the browser.

Product image admin API
- The edit page uses the backend's signed direct-to-Cloudinary flow. `POST /admin/uploads/sign` accepts `{ productId }` and returns `{ uploadUrl, fields, expiresAt, maxFileBytes }`. The browser posts those signed fields and the selected file directly to `uploadUrl`, then sends the returned Cloudinary `public_id` to `POST /admin/products/{id}/images` as `{ publicId }`.
- The existing product image API supports `JPG`, `PNG`, `WebP`, and `AVIF` up to 10 MB. The admin uploader intentionally accepts JPG, PNG, and WebP up to 5 MB.
- The attached image response follows `ProductImage`: `id`, `url`, optional `alt`, `position`, and optional `colour`. `DELETE /admin/images/{imageId}` removes the image from the product and Cloudinary.
- Configure Cloudinary credentials on the backend, not the frontend. The frontend needs the existing `NEXT_PUBLIC_API_BASE` and an authenticated admin bearer token.
