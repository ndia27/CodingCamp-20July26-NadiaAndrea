# Design Document

## Expense & Budget Equalizer

---

## Overview

Expense & Budget Equalizer adalah aplikasi web single-page (SPA) yang berjalan sepenuhnya di sisi klien. Tidak ada server backend, tidak ada build tool, tidak ada framework — cukup tiga file (`index.html`, `style.css`, `app.js`) yang dibuka langsung dari file system via protokol `file://`.

Arsitektur diorganisir sebagai modul JavaScript berbasis namespace (`const StorageManager = {}`, `const UIRenderer = {}`, dst.) untuk menghindari global scope pollution tanpa memerlukan ES Module bundler, karena aplikasi harus berjalan via `file://` di semua browser modern.

Data disimpan di `localStorage` dalam dua key terpisah: satu untuk koleksi Category/Budget dan satu untuk koleksi Expense. Setiap operasi CRUD langsung menulis ulang seluruh koleksi yang bersangkutan ke localStorage (snapshot write pattern) — sederhana, aman, dan mudah di-debug.

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────┐
│                   Browser (file://)                  │
│                                                      │
│  ┌──────────┐   ┌──────────────┐   ┌─────────────┐  │
│  │ index.html│──▶│    app.js    │──▶│  style.css  │  │
│  └──────────┘   │              │   └─────────────┘  │
│                 │ ┌──────────┐ │                     │
│                 │ │AppState  │ │                     │
│                 │ └────┬─────┘ │                     │
│                 │      │       │                     │
│                 │ ┌────▼─────┐ │                     │
│                 │ │Storage   │ │◀──── localStorage   │
│                 │ │Manager   │ │                     │
│                 │ └────┬─────┘ │                     │
│                 │      │       │                     │
│                 │ ┌────▼─────┐ │                     │
│                 │ │UI        │ │──▶ DOM              │
│                 │ │Renderer  │ │                     │
│                 │ └────┬─────┘ │                     │
│                 │      │       │                     │
│                 │ ┌────▼─────┐ │                     │
│                 │ │Event     │ │◀──── User Input     │
│                 │ │Handler   │ │                     │
│                 │ └──────────┘ │                     │
│                 └──────────────┘                     │
└─────────────────────────────────────────────────────┘
```


### File Structure

```
expense-budget-equalizer/
├── index.html        # Struktur HTML, import CSS dan JS
├── style.css         # Semua styling, termasuk theme variables
└── app.js            # Semua logika: StorageManager, UIRenderer, EventHandler, AppState
```

Hanya tiga file. Tidak ada folder `src/`, `dist/`, atau `node_modules/`.

### Module Structure (dalam `app.js`)

```
app.js
├── CONFIG                  // Konstanta (localStorage keys, batas validasi)
├── StorageManager          // Baca/tulis localStorage
│   ├── loadBudgets()
│   ├── saveBudgets()
│   ├── loadExpenses()
│   ├── saveExpenses()
│   └── clearAll()
├── Validator               // Validasi input form, stateless
│   ├── validateCategory()
│   ├── validateBudgetAmount()
│   ├── validateExpense()
│   └── validateExpenseName()
├── Calculator              // Kalkulasi Balance, totals — pure functions
│   ├── calcBalance()
│   ├── calcTotalExpenseForCategory()
│   └── calcOverallTotals()
├── UIRenderer              // Render DOM dari state
│   ├── renderBudgetList()
│   ├── renderExpenseList()
│   ├── renderBudgetSummary()
│   ├── renderOverallSummary()
│   ├── renderCategoryDropdown()
│   ├── showError()
│   ├── clearErrors()
│   └── showToast()
├── EventHandler            // Semua event listener
│   ├── onBudgetFormSubmit()
│   ├── onExpenseFormSubmit()
│   ├── onDeleteCategory()
│   ├── onDeleteExpense()
│   ├── onEditExpense()
│   └── onResetAll()
└── App                     // Entry point, init
    └── init()
```


### Data Flow (Event-Driven)

```
User Action
    │
    ▼
EventHandler (menangkap DOM event)
    │
    ├─▶ Validator.validate*() ──[invalid]──▶ UIRenderer.showError() ──▶ stop
    │
    ├─▶ StorageManager.load/save() ──[storage error]──▶ UIRenderer.showError()
    │
    └─▶ UIRenderer.render*() (re-render seluruh section yang berubah)
```

Re-render bersifat **full section replace** — setelah setiap perubahan data, seluruh `innerHTML` dari section yang terpengaruh diganti ulang. Ini lebih sederhana dari diffing, dan dengan data skala localStorage (ratusan record) performa tetap dalam batas 200ms.

---

## Components and Interfaces

### HTML Layout Structure

```html
<body>
  <header>                          <!-- App title + Reset button -->
  <main>
    <section id="budget-section">   <!-- Kiri/atas -->
      <div id="budget-form-container">
        <form id="budget-form">     <!-- Budget_Form -->
      </div>
      <div id="budget-list-container">
        <ul id="budget-list">       <!-- Budget list per category -->
      </div>
    </section>

    <section id="expense-section">  <!-- Kanan/atas -->
      <div id="expense-form-container">
        <form id="expense-form">    <!-- Expense_Form -->
      </div>
      <div id="expense-list-container">
        <ul id="expense-list">      <!-- Expense_List -->
      </div>
    </section>

    <section id="summary-section">  <!-- Bawah, full-width -->
      <div id="budget-summary">     <!-- Budget_Summary per category -->
      <div id="overall-summary">    <!-- Total Budget/Expense/Balance -->
    </section>
  </main>

  <div id="toast-container">        <!-- Toast notification -->
  <div id="confirm-modal">          <!-- Modal konfirmasi (delete/reset) -->
</body>
```

### Budget Form Interface

```
┌─────────────────────────────┐
│  💰 Set Budget               │
│  ─────────────────────────  │
│  Category Name  [__________]│  max 50 chars
│  [error message]            │
│  Budget Amount  [__________]│  0.01 – 999,999,999.99
│  [error message]            │
│  [ Save Budget ]            │
└─────────────────────────────┘
```

### Expense Form Interface

```
┌─────────────────────────────┐
│  📝 Add Expense              │
│  ─────────────────────────  │
│  Item Name     [__________] │  max 100 chars
│  Amount        [__________] │  1 – 999,999,999
│  Category      [▼ dropdown] │  alphabetical
│  Date          [__________] │  date picker
│  [error messages per field] │
│  [ Add Expense ]            │
└─────────────────────────────┘
```

### Budget Summary Card

```
┌──────────────────────────────────────┐
│  🏷️ Makanan                   [✕]   │
│  Budget   : Rp 1,000,000            │
│  Spent    : Rp 1,200,000            │
│  Balance  : Rp -200,000  🔴         │
└──────────────────────────────────────┘
```

### Overall Summary

```
┌──────────────────────────────────────┐
│  📊 Overall Summary                  │
│  Total Budget  : Rp 3,000,000       │
│  Total Spent   : Rp 2,100,000       │
│  Total Balance : Rp   900,000  🟢   │
└──────────────────────────────────────┘
```


---

## Data Models

### localStorage Keys

```
localStorage
├── "ebe_budgets"   → JSON string of Budget[]
└── "ebe_expenses"  → JSON string of Expense[]
```

Prefix `ebe_` (Expense Budget Equalizer) menghindari collision dengan app lain di domain yang sama.

### Budget Schema

```javascript
// Budget object
{
  id: string,          // UUID v4, e.g. "f47ac10b-58cc-4372-a567-0e02b2c3d479"
  name: string,        // Nama category, 1–50 karakter, di-trim
  amount: number,      // Nilai budget, float, 0.01 – 999999999.99
  createdAt: string    // ISO 8601 timestamp, e.g. "2024-01-15T10:30:00.000Z"
}

// localStorage["ebe_budgets"] contains:
Budget[]   // array, ordered by insertion (createdAt ascending)
```

### Expense Schema

```javascript
// Expense object
{
  id: string,          // UUID v4
  name: string,        // Nama item, 1–100 karakter, di-trim
  amount: number,      // Nominal, integer atau float, 1 – 999999999
  categoryId: string,  // Foreign key ke Budget.id
  date: string,        // ISO 8601 date string, e.g. "2024-01-15"
  createdAt: string    // ISO 8601 timestamp (untuk sorting)
}

// localStorage["ebe_expenses"] contains:
Expense[]   // array, unordered (di-render sorted by date desc)
```

### UUID Generation

Karena tidak ada library eksternal, UUID v4 di-generate dengan:

```javascript
function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}
```

Ini cukup untuk kebutuhan uniqueness di localStorage single-user.

### AppState (In-Memory)

```javascript
// State in-memory, di-load dari localStorage saat init
const AppState = {
  budgets: [],     // Budget[]  — source of truth untuk UI
  expenses: [],    // Expense[] — source of truth untuk UI
  editingExpenseId: null  // ID expense yang sedang diedit (atau null)
};
```

State ini selalu di-sync dengan localStorage setelah setiap operasi write.

---

## Visual Design

### Color Palette (Pink Soft/Pastel Theme)

```css
:root {
  /* Primary palette */
  --color-bg:          #fff0f5;   /* Rose white - background utama */
  --color-surface:     #ffffff;   /* Pure white - card/form surface */
  --color-surface-alt: #fce4ec;   /* Pink 50 - section alt background */
  --color-primary:     #e91e8c;   /* Deep pink - primary actions */  
  --color-primary-hover: #c2185b; /* Darker pink - hover state */
  --color-primary-light: #f8bbd9; /* Pink 200 - borders, highlights */

  /* Text */
  --color-text:        #37222c;   /* Near-black with pink undertone */
  --color-text-muted:  #8d6670;   /* Muted mauve */
  --color-text-on-primary: #ffffff;

  /* Status colors */
  --color-safe:        #2e7d32;   /* Green 800 - balance positif */
  --color-safe-bg:     #e8f5e9;   /* Green 50 - safe card background */
  --color-danger:      #c62828;   /* Red 800 - balance negatif */
  --color-danger-bg:   #ffebee;   /* Red 50 - over-budget card background */

  /* Neutral */
  --color-border:      #f48fb1;   /* Pink 200 - borders */
  --color-shadow:      rgba(233, 30, 140, 0.08); /* Subtle pink shadow */

  /* Spacing */
  --radius-sm:  6px;
  --radius-md:  12px;
  --radius-lg:  20px;
}
```

### Typography

```css
body {
  font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
  font-size: 16px;        /* base — memenuhi readability */
  line-height: 1.6;
}

