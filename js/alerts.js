window.Alerts = {
  get(state) {
    const alerts = [];
    (state.projects || []).forEach(project => {
      (project.products || []).forEach(product => {
        if (product.targetPrice > 0 && product.price <= product.targetPrice) {
          alerts.push({ id: product.id, project: project.name, product: product.name, targetPrice: product.targetPrice, price: product.price });
        }
      });
    });
    return alerts;
  }
};
