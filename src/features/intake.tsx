import { useState } from "react";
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
          <CustomerFields value={person} set={set} />
        )}
        <Button kind="primary" type="submit">
          Guardar
        </Button>
      </form>
    </Modal>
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
  | "accepted"
>;
export function Intake({ data, save, go, filter }: Props) {
  const [step, jump] = useState(0),
    [cid, choose] = useState(
      data.customers.find((c) => c.id === filter)?.id || "",
    ),
    [did, pick] = useState("");
  const [person, set] = useState(blank),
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
    },
  });
  const phones = data.devices.filter((d) => d.customerId === cid),
    client = data.customers.find((c) => c.id === cid) || person,
    phone = phones.find((d) => d.id === did) || dev;
  function change(n: number) {
    warn("");
    jump(n);
  }
  async function advance() {
    if (step === 0 && !customer.safeParse(client).success)
      return warn("Revisa nombre, teléfono y correo.");
    if (step === 1 && !device.safeParse(phone).success)
      return warn("Indica la marca y modelo del equipo.");
    if (step === 2 && !getValues("fault").trim())
      return warn("Describe la falla reportada.");
    if (step < 4) return change(step + 1);
    const result = commands.safeParse({
      type: "intake",
      key,
      customerId: cid,
      deviceId: did,
      customer: cid ? undefined : person,
      device: did ? undefined : dev,
      intake: { ...getValues(), damage, photos },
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
              {!cid && <CustomerFields value={person} set={set} />}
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
              {!did && <DeviceFields value={dev} set={setDev} />}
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
                <span className="row">
                  <Camera />
                  {photos.length} fotos ·{" "}
                  {damage.join(", ") || "Sin daños marcados"}
                </span>
              </div>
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
