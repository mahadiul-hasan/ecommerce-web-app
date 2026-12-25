// Lightweight fetch-based GraphQL client for the API Gateway.
//
// The frontend talks GraphQL to the gateway ONLY (NEXT_PUBLIC_GRAPHQL_URL,
// default http://localhost:4000/graphql - gateway listens on PORT 4000 with
// graphqlEndpoint "/graphql"). No Apollo/urql: one typed helper, normalized
// errors, auth header from localStorage, one refresh-and-retry on an
// expired access token.
//
// PRICE RULE: this client never invents amounts. Callers send IDs +
// quantities only; every price/total displayed comes from a server response.

export const GRAPHQL_URL =
  process.env.NEXT_PUBLIC_GRAPHQL_URL ?? "http://localhost:4000/graphql";

const ACCESS_TOKEN_KEY = "marketplace.accessToken";
const REFRESH_TOKEN_KEY = "marketplace.refreshToken";
const USER_KEY = "marketplace.user";

/** Fired on window whenever the stored session changes (login/logout/refresh). */
export const AUTH_CHANGED_EVENT = "marketplace:auth-changed";
/** Fired on window whenever cart contents may have changed (badge refresh). */
export const CART_CHANGED_EVENT = "marketplace:cart-changed";

export type GraphQLErrorKind =
  | "network" // gateway unreachable / timeout / non-JSON response
  | "auth" // authentication required or session expired
  | "forbidden" // signed in but not allowed
  | "graphql" // other server-side GraphQL error (validation, business rule)
  | "http"; // non-2xx without a GraphQL error body

export class GraphQLRequestError extends Error {
  readonly kind: GraphQLErrorKind;
  readonly code: string | null;
  readonly status: number | null;

  constructor(
    message: string,
    kind: GraphQLErrorKind,
    code: string | null = null,
    status: number | null = null,
  ) {
    super(message);
    this.name = "GraphQLRequestError";
    this.kind = kind;
    this.code = code;
    this.status = status;
  }

  /** True when retrying later may help (gateway down / transient). */
  get isUnavailable(): boolean {
    return this.kind === "network" || this.kind === "http";
  }
}

// ---------------------------------------------------------------------------
// Token storage (browser only; every accessor is SSR-safe)
// ---------------------------------------------------------------------------

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage blocked (private mode etc.) - behave as signed out
  }
}

export function getAccessToken(): string | null {
  return storage()?.getItem(ACCESS_TOKEN_KEY) ?? null;
}

export function getRefreshToken(): string | null {
  return storage()?.getItem(REFRESH_TOKEN_KEY) ?? null;
}

export interface StoredUser {
  id: string;
  displayName: string;
  role: string;
  avatarUrl?: string | null;
}

export function getStoredUser(): StoredUser | null {
  const raw = storage()?.getItem(USER_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredUser;
    return parsed && typeof parsed.id === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export function storeSession(session: {
  accessToken: string;
  refreshToken: string;
  user: StoredUser;
}): void {
  const store = storage();
  if (!store) return;
  store.setItem(ACCESS_TOKEN_KEY, session.accessToken);
  store.setItem(REFRESH_TOKEN_KEY, session.refreshToken);
  store.setItem(USER_KEY, JSON.stringify(session.user));
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function updateStoredUser(user: StoredUser): void {
  const store = storage();
  if (!store) return;
  store.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

/**
 * Sign-out: revoke the refresh token server-side (gateway `logout`
 * mutation -> auth-service), best-effort, then drop local tokens.
 */
export function clearSession(): void {
  const store0 = storage();
  const refreshToken = store0?.getItem(REFRESH_TOKEN_KEY);
  if (refreshToken) {
    // Fire-and-forget: local sign-out must not block on the network.
    void fetch(GRAPHQL_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: "mutation($t: String!) { logout(refreshToken: $t) }",
        variables: { t: refreshToken },
      }),
    }).catch(() => undefined);
  }
  const store = storage();
  if (!store) return;
  store.removeItem(ACCESS_TOKEN_KEY);
  store.removeItem(REFRESH_TOKEN_KEY);
  store.removeItem(USER_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  window.dispatchEvent(new Event(CART_CHANGED_EVENT));
}

export function notifyCartChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CART_CHANGED_EVENT));
  }
}

// ---------------------------------------------------------------------------
// Request execution
// ---------------------------------------------------------------------------

interface GraphQLResponseBody<TData> {
  data?: TData | null;
  errors?: Array<{
    message: string;
    extensions?: { code?: string };
  }>;
}

