# Saldo Claro

Web para registrar finanzas familiares en soles. GitHub Pages sirve la interfaz y Supabase gestiona las cuentas, el hogar compartido y los registros. La vista de ejemplo funciona con datos ficticios en memoria.

## Activar un hogar en Supabase

1. Abre un proyecto de Supabase que vaya a usar el hogar. En **SQL Editor**, abre una consulta nueva, pega el contenido de `supabase/schema.sql` y ejecútalo. Crea las tablas con el prefijo `sc_`, las reglas de acceso, la auditoría y la publicación para Realtime. Verifica que la Data API del proyecto esté habilitada con el esquema `public`.
2. En **Authentication**, activa el proveedor Email. Desactiva las altas públicas si el proyecto es exclusivo del hogar. En **Users**, crea una cuenta confirmada para cada persona con una contraseña distinta. Cada persona puede introducir su propia contraseña. Si prefieres enviar invitaciones por correo desde Supabase, configura primero el servicio de correo del proyecto.
3. Copia desde **Connect** la URL del proyecto y la **Publishable key**. Para compartir la conexión entre dispositivos, colócalas en `config.js` y vuelve a publicar la carpeta. Alternativamente, introdúcelas en **Conectar** en cada navegador. La clave publicable y la URL identifican el proyecto. Los permisos se aplican en la base de datos. Mantén cualquier `service_role`, clave secreta, contraseña y token de administración fuera del repositorio.
4. Entra en Saldo Claro con la primera cuenta y selecciona **Crear hogar**. En **Ajustes → Crear invitación**, indica el correo de la segunda cuenta y copia el código. La segunda persona entra con su propia cuenta y usa **Unirme al hogar**. El código dura 48 horas y se consume al usarlo.
5. En el hogar, ve a **Ajustes → Importar historial**. Selecciona el archivo JSON privado que contiene el historial preparado y confirma cuando veas el número de movimientos y el total. Una segunda importación omite los registros que ya tienen la misma clave de origen. El archivo y los respaldos se guardan fuera del repositorio.

La sesión dura mientras está abierta la página. Al recargar, vuelve a iniciar sesión. El navegador solo recuerda la configuración publicable si la introdujiste en esa máquina. El ejemplo guarda los cambios de prueba únicamente hasta que se cierra o recarga la página.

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
