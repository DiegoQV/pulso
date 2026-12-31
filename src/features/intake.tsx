import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  ChevronRight,
  ClipboardPlus,
  Check,
  Camera,
  Trash2,
  Save as SaveIcon,
} from "lucide-react";
import {
  type Customer,
  type Device,
  type Order,
  type Data,
  checks,
  tests,
  day,
  offset,
  technicians,
  customer,
  device,
  commands,
} from "@/domain/model";
import {
  ModuleTitle,
  Button,
  Field,
  type Props,
  type Save,
  Modal,
} from "@/components/ui";
import { draft } from "@/lib/draft";
import { api } from "@/lib/api";
import { type Draft, validImei } from "@/domain/dictation";
import { VoiceEntry } from "./voice";
import { PhotoScan } from "./scan";
type Person = Omit<Customer, "id">;
type Phone = Omit<Device, "id" | "customerId">;
export function CustomerFields({
  value,
  set,
}: {
  value: Person;
  set: (v: Person) => void;
}) {
  return (
    <>
      <Field label="Nombre completo *">
        <input
          required
          maxLength={80}
          value={value.name}
          onChange={(e) => set({ ...value, name: e.target.value })}
        />
      </Field>
      <div className="grid2">
        <Field label="Teléfono *">
          <input
            type="tel"
            required
            placeholder="987 654 321"
            value={value.phone}
            onChange={(e) => set({ ...value, phone: e.target.value })}
          />
        </Field>
        <Field label="Correo electrónico">
          <input
            type="email"
            value={value.email}
            onChange={(e) => set({ ...value, email: e.target.value })}
          />
        </Field>
      </div>
    </>
  );
}
export function DeviceFields({
  value,
  set,
}: {
  value: Phone;
  set: (v: Phone) => void;
}) {
  return (
    <>
      <div className="grid2">
        {(["brand", "model", "serial", "color"] as const).map((k, i) => (
          <Field
            key={k}
            label={["Marca *", "Modelo *", "IMEI o serie", "Color"][i]}
          >
            <input
              required={i < 2}
              maxLength={40}
              value={value[k]}
              onChange={(e) => set({ ...value, [k]: e.target.value })}
            />
          </Field>
        ))}
      </div>
      <div className="scan-guide">
        <PhotoScan
          onRead={(serial) => set({ ...value, serial })}
          disabled={!!value.serial}
        />
        <small>
          {value.serial
            ? "Borra el campo IMEI o serie para volver a escanear."
            : "Usa el código de barras de la etiqueta. La imagen se procesa en este dispositivo."}
        </small>
        {/^\d{15}$/.test(value.serial) && !validImei(value.serial) && (
          <small className="amber">Revisa los dígitos si es un IMEI.</small>
        )}
      </div>
    </>
  );
}
const blank = { name: "", phone: "", email: "" },
  empty = { brand: "", model: "", serial: "", color: "" };
function CustomerSelect({
  data,
  id,
  set,
  create = true,
}: {
  data: Data;
  id: string;
  set: (v: string) => void;
  create?: boolean;
}) {
  return (
    <Field label="Cliente">
      <select
        required={!create}
        value={id}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">
          {create ? "+ Registrar nuevo cliente" : "Elegir cliente"}
        </option>
        {data.customers.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} · {c.phone}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function Register({
  data,
  save,
  close,
  phone,
  existing,
}: {
  data: Data;
  save: Save;
  close: () => void;
  phone: boolean;
  existing?: Customer;
}) {
  const [person, set] = useState<Person>(existing || blank),
    [dev, setDev] = useState(empty),
    [id, choose] = useState("");
  return (
    <Modal
      title={
        phone
          ? "Registrar equipo"
          : existing
            ? "Editar cliente"
            : "Nuevo cliente"
      }
      close={close}
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save(
              phone
                ? { type: "device", device: dev, customerId: id }
                : { type: "customer", customer: person, id: existing?.id },
            )
          )
            close();
        }}
      >
        {phone ? (
          <>
            <CustomerSelect data={data} id={id} set={choose} create={false} />
            <DeviceFields value={dev} set={setDev} />
          </>
        ) : (
          <>
            <CustomerFields value={person} set={set} />
            <DniField value={person} set={set} />
          </>
        )}
        <Button kind="primary" type="submit">
          Guardar
        </Button>
      </form>
    </Modal>
  );
}
function DniField({ value, set }: { value: Person; set: (p: Person) => void }) {
  return (
    <Field label="DNI (opcional)">
      <input
        autoComplete="off"
        inputMode="numeric"
        maxLength={8}
        pattern="[0-9]{8}"
        placeholder="8 dígitos"
        value={value.dni ?? ""}
        onChange={(e) =>
          set({ ...value, dni: e.target.value.replace(/\D/g, "") || undefined })
        }
      />
    </Field>
  );
}

