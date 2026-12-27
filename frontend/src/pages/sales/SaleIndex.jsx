import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';

const paymentStatusLabels = {
  paid: 'Paid',
  partial: 'Partial',
  unpaid: 'Unpaid',
};

export default function SaleIndex() {
  const [sales, setSales] = useState([]);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadSales = async () => {
      try {
        const res = await api.get('/sales');
        if (active) setSales(res.data.data.sales);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load sales.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSales();
    return () => {
      active = false;
    };
  }, []);

  const filteredSales = useMemo(() => {
    const query = search.trim().toLowerCase();

    return sales.filter((sale) => {
      const saleDate = sale.createdAt?.slice(0, 10) || '';
      const matchesStatus = !paymentStatus || sale.paymentStatus === paymentStatus;
      const matchesFromDate = !fromDate || saleDate >= fromDate;
      const matchesToDate = !toDate || saleDate <= toDate;
      const searchableText = [
        sale.invoiceNumber,
        sale.customer?.name,
        sale.customer?.phone,
        sale.user?.username,
        ...(sale.items || []).flatMap(({ product }) => [
          product?.name,
          product?.code,
        ]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return (
        matchesStatus &&
        matchesFromDate &&
        matchesToDate &&
        (!query || searchableText.includes(query))
      );
    });
  }, [sales, search, paymentStatus, fromDate, toDate]);

  const clearFilters = () => {
    setSearch('');
    setPaymentStatus('');
    setFromDate('');
    setToDate('');
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Sales</h1>
          <p className="text-sm text-base-content/60">
            Search invoices and filter by payment status or date.
          </p>
        </div>
        <Link to="/sales/new" className="btn btn-primary btn-sm">
          New sale
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <input
          type="search"
          className="input input-bordered w-full xl:col-span-2"
          placeholder="Search invoice, customer, product, or cashier"
          aria-label="Search sales"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="select select-bordered w-full"
          aria-label="Filter by payment status"
          value={paymentStatus}
          onChange={(event) => setPaymentStatus(event.target.value)}
        >
          <option value="">All payment statuses</option>
          {Object.entries(paymentStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="input input-bordered w-full"
          aria-label="Filter sales from date"
          value={fromDate}
          max={toDate || undefined}
          onChange={(event) => setFromDate(event.target.value)}
        />
        <input
          type="date"
          className="input input-bordered w-full"
          aria-label="Filter sales through date"
          value={toDate}
          min={fromDate || undefined}
          onChange={(event) => setToDate(event.target.value)}
        />
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-base-content/60">
        <span>
          Showing {filteredSales.length} of {sales.length} sales
        </span>
        {(search || paymentStatus || fromDate || toDate) && (
          <button type="button" className="btn btn-ghost btn-xs" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
          {sales.length ? 'No sales match these filters.' : 'No sales yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Cashier</th>
                <th>Items</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map((sale) => (
                <tr key={sale._id}>
                  <td className="font-medium">
                    <Link
                      to={`/sales/${sale._id}`}
                      className="link link-primary"
                    >
                      {sale.invoiceNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{formatDateTime(sale.createdAt)}</td>
                  <td>{sale.customer?.name || 'Walk-in'}</td>
                  <td>{sale.user?.username || '-'}</td>
                  <td>
                    <div className="max-w-56">
                      <p>{sale.items?.length || 0} item(s)</p>
                      <p className="truncate text-xs text-base-content/60">
                        {(sale.items || [])
                          .map(({ product }) => product?.name)
                          .filter(Boolean)
                          .join(', ') || '-'}
                      </p>
                    </div>
                  </td>
                  <td className="font-medium">{formatMoney(sale.totalCost)}</td>
                  <td>{formatMoney(sale.paidAmount)}</td>
                  <td>{formatMoney(sale.dueAmount)}</td>
                  <td>
                    <span
                      className={`badge badge-sm ${
                        sale.paymentStatus === 'paid'
                          ? 'badge-success'
                          : sale.paymentStatus === 'partial'
                            ? 'badge-warning'
                            : 'badge-error'
                      }`}
                    >
                      {paymentStatusLabels[sale.paymentStatus] || sale.paymentStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
