// ===== STATE =====
let expenses = JSON.parse(localStorage.getItem('expenses') || '[]');
let members  = JSON.parse(localStorage.getItem('members')  || '[]');

// Seed default family if empty
if (members.length === 0) {
  members = [
    { id: uid(), name: 'Me', role: 'Parent', budget: 1000, color: '#4f46e5' }
  ];
  saveMembers();
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function saveExpenses() { localStorage.setItem('expenses', JSON.stringify(expenses)); }
function saveMembers()  { localStorage.setItem('members',  JSON.stringify(members));  }

// ===== CATEGORY ICONS =====
const catIcons = {
  'Food & Groceries': '🛒',
  'Rent & Housing':   '🏠',
  'Transport':        '🚗',
  'Health & Medical': '🏥',
  'Education':        '📚',
  'Utilities':        '💡',
  'Entertainment':    '🎬',
  'Clothing':         '👕',
  'Savings':          '💰',
  'Other':            '📦',
};

const catColors = {
  'Food & Groceries': '#22c55e',
  'Rent & Housing':   '#3b82f6',
  'Transport':        '#f97316',
  'Health & Medical': '#ef4444',
  'Education':        '#8b5cf6',
  'Utilities':        '#06b6d4',
  'Entertainment':    '#ec4899',
  'Clothing':         '#f59e0b',
  'Savings':          '#10b981',
  'Other':            '#94a3b8',
};

// ===== DATE HELPERS =====
function today() {
  return new Date().toISOString().slice(0, 10);
}
function startOfWeek() {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().slice(0, 10);
}
function startOfMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`;
}
function startOfYear() {
  return `${new Date().getFullYear()}-01-01`;
}
function filterByPeriod(list, period) {
  const t = today();
  if (period === 'today') return list.filter(e => e.date === t);
  if (period === 'week')  return list.filter(e => e.date >= startOfWeek());
  if (period === 'month') return list.filter(e => e.date >= startOfMonth());
  if (period === 'year')  return list.filter(e => e.date >= startOfYear());
  return list;
}
function sum(list) { return list.reduce((a, e) => a + Number(e.amount), 0); }
function fmt(n) { return '$' + Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

function formatDate(d) {
  if (!d) return '';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });
}

// ===== NAVIGATION =====
const pages   = document.querySelectorAll('.page');
const navLinks = document.querySelectorAll('.nav-link');
const pageTitle = document.getElementById('pageTitle');
const pageTitles = { dashboard: 'Dashboard', add: 'Add Expense', history: 'All Expenses', family: 'Family Members', reports: 'Reports' };

navLinks.forEach(link => {
  link.addEventListener('click', e => {
    e.preventDefault();
    const target = link.dataset.page;
    navLinks.forEach(l => l.classList.remove('active'));
    link.classList.add('active');
    pages.forEach(p => p.classList.remove('active'));
    document.getElementById('page-' + target).classList.add('active');
    pageTitle.textContent = pageTitles[target];
    if (target === 'dashboard') renderDashboard();
    if (target === 'history')   renderHistory();
    if (target === 'family')    renderFamilyPage();
    if (target === 'reports')   renderReports();
    if (target === 'add')       populateMemberSelects();
  });
});

// ===== HEADER =====
document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', { weekday:'long', year:'numeric', month:'long', day:'numeric' });

function updateHeaderTotal() {
  document.getElementById('headerMonthTotal').textContent = fmt(sum(filterByPeriod(expenses, 'month')));
}

// ===== DASHBOARD =====
let chartCat, chartMonthly;

function renderDashboard() {
  document.getElementById('totalDay').textContent   = fmt(sum(filterByPeriod(expenses, 'today')));
  document.getElementById('totalWeek').textContent  = fmt(sum(filterByPeriod(expenses, 'week')));
  document.getElementById('totalMonth').textContent = fmt(sum(filterByPeriod(expenses, 'month')));
  document.getElementById('totalYear').textContent  = fmt(sum(filterByPeriod(expenses, 'year')));
  updateHeaderTotal();
  renderCategoryChart();
  renderMonthlyChart();
  renderFamilySummaryCards();
  renderRecentList();
}

function renderCategoryChart() {
  const monthExp = filterByPeriod(expenses, 'month');
  const bycat = {};
  monthExp.forEach(e => { bycat[e.category] = (bycat[e.category] || 0) + Number(e.amount); });
  const labels = Object.keys(bycat);
  const data   = labels.map(k => bycat[k]);
  const colors = labels.map(k => catColors[k] || '#94a3b8');

  if (chartCat) chartCat.destroy();
  const ctx = document.getElementById('categoryChart').getContext('2d');
  chartCat = new Chart(ctx, {
    type: 'doughnut',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { font: { size: 12 }, padding: 16 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${fmt(ctx.raw)}` } }
      },
      cutout: '65%'
    }
  });
}

