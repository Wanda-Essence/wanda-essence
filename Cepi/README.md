# Wanda Essence

Catálogo web responsive Mobile-First para Wanda Essence, construido con HTML5, Tailwind CSS vía CDN y JavaScript Vanilla.

## Abrir localmente

La app es estática y no necesita instalación de dependencias. Desde la carpeta del proyecto se puede servir con cualquier servidor HTTP estático, por ejemplo:

```powershell
python -m http.server 3000 --bind 127.0.0.1
```

Luego abre `http://127.0.0.1:3000/`.

## Personalización

El teléfono de WhatsApp se encuentra en `app.js` como `TELEFONO_TIENDA`. Reemplázalo por el número real usando formato internacional, sin `+`, espacios ni guiones.

## Modelo de productos y variantes

Cada producto en `PERFUMES` (`app.js`) define un arreglo `variants` con presentaciones independientes:

- `original`: Perfume original.
- `decant-10ml`: Decant de 10 ml.
- `decant-20ml`: Decant de 20 ml.

Cada variante posee `id`, `label`, `shortLabel`, `price` (número positivo o `null`) y `available` (booleano). Si una presentación no está disponible o no tiene precio válido, se muestra como no disponible y se bloquea su agregado al carrito.

## Carrito y almacenamiento

- **Clave de almacenamiento**: `wanda-essence-pedido-v2` en `localStorage`.
- **Identificación de ítems**: Clave compuesta `productId::variantId` para mantener cantidades, subtotales y disponibilidad independientes por presentación.
- **Mensaje de WhatsApp**: Incluye nombre del perfume, presentación, cantidad, precio unitario, subtotal, total estimado y modalidad de entrega.

## Integración con Google Sheets (CSV)

Para administrar productos, precios y disponibilidad sin editar código:

1. En Google Sheets, crea una hoja con la fila 1 de encabezados exactos:
   `id`, `nombre`, `marca`, `categoria`, `descripcion`, `ocasion`, `imagen`, `precio_original`, `disponible_original`, `precio_decant_10ml`, `disponible_decant_10ml`, `precio_decant_20ml`, `disponible_decant_20ml`, `activo`
2. Publica la hoja: **Archivo > Compartir > Publicar en la web**, selecciona la hoja y el formato **Valores separados por comas (.csv)**, y copia el enlace.
3. Pega esa URL en `GOOGLE_SHEETS_CSV_URL` dentro de `app.js`. Si queda vacío (`""`) o falla la conexión, la app utiliza automáticamente el catálogo local de respaldo (`FALLBACK_PERFUMES`).
