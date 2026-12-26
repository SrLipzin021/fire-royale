// Conta do jogador: entra com o Google na mesma conta que o jogo usa. Só lê o progresso; quem muda é o jogo.
const PROJETO = "0af7b05c-3e3a-4ed1-b173-a34ddc3f1e11", GOOGLE = "569985672198-085p17acscnm876irhk7ahiv1u9ral4o.apps.googleusercontent.com", SESSAO = "fire-royale-conta";
const $ = id => document.getElementById(id);
let eu = null;

async function pedir(url, corpo, cabecalhos) {
  let r;
  try { r = await fetch(url, { method: corpo ? "POST" : "GET", headers: { ...(corpo && { "Content-Type": "application/json" }), ...cabecalhos }, body: corpo && JSON.stringify(corpo) }); }
  catch { throw new Error("Sem conexão com o servidor. Confira a internet."); }
  if (r.status === 429) throw new Error("Muitos pedidos seguidos. Espere um minuto.");
  if (!r.ok) throw Object.assign(new Error("O servidor não respondeu. Tente de novo."), { status: r.status });
  return r.json();
}
const login = (caminho, corpo) => pedir("https://player-auth.services.api.unity.com/v1/authentication/" + caminho, corpo, { ProjectId: PROJETO, UnityEnvironment: "production" });
const minha = () => ({ Authorization: "Bearer " + eu.passe });
const dado = (classe, nome) => pedir(`https://cloud-save.services.api.unity.com/v1/data/projects/${PROJETO}/players/${eu.id}/${classe}items?keys=${nome}`, null, minha()).then(r => r.results[0]?.value);
const portaria = (funcao, params = {}) => pedir(`https://cloud-code.services.api.unity.com/v1/projects/${PROJETO}/modules/Portaria/${funcao}`, { params }, minha()).then(r => r.output);

function avisar(texto, erro = false) { $("recado").textContent = texto; $("recado").hidden = !texto; $("recado").classList.toggle("erro", erro); }
const numero = n => Number(n || 0).toLocaleString("pt-BR");
const PATENTES = ["Recruta", "Cabo", "Sargento", "Tenente", "Capitão", "Major", "Lenda"];
const patente = p => PATENTES[Math.min(6, Math.floor(Math.max(0, p || 0) / 400))];
const limpa = c => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
const bonita = c => c.replace(/^(..)(....)(....)(....)$/, "$1-$2-$3-$4");

function mostrarChave(codigo) {
  $("chave-atual").textContent = codigo ? `Sua conta usa a chave ${bonita(codigo)}. Abra o jogo com este Google e entre direto.` : "Sua conta ainda não tem chave.";
  $("chave-rotulo").textContent = codigo ? "Trocar por outra chave" : "Digite a chave que você recebeu";
}
async function abrir(r) {
  eu = { id: r.userId || r.user?.id, passe: r.idToken };
  sessionStorage.setItem(SESSAO, r.sessionToken);
  const [texto, codigo] = await Promise.all([dado("", "progresso"), dado("protected/", "portaria")]);
  const p = texto ? (typeof texto === "string" ? JSON.parse(texto) : texto) : null;
  $("titulo").textContent = p?.nickname || "Jogador";
  $("ident").textContent = p?.uid ? `ID ${p.uid}` : "Abra o jogo com este Google para o perfil aparecer aqui.";
  $("nivel").textContent = numero(p?.level || 1); $("moedas").textContent = numero(p?.coins); $("diamantes").textContent = numero(p?.diamonds);
  $("vitorias").textContent = numero(p?.stats?.wins); $("eliminacoes").textContent = numero(p?.stats?.kills); $("partidas").textContent = numero(p?.stats?.matches);
  $("battle").textContent = patente(p?.rankBattle); $("squad").textContent = patente(p?.rankDuel);
  mostrarChave(codigo || "");
  $("entrada").hidden = true; $("painel").hidden = $("sair").hidden = false;
  avisar("");
}
function sair() {
  eu = null;
  sessionStorage.removeItem(SESSAO);
  window.google?.accounts.id.disableAutoSelect();
  $("titulo").textContent = "Entrar"; $("codigo").value = "";
  $("entrada").hidden = false; $("painel").hidden = $("sair").hidden = true;
  avisar("");
}
// signInOnly: não cria conta. Uma conta vazia criada aqui atrapalharia o convidado que fosse vincular este Google no jogo.
async function comGoogle(resposta) {
  avisar("Entrando...");
  try { await abrir(await login("external-token/google.com", { idProvider: "google.com", token: resposta.credential, signInOnly: true })); }
  catch (e) {
    sair();
    avisar(e.status >= 400 && e.status < 500 ? "Esse Google ainda não tem conta no Fire Royale. Abra o jogo, entre com ele uma vez e volte aqui." : e.message, true);
  }
}
function botaoGoogle() {
  google.accounts.id.initialize({ client_id: GOOGLE, callback: comGoogle, auto_select: false });
  google.accounts.id.renderButton($("google"), { theme: "filled_black", size: "large", shape: "rectangular", text: "signin_with", locale: "pt-BR", width: Math.min(320, ($("google").clientWidth || 300) - 20) });
}

const RESPOSTAS = { wrong: "Chave não encontrada. Confira letra por letra.", used: "Essa chave já está em uso por outra pessoa.", blocked: "Essa chave foi bloqueada.", expired: "Essa chave venceu.", closed: "O servidor está em manutenção. Tente mais tarde." };
$("chave").addEventListener("submit", async e => {
  e.preventDefault();
  const codigo = limpa($("codigo").value), botao = e.target.querySelector("button");
  if (!codigo) return avisar("Digite a chave.", true);
  botao.disabled = true;
  avisar("Conferindo a chave...");
  try {
    const { state } = await portaria("Enter", { code: codigo, version: "site" });
    // Registrar pelo site não ocupa vaga: devolve a que o servidor acabou de dar.
    if (state === "ok") await portaria("Leave").catch(() => { });
    if (state === "ok" || state === "full") { mostrarChave(codigo); $("codigo").value = ""; avisar("Chave registrada. Agora é só abrir o jogo."); }
    else avisar(RESPOSTAS[state] || "Não deu para registrar a chave.", true);
  } catch (erro) { avisar(erro.status === 401 ? "Sua entrada venceu. Saia e entre de novo." : erro.message, true); }
  finally { botao.disabled = false; }
});
$("sair").addEventListener("click", sair);

const s = document.createElement("script");
s.src = "https://accounts.google.com/gsi/client";
s.async = true;
s.onload = botaoGoogle;
s.onerror = () => avisar("O login do Google não carregou. Confira a internet ou o bloqueador de anúncios.", true);
document.head.append(s);
const antiga = sessionStorage.getItem(SESSAO);
if (antiga) { avisar("Entrando..."); login("session-token", { sessionToken: antiga }).then(abrir).catch(sair); }