h1 { font-size: 1.75rem; font-weight: 700; }
h2 { font-size: 1.25rem; font-weight: 600; }
.label { font-size: 0.875rem; font-weight: 500; }
.caption { font-size: 0.75rem; }
```

Rasio kontras `--color-text` (#37222c) terhadap `--color-surface` (#ffffff) = **12.6:1**, jauh melampaui WCAG AA (4.5:1).


### Responsive Layout

```css
/* Mobile-first: stacked layout */
main {
  display: grid;
  grid-template-columns: 1fr;
  grid-template-areas:
    "budget"
    "expense"
    "summary";
  gap: 1rem;
  padding: 1rem;
}

/* Tablet: 2-column forms, full-width summary */
@media (min-width: 768px) {
  main {
    grid-template-columns: 1fr 1fr;
    grid-template-areas:
      "budget  expense"
      "summary summary";
  }
}

/* Desktop: wider padding, max-width container */
@media (min-width: 1024px) {
  main {
    max-width: 1200px;
    margin: 0 auto;
    padding: 2rem;
    gap: 1.5rem;
  }
}
```

Breakpoints: mobile ≥320px, tablet ≥768px, desktop ≥1024px.

### Interactive Feedback

Semua perubahan state visual menggunakan CSS transitions:

```css
button {
  transition: background-color 80ms ease, transform 80ms ease;
}
button:hover  { background-color: var(--color-primary-hover); }
button:active { transform: scale(0.97); }

