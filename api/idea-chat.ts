import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleIdeaChatRequest } from '../src/server/ideaChat.js';

interface IdeaChatApiRequest extends IncomingMessage {
  body?: unknown;
}

interface IdeaChatApiResponse extends ServerResponse {
  status(code: number): IdeaChatApiResponse;
  json(body: unknown): void;
}

export default async function ideaChatApi(
  request: IdeaChatApiRequest,
  response: IdeaChatApiResponse
): Promise<void> {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    response.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  const contentLength = Number(request.headers['content-length'] ?? 0);
  if (contentLength > 64 * 1024) {
    response.status(413).json({ error: 'La solicitud del chat supera el tamaño permitido.' });
    return;
  }
  const result = await handleIdeaChatRequest(
    request.body as Parameters<typeof handleIdeaChatRequest>[0],
    request.headers.authorization
  );
  response.status(result.status).json(result.body);
}
