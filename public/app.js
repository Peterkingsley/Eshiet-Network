document.querySelectorAll('a[href^="#"]').forEach((link) =>
  link.addEventListener("click", (event) => {
    const href = link.getAttribute("href");
    const target =
      href && href.length > 1 ? document.getElementById(decodeURIComponent(href.slice(1))) : null;
    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: "smooth" });
    }
  }),
);
for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", async () => {
    const code = button.previousElementSibling;
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = button.classList.contains("icon-button") ? "✓" : "Copied";
      button.setAttribute("aria-label", "Copied");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      button.textContent = button.classList.contains("icon-button") ? "↗" : "Copy selection";
      button.setAttribute("aria-label", "Text selected. Copy the selection.");
    }
  });
}
const formatRemaining = (milliseconds) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return days > 0
    ? `${days}d ${hours}h ${minutes}m left`
    : `${hours}h ${minutes}m ${remainingSeconds}s left`;
};
const updateCountdowns = () => {
  for (const element of document.querySelectorAll("[data-countdown]")) {
    const remaining = new Date(element.dataset.countdown).getTime() - Date.now();
    element.textContent = remaining > 0 ? formatRemaining(remaining) : "Expired";
  }
};
updateCountdowns();
if (document.querySelector("[data-countdown]")) window.setInterval(updateCountdowns, 1000);
const carousel = document.querySelector("[data-carousel]");
if (carousel) {
  const slides = Array.from(carousel.children);
  let slide = 0;
  window.setInterval(() => {
    slide = (slide + 1) % slides.length;
    carousel.scrollTo({ left: slides[slide].offsetLeft - carousel.offsetLeft, behavior: "smooth" });
  }, 5000);
}
for (const button of document.querySelectorAll("[data-refresh]")) {
  button.addEventListener("click", () => {
    button.classList.add("is-refreshing");
    window.location.reload();
  });
}
const planChooser = document.querySelector("[data-plan-chooser]");
if (planChooser) {
  const button = planChooser.querySelector('button[type="submit"]');
  const syncPlan = () => {
    const selection = planChooser.querySelector('input[name="planId"]:checked');
    if (selection && button) button.textContent = `Continue with ${selection.dataset.planName}`;
  };
  syncPlan();
  planChooser.addEventListener("change", syncPlan);
  window.addEventListener("pageshow", syncPlan);
}

// Keep all money calculations and payment verification on the server.
const amountInput = document.querySelector('[name="amount"]');
const amountPreview = document.querySelector("[data-amount-preview]");
function refreshAmount() {
  if (amountInput && amountPreview) {
    const amount = Number(amountInput.value);
    amountPreview.textContent = `₦${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}
amountInput?.addEventListener("input", refreshAmount);
for (const button of document.querySelectorAll("[data-amount]"))
  button.addEventListener("click", () => {
    if (amountInput) {
      amountInput.value = button.dataset.amount;
      refreshAmount();
      amountInput.focus();
    }
  });
refreshAmount();
for (const button of document.querySelectorAll("[data-print]"))
  button.addEventListener("click", () => window.print());
async function shareText(text, title, status) {
  try {
    if (navigator.share) await navigator.share({ title, text });
    else {
      await navigator.clipboard.writeText(text);
      if (status) status.textContent = "Copied. You can paste this into a message.";
    }
  } catch (error) {
    if (status)
      status.textContent =
        error.name === "AbortError"
          ? "Sharing cancelled."
          : "Sharing is unavailable. Select and copy the text instead.";
  }
}
for (const button of document.querySelectorAll("[data-share-receipt]"))
  button.addEventListener("click", () =>
    shareText(
      document.querySelector(".receipt-page .wrap")?.innerText ?? "",
      "Eshiet Network receipt",
      document.querySelector("[data-share-status]"),
    ),
  );
for (const button of document.querySelectorAll("[data-share-request]"))
  button.addEventListener("click", () =>
    shareText(
      `${document.querySelector("[data-request-text]")?.textContent ?? ""}\n${location.origin}/buy`,
      "Eshiet Network data request",
      document.querySelector("[data-share-status]"),
    ),
  );

const featureTabs = [...document.querySelectorAll("[data-feature-tab]")];
function activateFeature(tab) {
  for (const other of featureTabs) {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    const panel = document.getElementById(other.getAttribute("aria-controls"));
    if (panel) panel.hidden = !selected;
  }
}
for (const tab of featureTabs) {
  tab.addEventListener("click", () => activateFeature(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = featureTabs.indexOf(tab);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? featureTabs.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + featureTabs.length) % featureTabs.length;
    activateFeature(featureTabs[next]);
    featureTabs[next].focus();
  });
}
for (const menu of document.querySelectorAll(".lp-header details")) {
  menu.addEventListener("toggle", () => {
    if (menu.open)
      for (const other of document.querySelectorAll(".lp-header details"))
        if (other !== menu) other.open = false;
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      menu.open = false;
      menu.querySelector("summary")?.focus();
    }
  });
  for (const link of menu.querySelectorAll("a"))
    link.addEventListener("click", () => {
      menu.open = false;
    });
}
