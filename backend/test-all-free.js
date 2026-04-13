const apiKey = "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";

async function main() {
  const res = await fetch("https://openrouter.ai/api/v1/models");
  const data = await res.json();
  const freeModels = data.data.filter(m => m.id.endsWith(":free")).map(m => m.id);

  for (const model of freeModels) {
    console.log("Testing:", model);
    try {
      const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: model,
          messages: [{role: "user", content: "Say OK. respond with JSON like { \"response\": \"OK\" }"}],
          response_format: { type: "json_object" }
        })
      });
      const d = await resp.json();
      if (!d.error) {
        console.log("✅ Working:", model);
        return;
      } else {
        console.log("❌ Error:", d.error.message.substring(0, 100));
      }
    } catch(e) {
      console.log("❌ Failed to fetch:", e.message);
    }
    await new Promise(r => setTimeout(r, 1000));
  }
}

main();
