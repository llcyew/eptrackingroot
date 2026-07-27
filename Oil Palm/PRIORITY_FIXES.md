# Oil Palm — PRIORITY FIXES

**TL;DR:** 11 critical issues blocking production. Focus on these first:

---

## 🔴 STOP: Fix Before Any Deployment

### 1. JWT Secret Vulnerability  
**File:** `backend/middleware/auth.js`, `backend/controllers/authController.js`  
**Problem:** Default secret `'supersecret'` if `.env` not set  
**Fix:**
```javascript
const secret = process.env.JWT_SECRET;
if (!secret) {
  throw new Error('JWT_SECRET environment variable is REQUIRED');
}
jwt.verify(token, secret, ...);
```

---

### 2. seedling_batches Table Missing
**File:** `backend/models/schema.js`  
**Problem:** Code references table that doesn't exist (schema.js line 100)  
**Symptom:** Crashes on first seedling IN/OUT if `usesLegacySeedlingTransactionSchema()` returns true  
**Fix:** Add to `initDB()`:
```javascript
CREATE TABLE IF NOT EXISTS seedling_batches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  batch_number TEXT UNIQUE NOT NULL,
  variety TEXT NOT NULL,
  delivery_date DATE,
  total_quantity REAL NOT NULL DEFAULT 0,
  remaining_quantity REAL NOT NULL DEFAULT 0,
  notes TEXT,
  status TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

### 3. Missing Seedling Order Endpoints
**File:** `backend/routes/seedlingRoutes.js`  
**Problem:** Can't CREATE/UPDATE/DELETE seedling orders  
**Missing Routes:**
```javascript
router.post('/', verifyToken, requirePermission('seedling_tracking', 'edit'), seedlingController.createOrder);
router.put('/:id', verifyToken, requirePermission('seedling_tracking', 'edit'), seedlingController.updateOrder);
router.delete('/:id', verifyToken, requirePermission('seedling_tracking', 'remove'), seedlingController.deleteOrder);
```
**Add Controller Methods:** `createOrder()`, `updateOrder()`, `deleteOrder()` in `seedlingController.js`

---

### 4. Foreign Key Cascade Gaps
**File:** `backend/models/schema.js`  
**Problem:** Deleting a user orphans all their logs, movements, plantings  
**Fix:** Update these foreign keys:
```sql
-- Change from:
FOREIGN KEY (user_id) REFERENCES users(id)
-- To:
FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
```
In tables: `stock_movements`, `logs`, `planting_records`

---

### 5. File Operation Race Condition
**File:** `backend/controllers/uploadController.js:56`  
**Problem:** DB record deleted even if file delete fails  
**Current:**
```javascript
fs.unlink(actualPath, (err) => {
  if (err) console.error('...');
  db.prepare('DELETE FROM uploads WHERE id = ?').run(id);  // Always runs!
  res.json({ message: 'Image deleted' });
});
```
**Fix:** Use async/await or promises:
```javascript
try {
  await fs.promises.unlink(actualPath);
  db.prepare('DELETE FROM uploads WHERE id = ?').run(id);
  db.prepare('INSERT INTO logs (user_id, action, details) VALUES (?, ?, ?)').run(
    req.user.id, 'IMAGE_DELETED', `Image ID ${id} deleted.`
  );
  res.json({ message: 'Image deleted' });
} catch (err) {
  console.error('File delete failed:', err);
  res.status(500).json({ message: 'Failed to delete image', error: err.message });
}
```

---

### 6. Input Sanitization Missing
**Files:** `inventoryController.js`, `fieldController.js`, etc.  
**Problem:** XSS vulnerability — user input stored without sanitization  
**Example:**
```javascript
// Current (vulnerable):
const { product_name, notes } = req.body;
db.prepare('INSERT INTO inventory (...) VALUES (?, ?, ...)').run(product_name, notes, ...);

// Should be:
const product_name = req.body.product_name?.trim();
if (!product_name || product_name.length > 100) {
  return res.status(400).json({ message: 'Invalid product name' });
}
const notes = req.body.notes?.trim() || '';
if (notes.length > 500) {
  return res.status(400).json({ message: 'Notes too long' });
}
```
Apply to all text fields: `product_name`, `notes`, `name`, `supplier`, `driver_name`, etc.

---

### 7. Backup Path Traversal Risk
**File:** `backend/controllers/systemController.js:26`  
**Problem:** User can supply path like `../../../../` to restore from anywhere  
**Fix:** Validate path is within backup directory:
```javascript
const path = require('path');
const { snapshotPath } = req.body || {};
const backupDir = path.resolve(process.env.BACKUP_DIR || `${process.env.HOME}/Desktop/OilPalm-Backups`);
const fullPath = path.resolve(snapshotPath);

if (!fullPath.startsWith(backupDir)) {
  return res.status(400).json({ message: 'Invalid backup path' });
}
```

---

### 8. Console SQL Logging in Production
**File:** `backend/config/db.js:8`  
**Problem:** Every SQL statement logged to stdout (performance + security leak)  
**Current:**
```javascript
const db = new Database(dbPath, { verbose: console.log });
```
**Fix:**
```javascript
const db = new Database(dbPath, { 
  verbose: process.env.NODE_ENV === 'development' ? console.log : undefined 
});
```

---

### 9. CORS Wide Open
**File:** `backend/server.js:15`  
**Problem:** Any website can make requests (CSRF risk)  
**Current:**
```javascript
app.use(cors());
```
**Fix:**
```javascript
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5173'],
  credentials: true
}));
```
Add to `.env`:
```
ALLOWED_ORIGINS=http://localhost:5173,https://yourmacmini.local:443
```

---

### 10. No Request Size Limits
**File:** `backend/server.js:13`  
**Problem:** Can send 1GB JSON payloads → memory exhaustion  
**Current:**
```javascript
app.use(express.json());
```
**Fix:**
```javascript
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ limit: '1mb' }));
```

---

### 11. Default Admin Credentials Too Weak
**File:** `backend/README.md`, documented as `admin` / `adminpassword123`  
**Issue:** Weak password for admin account  
**Fix:** Require stronger default or force password change on first login:
```javascript
// In authController.js login:
if (user.role === 'admin' && user.password_hash === 'default_hash') {
  return res.status(403).json({ 
    message: 'Admin must change password on first login',
    requirePasswordChange: true 
  });
}
```

---

---

## ✅ Quick Implementation Order

**Session 1 (2 hours):**
1. JWT secret enforcement
2. seedling_batches table creation
3. Seeds/migrations testing

**Session 2 (3 hours):**
4. Foreign key cascades
5. Input sanitization on all controllers
6. File operation fixes

**Session 3 (2 hours):**
7. Backup path validation
8. Console logging fix
9. CORS restriction
10. Request size limits

**Session 4 (2 hours):**
11. Add missing seedling endpoints
12. Test all integrations

**Estimated Total:** 9 hours of focused work

---

## Testing Checklist

After fixes, verify:
- [ ] JWT secret throws error if `.env` not set
- [ ] Seedling IN/OUT records don't crash
- [ ] User delete cascades to all tables
- [ ] Image delete fails gracefully if file missing
- [ ] XSS payload in product name doesn't execute (store & display test)
- [ ] Backup restore path restricted
- [ ] No SQL logged in production logs
- [ ] CORS blocks requests from unauthorized origin
- [ ] 10MB POST rejected with 413 error
- [ ] Can create/edit/delete seedling orders

---

**Priority Grade:** 🔴 **BLOCKING**  
**Timeline:** Complete before any user-facing deployment  
**Impact:** Production stability + data security
