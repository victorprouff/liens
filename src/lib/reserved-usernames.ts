export const RESERVED_USERNAMES = new Set([
  // App routes
  "privacy", "login", "register", "verify", "forgot-password", "reset-password", "confirm-email", "dashboard", "api", "premium", "legal", "terms", "refund",
  "exemples", "examples", "pour", "alternative-linktree", "pricing", "tarifs", "cgv", "billing", "checkout", "subscription",
  // Metadata files served at the root (OG image, icons…)
  "opengraph-image", "twitter-image", "icon", "apple-icon", "manifest", "sitemap", "robots", "llms",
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
