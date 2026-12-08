const DATA_URL = "data/products.json";

const catalogStatus = document.querySelector("#catalog-status");
const produkGrid = document.querySelector("#produk-dinamis");
const produkRingkasan = document.querySelector("#produk-ringkasan");
const produkUnggulan = document.querySelector("#produk-unggulan");
const tombolFilter = document.querySelectorAll("[data-filter]");

let products = [];
let activeCategory = "Semua";
let isLoaded = false;

/* ---------- Helper ---------- */

function formatRupiah(nilai) {
  const angka = Number.isFinite(Number(nilai)) ? Number(nilai) : 0;

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka);
}

function statusStok(stok) {
  if (stok <= 0) {
    return { label: "Habis", badgeClass: "text-bg-danger" };
  }

  if (stok <= 5) {
    return { label: "Stok terbatas", badgeClass: "text-bg-warning" };
  }

  return { label: "Tersedia", badgeClass: "text-bg-success" };
}

function hasDiscount(product) {
  return Number.isFinite(product.discountPrice) && product.discountPrice < product.price;
}

function discountPercent(product) {
  return Math.round((1 - product.discountPrice / product.price) * 100);
}

function describeError(error) {
  if (error instanceof SyntaxError) {
    return "Isi berkas JSON tidak valid.";
  }

  if (error instanceof TypeError) {
    return "Jaringan gagal atau halaman dibuka lewat file://. Jalankan lewat Live Server.";
  }

  return error.message;
}

function setStatus(state, message) {
  catalogStatus.className = "catalog-status";

  if (state) {
    catalogStatus.classList.add(state);
  }

  catalogStatus.textContent = message;
}

/* ---------- Validasi data JSON ---------- */

function isValidProduct(product) {
  if (product === null || typeof product !== "object") return false;

  const textOk = (value) => typeof value === "string" && value.trim() !== "";

  if (!textOk(product.id) || !textOk(product.name) || !textOk(product.category)) return false;
  if (!Number.isFinite(product.price) || product.price < 0) return false;
  if (!Number.isInteger(product.stock) || product.stock < 0) return false;

  if (product.featured !== undefined && typeof product.featured !== "boolean") return false;
  if (product.description !== undefined && typeof product.description !== "string") return false;

  if (product.discountPrice !== undefined) {
    const ok = Number.isFinite(product.discountPrice)
      && product.discountPrice >= 0
      && product.discountPrice < product.price;
    if (!ok) return false;
  }

  return true;
}

function sanitizeProducts(data) {
  const seen = new Set();
  const valid = [];

  data.forEach((item, index) => {
    if (!isValidProduct(item)) {
      console.warn(`Data produk ke-${index + 1} dilewati: field tidak valid.`, item);
      return;
    }

    if (seen.has(item.id)) {
      console.warn(`Data produk ke-${index + 1} dilewati: id "${item.id}" duplikat.`);
      return;
    }

    seen.add(item.id);
    valid.push(item);
  });

  return valid;
}

/* ---------- Render ---------- */

function createPriceElement(product) {
  const price = document.createElement("p");
  price.classList.add("price");

  if (!hasDiscount(product)) {
    price.textContent = formatRupiah(product.price);
    return price;
  }

  const normalLabel = document.createElement("span");
  normalLabel.classList.add("visually-hidden");
  normalLabel.textContent = "Harga normal ";

  const normal = document.createElement("del");
  normal.classList.add("text-body-secondary", "me-2");
  normal.textContent = formatRupiah(product.price);

  const discountLabel = document.createElement("span");
  discountLabel.classList.add("visually-hidden");
  discountLabel.textContent = "Harga diskon ";

  const discount = document.createElement("span");
  discount.textContent = formatRupiah(product.discountPrice);

  price.append(normalLabel, normal, discountLabel, discount);
  return price;
}