function renderMonthlyChart() {
  // Last 6 months
  const months = [];
  const totals = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const y = d.getFullYear();
    const m = String(d.getMonth()+1).padStart(2,'0');
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    months.push(label);
    const prefix = `${y}-${m}`;
    const t = expenses.filter(e => e.date.startsWith(prefix)).reduce((a,e) => a + Number(e.amount), 0);
    totals.push(t);
  }

  if (chartMonthly) chartMonthly.destroy();
  const ctx = document.getElementById('monthlyChart').getContext('2d');
  chartMonthly = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [{
        label: 'Total Spending',
        data: totals,
        backgroundColor: 'rgba(79,70,229,0.75)',
        borderRadius: 7,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ` ${fmt(ctx.raw)}` } } },
      scales: { y: { beginAtZero: true, ticks: { callback: v => '$'+v } } }
    }
  });
}

function renderFamilySummaryCards() {
  const container = document.getElementById('familySummaryCards');
  const monthExp  = filterByPeriod(expenses, 'month');
  container.innerHTML = members.map(m => {
    const spent = sum(monthExp.filter(e => e.memberId === m.id));
    const pct = m.budget > 0 ? Math.min(100, (spent / m.budget) * 100) : 0;
    const barColor = pct > 90 ? '#ef4444' : pct > 70 ? '#f97316' : '#22c55e';
    return `
      <div class="family-card">
        <div class="family-avatar" style="background:${m.color}">${m.name[0].toUpperCase()}</div>
        <div style="flex:1">
          <div class="family-name">${m.name}</div>
          <div class="family-role">${m.role}</div>
          <div class="family-amount">${fmt(spent)}</div>
          ${m.budget > 0 ? `
            <div class="budget-bar-wrap">
              <div class="budget-bar" style="width:${pct}%;background:${barColor}"></div>
            </div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:3px">${fmt(spent)} / ${fmt(m.budget)} budget</div>
          ` : ''}
        </div>
      </div>
    `;
  }).join('') || '<div style="color:var(--text-muted);font-size:14px">No family members yet. <a href="#" data-page="family" style="color:#4f46e5">Add one →</a></div>';
}

function renderRecentList() {
  const list = [...expenses].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 8);
  const container = document.getElementById('recentList');
  if (!list.length) {
    container.innerHTML = '<div style="color:var(--text-muted);font-size:14px;padding:20px">No expenses yet. <a href="#" data-page="add" style="color:#4f46e5">Add your first →</a></div>';
    return;
  }
  container.innerHTML = list.map(e => {
    const member = members.find(m => m.id === e.memberId);
    return `
      <div class="recent-item">
        <div class="recent-cat-icon">${catIcons[e.category] || '📦'}</div>
        <div>
          <div class="recent-desc">${e.description}</div>
          <div class="recent-meta">${e.category}${member ? ' · ' + member.name : ''}</div>
        </div>
        <div style="margin-left:auto;text-align:right">
          <div class="recent-amount">${fmt(e.amount)}</div>
          <div class="recent-date">${formatDate(e.date)}</div>
        </div>
      </div>
    `;
  }).join('');
}

// ===== ADD EXPENSE =====
function populateMemberSelects() {
  ['memberSelect', 'filterMember', 'editMember', 'reportMember'].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const extra = id !== 'memberSelect' && id !== 'editMember' ? '<option value="">All Members</option>' : '';
    sel.innerHTML = extra + members.map(m => `<option value="${m.id}">${m.name}</option>`).join('');
  });
}

