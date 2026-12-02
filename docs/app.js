import { MAX_BYTES, parseXml, sourcePages } from "./xml.js";

const byId = (id) => document.getElementById(id);
const fileInput = byId("file");
const dropZone = byId("drop-zone");
const notice = byId("notice");
const search = byId("search");
const rows = byId("rows");
const structureTab = byId("structure-tab");
const sourceTab = byId("source-tab");
const rowsPerPage = 60;
let activeRequest = 0;
let current = null;
let mode = "structure";
let page = 0;

function setNotice(message = "", error = false) {
  notice.textContent = message;
  notice.classList.toggle("error", error);
  notice.hidden = !message;
}

async function load(name, read) {
  const request = ++activeRequest;
  setNotice("Leyendo XML…");
  try {
    const bytes = await read();
    if (request !== activeRequest) return;
    const parsed = parseXml(bytes);
    const indexedRows = parsed.rows.map((row) => ({
      ...row,
      titleIndex: row.title.toLowerCase(),
      detailIndex: row.detail.toLowerCase(),
    }));
    current = { name, bytes, parsed, indexedRows, pages: sourcePages(parsed.source) };
    search.value = "";
    byId("filename").textContent = shorten(name, 170);
    const tags = quantity(parsed.elements, "etiqueta", "etiquetas");
    const attrs = quantity(parsed.attributes, "atributo", "atributos");
    byId("summary").textContent = `XML válido · ${tags} · ${attrs} · Raíz: <${shorten(parsed.root, 100)}>`;
    byId("empty").hidden = true;
    byId("document").hidden = false;
    setNotice();
    selectMode("structure");
  } catch (error) {
    if (request === activeRequest) setNotice(error.message || "No se pudo leer el archivo.", true);
  }
}

function fromFile(file) {
  if (!file) return;
  if (file.size > MAX_BYTES) {
    ++activeRequest;
    setNotice("El archivo supera el límite de 1 MiB.", true);
    return;
  }
  void load(file.name, () => file.arrayBuffer());
}

function quantity(count, singular, plural) {
  return `${count.toLocaleString("es-MX")} ${count === 1 ? singular : plural}`;
}

function shorten(value, limit) {
  if (value.length <= limit) return value;
  const end = /[\uD800-\uDBFF]/u.test(value[limit - 1]) ? limit - 1 : limit;
  return value.slice(0, end) + "…";
}

function appendText(parent, tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

function makeRow(row, showContext) {
  const item = document.createElement("li");
  item.className = `row depth-${showContext ? 0 : Math.min(row.depth, 5)}`;
  appendText(item, "p", "row-title", shorten(row.title, 192));
  if (showContext) appendText(item, "p", "row-context", row.path);
  if (row.detail) appendText(item, "p", "row-value", shorten(row.detail, 620));
  if (row.detail.length > 620 || row.title.length > 192) {
    const details = document.createElement("details");
    appendText(details, "summary", "", "Ver contenido completo");
    details.addEventListener("toggle", () => {
      if (details.open && details.childElementCount === 1) {
        appendText(details, "pre", "", row.detail ? `${row.title}\n${row.detail}` : row.title);
      }
    });
    item.append(details);
  }
  return item;
}

function selectMode(view) {
  mode = view;
  page = 0;
  const original = mode === "source";
  structureTab.setAttribute("aria-pressed", String(!original));
  sourceTab.setAttribute("aria-pressed", String(original));
  byId("structure").hidden = original;
  byId("source").hidden = !original;
  render();
}

function render() {
  if (!current) return;
  let count;
  let suffix = "";
  if (mode === "source") {
    count = current.pages.length;
    const section = current.pages[page];
    byId("code").textContent = section.text;
    suffix = section.firstLine === section.lastLine
      ? ` · Línea ${section.firstLine}`
      : ` · Líneas ${section.firstLine}–${section.lastLine}`;
  } else {
    const query = search.value.trim().toLowerCase();
    const matches = query
      ? current.indexedRows.filter((row) => row.titleIndex.includes(query) || row.detailIndex.includes(query))
      : current.indexedRows;
    count = Math.max(1, Math.ceil(matches.length / rowsPerPage));
    byId("match-count").textContent = query
      ? (matches.length ? quantity(matches.length, "coincidencia", "coincidencias") : "Sin coincidencias.")
      : "";
    const items = matches.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
    rows.replaceChildren(...items.map((row) => makeRow(row, Boolean(query))));
  }
  byId("pager").hidden = count <= 1;
  byId("previous").disabled = page === 0;
  byId("next").disabled = page + 1 >= count;
  byId("page-label").textContent = `Página ${page + 1} de ${count}${suffix}`;
}

function saveCopy() {
  if (!current) return;
  const url = URL.createObjectURL(new Blob([current.bytes], { type: "application/xml" }));
  const link = document.createElement("a");
  const base = current.name.replace(/\.xml$/iu, "").replace(/[^\p{L}\p{N}._ -]/gu, "_").trim();
  link.href = url;
  link.download = `${base.slice(0, 80) || "documento"}-copia.xml`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

byId("open").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  fromFile(fileInput.files[0]);
  fileInput.value = "";
});
dropZone.addEventListener("dragover", (event) => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
  dropZone.classList.add("dragging");
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("dragging");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("dragging");
  fromFile(event.dataTransfer.files[0]);
});
byId("save").addEventListener("click", saveCopy);
structureTab.addEventListener("click", () => selectMode("structure"));
sourceTab.addEventListener("click", () => selectMode("source"));
search.addEventListener("input", () => {
  page = 0;
  render();
});
byId("previous").addEventListener("click", () => {
  if (page > 0) {
    page--;
    render();
  }
});
byId("next").addEventListener("click", () => {
  if (!byId("next").disabled) {
    page++;
    render();
  }
});
