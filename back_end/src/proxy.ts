import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Api-Key',
};

function withCors(response: NextResponse) {
  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  return response;
}

export function proxy(request: NextRequest) {
  if (request.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (request.nextUrl.pathname === '/api/health') {
    return withCors(NextResponse.next());
  }

  const apiKeyHeader = request.headers.get('x-api-key');
  const validApiKey = process.env.API_KEY;

  if (!apiKeyHeader || apiKeyHeader !== validApiKey) {
    return new NextResponse(
      JSON.stringify({
        error: true,
        message: 'No autorizado. El header X-Api-Key es invalido o no fue proporcionado.',
      }),
      {
        status: 401,
        headers: {
          'content-type': 'application/json',
          ...corsHeaders,
        },
      }
    );
  }

  return withCors(NextResponse.next());
}

export const config = {
  matcher: '/api/:path*',
};