export interface GraphQLRequestOptions {
  /** Send the stored access token (default true; ignored on the server). */
  auth?: boolean;
  /** Return partial data instead of throwing when errors accompany data. */
  allowPartial?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

const REFRESH_MUTATION = /* GraphQL */ `
  mutation RefreshToken($refreshToken: String!) {
    refreshToken(refreshToken: $refreshToken) {
      accessToken
      refreshToken
      user {
        id
        displayName
        role
        avatarUrl
      }
    }
  }
`;

interface RefreshResult {
  refreshToken: {
    accessToken: string;
    refreshToken: string;
    user: StoredUser;
  };
}

// Single-flight refresh so parallel queries don't rotate the token twice
// (refresh-token reuse revokes all sessions server-side).
let refreshInFlight: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const data = await execute<RefreshResult, { refreshToken: string }>(
          REFRESH_MUTATION,
          { refreshToken },
          { auth: false },
        );
        storeSession(data.refreshToken);
        return true;
      } catch {
        clearSession();
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

function classifyError(message: string, code: string | null): GraphQLErrorKind {
  // A downstream service being unwired/down surfaces as UNAVAILABLE; treat
  // it like a network failure so pages show the degraded/retry state.
  if (code === "UNAVAILABLE") return "network";
  if (code === "UNAUTHENTICATED" || /authentication required/i.test(message)) {
    return "auth";
  }
  if (code === "FORBIDDEN" || /forbidden|missing permission/i.test(message)) {
    return "forbidden";
  }
  return "graphql";
}

async function execute<TData, TVariables extends Record<string, unknown>>(
  document: string,
  variables: TVariables | undefined,
  options: GraphQLRequestOptions,
): Promise<TData> {
  const timeoutMs = options.timeoutMs ?? 15000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onExternalAbort);

  let response: Response;
  try {
    const accessToken = options.auth === false ? null : getAccessToken();
    response = await fetch(GRAPHQL_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ query: document, variables }),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (error) {
    const timedOut =
      error instanceof Error && error.name === "AbortError" && !options.signal?.aborted;
    throw new GraphQLRequestError(
      timedOut
        ? "The service took too long to respond. Please try again."
        : "Cannot reach the service right now. Please check your connection and try again.",
      "network",
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onExternalAbort);
  }

  let body: GraphQLResponseBody<TData> | null = null;
  try {
    body = (await response.json()) as GraphQLResponseBody<TData>;
  } catch {
    body = null;
  }

  if (body?.errors?.length) {
    if (options.allowPartial && body.data != null) return body.data;
    const first = body.errors[0];
    const code = first.extensions?.code ?? null;
    throw new GraphQLRequestError(
      body.errors.map((e) => e.message).join("; "),
      classifyError(first.message, code),
      code,
      response.status,
    );
  }
  if (!response.ok || body == null || body.data == null) {
    throw new GraphQLRequestError(
      "The service is unavailable right now. Please try again shortly.",
      "http",
      null,
      response.status,
    );
  }
  return body.data;
}

/**
 * Typed query/mutation helper. On an "authentication required" error with a
 * stored refresh token, refreshes once and retries the original request.
 */
export async function graphqlRequest<
  TData,
  TVariables extends Record<string, unknown> = Record<string, unknown>,
>(
  document: string,
  variables?: TVariables,
  options: GraphQLRequestOptions = {},
): Promise<TData> {
  try {
    return await execute<TData, TVariables>(document, variables, options);
  } catch (error) {
    const canRetry =
      error instanceof GraphQLRequestError &&
      error.kind === "auth" &&
      options.auth !== false &&
      typeof window !== "undefined" &&
      getRefreshToken() !== null;
    if (!canRetry) throw error;
    const refreshed = await tryRefreshSession();
    if (!refreshed) throw error;
    return execute<TData, TVariables>(document, variables, options);
  }
}

/** Convenience wrappers so call sites read as query vs mutation. */
export function gqlQuery<
  TData,
  TVariables extends Record<string, unknown> = Record<string, unknown>,
>(
  document: string,
  variables?: TVariables,
  options?: GraphQLRequestOptions,
): Promise<TData> {
  return graphqlRequest<TData, TVariables>(document, variables, options);
}

export function gqlMutation<
  TData,
  TVariables extends Record<string, unknown> = Record<string, unknown>,
>(
  document: string,
  variables?: TVariables,
  options?: GraphQLRequestOptions,
): Promise<TData> {
  return graphqlRequest<TData, TVariables>(document, variables, options);
}

/** User-facing message for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof GraphQLRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

export function isUnavailableError(error: unknown): boolean {
  return error instanceof GraphQLRequestError && error.isUnavailable;
}

export function isAuthError(error: unknown): boolean {
  return (
    error instanceof GraphQLRequestError &&
    (error.kind === "auth" || error.kind === "forbidden")
  );
}
