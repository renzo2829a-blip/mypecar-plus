# Plantillas de correo de acceso (Supabase Auth)

Son los correos que recibe el cliente al ingresar o registrarse. Salen por Resend desde `no-reply@auth.mypecar.net.pe` (SMTP propio configurado en Supabase el 11-dic-2026).

Cada archivo va en Supabase, en Authentication, Email Templates. El asunto se escribe aparte, en el campo "Subject".

| Archivo | Plantilla en Supabase | Asunto |
|---|---|---|
| `enlace-ingreso.html` | Magic Link | Tu enlace para ingresar a MYPECAR PLUS |
| `confirmar-registro.html` | Confirm sign up | Confirma tu correo en MYPECAR PLUS |
| `recuperar-contrasena.html` | Reset Password | Restablece tu contraseña de MYPECAR PLUS |
| `cambio-correo.html` | Change Email Address | Confirma tu nuevo correo en MYPECAR PLUS |

La app usa hoy "Confirm sign up" (registro con contraseña y primer ingreso por enlace) y "Magic Link" (ingreso por enlace de una cuenta existente). Las otras dos quedan listas por si se activan.

## Criterios para que no caigan en spam
- Remitente de un dominio verificado, con DKIM y SPF de Resend, y DMARC publicado.
- Diseño simple: tablas y estilos en línea, sin imágenes, sin pixel de seguimiento y sin texto promocional.
- Un solo botón. La dirección del enlace se repite como texto, por si el botón no abre.
- Asunto corto, sin mayúsculas sostenidas, sin signos de exclamación ni emojis.
- Sin datos del usuario en el cuerpo, salvo el correo nuevo en el cambio de correo.

## Pendiente
El enlace del botón apunta al dominio de Supabase (`...supabase.co/auth/v1/verify`), no a mypecar.net.pe. Es lo que más resta en la reputación de estos correos. Se corrige con un dominio personalizado de Supabase (de pago) o cambiando el ingreso para que confirme el código desde mypecar.net.pe.
