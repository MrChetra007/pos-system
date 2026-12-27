import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatMoney } from '../../utils/format.js';

const toDateInput = (date) => date.toISOString().slice(0, 10);

export default function ReportIndex() {
  const today = new Date();
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 29);

  const [fromDate, setFromDate] = useState(toDateInput(thirtyDaysAgo));
  const [toDate, setToDate] = useState(toDateInput(today));
  const [threshold, setThreshold] = useState(10);
  const [lowOnly, setLowOnly] = useState(false);
  const [salesReport, setSalesReport] = useState(null);
  const [stockReport, setStockReport] = useState(null);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadReports = async () => {
      setLoading(true);
      setError('');

      try {
        const [salesRes, stockRes, dashboardRes] = await Promise.all([
          api.get('/reports/sales', {
            params: { from: fromDate, to: toDate },
          }),
          api.get('/reports/stock', {
            params: { threshold, lowOnly: lowOnly ? 'true' : 'false' },
          }),
          api.get('/reports/dashboard'),
        ]);

        if (active) {
          setSalesReport(salesRes.data.data);
          setStockReport(stockRes.data.data);
          setDashboardStats(dashboardRes.data.data);
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load reports.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadReports();
    return () => {
      active = false;
    };
  }, [fromDate, toDate, threshold, lowOnly]);

  const chartData = useMemo(() => {
    if (!salesReport) return [];

    const revenueByDate = new Map(
      (salesReport.dailyBreakdown || []).map((day) => [day.date, day.revenue])
    );
    const data = [];
    const start = new Date(`${fromDate}T00:00:00Z`);
    const end = new Date(`${toDate}T00:00:00Z`);

    for (
      const date = new Date(start);
      date <= end;
      date.setUTCDate(date.getUTCDate() + 1)
    ) {
      const key = date.toISOString().slice(0, 10);
      data.push({
        date: key,
        revenue: revenueByDate.get(key) || 0,
      });
    }

    return data;
  }, [salesReport, fromDate, toDate]);

  const maxRevenue = Math.max(...chartData.map((day) => day.revenue), 1);
  const chartWidth = 800;
  const chartHeight = 300;
  const chartPadding = { top: 18, right: 18, bottom: 52, left: 74 };
  const chartInnerWidth = chartWidth - chartPadding.left - chartPadding.right;
  const chartInnerHeight = chartHeight - chartPadding.top - chartPadding.bottom;
  const chartPoints = chartData.map((day, index) => {
    const x =
      chartPadding.left +
      (chartData.length === 1
        ? chartInnerWidth / 2
        : (index / (chartData.length - 1)) * chartInnerWidth);
    const y =
      chartPadding.top +
      chartInnerHeight -
      (day.revenue / maxRevenue) * chartInnerHeight;
    return { ...day, x, y };
  });
  const chartLine = chartPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ');
  const chartArea = chartPoints.length
    ? `${chartLine} L ${chartPoints.at(-1).x} ${chartPadding.top + chartInnerHeight} L ${chartPoints[0].x} ${chartPadding.top + chartInnerHeight} Z`
    : '';
  const dateLabelCount = chartData.length > 8 ? 8 : chartData.length;
  const dateLabelIndexes = Array.from(
    { length: dateLabelCount },
    (_, index) =>
      chartData.length === 1
        ? 0
        : Math.round((index / (dateLabelCount - 1)) * (chartData.length - 1))
  );

  const formatChartDate = (value) =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-sm text-base-content/60">
          Review sales performance and inventory value.
        </p>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <section className="mb-6 grid gap-3 rounded-lg border border-base-300 bg-base-100 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="form-control">
          <span className="label-text mb-1">Sales from</span>
          <input
            type="date"
            className="input input-bordered w-full"
            value={fromDate}
            max={toDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </label>
        <label className="form-control">
          <span className="label-text mb-1">Sales through</span>
          <input
            type="date"
            className="input input-bordered w-full"
            value={toDate}
            min={fromDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </label>
        <label className="form-control">
          <span className="label-text mb-1">Low-stock threshold</span>
          <input
            type="number"
            min="0"
            className="input input-bordered w-full"
            value={threshold}
            onChange={(event) => setThreshold(Math.max(0, Number(event.target.value) || 0))}
          />
        </label>
        <label className="form-control justify-end">
          <span className="label-text mb-1">Stock filter</span>
          <label className="flex h-12 items-center gap-3 rounded-lg border border-base-300 px-3">
            <input
              type="checkbox"
              className="checkbox checkbox-primary"
              checked={lowOnly}
              onChange={(event) => setLowOnly(event.target.checked)}
            />
            <span>Low stock only</span>
          </label>
        </label>
      </section>

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : (
        <>
          {dashboardStats && (
            <section className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <div className="card border border-base-300 bg-base-100 shadow-sm">
                <div className="card-body">
                  <p className="text-sm text-base-content/60">Today&apos;s revenue</p>
                  <p className="text-2xl font-bold text-primary">
                    {formatMoney(dashboardStats.todayRevenue)}
                  </p>
                </div>
              </div>
              <div className="card border border-base-300 bg-base-100 shadow-sm">
                <div className="card-body">
                  <p className="text-sm text-base-content/60">Today&apos;s sales</p>
                  <p className="text-2xl font-bold">{dashboardStats.todaySalesCount}</p>
                </div>
              </div>
              <div className="card border border-base-300 bg-base-100 shadow-sm">
                <div className="card-body">
                  <p className="text-sm text-base-content/60">Products</p>
                  <p className="text-2xl font-bold">{dashboardStats.totalProducts}</p>
                </div>
              </div>
              <div className="card border border-base-300 bg-base-100 shadow-sm">
                <div className="card-body">
                  <p className="text-sm text-base-content/60">Low stock</p>
                  <p className="text-2xl font-bold text-warning">
                    {dashboardStats.lowStockCount}
                  </p>
                </div>
              </div>
              <div className="card border border-base-300 bg-base-100 shadow-sm">
                <div className="card-body">
                  <p className="text-sm text-base-content/60">Customer due</p>
                  <p className="text-2xl font-bold">{formatMoney(dashboardStats.totalDue)}</p>
                </div>
              </div>
            </section>
          )}

          {salesReport && (
            <section className="mb-4 grid gap-4">
              <div className="card border border-base-300 bg-base-100 shadow-sm">
                <div className="card-body">
                  <h2 className="card-title text-lg">Sales revenue</h2>
                  {chartData.length === 0 ? (
                    <p className="py-8 text-center text-base-content/60">No dates in this range.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <svg
                        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                        className="min-w-[620px] w-full"
                        role="img"
                        aria-label={`Daily revenue from ${formatChartDate(fromDate)} to ${formatChartDate(toDate)}`}
                      >
                        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                          const y =
                            chartPadding.top +
                            chartInnerHeight -
                            ratio * chartInnerHeight;
                          return (
                            <g key={ratio}>
                              <line
                                x1={chartPadding.left}
                                y1={y}
                                x2={chartWidth - chartPadding.right}
                                y2={y}
                                stroke="currentColor"
                                className="text-base-300"
                                strokeWidth="1"
                              />
                              <text
                                x={chartPadding.left - 10}
                                y={y + 4}
                                textAnchor="end"
                                className="fill-white text-[11px]"
                                style={{ fill: '#ffffff' }}
                              >
                                {formatMoney(maxRevenue * ratio)}
                              </text>
                            </g>
                          );
                        })}

                        {chartArea && (
                          <path d={chartArea} className="fill-primary/10" />
                        )}
                        {chartLine && (
                          <path
                            d={chartLine}
                            fill="none"
                            stroke="currentColor"
                            className="text-primary"
                            strokeWidth="3"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                          />
                        )}

                        {chartPoints.map((point) => (
                          <g key={point.date}>
                            <circle
                              cx={point.x}
                              cy={point.y}
                              r="4"
                              className="fill-base-100 stroke-primary"
                              strokeWidth="2"
                            >
                              <title>{`${formatChartDate(point.date)}: ${formatMoney(point.revenue)} revenue`}</title>
                            </circle>
                          </g>
                        ))}

                        {dateLabelIndexes.map((index) => {
                          const point = chartPoints[index];
                          return (
                            <text
                              key={point.date}
                              x={point.x}
                              y={chartHeight - 18}
                              textAnchor="middle"
                              className="fill-white text-[11px]"
                              style={{ fill: '#ffffff' }}
                            >
                              {formatChartDate(point.date)}
                            </text>
                          );
                        })}

                        <text
                          x={chartPadding.left}
                          y={chartPadding.top - 5}
                          className="fill-white/70 text-[11px]"
                          style={{ fill: '#ffffff' }}
                        >
                          Revenue ({fromDate} to {toDate})
                        </text>
                      </svg>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Revenue</p>
                    <p className="text-2xl font-bold text-primary">
                      {formatMoney(salesReport.totalRevenue)}
                    </p>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Paid</p>
                    <p className="text-2xl font-bold">
                      {formatMoney(salesReport.totalPaid)}
                    </p>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Due</p>
                    <p className="text-2xl font-bold text-warning">
                      {formatMoney(salesReport.totalDue)}
                    </p>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Sales</p>
                    <p className="text-2xl font-bold">{salesReport.salesCount}</p>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Items sold</p>
                    <p className="text-2xl font-bold">{salesReport.totalItemsSold}</p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {stockReport && (
            <section className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Stock units</p>
                    <p className="text-2xl font-bold">{stockReport.totalStockCount}</p>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Stock value</p>
                    <p className="text-2xl font-bold text-primary">
                      {formatMoney(stockReport.totalStockValue)}
                    </p>
                  </div>
                </div>
                <div className="card border border-base-300 bg-base-100 shadow-sm">
                  <div className="card-body">
                    <p className="text-sm text-base-content/60">Low-stock products</p>
                    <p className="text-2xl font-bold text-warning">
                      {stockReport.lowStockCount}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Category</th>
                      <th className="text-right">Stock</th>
                      <th className="text-right">Cost</th>
                      <th className="text-right">Sale price</th>
                      <th className="text-right">Stock value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockReport.products.map((product) => (
                      <tr key={product._id}>
                        <td>
                          <p className="font-medium">{product.name}</p>
                          {product.code && (
                            <p className="text-xs text-base-content/60">{product.code}</p>
                          )}
                        </td>
                        <td>{product.category?.name || '-'}</td>
                        <td className="text-right">
                          <span className={product.lowStock ? 'badge badge-warning badge-sm' : ''}>
                            {product.currentStock}
                          </span>
                        </td>
                        <td className="text-right">{formatMoney(product.costPrice)}</td>
                        <td className="text-right">{formatMoney(product.salePrice)}</td>
                        <td className="text-right font-medium">
                          {formatMoney(product.stockValue)}
                        </td>
                      </tr>
                    ))}
                    {stockReport.products.length === 0 && (
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-base-content/60">
                          No products match this stock filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
