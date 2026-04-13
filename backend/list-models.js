fetch("https://openrouter.ai/api/v1/models").then(r => r.json()).then(d => d.data.filter(m => m.id.endsWith(":free")).map(m => m.id)).then(console.log);
