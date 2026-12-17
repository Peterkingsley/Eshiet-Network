document.querySelectorAll('a[href^="#"]').forEach((link) =>
  link.addEventListener("click", (event) => {
    const target = document.querySelector(link.getAttribute("href"));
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
      button.textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      button.textContent = "Copy selection";
    }
  });
}
const formatRemaining = (milliseconds) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return days > 0 ? `${days}d ${hours}h ${minutes}m left` : `${hours}h ${minutes}m ${remainingSeconds}s left`;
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
const mobilePlanAction = document.querySelector(".mobile-action-strip a:nth-child(3)");
if (mobilePlanAction) mobilePlanAction.setAttribute("href", "/buy");
