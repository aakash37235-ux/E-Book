/*
 * Browser-only storage helpers (Stage 1 Preview)
 * ----------------------------------------------
 * IMPORTANT WARNING:
 * This Stage 1 preview saves accounts, cart items, and purchased sample books
 * inside your browser's localStorage ONLY. Passwords are saved as plain text
 * in this browser so you can test sign-up and sign-in across page reloads.
 * Do NOT use a real password. No data is sent to any server.
 */

const STORAGE_KEYS = {
  users: "medhira_preview_users_v1",
  currentUserEmail: "medhira_preview_current_user_v1",
  cart: "medhira_preview_cart_v1",
  guestLibrary: "medhira_preview_guest_library_v1",
  orders: "medhira_preview_orders_v1",
  customBooks: "medhira_preview_custom_books_v1",
  bookOverrides: "medhira_preview_book_overrides_v1",
  hiddenBookIds: "medhira_preview_hidden_books_v1",
  adminPin: "medhira_preview_admin_pin_v1",
  adminUnlocked: "medhira_preview_admin_unlocked_v1",
  goLiveChecks: "medhira_preview_golive_checks_v1",
  contactMessages: "medhira_preview_contact_messages_v1",
  sellers: "medhira_preview_sellers_v1",
  activeSellerId: "medhira_preview_active_seller_v1",
  adminEmail: "medhira_preview_admin_email_v1",
  passwordResets: "medhira_preview_password_resets_v1",
  bookReviews: "medhira_preview_book_reviews_v1",
  sellerFeedback: "medhira_preview_seller_feedback_v1",
  // Books a seller deleted from the catalog, kept ONLY so buyers who already
  // bought them can still open and read them in My Library (Issue #30).
  // New buyers can never see or buy these: getBookById() never looks here.
  retainedBooks: "medhira_preview_retained_books_v1"
};

const STORAGE_BLOCKED_MESSAGE =
  "Could not save in this browser (storage may be blocked in private mode or full). Your changes will disappear after a reload unless browser storage is allowed.";

let lastStorageWriteFailed = false;

function isStorageAvailable() {
  try {
    const testKey = "__medhira_storage_test__";
    window.localStorage.setItem(testKey, "1");
    window.localStorage.removeItem(testKey);
    return true;
  } catch (err) {
    return false;
  }
}

function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn("Could not read browser storage:", key, err);
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    lastStorageWriteFailed = true;
    console.warn("Could not save to browser storage:", key, err);
    return false;
  }
}

/* ---------- Accounts (Preview Only — Plain Text Password) ---------- */

function getUsers() {
  return readJson(STORAGE_KEYS.users, []);
}

function saveUsers(users) {
  return writeJson(STORAGE_KEYS.users, users);
}

function getCurrentUser() {
  const email = readJson(STORAGE_KEYS.currentUserEmail, null);
  if (!email) return null;
  return getUsers().find(function (u) {
    return u.email.toLowerCase() === String(email).toLowerCase();
  }) || null;
}

function signUpUser(name, email, password) {
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");

  if (!cleanName || !cleanEmail || !cleanPassword) {
    return { ok: false, message: "Please fill in your name, email, and password." };
  }
  if (cleanEmail.indexOf("@") === -1) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  if (cleanPassword.length < 6) {
    return { ok: false, message: "Use at least 6 characters for your preview password." };
  }

  const users = getUsers();
  const exists = users.some(function (u) {
    return u.email.toLowerCase() === cleanEmail;
  });
  if (exists) {
    return { ok: false, message: "An account with this email already exists. Try signing in." };
  }

  // Carry over any sample books bought before signing up in this browser
  const guestLibrary = readJson(STORAGE_KEYS.guestLibrary, []);
  const newUser = {
    name: cleanName,
    email: cleanEmail,
    password: cleanPassword, // Preview only: plain text stored locally in browser
    createdAt: new Date().toISOString(),
    library: guestLibrary.slice()
  };

  users.push(newUser);
  if (!saveUsers(users) || !writeJson(STORAGE_KEYS.currentUserEmail, cleanEmail)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  if (guestLibrary.length > 0) {
    writeJson(STORAGE_KEYS.guestLibrary, []);
  }

  return { ok: true, user: newUser };
}

function signInUser(email, password) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");

  if (!cleanEmail || !cleanPassword) {
    return { ok: false, message: "Please enter both email and password." };
  }

  const users = getUsers();
  const match = users.find(function (u) {
    return u.email.toLowerCase() === cleanEmail && u.password === cleanPassword;
  });

  if (!match) {
    return { ok: false, message: "Email or password did not match any preview account in this browser." };
  }

  // Merge guest sample purchases made while signed out
  const guestLibrary = readJson(STORAGE_KEYS.guestLibrary, []);
  if (guestLibrary.length > 0) {
    const existingIds = new Set(match.library.map(function (item) { return item.bookId; }));
    guestLibrary.forEach(function (item) {
      if (!existingIds.has(item.bookId)) {
        match.library.push(item);
      }
    });
    if (!saveUsers(users)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
    writeJson(STORAGE_KEYS.guestLibrary, []);
  }

  if (!writeJson(STORAGE_KEYS.currentUserEmail, cleanEmail)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, user: match };
}

function signOutUser() {
  return writeJson(STORAGE_KEYS.currentUserEmail, null);
}

/* ---------- Cart ---------- */

function getCartIds() {
  return readJson(STORAGE_KEYS.cart, []);
}

function addToCart(bookId) {
  const ids = getCartIds();
  if (ids.indexOf(bookId) === -1) {
    ids.push(bookId);
    const saved = writeJson(STORAGE_KEYS.cart, ids);
    if (!saved) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
    return { ok: true, added: true };
  }
  return { ok: true, added: false };
}

function removeFromCart(bookId) {
  const ids = getCartIds().filter(function (id) {
    return id !== bookId;
  });
  return writeJson(STORAGE_KEYS.cart, ids);
}

function clearCart() {
  return writeJson(STORAGE_KEYS.cart, []);
}

/* ---------- My Library (Sample Purchases) ---------- */

// Akash's rule (Issue #30, 26 Dec 2026): if a seller deletes a book, a buyer
// who already bought it KEEPS it in their library. Only new buyers can't buy
// it. So library entries are NEVER filtered by whether the book is still in
// the catalog. (PR #29 did filter them out and purged libraries on delete;
// that was wrong and is reverted here.)
function getLibraryEntries() {
  const user = getCurrentUser();
  if (user && Array.isArray(user.library)) {
    return user.library.slice();
  }
  return readJson(STORAGE_KEYS.guestLibrary, []);
}

// Does any buyer (signed-in or guest) own this book? Used to decide whether
// a deleted book's readable copy and uploaded files must be kept.
function bookHasOwners(bookId) {
  const cleanId = String(bookId || "");
  if (!cleanId) return false;
  const ownedIn = function (list) {
    return Array.isArray(list) && list.some(function (e) { return e && e.bookId === cleanId; });
  };
  if (ownedIn(readJson(STORAGE_KEYS.guestLibrary, []))) return true;
  return getUsers().some(function (u) { return ownedIn(u.library); });
}

// Books sellers deleted from the catalog, kept so their existing owners can
// still read them. A retained book holds the FULL book object (title, author,
// cover, format, samplePages text, uploaded-PDF flags), so Read keeps working
// for story books (text pages) and picture books (cover image + uploaded PDF).
// Nothing else reads this store: the storefront and book page only use
// getBookById(), so a retained book can never be bought again.
function getRetainedBooks() {
  const list = readJson(STORAGE_KEYS.retainedBooks, []);
  return Array.isArray(list) ? list : [];
}

function saveRetainedBooks(list) {
  return writeJson(STORAGE_KEYS.retainedBooks, list);
}

// Keep a deleted book's readable copy, but only when at least one buyer owns
// it. A book nobody bought needs no retained copy.
function retainBookForOwners(book) {
  if (!book || !book.id || !bookHasOwners(book.id)) return true;
  const retained = getRetainedBooks();
  const idx = retained.findIndex(function (b) { return b.id === book.id; });
  const copy = JSON.parse(JSON.stringify(book));
  if (idx === -1) {
    retained.push(copy);
  } else {
    retained[idx] = copy;
  }
  return saveRetainedBooks(retained);
}

// The book a buyer may open: the live catalog first, otherwise the retained
// copy kept for existing owners. Never returns a book nobody owns.
function getOwnedBookById(bookId) {
  const live = getBookById(bookId);
  if (live) return live;
  const retained = getRetainedBooks().find(function (b) { return b.id === bookId; });
  return retained || null;
}

// Entries that can actually be shown in My Library: the book must resolve
// either in the catalog or in the retained copies. This is what the header
// badge, the account page count and the library page all use, so the counts
// always match the cards shown. (A library entry from before this fix, for a
// book deleted before retained copies existed, has no readable copy left and
// is the only kind that stays hidden.)
function getVisibleLibraryEntries() {
  return getLibraryEntries().filter(function (entry) {
    return getOwnedBookById(entry.bookId) !== null;
  });
}

function isBookInLibrary(bookId) {
  return getLibraryEntries().some(function (entry) {
    return entry.bookId === bookId;
  });
}

function addBooksToLibrary(bookIds, buyerInfo) {
  const purchasedAt = new Date().toISOString();
  const orderId = "SAMPLE-" + String(Date.now()).slice(-6);
  const user = getCurrentUser();

  const makeEntry = function (bookId) {
    return {
      bookId: bookId,
      purchasedAt: purchasedAt,
      orderId: orderId,
      buyerName: buyerInfo && buyerInfo.name ? buyerInfo.name : "Reader",
      buyerEmail: buyerInfo && buyerInfo.email ? buyerInfo.email : "",
      samplePurchase: true
    };
  };

  let librarySaved = false;

  if (user) {
    const users = getUsers();
    const idx = users.findIndex(function (u) {
      return u.email.toLowerCase() === user.email.toLowerCase();
    });
    if (idx !== -1) {
      const existing = new Set((users[idx].library || []).map(function (e) { return e.bookId; }));
      users[idx].library = users[idx].library || [];
      bookIds.forEach(function (id) {
        if (!existing.has(id)) {
          users[idx].library.unshift(makeEntry(id));
        }
      });
      librarySaved = saveUsers(users);
    }
  } else {
    const guest = readJson(STORAGE_KEYS.guestLibrary, []);
    const existing = new Set(guest.map(function (e) { return e.bookId; }));
    bookIds.forEach(function (id) {
      if (!existing.has(id)) {
        guest.unshift(makeEntry(id));
      }
    });
    librarySaved = writeJson(STORAGE_KEYS.guestLibrary, guest);
  }

  if (!librarySaved) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }

  const orderItems = bookIds.map(function (id) {
    const found = typeof getBookById === "function" ? getBookById(id) : null;
    return {
      bookId: id,
      title: found ? found.title : id,
      price: found ? found.price : 0
    };
  });
  const totalAmount = orderItems.reduce(function (sum, item) {
    return sum + (Number(item.price) || 0);
  }, 0);

  const orders = readJson(STORAGE_KEYS.orders, []);
  orders.unshift({
    orderId: orderId,
    bookIds: bookIds.slice(),
    items: orderItems,
    totalAmount: totalAmount,
    purchasedAt: purchasedAt,
    buyerName: buyerInfo && buyerInfo.name ? buyerInfo.name : "",
    buyerEmail: buyerInfo && buyerInfo.email ? buyerInfo.email : "",
    buyerAddress: buyerInfo && buyerInfo.address ? buyerInfo.address : "",
    samplePurchase: true
  });
  const ordersSaved = writeJson(STORAGE_KEYS.orders, orders);

  return {
    ok: true,
    orderId: orderId,
    warning: ordersSaved ? null : "Book saved to your library, but order history could not be saved in browser storage."
  };
}