// Set today's date as default
document.getElementById('expDate').value = today();

document.getElementById('expenseForm').addEventListener('submit', e => {
  e.preventDefault();
  const exp = {
    id: uid(),
    description: document.getElementById('desc').value.trim(),
    amount: parseFloat(document.getElementById('amount').value),
    category: document.getElementById('category').value,
    memberId: document.getElementById('memberSelect').value,
    date: document.getElementById('expDate').value,
    note: document.getElementById('note').value.trim(),
  };
  expenses.push(exp);
  saveExpenses();
  updateHeaderTotal();

  document.getElementById('expenseForm').reset();
  document.getElementById('expDate').value = today();
  populateMemberSelects();

  const msg = document.getElementById('successMsg');
  msg.classList.remove('hidden');
  setTimeout(() => msg.classList.add('hidden'), 2500);
});

// ===== HISTORY =====
function renderHistory() {
  populateMemberSelects();
  applyFilters();
}

function applyFilters() {
  const search   = document.getElementById('searchInput').value.toLowerCase();
  const cat      = document.getElementById('filterCategory').value;
  const memberId = document.getElementById('filterMember').value;
  const period   = document.getElementById('filterPeriod').value;

  let filtered = [...expenses];
  if (period !== 'all') filtered = filterByPeriod(filtered, period);
  if (cat)      filtered = filtered.filter(e => e.category === cat);
  if (memberId) filtered = filtered.filter(e => e.memberId === memberId);
  if (search)   filtered = filtered.filter(e =>
    e.description.toLowerCase().includes(search) ||
    (e.note || '').toLowerCase().includes(search)
  );

  filtered.sort((a,b) => b.date.localeCompare(a.date));

  const tbody = document.getElementById('expenseTableBody');
  const empty = document.getElementById('emptyState');
  const footer = document.getElementById('tableFooter');

  if (!filtered.length) {
    tbody.innerHTML = '';
    empty.classList.remove('hidden');
    footer.textContent = '';
    return;
  }
  empty.classList.add('hidden');

  tbody.innerHTML = filtered.map(e => {
    const member = members.find(m => m.id === e.memberId);
    return `
      <tr>
        <td>${formatDate(e.date)}</td>
        <td><strong>${e.description}</strong></td>
        <td><span class="cat-badge">${catIcons[e.category] || ''} ${e.category}</span></td>
        <td>
          ${member
            ? `<span class="member-badge"><span class="member-dot" style="background:${member.color}"></span>${member.name}</span>`
            : '<span style="color:var(--text-muted)">—</span>'
          }
        </td>
        <td style="color:var(--text-muted);font-size:13px">${e.note || '—'}</td>
        <td class="amount-cell">${fmt(e.amount)}</td>
        <td>
          <div class="action-btns">
            <button class="btn-icon btn-edit" onclick="openEditModal('${e.id}')" title="Edit">✏️</button>
            <button class="btn-icon btn-del"  onclick="deleteExpense('${e.id}')" title="Delete">🗑️</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  const total = sum(filtered);
  footer.innerHTML = `${filtered.length} expense${filtered.length !== 1 ? 's' : ''} &nbsp;·&nbsp; Total: <span style="color:var(--text)">${fmt(total)}</span>`;
}

['searchInput','filterCategory','filterMember','filterPeriod'].forEach(id => {
  document.getElementById(id)?.addEventListener('input', applyFilters);
  document.getElementById(id)?.addEventListener('change', applyFilters);
});

document.getElementById('clearAllBtn').addEventListener('click', () => {
  if (confirm('Delete ALL expenses? This cannot be undone.')) {
    expenses = [];
    saveExpenses();
    updateHeaderTotal();
    applyFilters();
  }
});

// ===== DELETE =====
function deleteExpense(id) {
  if (!confirm('Delete this expense?')) return;
  expenses = expenses.filter(e => e.id !== id);
  saveExpenses();
  updateHeaderTotal();
  applyFilters();
}

// ===== EDIT MODAL =====
let editingId = null;

function openEditModal(id) {
  editingId = id;
  const e = expenses.find(x => x.id === id);
  if (!e) return;
  document.getElementById('editDesc').value     = e.description;
  document.getElementById('editAmount').value   = e.amount;
  document.getElementById('editCategory').value = e.category;
  document.getElementById('editDate').value     = e.date;
  document.getElementById('editNote').value     = e.note || '';
  populateMemberSelects();
  document.getElementById('editMember').value   = e.memberId;
  document.getElementById('editModal').classList.remove('hidden');
}

document.getElementById('closeModal').addEventListener('click',  () => document.getElementById('editModal').classList.add('hidden'));
document.getElementById('cancelEdit').addEventListener('click',  () => document.getElementById('editModal').classList.add('hidden'));
document.getElementById('editModal').addEventListener('click', e => { if (e.target === document.getElementById('editModal')) document.getElementById('editModal').classList.add('hidden'); });

document.getElementById('editForm').addEventListener('submit', e => {
  e.preventDefault();
  const idx = expenses.findIndex(x => x.id === editingId);
  if (idx === -1) return;
  expenses[idx] = {
    ...expenses[idx],
    description: document.getElementById('editDesc').value.trim(),
    amount:      parseFloat(document.getElementById('editAmount').value),
    category:    document.getElementById('editCategory').value,
    memberId:    document.getElementById('editMember').value,
    date:        document.getElementById('editDate').value,
    note:        document.getElementById('editNote').value.trim(),
  };
  saveExpenses();
  updateHeaderTotal();
  document.getElementById('editModal').classList.add('hidden');
  applyFilters();
});

// ===== FAMILY PAGE =====
function renderFamilyPage() {
  const list = document.getElementById('membersList');
  if (!members.length) {
    list.innerHTML = '<div class="no-members">No members yet. Add your first family member!</div>';
    return;
  }
  list.innerHTML = members.map(m => {
    const monthSpent = sum(filterByPeriod(expenses.filter(e => e.memberId === m.id), 'month'));
    return `
      <div class="member-card">
        <div class="family-avatar" style="background:${m.color};width:48px;height:48px;font-size:22px">${m.name[0].toUpperCase()}</div>
        <div class="member-info">
          <div class="member-name">${m.name}</div>
          <div class="member-role-tag">${m.role}</div>
          ${m.budget > 0 ? `<div class="member-budget-info">Budget: ${fmt(m.budget)}/month · Spent this month: ${fmt(monthSpent)}</div>` : `<div class="member-budget-info">Spent this month: ${fmt(monthSpent)}</div>`}
        </div>
        <div class="member-actions">
          <button class="btn-icon btn-del" onclick="deleteMember('${m.id}')" title="Remove">🗑️</button>
        </div>
      </div>
    `;
  }).join('');
}

document.getElementById('memberForm').addEventListener('submit', e => {
  e.preventDefault();
  const name   = document.getElementById('memberName').value.trim();
  const role   = document.getElementById('memberRole').value;
  const budget = parseFloat(document.getElementById('memberBudget').value) || 0;
  const color  = document.getElementById('memberColor').value;
  if (!name) return;
  members.push({ id: uid(), name, role, budget, color });
  saveMembers();
  document.getElementById('memberForm').reset();
  document.getElementById('memberColor').value = '#4f46e5';
  renderFamilyPage();
  populateMemberSelects();
});

function deleteMember(id) {
  if (!confirm('Remove this family member? Their expenses will remain but won\'t be linked.')) return;
  members = members.filter(m => m.id !== id);
  saveMembers();
  renderFamilyPage();
  populateMemberSelects();
}

// ===== REPORTS =====
let reportCatChart, reportDailyChart;

function renderReports() {
  populateMemberSelects();
  generateReport();
}

document.getElementById('generateReport').addEventListener('click', generateReport);

function generateReport() {
  const period   = document.getElementById('reportPeriod').value;
  const memberId = document.getElementById('reportMember').value;

  let filtered = filterByPeriod(expenses, period);
  if (memberId) filtered = filtered.filter(e => e.memberId === memberId);

  const total = sum(filtered);
  const count = filtered.length;
  const avg   = count > 0 ? total / count : 0;

  // Top category
  const bycat = {};
  filtered.forEach(e => { bycat[e.category] = (bycat[e.category] || 0) + Number(e.amount); });
  const topCat = Object.entries(bycat).sort((a,b) => b[1]-a[1])[0];

  const cards = document.getElementById('reportCards');
  cards.innerHTML = `
    <div class="report-card">
      <div class="report-card-label">Total Spent</div>
      <div class="report-card-value">${fmt(total)}</div>
      <div class="report-card-sub">${count} transaction${count !== 1 ? 's':''}</div>
    </div>
    <div class="report-card">
      <div class="report-card-label">Avg per Transaction</div>
      <div class="report-card-value">${fmt(avg)}</div>
    </div>
    <div class="report-card">
      <div class="report-card-label">Top Category</div>
      <div class="report-card-value" style="font-size:16px">${topCat ? (catIcons[topCat[0]] || '') + ' ' + topCat[0] : '—'}</div>
      <div class="report-card-sub">${topCat ? fmt(topCat[1]) : ''}</div>
    </div>
    <div class="report-card">
      <div class="report-card-label">Members Tracked</div>
      <div class="report-card-value">${new Set(filtered.map(e=>e.memberId)).size}</div>
    </div>
  `;

  // Category chart
  const labels = Object.keys(bycat);
  const data   = labels.map(k => bycat[k]);
  const colors = labels.map(k => catColors[k] || '#94a3b8');
  if (reportCatChart) reportCatChart.destroy();
  const ctx1 = document.getElementById('reportCategoryChart').getContext('2d');
  reportCatChart = new Chart(ctx1, {
    type: 'pie',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 2, borderColor: '#fff' }] },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { font:{size:12}, padding:14 } },
        tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${fmt(ctx.raw)}` } }
      }
    }
  });

  // Daily chart — build day-by-day for period
  const dailyMap = {};
  filtered.forEach(e => { dailyMap[e.date] = (dailyMap[e.date] || 0) + Number(e.amount); });
  const sortedDays = Object.keys(dailyMap).sort();
  const dailyLabels = sortedDays.map(d => formatDate(d));
  const dailyData   = sortedDays.map(d => dailyMap[d]);

  if (reportDailyChart) reportDailyChart.destroy();
  const ctx2 = document.getElementById('reportDailyChart').getContext('2d');
  reportDailyChart = new Chart(ctx2, {
    type: 'line',
    data: {
      labels: dailyLabels,
      datasets: [{
        label: 'Daily Spending',
        data: dailyData,
        borderColor: '#4f46e5',
        backgroundColor: 'rgba(79,70,229,0.08)',
        tension: 0.3,
        fill: true,
        pointBackgroundColor: '#4f46e5',
        pointRadius: 4,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend:{display:false}, tooltip:{ callbacks:{ label: ctx => ` ${fmt(ctx.raw)}` } } },
      scales: { y:{ beginAtZero:true, ticks:{ callback: v => '$'+v } } }
    }
  });

  // Top expenses
  const top = [...filtered].sort((a,b) => Number(b.amount)-Number(a.amount)).slice(0, 5);
  const topList = document.getElementById('topExpensesList');
  topList.innerHTML = top.length ? top.map((e, i) => {
    const member = members.find(m => m.id === e.memberId);
    return `
      <div class="top-expense-item">
        <div class="top-rank">#${i+1}</div>
        <div class="recent-cat-icon">${catIcons[e.category]||'📦'}</div>
        <div>
          <div class="recent-desc">${e.description}</div>
          <div class="recent-meta">${e.category}${member?' · '+member.name:''} · ${formatDate(e.date)}</div>
        </div>
        <div class="recent-amount" style="margin-left:auto">${fmt(e.amount)}</div>
      </div>
    `;
  }).join('') : '<div style="color:var(--text-muted);font-size:14px;padding:16px">No expenses for this period.</div>';
}

// ===== INIT =====
populateMemberSelects();
renderDashboard();
