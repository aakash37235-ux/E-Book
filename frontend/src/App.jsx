import React from "react";
import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import { StoreProvider } from "./context/StoreContext";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomePage } from "./pages/HomePage";
import { BookPage } from "./pages/BookPage";
import { CartPage } from "./pages/CartPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { AccountPage } from "./pages/AccountPage";
import { LibraryPage } from "./pages/LibraryPage";
import { HelpPage } from "./pages/HelpPage";
import { SellPage } from "./pages/SellPage";
import { AdminPage } from "./pages/AdminPage";
import { OwnerPage } from "./pages/OwnerPage";

function NotFoundPage() {
  return (
    <div className="container" style={{ padding: "40px 20px" }}>
      <div className="empty-state">
        <h1>Page not found</h1>
        <p>That page does not exist on Medhira.</p>
        <Link to="/" className="btn btn-primary">Back to Home</Link>
      </div>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <Header />
        <main id="main-content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/book/:id" element={<BookPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/sell" element={<SellPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/owner" element={<OwnerPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </main>
        <Footer />
      </StoreProvider>
    </BrowserRouter>
  );
}
export default App;
