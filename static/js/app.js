/* Content Club V1 — frontend demonstrations only */

function initDashboardSidebar() {
  const sidebar = document.querySelector("[data-sidebar]");
  if (!sidebar) return;

  const backdrop = document.querySelector("[data-dashboard-backdrop]");
  const collapseBtn = document.querySelector("[data-sidebar-collapse]");

  const refreshCollapseIcon = () => {
    if (!window.lucide || !collapseBtn) return;
    const collapsed = sidebar.classList.contains("dashboard-sidebar--collapsed");
    collapseBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
    const icon = collapseBtn.querySelector("[data-lucide]");
    if (icon) {
      icon.setAttribute("data-lucide", collapsed ? "panel-left-close" : "panel-left");
      lucide.createIcons();
    }
  };

  const setMobileOpen = (open) => {
    sidebar.classList.toggle("dashboard-sidebar--mobile-open", open);
    backdrop?.classList.toggle("hidden", !open);
    backdrop?.setAttribute("aria-hidden", open ? "false" : "true");
    document.body.classList.toggle("overflow-hidden", open);
  };

  document.querySelector("[data-sidebar-open]")?.addEventListener("click", () => setMobileOpen(true));
  document.querySelector("[data-sidebar-close]")?.addEventListener("click", () => setMobileOpen(false));
  backdrop?.addEventListener("click", () => setMobileOpen(false));

  collapseBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    sidebar.classList.toggle("dashboard-sidebar--collapsed");
    refreshCollapseIcon();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMobileOpen(false);
  });
}

function showToast(message, variant = "info") {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const colors = {
    info: "border-status-info/30 bg-white text-ink-primary",
    success: "border-status-success/30 bg-white text-ink-primary",
    error: "border-status-error/30 bg-white text-ink-primary",
  };
  const el = document.createElement("div");
  el.className = `pointer-events-auto rounded-xl border px-4 py-3 text-sm shadow-elevated ${colors[variant] || colors.info}`;
  el.setAttribute("role", "status");
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function initDemoToasts() {
  document.querySelectorAll("[data-demo-toast]").forEach((btn) => {
    btn.addEventListener("click", () => showToast(btn.getAttribute("data-demo-toast"), "info"));
  });
}

function initPasswordToggles() {
  document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = document.querySelector(btn.getAttribute("data-toggle-password"));
      if (!input) return;
      input.type = input.type === "password" ? "text" : "password";
    });
  });
}

function syncOtpHiddenField(boxes, hidden) {
  if (!hidden) return;
  hidden.value = boxes.map((b) => b.value).join("");
}

function initOtpInputs() {
  const boxes = [...document.querySelectorAll("[data-otp-box]")];
  if (!boxes.length) return;
  const hidden = document.querySelector("#otp-combined") || document.querySelector('[name="otp"]');
  const form = document.querySelector("#otp-verify-form");

  const fillFromString = (raw) => {
    const digits = (raw || "").replace(/\D/g, "").slice(0, boxes.length);
    boxes.forEach((box, idx) => {
      box.value = digits[idx] || "";
    });
    syncOtpHiddenField(boxes, hidden);
    const next = boxes[Math.min(digits.length, boxes.length - 1)];
    next?.focus();
  };

  boxes.forEach((box, idx) => {
    box.addEventListener("input", () => {
      box.value = box.value.replace(/\D/g, "").slice(0, 1);
      syncOtpHiddenField(boxes, hidden);
      if (box.value && boxes[idx + 1]) boxes[idx + 1].focus();
    });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !box.value && boxes[idx - 1]) boxes[idx - 1].focus();
    });
    box.addEventListener("paste", (e) => {
      e.preventDefault();
      fillFromString(e.clipboardData?.getData("text") || "");
    });
  });

  if (form) {
    form.addEventListener("submit", () => {
      syncOtpHiddenField(boxes, hidden);
      const submit = form.querySelector("[data-otp-verify-submit]");
      if (submit) submit.disabled = true;
    });
  }
}

