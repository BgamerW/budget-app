(function () {
  "use strict";
  const tests = [];
  function test(name, callback) {
    try {
      callback();
      tests.push({name, passed:true});
    } catch (error) {
      tests.push({name, passed:false, error:error.message});
    }
  }
  function assertEqual(actual, expected) {
    if (actual !== expected) throw new Error(`Attendu ${expected}, reçu ${actual}`);
  }
  test("Sous-total avec quantité", () => {
    const project = Projects.create({name:"Test",products:[Products.create({price:10,quantity:3})]});
    assertEqual(Projects.subtotal(project), 30);
  });
  test("Total avec livraison et réduction", () => {
    const project = Projects.create({name:"Test",shipping:5,discount:2,extraFees:1,products:[Products.create({price:10,quantity:2})]});
    assertEqual(Projects.total(project), 24);
  });
  test("Meilleure offre", () => {
    const product = Products.create({price:20,offers:[{seller:"A",price:21,shipping:3},{seller:"B",price:18,shipping:2}]});
    assertEqual(Products.lowestOffer(product).seller, "B");
  });
  test("Alerte atteinte", () => {
    const state = {projects:[Projects.create({name:"Test",products:[Products.create({name:"Produit",price:12,targetPrice:15})]})]};
    assertEqual(Alerts.get(state).length, 1);
  });
  test("Recherche Amazon et occasion", () => {
    const result = ProductSearch.query("ordinateur");
    assertEqual(result.sources.some(source => source.name === "Amazon"), true);
    assertEqual(result.sources.some(source => source.category === "Occasion"), true);
  });

  document.getElementById("results").innerHTML = tests.map(item =>
    `<p>${item.passed ? "OK" : "ECHEC"} — ${item.name}${item.error ? ` : ${item.error}` : ""}</p>`
  ).join("");
})();
