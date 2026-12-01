const memoryProgress = new Map();

class GuidedTourStorageError extends Error {
  constructor(message) {
    super(message);
    this.status = 503;
  }
}

const getSupabaseConfig = () => {
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!process.env.SUPABASE_URL || !key) {
    throw new GuidedTourStorageError(
      "No está configurada la persistencia del tutorial."
    );
  }

  const root = new URL(process.env.SUPABASE_URL);

  if (root.protocol !== "https:") {
    throw new GuidedTourStorageError(
      "La conexión de Supabase debe utilizar HTTPS."
    );
  }

  return { root, key };
};

const supabaseRequest = async (method, query, body) => {
  const { root, key } = getSupabaseConfig();

  const url = new URL(
    "/rest/v1/vera_user_tutorial_progress",
    root
  );

  Object.entries(query).forEach(([name, value]) => {
    url.searchParams.set(name, value);
  });

  const headers = {
    apikey: key,
    Accept: "application/json",
    Prefer: "resolution=merge-duplicates,return=representation"
  };

  // Las claves secret de Supabase no son JWT.
  // No deben enviarse como Bearer token.
  if (!key.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${key}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  let response;

  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    console.error("[Tutorial] Error de conexión con Supabase:", {
      message: error.message
    });

    throw new GuidedTourStorageError(
      "No fue posible establecer conexión con Supabase."
    );
  }

  const responseText = await response.text();

  let data;

  try {
    data = responseText ? JSON.parse(responseText) : [];
  } catch {
    data = responseText;
  }

  if (!response.ok) {
    console.error("[Tutorial] Supabase rechazó la solicitud:", {
      method,
      status: response.status,
      code: data?.code,
      message: data?.message,
      details: data?.details,
      hint: data?.hint
    });

    throw new GuidedTourStorageError(
      `Supabase respondió ${response.status}: ${
        data?.message || "Error desconocido"
      }`
    );
  }

  return data;
};

const getProgress = async (userId) => {
  if (process.env.VERA_USER_STORE !== "supabase") {
    return memoryProgress.get(Number(userId)) || null;
  }

  const rows = await supabaseRequest("GET", {
    select: "user_id,viewed_at",
    user_id: `eq.${Number(userId)}`,
    limit: "1"
  });

  return rows[0] || null;
};

const markAsViewed = async (userId) => {
  const current = await getProgress(userId);

  // No modificar la fecha si el usuario ya lo había visto.
  if (current?.viewed_at) {
    return current;
  }

  const viewedAt = new Date().toISOString();

  if (process.env.VERA_USER_STORE !== "supabase") {
    const progress = {
      user_id: Number(userId),
      viewed_at: viewedAt
    };

    memoryProgress.set(Number(userId), progress);
    return progress;
  }

  const rows = await supabaseRequest(
    "POST",
    {
      on_conflict: "user_id",
      select: "user_id,viewed_at"
    },
    {
      user_id: Number(userId),
      viewed_at: viewedAt,
      updated_at: viewedAt
    }
  );

  return rows[0] || {
    user_id: Number(userId),
    viewed_at: viewedAt
  };
};

module.exports = {
  getProgress,
  markAsViewed
};