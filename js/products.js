window.Products = {
  create(product) {
    return {
      id: product.id || "product-" + Date.now(),
      name: product.name || "Produit",
      image: product.image || "",
      price: Number(product.price || 0),
      quantity: Number(product.quantity || 1),
      category: product.category || "",
      url: product.url || "",
      favorite: Boolean(product.favorite),
      offers: product.offers || [],
      targetPrice: Number(product.targetPrice || 0),
      addedAt: product.addedAt || new Date().toISOString(),
      history: product.history || [{ price: Number(product.price || 0), date: new Date().toISOString() }]
    };
  },
  lowestOffer(product) {
    if (!product.offers?.length) return null;
    return [...product.offers].sort((a,b) => (Number(a.price) + Number(a.shipping || 0)) - (Number(b.price) + Number(b.shipping || 0)))[0];
  }
};
