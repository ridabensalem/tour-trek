import { NextResponse } from "next/server";

const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;

// System message to define the assistant's behavior
const systemMessage = {
  role: "system",
  content:
    "You are a helpful assistant for a travel planning app. Provide recommendations, tips, and guidance on planning trips, booking accommodations, and suggesting activities. Keep responses concise, friendly, and informative, as if you're talking to someone who enjoys exploring new destinations.",
};

// Only user/assistant messages are accepted, so clients can't replace the system message
function isValidMessage(message: any) {
  return (
    (message?.role === "user" || message?.role === "assistant") &&
    typeof message.content === "string"
  );
}

// Handler for the POST request. Calls OpenAI server-side so the API key never reaches the browser
export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    console.error("OPENAI_API_KEY is not set");
    return NextResponse.json({ error: "Chat is not configured" }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const messages = body?.messages;

  if (!Array.isArray(messages) || !messages.length || !messages.every(isValidMessage)) {
    return NextResponse.json({ error: "Invalid messages" }, { status: 400 });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          systemMessage,
          ...messages
            .slice(-MAX_MESSAGES)
            .map(({ role, content }: any) => ({
              role,
              content: content.slice(0, MAX_MESSAGE_LENGTH),
            })),
        ],
      }),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`OpenAI responded with status ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json({ message: data.choices[0].message.content });
  } catch (error) {
    console.error("Error fetching response from OpenAI:", error);
    return NextResponse.json({ error: "Chat request failed" }, { status: 502 });
  }
}
