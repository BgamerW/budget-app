window.ProductSearch = {
  query(term) {
    const encoded = encodeURIComponent(term);
    return {
      term,
      sources: [
        { name:"Amazon", category:"Neuf", site:"Amazon", url:`https://www.amazon.fr/s?k=${encoded}`, accent:"#ff9900" },
        { name:"Google Shopping", category:"Neuf", site:"Multiples vendeurs", url:`https://www.google.com/search?tbm=shop&q=${encoded}`, accent:"#4285f4" },
        { name:"Fnac", category:"Neuf", site:"Fnac", url:`https://www.fnac.com/SearchResult/ResultList.aspx?Search=${encoded}`, accent:"#7b2ff7" },
        { name:"Rakuten", category:"Neuf", site:"Rakuten", url:`https://fr.shopping.rakuten.com/search/${encoded}`, accent:"#bf0000" },
        { name:"Cdiscount", category:"Neuf", site:"Cdiscount", url:`https://www.cdiscount.com/search/10/${encoded}.html`, accent:"#ef2b2d" },
        { name:"Leboncoin", category:"Occasion", site:"Leboncoin", url:`https://www.leboncoin.fr/recherche?text=${encoded}`, accent:"#ff6e14" },
        { name:"Vinted", category:"Occasion", site:"Vinted", url:`https://www.vinted.fr/catalog?search_text=${encoded}`, accent:"#09b1ba" },
        { name:"Rakuten Occasion", category:"Occasion", site:"Rakuten", url:`https://fr.shopping.rakuten.com/search/${encoded}?used=true`, accent:"#bf0000" }
      ],
      message:"Les prix ne sont pas prélevés automatiquement : Amazon et les sites d’occasion peuvent bloquer les robots. Les liens ci-dessous ouvrent directement les résultats vérifiables."
    };
  }
};
