# Configuración de Google OAuth

Para habilitar la autenticación con Google, necesitas configurar las credenciales de Google OAuth.

## Pasos para configurar:

1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Crea un nuevo proyecto o selecciona uno existente
3. Habilita la API de "Google Sign-In" o "Google Identity"
4. Ve a "Credenciales" > "Crear credenciales" > "ID de cliente OAuth 2.0"
5. Configura la pantalla de consentimiento OAuth si es necesario
6. Crea un ID de cliente para "Aplicación web"
7. Agrega las URLs autorizadas:
   - Orígenes autorizados: `http://localhost:5173`, `http://127.0.0.1:5173`
   - URI de redirección autorizados: `http://localhost:5173`, `http://127.0.0.1:5173`

## Configuración en el proyecto:

### Backend (Django):
Agrega la variable de entorno o configura directamente en `settings.py`:
```python
GOOGLE_OAUTH2_CLIENT_ID = 'tu-client-id-aqui.apps.googleusercontent.com'
```

O usa una variable de entorno:
```bash
export GOOGLE_OAUTH2_CLIENT_ID='tu-client-id-aqui.apps.googleusercontent.com'
```

### Frontend (React):
Crea un archivo `.env` en la carpeta `frontend/` con:
```
VITE_GOOGLE_CLIENT_ID=tu-client-id-aqui.apps.googleusercontent.com
```

**Nota:** El mismo CLIENT_ID se usa tanto en el backend como en el frontend.

## Para producción:
- Actualiza los orígenes y URIs de redirección con tu dominio de producción
- Usa variables de entorno para las credenciales (nunca las subas al repositorio)

