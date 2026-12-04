const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const modal = $("#modalBackdrop");
const toast = $("#toast");
let modalMode = "login";
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}
function openModal(mode) {
  modalMode = mode;
  $("#modalTitle").textContent = mode === "register" ? "Tạo tài khoản Cõi Âm" : "Chào mừng trở lại";
  $("#modalText").textContent = mode === "register"
    ? "Tạo tài khoản để lưu truyện và đăng ký thành viên VIP."
    : "Đăng nhập để lưu truyện và tiếp tục hành trình.";
  $("#modalSubmit").textContent = mode === "register" ? "Tạo tài khoản" : "Đăng nhập";
  modal.hidden = false;
}
$("#loginBtn").addEventListener("click", () => openModal("login"));
$("#registerBtn").addEventListener("click", () => openModal("register"));
$("#ctaRegister").addEventListener("click", () => openModal("register"));
$("#modalClose").addEventListener("click", () => modal.hidden = true);
modal.addEventListener("click", (e) => { if (e.target === modal) modal.hidden = true; });
$("#accountForm").addEventListener("submit", (e) => {
  e.preventDefault();
  showToast("Bản xem trước: tài khoản sẽ được kết nối ở bước backend.");
  modal.hidden = true;
});
$("#menuBtn").addEventListener("click", () => $(".nav").classList.toggle("open"));
$("#searchToggle").addEventListener("click", () => {
  const term = prompt("Nhập tên truyện cần tìm:");
  if (term) {
    const found = $$(".story-card").filter(card => card.textContent.toLowerCase().includes(term.toLowerCase()));
    $$(".story-card").forEach(card => card.style.display = found.includes(card) ? "" : "none");
    $("#library").scrollIntoView({behavior:"smooth"});
    showToast(found.length ? `Tìm thấy ${found.length} truyện.` : "Chưa tìm thấy truyện phù hợp.");
  }
});
$$(".filter").forEach(btn => btn.addEventListener("click", () => {
  $$(".filter").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  const category = btn.dataset.filter;
  $$(".story-card").forEach(card => {
    card.style.display = category === "all" || card.dataset.category === category ? "" : "none";
  });
}));
$$(".plan-btn").forEach(btn => btn.addEventListener("click", () => {
  showToast(btn.dataset.plan === "vip_month"
    ? "VIP tháng 39.000đ — cần đăng nhập để tạo đơn thanh toán."
    : "VIP năm 299.000đ — cần đăng nhập để tạo đơn thanh toán.");
  openModal("login");
}));