function initOtpTimer() {
  const el = document.querySelector("[data-otp-timer]");
  const resend = document.querySelector("[data-otp-resend]");
  if (!el) return;
  const configured = parseInt(el.getAttribute("data-resend-seconds") || "60", 10);
  const initial = parseInt(el.getAttribute("data-initial-cooldown") || "", 10);
  let seconds = Number.isFinite(initial) && initial >= 0 ? initial : configured;

  const tick = () => {
    if (seconds <= 0) {
      el.textContent = "You can resend the verification code.";
      if (resend) resend.disabled = false;
      return;
    }
    el.textContent = `Resend OTP in ${seconds}s`;
    seconds -= 1;
    window.setTimeout(tick, 1000);
  };
  if (resend) resend.disabled = seconds > 0;
  tick();
}

function initOtpRequestLoading() {
  const form = document.querySelector("#otp-request-form");
  const btn = form?.querySelector("[data-otp-request-submit]");
  if (!form || !btn) return;
  form.addEventListener("submit", () => {
    btn.disabled = true;
    btn.textContent = "Sending…";
  });
}

function initFilePreviews() {
  document.querySelectorAll("[data-file-input]").forEach((input) => {
    const list = document.querySelector(input.getAttribute("data-file-list"));
    if (!list) return;
    input.addEventListener("change", () => {
      list.innerHTML = "";
      [...input.files].forEach((file) => {
        const row = document.createElement("li");
        row.className = "flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm";
        row.innerHTML = `<span>${file.name} <span class="text-ink-secondary">(${Math.round(file.size / 1024)} KB)</span></span>`;
        list.appendChild(row);
      });
    });
  });
}

function initModalTriggers() {
  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-open-modal");
      const modal = document.getElementById(id);
      if (!modal) return;
      modal.classList.remove("hidden");
      modal.querySelector("[data-modal-close]")?.focus();
    });
  });
  document.querySelectorAll("[data-modal-close]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const modal = btn.closest("[data-modal]");
      if (modal) modal.classList.add("hidden");
    });
  });
}

function initDemoDelete() {
  document.querySelectorAll("[data-demo-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const label = btn.getAttribute("data-record-label") || "this record";
      const ok = window.confirm(
        `Delete ${label}? This is a demonstration only — nothing will be removed.`,
      );
      if (ok) showToast(`${label} deleted (demo).`, "success");
    });
  });
}

function initFormDemos() {
  document.querySelectorAll("form[data-demo-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const msg = form.getAttribute("data-demo-success") || "Saved (demonstration only).";
      showToast(msg, "success");
      const modal = form.closest("[data-modal]");
      if (modal) modal.classList.add("hidden");
    });
  });
}

function initKanbanDemo() {
  document.querySelectorAll("[data-kanban-card]").forEach((card) => {
    card.setAttribute("draggable", "true");
    card.addEventListener("dragstart", () => card.classList.add("opacity-60"));
    card.addEventListener("dragend", () => card.classList.remove("opacity-60"));
  });
  document.querySelectorAll("[data-kanban-column]").forEach((col) => {
    col.addEventListener("dragover", (e) => e.preventDefault());
    col.addEventListener("drop", (e) => {
      e.preventDefault();
      const id = e.dataTransfer?.getData("text/plain");
      const card = id ? document.querySelector(`[data-kanban-card='${id}']`) : document.querySelector(".opacity-60[data-kanban-card]");
      if (card) {
        col.querySelector("[data-kanban-list]")?.appendChild(card);
        showToast("Card moved on board (demo — not saved).", "info");
      }
    });
  });
  document.querySelectorAll("[data-kanban-card]").forEach((card) => {
    card.addEventListener("dragstart", (e) => e.dataTransfer.setData("text/plain", card.getAttribute("data-kanban-card")));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initDashboardSidebar();
  initDemoToasts();
  initPasswordToggles();
  initOtpInputs();
  initOtpTimer();
  initOtpRequestLoading();
  initFilePreviews();
  initModalTriggers();
  initFormDemos();
  initDemoDelete();
  initKanbanDemo();
  if (window.lucide) lucide.createIcons();
});

window.showToast = showToast;