.balance-danger { color: var(--color-danger); }
.balance-safe   { color: var(--color-safe); }

/* Toast notification */
.toast {
  position: fixed;
  bottom: 1.5rem;
  right: 1.5rem;
  padding: 0.75rem 1.25rem;
  border-radius: var(--radius-md);
  animation: slideUp 200ms ease;
}
```

Semua feedback visual terjadi dalam < 100ms (CSS transition-based, tidak ada setTimeout).

---

## Storage Manager API

Semua akses ke localStorage dimediasi oleh `StorageManager`. Tidak ada modul lain yang boleh memanggil `localStorage` langsung.

### Interface

```javascript
const StorageManager = {

  /**
   * Membaca semua budgets dari localStorage.
   * @returns {Budget[]} Array of budget objects. Empty array jika tidak ada data.
   * @throws {StorageError} Jika localStorage tidak tersedia.
   */
  loadBudgets() {},

  /**
   * Menulis seluruh array budgets ke localStorage (snapshot write).
   * @param {Budget[]} budgets
   * @throws {StorageError} Jika write gagal (quota exceeded, dll).
   */
  saveBudgets(budgets) {},

  /**
   * Membaca semua expenses dari localStorage.
   * @returns {Expense[]} Array of expense objects. Empty array jika tidak ada data.
   * @throws {StorageError} Jika localStorage tidak tersedia.
   */
  loadExpenses() {},

  /**
   * Menulis seluruh array expenses ke localStorage.
   * @param {Expense[]} expenses
   * @throws {StorageError} Jika write gagal.
   */
  saveExpenses(expenses) {},

  /**
   * Menghapus semua data aplikasi dari localStorage.
   * @throws {StorageError} Jika operasi hapus gagal.
   */
  clearAll() {},

  /**
   * Memeriksa apakah localStorage tersedia di environment ini.
   * @returns {boolean}
   */
  isAvailable() {},
};
```

### Implementation Details

```javascript
const CONFIG = {
  KEYS: {
    BUDGETS:  'ebe_budgets',
    EXPENSES: 'ebe_expenses',
  },
  LIMITS: {
    CATEGORY_NAME_MAX: 50,
    EXPENSE_NAME_MAX:  100,
    BUDGET_AMOUNT_MIN: 0.01,
    BUDGET_AMOUNT_MAX: 999999999.99,
    EXPENSE_AMOUNT_MIN: 1,
    EXPENSE_AMOUNT_MAX: 999999999,
  },
};

