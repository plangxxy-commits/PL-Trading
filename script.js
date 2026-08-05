/* ==========================================================================
   PL Trading — Product Catalog
   script.js

   ข้อมูลสินค้าและหมวดหมู่ทั้งหมดอยู่ใน products.js (ต้องโหลดไฟล์นั้นก่อนไฟล์นี้)
   หน้านี้ใช้เฉพาะสินค้าที่ active:true เท่านั้น (สินค้าที่ Admin ซ่อนไว้จะไม่แสดง
   และไม่ถูกนับในสถิติของหน้าลูกค้า)
   ========================================================================== */

/* ============ CONFIG ============ */
const LINE_OA_URL = "https://lin.ee/Te8TWu8"; // TODO: เปลี่ยนเป็น LINE OA จริงของ PL Trading

const ALL_CATEGORY_ICON = '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>';

/* ============ STATE ============ */
let products = []; // สินค้าที่ active เท่านั้น (โหลดจาก products.js ใน init())
let state = {
  search: "",
  category: "all",
  brand: "all",
  unit: "all",
  sort: "name-asc",
  selectedItems: [], // { id, qty, spec, noSpec }
  activeProductId: null
};

/* ============ IMAGE HELPERS ============
   ไม่มีการใช้รูปสุ่มจาก Internet อีกต่อไป — รูปสินค้าอ้างอิงจาก product.image
   เท่านั้น (path จริง หรือ Base64 ที่ Admin อัปโหลด) ถ้าไม่มีรูปจะแสดง Placeholder */
function hasImage(product) {
  return !!(product.image && product.image.trim());
}

function placeholderMediaHtml(size) {
  const cls = size ? " img-placeholder-" + size : "";
  return (
    '<div class="img-placeholder' + cls + '">' +
      '<svg viewBox="0 0 24 24" class="icon icon-lg" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="M21 15l-5-5-4 4-3-3-5 5"/></svg>' +
      '<span>ยังไม่มีรูปสินค้า</span>' +
    '</div>'
  );
}

function fillMedia(container, product, size) {
  if (!container) return;
  if (hasImage(product)) {
    const img = document.createElement("img");
    img.src = product.image;
    img.alt = product.name;
    img.loading = "lazy";
    img.onerror = function () {
      img.onerror = null;
      container.innerHTML = placeholderMediaHtml(size);
    };
    container.innerHTML = "";
    container.appendChild(img);
  } else {
    container.innerHTML = placeholderMediaHtml(size);
  }
}

/* ============ INIT ============ */
document.addEventListener("DOMContentLoaded", init);

function init() {
  document.getElementById("footerYear").textContent = new Date().getFullYear();
  document.getElementById("orderDate").valueAsDate = new Date();

  products = loadProducts().filter(p => p.active !== false);

  populateFilterOptions();
  renderCategories();
  renderProducts();
  renderStats();
  bindEvents();
}

/* ============ CATEGORY LIST ============ */
function renderCategories() {
  const wrap = document.getElementById("categoryList");
  wrap.innerHTML = "";

  const allCard = makeCategoryCard({ id: "all", nameTh: "ทั้งหมด", nameEn: "All Products", icon: ALL_CATEGORY_ICON }, products.length);
  wrap.appendChild(allCard);

  PRODUCT_CATEGORIES.forEach(cat => {
    const count = products.filter(p => p.category === cat.id).length;
    wrap.appendChild(makeCategoryCard(cat, count));
  });

  updateCategoryActiveState();
}

function makeCategoryCard(cat, count) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "category-card";
  btn.dataset.category = cat.id;
  btn.setAttribute("role", "listitem");
  btn.innerHTML =
    '<span class="cat-icon"><svg viewBox="0 0 24 24" class="icon" aria-hidden="true">' + cat.icon + '</svg></span>' +
    '<span class="cat-name">' + escapeHtml(cat.nameTh) + '</span>' +
    (cat.nameEn ? '<span class="cat-name-en">' + escapeHtml(cat.nameEn) + '</span>' : '') +
    '<span class="cat-count">' + count + ' รายการ</span>';
  btn.addEventListener("click", () => filterByCategory(cat.id));
  return btn;
}

function updateCategoryActiveState() {
  document.querySelectorAll(".category-card").forEach(card => {
    card.classList.toggle("is-active", card.dataset.category === state.category);
  });
}