function CustomerMatch({
  value,
  data,
  select,
}: {
  value: Person;
  data: Data;
  select: (id: string) => void;
}) {
  const [lookup, found] = useState<{ dni: string; id?: string | null }>();
  const dni = value.dni;
  useEffect(() => {
    if (!dni || dni.length !== 8) return;
    let current = true;
    const timer = setTimeout(() => {
      api
        .findDni(dni)
        .then(({ id }) => {
          if (current) found({ dni, id });
        })
        .catch(() => {
          if (current) found({ dni });
        });
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [dni]);
  const phone = value.phone.replace(/\D/g, "").replace(/^51(?=9\d{8}$)/, "");
  const byPhone =
    phone &&
    data.customers.find(
      (c) => c.phone.replace(/\D/g, "").replace(/^51(?=9\d{8}$)/, "") === phone,
    );
  const byDni =
    lookup &&
    lookup.dni === dni &&
    data.customers.find((c) => c.id === lookup.id);
  if (byPhone && byDni && byPhone.id !== byDni.id)
    return (
      <small className="amber" role="alert">
        El DNI y el teléfono corresponden a clientes distintos. Verifica los
        datos.
      </small>
    );
  const c = byDni || byPhone;
  if (c)
    return (
      <div className="notice between wrap" role="status">
        <div>
          <b>{c.name}</b>
          <small>
            Coincide el {byDni ? "DNI" : "teléfono"} · •••• {c.phone.slice(-4)}
          </small>
        </div>
        <Button onClick={() => select(c.id)}>Usar cliente existente</Button>
      </div>
    );
  return (
    <small role="status">
      {dni?.length !== 8
        ? "Busca solo entre clientes de esta sede."
        : lookup?.dni !== dni
          ? "Buscando en el taller…"
          : lookup.id === null
            ? "DNI nuevo en el taller. Completa el nombre y teléfono."
            : "No se pudo verificar el DNI. Revisa la conexión."}
    </small>
  );
}
async function photo(file: File) {
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1120 / Math.max(image.width, image.height));
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const src = canvas.toDataURL("image/jpeg", 0.75);
  if (src.length > 900000) throw Error();
  return { src, shared: false };
}
const steps = ["Cliente", "Equipo", "Inspección", "Evidencia", "Confirmar"];
type Fields = Pick<
  Order,
  | "fault"
  | "physical"
  | "notes"
  | "accessories"
  | "tech"
  | "due"
  | "priority"
  | "tray"
  | "tests"
> & { accepted: boolean; service: string; estimate: string; dueTime: string };
export function Intake({ data, save, go, filter }: Props) {
  const [step, jump] = useState(0),
    [openVoice, startVoice] = useState(filter === "voz"),
    [cid, choose] = useState(
      data.customers.find((c) => c.id === filter)?.id || "",
    ),
    [did, pick] = useState("");
  const [person, set] = useState<Person>(blank),
    [dev, setDev] = useState(empty),
    [damage, mark] = useState<string[]>([]),
    [photos, upload] = useState<Order["photos"]>([]);
  const [error, warn] = useState(""),
    [busy, working] = useState(false),
    [key] = useState(() => crypto.randomUUID());
  const { register, getValues, setValue } = useForm<Fields>({
    defaultValues: {
      tests: tests.map(() => checks[0]),
      due: offset(2),
      tech: technicians[0],
      priority: "Normal",
      fault: "",
      notes: "",
      tray: "",
      physical: "",
      accessories: "",
      service: "",
      estimate: "",
      dueTime: "",
      accepted: false,
    },
  });
  const phones = data.devices.filter((d) => d.customerId === cid),
    client = data.customers.find((c) => c.id === cid) || person,
    phone = phones.find((d) => d.id === did) || dev;
  function apply(v: Draft) {
    if (!cid)
      set((prev) => ({
        ...prev,
        name: v.name ?? prev.name,
        phone: v.phone ?? prev.phone,
        dni: v.dni ?? prev.dni,
      }));
    if (!did)
      setDev((prev) => ({
        ...prev,
        brand: v.brand ?? prev.brand,
        model: v.model ?? prev.model,
        serial: v.serial ?? prev.serial,
        color: v.color ?? prev.color,
      }));
    for (const k of [
      "fault",
      "physical",
      "accessories",
      "service",
      "estimate",
      "due",
      "priority",
    ] as const)
      if (v[k] !== undefined) setValue(k, v[k]);
    if (v.due) setValue("dueTime", v.dueTime ?? "");
    warn("");
  }
  function change(n: number) {
    startVoice(false);
    warn("");
    if (n < step) setValue("accepted", false);
    jump(n);
    window.scrollTo(0, 0);
  }
  async function advance() {
    if (step === 0 && !customer.safeParse(client).success)
      return warn("Revisa nombre, teléfono y correo.");
    if (step === 1 && !device.safeParse(phone).success)
      return warn("Indica la marca y modelo del equipo.");
    if (
      step === 1 &&
      !did &&
      dev.serial &&
      data.devices.some(
        (d) => d.serial.toLowerCase() === dev.serial.toLowerCase(),
      )
    )
      return warn(
        "Esa serie o IMEI ya está registrada. Comprueba el cliente y selecciona el equipo existente.",
      );
    if (step === 2 && !getValues("fault").trim())
      return warn("Describe la falla reportada.");
    if (step < 4) return change(step + 1);
    const values = getValues();
    const result = commands.safeParse({
      type: "intake",
      key,
      customerId: cid,
      deviceId: did,
      customer: cid ? undefined : person,
      device: did ? undefined : dev,
      intake: {
        ...values,
        dueTime: values.dueTime || undefined,
        estimate: values.estimate === "" ? undefined : Number(values.estimate),
        damage,
        photos,
      },
    });
    if (!result.success)
      return warn("Revisa los campos y confirma las condiciones de recepción.");
    const id = await save(result.data);
    if (id) go(id, "recibo");
  }
  return (
    <>
      <div className="between title">
        <ModuleTitle icon={ClipboardPlus}>Nueva reparación</ModuleTitle>
        <Button
          onClick={() => {
            if (confirm("¿Descartar esta recepción?")) go("Reparaciones");
          }}
        >
          Cancelar
        </Button>
      </div>
      <form
        className="card wizard"
        onSubmit={(e) => {
          e.preventDefault();
          void advance();
        }}
      >
        <div className="steps">
          {steps.map((s, i) => (
            <button
              type="button"
              aria-current={i === step ? "step" : undefined}
              aria-label={s}
              disabled={i >= step}
              key={s}
              className={step >= i ? "chosen" : ""}
              onClick={() => change(i)}
            >
              <span>{i < step ? <Check size={15} /> : i + 1}</span>
              {s}
            </button>
          ))}
        </div>
        <div className="stack">
          {step === 0 && (
            <VoiceEntry
              initial={openVoice}
              apply={apply}
              selectedCustomer={!!cid}
              selectedDevice={!!did}
            />
          )}
          <h2>
            {
              [
                "Identifica al cliente",
                "Identifica el equipo",
                "Falla y estado inicial",
                "Evidencia y accesorios",
                "Confirma la recepción",
              ][step]
            }
          </h2>
          {step === 0 && (
            <>
              <CustomerSelect
                data={data}
                id={cid}
                set={(v) => {
                  choose(v);
                  pick("");
                }}
              />
              {!cid && (
                <>
                  <DniField value={person} set={set} />
                  <CustomerMatch
                    value={person}
                    data={data}
                    select={(id) => {
                      choose(id);
                      pick("");
                    }}
                  />
                  <CustomerFields value={person} set={set} />
                </>
              )}
            </>
          )}
          {step === 1 && (
            <>
              {phones.length > 0 && (
                <Field label="Equipos del cliente">
                  <select value={did} onChange={(e) => pick(e.target.value)}>
                    <option value="">+ Nuevo equipo</option>
                    {phones.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.brand} {d.model} · {d.serial}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              {!did && (
                <>
                  <DeviceFields value={dev} set={setDev} />
                  {dev.serial &&
                    phones
                      .filter((d) => d.serial === dev.serial)
                      .map((d) => (
                        <Button key={d.id} onClick={() => pick(d.id)}>
                          Usar equipo registrado · {d.model}
                        </Button>
                      ))}
                </>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <Field label="Falla reportada *">
                <input maxLength={500} {...register("fault")} />
              </Field>
              <Field label="Estado físico">
                <input maxLength={500} {...register("physical")} />
              </Field>
              <div className="inspection">
                <div>
                  <b>Marca los daños</b>
                  <div className="diagram">
                    {[
                      "Pantalla",
                      "Cámaras",
                      "Marco",
                      "Tapa posterior",
                      "Esquinas",
                    ].map((z) => (
                      <button
                        type="button"
                        aria-pressed={damage.includes(z)}
                        title={z}
                        key={z}
                        onClick={() =>
                          mark(
                            damage.includes(z)
                              ? damage.filter((x) => x !== z)
                              : [...damage, z],
                          )
                        }
                      >
                        {z}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  {tests.map((t, i) => (
                    <label className="between check" key={t}>
                      {t}
                      <select {...register(("tests." + i) as "tests.0")}>
                        {checks.map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
              <div className="row wrap">
                <Button
                  onClick={async () => {
                    try {
                      await draft({ damage, tests: getValues("tests") });
                      warn("Inspección guardada en este dispositivo por 24 h.");
                    } catch {
                      warn("Almacenamiento local no disponible.");
                    }
                  }}
                >
                  <SaveIcon />
                  Guardar solo inspección
                </Button>
                <Button
                  onClick={async () => {
                    try {
                      const v = await draft();
                      if (!v) return warn("Sin borrador vigente.");
                      mark(v.damage);
                      v.tests.forEach((s, i) =>
                        setValue(("tests." + i) as "tests.0", s),
                      );
                      warn("Inspección recuperada.");
                    } catch {
                      warn("No se pudo leer el borrador.");
                    }
                  }}
                >
                  Recuperar
                </Button>
              </div>
            </>
          )}
          {step === 3 && (
            <>
              <Field label="Fotos privadas · hasta 4">
                <input
                  type="file"
                  disabled={busy || photos.length >= 4}
                  accept="image/*"
                  multiple
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = "";
                    working(true);
                    try {
                      upload([
                        ...photos,
                        ...(await Promise.all(
                          files.slice(0, 4 - photos.length).map(photo),
                        )),
                      ]);
                      warn("");
                    } catch {
                      warn("Verifica el formato o tamaño de la fotografía.");
                    } finally {
                      working(false);
                    }
                  }}
                />
              </Field>
              {photos.map((p, i) => (
                <div className="between" key={i}>
                  <img width="85" alt="Evidencia" src={p.src} />
                  <label>
                    <input
                      type="checkbox"
                      checked={p.shared}
                      onChange={() =>
                        upload(
                          photos.map((x) =>
                            x === p ? { ...x, shared: !x.shared } : x,
                          ),
                        )
                      }
                    />{" "}
                    Autorizar en portal
                  </label>
                  <Button
                    aria-label="Eliminar foto"
                    onClick={() => {
                      if (confirm("¿Quitar foto?"))
                        upload(photos.filter((x) => x !== p));
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Field label="Accesorios recibidos">
                <input maxLength={500} {...register("accessories")} />
              </Field>
              <Field label="Observaciones internas">
                <textarea
                  maxLength={500}
                  {...register("notes")}
                  placeholder="Nunca anotes claves, PIN o patrones de desbloqueo."
                />
              </Field>
            </>
          )}
          {step === 4 && (
            <>
              <div className="notice">
                <b>
                  {client.name} · {phone.brand} {phone.model}
                </b>
                <p>{getValues("fault")}</p>
                <small>
                  Teléfono · {client.phone}{" "}
                  {phone.serial &&
                    " · Serie / IMEI •••• " + phone.serial.slice(-4)}
                </small>
                <small>
                  {[
                    phone.color,
                    getValues("physical"),
                    getValues("accessories"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
                <span className="row">
                  <Camera />
                  {photos.length} fotos ·{" "}
                  {damage.join(", ") || "Sin daños marcados"}
                </span>
              </div>
              <div className="grid2">
                <Field label="Servicio solicitado">
                  <input
                    maxLength={500}
                    placeholder="Diagnóstico previo"
                    {...register("service")}
                  />
                </Field>
                <Field label="Precio tentativo (S/)">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max="999999"
                    placeholder="Por definir"
                    {...register("estimate")}
                  />
                </Field>
              </div>
              <small>
                El precio es una referencia privada. Se solicitará aprobación al
                emitir el presupuesto.
              </small>
              <div className="grid2">
                <Field label="Responsable">
                  <select {...register("tech")}>
                    {technicians.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Entrega estimada">
                  <input
                    type="date"
                    min={day()}
                    required
                    {...register("due")}
                  />
                </Field>
                <Field label="Prioridad">
                  <select {...register("priority")}>
                    <option>Normal</option>
                    <option>Alta</option>
                    <option>Urgente</option>
                  </select>
                </Field>
                <Field label="Hora de entrega (opcional)">
                  <input type="time" {...register("dueTime")} />
                </Field>
                <Field label="Ubicación en taller">
                  <input {...register("tray")} />
                </Field>
              </div>
              <label>
                <input type="checkbox" required {...register("accepted")} /> El
                cliente confirma la inspección y autoriza el diagnóstico. La
                reparación requiere su aprobación posterior.
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
        <div className="between actions">
          <Button disabled={!step} onClick={() => change(step - 1)}>
            Atrás
          </Button>
          <Button type="submit" kind="primary" disabled={busy}>
            {step === 4 ? "Crear orden" : "Continuar"}
            <ChevronRight />
          </Button>
        </div>
      </form>
    </>
  );
}
