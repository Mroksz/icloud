const assert = require("node:assert/strict");
const test = require("node:test");

const { askGemini, extractGeminiText } = require("../ai");

test("extractGeminiText joins text parts", () => {
    assert.equal(
        extractGeminiText({ candidates: [{ content: { parts: [{ text: "Hola " }, { text: "mundo" }] } }] }),
        "Hola mundo"
    );
});

test("askGemini requires an API key", async () => {
    await assert.rejects(
        () => askGemini({ apiKey: "", prompt: "Hola" }),
        error => error.code === "AI_NOT_CONFIGURED"
    );
});

test("askGemini sends history and returns text", async () => {
    let request;
    const answer = await askGemini({
        apiKey: "test-key",
        model: "gemini-test",
        prompt: "¿Y luego?",
        history: [{ role: "user", text: "Hola" }, { role: "model", text: "Hola" }],
        fetchImpl: async (url, options) => {
            request = { url, options };
            return {
                ok: true,
                json: async () => ({ candidates: [{ content: { parts: [{ text: "Respuesta" }] } }] })
            };
        }
    });

    assert.equal(answer, "Respuesta");
    assert.match(request.url, /gemini-test:generateContent$/);
    assert.equal(request.options.headers["x-goog-api-key"], "test-key");
    const body = JSON.parse(request.options.body);
    assert.equal(body.contents.length, 3);
    assert.equal(body.contents[2].parts[0].text, "¿Y luego?");
});
