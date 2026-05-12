// 全局变量
let currentMonth = new Date();
let expenseChart = null;
let trendChart = null;

// 分类选项
const expenseCategories = ['餐饮', '交通', '购物', '娱乐', '医疗', '教育', '住房', '其他'];
const incomeCategories = ['工资', '奖金', '投资', '兼职', '红包', '其他'];

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    init();
});

function init() {
    updateMonthDisplay();
    loadData();
    setupEventListeners();
    
    // 设置默认日期为今天
    document.getElementById('date').valueAsDate = new Date();
}

// 设置事件监听
function setupEventListeners() {
    // 月份切换
    document.getElementById('prevMonth').addEventListener('click', () => {
        currentMonth.setMonth(currentMonth.getMonth() - 1);
        updateMonthDisplay();
        loadData();
    });
    
    document.getElementById('nextMonth').addEventListener('click', () => {
        currentMonth.setMonth(currentMonth.getMonth() + 1);
        updateMonthDisplay();
        loadData();
    });
    
    // 类型切换时更新分类选项
    document.getElementById('type').addEventListener('change', updateCategoryOptions);
    
    // 添加交易表单
    document.getElementById('transactionForm').addEventListener('submit', handleAddTransaction);
    
    // 预算设置
    document.getElementById('setBudgetBtn').addEventListener('click', () => {
        document.getElementById('budgetModal').style.display = 'block';
    });
    
    document.querySelector('.close').addEventListener('click', () => {
        document.getElementById('budgetModal').style.display = 'none';
    });
    
    document.getElementById('budgetForm').addEventListener('submit', handleSetBudget);
    
    // 导出数据
    document.getElementById('exportBtn').addEventListener('click', exportData);
    
    // 点击弹窗外部关闭
    window.addEventListener('click', (e) => {
        const modal = document.getElementById('budgetModal');
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// 更新月份显示
function updateMonthDisplay() {
    const year = currentMonth.getFullYear();
    const month = String(currentMonth.getMonth() + 1).padStart(2, '0');
    document.getElementById('currentMonth').textContent = `${year}年${month}月`;
}

// 获取月份字符串
function getMonthString() {
    const year = currentMonth.getFullYear();
    const month = String(currentMonth.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

// 更新分类选项
function updateCategoryOptions() {
    const type = document.getElementById('type').value;
    const categorySelect = document.getElementById('category');
    const categories = type === 'income' ? incomeCategories : expenseCategories;
    
    categorySelect.innerHTML = categories.map(cat => 
        `<option value="${cat}">${cat}</option>`
    ).join('');
}

// 加载数据
async function loadData() {
    const month = getMonthString();
    
    try {
        // 并行加载统计数据、交易记录和预算
        const [stats, transactions, budget] = await Promise.all([
            fetch(`/api/statistics?month=${month}`).then(r => r.json()),
            fetch(`/api/transactions?month=${month}`).then(r => r.json()),
            fetch(`/api/budget?month=${month}`).then(r => r.json())
        ]);
        
        updateStats(stats);
        updateBudget(stats.total_expense, budget.amount);
        updateCharts(stats);
        updateTransactionsList(transactions);
    } catch (error) {
        console.error('加载数据失败:', error);
        showNotification('加载数据失败，请刷新重试', 'error');
    }
}

// 更新统计数据
function updateStats(stats) {
    document.getElementById('totalIncome').textContent = formatMoney(stats.total_income);
    document.getElementById('totalExpense').textContent = formatMoney(stats.total_expense);
    document.getElementById('balance').textContent = formatMoney(stats.balance);
}

// 更新预算显示
function updateBudget(expense, budget) {
    document.getElementById('budgetAmount').textContent = formatMoney(budget);
    
    if (budget > 0) {
        const percentage = Math.min((expense / budget) * 100, 100);
        const progressFill = document.getElementById('budgetProgress');
        const budgetUsed = document.getElementById('budgetUsed');
        const warning = document.getElementById('budgetWarning');
        
        progressFill.style.width = `${percentage}%`;
        budgetUsed.textContent = `${percentage.toFixed(1)}%`;
        
        // 根据使用比例设置颜色
        progressFill.className = 'progress-fill';
        if (percentage >= 100) {
            progressFill.classList.add('danger');
            warning.textContent = '⚠️ 预算已超支！';
        } else if (percentage >= 80) {
            progressFill.classList.add('warning');
            warning.textContent = '⚠️ 预算即将用完';
        } else {
            warning.textContent = '';
        }
    } else {
        document.getElementById('budgetProgress').style.width = '0%';
        document.getElementById('budgetUsed').textContent = '0%';
        document.getElementById('budgetWarning').textContent = '';
    }
}

// 更新图表
function updateCharts(stats) {
    updateExpenseChart(stats.expense_by_category);
    updateTrendChart(stats);
}

// 更新支出分类图表
function updateExpenseChart(expenseData) {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    if (expenseChart) {
        expenseChart.destroy();
    }
    
    const labels = expenseData.map(item => item.category);
    const data = expenseData.map(item => item.total);
    const colors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'];
    
    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}

// 更新趋势图表
function updateTrendChart(stats) {
    const ctx = document.getElementById('trendChart').getContext('2d');
    
    if (trendChart) {
        trendChart.destroy();
    }
    
    trendChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['收入', '支出', '结余'],
            datasets: [{
                label: '金额',
                data: [stats.total_income, stats.total_expense, stats.balance],
                backgroundColor: ['#52c41a', '#f5222d', '#1890ff'],
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// 更新交易记录列表
function updateTransactionsList(transactions) {
    const listContainer = document.getElementById('transactionsList');
    
    if (transactions.length === 0) {
        listContainer.innerHTML = '<div class="empty-state">暂无交易记录</div>';
        return;
    }
    
    listContainer.innerHTML = transactions.map(t => `
        <div class="transaction-item" data-id="${t.id}">
            <div class="transaction-info">
                <span class="transaction-category ${t.type}">${t.category}</span>
                <div class="transaction-desc">${t.description || '无备注'}</div>
                <div class="transaction-date">${formatDate(t.date)}</div>
            </div>
            <span class="transaction-amount ${t.type}">
                ${t.type === 'income' ? '+' : '-'}${formatMoney(t.amount)}
            </span>
            <button class="delete-btn" onclick="deleteTransaction(${t.id})">删除</button>
        </div>
    `).join('');
}

// 添加交易
async function handleAddTransaction(e) {
    e.preventDefault();
    
    const data = {
        type: document.getElementById('type').value,
        category: document.getElementById('category').value,
        amount: parseFloat(document.getElementById('amount').value),
        description: document.getElementById('description').value,
        date: document.getElementById('date').value
    };
    
    try {
        const response = await fetch('/api/transactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            showNotification('添加成功！', 'success');
            document.getElementById('transactionForm').reset();
            document.getElementById('date').valueAsDate = new Date();
            updateCategoryOptions();
            loadData();
        } else {
            throw new Error('添加失败');
        }
    } catch (error) {
        console.error('添加交易失败:', error);
        showNotification('添加失败，请重试', 'error');
    }
}

// 删除交易
async function deleteTransaction(id) {
    if (!confirm('确定要删除这条记录吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/transactions/${id}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showNotification('删除成功！', 'success');
            loadData();
        } else {
            throw new Error('删除失败');
        }
    } catch (error) {
        console.error('删除交易失败:', error);
        showNotification('删除失败，请重试', 'error');
    }
}

// 设置预算
async function handleSetBudget(e) {
    e.preventDefault();
    
    const data = {
        month: getMonthString(),
        amount: parseFloat(document.getElementById('budgetInput').value)
    };
    
    try {
        const response = await fetch('/api/budget', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            showNotification('预算设置成功！', 'success');
            document.getElementById('budgetModal').style.display = 'none';
            document.getElementById('budgetForm').reset();
            loadData();
        } else {
            throw new Error('设置失败');
        }
    } catch (error) {
        console.error('设置预算失败:', error);
        showNotification('设置失败，请重试', 'error');
    }
}

// 导出数据
async function exportData() {
    try {
        const response = await fetch('/api/export');
        const data = await response.json();
        
        // 转换为 CSV
        const csv = convertToCSV(data);
        
        // 下载文件
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `财务数据_${getMonthString()}.csv`;
        link.click();
        
        showNotification('导出成功！', 'success');
    } catch (error) {
        console.error('导出数据失败:', error);
        showNotification('导出失败，请重试', 'error');
    }
}

// 转换为 CSV
function convertToCSV(data) {
    if (data.length === 0) return '';
    
    const headers = ['ID', '类型', '分类', '金额', '备注', '日期', '创建时间'];
    const rows = data.map(item => [
        item.id,
        item.type === 'income' ? '收入' : '支出',
        item.category,
        item.amount,
        item.description || '',
        item.date,
        item.created_at
    ]);
    
    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
}

// 格式化金额
function formatMoney(amount) {
    return '¥' + parseFloat(amount).toFixed(2);
}

// 格式化日期
function formatDate(dateStr) {
    const date = new Date(dateStr);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

// 显示通知
function showNotification(message, type) {
    // 创建通知元素
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        border-radius: 8px;
        color: white;
        font-weight: bold;
        z-index: 10000;
        animation: slideIn 0.3s ease;
        background: ${type === 'success' ? '#52c41a' : '#f5222d'};
    `;
    
    document.body.appendChild(notification);
    
    // 3秒后移除
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);
