import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Navbar from './Components/Navbar';
import DashboardPage from './Pages/DashboardPage';
import ProductsPage from './Pages/ProductsPage';
import ReviewsPage from './Pages/ReviewsPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Routes>
            <Route path="/" element={<ProductsPage />} />
            <Route path="/products/:productId" element={<DashboardPage />} />
            <Route path="/products/:productId/reviews" element={<ReviewsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Toaster position="top-right" />
      </div>
    </BrowserRouter>
  );
}
