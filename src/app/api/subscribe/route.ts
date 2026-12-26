const BREVO_CONTACTS_URL = "https://api.brevo.com/v3/contacts";

const ALLOWED_TOPICS = new Set([
  "MSCI World",
  "S&P 500",
  "Renta Fija",
  "Cripto",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SubscribeRequestBody {
  email?: unknown;
  topics?: unknown;
}

export async function POST(request: Request) {
  let body: SubscribeRequestBody;
  try {
    body = (await request.json()) as SubscribeRequestBody;
  } catch {
    return Response.json(
      { error: "La solicitud no tiene un formato válido." },
      { status: 400 }
    );
  }

  const email =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    return Response.json(
      { error: "Introduce una dirección de correo válida." },
      { status: 400 }
    );
  }

  const topics = Array.isArray(body.topics)
    ? Array.from(
        new Set(
          body.topics.filter(
            (topic): topic is string =>
              typeof topic === "string" && ALLOWED_TOPICS.has(topic)
          )
        )
      )
    : [];

  const apiKey = process.env.BREVO_API_KEY?.trim();
  const rawListId = process.env.BREVO_LIST_ID?.trim();
  const listId = rawListId ? Number(rawListId) : NaN;

  if (!apiKey || !rawListId || !Number.isInteger(listId) || listId <= 0) {
    return Response.json(
      {
        error:
          "El servicio de suscripción no está configurado en este momento. Inténtalo más tarde.",
      },
      { status: 503 }
    );
  }

  try {
    const brevoResponse = await fetch(BREVO_CONTACTS_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": apiKey,
      },
      body: JSON.stringify({
        email,
        listIds: [listId],
        updateEnabled: true,
        attributes: {
          TEMAS: topics.join(", "),
        },
      }),
    });

    if (brevoResponse.ok) {
      return Response.json(
        {
          ok: true,
          message:
            "¡Listo! Te has suscrito a El mercado en 3 min. El próximo domingo recibirás tu primer resumen.",
        },
        { status: 200 }
      );
    }

    const errorPayload = (await brevoResponse.json().catch(() => null)) as {
      code?: string;
    } | null;

    console.error("Error de API de Brevo:", {
      status: brevoResponse.status,
      code: errorPayload?.code ?? "unknown",
    });

    if (
      brevoResponse.status === 400 &&
      errorPayload?.code === "invalid_parameter"
    ) {
      return Response.json(
        { error: "Introduce una dirección de correo válida." },
        { status: 400 }
      );
    }

    return Response.json(
      {
        error:
          "No pudimos completar tu suscripción ahora mismo. Inténtalo de nuevo en unos minutos.",
      },
      { status: 500 }
    );
  } catch (error) {
    console.error(
      "Error de red al conectar con Brevo:",
      error instanceof Error ? error.name : "unknown"
    );
    return Response.json(
      {
        error:
          "No pudimos conectar con el servicio de correo. Inténtalo de nuevo más tarde.",
      },
      { status: 500 }
    );
  }
}
