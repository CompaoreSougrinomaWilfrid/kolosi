/* Keeps the page on the phone, and receives what other applications share. Nothing is sent anywhere. */
"use strict";
const STORE = "kolosi-a2f4b4954fee", FILES = ["./", "index.html", "style.css", "data.js", "preuves.js", "text.js", "links.js", "apps.js", "verify.js", "chain.js", "app.js", "tissu.js", "terrains.js", "projet.js", "fonts/figtree.woff2", "fonts/familjen-grotesk.woff2", "manifest.webmanifest", "icone-192.png"];

addEventListener("install", (e) => e.waitUntil(caches.open(STORE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k !== STORE && k !== "partage").map((k) => caches.delete(k)))).then(() => clients.claim())));

/* a message or an application shared from WhatsApp or the messages: set aside, read by the page, then erased */
async function receive(request) {
  const form = await request.formData(), box = await caches.open("partage"), file = form.get("fichier");
  const text = [...new Set(["title", "text", "url"].map((k) => form.get(k)).filter((v) => typeof v === "string" && v))].join(" ");
  if (text) await box.put("texte", new Response(text));
  if (file && file.size) await box.put("fichier", new Response(file, { headers: { "X-Name": encodeURIComponent(file.name || "application.apk") } }));
  return Response.redirect(new URL("./?partage=1", registration.scope).href, 303);
}

addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === "POST" && url.pathname === new URL("./partage", registration.scope).pathname) e.respondWith(receive(e.request));
  else if (e.request.method === "GET" && url.href.startsWith(registration.scope)) e.respondWith(caches.open(STORE).then((c) => c.match(e.request, { ignoreSearch: true })).then((kept) => kept ?? fetch(e.request)));
});
