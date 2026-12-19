window.Projects = {
  create(project) {
    project.id = project.id || "project-" + Date.now();
    project.createdAt = project.createdAt || new Date().toISOString();
    project.updatedAt = new Date().toISOString();
    project.products = project.products || [];
    project.shipping = Number(project.shipping || 0);
    project.discount = Number(project.discount || 0);
    project.extraFees = Number(project.extraFees || 0);
    project.archived = Boolean(project.archived);
    project.customOrder = project.customOrder || project.name.toLowerCase();
    return project;
  },
  total(project) {
    const subtotal = (project.products || []).reduce((sum, p) => sum + Number(p.price || 0) * Number(p.quantity || 1), 0);
    return Math.max(0, subtotal + Number(project.shipping || 0) - Number(project.discount || 0) + Number(project.extraFees || 0));
  },
  subtotal(project) {
    return (project.products || []).reduce((sum, p) => sum + Number(p.price || 0) * Number(p.quantity || 1), 0);
  }
};
