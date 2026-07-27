# Oil Palm API Endpoints Reference

**Base URL:** `/api` on Netlify and through the Vite local proxy, or `http://localhost:5005/api` for direct local backend calls.

All authenticated endpoints require header: `Authorization: Bearer <jwt_token>`

---

## Authentication Routes
**Base:** `/api/auth`

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| POST | `/register` | ❌ | — | Register new user (pending approval) |
| POST | `/login` | ❌ | — | Login, receive JWT token |
| GET | `/me` | ✅ | Any | Get current user profile + permissions |
| GET | `/pending-users` | ✅ | Admin | List unapproved staff accounts |
| PATCH | `/approve/:id` | ✅ | Admin | Approve pending user |
| DELETE | `/pending-users/:id` | ✅ | Admin | Reject pending user |
| GET | `/users` | ✅ | Admin | List all users |
| GET | `/permissions/:id` | ✅ | Admin | Get user's module permissions |
| PUT | `/permissions/:id` | ✅ | Admin | Update user's permissions |
| DELETE | `/users/:id` | ✅ | Admin | Delete user account |

---

## Inventory Routes
**Base:** `/api/inventory`  
**Permission Module:** `inventory` (view/edit/remove)

| Method | Endpoint | Auth | Action | Purpose |
|---|---|---|---|---|
| GET | `/` | ✅ | view | Get all products |
| GET | `/:id` | ✅ | view | Get single product with image |
| POST | `/` | ✅ | edit | Create new product |
| PUT | `/:id` | ✅ | edit | Update product details |
| DELETE | `/:id` | ✅ | remove | Delete product |

**Request Body (POST/PUT):**
```json
{
  "product_name": "Urea Nitrogen 46-0-0",
  "category": "Fertilizer|Pesticide|Herbicide|Equipment|Others",
  "brand": "Agro-Supply Co",
  "quantity": 500,
  "unit": "Kilogram|Liter|Unit (pcs)|Bag",
  "supplier": "Local Distributor",
  "purchase_date": "2026-04-09",
  "location": "Storage A",
  "notes": "..."
}
```

---

## Stock Movement Routes
**Base:** `/api/stock`  
**Permission Module:** `stock_movement` (view/edit/remove)

| Method | Endpoint | Auth | Action | Purpose |
|---|---|---|---|---|
| GET | `/history` | ✅ | view | Get all stock movements |
| POST | `/buy` | ✅ | edit | Record purchase (BUY movement) |
| POST | `/move` | ✅ | edit | Record IN/OUT/TRANSFER |
| PATCH | `/history/:id` | ✅ | edit | Edit past movement record |
| DELETE | `/history/:id` | ✅ | remove | Delete movement record |

**POST /buy - Request:**
```json
{
  "product_id": 5,
  "purchase_date": "2026-04-09",
  "quantity": 100,
  "invoice_number": "INV-2026-001",
  "supplier": "Agro-Supply Co"
}
```

**POST /move - Request:**
```json
{
  "product_id": 5,
  "type": "OUT|TRANSFER|IN",
  "quantity": 50,
  "from_location": "Storage A",
  "to_location": "Field Plot 1",
  "car_plate": "ABC-1234",
  "driver_name": "John Doe",
  "purchase_date": "2026-04-09",
  "invoice_number": "optional"
}
```

---

## Seedling Tracking Routes
**Base:** `/api/seedlings`  
**Permission Module:** `seedling_tracking` (view/edit/remove)

| Method | Endpoint | Auth | Action | Purpose |
|---|---|---|---|---|
| GET | `/stats` | ✅ | view | Seedling statistics |
| GET | `/orders` | ✅ | view | Get seedling orders |
| ❌ POST | `/orders` | ✅ | edit | **MISSING** — Create order |
| ❌ PUT | `/orders/:id` | ✅ | edit | **MISSING** — Update order |
| ❌ DELETE | `/orders/:id` | ✅ | remove | **MISSING** — Delete order |
| GET | `/stock` | ✅ | view | Current seedling stock levels |
| POST | `/in` | ✅ | edit | Record seedling delivery (receive) |
| POST | `/out` | ✅ | edit | Record seedling planting (usage) |
| GET | `/plantings` | ✅ | view | Get all planting records |
| GET | `/transactions` | ✅ | view | Get seedling transaction history |
| PATCH | `/transactions/:id` | ✅ | edit | Edit transaction history |
| GET | `/anomalies` | ✅ | view | Get supply anomalies (over/under) |

