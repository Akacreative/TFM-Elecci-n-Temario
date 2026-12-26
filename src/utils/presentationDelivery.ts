const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const PPTX_MIME =
  'application/vnd.openxmlformats-officedocument.presentationml.presentation';

async function googleRequest(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google API (${response.status}): ${detail.slice(0, 500)}`);
  }
  return response;
}

export function downloadPresentation(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toBase64Lines(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  const encoded = btoa(binary);
  return encoded.match(/.{1,76}/g)?.join('\r\n') ?? '';
}

export async function emailPresentation(
  accessToken: string,
  recipient: string,
  filename: string,
  blob: Blob
): Promise<void> {
  const cleanRecipient = recipient.trim();
  if (
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleanRecipient) ||
    /[\r\n]/.test(cleanRecipient)
  ) {
    throw new Error('Introduce una dirección de correo válida.');
  }
  const boundary = `tfm-${crypto.randomUUID()}`;
  const subject = 'Presentación de propuestas de TFM';
  const content = new Uint8Array(await blob.arrayBuffer());
  const mime = [
    `To: ${cleanRecipient}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    'Adjunto la presentación de propuestas de TFM generada desde la matriz compartida.',
    '',
    `--${boundary}`,
    `Content-Type: ${PPTX_MIME}; name="${filename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${filename}"`,
    '',
    toBase64Lines(content),
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const raw = toBase64Url(new TextEncoder().encode(mime));
  await googleRequest(GMAIL_API, accessToken, {
    method: 'POST',
    body: JSON.stringify({ raw }),
  });
}
