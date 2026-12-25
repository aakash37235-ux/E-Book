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
  contactMessages: "medhira_preview_contact_messages_v1"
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

function getLibraryEntries() {
  const user = getCurrentUser();
  if (user && Array.isArray(user.library)) {
    return user.library.slice();
  }
  return readJson(STORAGE_KEYS.guestLibrary, []);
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

function addCustomBook(data) {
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

  if (!title || !author || !description) {
    return { ok: false, message: "Please fill in the book title, author, and short description." };
  }
  if (mrp <= 0 || price <= 0) {
    return { ok: false, message: "Please enter valid rupee prices greater than zero." };
  }
  if (price > mrp) {
    return { ok: false, message: "Selling price cannot be higher than the original MRP." };
  }

  const useAkash = data.sellerMode !== "other";
  const seller = useAkash
    ? {
        name: "Akash Prabhu",
        sellerId: "AKASH-001",
        city: "Chennai, Tamil Nadu",
        isNew: true,
        badge: "New seller",
        rating: null,
        ratingCount: 0
      }
    : {
        name: String(data.sellerName || "").trim() || "Sample Indian Press",
        sellerId: null,
        city: String(data.sellerCity || "").trim() || "Bengaluru, Karnataka",
        isNew: false,
        badge: null,
        rating: 4.7,
        ratingCount: 12
      };

  const sample1 = String(data.sample1 || "").trim() ||
    "Welcome to this sample preview page for " + title + ". Replace this text with your real opening chapter before launching live.";
  const sample2 = String(data.sample2 || "").trim() ||
    "Sample page 2 lets readers feel the writing style and pace before clicking Buy.";
  const sample3 = String(data.sample3 || "").trim() ||
    "Sample page 3 wraps up the free preview. In Stage 2, verified buyers will download the full ePub or PDF.";

  const newBook = {
    id: "custom-" + String(Date.now()),
    title: title,
    author: author,
    category: category,
    shelf: shelf,
    cover: cover,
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

function updateBookDetails(bookId, changes) {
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

  const baseExists = STORE_BOOKS.some(function (b) { return b.id === bookId; });
  if (!baseExists) {
    return { ok: false, message: "Could not find that book." };
  }

  const overrides = getBookOverrides();
  overrides[bookId] = patch;
  if (!writeJson(STORAGE_KEYS.bookOverrides, overrides)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function setBookHidden(bookId, hidden) {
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

function resetBookOverride(bookId) {
  const overrides = getBookOverrides();
  delete overrides[bookId];
  const hidden = getHiddenBookIds().filter(function (id) { return id !== bookId; });
  if (!writeJson(STORAGE_KEYS.bookOverrides, overrides) || !writeJson(STORAGE_KEYS.hiddenBookIds, hidden)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function deleteCustomBook(bookId) {
  const remaining = getCustomBooks().filter(function (b) { return b.id !== bookId; });
  const hidden = getHiddenBookIds().filter(function (id) { return id !== bookId; });
  if (!writeJson(STORAGE_KEYS.customBooks, remaining) || !writeJson(STORAGE_KEYS.hiddenBookIds, hidden)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function resetAllCatalogChanges() {
  const ok1 = writeJson(STORAGE_KEYS.customBooks, []);
  const ok2 = writeJson(STORAGE_KEYS.bookOverrides, {});
  const ok3 = writeJson(STORAGE_KEYS.hiddenBookIds, []);
  if (!ok1 || !ok2 || !ok3) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

/* ---------- Preview Admin Gate (Browser-only, NO secret keys in GitHub) ---------- */

const ADMIN_SELLER_ID = "AKASH-001";

function isAdminPinSet() {
  const pin = readJson(STORAGE_KEYS.adminPin, "");
  return typeof pin === "string" && pin.length >= 6;
}

function isAdminUnlocked() {
  return readJson(STORAGE_KEYS.adminUnlocked, false) === true;
}

function setupAdminPin(sellerId, pin) {
  const cleanSeller = String(sellerId || "").trim().toUpperCase();
  const cleanPin = String(pin || "");
  if (cleanSeller !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only Seller ID AKASH-001 can open the Admin page." };
  }
  if (cleanPin.length < 6) {
    return { ok: false, message: "Use at least 6 characters for your preview admin passcode." };
  }
  if (!writeJson(STORAGE_KEYS.adminPin, cleanPin) || !writeJson(STORAGE_KEYS.adminUnlocked, true)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function unlockAdmin(sellerId, pin) {
  const cleanSeller = String(sellerId || "").trim().toUpperCase();
  const cleanPin = String(pin || "");
  if (cleanSeller !== ADMIN_SELLER_ID) {
    return { ok: false, message: "Only Seller ID AKASH-001 can open the Admin page." };
  }
  const savedPin = readJson(STORAGE_KEYS.adminPin, "");
  if (!savedPin || cleanPin !== savedPin) {
    return { ok: false, message: "Admin passcode did not match the preview passcode saved in this browser." };
  }
  if (!writeJson(STORAGE_KEYS.adminUnlocked, true)) {
    return { ok: false, message: STORAGE_BLOCKED_MESSAGE };
  }
  return { ok: true };
}

function lockAdmin() {
  return writeJson(STORAGE_KEYS.adminUnlocked, false);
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