function getOrders() {
  return readJson(STORAGE_KEYS.orders, []);
}

/* ---------- Live Catalog (12 Base Books + Browser-Saved Admin Edits) ---------- */

function isSafeCoverUrl(url) {
  const clean = String(url || "").trim();
  if (!clean) return false;
  if (/^assets\/covers\/b(0[1-9]|1[0-2])\.jpg$/.test(clean)) return true;
  if (/^https:\/\//i.test(clean)) return true;
  return false;
}

function computeDiscountPercent(mrp, price) {
  const m = Number(mrp) || 0;
  const p = Number(price) || 0;
  if (m <= 0 || p >= m) return 0;
  return Math.round((1 - p / m) * 100);
}

function getHiddenBookIds() {
  return readJson(STORAGE_KEYS.hiddenBookIds, []);
}

function getBookOverrides() {
  return readJson(STORAGE_KEYS.bookOverrides, {});
}

function getCustomBooks() {
  return readJson(STORAGE_KEYS.customBooks, []);
}

function getCatalogBooks(options) {
  const opts = options || {};
  const includeHidden = Boolean(opts.includeHidden);
  const overrides = getBookOverrides();
  const hiddenSet = new Set(getHiddenBookIds());

  const baseBooks = STORE_BOOKS.map(function (book) {
    const patch = overrides[book.id];
    const merged = patch
      ? Object.assign({}, book, patch, {
          seller: book.seller, // Keep base seller rules intact (Book #1 stays AKASH-001)
          samplePages: patch.samplePages || book.samplePages,
          isEdited: true
        })
      : Object.assign({}, book, { isEdited: false });
    merged.isCustom = false;
    merged.isHidden = hiddenSet.has(book.id);
    return merged;
  });

  const customBooks = getCustomBooks().map(function (book) {
    return Object.assign({}, book, {
      isCustom: true,
      isEdited: false,
      isHidden: hiddenSet.has(book.id)
    });
  });

  const combined = customBooks.concat(baseBooks);
  if (includeHidden) return combined;
  return combined.filter(function (book) {
    return !book.isHidden;
  });
}

// Override static helpers from data/books.js so every page reflects Admin changes.
function getBookById(id) {
  return getCatalogBooks({ includeHidden: true }).find(function (book) {
    return book.id === id;
  }) || null;
}

function getBooksByShelf(shelf) {
  return getCatalogBooks().filter(function (book) {
    return book.shelf === shelf;
  });
}

function getBooksByCategory(category) {
  return getCatalogBooks().filter(function (book) {
    return book.category === category;
  });
}

function addCustomBook(data, activeSeller) {
  const title = String(data.title || "").trim();
  const author = String(data.author || "").trim();
  const category = String(data.category || "Fiction").trim();
  const shelf = String(data.shelf || "new").trim();
  const pages = Math.max(1, Math.round(Number(data.pages) || 0));
  const format = String(data.format || "ePub / PDF").trim();
  const language = String(data.language || "English").trim();
  const mrp = Math.round(Number(data.mrp) || 0);
  const price = Math.round(Number(data.price) || 0);
  const description = String(data.description || "").trim();
  const cover = isSafeCoverUrl(data.cover) ? String(data.cover).trim() : "assets/covers/b01.jpg";

  if (!activeSeller || !activeSeller.sellerId) {
    return { ok: false, message: "Please sign in with your Seller ID first." };
  }
  if (!data.ownsRights) {
    return { ok: false, message: "Please confirm you own this book or have written permission to sell it." };
  }
  if (!title || !author || !description) {
    return { ok: false, message: "Please fill in the book title, author, and short description." };
  }
  if (mrp <= 0 || price <= 0) {
    return { ok: false, message: "Please enter valid rupee prices greater than zero." };
  }
  if (price > mrp) {
    return { ok: false, message: "Selling price cannot be higher than the original MRP." };
  }

  // Always stamp the signed-in seller's identity so no seller can spoof another Seller ID.
  const seller = {
    name: activeSeller.name,
    sellerId: activeSeller.sellerId,
    city: activeSeller.city,
    isNew: activeSeller.rating == null,
    badge: activeSeller.rating == null ? "New seller" : null,
    rating: activeSeller.rating == null ? null : activeSeller.rating,
    ratingCount: activeSeller.ratingCount || 0
  };

  const sample1 = String(data.sample1 || "").trim() ||
    "Welcome to this sample preview page for " + title + ". Replace this text with your real opening chapter before launching live.";
  const sample2 = String(data.sample2 || "").trim() ||
    "Sample page 2 lets readers feel the writing style and pace before clicking Buy.";
  const sample3 = String(data.sample3 || "").trim() ||
    "Sample page 3 wraps up the free preview. In Stage 2, verified buyers will download the full ePub or PDF.";

  const newBook = {
    id: data.id ? String(data.id) : ("custom-" + String(Date.now()) + "-" + String(Math.floor(Math.random() * 1000))),
    title: title,
    author: author,
    category: category,
    shelf: shelf,
    cover: cover,
    hasUploadedCover: Boolean(data.hasUploadedCover),
    hasUploadedPdf: Boolean(data.hasUploadedPdf),
    pdfFileName: data.hasUploadedPdf ? String(data.pdfFileName || "ebook.pdf") : null,
    pdfSizeBytes: data.hasUploadedPdf ? Math.max(0, Number(data.pdfSizeBytes) || 0) : 0,
    mrp: mrp,
    price: price,
    discountPercent: computeDiscountPercent(mrp, price),
    pages: pages,
    format: format,
    language: language,
    seller: seller,
    description: description,
    samplePages: [
      { heading: "Sample Page 1 — Opening", body: [sample1] },
      { heading: "Sample Page 2 — Preview", body: [sample2] },
      { heading: "Sample Page 3 — Final Preview Page", body: [sample3] }
    ],
    createdAt: new Date().toISOString()
  };

  const customBooks = getCustomBooks();
  customBooks.unshift(newBook);
  if (!writeJson(STORAGE_KEYS.customBooks, customBooks)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, book: newBook };
}

function canSellerManageBook(sellerId, book) {
  if (!sellerId || !book || !book.seller || !book.seller.sellerId) return false;
  return String(book.seller.sellerId).toUpperCase() === String(sellerId).toUpperCase();
}

function getBooksForSeller(sellerId, options) {
  const opts = options || {};
  const includeHidden = opts.includeHidden !== false;
  return getCatalogBooks({ includeHidden: includeHidden }).filter(function (book) {
    return canSellerManageBook(sellerId, book);
  });
}

function computeCommissionSplit(salePrice) {
  const gross = Math.max(0, Math.round(Number(salePrice) || 0));
  const commission = Math.round(gross * 0.2); // e.g. ₹299 -> ₹60
  const sellerShare = gross - commission;     // e.g. ₹299 -> ₹239
  return { gross: gross, commission: commission, sellerShare: sellerShare };
}

function getOrdersForSeller(sellerId) {
  const target = String(sellerId || "").toUpperCase();
  if (!target) return [];

  return getOrders().map(function (order) {
    const rawItems = Array.isArray(order.items) && order.items.length > 0
      ? order.items
      : (order.bookIds || []).map(function (id) {
          const found = getBookById(id);
          return { bookId: id, title: found ? found.title : id, price: found ? found.price : 0 };
        });

    const ownItems = rawItems.filter(function (item) {
      const book = getBookById(item.bookId);
      return canSellerManageBook(target, book);
    }).map(function (item) {
      const split = computeCommissionSplit(item.price);
      return {
        bookId: item.bookId,
        title: item.title,
        price: split.gross,
        commission: split.commission,
        sellerEarnings: split.sellerShare
      };
    });

    if (ownItems.length === 0) return null;

    const sellerTotal = ownItems.reduce(function (sum, it) { return sum + it.price; }, 0);
    const commissionTotal = ownItems.reduce(function (sum, it) { return sum + it.commission; }, 0);
    const earningsTotal = ownItems.reduce(function (sum, it) { return sum + it.sellerEarnings; }, 0);

    return {
      orderId: order.orderId,
      purchasedAt: order.purchasedAt,
      buyerName: order.buyerName,
      buyerEmail: order.buyerEmail,
      buyerAddress: order.buyerAddress,
      items: ownItems,
      totalAmount: sellerTotal,
      commissionAmount: commissionTotal,
      sellerEarnings: earningsTotal,
      samplePurchase: true
    };
  }).filter(Boolean);
}

function updateBookDetails(bookId, changes, sellerId) {
  const targetBook = getBookById(bookId);
  if (!targetBook) {
    return { ok: false, message: "Could not find that book." };
  }
  if (!canSellerManageBook(sellerId, targetBook)) {
    return { ok: false, message: "You can only edit books belonging to your own Seller ID." };
  }

  const title = String(changes.title || "").trim();
  const author = String(changes.author || "").trim();
  const category = String(changes.category || "Fiction").trim();
  const shelf = String(changes.shelf || "trending").trim();
  const pages = Math.max(1, Math.round(Number(changes.pages) || 0));
  const format = String(changes.format || "ePub / PDF").trim();
  const language = String(changes.language || "English").trim();
  const mrp = Math.round(Number(changes.mrp) || 0);
  const price = Math.round(Number(changes.price) || 0);
  const description = String(changes.description || "").trim();

  if (!title || !author || !description) {
    return { ok: false, message: "Title, author, and description cannot be empty." };
  }
  if (mrp <= 0 || price <= 0) {
    return { ok: false, message: "Please enter valid rupee prices greater than zero." };
  }
  if (price > mrp) {
    return { ok: false, message: "Selling price cannot be higher than the original MRP." };
  }

  const patch = {
    title: title,
    author: author,
    category: category,
    shelf: shelf,
    pages: pages,
    format: format,
    language: language,
    mrp: mrp,
    price: price,
    discountPercent: computeDiscountPercent(mrp, price),
    description: description
  };

  const customBooks = getCustomBooks();
  const customIdx = customBooks.findIndex(function (b) { return b.id === bookId; });
  if (customIdx !== -1) {
    customBooks[customIdx] = Object.assign({}, customBooks[customIdx], patch);
    if (!writeJson(STORAGE_KEYS.customBooks, customBooks)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
    return { ok: true };
  }

  const overrides = getBookOverrides();
  overrides[bookId] = patch;
  if (!writeJson(STORAGE_KEYS.bookOverrides, overrides)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function setBookHidden(bookId, hidden, sellerId) {
  const targetBook = getBookById(bookId);
  if (!targetBook || !canSellerManageBook(sellerId, targetBook)) {
    return { ok: false, message: "You can only hide or show books belonging to your own Seller ID." };
  }
  const hiddenSet = new Set(getHiddenBookIds());
  if (hidden) {
    hiddenSet.add(bookId);
  } else {
    hiddenSet.delete(bookId);
  }
  if (!writeJson(STORAGE_KEYS.hiddenBookIds, Array.from(hiddenSet))) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function resetBookOverride(bookId, sellerId) {
  const targetBook = getBookById(bookId);
  if (!targetBook || !canSellerManageBook(sellerId, targetBook)) {
    return { ok: false, message: "You can only reset books belonging to your own Seller ID." };
  }
  const overrides = getBookOverrides();
  delete overrides[bookId];
  const hidden = getHiddenBookIds().filter(function (id) { return id !== bookId; });
  if (!writeJson(STORAGE_KEYS.bookOverrides, overrides) || !writeJson(STORAGE_KEYS.hiddenBookIds, hidden)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function deleteCustomBook(bookId, sellerId) {
  const targetBook = getBookById(bookId);
  if (!targetBook || !targetBook.isCustom || !canSellerManageBook(sellerId, targetBook)) {
    return { ok: false, message: "You can only delete books added under your own Seller ID." };
  }
  // Akash's rule (Issue #30): deleting a book removes it from the store, but
  // buyers who already own it keep it. Retain its readable copy (text pages,
  // cover, PDF flags) BEFORE it leaves the catalog, and never touch any
  // buyer's library. Only the cart loses it: the cart holds books not yet
  // bought (checkout clears the cart after a purchase), so removing it there
  // only stops new buyers from buying a book that is no longer on sale.
  const remaining = getCustomBooks().filter(function (b) { return b.id !== bookId; });
  const hidden = getHiddenBookIds().filter(function (id) { return id !== bookId; });
  if (!retainBookForOwners(targetBook) ||
      !writeJson(STORAGE_KEYS.customBooks, remaining) || !writeJson(STORAGE_KEYS.hiddenBookIds, hidden)
      || !removeFromCart(bookId)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function resetSellerCatalogChanges(sellerId) {
  const target = String(sellerId || "").toUpperCase();
  const overrides = getBookOverrides();
  const remainingOverrides = {};
  Object.keys(overrides).forEach(function (bookId) {
    const base = STORE_BOOKS.find(function (b) { return b.id === bookId; });
    if (!base || !canSellerManageBook(target, base)) {
      remainingOverrides[bookId] = overrides[bookId];
    }
  });
  const removedCustomBooks = getCustomBooks()
    .filter(function (b) { return canSellerManageBook(target, b); });
  const removedCustomIds = removedCustomBooks.map(function (b) { return b.id; });
  const removedUnownedIds = removedCustomBooks
    .filter(function (b) { return !bookHasOwners(b.id); })
    .map(function (b) { return b.id; });
  const remainingCustom = getCustomBooks().filter(function (b) {
    return !canSellerManageBook(target, b);
  });
  const remainingHidden = getHiddenBookIds().filter(function (id) {
    const book = getBookById(id);
    return !book || !canSellerManageBook(target, book);
  });
  // Akash's rule (Issue #30 / Issue #41): retain every removed owned book's
  // readable copy BEFORE touching the catalog, so a storage failure or closed
  // tab mid-reset can never make a buyer lose a book they already own.
  const retained = removedCustomBooks.every(function (b) {
    return retainBookForOwners(b);
  });
  if (!retained) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  if (
    !writeJson(STORAGE_KEYS.bookOverrides, remainingOverrides) ||
    !writeJson(STORAGE_KEYS.customBooks, remainingCustom) ||
    !writeJson(STORAGE_KEYS.hiddenBookIds, remainingHidden)
  ) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  // Drop not-yet-bought copies from the cart so nobody can buy a removed book.
  const cartCleared = removedCustomIds.every(function (id) {
    return removeFromCart(id);
  });
  if (!cartCleared) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, removedUnownedIds: removedUnownedIds };
}

/* ---------- Seller Accounts & Unique Seller IDs (Browser Preview Only) ---------- */

const ADMIN_SELLER_ID = "AKASH-001";

function getRegisteredSellers() {
  return readJson(STORAGE_KEYS.sellers, []);
}

function getAllReservedSellerIds() {
  const ids = new Set([ADMIN_SELLER_ID]);
  STORE_BOOKS.forEach(function (book) {
    if (book.seller && book.seller.sellerId) {
      ids.add(String(book.seller.sellerId).toUpperCase());
    }
  });
  getRegisteredSellers().forEach(function (seller) {
    if (seller.sellerId) {
      ids.add(String(seller.sellerId).toUpperCase());
    }
  });
  return ids;
}

function generateUniqueSellerId(name) {
  const firstWord = String(name || "").trim().split(/\s+/)[0] || "";
  let prefix = firstWord.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 8);
  if (!prefix) prefix = "SELLER";

  const reserved = getAllReservedSellerIds();
  let num = 1;
  while (num < 10000) {
    const candidate = prefix + "-" + String(num).padStart(3, "0");
    if (!reserved.has(candidate)) {
      return candidate;
    }
    num += 1;
  }
  return prefix + "-" + String(Date.now()).slice(-5);
}

function normalizeMobileNumber(raw) {
  const cleaned = String(raw || "").replace(/[\s\-()]/g, "").replace(/^\+/, "");
  if (!/^\d{10,15}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function getAdminEmail() {
  const raw = readJson(STORAGE_KEYS.adminEmail, "");
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

function setAdminEmail(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || cleanEmail.indexOf("@") === -1 || cleanEmail.indexOf(".") === -1) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  const takenBySeller = getRegisteredSellers().some(function (s) {
    return String(s.email || "").toLowerCase() === cleanEmail;
  });
  if (takenBySeller) {
    return { ok: false, message: "That email is already used by another seller account in this browser." };
  }
  if (!writeJson(STORAGE_KEYS.adminEmail, cleanEmail)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, email: cleanEmail };
}

function generateSixDigitOtp() {
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function generateResetToken() {
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint8Array(12);
    window.crypto.getRandomValues(arr);
    return Array.from(arr).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  return String(Date.now()) + String(Math.floor(Math.random() * 1000000));
}

function registerSeller(data) {
  const name = String(data.name || "").trim();
  const city = String(data.city || "").trim();
  const mobileRaw = String(data.mobile || "").trim();
  const email = String(data.email || "").trim().toLowerCase();
  const password = String(data.password || "");

  if (!name || !city || !mobileRaw || !email || !password) {
    return { ok: false, message: "Please fill in your name, city/state in India, mobile number, email, and password." };
  }
  const cleanMobile = normalizeMobileNumber(mobileRaw);
  if (!cleanMobile) {
    return { ok: false, message: "Please enter a valid mobile number (10 to 15 digits). It is saved for contact only — no SMS is sent." };
  }
  if (email.indexOf("@") === -1 || email.indexOf(".") === -1) {
    return { ok: false, message: "Please enter a valid email address." };
  }
  if (password.length < 6) {
    return { ok: false, message: "Use at least 6 characters for your preview password." };
  }
  if (!data.ownsRights) {
    return { ok: false, message: "Please confirm you will only list books you own or have written permission to sell." };
  }

  const adminEmail = getAdminEmail();
  if (adminEmail && adminEmail === email) {
    return { ok: false, message: "This email is already saved for AKASH-001 in this browser. Sign in with your email instead." };
  }

  const sellers = getRegisteredSellers();
  const emailTaken = sellers.some(function (s) {
    return String(s.email || "").toLowerCase() === email;
  });
  if (emailTaken) {
    return { ok: false, message: "A seller account with this email already exists in this browser. Sign in with your email or Seller ID instead." };
  }

  const sellerId = generateUniqueSellerId(name);
  const newSeller = {
    sellerId: sellerId,
    name: name,
    city: city,
    mobile: cleanMobile, // Contact only — no SMS is used
    email: email,
    password: password, // Preview only: plain text stored locally in browser
    isNew: true,
    badge: "New seller",
    rating: null,
    ratingCount: 0,
    createdAt: new Date().toISOString()
  };

  sellers.push(newSeller);
  if (
    !writeJson(STORAGE_KEYS.sellers, sellers) ||
    !writeJson(STORAGE_KEYS.activeSellerId, sellerId) ||
    !writeJson(STORAGE_KEYS.adminUnlocked, false)
  ) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }

  return { ok: true, seller: newSeller };
}

function getAkashSellerProfile() {
  return {
    sellerId: ADMIN_SELLER_ID,
    name: "Akash Prabhu",
    city: "Chennai, Tamil Nadu",
    email: getAdminEmail(),
    isNew: true,
    badge: "New seller",
    rating: null,
    ratingCount: 0,
    isOwner: true
  };
}

function getActiveSeller() {
  const activeId = readJson(STORAGE_KEYS.activeSellerId, null);
  if (activeId) {
    const clean = String(activeId).toUpperCase();
    if (clean === ADMIN_SELLER_ID) {
      return getAkashSellerProfile();
    }
    const found = getRegisteredSellers().find(function (s) {
      return String(s.sellerId).toUpperCase() === clean;
    });
    if (found) return Object.assign({}, found, { isOwner: false });
  }
  if (isAdminUnlocked()) {
    return getAkashSellerProfile();
  }
  return null;
}

function isAdminPinSet() {
  const pin = readJson(STORAGE_KEYS.adminPin, "");
  return typeof pin === "string" && pin.length >= 6;
}

function isAdminUnlocked() {
  return readJson(STORAGE_KEYS.adminUnlocked, false) === true;
}

function setupAdminPin(sellerId, pin, email) {
  const cleanSeller = String(sellerId || "").trim().toUpperCase();
  const cleanPin = String(pin || "");
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (cleanSeller !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only Seller ID AKASH-001 can set up the store owner passcode." };
  }
  if (cleanPin.length < 6) {
    return { ok: false, message: "Use at least 6 characters for your preview passcode." };
  }
  if (cleanEmail && (cleanEmail.indexOf("@") === -1 || cleanEmail.indexOf(".") === -1)) {
    return { ok: false, message: "Please enter a valid email address for AKASH-001." };
  }
  if (
    !writeJson(STORAGE_KEYS.adminPin, cleanPin) ||
    !writeJson(STORAGE_KEYS.adminUnlocked, true) ||
    !writeJson(STORAGE_KEYS.activeSellerId, ADMIN_SELLER_ID)
  ) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  if (cleanEmail) {
    setAdminEmail(cleanEmail);
  }
  return { ok: true, seller: getAkashSellerProfile() };
}

function signInSeller(identifier, password) {
  const rawIdent = String(identifier || "").trim();
  const upperId = rawIdent.toUpperCase();
  const lowerEmail = rawIdent.toLowerCase();
  const cleanPassword = String(password || "");
  if (!rawIdent || !cleanPassword) {
    return { ok: false, message: "Please enter your email (or Seller ID) and password." };
  }

  const savedAdminEmail = getAdminEmail();
  const isOwnerMatch = upperId === ADMIN_SELLER_ID || (savedAdminEmail && lowerEmail === savedAdminEmail);

  if (isOwnerMatch) {
    if (!isAdminPinSet()) {
      return { ok: false, needsOwnerSetup: true, message: "First visit on this browser: set up a preview passcode for AKASH-001." };
    }
    const savedPin = readJson(STORAGE_KEYS.adminPin, "");
    if (cleanPassword !== savedPin) {
      return { ok: false, message: "Password did not match the preview passcode saved for AKASH-001 in this browser." };
    }
    if (!writeJson(STORAGE_KEYS.adminUnlocked, true) || !writeJson(STORAGE_KEYS.activeSellerId, ADMIN_SELLER_ID)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
    return { ok: true, seller: getAkashSellerProfile() };
  }

  const seller = getRegisteredSellers().find(function (s) {
    const idMatch = String(s.sellerId || "").toUpperCase() === upperId;
    const emailMatch = String(s.email || "").toLowerCase() === lowerEmail;
    return (idMatch || emailMatch) && s.password === cleanPassword;
  });
  if (!seller) {
    return { ok: false, message: "Email / Seller ID or password did not match any seller account in this browser." };
  }
  if (!writeJson(STORAGE_KEYS.activeSellerId, seller.sellerId) || !writeJson(STORAGE_KEYS.adminUnlocked, false)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, seller: Object.assign({}, seller, { isOwner: false }) };
}

function changeSellerPasscode(sellerId, currentPasscode, newPasscode, confirmPasscode) {
  const cleanId = String(sellerId || "").trim().toUpperCase();
  const current = String(currentPasscode || "");
  const next = String(newPasscode || "");
  const confirm = String(confirmPasscode || "");

  if (!cleanId) {
    return { ok: false, message: "Please sign in first before changing your passcode." };
  }
  if (!current || !next || !confirm) {
    return { ok: false, message: "Please fill in your current passcode, new passcode, and confirmation." };
  }
  if (next.length < 6) {
    return { ok: false, message: "Your new passcode must be at least 6 characters long. Nothing was changed." };
  }
  if (next !== confirm) {
    return { ok: false, message: "The two new passcodes do not match. Nothing was changed." };
  }

  if (cleanId === ADMIN_SELLER_ID) {
    if (!isAdminPinSet()) {
      return { ok: false, message: "No passcode is saved for AKASH-001 in this browser yet." };
    }
    const savedPin = readJson(STORAGE_KEYS.adminPin, "");
    if (current !== savedPin) {
      return { ok: false, message: "Your current passcode is incorrect. Nothing was changed." };
    }
    if (!writeJson(STORAGE_KEYS.adminPin, next)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
    return { ok: true, message: "Passcode updated for AKASH-001 in this browser." };
  }

  const sellers = getRegisteredSellers();
  const idx = sellers.findIndex(function (s) {
    return String(s.sellerId).toUpperCase() === cleanId;
  });
  if (idx === -1) {
    return { ok: false, message: "Seller account not found in this browser. Nothing was changed." };
  }
  if (sellers[idx].password !== current) {
    return { ok: false, message: "Your current passcode is incorrect. Nothing was changed." };
  }
  sellers[idx].password = next;
  if (!writeJson(STORAGE_KEYS.sellers, sellers)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, message: "Passcode updated for " + cleanId + " in this browser." };
}

/* ---------- Email-Only Forgot Password Reset (Demo Preview — NO SMS) ---------- */

function getPasswordResets() {
  return readJson(STORAGE_KEYS.passwordResets, []);
}

function requestEmailPasswordReset(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || cleanEmail.indexOf("@") === -1 || cleanEmail.indexOf(".") === -1) {
    return { ok: false, message: "Please enter a valid registered email address. (Forgot-password reset is email only — no SMS is used.)" };
  }

  const adminEmail = getAdminEmail();
  let targetType = null;
  let sellerId = null;
  let targetLabel = "";

  if (adminEmail && adminEmail === cleanEmail) {
    targetType = "owner";
    sellerId = ADMIN_SELLER_ID;
    targetLabel = "Akash Prabhu (AKASH-001)";
  } else {
    const seller = getRegisteredSellers().find(function (s) {
      return String(s.email || "").toLowerCase() === cleanEmail;
    });
    if (seller) {
      targetType = "seller";
      sellerId = seller.sellerId;
      targetLabel = seller.name + " (" + seller.sellerId + ")";
    }
  }

  // Buyers (reader accounts) can reset by email too (Issue #27). They live in
  // a separate store from sellers, so check them before giving up.
  if (!targetType) {
    const buyer = getUsers().find(function (u) {
      return String(u.email || "").toLowerCase() === cleanEmail;
    });
    if (buyer) {
      targetType = "buyer";
      sellerId = null;
      targetLabel = buyer.name + " (Reader)";
    }
  }

  const neutralMessage =
    "If an account exists for this email, a reset link and 6-digit OTP would be sent by email. " +
    "For security, Medhira never shows an OTP or reset link on screen (real email delivery requires the backend server).";

  if (!targetType) {
    return {
      ok: true,
      email: cleanEmail,
      message: neutralMessage
    };
  }

  const otp = generateSixDigitOtp();
  const token = generateResetToken();
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  const resets = getPasswordResets().map(function (r) {
    if (String(r.email || "").toLowerCase() === cleanEmail && !r.used) {
      return Object.assign({}, r, { used: true });
    }
    return r;
  });

  resets.unshift({
    targetType: targetType,
    sellerId: sellerId,
    email: cleanEmail,
    otp: otp,
    token: token,
    expiresAt: expiresAt,
    attempts: 0,
    used: false
  });

  if (!writeJson(STORAGE_KEYS.passwordResets, resets.slice(0, 20))) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }

  return {
    ok: true,
    email: cleanEmail,
    expiresAt: expiresAt,
    message: neutralMessage
  };
}

function verifyResetLinkToken(email, token) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanToken = String(token || "").trim();
  if (!cleanEmail || !cleanToken) return { ok: false, message: "Invalid reset link." };
  const record = getPasswordResets().find(function (r) {
    return String(r.email || "").toLowerCase() === cleanEmail && r.token === cleanToken && !r.used;
  });
  if (!record) return { ok: false, message: "This reset link is invalid or has already been used." };
  if (Date.now() > record.expiresAt) return { ok: false, message: "This reset link has expired. Please request a new email OTP." };
  if ((record.attempts || 0) >= 5) return { ok: false, message: "Too many wrong attempts for this reset request. Please request a new email OTP." };
  return { ok: true, email: cleanEmail, token: cleanToken };
}

function completeEmailPasswordReset(email, otp, newPassword, confirmPassword, optionalToken) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanOtp = String(otp || "").trim();
  const nextPass = String(newPassword || "");
  const confirmPass = String(confirmPassword || "");
  const cleanToken = String(optionalToken || "").trim();

  if (!cleanEmail || !cleanOtp || !nextPass || !confirmPass) {
    return { ok: false, message: "Please fill in your email, the 6-digit email OTP, your new password, and confirm password." };
  }
  if (nextPass.length < 6) {
    return { ok: false, message: "Your new password must be at least 6 characters long. Nothing was changed." };
  }
  if (nextPass !== confirmPass) {
    return { ok: false, message: "The two new passwords do not match. Nothing was changed." };
  }

  const resets = getPasswordResets();
  const idx = resets.findIndex(function (r) {
    if (String(r.email || "").toLowerCase() !== cleanEmail || r.used) return false;
    if (cleanToken && r.token !== cleanToken) return false;
    return true;
  });

  if (idx === -1) {
    return { ok: false, message: "No active reset request found for this email (or the link/OTP was already used). Nothing was changed." };
  }

  const record = resets[idx];
  if (Date.now() > record.expiresAt) {
    resets[idx].used = true;
    writeJson(STORAGE_KEYS.passwordResets, resets);
    return { ok: false, message: "This email OTP has expired. Please request a new one. Nothing was changed." };
  }
  if ((record.attempts || 0) >= 5) {
    resets[idx].used = true;
    writeJson(STORAGE_KEYS.passwordResets, resets);
    return { ok: false, message: "Too many wrong OTP attempts. Please request a new email OTP. Nothing was changed." };
  }
  if (cleanOtp !== record.otp) {
    resets[idx].attempts = (record.attempts || 0) + 1;
    if (resets[idx].attempts >= 5) {
      resets[idx].used = true;
    }
    writeJson(STORAGE_KEYS.passwordResets, resets);
    return {
      ok: false,
      message: resets[idx].attempts >= 5
        ? "Too many wrong OTP attempts. This reset code is now closed — request a new one. Nothing was changed."
        : "Incorrect OTP code. Nothing was changed."
    };
  }

  // OTP verified! Update password/passcode in browser storage.
  if (record.targetType === "buyer") {
    const users = getUsers();
    const uIdx = users.findIndex(function (u) {
      return String(u.email || "").toLowerCase() === cleanEmail;
    });
    if (uIdx === -1) {
      return { ok: false, message: "Buyer account not found in this browser. Nothing was changed." };
    }
    users[uIdx].password = nextPass;
    if (!saveUsers(users)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
  } else if (record.targetType === "owner") {
    if (!writeJson(STORAGE_KEYS.adminPin, nextPass)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
  } else {
    const sellers = getRegisteredSellers();
    const sIdx = sellers.findIndex(function (s) {
      return String(s.sellerId).toUpperCase() === String(record.sellerId).toUpperCase();
    });
    if (sIdx === -1) {
      return { ok: false, message: "Seller account not found in this browser. Nothing was changed." };
    }
    sellers[sIdx].password = nextPass;
    if (!writeJson(STORAGE_KEYS.sellers, sellers)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
  }

  resets[idx].used = true;
  writeJson(STORAGE_KEYS.passwordResets, resets);
  return {
    ok: true,
    sellerId: record.sellerId,
    email: cleanEmail,
    message: "Password reset for " + (record.sellerId || record.email) + ". You can now sign in with your email or Seller ID and new password."
  };
}

function lockAdmin() {
  const ok1 = writeJson(STORAGE_KEYS.adminUnlocked, false);
  const ok2 = writeJson(STORAGE_KEYS.activeSellerId, null);
  return ok1 && ok2;
}

/* ---------- Go-Live Checklist (Browser-saved tick marks) ---------- */

function getGoLiveChecks() {
  return readJson(STORAGE_KEYS.goLiveChecks, {});
}

function setGoLiveCheck(itemId, checked) {
  const checks = getGoLiveChecks();
  checks[itemId] = Boolean(checked);
  if (!writeJson(STORAGE_KEYS.goLiveChecks, checks)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

/* ---------- Help Page Contact Form (Browser-only demo) ---------- */

function getContactMessages() {
  return readJson(STORAGE_KEYS.contactMessages, []);
}

function saveContactMessage(msg) {
  const name = String(msg.name || "").trim();
  const email = String(msg.email || "").trim();
  const topic = String(msg.topic || "General question").trim();
  const body = String(msg.body || "").trim();
  if (!name || !email || email.indexOf("@") === -1 || !body) {
    return { ok: false, message: "Please enter your name, a valid email, and your message." };
  }
  const messages = getContactMessages();
  messages.unshift({
    id: "MSG-" + String(Date.now()).slice(-5),
    name: name,
    email: email,
    topic: topic,
    body: body,
    createdAt: new Date().toISOString()
  });
  if (!writeJson(STORAGE_KEYS.contactMessages, messages)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

/* ---------- Owner Dashboard Analytics (AKASH-001 ONLY, 20% / 80% split) ---------- */

function getOwnerAnalytics(requestingSellerId) {
  if (String(requestingSellerId || "").toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only Seller ID AKASH-001 can view the Owner Dashboard." };
  }

  const allBooks = getCatalogBooks({ includeHidden: true });
  const visibleBooks = allBooks.filter(function (b) { return !b.isHidden; });
  const orders = getOrders();
  const registeredSellers = getRegisteredSellers();

  // Build seller map keyed by sellerId (if present) or normalized seller name.
  const sellerMap = {};
  function ensureSeller(sellerObj) {
    const hasId = Boolean(sellerObj && sellerObj.sellerId);
    const key = hasId
      ? "ID:" + String(sellerObj.sellerId).toUpperCase()
      : "NAME:" + String((sellerObj && sellerObj.name) || "Unknown Seller").toLowerCase();
    if (!sellerMap[key]) {
      sellerMap[key] = {
        key: key,
        name: (sellerObj && sellerObj.name) || "Unknown Seller",
        sellerId: hasId ? String(sellerObj.sellerId).toUpperCase() : null,
        city: (sellerObj && sellerObj.city) || "India",
        isNew: Boolean(sellerObj && sellerObj.isNew),
        booksCount: 0,
        orderIds: {},
        revenue: 0,
        commission: 0,
        sellerEarnings: 0
      };
    }
    return sellerMap[key];
  }

  // Register Akash first, then registered sellers, then all books' sellers.
  ensureSeller(getAkashSellerProfile());
  registeredSellers.forEach(function (s) { ensureSeller(s); });
  allBooks.forEach(function (b) {
    if (!b.seller || !b.seller.sellerId) return;
    const rec = ensureSeller(b.seller);
    rec.booksCount += 1;
  });

  // Track revenue & 20/80 commission split per sold item.
  let totalRevenue = 0;
  let totalCommission = 0;
  let totalSellerPayout = 0;

  // Build buyer map from signed-up accounts and order emails.
  const buyerMap = {};
  function ensureBuyer(email, name) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const key = cleanEmail || ("NAME:" + String(name || "Guest Reader").trim().toLowerCase());
    if (!buyerMap[key]) {
      buyerMap[key] = {
        name: String(name || "Reader").trim() || "Reader",
        email: cleanEmail || "No email provided",
        booksBought: 0,
        ordersCount: 0,
        totalSpent: 0
      };
    } else if ((!buyerMap[key].name || buyerMap[key].name === "Reader") && name) {
      buyerMap[key].name = String(name).trim();
    }
    return buyerMap[key];
  }

  getUsers().forEach(function (u) {
    ensureBuyer(u.email, u.name);
  });

  orders.forEach(function (order) {
    const rawItems = Array.isArray(order.items) && order.items.length > 0
      ? order.items
      : (order.bookIds || []).map(function (id) {
          const found = getBookById(id);
          return { bookId: id, title: found ? found.title : id, price: found ? found.price : 0 };
        });

    const buyer = ensureBuyer(order.buyerEmail, order.buyerName);
    buyer.ordersCount += 1;

    rawItems.forEach(function (item) {
      const book = getBookById(item.bookId);
      const split = computeCommissionSplit(item.price);
      totalRevenue += split.gross;
      totalCommission += split.commission;
      totalSellerPayout += split.sellerShare;

      buyer.booksBought += 1;
      buyer.totalSpent += split.gross;

      const sRec = ensureSeller(book ? book.seller : { name: "Unknown Seller" });
      sRec.orderIds[order.orderId] = true;
      sRec.revenue += split.gross;
      sRec.commission += split.commission;
      sRec.sellerEarnings += split.sellerShare;
    });
  });

  const sellersList = Object.keys(sellerMap).map(function (k) {
    const s = sellerMap[k];
    return {
      name: s.name,
      sellerId: s.sellerId,
      city: s.city,
      isNew: s.isNew,
      booksCount: s.booksCount,
      ordersCount: Object.keys(s.orderIds).length,
      revenue: s.revenue,
      commission: s.commission,
      sellerEarnings: s.sellerEarnings
    };
  }).sort(function (a, b) {
    if (a.sellerId === ADMIN_SELLER_ID) return -1;
    if (b.sellerId === ADMIN_SELLER_ID) return 1;
    return b.revenue - a.revenue || a.name.localeCompare(b.name);
  });

  const buyersList = Object.keys(buyerMap).map(function (k) {
    return buyerMap[k];
  }).sort(function (a, b) {
    return b.booksBought - a.booksBought || b.totalSpent - a.totalSpent || a.name.localeCompare(b.name);
  });

  return {
    ok: true,
    totals: {
      totalRevenue: totalRevenue,
      totalCommission: totalCommission,
      totalSellerPayout: totalSellerPayout,
      sellersCount: sellersList.length,
      buyersCount: buyersList.length,
      booksCount: allBooks.length,
      visibleBooksCount: visibleBooks.length,
      ordersCount: orders.length
    },
    sellers: sellersList,
    buyers: buyersList
  };
}

/* ---------- Buyer Book Ratings & Comments (Issue #23 — Browser Preview) ---------- */

function getBookReviewsRaw() {
  const list = readJson(STORAGE_KEYS.bookReviews, []);
  return Array.isArray(list) ? list : [];
}

function saveBookReviewsRaw(list) {
  return writeJson(STORAGE_KEYS.bookReviews, list);
}

function getBuyerIdentityForBook(bookId) {
  const cleanBookId = String(bookId || "").trim();
  if (!cleanBookId || !isBookInLibrary(cleanBookId)) {
    return { canReview: false };
  }
  const user = getCurrentUser();
  if (user && user.email) {
    return {
      canReview: true,
      buyerKey: "EMAIL:" + String(user.email).trim().toLowerCase(),
      buyerName: String(user.name || "Reader").trim() || "Reader",
      buyerEmail: String(user.email).trim().toLowerCase()
    };
  }
  const entry = getLibraryEntries().find(function (e) {
    return e.bookId === cleanBookId;
  });
  const guestEmail = entry && entry.buyerEmail ? String(entry.buyerEmail).trim().toLowerCase() : "guest";
  const guestName = entry && entry.buyerName ? String(entry.buyerName).trim() : "Reader";
  return {
    canReview: true,
    buyerKey: "EMAIL:" + guestEmail,
    buyerName: guestName || "Reader",
    buyerEmail: guestEmail === "guest" ? "" : guestEmail
  };
}

function getVisibleReviewsForBook(bookId) {
  const cleanBookId = String(bookId || "").trim();
  return getBookReviewsRaw()
    .filter(function (r) { return r.bookId === cleanBookId && !r.hidden; })
    .sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
    });
}

function getBookRatingSummary(bookId) {
  const visible = getVisibleReviewsForBook(bookId);
  if (visible.length === 0) {
    return { count: 0, average: 0 };
  }
  const sum = visible.reduce(function (acc, r) { return acc + (Number(r.rating) || 0); }, 0);
  return {
    count: visible.length,
    average: Math.round((sum / visible.length) * 10) / 10
  };
}

function getBuyerReviewForBook(bookId, buyerKey) {
  if (!bookId || !buyerKey) return null;
  return getBookReviewsRaw().find(function (r) {
    return r.bookId === bookId && r.buyerKey === buyerKey;
  }) || null;
}

function saveBuyerBookReview(bookId, rating, comment) {
  const cleanBookId = String(bookId || "").trim();
  const ident = getBuyerIdentityForBook(cleanBookId);
  if (!ident.canReview) {
    return { ok: false, message: "Only buyers who bought this book can leave a rating or comment." };
  }
  const numRating = Number(rating);
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    return { ok: false, message: "Please pick a star rating from 1 to 5 stars." };
  }
  const cleanComment = String(comment || "").trim();
  if (!cleanComment) {
    return { ok: false, message: "Please write a short comment about this book." };
  }
  if (cleanComment.length > 1000) {
    return { ok: false, message: "Please keep your comment under 1,000 characters." };
  }

  const now = new Date().toISOString();
  const reviews = getBookReviewsRaw();
  const idx = reviews.findIndex(function (r) {
    return r.bookId === cleanBookId && r.buyerKey === ident.buyerKey;
  });

  if (idx !== -1) {
    reviews[idx].rating = numRating;
    reviews[idx].comment = cleanComment;
    reviews[idx].buyerName = ident.buyerName;
    reviews[idx].buyerEmail = ident.buyerEmail;
    reviews[idx].updatedAt = now;
    if (!saveBookReviewsRaw(reviews)) {
      return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
    }
    return { ok: true, updated: true, review: reviews[idx] };
  }

  const newReview = {
    id: "REV-" + String(Date.now()) + "-" + String(Math.floor(Math.random() * 1000)),
    bookId: cleanBookId,
    buyerKey: ident.buyerKey,
    buyerName: ident.buyerName,
    buyerEmail: ident.buyerEmail,
    rating: numRating,
    comment: cleanComment,
    createdAt: now,
    updatedAt: null,
    hidden: false,
    reported: false,
    reportReason: "",
    reportedAt: null
  };
  reviews.unshift(newReview);
  if (!saveBookReviewsRaw(reviews)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, updated: false, review: newReview };
}

function getReviewsForSeller(sellerId) {
  const cleanSellerId = String(sellerId || "").trim().toUpperCase();
  if (!cleanSellerId) return [];
  const sellerBooks = getBooksForSeller(cleanSellerId, { includeHidden: true });
  const bookMap = {};
  sellerBooks.forEach(function (b) { bookMap[b.id] = b; });

  return getBookReviewsRaw()
    .filter(function (r) { return Boolean(bookMap[r.bookId]); })
    .map(function (r) {
      return Object.assign({}, r, {
        bookTitle: bookMap[r.bookId].title,
        sellerId: cleanSellerId,
        sellerName: bookMap[r.bookId].seller.name
      });
    })
    .sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
    });
}

function getSellerRatingSummary(sellerId) {
  const sellerBooks = getBooksForSeller(sellerId, { includeHidden: true });
  const reviews = getReviewsForSeller(sellerId).filter(function (r) { return !r.hidden; });
  const totalCount = reviews.length;
  const avg = totalCount === 0
    ? 0
    : Math.round((reviews.reduce(function (s, r) { return s + (Number(r.rating) || 0); }, 0) / totalCount) * 10) / 10;
  const perBook = sellerBooks.map(function (b) {
    const sum = getBookRatingSummary(b.id);
    return { bookId: b.id, title: b.title, count: sum.count, average: sum.average };
  });
  return { count: totalCount, average: avg, perBook: perBook };
}

function reportBookReview(reviewId, sellerId, reason) {
  const cleanSellerId = String(sellerId || "").trim().toUpperCase();
  if (!cleanSellerId) {
    return { ok: false, message: "Please sign in as a seller to report a comment." };
  }
  const reviews = getBookReviewsRaw();
  const idx = reviews.findIndex(function (r) { return r.id === reviewId; });
  if (idx === -1) {
    return { ok: false, message: "Review not found." };
  }
  const book = getBookById(reviews[idx].bookId);
  const ownerId = book && book.seller && book.seller.sellerId ? String(book.seller.sellerId).toUpperCase() : "";
  if (ownerId !== cleanSellerId) {
    return { ok: false, message: "You can only report comments on your own books." };
  }
  reviews[idx].reported = true;
  reviews[idx].reportReason = String(reason || "").trim().slice(0, 300) || "Flagged by seller for review";
  reviews[idx].reportedAt = new Date().toISOString();
  if (!saveBookReviewsRaw(reviews)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, review: reviews[idx] };
}

function getAllReviewsForOwner(requestingSellerId) {
  if (String(requestingSellerId || "").trim().toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only Seller ID AKASH-001 can moderate all buyer reviews." };
  }
  const allBooks = getCatalogBooks({ includeHidden: true });
  const bookMap = {};
  allBooks.forEach(function (b) { bookMap[b.id] = b; });

  const reviews = getBookReviewsRaw().map(function (r) {
    const book = bookMap[r.bookId];
    return Object.assign({}, r, {
      bookTitle: book ? book.title : r.bookId,
      sellerName: book && book.seller ? book.seller.name : "Unknown Seller",
      sellerId: book && book.seller && book.seller.sellerId ? String(book.seller.sellerId).toUpperCase() : ""
    });
  }).sort(function (a, b) {
    if (Boolean(a.reported) !== Boolean(b.reported)) return a.reported ? -1 : 1;
    return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""));
  });

  // Per-seller average ratings (from visible reviews)
  const sellerStatsMap = {};
  allBooks.forEach(function (b) {
    const sKey = b.seller && b.seller.sellerId
      ? "ID:" + String(b.seller.sellerId).toUpperCase()
      : "NAME:" + String((b.seller && b.seller.name) || "Unknown Seller").toLowerCase();
    if (!sellerStatsMap[sKey]) {
      sellerStatsMap[sKey] = {
        name: (b.seller && b.seller.name) || "Unknown Seller",
        sellerId: b.seller && b.seller.sellerId ? String(b.seller.sellerId).toUpperCase() : null,
        count: 0,
        sum: 0
      };
    }
  });

  reviews.forEach(function (r) {
    if (r.hidden) return;
    const book = bookMap[r.bookId];
    const sKey = book && book.seller && book.seller.sellerId
      ? "ID:" + String(book.seller.sellerId).toUpperCase()
      : "NAME:" + String((book && book.seller && book.seller.name) || "Unknown Seller").toLowerCase();
    if (sellerStatsMap[sKey]) {
      sellerStatsMap[sKey].count += 1;
      sellerStatsMap[sKey].sum += Number(r.rating) || 0;
    }
  });

  const sellerSummaries = Object.keys(sellerStatsMap).map(function (k) {
    const s = sellerStatsMap[k];
    return {
      name: s.name,
      sellerId: s.sellerId,
      count: s.count,
      average: s.count > 0 ? Math.round((s.sum / s.count) * 10) / 10 : 0
    };
  }).filter(function (s) { return s.count > 0; })
    .sort(function (a, b) { return b.count - a.count || b.average - a.average; });

  return { ok: true, reviews: reviews, sellerSummaries: sellerSummaries };
}

function setBookReviewHidden(reviewId, hidden, requestingSellerId) {
  if (String(requestingSellerId || "").trim().toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only store owner AKASH-001 can hide or show comments." };
  }
  const reviews = getBookReviewsRaw();
  const idx = reviews.findIndex(function (r) { return r.id === reviewId; });
  if (idx === -1) return { ok: false, message: "Comment not found." };
  reviews[idx].hidden = Boolean(hidden);
  if (!saveBookReviewsRaw(reviews)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, review: reviews[idx] };
}

function deleteBookReview(reviewId, requestingSellerId) {
  if (String(requestingSellerId || "").trim().toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only store owner AKASH-001 can delete comments." };
  }
  const reviews = getBookReviewsRaw();
  const next = reviews.filter(function (r) { return r.id !== reviewId; });
  if (next.length === reviews.length) return { ok: false, message: "Comment not found." };
  if (!saveBookReviewsRaw(next)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

/* ---------- Private Seller Feedback to Admin (AKASH-001 ONLY) ---------- */

function getSellerFeedbackRaw() {
  const list = readJson(STORAGE_KEYS.sellerFeedback, []);
  return Array.isArray(list) ? list : [];
}

function submitSellerFeedback(sellerId, sellerName, topic, message) {
  const cleanSellerId = String(sellerId || "").trim().toUpperCase();
  const cleanName = String(sellerName || "").trim() || cleanSellerId;
  const cleanTopic = String(topic || "Website").trim();
  const cleanMessage = String(message || "").trim();
  if (!cleanSellerId) {
    return { ok: false, message: "Please sign in as a seller to send feedback." };
  }
  if (!cleanMessage) {
    return { ok: false, message: "Please write your feedback message before sending." };
  }
  if (cleanMessage.length > 1500) {
    return { ok: false, message: "Please keep your feedback under 1,500 characters." };
  }
  const list = getSellerFeedbackRaw();
  const item = {
    id: "SFB-" + String(Date.now()) + "-" + String(Math.floor(Math.random() * 1000)),
    sellerId: cleanSellerId,
    sellerName: cleanName,
    topic: cleanTopic,
    message: cleanMessage,
    createdAt: new Date().toISOString(),
    reviewed: false
  };
  list.unshift(item);
  if (!writeJson(STORAGE_KEYS.sellerFeedback, list)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, item: item };
}

function getAllSellerFeedbackForOwner(requestingSellerId) {
  if (String(requestingSellerId || "").trim().toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only website admin AKASH-001 can read seller feedback." };
  }
  const list = getSellerFeedbackRaw().slice().sort(function (a, b) {
    if (Boolean(a.reviewed) !== Boolean(b.reviewed)) return a.reviewed ? 1 : -1;
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
  return { ok: true, feedback: list };
}

function markSellerFeedbackReviewed(feedbackId, reviewed, requestingSellerId) {
  if (String(requestingSellerId || "").trim().toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only website admin AKASH-001 can update seller feedback." };
  }
  const list = getSellerFeedbackRaw();
  const idx = list.findIndex(function (f) { return f.id === feedbackId; });
  if (idx === -1) return { ok: false, message: "Feedback message not found." };
  list[idx].reviewed = Boolean(reviewed);
  if (!writeJson(STORAGE_KEYS.sellerFeedback, list)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true, item: list[idx] };
}

function deleteSellerFeedback(feedbackId, requestingSellerId) {
  if (String(requestingSellerId || "").trim().toUpperCase() !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only website admin AKASH-001 can delete seller feedback." };
  }
  const list = getSellerFeedbackRaw();
  const next = list.filter(function (f) { return f.id !== feedbackId; });
  if (next.length === list.length) return { ok: false, message: "Feedback message not found." };
  if (!writeJson(STORAGE_KEYS.sellerFeedback, next)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}




