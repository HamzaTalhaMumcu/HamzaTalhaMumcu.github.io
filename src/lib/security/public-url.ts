import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import type { IncomingHttpHeaders } from "node:http";

const MAX_PAGE_BYTES = 250_000;
const MAX_REDIRECTS = 3;
const REQUEST_TIMEOUT_MS = 10_000;

const privateAddresses = new BlockList();

for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  privateAddresses.addSubnet(network, prefix, "ipv4");
}

for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["100::", 64],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const) {
  privateAddresses.addSubnet(network, prefix, "ipv6");
}

export function isPrivateIp(address: string): boolean {
  const normalized = address.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/%.*$/, "");
  const family = isIP(normalized);
  if (family === 4) return privateAddresses.check(normalized, "ipv4");
  if (family === 6) return privateAddresses.check(normalized, "ipv6");
  return true;
}

type ResolvedPublicUrl = {
  url: URL;
  addresses: string[];
};

async function validatePublicUrl(value: string | URL): Promise<ResolvedPublicUrl> {
  let parsedUrl: URL;
  try {
    parsedUrl = value instanceof URL ? new URL(value.toString()) : new URL(value);
  } catch {
    throw new Error("Product URL is not valid.");
  }
  if (parsedUrl.protocol !== "https:") {
    throw new Error("Product URL must use HTTPS.");
  }
  if (parsedUrl.username || parsedUrl.password || parsedUrl.port) {
    throw new Error("Product URL must not contain credentials or a custom port.");
  }

  const hostname = parsedUrl.hostname.replace(/^\[|\]$/g, "");
  let addresses: string[];
  if (isIP(hostname)) {
    addresses = [hostname];
  } else {
    let records: Array<{ address: string }>;
    try {
      records = await lookup(hostname, { all: true, verbatim: true });
    } catch {
      throw new Error("Product URL could not be resolved to a public host.");
    }
    addresses = records.map(({ address }) => address);
  }

  if (!addresses.length || addresses.some(isPrivateIp)) {
    throw new Error("Product URL must point to a public host.");
  }
  return { url: parsedUrl, addresses };
}

type PinnedResponse = {
  status: number;
  headers: IncomingHttpHeaders;
  body: Buffer | null;
};

function requestPinned(
  url: URL,
  addresses: string[],
): Promise<PinnedResponse> {
  return new Promise((resolve, reject) => {
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const lookupPinned: LookupFunction = (_hostname, options, callback) => {
      if (typeof options === "object" && options.all) {
        callback(
          null,
          addresses.map((address) => ({
            address,
            family: isIP(address) as 4 | 6,
          })),
          undefined,
        );
        return;
      }
      const address = addresses[0];
      callback(null, address, isIP(address));
    };

    let settled = false;
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      reject(error);
    };

    const request = httpsRequest(
      {
        protocol: "https:",
        hostname,
        port: 443,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "Accept-Encoding": "identity",
          "User-Agent": "PitloBot/1.0 (+https://www.pitlo.me)",
        },
        ...(isIP(hostname) === 0 ? { servername: hostname } : {}),
        lookup: lookupPinned,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const headers = response.headers;
        const contentType = String(headers["content-type"] ?? "");
        const contentLength = Number(headers["content-length"]);
        const shouldReadBody =
          status >= 200
          && status < 300
          && contentType.includes("text/html")
          && !(Number.isFinite(contentLength) && contentLength > MAX_PAGE_BYTES);

        if (!shouldReadBody) {
          response.resume();
          if (settled) return;
          settled = true;
          resolve({ status, headers, body: null });
          return;
        }

        const chunks: Buffer[] = [];
        let received = 0;
        response.on("data", (chunk: Buffer) => {
          received += chunk.length;
          if (received > MAX_PAGE_BYTES) {
            request.destroy(new Error("The product page is too large to analyze."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          if (settled) return;
          settled = true;
          resolve({ status, headers, body: Buffer.concat(chunks) });
        });
        response.on("error", (error) => fail(error));
      },
    );

    request.setTimeout(REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error("The product page request timed out."));
    });
    request.on("error", (error) => {
      if (
        error.message === "The product page is too large to analyze."
        || error.message === "The product page request timed out."
      ) {
        fail(error);
        return;
      }
      fail(new Error("The product page could not be fetched. Check the URL and try again."));
    });
    request.end();
  });
}

export async function readPublicHtmlPage(value: string): Promise<string> {
  let target = await validatePublicUrl(value);

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    const response = await requestPinned(target.url, target.addresses);

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;
      if (!location || redirectCount === MAX_REDIRECTS) {
        throw new Error("The product page redirected too many times.");
      }
      target = await validatePublicUrl(new URL(location, target.url).toString());
      continue;
    }

    if (response.status < 200 || response.status >= 300) {
      throw new Error("The product page could not be fetched. Check the URL and try again.");
    }
    const contentType = String(response.headers["content-type"] ?? "");
    if (!contentType.includes("text/html")) {
      throw new Error("The product URL does not contain an HTML page.");
    }
    const contentLength = Number(response.headers["content-length"]);
    if (Number.isFinite(contentLength) && contentLength > MAX_PAGE_BYTES) {
      throw new Error("The product page is too large to analyze.");
    }
    if (!response.body || response.body.length === 0) {
      throw new Error("The product page returned an empty response.");
    }
    const html = new TextDecoder().decode(response.body);
    return html
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 8_000);
  }

  throw new Error("The product page could not be fetched. Check the URL and try again.");
}
