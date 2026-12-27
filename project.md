# Mart POS - Project Guide

A mini-market point-of-sale system for managing products, stock, sales, purchases, and basic reports.

It is a two-part project in one repository:

- `backend/` - Node.js + Express + MongoDB REST API
- `frontend/` - React + Vite single-page application

---

## 1. Tech Stack

### Backend
- Node.js (CommonJS)
- Express 5
- MongoDB with Mongoose
- JSON Web Token (`jsonwebtoken`) authentication
- `bcryptjs` password hashing
- `multer` for product image uploads
- `dotenv` for environment variables
- `cors` for cross-origin requests
- `nodemon` for development

### Frontend
- React 19
- Vite 8
- React Router 7
- Axios
- Tailwind CSS 4 + DaisyUI 5
- ESLint

---

## 2. How to Run Locally

### Requirements
- Node.js and npm
- MongoDB running locally (default URI is `mongodb://localhost:27017/pos-system`)

### Backend
```bash
cd backend
npm install
npm run dev
# runs nodemon index.js
# default URL: http://localhost:3000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# Vite dev server
```

Other frontend commands:
```bash
npm run build   # production build into frontend/dist
npm run lint    # ESLint
npm run preview # preview production build
```

### Environment Variables

`backend/.env`
```env
PORT=3000
MONGODB_URI=mongodb://localhost:27017/pos-system
JWT_SECRET=jwt_secret
JWT_EXPIRES_IN=7d
```

`frontend/.env`
```env
VITE_API_URL=http://localhost:3000/api/
```

Note: `.env` files are gitignored. Set these variables in the hosting dashboard for deployments.

---

## 3. Architecture Overview

```
React SPA (frontend)
      |
      | HTTP + Bearer token (axios)
      v
Express API (backend/index.js)
      |
      +-- /api/auth        -> authController
      +-- /api/users       -> userController
      +-- /api/categories  -> categoryController
      +-- /api/products    -> productController
      +-- /api/customers   -> customerController
      +-- /api/suppliers   -> supplierController
      +-- /api/counters    -> counterController
      +-- /api/sales       -> saleController
      +-- /api/purchases   -> purchaseController
      +-- /api/uploads     -> uploadController (multer)
      +-- /api/reports     -> reportController
      |
      v
MongoDB (Mongoose models)
```

Static uploaded images are served from:
`http://localhost:3000/public/uploads/<filename>`

---

## 4. Backend Details

### Entry Point: `backend/index.js`
- Loads environment variables with `dotenv`.
- Enables CORS for all origins.
- Parses JSON bodies with `express.json()`.
- Registers all route modules under `/api/...`.
- Serves `backend/public` statically at `/public`.
- Connects to MongoDB using `MONGODB_URI`.
- Starts listening on `PORT` (default `3000`).

### Middleware

`backend/middleware/auth.js`
- `protect`: reads `Authorization: Bearer <token>`, verifies JWT, loads the user, and attaches `req.user`. Returns `401` when missing/invalid.
- `requireAdmin`: returns `403` unless `req.user.role === 'admin'`.

`backend/middleware/upload.js`
- Multer disk storage writing to `backend/public/uploads`.
- Unique filename: `<timestamp>-<random><extension>`.
- Accepts only `image/*` MIME types.
- Maximum file size: 2 MB.

### Data Models (`backend/model/`)

| Model | Key fields | Notes |
|---|---|---|
| `User` | `username`, `email` (unique), `password`, `role` (`admin` \| `cashier`, default `cashier`) | Password is bcrypt-hashed in a pre-save hook. `correctPassword()` compares plain text with hash. |
| `Category` | `name` (unique), `note` | Timestamps enabled. |
| `Product` | `name`, `category` (ref Category), `code` (unique), `imageUrl`, `costPrice`, `salePrice`, `currentStock`, `note` | Stock cannot be negative. |
| `Customer` | `name`, `phone`, `address`, `note` | Walk-in customers are represented as `null` on a sale. |
| `Supplier` | `businessName`, `name`, `phone`, `address`, `note` | |
| `Sale` | `user`, `customer`, `invoiceNumber` (unique), `items[]`, `totalCost`, `paidAmount`, `dueAmount`, `changeAmount`, `paymentStatus` (`paid` \| `partial` \| `unpaid`) | Each item embeds `product`, `quantity`, `unitPrice`, `totalPrice`. |
| `Purchase` | `user`, `supplier`, `invoiceNumber` (unique), `purchaseDate`, `items[]`, `totalCost`, `paidAmount`, `dueAmount`, `changeAmount`, `paymentStatus` | Each item embeds `product`, `quantity`, `unitPrice`, `totalPrice`. |
| `Counter` | `_id` (counter name), `sequence_value` | Used for atomic invoice sequence numbers (`invoice`, `purchase`). |

