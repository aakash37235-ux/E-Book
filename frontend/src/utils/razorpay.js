const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
const SCRIPT_TIMEOUT_MS = 10000;
let scriptPromise = null;

/**
 * Load Razorpay Checkout script only when a buyer clicks the Razorpay button.
 * Only the public test Key ID is ever passed to Checkout — never any secret.
 */
export function loadRazorpayScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout requires a browser window."));
  }
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  if (scriptPromise) {
    return scriptPromise;
  }
  scriptPromise = new Promise((resolve, reject) => {
    let settled = false;
    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      fn(arg);
    };

    const fail = (message) => {
      scriptPromise = null;
      finish(reject, new Error(message));
    };

    const timer = window.setTimeout(() => {
      fail("Razorpay Checkout took too long to load. Please refresh and try again.");
    }, SCRIPT_TIMEOUT_MS);

    const onLoad = (el) => {
      if (el) el.dataset.loaded = "true";
      if (window.Razorpay) {
        finish(resolve, true);
      } else {
        fail("Razorpay Checkout failed to initialize. Please refresh and try again.");
      }
    };

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        onLoad(existing);
        return;
      }
      existing.addEventListener("load", () => onLoad(existing), { once: true });
      existing.addEventListener(
        "error",
        () => fail("Could not load Razorpay Checkout. Please check your internet connection."),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => onLoad(script);
    script.onerror = () =>
      fail("Could not load Razorpay Checkout. Please check your internet connection.");
    document.body.appendChild(script);
  });
  return scriptPromise;
}
