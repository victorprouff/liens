export const RESERVED_USERNAMES = new Set([
  // App routes
  "privacy", "login", "register", "verify", "dashboard", "api", "premium", "legal", "terms", "refund",
  "pricing", "tarifs", "cgv", "billing", "checkout", "subscription",
  // Environment subdomains (dev.liens.app, …)
  "dev", "develop", "staging", "preview", "test", "sandbox",
  // Common web conventions
  "www", "mail", "email", "smtp", "ftp",
  "admin", "administrator", "root", "superuser",
  "static", "assets", "images", "uploads", "public", "files",
  "status", "health", "ping",
  "support", "help", "contact", "about", "terms", "legal", "security",
  "blog", "docs", "faq", "news",
  "me", "user", "account", "profile", "settings",
]);
