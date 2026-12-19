(function () {
  "use strict";
  const view = document.getElementById("view");
  const stateKey = "budget_app_state_v1";
  const demo = {
    projects: [
      {
        id:"demo-manga", name:"Collection One Piece", description:"Volumes collectors et éditions limitées.",
        cover:"", archived:false, shipping:8.95, discount:12, extraFees:0, createdAt:"2025-10-03T10:00:00.000Z",
        products:[
          Products.create({name:"One Piece Tome 109", price:6.95, quantity:2, category:"Manga", favorite:true, targetPrice:6.5, history:[{price:7.5,date:"2025-08-01"},{price:7.2,date:"2025-09-01"},{price:6.95,date:"2025-10-01"}], offers:[{seller:"Fnac",price:6.95,shipping:3.99,url:"",checked:"2026-12-18"},{seller:"MangaWeb",price:6.7,shipping:2.5,url:"",checked:"2026-12-18"}]}),
          Products.create({name:"One Piece Tome 110", price:7.4, quantity:1, category:"Manga", favorite:false, history:[{price:7.8,date:"2025-09-01"},{price:7.4,date:"2025-10-01"}]}),
          Products.create({name:"Blu-ray Arc Wano", price:29.99, quantity:1, category:"Vidéo", favorite:true})
        ]
      },
      {
        id:"demo-gifts", name:"Cadeaux anniversaire", description:"Idées cadeaux pour la famille.",
        cover:"", archived:false, shipping:5.9, discount:0, extraFees:0, createdAt:"2026-11-12T10:00:00.000Z",
        products:[Products.create({name:"Casque audio",price:79.9,quantity:1,category:"High-tech",favorite:true,targetPrice:70}),Products.create({name:"Coffret gourmand",price:34.5,quantity:2,category:"Gastronomie",favorite:false})]
      },
      {
        id:"demo-pc", name:"Upgrade ordinateur", description:"Composants pour une nouvelle configuration.",
        cover:"", archived:false, shipping:14.99, discount:25, extraFees:4.5, createdAt:"2026-12-01T10:00:00.000Z",
        products:[Products.create({name:"Carte graphique",price:479,quantity:1,category:"Composants",favorite:true}),Products.create({name:"SSD 2 To",price:129.99,quantity:1,category:"Stockage",favorite:false}),Products.create({name:"Ventilateur 120 mm",price:18.9,quantity:3,category:"Refroidissement",favorite:false})]
      }
    ]
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(stateKey));
      if (saved?.projects) {
        saved.revision = Number(saved.revision || 0);
        saved.updatedAt = saved.updatedAt || new Date().toISOString();
        return saved;
      }
    } catch (_) {}
    localStorage.setItem(stateKey, JSON.stringify(demo));
    return JSON.parse(JSON.stringify(demo));
  }
  let state = loadState();
  let deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });
  function save() {
    state.revision = Number(state.revision || 0) + 1;
    state.updatedAt = new Date().toISOString();
    localStorage.setItem(stateKey, JSON.stringify(state));
    refreshUser();
    if (!navigator.onLine) {
      localStorage.setItem("budget_sync_pending", "true");
      toast("Modification enregistrée hors-ligne");
      return;
    }
    BudgetSupabase.syncSave(state).then(synced => {
      if (synced) localStorage.removeItem("budget_sync_pending");
    }).catch(error => {
      localStorage.setItem("budget_sync_pending", "true");
      console.warn("Synchronisation cloud indisponible:", error.message || error);
    });
  }
  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c]));
  }
  function formatMoney(value) { return Calculator.format(value); }
  function findProject(id) { return state.projects.find(p => p.id === id); }
  function allProducts() { return state.projects.flatMap(p => (p.products || []).map(product => ({...product, projectName:p.name, projectId:p.id}))); }

  function refreshUser() {
    const user = Auth.getUser();
    document.getElementById("sidebarName").textContent = user?.name || "Invité";
    document.getElementById("sidebarEmail").textContent = user?.email || "Compte local";
    document.getElementById("sidebarAvatar").textContent = (user?.name || "IN").split(/\s+/).map(x => x[0]).join("").slice(0,2).toUpperCase();
    document.getElementById("alertBadge").textContent = Alerts.get(state).length;
    const alerts = Alerts.get(state);
    if (alerts.length && "Notification" in window && Notification.permission === "granted") {
      const key = "budget_alert_notification_" + alerts.map(alert => alert.id).join("-");
      if (sessionStorage.getItem(key) !== "sent") {
        new Notification("Budget App", { body:`${alerts.length} alerte${alerts.length > 1 ? "s" : ""} de prix active${alerts.length > 1 ? "s" : ""}.` });
        sessionStorage.setItem(key, "sent");
      }
    }
  }

  function toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    document.getElementById("toastRegion").appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function openModal(title, html) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = html;
    document.getElementById("modalBackdrop").hidden = false;
  }
  function closeModal() { document.getElementById("modalBackdrop").hidden = true; }

  function projectCard(project) {
    const count = (project.products || []).length;
    return `<article class="card project-card" data-project="${esc(project.id)}" draggable="true">
      <div class="project-cover">${project.cover ? `<img src="${esc(project.cover)}" alt="">` : `<span class="project-cover-placeholder">▦</span>`}</div>
      <div class="project-body">
        <div class="project-title-row"><h3>${esc(project.name)}</h3><button class="more-button" data-project-menu="${esc(project.id)}" aria-label="Options">•••</button></div>
        <p class="project-description">${esc(project.description || "Aucune description")}</p>
        <div class="project-stats"><div><small>${count} produit${count > 1 ? "s" : ""}</small></div><span class="project-total">${formatMoney(Projects.total(project))}</span></div>
      </div>
    </article>`;
  }

  function pageHeader(title, subtitle, actions = "") {
    return `<div class="page-header"><div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}</div>${actions ? `<div class="header-actions">${actions}</div>` : ""}</div>`;
  }

  function renderDashboard() {
    const active = state.projects.filter(p => !p.archived);
    const total = active.reduce((sum,p) => sum + Projects.total(p), 0);
    const items = active.reduce((sum,p) => sum + Calculator.count(p), 0);
    const favorites = allProducts().filter(p => p.favorite).length;
    const alerts = Alerts.get(state).length;
    view.innerHTML = pageHeader("Tableau de bord", "Votre suivi d'achats en temps réel",
      `<button class="btn" id="exportButton">Export</button><button class="btn primary" id="newProjectButton">＋ Nouveau projet</button>`) +
      `<div class="metric-grid">
        <div class="card metric-card"><span class="metric-label">Valeur des projets</span><strong class="metric-value">${formatMoney(total)}</strong><span class="metric-meta">Tous projets actifs</span></div>
        <div class="card metric-card"><span class="metric-label">Produits</span><strong class="metric-value">${items}</strong><span class="metric-meta">${active.length} projet${active.length > 1 ? "s" : ""}</span></div>
        <div class="card metric-card"><span class="metric-label">Favoris</span><strong class="metric-value">${favorites}</strong><span class="metric-meta">Produits suivis</span></div>
        <div class="card metric-card"><span class="metric-label">Alertes prix</span><strong class="metric-value">${alerts}</strong><span class="metric-meta">${alerts ? "Objectifs atteints" : "Aucune alerte"}</span></div>
      </div>
      <section><div class="section-head"><h2>Projets récents</h2><button class="btn small" data-route-link="projects">Voir tous</button></div>
      <div class="project-grid">${active.length ? [...active].sort((a,b) => new Date(b.createdAt)-new Date(a.createdAt)).slice(0,6).map(projectCard).join("") : `<div class="card empty-state" style="grid-column:1/-1"><div class="empty-state-inner"><div class="empty-icon">＋</div><h3>Aucun projet</h3><p>Créez votre premier projet d'achat.</p><button class="btn primary" id="emptyNewProject">Créer un projet</button></div></div>`}</div></section>`;
  }

  function renderProjects() {
    const active = state.projects.filter(p => !p.archived);
    view.innerHTML = pageHeader("Mes projets", `${active.length} projet${active.length > 1 ? "s" : ""} actif${active.length > 1 ? "s" : ""}`,
      `<button class="btn primary" id="newProjectButton">＋ Nouveau projet</button>`) +
      `<div class="toolbar"><input class="search-field" id="projectSearch" placeholder="Rechercher un projet..."><select class="select-field" id="projectSort"><option value="date">Date d'ajout</option><option value="name">Ordre alphabétique</option><option value="price">Prix décroissant</option><option value="custom">Ordre personnalisé</option></select></div>
      <div class="project-grid" id="projectGrid">${active.map(projectCard).join("")}</div>`;
  }

  function renderProject(id) {
    const project = findProject(id);
    if (!project) return renderProjects();
    view.innerHTML = pageHeader(project.name, project.description || "Projet d'achat",
      `<button class="btn" id="editProjectButton">Modifier</button><button class="btn" id="archiveProjectButton">${project.archived ? "Restaurer" : "Archiver"}</button><button class="btn danger" id="deleteProjectButton">Supprimer</button><button class="btn primary" id="addProductButton">＋ Ajouter un produit</button>`) +
      `<div class="layout-2">
        <section class="card section-card"><div class="section-head"><h2>Produits</h2><select class="select-field" id="productSort"><option value="date">Date d'ajout</option><option value="name">Nom</option><option value="price-asc">Prix croissant</option><option value="price-desc">Prix décroissant</option></select></div><div class="table-wrap">${renderProductTable(project)}</div></section>
        <aside class="card calculator"><div class="section-head"><h2>Calculateur</h2></div>
          <div class="calculation-row"><span>Sous-total</span><strong id="calcSubtotal">${formatMoney(Projects.subtotal(project))}</strong></div>
          <div class="calculation-row"><span>Quantités</span><strong>${Calculator.count(project)}</strong></div>
          <label class="calculation-row"><span>Livraison</span><input class="form-control calculator-input" type="number" min="0" step="0.01" data-field="shipping" value="${Number(project.shipping || 0)}"></label>
          <label class="calculation-row"><span>Réduction</span><input class="form-control calculator-input" type="number" min="0" step="0.01" data-field="discount" value="${Number(project.discount || 0)}"></label>
          <label class="calculation-row"><span>Frais supplémentaires</span><input class="form-control calculator-input" type="number" min="0" step="0.01" data-field="extraFees" value="${Number(project.extraFees || 0)}"></label>
          <div class="calculation-row total"><span>Total final</span><strong id="calcTotal">${formatMoney(Projects.total(project))}</strong></div>
        </aside>
      </div>`;
  }

  function renderProductTable(project) {
    if (!project.products?.length) return `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">▦</div><h3>Liste vide</h3><p>Ajoutez votre premier produit.</p></div></div>`;
    return `<table class="data-table"><thead><tr><th>Produit</th><th>Prix</th><th>Qté.</th><th>Catégorie</th><th></th></tr></thead><tbody>${project.products.map(p => `<tr>
      <td><div class="product-cell">${p.image ? `<img class="product-thumb" src="${esc(p.image)}" alt="">` : `<span class="product-thumb">▦</span>`}<div><strong>${esc(p.name)}</strong><br><button class="favorite-button ${p.favorite ? "active" : ""}" data-favorite="${esc(p.id)}" data-project="${esc(project.id)}">${p.favorite ? "★" : "☆"}</button></div></div></td>
      <td><span class="price">${formatMoney(p.price)}</span></td><td>${p.quantity}</td><td>${p.category ? `<span class="category-chip">${esc(p.category)}</span>` : "—"}</td>
      <td><button class="icon-button" data-edit-product="${esc(p.id)}" data-project="${esc(project.id)}" title="Modifier">•••</button></td>
    </tr>`).join("")}</tbody></table>`;
  }

  function renderFavorites() {
    const favorites = allProducts().filter(p => p.favorite);
    view.innerHTML = pageHeader("Favoris", `${favorites.length} produit${favorites.length > 1 ? "s" : ""} enregistré${favorites.length > 1 ? "s" : ""}`) +
      `<section class="card section-card">${favorites.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Produit</th><th>Projet</th><th>Prix</th><th>Offres</th></tr></thead><tbody>${favorites.map(p => `<tr><td><div class="product-cell">${p.image ? `<img class="product-thumb" src="${esc(p.image)}" alt="">` : `<span class="product-thumb">▦</span>`}<strong>${esc(p.name)}</strong></div></td><td>${esc(p.projectName)}</td><td class="price">${formatMoney(p.price)}</td><td>${p.offers?.length || 0}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">☆</div><h3>Aucun favori</h3><p>Ajoutez une étoile à vos produits préférés.</p></div></div>`}</section>`;
  }

  function renderAlerts() {
    const alerts = Alerts.get(state);
    view.innerHTML = pageHeader("Alertes", "Produits ayant atteint votre prix cible") +
      `<section class="card section-card">${alerts.length ? alerts.map(a => `<div class="alert-card"><div class="alert-icon">↓</div><div style="flex:1"><strong>${esc(a.product)}</strong><div class="offer-meta">${esc(a.project)} · Cible ${formatMoney(a.targetPrice)}</div></div><strong class="price">${formatMoney(a.price)}</strong></div>`).join("") : `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">◷</div><h3>Aucune alerte active</h3><p>Définissez un prix cible lors de l'ajout d'un produit.</p></div></div>`}</section>`;
  }

  function renderArchives() {
    const archived = state.projects.filter(p => p.archived);
    view.innerHTML = pageHeader("Archives", "Projets archivés") +
      `<div class="project-grid">${archived.length ? archived.map(projectCard).join("") : `<div class="card empty-state" style="grid-column:1/-1"><div class="empty-state-inner"><div class="empty-icon">▣</div><h3>Archives vide</h3><p>Vos anciens projets apparaîtront ici.</p></div></div>`}</div>`;
  }

  function renderSearch() {
    view.innerHTML = pageHeader("Recherche", "Recherche de produits et comparaison d'offres") +
      `<section class="card section-card"><div class="toolbar"><input class="search-field" id="internetSearch" placeholder="Ex. Carte graphique RTX 4070..." style="flex:1"><select class="select-field" id="searchCategory"><option value="all">Tous les types</option><option value="Neuf">Neuf</option><option value="Occasion">Occasion</option></select><button class="btn primary" id="runSearch">Rechercher</button></div><div id="searchResults"></div></section>`;
  }

  function renderAccount() {
    const user = Auth.getUser();
    const syncPending = localStorage.getItem("budget_sync_pending") === "true";
    const supabaseStatus = BudgetSupabase.configured
      ? `<div class="status-card active"><span class="status-dot"></span><div class="status-copy"><strong>Supabase activé</strong><small>${esc(BudgetSupabase.config.url)} · ${syncPending ? "Synchronisation en attente" : "Données synchronisées"}</small></div></div>`
      : `<div class="status-card"><span class="status-dot"></span><div class="status-copy"><strong>Mode local</strong><small>Aucun projet cloud configuré</small></div></div>`;
    view.innerHTML = pageHeader("Compte", "Profil, sauvegarde et données") +
      `<div class="layout-2">
        <section class="card section-card"><div class="section-head"><h2>Compte utilisateur</h2></div>${user ? `<p>Connecté en tant que <strong>${esc(user.email)}</strong></p><button class="btn danger" id="logoutButton">Se déconnecter</button>` : `<form id="authForm" class="form-grid"><input type="hidden" name="mode" value="signup"><div class="form-field"><label>Nom</label><input class="form-control" name="name" value="Tom" required></div><div class="form-field"><label>E-mail</label><input class="form-control" type="email" name="email" placeholder="vous@example.com" required></div><div class="form-field full"><label>Mot de passe</label><input class="form-control" type="password" name="password" minlength="6" value="" placeholder="Minimum 6 caractères"></div><div class="form-field full" style="display:flex;flex-direction:row;flex-wrap:wrap;gap:8px"><button class="btn primary" type="submit" name="mode" value="signup">Créer un compte</button><button class="btn" type="submit" name="mode" value="signin">Se connecter</button><button class="btn" type="submit" name="mode" value="reset">Réinitialiser le mot de passe</button></div></form>`}</section>
        <section class="card section-card"><div class="section-head"><h2>Données et appareil</h2></div><div style="display:grid;gap:9px"><button class="btn" id="exportButtonAccount">Exporter les données JSON</button><button class="btn" id="exportCsvButton">Exporter les produits CSV</button><button class="btn" id="importButtonAccount">Importer une sauvegarde</button><button class="btn" id="notificationsButton" ${!("Notification" in window) ? "disabled" : ""}>Activer les alertes navigateur</button><button class="btn" id="installAppButton" ${deferredInstallPrompt ? "" : "disabled"}>Installer l'application</button><button class="btn" id="syncLogButton" ${BudgetSupabase.configured ? "" : "disabled"}>Historique de synchronisation</button><button class="btn" id="resetLocalButton">Réinitialiser les données locales</button><button class="btn danger" id="deleteCloudButton" ${BudgetSupabase.configured ? "" : "disabled"}>Supprimer les données cloud</button><input type="file" id="importFile" accept="application/json" hidden></div></section>
      </div>
      <section class="card section-card" style="margin-top:18px"><div class="section-head"><h2>Configuration Supabase</h2></div>${supabaseStatus}<form id="supabaseForm" class="form-grid"><div class="form-field"><label>URL du projet</label><input class="form-control" name="url" value="${esc(BudgetSupabase.config?.url || "")}" placeholder="https://xxxxx.supabase.co" required></div><div class="form-field"><label>Clé anonyme</label><input class="form-control" name="key" type="password" value="${esc(BudgetSupabase.config?.anonKey || "")}" placeholder="Clé publique (anon)" required></div><div class="form-field full" style="display:flex;flex-direction:row;flex-wrap:wrap;gap:8px"><button class="btn primary" type="submit">Activer Supabase</button><button class="btn" type="button" id="testSupabaseButton" ${BudgetSupabase.configured ? "" : "disabled"}>Tester la connexion</button><button class="btn" type="button" id="copyRedirectButton">Copier l’URL de retour</button><button class="btn danger" type="button" id="resetSupabaseButton" ${BudgetSupabase.configured ? "" : "disabled"}>Désactiver</button></div></form><p class="offer-meta">Dans Supabase : exécutez d’abord <strong>supabase.sql</strong>, puis ajoutez l’URL GitHub Pages copiée ci-dessus dans Authentication → URL Configuration → Redirect URLs.</p></section>`;
  }

  function openProjectModal(project) {
    const edit = Boolean(project);
    openModal(edit ? "Modifier le projet" : "Nouveau projet", `<form id="projectForm" class="form-grid">
      <div class="form-field full"><label>Nom du projet</label><input class="form-control" name="name" value="${esc(project?.name || "")}" required></div>
      <div class="form-field full"><label>Description</label><textarea class="form-control" name="description">${esc(project?.description || "")}</textarea></div>
      <div class="form-field full"><label>Image de couverture (URL)</label><input class="form-control" name="cover" type="url" value="${esc(project?.cover || "")}" placeholder="https://..."></div>
      <div class="form-field full" style="flex-direction:row;justify-content:space-between"><div>${edit ? `<button type="button" class="btn danger" id="deleteProjectModalButton">Supprimer</button>` : ""}</div><div style="display:flex;gap:8px"><button type="button" class="btn" id="cancelModal">Annuler</button><button type="submit" class="btn primary">${edit ? "Enregistrer" : "Créer le projet"}</button></div></div>
    </form>`);
    document.getElementById("projectForm").onsubmit = event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      if (edit) {
        Object.assign(project, { name:data.get("name").trim(), description:data.get("description").trim(), cover:data.get("cover").trim(), updatedAt:new Date().toISOString() });
      } else {
        state.projects.push(Projects.create({ name:data.get("name").trim(), description:data.get("description").trim(), cover:data.get("cover").trim(), products:[] }));
      }
      save(); closeModal(); toast(edit ? "Projet enregistré" : "Projet créé"); Navigation.go(edit ? "project" : "projects", edit ? {id:project.id} : {});
    };
    if (edit) document.getElementById("deleteProjectModalButton").onclick = () => {
      if (!confirm(`Supprimer définitivement « ${project.name} » ?`)) return;
      state.projects = state.projects.filter(p => p.id !== project.id);
      save(); closeModal(); toast("Projet supprimé"); Navigation.go("projects");
    };
  }

  function openProductModal(project, product) {
    const edit = Boolean(product);
    openModal(edit ? "Modifier le produit" : "Ajouter un produit", `<form id="productForm" class="form-grid">
      <div class="form-field full"><label>Nom</label><input class="form-control" name="name" value="${esc(product?.name || "")}" required></div>
      <div class="form-field"><label>Prix unitaire (€)</label><input class="form-control" name="price" type="number" min="0" step="0.01" value="${Number(product?.price || 0)}" required></div>
      <div class="form-field"><label>Quantité</label><input class="form-control" name="quantity" type="number" min="1" step="1" value="${Number(product?.quantity || 1)}" required></div>
      <div class="form-field"><label>Catégorie</label><input class="form-control" name="category" value="${esc(product?.category || "")}" placeholder="Manga, High-tech..."></div>
      <div class="form-field"><label>Prix cible (€)</label><input class="form-control" name="targetPrice" type="number" min="0" step="0.01" value="${Number(product?.targetPrice || 0)}"></div>
      <div class="form-field full"><label>Image (URL ou fichier)</label><input class="form-control" name="image" type="url" value="${esc(product?.image || "")}" placeholder="https://..."><input class="form-control" name="imageFile" type="file" accept="image/*" style="margin-top:8px"></div>
      <div class="form-field full"><label>Lien du produit</label><input class="form-control" name="url" type="url" value="${esc(product?.url || "")}" placeholder="https://..."></div>
      <div class="form-field full" style="flex-direction:row;justify-content:space-between"><div>${edit ? `<button type="button" class="btn danger" id="deleteProductButton">Supprimer</button>` : ""}</div><div style="display:flex;gap:8px"><button type="button" class="btn" id="cancelModal">Annuler</button><button type="submit" class="btn primary">${edit ? "Enregistrer" : "Ajouter"}</button></div></div>
    </form>`);
    document.getElementById("productForm").onsubmit = async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const values = { name:data.get("name").trim(), price:Number(data.get("price")), quantity:Number(data.get("quantity")), category:data.get("category").trim(), targetPrice:Number(data.get("targetPrice")), image:data.get("image").trim(), url:data.get("url").trim() };
      const imageFile = data.get("imageFile");
      if (imageFile instanceof File && imageFile.size > 0) {
        if (BudgetSupabase.configured) {
          try {
            values.image = await BudgetSupabase.uploadImage(imageFile);
          } catch (error) {
            toast(error.message || "Échec de l'import Supabase");
            values.image = await new Promise(resolve => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.readAsDataURL(imageFile);
            });
          }
        } else {
          values.image = await new Promise(resolve => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(imageFile);
          });
        }
      }
      if (edit) {
        if (product.price !== values.price) {
          product.history = product.history || [];
          product.history.push({ price: values.price, date: new Date().toISOString() });
        }
        Object.assign(product, values);
      } else {
        project.products.push(Products.create(values));
      }
      save(); closeModal(); toast(edit ? "Produit enregistré" : "Produit ajouté"); renderProject(project.id);
    };
    if (edit) document.getElementById("deleteProductButton").onclick = () => {
      if (!confirm("Supprimer ce produit ?")) return;
      if (product.image) BudgetSupabase.deleteSignedImage(product.image);
      project.products = project.products.filter(p => p.id !== product.id);
      save(); closeModal(); toast("Produit supprimé"); renderProject(project.id);
    };
  }

  function renderPriceChart(product) {
    const points = (product.history?.length ? product.history : [{price:product.price,date:new Date().toISOString()}]).slice(-12);
    if (points.length < 2) {
      return `<div class="chart" style="height:170px;display:grid;place-items:center;color:var(--muted);margin-bottom:12px">Historique insuffisant</div>`;
    }
    const width = 560;
    const height = 170;
    const padding = 24;
    const prices = points.map(p => Number(p.price || 0));
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const range = max - min || 1;
    const coordinates = prices.map((price, index) => {
      const x = padding + index * ((width - padding * 2) / (prices.length - 1));
      const y = height - padding - ((price - min) / range) * (height - padding * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `<div class="chart" style="margin-bottom:12px"><svg viewBox="0 0 ${width} ${height}" width="100%" height="170" role="img" aria-label="Historique des prix">
      <polyline points="${coordinates.join(" ")}" fill="none" stroke="var(--primary)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      ${coordinates.map((point, index) => `<circle cx="${point.split(",")[0]}" cy="${point.split(",")[1]}" r="5" fill="var(--surface)" stroke="var(--primary)" stroke-width="3"><title>${esc(formatMoney(prices[index]))}</title></circle>`).join("")}
    </svg></div>`;
  }

  function openOfferModal(project, product) {
    const lowest = Products.lowestOffer(product);
    const chart = renderPriceChart(product);
    openModal("Comparer les offres", `${chart}<div class="offer-list">${(product.offers || []).length ? product.offers.map(o => `<div class="offer-row ${lowest && o === lowest ? "lowest" : ""}"><div><div class="offer-seller">${esc(o.seller)} ${lowest && o === lowest ? "· Meilleure offre" : ""}</div><div class="offer-meta">Vérifiée le ${esc(o.checked || "—")}</div></div><strong>${formatMoney(Number(o.price) + Number(o.shipping || 0))}</strong><div class="offer-actions">${o.url ? `<a class="btn small" href="${esc(o.url)}" target="_blank" rel="noopener">Voir</a>` : ""}</div></div>`).join("") : `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">⌕</div><h3>Aucune offre</h3><p>Ajoutez une offre pour commencer la comparaison.</p></div></div>`}</div>
      <form id="offerForm" class="form-grid" style="margin-top:16px"><div class="form-field"><label>Vendeur</label><input class="form-control" name="seller" required></div><div class="form-field"><label>Prix (€)</label><input class="form-control" name="price" type="number" min="0" step="0.01" required></div><div class="form-field"><label>Livraison (€)</label><input class="form-control" name="shipping" type="number" min="0" step="0.01" value="0"></div><div class="form-field"><label>Lien</label><input class="form-control" name="url" type="url"></div><div class="form-field full"><button class="btn primary" type="submit">Ajouter l'offre</button></div></form>`);
    document.getElementById("offerForm").onsubmit = event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      product.offers = product.offers || [];
      product.offers.push({seller:data.get("seller").trim(),price:Number(data.get("price")),shipping:Number(data.get("shipping")),url:data.get("url").trim(),checked:new Date().toISOString().slice(0,10)});
      const nextPrice = Number(data.get("price"));
      if (nextPrice !== product.price) {
        product.history = product.history || [];
        product.history.push({price:nextPrice,date:new Date().toISOString()});
        product.price = nextPrice;
      }
      save(); closeModal(); toast("Offre ajoutée"); renderProject(project.id);
    };
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "budget-app-sauvegarde.json"; a.click();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const rows = [["Projet","Produit","Catégorie","Prix","Quantité","Favori","Prix cible","Lien"]];
    state.projects.forEach(project => {
      (project.products || []).forEach(product => rows.push([
        project.name, product.name, product.category || "", product.price, product.quantity,
        product.favorite ? "Oui" : "Non", product.targetPrice || "", product.url || ""
      ]));
    });
    const csv = rows.map(row => row.map(value => `"${String(value ?? "").replaceAll('"','""')}"`).join(";")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "budget-app-produits.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function routeTo(route, params) {
    document.getElementById("sidebar").classList.remove("open");
    if (route === "dashboard") renderDashboard();
    else if (route === "projects") renderProjects();
    else if (route === "project") renderProject(params.id);
    else if (route === "favorites") renderFavorites();
    else if (route === "alerts") renderAlerts();
    else if (route === "archives") renderArchives();
    else if (route === "search") renderSearch();
    else if (route === "account") renderAccount();
  }

  window.addEventListener("budget:navigate", event => routeTo(event.detail.route, event.detail.params));
  document.querySelectorAll("[data-route]").forEach(el => el.addEventListener("click", () => Navigation.go(el.dataset.route)));
  document.getElementById("modalClose").onclick = closeModal;
  document.getElementById("modalBody").onclick = event => {
    if (event.target.closest("#cancelModal")) closeModal();
  };
  document.getElementById("modalBackdrop").onclick = event => { if (event.target === event.currentTarget) closeModal(); };
  document.getElementById("menuButton").onclick = () => document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("themeToggle").onclick = () => {
    document.body.classList.toggle("dark");
    const dark = document.body.classList.contains("dark");
    localStorage.setItem("budget_theme", dark ? "dark" : "light");
    document.getElementById("themeIcon").textContent = dark ? "☀" : "☾";
    document.getElementById("themeLabel").textContent = dark ? "Mode clair" : "Mode sombre";
  };
  if (localStorage.getItem("budget_theme") === "dark") document.getElementById("themeToggle").click();

  view.addEventListener("click", event => {
    const routeLink = event.target.closest("[data-route-link]");
    if (routeLink) Navigation.go(routeLink.dataset.routeLink);
    if (event.target.closest("#newProjectButton, #emptyNewProject")) openProjectModal(null);
    const card = event.target.closest(".project-card");
    if (card && !event.target.closest("[data-project-menu]")) {
      const id = card.dataset.project;
      const project = findProject(id);
      Navigation.go(project?.archived ? "archives" : "project", { id });
    }
    const projectMenu = event.target.closest("[data-project-menu]");
    if (projectMenu) {
      event.stopPropagation();
      const project = findProject(projectMenu.dataset.projectMenu);
      openProjectModal(project);
    }
    if (event.target.closest("#editProjectButton")) {
      const project = findProject(Navigation.route === "project" ? document.querySelector(".project-card")?.dataset.project : null);
      const id = [...state.projects].find(p => p.name === document.querySelector(".page-header h1")?.textContent)?.id;
      openProjectModal(findProject(id));
    }
    if (event.target.closest("#addProductButton")) {
      const title = document.querySelector(".page-header h1")?.textContent;
      openProductModal(state.projects.find(p => p.name === title), null);
    }
    const editProduct = event.target.closest("[data-edit-product]");
    if (editProduct) {
      const project = findProject(editProduct.dataset.project);
      const product = project.products.find(p => p.id === editProduct.dataset.editProduct);
      openModal("Options du produit", `<div class="header-actions"><button class="btn" id="editProductAction">Modifier</button><button class="btn" id="offersProductAction">Comparer les offres</button><button class="btn" id="deleteProductAction">Supprimer</button></div>`);
      document.getElementById("editProductAction").onclick = () => openProductModal(project, product);
      document.getElementById("offersProductAction").onclick = () => openOfferModal(project, product);
      document.getElementById("deleteProductAction").onclick = () => {
        if (confirm("Supprimer ce produit ?")) {
          if (product.image) BudgetSupabase.deleteSignedImage(product.image);
          project.products = project.products.filter(p => p.id !== product.id);
          save(); closeModal(); renderProject(project.id); toast("Produit supprimé");
        }
      };
    }
    const fav = event.target.closest("[data-favorite]");
    if (fav) {
      const project = findProject(fav.dataset.project);
      const product = project.products.find(p => p.id === fav.dataset.favorite);
      product.favorite = !product.favorite; save(); renderProject(project.id); toast(product.favorite ? "Ajouté aux favoris" : "Retiré des favoris");
    }
    if (event.target.closest("#archiveProjectButton")) {
      const title = document.querySelector(".page-header h1")?.textContent;
      const project = state.projects.find(p => p.name === title);
      if (project) {
        project.archived = !project.archived; save();
        toast(project.archived ? "Projet archivé" : "Projet restauré");
        Navigation.go(project.archived ? "archives" : "project", {id:project.id});
      }
    }
    if (event.target.closest("#deleteProjectButton")) {
      const title = document.querySelector(".page-header h1")?.textContent;
      const project = state.projects.find(p => p.name === title);
      if (project && confirm(`Supprimer définitivement « ${project.name} » ?`)) {
        state.projects = state.projects.filter(p => p.id !== project.id);
        save();
        toast("Projet supprimé");
        Navigation.go("projects");
      }
    }
    if (event.target.closest("#exportButton, #exportButtonAccount")) exportData();
    if (event.target.closest("#exportCsvButton")) exportCsv();
    if (event.target.closest("#importButtonAccount")) document.getElementById("importFile").click();
    if (event.target.closest("#logoutButton")) {
      if (BudgetSupabase.configured) BudgetSupabase.signOut();
      Auth.signOut();
      refreshUser();
      toast("Compte déconnecté");
      renderAccount();
    }
    if (event.target.closest("#testSupabaseButton")) {
      const button = event.target.closest("#testSupabaseButton");
      button.disabled = true;
      button.textContent = "Test en cours...";
      BudgetSupabase.testConnection().then(() => toast("Connexion Supabase réussie")).catch(error => toast(error.message || "Échec de la connexion")).finally(() => {
        button.disabled = false;
        button.textContent = "Tester la connexion";
      });
    }
    if (event.target.closest("#copyRedirectButton")) {
      const redirectUrl = `${window.location.origin}${window.location.pathname}`;
      navigator.clipboard?.writeText(redirectUrl).then(() => toast("URL copiée : " + redirectUrl)).catch(() => {
        prompt("URL de retour à ajouter dans Supabase :", redirectUrl);
      });
    }
    if (event.target.closest("#notificationsButton")) {
      if (!("Notification" in window)) return;
      Notification.requestPermission().then(permission => {
        toast(permission === "granted" ? "Alertes navigateur activées" : "Autorisation refusée");
      });
    }
    if (event.target.closest("#installAppButton") && deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      deferredInstallPrompt.userChoice.finally(() => {
        deferredInstallPrompt = null;
        renderAccount();
      });
    }
    if (event.target.closest("#resetLocalButton")) {
      if (!confirm("Effacer toutes les données locales ? Un export est recommandé.")) return;
      localStorage.removeItem(stateKey);
      localStorage.removeItem("budget_sync_pending");
      state = loadState();
      save();
      toast("Données locales réinitialisées");
      Navigation.go("dashboard");
    }
    if (event.target.closest("#deleteCloudButton")) {
      if (!confirm("Supprimer définitivement les données cloud de votre compte ?")) return;
      BudgetSupabase.deleteUserState().then(() => {
        toast("Données cloud supprimées");
        renderAccount();
      }).catch(error => toast(error.message || "Suppression cloud impossible"));
    }
    if (event.target.closest("#syncLogButton")) {
      BudgetSupabase.getSyncLog().then(logs => {
        openModal("Historique de synchronisation", logs.length
          ? `<div class="offer-list">${logs.map(log => `<div class="alert-card"><div class="alert-icon">${log.status === "alert" ? "!" : "✓"}</div><div><strong>${esc(log.status)}</strong><div class="offer-meta">${esc(log.message || "Aucun détail")}</div><div class="offer-meta">${esc(new Date(log.created_at).toLocaleString("fr-FR"))}</div></div></div>`).join("")}</div>`
          : `<div class="empty-state"><div class="empty-state-inner"><div class="empty-icon">✓</div><h3>Aucun historique</h3><p>Les prochaines synchronisations apparaîtront ici.</p></div></div>`);
      }).catch(error => toast(error.message || "Historique indisponible"));
    }
    if (event.target.closest("#resetSupabaseButton")) {
      if (!confirm("Désactiver Supabase ? Les données locales resteront disponibles.")) return;
      BudgetSupabase.resetConfig();
      Auth.signOut();
      refreshUser();
      toast("Supabase désactivé");
      renderAccount();
    }
    if (event.target.closest("#runSearch")) {
      const term = document.getElementById("internetSearch").value.trim();
      if (!term) return;
      const result = ProductSearch.query(term);
      const category = document.getElementById("searchCategory").value;
      const sources = result.sources.filter(source => category === "all" || source.category === category);
      const region = document.getElementById("searchResults");
      region.innerHTML = `<div class="alert-card"><div class="alert-icon">⌕</div><div><strong>Recherche « ${esc(term)} »</strong><p class="offer-meta">${esc(result.message)}</p></div></div>
        <div class="project-grid" style="margin-top:14px">${sources.map(source => `<article class="card section-card" style="padding:16px">
          <div class="section-head"><div><span class="category-chip">${esc(source.category)}</span><h3 style="margin:8px 0 0">${esc(source.name)}</h3></div><span class="offer-meta">${esc(source.site)}</span></div>
          <a class="btn primary" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">Voir les offres</a>
        </article>`).join("")}</div>`;
      if (BudgetSupabase.configured) {
        BudgetSupabase.liveSearch(term, category).then(live => {
          const liveResults = live?.results || [];
          if (!liveResults.length) {
            toast("Aucun prix live trouvé. Les liens officiels restent disponibles.");
            return;
          }
          region.insertAdjacentHTML("beforeend", `<div class="section-head" style="margin-top:20px"><h2>Résultats live</h2></div><div class="offer-list">${liveResults.map(item => `<div class="offer-row"><div><div class="offer-seller">${esc(item.title)}</div><div class="offer-meta">${esc(item.source)} · ${esc(item.category)} · Vérifié le ${esc(item.checked || new Date().toISOString().slice(0,10))}</div></div><strong>${esc(item.price || "Prix à vérifier")}</strong><a class="btn small" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Voir</a></div>`).join("")}</div>`);
        }).catch(error => toast(error.message || "Recherche live indisponible"));
      }
    }
  });

  view.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target.id === "internetSearch") {
      event.preventDefault();
      document.getElementById("runSearch")?.click();
    }
  });

  view.addEventListener("input", event => {
    if (event.target.classList.contains("calculator-input")) {
      const title = document.querySelector(".page-header h1")?.textContent;
      const project = state.projects.find(p => p.name === title);
      if (!project) return;
      project[event.target.dataset.field] = Number(event.target.value || 0);
      document.getElementById("calcSubtotal").textContent = formatMoney(Projects.subtotal(project));
      document.getElementById("calcTotal").textContent = formatMoney(Projects.total(project));
      save();
    }
    if (event.target.id === "projectSearch") {
      const term = event.target.value.toLocaleLowerCase("fr");
      const grid = document.getElementById("projectGrid");
      if (grid) {
        grid.innerHTML = state.projects.filter(p => !p.archived && (`${p.name} ${p.description || ""}`).toLocaleLowerCase("fr").includes(term)).map(projectCard).join("");
      }
    }
  });

  let draggedProjectId = null;
  view.addEventListener("dragstart", event => {
    const card = event.target.closest(".project-card");
    if (!card) return;
    draggedProjectId = card.dataset.project;
  });
  view.addEventListener("dragover", event => {
    if (event.target.closest(".project-card")) event.preventDefault();
  });
  view.addEventListener("drop", event => {
    const targetCard = event.target.closest(".project-card");
    if (!targetCard || !draggedProjectId || targetCard.dataset.project === draggedProjectId) return;
    event.preventDefault();
    const fromIndex = state.projects.findIndex(p => p.id === draggedProjectId);
    const toIndex = state.projects.findIndex(p => p.id === targetCard.dataset.project);
    if (fromIndex < 0 || toIndex < 0) return;
    const [moved] = state.projects.splice(fromIndex, 1);
    state.projects.splice(toIndex, 0, moved);
    state.projects.forEach((project, index) => project.customOrder = String(index).padStart(4, "0"));
    save();
    renderProjects();
    toast("Ordre personnalisé enregistré");
  });

  view.addEventListener("change", event => {
    if (event.target.id === "projectSort") {
      const grid = document.getElementById("projectGrid");
      let projects = state.projects.filter(p => !p.archived);
      if (event.target.value === "name") projects.sort((a,b) => a.name.localeCompare(b.name, "fr"));
      if (event.target.value === "price") projects.sort((a,b) => Projects.total(b) - Projects.total(a));
      if (event.target.value === "date") projects.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
      if (event.target.value === "custom") projects.sort((a,b) => (a.customOrder || "").localeCompare(b.customOrder || "", "fr"));
      grid.innerHTML = projects.map(projectCard).join("");
    }
    if (event.target.id === "productSort") {
      const title = document.querySelector(".page-header h1")?.textContent;
      const project = state.projects.find(p => p.name === title);
      if (!project) return;
      let products = [...project.products];
      if (event.target.value === "name") products.sort((a,b) => a.name.localeCompare(b.name, "fr"));
      if (event.target.value === "price-asc") products.sort((a,b) => a.price - b.price);
      if (event.target.value === "price-desc") products.sort((a,b) => b.price - a.price);
      if (event.target.value === "date") products.sort((a,b) => new Date(b.addedAt) - new Date(a.addedAt));
      const table = document.querySelector(".table-wrap");
      table.innerHTML = renderProductTable({...project, products});
    }
  });

  view.addEventListener("submit", event => {
    if (event.target.id === "authForm") {
      event.preventDefault();
      const data = new FormData(event.target);
      const name = data.get("name").trim();
      const email = data.get("email").trim();
      const password = data.get("password");
      const mode = event.submitter?.value || "signup";
      if (BudgetSupabase.configured) {
        if (mode === "reset") {
          BudgetSupabase.resetPassword(email).then(() => {
            toast("E-mail de réinitialisation envoyé");
          }).catch(error => toast(error.message || "Impossible d'envoyer l'e-mail"));
          return;
        }
        const authRequest = mode === "signin"
          ? BudgetSupabase.signIn(email, password)
          : BudgetSupabase.signUp(email, password, name);
        authRequest.then(async user => {
          const profile = { id:user.id, name:user.user_metadata?.name || name, email:user.email };
          localStorage.setItem(Auth.key, JSON.stringify(profile));
          refreshUser(); toast(mode === "signin" ? "Connexion réussie" : "Compte créé dans Supabase"); renderAccount();
          const cloudState = await BudgetSupabase.syncLoad();
          if (cloudState?.projects) {
            const cloudRevision = Number(cloudState.revision || 0);
            if (cloudRevision >= Number(state.revision || 0)) {
              state = cloudState;
              localStorage.setItem(stateKey, JSON.stringify(state));
            }
            save();
            Navigation.go("dashboard");
          }
        }).catch(error => toast(error.message || "Erreur Supabase"));
      } else {
        if (mode === "reset") {
          toast("Configurez Supabase pour recevoir un e-mail de réinitialisation");
          return;
        }
        const profile = mode === "signin" ? Auth.signIn(email) : Auth.signUp(name, email);
        save(); refreshUser(); toast(mode === "signin" ? "Compte local ouvert" : "Compte local créé"); renderAccount();
      }
    }
    if (event.target.id === "supabaseForm") {
      event.preventDefault();
      const data = new FormData(event.target);
      const submitButton = event.target.querySelector("button[type=submit]");
      submitButton.disabled = true;
      submitButton.textContent = "Activation...";
      BudgetSupabase.saveConfig(data.get("url"), data.get("key")).then(async client => {
        if (!client) throw new Error("Le SDK Supabase n'a pas pu être chargé.");
        await BudgetSupabase.testConnection();
        toast("Supabase activé");
        save();
        renderAccount();
        const cloudState = await BudgetSupabase.syncLoad();
        if (cloudState?.projects) {
          if (Number(cloudState.revision || 0) >= Number(state.revision || 0)) {
            state = cloudState;
            localStorage.setItem(stateKey, JSON.stringify(state));
            toast("Données cloud chargées");
          } else {
            toast("Données locales plus récentes conservées");
          }
        }
      }).catch(error => {
        toast(error.message || "Configuration Supabase invalide");
        if (BudgetSupabase.configured) renderAccount();
      }).finally(() => {
        submitButton.disabled = false;
        submitButton.textContent = "Activer Supabase";
      });
    }
  });

  view.addEventListener("change", event => {
    if (event.target.id === "importFile") {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!Array.isArray(imported.projects)) throw new Error("Format invalide");
          state = imported; save(); toast("Sauvegarde importée"); Navigation.go("dashboard");
        } catch (_) { toast("Fichier invalide"); }
      };
      reader.readAsText(file);
    }
  });

  window.addEventListener("online", () => {
    if (!localStorage.getItem("budget_sync_pending")) return;
    BudgetSupabase.syncSave(state).then(synced => {
      if (synced) {
        localStorage.removeItem("budget_sync_pending");
        toast("Synchronisation cloud terminée");
        refreshUser();
      }
    }).catch(error => console.warn("Nouvelle tentative impossible:", error.message || error));
  });

  BudgetSupabase.initialize().then(async client => {
    if (client) {
      const session = await BudgetSupabase.getSession();
      if (session) {
        const profile = { id:session.user.id, name:session.user.user_metadata?.name || "Utilisateur", email:session.user.email };
        localStorage.setItem(Auth.key, JSON.stringify(profile));
        try {
          const cloudState = await BudgetSupabase.syncLoad();
          if (cloudState?.projects) {
            const cloudRevision = Number(cloudState.revision || 0);
            const localRevision = Number(state.revision || 0);
            if (cloudRevision >= localRevision) {
              state = cloudState;
              localStorage.setItem(stateKey, JSON.stringify(state));
            }
          }
        } catch (error) {
          console.warn("Chargement cloud indisponible:", error.message || error);
        }
      }
    }
  }).finally(() => {
    refreshUser();
    routeTo("dashboard", {});
  });
})();
