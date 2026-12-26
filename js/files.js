/*
 * Browser-only File Store & Validators (Stage 2 Preview — Issue #12)
 * ------------------------------------------------------------------
 * Honest preview note:
 * Uploaded cover images and book PDFs are stored inside this browser's
 * IndexedDB only (NOT on a server and NOT in GitHub).
 * Real server-side file storage is needed before real sellers upload real books.
 */

const FILE_STORE_NAME = "medhira_preview_files_v1";
const FILE_STORE_VERSION = 1;
const FILE_OBJECT_STORE = "book_files";

const MAX_COVER_BYTES = 2 * 1024 * 1024;   // 2 MB max for uploaded cover image
const MAX_PDF_BYTES = 10 * 1024 * 1024;    // 10 MB max for uploaded book PDF

const COVER_PLACEHOLDER_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 400'%3E%3Crect width='300' height='400' fill='%23efe9de'/%3E%3Crect x='24' y='24' width='252' height='352' rx='10' fill='none' stroke='%23d4cab9' stroke-width='2' stroke-dasharray='6 6'/%3E%3Ctext x='150' y='204' font-family='Georgia,serif' font-size='18' text-anchor='middle' fill='%236c736d'%3ELoading cover...%3C/text%3E%3C/svg%3E";

const __activeObjectUrls = {};

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return num + " B";
  if (num < 1024 * 1024) return (num / 1024).toFixed(1) + " KB";
  return (num / (1024 * 1024)).toFixed(2) + " MB";
}

function openFileDb() {
  return new Promise(function (resolve, reject) {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }
    const req = window.indexedDB.open(FILE_STORE_NAME, FILE_STORE_VERSION);
    req.onupgradeneeded = function (e) {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(FILE_OBJECT_STORE)) {
        db.createObjectStore(FILE_OBJECT_STORE);
      }
    };
    req.onsuccess = function () {
      resolve(req.result);
    };
    req.onerror = function () {
      reject(req.error || new Error("Could not open browser file storage."));
    };
  });
}

function putStoredFile(key, blob) {
  return openFileDb().then(function (db) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(FILE_OBJECT_STORE, "readwrite");
      const store = tx.objectStore(FILE_OBJECT_STORE);
      const req = store.put(blob, key);
      req.onerror = function () {
        reject(req.error || new Error("Could not save file in this browser."));
      };
      tx.oncomplete = function () {
        db.close();
        resolve(true);
      };
      tx.onerror = function () {
        db.close();
        reject(tx.error || new Error("Could not save file in this browser."));
      };
    });
  });
}

function getStoredFile(key) {
  return openFileDb().then(function (db) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(FILE_OBJECT_STORE, "readonly");
      const store = tx.objectStore(FILE_OBJECT_STORE);
      const req = store.get(key);
      req.onsuccess = function () {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = function () {
        db.close();
        reject(req.error || new Error("Could not read file from browser storage."));
      };
    });
  });
}

function deleteStoredFile(key) {
  return openFileDb().then(function (db) {
    return new Promise(function (resolve) {
      const tx = db.transaction(FILE_OBJECT_STORE, "readwrite");
      tx.objectStore(FILE_OBJECT_STORE).delete(key);
      tx.oncomplete = function () {
        db.close();
        resolve(true);
      };
      tx.onerror = function () {
        db.close();
        resolve(false);
      };
    });
  }).catch(function () {
    return false;
  });
}

function saveUploadedBookCover(bookId, blob) {
  return putStoredFile("cover:" + bookId, blob);
}

function getUploadedBookCover(bookId) {
  return getStoredFile("cover:" + bookId);
}

function saveUploadedBookPdf(bookId, blob) {
  return putStoredFile("pdf:" + bookId, blob);
}

function getUploadedBookPdf(bookId) {
  return getStoredFile("pdf:" + bookId);
}

const MAX_SAMPLE_PDF_PAGES = 3;

function saveUploadedBookSamplePdf(bookId, blob) {
  return putStoredFile("samplePdf:" + bookId, blob);
}

function getUploadedBookSamplePdf(bookId) {
  return getStoredFile("samplePdf:" + bookId);
}