### Authentication Flow

1. `POST /api/auth/signup` creates a **cashier** account (role is always forced to `cashier`), hashes the password, and returns a JWT plus safe user data.
2. `POST /api/auth/signin` checks email/password and returns a JWT plus user data.
3. `GET /api/auth/me` (protected) returns the current user from the token.
4. `GET /api/auth/signout` only returns a message; JWT invalidation happens on the client by deleting the token.

Token payload: `{ id: userId }`. Expiry comes from `JWT_EXPIRES_IN`.

### API Endpoints

#### Auth - `/api/auth`
| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/signup` | Public | Create cashier + token |
| POST | `/signin` | Public | Sign in + token |
| GET | `/me` | Signed in | Current user |
| GET | `/signout` | Public | Sign-out message |

#### Users - `/api/users`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Public (no middleware currently) | List all users |
| GET | `/:id` | Public (no middleware currently) | Get one user |
| PUT | `/:id` | Public (no middleware currently) | Update user |

#### Categories - `/api/categories`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Signed in | List categories (sorted by name) |
| GET | `/:id` | Admin | Get one category |
| POST | `/` | Admin | Create category |
| PUT | `/:id` | Admin | Update category |
| DELETE | `/:id` | Admin | Delete category (blocked if products use it) |

#### Products - `/api/products`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Signed in | List products; query `search` (name regex) and `category` |
| POST | `/` | Admin | Create product |
| PUT | `/:id` | Admin | Update product |
| DELETE | `/:id` | Admin | Delete product |

#### Customers - `/api/customers`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Signed in | List customers |
| GET | `/:id` | Signed in | Get one customer |
| POST | `/` | Signed in | Create customer |
| PUT | `/:id` | Signed in | Update customer |
| DELETE | `/:id` | Signed in | Delete customer |

#### Suppliers - `/api/suppliers`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Public (no middleware currently) | List suppliers |
| POST | `/` | Public (no middleware currently) | Create supplier |
| PUT | `/:id` | Public (no middleware currently) | Update supplier |
| DELETE | `/:id` | Public (no middleware currently) | Delete supplier |

#### Counters - `/api/counters`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Admin | List counter values |

#### Sales - `/api/sales`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Signed in | Admin sees all sales; cashier sees only own sales |
| POST | `/` | Signed in | Create a sale |
| GET | `/:id` | Signed in | Admin can view any; cashier only own |

#### Purchases - `/api/purchases`
| Method | Path | Access | Description |
|---|---|---|---|
| GET | `/` | Signed in | List all purchases |
| POST | `/` | Signed in | Create a purchase |
| GET | `/:id` | Signed in | Get one purchase |

#### Uploads - `/api/uploads`
| Method | Path | Access | Description |
|---|---|---|---|
| POST | `/` | Admin | Upload one image (multipart field name `image`) |

#### Reports - `/api/reports`
All report routes require signed-in admin.

| Method | Path | Query | Description |
|---|---|---|---|
| GET | `/sales` | `from`, `to` | Totals + daily breakdown for a date range |
| GET | `/stock` | `threshold` (default 10), `lowOnly` (`true`) | Stock count/value and low-stock list |
| GET | `/dashboard` | none | Today's revenue/sales, product count, low-stock count, total due |

### Core Business Rules

#### Creating a Sale (`POST /api/sales`)
- Body: `{ customer?, paidAmount, items: [{ product, quantity }] }`.
- Every product must exist and have enough `currentStock`.
- Unit price comes from the current `product.salePrice` (never from the client).
- Stock is reduced by each sold quantity.
- Payment logic:
  - `paid >= total`: status `paid`, `changeAmount = paid - total`, `dueAmount = 0`.
  - `paid < total`: a customer is required; status is `partial` if `paid > 0` else `unpaid`; `dueAmount = total - paid`.
- Invoice number generated from counter `invoice`: `INV-00001`, `INV-00002`, ...

#### Creating a Purchase (`POST /api/purchases`)
- Body: `{ supplier, paidAmount, items: [{ product, quantity }], purchaseDate? }`.
- Supplier is required and must exist.
- Unit price comes from the current `product.costPrice`.
- Stock is increased by each purchased quantity.
- Payment logic is the same paid/partial/unpaid calculation as sales (no customer requirement).
- Invoice number generated from counter `purchase`: `PUR-00001`, ...

#### Image Upload Flow
1. Admin sends `multipart/form-data` to `POST /api/uploads` with field `image`.
2. Multer validates image type and 2 MB limit, saves the file under `backend/public/uploads/`.
3. `uploadController.js` returns `{ data: { imageUrl } }` where `imageUrl` is an absolute URL ending in `/public/uploads/<filename>`.
4. The frontend stores that URL in `Product.imageUrl`; MongoDB stores only the URL string, not the file.
5. The file is served statically by Express at `/public`.

---

## 5. Frontend Details

### Entry and Routing (`frontend/src/App.jsx`)

| Path | Page | Access |
|---|---|---|
| `/signin` | `SignIn` | Public (redirects to `/` if already signed in) |
| `/signup` | `SignUp` | Public |
| `/` | `Dashboard` | Signed in |
| `/categories` | `CategoriesIndex` | Signed in (admin sees write buttons) |
| `/products` | `ProductIndex` | Signed in (admin sees write buttons) |
| `/sales` | `SaleIndex` | Signed in |
| `/sales/new` | `SaleCreate` | Signed in |
| `/sales/:saleId` | `SaleDetails` | Signed in |
| `*` | Redirect to `/` | |

Protected routes are wrapped by `ProtectedRoute` and rendered inside `AdminLayout` (sidebar + navbar).

### Auth State (`frontend/src/context/AuthContext.jsx`)
- Stores `user` and `loading` in React state.
- On startup, reads token from `localStorage` and calls `GET /auth/me` to restore the user.
- `signin(email, password)` and `signup(username, email, password)` store the token and update `user`.
- `signout()` deletes the token and clears `user`.
- `useAuth()` hook exposes `{ user, loading, signin, signup, signout }`.

### API Client (`frontend/src/api/axios.js`)
- Axios instance with `baseURL = import.meta.env.VITE_API_URL`.
- Request interceptor attaches `Authorization: Bearer <token>` from `localStorage`.

### Layout Components
- `components/Layout/AdminLayout.jsx`: DaisyUI drawer layout with sidebar, navbar, and page outlet.
- `components/Layout/Navbar.jsx`: top bar with menu button and user/sign-out controls.
- `components/Layout/Sidebar.jsx`: navigation links. Admin-only links added when `user.role === 'admin'`: Suppliers, Purchases, Reports, Users. Cashiers see Dashboard, Categories, Products, Sales.

### Shared Components
- `ProtectedRoute.jsx`: waits for auth loading, redirects unauthenticated users to `/signin`, and optionally checks role.
- `ConfirmModal.jsx`, `ErrorModal.jsx`, `SuccessModal.jsx`: modal dialogs.
- `ProductImage.jsx`: renders product image with fallback.

### Utilities
- `utils/format.js`: `formatMoney` (`$0.00`), `formatDate`, `formatDateTime`, `resolveImageUrl`.
- `utils/errors.js`: `getErrorMessage` extracts backend messages and handles common HTTP/network errors.

### Frontend Pages

- **SignIn / SignUp**: auth forms. SignIn includes a classroom hint showing default accounts (admin@mart.com / admin123 and cashier@mart.com / cashier123).
- **Dashboard**:
  - Admin loads `/reports/dashboard` and the last 7 days from `/reports/sales`.
  - Cashier builds stats client-side from `/sales` and `/products`.
  - Shows today's revenue, today's sale count, product count, low-stock count, a 7-day revenue bar chart, stock health ring, and total due.
- **CategoriesIndex**: lists categories; admin can create, edit, and delete (with confirmation).
- **ProductIndex**: lists products with search and category filter; admin can create, edit, delete, and upload an image. Shows cost, sale price, stock, low-stock badge.
- **SaleIndex**: lists sales with client-side search and filters (payment status, from date, to date). Table shows invoice, date, customer, cashier, items, total, paid, due, status. Links to sale details.
- **SaleCreate**: product browser with search/category filter, cart with quantity controls (capped to available stock), optional customer selector, paid amount field (auto-filled unless edited), totals/due/change preview, and `POST /sales`.
- **SaleDetails**: printable invoice view with invoice number, status badge, customer/cashier info, item table, totals, and print button.

---

## 6. Repository Structure

```
.
+-- .gitignore
+-- project.md
+-- image-upload-diagram-prompt.md
+-- backend/
|   +-- index.js                 # Express app entry
|   +-- package.json
|   +-- seed.js                  # seed helper (not wired to a script)
|   +-- .env                     # gitignored
|   +-- controller/              # route handlers
|   +-- middleware/              # auth.js, upload.js
|   +-- model/                   # Mongoose schemas
|   +-- routes/                  # Express routers
|   +-- public/uploads/          # uploaded images (gitignored)
+-- frontend/
    +-- index.html
    +-- package.json
    +-- vite.config.js
    +-- .env                     # gitignored
    +-- public/
    +-- src/
        +-- main.jsx
        +-- App.jsx
        +-- App.css
        +-- api/axios.js
        +-- assets/
        +-- components/
        +-- context/AuthContext.jsx
        +-- pages/
        |   +-- auth/SignIn.jsx, SignUp.jsx
        |   +-- dashboard/Dashboard.jsx
        |   +-- categories/CategoriesIndex.jsx
        |   +-- products/ProductIndex.jsx
        |   +-- sales/SaleIndex.jsx, SaleCreate.jsx, SaleDetails.jsx
        +-- utils/errors.js, format.js
