import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { ProductList } from './components/inventory/ProductList';
import { StockAdjustments } from './components/inventory/StockAdjustment';
import { StockTransfers } from './components/inventory/StockTransfer';
import { LowStockAlert } from './components/inventory/LowStockAlert';
import { Locations } from './pages/Locations';
import { Billing } from './pages/Billing';
import { InvoiceList } from './pages/InvoiceList';
import { Suppliers } from './pages/Suppliers';
import { Purchases } from './pages/Purchases';
import { Reports } from './pages/Reports';
import { NotFound } from './pages/NotFound';

function App() {
  return (
    <AuthProvider>
      <Toaster position="top-right" />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Navigate to="/dashboard" replace />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="billing" element={<Billing />} />
            <Route path="invoices" element={<InvoiceList />} />
            <Route path="products" element={<ProductList />} />
            <Route path="suppliers" element={<Suppliers />} />
            <Route path="purchases" element={<Purchases />} />
            <Route path="reports" element={<Reports />} />
            <Route path="stock-adjustments" element={<StockAdjustments />} />
            <Route path="stock-transfers" element={<StockTransfers />} />
            <Route path="low-stock" element={<LowStockAlert />} />
            <Route path="locations" element={<Locations />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