// Wrapper article = kolom grid Bootstrap; di dalamnya card.
function createProductCard(product) {
  const column = document.createElement("article");
  column.classList.add("col-md-6", "col-lg-4");
  column.dataset.id = product.id;

  const card = document.createElement("div");
  card.classList.add("card", "product-card", "h-100", "shadow-sm");

  const body = document.createElement("div");
  body.classList.add("card-body", "d-flex", "flex-column", "gap-2");

  const badges = document.createElement("div");
  badges.classList.add("d-flex", "flex-wrap", "gap-2");

  const category = document.createElement("span");
  category.classList.add("badge", "rounded-pill", "text-bg-light", "border");
  category.textContent = product.category;

  const status = statusStok(product.stock);
  const stock = document.createElement("span");
  stock.classList.add("badge", "rounded-pill", status.badgeClass);
  stock.textContent = status.label;

  badges.append(category, stock);

  if (hasDiscount(product)) {
    const promo = document.createElement("span");
    promo.classList.add("badge", "rounded-pill", "text-bg-dark");
    promo.textContent = `Diskon ${discountPercent(product)}%`;
    badges.append(promo);
  }

  if (product.featured) {
    card.classList.add("favorite");
    const featured = document.createElement("span");
    featured.classList.add("badge", "rounded-pill", "text-bg-warning");
    featured.textContent = "Unggulan";
    badges.append(featured);
  }

  const title = document.createElement("h3");
  title.classList.add("h5", "card-title", "mb-0");
  title.textContent = product.name;

  const description = document.createElement("p");
  description.classList.add("card-text", "mb-0");
  description.textContent = product.description ?? "";

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.textContent = "Sembunyikan";
  removeButton.classList.add("btn", "btn-outline-secondary", "btn-sm", "align-self-start", "mt-auto");

  removeButton.addEventListener("click", () => {
    column.remove();
    produkRingkasan.textContent = "Satu kartu disembunyikan dari tampilan sementara.";
  });

  body.append(badges, title, description, createPriceElement(product), removeButton);
  card.append(body);
  column.append(card);

  return column;
}

// Dibungkus col-12 agar lebar penuh di dalam .row
function createEmptyState(category) {
  const column = document.createElement("div");
  column.classList.add("col-12");

  const empty = document.createElement("p");
  empty.classList.add("empty-state");
  empty.textContent = `Belum ada produk pada kategori ${category}.`;

  column.append(empty);
  return column;
}

function renderFeatured(items) {
  const unggulan = items.filter((product) => product.featured);

  produkUnggulan.textContent = unggulan.length > 0
    ? `Produk unggulan: ${unggulan.map((product) => product.name).join(", ")}.`
    : "Belum ada produk unggulan.";
}

function renderProducts(items) {
  produkGrid.replaceChildren();

  if (items.length === 0) {
    produkGrid.append(createEmptyState(activeCategory));
    produkRingkasan.textContent = "0 produk ditemukan.";
    setStatus(
      "empty",
      activeCategory === "Semua"
        ? "Request berhasil, tetapi data kosong."
        : `Tidak ada produk pada kategori ${activeCategory}.`
    );
    return;
  }

  items.forEach((product) => {
    produkGrid.append(createProductCard(product));
  });

  produkRingkasan.textContent = `${items.length} produk ditampilkan.`;
}

/* ---------- Fetch ---------- */

async function loadProducts() {
  try {
    isLoaded = false;
    setStatus("loading", "Memuat data produk...");

    const response = await fetch(DATA_URL);

    if (!response.ok) {
      throw new Error(`HTTP status ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Format JSON harus berupa array.");
    }

    products = sanitizeProducts(data);
    const dilewati = data.length - products.length;
    isLoaded = true;

    renderFeatured(products);
    renderProducts(products);

    if (products.length > 0) {
      setStatus(
        "success",
        dilewati > 0
          ? `${products.length} produk berhasil dimuat, ${dilewati} data tidak valid dilewati.`
          : `${products.length} produk berhasil dimuat.`
      );
    } else if (dilewati > 0) {
      setStatus("empty", `Semua ${dilewati} data produk tidak valid, tidak ada yang ditampilkan.`);
    }
  } catch (error) {
    products = [];
    produkGrid.replaceChildren();
    produkRingkasan.textContent = "Produk tidak dapat ditampilkan.";
    produkUnggulan.textContent = "Produk unggulan tidak tersedia.";
    setStatus("error", `Gagal memuat produk: ${describeError(error)}`);
    console.warn("loadProducts gagal:", error);
  }
}

function applyFilter(category) {
  if (!isLoaded) return;

  activeCategory = category;

  const filtered = category === "Semua"
    ? products
    : products.filter((product) => product.category === category);

  renderProducts(filtered);

  if (filtered.length > 0) {
    setStatus("success", `Filter ${category}: ${filtered.length} produk ditampilkan.`);
  }
}

if (!catalogStatus || !produkGrid || !produkRingkasan || !produkUnggulan) {
  console.warn("Target DOM katalog tidak ditemukan. Cek id pada produk.html.");
} else {
  tombolFilter.forEach((button) => {
    button.addEventListener("click", (event) => {
      tombolFilter.forEach((item) => {
        item.classList.remove("is-active");
        item.setAttribute("aria-pressed", "false");
      });

      event.currentTarget.classList.add("is-active");
      event.currentTarget.setAttribute("aria-pressed", "true");
      applyFilter(event.currentTarget.dataset.filter ?? "Semua");
    });
  });

  loadProducts();
}