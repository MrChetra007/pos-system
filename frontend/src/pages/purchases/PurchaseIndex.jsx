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

export default function PurchaseIndex() {
  const [purchases, setPurchases] = useState([]);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadPurchases = async () => {
      try {
        const res = await api.get('/purchases');
        if (active) setPurchases(res.data.data.purchases);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load purchases.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPurchases();
    return () => {
      active = false;
    };
  }, []);

  const filteredPurchases = useMemo(() => {
    const query = search.trim().toLowerCase();

    return purchases.filter((purchase) => {
      const purchaseDate = (purchase.purchaseDate || purchase.createdAt)?.slice(0, 10) || '';
      const searchableText = [
        purchase.invoiceNumber,
        purchase.supplier?.businessName,
        purchase.supplier?.name,
        purchase.supplier?.phone,
        purchase.user?.username,
        ...(purchase.items || []).flatMap(({ product }) => [
          product?.name,
          product?.code,
        ]),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return (
        (!paymentStatus || purchase.paymentStatus === paymentStatus) &&
        (!fromDate || purchaseDate >= fromDate) &&
        (!toDate || purchaseDate <= toDate) &&
        (!query || searchableText.includes(query))
      );
    });
  }, [purchases, search, paymentStatus, fromDate, toDate]);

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
          <h1 className="text-2xl font-bold">Purchases</h1>
          <p className="text-sm text-base-content/60">
            Review supplier invoices and stock purchases.
          </p>
        </div>
        <Link to="/purchases/new" className="btn btn-primary btn-sm">
          New purchase
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <input
          type="search"
          className="input input-bordered w-full xl:col-span-2"
          placeholder="Search invoice, supplier, product, or recorder"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="select select-bordered w-full"
          value={paymentStatus}
          onChange={(event) => setPaymentStatus(event.target.value)}
        >
          <option value="">All payment statuses</option>
          {Object.entries(paymentStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input
          type="date"
          className="input input-bordered w-full"
          value={fromDate}
          max={toDate || undefined}
          onChange={(event) => setFromDate(event.target.value)}
        />
        <input
          type="date"
          className="input input-bordered w-full"
          value={toDate}
          min={fromDate || undefined}
          onChange={(event) => setToDate(event.target.value)}
        />
      </div>

      <div className="mb-3 flex items-center justify-between text-sm text-base-content/60">
        <span>Showing {filteredPurchases.length} of {purchases.length} purchases</span>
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
      ) : filteredPurchases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
          {purchases.length ? 'No purchases match these filters.' : 'No purchases yet.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>Items</th>
                <th>Total</th>
                <th>Paid</th>
                <th>Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredPurchases.map((purchase) => (
                <tr key={purchase._id}>
                  <td className="font-medium">
                    <Link to={`/purchases/${purchase._id}`} className="link link-primary">
                      {purchase.invoiceNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">
                    {formatDateTime(purchase.purchaseDate || purchase.createdAt)}
                  </td>
                  <td>{purchase.supplier?.businessName || '-'}</td>
                  <td>{purchase.items?.length || 0} item(s)</td>
                  <td className="font-medium">{formatMoney(purchase.totalCost)}</td>
                  <td>{formatMoney(purchase.paidAmount)}</td>
                  <td>{formatMoney(purchase.dueAmount)}</td>
                  <td>
                    <span className={`badge badge-sm ${
                      purchase.paymentStatus === 'paid'
                        ? 'badge-success'
                        : purchase.paymentStatus === 'partial'
                          ? 'badge-warning'
                          : 'badge-error'
                    }`}>
                      {paymentStatusLabels[purchase.paymentStatus] || purchase.paymentStatus}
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
