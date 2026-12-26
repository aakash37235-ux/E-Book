import React, { useEffect } from "react";
import { applyPageSeo } from "../utils/seo";

const FAQS = [
  {
    q: "Is any real money charged when I click the payment button?",
    a: "No. Demo checkout takes zero real money and never asks for card numbers, UPI PINs, or bank details. Razorpay test mode is being prepared separately in Issue #34.",
  },
  {
    q: "What happens if a seller deletes or hides a book I already bought?",
    a: "You keep it in My Library and can still read it (and download its full PDF if uploaded). Only new buyers cannot buy it anymore.",
  },
  {
    q: "How are passwords and password resets protected?",
    a: "Passwords are hashed with Argon2id on the Python backend and sessions use HttpOnly cookies. Forgot-password uses email OTP only — no SMS, and OTPs are never shown on screen.",
  },
  {
    q: "Who sees the 20% / 80% commission split?",
    a: "Medhira keeps 20% and the seller keeps 80% of each sale, calculated on the server from the real database price.",
  },
];

export function HelpPage() {
  useEffect(() => {
    applyPageSeo({ title: "Help & Contact — Medhira E-Book Store", description: "Plain-English answers about reading, accounts, email OTP resets, commissions, and safety on Medhira E-Book Store.", path: "/help", noindex: false });
  }, []);

  return (
    <div className="container" style={{ paddingBottom: 56 }}>
      <div className="page-header">
        <h1 className="page-title">Help &amp; Frequently Asked Questions</h1>
        <p className="page-subtitle">Plain-English answers about reading, accounts, and safety on Medhira.</p>
      </div>
      <div className="faq-list">
        {FAQS.map((item) => (
          <details key={item.q} className="faq-item" open>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
