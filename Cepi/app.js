"use strict";

const TELEFONO_TIENDA = "5493757679649";
// Poné false para ocultar el banner superior de vista previa.
const MOSTRAR_BANNER = false;
// Pegá aquí la URL de Google Sheets publicado como CSV (Archivo > Compartir > Publicar en la web > CSV).
// Si queda vacío (""), se usa el catálogo local de respaldo.
const GOOGLE_SHEETS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT-ZUCZ6z9teRE0Y_wFw0meFN3vbZxbRFRonU1k3A5B9dKea4EzIReknBOFb_bDzodg-80d2fR7Zjck/pub?gid=1391113130&single=true&output=csv";
const SHEETS_TIMEOUT_MS = 8000;

const STORAGE_KEY = "wanda-essence-pedido-v2";
const CART_KEY_SEPARATOR = "::";
const ALLOWED_VARIANT_IDS = new Set(["original", "decant-10ml", "decant-20ml"]);
const VALID_CATEGORIES = [
  "Femeninos",
  "Masculinos",
  "Unisex",
  "Infantiles",
  "Cuidado personal",
  "Aromatizantes de ambiente"
];

const FALLBACK_PERFUMES = [
  {
    id: "mayar-natural-intense",
    name: "Mayar Natural Intense",
    brand: "Lattafa",
    category: "Femeninos",
    notes: "Agua de coco, melón, higo, jazmín y vainilla",
    occasion: "Fresco / Verano",
    number: "01",
    variants: [
      { id: "original", label: "Original", shortLabel: "Original", price: 44000, available: true },
      { id: "decant-10ml", label: "Decant 10 ml", shortLabel: "10 ml", price: null, available: false },
      { id: "decant-20ml", label: "Decant 20 ml", shortLabel: "20 ml", price: null, available: false }
    ]
  },
  {
    id: "sevilla",
    name: "Sevilla",
    brand: "Al Wataniah",
    category: "Femeninos",
    notes: "Manzana, piña, cereza, frambuesa y vainilla",
    occasion: "Dulce / Diario",
    number: "02",
    variants: [
      { id: "original", label: "Original", shortLabel: "Original", price: 44000, available: true },
      { id: "decant-10ml", label: "Decant 10 ml", shortLabel: "10 ml", price: null, available: false },
      { id: "decant-20ml", label: "Decant 20 ml", shortLabel: "20 ml", price: null, available: false }
    ]
  },
  {
    id: "amber-oud-gold-edition",
    name: "Amber Oud Gold Edition",
    brand: "Al Haramain",
    category: "Unisex",
    notes: "Melón, piña, ámbar, vainilla y almizcle",
    occasion: "Lujo / Alta duración",
    number: "03",
    variants: [
      { id: "original", label: "Original", shortLabel: "Original", price: 105000, available: true },
      { id: "decant-10ml", label: "Decant 10 ml", shortLabel: "10 ml", price: null, available: false },
      { id: "decant-20ml", label: "Decant 20 ml", shortLabel: "20 ml", price: null, available: false }
    ]
  },
  {
    id: "odyssey-bahamas",
    name: "Odyssey Bahamas",
    brand: "Armaf",
    category: "Masculinos",
    notes: "Melón, manzana verde, notas marinas y cedro",
    occasion: "Tropical / Fresco",
    number: "04",
    variants: [
      { id: "original", label: "Original", shortLabel: "Original", price: 48000, available: true },
      { id: "decant-10ml", label: "Decant 10 ml", shortLabel: "10 ml", price: null, available: false },
      { id: "decant-20ml", label: "Decant 20 ml", shortLabel: "20 ml", price: null, available: false }
    ]
  },
  {
    id: "badee-al-oud-oud-for-glory",
    name: "Bade'e Al Oud Oud for Glory",
    brand: "Lattafa",
    category: "Masculinos",
    notes: "Oud, azafrán, nuez moscada, pachulí y almizcle",
    occasion: "Noche / Intenso",
    number: "05",
    variants: [
      { id: "original", label: "Original", shortLabel: "Original", price: 46000, available: true },
      { id: "decant-10ml", label: "Decant 10 ml", shortLabel: "10 ml", price: null, available: false },
      { id: "decant-20ml", label: "Decant 20 ml", shortLabel: "20 ml", price: null, available: false }
    ]
  },
  {
    id: "imperial-blue",
    name: "Imperial Blue",
    brand: "Riiffs",
    category: "Masculinos",
    notes: "Cítricos frescos, notas amaderadas y especias",
    occasion: "Elegante / Todo el día",
    number: "06",
    variants: [
      { id: "original", label: "Original", shortLabel: "Original", price: 58000, available: true },
      { id: "decant-10ml", label: "Decant 10 ml", shortLabel: "10 ml", price: null, available: false },
      { id: "decant-20ml", label: "Decant 20 ml", shortLabel: "20 ml", price: null, available: false }
    ]
  }
];

