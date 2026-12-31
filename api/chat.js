module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST" });
  }

  try {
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

    let response;
    let data;

    const retryable = [408, 429, 500, 502, 503, 504];

    for (let attempt = 0; attempt < 3; attempt++) {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{
                text: "You are Smart-AI. Answer clearly, helpfully, and briefly."
              }]
            },
            contents: [{
              parts: [{ text: message }]
            }],
            generationConfig: {
              thinkingConfig: {
                thinkingLevel: "LOW"
              },
              maxOutputTokens: 1024
            }
          })
        }
      );

      data = await response.json();

      if (response.ok || !retryable.includes(response.status)) {
        break;
      }

      if (attempt < 2) {
        await new Promise(resolve =>
          setTimeout(resolve, 800 * (attempt + 1))
        );
      }
    }

    if (!response.ok) {
      return res.status(502).json({
        error: data?.error?.message ||
          "Gemini is temporarily unavailable."
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    return res.status(200).json({
      reply: reply || "I couldn't generate a response."
    });

  } catch (error) {
    return res.status(500).json({
      error: "Server error. Please try again."
    });
  }
};
