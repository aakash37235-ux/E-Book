import React from "react";
import { Link } from "react-router-dom";
import { formatRupees, normalizeAssetUrl } from "../config";
import { useStore } from "../context/StoreContext";

export function BookCard({ book }) {
  const { libraryIds } = useStore();
  const isOwned = libraryIds.includes(book.id);

  return (
    <article className="book-card">
      <Link to={`/book/${encodeURIComponent(book.id)}`} className="book-card-link">
        <div className="book-cover-wrap">
          <img
            src={book.cover_image_url || normalizeAssetUrl(book.cover)}
            alt={`Cover illustration for ${book.title}`}
            width="540"
            height="720"
            loading="lazy"
            decoding="async"
            className="book-cover-img"
          />
          <span className="discount-tag">{book.discount_percent}% OFF</span>
          {isOwned && <span className="owned-tag">In Library</span>}
          <div className="book-cover-overlay">
            <span className="cover-title">{book.title}</span>
            <span className="cover-author">{book.author}</span>
          </div>
        </div>
        <div className="book-card-body">
          <span className="book-category-label">{book.category}</span>
          <h3 className="book-title">{book.title}</h3>
          <p className="book-author">by {book.author}</p>
          <div className="book-price-row">
            <span className="price-selling">{formatRupees(book.price)}</span>
            <span className="price-mrp">{formatRupees(book.mrp)}</span>
            <span className="price-off">{book.discount_percent}% OFF</span>
          </div>
          <div className="book-seller-mini">
            {book.seller.is_new ? (
              <span>
                {book.seller.name} · <strong>New seller</strong>
              </span>
            ) : (
              <span>
                {book.seller.name} · {(book.seller.city || "India").split(",")[0]}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