const state = {
  products: FALLBACK_PERFUMES,
  isLoading: false,
  catalogNotice: "",
  query: "",
  category: "Todos",
  selectedVariants: new Map(),
  cart: new Map(),
  cartOpen: false,
  modalProductId: null,
  modalZoom: false,
  customerName: "",
  delivery: "Retiro",
  toastTimer: null
};

const elements = {};

function normalizeText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function isValidPrice(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isVariantAvailable(variant) {
  return Boolean(variant && variant.available && isValidPrice(variant.price));
}

function getCartKey(productId, variantId) {
  return `${productId}${CART_KEY_SEPARATOR}${variantId}`;
}

function parseCartKey(key) {
  if (typeof key !== "string") return null;
  const separatorIndex = key.indexOf(CART_KEY_SEPARATOR);
  if (separatorIndex <= 0) return null;
  return {
    productId: key.slice(0, separatorIndex),
    variantId: key.slice(separatorIndex + CART_KEY_SEPARATOR.length)
  };
}

function getProductVariant(product, variantId) {
  if (!product || !Array.isArray(product.variants)) return null;
  return product.variants.find((variant) => variant.id === variantId) || null;
}

function getSelectedVariant(product) {
  if (!product || !Array.isArray(product.variants) || !product.variants.length) return null;
  const savedId = state.selectedVariants.get(product.id);
  const selected = savedId ? getProductVariant(product, savedId) : null;
  if (selected) return selected;
  return product.variants.find(isVariantAvailable) || product.variants[0];
}

function formatPrice(value) {
  return `$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(value)}`;
}

function sanitizeImageUrl(url) {
  if (typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9_./-]+$/i.test(trimmed) && !trimmed.startsWith("//")) return trimmed;
  return "";
}

function parseCsv(text) {
  const cleanText = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        cell += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\r" && nextChar === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i += 1;
    } else if (char === "\n" || char === "\r") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function parseSheetBoolean(value, defaultValue = true) {
  const normalized = normalizeText(String(value ?? "").trim());
  if (!normalized) return defaultValue;
  if (["si", "true", "1", "yes", "activo", "disponible"].includes(normalized)) return true;
  if (["no", "false", "0", "inactivo", "agotado"].includes(normalized)) return false;
  return defaultValue;
}

function parseSheetPrice(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d.,-]/g, "").replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
}

