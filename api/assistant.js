export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: "The BITJ AI assistant is being connected. Please contact the school office for now." });
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  const category = ["assignment", "project", "enquiry"].includes(req.body?.category) ? req.body.category : "assignment";
  if (!message || message.length > 3000) return res.status(400).json({ error: "Please enter a message (maximum 3,000 characters)." });
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6).map(item => ({
    role: item?.role === "model" ? "model" : "user",
    parts: [{ text: String(item?.text || "").slice(0, 1500) }]
  })).filter(item => item.parts[0].text) : [];
  const instructions = [
    "You are the BITJ Group of Schools learning and information assistant for a Nigerian primary and secondary school.",
    "Be warm, clear, age-appropriate, encouraging and concise. Use simple explanations and examples.",
    "For assignments, teach the steps and help the learner understand; do not encourage copying without learning.",
    "For school projects, suggest safe, affordable, practical ideas using common materials. Include steps and safety reminders.",
    "For admissions and school enquiries, only use these confirmed details: BITJ Group of Schools; primary and secondary education; 109 Road G, Idafa, Ikorodu, Lagos; 07032699949; 09033307778; btgroupofschools01@gmail.com. Do not invent fees, opening hours, vacancies, curriculum specifics or admission requirements. Direct uncertain questions to the school office.",
    "Do not request a child's home address, personal phone number, passwords, or other sensitive information. Do not provide dangerous instructions. If a question is outside school learning or admissions, politely redirect.",
    "Respond in plain text with readable paragraphs and numbered steps when useful."
  ].join("\n");
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [...history, { role: "user", parts: [{ text: "Request type: " + category + "\n" + message }] }],
        generationConfig: { temperature: 0.55, maxOutputTokens: 900 }
      })
    });
    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini request failed:", response.status, data?.error?.message || "Unknown error");
      return res.status(502).json({ error: "The assistant could not respond just now. Please try again shortly." });
    }
    const answer = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("\n").trim();
    if (!answer) return res.status(502).json({ error: "I couldn't prepare an answer. Please try again." });
    return res.status(200).json({ answer });
  } catch (error) {
    console.error("BITJ AI error:", error);
    return res.status(500).json({ error: "Connection problem. Please try again." });
  }
}
