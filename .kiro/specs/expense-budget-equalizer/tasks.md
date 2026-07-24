# Implementation Plan: Expense & Budget Equalizer

## Overview

Implementasi aplikasi web 3-file (`index.html`, `style.css`, `app.js`) yang berjalan via `file://` tanpa build tool atau framework. Urutan pengerjaan mengikuti dependency: struktur file → data layer (StorageManager, Validator, Calculator) → UI layer (UIRenderer) → event handling (EventHandler) → styling responsif → integrasi & wiring.

## Tasks

- [x] 1. Buat struktur file dan skeleton HTML
  - [x] 1.1 Buat `index.html` dengan struktur layout lengkap
    - Buat file `index.html` dengan semua section: `<header>`, `<main>`, `#budget-section`, `#expense-section`, `#summary-section`
    - Tambahkan `<div id="toast-container">` dan `<div id="confirm-modal">` sebagai overlay
    - Sertakan semua form (`#budget-form`, `#expense-form`) dengan field, error span, dan submit button
    - Tambahkan `<link rel="stylesheet" href="style.css">` dan `<script src="app.js">` (deferred)
    - _Requirements: 1.1, 2.1, 3.1, 5.5, 5.6_
  - [x] 1.2 Buat `style.css` dengan CSS variables dan reset dasar
    - Definisikan semua custom properties di `:root` (color palette, spacing, radius) sesuai desain
    - Tambahkan CSS reset minimal (`box-sizing`, `margin`, `padding`)
    - Pastikan file dapat di-load via `file://` tanpa external font import yang bisa diblokir
    - _Requirements: 5.1, 5.2, 5.6_
  - [x] 1.3 Buat `app.js` dengan skeleton namespace dan CONFIG
    - Definisikan `CONFIG` object dengan `KEYS` (`ebe_budgets`, `ebe_expenses`) dan `LIMITS`
    - Buat skeleton kosong untuk semua namespace: `StorageManager`, `Validator`, `Calculator`, `UIRenderer`, `EventHandler`, `AppState`, `App`
    - Tambahkan fungsi `generateId()` untuk UUID v4
    - _Requirements: 4.3, TC-1_

- [x] 2. Implementasi StorageManager
  - [x] 2.1 Implementasi `StorageManager.isAvailable()`, `loadBudgets()`, dan `saveBudgets()`
    - Tulis `isAvailable()` menggunakan try/catch dengan test key `__ebe_test__`
    - Tulis `loadBudgets()` dengan penanganan `null` return, `JSON.parse`, array validation, dan `SyntaxError` recovery
    - Tulis `saveBudgets(budgets)` dengan `JSON.stringify` dan error wrapping ke `StorageError`
    - Definisikan class `StorageError extends Error`
    - _Requirements: 4.1, 4.3, 4.5, 4.6_
  - [x] 2.2 Implementasi `StorageManager.loadExpenses()`, `saveExpenses()`, dan `clearAll()`
    - Tulis `loadExpenses()` dan `saveExpenses(expenses)` dengan pola yang sama seperti budget
    - Tulis `clearAll()` menggunakan `localStorage.removeItem` untuk kedua key, wrapped dalam try/catch
    - _Requirements: 4.1, 4.3, 6.3, 6.6_
  - [ ]* 2.3 Tulis property test untuk StorageManager — Property 1: Budget Save Round-Trip
    - **Property 1: Budget Save Round-Trip**
    - Gunakan fast-check `fc.record` untuk generate budget object random dengan semua field valid
    - Verifikasi `loadBudgets()[0]` menghasilkan objek identik setelah `saveBudgets([budget])`
    - **Validates: Requirements 1.2, 4.3, 4.4**
  - [ ]* 2.4 Tulis property test untuk StorageManager — Property 11: JSON Storage Valid
    - **Property 11: JSON Storage is Always Valid and Parseable**
    - Verifikasi bahwa hasil `localStorage.getItem` setelah `saveBudgets` / `saveExpenses` selalu parseable oleh `JSON.parse()`
    - **Validates: Requirements 4.3**
  - [ ]* 2.5 Tulis property test untuk StorageManager — Property 12: Reset Clears All Data
    - **Property 12: Reset Clears All Data**
    - Verifikasi `loadBudgets()` dan `loadExpenses()` return `[]` setelah `clearAll()` pada state apapun
    - **Validates: Requirements 6.3**

