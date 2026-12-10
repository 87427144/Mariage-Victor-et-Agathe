const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function safeName(name) {
  return (name || "photo").normalize("NFKD")
    .replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90) || "photo";
}

function authorized(request, env) {
  const header = request.headers.get("authorization") || "";
  return Boolean(env.ADMIN_PASSWORD) && header === `Bearer ${env.ADMIN_PASSWORD}`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/api/auth" && request.method === "POST") {
      if (!authorized(request, env)) return json({ error: "Mot de passe incorrect." }, 401);
      return json({ authenticated: true });
    }

    if (path === "/api/photos" && request.method === "GET") {
      const listed = await env.PHOTOS.list({ limit: 1000 });
      const photos = listed.objects.map(obj => ({
        key: obj.key,
        name: obj.customMetadata?.originalName || obj.key.split("/").pop(),
        uploaded: obj.uploaded,
        url: `/media/${encodeURIComponent(obj.key)}`
      }));
      return json({ photos });
    }

    if (path === "/api/upload" && request.method === "POST") {
      if (!authorized(request, env)) return json({ error: "Accès administrateur refusé." }, 401);
      const form = await request.formData();
      const entries = form.getAll("photos").filter(v => v && typeof v.arrayBuffer === "function");
      if (!entries.length) return json({ error: "Aucune photo sélectionnée." }, 400);

      const uploaded = [];
      for (const file of entries) {
        if (!file.type?.startsWith("image/")) continue;
        const key = `${Date.now()}-${crypto.randomUUID()}-${safeName(file.name)}`;
        await env.PHOTOS.put(key, await file.arrayBuffer(), {
          httpMetadata: { contentType: file.type },
          customMetadata: { originalName: file.name }
        });
        uploaded.push(key);
      }
      return json({ uploaded });
    }

    if (path.startsWith("/api/delete/") && request.method === "DELETE") {
      if (!authorized(request, env)) return json({ error: "Accès administrateur refusé." }, 401);
      const key = decodeURIComponent(path.slice("/api/delete/".length));
      await env.PHOTOS.delete(key);
      return json({ deleted: true });
    }

    if (path.startsWith("/media/") && request.method === "GET") {
      const key = decodeURIComponent(path.slice("/media/".length));
      const object = await env.PHOTOS.get(key);
      if (!object) return new Response("Photo introuvable", { status: 404 });
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set("etag", object.httpEtag);
      headers.set("cache-control", "public, max-age=86400");
      return new Response(object.body, { headers });
    }

    return env.ASSETS.fetch(request);
  }
};