const gallery = document.querySelector("#gallery");
const count = document.querySelector("#photo-count");
const search = document.querySelector("#search");
let allPhotos = [];
let adminToken = "";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function renderPhotos() {
  const term = search.value.trim().toLowerCase();
  const photos = allPhotos.filter(p => p.name.toLowerCase().includes(term));
  count.textContent = `${allPhotos.length} photo${allPhotos.length > 1 ? "s" : ""}`;
  if (!photos.length) {
    gallery.innerHTML = `<div class="empty">${allPhotos.length ? "Aucune photo ne correspond à votre recherche." : "Les photos de notre célébration seront bientôt disponibles."}</div>`;
    return;
  }
  gallery.innerHTML = photos.map(p => `
    <article class="photo-card">
      <a href="${p.url}" target="_blank" rel="noopener"><img loading="lazy" src="${p.url}" alt="${escapeHtml(p.name)}"></a>
      <div class="photo-actions">
        <span class="photo-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</span>
        <a href="${p.url}" download="${escapeHtml(p.name)}">Télécharger ↓</a>
      </div>
    </article>`).join("");
}
async function loadPhotos() {
  try {
    const response = await fetch("/api/photos");
    if (!response.ok) throw new Error("Impossible de charger la galerie.");
    const data = await response.json();
    allPhotos = data.photos || [];
    renderPhotos();
  } catch (e) {
    gallery.innerHTML = `<div class="empty">La galerie sera bientôt disponible. Merci de revenir plus tard.</div>`;
    count.textContent = "Galerie";
  }
}
search.addEventListener("input", renderPhotos);
document.querySelector("#download-all").addEventListener("click", async () => {
  const term = search.value.trim().toLowerCase();
  const photos = allPhotos.filter(p => p.name.toLowerCase().includes(term));
  if (!photos.length) return alert("Aucune photo à télécharger.");
  const button = document.querySelector("#download-all");
  const originalLabel = button.textContent;
  button.disabled = true;
  for (let i = 0; i < photos.length; i++) {
    const photo = photos[i];
    button.textContent = `Préparation des téléchargements : ${i + 1}/${photos.length}`;
    const a = document.createElement("a");
    a.href = photo.url; a.download = photo.name; a.style.display = "none";
    document.body.appendChild(a); a.click(); a.remove();
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  button.disabled = false;
  button.textContent = originalLabel;
});

const dialog = document.querySelector("#admin-dialog");
document.querySelector("#admin-open").addEventListener("click", () => dialog.showModal());
document.querySelector("#login").addEventListener("click", async () => {
  const candidate = document.querySelector("#admin-password").value;
  if (!candidate) return alert("Saisissez le mot de passe administrateur.");
  const response = await fetch("/api/auth", { method:"POST", headers:{Authorization:`Bearer ${candidate}`} });
  if (!response.ok) return alert("Mot de passe incorrect.");
  adminToken = candidate;
  document.querySelector("#login-area").hidden = true;
  document.querySelector("#upload-area").hidden = false;
  await loadStats();
});

async function loadStats() {
  const status = document.querySelector("#stats-updated");
  status.textContent = "Chargement des statistiques…";
  try {
    const response = await fetch("/api/stats", { headers: { Authorization: `Bearer ${adminToken}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Impossible de charger les statistiques.");
    document.querySelector("#stat-total").textContent = Number(data.totalVisits || 0).toLocaleString("fr-FR");
    document.querySelector("#stat-today").textContent = Number(data.todayVisits || 0).toLocaleString("fr-FR");
    document.querySelector("#stat-photos").textContent = Number(data.photos || 0).toLocaleString("fr-FR");
    status.textContent = `Dernière actualisation : ${new Date().toLocaleString("fr-FR")}`;
  } catch (error) { status.textContent = error.message; }
}
document.querySelector("#refresh-stats").addEventListener("click", loadStats);
document.querySelector("#upload").addEventListener("click", async () => {
  const files = document.querySelector("#photo-files").files;
  const status = document.querySelector("#upload-status");
  if (!files.length) { status.textContent = "Choisissez au moins une image."; return; }
  const data = new FormData();
  for (const file of files) data.append("photos", file);
  status.textContent = "Téléversement en cours…";
  try {
    const response = await fetch("/api/upload", { method:"POST", headers:{Authorization:`Bearer ${adminToken}`}, body:data });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Échec du téléversement.");
    status.textContent = `${result.uploaded.length} photo(s) mise(s) en ligne.`;
    document.querySelector("#photo-files").value = "";
    await loadPhotos();
    await loadStats();
  } catch (e) { status.textContent = e.message; }
});
document.querySelector("#logout").addEventListener("click", () => {
  adminToken = "";
  document.querySelector("#admin-password").value = "";
  document.querySelector("#upload-area").hidden = true;
  document.querySelector("#login-area").hidden = false;
});
loadPhotos();