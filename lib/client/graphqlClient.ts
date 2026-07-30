import { getStoredAuthToken } from "../auth/localAuthClient";

type GraphQLResponse<T> = {
  data?: T;
  errors?: Array<{ message?: string }>;
};

// Client component'ler GraphQL'e buradan gider.
// Boylece endpoint, JSON parse ve hata yakalama mantigi tek yerde kalir.
export async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const token = getStoredAuthToken();
  const response = await fetch("/api/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  const payload = (await response
    .json()
    .catch(() => null)) as GraphQLResponse<T> | null;
  const graphQLError = payload?.errors?.[0]?.message;

  if (!response.ok || graphQLError || !payload?.data) {
    throw new Error(graphQLError ?? "GraphQL istegi tamamlanamadi.");
  }

  return payload.data;
}