- [x] 3. Implementasi Validator
  - [x] 3.1 Implementasi `Validator.validateCategory()` dan `Validator.validateBudgetAmount()`
    - Tulis `validateCategory(name)`: trim, cek kosong, cek panjang > 50, return `{ valid, error }`
    - Tulis `validateBudgetAmount(value)`: cek NaN, Infinity, <= 0, > 999999999.99, return `{ valid, error }`
    - _Requirements: 1.6, 1.7_
  - [ ]* 3.2 Tulis property test untuk Validator — Property 4: Budget Amount Validation
    - **Property 4: Budget Amount Validation Rejects Invalid Inputs**
    - Gunakan fast-check untuk generate angka di luar range [0.01, 999999999.99] dan verifikasi selalu return invalid
    - Generate angka dalam range dan verifikasi selalu return valid
    - **Validates: Requirements 1.7**
  - [ ]* 3.3 Tulis property test untuk Validator — Property 5: Category Name Validation
    - **Property 5: Category Name Validation**
    - Generate string kosong / whitespace-only → harus return invalid
    - Generate string 1–50 karakter non-whitespace → harus return valid
    - Generate string > 50 karakter → harus return invalid
    - **Validates: Requirements 1.6**
  - [x] 3.4 Implementasi `Validator.validateExpense()` dan `Validator.validateExpenseName()`
    - Tulis `validateExpenseName(name)`: trim, cek kosong, cek panjang > 100
    - Tulis `validateExpense({ name, amount, categoryId, date })`: aggregate validasi semua field, return array error atau `{ valid: true }`
    - _Requirements: 2.7_
  - [ ]* 3.5 Tulis property test untuk Validator — Property 7: Expense Validation Rejects Invalid Inputs
    - **Property 7: Expense Validation Rejects Invalid Inputs**
    - Generate kombinasi expense dengan minimal satu field invalid, verifikasi selalu menghasilkan minimal satu error
    - **Validates: Requirements 2.7**

- [x] 4. Implementasi Calculator
  - [x] 4.1 Implementasi `Calculator.calcBalance()` dan `Calculator.calcTotalExpenseForCategory()`
    - Tulis `calcBalance(budgetAmount, expenseAmounts)`: return `budgetAmount - sum(expenseAmounts)`
    - Tulis `calcTotalExpenseForCategory(categoryId, expenses)`: filter + reduce
    - _Requirements: 3.2_
  - [ ]* 4.2 Tulis property test untuk Calculator — Property 8: Balance Calculation Correctness
    - **Property 8: Balance Calculation Correctness**
    - Generate float budget dan array integer expense, verifikasi `calcBalance` = `B - sum(expenses)` dengan toleransi 0.001
    - **Validates: Requirements 3.2**
  - [x] 4.3 Implementasi `Calculator.calcOverallTotals()`
    - Tulis `calcOverallTotals(budgets, expenses)`: return `{ totalBudget, totalExpenses, totalBalance }`
    - `totalBudget` = sum semua `budget.amount`, `totalExpenses` = sum semua `expense.amount`, `totalBalance` = totalBudget - totalExpenses
    - _Requirements: 3.5_
  - [ ]* 4.4 Tulis property test untuk Calculator — Property 10: Overall Totals Equal Sum of Category Totals
    - **Property 10: Overall Totals Equal Sum of Category Totals**
    - Generate array budgets dan expenses random, verifikasi `calcOverallTotals` konsisten dengan sum individual
    - **Validates: Requirements 3.5**

