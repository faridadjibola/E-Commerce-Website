# Tochiwears

Tochiwears is a Nigerian fashion accessories storefront built with Next.js, React, TypeScript, and Tailwind CSS. Customers can browse collections, manage a cart, place orders, create accounts, and track their purchases. The project also includes an admin area for managing products and orders.

## Features

- Responsive storefront with home, shop, category, and product pages
- Jewelry, watches, belts, and glasses collections
- Cart and checkout experience with Nigerian naira pricing
- Credentials-based authentication with NextAuth.js
- Customer accounts, order history, and order tracking
- Admin product and order management pages
- API routes for products, carts, orders, authentication, uploads, and payments
- Payment flow placeholders for Paystack, Moniepoint, card, and bank transfer
- OpenAPI reference in [`openapi.yaml`](openapi.yaml)

## Getting Started

### Requirements

- Node.js 18 or newer
- npm

### Installation

```bash
git clone https://github.com/faridadjibola/E-Commerce-Website.git
cd E-Commerce-Website
npm install
```

Create a `.env.local` file for local configuration when needed:

```env
NEXTAUTH_SECRET=replace-with-a-random-secret
NEXTAUTH_URL=http://localhost:3000
ADMIN_EMAIL=admin@tochiwears.ng
NEXT_PUBLIC_API_BASE=https://tochiwears-backend.onrender.com
```

For production, configure these variables in the deployment platform (not in `.env.local`):

```env
NEXTAUTH_SECRET=<long-random-secret-used-only-in-production>
NEXTAUTH_URL=https://tochiwears.com
NEXT_PUBLIC_API_BASE=https://tochiwears-backend.onrender.com
```

Use a stable secret across deployments. Changing it invalidates existing NextAuth JWT sessions.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run Next.js lint checks |
| `npm run check:images` | Validate local photos for the 24 catalog additions |
| `npm run seed:products` | Generate the legacy local seed fixture (not used by the storefront) |

### Product catalog and images

The storefront reads published products from the backend `GET /api/products` endpoint; the local seed fixture is not used by storefront pages or search. To remove an item that is already stored in the backend, delete or unpublish it through the backend admin rather than deleting local files. The legacy `npm run seed:products` script only generates a local fixture and does not change the live catalog.

See [`public/products/README.md`](public/products/README.md) for all expected photo paths and validation limits. The existing product list still contains legacy Unsplash images, so `images.unsplash.com` remains configured in `next.config.js`; the 24 new seed records use local paths only.

Admin product images use the backend's signed Cloudinary upload flow. Configure the Cloudinary credentials on the backend; the frontend uses `NEXT_PUBLIC_API_BASE` and the admin's bearer token to request a signed upload, upload the image directly, and attach its `publicId` to the product. The image editor accepts JPG, PNG, and WebP files up to 5 MB.

## Project Structure

```text
components/  Shared UI components
lib/         Client helpers and product, user, and order logic
pages/       Storefront pages and API routes
public/      Static assets
styles/      Global CSS
types/       Shared TypeScript types
```

## Development Notes

Several data and payment integrations are intentionally implemented as local/demo flows. Before deploying to production, connect the API routes to a persistent database, configure real payment-provider credentials, validate webhook signatures, and set secure authentication secrets.

## License

This project is private and intended for the Tochiwears storefront.