```

---

## 7. Known Gaps and Bugs

These are current issues in the codebase to be aware of:

1. **Frontend/backend HTTP method mismatch**
   - Frontend `CategoriesIndex.jsx` calls `PATCH /categories/:id`, but the backend defines `PUT /categories/:id`.
   - Frontend `ProductIndex.jsx` calls `PATCH /products/:id`, but the backend defines `PUT /products/:id`.
   - Editing categories/products will 404 until one side is changed.

2. **Missing imports causing 500 errors**
   - `backend/controller/categoryController.js` uses `Product` in `deleteCategory` but never requires it.
   - `backend/controller/purchaseController.js` calls `getNextSequence` in `createPurchase` but never requires it from `counterController`.

3. **Unprotected routes**
   - `supplierRoute.js` and `userRoute.js` have no `protect` / `requireAdmin`.
   - `GET /api/users` returns all user documents including password hashes.

4. **Frontend pages missing for backend modules**
   - Sidebar links to `/suppliers`, `/purchases`, `/reports`, `/users` are rendered for admins, but `App.jsx` defines no routes or pages for them.
   - There is also no frontend page for managing customers, though `/api/customers` exists and `SaleCreate` can select customers.

5. **Seed inconsistencies**
   - `backend/seed.js` connects to `mongodb://127.0.0.1:27017/testdb` and exports `seedUsers` but has no runnable script.
   - Seed users use `admin@example.com` / `123456`, while the SignIn page hint mentions `admin@mart.com` / `admin123`.
   - There is no API path to create an `admin`; signup always creates `cashier`, so an admin must be inserted directly into MongoDB (with a bcrypt-hashed password or through the User model).