function extractSamplePdf(pdfBlob, maxPages) {
  const limit = Number(maxPages) || MAX_SAMPLE_PDF_PAGES;
  if (!window.PDFLib || !window.PDFLib.PDFDocument) {
    return Promise.resolve({
      ok: false,
      message: "PDF sample extractor is unavailable, so the full PDF will not be shown publicly."
    });
  }
  return pdfBlob.arrayBuffer().then(function (buf) {
    return window.PDFLib.PDFDocument.load(buf);
  }).then(function (srcDoc) {
    const totalPages = srcDoc.getPageCount();
    if (!totalPages || totalPages < 1) {
      return { ok: false, message: "This PDF has no readable pages." };
    }
    const sampleCount = Math.min(limit, totalPages);
    return window.PDFLib.PDFDocument.create().then(function (outDoc) {
      const indices = [];
      for (let i = 0; i < sampleCount; i++) {
        indices.push(i);
      }
      return outDoc.copyPages(srcDoc, indices).then(function (copiedPages) {
        copiedPages.forEach(function (page) {
          outDoc.addPage(page);
        });
        return outDoc.save().then(function (outBytes) {
          const sampleBlob = new Blob([outBytes], { type: "application/pdf" });
          return {
            ok: true,
            blob: sampleBlob,
            totalPages: totalPages,
            samplePageCount: sampleCount,
            size: sampleBlob.size
          };
        });
      });
    });
  }).catch(function (err) {
    return {
      ok: false,
      message: err && err.message ? err.message : "Could not extract the first 3 sample pages from this PDF."
    };
  });
}

function getOrCreateSamplePdf(bookId) {
  return getUploadedBookSamplePdf(bookId).then(function (sampleBlob) {
    if (sampleBlob) {
      if (window.PDFLib && window.PDFLib.PDFDocument) {
        return sampleBlob.arrayBuffer().then(function (buf) {
          return window.PDFLib.PDFDocument.load(buf);
        }).then(function (doc) {
          const count = Math.min(MAX_SAMPLE_PDF_PAGES, doc.getPageCount());
          if (doc.getPageCount() > MAX_SAMPLE_PDF_PAGES) {
            // Defense-in-depth: never return more than 3 pages even if an old record had more
            return extractSamplePdf(sampleBlob, MAX_SAMPLE_PDF_PAGES).then(function (trimmed) {
              if (!trimmed.ok) return trimmed;
              return saveUploadedBookSamplePdf(bookId, trimmed.blob).then(function () {
                return trimmed;
              });
            });
          }
          return { ok: true, blob: sampleBlob, samplePageCount: Math.max(1, count), size: sampleBlob.size };
        }).catch(function () {
          return { ok: false, message: "Stored sample PDF could not be read." };
        });
      }
      return { ok: true, blob: sampleBlob, samplePageCount: MAX_SAMPLE_PDF_PAGES, size: sampleBlob.size };
    }

    // Legacy book uploaded before Issue #18: build a 3-page extract from the full PDF.
    // IMPORTANT: Never return the full PDF blob from this function!
    return getUploadedBookPdf(bookId).then(function (fullBlob) {
      if (!fullBlob) {
        return { ok: false, notFound: true, message: "No uploaded PDF found in this browser." };
      }
      return extractSamplePdf(fullBlob, MAX_SAMPLE_PDF_PAGES).then(function (extracted) {
        if (!extracted.ok) {
          return extracted;
        }
        return saveUploadedBookSamplePdf(bookId, extracted.blob).then(function () {
          return extracted;
        }).catch(function () {
          return extracted;
        });
      });
    });
  }).catch(function () {
    return { ok: false, message: "Could not read sample PDF from browser storage." };
  });
}

function deleteUploadedBookFiles(bookId) {
  if (__activeObjectUrls["cover:" + bookId]) {
    URL.revokeObjectURL(__activeObjectUrls["cover:" + bookId]);
    delete __activeObjectUrls["cover:" + bookId];
  }
  return Promise.all([
    deleteStoredFile("cover:" + bookId),
    deleteStoredFile("pdf:" + bookId),
    deleteStoredFile("samplePdf:" + bookId)
  ]);
}

/* ---------- Real File Signature (Magic-Byte) Validators ---------- */

function readHeaderBytes(file, count) {
  return file.slice(0, count).arrayBuffer().then(function (buf) {
    return new Uint8Array(buf);
  });
}

