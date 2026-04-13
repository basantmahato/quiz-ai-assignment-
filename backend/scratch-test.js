const { loadEnv } = require("./src/config/env");
const env = loadEnv();

async function test(model) {
  const url = `${env.geminiBaseUrl}chat/completions`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${env.geminiApiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: "user", content: "hello" }]
      })
    });
    const text = await res.text();
    console.log(`Model: ${model} -> Status:`, res.status, text.slice(0, 150));
  } catch (err) {
    console.error("Error:", err);
  }
}
async function run() {
  await test("gemini-1.5-pro");
}
run();
