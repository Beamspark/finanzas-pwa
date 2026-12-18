/**
 * Módulo de gráficos con Chart.js reactivo al tema claro/oscuro del sistema.
 */

import { CATEGORY_STYLES, formatCurrency } from './config.js';

let categoryChartInstance = null;
let lastChartEntries = [];
let lastChartCurrency = 'EUR';
const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

function getThemeColors() {
  const isDark = darkMediaQuery.matches;
  return {
    isDark,
    surfaceBorder: isDark ? '#1C1C1E' : '#FFFFFF',
    textPrimary: isDark ? '#F8FAFC' : '#0F172A',
    textSecondary: isDark ? '#94A3B8' : '#64748B',
    tooltipBg: isDark ? 'rgba(28, 28, 30, 0.96)' : 'rgba(15, 23, 42, 0.94)',
    tooltipBorder: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.08)'
  };
}

function applyChartTheme(chart) {
  if (!chart) return;
  const theme = getThemeColors();

  chart.data.datasets.forEach((ds) => {
    ds.borderColor = theme.surfaceBorder;
  });

  if (chart.options.plugins?.legend?.labels) {
    chart.options.plugins.legend.labels.color = theme.textSecondary;
  }

  if (chart.options.plugins?.tooltip) {
    chart.options.plugins.tooltip.backgroundColor = theme.tooltipBg;
    chart.options.plugins.tooltip.borderColor = theme.tooltipBorder;
    chart.options.plugins.tooltip.titleColor = '#F8FAFC';
    chart.options.plugins.tooltip.bodyColor = '#E2E8F0';
  }

  chart.update('none');
}

darkMediaQuery.addEventListener('change', () => {
  if (categoryChartInstance) {
    applyChartTheme(categoryChartInstance);
  }
});

/**
 * Renderiza o actualiza el gráfico donut de gastos por categoría.
 * @param {HTMLCanvasElement} canvas
 * @param {Array<{ categoria: string, total: number, percent: number }>} entries
 * @param {string} currency
 */
export function renderCategoryChart(canvas, entries, currency = 'EUR') {
  if (!canvas || typeof window.Chart === 'undefined') {
    return;
  }

  lastChartEntries = entries || [];
  lastChartCurrency = currency || 'EUR';

  if (!lastChartEntries.length) {
    if (categoryChartInstance) {
      categoryChartInstance.destroy();
      categoryChartInstance = null;
    }
    return;
  }

  const theme = getThemeColors();
  const labels = lastChartEntries.map((item) => item.categoria);
  const values = lastChartEntries.map((item) => item.total);
  const colors = lastChartEntries.map(
    (item) => CATEGORY_STYLES[item.categoria]?.color || '#64748B'
  );

  if (categoryChartInstance) {
    categoryChartInstance.data.labels = labels;
    categoryChartInstance.data.datasets[0].data = values;
    categoryChartInstance.data.datasets[0].backgroundColor = colors;
    applyChartTheme(categoryChartInstance);
    categoryChartInstance.update();
    return;
  }

  const ctx = canvas.getContext('2d');
  categoryChartInstance = new window.Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: colors,
          borderColor: theme.surfaceBorder,
          borderWidth: 3,
          hoverOffset: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      animation: {
        duration: 420
      },
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: theme.tooltipBg,
          borderColor: theme.tooltipBorder,
          borderWidth: 1,
          padding: 10,
          cornerRadius: 12,
          titleColor: '#F8FAFC',
          bodyColor: '#E2E8F0',
          callbacks: {
            label(context) {
              const entry = lastChartEntries[context.dataIndex];
              if (!entry) return '';
              return ` ${formatCurrency(entry.total, lastChartCurrency)} (${entry.percent.toFixed(1)}%)`;
            }
          }
        }
      }
    }
  });
}

export function destroyCategoryChart() {
  if (categoryChartInstance) {
    categoryChartInstance.destroy();
    categoryChartInstance = null;
  }
}
