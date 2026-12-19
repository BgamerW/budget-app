window.Auth = {
  key: "budget_user",
  getUser() {
    try { return JSON.parse(localStorage.getItem(this.key)) || null; } catch (_) { return null; }
  },
  session() { return this.getUser(); },
  signUp(name, email) {
    const user = { id: "local-" + Date.now(), name: name.trim(), email: email.trim().toLowerCase() };
    localStorage.setItem(this.key, JSON.stringify(user));
    return user;
  },
  signIn(email) {
    const user = this.getUser() || { id: "local-user", name: "Utilisateur", email: email.trim().toLowerCase() };
    user.email = email.trim().toLowerCase();
    localStorage.setItem(this.key, JSON.stringify(user));
    return user;
  },
  signOut() { localStorage.removeItem(this.key); }
};
