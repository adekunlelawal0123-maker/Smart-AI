module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  const message = req.body?.message;

  if (!message || typeof message !== "string") {
    return res.status(400).json({
      error: "Please enter a message."
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "API key is not configured."
    });
  }

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "You are Smart-AI. Answer clearly, helpfully, and briefly."
            }]
          },
          contents: [{
            parts: [{
              text: message
            }]
          }],
          generationConfig: {
            thinkingConfig: {
              thinkingLevel: "LOW"
            },
            maxOutputTokens: 512
          }
        })
      }
    );

    if (!response.ok) {
      const data = await response.json();
      return res.status(502).json({
        error: data?.error?.message ||
          "Gemini is temporarily unavailable."
      });
    }

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive"
    });

    for await (const chunk of response.body) {
      res.write(Buffer.from(chunk));
    }

    res.end();

  } catch (error) {
    if (!res.headersSent) {
      return res.status(500).json({
        error: "Smart-AI could not connect. Please try again."
      });
    }

    res.end();
  }
};
