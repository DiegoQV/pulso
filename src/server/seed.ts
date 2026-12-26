import {
  type Data,
  type State,
  type Order,
  states,
  day,
  offset,
  technicians,
  tests,
  methods,
  money,
} from "@/domain/model";
import { token, owner } from "./service";
const people = [
  "Valeria Torres",
  "Carlos Mendoza",
  "Mariana Flores",
  "José Ramírez",
  "Andrea Rojas",
  "Luis Paredes",
  "Rosa Díaz",
  "Fernando Vega",
  "Diego Salas",
  "Daniela Campos",
  "Javier Ruiz",
  "Ana Sánchez",
  "Paola Cruz",
  "Pedro Vásquez",
  "Elena Ríos",
  "Lucía Navarro",
  "Miguel Chávez",
  "Sandra Pérez",
  "Julio Castillo",
  "Sofía Luna",
  "Raúl Fernández",
  "Lorena Silva",
  "Alonso Castro",
  "Patricia Gómez",
  "Alberto León",
  "Mónica Herrera",
  "Oscar Ortiz",
  "Carmen Rojas",
  "Bruno López",
  "Gabriela Reyes",
  "Camila Acuña",
  "Ángel Ponce",
];
const models = [
  "Apple iPhone 14 Pro",
  "Samsung Galaxy S23 Ultra",
  "Xiaomi Redmi Note 12",
  "Motorola Moto G84",
  "Apple iPhone 13",
  "Samsung Galaxy A54",
  "Honor 90 Lite",
  "Apple iPhone 15 Pro",
  "Xiaomi POCO X5",
  "Huawei P30 Lite",
  "Motorola Edge 40",
  "Realme C55",
  "Samsung Galaxy A34",
];
const faults = [
  "Pantalla rota",
  "No enciende",
  "Batería agotada",
  "No carga",
  "Cámara borrosa",
  "Sin sonido",
];
const parts = [
  "Módulo de pantalla",
  "Flex de encendido",
  "Batería",
  "Puerto USB",
  "Cámara trasera",
  "Altavoz",
];
export function seed(): Data {
  const db: Data = {
    customers: [],
    devices: [],
    orders: [],
    audit: [],
    keys: [],
    stock: [
      { name: "Pantalla OLED · iPhone 13", count: 2, min: 4 },
      { name: "Batería · Galaxy A54", count: 1, min: 3 },
      { name: "Flex de carga · Redmi Note 12", count: 0, min: 2 },
    ],
  };
  const now = Date.now();
  const status = [
    5, 2, 4, 1, 7, 0, 7, 8, 5, 3, 2, 5, 1, 7, 2, 6, 1, 4, 8, 5, 7, 2, 6, 3, 0,
    5, 8, 8, 7, 9, 10, 11,
  ];
  function order(
    i: number,
    k: number,
    last: number,
    amount: number,
    paidAt?: number,
  ) {
    const id = String(i % people.length);
    const [brand, ...model] = models[i % models.length].split(" ");
    if (!db.customers.some((c) => c.id === id))
      db.customers.push({
        name: people[+id],
        id,
        phone: "9" + String(45321001 + Number(id) * 13491),
        email: "",
      });
    db.devices.push({
      id: String(i),
      customerId: id,
      brand,
      model: model.join(" "),
      serial: String(352398411251000 + i),
      color: ["Negro", "Azul", "Plata"][i % 3],
    });
    const tech = technicians[i % 4];
    const path =
      k === 9
        ? [0, 1, 2, 9]
        : k === 10
          ? [0, 1, 2, 9, 10]
          : k === 11
            ? [0, 1, 2, 3, 5, 6, 7, 8, 11]
            : Array.from({ length: k + 1 }, (_, j) => j).filter(
                (j) => j !== 4 || k === 4,
              );
    const state: State = states[k];
    const events: Order["events"] = path
      .reverse()
      .map((n, j) => ({
        actor: n === 3 || n === 9 ? "Cliente" : n === 0 ? owner : tech,
        at: new Date(last - j * 14400000).toISOString(),
        state: states[n],
        title: n === 0 ? "Orden creada" : states[n],
        note: n === 7 ? "Pruebas superadas" : undefined,
      }));
    if (i < status.length && i > 10 && k !== 8 && k !== 11) {
      const shift = ((i * 7) % 6) * 86400000;
      events.forEach(
        (e) => (e.at = new Date(+new Date(e.at) - shift).toISOString()),
      );
    }
    const o: Order = {
      id: "OT-" + (1040 + status.length - i),
      deviceId: String(i),
      version: 0,
      state,
      events,
      fault: faults[i % 6],
      physical: "Desgaste leve en el marco",
      accessories: "Sin accesorios",
      notes: "",
      tests: tests.map(() => "No comprobado"),
      accepted: true,
      damage: [],
      photos: [],
      tray: "B-" + (10 + i),
      tech,
      priority: i < 2 ? "Urgente" : i < 5 ? "Alta" : "Normal",
      due:
        i < 2
          ? offset(-1)
          : k === 8 || k === 11
            ? day(last)
            : offset(i < 5 ? 0 : (i % 5) + 1),
      payments: [],
      token: token(),
      expires: now + 90 * 86400000,
    };
    if (i < 2)
      events.forEach(
        (e) => (e.at = new Date(+new Date(e.at) - 86400000 * 2).toISOString()),
      );
    if (k >= 2)
      o.quote = {
        diagnosis: "Se requiere sustituir el componente afectado. " + o.fault,
        parts: parts[i % 6],
        materials: amount - 50,
        labor: 50,
        cost: Math.floor(amount * 0.48),
        days: 90,
      };
    if (k === 8 || k === 11) {
      o.delivered = events.find((e) => e.state === "Entregado")!.at;
      const at = new Date(
        paidAt ?? +new Date(o.delivered) - 60000,
      ).toISOString();
      o.payments.push({ at, key: token(), amount, method: methods[i % 5] });
      events.push({
        at,
        actor: owner,
        title: "Pago registrado · " + money(amount),
      });
      events.sort((a, b) => b.at.localeCompare(a.at));
    }
    db.orders.push(o);
  }
  status.forEach((s, i) =>
    order(
      i,
      s,
      now -
        60000 *
          ([82, 100, 115, 47, 17, 3, 68, 26, 56, 35, 96][i] ?? 200 + i * 45),
      i === 7 ? 380 : 180 + (i % 5) * 55,
    ),
  );
  const amounts = [
    0, 550, 1310, 610, 1120, 760, 890, 580, 780, 590, 810, 560, 720, 390,
  ];
  amounts.forEach((a, i) => {
    if (!a) return;
    const target = Date.parse(offset(-i) + "T18:30:00-05:00");
    for (let j = 0; j < 3; j++)
      order(
        db.orders.length,
        8,
        target - j * 3600000,
        Math.floor(a / 3) + (j === 0 ? a % 3 : 0),
      );
  });

  const delta =
    1680 -
    db.orders
      .flatMap((o) => o.payments)
      .filter((p) => day(p.at) === day())
      .reduce((s, p) => s + p.amount, 0);
  if (delta >= 50) {
    const at = new Date(now - 5 * 60000).toISOString();
    order(db.orders.length, 8, +new Date(at), delta, +new Date(at) - 60000);
  }

  return db;
}
