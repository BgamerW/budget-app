window.Navigation = {
  route: "dashboard",
  go(route, params = {}) {
    this.route = route;
    document.querySelectorAll(".nav-item[data-route]").forEach(el => el.classList.toggle("active", el.dataset.route === route));
    window.dispatchEvent(new CustomEvent("budget:navigate", { detail: { route, params } }));
  }
};