function filterByCategory(category) {
  state.category = category;
  document.getElementById("filterCategory").value = category;
  updateCategoryActiveState();
  renderProducts();
  document.getElementById("catalog").scrollIntoView({ behavior: "smooth", block: "start" });
}

/* ============ FILTER OPTIONS ============ */
function populateFilterOptions() {
  const categorySelect = document.getElementById("filterCategory");
  const brandSelect = document.getElementById("filterBrand");
  const unitSelect = document.getElementById("filterUnit");

  PRODUCT_CATEGORIES.forEach(cat => categorySelect.appendChild(new Option(cat.nameTh, cat.id)));

  const brands = [...new Set(products.map(p => p.brand).filter(Boolean))].sort();
  const units = [...new Set(products.map(p => p.unit).filter(Boolean))].sort();

  brands.forEach(b => brandSelect.appendChild(new Option(b, b)));
  units.forEach(u => unitSelect.appendChild(new Option(u, u)));
}

/* ============ SEARCH / FILTER / SORT ============ */
function searchProducts(list, query) {
  if (!query) return list;
  const q = query.trim().toLowerCase();
  return list.filter(p => {
    const specText = (p.specifications || []).join(" ").toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      (p.brand || "").toLowerCase().includes(q) ||
      p.productCode.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      specText.includes(q) ||
      (p.categoryName || "").toLowerCase().includes(q)
    );
  });
}

function filterProducts() {
  let list = products.slice();

  if (state.category !== "all") list = list.filter(p => p.category === state.category);
  if (state.brand !== "all") list = list.filter(p => p.brand === state.brand);
  if (state.unit !== "all") list = list.filter(p => p.unit === state.unit);
  list = searchProducts(list, state.search);

  switch (state.sort) {
    case "name-asc": list.sort((a, b) => a.name.localeCompare(b.name, "th")); break;
    case "name-desc": list.sort((a, b) => b.name.localeCompare(a.name, "th")); break;
    case "newest": list.reverse(); break;
  }
  return list;
}

/* ============ RENDER PRODUCTS ============ */
function renderProducts() {
  const grid = document.getElementById("productGrid");
  const emptyState = document.getElementById("emptyState");
  const list = filterProducts();

  document.getElementById("resultCount").textContent = list.length;
  grid.innerHTML = "";

  if (list.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  list.forEach(product => grid.appendChild(renderProductCard(product)));
}

function renderProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";
  card.dataset.id = product.id;

  const isSelected = state.selectedItems.some(i => i.id === product.id);

  card.innerHTML =
    '<div class="card-media">' +
      '<span class="card-cat-tag">' + escapeHtml(product.categoryName || "") + '</span>' +
      '<div class="media-fill" data-media></div>' +
    '</div>' +
    '<div class="card-body">' +
      (product.brand ? '<p class="card-brand">' + escapeHtml(product.brand) + '</p>' : '') +
      '<h3 class="card-title">' + escapeHtml(product.name) + '</h3>' +
      '<p class="card-desc">' + escapeHtml(shortDescription(product)) + '</p>' +
      '<p class="card-code">รหัสสินค้า: ' + escapeHtml(product.productCode) + '</p>' +
    '</div>' +
    '<div class="card-actions">' +
      '<button type="button" class="btn btn-outline btn-detail" aria-label="ดูรายละเอียด ' + escapeHtml(product.name) + '">ดูรายละเอียด</button>' +
      '<button type="button" class="btn ' + (isSelected ? 'btn-added' : 'btn-primary') + ' btn-add" aria-label="เพิ่ม ' + escapeHtml(product.name) + ' ลงรายการ">' +
        (isSelected ? '✓ อยู่ในรายการ' : '+ เพิ่มลงรายการ') +
      '</button>' +
    '</div>';

  fillMedia(card.querySelector("[data-media]"), product, "normal");

  card.querySelector(".btn-detail").addEventListener("click", () => openProductModal(product.id));
  card.querySelector(".btn-add").addEventListener("click", () => {
    if (!state.selectedItems.some(i => i.id === product.id)) {
      addToRequest(product.id);
    }
  });

  return card;
}

function shortDescription(product) {
  const specs = product.specifications || [];
  if (specs.length) return specs.slice(0, 2).join(" / ");
  return product.description;
}

