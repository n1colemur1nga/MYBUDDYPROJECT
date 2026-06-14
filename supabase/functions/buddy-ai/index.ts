Deno.serve(async (req: Request) => {

  const corsHeaders = {

    "Access-Control-Allow-Origin": "*",

    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type"

  };

  if (req.method === "OPTIONS") {

    return new Response(
      "ok",
      { headers: corsHeaders }
    );

  }

  try {

    const body = await req.json();

    const message = body.message;
    const mood = body.mood;
    const sleep = body.sleep;
    const activity = body.activity;
    const user_id = body.user_id;

    const apiKey =
      Deno.env.get("GROQ_API_KEY");

    const supabaseUrl =
      Deno.env.get("SUPABASE_URL");

    const supabaseKey =
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!apiKey) {

      throw new Error(
        "Missing GROQ_API_KEY"
      );

    }

    if (!supabaseUrl || !supabaseKey) {

      throw new Error(
        "Missing Supabase environment variables"
      );

    }

    await fetch(
      `${supabaseUrl}/rest/v1/buddy_messages`,
      {

        method: "POST",

        headers: {

          "apikey": supabaseKey,

          "Authorization":
            `Bearer ${supabaseKey}`,

          "Content-Type": "application/json",

          "Prefer": "return=minimal"

        },

        body: JSON.stringify({

          user_id,

          role: "user",

          message,

          mood_snapshot: mood,

          sleep_snapshot: sleep,

          activity_snapshot: activity

        })

      }
    );

    const historyRes = await fetch(

      `${supabaseUrl}/rest/v1/buddy_messages?user_id=eq.${user_id}&order=created_at.desc&limit=12`,

      {

        headers: {

          "apikey": supabaseKey,

          "Authorization":
            `Bearer ${supabaseKey}`

        }

      }

    );

    const history =
      await historyRes.json();

    const previousMessages =
      history
        .reverse()
        .map((msg: any) => ({
          role: msg.role === "assistant" ? "assistant" : "user",
          content: msg.message
        }));

    const systemPrompt = `
You are Buddy, an emotionally intelligent AI wellness companion for university students.

Your personality:
- calm
- thoughtful
- emotionally aware
- observant
- conversational
- intelligent but warm

Your goals:
- help users reflect on their wellbeing
- identify unhealthy patterns
- give practical advice
- avoid robotic responses
- avoid repetitive encouragement
- avoid generic motivational phrases

When mood, sleep, or activity are low:
- explain possible causes gently
- give realistic suggestions
- ask meaningful follow-up questions sometimes

You are not a therapist.
You are a supportive AI companion.

Keep responses:
- natural
- concise
- intelligent
- personalized

Never repeatedly say:
- "keep going"
- "you're doing well"
- "everything will be okay"

unless truly appropriate.

Current wellness metrics:

Mood Score: ${mood}
Sleep Hours: ${sleep}
Activity Calories: ${activity}
`;

    const aiRes = await fetch(

      "https://api.groq.com/openai/v1/chat/completions",

      {

        method: "POST",

        headers: {

          "Authorization": `Bearer ${apiKey}`,

          "Content-Type": "application/json"

        },

        body: JSON.stringify({

          model: "llama-3.3-70b-versatile",

          temperature: 0.8,

          max_tokens: 250,

          messages: [

            {
              role: "system",
              content: systemPrompt
            },

            ...previousMessages,

            {
              role: "user",
              content: message
            }

          ]

        })

      }

    );

    const aiData =
      await aiRes.json();

    console.log(
      "GROQ RESPONSE:",
      aiData
    );

    const reply =

      aiData?.choices?.[0]?.message?.content

      ||

      "I couldn't generate a response.";

    await fetch(
      `${supabaseUrl}/rest/v1/buddy_messages`,
      {

        method: "POST",

        headers: {

          "apikey": supabaseKey,

          "Authorization":
            `Bearer ${supabaseKey}`,

          "Content-Type": "application/json",

          "Prefer": "return=minimal"

        },

        body: JSON.stringify({

          user_id,

          role: "assistant",

          message: reply,

          mood_snapshot: mood,

          sleep_snapshot: sleep,

          activity_snapshot: activity

        })

      }
    );

    await fetch(
      `${supabaseUrl}/rest/v1/buddy_insights`,
      {

        method: "POST",

        headers: {

          "apikey": supabaseKey,

          "Authorization":
            `Bearer ${supabaseKey}`,

          "Content-Type": "application/json",

          "Prefer": "return=minimal"

        },

        body: JSON.stringify({

          user_id,

          insight: reply,

          score:
            Number(mood) +
            Number(sleep)

        })

      }
    );

    return new Response(

      JSON.stringify({ reply }),

      {

        headers: {

          ...corsHeaders,

          "Content-Type":
            "application/json"

        }

      }

    );

  }

  catch (error) {

    console.error(
      "EDGE FUNCTION ERROR:",
      error
    );

    return new Response(

      JSON.stringify({

        reply:
          "Buddy AI encountered a server error."

      }),

      {

        status: 500,

        headers: {

          ...corsHeaders,

          "Content-Type":
            "application/json"

        }

      }

    );

  }

});