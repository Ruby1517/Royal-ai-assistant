const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

type ApiFetchOptions = RequestInit & {
  expectJson?: boolean;
};

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}) {
  const { expectJson = true, headers, ...rest } = options;
  const response = await fetch(`${API_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    ...rest,
  });

  if (!response.ok) {
    let message = "Request failed.";

    try {
      const data = (await response.json()) as { message?: string };
      if (data.message) {
        message = data.message;
      }
    } catch {
      message = "Request failed.";
    }

    throw new Error(message);
  }

  if (!expectJson || response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
