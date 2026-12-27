# PULSO

Para publicar en Vercel con Supabase, consulta [la guía de nube](CLOUD.md). La sección siguiente describe la demo local.

Primera versión local para un taller en Chachapoyas, Perú. El panel y el portal de seguimiento funcionan sobre una misma demo persistente. **Utiliza solo datos ficticios.** El acceso operativo es local y el acceso financiero requiere el PIN del propietario. No expongas el servidor a Internet, a una red compartida ni a un túnel.

## Empezar

Necesitas Node.js 24 con npm. Se utilizó Node 24.16 en Windows. Ejecuta estos comandos en la carpeta del proyecto. Si PowerShell bloquea los scripts de npm, usa `npm.cmd` en lugar de `npm`.

```sh
npm ci
npm run build
npm start
```

Abre [PULSO](http://127.0.0.1:3000). Para desarrollar, detén el servidor de producción con Ctrl+C y ejecuta `npm run dev`. Usa el build de producción para probar el service worker. Ambos scripts escuchan únicamente en 127.0.0.1. Si reinicias el proceso, vuelve a abrir el panel para renovar la cookie local.

El servidor inicializa `.pulso/demo.sqlite` al abrir el panel por primera vez. Los datos sobreviven al cierre del navegador, a la actualización y al reinicio del proceso. Para generar otra demo, detén el servidor, conserva una copia y cambia el nombre del archivo. La simulación tiene más de 70 órdenes distribuidas entre 12 estados. Los datos históricos se generan respecto del día de instalación y no se reinventan cada mañana.

## PIN del propietario y modo mostrador

1. Antes de compartir la computadora, abre **Mostrador** o **Configuración → Configurar PIN de propietario**. La primera consulta genera una clave de activación en `.pulso/activacion.txt`. Copia el contenido en privado, elige entre 6 y 12 dígitos y confirma el PIN. La clave de activación queda invalidada y se elimina el archivo. No hay PIN predeterminado.
2. En Inicio o Caja, pulsa **Mostrador**, introduce el PIN y elige **Mostrar por 1 minuto**. Pulsa **Esc** u **Ocultar datos** para volver antes. La vista interna se cierra al guardar, cambiar de sección, recargar o perder el foco. La consulta del propietario no crea una sesión de acceso reutilizable.
3. Para cambiarlo, usa **Configuración → Configurar PIN de propietario** con el PIN actual. Cinco errores de verificación bloquean el acceso durante 15 minutos, incluso al reiniciar. Conserva el PIN en un gestor seguro. La demo no tiene recuperación automática. No borres la base de datos si olvidas el PIN.

El servidor filtra las respuestas ordinarias de lectura y escritura del taller. Excluye pagos, costos, movimientos financieros, claves de idempotencia y enlaces de órdenes cerradas. Desde una ficha abierta, el personal puede consultar el presupuesto, adelantos y saldo de esa orden y registrar pagos. Los enlaces privados que ya recibieron los clientes siguen funcionando según su vigencia.

La tabla de acceso de SQLite contiene el verificador scrypt con sal aleatoria y los contadores de intentos. El PIN protege el acceso dentro de PULSO. La base SQLite no está cifrada. Quien controle la cuenta de Windows, los archivos o las herramientas de desarrollo del navegador podría acceder a datos del negocio. Restringe el acceso al directorio del proyecto y usa una sesión privada de Windows para el propietario. La demo no ofrece identidades individuales para empleados ni un terminal público desatendido.

## Recorrido de prueba

1. Abre **Nueva reparación** con Alt+N. Selecciona un cliente existente o registra uno. Selecciona un dispositivo sin orden abierta o crea otro.
2. Registra la falla. Puedes marcar daños, clasificar diez funciones, adjuntar hasta cuatro fotografías y autorizar cada imagen por separado. No introduzcas credenciales de desbloqueo en ningún campo.
3. Confirma las condiciones. La constancia imprimible incluye un QR y un código privado. En localhost, el enlace funciona en el mismo equipo. Otro teléfono interpretará la dirección de bucle local como su propio dispositivo.
4. Inicia el diagnóstico y emite un presupuesto. En **Abrir portal**, aprueba el presupuesto. Regresa a la pestaña del taller para ver la actualización. Prueba el rechazo con otra orden. Una vez rechazada solo se permite devolver el equipo sin reparar.
5. Inicia la reparación, pasa al control de calidad y documenta el resultado. Registra un pago manual simple o mixto. Se aceptan adelantos tras la aprobación. Solo puedes entregar con saldo cero. Si hay garantía, el portal muestra su vencimiento.
6. Usa Ctrl+K para buscar órdenes, series, personas y secciones. El menú de perfil permite cambiar el tema. En **Caja** el filtro de fecha afecta los cobros. La ganancia bruta acumulada resta los costos internos de las órdenes entregadas. No incluye gastos generales, tributos ni conciliación bancaria.

## Instalación y desconexión

En Chrome o Edge abre el panel de producción y usa la opción de instalar aplicación del navegador si está disponible. El manifest incluye dos PNG y el modo standalone. El service worker guarda recursos de identidad y una vista de contingencia. Las respuestas de API, fotos y expedientes no se guardan en Cache Storage.

Con el panel abierto al menos una vez, recarga sin conexión. Puedes guardar una inspección en IndexedDB y recuperarla manualmente en el paso 3. Hay un solo borrador por origen y navegador. Al escribir otro se reemplaza el anterior. Caduca a las 24 horas y se descarta al consultar un borrador vencido. El formulario desconectado conserva las diez pruebas, sin fotografías, datos de clientes ni marcas de daños. La inspección guardada desde el asistente en línea también conserva las zonas marcadas. Sin servidor no se emiten órdenes ni se registran pagos. No hay cola de sincronización.

## Arquitectura

- Next.js App Router, React y TypeScript estricto. Tailwind CSS y estilos propios, Inter local, Lucide, Motion y componentes reutilizables sobre Radix Dialog y CVA. El proyecto usa componentes propios sin instalar el catálogo completo de shadcn/ui.
- `src/domain/model.ts` contiene validaciones de Zod, transiciones, cálculos en PEN, fechas en America/Lima y la lista explícita de campos compartidos por el portal.
- `src/features` agrupa panel, directorios, listado con TanStack Table, Kanban, recepción con React Hook Form y expediente. Recharts calcula la visualización con pagos y estados históricos. El indicador de órdenes activas incluye equipos que aún permanecen en el taller.
- `src/lib/api.ts` separa el cliente HTTP. `src/server/repository.ts` define el contrato de persistencia. `src/server/service.ts` valida cada comando dentro de la transacción. El adaptador de demostración usa SQLite de Node y guarda una instantánea JSON completa. La carpeta está fuera de los recursos públicos. Este modelo está pensado para un único proceso y pocos datos. El panel carga la instantánea completa incluidas las fotos, por lo que el consumo crece con la evidencia.
- Los pagos llevan una clave única por intento y se validan en céntimos. Una versión por orden impide guardar dos cambios simultáneos sobre la misma versión. Cada pago mixto produce varios movimientos con la misma clave y una sola entrada de actividad.
- `src/proxy.ts` separa la visita al panel de la visita al portal con una cookie HttpOnly de demostración. No identifica personas. El enlace de seguimiento lleva 32 bytes aleatorios en el fragmento y se valida por POST. Vence inicialmente a los 90 días y, si sigue vigente, se prolonga al entregar para cubrir la garantía. Puedes revocarlo y generar otro. SQLite conserva el token y las fotos localmente sin cifrado adicional. El portal solo recibe fotos autorizadas, nunca la instantánea del taller.

## Supabase y PostgreSQL

Las migraciones están en `supabase/migrations`. No se necesitan credenciales para la demo. El adaptador remoto, el inicio de sesión y la carga real en Storage están pendientes. Añadir variables de entorno por sí solo no cambia el modo de ejecución.

Para preparar una instancia local de desarrollo con Docker y Supabase CLI disponibles, inicializa la configuración local con `supabase init` si falta `supabase/config.toml`, ejecuta `supabase start` y aplica las migraciones pendientes con `supabase migration up --local`. No apuntes estos pasos a un proyecto con datos reales. Las migraciones presuponen los esquemas Auth y Storage de Supabase. No se ejecutaron contra un servicio remoto.

1. La primera migración crea el esquema relacional, índices, membresías, permisos, RLS, auditoría y el bucket privado `pulso-photos`. La segunda añade restricciones de transición, aprobación, saldo, calidad y desglose de pagos.
2. Para integrar un taller, crea usuarios en Auth y vincula sus UUID con profiles, organizations, branches y memberships desde un proceso administrativo autorizado. Las relaciones compuestas impiden mezclar equipos y órdenes de distintas sedes. Los clientes autenticados solo reciben permisos de lectura según rol. Los tokens no se conceden a ningún rol del navegador.
3. Implementa un adaptador del contrato Repository con una sesión verificada por petición. Sustituye el acceso automático local por Auth. Verifica las capacidades de cada comando y restringe las consultas por sede. Para escrituras usa transacciones privadas o RPC con autorización, actor de auditoría, versiones e idempotencia. No otorgues escritura general a authenticated. Las credenciales privilegiadas deben permanecer en el servidor.
4. Almacena únicamente el hash del token en tracking_tokens. Emite enlaces de fotos de corta duración desde el servidor tras validar el token y el permiso de cada foto. Configura HTTPS, límites de solicitudes, copias de seguridad y políticas de retención. Comprueba permisos, auditoría y recuperación en un entorno de pruebas antes de cargar datos reales.

## Comprobaciones

```sh
npm run typecheck
npm run lint
npm run test:sql
npm run build
npm test
```

La prueba SQL usa PostgreSQL embebido con PGlite y esquemas mínimos de Auth y Storage. Comprueba políticas y restricciones de datos, sin validar servicios reales de Supabase. Playwright requiere Google Chrome instalado. Inicia el build en 127.0.0.1 en el puerto 3177, usa una base temporal independiente y guarda capturas en `.shots`. No ejecutes dos instancias de las pruebas con el mismo puerto.

## Siguientes entregas

- **Piloto seguro.** Adaptador Supabase, autenticación real, selección de sede, usuarios y permisos, auditoría por identidad y pruebas de extremo a extremo en dispositivos físicos. Incluir actualización de estados con Realtime cuando trabajen varios empleados.
- **Operación comercial.** El inventario actual muestra alertas de lectura con datos de ejemplo. Incorporar catálogo, compatibilidad, códigos, movimientos, proveedores, compras, ventas, devoluciones y turnos de caja. Mantener el pago manual separado del futuro comprobante fiscal. La integración SUNAT necesitará su propio adaptador de emisión con identificador de operación, estado y reintentos. Ningún pago de la demo tiene validez fiscal ni confirmación bancaria.
- **Productividad.** Agenda, reportes, personal, etiquetas, avisos, estadísticas de fallas y garantías, rentabilidad por hora y reposición basada en movimiento real. Evaluar después mensajería, fidelización y asistencia al diagnóstico con revisión del técnico.
