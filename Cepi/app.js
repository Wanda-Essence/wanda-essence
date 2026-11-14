"use strict";

const TELEFONO_TIENDA = "5493757679649";
// Poné false para ocultar el banner superior de vista previa.
const MOSTRAR_BANNER = true;

const STORAGE_KEY = "wanda-essence-pedido-v1";

const PERFUMES = [
  {
    id: "mayar-natural-intense",
    name: "Mayar Natural Intense",
    brand: "Lattafa",
    category: "Femeninos",
    price: 44000,
    notes: "Agua de coco, melón, higo, jazmín y vainilla",
    occasion: "Fresco / Verano",
    number: "01"
  },
  {
    id: "sevilla",
    name: "Sevilla",
    brand: "Al Wataniah",
    category: "Femeninos",
    price: 44000,
    notes: "Manzana, piña, cereza, frambuesa y vainilla",
    occasion: "Dulce / Diario",
    number: "02"
  },
  {
    id: "amber-oud-gold-edition",
    name: "Amber Oud Gold Edition",
    brand: "Al Haramain",
    category: "Unisex",
    price: 105000,
    notes: "Melón, piña, ámbar, vainilla y almizcle",
    occasion: "Lujo / Alta duración",
    number: "03"
  },
  {
    id: "odyssey-bahamas",
    name: "Odyssey Bahamas",
    brand: "Armaf",
    category: "Masculinos",
    price: 48000,
    notes: "Melón, manzana verde, notas marinas y cedro",
    occasion: "Tropical / Fresco",
    number: "04"
  },
  {
    id: "badee-al-oud-oud-for-glory",
    name: "Bade'e Al Oud Oud for Glory",
    brand: "Lattafa",
    category: "Masculinos",
    price: 46000,
    notes: "Oud, azafrán, nuez moscada, pachulí y almizcle",
    occasion: "Noche / Intenso",
    number: "05"
  },
  {
    id: "imperial-blue",
    name: "Imperial Blue",
    brand: "Riiffs",
    category: "Masculinos",
    price: 58000,
    notes: "Cítricos frescos, notas amaderadas y especias",
    occasion: "Elegante / Todo el día",
    number: "06"
  }
];

