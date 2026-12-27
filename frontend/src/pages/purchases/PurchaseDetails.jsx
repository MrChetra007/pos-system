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

export default function PurchaseDetails() {
  const { purchaseId } = useParams();
  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadPurchase = async () => {
      try {
        const res = await api.get(`/purchases/${purchaseId}`);
        if (active) setPurchase(res.data.data.purchase);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load this purchase.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPurchase();
    return () => {
      active = false;
    };
  }, [purchaseId]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  if (error || !purchase) {
    return (
      <div>
        <Link to="/purchases" className="btn btn-ghost btn-sm print:hidden">
          Back to purchases
        </Link>
        <div className="mt-4 rounded-lg border border-base-300 bg-base-100 p-8 text-center">
          <h1 className="text-xl font-bold">Purchase unavailable</h1>
          <p className="mt-2 text-sm text-base-content/60">
            {error || 'The requested purchase could not be found.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between print:hidden">
        <Link to="/purchases" className="btn btn-ghost btn-sm">
          Back to purchases
        </Link>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => window.print()}>
          Print invoice
        </button>
      </div>

      <article className="rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm sm:p-8 print:border-0 print:p-0">
        <header className="flex items-start justify-between border-b border-base-300 pb-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">Mart POS</p>
            <h1 className="mt-1 text-2xl font-bold">Purchase invoice</h1>
            <p className="mt-1 text-base-content/60">{purchase.invoiceNumber}</p>
          </div>
          <span className={`badge ${
            purchase.paymentStatus === 'paid'
              ? 'badge-success'
              : purchase.paymentStatus === 'partial'
                ? 'badge-warning'
                : 'badge-error'
          }`}>
            {paymentStatusLabels[purchase.paymentStatus] || purchase.paymentStatus}
          </span>
        </header>

        <section className="grid gap-6 py-6 sm:grid-cols-3">
          <div>
            <h2 className="text-xs font-semibold uppercase text-base-content/50">Purchase date</h2>
            <p className="mt-1 font-medium">
              {formatDateTime(purchase.purchaseDate || purchase.createdAt)}
            </p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase text-base-content/50">Supplier</h2>
            <p className="mt-1 font-medium">{purchase.supplier?.businessName || '-'}</p>
            {purchase.supplier?.name && (
              <p className="text-sm text-base-content/60">{purchase.supplier.name}</p>
            )}
            {purchase.supplier?.phone && (
              <p className="text-sm text-base-content/60">{purchase.supplier.phone}</p>
            )}
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase text-base-content/50">Recorded by</h2>
            <p className="mt-1 font-medium">{purchase.user?.username || '-'}</p>
            {purchase.user?.email && (
              <p className="text-sm text-base-content/60">{purchase.user.email}</p>
            )}
          </div>
        </section>

        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="text-right">Cost</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Line total</th>
              </tr>
            </thead>
            <tbody>
              {(purchase.items || []).map((item, index) => (
                <tr key={`${item.product?._id || 'product'}-${index}`}>
                  <td>
                    <p className="font-medium">{item.product?.name || 'Product unavailable'}</p>
                    {item.product?.code && (
                      <p className="text-xs text-base-content/60">Code: {item.product.code}</p>
                    )}
                  </td>
                  <td className="text-right">{formatMoney(item.unitPrice)}</td>
                  <td className="text-right">{item.quantity}</td>
                  <td className="text-right font-medium">{formatMoney(item.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section className="ml-auto mt-6 w-full max-w-sm space-y-2 border-t border-base-300 pt-4">
          <div className="flex justify-between">
            <span className="text-base-content/70">Total</span>
            <span className="font-semibold">{formatMoney(purchase.totalCost)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-base-content/70">Paid</span>
            <span>{formatMoney(purchase.paidAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-base-content/70">Due</span>
            <span>{formatMoney(purchase.dueAmount)}</span>
          </div>
          {purchase.changeAmount > 0 && (
            <div className="flex justify-between">
              <span className="text-base-content/70">Change</span>
              <span>{formatMoney(purchase.changeAmount)}</span>
            </div>
          )}
        </section>
      </article>
    </div>
  );
}