// StorageManager.loadBudgets — contoh implementasi
loadBudgets() {
  try {
    const raw = localStorage.getItem(CONFIG.KEYS.BUDGETS);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);   // throws SyntaxError jika rusak
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (err) {
    if (err instanceof SyntaxError) {
      // Data rusak — return empty, caller akan tampilkan warning
      console.warn('[StorageManager] Corrupted budget data, resetting.', err);
      return [];
    }
    throw new StorageError('Failed to load budgets: ' + err.message);
  }
}
```

### StorageError Class

```javascript
class StorageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StorageError';
  }
}
```

Semua `StorageError` di-catch di level `EventHandler` dan ditampilkan via `UIRenderer.showError()`.


---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Budget Save Round-Trip

*For any* valid budget object (valid name, valid amount), saving it to storage then reading it back SHALL produce a budget object with identical `id`, `name`, `amount`, and `createdAt` fields.

**Validates: Requirements 1.2, 4.3, 4.4**

---

### Property 2: Category Insertion Order Preserved

*For any* sequence of N distinct category names added in a known order, the list of budgets loaded from storage SHALL appear in the same insertion order (ascending by `createdAt`), not sorted alphabetically or by any other key.

**Validates: Requirements 1.4**

---

### Property 3: Category Delete Cascades to Expenses

*For any* category and any set of expenses (some belonging to that category, some not), after deleting the category, no expense with `categoryId` equal to the deleted category's `id` SHALL remain in storage.

**Validates: Requirements 1.5**

---

### Property 4: Budget Amount Validation Rejects Invalid Inputs

*For any* numeric value outside the range [0.01, 999,999,999.99] (including zero, negative numbers, NaN, Infinity), or any non-numeric input, `Validator.validateBudgetAmount()` SHALL return a validation error and *for any* value strictly within [0.01, 999,999,999.99], it SHALL return valid.

**Validates: Requirements 1.7**

---

### Property 5: Category Name Validation

*For any* string that is empty (after trimming) or exceeds 50 characters, `Validator.validateCategory()` SHALL return a validation error. *For any* string of 1–50 non-whitespace characters, it SHALL return valid.

**Validates: Requirements 1.6**

---

### Property 6: Category Dropdown is Always Alphabetically Sorted

*For any* set of category names stored in the budgets array, the options rendered in the expense form dropdown SHALL appear in case-insensitive alphabetical order, regardless of insertion order.

**Validates: Requirements 2.3**

---

### Property 7: Expense Validation Rejects Invalid Inputs

*For any* combination of expense fields where at least one field is invalid (empty name, name > 100 chars, amount ≤ 0, amount > 999,999,999, no category selected), `Validator.validateExpense()` SHALL return at least one validation error.

**Validates: Requirements 2.7**

---

### Property 8: Balance Calculation Correctness

*For any* category with budget amount `B` and any set of expenses `[e1, e2, ..., en]` all belonging to that category, `Calculator.calcBalance()` SHALL return exactly `B - (e1.amount + e2.amount + ... + en.amount)`.

**Validates: Requirements 3.2**

---

### Property 9: Balance Visual Status (Over / Under Budget)

*For any* category summary rendered by `UIRenderer.renderBudgetSummary()`, if total expenses exceed the budget amount the balance element SHALL have the CSS class `balance-danger`, and if total expenses are less than or equal to the budget amount the balance element SHALL have the CSS class `balance-safe`.

**Validates: Requirements 3.3, 3.4**

---

### Property 10: Overall Totals Equal Sum of Category Totals

*For any* set of categories, `Calculator.calcOverallTotals()` SHALL return overall `totalBudget` equal to the sum of all individual `budget.amount` values, and overall `totalExpenses` equal to the sum of all individual expense amounts, and `totalBalance = totalBudget - totalExpenses`.

**Validates: Requirements 3.5**

---

### Property 11: JSON Storage is Always Valid and Parseable

*For any* array of budget objects and expense objects written by `StorageManager.saveBudgets()` or `StorageManager.saveExpenses()`, the resulting string stored in localStorage SHALL be parseable by `JSON.parse()` without throwing an exception.

**Validates: Requirements 4.3**

---

### Property 12: Reset Clears All Data

*For any* application state (any number of budgets and expenses), after `StorageManager.clearAll()` is called, `StorageManager.loadBudgets()` SHALL return an empty array and `StorageManager.loadExpenses()` SHALL return an empty array.

**Validates: Requirements 6.3**

---

### Property 13: Cancelled Reset Leaves Data Unchanged

*For any* application state with N budgets and M expenses, cancelling the reset dialog SHALL leave the budgets array length at N and expenses array length at M, with all field values identical to their pre-cancel state.

**Validates: Requirements 6.5**


---

## Error Handling

### Error Categories

| Category | Source | Handler | User Feedback |
|---|---|---|---|
| Validation Error | User input invalid | `Validator` → `UIRenderer.showError()` | Inline error message di bawah field |
| Storage Write Error | localStorage quota/unavailable | `StorageManager` throws `StorageError` | Toast notification + data tetap di form |
| Storage Read Error | Data rusak / JSON invalid | `StorageManager` catch `SyntaxError` | Banner peringatan, app render empty state |
| Storage Unavailable | Private/incognito mode | `StorageManager.isAvailable()` → false | Banner permanen di atas halaman |
| Delete/Reset Failure | localStorage.removeItem gagal | `StorageError` | Toast notification, data tidak berubah |

### Validation Error Display

```javascript
// UIRenderer.showError(fieldId, message)
// Menambahkan class 'field-error' ke input dan menampilkan span pesan
function showError(fieldId, message) {
  const field = document.getElementById(fieldId);
  const errorEl = document.getElementById(fieldId + '-error');
  field.classList.add('field-error');
  errorEl.textContent = message;
  errorEl.setAttribute('role', 'alert');  // Aksesibilitas: screen reader
}

