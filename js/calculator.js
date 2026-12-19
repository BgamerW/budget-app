window.Calculator = {
  subtotal(project) { return Projects.subtotal(project); },
  total(project) { return Projects.total(project); },
  count(project) { return (project.products || []).reduce((sum,p) => sum + Number(p.quantity || 1), 0); },
  format(value) { return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(value || 0)); }
};
