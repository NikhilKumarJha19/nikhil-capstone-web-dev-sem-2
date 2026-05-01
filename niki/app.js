/**
 * Smart Expense Tracker — app.js
 * ------------------------------------------------
 * Functions: addTransaction, deleteTransaction,
 *            updateUI, calculateTotals, renderList,
 *            updateChart, saveToStorage, loadFromStorage
 */

// ============================================================
// 1. STATE
// ============================================================
let transactions = [];      // Array of transaction objects
let currentType  = 'expense'; // 'expense' | 'income'
let activeFilter = 'all';    // 'all' | 'income' | 'expense'
let chartInstance = null;    // Chart.js instance (singleton)

// ============================================================
// 2. DOM REFERENCES
// ============================================================
const $ = id => document.getElementById(id);

const elBalance      = $('totalBalance');
const elIncome       = $('totalIncome');
const elExpenses     = $('totalExpenses');
const elBalanceBar   = $('balanceBar');
const elTxList       = $('txList');
const elEmptyState   = $('emptyState');
const elFormError    = $('formError');
const elChartEmpty   = $('chartEmpty');
const elBtnAdd       = $('btnAdd');
const elBtnClear     = $('btnClear');
const elBtnExpense   = $('btnExpense');
const elBtnIncome    = $('btnIncome');
const elDescription  = $('description');
const elAmount       = $('amount');
const elCategory     = $('category');
const elDate         = $('date');

// ============================================================
// 3. CATEGORY HELPERS
// ============================================================
const CATEGORY_ICONS = {
  Food:     '🍔',
  Travel:   '✈️',
  Shopping: '🛍️',
  Bills:    '💡',
  Salary:   '💼',
  Others:   '📦',
};

const CHART_COLORS = [
  '#0d9488', '#f59e0b', '#3b82f6',
  '#8b5cf6', '#ec4899', '#14b8a6',
];

/** Returns the emoji for a given category */
function getCategoryIcon(category) {
  return CATEGORY_ICONS[category] || '📦';
}

// ============================================================
// 4. STORAGE
// ============================================================

/** Save transactions array to localStorage */
function saveToStorage() {
  localStorage.setItem('smart_expense_transactions', JSON.stringify(transactions));
}

/** Load transactions from localStorage on startup */
function loadFromStorage() {
  const stored = localStorage.getItem('smart_expense_transactions');
  transactions = stored ? JSON.parse(stored) : [];
}

// ============================================================
// 5. CALCULATIONS
// ============================================================

/**
 * calculateTotals — computes income, expenses, and balance
 * @returns {{ income: number, expenses: number, balance: number }}
 */
function calculateTotals() {
  const income   = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const expenses = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  return { income, expenses, balance: income - expenses };
}

// ============================================================
// 6. FORMAT HELPERS
// ============================================================

/** Format a number as ₹ currency string */
function formatCurrency(amount) {
  return '₹' + amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/** Format ISO date string (YYYY-MM-DD) to readable form */
function formatDate(dateStr) {
  const [y, m, d] = dateStr.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun',
                  'Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${parseInt(d)} ${months[parseInt(m)-1]} ${y}`;
}

// ============================================================
// 7. ADD TRANSACTION
// ============================================================

/**
 * addTransaction — validates input, creates a transaction object,
 * pushes it to the array, saves storage, and refreshes the UI.
 */
function addTransaction() {
  const description = elDescription.value.trim();
  const amount      = parseFloat(elAmount.value);
  const category    = elCategory.value;
  const date        = elDate.value;

  // --- Validation ---
  if (!description || isNaN(amount) || amount <= 0 || !category || !date) {
    elFormError.classList.remove('hidden');
    setTimeout(() => elFormError.classList.add('hidden'), 3000);
    return;
  }

  elFormError.classList.add('hidden');

  // --- Build transaction object ---
  const transaction = {
    id:          Date.now().toString(),   // Unique ID (timestamp)
    type:        currentType,
    description,
    amount,
    category,
    date,
  };

  // --- Persist & update ---
  transactions.unshift(transaction);      // Add to front for newest-first display
  saveToStorage();
  updateUI();
  clearForm();

  // --- Briefly highlight the top item ---
  setTimeout(() => {
    const firstItem = elTxList.querySelector('.tx-item');
    if (firstItem) firstItem.style.background = currentType === 'income'
      ? '#f0fdf4' : '#fff1f2';
    setTimeout(() => {
      if (firstItem) firstItem.style.background = '';
    }, 600);
  }, 50);
}

// ============================================================
// 8. DELETE TRANSACTION
// ============================================================

/**
 * deleteTransaction — removes a transaction by ID and updates UI.
 * @param {string} id — transaction ID to remove
 */
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveToStorage();
  updateUI();
}

// ============================================================
// 9. CLEAR FORM
// ============================================================
function clearForm() {
  elDescription.value = '';
  elAmount.value      = '';
  elCategory.value    = '';
  // Keep the date as-is for convenience
}

// ============================================================
// 10. RENDER TRANSACTION LIST
// ============================================================

/**
 * renderList — filters transactions by activeFilter,
 * then builds and injects HTML for each transaction.
 */
