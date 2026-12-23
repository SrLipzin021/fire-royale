// ---------- Download ----------
const jogo = window.JOGO || {};
const pronto = Boolean(jogo.link);
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
for (const b of document.querySelectorAll("[data-baixar]")) {
  if (pronto) { b.href = jogo.link; if (!/^https?:/.test(jogo.link)) b.setAttribute("download", ""); }
  else { b.setAttribute("aria-disabled", "true"); (b.querySelector("[data-rotulo]") || b).textContent = "Em breve"; }
}
document.querySelector("[data-ficha]").textContent = [jogo.versao && `Versão ${jogo.versao}`, jogo.tamanho, "Android 8 ou mais novo", jogo.data].filter(Boolean).join("  |  ");
const aviso = document.querySelector("[data-aviso]");
const texto = !pronto ? "O arquivo ainda não foi publicado." : iphone ? "O jogo funciona só em Android. Abra esta página no celular em que vai jogar." : "";
aviso.textContent = texto;
aviso.hidden = !texto;
if (jogo.sha256) { document.querySelector("[data-sha]").textContent = jogo.sha256; document.querySelector("[data-conferir]").hidden = false; }

// ---------- Armas (números do próprio jogo) ----------
const armas = [
  { id: "kv47", nome: "KV-47", classe: "Rifle de assalto", dano: 42, tiros: 600, alcance: 180, pente: 30 },
  { id: "m4", nome: "M4 Vanguarda", classe: "Rifle de assalto", dano: 36, tiros: 750, alcance: 200, pente: 30 },
  { id: "vespa", nome: "Vespa 61", classe: "Submetralhadora", dano: 24, tiros: 900, alcance: 60, pente: 20 },
  { id: "trovao", nome: "Trovão 12", classe: "Escopeta", dano: 110, tiros: 70, alcance: 25, pente: 6 },
  { id: "condor", nome: "Condor 762", classe: "Rifle de precisão", dano: 120, tiros: 45, alcance: 400, pente: 5 },
  { id: "muralha", nome: "Muralha LMG", classe: "Metralhadora", dano: 38, tiros: 680, alcance: 220, pente: 80 },
  { id: "p8", nome: "P8 Serviço", classe: "Pistola", dano: 26, tiros: 380, alcance: 50, pente: 8 }
];
const campos = [["dano", "Dano", ""], ["tiros", "Tiros por minuto", ""], ["alcance", "Alcance", " m"], ["pente", "Pente", ""]];
const maior = Object.fromEntries(campos.map(([c]) => [c, Math.max(...armas.map(a => a[c]))]));
const lista = document.querySelector(".lista"), ficha = document.querySelector(".arma");
const barras = {}, valores = {};
for (const [c, nome] of campos) {
  const dt = document.createElement("dt"), barra = document.createElement("dd"), valor = document.createElement("dd");
  dt.textContent = nome;
  barra.className = "barra";
  barra.setAttribute("aria-hidden", "true");
  barras[c] = barra.appendChild(document.createElement("i"));
  valores[c] = valor;
  ficha.querySelector("dl").append(dt, barra, valor);
}
function mostrar(a) {
  const img = ficha.querySelector("img");
  img.src = `img/arma-${a.id}.png`;
  img.alt = a.nome;
  ficha.querySelector("h3").textContent = a.nome;
  ficha.querySelector(".classe").textContent = a.classe;
  for (const [c, , unidade] of campos) { barras[c].style.transform = `scaleX(${a[c] / maior[c]})`; valores[c].textContent = a[c] + unidade; }
  for (const b of lista.children) b.setAttribute("aria-pressed", String(b.dataset.arma === a.id));
}
for (const a of armas) {
  const b = document.createElement("button");
  b.type = "button";
  b.dataset.arma = a.id;
  b.textContent = a.nome;
  b.addEventListener("click", () => mostrar(a));
  lista.append(b);
}
mostrar(armas[0]);
