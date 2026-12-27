import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import SuccessModal from '../../components/SuccessModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatMoney } from '../../utils/format.js';

export default function PurchaseCreate() {
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paidAmount, setPaidAmount] = useState('');
  const [paidAmountEdited, setPaidAmountEdited] = useState(false);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const loadOptions = async () => {
      try {
        const [productsRes, suppliersRes] = await Promise.all([
          api.get('/products'),
          api.get('/suppliers'),
        ]);
        if (active) {
          setProducts(productsRes.data.data.products);
          setSuppliers(suppliersRes.data.data.suppliers);
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load purchase options.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return products;

    return products.filter((product) =>
      [product.name, product.code, product.category?.name]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [products, search]);

  const cartTotal = cart.reduce(
    (total, item) => total + item.product.costPrice * item.quantity,
    0
  );
  const paid = Number(paidAmount) || 0;

  const updateCart = (nextCart) => {
    setCart(nextCart);
    if (!paidAmountEdited) {
      setPaidAmount(
        String(
          nextCart.reduce(
            (total, item) => total + item.product.costPrice * item.quantity,
            0
          )
        )
      );
    }
  };

  const addProduct = (product) => {
    setFormError('');
    const existing = cart.find((item) => item.product._id === product._id);
    const nextCart = existing
      ? cart.map((item) =>
          item.product._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      : [...cart, { product, quantity: 1 }];
    updateCart(nextCart);
  };

  const changeQuantity = (productId, change) => {
    updateCart(
      cart.map((item) =>
        item.product._id === productId
          ? { ...item, quantity: Math.max(1, item.quantity + change) }
          : item
      )
    );
  };

  const removeProduct = (productId) => {
    updateCart(cart.filter((item) => item.product._id !== productId));
  };

  const handleCreatePurchase = async (event) => {
    event.preventDefault();
    setFormError('');

    if (!supplierId) {
      setFormError('Select a supplier for this purchase.');
      return;
    }
    if (cart.length === 0) {
      setFormError('Add at least one product to the purchase.');
      return;
    }
    if (paidAmount.trim() === '' || !Number.isFinite(Number(paidAmount)) || paid < 0) {
      setFormError('Enter a valid payment amount of zero or more.');
      return;
    }

    setCreating(true);
    try {
      const res = await api.post('/purchases', {
        supplier: supplierId,
        purchaseDate,
        paidAmount: paid,
        items: cart.map(({ product, quantity }) => ({
          product: product._id,
          quantity,
        })),
      });
      setSuccess(`Purchase ${res.data.data.purchase.invoiceNumber} created.`);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create the purchase.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Create new purchase</h1>
          <p className="text-sm text-base-content/60">
            Add stock from a supplier and record the payment.
          </p>
        </div>
        <Link to="/purchases" className="btn btn-ghost btn-sm">
          Back to purchases
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />
      <SuccessModal
        open={Boolean(success)}
        message={success}
        onClose={() => navigate('/purchases')}
      />

      {formError && (
        <div className="alert alert-error mb-4" role="alert">
          <span>{formError}</span>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section>
            <input
              type="search"
              className="input input-bordered mb-4 w-full"
              placeholder="Search products by name or code"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            {filteredProducts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
                No products match your search.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const quantityInCart =
                    cart.find((item) => item.product._id === product._id)?.quantity || 0;

                  return (
                    <article
                      key={product._id}
                      className="card overflow-hidden border border-base-300 bg-base-100 shadow-sm"
                    >
                      <figure className="h-40 bg-base-200">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      </figure>
                      <div className="card-body gap-2 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h2 className="truncate font-semibold">{product.name}</h2>
                            <p className="text-xs text-base-content/60">
                              {product.code || product.category?.name || '-'}
                            </p>
                          </div>
                          <span className="whitespace-nowrap font-bold text-primary">
                            {formatMoney(product.costPrice)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-base-content/60">
                          <span>{product.category?.name || 'Uncategorized'}</span>
                          <span>{product.currentStock} in stock</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm mt-1"
                          onClick={() => addProduct(product)}
                        >
                          {quantityInCart ? `Add another (${quantityInCart} in cart)` : 'Add to purchase'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <form
            onSubmit={handleCreatePurchase}
            className="rounded-lg border border-base-300 bg-base-100 p-4 shadow-sm lg:sticky lg:top-6"
          >
            <h2 className="text-lg font-semibold">Purchase details</h2>

            <div className="form-control mt-4">
              <label className="label" htmlFor="purchase-supplier">
                <span className="label-text">Supplier</span>
              </label>
              <select
                id="purchase-supplier"
                className="select select-bordered w-full"
                value={supplierId}
                onChange={(event) => setSupplierId(event.target.value)}
                required
              >
                <option value="">Select supplier</option>
                {suppliers.map((supplier) => (
                  <option key={supplier._id} value={supplier._id}>
                    {supplier.businessName}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-control mt-2">
              <label className="label" htmlFor="purchase-date">
                <span className="label-text">Purchase date</span>
              </label>
              <input
                id="purchase-date"
                type="date"
                className="input input-bordered w-full"
                value={purchaseDate}
                onChange={(event) => setPurchaseDate(event.target.value)}
                required
              />
            </div>

            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-base-content/60">
                Add products to start this purchase.
              </p>
            ) : (
              <div className="mt-3 max-h-72 space-y-3 overflow-y-auto">
                {cart.map(({ product, quantity }) => (
                  <div key={product._id} className="border-b border-base-300 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{product.name}</p>
                        <p className="text-xs text-base-content/60">
                          {formatMoney(product.costPrice)} each
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs text-error"
                        onClick={() => removeProduct(product._id)}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className="btn btn-square btn-ghost btn-xs"
                          onClick={() => changeQuantity(product._id, -1)}
                          disabled={quantity <= 1}
                        >
                          -
                        </button>
                        <span className="w-7 text-center">{quantity}</span>
                        <button
                          type="button"
                          className="btn btn-square btn-ghost btn-xs"
                          onClick={() => changeQuantity(product._id, 1)}
                        >
                          +
                        </button>
                      </div>
                      <span className="font-medium">
                        {formatMoney(product.costPrice * quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="form-control mt-4">
              <label className="label" htmlFor="purchase-paid">
                <span className="label-text">Amount paid</span>
              </label>
              <input
                id="purchase-paid"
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

            <div className="mt-4 space-y-2 border-t border-base-300 pt-3 text-sm">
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

            <button
              type="submit"
              className="btn btn-primary mt-4 w-full"
              disabled={creating || loading || cart.length === 0}
            >
              {creating && <span className="loading loading-spinner loading-sm"></span>}
              Create purchase
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