**POST /in - Request:**
```json
{
  "received_date": "2026-04-09",
  "received_quantity": 5000,
  "over": 100,
  "shortage": 50,
  "supplier": "Nursery A",
  "notes": "Good condition"
}
```

**POST /out - Request:**
```json
{
  "plot_id": 3,
  "quantity": 2000,
  "date": "2026-04-09"
}
```

---

## Field Management Routes
**Base:** `/api/fields`  
**Permission Module:** `field_management` (view/edit/remove)

| Method | Endpoint | Auth | Action | Purpose |
|---|---|---|---|---|
| GET | `/stats` | ✅ | view | Field hierarchy statistics |
| GET | `/hierarchy` | ✅ | view | Estates → Blocks → Plots tree |
| **Estates** | | | | |
| GET | `/estates` | ✅ | view | Get all estates |
| POST | `/estates` | ✅ | edit | Create estate |
| PUT | `/estates/:id` | ✅ | edit | Update estate |
| DELETE | `/estates/:id` | ✅ | remove | Delete estate (cascades) |
| **Blocks** | | | | |
| GET | `/blocks` | ✅ | view | Get all blocks |
| POST | `/blocks` | ✅ | edit | Create block |
| PUT | `/blocks/:id` | ✅ | edit | Update block |
| DELETE | `/blocks/:id` | ✅ | remove | Delete block (cascades) |
| **Plots** | | | | |
| GET | `/plots` | ✅ | view | Get all plots |
| POST | `/plots` | ✅ | edit | Create plot |
| PUT | `/plots/:id` | ✅ | edit | Update plot |
| DELETE | `/plots/:id` | ✅ | remove | Delete plot (cascades) |

**Request Body:**
```json
{
  "name": "North Field",
  "notes": "Recently fertilized",
  "estate_id": 1,  // for blocks
  "block_id": 2    // for plots
}
```

---

## Registry Master Routes
**Base:** `/api/registers`  
**Permission Module:** `register_master` (view/edit/remove)

| Method | Endpoint | Auth | Action | Purpose |
|---|---|---|---|---|
| GET | `/` | ✅ | view | Get registry entries (optional: `?type=driver`) |
| POST | `/` | ✅ | edit | Add registry entry |
| DELETE | `/:id` | ✅ | remove | Delete registry entry |

**Query Parameters:**
- `?type=car_plate` — Vehicle plates
- `?type=driver` — Driver names
- `?type=fertiliser` — Fertilizer types
- `?type=pesticide` — Pesticide types
- `?type=location` — Storage/field locations
- `?type=supplier` — Supplier names
- `?type=seedling_supplier` — Seedling suppliers

**POST / - Request:**
```json
{
  "type": "driver|car_plate|fertiliser|pesticide|location|supplier|seedling_supplier",
  "value": "John Smith"
}
```

---

## Upload Routes
**Base:** `/api/upload`

| Method | Endpoint | Auth | Permission | Purpose |
|---|---|---|---|---|
| POST | `/` | ✅ | inventory/edit | Upload product image |
| POST | `/movement` | ✅ | stock_movement/edit | Upload movement proof image |
| DELETE | `/:id` | ✅ | inventory/remove | Delete uploaded image |

**Files:** JPEG, PNG, GIF, WebP (max 5MB)

**POST / - Multipart Form:**
```
Content-Type: multipart/form-data
product_id: 5
image: [binary file]
```

**POST /movement - Multipart Form:**
```
Content-Type: multipart/form-data
movement_id: 12
image: [binary file]
```

---

