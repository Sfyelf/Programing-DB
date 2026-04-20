const API_BASE_URL = '/api';

// Initialize Chart
let salesChart = null;

async function initDashboard(year = 'all') {
    try {
        const url = year === 'all' 
            ? `${API_BASE_URL}/sales-by-product-line` 
            : `${API_BASE_URL}/sales-by-product-line?year=${year}`;
        
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch sales data');
        const data = await response.json();
        
        renderChart(data);
    } catch (error) {
        console.error('Error initializing dashboard:', error);
    }
}

// Handle Year Filter change
document.getElementById('yearFilter').addEventListener('change', (e) => {
    initDashboard(e.target.value);
});

function renderChart(data) {
    const ctx = document.getElementById('salesChart').getContext('2d');
    
    const labels = data.map(item => item.productLine);
    const values = data.map(item => item.totalSales);

    // Dynamic colors based on the theme
    const backgroundColors = [
        'rgba(59, 130, 246, 0.7)',
        'rgba(139, 92, 246, 0.7)',
        'rgba(236, 72, 153, 0.7)',
        'rgba(16, 185, 129, 0.7)',
        'rgba(245, 158, 11, 0.7)',
        'rgba(239, 68, 68, 0.7)',
        'rgba(14, 165, 233, 0.7)'
    ];

    const borderColors = backgroundColors.map(color => color.replace('0.7', '1'));

    if (salesChart) {
        salesChart.destroy();
    }

    salesChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Total Sales ($)',
                data: values,
                backgroundColor: backgroundColors,
                borderColor: borderColors,
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false // Hide legend for cleaner look
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed.y !== null) {
                                label += new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(context.parsed.y);
                            }
                            return label;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#94a3b8',
                        callback: function(value) {
                            return '$' + value / 1000 + 'k'; // Format as thousands
                        }
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#94a3b8'
                    }
                }
            }
        }
    });
}

// Handle Order Search
document.getElementById('searchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const customerNumber = document.getElementById('customerNumber').value;
    const resultsContainer = document.getElementById('results');
    
    resultsContainer.innerHTML = '<p style="color: #94a3b8;">Searching...</p>';

    try {
        const response = await fetch(`${API_BASE_URL}/orders/${customerNumber}`);
        if (!response.ok) {
            throw new Error(`Error: ${response.status}`);
        }
        
        const orders = await response.json();
        
        if (orders.length === 0) {
            resultsContainer.innerHTML = '<p style="color: #f87171;">No orders found for this customer.</p>';
            return;
        }

        let html = '';
        orders.forEach(order => {
            html += `
                <div class="order-item">
                    <p><strong>Order Number:</strong> ${order.orderNumber}</p>
                    <p><strong>Order Date:</strong> ${new Date(order.orderDate).toLocaleDateString()}</p>
                    <p><strong>Status:</strong> ${order.status}</p>
                </div>
            `;
        });
        
        resultsContainer.innerHTML = html;
        
    } catch (error) {
        console.error('Error searching orders:', error);
        resultsContainer.innerHTML = '<p style="color: #f87171;">Failed to fetch orders. Please check the customer number.</p>';
    }
});

// Pivot Table Logic
async function initPivotTable() {
    try {
        const response = await fetch(`${API_BASE_URL}/pivot-data`);
        if (!response.ok) throw new Error('Failed to fetch pivot data');
        const data = await response.json();
        
        renderPivotTable(data);
    } catch (error) {
        console.error('Error initializing pivot table:', error);
        document.getElementById('pivotTable').innerHTML = '<tr><td>Error loading data</td></tr>';
    }
}

function renderPivotTable(data) {
    const table = document.getElementById('pivotTable');
    
    // Get unique statuses and months
    const statuses = [...new Set(data.map(item => item.status))].sort();
    const months = Array.from({length: 12}, (_, i) => i + 1);

    // Build header
    let html = '<thead><tr><th>Status \\ Month</th>';
    months.forEach(m => {
        html += `<th>Tháng ${m}</th>`;
    });
    html += '<th>Tổng</th></tr></thead><tbody>';

    // Build rows
    statuses.forEach(status => {
        html += `<tr><td>${status}</td>`;
        let rowTotal = 0;
        
        months.forEach(m => {
            const cellData = data.find(item => item.status === status && item.month === m);
            const val = cellData ? cellData.totalQuantity : 0;
            rowTotal += val;
            html += `<td>${val || '-'}</td>`;
        });
        
        html += `<td style="font-weight: bold; color: #a78bfa">${rowTotal}</td></tr>`;
    });

    html += '</tbody>';
    table.innerHTML = html;
}

// Chatbot Logic
const chatbotBtn = document.getElementById('openChatBtn');
const chatWindow = document.getElementById('chatWindow');
const closeChatBtn = document.getElementById('closeChatBtn');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const chatMessages = document.getElementById('chatMessages');

chatbotBtn.addEventListener('click', () => {
    chatWindow.classList.remove('hidden');
    chatbotBtn.style.display = 'none';
    chatInput.focus();
});

closeChatBtn.addEventListener('click', () => {
    chatWindow.classList.add('hidden');
    chatbotBtn.style.display = 'flex';
});

function addMessage(text, sender) {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message', sender);
    msgDiv.textContent = text;
    chatMessages.appendChild(msgDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = chatInput.value.trim();
    if (!msg) return;

    addMessage(msg, 'user');
    chatInput.value = '';

    // Show typing indicator
    const typingId = 'typing-' + Date.now();
    const typingDiv = document.createElement('div');
    typingDiv.id = typingId;
    typingDiv.classList.add('message', 'ai');
    typingDiv.textContent = 'Đang trả lời...';
    chatMessages.appendChild(typingDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
        const response = await fetch(`${API_BASE_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: msg })
        });
        const data = await response.json();
        
        // Remove typing indicator
        document.getElementById(typingId).remove();
        
        addMessage(data.reply || 'Đã có lỗi xảy ra.', 'ai');
    } catch (error) {
        document.getElementById(typingId).remove();
        addMessage('Lỗi kết nối đến máy chủ.', 'ai');
    }
});

// Run init when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    initDashboard();
    initPivotTable();
});