/* ============ PRODUCT DETAIL MODAL ============ */
function openProductModal(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;
  state.activeProductId = id;

  fillMedia(document.getElementById("modalProductMedia"), product, "large");

  document.getElementById("modalCategory").textContent = product.categoryName || "";
  document.getElementById("productModalTitle").textContent = product.name;

  const modalBrand = document.getElementById("modalBrand");
  if (product.brand) {
    modalBrand.textContent = "Brand: " + product.brand;
    modalBrand.hidden = false;
  } else {
    modalBrand.hidden = true;
  }

  document.getElementById("modalCode").textContent = "รหัสสินค้า: " + product.productCode;
  document.getElementById("modalDescription").textContent = product.description;

  const specWrap = document.getElementById("modalSpecs");
  specWrap.innerHTML = "";
  const specs = product.specifications || [];
  if (specs.length === 0) {
    const li = document.createElement("li");
    li.className = "spec-empty";
    li.textContent = "ไม่มีข้อมูลสเปคเพิ่มเติม";
    specWrap.appendChild(li);
  } else {
    specs.forEach(spec => {
      const li = document.createElement("li");
      li.textContent = spec;
      specWrap.appendChild(li);
    });
  }
  document.getElementById("modalUnit").textContent = "หน่วยนับ: " + product.unit;

  updateModalAddButton();
  showOverlay("productModalOverlay");
}

function updateModalAddButton() {
  const btn = document.getElementById("modalAddBtn");
  const isSelected = state.selectedItems.some(i => i.id === state.activeProductId);
  btn.classList.toggle("btn-primary", !isSelected);
  btn.classList.toggle("btn-added", isSelected);
  btn.innerHTML = isSelected
    ? '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg> อยู่ในรายการแล้ว'
    : '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> เพิ่มลงรายการ';
}

function closeProductModal() {
  hideOverlay("productModalOverlay");
  state.activeProductId = null;
}

/* ============ SELECTED ITEMS / REQUEST LIST ============ */
function addToRequest(id) {
  const existing = state.selectedItems.find(i => i.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    state.selectedItems.push({ id: id, qty: 1, spec: "", noSpec: false });
  }
  const product = products.find(p => p.id === id);
  syncSelectionUI();
  showToast('เพิ่ม "' + product.name + '" ลงในรายการแล้ว');
}

function removeFromRequest(id) {
  const product = products.find(p => p.id === id);
  state.selectedItems = state.selectedItems.filter(i => i.id !== id);
  syncSelectionUI();
  if (product) showToast('ลบ "' + product.name + '" ออกจากรายการแล้ว');
}

function updateQuantity(id, qty) {
  const item = state.selectedItems.find(i => i.id === id);
  if (!item) return;
  item.qty = Math.max(1, Math.min(9999, Math.round(qty) || 1));
  syncSelectionUI();
}

function syncSelectionUI() {
  const count = state.selectedItems.reduce((sum, i) => sum + 1, 0);
  document.getElementById("headerCount").textContent = count;
  document.getElementById("selectedPanelCount").textContent = count;
  renderRequestList();
  renderProducts(); // refresh add-button states
  if (state.activeProductId) updateModalAddButton();
}

function renderRequestList() {
  const listWrap = document.getElementById("selectedList");
  const emptyWrap = document.getElementById("selectedEmpty");
  const footer = document.getElementById("selectedFooter");
  listWrap.innerHTML = "";

  if (state.selectedItems.length === 0) {
    emptyWrap.hidden = false;
    footer.hidden = true;
    return;
  }
  emptyWrap.hidden = true;
  footer.hidden = false;

  state.selectedItems.forEach(item => {
    const product = products.find(p => p.id === item.id);
    if (!product) return;
    const row = document.createElement("div");
    row.className = "selected-item";
    row.innerHTML =
      '<div class="selected-item-media" data-media></div>' +
      '<div>' +
        '<p class="selected-item-name">' + escapeHtml(product.name) + '</p>' +
        '<p class="selected-item-brand">' + escapeHtml(product.brand || product.categoryName || "") + ' · ' + escapeHtml(product.unit) + '</p>' +
      '</div>' +
      '<div class="qty-control">' +
        '<button type="button" class="qty-minus" aria-label="ลดจำนวน">−</button>' +
        '<input type="number" min="1" value="' + item.qty + '" aria-label="จำนวน ' + escapeHtml(product.name) + '">' +
        '<button type="button" class="qty-plus" aria-label="เพิ่มจำนวน">+</button>' +
      '</div>' +
      '<button type="button" class="remove-item">ลบออกจากรายการ</button>';

    fillMedia(row.querySelector("[data-media]"), product, "small");

    row.querySelector(".qty-minus").addEventListener("click", () => updateQuantity(item.id, item.qty - 1));
    row.querySelector(".qty-plus").addEventListener("click", () => updateQuantity(item.id, item.qty + 1));
    row.querySelector("input").addEventListener("change", (e) => updateQuantity(item.id, parseInt(e.target.value, 10)));
    row.querySelector(".remove-item").addEventListener("click", () => removeFromRequest(item.id));

    listWrap.appendChild(row);
  });
}

