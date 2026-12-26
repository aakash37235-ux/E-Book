import React from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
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
import { ComingSoonPage } from "./pages/ComingSoonPage";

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
            <Route
              path="/sell"
              element={
                <ComingSoonPage
                  title="Sell Your Books"
                  desc="Seller sign-up and unique Seller ID generation are already live on the Python backend and will connect to the React UI in Phase 3."
                />
              }
            />
            <Route
              path="/admin"
              element={
                <ComingSoonPage
                  title="Seller Dashboard"
                  desc="Book management, cover/PDF uploads, orders, buyer reviews, and feedback inbox will land in Phase 3."
                />
              }
            />
            <Route
              path="/owner"
              element={
                <ComingSoonPage
                  title="Owner Dashboard (AKASH-001)"
                  desc="Revenue, 20%/80% commission totals, sellers/buyers lists, moderation, and seller feedback inbox will land in Phase 3."
                />
              }
            />
          </Routes>
        </main>
        <Footer />
      </StoreProvider>
    </BrowserRouter>
  );
}
export default App;