const state = {
  query: "",
  category: "Todos",
  cart: new Map(),
  cartOpen: false,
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

function formatPrice(value) {
  return `$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(value)}`;
}

function getCartEntries() {
  return [...state.cart.entries()]
    .map(([id, quantity]) => ({ product: PERFUMES.find((perfume) => perfume.id === id), quantity }))
    .filter((entry) => entry.product && entry.quantity > 0);
}

function getCartCount() {
  return getCartEntries().reduce((total, entry) => total + entry.quantity, 0);
}

function getCartTotal() {
  return getCartEntries().reduce((total, entry) => total + entry.product.price * entry.quantity, 0);
}

function getFilteredProducts() {
  const query = normalizeText(state.query.trim());
  return PERFUMES.filter((product) => {
    const matchesCategory = state.category === "Todos" || product.category === state.category;
    const searchable = normalizeText([product.name, product.brand, product.notes, product.occasion, product.category].join(" "));
    return matchesCategory && (!query || searchable.includes(query));
  });
}

function saveCart() {
  try {
    const data = {
      items: getCartEntries().map(({ product, quantity }) => [product.id, quantity]),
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
    const items = Array.isArray(data.items) ? data.items : [];
    items.forEach((item) => {
      if (!Array.isArray(item)) return;
      const [id, rawQuantity] = item;
      const quantity = Math.floor(Number(rawQuantity));
      if (PERFUMES.some((perfume) => perfume.id === id) && Number.isFinite(quantity) && quantity > 0) {
        state.cart.set(id, Math.min(quantity, 99));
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
  const quantity = state.cart.get(product.id) || 0;
  const addedClass = quantity ? " is-added" : "";
  const buttonLabel = quantity ? `Agregado · ${quantity}` : "Agregar al pedido";
  const photo = product.image
    ? `<img class="product-card__photo" src="${escapeHtml(product.image)}" alt="${escapedName} de ${escapedBrand}" loading="lazy" onerror="this.remove()" />`
    : "";
  const artLabel = product.image
    ? `Foto de ${escapedName} de ${escapedBrand}`
    : `Placeholder elegante en tonos dorados y negros para ${escapedName}`;

  return `
    <article class="product-card">
      <div class="product-card__art" role="img" aria-label="${artLabel}">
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
            <h3>${escapedName}</h3>
          </div>
          <span class="occasion-badge">${escapedOccasion}</span>
        </div>
        <span class="notes-label">Notas olfativas</span>
        <p class="product-card__notes">${escapedNotes}</p>
        <div class="product-card__footer">
          <div>
            <span class="price-label">Precio</span>
            <strong class="price">${formatPrice(product.price)}</strong>
          </div>
          <button class="add-button${addedClass}" type="button" data-action="add" data-product-id="${product.id}" aria-label="Agregar ${escapedName} al pedido">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5.5 8.5h13l-.8 10.2a1.5 1.5 0 0 1-1.5 1.3H7.8a1.5 1.5 0 0 1-1.5-1.3L5.5 8.5Z"/><path d="M9 9V6.8a3 3 0 0 1 6 0V9"/></svg>
            <span>${buttonLabel}</span>
          </button>
        </div>
      </div>
    </article>
  `;
}

function renderProducts() {
  const products = getFilteredProducts();
  elements.productsGrid.innerHTML = products.map(renderProductCard).join("");
  elements.emptyState.hidden = products.length > 0;
  const total = PERFUMES.length;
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
  elements.cartItems.innerHTML = entries.map(({ product, quantity }) => `
    <div class="cart-line">
      <div class="cart-line__swatch" aria-hidden="true">${product.number}</div>
      <div class="cart-line__content">
        <strong title="${escapeHtml(product.name)}">${escapeHtml(product.name)}</strong>
        <small>${escapeHtml(product.brand)} · ${formatPrice(product.price)}</small>
        <span class="qty-control" aria-label="Cantidad de ${escapeHtml(product.name)}">
          <button type="button" data-action="quantity" data-product-id="${product.id}" data-delta="-1" aria-label="Quitar una unidad">−</button>
          <span>${quantity}</span>
          <button type="button" data-action="quantity" data-product-id="${product.id}" data-delta="1" aria-label="Agregar una unidad">+</button>
        </span>
      </div>
      <span class="cart-line__price">${formatPrice(product.price * quantity)}</span>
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

function setCartOpen(isOpen) {
  state.cartOpen = isOpen;
  elements.cartDrawer.classList.toggle("is-open", isOpen);
  elements.cartDrawer.setAttribute("aria-hidden", String(!isOpen));
  elements.cartToggle.setAttribute("aria-expanded", String(isOpen));
  document.body.classList.toggle("cart-is-open", isOpen);
  if (isOpen) elements.cartPanel.querySelector(".icon-button")?.focus();
}

function addToCart(productId) {
  const nextQuantity = (state.cart.get(productId) || 0) + 1;
  state.cart.set(productId, nextQuantity);
  saveCart();
  renderProducts();
  renderCart();
  const product = PERFUMES.find((item) => item.id === productId);
  showToast(`${product.name} se agregó a tu pedido`);
}

function changeQuantity(productId, delta) {
  const nextQuantity = (state.cart.get(productId) || 0) + delta;
  if (nextQuantity <= 0) state.cart.delete(productId);
  else state.cart.set(productId, nextQuantity);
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
  const lines = getCartEntries().map(({ product, quantity }, index) => `${index + 1}. ${quantity} x ${product.name} — ${formatPrice(product.price * quantity)}`);
  return [
    `Hola Wanda Essence, soy ${state.customerName.trim()}`,
    "",
    ...lines,
    "",
    `Total estimado: ${formatPrice(getCartTotal())}`,
    `Modalidad: ${state.delivery}`,
    "",
    "¿Me confirman disponibilidad y costo de envío?"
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
  if (action === "add") addToCart(target.dataset.productId);
  if (action === "quantity") changeQuantity(target.dataset.productId, Number(target.dataset.delta));
  if (action === "close-cart") setCartOpen(false);
  if (action === "clear-cart") clearCart();
  if (action === "clear-search") clearSearch();
}

function init() {
  elements.productsGrid = document.querySelector("#products-grid");
  elements.emptyState = document.querySelector("#empty-state");
  elements.catalogCount = document.querySelector("#catalog-count");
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
  elements.toast = document.querySelector("#toast");

  if (!MOSTRAR_BANNER) document.querySelector(".top-banner")?.remove();

  const heroVideo = document.querySelector(".hero-video__media");
  if (heroVideo) {
    const hideBrokenVideo = () => heroVideo.closest(".hero-video")?.setAttribute("hidden", "");
    heroVideo.addEventListener("error", hideBrokenVideo);
    if (heroVideo.error) hideBrokenVideo();
    if (typeof heroVideo.play === "function") {
      const playback = heroVideo.play();
      if (playback && typeof playback.catch === "function") playback.catch(() => {});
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

  document.querySelectorAll("[data-category]").forEach((button) => {
    button.addEventListener("click", () => {
      state.category = button.dataset.category;
      document.querySelectorAll("[data-category]").forEach((chip) => {
        const isActive = chip === button;
        chip.classList.toggle("is-active", isActive);
        chip.setAttribute("aria-pressed", String(isActive));
      });
      renderProducts();
    });
  });

  document.addEventListener("click", handleActionClick);
  elements.cartToggle.addEventListener("click", () => setCartOpen(!state.cartOpen));
  elements.whatsappButton.addEventListener("click", sendWhatsAppOrder);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.cartOpen) setCartOpen(false);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      elements.search.focus();
    }
  });

  renderProducts();
  renderCart();
}

document.addEventListener("DOMContentLoaded", init);
