try { const t = JSON.parse(localStorage.getItem('oddball') || '{}').theme; if (t) document.documentElement.dataset.theme = t; } catch {}