function openSelectedPanel() {
  renderRequestList();
  showOverlay("selectedPanelOverlay");
}
function closeSelectedPanel() {
  hideOverlay("selectedPanelOverlay");
}

/* ============ REQUEST FORM ============ */
function generateRequestForm() {
  if (state.selectedItems.length === 0) {
    showToast("กรุณาเลือกสินค้าอย่างน้อย 1 รายการ");
    return;
  }
  closeSelectedPanel();
  renderRequestTable();
  updateSummary();
  showOverlay("requestFormOverlay");
}

function renderRequestTable() {
  const tbody = document.getElementById("requestTableBody");
  tbody.innerHTML = "";

  state.selectedItems.forEach((item, index) => {
    const product = products.find(p => p.id === item.id);
    if (!product) return;
    const specHint = (product.specifications && product.specifications.length)
      ? "ระบุสเปคเพิ่มเติม เช่น " + product.specifications.join(", ")
      : "ระบุสเปคเพิ่มเติม";
    const tr = document.createElement("tr");
    tr.innerHTML =
      '<td class="col-no">' + (index + 1) + '</td>' +
      '<td><p class="rt-name">' + escapeHtml(product.name) + '</p><p class="rt-brand no-print">' + escapeHtml(product.brand || "") + '</p></td>' +
      '<td class="no-print-col">' + escapeHtml(product.brand || "-") + '</td>' +
      '<td>' +
        '<div class="spec-input-wrap">' +
          '<input type="text" class="spec-input" placeholder="' + escapeHtml(specHint) + '" value="' + escapeHtml(item.spec) + '" ' + (item.noSpec ? "disabled" : "") + '>' +
          '<label class="spec-checkbox"><input type="checkbox" class="spec-nospec" ' + (item.noSpec ? "checked" : "") + '> ไม่ระบุสเปค</label>' +
        '</div>' +
      '</td>' +
      '<td class="col-qty"><input type="number" min="1" class="rt-qty-input" value="' + item.qty + '"></td>' +
      '<td class="col-unit">' + escapeHtml(product.unit) + '</td>' +
      '<td class="col-remove no-print"><button type="button" class="rt-remove" aria-label="ลบ ' + escapeHtml(product.name) + '">✕</button></td>';

    tr.querySelector(".spec-input").addEventListener("input", (e) => {
      item.spec = e.target.value;
      updateSummary();
    });
    tr.querySelector(".spec-nospec").addEventListener("change", (e) => {
      item.noSpec = e.target.checked;
      tr.querySelector(".spec-input").disabled = item.noSpec;
      updateSummary();
    });
    tr.querySelector(".rt-qty-input").addEventListener("change", (e) => {
      updateQuantity(item.id, parseInt(e.target.value, 10));
      renderRequestTable();
      updateSummary();
    });
    tr.querySelector(".rt-remove").addEventListener("click", () => {
      removeFromRequest(item.id);
      renderRequestTable();
      updateSummary();
      if (state.selectedItems.length === 0) closeAllOverlays();
    });

    tbody.appendChild(tr);
  });
}

function formatThaiDate(dateStr) {
  if (!dateStr) return "—";
  const months = ["มกราคม","กุมภาพันธ์","มีนาคม","เมษายน","พฤษภาคม","มิถุนายน","กรกฎาคม","สิงหาคม","กันยายน","ตุลาคม","พฤศจิกายน","ธันวาคม"];
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d)) return dateStr;
  return d.getDate() + " " + months[d.getMonth()] + " " + (d.getFullYear() + 543);
}