function renderList() {
  // Filter
  const visible = activeFilter === 'all'
    ? transactions
    : transactions.filter(t => t.type === activeFilter);

  // Empty state
  if (visible.length === 0) {
    elTxList.innerHTML = '';
    elEmptyState.classList.remove('hidden');
    return;
  }

  elEmptyState.classList.add('hidden');

  // Build list HTML
  elTxList.innerHTML = visible.map(t => `
    <li class="tx-item ${t.type}" data-id="${t.id}" role="listitem">
      <div class="tx-icon">${getCategoryIcon(t.category)}</div>
      <div class="tx-info">
        <div class="tx-desc">${escapeHTML(t.description)}</div>
        <div class="tx-meta">${t.category} &nbsp;·&nbsp; ${formatDate(t.date)}</div>
      </div>
      <div class="tx-amount">
        ${t.type === 'income' ? '+' : '−'}${formatCurrency(t.amount)}
      </div>
      <button class="tx-delete" data-id="${t.id}" title="Delete transaction" aria-label="Delete ${escapeHTML(t.description)}">
        ×
      </button>
    </li>
  `).join('');

  // Attach delete listeners
  elTxList.querySelectorAll('.tx-delete').forEach(btn => {
    btn.addEventListener('click', () => deleteTransaction(btn.dataset.id));
  });
}

/** Escape HTML to prevent XSS */
function escapeHTML(str) {
  return str.replace(/[&<>"']/g, m => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[m]);
}

// ============================================================
// 11. UPDATE DASHBOARD TOTALS
// ============================================================

/**
 * updateTotals — recalculates and updates the three summary cards.
 * Triggers a subtle pulse animation on change.
 */
function updateTotals() {
  const { income, expenses, balance } = calculateTotals();

  // Animate values
  [elBalance, elIncome, elExpenses].forEach(el => {
    el.classList.remove('pulse');
    void el.offsetWidth; // reflow trick to restart animation
    el.classList.add('pulse');
  });

  elBalance.textContent  = formatCurrency(balance);
  elIncome.textContent   = formatCurrency(income);
  elExpenses.textContent = formatCurrency(expenses);

  // Color balance card based on positive/negative
  const balanceCard = elBalance.closest('.card');
  if (balance < 0) {
    balanceCard.style.background = 'linear-gradient(135deg, #dc2626 0%, #7f1d1d 100%)';
  } else {
    balanceCard.style.background = 'linear-gradient(135deg, var(--teal) 0%, #134e4a 100%)';
  }

  // Update mini balance bar (income-to-expense ratio)
  const total = income + expenses;
  const pct   = total > 0 ? Math.round((income / total) * 100) : 0;
  elBalanceBar.style.width = pct + '%';
}

// ============================================================
// 12. CHART — EXPENSE BREAKDOWN (PIE)
// ============================================================

/**
 * updateChart — groups expenses by category and renders/updates
 * a doughnut chart via Chart.js.
 */
function updateChart() {
  const expenseOnly = transactions.filter(t => t.type === 'expense');

  if (expenseOnly.length === 0) {
    elChartEmpty.classList.remove('hidden');
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
    return;
  }

  elChartEmpty.classList.add('hidden');

  // Aggregate by category
  const categoryMap = {};
  expenseOnly.forEach(t => {
    categoryMap[t.category] = (categoryMap[t.category] || 0) + t.amount;
  });

  const labels = Object.keys(categoryMap);
  const data   = Object.values(categoryMap);
  const colors = labels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);

  const canvas = document.getElementById('expenseChart');
  const ctx    = canvas.getContext('2d');

  if (chartInstance) {
    // Update existing chart
    chartInstance.data.labels              = labels;
    chartInstance.data.datasets[0].data   = data;
    chartInstance.data.datasets[0].backgroundColor = colors;
    chartInstance.update();
  } else {
    // Create new chart
    chartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor:  colors,
          borderColor:      '#ffffff',
          borderWidth:      3,
          hoverBorderWidth: 4,
          hoverOffset:      6,
        }]
      },
      options: {
        responsive:         true,
        maintainAspectRatio: true,
        cutout:             '62%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              font:        { family: 'DM Sans', size: 11 },
              color:       '#475569',
              padding:     12,
              usePointStyle: true,
              pointStyleWidth: 8,
            }
          },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.label}: ₹${ctx.parsed.toLocaleString('en-IN')}`
            }
          }
        }
      }
    });
  }
}

// ============================================================
// 13. MAIN UPDATE FUNCTION
// ============================================================

/**
 * updateUI — master refresh function that syncs all UI
 * components with the current transactions state.
 */
function updateUI() {
  updateTotals();
  renderList();
  updateChart();
}

// ============================================================
// 14. EVENT LISTENERS
// ============================================================

// Add transaction button
elBtnAdd.addEventListener('click', addTransaction);

// Allow Enter key in amount field to submit
elAmount.addEventListener('keydown', e => {
  if (e.key === 'Enter') addTransaction();
});

// Type toggle (Expense / Income)
[elBtnExpense, elBtnIncome].forEach(btn => {
  btn.addEventListener('click', () => {
    currentType = btn.dataset.type;
    elBtnExpense.classList.toggle('active', currentType === 'expense');
    elBtnIncome.classList.toggle('active',  currentType === 'income');

    // Change Add button color
    elBtnAdd.style.background = currentType === 'income' ? '#16a34a' : '';
    elBtnAdd.style.boxShadow  = currentType === 'income'
      ? '0 4px 14px rgba(22,163,74,0.35)' : '';
  });
});

// Filter buttons
document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activeFilter = btn.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.filter === activeFilter)
    );
    renderList();
  });
});

// Clear all transactions
elBtnClear.addEventListener('click', () => {
  if (transactions.length === 0) return;
  if (confirm('Clear all transactions? This cannot be undone.')) {
    transactions = [];
    saveToStorage();
    if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
    updateUI();
  }
});

// ============================================================
// 15. INITIALISE
// ============================================================

/** Set today's date as default in the date picker */
function setDefaultDate() {
  const today = new Date().toISOString().split('T')[0];
  elDate.value = today;
}

/** Bootstrap the app */
function init() {
  loadFromStorage();
  setDefaultDate();
  updateUI();
}

// Run on page load
init();