function slugify(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeCategory(value) {
  const raw = String(value || "").trim();
  if (!raw) return "Unisex";
  const normalized = normalizeText(raw).replace(/\s+/g, " ");
  const map = {
    "femenino": "Femeninos",
    "femeninos": "Femeninos",
    "masculino": "Masculinos",
    "masculinos": "Masculinos",
    "unisex": "Unisex",
    "infantil": "Infantiles",
    "infantiles": "Infantiles",
    "cuidado personal": "Cuidado personal",
    "aromatizante de ambiente": "Aromatizantes de ambiente",
    "aromatizantes de ambiente": "Aromatizantes de ambiente",
    "aromatizante de ambientes": "Aromatizantes de ambiente",
    "aromatizantes de ambientes": "Aromatizantes de ambiente",
    "perfumes de ambientes": "Aromatizantes de ambiente"
  };
  return map[normalized] || raw;
}

function mapSheetRowsToProducts(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return [];
  const headers = rows[0].map((header) => normalizeText(String(header || "").trim()).replace(/\s+/g, "_"));
  const seenIds = new Set();
  const products = [];

  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row || row.every((cell) => !String(cell || "").trim())) continue;

    const record = {};
    headers.forEach((header, index) => {
      if (header) record[header] = String(row[index] ?? "").trim();
    });

    const active = parseSheetBoolean(record.activo ?? record.active, true);
    if (!active) continue;

    const name = record.nombre || record.name || "";
    const baseId = slugify(record.id || name);
    if (!baseId || !name) continue;
    let id = baseId;
    if (seenIds.has(id)) {
      if (record.id) continue;
      id = `${baseId}-${i}`;
    }
    seenIds.add(id);

    const originalPrice = parseSheetPrice(record.precio_original);
    const decant10Price = parseSheetPrice(record.precio_decant_10ml);
    const decant20Price = parseSheetPrice(record.precio_decant_20ml);

    const variants = [
      {
        id: "original",
        label: "Original",
        shortLabel: "Original",
        price: originalPrice,
        available: originalPrice !== null && parseSheetBoolean(record.disponible_original, true)
      },
      {
        id: "decant-10ml",
        label: "Decant 10 ml",
        shortLabel: "10 ml",
        price: decant10Price,
        available: decant10Price !== null && parseSheetBoolean(record.disponible_decant_10ml, true)
      },
      {
        id: "decant-20ml",
        label: "Decant 20 ml",
        shortLabel: "20 ml",
        price: decant20Price,
        available: decant20Price !== null && parseSheetBoolean(record.disponible_decant_20ml, true)
      }
    ];

    products.push({
      id,
      name,
      brand: record.marca || record.brand || "Wanda Essence",
      category: normalizeCategory(record.categoria || record.category),
      notes: record.descripcion || record.notas || record.notes || "",
      occasion: record.ocasion || record.occasion || "Esencia seleccionada",
      image: sanitizeImageUrl(record.imagen || record.image || ""),
      number: String(products.length + 1).padStart(2, "0"),
      variants
    });
  }

  return products;
}

async function loadCatalogFromSheet() {
  const demoMode = new URLSearchParams(window.location.search).get("demo");
  const configuredUrl = GOOGLE_SHEETS_CSV_URL.trim();

  // Mecanismo temporal de prueba local: ?demo=error simula un fallo de conexión solo si no hay URL de producción.
  if (!configuredUrl && demoMode === "error") {
    state.isLoading = true;
    state.catalogNotice = "";
    renderProducts();
    try {
      throw new Error("Simulación temporal de error de conexión (?demo=error)");
    } catch (error) {
      state.products = FALLBACK_PERFUMES;
      state.catalogNotice = "No pudimos actualizar desde Google Sheets. Mostramos el catálogo de respaldo.";
    } finally {
      state.isLoading = false;
    }
    return;
  }

  const isDemoCsv = demoMode === "csv";
  const url = configuredUrl || (isDemoCsv ? "wanda_essence_catalogo_demo.csv" : "");
  if (!url) {
    state.products = FALLBACK_PERFUMES;
    state.catalogNotice = "";
    return;
  }

  state.isLoading = true;
  state.catalogNotice = "";
  renderProducts();

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), SHEETS_TIMEOUT_MS);

  try {
    const response = await window.fetch(url, { cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    const csvText = await response.text();
    const rows = parseCsv(csvText);
    const parsedProducts = mapSheetRowsToProducts(rows);
    if (!parsedProducts.length) {
      const headers = Array.isArray(rows[0]) ? rows[0].join(" | ") : "sin encabezados";
      throw new Error(`La planilla no devolvió productos activos válidos (filas: ${rows.length}, encabezados: ${headers})`);
    }
    state.products = parsedProducts;
    state.catalogNotice = "";
  } catch (error) {
    console.warn("[Wanda Essence] Fallo al cargar Google Sheets CSV:", error?.name === "AbortError" ? `Timeout (${SHEETS_TIMEOUT_MS}ms)` : error?.message || error);
    state.products = FALLBACK_PERFUMES;
    state.catalogNotice = "No pudimos actualizar desde Google Sheets. Mostramos el catálogo de respaldo.";
  } finally {
    window.clearTimeout(timeoutId);
    state.isLoading = false;
  }
}

function getCartEntries() {
  return [...state.cart.entries()]
    .map(([key, quantity]) => {
      const parsed = parseCartKey(key);
      if (!parsed) return null;
      const product = state.products.find((perfume) => perfume.id === parsed.productId);
      const variant = getProductVariant(product, parsed.variantId);
      return { key, product, variant, quantity };
    })
    .filter((entry) => entry && entry.product && isVariantAvailable(entry.variant) && entry.quantity > 0);
}

function getCartCount() {
  return getCartEntries().reduce((total, entry) => total + entry.quantity, 0);
}

function getCartTotal() {
  return getCartEntries().reduce((total, entry) => total + entry.variant.price * entry.quantity, 0);
}

function getFilteredProducts() {
  const query = normalizeText(state.query.trim());
  return state.products.filter((product) => {
    const matchesCategory = state.category === "Todos" || product.category === state.category;
    const searchable = normalizeText([product.name, product.brand, product.notes, product.occasion, product.category].join(" "));
    return matchesCategory && (!query || searchable.includes(query));
  });
}

function saveCart() {
  try {
    const data = {
      version: 2,
      items: getCartEntries().map(({ key, quantity }) => [key, quantity]),
      name: state.customerName,
      delivery: state.delivery
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    // El navegador puede bloquear localStorage (modo privado, permisos): seguimos sin guardar.
  }
}

function loadCart() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return;
    const items = Array.isArray(data.items) ? data.items : [];
    items.forEach((item) => {
      if (!Array.isArray(item) || item.length < 2) return;
      const [key, rawQuantity] = item;
      const parsed = parseCartKey(key);
      if (!parsed) return;
      const product = state.products.find((perfume) => perfume.id === parsed.productId);
      const variant = getProductVariant(product, parsed.variantId);
      const quantity = Math.floor(Number(rawQuantity));
      if (product && isVariantAvailable(variant) && Number.isFinite(quantity) && quantity > 0) {
        state.cart.set(getCartKey(product.id, variant.id), Math.min(quantity, 99));
      }
    });
    if (typeof data.name === "string") state.customerName = data.name;
    if (data.delivery === "Retiro" || data.delivery === "Envío") state.delivery = data.delivery;
  } catch (error) {
    // Datos inválidos o almacenamiento bloqueado: arrancamos con el pedido vacío.
  }
}