// UIRenderer.clearErrors(formId)
// Membersihkan semua error messages dalam satu form
function clearErrors(formId) {
  const form = document.getElementById(formId);
  form.querySelectorAll('.field-error').forEach(el => el.classList.remove('field-error'));
  form.querySelectorAll('[id$="-error"]').forEach(el => el.textContent = '');
}
```

### Storage Error Flow

```
EventHandler.onBudgetFormSubmit()
    │
    ├─▶ Validator.validateCategory(name)     // throws nothing, returns {valid, error}
    ├─▶ Validator.validateBudgetAmount(amt)  // throws nothing, returns {valid, error}
    │
    ├─[invalid]──▶ UIRenderer.showError(fieldId, message) → return
    │
    ├─▶ StorageManager.saveBudgets(budgets)  // may throw StorageError
    │     └─[StorageError]──▶ UIRenderer.showToast(errorMsg, 'error') → return
    │                         // form data TETAP (tidak di-clear)
    │
    └─[success]──▶ AppState.budgets = updated
                   UIRenderer.renderBudgetList()
                   UIRenderer.renderCategoryDropdown()
                   UIRenderer.renderBudgetSummary()
                   UIRenderer.showToast('Budget saved!', 'success')
                   clearForm(budget-form)
```

### Corrupted Data Recovery

```javascript
// App.init() — startup sequence
function init() {
  let budgets = [];
  let expenses = [];
  let dataWarning = false;

  try {
    budgets = StorageManager.loadBudgets();
  } catch (err) {
    dataWarning = true;
    // budgets tetap []
  }

  try {
    expenses = StorageManager.loadExpenses();
  } catch (err) {
    dataWarning = true;
    // expenses tetap []
  }

  AppState.budgets = budgets;
  AppState.expenses = expenses;

  UIRenderer.renderAll();

  if (dataWarning) {
    UIRenderer.showBanner(
      'Data sebelumnya tidak dapat dimuat karena format tidak valid. Memulai dari awal.',
      'warning'
    );
  }
}
```

### localStorage Unavailability Detection

```javascript
StorageManager.isAvailable() {
  try {
    const testKey = '__ebe_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}
```

Jika `isAvailable()` return `false` saat `init()`, sebuah sticky banner ditampilkan dan semua tombol Save dinonaktifkan.

---

## Testing Strategy

### Pendekatan Pengujian

Aplikasi ini menggunakan **dua lapis pengujian**:

1. **Unit tests** — menguji fungsi-fungsi pure (`Validator`, `Calculator`, `StorageManager`) dengan contoh spesifik dan edge case
2. **Property-based tests** — menguji properti universal di `Validator`, `Calculator`, dan `StorageManager` menggunakan input yang di-generate secara acak

### Library

- **Test runner**: [Vitest](https://vitest.dev/) (ESM-compatible, zero-config, fast)
- **Property-based testing**: [fast-check](https://fast-check.io/) (tidak memerlukan server, compatible dengan Vitest)
- **DOM testing**: jsdom (environment Vitest default)

### Unit Test Coverage

| Modul | Test Cases |
|---|---|
| `Validator.validateCategory` | empty string, whitespace only, 50 chars (valid), 51 chars (invalid), null/undefined |
| `Validator.validateBudgetAmount` | 0, -1, NaN, Infinity, 0.01 (valid), 999999999.99 (valid), 999999999.999 (invalid) |
| `Validator.validateExpense` | semua field invalid, partial invalid, semua valid |
| `Calculator.calcBalance` | zero expenses, single expense, multiple expenses, over-budget |
| `Calculator.calcOverallTotals` | empty state, single category, multiple categories |
| `StorageManager` | load empty, load valid, load corrupted JSON, save then load, clearAll |
| `UIRenderer` | render empty state, render with data, balance class assignment |

### Property-Based Test Configuration

Minimal **100 iterasi per property test** (fast-check default).

Setiap property test di-tag dengan komentar format:

```javascript
// Feature: expense-budget-equalizer, Property N: <property_text>
```

#### Contoh Property Test

```javascript
import { describe, test } from 'vitest';
import fc from 'fast-check';
import { StorageManager } from '../app.js';
import { Calculator } from '../app.js';

// Feature: expense-budget-equalizer, Property 1: Budget Save Round-Trip
test('Budget save round-trip preserves all fields', () => {
  fc.assert(
    fc.property(
      fc.record({
        id: fc.uuid(),
        name: fc.string({ minLength: 1, maxLength: 50 }),
        amount: fc.float({ min: 0.01, max: 999999999.99, noNaN: true }),
        createdAt: fc.date().map(d => d.toISOString()),
      }),
      (budget) => {
        StorageManager.saveBudgets([budget]);
        const loaded = StorageManager.loadBudgets();
        return (
          loaded[0].id === budget.id &&
          loaded[0].name === budget.name &&
          loaded[0].amount === budget.amount &&
          loaded[0].createdAt === budget.createdAt
        );
      }
    ),
    { numRuns: 100 }
  );
});

// Feature: expense-budget-equalizer, Property 8: Balance Calculation Correctness
test('Balance = budget - sum(expenses) for any valid inputs', () => {
  fc.assert(
    fc.property(
      fc.float({ min: 0.01, max: 999999999.99, noNaN: true }),
      fc.array(fc.integer({ min: 1, max: 999999999 }), { minLength: 0, maxLength: 20 }),
      (budgetAmount, expenseAmounts) => {
        const expectedBalance = budgetAmount - expenseAmounts.reduce((a, b) => a + b, 0);
        const actualBalance = Calculator.calcBalance(budgetAmount, expenseAmounts);
        return Math.abs(actualBalance - expectedBalance) < 0.001; // floating point tolerance
      }
    ),
    { numRuns: 100 }
  );
});
```

### Integration Tests

Skenario end-to-end yang diuji dengan contoh konkret:

1. **Happy path**: Buat category → Tambah expense → Verifikasi summary → Edit expense → Verifikasi update → Hapus category → Verifikasi cascade delete
2. **Empty state**: Load app tanpa data → Verifikasi empty state message → Verifikasi tombol Save expense dinonaktifkan
3. **Reset flow**: Isi data → Klik Reset → Konfirmasi → Verifikasi semua data terhapus
4. **Cancel reset**: Isi data → Klik Reset → Batalkan → Verifikasi data tidak berubah
5. **Storage error**: Mock `localStorage.setItem` throw QuotaExceededError → Verifikasi toast error + form data retained
6. **Corrupted data**: Inject `"not valid json"` ke `ebe_budgets` → Verifikasi app starts in empty state + warning banner

