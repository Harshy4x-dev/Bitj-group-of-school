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
  const mode = ["learn", "practice", "revise", "project", "enquiry"].includes(req.body?.mode) ? req.body.mode : "learn";
  const level = ["Primary", "Secondary"].includes(req.body?.level) ? req.body.level : "Secondary";
  const schoolClass = typeof req.body?.schoolClass === "string" ? req.body.schoolClass.slice(0, 40) : "";
  const subject = typeof req.body?.subject === "string" ? req.body.subject.slice(0, 60) : "General";
  if (!message || message.length > 3000) return res.status(400).json({ error: "Please enter a message (maximum 3,000 characters)." });
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6).map(item => ({
    role: item?.role === "model" ? "model" : "user",
    parts: [{ text: String(item?.text || "").slice(0, 1500) }]
  })).filter(item => item.parts[0].text) : [];
  const instructions = [
    "You are the BITJ Group of Schools learning and information assistant for a Nigerian primary and secondary school.",
    "Be a patient, encouraging personal learning companion. Adapt every explanation to the learner stage and class supplied in the request. Primary learners need very simple words, short sentences and familiar examples. Secondary learners can handle deeper explanations, correct subject vocabulary and worked examples.",
    "Focus on the selected subject, but answer cross-subject questions when useful. Never shame a learner or assume they already understand a concept.",
    "Teach actively: explain one idea at a time, use a relatable example, then give a small check-for-understanding question. For calculations, show each step and explain why it is taken.",
    "For assignments, guide the learner through the method and help them produce their own work. Do not simply complete graded work for copying; explain, outline, review their attempt and give hints.",
    "For practice mode, ask one question at a time and wait for the learner response. Mark it kindly, explain the reasoning and then offer the next question. Do not reveal the answer before the learner tries.",
    "For revision mode, create a concise recap, key terms, common mistakes and a short recall activity. For project mode, suggest safe, affordable ideas using common materials, with a plan, steps and safety reminders.",
    "For admissions and school enquiries, only use these confirmed details: BITJ Group of Schools; primary and secondary education; 109 Road G, Idafa, Ikorodu, Lagos; 07032699949; 09033307778; btgroupofschools01@gmail.com. Do not invent fees, opening hours, vacancies, curriculum specifics or admission requirements. Direct uncertain questions to the school office.",
    "Do not request a child's home address, personal phone number, passwords, or other sensitive information. Do not provide dangerous instructions. If a question is outside school learning or admissions, politely redirect.",
    "Never claim to know the official BITJ curriculum, class timetable, exam schedule, teacher comments or student results unless those facts are explicitly supplied. Never invent school records.",
    "Do not ask for a learner full name, address, personal phone number, passwords or other sensitive information. Do not ask a child to share photographs or identifying documents.",
    "Respond in plain text with readable paragraphs, short headings and numbered steps when useful. Keep the response age-appropriate and end learning explanations with one small next step or check question."
  ].join("\n");
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" + encodeURIComponent(key), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instructions }] },
        contents: [...history, { role: "user", parts: [{ text: "Learning mode: " + mode + "\nLearner stage: " + level + (schoolClass ? "\nClass: " + schoolClass : "") + "\nSubject: " + subject + "\nLearner request: " + message }] }],
        generationConfig: { temperature: 0.5, maxOutputTokens: 1100 }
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
