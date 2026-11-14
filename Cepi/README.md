# Wanda Essence

Catálogo web responsive Mobile-First para Wanda Essence, construido con HTML5, Tailwind CSS vía CDN y JavaScript Vanilla.

## Abrir localmente

La app es estática y no necesita instalación de dependencias. Desde la carpeta del proyecto se puede servir con cualquier servidor HTTP estático, por ejemplo:

```powershell
python -m http.server 3000 --bind 127.0.0.1
```

Luego abre `http://127.0.0.1:3000/`.

## Personalización

El teléfono de WhatsApp se encuentra en `app.js` como `TELEFONO_TIENDA = "5493757000000"`. Reemplázalo por el número real usando formato internacional, sin `+`, espacios ni guiones. El enlace actual de Instagram apunta a `https://www.instagram.com/` porque no se proporcionó un usuario específico.
