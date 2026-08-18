/* =====================================================
   DASHBOARD ĐÁNH GIÁ CHẤT LƯỢNG SUẤT ĂN
   A.Kitchen — Siba Food Vietnam
   Frontend logic — fetch() API
   ===================================================== */

// ===== CẤU HÌNH API =====
const API_URL = 'https://script.google.com/macros/s/AKfycbzrx74CAg43dvVblcp2u6pYzCqLhwGqbz_2fGPb1OUQlzly6k47xpWqSJjyuhgzNzWo/exec';
const API_TOKEN = 'TRANTUANDAISIBAFOOD';

// ===== API HELPER =====
async function callAPI(action, extraParams) {
  try {
    let url = `${API_URL}?action=${encodeURIComponent(action)}&token=${encodeURIComponent(API_TOKEN)}`;
    if (extraParams) {
      for (const [key, value] of Object.entries(extraParams)) {
        if (value !== null && value !== undefined) {
          url += `&${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
        }
      }
    }
    const response = await fetch(url);
    const json = await response.json();
    if (json.status === 'error') {
      throw new Error(json.message || 'API error');
    }
    return json.data;
  } catch (err) {
    console.log('API call failed:', action, err);
    throw err;
  }
}

// ==================== STATE ====================
let dashboardData = null;
let chartTieuChi = null;
let chartHaiLong = null;
let chartTrend = null;
let chartKhungGio = null;

// ==================== INIT ====================
// Auth Guard sẽ gọi startDashboard() sau khi xác thực thành công
function startDashboard() {
  Chart.register(ChartDataLabels);
  Chart.defaults.plugins.datalabels = { display: false };
  loadData(false);
}

document.addEventListener('DOMContentLoaded', function() {
  // Auth guard sẽ gọi startDashboard() — không tự khởi động ở đây
});

// ==================== DATA LOADING ====================

async function loadData(forceRefresh) {
  showLoading(true);
  hideStates();

  const filter = getFilter();
  if (forceRefresh) filter.forceRefresh = 'true';

  try {
    const data = await callAPI('getDashboardData', filter);
    onDataLoaded(data);
  } catch (err) {
    onDataError(err);
  }
}

function onDataLoaded(data) {
  showLoading(false);

  if (!data) {
    showError('Không nhận được dữ liệu từ server.');
    return;
  }

  if (data.success === false) {
    showError(data.message || 'Đã xảy ra lỗi không xác định.');
    return;
  }

  if (data.isEmpty) {
    showEmpty(data.message);
    return;
  }

  dashboardData = data;
  showDashboard();
  renderAll(data);
}

function onDataError(error) {
  showLoading(false);
  showError('Lỗi kết nối: ' + (error.message || error));
  console.log('Data error:', error);
}

// ==================== UI STATE MANAGEMENT ====================

function showLoading(show) {
  document.getElementById('loading-overlay').classList.toggle('active', show);
}

function hideStates() {
  document.getElementById('empty-state').style.display = 'none';
  document.getElementById('error-state').style.display = 'none';
  document.getElementById('dashboard').style.display = 'none';
}

function showEmpty(message) {
  hideStates();
  document.getElementById('empty-message').textContent = message || 'Chưa có dữ liệu.';
  document.getElementById('empty-state').style.display = 'block';
}

function showError(message) {
  hideStates();
  document.getElementById('error-message').textContent = message;
  document.getElementById('error-state').style.display = 'block';
}

function showDashboard() {
  hideStates();
  document.getElementById('dashboard').style.display = 'block';
}

// ==================== FILTER ====================

function getFilter() {
  const period = document.getElementById('filter-period').value;
  const now = new Date();
  let fromDate = null, toDate = null;

  switch(period) {
    case 'today':
      fromDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      toDate = now;
      break;
    case '7days':
      fromDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      toDate = now;
      break;
    case '30days':
      fromDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      toDate = now;
      break;
    case 'custom':
      const f = document.getElementById('filter-from').value;
      const t = document.getElementById('filter-to').value;
      if (f) fromDate = new Date(f);
      if (t) toDate = new Date(t);
      break;
    case 'all':
    default:
      break;
  }

  return {
    fromDate: fromDate ? fromDate.toISOString() : null,
    toDate: toDate ? toDate.toISOString() : null
  };
}

function onPeriodChange() {
  const period = document.getElementById('filter-period').value;
  document.getElementById('custom-date-range').style.display = period === 'custom' ? 'flex' : 'none';
  if (period !== 'custom') {
    loadData(false);
  }
}

function onCustomDateChange() {
  const f = document.getElementById('filter-from').value;
  const t = document.getElementById('filter-to').value;
  if (f && t) {
    loadData(false);
  }
}

// ==================== RENDER ALL ====================

function renderAll(data) {
  renderKPI(data.kpi);
  renderTieuChiChart(data.tieuChi);
  renderHaiLongChart(data.haiLong);
  renderTrendChart(data.xuHuong);
  renderKhungGioChart(data.phanBoGio);
  renderTopBottom(data.tieuChi);
  renderFeedback(data.yKien);
  renderTyLeGopY(data.tyLeGopY);
  renderDetailTable(data);

  document.getElementById('last-updated').textContent = 'Cập nhật: ' + data.lastUpdated;
  syncFeedbackHeight();
}

function syncFeedbackHeight() {
  setTimeout(function() {
    var leftCol = document.querySelector('.bottom-left');
    var feedbackList = document.querySelector('.bottom-right .feedback-list');
    if (leftCol && feedbackList) {
      var leftHeight = leftCol.offsetHeight;
      var listHeight = leftHeight - 50;
      if (listHeight > 100) {
        feedbackList.style.maxHeight = listHeight + 'px';
      }
    }
  }, 100);
}

// ==================== KPI CARDS ====================

function renderKPI(kpi) {
  animateCountUp('kpi-total', kpi.totalResponses, 0);
  animateCountUp('kpi-avg', kpi.avgDiem, 2);
  animateCountUp('kpi-happy', kpi.pctHaiLong, 2, '%');

  const trendEl = document.getElementById('kpi-trend');
  const trendIcon = document.getElementById('kpi-trend-icon');
  const trendLabel = document.getElementById('kpi-trend-label');

  if (kpi.comparison.noPrevData) {
    trendEl.textContent = '—';
    trendIcon.textContent = '📊';
    trendLabel.textContent = 'Chưa có dữ liệu kỳ trước';
    trendEl.className = 'kpi-value';
  } else {
    const dir = kpi.comparison.direction;
    const change = kpi.comparison.diemChange;
    const arrow = dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→';
    const sign = change > 0 ? '+' : '';

    trendEl.textContent = arrow + ' ' + sign + change.toFixed(2);
    trendIcon.textContent = dir === 'up' ? '📈' : dir === 'down' ? '📉' : '📊';
    trendEl.className = 'kpi-value ' + (dir === 'up' ? 'kpi-trend-up' : dir === 'down' ? 'kpi-trend-down' : '');
    trendLabel.textContent = 'So với kỳ trước (' + kpi.comparison.prevResponses + ' đánh giá)';
  }
}

function animateCountUp(elementId, target, decimals, suffix) {
  const el = document.getElementById(elementId);
  suffix = suffix || '';
  const duration = 800;
  const startTime = Date.now();

  function update() {
    const elapsed = Date.now() - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 4);
    const current = target * eased;

    el.textContent = current.toFixed(decimals) + suffix;

    if (progress < 1) {
      requestAnimationFrame(update);
    } else {
      el.textContent = target.toFixed(decimals) + suffix;
    }
  }

  update();
}

// ==================== TIEU CHI BAR CHART ====================

function renderTieuChiChart(tieuChi) {
  const ctx = document.getElementById('chart-tieuchi').getContext('2d');
  if (chartTieuChi) chartTieuChi.destroy();

  const labels = tieuChi.map(tc => tc.label);
  const values = tieuChi.map(tc => tc.avg);
  const colors = tieuChi.map(tc => tc.isWarning ? '#C62828' : '#D32F2F');

  chartTieuChi = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [{ label: 'Điểm TB', data: values, backgroundColor: colors.map(c => c + 'CC'), borderColor: colors, borderWidth: 1.5, borderRadius: 6, barPercentage: 0.7 }]
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      scales: {
        x: { min: 0, max: 5, ticks: { stepSize: 1, font: { family: 'Be Vietnam Pro', size: 11 } }, grid: { color: '#EDE4DA44' } },
        y: { ticks: { font: { family: 'Be Vietnam Pro', size: 11 }, color: '#2c2017' }, grid: { display: false } }
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: function(ctx) { return 'Điểm TB: ' + ctx.parsed.x.toFixed(2) + '/5'; } } },
        datalabels: { display: true, anchor: 'end', align: 'right', offset: 4, font: { family: 'Be Vietnam Pro', size: 11, weight: '600' }, color: '#2c2017', formatter: function(value) { return value > 0 ? value.toFixed(2) : ''; } }
      }
    }
  });
}

// ==================== HAI LONG DONUT CHART ====================

function renderHaiLongChart(haiLong) {
  const ctx = document.getElementById('chart-hailong').getContext('2d');
  if (chartHaiLong) chartHaiLong.destroy();

  const colors = ['#C62828', '#FF8F00', '#2E7D32', '#1565C0'];

  chartHaiLong = new Chart(ctx, {
    type: 'doughnut',
    data: { labels: haiLong.labels, datasets: [{ data: haiLong.counts, backgroundColor: colors, borderColor: '#FFFFFF', borderWidth: 3, hoverOffset: 8 }] },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '55%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 12, font: { family: 'Be Vietnam Pro', size: 11 }, usePointStyle: true, pointStyle: 'circle' } },
        tooltip: { callbacks: { label: function(ctx) { const pct = haiLong.total > 0 ? (ctx.parsed / haiLong.total * 100).toFixed(2) : '0.00'; return ctx.label + ': ' + ctx.parsed + ' (' + pct + '%)'; } } },
        datalabels: { display: function(ctx) { return ctx.dataset.data[ctx.dataIndex] > 0; }, color: '#FFFFFF', font: { family: 'Be Vietnam Pro', size: 11, weight: '700' }, formatter: function(value) { if (value === 0) return ''; return haiLong.total > 0 ? (value / haiLong.total * 100).toFixed(2) + '%' : '0%'; } }
      }
    }
  });
}

// ==================== TREND LINE CHART ====================

function renderTrendChart(xuHuong) {
  const ctx = document.getElementById('chart-trend').getContext('2d');
  if (chartTrend) chartTrend.destroy();

  chartTrend = new Chart(ctx, {
    type: 'line',
    data: { labels: xuHuong.labels, datasets: [{ label: 'Điểm chất lượng TB', data: xuHuong.data, borderColor: '#D32F2F', backgroundColor: 'rgba(211, 47, 47, 0.06)', borderWidth: 2.5, fill: true, tension: 0.3, pointBackgroundColor: '#D32F2F', pointBorderColor: '#FFFFFF', pointBorderWidth: 2, pointRadius: 4, pointHoverRadius: 6 }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { min: 1, max: 5, ticks: { stepSize: 0.5, font: { family: 'Be Vietnam Pro', size: 11 } }, grid: { color: '#EDE4DA44' } },
        x: { ticks: { font: { family: 'Be Vietnam Pro', size: 10 }, maxRotation: 45 }, grid: { display: false } }
      },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { title: function(ctx) { return (xuHuong.groupBy === 'week' ? 'Tuần bắt đầu ' : '') + ctx[0].label; }, label: function(ctx) { return 'Điểm TB: ' + (ctx.parsed.y !== null ? ctx.parsed.y.toFixed(2) : 'N/A') + '/5'; } } },
        datalabels: { display: function(ctx) { return ctx.dataset.data[ctx.dataIndex] !== null; }, anchor: 'end', align: 'top', offset: 2, font: { family: 'Be Vietnam Pro', size: 10, weight: '600' }, color: '#D32F2F', formatter: function(value) { return value !== null ? value.toFixed(2) : ''; } }
      },
      interaction: { intersect: false, mode: 'index' }
    }
  });
}

// ==================== KHUNG GIỜ CHART ====================

function renderKhungGioChart(phanBoGio) {
  if (!phanBoGio) return;
  const ctx = document.getElementById('chart-khunggio').getContext('2d');
  if (chartKhungGio) chartKhungGio.destroy();

  const infoEl = document.getElementById('peak-hour-info');
  if (phanBoGio.peakCount > 0) {
    infoEl.textContent = 'Giờ cao điểm đánh giá: ' + phanBoGio.peakHour + ' (' + phanBoGio.peakCount + ' phản hồi)';
  } else {
    infoEl.textContent = '';
  }

  chartKhungGio = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: phanBoGio.labels,
      datasets: [
        { label: 'Số lượng đánh giá', data: phanBoGio.counts, backgroundColor: '#D32F2F', borderColor: '#B71C1C', borderWidth: 1, borderRadius: 4, yAxisID: 'y', order: 2 },
        { label: 'Điểm chất lượng TB', data: phanBoGio.avgs, type: 'line', borderColor: '#1565C0', backgroundColor: 'rgba(21, 101, 192, 0.1)', borderWidth: 2.5, fill: false, tension: 0.3, pointBackgroundColor: '#1565C0', pointBorderColor: '#FFFFFF', pointBorderWidth: 2, pointRadius: 4, pointHoverRadius: 6, yAxisID: 'y1', order: 1, spanGaps: true }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        y: { position: 'left', beginAtZero: true, title: { display: true, text: 'Số lượng', font: { family: 'Be Vietnam Pro', size: 11 } }, ticks: { font: { family: 'Be Vietnam Pro', size: 10 }, stepSize: 1 }, grid: { color: '#EDE4DA33' } },
        y1: { position: 'right', min: 1, max: 5, title: { display: true, text: 'Điểm TB (/5)', font: { family: 'Be Vietnam Pro', size: 11 } }, ticks: { font: { family: 'Be Vietnam Pro', size: 10 }, stepSize: 1 }, grid: { display: false } },
        x: { ticks: { font: { family: 'Be Vietnam Pro', size: 10 } }, grid: { display: false } }
      },
      plugins: {
        legend: { position: 'top', labels: { padding: 12, font: { family: 'Be Vietnam Pro', size: 11 }, usePointStyle: true, pointStyle: 'circle' } },
        tooltip: { callbacks: { label: function(ctx) { if (ctx.dataset.yAxisID === 'y1') return 'Điểm TB: ' + (ctx.parsed.y !== null ? ctx.parsed.y.toFixed(2) : 'N/A') + '/5'; return 'Số đánh giá: ' + ctx.parsed.y; } } },
        datalabels: { display: function(ctx) { if (ctx.datasetIndex === 0) return ctx.dataset.data[ctx.dataIndex] > 0; return ctx.dataset.data[ctx.dataIndex] !== null; }, anchor: 'end', align: 'top', offset: 2, font: { family: 'Be Vietnam Pro', size: 9, weight: '600' }, color: function(ctx) { return ctx.datasetIndex === 0 ? '#D32F2F' : '#1565C0'; }, formatter: function(value, ctx) { if (value === null || value === 0) return ''; if (ctx.datasetIndex === 1) return value.toFixed(2); return value; } }
      }
    }
  });
}

// ==================== TOP/BOTTOM TIEU CHI ====================

function renderTopBottom(tieuChi) {
  const topEl = document.getElementById('top-tieuchi');
  const bottomEl = document.getElementById('bottom-tieuchi');

  const sorted = [...tieuChi].sort((a, b) => b.avg - a.avg);
  const topList = sorted.slice(0, 3);
  const bottomList = sorted.slice(3);

  const topIcons = ['🥇', '🥈', '🥉'];
  topEl.innerHTML = topList.map((tc, i) => {
    return '<div class="rank-item animate-in" style="animation-delay:' + (i * 0.05) + 's">' +
      '<span class="rank-icon">' + topIcons[i] + '</span>' +
      '<span class="rank-label">' + tc.label + '</span>' +
      '<span class="rank-score">' + tc.avg.toFixed(2) + '</span></div>';
  }).join('');

  bottomEl.innerHTML = bottomList.map((tc, i) => {
    const isWarn = tc.isWarning;
    return '<div class="rank-item' + (isWarn ? ' warning' : '') + ' animate-in" style="animation-delay:' + (i * 0.05) + 's">' +
      '<span class="rank-icon">' + (isWarn ? '🔴' : '🟡') + '</span>' +
      '<span class="rank-label">' + tc.label + '</span>' +
      '<span class="rank-score">' + tc.avg.toFixed(2) + '</span></div>';
  }).join('');
}

// ==================== FEEDBACK LIST ====================

function renderFeedback(yKien) {
  const el = document.getElementById('feedback-list');

  if (!yKien || yKien.length === 0) {
    el.innerHTML = '<div class="feedback-empty">Chưa có ý kiến nào trong khoảng thời gian này.</div>';
    return;
  }

  let html = '';
  for (let i = 0; i < yKien.length; i++) {
    const yk = yKien[i];
    const text = (yk.text || '').trim();
    if (!text) continue;
    html += '<div class="feedback-item animate-in" style="animation-delay:' + (i * 0.05) + 's">';
    html += '<div class="feedback-text">\u201C' + escapeHtml(text) + '\u201D</div>';
    html += '<div class="feedback-time">\uD83D\uDD50 ' + escapeHtml(yk.time) + '</div>';
    html += '</div>';
  }

  if (!html) {
    el.innerHTML = '<div class="feedback-empty">Chưa có ý kiến nào trong khoảng thời gian này.</div>';
    return;
  }
  el.innerHTML = html;
}

// ==================== TỶ LỆ GÓP Ý ====================

function renderTyLeGopY(tyLe) {
  const el = document.getElementById('ty-le-gopy');
  const pctDisplay = typeof tyLe.pctGopY === 'number' ? tyLe.pctGopY.toFixed(2) : tyLe.pctGopY;
  el.innerHTML =
    '<div style="flex:1">' +
      '<div class="gopy-pct">' + pctDisplay + '%</div>' +
      '<div class="gopy-text">' + tyLe.coGopY + ' / ' + (tyLe.coGopY + tyLe.khongGopY) + ' khách để lại ý kiến</div>' +
      '<div class="gopy-bar"><div class="gopy-bar-fill" style="width:' + pctDisplay + '%"></div></div>' +
    '</div>';
}

// ==================== DETAIL TABLE ====================

function toggleDetailTable() {
  const content = document.getElementById('detail-content');
  const icon = document.getElementById('detail-toggle-icon');
  const text = document.getElementById('detail-toggle-text');

  if (content.classList.contains('collapsed')) {
    content.classList.remove('collapsed');
    icon.classList.add('open');
    text.textContent = 'Thu gọn';
  } else {
    content.classList.add('collapsed');
    icon.classList.remove('open');
    text.textContent = 'Mở rộng';
  }
}

function renderDetailTable(data) {
  if (!data || !data.detailRows) return;

  const tbody = document.getElementById('detail-tbody');
  const countEl = document.getElementById('detail-count');
  const rows = data.detailRows;

  countEl.textContent = rows.length + ' dòng dữ liệu';

  let html = '';
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    html += '<tr>';
    html += '<td>' + escapeHtml(r.timestamp) + '</td>';
    html += '<td>' + (r.avgTC !== null ? r.avgTC.toFixed(2) : '—') + '</td>';
    for (let j = 0; j < 7; j++) {
      const val = r.tieuChi[j];
      const cls = (val !== null && val < 4) ? ' class="cell-warning"' : '';
      html += '<td' + cls + '>' + (val !== null ? val : '—') + '</td>';
    }
    html += '<td>' + (r.haiLong !== null ? r.haiLong : '—') + '</td>';
    html += '<td class="cell-ykien">' + escapeHtml(r.yKien || '') + '</td>';
    html += '</tr>';
  }
  tbody.innerHTML = html;
}

// ==================== EXPORT CSV ====================

function exportCSV() {
  if (!dashboardData || !dashboardData.detailRows) return;

  const rows = dashboardData.detailRows;
  const headers = ['Thời gian', 'Điểm TB', 'Hình thức món ăn', 'Mùi vị phù hợp', 'Thực phẩm tươi chín kỹ', 'Khẩu phần định lượng', 'Cơm mặn rau canh cân đối', 'Món ăn đủ nóng', 'Dụng cụ khu vực sạch sẽ', 'Hài lòng (1-4)', 'Ý kiến'];

  let csv = '\uFEFF';
  csv += headers.join(',') + '\n';

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const line = [
      '"' + (r.timestamp || '') + '"',
      r.avgTC !== null ? r.avgTC.toFixed(2) : '',
      r.tieuChi[0] !== null ? r.tieuChi[0] : '',
      r.tieuChi[1] !== null ? r.tieuChi[1] : '',
      r.tieuChi[2] !== null ? r.tieuChi[2] : '',
      r.tieuChi[3] !== null ? r.tieuChi[3] : '',
      r.tieuChi[4] !== null ? r.tieuChi[4] : '',
      r.tieuChi[5] !== null ? r.tieuChi[5] : '',
      r.tieuChi[6] !== null ? r.tieuChi[6] : '',
      r.haiLong !== null ? r.haiLong : '',
      '"' + (r.yKien || '').replace(/"/g, '""') + '"'
    ];
    csv += line.join(',') + '\n';
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'danh_gia_chat_luong_' + new Date().toISOString().slice(0,10) + '.csv';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==================== UTILITIES ====================

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