## Logs Routes
**Base:** `/api/logs`

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/` | ✅ | Any | Get audit logs (last 500 records) |
| DELETE | `/` | ✅ | Admin | Clear all logs |

---

## Modules Routes
**Base:** `/api/modules`

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| GET | `/` | ✅ | Any | Get enabled/disabled modules |
| PUT | `/:id` | ✅ | Admin | Enable/disable module |

**Module Names:**
- Inventory Management
- Stock Movements
- Seedling Tracking
- Field Management
- Analytics Dashboard
- System Logs
- Image Uploads

---

## System Routes
**Base:** `/api/system`

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| POST | `/backup/desktop` | ✅ | Admin | Create full backup (all DBs + uploads) |
| GET | `/backup/desktop/list` | ✅ | Admin | List available backups |
| POST | `/backup/desktop/restore` | ✅ | Admin | Restore from backup snapshot |

**Backup Response:**
```json
{
  "message": "Backup created successfully",
  "snapshotPath": "/Users/user/Desktop/OilPalm-Backups/full-backup-2026-04-09T15-30-45",
  "backupTimestamp": "2026-04-09T15:30:45Z",
  "filesIncluded": ["inventory.db", "inventory.db-wal", "inventory.db-shm", "uploads/", "config/backend.env", "backend.log"]
}
```

---

## Error Response Format

All endpoints follow this error format:

```json
{
  "message": "User-friendly error message",
  "error": "Optional: detailed error (only in dev)",
  "code": "Optional: error code for client handling"
}
```

**HTTP Status Codes:**
- `200` — Success
- `201` — Created
- `400` — Bad request (validation error)
- `401` — Unauthorized (no token)
- `403` — Forbidden (permission denied)
- `404` — Not found
- `409` — Conflict (duplicate unique value)
- `413` — Payload too large (file upload)
- `415` — Unsupported media type (file type)
- `500` — Server error

---

## Authentication Flow

1. **Register:**
   ```bash
   POST /api/auth/register
   { "username": "john", "password": "SecurePass123!" }
   → 201 { message: "Registration submitted for approval" }
   ```

2. **Admin Approves:**
   ```bash
   PATCH /api/auth/approve/5
   → 200 { message: "User approved" }
   ```

3. **Login:**
   ```bash
   POST /api/auth/login
   { "username": "john", "password": "SecurePass123!" }
   → 200 { token: "eyJhbGc...", user: {...permissions...} }
   ```

4. **Use Token:**
   ```bash
   GET /api/inventory
   Header: Authorization: Bearer eyJhbGc...
   → 200 [products...]
   ```

---

## Frontend Integration Points

| Page | API Calls | Status |
|---|---|---|---|
| Dashboard | `/api/modules` + stats | ✅ |
| Inventory | `/api/inventory`, `/api/upload` | ✅ |
| Buy Item | `/api/inventory`, `/api/stock/buy`, `/api/registers?type=supplier` | ✅ |
| Stock Movement | `/api/inventory`, `/api/stock/history`, `/api/stock/move`, `/api/stock/history/:id`, `/api/registers` | ✅ |
| Seedlings | `/api/seedlings/*`, `/api/fields/plots`, `/api/registers?type=seedling_supplier` | ⚠️ Missing POST orders |
| Fields | `/api/fields/*` | ✅ |
| Register Master | `/api/registers`, pagination missing | ✅ |
| Logs | `/api/logs` | ✅ |
| Settings | `/api/auth/users`, `/api/auth/permissions`, `/api/modules` | ✅ |

---

## Known Issues

1. ❌ Cannot create seedling orders via API (routes missing)
2. ⚠️ No pagination on list endpoints (performance risk with 10K+ records)
3. ⚠️ seedling_batches table not created (legacy schema issue)
4. ⚠️ No input sanitization (XSS risk)
5. ⚠️ Default JWT secret if .env missing

See [PRIORITY_FIXES.md](PRIORITY_FIXES.md) for remediation.

---

**Last Updated:** April 9, 2026  
**API Version:** 1.0.0
