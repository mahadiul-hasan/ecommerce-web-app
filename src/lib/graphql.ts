// GraphQL client placeholder. The frontend talks to the API Gateway only.
// TODO(phase-1): replace with urql/Apollo once auth token handling is set;
// keep this single entry point so no component fetches a service directly.

const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:4000/graphql";

export async function graphqlRequest<TData>(
  query: string,
  variables?: Record<string, unknown>,
  accessToken?: string,
): Promise<TData> {
  const response = await fetch(GRAPHQL_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  const json = (await response.json()) as {
    data?: TData;
    errors?: Array<{ message: string }>;
  };
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join("; "));
  }
  return json.data as TData;
}