- [x] 5. Checkpoint — Verifikasi data layer
  - Pastikan semua unit di `StorageManager`, `Validator`, dan `Calculator` berfungsi benar.
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implementasi UIRenderer — render list dan dropdown
  - [x] 6.1 Implementasi `UIRenderer.renderBudgetList()`
    - Generate HTML `<li>` untuk setiap budget dengan nama, jumlah (formatted), dan tombol hapus (`data-id`)
    - Tampilkan empty state message jika tidak ada budget
    - _Requirements: 1.4, 3.6_
  - [ ]* 6.2 Tulis property test untuk UIRenderer — Property 2: Category Insertion Order Preserved
    - **Property 2: Category Insertion Order Preserved**
    - Generate N nama kategori berbeda dalam urutan tertentu, verifikasi list dirender dalam insertion order (ascending `createdAt`)
    - **Validates: Requirements 1.4**
  - [x] 6.3 Implementasi `UIRenderer.renderCategoryDropdown()`
    - Isi `<select>` di expense form dengan option dari budgets, diurutkan case-insensitive alphabetically
    - Tambahkan placeholder option disabled pertama
    - Nonaktifkan tombol submit expense form jika tidak ada kategori
    - _Requirements: 2.3, 2.8_
  - [ ]* 6.4 Tulis property test untuk UIRenderer — Property 6: Category Dropdown Alphabetically Sorted
    - **Property 6: Category Dropdown is Always Alphabetically Sorted**
    - Generate array nama kategori dengan urutan insertion acak, verifikasi opsi dropdown selalu muncul dalam urutan alfabet case-insensitive
    - **Validates: Requirements 2.3**
  - [x] 6.5 Implementasi `UIRenderer.renderExpenseList()`
    - Generate HTML `<li>` untuk setiap expense: nama item, jumlah, nama kategori, tanggal, tombol edit dan hapus
    - Urutkan expense by `date` descending
    - Tampilkan empty state jika tidak ada expense
    - _Requirements: 2.4_

- [x] 7. Implementasi UIRenderer — summary dan feedback
  - [x] 7.1 Implementasi `UIRenderer.renderBudgetSummary()`
    - Render kartu ringkasan per kategori: nama, budget, spent, balance
    - Terapkan class `balance-danger` jika balance negatif, `balance-safe` jika >= 0
    - Gunakan `Calculator.calcTotalExpenseForCategory` dan `Calculator.calcBalance`
    - _Requirements: 3.1, 3.2, 3.3, 3.4_
  - [ ]* 7.2 Tulis property test untuk UIRenderer — Property 9: Balance Visual Status
    - **Property 9: Balance Visual Status (Over / Under Budget)**
    - Verifikasi elemen balance memiliki `balance-danger` saat expenses > budget, `balance-safe` saat expenses <= budget
    - **Validates: Requirements 3.3, 3.4**
  - [x] 7.3 Implementasi `UIRenderer.renderOverallSummary()`
    - Render total budget, total expenses, total balance menggunakan `Calculator.calcOverallTotals`
    - Sembunyikan section ringkasan atau tampilkan pesan kosong jika tidak ada kategori
    - _Requirements: 3.5, 3.6_
  - [x] 7.4 Implementasi `UIRenderer.showError()`, `UIRenderer.clearErrors()`, dan `UIRenderer.showToast()`
    - Tulis `showError(fieldId, message)`: tambahkan class `field-error`, set `textContent`, set `role="alert"`
    - Tulis `clearErrors(formId)`: hapus semua `field-error` class dan kosongkan error spans
    - Tulis `showToast(message, type)`: tampilkan toast dengan animasi `slideUp`, auto-dismiss setelah 3 detik
    - _Requirements: 1.6, 1.7, 1.8, 2.7, 2.9, 4.5, 4.6, 6.6_
  - [x] 7.5 Implementasi `UIRenderer.showBanner()` dan `UIRenderer.renderAll()`
    - Tulis `showBanner(message, type)`: tampilkan sticky banner permanen di atas halaman untuk kondisi storage unavailable atau data rusak
    - Tulis `renderAll()`: panggil semua sub-renderer secara berurutan
    - _Requirements: 4.5, 4.6, 3.7, 3.8_

