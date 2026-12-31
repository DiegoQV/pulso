import { day, offset, type Order } from "./model";

export const labels = {
  name: "Cliente",
  phone: "Teléfono",
  dni: "DNI",
  brand: "Marca",
  model: "Modelo",
  color: "Color",
  serial: "IMEI",
  fault: "Falla",
  physical: "Estado físico",
  accessories: "Accesorios",
  service: "Servicio",
  estimate: "Estimación sin aprobar",
  due: "Entrega",
  dueTime: "Hora",
  priority: "Prioridad",
};
export type Slot = keyof typeof labels;
export type Draft = Partial<
  Record<Exclude<Slot, "priority">, string> & { priority: Order["priority"] }
>;

const digits = [
  "cero",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
];
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
function asDigits(s: string) {
  return fold(s)
    .replace(/[a-z]+/g, (w) =>
      digits.includes(w) ? String(digits.indexOf(w)) : w,
    )
    .replace(/[\s.,-]/g, "")
    .replace(/^\+/, "");
}

export function validImei(s: string) {
  if (!/^\d{15}$/.test(s) || /^(\d)\1+$/.test(s)) return false;
  return (
    [...s].reduce((sum, d, i) => {
      const n = Number(d) * (1 + (i % 2));
      return sum + (n > 9 ? n - 9 : n);
    }, 0) %
      10 ===
    0
  );
}

const units = [
  ...digits,
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciseis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
];
const tens = [
  "",
  "",
  "",
  "treinta",
  "cuarenta",
  "cincuenta",
  "sesenta",
  "setenta",
  "ochenta",
  "noventa",
];
const hundreds = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
];
function price(s: string): string | undefined {
  const v = fold(s)
    .replace(/^(?:de |por |es |serian )?(?:s\/\.?\s*)?/, "")
    .replace(/\s*sol(?:es)?$/, "")
    .trim();
  if (/^\d{1,6}(?:[.,]\d{1,2})?$/.test(v)) return v.replace(",", ".");
  if (v === "cien") return "100";
  const parts = v.replace(/veinti([a-z]+)/, "veinte y $1").split(" ");
  const h = hundreds.indexOf(parts[0]);
  if (h > 0) parts.shift();
  const base = Math.max(h, 0) * 100;
  if (!parts.length && h > 1) return String(base);
  if (parts.length === 1 && units.includes(parts[0]))
    return String(base + units.indexOf(parts[0]));
  const t = parts[0] === "veinte" ? 2 : tens.indexOf(parts[0]);
  if (t > 0 && parts.length === 1) return String(base + t * 10);
  const u = digits.indexOf(parts[2]);
  if (t > 0 && parts.length === 3 && parts[1] === "y" && u > 0)
    return String(base + t * 10 + u);
}

function delivery(
  value: string,
  today: string,
  draft: Draft,
  warnings: string[],
) {
  const match =
    /^(pasado manana|manana|hoy)(?:\s+(?:a (?:la|las) )?(.+))?$/.exec(
      fold(value).replace(/\s*,\s*/g, " "),
    );
  if (!match)
    return warnings.push("Revisa la fecha de entrega en el último paso.");
  draft.due = offset(
    ["hoy", "manana", "pasado manana"].indexOf(match[1]),
    today,
  );
  delete draft.dueTime;
  if (!match[2]) return;
  const hm =
    /^(\d{1,2}|[a-z]+)(?::([0-5]\d))?\s*(am|pm|de la tarde|de la noche|de la manana)?$/.exec(
      match[2].replace(/\./g, "").replace(/([ap]) m$/, "$1m"),
    );
  if (hm) {
    let h = /^\d+$/.test(hm[1])
      ? Number(hm[1])
      : units.indexOf(hm[1] === "una" ? "uno" : hm[1]);
    if (hm[3] && h >= 1 && h <= 12)
      h = (h % 12) + (/am|manana/.test(hm[3]) ? 0 : 12);
    else if (hm[3] || (h > 0 && h <= 12 && !hm[2])) h = -1;
    if (h >= 0 && h < 24) {
      draft.dueTime = String(h).padStart(2, "0") + ":" + (hm[2] ?? "00");
      return;
    }
  }
  warnings.push(
    "Confirma la hora de entrega. Puedes decir «a las cinco de la tarde».",
  );
}