function updateSummary() {
  const org = document.getElementById("orgName").value.trim();
  const date = document.getElementById("orderDate").value;
  const budget = document.getElementById("budget").value.trim();

  document.getElementById("summaryOrg").textContent = org || "—";
  document.getElementById("summaryDate").textContent = date ? formatThaiDate(date) : "—";
  document.getElementById("summaryBudget").textContent = budget || "ไม่ระบุ";

  const itemsWrap = document.getElementById("summaryItems");
  itemsWrap.innerHTML = "";
  state.selectedItems.forEach((item, i) => {
    const product = products.find(p => p.id === item.id);
    if (!product) return;
    const specText = item.noSpec ? "ไม่ระบุ" : (item.spec.trim() || "ไม่ระบุ");
    const li = document.createElement("li");
    li.textContent = (i + 1) + ". " + product.name + " — " + item.qty + " " + product.unit + " — " + specText;
    itemsWrap.appendChild(li);
  });
}

function closeRequestForm() {
  hideOverlay("requestFormOverlay");
}

/* ============ COPY / LINE / PRINT ============ */
function buildRequestText() {
  const org = document.getElementById("orgName").value.trim() || "(ไม่ระบุ)";
  const date = document.getElementById("orderDate").value;
  const budget = document.getElementById("budget").value.trim() || "ไม่ระบุ";

  let text = "รายการสินค้า\n\n";
  text += "ชื่อหน่วยงาน: " + org + "\n";
  text += "วันที่: " + (date ? formatThaiDate(date) : "(ไม่ระบุ)") + "\n";
  text += "งบประมาณ: " + budget + "\n\n";
  text += "รายการสินค้า:\n\n";

  state.selectedItems.forEach((item, i) => {
    const product = products.find(p => p.id === item.id);
    if (!product) return;
    const specText = item.noSpec ? "ไม่ระบุ" : (item.spec.trim() || "ไม่ระบุ");
    text += (i + 1) + ". " + product.name + "\n";
    if (product.brand) text += "   Brand: " + product.brand + "\n";
    text += "   จำนวน: " + item.qty + " " + product.unit + "\n";
    text += "   สเปค: " + specText + "\n\n";
  });

  text += "— ส่งผ่านระบบรายการสินค้า PL Trading —";
  return text;
}

function copyRequestText() {
  const text = buildRequestText();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text)
      .then(() => showToast("คัดลอกรายการเรียบร้อยแล้ว"))
      .catch(() => legacyCopy(text));
  } else {
    legacyCopy(text);
  }
}

function legacyCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast("คัดลอกรายการเรียบร้อยแล้ว");
  } catch (e) {
    showToast("ไม่สามารถคัดลอกได้ กรุณาลองอีกครั้ง");
  }
  document.body.removeChild(ta);
}

function openLineOA() {
  if (state.selectedItems.length === 0) {
    showToast("กรุณาเลือกสินค้าก่อนส่งรายการ");
    return;
  }
  window.open(LINE_OA_URL, "_blank", "noopener");
}

function printRequest() {
  window.print();
}

/* ============ TOAST ============ */
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

/* ============ OVERLAY HELPERS ============
   ออกแบบให้เปิดได้ทีละ 1 overlay เท่านั้น เพื่อป้องกันปัญหา overlay ซ้อนกัน
   (เช่น เปิดแบบฟอร์มรายการสินค้าทับ "รายการที่เลือก" แล้วปิดไม่ออก) */
const OVERLAY_IDS = ["productModalOverlay", "selectedPanelOverlay", "requestFormOverlay"];

function closeAllOverlays() {
  OVERLAY_IDS.forEach(id => { document.getElementById(id).hidden = true; });
  document.body.style.overflow = "";
}

function showOverlay(id) {
  closeAllOverlays(); // ปิด overlay อื่นที่อาจค้างอยู่ก่อนเสมอ
  document.getElementById(id).hidden = false;
  document.body.style.overflow = "hidden";
}

function hideOverlay(id) {
  document.getElementById(id).hidden = true;
  document.body.style.overflow = "";
}

