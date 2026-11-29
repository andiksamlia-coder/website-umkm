const DATA_URL = "data/products.json";

const catalogStatus = document.querySelector("#catalog-status");
const produkGrid = document.querySelector("#produk-dinamis");
const produkRingkasan = document.querySelector("#produk-ringkasan");
const produkUnggulan = document.querySelector("#produk-unggulan");
const tombolFilter = document.querySelectorAll("[data-filter]");

let products = [];
let activeCategory = "Semua";
let isLoaded = false;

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
    return { label: "Habis", className: "empty" };
  }

  if (stok <= 5) {
    return { label: "Stok terbatas", className: "warning" };
  }

  return { label: "Tersedia", className: "" };
}

function setStatus(state, message) {
  catalogStatus.className = "catalog-status";

  if (state) {
    catalogStatus.classList.add(state);
  }

  catalogStatus.textContent = message;
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.classList.add("product-card");
  card.dataset.id = product.id;

  const title = document.createElement("h3");
  title.textContent = product.name;

  const category = document.createElement("p");
  category.classList.add("category-note");
  category.textContent = product.category;

  const price = document.createElement("p");
  price.classList.add("price");
  price.textContent = formatRupiah(product.price);

  const description = document.createElement("p");
  description.textContent = product.description;

  const stock = document.createElement("span");
  const status = statusStok(product.stock);
  stock.classList.add("stock-badge");
  if (status.className) {
    stock.classList.add(status.className);
  }
  stock.textContent = status.label;

  card.append(title, category, price, description, stock);

  if (product.featured) {
    card.classList.add("favorite");
    const badge = document.createElement("span");
    badge.classList.add("product-badge");
    badge.textContent = "Unggulan";
    card.append(badge);
  }

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.textContent = "Sembunyikan";
  removeButton.classList.add("ghost-button");

  removeButton.addEventListener("click", () => {
    card.remove();
    produkRingkasan.textContent = "Satu kartu disembunyikan dari tampilan sementara.";
  });

  card.append(removeButton);

  return card;
}

function createEmptyState(category) {
  const empty = document.createElement("p");
  empty.classList.add("empty-state");
  empty.textContent = `Belum ada produk pada kategori ${category}.`;
  return empty;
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

    products = data;
    isLoaded = true;

    renderFeatured(products);
    renderProducts(products);

    if (products.length > 0) {
      setStatus("success", `${products.length} produk berhasil dimuat.`);
    }
  } catch (error) {
    products = [];
    produkGrid.replaceChildren();
    produkRingkasan.textContent = "Produk tidak dapat ditampilkan.";
    produkUnggulan.textContent = "Produk unggulan tidak tersedia.";
    setStatus("error", `Gagal memuat produk: ${error.message}`);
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
      tombolFilter.forEach((item) => item.classList.remove("is-active"));
      event.currentTarget.classList.add("is-active");
      applyFilter(event.currentTarget.dataset.filter ?? "Semua");
    });
  });

  loadProducts();
}