// Split on spoken field names even when the keyboard omits punctuation.
// All other speech is discarded unless it matches a supported phrase.
const fields = {
  dni: "d\\.?\\s?n\\.?\\s?i\\.?|documento",
  phone: "tel[eé]fono|contacto|celular(?=\\s*[:+\\d])",
  name: "cliente|nombre(?: completo)?",
  serial: "imei|i mei|i m e i",
  brand: "marca",
  model: "modelo",
  device: "equipo",
  color: "color",
  fault: "falla(?: reportada)?|problema",
  physical: "estado f[ií]sico",
  accessories: "(?:sin )?accesorios",
  service: "servicio|(?:primero |solo )?diagn[oó]stico(?: previo| primero)?",
  estimate:
    "precio(?: estimado)?|presupuesto(?: estimado)?|estimado|cobrar|por(?=\\s+(?:s\\/\\s*)?\\d+(?:[.,]\\d+)?\\s*soles)",
  due: "entrega(?: estimada)?(?: para)?",
  priority: "prioridad",
  reminder: "avisar|llamar|le avisamos|avisamos",
};
const keys = Object.keys(fields) as (keyof typeof fields)[];
const marker = new RegExp(
  "\\b(?:" +
    Object.values(fields)
      .map((x) => "(" + x + ")")
      .join("|") +
    ")(?=[\\s:,.]|$)",
  "gi",
);
const brandNames = [
  "Samsung",
  "Xiaomi",
  "Apple",
  "Motorola",
  "Huawei",
  "Honor",
  "Oppo",
  "Realme",
  "Vivo",
  "Infinix",
  "Tecno",
  "Nokia",
  "OnePlus",
  "ZTE",
  "LG",
  "Google",
];
function equipment(s: string, draft: Draft) {
  const words = s.replace(/^(?:un |una )/i, "").split(" ");
  const first = fold(words[0]);
  const brand = brandNames.find((b) => fold(b) === first);
  if (brand) {
    draft.brand = brand;
    words.shift();
  } else if (/^(redmi|poco|iphone|ipad|galaxy|moto)$/.test(first))
    draft.brand = (
      {
        redmi: "Xiaomi",
        poco: "Xiaomi",
        iphone: "Apple",
        ipad: "Apple",
        galaxy: "Samsung",
        moto: "Motorola",
      } as Record<string, string>
    )[first];
  else return false;
  if (
    /^(negro|blanco|azul|verde|rojo|gris|morado|dorado|plateado|rosa|amarillo)$/i.test(
      words.at(-1) ?? "",
    )
  )
    draft.color = words.pop();
  if (words.length) draft.model = words.join(" ");
  return true;
}

