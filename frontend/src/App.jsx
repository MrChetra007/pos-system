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
