import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import SuccessModal from '../../components/SuccessModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';

const paymentStatusLabels = {
  paid: 'Paid',
  partial: 'Partial',
  unpaid: 'Unpaid',
};

export default function SaleIndex() {
  const [sales, setSales] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formError, setFormError] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [itemQuantity, setItemQuantity] = useState('1');
  const [customerId, setCustomerId] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paidAmountEdited, setPaidAmountEdited] = useState(false);
  const [cart, setCart] = useState([]);

  const selectedProduct = products.find((product) => product._id === selectedProductId);
  const cartTotal = cart.reduce(
    (total, item) => total + item.product.salePrice * item.quantity,
    0
  );
  const paid = Number(paidAmount) || 0;

  useEffect(() => {
    let active = true;

    const loadSales = async () => {
      setLoading(true);
      setError('');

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

  const openCreateSale = async () => {
    setCreateOpen(true);
    setOptionsLoading(true);
    setFormError('');
    setError('');
    setSelectedProductId('');
    setItemQuantity('1');
    setCustomerId('');
    setPaidAmount('');
    setPaidAmountEdited(false);
    setCart([]);

    try {
      const [productsRes, customersRes] = await Promise.all([
        api.get('/products'),
        api.get('/customers'),
      ]);
      setProducts(productsRes.data.data.products);
      setCustomers(customersRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load products and customers.'));
    } finally {
      setOptionsLoading(false);
    }
  };

  const updateCart = (nextCart) => {
    setCart(nextCart);
    if (!paidAmountEdited) {
      setPaidAmount(
        String(
          nextCart.reduce(
            (total, item) => total + item.product.salePrice * item.quantity,
            0
          )
        )
      );
    }
  };

  const addCartItem = () => {
    setFormError('');
    const quantity = Number(itemQuantity);
    if (!selectedProduct || !Number.isInteger(quantity) || quantity < 1) {
      setFormError('Choose a product and enter a valid quantity.');
      return;
    }

    const existing = cart.find((item) => item.product._id === selectedProduct._id);
    const nextQuantity = (existing?.quantity || 0) + quantity;
    if (nextQuantity > selectedProduct.currentStock) {
      setFormError(`Only ${selectedProduct.currentStock} ${selectedProduct.name} in stock.`);
      return;
    }

    const nextCart = existing
      ? cart.map((item) =>
          item.product._id === selectedProduct._id
            ? { ...item, quantity: nextQuantity }
            : item
        )
      : [...cart, { product: selectedProduct, quantity }];
    updateCart(nextCart);
    setItemQuantity('1');
  };

  const changeCartQuantity = (productId, change) => {
    const nextCart = cart.map((item) =>
      item.product._id === productId
        ? {
            ...item,
            quantity: Math.min(
              item.product.currentStock,
              Math.max(1, item.quantity + change)
            ),
          }
        : item
    );
    updateCart(nextCart);
  };

  const removeCartItem = (productId) => {
    updateCart(cart.filter((item) => item.product._id !== productId));
  };

  const handleCreateSale = async (event) => {
    event.preventDefault();
    setFormError('');

    if (cart.length === 0) {
      setFormError('Add at least one product to the sale.');
      return;
    }
    if (!Number.isFinite(Number(paidAmount)) || paid < 0) {
      setFormError('Paid amount must be zero or more.');
      return;
    }
    if (paid < cartTotal && !customerId) {
      setFormError('Select a customer when the payment is less than the total.');
      return;
    }

    setCreating(true);
    try {
      const res = await api.post('/sales', {
        customer: customerId || null,
        paidAmount: paid,
        items: cart.map(({ product, quantity }) => ({
          product: product._id,
          quantity,
        })),
      });
      const createdSale = res.data.data.sale;
      setSuccess(`Sale ${createdSale.invoiceNumber} created.`);
      setCreateOpen(false);
      setCart([]);

      try {
        const salesRes = await api.get('/sales');
        setSales(salesRes.data.data.sales);
      } catch (refreshError) {
        setError(
          getErrorMessage(
            refreshError,
            'Sale was created, but the sales list could not be refreshed.'
          )
        );
      }
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create the sale.'));
    } finally {
      setCreating(false);
    }
  };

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
      <div className="mb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold">Sales</h1>
            <p className="text-sm text-base-content/60">
              Search invoices and filter by payment status or date.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={openCreateSale}
          >
            New sale
          </button>
        </div>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />
      <SuccessModal
        open={Boolean(success)}
        message={success}
        onClose={() => setSuccess('')}
      />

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
                  <td className="font-medium">{sale.invoiceNumber}</td>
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

      {createOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-5xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold">Create new sale</h2>
                <p className="text-sm text-base-content/60">
                  Add products, select a customer if needed, and record payment.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setCreateOpen(false)}
                disabled={creating}
                aria-label="Close create sale"
              >
                ✕
              </button>
            </div>

            {formError && (
              <div className="alert alert-error mt-4" role="alert">
                <span>{formError}</span>
              </div>
            )}

            {optionsLoading ? (
              <div className="flex justify-center py-12">
                <span className="loading loading-spinner loading-lg"></span>
              </div>
            ) : (
              <form onSubmit={handleCreateSale} className="mt-5">
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-[1fr_6rem_auto]">
                      <div className="form-control">
                        <label className="label" htmlFor="sale-product">
                          <span className="label-text">Product</span>
                        </label>
                        <select
                          id="sale-product"
                          className="select select-bordered w-full"
                          value={selectedProductId}
                          onChange={(event) => {
                            setSelectedProductId(event.target.value);
                            setItemQuantity('1');
                          }}
                        >
                          <option value="">Choose a product</option>
                          {products.map((product) => (
                            <option
                              key={product._id}
                              value={product._id}
                              disabled={product.currentStock < 1}
                            >
                              {product.name} — {formatMoney(product.salePrice)} · Stock:{' '}
                              {product.currentStock}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-control">
                        <label className="label" htmlFor="sale-quantity">
                          <span className="label-text">Qty</span>
                        </label>
                        <input
                          id="sale-quantity"
                          type="number"
                          min="1"
                          max={selectedProduct?.currentStock || undefined}
                          step="1"
                          className="input input-bordered w-full"
                          value={itemQuantity}
                          onChange={(event) => setItemQuantity(event.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline self-end"
                        onClick={addCartItem}
                        disabled={!selectedProduct}
                      >
                        Add
                      </button>
                    </div>

                    <div className="form-control">
                      <label className="label" htmlFor="sale-customer">
                        <span className="label-text">Customer</span>
                      </label>
                      <select
                        id="sale-customer"
                        className="select select-bordered w-full"
                        value={customerId}
                        onChange={(event) => setCustomerId(event.target.value)}
                      >
                        <option value="">Walk-in customer</option>
                        {customers.map((customer) => (
                          <option key={customer._id} value={customer._id}>
                            {customer.name} · {customer.phone}
                          </option>
                        ))}
                      </select>
                      {paid < cartTotal && !customerId && (
                        <span className="mt-1 text-xs text-warning">
                          A customer is required when recording a partial or unpaid sale.
                        </span>
                      )}
                    </div>

                    <div className="form-control">
                      <label className="label" htmlFor="sale-paid">
                        <span className="label-text">Amount paid</span>
                      </label>
                      <input
                        id="sale-paid"
                        type="number"
                        min="0"
                        step="0.01"
                        className="input input-bordered w-full"
                        value={paidAmount}
                        onChange={(event) => {
                          setPaidAmount(event.target.value);
                          setPaidAmountEdited(true);
                        }}
                        required
                      />
                    </div>
                  </div>

                  <div className="rounded-lg border border-base-300">
                    <div className="border-b border-base-300 px-4 py-3 font-semibold">
                      Sale items
                    </div>
                    {cart.length === 0 ? (
                      <p className="p-6 text-center text-sm text-base-content/60">
                        Add products to start this sale.
                      </p>
                    ) : (
                      <div className="divide-y divide-base-300">
                        {cart.map(({ product, quantity }) => (
                          <div
                            key={product._id}
                            className="flex items-center justify-between gap-3 px-4 py-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{product.name}</p>
                              <p className="text-xs text-base-content/60">
                                {formatMoney(product.salePrice)} each
                              </p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                className="btn btn-square btn-ghost btn-xs"
                                aria-label={`Decrease ${product.name} quantity`}
                                onClick={() => changeCartQuantity(product._id, -1)}
                                disabled={quantity <= 1}
                              >
                                −
                              </button>
                              <span className="w-7 text-center">{quantity}</span>
                              <button
                                type="button"
                                className="btn btn-square btn-ghost btn-xs"
                                aria-label={`Increase ${product.name} quantity`}
                                onClick={() => changeCartQuantity(product._id, 1)}
                                disabled={quantity >= product.currentStock}
                              >
                                +
                              </button>
                            </div>
                            <span className="w-20 text-right font-medium">
                              {formatMoney(product.salePrice * quantity)}
                            </span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs text-error"
                              onClick={() => removeCartItem(product._id)}
                              aria-label={`Remove ${product.name}`}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="space-y-1 border-t border-base-300 p-4 text-sm">
                      <div className="flex justify-between font-semibold">
                        <span>Total</span>
                        <span>{formatMoney(cartTotal)}</span>
                      </div>
                      <div className="flex justify-between text-base-content/70">
                        <span>Due</span>
                        <span>{formatMoney(Math.max(cartTotal - paid, 0))}</span>
                      </div>
                      {paid > cartTotal && (
                        <div className="flex justify-between text-base-content/70">
                          <span>Change</span>
                          <span>{formatMoney(paid - cartTotal)}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="modal-action">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setCreateOpen(false)}
                    disabled={creating}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={creating || optionsLoading || cart.length === 0}
                  >
                    {creating && <span className="loading loading-spinner loading-sm"></span>}
                    Create sale
                  </button>
                </div>
              </form>
            )}
          </div>
          <button
            type="button"
            className="modal-backdrop"
            onClick={() => !creating && setCreateOpen(false)}
            aria-label="Close create sale modal"
          >
            close
          </button>
        </div>
      )}
    </div>
  );
}
