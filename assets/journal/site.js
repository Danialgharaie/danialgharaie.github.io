const root = document.documentElement;
const theme = document.querySelector("#theme");
theme.setAttribute("aria-pressed", root.dataset.theme === "dark");
theme.addEventListener("click", () => {
  const dark = root.dataset.theme !== "dark";
  root.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-pressed", dark);
  try {
    localStorage.setItem("journal-theme", root.dataset.theme);
  } catch {
    // The switch still works when storage is disabled.
  }
});

const menu = document.querySelector("#menu");
const nav = document.querySelector("#nav");
function setMenu(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", open);
}
menu.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});

const dialog = document.querySelector("dialog");
const input = dialog.querySelector("input");
const results = [...dialog.querySelectorAll(".results a")];
const empty = dialog.querySelector("[role=status]");
function filterResults() {
  const words = input.value.toLowerCase().trim().split(/\s+/);
  results.forEach((link) => {
    const text = (link.textContent + " " + link.dataset.keywords).toLowerCase();
    link.hidden = !words.every((word) => text.includes(word));
  });
  empty.hidden = results.some((link) => !link.hidden);
}
function search() {
  setMenu(false);
  input.value = "";
  filterResults();
  dialog.showModal();
  input.focus();
  dialog.querySelector(".results").scrollTop = 0;
}
document.querySelector("#search").addEventListener("click", search);
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    search();
  }
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});
input.addEventListener("input", filterResults);
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    results.find((link) => !link.hidden)?.click();
  }
});
dialog.addEventListener("click", (event) => {
  if (event.target === dialog || event.target.closest("a")) dialog.close();
});

const figures = document.querySelectorAll(".plates figure");
let current = 0;
document.querySelectorAll(".plate-controls button").forEach((button, i) => {
  button.addEventListener("click", () => {
    figures[current].hidden = true;
    current = (current + (i ? 1 : -1) + figures.length) % figures.length;
    figures[current].hidden = false;
  });
});
