fetch("https://openrouter.ai/api/v1/chat/completions", {
  method: "POST",
  headers: {
    "Authorization": "Bearer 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",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    model: "google/gemma-3-27b-it:free",
    messages: [{role: "user", content: "Hello"}],
    response_format: { type: "json_object" }
  })
}).then(res => res.json()).then(console.log).catch(console.error);
