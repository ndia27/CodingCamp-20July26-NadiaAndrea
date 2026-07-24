'use strict';

// =============================================================================
// CONFIG
// =============================================================================

const CONFIG = {
  KEYS: {
    BUDGETS: 'ebe_budgets',
    EXPENSES: 'ebe_expenses',
  },
  LIMITS: {
    CATEGORY_NAME_MAX: 50,
    EXPENSE_NAME_MAX: 100,
    BUDGET_AMOUNT_MIN: 0.01,
    BUDGET_AMOUNT_MAX: 999999999.99,
    EXPENSE_AMOUNT_MIN: 1,
    EXPENSE_AMOUNT_MAX: 999999999,
  },
};

// =============================================================================
// StorageError
// =============================================================================

class StorageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'StorageError';
  }
}

// =============================================================================
// generateId — UUID v4
// Uses crypto.randomUUID() when available, falls back to Math.random-based UUID
// =============================================================================

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback: Math.random-based UUID v4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// =============================================================================
// AppState — in-memory state, synced with localStorage after each write
// =============================================================================

const AppState = {
  budgets: [],
  expenses: [],
  editingExpenseId: null,
  pendingAction: null, // for confirm modal
};

// =============================================================================
// StorageManager — all localStorage access is mediated through this namespace
// =============================================================================

