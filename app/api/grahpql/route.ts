import {
  GET as graphqlGET,
  OPTIONS as graphqlOPTIONS,
  POST as graphqlPOST,
} from "../graphql/route";

async function rewriteTypoRequest(request: Request) {
  const url = new URL(request.url);
  url.pathname = "/api/graphql";
  const body =
    request.method === "GET" || request.method === "HEAD"
      ? undefined
      : await request.text();

  return new Request(url, {
    method: request.method,
    headers: request.headers,
    body,
  });
}

export async function GET(request: Request) {
  return graphqlGET(await rewriteTypoRequest(request));
}

export async function OPTIONS(request: Request) {
  return graphqlOPTIONS(await rewriteTypoRequest(request));
}

export async function POST(request: Request) {
  return graphqlPOST(await rewriteTypoRequest(request));
}
