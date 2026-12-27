import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import SuccessModal from '../../components/SuccessModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatMoney } from '../../utils/format.js';

export default function SaleCreate() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [paidAmountEdited, setPaidAmountEdited] = useState(false);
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
        const [productsRes, categoriesRes, customersRes] = await Promise.all([
          api.get('/products'),
          api.get('/categories'),
          api.get('/customers'),
        ]);

        if (active) {
          setProducts(productsRes.data.data.products);
          setCategories(categoriesRes.data.data.categories);
          setCustomers(customersRes.data.data);
        }
      } catch (err) {
        if (active) {
          setError(getErrorMessage(err, 'Could not load products and customers.'));
        }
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

    return products.filter((product) => {
      const matchesCategory =
        !categoryFilter || product.category?._id === categoryFilter;
      const searchableText = [
        product.name,
        product.code,
        product.category?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return matchesCategory && (!query || searchableText.includes(query));
    });
  }, [products, search, categoryFilter]);

  const cartTotal = cart.reduce(
    (total, item) => total + item.product.salePrice * item.quantity,
    0
  );
  const paid = Number(paidAmount) || 0;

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

  const addProduct = (product) => {
    setFormError('');
    const existing = cart.find((item) => item.product._id === product._id);
    const currentQuantity = existing?.quantity || 0;

    if (currentQuantity >= product.currentStock) {
      setFormError(`Only ${product.currentStock} ${product.name} in stock.`);
      return;
    }

    const nextCart = existing
      ? cart.map((item) =>
          item.product._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      : [...cart, { product, quantity: 1 }];
    updateCart(nextCart);
  };

  const changeCartQuantity = (productId, change) => {
    updateCart(
      cart.map((item) =>
        item.product._id === productId
          ? {
              ...item,
              quantity: Math.min(
                item.product.currentStock,
                Math.max(1, item.quantity + change)
              ),
            }
          : item
      )
    );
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
    if (paidAmount.trim() === '' || !Number.isFinite(Number(paidAmount)) || paid < 0) {
      setFormError('Enter a valid payment amount of zero or more.');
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
      setSuccess(`Sale ${res.data.data.sale.invoiceNumber} created.`);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create the sale.'));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Create new sale</h1>
          <p className="text-sm text-base-content/60">
            Browse products, add them to the cart, and record payment.
          </p>
        </div>
        <Link to="/sales" className="btn btn-ghost btn-sm">
          Back to sales
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />
      <SuccessModal
        open={Boolean(success)}
        message={success}
        onClose={() => navigate('/sales')}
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
            <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <input
                type="search"
                className="input input-bordered w-full"
                placeholder="Search products by name or code"
                aria-label="Search products"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <select
                className="select select-bordered w-full"
                aria-label="Filter products by category"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <p className="mb-3 text-sm text-base-content/60">
              Showing {filteredProducts.length} of {products.length} products
            </p>

            {filteredProducts.length === 0 ? (
              <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
                {products.length ? 'No products match your search or category.' : 'No products available.'}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => {
                  const quantityInCart =
                    cart.find((item) => item.product._id === product._id)?.quantity || 0;
                  const remainingStock = product.currentStock - quantityInCart;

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
                              {product.code || product.category?.name || ' '}
                            </p>
                          </div>
                          <span className="whitespace-nowrap font-bold text-primary">
                            {formatMoney(product.salePrice)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-base-content/60">
                          <span>{product.category?.name || 'Uncategorized'}</span>
                          <span>
                            {remainingStock > 0
                              ? `${remainingStock} in stock`
                              : 'Out of stock'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm mt-1"
                          onClick={() => addProduct(product)}
                          disabled={remainingStock <= 0}
                        >
                          {quantityInCart ? `Add another (${quantityInCart} in cart)` : 'Add to sale'}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <form
            onSubmit={handleCreateSale}
            className="rounded-lg border border-base-300 bg-base-100 p-4 shadow-sm lg:sticky lg:top-6"
          >
            <h2 className="text-lg font-semibold">Sale details</h2>
            {cart.length === 0 ? (
              <p className="py-6 text-center text-sm text-base-content/60">
                Add products to start this sale.
              </p>
            ) : (
              <div className="mt-3 max-h-72 space-y-3 overflow-y-auto">
                {cart.map(({ product, quantity }) => (
                  <div key={product._id} className="border-b border-base-300 pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{product.name}</p>
                        <p className="text-xs text-base-content/60">
                          {formatMoney(product.salePrice)} each
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs text-error"
                        onClick={() => removeCartItem(product._id)}
                      >
                        Remove
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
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
                      <span className="font-medium">
                        {formatMoney(product.salePrice * quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="form-control mt-4">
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
            </div>

            <div className="form-control mt-2">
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

            {paid < cartTotal && !customerId && (
              <p className="mt-2 text-xs text-warning">
                A customer is required for partial or unpaid sales.
              </p>
            )}

            <button
              type="submit"
              className="btn btn-primary mt-4 w-full"
              disabled={creating || loading || cart.length === 0}
            >
              {creating && <span className="loading loading-spinner loading-sm"></span>}
              Create sale
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