const StorageManager = {
  /**
   * Checks whether localStorage is available in this environment.
   * @returns {boolean}
   */
  isAvailable() {
    try {
      localStorage.setItem('__ebe_test__', '1');
      localStorage.removeItem('__ebe_test__');
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Reads all budgets from localStorage.
   * @returns {Budget[]} Empty array if no data.
   * @throws {StorageError} If localStorage is unavailable.
   */
  loadBudgets() {
    try {
      const raw = localStorage.getItem(CONFIG.KEYS.BUDGETS);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (err) {
      if (err instanceof SyntaxError) {
        console.warn('[StorageManager] Corrupted budget data, resetting.', err);
        return [];
      }
      throw new StorageError('Failed to load budgets: ' + err.message);
    }
  },

  /**
   * Writes the full budgets array to localStorage (snapshot write).
   * @param {Budget[]} budgets
   * @throws {StorageError} If write fails (quota exceeded, etc.).
   */
  saveBudgets(budgets) {
    try {
      localStorage.setItem(CONFIG.KEYS.BUDGETS, JSON.stringify(budgets));
    } catch (err) {
      throw new StorageError('Failed to save budgets: ' + err.message);
    }
  },

  /**
   * Reads all expenses from localStorage.
   * @returns {Expense[]} Empty array if no data.
   * @throws {StorageError} If localStorage is unavailable.
   */
  loadExpenses() {
    try {
      const raw = localStorage.getItem(CONFIG.KEYS.EXPENSES);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (err) {
      if (err instanceof SyntaxError) {
        console.warn('[StorageManager] Corrupted expense data, resetting.', err);
        return [];
      }
      throw new StorageError('Failed to load expenses: ' + err.message);
    }
  },

  /**
   * Writes the full expenses array to localStorage (snapshot write).
   * @param {Expense[]} expenses
   * @throws {StorageError} If write fails.
   */
  saveExpenses(expenses) {
    try {
      localStorage.setItem(CONFIG.KEYS.EXPENSES, JSON.stringify(expenses));
    } catch (err) {
      throw new StorageError('Failed to save expenses: ' + err.message);
    }
  },

  /**
   * Removes all app data from localStorage.
   * @throws {StorageError} If the remove operation fails.
   */
  clearAll() {
    try {
      localStorage.removeItem(CONFIG.KEYS.BUDGETS);
      localStorage.removeItem(CONFIG.KEYS.EXPENSES);
    } catch (err) {
      throw new StorageError('Failed to clear data: ' + err.message);
    }
  },
};

// =============================================================================
// Validator — stateless input validation, never throws, always returns result
// =============================================================================

const Validator = {
  /**
   * Validates a category name.
   * @param {string} name
   * @returns {{ valid: boolean, error: string|null }}
   */
  validateCategory(name) {
    const trimmed = (typeof name === 'string') ? name.trim() : '';
    if (trimmed.length === 0) {
      return { valid: false, error: 'Category name cannot be empty.' };
    }
    if (trimmed.length > CONFIG.LIMITS.CATEGORY_NAME_MAX) {
      return { valid: false, error: `Category name must be ${CONFIG.LIMITS.CATEGORY_NAME_MAX} characters or fewer.` };
    }
    return { valid: true, error: null };
  },

  /**
   * Validates a budget amount.
   * @param {*} value
   * @returns {{ valid: boolean, error: string|null }}
   */
  validateBudgetAmount(value) {
    if (value === '' || value === null || value === undefined) {
      return { valid: false, error: 'Budget amount is required.' };
    }
    const num = parseFloat(value);
    if (isNaN(num) || !isFinite(num)) {
      return { valid: false, error: 'Budget amount must be a valid number.' };
    }
    if (num <= 0) {
      return { valid: false, error: 'Budget amount must be greater than zero.' };
    }
    if (num < CONFIG.LIMITS.BUDGET_AMOUNT_MIN) {
      return { valid: false, error: `Budget amount must be at least ${CONFIG.LIMITS.BUDGET_AMOUNT_MIN}.` };
    }
    if (num > CONFIG.LIMITS.BUDGET_AMOUNT_MAX) {
      return { valid: false, error: `Budget amount cannot exceed ${CONFIG.LIMITS.BUDGET_AMOUNT_MAX.toLocaleString()}.` };
    }
    return { valid: true, error: null };
  },

  /**
   * Validates an expense item name.
   * @param {string} name
   * @returns {{ valid: boolean, error: string|null }}
   */
  validateExpenseName(name) {
    const trimmed = (typeof name === 'string') ? name.trim() : '';
    if (trimmed.length === 0) {
      return { valid: false, error: 'Item name cannot be empty.' };
    }
    if (trimmed.length > CONFIG.LIMITS.EXPENSE_NAME_MAX) {
      return { valid: false, error: `Item name must be ${CONFIG.LIMITS.EXPENSE_NAME_MAX} characters or fewer.` };
    }
    return { valid: true, error: null };
  },

  /**
   * Validates all fields of an expense object.
   * @param {{ name: string, amount: *, categoryId: string, date: string }} expense
   * @returns {{ valid: boolean, errors: Object }}
   */
  validateExpense({ name, amount, categoryId, date }) {
    const errors = {};

    const nameResult = Validator.validateExpenseName(name);
    if (!nameResult.valid) errors['expense-name'] = nameResult.error;

    const num = parseFloat(amount);
    if (amount === '' || amount === null || amount === undefined) {
      errors['expense-amount'] = 'Amount is required.';
    } else if (isNaN(num) || !isFinite(num)) {
      errors['expense-amount'] = 'Amount must be a valid number.';
    } else if (num <= 0) {
      errors['expense-amount'] = 'Amount must be greater than zero.';
    } else if (num < CONFIG.LIMITS.EXPENSE_AMOUNT_MIN) {
      errors['expense-amount'] = `Amount must be at least ${CONFIG.LIMITS.EXPENSE_AMOUNT_MIN}.`;
    } else if (num > CONFIG.LIMITS.EXPENSE_AMOUNT_MAX) {
      errors['expense-amount'] = `Amount cannot exceed ${CONFIG.LIMITS.EXPENSE_AMOUNT_MAX.toLocaleString()}.`;
    }

    if (!categoryId || categoryId === '') {
      errors['expense-category'] = 'Please select a category.';
    }

    if (!date || date === '') {
      errors['expense-date'] = 'Date is required.';
    }

    const valid = Object.keys(errors).length === 0;
    return { valid, errors };
  },
};

// =============================================================================
// Calculator — pure functions for balance and totals calculation
// =============================================================================

const Calculator = {
  /**
   * Calculates the balance for a single category.
   * @param {number} budgetAmount
   * @param {number[]} expenseAmounts
   * @returns {number} budgetAmount - sum(expenseAmounts)
   */
  calcBalance(budgetAmount, expenseAmounts) {
    const total = expenseAmounts.reduce(function(sum, amt) { return sum + amt; }, 0);
    return budgetAmount - total;
  },

  /**
   * Sums all expense amounts belonging to a given category.
   * @param {string} categoryId
   * @param {Expense[]} expenses
   * @returns {number}
   */
  calcTotalExpenseForCategory(categoryId, expenses) {
    return expenses
      .filter(function(e) { return e.categoryId === categoryId; })
      .reduce(function(sum, e) { return sum + e.amount; }, 0);
  },

  /**
   * Calculates overall totals across all categories.
   * @param {Budget[]} budgets
   * @param {Expense[]} expenses
   * @returns {{ totalBudget: number, totalExpenses: number, totalBalance: number }}
   */
  calcOverallTotals(budgets, expenses) {
    const totalBudget = budgets.reduce(function(sum, b) { return sum + b.amount; }, 0);
    const totalExpenses = expenses.reduce(function(sum, e) { return sum + e.amount; }, 0);
    const totalBalance = totalBudget - totalExpenses;
    return { totalBudget, totalExpenses, totalBalance };
  },
};

// =============================================================================
// UIRenderer — renders DOM from AppState, never reads from localStorage directly
// =============================================================================

const UIRenderer = {
  /**
   * Renders the budget list into #budget-list.
   * Shows empty state message if no budgets.
   */
  renderBudgetList() {
    const container = document.getElementById('budget-list');
    if (AppState.budgets.length === 0) {
      container.innerHTML = '<li class="empty-state">No categories yet. Create your first budget above!</li>';
      return;
    }
    container.innerHTML = AppState.budgets.map(function(budget) {
      return `
    <li class="budget-item" data-id="${budget.id}">
      <div class="budget-info">
        <span class="budget-name">${budget.name}</span>
        <span class="budget-amount">Rp ${budget.amount.toLocaleString('id-ID')}</span>
      </div>
      <button type="button" class="btn-delete" data-id="${budget.id}" aria-label="Delete ${budget.name}" onclick="EventHandler.onDeleteCategory('${budget.id}')">✕</button>
    </li>
  `;
    }).join('');
  },

  /**
   * Renders the expense list into #expense-list, sorted by date descending.
   * Shows empty state message if no expenses.
   */
  renderExpenseList() {
    const container = document.getElementById('expense-list');
    if (AppState.expenses.length === 0) {
      container.innerHTML = '<li class="empty-state">No expenses recorded yet.</li>';
      return;
    }

    // Sort by date descending (most recent first)
    const sorted = AppState.expenses.slice().sort(function(a, b) {
      return new Date(b.date) - new Date(a.date);
    });

    container.innerHTML = sorted.map(function(expense) {
      const budget = AppState.budgets.find(function(b) { return b.id === expense.categoryId; });
      const categoryName = budget ? budget.name : 'Unknown';
      const dateFormatted = new Date(expense.date).toLocaleDateString('id-ID');

      return `
    <li class="expense-item" data-id="${expense.id}">
      <div class="expense-info">
        <div class="expense-name">${expense.name}</div>
        <div class="expense-meta">
          <span class="expense-category">${categoryName}</span>
          <span class="expense-date">${dateFormatted}</span>
        </div>
        <div class="expense-amount">Rp ${expense.amount.toLocaleString('id-ID')}</div>
      </div>
      <div class="expense-actions">
        <button type="button" class="btn-edit" data-id="${expense.id}" aria-label="Edit ${expense.name}" onclick="EventHandler.onEditExpense('${expense.id}')">✎</button>
        <button type="button" class="btn-delete" data-id="${expense.id}" aria-label="Delete ${expense.name}" onclick="EventHandler.onDeleteExpense('${expense.id}')">✕</button>
      </div>
    </li>
  `;
    }).join('');
  },

  /**
   * Renders the per-category budget summary cards into #budget-summary.
   * Applies balance-danger / balance-safe CSS classes based on balance sign.
   */
  renderBudgetSummary() {
    const container = document.getElementById('budget-summary');
    if (AppState.budgets.length === 0) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = AppState.budgets.map(function(budget) {
      const totalExpense = Calculator.calcTotalExpenseForCategory(budget.id, AppState.expenses);
      const balance = budget.amount - totalExpense;
      const balanceClass = balance < 0 ? 'balance-danger' : 'balance-safe';

      return `
        <div class="summary-card" data-id="${budget.id}">
          <div class="summary-header">
            <h3 class="summary-category">${budget.name}</h3>
          </div>
          <div class="summary-body">
            <div class="summary-row">
              <span>Budget:</span>
              <span>Rp ${budget.amount.toLocaleString('id-ID')}</span>
            </div>
            <div class="summary-row">
              <span>Spent:</span>
              <span>Rp ${totalExpense.toLocaleString('id-ID')}</span>
            </div>
            <div class="summary-row summary-balance">
              <span>Balance:</span>
              <span class="${balanceClass}">Rp ${balance.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  /**
   * Renders the overall totals summary into #overall-summary.
   * Hides section or shows empty message if no budgets.
   */
  renderOverallSummary() {
    const container = document.getElementById('overall-summary');
    if (AppState.budgets.length === 0) {
      container.innerHTML = '<p class="empty-state">Add budget categories to see overall summary.</p>';
      return;
    }

    const totals = Calculator.calcOverallTotals(AppState.budgets, AppState.expenses);
    const balanceClass = totals.totalBalance < 0 ? 'balance-danger' : 'balance-safe';

    container.innerHTML = `
      <div class="overall-card">
        <h3>📊 Overall Summary</h3>
        <div class="overall-row">
          <span>Total Budget:</span>
          <span>Rp ${totals.totalBudget.toLocaleString('id-ID')}</span>
        </div>
        <div class="overall-row">
          <span>Total Spent:</span>
          <span>Rp ${totals.totalExpenses.toLocaleString('id-ID')}</span>
        </div>
        <div class="overall-row overall-balance">
          <span>Total Balance:</span>
          <span class="${balanceClass}">Rp ${totals.totalBalance.toLocaleString('id-ID')}</span>
        </div>
      </div>
    `;
  },

  /**
   * Populates the category <select> in the expense form, sorted alphabetically.
   * Disables the submit button if no categories are available.
   */
  renderCategoryDropdown() {
    const select = document.getElementById('expense-category');
    const submitBtn = document.getElementById('expense-submit-btn');

    // Sort budgets alphabetically (case-insensitive)
    const sorted = AppState.budgets.slice().sort(function(a, b) {
      return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });

    // Build options HTML
    const optionsHTML = sorted.map(function(budget) {
      return `<option value="${budget.id}">${budget.name}</option>`;
    }).join('');

    // Update select — always keep the placeholder as the first (disabled) option
    select.innerHTML = '<option value="" disabled selected>-- Select a category --</option>' + optionsHTML;

    // Enable/disable submit button based on whether any categories exist
    if (AppState.budgets.length === 0) {
      submitBtn.disabled = true;
    } else {
      submitBtn.disabled = false;
    }
  },

  /**
   * Adds a field-error class and sets an error message for a form field.
   * @param {string} fieldId
   * @param {string} message
   */
  showError(fieldId, message) {
    const field = document.getElementById(fieldId);
    const errorEl = document.getElementById(fieldId + '-error');
    if (field) field.classList.add('field-error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.setAttribute('role', 'alert');
    }
  },

  /**
   * Removes all field-error classes and clears error text within a form.
   * @param {string} formId
   */
  clearErrors(formId) {
    const form = document.getElementById(formId);
    if (!form) return;
    form.querySelectorAll('.field-error').forEach(function(el) {
      el.classList.remove('field-error');
    });
    form.querySelectorAll('[id$="-error"]').forEach(function(el) {
      el.textContent = '';
    });
  },

  /**
   * Shows a toast notification that auto-dismisses after 3 seconds.
   * @param {string} message
   * @param {'success'|'error'} type
   */
  showToast(message, type) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast toast-' + (type || 'success');
    toast.textContent = message;
    toast.setAttribute('role', 'status');
    container.appendChild(toast);
    setTimeout(function() {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3000);
  },

  /**
   * Shows a persistent sticky banner at the top of the page.
   * Used for storage unavailable or corrupted data warnings.
   * @param {string} message
   * @param {'warning'|'error'} type
   */
  showBanner(message, type) {
    const banner = document.getElementById('storage-banner');
    if (!banner) return;
    banner.textContent = message;
    banner.className = 'storage-banner banner-' + (type || 'warning');
    banner.classList.remove('hidden');
  },

  /**
   * Calls all sub-renderers in sequence to fully repaint the UI from AppState.
   */
  renderAll() {
    UIRenderer.renderBudgetList();
    UIRenderer.renderCategoryDropdown();
    UIRenderer.renderExpenseList();
    UIRenderer.renderBudgetSummary();
    UIRenderer.renderOverallSummary();
  },
};

// =============================================================================
// EventHandler — all DOM event listeners; delegates to Validator, StorageManager,
//                Calculator, UIRenderer, and AppState
// =============================================================================

const EventHandler = {
  /**
   * Handles Budget_Form submit: validates, saves, updates AppState, re-renders.
   * @param {Event} event
   */
  onBudgetFormSubmit(event) {
    event.preventDefault();
    UIRenderer.clearErrors('budget-form');

    const nameInput = document.getElementById('category-name');
    const amountInput = document.getElementById('budget-amount');
    const name = nameInput.value;
    const amount = amountInput.value;

    const nameResult = Validator.validateCategory(name);
    const amountResult = Validator.validateBudgetAmount(amount);

    let hasError = false;
    if (!nameResult.valid) {
      UIRenderer.showError('category-name', nameResult.error);
      hasError = true;
    }
    if (!amountResult.valid) {
      UIRenderer.showError('budget-amount', amountResult.error);
      hasError = true;
    }
    if (hasError) return;

    // Check if category with same name already exists (case-insensitive)
    const trimmedName = name.trim();
    const existing = AppState.budgets.find(function(b) {
      return b.name.toLowerCase() === trimmedName.toLowerCase();
    });

    let updatedBudgets;
    if (existing) {
      // Update existing budget amount
      updatedBudgets = AppState.budgets.map(function(b) {
        if (b.id === existing.id) {
          return Object.assign({}, b, { amount: parseFloat(amount) });
        }
        return b;
      });
    } else {
      // Create new budget
      const newBudget = {
        id: generateId(),
        name: trimmedName,
        amount: parseFloat(amount),
        createdAt: new Date().toISOString(),
      };
      updatedBudgets = AppState.budgets.concat([newBudget]);
    }

    try {
      StorageManager.saveBudgets(updatedBudgets);
      AppState.budgets = updatedBudgets;
      UIRenderer.renderAll();
      document.getElementById('budget-form').reset();
      UIRenderer.showToast('Budget saved successfully!', 'success');
    } catch (err) {
      UIRenderer.showToast('Failed to save budget: ' + err.message, 'error');
    }
  },

  /**
   * Handles delete-category button click: shows confirm modal, then cascades delete.
   * @param {string} categoryId
   */
  onDeleteCategory(categoryId) {
    const budget = AppState.budgets.find(function(b) { return b.id === categoryId; });
    if (!budget) return;

    const modal = document.getElementById('confirm-modal');
    const title = document.getElementById('modal-title');
    const message = document.getElementById('modal-message');
    const confirmBtn = document.getElementById('modal-confirm-btn');
    const cancelBtn = document.getElementById('modal-cancel-btn');

    title.textContent = 'Delete Category';
    message.textContent = 'Are you sure you want to delete "' + budget.name + '"? All expenses in this category will also be deleted. This action cannot be undone.';
    modal.classList.remove('hidden');

    function cleanup() {
      modal.classList.add('hidden');
      confirmBtn.removeEventListener('click', onConfirm);
      cancelBtn.removeEventListener('click', onCancel);
    }

    function onConfirm() {
      cleanup();
      const updatedBudgets = AppState.budgets.filter(function(b) { return b.id !== categoryId; });
      const updatedExpenses = AppState.expenses.filter(function(e) { return e.categoryId !== categoryId; });
      try {
        StorageManager.saveBudgets(updatedBudgets);
        StorageManager.saveExpenses(updatedExpenses);
        AppState.budgets = updatedBudgets;
        AppState.expenses = updatedExpenses;
        UIRenderer.renderAll();
        UIRenderer.showToast('Category deleted.', 'success');
      } catch (err) {
        UIRenderer.showToast('Failed to delete category: ' + err.message, 'error');
      }
    }

    function onCancel() {
      cleanup();
    }

    confirmBtn.addEventListener('click', onConfirm);
    cancelBtn.addEventListener('click', onCancel);
  },

  /**
   * Handles Expense_Form submit: validates, creates or updates expense, re-renders.
   * @param {Event} event
   */
  onExpenseFormSubmit(event) {
    event.preventDefault();
    UIRenderer.clearErrors('expense-form');

    const name = document.getElementById('expense-name').value;
    const amount = document.getElementById('expense-amount').value;
    const categoryId = document.getElementById('expense-category').value;
    const date = document.getElementById('expense-date').value;

    const result = Validator.validateExpense({ name, amount, categoryId, date });

    if (!result.valid) {
      Object.keys(result.errors).forEach(function(fieldId) {
        UIRenderer.showError(fieldId, result.errors[fieldId]);
      });
      return;
    }

    let updatedExpenses;
    if (AppState.editingExpenseId) {
      // Update existing expense
      updatedExpenses = AppState.expenses.map(function(e) {
        if (e.id === AppState.editingExpenseId) {
          return Object.assign({}, e, {
            name: name.trim(),
            amount: parseFloat(amount),
            categoryId: categoryId,
            date: date,
          });
        }
        return e;
      });
    } else {
      // Create new expense
      const newExpense = {
        id: generateId(),
        name: name.trim(),
        amount: parseFloat(amount),
        categoryId: categoryId,
        date: date,
        createdAt: new Date().toISOString(),
      };
      updatedExpenses = AppState.expenses.concat([newExpense]);
    }

    try {
      StorageManager.saveExpenses(updatedExpenses);
      AppState.expenses = updatedExpenses;
      AppState.editingExpenseId = null;
      UIRenderer.renderAll();
      document.getElementById('expense-form').reset();
      // Re-render dropdown to restore placeholder selection
      UIRenderer.renderCategoryDropdown();
      document.getElementById('expense-submit-btn').textContent = 'Add Expense';
      UIRenderer.showToast('Expense saved!', 'success');
    } catch (err) {
      UIRenderer.showToast('Failed to save expense: ' + err.message, 'error');
    }
  },

  /**
   * Handles edit-expense button click: populates form with existing expense data.
   * @param {string} expenseId
   */
  onEditExpense(expenseId) {
    const expense = AppState.expenses.find(function(e) { return e.id === expenseId; });
    if (!expense) return;

    AppState.editingExpenseId = expenseId;

    document.getElementById('expense-name').value = expense.name;
    document.getElementById('expense-amount').value = expense.amount;
    document.getElementById('expense-date').value = expense.date;

    // Re-render dropdown first to ensure options are populated
    UIRenderer.renderCategoryDropdown();
    document.getElementById('expense-category').value = expense.categoryId;

    // Update submit button label
    document.getElementById('expense-submit-btn').textContent = 'Update Expense';

    // Scroll to form
    document.getElementById('expense-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  /**
   * Handles delete-expense button click: shows confirm modal, then removes expense.
   * @param {string} expenseId
   */
  onDeleteExpense(expenseId) {
    const expense = AppState.expenses.find(function(e) { return e.id === expenseId; });
    if (!expense) return;

    const modal = document.getElementById('confirm-modal');
    const title = document.getElementById('modal-title');
    const message = document.getElementById('modal-message');
    const confirmBtn = document.getElementById('modal-confirm-btn');
    const cancelBtn = document.getElementById('modal-cancel-btn');

    title.textContent = 'Delete Expense';
    message.textContent = 'Are you sure you want to delete "' + expense.name + '"? This action cannot be undone.';
    modal.classList.remove('hidden');

    function cleanup() {
      modal.classList.add('hidden');
      confirmBtn.removeEventListener('click', onConfirm);
      cancelBtn.removeEventListener('click', onCancel);
    }

    function onConfirm() {
      cleanup();
      const updatedExpenses = AppState.expenses.filter(function(e) { return e.id !== expenseId; });
      try {
        StorageManager.saveExpenses(updatedExpenses);
        AppState.expenses = updatedExpenses;
        // If currently editing this expense, reset edit mode
        if (AppState.editingExpenseId === expenseId) {
          AppState.editingExpenseId = null;
          document.getElementById('expense-form').reset();
          document.getElementById('expense-submit-btn').textContent = 'Add Expense';
        }
        UIRenderer.renderAll();
        UIRenderer.showToast('Expense deleted.', 'success');
      } catch (err) {
        UIRenderer.showToast('Failed to delete expense: ' + err.message, 'error');
      }
    }

    function onCancel() {
      cleanup();
    }

    confirmBtn.addEventListener('click', onConfirm);
    cancelBtn.addEventListener('click', onCancel);
  },

  /**
   * Handles Reset All Data: shows confirm modal, clears storage, resets AppState, re-renders.
   */
  onResetAll() {
    const modal = document.getElementById('confirm-modal');
    const title = document.getElementById('modal-title');
    const message = document.getElementById('modal-message');
    const confirmBtn = document.getElementById('modal-confirm-btn');
    const cancelBtn = document.getElementById('modal-cancel-btn');

    title.textContent = 'Reset All Data';
    message.textContent = 'Are you sure you want to delete ALL budget categories and expenses? This action is permanent and cannot be undone.';
    modal.classList.remove('hidden');

    function cleanup() {
      modal.classList.add('hidden');
      confirmBtn.removeEventListener('click', onConfirm);
      cancelBtn.removeEventListener('click', onCancel);
    }

    function onConfirm() {
      cleanup();
      try {
        StorageManager.clearAll();
        AppState.budgets = [];
        AppState.expenses = [];
        AppState.editingExpenseId = null;
        document.getElementById('budget-form').reset();
        document.getElementById('expense-form').reset();
        document.getElementById('expense-submit-btn').textContent = 'Add Expense';
        UIRenderer.renderAll();
        UIRenderer.showToast('All data has been reset.', 'success');
      } catch (err) {
        UIRenderer.showToast('Failed to reset data: ' + err.message, 'error');
      }
    }

    function onCancel() {
      cleanup();
    }

    confirmBtn.addEventListener('click', onConfirm);
    cancelBtn.addEventListener('click', onCancel);
  },
};

// =============================================================================
// App — entry point and bootstrap
// =============================================================================

const App = {
  /**
   * Initialises the application:
   * 1. Checks localStorage availability
   * 2. Loads data from localStorage (with error recovery)
   * 3. Renders the initial UI
   * 4. Registers all event listeners
   */
  init() {
    // 1. Check localStorage availability
    if (!StorageManager.isAvailable()) {
      UIRenderer.showBanner(
        '⚠️ Local Storage is not available in this environment. Data will not be saved.',
        'error'
      );
      // Disable all save buttons
      ['budget-submit-btn', 'expense-submit-btn'].forEach(function(id) {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = true;
      });
      UIRenderer.renderAll();
      return;
    }

    // 2. Load data from localStorage with error recovery
    let dataWarning = false;

    try {
      AppState.budgets = StorageManager.loadBudgets();
    } catch (err) {
      dataWarning = true;
      AppState.budgets = [];
    }

    try {
      AppState.expenses = StorageManager.loadExpenses();
    } catch (err) {
      dataWarning = true;
      AppState.expenses = [];
    }

    // 3. Render initial UI
    UIRenderer.renderAll();

    // 4. Show warning if data failed to load
    if (dataWarning) {
      UIRenderer.showBanner(
        '⚠️ Previous data could not be loaded due to an invalid format. Starting fresh.',
        'warning'
      );
    }

    // 5. Register all event listeners
    document.getElementById('budget-form').addEventListener('submit', function(e) {
      EventHandler.onBudgetFormSubmit(e);
    });

    document.getElementById('expense-form').addEventListener('submit', function(e) {
      EventHandler.onExpenseFormSubmit(e);
    });

    document.getElementById('reset-all-btn').addEventListener('click', function() {
      EventHandler.onResetAll();
    });
  },
};

// =============================================================================
// Bootstrap — kick off the app once the DOM is ready
// =============================================================================

document.addEventListener('DOMContentLoaded', function () {
  App.init();
});
