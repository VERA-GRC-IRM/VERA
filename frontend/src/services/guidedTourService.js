const API_URL = "/api/tutorial";

const request = async (path, method = "GET") => {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
      "Content-Type": "application/json"
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || "No se pudo actualizar el estado del tutorial."
    );
  }

  return data;
};

export const getTutorialProgress = () =>
  request("/progress");

export const markTutorialAsViewed = () =>
  request("/viewed", "POST");