function renderProductCard(product) {
  const escapedName = escapeHtml(product.name);
  const escapedBrand = escapeHtml(product.brand);
  const escapedNotes = escapeHtml(product.notes);
  const escapedOccasion = escapeHtml(product.occasion);
  // La vista general muestra solo el original; los decants se ven en la ficha.
  const selectedVariant = getProductVariant(product, "original");
  const available = isVariantAvailable(selectedVariant);
  const cartKey = selectedVariant ? getCartKey(product.id, selectedVariant.id) : "";
  const quantity = cartKey ? state.cart.get(cartKey) || 0 : 0;
  const addedClass = available && quantity ? " is-added" : "";
  const buttonLabel = !available
    ? "No disponible"
    : quantity
      ? `Agregado · ${quantity}`
      : "Agregar al pedido";
  const priceText = available ? formatPrice(selectedVariant.price) : "No disponible";
  const priceClass = available ? "price" : "price price--unavailable";
  const photo = product.image
    ? `<img class="product-card__photo" src="${escapeHtml(product.image)}" alt="${escapedName} de ${escapedBrand}" loading="lazy" onerror="this.remove()" />`
    : "";
  const artLabel = product.image
    ? `Foto de ${escapedName} de ${escapedBrand}`
    : `Placeholder elegante en tonos dorados y negros para ${escapedName}`;

  return `
    <article class="product-card">
      <div class="product-card__art" role="img" aria-label="${artLabel}" data-action="open-modal" data-product-id="${escapeHtml(product.id)}">
        <div class="product-art__backdrop"></div>
        ${photo}
        <span class="product-art__brand">Wanda Essence</span>
        <span class="product-art__number">${product.number}</span>
        <div class="product-art__bottle"><span class="product-art__shine"></span></div>
        <span class="product-art__caption">${escapedName}</span>
      </div>
      <div class="product-card__body">
        <div class="product-card__topline">
          <div>
            <p class="product-card__brand">${escapedBrand}</p>
            <h3 data-action="open-modal" data-product-id="${escapeHtml(product.id)}">${escapedName}</h3>
          </div>
          <span class="occasion-badge">${escapedOccasion}</span>
        </div>
        <span class="notes-label">Notas olfativas</span>
        <p class="product-card__notes">${escapedNotes}</p>
        <div class="product-card__footer">
          <div>
            <span class="price-label">${selectedVariant ? escapeHtml(selectedVariant.label) : "Precio"}</span>
            <strong class="${priceClass}">${priceText}</strong>
          </div>
          <button class="add-button${addedClass}" type="button" data-action="add" data-product-id="${escapeHtml(product.id)}" data-variant-id="${escapeHtml(selectedVariant?.id || "")}" ${available ? "" : "disabled"} aria-label="Agregar ${escapedName}${selectedVariant ? ` (${escapeHtml(selectedVariant.label)})` : ""} al pedido">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5.5 8.5h13l-.8 10.2a1.5 1.5 0 0 1-1.5 1.3H7.8a1.5 1.5 0 0 1-1.5-1.3L5.5 8.5Z"/><path d="M9 9V6.8a3 3 0 0 1 6 0V9"/></svg>
            <span>${buttonLabel}</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderCategoryFilters() {
  if (!elements.categoryFilters) return;
  const availableCategories = new Set(state.products.map((product) => product.category).filter(Boolean));
  const categories = ["Todos", ...VALID_CATEGORIES.filter((category) => availableCategories.has(category))];
  if (!categories.includes(state.category)) state.category = "Todos";
  elements.categoryFilters.innerHTML = categories
    .map((category) => {
      const isActive = state.category === category;
      return `<button class="filter-chip${isActive ? " is-active" : ""}" type="button" data-action="filter-category" data-category="${escapeHtml(category)}" aria-pressed="${String(isActive)}">${escapeHtml(category)}</button>`;
    })
    .join("");
}

function renderProducts() {
  if (state.isLoading) {
    elements.productsGrid.innerHTML = `<div class="catalog-status" role="status" aria-live="polite">Cargando esencias...</div>`;
    elements.emptyState.hidden = true;
    elements.catalogCount.textContent = "Actualizando catálogo...";
    return;
  }

  const products = getFilteredProducts();
  const noticeHtml = state.catalogNotice
    ? `<div class="catalog-notice" role="status">${escapeHtml(state.catalogNotice)}</div>`
    : "";
  elements.productsGrid.innerHTML = noticeHtml + products.map(renderProductCard).join("");
  elements.emptyState.hidden = products.length > 0;
  const total = state.products.length;
  elements.catalogCount.textContent = state.query || state.category !== "Todos"
    ? `${products.length} de ${total} esencias visibles`
    : `${total} esencias seleccionadas`;
}

function renderCart() {
  const entries = getCartEntries();
  const count = getCartCount();
  const total = getCartTotal();
  const hasItems = entries.length > 0;

  elements.cartCount.textContent = count;
  elements.cartTotal.textContent = formatPrice(total);
  elements.cartPanelTotal.textContent = formatPrice(total);
  elements.cartEmpty.hidden = hasItems;
  elements.cartItems.hidden = !hasItems;
  elements.cartItems.innerHTML = entries.map(({ key, product, variant, quantity }) => `
    <div class="cart-line">
      <div class="cart-line__swatch" aria-hidden="true">${product.number}</div>
      <div class="cart-line__content">
        <strong title="${escapeHtml(product.name)} – ${escapeHtml(variant.label)}">${escapeHtml(product.name)}</strong>
        <small>${escapeHtml(variant.label)} · ${escapeHtml(product.brand)} · ${formatPrice(variant.price)}</small>
        <span class="qty-control" aria-label="Cantidad de ${escapeHtml(product.name)} (${escapeHtml(variant.label)})">
          <button type="button" data-action="quantity" data-cart-key="${escapeHtml(key)}" data-delta="-1" aria-label="Quitar una unidad">−</button>
          <span>${quantity}</span>
          <button type="button" data-action="quantity" data-cart-key="${escapeHtml(key)}" data-delta="1" aria-label="Agregar una unidad">+</button>
        </span>
      </div>
      <span class="cart-line__price">${formatPrice(variant.price * quantity)}</span>
    </div>
  `).join("");
  updateCheckoutState();
}

function updateCheckoutState() {
  const hasItems = getCartEntries().length > 0;
  const hasName = state.customerName.trim().length > 0;
  elements.whatsappButton.disabled = !hasItems || !hasName;
  elements.cartCheckout.hidden = !hasItems;
  elements.clearCartButton.hidden = !hasItems;
}

function getCartFocusableElements() {
  if (!elements.cartPanel) return [];
  const selector = 'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
  return [...elements.cartPanel.querySelectorAll(selector)].filter(
    (el) => !el.closest("[hidden]") && el.offsetParent !== null
  );
}

function setCartOpen(isOpen) {
  state.cartOpen = isOpen;
  elements.cartDrawer.classList.toggle("is-open", isOpen);
  elements.cartDrawer.setAttribute("aria-hidden", String(!isOpen));
  elements.cartToggle.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("cart-is-open", isOpen);
  if (isOpen) {
    const focusables = getCartFocusableElements();
    (focusables[0] || elements.cartPanel.querySelector(".icon-button"))?.focus();
  } else {
    elements.cartToggle.focus();
  }
}

function selectVariant(productId, variantId) {
  const product = state.products.find((item) => item.id === productId);
  const variant = getProductVariant(product, variantId);
  if (!product || !variant) return;
  state.selectedVariants.set(productId, variantId);
  renderProducts();
}

function addToCart(productId, variantId) {
  const product = state.products.find((item) => item.id === productId);
  const variant = getProductVariant(product, variantId) || getSelectedVariant(product);
  if (!product || !isVariantAvailable(variant)) {
    showToast("Esta presentación no está disponible");
    return;
  }
  const key = getCartKey(product.id, variant.id);
  const nextQuantity = Math.min((state.cart.get(key) || 0) + 1, 99);
  state.cart.set(key, nextQuantity);
  saveCart();
  renderProducts();
  renderCart();
  showToast(`${product.name} (${variant.label}) se agregó a tu pedido`);
}

function changeQuantity(cartKey, delta) {
  if (!cartKey) return;
  const nextQuantity = (state.cart.get(cartKey) || 0) + delta;
  if (nextQuantity <= 0) state.cart.delete(cartKey);
  else state.cart.set(cartKey, Math.min(nextQuantity, 99));
  saveCart();
  renderProducts();
  renderCart();
}

function clearCart() {
  if (!getCartEntries().length) return;
  if (!window.confirm("¿Vaciar el pedido? Se quitarán todos los perfumes seleccionados.")) return;
  state.cart.clear();
  saveCart();
  renderProducts();
  renderCart();
  showToast("Pedido vaciado");
}

function showToast(message) {
  window.clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  state.toastTimer = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 2600);
}

function createWhatsAppMessage() {
  const lines = getCartEntries().map(
    ({ product, variant, quantity }, index) =>
      `${index + 1}. ${quantity} x ${product.name} (${variant.label}) — ${formatPrice(variant.price)} c/u — Subtotal: ${formatPrice(variant.price * quantity)}`
  );
  const closingQuestion = state.delivery === "Retiro"
    ? "¿Me confirman disponibilidad?"
    : "¿Me confirman disponibilidad y costo de envío?";
  return [
    `Hola Wanda Essence, soy ${state.customerName.trim()}`,
    "",
    ...lines,
    "",
    `Total estimado: ${formatPrice(getCartTotal())}`,
    `Modalidad: ${state.delivery}`,
    "",
    closingQuestion
  ].join("\n");
}

function sendWhatsAppOrder() {
  if (!getCartEntries().length) return;
  if (!state.customerName.trim()) {
    elements.customerName.focus();
    showToast("Escribí tu nombre para enviar el pedido");
    return;
  }
  const url = `https://wa.me/${TELEFONO_TIENDA}?text=${encodeURIComponent(createWhatsAppMessage())}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

function clearSearch() {
  state.query = "";
  elements.search.value = "";
  renderProducts();
  elements.search.focus();
}

function handleActionClick(event) {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const action = target.dataset.action;
  if (action === "filter-category") {
    state.category = target.dataset.category || "Todos";
    renderCategoryFilters();
    renderProducts();
  }
  if (action === "select-variant") selectVariant(target.dataset.productId, target.dataset.variantId);
  if (action === "add") addToCart(target.dataset.productId, target.dataset.variantId);
  if (action === "quantity") changeQuantity(target.dataset.cartKey, Number(target.dataset.delta));
  if (action === "close-cart") setCartOpen(false);
  if (action === "clear-cart") clearCart();
  if (action === "clear-search") clearSearch();
}

function openProductModal(productId) {
  if (!elements.productModal) return;
  state.modalProductId = productId;
  state.modalZoom = false;
  state.selectedVariants.delete(productId);
  renderProductModal();
  elements.productModal.hidden = false;
  document.body.style.overflow = "hidden";
}

function closeProductModal() {
  if (!elements.productModal || elements.productModal.hidden) return;
  state.modalProductId = null;
  state.modalZoom = false;
  elements.productModal.hidden = true;
  elements.productModal.innerHTML = "";
  document.body.style.overflow = "";
}

function renderProductModal() {
  if (!elements.productModal || !state.modalProductId) return;
  const product = state.products.find((item) => item.id === state.modalProductId);
  if (!product) {
    closeProductModal();
    return;
  }

  const selectedVariant = getSelectedVariant(product);
  const available = isVariantAvailable(selectedVariant);
  const priceText = available ? formatPrice(selectedVariant.price) : "No disponible";
  const variantButtons = product.variants
    .filter((variant) => ALLOWED_VARIANT_IDS.has(variant.id))
    .map((variant) => {
      const inStock = isVariantAvailable(variant);
      const isSelected = inStock && selectedVariant && variant.id === selectedVariant.id;
      const stateClass = isSelected ? " is-active" : inStock ? "" : " is-unavailable";
      const detail = inStock ? formatPrice(variant.price) : "No disponible";
      return `<button class="variant-chip${stateClass}" type="button" data-action="select-variant" data-product-id="${escapeHtml(product.id)}" data-variant-id="${escapeHtml(variant.id)}" aria-pressed="${String(Boolean(isSelected))}" ${inStock ? "" : "disabled"}>${escapeHtml(variant.shortLabel || variant.label)} · ${detail}</button>`;
    })
    .join("");

  const mediaHtml = product.image
    ? `<div class="product-modal__media${state.modalZoom ? " is-zoomed" : ""}" data-action="toggle-zoom" title="Tocá para ampliar"><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)} de ${escapeHtml(product.brand)}" onerror="this.parentElement.remove()" /></div>`
    : "";
  const categoryHtml = product.category ? `<span class="product-modal__tag">${escapeHtml(product.category)}</span>` : "";
  const notesHtml = product.notes ? `<p class="product-modal__notes">${escapeHtml(product.notes)}</p>` : "";

  const cartCount = getCartCount();
  const viewCartHtml = cartCount > 0
    ? `<button class="secondary-button" type="button" data-action="view-cart">Ver carrito (${cartCount})</button>`
    : "";

  const prevDialog = elements.productModal.querySelector(".product-modal__dialog");
  const prevScrollTop = prevDialog ? prevDialog.scrollTop : 0;

  elements.productModal.innerHTML = `
    <div class="product-modal__dialog">
      <button class="product-modal__close" type="button" data-action="close-modal" aria-label="Cerrar ficha">&times;</button>
      <div class="product-modal__content">
        ${mediaHtml}
        <div class="product-modal__info">
          <p class="product-card__brand">${escapeHtml(product.brand)}</p>
          <h2 id="product-modal-title" class="product-modal__title">${escapeHtml(product.name)}</h2>
          ${categoryHtml ? `<div class="product-modal__meta">${categoryHtml}</div>` : ""}
          ${notesHtml}
        </div>
      </div>
      <div class="product-modal__footer">
        ${variantButtons ? `<div class="variant-selector">${variantButtons}</div>` : ""}
        <div>
          <span class="price-label">${selectedVariant ? escapeHtml(selectedVariant.label) : "Precio"}</span>
          <strong class="price${available ? "" : " price--unavailable"}">${priceText}</strong>
        </div>
        <button class="add-button" type="button" data-action="add" data-product-id="${escapeHtml(product.id)}" data-variant-id="${escapeHtml(selectedVariant?.id || "")}" ${available ? "" : "disabled"}>Agregar</button>
        ${viewCartHtml}
      </div>
    </div>
  `;

  const nextDialog = elements.productModal.querySelector(".product-modal__dialog");
  if (nextDialog && prevScrollTop > 0) nextDialog.scrollTop = prevScrollTop;
}

function init() {
  elements.productsGrid = document.querySelector("#products-grid");
  elements.emptyState = document.querySelector("#empty-state");
  elements.catalogCount = document.querySelector("#catalog-count");
  elements.categoryFilters = document.querySelector("#category-filters");
  elements.search = document.querySelector("#product-search");
  elements.cartToggle = document.querySelector("#cart-toggle");
  elements.cartDrawer = document.querySelector("#cart-drawer");
  elements.cartPanel = document.querySelector(".cart-panel");
  elements.cartItems = document.querySelector("#cart-items");
  elements.cartEmpty = document.querySelector("#cart-empty");
  elements.cartCount = document.querySelector("#cart-count");
  elements.cartTotal = document.querySelector("#cart-total");
  elements.cartPanelTotal = document.querySelector("#cart-panel-total");
  elements.whatsappButton = document.querySelector("#whatsapp-button");
  elements.cartCheckout = document.querySelector("#cart-checkout");
  elements.customerName = document.querySelector("#customer-name");
  elements.deliveryInputs = document.querySelectorAll('input[name="delivery"]');
  elements.clearCartButton = document.querySelector("#clear-cart");
  elements.productModal = document.querySelector("#product-modal");
  elements.toast = document.querySelector("#toast");

  if (!MOSTRAR_BANNER) document.querySelector(".top-banner")?.remove();

  const heroVideo = document.querySelector(".hero-video__media");
  if (heroVideo) {
    const hideBrokenVideo = () => heroVideo.closest(".hero-video")?.setAttribute("hidden", "");
    heroVideo.addEventListener("error", hideBrokenVideo);
    if (heroVideo.error) hideBrokenVideo();
    if (typeof heroVideo.play === "function") {
      const playback = heroVideo.play();
      if (playback && typeof playback.catch === "function") playback.catch(() => { });
    }
  }

  loadCart();
  elements.customerName.value = state.customerName;
  elements.deliveryInputs.forEach((input) => {
    input.checked = input.value === state.delivery;
  });

  elements.customerName.addEventListener("input", (event) => {
    state.customerName = event.target.value;
    saveCart();
    updateCheckoutState();
  });

  elements.deliveryInputs.forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state.delivery = input.value;
      saveCart();
    });
  });

  elements.search.addEventListener("input", (event) => {
    state.query = event.target.value;
    renderProducts();
  });

  elements.productModal?.addEventListener("click", (event) => {
    if (event.target === elements.productModal) {
      closeProductModal();
      return;
    }
    const actionEl = event.target.closest("[data-action]");
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    if (action === "close-modal") closeProductModal();
    else if (action === "toggle-zoom") {
      state.modalZoom = !state.modalZoom;
      renderProductModal();
    } else if (action === "select-variant" || action === "add") {
      setTimeout(renderProductModal, 0);
    } else if (action === "view-cart") {
      closeProductModal();
      setCartOpen(true);
    }
  });

  elements.productsGrid.addEventListener("click", (event) => {
    const openEl = event.target.closest('[data-action="open-modal"]');
    if (openEl && !event.target.closest("button")) {
      openProductModal(openEl.dataset.productId);
    }
  });

  document.addEventListener("click", handleActionClick);
  elements.cartToggle.addEventListener("click", () => setCartOpen(!state.cartOpen));
  elements.whatsappButton.addEventListener("click", sendWhatsAppOrder);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.cartOpen) {
      setCartOpen(false);
      return;
    }
    if (event.key === "Tab" && state.cartOpen) {
      const focusables = getCartFocusableElements();
      if (!focusables.length) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    if (event.key === "Escape") {
      if (elements.productModal && !elements.productModal.hidden) closeProductModal();
      else setCartOpen(false);
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      elements.search.focus();
    }
  });

  renderCategoryFilters();
  renderProducts();
  renderCart();

  loadCatalogFromSheet().then(() => {
    loadCart();
    renderCategoryFilters();
    renderProducts();
    renderCart();
  });
}

document.addEventListener("DOMContentLoaded", init);
