# PULSO · Rediseño del panel y producto 3D

## Uso local

En esta PC las dependencias web ya están instaladas. Desde PowerShell, con Node.js 24 o superior, inicia el servidor si está apagado.

```powershell
Set-Location 'C:\Users\Usuario\Desktop\sistemaReparacion'
npm.cmd run dev -- -p 3002
```

Abre [PULSO](http://127.0.0.1:3002). La presentación se inicia la primera vez que entras al panel y puede repetirse cada dos minutos mientras sigues en Inicio. Espera al menos 15 segundos tras la última interacción y se suspende si la pestaña está oculta, el producto queda fuera de vista o hay un diálogo abierto. Al volver desde otro módulo empieza un nuevo intervalo. La preferencia de movimiento reducido conserva la imagen fija. Una copia nueva del proyecto requiere ejecutar `npm.cmd ci` una vez antes de arrancar. El navegador recibe archivos locales ya preparados. Blender y FFmpeg solo intervienen si decides volver a producirlos.

## Archivos modificados

| Archivos | Alcance |
|---|---|
| `package.json`, `package-lock.json`, `src/app/layout.tsx` | Fuentes variables locales. Plus Jakarta Sans en títulos, Inter en controles y cuerpo, Geist para cifras, Geist Mono para códigos y reloj. Se retiró Space Grotesk. |
| `src/app/style.css`, `src/app/signal.css` | Paleta y contraste de ambos temas, controles, estados, estructura, tamaños adaptables, foco, transiciones y movimiento reducido. |
| `src/app/page.tsx` | Navegación, teclado, foco del menú y movimiento de las vistas. |
| `src/components/signal.tsx` | Fecha completa o corta, reloj de Lima, producto y anillos sobre el total activo. |
| `src/components/ui.tsx`, `src/features/lists.tsx` | Indicador de prioridad compartido con Kanban. |
| `src/features/dashboard.tsx` | Gráficos, leyenda, selector, detalles emergentes, actividad y tabla de prioridades. |
| `tests/pulso.spec.ts` | Cobertura del render, respaldos, teclado, resolución y visibilidad de la primera orden. |

Se añadieron `src/components/product.tsx`, `public/product/pulso.webm`, `public/product/pulso.webp` y los archivos de esta carpeta. La ilustración de `src/components/device-projection.tsx` se mantiene para el caso de fallo del WebP. Se conservan el logotipo, la navegación, los filtros, los datos, los importes almacenados y el PIN. El cambio de día puede dejar en cero los ingresos de equipos de hoy.

## Escena y reproducción

[Pulso.blend](Pulso.blend) contiene la escena editable en Blender 5.2.6 con Cycles, cámara ortográfica, siete luces de área, materiales y una línea de tiempo de 102 fotogramas a 24 fps. El teléfono tiene cinco conjuntos animados, con cristal, panel OLED, componentes, marco y carcasa. El impulso luminoso recorre una pista junto a la batería. La primera entrada parte del fotograma 31 y dura 3 s. Las siguientes reproducciones comienzan con una fase de ensamblado de 1,25 s. El dispositivo espera cerrado medio segundo y después se abre por capas. El impulso externo se sincroniza con la apertura. El fondo de la escena es transparente. Los circuitos se dibujan en SVG detrás del render. Cada 24 segundos de ciclo, un impulso de 1,8 segundos recorre dos pistas por lado y enciende cada nodo durante 300 ms. La distancia de cada nodo determina cuándo se ilumina. El mismo efecto acompaña el inicio del desensamblado. Las repeticiones esperan a que el panel esté visible y sin interacción reciente, y se cancelan con movimiento reducido.

El máster se renderiza a 1600 × 640. El WebP de 1000 × 400 pesa 52 850 bytes. El WebM VP9 con alfa de 800 × 320 pesa 768 170 bytes y dura 4,25 segundos. El componente comprueba que el decodificador conserve el canal alfa. Si el navegador descarta la transparencia, tarda demasiado en cargar, impide reproducir el video o solicita menos movimiento, se utiliza la imagen estática. El producto ocupa un espacio reservado y queda fuera del árbol de accesibilidad.

### Volver a generar los recursos

Guarda cualquier edición manual del archivo .blend como una copia antes de ejecutar el generador. El script reconstruye la escena desde cero y sobrescribe el modelo y los recursos con los mismos nombres. Conserva los fotogramas ya calculados en `.shots/frames-v2` para reanudar trabajos. Si cambias la escena, mueve esa carpeta a otra ubicación antes de volver a ejecutar el script. Para producir todo desde la raíz en Windows con Python 3.13 de 64 bits, usa un entorno independiente.

```powershell
python -m venv .shots/render-env
.\.shots\render-env\Scripts\python.exe -m pip install bpy==5.2.6 imageio-ffmpeg==0.8.2
.\.shots\render-env\Scripts\python.exe art/studio.py preview
.\.shots\render-env\Scripts\python.exe art/studio.py movie
.\.shots\render-env\Scripts\python.exe art/encode.py
```

Si tienes Blender 5.2 en el PATH puedes sustituir la generación de la escena por `blender --background --factory-startup --python art/studio.py -- movie`. Para codificar se utiliza FFmpeg disponible en el PATH o el paquete imageio-ffmpeg. Se probó la vía Python con bpy en Windows. Se retiraron las herramientas de render temporales después de generar los archivos.

## Segunda revisión de PULSO

- La composición de Blender amplía la presencia horizontal del teléfono aproximadamente un 20 % sin deformar el render. Se ajustaron el vidrio, el cepillado del marco, las ópticas y la luz de la placa. Los conectores de cobre y el acabado de la batería diferencian las capas.
- El reloj usa Geist Mono de 25 px en escritorio, con peso 450 y segundos en azul suave.
- `src/domain/dashboard.ts` calcula la comparación a la misma hora de Lima. Las recepciones y los cobros se acumulan a partir de medianoche. Para cada orden se usa el último estado conocido en cada corte. Las dos minigráficas comparan franjas equivalentes de siete días. El gráfico principal conserva los días completos ya cerrados.
- Un día anterior sin datos históricos suficientes o un divisor de cero con actividad nueva se indica como «Sin referencia». Valores iguales dan «Sin cambios». Para una base de una a cuatro recepciones se expresa la diferencia en equipos. Los cambios restantes usan porcentajes. La comparación se actualiza con los datos cargados cada 15 segundos. El título de la variación muestra el valor y el corte de ayer.
- `src/app/modules.css` y `ModuleTitle` en `src/components/ui.tsx` comparten criterios de tipografía, jerarquía, columnas y presentación móvil. Abarcan los directorios, reparaciones, garantías, recepción, detalle, inventario, caja, actividad, configuración y portal. Las vistas de inventario siguen siendo de demostración.
- Se añadieron pruebas de casos límite en `tests/dashboard.spec.ts`. Las capturas actuales se guardan en `.shots/refinado-1366.png`, `.shots/refinado-390.png` y `.shots/refinado-1440.png`. El respaldo anterior a esta revisión se encuentra en `.shots/pre-refinement.zip`. El ZIP incluye las carpetas src, tests, art y product. Para restaurar la carpeta product su destino es public/product. Los datos de .pulso quedan fuera de la copia.

## Inspección visual y técnica

En la carpeta local `.shots` están las capturas reales `antes-1366.png`, `despues-1366.png`, `antes-390.png`, `despues-390.png`, `antes-1920.png`, `despues-1920.png`, `claro.png`, `mobile-table.png`, `tooltip.png`, `inicio.png`, `explosion.png` y `fin.png`. La interfaz se inspeccionó en Chrome con ventanas de 1920×1080, 1536×864, 1440×900, 1366×768, 1280×720, 1111×800, 1024×768, 768×1024, 430×880, 390×844, 375×800 y 320×720. En 1366×768, la primera fila pasó de empezar en y=781 a empezar en y=671. Dos filas completas entran en la ventana con los datos de la prueba.

Se comprobaron la navegación con teclado, el menú contraído, los temas, la leyenda móvil, la presentación inicial y la repetición condicionada, el cambio de sección, la recarga y el movimiento reducido. Se revisaron contrastes en pares representativos. El texto secundario frente al fondo da 5,12∶1 en claro y frente a la tarjeta da 8,00∶1 en oscuro. El botón principal con texto blanco da 5,37∶1. Estas comprobaciones son parciales. Los tamaños móviles se simularon en Chrome. No se probaron dispositivos físicos ni Safari.

Para repetir las verificaciones de código ejecuta desde la raíz `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd test` y `npm.cmd run test:sql`, en ese orden. Las pruebas funcionales usan una base de prueba separada.

## Volver al diseño anterior

El respaldo local `.shots/pre-redesign.zip` incluye el código fuente anterior, los manifiestos npm y la versión anterior de la prueba del panel. Detén el servidor y conserva una copia de cualquier cambio posterior. Extrae el ZIP en una carpeta aparte y restaura únicamente las rutas de la tabla que quieras revertir. Para la reversión completa restaura todas las rutas de la tabla, aparta el componente nuevo `src/components/product.tsx` y ejecuta `npm.cmd ci` antes de reiniciar. Los archivos 3D pueden conservarse sin referencias. Los datos y la configuración privada de `.pulso` quedan fuera de esta operación.