- [x] 8. Implementasi EventHandler
  - [x] 8.1 Implementasi `EventHandler.onBudgetFormSubmit()`
    - Baca nilai form, panggil `Validator.validateCategory` dan `Validator.validateBudgetAmount`
    - Jika invalid: tampilkan error via `UIRenderer.showError`, return
    - Jika valid: buat/update budget object, panggil `StorageManager.saveBudgets`, update `AppState`, re-render affected sections
    - Tangani `StorageError` dengan toast, jangan clear form
    - _Requirements: 1.2, 1.3, 1.6, 1.7, 1.8_
  - [x] 8.2 Implementasi `EventHandler.onDeleteCategory()`
    - Tampilkan `#confirm-modal` dengan peringatan cascade delete
    - Setelah konfirmasi: filter budgets dan expenses, panggil `saveBudgets` dan `saveExpenses`, update `AppState`, re-render
    - Tangani `StorageError` dengan toast
    - _Requirements: 1.5_
  - [ ]* 8.3 Tulis property test untuk EventHandler — Property 3: Category Delete Cascades to Expenses
    - **Property 3: Category Delete Cascades to Expenses**
    - Generate kategori dan set expense (sebagian milik kategori tersebut), hapus kategori, verifikasi tidak ada expense dengan `categoryId` yang dihapus tersisa
    - **Validates: Requirements 1.5**
  - [x] 8.4 Implementasi `EventHandler.onExpenseFormSubmit()`
    - Baca semua field form, panggil `Validator.validateExpense`
    - Jika invalid: tampilkan error per field, return
    - Jika valid dan `AppState.editingExpenseId !== null`: update expense yang ada; jika null: buat expense baru
    - Panggil `StorageManager.saveExpenses`, update `AppState`, re-render, clear form dan reset `editingExpenseId`
    - Tangani `StorageError` dengan toast, jangan clear form
    - _Requirements: 2.2, 2.4, 2.5, 2.7, 2.9_
  - [x] 8.5 Implementasi `EventHandler.onEditExpense()`
    - Isi semua field expense form dengan data expense yang dipilih
    - Set `AppState.editingExpenseId` ke id expense tersebut
    - Scroll ke expense form
    - _Requirements: 2.5_
  - [x] 8.6 Implementasi `EventHandler.onDeleteExpense()`
    - Tampilkan `#confirm-modal` sebelum menghapus
    - Setelah konfirmasi: filter expenses, panggil `saveExpenses`, update `AppState`, re-render
    - _Requirements: 2.6_
  - [x] 8.7 Implementasi `EventHandler.onResetAll()`
    - Tampilkan `#confirm-modal` dengan peringatan penghapusan seluruh data
    - Setelah konfirmasi: panggil `StorageManager.clearAll()`, reset `AppState`, re-render ke empty state
    - Jika dibatalkan: tutup modal, data tidak berubah
    - Tangani `StorageError` dengan toast
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_
  - [ ]* 8.8 Tulis property test untuk EventHandler — Property 13: Cancelled Reset Leaves Data Unchanged
    - **Property 13: Cancelled Reset Leaves Data Unchanged**
    - Generate state N budgets dan M expenses, simulasikan cancel reset, verifikasi panjang array dan semua field identik
    - **Validates: Requirements 6.5**

- [x] 9. Implementasi `App.init()` dan bootstrap
  - [x] 9.1 Implementasi `App.init()` dengan startup sequence dan storage availability check
    - Cek `StorageManager.isAvailable()` — jika false, tampilkan sticky banner dan nonaktifkan semua tombol save
    - Load budgets dan expenses via try/catch (tangani `StorageError` dan `SyntaxError` secara terpisah)
    - Set `AppState.budgets` dan `AppState.expenses`
    - Panggil `UIRenderer.renderAll()`
    - Tampilkan warning banner jika ada error load
    - Daftarkan semua event listeners via `EventHandler`
    - _Requirements: 3.7, 3.8, 4.2, 4.5, 4.6_
  - [x] 9.2 Daftarkan semua event listeners di `App.init()`
    - `DOMContentLoaded` untuk entry point
    - `submit` pada `#budget-form` → `onBudgetFormSubmit`
    - `submit` pada `#expense-form` → `onExpenseFormSubmit`
    - Delegated click pada `#budget-list` untuk tombol delete kategori → `onDeleteCategory`
    - Delegated click pada `#expense-list` untuk tombol edit → `onEditExpense` dan delete → `onDeleteExpense`
    - Click pada tombol Reset All → `onResetAll`
    - Click pada tombol konfirmasi dan batal modal → handler confirm-modal
    - _Requirements: 1.5, 2.5, 2.6, 6.1_

