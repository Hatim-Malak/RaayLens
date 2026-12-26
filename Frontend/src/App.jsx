import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AppShell from './Components/AppShell';
import DashboardPage from './Pages/DashboardPage';
import ProductsPage from './Pages/ProductsPage';
import ReviewsPage from './Pages/ReviewsPage';

export default function App() {
  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:productId" element={<DashboardPage />} />
          <Route path="/products/:productId/reviews" element={<ReviewsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
      <Toaster position="top-right" />
    </BrowserRouter>
  );
}
