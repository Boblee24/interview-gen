import { useState } from "react";

// ---------------------------------------------------------------------------
// GROQ API CONFIG
// Model: llama-3.1-8b-instant — fast, free, and more than capable for this task.
// We chose Groq because its inference speed is noticeably faster than most
// free-tier alternatives, which makes the loading state feel snappy in the UI.
// ---------------------------------------------------------------------------
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.1-8b-instant";

// The API key is stored in a Vite environment variable.
// Create a .env file at the project root and add: VITE_GROQ_API_KEY=your_key_here
// Never commit your .env file — it's listed in .gitignore.
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;

// ---------------------------------------------------------------------------
// PROMPT BUILDER
// We keep the prompt in its own function so it's easy to read and modify
// independently of the component rendering logic.
// ---------------------------------------------------------------------------
function buildPrompt(jobTitle) {
  return `You are an experienced hiring manager conducting an interview for a ${jobTitle} role.

Generate exactly 3 thoughtful, role-specific interview questions for this position.

Requirements:
- Each question must be specific to the ${jobTitle} role — not generic interview filler
- Questions should assess a mix of: real experience, problem-solving, and situational judgment
- Keep questions concise but meaningful

Respond ONLY with a JSON array of 3 strings. No preamble, no explanation, no markdown.
Example format: ["Question one?", "Question two?", "Question three?"]`;
}

// ---------------------------------------------------------------------------
// API CALL
// Extracted from the component so the component stays readable.
// Returns an array of 3 question strings, or throws on failure.
// ---------------------------------------------------------------------------
async function fetchInterviewQuestions(jobTitle) {
  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: 0.7, // slight creativity without going off-rails
      max_tokens: 512,
      messages: [
        {
          role: "user",
          content: buildPrompt(jobTitle),
        },
      ],
    }),
  });

  if (!response.ok) {
    // Surface the API's error message if available
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData?.error?.message || `API error: ${response.status}`);
  }

  const data = await response.json();
  const rawText = data.choices[0].message.content.trim();

  // Safely parse the JSON array the model returns
  const questions = JSON.parse(rawText);

  if (!Array.isArray(questions) || questions.length === 0) {
    throw new Error("Unexpected response format from API.");
  }

  return questions;
}

// ---------------------------------------------------------------------------
// MAIN COMPONENT
// ---------------------------------------------------------------------------
export default function App() {
  const [jobTitle, setJobTitle] = useState("");
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();

    const trimmed = jobTitle.trim();
    if (!trimmed) return;

    // Reset state before each new request
    setQuestions([]);
    setError(null);
    setLoading(true);

    try {
      const result = await fetchInterviewQuestions(trimmed);
      setQuestions(result);
    } catch (err) {
      // Show a user-friendly error without swallowing the original message
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="container">
        {/* Header */}
        <header className="header">
          <div className="tag">AI-Powered</div>
          <h1 className="title">Interview Question Generator</h1>
          <p className="subtitle">
            Enter any job title to get 3 thoughtful, role-specific interview questions.
          </p>
        </header>

        {/* Input form */}
        <form className="form" onSubmit={handleSubmit}>
          <div className="input-row">
            <input
              className="input"
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Customer Success Manager"
              disabled={loading}
              aria-label="Job title"
            />
            <button
              className="button"
              type="submit"
              disabled={loading || !jobTitle.trim()}
            >
              {loading ? "Generating…" : "Generate"}
            </button>
          </div>
        </form>

        {/* Loading state */}
        {loading && (
          <div className="loading-state" aria-live="polite">
            <div className="spinner" aria-hidden="true" />
            <span>Generating questions for <strong>{jobTitle}</strong>…</span>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="error-state" role="alert">
            <span className="error-icon">!</span>
            <span>{error}</span>
          </div>
        )}

        {/* Results */}
        {questions.length > 0 && !loading && (
          <section className="results" aria-label="Generated questions">
            <p className="results-label">Questions for: <span>{jobTitle}</span></p>
            <ol className="question-list">
              {questions.map((question, index) => (
                <li key={index} className="question-item">
                  <span className="question-number">0{index + 1}</span>
                  <p className="question-text">{question}</p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </div>
  );
}