6. **Uploads persistence**
   - Images are stored on local disk (`backend/public/uploads`), which is usually ephemeral on cloud hosts. Use a persistent volume or external storage for production.

7. **Deployment adjustments needed**
   - CORS is currently open to all origins; restrict it to the frontend URL.
   - Add `app.set('trust proxy', 1)` when deployed behind an HTTPS proxy so uploaded image URLs use `https`.
   - The backend has no `start` script; use `node index.js` as the host start command.
   - Frontend needs an SPA fallback rewrite to `index.html` for client-side routes.
   - `resolveImageUrl` in `frontend/src/utils/format.js` strips `/api/v1`, but the configured API URL ends with `/api/`; absolute upload URLs still work.

8. **Minor controller issues**
   - `customerController.js` `getCustomer` sends a 404 response and then continues to send a 200 response when the customer is not found.
   - `productController.js` `updateProduct` uses `returnDocument: true` instead of `returnDocument: 'after'`, so it may return the pre-update document.
   - `supplierController.js` delete not-found message says "customer not found".

---

## 8. Quick Mental Model

- Cashier signs in, picks products from the catalog, builds a cart, and records a sale.
- A sale reduces stock, stores price snapshots on the sale items, calculates paid/due/change, and gets an `INV-` number.
- Admin manages the catalog (categories, products, image upload), adds suppliers, records purchases (which increase stock and get `PUR-` numbers), and views reports.
- Auth is stateless JWT; the client keeps the token in `localStorage`.
- Uploaded images live on disk and only their URL is stored in MongoDB.
