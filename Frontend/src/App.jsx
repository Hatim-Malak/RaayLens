import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AppShell from './Components/AppShell';
import DashboardPage from './Pages/DashboardPage';
import ProductsPage from './Pages/ProductsPage';
import ReviewsPage from './Pages/ReviewsPage';

function WithShell({ children }) {
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <WithShell>
              <DashboardPage />
            </WithShell>
          }
        />
        <Route
          path="/products"
          element={
            <WithShell>
              <ProductsPage />
            </WithShell>
          }
        />
        <Route
          path="/products/:productId"
          element={
            <WithShell>
              <DashboardPage />
            </WithShell>
          }
        />
        <Route
          path="/products/:productId/reviews"
          element={
            <WithShell>
              <ReviewsPage />
            </WithShell>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster position="top-right" />
    </BrowserRouter>
  );
}
