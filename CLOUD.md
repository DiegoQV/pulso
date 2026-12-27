# Publicar PULSO en Vercel y Supabase

La aplicación usa Supabase Auth para las cuentas y una sede configurada por despliegue. El servidor guarda el estado de esa sede en `pulso_snapshots` con control de revisión. Las fotografías se almacenan en el bucket privado `pulso-photos` y se entregan mediante enlaces temporales. La demo SQLite sigue disponible al ejecutar PULSO localmente sin `PULSO_MODE=cloud`.

## Preparar Supabase

1. Crea un proyecto de Supabase y ejecuta, en orden, los tres archivos de `supabase/migrations/` en el editor SQL. Usa un proyecto de pruebas inicialmente.
2. En Authentication → Users crea la cuenta del propietario. Copia su UUID.
3. En `supabase/provision.example.sql` reemplaza `owner_id` por ese UUID y ejecuta el archivo una sola vez. Copia el UUID `PULSO_BRANCH_ID` mostrado en los mensajes del editor SQL.
4. Para cada empleado crea una cuenta en Auth y añade su perfil y membresía desde SQL administrativo. Usa la organización y sede creadas en el paso anterior. Los roles admitidos son Propietario, Administrador, Recepcionista, Técnico y Cajero.

Ejemplo para un empleado, sustituyendo los UUID antes de ejecutar:

```sql
begin;
insert into public.profiles(id,display_name) values ('UUID_USUARIO','Nombre empleado');
insert into public.memberships(organization_id,branch_id,user_id,role_id)
values ('UUID_ORGANIZACION','UUID_SEDE','UUID_USUARIO','Recepcionista');
commit;
```

No concedas el rol Propietario a empleados. Solo ese rol puede desbloquear la vista financiera con el PIN. El cajero puede consultar el presupuesto y saldo de una orden abierta para registrar pagos.

## Configurar Vercel

En Project Settings → Environment Variables configura para Production:

| Variable | Valor |
| --- | --- |
| SUPABASE_URL | URL HTTPS del proyecto, por ejemplo https://proyecto.supabase.co |
| SUPABASE_ANON_KEY | Clave anon del proyecto |
| SUPABASE_SERVICE_ROLE_KEY | Clave secreta sb_secret_ o service_role del servidor, confidencial |
| PULSO_BRANCH_ID | UUID de la sede creada |
| PULSO_OWNER_PIN | PIN privado de 6 a 12 dígitos |
| PULSO_MODE | cloud |

No uses prefijos NEXT_PUBLIC_ para estas claves. Selecciona Node.js 24 y ejecuta el despliegue desde la carpeta que contiene package.json. El comando de compilación es `npm run build`. Vuelve a desplegar después de cambiar variables. En Domains comprueba que el dominio de producción esté asociado al despliegue correcto. La protección de Vercel puede restringir URLs de despliegue individuales.

Abre el dominio de producción e inicia sesión con la cuenta creada en Auth. Comprueba desde dos sesiones que una orden aparece en ambas, que el empleado no obtiene las finanzas y que el enlace de seguimiento abre desde un celular. El PIN se cambia actualizando la variable privada y volviendo a desplegar.

## Datos existentes

La sede comienza vacía. La demo local contiene datos ficticios y no se copia automáticamente. Para inspeccionar únicamente las cantidades del archivo local:

```sh
node scripts/import-local.mjs
```

Si deseas importar deliberadamente esos registros a una sede vacía, inicialízala primero abriendo PULSO con el propietario. Configura las variables privadas en un archivo local `.env.local` excluido de Git y ejecuta:

```sh
node --env-file=.env.local scripts/import-local.mjs --apply
```

El script rechaza sobrescribir una sede con datos, conserva la base local y renueva los tokens de seguimiento. Los enlaces anteriores dejarán de funcionar. Una importación interrumpida puede dejar fotos huérfanas en Storage.

## Alcance y seguridad

La adaptación actual conserva el motor de operaciones existente mediante una instantánea JSON por sede con actualización condicional. Las tablas relacionales de las primeras migraciones quedan preparadas para una futura normalización y no reciben automáticamente los registros de esa instantánea. Este diseño está orientado a un piloto de un taller. Para mayor volumen conviene migrar a transacciones por entidad y limitar el crecimiento de las instantáneas.

Antes de usar datos reales, valida las cuentas, permisos, recuperación de contraseñas, límites de solicitudes, copias de seguridad y restauración en un entorno de pruebas. No publiques claves privadas ni archivos SQLite. El proyecto local no configura ni publica por sí mismo recursos en Supabase o Vercel.
