import { CAMERA, STYLE, RATIOS, composePrompt, imageGraph, videoGraph } from "./workflows.js";

const uuid = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
const $ = (id) => document.getElementById(id);
const clientId = Math.random().toString(36).slice(2);
const pending = new Map(); // prompt_id -> label
const STORE = "motion.gallery";
let mode = "image";
let items = JSON.parse(localStorage.getItem(STORE) || "[]");

const say = (text) => { $("status").textContent = text; };

function fill(select, values) {
  select.replaceChildren(...values.map((v) => new Option(v, v)));
}

async function api(path, options) {
  const res = await fetch(path, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const nodeErrors = Object.values(body.node_errors || {}).flatMap((n) => n.errors.map((e) => `${e.message} ${e.details}`));
    throw new Error(nodeErrors[0] || body.error?.message || `${path} failed (${res.status})`);
  }
  return body;
}

async function loadModels() {
  const folders = mode === "image"
    ? { model: "checkpoints" }
    : { model: "diffusion_models", textEncoder: "text_encoders", vae: "vae" };
  let missing = [];
  for (const [id, folder] of Object.entries(folders)) {
    const files = await api(`/models/${folder}`);
    fill($(id), files);
    if (!files.length) missing.push(`models/${folder}`);
  }
  $("generate").disabled = missing.length > 0;
  say(missing.length ? `No model files yet. Add them to engine/${missing.join(", engine/")} (see the README), then reload.` : "");
}

function setMode(next) {
  mode = next;
  document.body.dataset.mode = mode;
  document.querySelectorAll("nav button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.mode === mode));
  fill($("ratio"), Object.keys(RATIOS[mode]));
  $("cfg").value = mode === "image" ? 7 : 5;
  loadModels().catch((e) => say(e.message));
}

const viewUrl = (file) => `/view?${new URLSearchParams({ filename: file.filename, subfolder: file.subfolder || "", type: file.type })}`;

function render() {
  $("hero").hidden = items.length > 0;
  $("gallery").replaceChildren(...items.map((item) => {
    const figure = document.createElement("figure");
    const isVideo = /\.(mp4|webm|mov|mkv)$/i.test(item.filename);
    const media = document.createElement(isVideo ? "video" : "img");
    media.src = viewUrl(item);
    if (isVideo) Object.assign(media, { controls: true, loop: true, muted: true });
    else media.alt = item.prompt;
    const caption = document.createElement("figcaption");
    caption.textContent = item.prompt;
    figure.append(media, caption);
    return figure;
  }));
}

async function collect(promptId) {
  const label = pending.get(promptId);
  if (label === undefined) return;
  const entry = (await api(`/history/${promptId}`))[promptId];
  if (!entry) return;
  pending.delete(promptId);
  const files = Object.values(entry.outputs).flatMap((o) => o.images || []).filter((f) => f.type === "output");
  items = [...files.map((f) => ({ ...f, prompt: label })), ...items].slice(0, 200);
  localStorage.setItem(STORE, JSON.stringify(items));
  render();
  say(pending.size ? `${pending.size} still in the queue` : "");
}

function connect() {
  const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?clientId=${clientId}`);
  ws.onmessage = ({ data }) => {
    if (typeof data !== "string") return; // binary preview frames
    const { type, data: d } = JSON.parse(data);
    if (!pending.has(d?.prompt_id)) return;
    if (type === "progress") say(`Rendering: step ${d.value} of ${d.max}`);
    // history is written before this message, but after execution_success
    if (type === "executing" && d.node === null) collect(d.prompt_id).catch((e) => say(e.message));
    if (type === "execution_error") { pending.delete(d.prompt_id); say(`Failed: ${d.exception_message}`); }
    if (type === "execution_interrupted") { pending.delete(d.prompt_id); say("Stopped."); }
  };
  // Anything that finished while disconnected is picked up on reconnect.
  ws.onopen = () => pending.forEach((_, id) => collect(id).catch((e) => say(e.message)));
  ws.onclose = () => setTimeout(connect, 2000);
}

async function uploadStartFrame() {
  const file = $("start").files[0];
  if (!file) return null;
  const form = new FormData();
  form.append("image", file);
  const { name, subfolder } = await api("/upload/image", { method: "POST", body: form });
  return subfolder ? `${subfolder}/${name}` : name;
}

$("composer").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const [width, height] = RATIOS[mode][$("ratio").value];
    const prompt = composePrompt($("prompt").value, mode === "video" ? $("camera").value : "None", $("style").value);
    const settings = {
      model: $("model").value,
      prompt,
      negative: $("negative").value,
      width,
      height,
      steps: Number($("steps").value),
      cfg: Number($("cfg").value),
      seed: $("seed").value === "" ? Math.floor(Math.random() * 2 ** 32) : Number($("seed").value),
    };
    const graph = mode === "image"
      ? imageGraph({ ...settings, count: Number($("count").value) })
      : videoGraph({ ...settings, textEncoder: $("textEncoder").value, vae: $("vae").value, seconds: Number($("seconds").value), startImage: await uploadStartFrame() });
    // Registered before posting so a fast run cannot finish unnoticed.
    const prompt_id = uuid();
    pending.set(prompt_id, prompt);
    say("Queued.");
    await api("/prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt: graph, client_id: clientId, prompt_id }),
    }).catch((error) => { pending.delete(prompt_id); throw error; });
  } catch (error) {
    say(error.message);
  }
});

$("cancel").addEventListener("click", () => fetch("/interrupt", { method: "POST" }).catch((e) => say(e.message)));
document.querySelectorAll("nav button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

fill($("camera"), Object.keys(CAMERA));
fill($("style"), Object.keys(STYLE));
render();
connect();
setMode("image");