function detectImageType(bytes) {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function isPdfHeader(bytes) {
  // %PDF-
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function resizeCoverImage(blob, mimeType) {
  return new Promise(function (resolve, reject) {
    const tempUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(tempUrl);
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error("This image file could not be read. Please choose a JPG, PNG, or WebP cover."));
        return;
      }
      const maxW = 540;
      const maxH = 720;
      let targetW = img.naturalWidth;
      let targetH = img.naturalHeight;
      const scale = Math.min(1, maxW / targetW, maxH / targetH);
      targetW = Math.max(1, Math.round(targetW * scale));
      targetH = Math.max(1, Math.round(targetH * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(blob);
        return;
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const outType = mimeType === "image/png" ? "image/png" : "image/jpeg";
      canvas.toBlob(function (outBlob) {
        resolve(outBlob || blob);
      }, outType, 0.84);
    };
    img.onerror = function () {
      URL.revokeObjectURL(tempUrl);
      reject(new Error("This file is not a valid image. Please upload a real JPG, PNG, or WebP cover."));
    };
    img.src = tempUrl;
  });
}

function validateCoverFile(file) {
  if (!file) {
    return Promise.resolve({ ok: false, message: "Please select a cover image file." });
  }
  const lowerName = String(file.name || "").toLowerCase();
  if (!/\.(jpg|jpeg|png|webp)$/.test(lowerName)) {
    return Promise.resolve({
      ok: false,
      message: "Invalid cover file type. Please upload a JPG, PNG, or WebP image (SVG and other files are not allowed)."
    });
  }
  if (file.type && ["image/jpeg", "image/png", "image/webp"].indexOf(file.type) === -1) {
    return Promise.resolve({
      ok: false,
      message: "Invalid cover file type. Please upload a real JPG, PNG, or WebP image."
    });
  }
  if (file.size === 0) {
    return Promise.resolve({ ok: false, message: "That image file is empty. Please choose another cover." });
  }
  if (file.size > MAX_COVER_BYTES) {
    return Promise.resolve({
      ok: false,
      message: "Cover image is too large (" + formatFileSize(file.size) + "). Please keep cover images under 2 MB."
    });
  }

  return readHeaderBytes(file, 12).then(function (bytes) {
    const realType = detectImageType(bytes);
    if (!realType) {
      return {
        ok: false,
        message: "That file does not look like a real image. Please upload an actual JPG, PNG, or WebP file."
      };
    }
    const cleanBlob = new Blob([file], { type: realType });
    return resizeCoverImage(cleanBlob, realType).then(function (finalBlob) {
      return {
        ok: true,
        blob: finalBlob,
        mimeType: finalBlob.type || realType,
        size: finalBlob.size,
        fileName: file.name
      };
    });
  }).catch(function (err) {
    return { ok: false, message: err && err.message ? err.message : "Could not read that image file." };
  });
}

function validatePdfFile(file) {
  if (!file) {
    return Promise.resolve({ ok: false, message: "Please select a PDF book file." });
  }
  const lowerName = String(file.name || "").toLowerCase();
  if (!lowerName.endsWith(".pdf")) {
    return Promise.resolve({
      ok: false,
      message: "Invalid book file type. Please upload a PDF (.pdf) file only."
    });
  }
  if (file.type && file.type !== "application/pdf") {
    return Promise.resolve({
      ok: false,
      message: "Invalid book file type. Please upload a real PDF file."
    });
  }
  if (file.size === 0) {
    return Promise.resolve({ ok: false, message: "That PDF file is empty. Please choose another PDF." });
  }
  if (file.size > MAX_PDF_BYTES) {
    return Promise.resolve({
      ok: false,
      message: "PDF file is too large (" + formatFileSize(file.size) + "). Please keep book PDFs under 10 MB for free hosting preview."
    });
  }

  return readHeaderBytes(file, 5).then(function (bytes) {
    if (!isPdfHeader(bytes)) {
      return {
        ok: false,
        message: "That file is not a real PDF (missing PDF header). Please upload an actual PDF ebook."
      };
    }
    return {
      ok: true,
      blob: new Blob([file], { type: "application/pdf" }),
      size: file.size,
      fileName: file.name
    };
  }).catch(function () {
    return { ok: false, message: "Could not read that PDF file. Please try another file." };
  });
}

/* ---------- Hydrate Uploaded Covers Across Pages ---------- */

function hydrateUploadedCovers(rootEl) {
  const scope = rootEl || document;
  const imgs = scope.querySelectorAll("img[data-cover-book-id]");
  imgs.forEach(function (img) {
    const bookId = img.getAttribute("data-cover-book-id");
    if (!bookId) return;
    if (__activeObjectUrls["cover:" + bookId]) {
      img.src = __activeObjectUrls["cover:" + bookId];
      return;
    }
    getUploadedBookCover(bookId).then(function (blob) {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      __activeObjectUrls["cover:" + bookId] = url;
      document.querySelectorAll('img[data-cover-book-id="' + bookId.replace(/"/g, "") + '"]').forEach(function (target) {
        target.src = url;
      });
    }).catch(function (err) {
      console.warn("Could not load uploaded cover for", bookId, err);
    });
  });
}
