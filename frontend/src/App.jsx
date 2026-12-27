import "./App.css";
import { AuthProvider } from "./context/AuthContext";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { SignIn } from "./pages/auth/SignIn";
import { SignUp } from "./pages/auth/SignUp";
import { Dashboard } from "./pages/dashboard/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import AdminLayout from "./components/Layout/AdminLayout.jsx";
import CategoryIndex from "./pages/categories/CategoriesIndex";
import ProductIndex from "./pages/products/ProductIndex.jsx";
import SaleIndex from "./pages/sales/SaleIndex.jsx";
import SaleCreate from "./pages/sales/SaleCreate.jsx";
import SaleDetails from "./pages/sales/SaleDetails.jsx";
import SupplierIndex from "./pages/suppliers/SupplierIndex.jsx";
import PurchaseIndex from "./pages/purchases/PurchaseIndex.jsx";
import PurchaseCreate from "./pages/purchases/PurchaseCreate.jsx";
import PurchaseDetails from "./pages/purchases/PurchaseDetails.jsx";
import ReportIndex from "./pages/reports/ReportIndex.jsx";
import UserIndex from "./pages/users/UserIndex.jsx";
function App() {
  return ( 
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/signin" element={<SignIn />} />
          <Route path="/signup" element={<SignUp />} />

          {
            <Route element={<ProtectedRoute />}>
              <Route element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="categories" element={<CategoryIndex />} />
                <Route path="products" element={<ProductIndex />} />
                <Route path="sales" element={<SaleIndex />} />
                <Route path="sales/new" element={<SaleCreate />} />
                <Route path="sales/:saleId" element={<SaleDetails />} />
                <Route element={<ProtectedRoute role="admin" />}>
                  <Route path="suppliers" element={<SupplierIndex />} />
                  <Route path="purchases" element={<PurchaseIndex />} />
                  <Route path="purchases/new" element={<PurchaseCreate />} />
                  <Route path="purchases/:purchaseId" element={<PurchaseDetails />} />
                  <Route path="reports" element={<ReportIndex />} />
                  <Route path="users" element={<UserIndex />} />
                </Route>
                
              </Route>
            </Route>
          }
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