/* ============ STATS (About section) ============ */
function renderStats() {
  document.getElementById("statProducts").textContent = products.length;
  document.getElementById("statCategories").textContent = PRODUCT_CATEGORIES.length;
  document.getElementById("statBrands").textContent = new Set(products.map(p => p.brand).filter(Boolean)).size;
}

/* ============ UTIL ============ */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ============ EVENT BINDINGS ============ */
function bindEvents() {
  // Search
  const searchInput = document.getElementById("searchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    clearSearchBtn.hidden = !state.search;
    renderProducts();
  });
  clearSearchBtn.addEventListener("click", () => {
    state.search = "";
    searchInput.value = "";
    clearSearchBtn.hidden = true;
    renderProducts();
    searchInput.focus();
  });
  document.getElementById("searchForm").addEventListener("submit", (e) => e.preventDefault());

  // Filters / sort
  document.getElementById("filterCategory").addEventListener("change", (e) => {
    state.category = e.target.value;
    updateCategoryActiveState();
    renderProducts();
  });
  document.getElementById("filterBrand").addEventListener("change", (e) => {
    state.brand = e.target.value;
    renderProducts();
  });
  document.getElementById("filterUnit").addEventListener("change", (e) => {
    state.unit = e.target.value;
    renderProducts();
  });
  document.getElementById("sortOrder").addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderProducts();
  });

  // Empty state clear filters
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    state.search = ""; state.category = "all"; state.brand = "all"; state.unit = "all";
    document.getElementById("searchInput").value = "";
    document.getElementById("clearSearchBtn").hidden = true;
    document.getElementById("filterCategory").value = "all";
    document.getElementById("filterBrand").value = "all";
    document.getElementById("filterUnit").value = "all";
    updateCategoryActiveState();
    renderProducts();
  });

  // Product modal
  document.getElementById("productModalClose").addEventListener("click", closeProductModal);
  document.getElementById("productModalOverlay").addEventListener("click", (e) => {
    if (e.target.id === "productModalOverlay") closeProductModal();
  });
  document.getElementById("modalAddBtn").addEventListener("click", () => {
    if (!state.activeProductId) return;
    if (!state.selectedItems.some(i => i.id === state.activeProductId)) {
      addToRequest(state.activeProductId);
    }
  });

  // Selected panel
  document.getElementById("openSelectedBtn").addEventListener("click", openSelectedPanel);
  document.getElementById("selectedPanelClose").addEventListener("click", closeSelectedPanel);
  document.getElementById("selectedPanelOverlay").addEventListener("click", (e) => {
    if (e.target.id === "selectedPanelOverlay") closeSelectedPanel();
  });
  document.getElementById("continueBrowsingBtn").addEventListener("click", closeSelectedPanel);
  document.getElementById("openRequestFormBtn").addEventListener("click", generateRequestForm);

  // Request form
  document.getElementById("requestFormClose").addEventListener("click", closeRequestForm);
  document.getElementById("requestFormOverlay").addEventListener("click", (e) => {
    if (e.target.id === "requestFormOverlay") closeRequestForm();
  });
  document.getElementById("orgName").addEventListener("input", updateSummary);
  document.getElementById("orderDate").addEventListener("change", updateSummary);
  document.getElementById("budget").addEventListener("input", updateSummary);
  document.getElementById("copyRequestBtn").addEventListener("click", copyRequestText);
  document.getElementById("printRequestBtn").addEventListener("click", printRequest);
  document.getElementById("sendLineBtn").addEventListener("click", openLineOA);

  // Mobile nav
  const hamburger = document.getElementById("hamburgerBtn");
  const mainNav = document.getElementById("mainNav");
  hamburger.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("is-open");
    hamburger.classList.toggle("is-open", isOpen);
    hamburger.setAttribute("aria-expanded", isOpen);
  });
  mainNav.querySelectorAll("a").forEach(a => a.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    hamburger.classList.remove("is-open");
    hamburger.setAttribute("aria-expanded", "false");
  }));

  // Escape key closes topmost overlay
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!document.getElementById("requestFormOverlay").hidden) closeRequestForm();
    else if (!document.getElementById("selectedPanelOverlay").hidden) closeSelectedPanel();
    else if (!document.getElementById("productModalOverlay").hidden) closeProductModal();
  });
}
