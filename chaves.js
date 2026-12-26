// Página do dono: cria, cancela e lista as chaves do jogo. A chave do dono é conferida no servidor.
const PROJETO = "0af7b05c-3e3a-4ed1-b173-a34ddc3f1e11", MODULO = "Portaria", LUGAR = "fire-royale-dono", SESSAO = "fire-royale-visita";
const $ = id => document.getElementById(id);
let mestra = "", passe = "", vence = 0, tudo = [];

// ---------- Servidor ----------
async function pedir(url, corpo, cabecalhos) {
  let r;
  try { r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...cabecalhos }, body: JSON.stringify(corpo) }); }
  catch { throw new Error("Sem conexão com o servidor. Confira a internet."); }
  if (r.status === 429) throw new Error("Muitos pedidos seguidos. Espere um minuto.");
  if (!r.ok) throw Object.assign(new Error("O servidor não respondeu. Tente de novo."), { status: r.status });
  return r.json();
}
async function visita() {
  if (passe && Date.now() < vence) return;
  const base = "https://player-auth.services.api.unity.com/v1/authentication/", c = { ProjectId: PROJETO, UnityEnvironment: "production" };
  const antiga = localStorage.getItem(SESSAO);
  let r = null;
  if (antiga) try { r = await pedir(base + "session-token", { sessionToken: antiga }, c); } catch (e) { if (!e.status) throw e; }
  r ??= await pedir(base + "anonymous", {}, c);
  passe = r.idToken;
  vence = Date.now() + (Number(r.expiresIn) - 60) * 1000;
  localStorage.setItem(SESSAO, r.sessionToken);
}
async function chamar(funcao, params = {}) {
  await visita();
  const r = await pedir(`https://cloud-code.services.api.unity.com/v1/projects/${PROJETO}/modules/${MODULO}/${funcao}`, { params: { owner: mestra, ...params } }, { Authorization: "Bearer " + passe });
  const painel = r.output;
  if (!painel || !painel.ok) throw Object.assign(new Error(painel?.problem || "Chave do dono errada."), { negado: !painel?.problem });
  return painel;
}

// ---------- Tela ----------
function avisar(texto, erro = false) { $("recado").textContent = texto; $("recado").hidden = !texto; $("recado").classList.toggle("erro", erro); }
const bonita = c => c.replace(/^(..)(....)(....)(....)$/, "$1-$2-$3-$4");
const dia = s => new Date(s * 1000).toLocaleDateString("pt-BR");
function estado(k) {
  if (k.blocked) return ["Bloqueada", true];
  if (k.expires && k.expires * 1000 < Date.now()) return ["Vencida", true];
  return k.used >= k.uses ? ["Em uso", false] : ["Livre", false];
}
function mostrar(p) {
  tudo = p.keys;
  $("entrada").hidden = true; $("painel").hidden = $("sair").hidden = false;
  $("n-agora").textContent = p.online; $("n-vagas").textContent = p.rules.limit;
  $("n-chaves").textContent = tudo.length; $("n-livres").textContent = tudo.filter(k => estado(k)[0] === "Livre").length;
  $("limite").value = p.rules.limit; $("exigir").checked = p.rules.needKey; $("fechado").checked = p.rules.closed; $("aviso").value = p.rules.notice;
  listar();
}
async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); avisar("Copiado."); }
  catch { avisar("Não deu para copiar. Selecione o texto e copie.", true); }
}
function listar() {
  const q = $("busca").value.trim().toLowerCase().replace(/-/g, "");
  const vistas = tudo.filter(k => (k.code + k.note).toLowerCase().replace(/-/g, "").includes(q)).sort((a, b) => b.created - a.created);
  $("vazio").hidden = vistas.length > 0;
  $("chaves").replaceChildren(...vistas.map(k => {
    const li = document.createElement("li"), quem = document.createElement("div"), como = document.createElement("div"), acoes = document.createElement("div");
    const [nome, ruim] = estado(k);
    quem.append(Object.assign(document.createElement("code"), { textContent: bonita(k.code) }), Object.assign(document.createElement("small"), { textContent: k.note || "Sem nome" }));
    como.append(Object.assign(document.createElement("span"), { className: ruim ? "estado ruim" : "estado", textContent: nome }),
      Object.assign(document.createElement("small"), { textContent: `${k.used} de ${k.uses} ${k.uses > 1 ? "pessoas" : "pessoa"}${k.expires ? ", até " + dia(k.expires) : ""}` }));
    acoes.className = "acoes";
    const botao = (texto, acao, perigo) => { const b = Object.assign(document.createElement("button"), { type: "button", textContent: texto, className: perigo ? "simples perigo" : "simples" }); b.addEventListener("click", acao); acoes.append(b); };
    botao("Copiar", () => copiar(bonita(k.code)));
    botao(k.blocked ? "Desbloquear" : "Bloquear", () => mudar(k, k.blocked ? "unblock" : "block"));
    if (k.used) botao("Liberar para outra pessoa", () => confirm(`Tirar todos que usam a chave ${bonita(k.code)}? Quem sair vai precisar de outra chave.`) && mudar(k, "free"));
    botao("Apagar", () => confirm(`Apagar a chave ${bonita(k.code)}? Quem usa ela perde o acesso.`) && mudar(k, "delete"), true);
    li.append(quem, como, acoes);
    return li;
  }));
}
async function fazer(acao, pronto = "") {
  const botoes = [...document.querySelectorAll("button")];
  botoes.forEach(b => b.disabled = true);
  avisar("Aguarde...");
  try { const p = await acao(); mostrar(p); avisar(pronto); return p; }
  catch (e) { avisar(e.message, true); if (e.negado) sair(false); }
  finally { botoes.forEach(b => b.disabled = false); }
}
const mudar = (k, action) => fazer(() => chamar("Change", { code: k.code, action }), "Pronto.");
function sair(limpar = true) {
  mestra = ""; tudo = [];
  localStorage.removeItem(LUGAR); sessionStorage.removeItem(LUGAR);
  $("mestra").value = ""; $("chaves").replaceChildren(); $("novas-texto").value = ""; $("novas").hidden = true;
  $("entrada").hidden = false; $("painel").hidden = $("sair").hidden = true;
  if (limpar) avisar("");
}

$("entrada").addEventListener("submit", async e => {
  e.preventDefault();
  mestra = $("mestra").value.trim();
  if (await fazer(() => chamar("Panel"))) { ($("lembrar").checked ? localStorage : sessionStorage).setItem(LUGAR, mestra); $("mestra").value = ""; }
});
$("criar").addEventListener("submit", async e => {
  e.preventDefault();
  const p = await fazer(() => chamar("Create", { amount: +$("quantas").value, uses: +$("usos").value, days: +$("dias").value, note: $("nota").value.trim() }), "Chaves criadas.");
  if (p) { $("novas-texto").value = p.made.map(bonita).join("\n"); $("novas").hidden = false; }
});
$("regras").addEventListener("submit", e => {
  e.preventDefault();
  fazer(() => chamar("SetRules", { limit: +$("limite").value, needKey: $("exigir").checked, closed: $("fechado").checked, notice: $("aviso").value.trim() }), "Servidor atualizado.");
});
$("copiar-novas").addEventListener("click", () => copiar($("novas-texto").value));
$("busca").addEventListener("input", listar);
$("atualizar").addEventListener("click", () => fazer(() => chamar("Panel")));
$("sair").addEventListener("click", () => sair());
mestra = localStorage.getItem(LUGAR) || sessionStorage.getItem(LUGAR) || "";
if (mestra) fazer(() => chamar("Panel"));