export function interpret(text: string, today = day()) {
  const draft: Draft = {};
  const warnings: string[] = [];
  const raw = text
    .slice(0, 1400)
    .replace(/\s+/g, " ")
    .replace(/\bd\.\s*n\.\s*i\.?/gi, "DNI")
    .replace(/\b([ap])\.\s*m\.?/gi, "$1m")
    .replace(
      /\b(?:el precio (?:es |será )?de|se cobrar[áa]n?|ser[ií]an(?= \d+(?:[,.]\d+)? soles))/gi,
      "precio",
    )
    // Spoken dictation often comes back as one continuous phrase.
    .replace(
      /\s+(?=(?:pantalla (?:rota|quebrada|negra)|no (?:carga|prende|enciende|reconoce)|cambio de |reemplazo de )\b)/gi,
      ", ",
    )
    .trim();
  if (/\b(?:clave|pin|contrase[nñ]a|patr[oó]n|desbloqueo)\b/i.test(raw))
    return {
      draft,
      warnings: [
        "Quita las claves y los datos de desbloqueo antes de continuar.",
      ],
    };
  const seen = new Set<string>();
  for (const part of raw.split(/;|[,.](?!\d)/)) {
    const line = part
      .trim()
      .replace(/^(?:pulso\s*)?(?:comienza|empezar|tiene)\s*/i, "")
      .trim();
    if (!line || /^(?:pulso|y)$/i.test(line)) continue;
    const matches = Array.from(line.matchAll(marker));
    const prefix = line
      .slice(0, matches[0]?.index ?? line.length)
      .replace(/\s+y$/i, "")
      .trim();
    if (prefix && !equipment(prefix, draft)) {
      if (
        /^(?:pantalla (?:rota|quebrada|negra)|no (?:carga|enciende|prende|funciona|reconoce)|se apaga|bater[ií]a hinchada)/i.test(
          prefix,
        )
      )
        draft.fault = prefix;
      else if (/^(?:cambio|reparaci[oó]n|limpieza|reemplazo) de /i.test(prefix))
        draft.service = prefix;
      else if (/^(?:por |s\/\s*)?\d+(?:[.,]\d+)?\s*soles$/i.test(prefix))
        draft.estimate = price(prefix);
      else
        warnings.push(
          "Hay una frase sin asignar. Usa «equipo», «falla» o «servicio».",
        );
    }
    matches.forEach((m, i) => {
      const key = keys[m.slice(1).findIndex(Boolean)];
      let v = line
        .slice(m.index! + m[0].length, matches[i + 1]?.index)
        .replace(/^\s*:?\s*/, "")
        .replace(/\s+y$/i, "")
        .trim();
      if (key === "service" && /diagn/i.test(m[0])) v = "Diagnóstico previo";
      if (key === "accessories" && /^sin/i.test(m[0])) v = "Sin accesorios";
      if (!v) return;
      if (seen.has(key))
        warnings.push("Se repitió un dato. Comprueba el valor elegido.");
      seen.add(key);
      switch (key) {
        case "device":
          if (!equipment(v, draft))
            warnings.push("Indica la marca y el modelo por separado.");
          break;
        case "serial":
        case "phone":
        case "dni": {
          const value = asDigits(v);
          const ok =
            key === "serial"
              ? validImei(value)
              : (key === "dni" ? /^\d{8}$/ : /^(?:51)?9\d{8}$/).test(value);
          if (ok) draft[key] = key === "phone" ? value.slice(-9) : value;
          else
            warnings.push(
              "Revisa el dato de " + labels[key] + ". No se aplicó.",
            );
          break;
        }
        case "estimate": {
          const amount = price(v);
          if (amount !== undefined) draft.estimate = amount;
          else warnings.push("Precio dudoso. Escríbelo en la confirmación.");
          break;
        }
        case "due":
          delivery(v, today, draft, warnings);
          break;
        case "priority": {
          const p = (["Normal", "Alta", "Urgente"] as const).find(
            (s) => fold(s) === fold(v),
          );
          if (p) draft.priority = p;
          else warnings.push("Revisa la prioridad.");
          break;
        }
        case "reminder":
          warnings.push(
            "El aviso al cliente no es una entrega. Anótalo en observaciones.",
          );
          break;
        default:
          draft[key] = v;
      }
    });
  }
  for (const k of Object.keys(draft) as Slot[]) {
    const v = draft[k];
    if (
      !v ||
      v.length >
        (k === "name"
          ? 80
          : ["model", "color", "brand"].includes(k)
            ? 40
            : 500) ||
      ([
        "name",
        "model",
        "brand",
        "service",
        "fault",
        "physical",
        "accessories",
        "color",
      ].includes(k) &&
        /(?:s\/|\bsoles\b|\d{7,})/i.test(v))
    ) {
      delete draft[k];
      warnings.push("Comprueba el campo " + labels[k] + ".");
    }
  }
  return { draft, warnings: [...new Set(warnings)] };
}