- [x] 10. Checkpoint — Verifikasi fungsionalitas inti
  - Buka `index.html` di browser via `file://`, buat kategori, tambah expense, verifikasi summary, hapus data, refresh halaman untuk cek persistensi.
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Styling lengkap dan responsif
  - [x] 11.1 Style layout utama: header, main grid, dan sections
    - Implementasi grid responsif (`grid-template-areas`) dengan breakpoint 768px dan 1024px
    - Style `<header>` dengan judul app dan tombol Reset
    - Pastikan tidak ada overflow atau konten terpotong pada lebar ≥320px
    - _Requirements: 5.3, 5.5_
  - [x] 11.2 Style form, input, button, dan error states
    - Style semua `<input>`, `<select>`, `<label>` dengan CSS variables
    - Tambahkan style `.field-error` untuk border merah pada field dengan error
    - Style tombol submit dengan hover dan active transition (< 100ms)
    - _Requirements: 5.1, 5.4_
  - [x] 11.3 Style budget list, expense list, dan kartu summary
    - Style `<li>` budget dan expense sebagai kartu dengan shadow dan radius
    - Style `Budget_Summary` card dengan `.balance-danger` (merah) dan `.balance-safe` (hijau)
    - Style `Overall Summary` section
    - _Requirements: 3.3, 3.4, 5.1, 5.3_
  - [x] 11.4 Style toast notification dan confirm modal
    - Implementasi `.toast` dengan `position: fixed`, animasi `slideUp`, dan variasi warna success/error
    - Style `#confirm-modal` sebagai overlay dengan backdrop
    - _Requirements: 5.4_
  - [x] 11.5 Verifikasi aksesibilitas dan kontras warna
    - Verifikasi semua teks utama memenuhi kontras minimum WCAG AA 4.5:1 menggunakan CSS variables yang sudah didefinisikan
    - Pastikan semua form field memiliki `<label>` yang benar, tombol memiliki teks yang deskriptif
    - Pastikan error messages memiliki `role="alert"` untuk screen reader
    - _Requirements: 5.2, TC-3_

- [x] 12. Final checkpoint — Integrasi dan validasi menyeluruh
  - Buka `index.html` via `file://` di Chrome, Firefox, dan Edge untuk verifikasi cross-browser.
  - Verifikasi semua 6 requirements: manajemen budget, pencatatan expense, ringkasan, persistensi, tampilan, dan reset.
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks bertanda `*` adalah opsional (property-based tests) dan dapat dilewati untuk MVP yang lebih cepat
- Setiap task mereferensikan requirements spesifik untuk keterlacakan
- Checkpoint memastikan validasi inkremental sebelum melanjutkan ke layer berikutnya
- Tidak ada test runner setup yang diperlukan (NFR-1) — test tasks bersifat opsional
- Aplikasi harus berjalan via `file://` tanpa server: hindari ES Module syntax (`import/export`) di `app.js` karena CORS restriction di beberapa browser pada protokol `file://`
- Gunakan namespace pattern (`const StorageManager = { ... }`) bukan ES Modules

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1", "3.4", "4.1", "4.3"] },
    { "id": 3, "tasks": ["2.3", "2.4", "2.5", "3.2", "3.3", "3.5", "4.2", "4.4"] },
    { "id": 4, "tasks": ["6.1", "6.3", "6.5", "7.1", "7.3", "7.4", "7.5"] },
    { "id": 5, "tasks": ["6.2", "6.4", "7.2"] },
    { "id": 6, "tasks": ["8.1", "8.2", "8.4", "8.5", "8.6", "8.7"] },
    { "id": 7, "tasks": ["8.3", "8.8", "9.1", "9.2"] },
    { "id": 8, "tasks": ["11.1", "11.2", "11.3", "11.4", "11.5"] }
  ]
}
```
