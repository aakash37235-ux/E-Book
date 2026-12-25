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
  orders: "medhira_preview_orders_v1"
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

  const orders = readJson(STORAGE_KEYS.orders, []);
  orders.unshift({
    orderId: orderId,
    bookIds: bookIds.slice(),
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
