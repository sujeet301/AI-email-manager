// Applies the saved theme before first paint (dark is the default). Kept as a static file so a strict CSP can forbid inline scripts.
try { if (localStorage.getItem('theme') === 'light') document.documentElement.classList.remove('dark'); } catch (e) { /* storage blocked */ }
