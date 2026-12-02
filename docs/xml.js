export const MAX_BYTES = 1024 * 1024;

const MAX_ELEMENTS = 1000;
const MAX_DEPTH = 32;
const MAX_ROWS = 4000;
const MAX_PATH_LENGTH = 256;
const MAX_SEGMENT_LENGTH = 60;
const PATH_SEPARATOR = " / ";
const XMLNS_NAMESPACE = "http://www.w3.org/2000/xmlns/";
const XML_ERROR_NAMESPACE = "http://www.mozilla.org/newlayout/xml/parsererror.xml";
const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
const WINDOWS_1252_C1 = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f" + "\u0090‘’“”•–—˜™š›œ\u009džŸ";
const PAGE_LENGTH = 6000;
const PAGE_LINE_LOOKBACK = 800;

function fileEncoding(bytes) {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return "utf-8";
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return "utf-16le";
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return "utf-16be";
  if (bytes[0] === 0x3c && bytes[1] === 0) return "utf-16le";
  if (bytes[0] === 0 && bytes[1] === 0x3c) return "utf-16be";

  // The XML declaration uses ASCII characters, even with a legacy encoding.
  const prefix = new TextDecoder("windows-1252").decode(bytes.subarray(0, 6));
  if (!/^<\?xml[ \t\r\n]/.test(prefix)) return "utf-8";

  let end = 6;
  while (end + 1 < bytes.length && !(bytes[end] === 0x3f && bytes[end + 1] === 0x3e)) end++;
  const declaration = new TextDecoder("windows-1252").decode(bytes.subarray(0, end + 2));
  const encoding = /[ \t\r\n]encoding[ \t\r\n]*=[ \t\r\n]*(['"])([A-Za-z][A-Za-z0-9._-]*)\1/.exec(declaration);
  return encoding?.[2] ?? "utf-8";
}

function decodeSource(buffer) {
  const encoding = fileEncoding(new Uint8Array(buffer));
  let decoder;
  try {
    decoder = new TextDecoder(encoding, { fatal: true });
  } catch {
    throw new Error(`La codificación XML «${encoding.slice(0, 60)}» no es compatible con este navegador.`);
  }
  try {
    const source = decoder.decode(buffer);
    // Some decoders preserve Latin-1 control codes for Windows-1252 punctuation.
    return decoder.encoding === "windows-1252"
      ? source.replace(/[\u0080-\u009f]/g, (character) => WINDOWS_1252_C1[character.charCodeAt(0) - 0x80])
      : source;
  } catch {
    throw new Error("El archivo contiene caracteres incompatibles con su codificación XML.");
  }
}

function rejectDoctype(source) {
  // A DTD can only occur in the prolog. Skip complete comments and processing instructions.
  const prolog = /[ \t\r\n]*(<!--|<\?|<!DOCTYPE(?=[ \t\r\n]))/y;
  for (let match = prolog.exec(source); match; match = prolog.exec(source)) {
    if (match[1] === "<!DOCTYPE") {
      throw new Error("Este lector no admite declaraciones DTD. Usa un XML sin DTD.");
    }
    const terminator = match[1] === "<!--" ? "-->" : "?>";
    const end = source.indexOf(terminator, prolog.lastIndex);
    if (end === -1) return;
    prolog.lastIndex = end + terminator.length;
  }
}

function parserError(document) {
  const standardError = document.getElementsByTagNameNS(XML_ERROR_NAMESPACE, "parsererror")[0];
  if (standardError) return standardError;

  // Chromium and WebKit can place the error panel inside a partially parsed root element.
  for (const element of document.getElementsByTagNameNS(XHTML_NAMESPACE, "parsererror")) {
    if (element.firstElementChild?.localName === "h3" && element.hasAttribute("style")) return element;
  }
  return null;
}

function readDocument(source) {
  if (!source.trim()) throw new Error("El archivo está vacío o no contiene una etiqueta raíz.");
  rejectDoctype(source);
  const document = new DOMParser().parseFromString(source, "application/xml");
  const error = parserError(document);
  if (error || !document.documentElement) {
    const detail = error?.textContent ?? "";
    if (/excessive depth|depth limit/i.test(detail)) throw new Error("El XML supera el límite de 32 niveles.");
    const location = /\bline(?: number)?\s+(\d+)[\s,]+(?:at\s+)?column\s+(\d+)/i.exec(detail);
    if (location) throw new Error(`El XML no es válido en la línea ${location[1]}, columna ${location[2]}.`);
    throw new Error("El XML no es válido. Revisa las etiquetas, los atributos y los caracteres especiales.");
  }
  return document;
}

function extendPath(parent, name, occurrence) {
  if (name.length > MAX_SEGMENT_LENGTH) {
    const codePoint = name.codePointAt(MAX_SEGMENT_LENGTH - 1);
    const limit = codePoint > 0xffff ? MAX_SEGMENT_LENGTH - 1 : MAX_SEGMENT_LENGTH;
    name = `${name.slice(0, limit)}…`;
  }
  const segment = `${name}[${occurrence}]`;
  if (!parent) return segment;
  const path = `${parent}${PATH_SEPARATOR}${segment}`;
  if (path.length <= MAX_PATH_LENGTH) return path;
  const retained = path.indexOf(PATH_SEPARATOR, path.length - MAX_PATH_LENGTH + 1);
  return `…${path.slice(retained)}`;
}

function isXmlSpace(character) {
  return character === " " || character === "\t" || character === "\r" || character === "\n";
}

function trimXmlText(text) {
  let start = 0;
  let end = text.length;
  while (start < end && isXmlSpace(text[start])) start++;
  while (end > start && isXmlSpace(text[end - 1])) end--;
  return text.slice(start, end);
}

export function parseXml(buffer) {
  if (buffer.byteLength > MAX_BYTES) throw new Error("El archivo supera 1 MiB. Selecciona un XML más pequeño.");
  const source = decodeSource(buffer);
  const document = readDocument(source);
  const rootElement = document.documentElement;
  const rows = [];
  let elements = 0;
  let attributes = 0;

  function appendRow(title, detail, depth, path) {
    if (rows.length === MAX_ROWS) throw new Error("El XML supera el límite de 4000 filas.");
    rows.push({ title, detail, depth, path });
  }

  function visit(element, depth, parentPath, occurrence) {
    if (depth >= MAX_DEPTH) throw new Error("El XML supera el límite de 32 niveles.");
    if (elements === MAX_ELEMENTS) throw new Error("El XML supera el límite de 1000 etiquetas.");
    elements++;

    const name = element.tagName;
    const path = extendPath(parentPath, name, occurrence);
    const fields = [];
    for (const attribute of element.attributes) {
      if (attribute.namespaceURI === XMLNS_NAMESPACE) continue;
      fields.push(`@${attribute.name} = ${attribute.value}`);
    }
    attributes += fields.length;
    appendRow(`<${name}>`, fields.join("\n"), depth, path);

    const siblingCounts = new Map();
    for (let child = element.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const count = (siblingCounts.get(child.tagName) ?? 0) + 1;
        siblingCounts.set(child.tagName, count);
        visit(child, depth + 1, path, count);
      } else if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) {
        const value = trimXmlText(child.data);
        if (value) appendRow("Texto", value, depth + 1, path);
      }
    }
  }

  visit(rootElement, 0, "", 1);
  return { source, root: rootElement.tagName, elements, attributes, rows };
}

function isLineEnd(source, index) {
  return source[index] === "\n" || (source[index] === "\r" && source[index + 1] !== "\n");
}

function pageEnd(source, start) {
  const limit = Math.min(start + PAGE_LENGTH, source.length);
  if (limit === source.length) return limit;

  for (let index = limit - 1; index >= limit - PAGE_LINE_LOOKBACK; index--) {
    if (isLineEnd(source, index)) return index + 1;
  }
  const splitsCrLf = source[limit - 1] === "\r" && source[limit] === "\n";
  const splitsSurrogatePair = source.codePointAt(limit - 1) > 0xffff;
  return splitsCrLf || splitsSurrogatePair ? limit - 1 : limit;
}

export function sourcePages(source) {
  const pages = [];
  let start = 0;
  let line = 1;
  do {
    const end = pageEnd(source, start);
    const firstLine = line;
    for (let index = start; index < end; index++) {
      if (isLineEnd(source, index)) line++;
    }
    const lastLine = isLineEnd(source, end - 1) ? line - 1 : line;
    pages.push({ text: source.slice(start, end), firstLine, lastLine });
    start = end;
  } while (start < source.length);
  return pages;
}
