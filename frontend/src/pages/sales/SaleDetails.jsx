import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios.js';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';

const paymentStatusLabels = {
  paid: 'Paid',
  partial: 'Partial',
  unpaid: 'Unpaid',
};

export default function SaleDetails() {
  const { saleId } = useParams();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadSale = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await api.get(`/sales/${saleId}`);
        if (active) setSale(res.data.data.sale);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load this sale.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSale();
    return () => {
      active = false;
    };
  }, [saleId]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div>
        <Link to="/sales" className="btn btn-ghost btn-sm print:hidden">
          Back to sales
        </Link>
        <div className="mt-4 rounded-lg border border-base-300 bg-base-100 p-8 text-center">
          <h1 className="text-xl font-bold">Sale unavailable</h1>
          <p className="mt-2 text-sm text-base-content/60">
            {error || 'The requested sale could not be found.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <Link to="/sales" className="btn btn-ghost btn-sm self-start">
          Back to sales
        </Link>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => window.print()}
        >
          Print invoice
        </button>
      </div>

      <article className="rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col gap-4 border-b border-base-300 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">
              Mart POS
            </p>
            <h1 className="mt-1 text-2xl font-bold">Sale invoice</h1>
            <p className="mt-1 text-base-content/60">{sale.invoiceNumber}</p>
          </div>
          <span
            className={`badge ${
              sale.paymentStatus === 'paid'
                ? 'badge-success'
                : sale.paymentStatus === 'partial'
                  ? 'badge-warning'
                  : 'badge-error'
            }`}
          >
            {paymentStatusLabels[sale.paymentStatus] || sale.paymentStatus}
          </span>
        </header>

        <section className="grid gap-6 py-6 sm:grid-cols-3">
          <div>
            <h2 className="text-xs font-semibold uppercase text-base-content/50">
              Sale date
            </h2>
            <p className="mt-1 font-medium">{formatDateTime(sale.createdAt)}</p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase text-base-content/50">
              Customer
            </h2>
            <p className="mt-1 font-medium">{sale.customer?.name || 'Walk-in customer'}</p>
            {sale.customer?.phone && (
              <p className="text-sm text-base-content/60">{sale.customer.phone}</p>
            )}
            {sale.customer?.address && (
              <p className="text-sm text-base-content/60">{sale.customer.address}</p>
            )}
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase text-base-content/50">
              Cashier
            </h2>
            <p className="mt-1 font-medium">{sale.user?.username || '-'}</p>
            {sale.user?.email && (
              <p className="text-sm text-base-content/60">{sale.user.email}</p>
            )}
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="text-right">Unit price</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Line total</th>
              </tr>
            </thead>
            <tbody>
              {(sale.items || []).map((item, index) => (
                <tr key={`${item.product?._id || 'product'}-${index}`}>
                  <td>
                    <p className="font-medium">
                      {item.product?.name || 'Product unavailable'}
                    </p>
                    {item.product?.code && (
                      <p className="text-xs text-base-content/60">
                        Code: {item.product.code}
                      </p>
                    )}
                  </td>
                  <td className="text-right">{formatMoney(item.unitPrice)}</td>
                  <td className="text-right">{item.quantity}</td>
                  <td className="text-right font-medium">
                    {formatMoney(item.totalPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="ml-auto mt-6 w-full max-w-sm space-y-2 border-t border-base-300 pt-4">
          <div className="flex justify-between">
            <span className="text-base-content/70">Total</span>
            <span className="font-semibold">{formatMoney(sale.totalCost)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-base-content/70">Paid</span>
            <span>{formatMoney(sale.paidAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-base-content/70">Due</span>
            <span>{formatMoney(sale.dueAmount)}</span>
          </div>
          {sale.changeAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-base-content/70">Change</span>
              <span>{formatMoney(sale.changeAmount)}</span>
            </div>
          )}
        </section>

        <footer className="mt-8 border-t border-base-300 pt-4 text-center text-sm text-base-content/50">
          Thank you for your purchase.
        </footer>
      </article>
    </div>
  );
}
