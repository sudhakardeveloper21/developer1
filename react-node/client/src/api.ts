let csrfToken = "";

export function resetCsrf() {
  csrfToken = "";
}

export async function ensureCsrf(force = false) {
  if (!force && csrfToken) return csrfToken;
  const response = await fetch("/api/auth/csrf", { credentials: "include" });
  const data = await response.json();
  csrfToken = data.csrfToken;
  return csrfToken;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || data.message || "Request failed.");
    return data as T;
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(text.trim() || `Request failed (${response.status}).`);
  }
  return undefined as T;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers);
  const isForm = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (method !== "GET") {
    if (!isForm) headers.set("Content-Type", "application/json");
    headers.set("X-CSRF-Token", await ensureCsrf());
  }
  const response = await fetch(path, { ...options, headers, credentials: "include" });
  return parseResponse<T>(response);
}

export async function apiUpload<T>(path: string, form: FormData, onProgress?: (percent: number) => void): Promise<T> {
  const token = await ensureCsrf();
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", path);
    xhr.withCredentials = true;
    xhr.setRequestHeader("X-CSRF-Token", token);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || "{}");
        if (xhr.status >= 400) reject(new Error(data.error || "Upload failed."));
        else resolve(data as T);
      } catch {
        reject(new Error("Upload failed."));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed."));
    xhr.send(form);
  });
}

export async function download(path: string, filename: string) {
  const response = await fetch(path, { credentials: "include" });
  if (!response.ok) throw new Error("Download failed.");
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
