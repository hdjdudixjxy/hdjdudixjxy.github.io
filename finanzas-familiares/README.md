# Saldo Claro

Web para registrar finanzas familiares en soles. GitHub Pages sirve la interfaz y Supabase gestiona las cuentas, el hogar compartido y los registros.

## Activar un hogar en Supabase

1. Abre un proyecto de Supabase que vaya a usar el hogar. En **SQL Editor**, abre una consulta nueva, pega el contenido de `supabase/schema.sql` y ejecútalo. Crea las tablas con el prefijo `sc_`, las reglas de acceso, la auditoría y la publicación para Realtime. Verifica que la Data API del proyecto esté habilitada con el esquema `public`.
2. En **Authentication**, activa el proveedor Email y la confirmación de correo. En **Auth Hooks**, configura **Before User Created** con la función `public.sc_guard_signup`. Esta función permite el alta de la cuenta propietaria configurada y del correo de la segunda persona durante su invitación. Configura la URL publicada como **Site URL** y **Redirect URL**.
3. Copia desde **Connect** la URL del proyecto y la **Publishable key**. Colócalas en `config.js` junto a la URL de redirección y vuelve a publicar la carpeta. Sube el número de versión en el `import` de `config.js` para que los navegadores vuelvan a descargarlo. Mantén cualquier `service_role`, clave secreta, contraseña y token de administración fuera del repositorio.
4. Inserta una fila en `public.sc_setup` desde el SQL Editor con el correo de la cuenta propietaria (`owner_email`, en minúsculas), los dos nombres (`owner_name`, `partner_name`), un nombre para el hogar (`household_name`) y el historial JSON privado en `initial_history`. La tabla queda disponible solo para la administración del proyecto. El primer inicio de sesión de la cuenta propietaria confirmada crea el hogar e importa el historial en una sola operación. El segundo nombre queda reservado en el hogar.
5. La persona propietaria abre **Enviarme enlace de acceso** con su correo. Para volver con contraseña, puede configurarla en **Ajustes**. Para incorporar al segundo perfil, genera un código en **Ajustes → Crear invitación** con el correo de esa persona. El código dura 48 horas y se consume al usarlo. Con el correo predeterminado de Supabase, los enlaces solo llegan a direcciones del equipo del proyecto. Si la segunda persona no pertenece al equipo, crea su cuenta confirmada desde **Authentication → Users** y permite que ingrese a la aplicación con su contraseña y el código. Con [SMTP propio](https://supabase.com/docs/guides/auth/auth-smtp), puede entrar directamente por correo y luego usar el código.
6. Para añadir un historial o restaurar una copia en otro hogar, usa **Ajustes → Importar historial**. La vista previa muestra el número de movimientos y el total. Una segunda importación omite las claves de origen que ya están presentes. Guarda los archivos de historial y respaldo fuera del repositorio.

La sesión se recupera al volver a abrir Saldo Claro en el mismo navegador. **Cerrar sesión** quita el acceso en ese navegador. En otro dispositivo o navegador, inicia sesión con tu enlace o contraseña.

## Cómo se calculan los totales

- **Ingresos** incluye el ingreso de inversión. **Salidas** suma los gastos, las compras de inversión y los costos de inversión. **Flujo neto** es la diferencia.
- Una transferencia entre cuentas, incluido el pago de una tarjeta cuando la compra ya fue registrada, queda fuera de ingresos y salidas. El canal de pago y la tarjeta, cuenta o billetera tienen filtros distintos.
- Los aportes menos los retiros se muestran en **Ahorro neto**. El avance de una meta suma los aportes y retiros vinculados desde el inicio hasta hoy o hasta la fecha límite si ya pasó. La simulación multiplica el aporte mensual ingresado por los meses disponibles y lo suma al ahorro acumulado.
- El resultado de una inversión resta del ingreso tanto los costos como el capital invertido. La compra inicial, los ingresos y los costos se registran una vez y se reflejan en el panel general.
- El histórico conserva la fila, fecha y categoría originales. **Sin fecha** muestra fechas pendientes. **Gastos agrupados** ayuda a buscar solapamientos con gastos individuales. Marca los medios de pago desconocidos como **Por confirmar** hasta verificar los comprobantes.

## Respaldo y publicación

En **Ajustes** puedes descargar un CSV de movimientos y un JSON reimportable con sus datos, metas, inversiones y presupuestos. El JSON permite recuperar esos registros en otro hogar. Las cuentas, los códigos de invitación y la bitácora de cambios requieren un respaldo administrativo de Supabase independiente. La app conserva las anulaciones y registra cambios de movimientos en la base.

Para publicar se necesita el contenido completo de esta carpeta. El sitio es estático y funciona en una subcarpeta de GitHub Pages con rutas relativas. Sirve los archivos por HTTP para probarlos en local, por ejemplo con `python -m http.server` desde la carpeta de la app.

Referencias: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys) y [reglas de acceso en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).
